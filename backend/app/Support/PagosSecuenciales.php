<?php

namespace App\Support;

use App\Models\ConceptoPago;
use App\Models\Expediente;
use App\Models\Formulario;
use App\Models\OrdenPago;

class PagosSecuenciales
{
    public const MODALIDAD_SEMESTRALIZADA = 'SEMESTRALIZADA';
    public const MODALIDAD_ANUALIZADA = 'ANUALIZADA';
    public const MODALIDAD_MEDICINA = 'MEDICINA';
    public const MODALIDAD_COMUN = 'COMUN';

    public const MODALIDADES_VALIDAS = [
        self::MODALIDAD_SEMESTRALIZADA,
        self::MODALIDAD_ANUALIZADA,
        self::MODALIDAD_MEDICINA,
    ];

    public static function normalizarModalidad(?string $modalidad, ?Expediente $expediente = null): string
    {
        $valor = strtoupper(trim((string) $modalidad));
        if ($valor === 'MEDICINA_CUP' || $valor === 'MEDICINA') {
            return self::MODALIDAD_MEDICINA;
        }
        if (in_array($valor, self::MODALIDADES_VALIDAS, true)) {
            return $valor;
        }

        return self::detectarModalidad($expediente);
    }

    public static function detectarModalidad(?Expediente $expediente): string
    {
        $carrera = $expediente?->carrera;
        if (! $carrera) {
            return self::MODALIDAD_SEMESTRALIZADA;
        }

        if (trim((string) $carrera->codigo) === '129' || stripos((string) $carrera->nombre, 'medicina') !== false) {
            return self::MODALIDAD_MEDICINA;
        }

        if (strtoupper((string) $carrera->tipo) === 'ANUAL') {
            return self::MODALIDAD_ANUALIZADA;
        }

        return self::MODALIDAD_SEMESTRALIZADA;
    }

    public static function etiquetaModalidad(string $modalidad): string
    {
        return match ($modalidad) {
            self::MODALIDAD_ANUALIZADA => 'Anualizada',
            self::MODALIDAD_MEDICINA => 'Medicina (CUP)',
            default => 'Semestralizada',
        };
    }

    public static function itemsPara(
        int $etapa,
        string $modalidad,
        ?string $descripcion = null,
        ?float $montoVariable = null
    ): array {
        $modalidadNormalizada = self::normalizarModalidad($modalidad);

        $consulta = ConceptoPago::query()
            ->where('activo', true)
            ->where('etapa', $etapa);

        if ($modalidadNormalizada === self::MODALIDAD_MEDICINA || $etapa === 1) {
            $consulta->where('modalidad', $modalidadNormalizada);
        } else {
            $consulta->whereIn('modalidad', [$modalidadNormalizada, self::MODALIDAD_COMUN]);
        }

        $conceptos = $consulta
            ->orderBy('orden')
            ->orderBy('nombre')
            ->get();

        return $conceptos->map(function (ConceptoPago $concepto) use ($etapa, $modalidadNormalizada, $montoVariable): array {
            $esVariable = $etapa === 2 && $modalidadNormalizada === self::MODALIDAD_MEDICINA;
            $monto = $esVariable
                ? round((float) ($montoVariable ?? 0), 2)
                : round((float) $concepto->monto, 2);

            return [
                'id_concepto' => $concepto->id_concepto,
                'nombre' => $concepto->nombre,
                'monto' => $monto,
                'etapa' => (int) $concepto->etapa,
                'modalidad' => $concepto->modalidad,
                'orden' => (int) $concepto->orden,
                'es_comun' => $concepto->modalidad === self::MODALIDAD_COMUN,
                'es_variable' => $esVariable,
            ];
        })->values()->all();
    }

    public static function configuracionModalidades(): array
    {
        $resultado = [];

        foreach (self::MODALIDADES_VALIDAS as $modalidad) {
            $etapa1 = self::itemsPara(1, $modalidad);
            $etapa2 = self::itemsPara(2, $modalidad);

            if ($modalidad === self::MODALIDAD_MEDICINA) {
                $conceptoVar = ConceptoPago::query()
                    ->where('activo', true)
                    ->where('etapa', 2)
                    ->where('modalidad', self::MODALIDAD_MEDICINA)
                    ->orderBy('orden')
                    ->first();

                $etapa2 = $conceptoVar ? [[
                    'id_concepto' => $conceptoVar->id_concepto,
                    'nombre' => $conceptoVar->nombre,
                    'monto' => round((float) $conceptoVar->monto, 2),
                    'etapa' => 2,
                    'modalidad' => self::MODALIDAD_MEDICINA,
                    'orden' => (int) $conceptoVar->orden,
                    'es_comun' => false,
                    'es_variable' => true,
                ]] : [];
            }

            $resultado[$modalidad] = [
                'label' => self::etiquetaModalidad($modalidad),
                'etapa1' => $etapa1,
                'total_etapa1' => round((float) collect($etapa1)->sum('monto'), 2),
                'etapa2' => $etapa2,
                'total_etapa2' => round((float) collect($etapa2)->sum('monto'), 2),
            ];
        }

        return $resultado;
    }

    public static function guardarMetadatos(Expediente $expediente, OrdenPago $orden, array $meta): void
    {
        $expediente->loadMissing(['postulante', 'carrera', 'gestion']);
        $formulario = Formulario::firstOrNew(['id_expediente' => $expediente->id_expediente]);
        $datos = $formulario->exists && is_array($formulario->datos_json)
            ? $formulario->datos_json
            : FichaUagrmData::paraExpediente([], $expediente->carrera, $expediente);

        $registro = trim((string) ($meta['numero_registro'] ?? ''));
        $pagos = is_array($datos['pagos_secuenciales'] ?? null) ? $datos['pagos_secuenciales'] : [];
        $pagos[$orden->id_orden_pago] = [
            'etapa_orden' => (int) ($meta['etapa_orden'] ?? 1),
            'modalidad_pago' => (string) ($meta['modalidad_pago'] ?? self::detectarModalidad($expediente)),
            'numero_registro' => $registro !== '' ? $registro : null,
            'aprobado_cupo_medicina' => (bool) ($meta['aprobado_cupo_medicina'] ?? false),
            'descripcion' => ($meta['descripcion'] ?? null) ?: null,
        ];
        $datos['pagos_secuenciales'] = $pagos;

        if ($registro !== '') {
            if (! is_array($datos['datos_personales'] ?? null)) {
                $datos['datos_personales'] = [];
            }
            $datos['datos_personales']['registro'] = $registro;
        }

        $formulario->datos_json = $datos;
        $formulario->estado ??= 'PENDIENTE';
        $formulario->created_at ??= now();
        $formulario->save();
    }

    public static function metadatosDeOrden(OrdenPago $orden): array
    {
        $orden->loadMissing(['expediente.carrera', 'expediente.formulario', 'conceptos']);
        $expediente = $orden->expediente;
        $pagos = data_get($expediente?->formulario?->datos_json, 'pagos_secuenciales', []);
        $guardado = is_array($pagos) ? ($pagos[$orden->id_orden_pago] ?? null) : null;

        if (is_array($guardado)) {
            $modalidad = self::normalizarModalidad($guardado['modalidad_pago'] ?? null, $expediente);

            return [
                'etapa_orden' => (int) ($guardado['etapa_orden'] ?? 1),
                'modalidad_pago' => $modalidad,
                'modalidad_label' => self::etiquetaModalidad($modalidad),
                'numero_registro' => $guardado['numero_registro'] ?? null,
                'aprobado_cupo_medicina' => (bool) ($guardado['aprobado_cupo_medicina'] ?? false),
                'descripcion' => $guardado['descripcion'] ?? null,
            ];
        }

        $modalidad = self::detectarModalidad($expediente);
        $etapaConcepto = $orden->conceptos->pluck('etapa')->filter()->map(fn ($e) => (int) $e)->first();
        $nombres = $orden->conceptos->pluck('nombre')->filter()->implode(' ');
        $total = round((float) $orden->monto_total, 2);

        $etapa = $etapaConcepto ?: null;
        if ($etapa === null) {
            if (str_contains($nombres, 'Orden 2') || str_contains($nombres, 'Servicio fotográfico') || in_array($total, [270.00, 310.00], true)) {
                $etapa = 2;
            } elseif (str_contains($nombres, 'Orden 1') || in_array($total, [300.00, 700.00], true)) {
                $etapa = 1;
            }
        }

        return [
            'etapa_orden' => $etapa,
            'modalidad_pago' => $modalidad,
            'modalidad_label' => self::etiquetaModalidad($modalidad),
            'numero_registro' => data_get($expediente?->formulario?->datos_json, 'datos_personales.registro'),
            'aprobado_cupo_medicina' => false,
            'descripcion' => null,
        ];
    }

    public static function enriquecerOrden(OrdenPago $orden): OrdenPago
    {
        $meta = self::metadatosDeOrden($orden);
        $orden->setAttribute('etapa_orden', $meta['etapa_orden']);
        $orden->setAttribute('modalidad_pago', $meta['modalidad_pago']);
        $orden->setAttribute('modalidad_label', $meta['modalidad_label']);
        $orden->setAttribute('numero_registro', $meta['numero_registro']);
        $orden->setAttribute('aprobado_cupo_medicina', $meta['aprobado_cupo_medicina']);

        return $orden;
    }

    public static function resumenExpediente(Expediente $expediente): array
    {
        $expediente->loadMissing([
            'carrera',
            'formulario',
            'ordenesPago.recibo',
            'ordenesPago.conceptos',
        ]);

        $ordenes = $expediente->ordenesPago
            ->sortBy('created_at')
            ->values()
            ->map(function (OrdenPago $orden) use ($expediente) {
                $orden->setRelation('expediente', $expediente);

                return self::enriquecerOrden($orden);
            });

        $esAceptada = fn (?OrdenPago $orden): bool => $orden !== null
            && $orden->estado === 'PAGADA'
            && $orden->recibo?->estado === 'VALIDADO';

        $noAnuladas = $ordenes->filter(fn (OrdenPago $o) => $o->estado !== 'ANULADA')->values();

        $orden1 = $noAnuladas->first(fn (OrdenPago $o) => (int) $o->getAttribute('etapa_orden') === 1);
        $orden2 = $noAnuladas->first(fn (OrdenPago $o) => (int) $o->getAttribute('etapa_orden') === 2);

        // Respaldo para órdenes legacy sin etiqueta explícita de etapa: asignar por orden cronológico
        $legacy = $noAnuladas->filter(fn (OrdenPago $o) => $o->getAttribute('etapa_orden') === null)->values();
        if (! $orden1 && $legacy->isNotEmpty()) {
            $orden1 = $legacy->shift();
            $orden1->setAttribute('etapa_orden', 1);
        }
        if (! $orden2 && $legacy->isNotEmpty()) {
            $orden2 = $legacy->shift();
            $orden2->setAttribute('etapa_orden', 2);
        }

        $orden1Aceptada = $esAceptada($orden1);
        $orden2Aceptada = $esAceptada($orden2);
        $ambosValidados = $orden1Aceptada && $orden2Aceptada;

        if ($ambosValidados) {
            $estadoSecuencial = 'COMPLETADO';
            $mensajePostulante = '¡Ambos pagos validados! Ya quedaste registrado oficialmente en la Universidad.';
        } elseif ($orden1Aceptada) {
            $estadoSecuencial = $orden2 ? 'ORDEN_2_PENDIENTE' : 'ESPERANDO_ORDEN_2';
            $mensajePostulante = 'Tu primer recibo fue aceptado. Cuando llegue tu N° de Registro (o se publiquen cupos en Medicina) se habilitará tu segunda orden de pago.';
        } elseif ($orden1) {
            $estadoSecuencial = 'ORDEN_1_PENDIENTE';
            $mensajePostulante = 'Tienes pendiente el Pago 1 (Matrícula Inicial / Derecho CUP). Paga en caja y presenta tu recibo en ventanilla.';
        } else {
            $estadoSecuencial = 'SIN_ORDENES';
            $mensajePostulante = 'Aún no tienes órdenes de pago emitidas. Una vez aprobada tu revisión de documentos se generará tu Pago 1.';
        }

        return [
            'modalidad_sugerida' => self::detectarModalidad($expediente),
            'orden1' => $orden1,
            'orden1_aceptada' => $orden1Aceptada,
            'orden2' => $orden2,
            'orden2_aceptada' => $orden2Aceptada,
            'ambos_validados' => $ambosValidados,
            'estado_secuencial' => $estadoSecuencial,
            'mensaje_postulante' => $mensajePostulante,
        ];
    }
}
