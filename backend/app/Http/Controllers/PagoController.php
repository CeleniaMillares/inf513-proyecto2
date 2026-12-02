<?php

namespace App\Http\Controllers;

use App\Events\ExpedienteEstadoCambiado;
use App\Mail\AvisoOrdenPago;
use App\Models\Alerta;
use App\Models\Auditoria;
use App\Models\ConceptoPago;
use App\Models\Expediente;
use App\Models\OrdenPago;
use App\Models\Recibo;
use App\Models\SecuenciaOrdenPago;
use App\Support\PagosSecuenciales;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Throwable;

class PagoController extends Controller
{
    private const RELACIONES_ORDEN = [
        'conceptos',
        'expediente:id_expediente,id_postulante,id_carrera,id_gestion,codigo_expediente,codigo_preregistro,estado',
        'expediente.postulante:id_postulante,ci,nombres,apellidos,email',
        'expediente.carrera:id_carrera,codigo,plan,nombre,tipo',
        'expediente.gestion:id_gestion,nombre,tipo',
        'expediente.formulario:id_formulario,id_expediente,datos_json',
        'recibo.usuarioRegistra:id_usuario,nombres,apellidos',
        'recibo.validador:id_usuario,nombres,apellidos',
    ];

    public function index(): JsonResponse
    {
        $ordenes = OrdenPago::query()
            ->with(self::RELACIONES_ORDEN)
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (OrdenPago $orden) => PagosSecuenciales::enriquecerOrden($orden));

        return response()->json(['ordenes_pago' => $ordenes]);
    }

    public function show(string $id): JsonResponse
    {
        $orden = OrdenPago::with(self::RELACIONES_ORDEN)->findOrFail($id);

        return response()->json(['orden_pago' => PagosSecuenciales::enriquecerOrden($orden)]);
    }

    public function descargarPdf(Request $request, string $id)
    {
        $orden = OrdenPago::with(self::RELACIONES_ORDEN)->findOrFail($id);
        $meta = PagosSecuenciales::metadatosDeOrden($orden);

        $pdf = PDF::loadView('pdf.orden_pago', ['orden' => $orden, 'meta' => $meta]);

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
        if (
            $request->filled('numero_orden')
            || $request->filled('etapa_orden')
            || $request->filled('modalidad_pago')
        ) {
            return $this->emitirOrden($request);
        }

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

        $expediente = Expediente::findOrFail($validated['id_expediente']);
        $expediente->verificarNoCerrado();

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
                $orden->conceptos()->attach($concepto->id_concepto, [
                    'id_detalle' => (string) Str::uuid(),
                    'monto' => $concepto->monto,
                ]);
            }

            return PagosSecuenciales::enriquecerOrden($orden->load(self::RELACIONES_ORDEN));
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

    public function emitirOrden(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_expediente' => ['required', 'uuid', 'exists:expedientes,id_expediente'],
            'numero_orden' => ['nullable', 'integer', Rule::in([1, 2])],
            'etapa_orden' => ['nullable', 'integer', Rule::in([1, 2])],
            'modalidad_pago' => [
                'required',
                'string',
                Rule::in(['SEMESTRALIZADA', 'ANUALIZADA', 'MEDICINA', 'MEDICINA_CUP']),
            ],
            'descripcion' => ['nullable', 'string', 'max:100'],
            'numero_registro' => ['nullable', 'string', 'max:30'],
            'aprobado_cupo_medicina' => ['nullable', 'boolean'],
            'monto_variable' => ['nullable', 'numeric', 'gt:0', 'max:999999'],
        ], [
            'id_expediente.required' => 'El expediente es obligatorio.',
            'id_expediente.uuid' => 'El expediente debe ser un UUID válido.',
            'id_expediente.exists' => 'El expediente seleccionado no existe.',
            'numero_orden.in' => 'El número de etapa de orden debe ser 1 o 2.',
            'etapa_orden.in' => 'La etapa de la orden debe ser 1 o 2.',
            'modalidad_pago.required' => 'Debe seleccionar la modalidad de cobro.',
            'modalidad_pago.in' => 'La modalidad de cobro seleccionada no es válida.',
            'descripcion.max' => 'La descripción no puede superar los 100 caracteres.',
            'numero_registro.max' => 'El N° de Registro no puede superar los 30 caracteres.',
            'monto_variable.numeric' => 'El monto variable debe ser un número válido.',
            'monto_variable.gt' => 'El monto variable debe ser mayor a 0 Bs.',
        ]);

        $etapa = (int) ($validated['numero_orden'] ?? $validated['etapa_orden'] ?? 1);
        $idUsuario = $request->user()?->id_usuario;

        $resultado = DB::transaction(function () use ($validated, $etapa, $request) {
            $expediente = Expediente::with(['carrera', 'formulario', 'ordenesPago.recibo', 'ordenesPago.conceptos'])
                ->lockForUpdate()
                ->findOrFail($validated['id_expediente']);
            $expediente->verificarNoCerrado();

            $modalidad = PagosSecuenciales::normalizarModalidad($validated['modalidad_pago'], $expediente);
            $resumen = PagosSecuenciales::resumenExpediente($expediente);

            if ($etapa === 1) {
                if ($resumen['orden1_aceptada']) {
                    return response()->json([
                        'mensaje' => 'La Orden de Pago 1 ya fue pagada y su recibo fue aceptado. No se puede volver a emitir otra Orden de Pago 1.',
                    ], 422);
                }

                if ($resumen['orden1'] !== null) {
                    return response()->json([
                        'mensaje' => 'Ya existe una Orden de Pago 1 pendiente para este expediente ('.$resumen['orden1']->numero_orden.'). Registre su recibo o anúlela antes de emitir otra.',
                    ], 422);
                }
            } else {
                if (! $resumen['orden1_aceptada']) {
                    return response()->json([
                        'mensaje' => 'La Orden de Pago 2 solo se habilita cuando la Orden de Pago 1 ya tiene su recibo validado y aceptado.',
                    ], 422);
                }

                if ($resumen['orden2_aceptada']) {
                    return response()->json([
                        'mensaje' => 'La Orden de Pago 2 ya fue pagada y su recibo fue aceptado. No se puede volver a emitir otra Orden de Pago 2.',
                    ], 422);
                }

                if ($resumen['orden2'] !== null) {
                    return response()->json([
                        'mensaje' => 'Ya existe una Orden de Pago 2 pendiente para este expediente ('.$resumen['orden2']->numero_orden.'). Registre su recibo o anúlela antes de emitir otra.',
                    ], 422);
                }

                if ($modalidad === PagosSecuenciales::MODALIDAD_MEDICINA) {
                    $tieneCupo = filter_var($validated['aprobado_cupo_medicina'] ?? false, FILTER_VALIDATE_BOOLEAN);
                    if (! $tieneCupo) {
                        return response()->json([
                            'mensaje' => 'En Medicina (CUP), la Orden de Pago 2 solo se habilita si marca que el postulante obtuvo cupo por nota en el CUP.',
                        ], 422);
                    }

                    $montoVariable = isset($validated['monto_variable']) ? round((float) $validated['monto_variable'], 2) : 0.0;
                    if ($montoVariable <= 0) {
                        return response()->json([
                            'mensaje' => 'Debe ingresar un monto válido mayor a 0 Bs. para la Orden de Pago 2 de Medicina (CUP).',
                        ], 422);
                    }
                }
            }

            $items = PagosSecuenciales::itemsPara(
                $etapa,
                $modalidad,
                $validated['descripcion'] ?? null,
                isset($validated['monto_variable']) ? (float) $validated['monto_variable'] : null
            );
            $total = round((float) collect($items)->sum('monto'), 2);
            $numeroOrden = $this->generarNumeroOrden();

            $orden = OrdenPago::create([
                'id_expediente' => $expediente->id_expediente,
                'numero_orden' => $numeroOrden,
                'monto_total' => $total,
                'estado' => 'PENDIENTE',
            ]);

            foreach ($items as $item) {
                $concepto = ConceptoPago::firstOrCreate(
                    [
                        'nombre' => $item['nombre'],
                        'monto' => $item['monto'],
                    ],
                    ['activo' => true]
                );

                $orden->conceptos()->attach($concepto->id_concepto, [
                    'id_detalle' => (string) Str::uuid(),
                    'monto' => $item['monto'],
                ]);
            }

            PagosSecuenciales::guardarMetadatos($expediente, $orden, [
                'etapa_orden' => $etapa,
                'modalidad_pago' => $modalidad,
                'numero_registro' => $validated['numero_registro'] ?? null,
                'aprobado_cupo_medicina' => $validated['aprobado_cupo_medicina'] ?? false,
                'descripcion' => $validated['descripcion'] ?? null,
            ]);

            return [
                'orden' => PagosSecuenciales::enriquecerOrden($orden->load(self::RELACIONES_ORDEN)),
                'etiqueta_modalidad' => PagosSecuenciales::etiquetaModalidad($modalidad),
                'total' => $total,
            ];
        });

        if ($resultado instanceof JsonResponse) {
            return $resultado;
        }

        $orden = $resultado['orden'];

        Auditoria::registrar(
            'crear_orden_pago',
            'ordenes_pago',
            $orden->id_orden_pago,
            "Orden {$orden->numero_orden} (Etapa {$etapa} · {$resultado['etiqueta_modalidad']}) generada. Total: ".number_format($resultado['total'], 2, '.', '').' Bs.',
            $idUsuario
        );

        $this->notificarOrden($orden);

        return response()->json([
            'mensaje' => "Orden de Pago {$etapa} generada correctamente.",
            'orden_pago' => $orden,
        ], 201);
    }

    public function registrarRecibo(Request $request, string $id_orden): JsonResponse
    {
        if ($request->boolean('confirmar_pago')) {
            return $this->confirmarPago($request, $id_orden);
        }

        $orden = OrdenPago::with('expediente')->findOrFail($id_orden);
        $orden->expediente?->verificarNoCerrado();

        if ($orden->estado !== 'PENDIENTE') {
            $mensajeEstado = $orden->estado === 'ANULADA'
                ? 'No se puede registrar un recibo para una orden de pago anulada.'
                : 'No se puede registrar un recibo para una orden de pago que ya se encuentra pagada.';

            return response()->json([
                'mensaje' => $mensajeEstado,
            ], 422);
        }

        if ($orden->recibo()->exists()) {
            return response()->json([
                'mensaje' => 'La orden ya tiene un recibo registrado.',
            ], 422);
        }

        $validated = $request->validate([
            'numero_recibo' => ['nullable', 'string', 'max:30', 'unique:recibos,numero_recibo'],
            'fecha_recibo' => ['nullable', 'date'],
            'monto' => ['nullable', 'numeric', 'gt:0'],
            'observar_diferencia' => ['sometimes', 'boolean'],
            'motivo_observacion' => ['nullable', 'string', 'max:500'],
        ], [
            'numero_recibo.unique' => 'El número de recibo ya está registrado.',
            'fecha_recibo.date' => 'La fecha del recibo no tiene un formato válido.',
            'monto.numeric' => 'El monto debe ser un número.',
            'monto.gt' => 'El monto del recibo debe ser mayor a 0.',
        ]);

        $numeroRecibo = trim((string) ($validated['numero_recibo'] ?? ''));
        if ($numeroRecibo === '') {
            $numeroRecibo = $this->generarNumeroReciboUnico($orden);
        }

        $fechaRecibo = $validated['fecha_recibo'] ?? now()->toDateString();
        $totalOrden = round((float) $orden->monto_total, 2);
        $montoRecibo = isset($validated['monto']) ? round((float) $validated['monto'], 2) : $totalOrden;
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

        $idUsuarioRegistra = $request->user()?->id_usuario;

        $recibo = Recibo::create([
            'id_orden_pago' => $orden->id_orden_pago,
            'numero_recibo' => $numeroRecibo,
            'fecha_recibo' => $fechaRecibo,
            'monto' => $montoRecibo,
            'estado' => $estado,
            'motivo_observacion' => $motivoObservacion,
            'id_usuario_registra' => $idUsuarioRegistra,
        ]);

        Auditoria::registrar(
            'registrar_recibo',
            'recibos',
            $recibo->id_recibo,
            "Recibo {$recibo->numero_recibo} registrado para la orden {$orden->numero_orden}. Estado: {$estado}. Monto: {$montoRecibo}.",
            $idUsuarioRegistra
        );

        return response()->json([
            'mensaje' => $hayDiferencia
                ? 'Recibo registrado como observado por diferencia de importe.'
                : 'Recibo registrado correctamente.',
            'recibo' => $recibo->load('usuarioRegistra', 'validador'),
        ], 201);
    }

    public function confirmarPago(Request $request, string $id_orden): JsonResponse
    {
        $orden = OrdenPago::with(['expediente', 'recibo'])->findOrFail($id_orden);
        $orden->expediente?->verificarNoCerrado();

        if ($orden->estado === 'PAGADA') {
            return response()->json([
                'mensaje' => 'Esta orden de pago ya fue pagada y se encuentra bloqueada permanentemente.',
            ], 422);
        }

        if ($orden->estado === 'ANULADA') {
            return response()->json([
                'mensaje' => 'No se puede confirmar el pago de una orden de pago anulada.',
            ], 422);
        }

        $reciboExistente = $orden->recibo;

        $validated = $request->validate([
            'numero_recibo' => [
                'nullable',
                'string',
                'max:30',
                Rule::unique('recibos', 'numero_recibo')->ignore($reciboExistente?->id_recibo, 'id_recibo'),
            ],
        ], [
            'numero_recibo.max' => 'El número de recibo de caja no puede superar los 30 caracteres.',
            'numero_recibo.unique' => 'El número de recibo de caja ya está registrado en otra orden.',
        ]);

        $numeroReciboInput = trim((string) ($validated['numero_recibo'] ?? ''));
        $numeroRecibo = $numeroReciboInput !== ''
            ? $numeroReciboInput
            : ($reciboExistente?->numero_recibo ?: $this->generarNumeroReciboUnico($orden));

        $montoOrden = round((float) $orden->monto_total, 2);
        $fechaActual = now()->toDateString();
        $idUsuarioActual = $request->user()?->id_usuario;

        $recibo = DB::transaction(function () use (
            $orden,
            $reciboExistente,
            $numeroRecibo,
            $fechaActual,
            $montoOrden,
            $idUsuarioActual,
            $request
        ): Recibo {
            if ($reciboExistente) {
                $reciboExistente->update([
                    'numero_recibo' => $numeroRecibo,
                    'fecha_recibo' => $reciboExistente->fecha_recibo ?: $fechaActual,
                    'monto' => $montoOrden,
                    'estado' => 'VALIDADO',
                    'motivo_observacion' => null,
                    'id_usuario_registra' => $reciboExistente->id_usuario_registra ?? $idUsuarioActual,
                    'id_usuario_valida' => $idUsuarioActual,
                    'fecha_validacion' => now(),
                ]);
                $recibo = $reciboExistente->fresh();
            } else {
                $recibo = Recibo::create([
                    'id_orden_pago' => $orden->id_orden_pago,
                    'numero_recibo' => $numeroRecibo,
                    'fecha_recibo' => $fechaActual,
                    'monto' => $montoOrden,
                    'estado' => 'VALIDADO',
                    'motivo_observacion' => null,
                    'id_usuario_registra' => $idUsuarioActual,
                    'id_usuario_valida' => $idUsuarioActual,
                    'fecha_validacion' => now(),
                ]);
            }

            $orden->update(['estado' => 'PAGADA']);
            $this->actualizarExpedienteTrasPago($orden, $idUsuarioActual, $request->ip());

            return $recibo;
        });

        $ordenActualizada = PagosSecuenciales::enriquecerOrden($orden->fresh(self::RELACIONES_ORDEN));

        Auditoria::registrar(
            'confirmar_pago_orden',
            'ordenes_pago',
            $orden->id_orden_pago,
            "Pago confirmado para orden {$orden->numero_orden} con recibo {$recibo->numero_recibo}. Monto: ".number_format($montoOrden, 2, '.', '').' Bs.',
            $idUsuarioActual
        );

        return response()->json([
            'mensaje' => "Pago confirmado correctamente (Recibo {$recibo->numero_recibo}). La orden queda pagada y bloqueada.",
            'orden_pago' => $ordenActualizada,
            'recibo' => $recibo->load('usuarioRegistra', 'validador'),
            'expediente' => $ordenActualizada->expediente?->fresh(['postulante', 'carrera']),
        ]);
    }

    public function validarRecibo(Request $request, string $id_recibo): JsonResponse
    {
        $recibo = Recibo::with('ordenPago.expediente')->findOrFail($id_recibo);
        $recibo->ordenPago?->expediente?->verificarNoCerrado();

        if ($recibo->estado === 'VALIDADO') {
            return response()->json([
                'mensaje' => 'El recibo ya se encuentra validado.',
            ], 422);
        }

        $orden = $recibo->ordenPago;

        if ($orden?->estado === 'ANULADA') {
            return response()->json([
                'mensaje' => 'No se puede validar un recibo asociado a una orden anulada.',
            ], 422);
        }

        $idUsuarioActual = $request->user()?->id_usuario;
        if ($recibo->id_usuario_registra !== null && $recibo->id_usuario_registra === $idUsuarioActual) {
            Auditoria::registrar(
                'validar_recibo',
                'recibos',
                $recibo->id_recibo,
                "Validación bloqueada por separación de funciones en recibo {$recibo->numero_recibo}.",
                $idUsuarioActual,
                'FALLO'
            );

            return response()->json([
                'mensaje' => 'Por separación de funciones, el usuario que registró el recibo no puede validarlo.',
            ], 403);
        }

        $montoRecibo = round((float) $recibo->monto, 2);
        $totalOrden = round((float) ($orden?->monto_total ?? 0), 2);

        if ($montoRecibo !== $totalOrden) {
            return response()->json([
                'mensaje' => 'No se puede validar: el importe del recibo ('.number_format($montoRecibo, 2, '.', '')
                    .') no coincide con el total de la orden ('.number_format($totalOrden, 2, '.', '').').',
            ], 422);
        }

        DB::transaction(function () use ($recibo, $orden, $request, $idUsuarioActual): void {
            $recibo->estado = 'VALIDADO';
            $recibo->id_usuario_valida = $idUsuarioActual;
            $recibo->fecha_validacion = now();
            $recibo->save();

            $orden?->update(['estado' => 'PAGADA']);

            $this->actualizarExpedienteTrasPago($orden, $idUsuarioActual, $request->ip());
        });

        Auditoria::registrar(
            'validar_recibo',
            'recibos',
            $recibo->id_recibo,
            "Recibo {$recibo->numero_recibo} validado. Orden {$orden?->numero_orden} actualizada a PAGADA.",
            $idUsuarioActual
        );

        return response()->json([
            'mensaje' => 'Recibo validado correctamente.',
            'recibo' => $recibo->load('ordenPago', 'usuarioRegistra', 'validador'),
            'expediente' => $orden?->expediente?->fresh(),
        ]);
    }

    public function observarRecibo(Request $request, string $id_recibo): JsonResponse
    {
        $recibo = Recibo::with('ordenPago.expediente')->findOrFail($id_recibo);
        $recibo->ordenPago?->expediente?->verificarNoCerrado();

        if ($recibo->estado === 'VALIDADO') {
            return response()->json([
                'mensaje' => 'No se puede observar un recibo que ya fue validado.',
            ], 422);
        }

        $validated = $request->validate([
            'motivo' => ['required', 'string', 'max:500'],
        ], [
            'motivo.required' => 'El motivo de la observación es obligatorio.',
        ]);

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
            'recibo' => $recibo->load('ordenPago', 'usuarioRegistra', 'validador'),
        ]);
    }

    public function corregirRecibo(Request $request, string $id_recibo): JsonResponse
    {
        $recibo = Recibo::with('ordenPago.expediente')->findOrFail($id_recibo);
        $recibo->ordenPago?->expediente?->verificarNoCerrado();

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
            'monto' => ['sometimes', 'required', 'numeric', 'gt:0'],
        ], [
            'numero_recibo.unique' => 'El número de recibo ya está registrado.',
            'monto.numeric' => 'El monto debe ser un número.',
            'monto.gt' => 'El monto debe ser mayor a 0.',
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
            'recibo' => $recibo->load('ordenPago', 'usuarioRegistra', 'validador'),
        ]);
    }

    public function anularOrden(Request $request, string $id_orden): JsonResponse
    {
        $orden = OrdenPago::with(['expediente', 'recibo'])->findOrFail($id_orden);
        $orden->expediente?->verificarNoCerrado();

        $validated = $request->validate([
            'motivo' => ['required', 'string', 'max:500'],
        ], [
            'motivo.required' => 'El motivo de la anulación es obligatorio.',
        ]);

        if ($orden->estado === 'ANULADA') {
            return response()->json([
                'mensaje' => 'La orden de pago ya se encuentra anulada.',
            ], 422);
        }

        if ($orden->recibo?->estado === 'VALIDADO') {
            return response()->json([
                'mensaje' => 'No se puede anular una orden de pago que cuenta con un recibo validado.',
            ], 422);
        }

        if ($orden->estado === 'PAGADA') {
            return response()->json([
                'mensaje' => 'No se puede anular una orden de pago que ya se encuentra pagada.',
            ], 422);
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

    private function actualizarExpedienteTrasPago(?OrdenPago $orden, ?string $idUsuarioActual, ?string $ip): void
    {
        $expediente = $orden?->expediente;
        if (! $expediente) {
            return;
        }

        $expediente->recalcularEstadoSegunCotejo($idUsuarioActual, $ip);
        $expediente->refresh();
        $expediente->unsetRelation('ordenesPago');

        $resumen = PagosSecuenciales::resumenExpediente($expediente);
        $hayPendientesOObservados = OrdenPago::where('id_expediente', $expediente->id_expediente)
            ->where('estado', 'PENDIENTE')
            ->exists()
            || Recibo::whereIn('estado', ['PENDIENTE', 'OBSERVADO'])
                ->whereHas('ordenPago', fn ($query) => $query
                    ->where('id_expediente', $expediente->id_expediente)
                    ->whereIn('estado', ['PENDIENTE', 'PAGADA']))
                ->exists();
        $hayAlertasAbiertas = Alerta::where('id_expediente', $expediente->id_expediente)
            ->where('resuelta', false)
            ->exists();

        if (
            $resumen['ambos_validados']
            && ! $hayPendientesOObservados
            && ! $hayAlertasAbiertas
            && $expediente->estado === 'APROBADO'
        ) {
            $estadoAnterior = $expediente->estado;
            $expediente->update([
                'estado' => 'LISTO_REGISTRO',
                'id_usuario_cierre' => $idUsuarioActual,
                'fecha_cierre' => now(),
            ]);

            event(new ExpedienteEstadoCambiado(
                $expediente,
                $estadoAnterior,
                'LISTO_REGISTRO',
                $idUsuarioActual,
                $ip,
                'Expediente marcado como Listo para Registro tras validar ambas órdenes de pago.'
            ));

            Auditoria::registrar(
                'CERRAR_EXPEDIENTE_PAGOS',
                'expedientes',
                $expediente->id_expediente,
                'Expediente actualizado automáticamente a LISTO_REGISTRO al validar Orden 1 y Orden 2.',
                $idUsuarioActual
            );
        }
    }

    private function generarNumeroReciboUnico(OrdenPago $orden): string
    {
        $base = preg_replace('/^ORD-/i', 'REC-', (string) $orden->numero_orden) ?: 'REC-'.now()->format('Ymd');
        $candidato = mb_substr($base, 0, 30);
        $sufijo = 1;

        while (Recibo::where('numero_recibo', $candidato)->exists()) {
            $extra = '-'.$sufijo;
            $candidato = mb_substr($base, 0, 30 - strlen($extra)).$extra;
            $sufijo++;
        }

        return $candidato;
    }
}
