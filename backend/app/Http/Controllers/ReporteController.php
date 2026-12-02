<?php

namespace App\Http\Controllers;

use App\Exports\ExpedientesCompletoExport;
use App\Exports\ExpedientesExport;
use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Expediente;
use App\Models\Gestion;
use App\Models\OrdenPago;
use App\Models\Recibo;
use App\Models\Visita;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Maatwebsite\Excel\Facades\Excel;

class ReporteController extends Controller
{
    private const ESTADOS_EXPEDIENTE = [
        'PRE_REGISTRADO',
        'OBSERVADO',
        'APROBADO',
        'LISTO_REGISTRO',
    ];

    private const ESTADOS_ORDEN = ['PENDIENTE', 'PAGADA', 'ANULADA'];

    private const ESTADOS_RECIBO = ['PENDIENTE', 'VALIDADO', 'OBSERVADO'];

    public function operativos(Request $request): JsonResponse
    {
        $filtros = $this->validarFiltros($request);
        $expedientes = Expediente::query();
        $this->aplicarFiltrosExpediente($expedientes, $filtros);

        $porEstado = $this->conteosPorCampo(clone $expedientes, 'estado', self::ESTADOS_EXPEDIENTE);
        $porOrigen = $this->conteosPorCampo(clone $expedientes, 'origen', ['WEB', 'VENTANILLA']);
        $porCarrera = (clone $expedientes)
            ->select('id_carrera')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('id_carrera')
            ->with('carrera:id_carrera,nombre')
            ->get()
            ->map(fn (Expediente $fila): array => [
                'id_carrera' => $fila->id_carrera,
                'carrera' => $fila->carrera?->nombre ?? '—',
                'total' => (int) $fila->total,
            ]);

        $filas = ExpedientesExport::filas($filtros);

        Auditoria::registrar(
            'consultar_reporte_operativo',
            'reportes',
            'operativos',
            'Consulta de reporte operativo.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'expedientes_por_estado' => $porEstado,
            'expedientes_por_origen' => $porOrigen,
            'expedientes_por_carrera' => $porCarrera,
            'total_expedientes' => (clone $expedientes)->count(),
            'expedientes' => $filas,
            'filtros' => $filtros,
        ]);
    }

    public function financieros(Request $request): JsonResponse
    {
        $filtros = $this->validarFiltros($request);
        $ordenes = OrdenPago::query();
        $this->aplicarFiltrosOrdenes($ordenes, $filtros);

        $ordenesPorEstado = array_fill_keys(
            self::ESTADOS_ORDEN,
            ['cantidad' => 0, 'monto' => 0.0]
        );
        foreach ((clone $ordenes)
            ->selectRaw('estado, COUNT(*) as cantidad, COALESCE(SUM(monto_total), 0) as monto')
            ->groupBy('estado')
            ->get() as $fila) {
            $ordenesPorEstado[$fila->estado] = [
                'cantidad' => (int) $fila->cantidad,
                'monto' => (float) $fila->monto,
            ];
        }

        $recibos = Recibo::query()->whereHas('ordenPago', function (Builder $query) use ($filtros): void {
            $query->whereHas('expediente', function (Builder $expedientes) use ($filtros): void {
                $this->aplicarFiltrosExpediente($expedientes, $filtros, false);
            });
        });
        if (! empty($filtros['fecha_inicio'])) {
            $recibos->whereDate('fecha_recibo', '>=', $filtros['fecha_inicio']);
        }
        if (! empty($filtros['fecha_fin'])) {
            $recibos->whereDate('fecha_recibo', '<=', $filtros['fecha_fin']);
        }
        $recibosPorEstado = array_fill_keys(
            self::ESTADOS_RECIBO,
            ['cantidad' => 0, 'monto' => 0.0]
        );
        foreach ((clone $recibos)
            ->selectRaw('estado, COUNT(*) as cantidad, COALESCE(SUM(monto), 0) as monto')
            ->groupBy('estado')
            ->get() as $fila) {
            $recibosPorEstado[$fila->estado] = [
                'cantidad' => (int) $fila->cantidad,
                'monto' => (float) $fila->monto,
            ];
        }

        $consultaConceptos = DB::table('detalle_orden_pago')
            ->join('ordenes_pago as op', 'op.id_orden_pago', '=', 'detalle_orden_pago.id_orden_pago')
            ->join('expedientes as e', 'e.id_expediente', '=', 'op.id_expediente')
            ->join('conceptos_pago as cp', 'cp.id_concepto', '=', 'detalle_orden_pago.id_concepto')
            ->where('op.estado', 'PAGADA')
            ->select('cp.id_concepto', 'cp.nombre as concepto')
            ->selectRaw('COUNT(*) as cantidad, COALESCE(SUM(detalle_orden_pago.monto), 0) as monto');
        $this->aplicarFiltrosExpedienteJoin($consultaConceptos, $filtros, 'e', false);
        if (! empty($filtros['fecha_inicio'])) {
            $consultaConceptos->whereDate('op.created_at', '>=', $filtros['fecha_inicio']);
        }
        if (! empty($filtros['fecha_fin'])) {
            $consultaConceptos->whereDate('op.created_at', '<=', $filtros['fecha_fin']);
        }
        $recaudacionPorConcepto = $consultaConceptos
            ->groupBy('cp.id_concepto', 'cp.nombre')
            ->orderBy('cp.nombre')
            ->get()
            ->map(fn ($fila): array => [
                'id_concepto' => $fila->id_concepto,
                'concepto' => $fila->concepto,
                'cantidad' => (int) $fila->cantidad,
                'monto' => (float) $fila->monto,
            ]);

        $detalleOrdenes = $this->filasFinancieras($filtros);
        $pagosValidados = $recibosPorEstado['VALIDADO']['cantidad'];
        $pagosPendientes = $recibosPorEstado['PENDIENTE']['cantidad'];
        $montoRecaudado = $recibosPorEstado['VALIDADO']['monto'];

        Auditoria::registrar(
            'consultar_reporte_financiero',
            'reportes',
            'financieros',
            'Consulta de reporte financiero.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'ordenes_por_estado' => $ordenesPorEstado,
            'total_ordenes' => array_sum(array_column($ordenesPorEstado, 'cantidad')),
            'recibos_por_estado' => $recibosPorEstado,
            'recaudacion_por_concepto' => $recaudacionPorConcepto,
            'detalle_ordenes' => $detalleOrdenes,
            'pagos_validados' => $pagosValidados,
            'pagos_pendientes' => $pagosPendientes,
            'monto_total_recaudado' => round($montoRecaudado, 2),
            'filtros' => $filtros,
        ]);
    }

    public function accesos(Request $request): JsonResponse
    {
        $filtros = $this->validarFiltros($request);
        $fechaInicio = $filtros['fecha_inicio'] ?? now()->subDays(6)->toDateString();
        $fechaFin = $filtros['fecha_fin'] ?? now()->toDateString();

        $visitas = Visita::query()
            ->selectRaw('fecha, COUNT(*) as total')
            ->whereDate('fecha', '>=', $fechaInicio)
            ->whereDate('fecha', '<=', $fechaFin)
            ->groupBy('fecha')
            ->orderBy('fecha')
            ->pluck('total', 'fecha');

        $visitasPorDia = collect(range(0, 6))->map(function (int $indice) use ($visitas): array {
            $fecha = now()->subDays(6 - $indice)->toDateString();

            return ['fecha' => $fecha, 'total' => (int) ($visitas[$fecha] ?? 0)];
        });

        if (isset($filtros['fecha_inicio']) || isset($filtros['fecha_fin'])) {
            $visitasPorDia = $visitas->map(fn ($total, $fecha): array => [
                'fecha' => (string) $fecha,
                'total' => (int) $total,
            ])->values();
        }
        $visitasUltimosSieteDias = Visita::query()
            ->whereDate('fecha', '>=', now()->subDays(6)->toDateString())
            ->whereDate('fecha', '<=', now()->toDateString())
            ->count();

        $filtrosLogin = array_replace($filtros, [
            'fecha_inicio' => $filtros['fecha_inicio'] ?? now()->subDays(6)->toDateString(),
            'fecha_fin' => $filtros['fecha_fin'] ?? now()->toDateString(),
        ]);
        $logins = Auditoria::query()->whereIn('accion', ['login', 'login_fallido']);
        $this->aplicarFechasAuditoria($logins, $filtrosLogin);
        $loginsExitosos = (clone $logins)->where('accion', 'login')->count();
        $loginsFallidos = (clone $logins)->where('accion', 'login_fallido')->where('resultado', 'FALLO')->count();

        $auditoria = Auditoria::query()->with('usuario:id_usuario,nombres,apellidos');
        $this->aplicarFechasAuditoria($auditoria, $filtros);
        if ($this->tieneFiltrosAcademicos($filtros)) {
            $idsExpedientes = Expediente::query();
            $this->aplicarFiltrosExpediente($idsExpedientes, $filtros);
            $recursosExpediente = $idsExpedientes->pluck('id_expediente')
                ->map(fn (string $id): string => 'expedientes/'.$id);
            $auditoria->whereIn('recurso', $recursosExpediente);
        }

        $eventos = $auditoria->orderByDesc('created_at')
            ->limit(100)
            ->get()
            ->map(fn (Auditoria $evento): array => [
                'accion' => $evento->accion,
                'recurso' => $evento->recurso,
                'resultado' => $evento->resultado,
                'ip' => $evento->ip,
                'user_agent' => $evento->user_agent,
                'created_at' => $evento->created_at,
                'usuario' => $evento->usuario ? trim($evento->usuario->nombres.' '.$evento->usuario->apellidos) : null,
            ]);

        Auditoria::registrar(
            'consultar_reporte_accesos',
            'reportes',
            'accesos',
            'Consulta de reporte de accesos y auditoría.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'visitas_por_dia' => $visitasPorDia,
            'total_visitas_periodo' => $visitasPorDia->sum('total'),
            'total_visitas_ultimos_7_dias' => $visitasUltimosSieteDias,
            'logins_exitosos' => $loginsExitosos,
            'logins_fallidos' => $loginsFallidos,
            'total_logins_fallidos' => $loginsFallidos,
            'auditoria_reciente' => $eventos,
            'filtros' => $filtros,
        ]);
    }

    public function exportarExcel(Request $request)
    {
        $entrada = array_filter([
            'id_gestion' => $request->input('gestion_id', $request->input('id_gestion')),
            'id_carrera' => $request->input('carrera_id', $request->input('id_carrera')),
            'estado' => $request->input('estado'),
            'fecha_inicio' => $request->input('fecha_desde', $request->input('fecha_inicio')),
            'fecha_fin' => $request->input('fecha_hasta', $request->input('fecha_fin')),
        ], fn ($valor) => $valor !== null && $valor !== '');

        $filtros = validator($entrada, [
            'id_gestion' => ['nullable', 'uuid', 'exists:gestiones,id_gestion'],
            'id_carrera' => ['nullable', 'uuid', 'exists:carreras,id_carrera'],
            'estado' => ['nullable', Rule::in(['EN_REVISION', 'PRE_REGISTRADO', 'OBSERVADO', 'APROBADO', 'PAGADO', 'LISTO_REGISTRO'])],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
        ], [
            'id_gestion.uuid' => 'La gestión debe ser un UUID válido.',
            'id_gestion.exists' => 'La gestión seleccionada no existe.',
            'id_carrera.uuid' => 'La carrera debe ser un UUID válido.',
            'id_carrera.exists' => 'La carrera seleccionada no existe.',
            'fecha_fin.after_or_equal' => 'La fecha hasta debe ser posterior o igual a la fecha desde.',
        ])->validate();

        $gestion = ! empty($filtros['id_gestion']) ? Gestion::find($filtros['id_gestion']) : null;
        $carrera = ! empty($filtros['id_carrera']) ? Carrera::find($filtros['id_carrera']) : null;

        $etiquetasResumen = [];
        $etiquetasResumen[] = 'Gestión: '.($gestion?->nombre ?? 'Todas');
        $etiquetasResumen[] = 'Carrera: '.($carrera?->nombre ?? 'Todas');
        if (! empty($filtros['estado'])) {
            $etiquetasResumen[] = 'Estado: '.$filtros['estado'];
        }
        if (! empty($filtros['fecha_inicio']) || ! empty($filtros['fecha_fin'])) {
            $etiquetasResumen[] = 'Fechas: '.($filtros['fecha_inicio'] ?? 'Inicio').' al '.($filtros['fecha_fin'] ?? 'Hoy');
        }
        $resumenFiltros = implode(' · ', $etiquetasResumen);

        $slugGestion = $gestion?->nombre
            ? preg_replace('/[^A-Za-z0-9_-]+/', '-', $gestion->nombre)
            : 'Todas';
        $slugGestion = trim((string) $slugGestion, '-') ?: 'Todas';
        $fechaHoy = now()->format('Y-m-d');
        $nombreArchivo = "Expedientes_FICH_{$slugGestion}_{$fechaHoy}.xlsx";

        Auditoria::registrar(
            'descargar_expedientes_excel',
            'reportes',
            'expedientes',
            "Exportación de expedientes a Excel ({$resumenFiltros}).",
            $request->user()?->id_usuario
        );

        return Excel::download(
            new ExpedientesCompletoExport($filtros, $resumenFiltros),
            $nombreArchivo
        );
    }

    public function exportarPdf(Request $request)
    {
        return $this->exportarOperativosPdf($request);
    }

    public function exportarOperativosExcel(Request $request)
    {
        $filtros = $this->validarFiltros($request);
        $filas = ExpedientesExport::filas($filtros);
        Auditoria::registrar(
            'descargar_reporte_operativo_excel',
            'reportes',
            'operativos',
            'Reporte operativo exportado en Excel.',
            $request->user()?->id_usuario
        );

        return Excel::download(
            new ExpedientesExport($filas, ['Código', 'C.I.', 'Nombre', 'Carrera', 'Gestión', 'Estado', 'Origen', 'Fecha']),
            'reporte-operativo.xlsx'
        );
    }

    public function exportarOperativosPdf(Request $request)
    {
        $filtros = $this->validarFiltros($request);
        $filas = ExpedientesExport::filas($filtros);
        $columnas = [
            ['key' => 'codigo', 'label' => 'Código'],
            ['key' => 'ci', 'label' => 'C.I.'],
            ['key' => 'nombre', 'label' => 'Nombre'],
            ['key' => 'carrera', 'label' => 'Carrera'],
            ['key' => 'gestion', 'label' => 'Gestión'],
            ['key' => 'estado', 'label' => 'Estado'],
            ['key' => 'origen', 'label' => 'Origen'],
            ['key' => 'fecha', 'label' => 'Fecha'],
        ];

        return $this->descargarPdf(
            $request,
            $filas,
            $columnas,
            'Reporte Operativo',
            'operativos',
            'descargar_reporte_operativo_pdf'
        );
    }

    public function exportarFinancierosExcel(Request $request)
    {
        $filtros = $this->validarFiltros($request);
        $filas = $this->filasFinancieras($filtros);
        $encabezados = [
            'Orden',
            'Expediente',
            'Postulante',
            'Carrera',
            'Estado orden',
            'Monto orden',
            'Fecha orden',
            'Recibo',
            'Fecha recibo',
            'Estado recibo',
            'Conceptos',
        ];
        Auditoria::registrar(
            'descargar_reporte_financiero_excel',
            'reportes',
            'financieros',
            'Reporte financiero exportado en Excel.',
            $request->user()?->id_usuario
        );

        return Excel::download(new ExpedientesExport($filas, $encabezados), 'reporte-financiero.xlsx');
    }

    public function exportarFinancierosPdf(Request $request)
    {
        $filtros = $this->validarFiltros($request);
        $filas = $this->filasFinancieras($filtros);
        $columnas = [
            ['key' => 'orden', 'label' => 'Orden'],
            ['key' => 'expediente', 'label' => 'Expediente'],
            ['key' => 'postulante', 'label' => 'Postulante'],
            ['key' => 'carrera', 'label' => 'Carrera'],
            ['key' => 'estado_orden', 'label' => 'Estado orden'],
            ['key' => 'monto_orden', 'label' => 'Monto orden'],
            ['key' => 'fecha_orden', 'label' => 'Fecha orden'],
            ['key' => 'recibo', 'label' => 'Recibo'],
            ['key' => 'fecha_recibo', 'label' => 'Fecha recibo'],
            ['key' => 'estado_recibo', 'label' => 'Estado recibo'],
            ['key' => 'conceptos', 'label' => 'Conceptos'],
        ];

        return $this->descargarPdf(
            $request,
            $filas,
            $columnas,
            'Reporte Financiero',
            'financieros',
            'descargar_reporte_financiero_pdf'
        );
    }

    private function descargarPdf(
        Request $request,
        Collection $filas,
        array $columnas,
        string $titulo,
        string $recurso,
        string $accion
    ) {
        $pdf = PDF::loadView('pdf.reporte_expedientes', [
            'filas' => $filas,
            'columnas' => $columnas,
            'titulo' => $titulo,
            'generado' => now()->format('d/m/Y H:i'),
        ]);

        Auditoria::registrar(
            $accion,
            'reportes',
            $recurso,
            "{$titulo} exportado en PDF.",
            $request->user()?->id_usuario
        );

        return $pdf->download(strtolower(str_replace(' ', '-', $titulo)).'.pdf');
    }

    private function validarFiltros(Request $request): array
    {
        return array_replace([
            'id_gestion' => null,
            'id_carrera' => null,
            'estado' => null,
            'fecha_inicio' => null,
            'fecha_fin' => null,
        ], $request->validate([
            'id_gestion' => ['nullable', 'uuid', 'exists:gestiones,id_gestion'],
            'id_carrera' => ['nullable', 'uuid', 'exists:carreras,id_carrera'],
            'estado' => ['nullable', Rule::in(self::ESTADOS_EXPEDIENTE)],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
        ]));
    }

    private function aplicarFiltrosExpediente(Builder $query, array $filtros, bool $filtrarFechas = true): void
    {
        $this->aplicarFiltrosExpedienteJoin($query, $filtros, 'expedientes', $filtrarFechas);
    }

    private function aplicarFiltrosExpedienteJoin(
        Builder|QueryBuilder $query,
        array $filtros,
        string $tabla,
        bool $filtrarFechas = true
    ): void {
        if (! empty($filtros['id_gestion'])) {
            $query->where($tabla.'.id_gestion', $filtros['id_gestion']);
        }
        if (! empty($filtros['id_carrera'])) {
            $query->where($tabla.'.id_carrera', $filtros['id_carrera']);
        }
        if (! empty($filtros['estado'])) {
            $query->where($tabla.'.estado', $filtros['estado']);
        }
        if ($filtrarFechas && ! empty($filtros['fecha_inicio'])) {
            $query->whereDate($tabla.'.fecha_registro', '>=', $filtros['fecha_inicio']);
        }
        if ($filtrarFechas && ! empty($filtros['fecha_fin'])) {
            $query->whereDate($tabla.'.fecha_registro', '<=', $filtros['fecha_fin']);
        }
    }

    private function aplicarFiltrosOrdenes(Builder $query, array $filtros): void
    {
        $query->whereHas('expediente', function (Builder $expedientes) use ($filtros): void {
            $this->aplicarFiltrosExpediente($expedientes, $filtros, false);
        });

        if (! empty($filtros['fecha_inicio'])) {
            $query->whereDate('created_at', '>=', $filtros['fecha_inicio']);
        }
        if (! empty($filtros['fecha_fin'])) {
            $query->whereDate('created_at', '<=', $filtros['fecha_fin']);
        }
    }

    private function aplicarFechasAuditoria(Builder $query, array $filtros): void
    {
        if (! empty($filtros['fecha_inicio'])) {
            $query->whereDate('created_at', '>=', $filtros['fecha_inicio']);
        }
        if (! empty($filtros['fecha_fin'])) {
            $query->whereDate('created_at', '<=', $filtros['fecha_fin']);
        }
    }

    private function tieneFiltrosAcademicos(array $filtros): bool
    {
        return ! empty($filtros['id_gestion'])
            || ! empty($filtros['id_carrera'])
            || ! empty($filtros['estado']);
    }

    private function conteosPorCampo(Builder $query, string $campo, array $estados): array
    {
        $conteos = $query->selectRaw("{$campo}, COUNT(*) as total")
            ->groupBy($campo)
            ->pluck('total', $campo)
            ->map(fn ($total): int => (int) $total)
            ->all();

        return array_replace(array_fill_keys($estados, 0), $conteos);
    }

    private function filasFinancieras(array $filtros): Collection
    {
        $ordenes = OrdenPago::query();
        $this->aplicarFiltrosOrdenes($ordenes, $filtros);

        return $ordenes->with([
            'expediente.postulante',
            'expediente.carrera',
            'expediente.gestion',
            'conceptos',
            'recibo',
        ])->orderByDesc('created_at')->get()->map(fn (OrdenPago $orden): array => [
            'orden' => $orden->numero_orden,
            'expediente' => $orden->expediente?->codigo_expediente ?? $orden->expediente?->codigo_preregistro ?? '—',
            'postulante' => trim(
                ($orden->expediente?->postulante?->nombres ?? '').' '.
                ($orden->expediente?->postulante?->apellidos ?? '')
            ) ?: '—',
            'carrera' => $orden->expediente?->carrera?->nombre ?? '—',
            'estado_orden' => $orden->estado,
            'monto_orden' => number_format((float) $orden->monto_total, 2, '.', ''),
            'fecha_orden' => $orden->created_at?->format('Y-m-d H:i:s'),
            'recibo' => $orden->recibo?->numero_recibo ?? '—',
            'fecha_recibo' => $orden->recibo?->fecha_recibo?->format('Y-m-d') ?? '—',
            'estado_recibo' => $orden->recibo?->estado ?? 'SIN_RECIBO',
            'conceptos' => $orden->conceptos
                ->map(fn ($concepto): string => $concepto->nombre ?? '—')
                ->implode(', '),
        ]);
    }
}
