<?php

namespace App\Http\Controllers;

use App\Models\TipoTramite;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TipoTramiteController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['tipos_tramite' => TipoTramite::with('requisitos')->orderBy('nombre')->get()]);
    }

    public function indexPublic(): JsonResponse
    {
        return response()->json([
            'tipos_tramite' => TipoTramite::where('activo', true)->with('requisitos')->orderBy('nombre')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:100'],
            'descripcion' => ['nullable', 'string'],
            'activo' => ['nullable', 'boolean'],
            'requisitos' => ['nullable', 'array'],
            'requisitos.*' => ['uuid', 'exists:requisitos,id_requisito'],
        ], [
            'nombre.required' => 'El nombre del tipo de trámite es obligatorio.',
            'requisitos.*.exists' => 'Uno de los requisitos seleccionados no existe.',
        ]);

        $tipo = TipoTramite::create([
            'nombre' => $validated['nombre'],
            'descripcion' => $validated['descripcion'] ?? null,
            'activo' => $validated['activo'] ?? true,
            'created_at' => now(),
        ]);

        if (! empty($validated['requisitos'])) {
            $tipo->requisitos()->sync($validated['requisitos']);
        }

        return response()->json(['mensaje' => 'Tipo de trámite creado correctamente.', 'tipo_tramite' => $tipo->load('requisitos')], 201);
    }

    public function show(TipoTramite $tipos_tramite): JsonResponse
    {
        return response()->json(['tipo_tramite' => $tipos_tramite->load('requisitos')]);
    }

    public function update(Request $request, TipoTramite $tipos_tramite): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:100'],
            'descripcion' => ['nullable', 'string'],
            'activo' => ['nullable', 'boolean'],
            'requisitos' => ['nullable', 'array'],
            'requisitos.*' => ['uuid', 'exists:requisitos,id_requisito'],
        ], [
            'nombre.required' => 'El nombre del tipo de trámite es obligatorio.',
        ]);

        $tipos_tramite->update(collect($validated)->except('requisitos')->toArray());
        if (array_key_exists('requisitos', $validated)) {
            $tipos_tramite->requisitos()->sync($validated['requisitos'] ?? []);
        }

        return response()->json(['mensaje' => 'Tipo de trámite actualizado correctamente.', 'tipo_tramite' => $tipos_tramite->load('requisitos')]);
    }

    public function destroy(TipoTramite $tipos_tramite): JsonResponse
    {
        $tipos_tramite->update(['activo' => false]);

        return response()->json(['mensaje' => 'Tipo de trámite desactivado correctamente.']);
    }
}
