<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Expediente;
use App\Models\OrdenPago;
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
            ->orWhereRaw("CONCAT(COALESCE(nombres, ''), ' ', COALESCE(apellidos, '')) ILIKE ?", [$termino])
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
            ->with('postulante:id_postulante,ci,nombres,apellidos')
            ->where('codigo_expediente', 'ilike', $termino)
            ->orWhere('codigo_preregistro', 'ilike', $termino)
            ->limit(5)
            ->get()
            ->map(fn (Expediente $expediente): array => [
                'tipo' => 'EXPEDIENTE',
                'id' => $expediente->id_expediente,
                'titulo' => $expediente->codigo_expediente ?: $expediente->codigo_preregistro,
                'detalle' => trim(
                    ($expediente->postulante ? trim($expediente->postulante->nombres.' '.$expediente->postulante->apellidos).' · ' : '')
                    .'Estado: '.EstadoExpediente::etiqueta($expediente->estado)
                ),
                'url' => '/admin/revision-documentos?expediente='.$expediente->id_expediente,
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

        $ordenes = OrdenPago::query()
            ->with(['recibo:id_orden_pago,numero_recibo', 'expediente:id_expediente,codigo_expediente,codigo_preregistro'])
            ->where('numero_orden', 'ilike', $termino)
            ->orWhereHas('recibo', fn ($query) => $query->where('numero_recibo', 'ilike', $termino))
            ->limit(5)
            ->get()
            ->map(fn (OrdenPago $orden): array => [
                'tipo' => 'ORDEN_PAGO',
                'id' => $orden->id_orden_pago,
                'titulo' => $orden->numero_orden,
                'detalle' => 'Estado: '.$orden->estado.' · Recibo: '.($orden->recibo?->numero_recibo ?? 'sin registrar'),
                'url' => '/admin/ordenes-pago?numero_orden='.rawurlencode($orden->numero_orden),
            ]);

        $resultados = collect($postulantes)
            ->concat($expedientes)
            ->concat($carreras)
            ->concat($ordenes)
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
