<?php

namespace App\Http\Controllers;

use App\Mail\AvisoOrdenPago;
use App\Models\Auditoria;
use App\Models\ConceptoPago;
use App\Models\DetalleOrdenPago;
use App\Models\OrdenPago;
use App\Models\Recibo;
use App\Models\SecuenciaOrdenPago;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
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

    public function descargarPdf(Request $request, string $id)
    {
        $orden = OrdenPago::with(self::RELACIONES_ORDEN)->findOrFail($id);

        $pdf = PDF::loadView('pdf.orden_pago', ['orden' => $orden]);

        Auditoria::registrar(
            'descargar_orden_pago_pdf',
            'ordenes_pago',
            $orden->id_orden_pago,
            "Orden de pago {$orden->numero_orden} descargada en PDF.",
            $request->user()?->id_usuario
        );

        return $pdf->download('orden.pdf');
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
            $numeroOrden = $this->generarNumeroOrden();

            $orden = OrdenPago::create([
                'id_expediente' => $validated['id_expediente'],
                'numero_orden' => $numeroOrden,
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

        Auditoria::registrar(
            'crear_orden_pago',
            'ordenes_pago',
            $orden->id_orden_pago,
            "Orden {$orden->numero_orden} generada. Total: {$total}. Conceptos: ".$conceptos->pluck('nombre')->implode(', '),
            $request->user()?->id_usuario
        );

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
            'observar_diferencia' => ['sometimes', 'boolean'],
            'motivo_observacion' => ['nullable', 'string', 'max:500'],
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

        if ($orden->recibo()->exists()) {
            return response()->json([
                'mensaje' => 'La orden ya tiene un recibo registrado.',
            ], 422);
        }

        $montoRecibo = round((float) $validated['monto'], 2);
        $totalOrden = round((float) $orden->monto_total, 2);
        $hayDiferencia = $montoRecibo !== $totalOrden;
        $estado = 'PENDIENTE';
        $motivoObservacion = null;

        if ($hayDiferencia) {
            if (! ($validated['observar_diferencia'] ?? false)) {
                return response()->json([
                    'mensaje' => 'El monto del recibo difiere del total de la orden ('.number_format($totalOrden, 2, '.', '').'). Marque "Registrar como observado" para guardarlo o corrija el monto.',
                ], 422);
            }

            $estado = 'OBSERVADO';
            $motivoObservacion = $validated['motivo_observacion']
                ?? "Monto del recibo {$montoRecibo} difiere del total de la orden {$totalOrden}.";
        }

        $recibo = Recibo::create([
            'id_orden_pago' => $orden->id_orden_pago,
            'numero_recibo' => $validated['numero_recibo'],
            'fecha_recibo' => $validated['fecha_recibo'],
            'monto' => $validated['monto'],
            'estado' => $estado,
            'motivo_observacion' => $motivoObservacion,
        ]);

        Auditoria::registrar(
            'registrar_recibo',
            'recibos',
            $recibo->id_recibo,
            "Recibo {$recibo->numero_recibo} registrado para la orden {$orden->numero_orden}. Estado: {$estado}. Monto: {$montoRecibo}.",
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => $hayDiferencia
                ? 'Recibo registrado como observado por diferencia de importe.'
                : 'Recibo registrado correctamente.',
            'recibo' => $recibo,
        ], 201);
    }

    public function validarRecibo(Request $request, string $id_recibo): JsonResponse
    {
        $recibo = Recibo::with('ordenPago.expediente')->findOrFail($id_recibo);

        if ($recibo->estado === 'VALIDADO') {
            return response()->json([
                'mensaje' => 'El recibo ya se encuentra validado.',
                'recibo' => $recibo->load('ordenPago', 'validador'),
            ]);
        }

        $orden = $recibo->ordenPago;
        $montoRecibo = round((float) $recibo->monto, 2);
        $totalOrden = round((float) ($orden?->monto_total ?? 0), 2);

        if ($montoRecibo !== $totalOrden) {
            return response()->json([
                'mensaje' => 'No se puede validar: el importe del recibo ('.number_format($montoRecibo, 2, '.', '')
                    .') no coincide con el total de la orden ('.number_format($totalOrden, 2, '.', '').').',
            ], 422);
        }

        DB::transaction(function () use ($recibo, $orden, $request): void {
            $recibo->estado = 'VALIDADO';
            $recibo->id_usuario_valida = $request->user()?->id_usuario;
            $recibo->fecha_validacion = now();
            $recibo->save();

            $orden?->update(['estado' => 'PAGADA']);

            $expediente = $orden?->expediente;
            if ($expediente) {
                $expediente->update(['estado' => 'LISTO_REGISTRO']);
            }
        });

        Auditoria::registrar(
            'validar_recibo',
            'recibos',
            $recibo->id_recibo,
            "Recibo {$recibo->numero_recibo} validado. Orden {$orden?->numero_orden}. Expediente actualizado a LISTO_REGISTRO.",
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Recibo validado correctamente.',
            'recibo' => $recibo->load('ordenPago', 'validador'),
        ]);
    }

    public function observarRecibo(Request $request, string $id_recibo): JsonResponse
    {
        $validated = $request->validate([
            'motivo' => ['required', 'string', 'max:500'],
        ], [
            'motivo.required' => 'El motivo de la observación es obligatorio.',
        ]);

        $recibo = Recibo::with('ordenPago')->findOrFail($id_recibo);

        $recibo->update([
            'estado' => 'OBSERVADO',
            'motivo_observacion' => $validated['motivo'],
            'id_usuario_valida' => null,
            'fecha_validacion' => null,
        ]);

        Auditoria::registrar(
            'observar_recibo',
            'recibos',
            $recibo->id_recibo,
            "Recibo {$recibo->numero_recibo} observado. Motivo: {$validated['motivo']}",
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Recibo observado correctamente.',
            'recibo' => $recibo->load('ordenPago', 'validador'),
        ]);
    }

    public function corregirRecibo(Request $request, string $id_recibo): JsonResponse
    {
        $recibo = Recibo::findOrFail($id_recibo);

        if ($recibo->estado === 'VALIDADO') {
            return response()->json([
                'mensaje' => 'No se puede corregir un recibo ya validado.',
            ], 422);
        }

        $validated = $request->validate([
            'numero_recibo' => [
                'sometimes',
                'required',
                'string',
                'max:30',
                Rule::unique('recibos', 'numero_recibo')->ignore($recibo->id_recibo, 'id_recibo'),
            ],
            'monto' => ['sometimes', 'required', 'numeric', 'min:0'],
        ], [
            'numero_recibo.unique' => 'El número de recibo ya está registrado.',
            'monto.numeric' => 'El monto debe ser un número.',
            'monto.min' => 'El monto no puede ser negativo.',
        ]);

        if (! array_key_exists('numero_recibo', $validated) && ! array_key_exists('monto', $validated)) {
            return response()->json([
                'mensaje' => 'Debe enviar al menos el número de recibo o el monto a corregir.',
            ], 422);
        }

        $anterior = [
            'numero_recibo' => (string) $recibo->numero_recibo,
            'monto' => (string) $recibo->monto,
        ];

        $recibo->update($validated);
        $recibo->refresh();

        $nuevo = [
            'numero_recibo' => (string) $recibo->numero_recibo,
            'monto' => (string) $recibo->monto,
        ];

        Auditoria::registrar(
            'corregir_recibo',
            'recibos',
            $recibo->id_recibo,
            'Corrección de recibo. Valores anteriores: '.json_encode($anterior, JSON_UNESCAPED_UNICODE)
                .'. Valores nuevos: '.json_encode($nuevo, JSON_UNESCAPED_UNICODE),
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Recibo corregido correctamente.',
            'recibo' => $recibo->load('ordenPago', 'validador'),
        ]);
    }

    public function anularOrden(Request $request, string $id_orden): JsonResponse
    {
        $validated = $request->validate([
            'motivo' => ['required', 'string', 'max:500'],
        ], [
            'motivo.required' => 'El motivo de la anulación es obligatorio.',
        ]);

        $orden = OrdenPago::findOrFail($id_orden);

        if ($orden->estado === 'ANULADA') {
            return response()->json([
                'mensaje' => 'La orden ya se encuentra anulada.',
                'orden_pago' => $orden->load(self::RELACIONES_ORDEN),
            ]);
        }

        $estadoAnterior = $orden->estado;
        $orden->update([
            'estado' => 'ANULADA',
            'motivo_anulacion' => $validated['motivo'],
        ]);

        Auditoria::registrar(
            'anular_orden_pago',
            'ordenes_pago',
            $orden->id_orden_pago,
            "Orden {$orden->numero_orden} anulada. Estado anterior: {$estadoAnterior}. Motivo: {$validated['motivo']}",
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Orden de pago anulada correctamente.',
            'orden_pago' => $orden->load(self::RELACIONES_ORDEN),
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

        try {
            $secuencia = SecuenciaOrdenPago::firstOrCreate(
                ['anio' => $anio],
                ['ultimo_numero' => 0]
            );
        } catch (QueryException) {
            $secuencia = SecuenciaOrdenPago::where('anio', $anio)->firstOrFail();
        }

        $secuencia = SecuenciaOrdenPago::whereKey($secuencia->id_secuencia)
            ->lockForUpdate()
            ->firstOrFail();

        $secuencia->ultimo_numero = (int) $secuencia->ultimo_numero + 1;
        $secuencia->save();

        $numero = sprintf('ORD-%s-%03d', $anio, $secuencia->ultimo_numero);

        while (OrdenPago::where('numero_orden', $numero)->exists()) {
            $secuencia->ultimo_numero = (int) $secuencia->ultimo_numero + 1;
            $secuencia->save();
            $numero = sprintf('ORD-%s-%03d', $anio, $secuencia->ultimo_numero);
        }

        return $numero;
    }
}
