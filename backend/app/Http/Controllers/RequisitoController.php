<?php

namespace App\Http\Controllers;

use App\Models\Requisito;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RequisitoController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['requisitos' => Requisito::orderBy('nombre')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:150'],
            'descripcion' => ['nullable', 'string'],
            'obligatorio' => ['nullable', 'boolean'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del requisito es obligatorio.',
        ]);

        $requisito = Requisito::create([
            'nombre' => $validated['nombre'],
            'descripcion' => $validated['descripcion'] ?? null,
            'obligatorio' => $validated['obligatorio'] ?? true,
            'activo' => $validated['activo'] ?? true,
            'created_at' => now(),
        ]);

        return response()->json(['mensaje' => 'Requisito creado correctamente.', 'requisito' => $requisito], 201);
    }

    public function show(Requisito $requisito): JsonResponse
    {
        return response()->json(['requisito' => $requisito]);
    }

    public function update(Request $request, Requisito $requisito): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:150'],
            'descripcion' => ['nullable', 'string'],
            'obligatorio' => ['nullable', 'boolean'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del requisito es obligatorio.',
        ]);

        $requisito->update($validated);

        return response()->json(['mensaje' => 'Requisito actualizado correctamente.', 'requisito' => $requisito]);
    }

    public function destroy(Requisito $requisito): JsonResponse
    {
        $requisito->update(['activo' => false]);

        return response()->json(['mensaje' => 'Requisito desactivado correctamente.']);
    }
}
