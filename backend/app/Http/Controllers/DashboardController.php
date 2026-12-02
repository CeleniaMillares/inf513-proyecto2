<?php

namespace App\Http\Controllers;

use App\Models\Alerta;
use App\Models\Auditoria;
use App\Models\Expediente;
use App\Models\OrdenPago;
use App\Models\PrestamoExpediente;
use App\Models\Recibo;
use App\Models\UbicacionArchivo;
use App\Models\Usuario;
use App\Support\GestionVigente;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class DashboardController extends Controller
{
    private const ESTADOS_EXPEDIENTE = [
        'PRE_REGISTRADO',
        'OBSERVADO',
        'APROBADO',
        'LISTO_REGISTRO',
    ];

    public function index(Request $request): JsonResponse
    {
        /** @var Usuario|null $usuario */
        $usuario = $request->user();
        $usuario?->loadMissing('rol.permisos');

        $nombreRol = trim((string) ($usuario?->rol?->nombre ?? ''));
        $rolLower = mb_strtolower($nombreRol);

        $perfilDashboard = match (true) {
            $rolLower === 'administrador' || (bool) $usuario?->tienePermiso('gestionar_usuarios') => 'ADMINISTRADOR',
            $rolLower === 'encargado' || (bool) $usuario?->tienePermiso('reabrir_expedientes') => 'ENCARGADO',
            (bool) $usuario?->tienePermiso(['ver_reportes_financieros', 'gestionar_pagos']) => 'APOYO_FINANCIERO',
            default => 'APOYO_OPERATIVO',
        };

        $seccionesHabilitadas = [
            'actividad_negocio' => true,
            'financiero' => in_array($perfilDashboard, ['ADMINISTRADOR', 'ENCARGADO', 'APOYO_FINANCIERO'], true),
            'accesos_trafico' => in_array($perfilDashboard, ['ADMINISTRADOR', 'ENCARGADO'], true)
                || (bool) $usuario?->tienePermiso(['ver_reportes_accesos', 'ver_auditoria']),
            'usuarios_por_rol' => $perfilDashboard === 'ADMINISTRADOR',
            'alertas_operativas' => in_array($perfilDashboard, ['ADMINISTRADOR', 'ENCARGADO'], true),
            'archivo_ventanilla' => in_array($perfilDashboard, ['ENCARGADO', 'APOYO_FINANCIERO', 'APOYO_OPERATIVO'], true),
        ];

        $idGestionRaw = trim((string) $request->input('id_gestion', ''));
        $esTodasGestiones = $idGestionRaw === 'TODAS';

        $filtros = $request->validate([
            'id_gestion' => $esTodasGestiones
                ? ['nullable', 'string']
                : ['nullable', 'uuid', 'exists:gestiones,id_gestion'],
            'id_carrera' => ['nullable', 'uuid', 'exists:carreras,id_carrera'],
            'estado' => ['nullable', Rule::in(self::ESTADOS_EXPEDIENTE)],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
        ], [
            'id_gestion.uuid' => 'La gestión debe ser un UUID válido.',
            'id_gestion.exists' => 'La gestión seleccionada no existe.',
            'id_carrera.uuid' => 'La carrera debe ser un UUID válido.',
            'id_carrera.exists' => 'La carrera seleccionada no existe.',
            'fecha_inicio.date' => 'La fecha de inicio no es válida.',
            'fecha_fin.date' => 'La fecha de fin no es válida.',
            'fecha_fin.after_or_equal' => 'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
        ]);

        $gestionesVigentes = GestionVigente::activasVigentes();
        $idsGestionesPorDefecto = $gestionesVigentes->pluck('id_gestion')->all();

        if ($esTodasGestiones) {
            $idsGestionesFiltro = [];
            $gestionVigenteEtiqueta = 'Todas las gestiones';
        } elseif (! empty($filtros['id_gestion'])) {
            $idsGestionesFiltro = [$filtros['id_gestion']];
            $gestionVigenteEtiqueta = $gestionesVigentes
                ->firstWhere('id_gestion', $filtros['id_gestion'])
                ?->nombre;
        } else {
            $idsGestionesFiltro = $idsGestionesPorDefecto;
            $gestionVigenteEtiqueta = $gestionesVigentes->count() > 1
                ? $gestionesVigentes->map(fn ($g) => $g->nombre.' ('.($g->tipo === 'ANUAL' ? 'Anual' : 'Semestral').')')->join(' · ')
                : ($gestionesVigentes->first()?->nombre ?? 'Todas las gestiones');
        }

        $expedientes = Expediente::query();
        $this->aplicarFiltrosExpediente($expedientes, $filtros, $idsGestionesFiltro);

        $porEstado = array_fill_keys(self::ESTADOS_EXPEDIENTE, 0);
        foreach ((clone $expedientes)
            ->selectRaw('estado, COUNT(*) as total')
            ->groupBy('estado')
            ->pluck('total', 'estado') as $estado => $total) {
            $porEstado[$estado] = (int) $total;
        }

        $porOrigen = ['WEB' => 0, 'VENTANILLA' => 0];
        foreach ((clone $expedientes)
            ->selectRaw('origen, COUNT(*) as total')
            ->groupBy('origen')
            ->pluck('total', 'origen') as $origen => $total) {
            $porOrigen[$origen] = (int) $total;
        }

        $porCarrera = (clone $expedientes)
            ->join('carreras as c', 'c.id_carrera', '=', 'expedientes.id_carrera')
            ->select('expedientes.id_carrera', 'c.codigo', 'c.plan', 'c.nombre')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('expedientes.id_carrera', 'c.codigo', 'c.plan', 'c.nombre')
            ->get()
            ->map(function ($fila): array {
                $codigoPlan = $fila->codigo && $fila->plan
                    ? "{$fila->codigo}-{$fila->plan} "
                    : '';

                return [
                    'id_carrera' => $fila->id_carrera,
                    'carrera' => trim($codigoPlan.($fila->nombre ?? '—')),
                    'total' => (int) $fila->total,
                ];
            });

        $totalExpedientes = array_sum($porEstado);

        $resumenOrdenes = OrdenPago::query()
            ->whereHas('expediente', function (Builder $query) use ($filtros, $idsGestionesFiltro): void {
                $this->aplicarFiltrosExpediente($query, $filtros, $idsGestionesFiltro);
            })
            ->selectRaw("
                COUNT(*) FILTER (WHERE estado = 'PAGADA') as pagadas,
                COUNT(*) FILTER (WHERE estado = 'PENDIENTE') as pendientes
            ")
            ->first();

        $ordenesPagadas = (int) ($resumenOrdenes?->pagadas ?? 0);
        $ordenesPendientes = (int) ($resumenOrdenes?->pendientes ?? 0);

        $montoValidado = 0.0;
        $cantidadPagosValidados = 0;
        if ($seccionesHabilitadas['financiero']) {
            $resumenRecibos = Recibo::query()
                ->where('estado', 'VALIDADO')
                ->whereHas('ordenPago.expediente', function (Builder $query) use ($filtros, $idsGestionesFiltro): void {
                    $this->aplicarFiltrosExpediente($query, $filtros, $idsGestionesFiltro);
                })
                ->selectRaw('COUNT(*) as cantidad, COALESCE(SUM(monto), 0) as monto')
                ->first();

            $montoValidado = (float) ($resumenRecibos?->monto ?? 0);
            $cantidadPagosValidados = (int) ($resumenRecibos?->cantidad ?? 0);
        }

        $totalVisitasPeriodo = 0;
        $visitasPorDia = [];
        $paginasMasVisitadas = [];
        $visitasHistoricas = 0;
        $recursosMasAccedidos = [];
        $loginsExitosos = 0;
        $loginsFallidos = 0;
        $ipsUnicas = 0;
        $totalEventosAuditoria = 0;

        if ($seccionesHabilitadas['accesos_trafico']) {
            $fechaFinVisitas = $filtros['fecha_fin'] ?? now()->toDateString();
            $fechaInicioVisitas = $filtros['fecha_inicio']
                ?? Carbon::parse($fechaFinVisitas)->subDays(6)->toDateString();

            $conteoVisitasPorFecha = DB::table('visitas')
                ->whereBetween('fecha', [$fechaInicioVisitas, $fechaFinVisitas])
                ->selectRaw("TO_CHAR(fecha, 'YYYY-MM-DD') as dia, COUNT(*) as total")
                ->groupBy('fecha')
                ->pluck('total', 'dia');

            foreach (CarbonPeriod::create($fechaInicioVisitas, $fechaFinVisitas) as $fecha) {
                $dia = $fecha->format('Y-m-d');
                $cantidadDia = (int) ($conteoVisitasPorFecha[$dia] ?? 0);
                $totalVisitasPeriodo += $cantidadDia;
                $visitasPorDia[] = [
                    'fecha' => $dia,
                    'etiqueta' => Carbon::parse($dia)->format('d/m'),
                    'visitas' => $cantidadDia,
                ];
            }

            $paginasMasVisitadas = DB::table('visitas')
                ->select('pagina')
                ->selectRaw('COUNT(*) as visitas')
                ->groupBy('pagina')
                ->orderByDesc('visitas')
                ->limit(8)
                ->get()
                ->map(fn ($fila): array => [
                    'pagina' => (string) $fila->pagina,
                    'titulo' => VisitaController::tituloDePagina((string) $fila->pagina),
                    'visitas' => (int) $fila->visitas,
                ])
                ->values()
                ->all();

            $visitasHistoricas = (int) DB::table('visitas')->count();

            $recursosMasAccedidos = DB::table('auditoria')
                ->whereNotNull('recurso')
                ->where('recurso', '!=', '')
                ->select('recurso')
                ->selectRaw('COUNT(*) as accesos')
                ->groupBy('recurso')
                ->orderByDesc('accesos')
                ->limit(8)
                ->get()
                ->map(fn ($fila): array => [
                    'recurso' => (string) $fila->recurso,
                    'accesos' => (int) $fila->accesos,
                ])
                ->values()
                ->all();

            $resumenAuditoria = DB::table('auditoria')
                ->selectRaw("
                    COUNT(*) as total_eventos,
                    COUNT(DISTINCT ip) FILTER (WHERE ip IS NOT NULL) as ips_unicas,
                    COUNT(*) FILTER (WHERE accion = 'login' AND resultado = 'EXITO') as logins_exitosos,
                    COUNT(*) FILTER (WHERE accion = 'login_fallido' OR (accion = 'login' AND resultado = 'FALLO')) as logins_fallidos
                ")
                ->first();

            $loginsExitosos = (int) ($resumenAuditoria?->logins_exitosos ?? 0);
            $loginsFallidos = (int) ($resumenAuditoria?->logins_fallidos ?? 0);
            $ipsUnicas = (int) ($resumenAuditoria?->ips_unicas ?? 0);
            $totalEventosAuditoria = (int) ($resumenAuditoria?->total_eventos ?? 0);
        }

        $usuariosActivosPorRol = [];
        $usuariosActivosTotal = 0;
        if ($seccionesHabilitadas['usuarios_por_rol']) {
            $usuariosActivosPorRol = DB::table('roles as r')
                ->leftJoin('usuarios as u', 'u.id_rol', '=', 'r.id_rol')
                ->select('r.id_rol', 'r.nombre as rol')
                ->selectRaw('
                    COUNT(u.id_usuario) FILTER (WHERE u.activo IS TRUE) as activos,
                    COUNT(u.id_usuario) FILTER (WHERE u.activo IS FALSE) as inactivos,
                    COUNT(u.id_usuario) as total
                ')
                ->whereRaw("LOWER(r.nombre) != 'postulante'")
                ->groupBy('r.id_rol', 'r.nombre')
                ->orderBy('r.nombre')
                ->get()
                ->map(function ($fila) use (&$usuariosActivosTotal): array {
                    $activos = (int) $fila->activos;
                    $usuariosActivosTotal += $activos;

                    return [
                        'id_rol' => $fila->id_rol,
                        'rol' => $fila->rol,
                        'activos' => $activos,
                        'inactivos' => (int) $fila->inactivos,
                        'total' => (int) $fila->total,
                    ];
                })
                ->values()
                ->all();
        }

        $alertasPendientes = 0;
        $alertasPorTipo = [];
        if ($seccionesHabilitadas['alertas_operativas']) {
            $baseAlertas = Alerta::query()
                ->where('resuelta', false)
                ->whereHas('expediente', function (Builder $query) use ($filtros, $idsGestionesFiltro): void {
                    $this->aplicarFiltrosExpediente($query, $filtros, $idsGestionesFiltro);
                });

            $alertasPendientes = (clone $baseAlertas)->count();
            $alertasPorTipo = (clone $baseAlertas)
                ->select('tipo')
                ->selectRaw('COUNT(*) as total')
                ->groupBy('tipo')
                ->orderByDesc('total')
                ->limit(5)
                ->get()
                ->map(fn ($fila): array => [
                    'tipo' => (string) $fila->tipo,
                    'total' => (int) $fila->total,
                ])
                ->values()
                ->all();
        }

        $carpetasEnArchivo = 0;
        $carpetasPrestadas = 0;
        if ($seccionesHabilitadas['archivo_ventanilla'] || $perfilDashboard === 'ADMINISTRADOR') {
            $carpetasEnArchivo = UbicacionArchivo::query()
                ->where('estado', 'EN_ARCHIVO')
                ->whereHas('expediente', function (Builder $query) use ($filtros, $idsGestionesFiltro): void {
                    $this->aplicarFiltrosExpediente($query, $filtros, $idsGestionesFiltro);
                })
                ->count();

            $carpetasPrestadas = PrestamoExpediente::query()
                ->whereNull('fecha_devolucion')
                ->whereHas('expediente', function (Builder $query) use ($filtros, $idsGestionesFiltro): void {
                    $this->aplicarFiltrosExpediente($query, $filtros, $idsGestionesFiltro);
                })
                ->count();
        }

        $operacionResumen = [
            'preregistros_pendientes' => $porEstado['PRE_REGISTRADO'],
            'expedientes_observados' => $porEstado['OBSERVADO'],
            'ordenes_pendientes' => $ordenesPendientes,
            'ordenes_pagadas' => $ordenesPagadas,
            'carpetas_en_archivo' => $carpetasEnArchivo,
            'carpetas_prestadas' => $carpetasPrestadas,
        ];

        Auditoria::registrar(
            'consultar_dashboard',
            'reportes',
            'dashboard',
            "Consulta de dashboard ({$perfilDashboard}).",
            $usuario?->id_usuario
        );

        return response()->json([
            'perfil_dashboard' => $perfilDashboard,
            'rol_activo' => $nombreRol,
            'secciones_habilitadas' => $seccionesHabilitadas,
            'gestion_vigente_etiqueta' => $gestionVigenteEtiqueta,
            'expedientes_por_estado' => $porEstado,
            'expedientes_por_origen' => $porOrigen,
            'expedientes_por_carrera' => $porCarrera,
            'pre_registros' => $totalExpedientes,
            'en_revision' => $porEstado['PRE_REGISTRADO'],
            'expedientes_observados' => $porEstado['OBSERVADO'],
            'aprobados' => $porEstado['APROBADO'],
            'ordenes_pagadas' => $ordenesPagadas,
            'ordenes_pendientes' => $ordenesPendientes,
            'listos_registro' => $porEstado['LISTO_REGISTRO'],
            'expedientes_total' => $totalExpedientes,
            'pagos_validados' => $cantidadPagosValidados,
            'recaudacion_validada' => $montoValidado,
            'total_visitas' => $totalVisitasPeriodo,
            'visitas_historicas' => $visitasHistoricas,
            'visitas_por_dia' => $visitasPorDia,
            'paginas_mas_visitadas' => $paginasMasVisitadas,
            'recursos_mas_accedidos' => $recursosMasAccedidos,
            'accesos_resumen' => [
                'logins_exitosos' => $loginsExitosos,
                'logins_fallidos' => $loginsFallidos,
                'ips_unicas' => $ipsUnicas,
                'total_eventos' => $totalEventosAuditoria,
            ],
            'usuarios_activos_por_rol' => $usuariosActivosPorRol,
            'usuarios_activos_total' => $usuariosActivosTotal,
            'alertas_pendientes' => $alertasPendientes,
            'alertas_por_tipo' => $alertasPorTipo,
            'operacion_resumen' => $operacionResumen,
            'filtros' => [
                'id_gestion' => $esTodasGestiones ? 'TODAS' : ($filtros['id_gestion'] ?? null),
                'id_carrera' => $filtros['id_carrera'] ?? null,
                'estado' => $filtros['estado'] ?? null,
                'fecha_inicio' => $filtros['fecha_inicio'] ?? null,
                'fecha_fin' => $filtros['fecha_fin'] ?? null,
            ],
        ]);
    }

    /**
     * @param  array<int, string>  $idsGestionesFiltro
     */
    private function aplicarFiltrosExpediente(Builder $query, array $filtros, array $idsGestionesFiltro): void
    {
        if (! empty($idsGestionesFiltro)) {
            $query->whereIn('id_gestion', $idsGestionesFiltro);
        }
        if (! empty($filtros['id_carrera'])) {
            $query->where('id_carrera', $filtros['id_carrera']);
        }
        if (! empty($filtros['estado'])) {
            $query->where('estado', $filtros['estado']);
        }
        if (! empty($filtros['fecha_inicio'])) {
            $query->whereDate('fecha_registro', '>=', $filtros['fecha_inicio']);
        }
        if (! empty($filtros['fecha_fin'])) {
            $query->whereDate('fecha_registro', '<=', $filtros['fecha_fin']);
        }
    }
}
