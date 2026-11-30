<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Expediente;
use App\Models\Postulante;
use App\Support\EstadoExpediente;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BusquedaController extends Controller
{
    public function search(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'max:100'],
        ], [
            'q.required' => 'El término de búsqueda es obligatorio.',
            'q.string' => 'El término de búsqueda debe ser texto.',
            'q.max' => 'El término de búsqueda no puede superar los 100 caracteres.',
        ]);

        $termino = '%'.trim($validated['q']).'%';

        $postulantes = Postulante::query()
            ->where('ci', 'ilike', $termino)
            ->orWhere('nombres', 'ilike', $termino)
            ->orWhere('apellidos', 'ilike', $termino)
            ->limit(5)
            ->get()
            ->map(fn (Postulante $postulante): array => [
                'tipo' => 'POSTULANTE',
                'id' => $postulante->id_postulante,
                'titulo' => trim($postulante->nombres.' '.$postulante->apellidos),
                'detalle' => 'CI: '.$postulante->ci,
                'url' => '/admin/ventanilla?ci='.rawurlencode($postulante->ci),
            ]);

        $expedientes = Expediente::query()
            ->where('codigo_expediente', 'ilike', $termino)
            ->orWhere('codigo_preregistro', 'ilike', $termino)
            ->limit(5)
            ->get()
            ->map(fn (Expediente $expediente): array => [
                'tipo' => 'EXPEDIENTE',
                'id' => $expediente->id_expediente,
                'titulo' => $expediente->codigo_expediente ?? $expediente->codigo_preregistro,
                'detalle' => 'Estado: '.EstadoExpediente::etiqueta($expediente->estado),
                'url' => '/admin/cotejo/'.$expediente->id_expediente,
            ]);

        $carreras = Carrera::query()
            ->where('nombre', 'ilike', $termino)
            ->limit(5)
            ->get()
            ->map(fn (Carrera $carrera): array => [
                'tipo' => 'CARRERA',
                'id' => $carrera->id_carrera,
                'titulo' => $carrera->nombre,
                'detalle' => 'Código: '.$carrera->codigo,
                'url' => '/admin/catalogo',
            ]);

        $resultados = collect($postulantes)
            ->concat($expedientes)
            ->concat($carreras)
            ->values();

        Auditoria::registrar(
            'buscar_global',
            'busqueda',
            'admin',
            'Búsqueda global administrativa con '.$resultados->count().' resultado(s).',
            $request->user()?->id_usuario,
            $resultados->isEmpty() ? 'FALLO' : 'EXITO'
        );

        return response()->json(['resultados' => $resultados]);
    }
}
