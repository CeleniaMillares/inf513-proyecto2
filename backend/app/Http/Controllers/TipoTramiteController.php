<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\TipoTramite;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TipoTramiteController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['tipos_tramite' => TipoTramite::with('requisitos')->orderBy('nombre')->get()]);
    }

    public function indexPublic(): JsonResponse
    {
        return response()->json([
            'tipos_tramite' => TipoTramite::where('activo', true)
                ->with(['requisitos' => fn ($query) => $query->where('requisitos.activo', true)])
                ->orderBy('nombre')
                ->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:100', Rule::unique('tipos_tramite', 'nombre')],
            'descripcion' => ['nullable', 'string'],
            'activo' => ['nullable', 'boolean'],
            'requisitos' => ['nullable', 'array'],
            'requisitos.*' => ['uuid', 'exists:requisitos,id_requisito'],
        ], [
            'nombre.required' => 'El nombre del tipo de trámite es obligatorio.',
            'nombre.unique' => 'El nombre del tipo de trámite ya existe.',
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

        Auditoria::registrar(
            'CREAR_TIPO_TRAMITE',
            'tipos-tramite',
            (string) $tipo->id_tipo_tramite,
            'Tipo de trámite creado: '.$tipo->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Tipo de trámite creado correctamente.', 'tipo_tramite' => $tipo->load('requisitos')], 201);
    }

    public function show(TipoTramite $tipos_tramite): JsonResponse
    {
        return response()->json(['tipo_tramite' => $tipos_tramite->load('requisitos')]);
    }

    public function update(Request $request, TipoTramite $tipos_tramite): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:100', Rule::unique('tipos_tramite', 'nombre')->ignore($tipos_tramite->id_tipo_tramite, 'id_tipo_tramite')],
            'descripcion' => ['nullable', 'string'],
            'activo' => ['nullable', 'boolean'],
            'requisitos' => ['nullable', 'array'],
            'requisitos.*' => ['uuid', 'exists:requisitos,id_requisito'],
        ], [
            'nombre.required' => 'El nombre del tipo de trámite es obligatorio.',
            'nombre.unique' => 'El nombre del tipo de trámite ya existe.',
        ]);

        $tipos_tramite->update(collect($validated)->except('requisitos')->toArray());
        if (array_key_exists('requisitos', $validated)) {
            $tipos_tramite->requisitos()->sync($validated['requisitos'] ?? []);
        }

        Auditoria::registrar(
            'ACTUALIZAR_TIPO_TRAMITE',
            'tipos-tramite',
            (string) $tipos_tramite->id_tipo_tramite,
            'Tipo de trámite actualizado: '.$tipos_tramite->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Tipo de trámite actualizado correctamente.', 'tipo_tramite' => $tipos_tramite->load('requisitos')]);
    }

    public function destroy(Request $request, TipoTramite $tipos_tramite): JsonResponse
    {
        $tipos_tramite->update(['activo' => false]);

        Auditoria::registrar(
            'DESACTIVAR_TIPO_TRAMITE',
            'tipos-tramite',
            (string) $tipos_tramite->id_tipo_tramite,
            'Tipo de trámite desactivado: '.$tipos_tramite->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Tipo de trámite desactivado correctamente.']);
    }
}
