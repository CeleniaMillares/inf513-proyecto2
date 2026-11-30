<?php

namespace App\Http\Controllers;

use App\Mail\AvisoOrdenPago;
use App\Models\ConceptoPago;
use App\Models\DetalleOrdenPago;
use App\Models\OrdenPago;
use App\Models\Recibo;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class PagoController extends Controller
{
    private const RELACIONES_ORDEN = [
        'detalles.concepto',
        'expediente.postulante',
        'expediente.carrera',
        'recibo.validador',
    ];

    public function index(): JsonResponse
    {
        $ordenes = OrdenPago::query()
            ->with(self::RELACIONES_ORDEN)
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['ordenes_pago' => $ordenes]);
    }

    public function show(string $id): JsonResponse
    {
        $orden = OrdenPago::with(self::RELACIONES_ORDEN)->findOrFail($id);

        return response()->json(['orden_pago' => $orden]);
    }

    public function descargarPdf(string $id)
    {
        $orden = OrdenPago::with(self::RELACIONES_ORDEN)->findOrFail($id);

        return PDF::loadView('pdf.orden_pago', ['orden' => $orden])->download('orden.pdf');
    }

    public function generarOrden(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_expediente' => ['required', 'uuid', 'exists:expedientes,id_expediente'],
            'id_concepto' => ['required', 'array', 'min:1'],
            'id_concepto.*' => ['uuid', 'exists:conceptos_pago,id_concepto'],
        ], [
            'id_expediente.required' => 'El expediente es obligatorio.',
            'id_expediente.uuid' => 'El expediente debe ser un UUID válido.',
            'id_expediente.exists' => 'El expediente seleccionado no existe.',
            'id_concepto.required' => 'Debe seleccionar al menos un concepto de pago.',
            'id_concepto.array' => 'Los conceptos de pago deben enviarse como una lista.',
            'id_concepto.min' => 'Debe seleccionar al menos un concepto de pago.',
            'id_concepto.*.uuid' => 'Cada concepto debe ser un UUID válido.',
            'id_concepto.*.exists' => 'Uno de los conceptos seleccionados no existe.',
        ]);

        $idsConcepto = array_values(array_unique($validated['id_concepto']));
        $conceptos = ConceptoPago::whereIn('id_concepto', $idsConcepto)
            ->where('activo', true)
            ->get();

        if ($conceptos->count() !== count($idsConcepto)) {
            return response()->json([
                'mensaje' => 'Uno de los conceptos seleccionados no está activo.',
            ], 422);
        }

        $total = round((float) $conceptos->sum('monto'), 2);

        $orden = DB::transaction(function () use ($validated, $conceptos, $total): OrdenPago {
            $orden = OrdenPago::create([
                'id_expediente' => $validated['id_expediente'],
                'numero_orden' => $this->generarNumeroOrden(),
                'monto_total' => $total,
                'estado' => 'PENDIENTE',
            ]);

            foreach ($conceptos as $concepto) {
                DetalleOrdenPago::create([
                    'id_orden_pago' => $orden->id_orden_pago,
                    'id_concepto' => $concepto->id_concepto,
                    'monto' => $concepto->monto,
                ]);
            }

            return $orden->load(self::RELACIONES_ORDEN);
        });

        $this->notificarOrden($orden);

        return response()->json([
            'mensaje' => 'Orden de pago generada correctamente.',
            'orden_pago' => $orden,
        ], 201);
    }

    public function registrarRecibo(Request $request, string $id_orden): JsonResponse
    {
        $validated = $request->validate([
            'numero_recibo' => ['required', 'string', 'max:30', 'unique:recibos,numero_recibo'],
            'fecha_recibo' => ['required', 'date'],
            'monto' => ['required', 'numeric', 'min:0'],
        ], [
            'numero_recibo.required' => 'El número de recibo es obligatorio.',
            'numero_recibo.unique' => 'El número de recibo ya está registrado.',
            'fecha_recibo.required' => 'La fecha del recibo es obligatoria.',
            'fecha_recibo.date' => 'La fecha del recibo no tiene un formato válido.',
            'monto.required' => 'El monto del recibo es obligatorio.',
            'monto.numeric' => 'El monto debe ser un número.',
            'monto.min' => 'El monto no puede ser negativo.',
        ]);

        $orden = OrdenPago::findOrFail($id_orden);

        if (round((float) $validated['monto'], 2) !== round((float) $orden->monto_total, 2)) {
            return response()->json([
                'mensaje' => 'El monto del recibo debe ser igual al total de la orden ('.number_format((float) $orden->monto_total, 2, '.', '').').',
            ], 422);
        }

        if ($orden->recibo()->exists()) {
            return response()->json([
                'mensaje' => 'La orden ya tiene un recibo registrado.',
            ], 422);
        }

        $recibo = Recibo::create([
            'id_orden_pago' => $orden->id_orden_pago,
            'numero_recibo' => $validated['numero_recibo'],
            'fecha_recibo' => $validated['fecha_recibo'],
            'monto' => $validated['monto'],
            'estado' => 'PENDIENTE',
        ]);

        return response()->json([
            'mensaje' => 'Recibo registrado correctamente.',
            'recibo' => $recibo,
        ], 201);
    }

    public function validarRecibo(Request $request, string $id_recibo): JsonResponse
    {
        $recibo = Recibo::findOrFail($id_recibo);

        if ($recibo->estado === 'VALIDADO') {
            return response()->json([
                'mensaje' => 'El recibo ya se encuentra validado.',
                'recibo' => $recibo->load('ordenPago', 'validador'),
            ]);
        }

        DB::transaction(function () use ($recibo, $request): void {
            $recibo->estado = 'VALIDADO';
            $recibo->id_usuario_valida = $request->user()?->id_usuario;
            $recibo->fecha_validacion = now();
            $recibo->save();

            $recibo->ordenPago()->update(['estado' => 'PAGADA']);
        });

        return response()->json([
            'mensaje' => 'Recibo validado correctamente.',
            'recibo' => $recibo->load('ordenPago', 'validador'),
        ]);
    }

    private function notificarOrden(OrdenPago $orden): void
    {
        $postulante = $orden->expediente?->postulante;

        if (! $postulante?->email) {
            return;
        }

        try {
            Mail::to($postulante->email)->send(new AvisoOrdenPago(
                trim($postulante->nombres.' '.$postulante->apellidos),
                $orden->numero_orden,
                number_format((float) $orden->monto_total, 2, '.', '')
            ));
        } catch (Throwable $error) {
            Log::error('No se pudo enviar el aviso de orden de pago.', [
                'id_orden_pago' => $orden->id_orden_pago,
                'numero_orden' => $orden->numero_orden,
                'error' => $error->getMessage(),
            ]);
        }
    }

    private function generarNumeroOrden(): string
    {
        $anio = now()->format('Y');
        $prefijo = "ORD-{$anio}-";
        $ultimoCodigo = OrdenPago::where('numero_orden', 'like', $prefijo.'%')
            ->orderByDesc('numero_orden')
            ->value('numero_orden');

        $secuencia = $ultimoCodigo ? (int) substr($ultimoCodigo, -3) + 1 : 1;

        do {
            $numero = sprintf('%s%03d', $prefijo, $secuencia++);
        } while (OrdenPago::where('numero_orden', $numero)->exists());

        return $numero;
    }
}
