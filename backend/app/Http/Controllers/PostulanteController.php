<?php

namespace App\Http\Controllers;

use App\Models\Postulante;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PostulanteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $termino = trim((string) $request->query('q', ''));
        $porPagina = (int) $request->query('per_page', 15);
        $porPagina = max(1, min(50, $porPagina));

        $consulta = Postulante::query()
            ->when($termino !== '', function ($query) use ($termino): void {
                $query->where(function ($subconsulta) use ($termino): void {
                    $subconsulta->where('ci', 'ilike', '%'.$termino.'%')
                        ->orWhere('nombres', 'ilike', '%'.$termino.'%')
                        ->orWhere('apellidos', 'ilike', '%'.$termino.'%');
                });
            })
            ->orderBy('apellidos')
            ->orderBy('nombres');

        $pagina = $consulta->paginate($porPagina)->withQueryString();

        return response()->json([
            'postulantes' => $pagina->items(),
            'paginacion' => [
                'total' => $pagina->total(),
                'por_pagina' => $pagina->perPage(),
                'pagina_actual' => $pagina->currentPage(),
                'ultima_pagina' => $pagina->lastPage(),
            ],
        ]);
    }
}
