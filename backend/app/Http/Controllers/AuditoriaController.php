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

        return response()->json([
            'auditoria' => $registros->items(),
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
            'fecha_inicio' => 'nullable|date_format:Y-m-d',
            'fecha_fin' => 'nullable|date_format:Y-m-d|after_or_equal:fecha_inicio',
            'id_gestion' => 'nullable|uuid|exists:gestiones,id_gestion',
        ], [
            'q.string' => 'La búsqueda debe ser texto.',
            'q.max' => 'La búsqueda no puede superar los 150 caracteres.',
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
            ->leftJoin('expedientes as e', function ($join): void {
                $join->on(DB::raw('e.id_expediente::text'), '=', DB::raw("split_part(a.recurso, '/', 2)"))
                    ->where('a.recurso', 'like', 'expedientes/%');
            })
            ->leftJoin('postulantes as p', function ($join): void {
                $join->on(DB::raw('p.id_postulante::text'), '=', DB::raw("split_part(a.recurso, '/', 2)"))
                    ->where('a.recurso', 'like', 'postulantes/%');
            })
            ->leftJoin('expedientes as ep', 'ep.id_postulante', '=', 'p.id_postulante')
            ->select([
                'a.id_auditoria',
                'a.id_usuario',
                'a.accion',
                'a.recurso',
                'a.resultado',
                'a.ip',
                'a.detalle',
                'a.created_at',
                DB::raw("CONCAT_WS(' ', u.nombres, u.apellidos) AS usuario_nombre"),
            ])
            ->distinct();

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

        $inicio = $filtros['fecha_inicio'] ?? null;
        $fin = $filtros['fecha_fin'] ?? null;

        if ($inicio && $fin) {
            $query->whereBetween('a.created_at', [$inicio.' 00:00:00', $fin.' 23:59:59']);
        } elseif ($inicio) {
            $query->where('a.created_at', '>=', $inicio.' 00:00:00');
        } elseif ($fin) {
            $query->where('a.created_at', '<=', $fin.' 23:59:59');
        }

        if (! empty($filtros['id_gestion'])) {
            $idGestion = $filtros['id_gestion'];
            $query->where(function ($builder) use ($idGestion): void {
                $builder->where('e.id_gestion', $idGestion)
                    ->orWhere('ep.id_gestion', $idGestion);
            });
        }

        return $query;
    }
}
