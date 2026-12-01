<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Expediente;
use App\Models\OrdenPago;
use App\Models\Recibo;
use App\Models\Visita;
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
            ->select('id_carrera')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('id_carrera')
            ->with('carrera:id_carrera,codigo,plan,nombre')
            ->get()
            ->map(function (Expediente $fila): array {
                $codigoPlan = $fila->carrera?->codigo && $fila->carrera?->plan
                    ? "{$fila->carrera->codigo}-{$fila->carrera->plan} "
                    : '';

                return [
                    'id_carrera' => $fila->id_carrera,
                    'carrera' => trim($codigoPlan.($fila->carrera?->nombre ?? '—')),
                    'total' => (int) $fila->total,
                ];
            });

        $ordenesPagadas = OrdenPago::query()
            ->where('estado', 'PAGADA')
            ->whereHas('expediente', function (Builder $query) use ($filtros, $idsGestionesFiltro): void {
                $this->aplicarFiltrosExpediente($query, $filtros, $idsGestionesFiltro);
            })
            ->count();

        $pagosValidados = Recibo::query()
            ->where('estado', 'VALIDADO')
            ->whereHas('ordenPago.expediente', function (Builder $query) use ($filtros, $idsGestionesFiltro): void {
                $this->aplicarFiltrosExpediente($query, $filtros, $idsGestionesFiltro);
            });

        $montoValidado = (clone $pagosValidados)->sum('monto');
        $cantidadPagosValidados = (clone $pagosValidados)->count();

        $fechaFinVisitas = $filtros['fecha_fin'] ?? now()->toDateString();
        $fechaInicioVisitas = $filtros['fecha_inicio']
            ?? Carbon::parse($fechaFinVisitas)->subDays(6)->toDateString();

        $visitas = Visita::query();
        $visitas->whereDate('fecha', '>=', $fechaInicioVisitas)
            ->whereDate('fecha', '<=', $fechaFinVisitas);
        $conteoVisitasPorFecha = DB::table('visitas')
            ->whereBetween('fecha', [$fechaInicioVisitas, $fechaFinVisitas])
            ->selectRaw("TO_CHAR(fecha, 'YYYY-MM-DD') as dia, COUNT(*) as total")
            ->groupBy('fecha')
            ->pluck('total', 'dia');
        $visitasPorDia = [];
        foreach (CarbonPeriod::create($fechaInicioVisitas, $fechaFinVisitas) as $fecha) {
            $dia = $fecha->format('Y-m-d');
            $visitasPorDia[] = [
                'fecha' => $dia,
                'etiqueta' => Carbon::parse($dia)->format('d/m'),
                'visitas' => (int) ($conteoVisitasPorFecha[$dia] ?? 0),
            ];
        }

        $totalExpedientes = (clone $expedientes)->count();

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
            ->values();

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
            ->values();

        $loginsExitosos = DB::table('auditoria')
            ->where('accion', 'login')
            ->where('resultado', 'EXITO')
            ->count();

        $loginsFallidos = DB::table('auditoria')
            ->where(function ($q): void {
                $q->where('accion', 'login_fallido')
                    ->orWhere(fn ($sub) => $sub->where('accion', 'login')->where('resultado', 'FALLO'));
            })
            ->count();

        $ipsUnicas = (int) (DB::table('auditoria')
            ->whereNotNull('ip')
            ->selectRaw('COUNT(DISTINCT ip) as total')
            ->value('total') ?? 0);

        Auditoria::registrar(
            'consultar_dashboard',
            'reportes',
            'dashboard',
            'Consulta de dashboard estadístico.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'gestion_vigente_etiqueta' => $gestionVigenteEtiqueta,
            'expedientes_por_estado' => $porEstado,
            'expedientes_por_origen' => $porOrigen,
            'expedientes_por_carrera' => $porCarrera,
            'pre_registros' => $totalExpedientes,
            'en_revision' => $porEstado['PRE_REGISTRADO'],
            'expedientes_observados' => $porEstado['OBSERVADO'],
            'aprobados' => $porEstado['APROBADO'],
            'ordenes_pagadas' => $ordenesPagadas,
            'listos_registro' => $porEstado['LISTO_REGISTRO'],
            'expedientes_total' => $totalExpedientes,
            'pagos_validados' => $cantidadPagosValidados,
            'recaudacion_validada' => (float) $montoValidado,
            'total_visitas' => (clone $visitas)->count(),
            'visitas_historicas' => Visita::count(),
            'visitas_por_dia' => $visitasPorDia,
            'paginas_mas_visitadas' => $paginasMasVisitadas,
            'recursos_mas_accedidos' => $recursosMasAccedidos,
            'accesos_resumen' => [
                'logins_exitosos' => $loginsExitosos,
                'logins_fallidos' => $loginsFallidos,
                'ips_unicas' => $ipsUnicas,
                'total_eventos' => DB::table('auditoria')->count(),
            ],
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
