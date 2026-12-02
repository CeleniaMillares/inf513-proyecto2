<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AuditoriaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filtros = $this->validarFiltros($request);
        $query = $this->construirConsulta($filtros);
        $registros = $query->orderByDesc('a.created_at')->paginate(50)->withQueryString();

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
        $totalEventos = (int) ($resumenAuditoria?->total_eventos ?? 0);

        $recursosMasAccedidos = DB::table('auditoria')
            ->whereNotNull('recurso')
            ->where('recurso', '!=', '')
            ->select('recurso')
            ->selectRaw('COUNT(*) as accesos')
            ->groupBy('recurso')
            ->orderByDesc('accesos')
            ->limit(10)
            ->get()
            ->map(fn ($fila): array => [
                'recurso' => (string) $fila->recurso,
                'accesos' => (int) $fila->accesos,
            ])
            ->values();

        $paginasMasVisitadas = DB::table('visitas')
            ->select('pagina')
            ->selectRaw('COUNT(*) as visitas')
            ->groupBy('pagina')
            ->orderByDesc('visitas')
            ->limit(10)
            ->get()
            ->map(fn ($fila): array => [
                'pagina' => (string) $fila->pagina,
                'titulo_pagina' => VisitaController::tituloDePagina((string) $fila->pagina),
                'visitas' => (int) $fila->visitas,
            ])
            ->values();

        return response()->json([
            'auditoria' => $registros->items(),
            'resumen' => [
                'total_eventos' => $totalEventos,
                'logins_exitosos' => $loginsExitosos,
                'logins_fallidos' => $loginsFallidos,
                'ips_unicas' => $ipsUnicas,
                'recursos_mas_accedidos' => $recursosMasAccedidos,
                'paginas_mas_visitadas' => $paginasMasVisitadas,
            ],
            'paginacion' => [
                'actual' => $registros->currentPage(),
                'ultima' => $registros->lastPage(),
                'total' => $registros->total(),
                'por_pagina' => $registros->perPage(),
            ],
            'data' => $registros,
        ]);
    }

    public function exportarPdf(Request $request)
    {
        $filtros = $this->validarFiltros($request);
        $registros = $this->construirConsulta($filtros)
            ->orderByDesc('a.created_at')
            ->get();

        Auditoria::registrar(
            'descargar_auditoria_pdf',
            'auditoria',
            'general',
            'Bitácora exportada en PDF con '.$registros->count().' registro(s).',
            $request->user()?->id_usuario
        );

        return PDF::loadView('pdf.auditoria', [
            'registros' => $registros,
            'filtros' => $filtros,
            'generado' => now()->format('d/m/Y H:i'),
        ])->download('auditoria.pdf');
    }

    private function validarFiltros(Request $request): array
    {
        return $request->validate([
            'q' => 'nullable|string|max:150',
            'accion' => 'nullable|string|max:80',
            'usuario' => 'nullable|string|max:120',
            'resultado' => 'nullable|in:EXITO,FALLO',
            'fecha_inicio' => 'nullable|date_format:Y-m-d',
            'fecha_fin' => 'nullable|date_format:Y-m-d|after_or_equal:fecha_inicio',
            'id_gestion' => 'nullable|uuid|exists:gestiones,id_gestion',
        ], [
            'q.string' => 'La búsqueda debe ser texto.',
            'q.max' => 'La búsqueda no puede superar los 150 caracteres.',
            'accion.string' => 'La acción debe ser texto.',
            'accion.max' => 'La acción no puede superar los 80 caracteres.',
            'usuario.string' => 'El usuario debe ser texto.',
            'usuario.max' => 'El usuario no puede superar los 120 caracteres.',
            'resultado.in' => 'El resultado debe ser ÉXITO o FALLO.',
            'fecha_inicio.date_format' => 'La fecha Desde debe tener el formato AAAA-MM-DD.',
            'fecha_fin.date_format' => 'La fecha Hasta debe tener el formato AAAA-MM-DD.',
            'fecha_fin.after_or_equal' => 'La fecha Hasta debe ser igual o posterior a la fecha Desde.',
            'id_gestion.uuid' => 'La gestión debe ser un UUID válido.',
            'id_gestion.exists' => 'La gestión seleccionada no existe.',
        ]);
    }

    private function construirConsulta(array $filtros)
    {
        $q = trim((string) ($filtros['q'] ?? ''));

        $query = DB::table('auditoria as a')
            ->leftJoin('usuarios as u', 'a.id_usuario', '=', 'u.id_usuario')
            ->select([
                'a.id_auditoria',
                'a.id_usuario',
                'a.accion',
                'a.recurso',
                'a.resultado',
                'a.ip',
                'a.user_agent',
                'a.detalle',
                'a.created_at',
                DB::raw("CONCAT_WS(' ', u.nombres, u.apellidos) AS usuario_nombre"),
            ]);

        if (! empty($filtros['id_gestion'])) {
            $idGestion = $filtros['id_gestion'];
            $query->leftJoin('expedientes as e', function ($join): void {
                $join->on(DB::raw('e.id_expediente::text'), '=', DB::raw("split_part(a.recurso, '/', 2)"))
                    ->where('a.recurso', 'like', 'expedientes/%');
            })
                ->leftJoin('postulantes as p', function ($join): void {
                    $join->on(DB::raw('p.id_postulante::text'), '=', DB::raw("split_part(a.recurso, '/', 2)"))
                        ->where('a.recurso', 'like', 'postulantes/%');
                })
                ->leftJoin('expedientes as ep', 'ep.id_postulante', '=', 'p.id_postulante')
                ->where(function ($builder) use ($idGestion): void {
                    $builder->where('e.id_gestion', $idGestion)
                        ->orWhere('ep.id_gestion', $idGestion);
                })
                ->distinct();
        }

        if ($q !== '') {
            $query->where(function ($builder) use ($q): void {
                $builder->where('a.accion', 'ilike', "%{$q}%")
                    ->orWhere('a.recurso', 'ilike', "%{$q}%")
                    ->orWhere('a.ip', 'ilike', "%{$q}%")
                    ->orWhere('a.detalle', 'ilike', "%{$q}%")
                    ->orWhere('u.nombres', 'ilike', "%{$q}%")
                    ->orWhere('u.apellidos', 'ilike', "%{$q}%");
            });
        }

        if (! empty($filtros['accion'])) {
            $query->where('a.accion', 'ilike', '%'.trim($filtros['accion']).'%');
        }

        if (! empty($filtros['resultado'])) {
            $query->where('a.resultado', $filtros['resultado']);
        }

        if (! empty($filtros['usuario'])) {
            $usuario = trim($filtros['usuario']);
            $query->where(function ($builder) use ($usuario): void {
                $builder->whereRaw("CONCAT_WS(' ', u.nombres, u.apellidos) ILIKE ?", ['%'.$usuario.'%'])
                    ->orWhere('u.ci', 'ilike', '%'.$usuario.'%');
            });
        }

        $inicio = $filtros['fecha_inicio'] ?? null;
        $fin = $filtros['fecha_fin'] ?? null;

        if ($inicio && $fin) {
            $query->whereBetween('a.created_at', [$inicio.' 00:00:00', $fin.' 23:59:59']);
        } elseif ($inicio) {
            $query->where('a.created_at', '>=', $inicio.' 00:00:00');
        } elseif ($fin) {
            $query->where('a.created_at', '<=', $fin.' 23:59:59');
        }

        return $query;
    }
}
