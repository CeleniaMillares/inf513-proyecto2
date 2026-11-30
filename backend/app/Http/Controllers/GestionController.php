<?php

namespace App\Http\Controllers;

use App\Models\Gestion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GestionController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['gestiones' => Gestion::orderByDesc('created_at')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:50', 'regex:/^[\p{L}\p{N}\/ -]+$/u'],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
            'activa' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del periodo académico es obligatorio.',
            'nombre.regex' => 'El periodo académico solo puede contener letras, números, espacios, guiones y / (ej. I/2027).',
            'fecha_inicio.date' => 'La fecha de inicio no es válida.',
            'fecha_fin.date' => 'La fecha de fin no es válida.',
            'fecha_fin.after_or_equal' => 'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
        ]);

        $gestion = Gestion::create([
            ...$validated,
            'activa' => $validated['activa'] ?? true,
            'created_at' => now(),
        ]);

        return response()->json(['mensaje' => 'Periodo académico creado correctamente.', 'gestion' => $gestion], 201);
    }

    public function show(Gestion $gestion): JsonResponse
    {
        return response()->json(['gestion' => $gestion]);
    }

    public function update(Request $request, Gestion $gestion): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:50', 'regex:/^[\p{L}\p{N}\/ -]+$/u'],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
            'activa' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del periodo académico es obligatorio.',
            'nombre.regex' => 'El periodo académico solo puede contener letras, números, espacios, guiones y / (ej. I/2027).',
            'fecha_fin.after_or_equal' => 'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
        ]);

        $gestion->update($validated);

        return response()->json(['mensaje' => 'Periodo académico actualizado correctamente.', 'gestion' => $gestion]);
    }

    public function destroy(Gestion $gestion): JsonResponse
    {
        $gestion->update(['activa' => false]);

        return response()->json(['mensaje' => 'Periodo académico desactivado correctamente.']);
    }
}
