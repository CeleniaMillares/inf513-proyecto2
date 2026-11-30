<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Requisito;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RequisitoController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['requisitos' => Requisito::orderBy('nombre')->get()]);
    }

    public function indexPublic(): JsonResponse
    {
        return response()->json([
            'requisitos' => Requisito::where('activo', true)->orderBy('nombre')->get(),
        ]);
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
