<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Requisito;
use App\Support\CatalogoCache;
use App\Support\RequisitosSnapshot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RequisitoController extends Controller
{
    public function index(): JsonResponse
    {
        $requisitos = Requisito::orderBy('nombre')
            ->get()
            ->filter(fn (Requisito $requisito) => $requisito->activo || ! RequisitosSnapshot::esExcluido((string) $requisito->nombre))
            ->values();

        return response()->json(['requisitos' => $requisitos]);
    }

    public function indexPublic(Request $request): JsonResponse
    {
        $carreraId = trim((string) $request->query('carrera_id', ''));

        if ($carreraId !== '') {
            $datos = CatalogoCache::remember("catalogo:requisitos:public:{$carreraId}", function () use ($carreraId): array {
                $carrera = Carrera::with(['requisitos' => fn ($q) => $q->where('requisitos.activo', true)])
                    ->find($carreraId);

                return [
                    'aviso_fisico' => RequisitosSnapshot::AVISO_FOLDER_AMARILLO,
                    'requisitos' => RequisitosSnapshot::paraCarrera($carrera),
                ];
            });

            return response()->json($datos);
        }

        $datos = CatalogoCache::remember('catalogo:requisitos:public:general', fn (): array => [
            'aviso_fisico' => RequisitosSnapshot::AVISO_FOLDER_AMARILLO,
            'requisitos' => RequisitosSnapshot::paraCarrera(null),
        ]);

        return response()->json($datos);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:150', Rule::unique('requisitos', 'nombre')],
            'descripcion' => ['nullable', 'string'],
            'obligatorio' => ['nullable', 'boolean'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del requisito es obligatorio.',
            'nombre.unique' => 'El nombre del requisito ya existe.',
        ]);

        $requisito = Requisito::create([
            'nombre' => $validated['nombre'],
            'descripcion' => $validated['descripcion'] ?? null,
            'obligatorio' => $validated['obligatorio'] ?? true,
            'activo' => $validated['activo'] ?? true,
            'created_at' => now(),
        ]);

        CatalogoCache::limpiarCarreras();

        Auditoria::registrar(
            'CREAR_REQUISITO',
            'requisitos',
            (string) $requisito->id_requisito,
            'Requisito creado: '.$requisito->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Requisito creado correctamente.', 'requisito' => $requisito], 201);
    }

    public function show(Requisito $requisito): JsonResponse
    {
        return response()->json(['requisito' => $requisito]);
    }

    public function update(Request $request, Requisito $requisito): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:150', Rule::unique('requisitos', 'nombre')->ignore($requisito->id_requisito, 'id_requisito')],
            'descripcion' => ['nullable', 'string'],
            'obligatorio' => ['nullable', 'boolean'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del requisito es obligatorio.',
            'nombre.unique' => 'El nombre del requisito ya existe.',
        ]);

        $requisito->update($validated);
        CatalogoCache::limpiarCarreras();

        Auditoria::registrar(
            'ACTUALIZAR_REQUISITO',
            'requisitos',
            (string) $requisito->id_requisito,
            'Requisito actualizado: '.$requisito->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Requisito actualizado correctamente.', 'requisito' => $requisito]);
    }

    public function destroy(Request $request, Requisito $requisito): JsonResponse
    {
        $requisito->update(['activo' => false]);
        CatalogoCache::limpiarCarreras();

        Auditoria::registrar(
            'DESACTIVAR_REQUISITO',
            'requisitos',
            (string) $requisito->id_requisito,
            'Requisito desactivado: '.$requisito->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Requisito desactivado correctamente.']);
    }
}
