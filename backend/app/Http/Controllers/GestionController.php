<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Gestion;
use App\Support\CatalogoCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class GestionController extends Controller
{
    public function index(): JsonResponse
    {
        $gestiones = CatalogoCache::remember('catalogo:gestiones:admin', function () {
            return Gestion::orderByDesc('fecha_inicio')->orderByDesc('created_at')->get()->toArray();
        });

        return response()->json([
            'gestiones' => $gestiones,
        ]);
    }

    public function indexPublic(): JsonResponse
    {
        $gestiones = CatalogoCache::remember('catalogo:gestiones:public', function () {
            return Gestion::where('activa', true)
                ->orderByDesc('fecha_inicio')
                ->orderByDesc('created_at')
                ->get()
                ->toArray();
        });

        return response()->json([
            'gestiones' => $gestiones,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $tipo = strtoupper(trim((string) $request->input('tipo', 'SEMESTRAL')));
        $request->merge(['tipo' => $tipo]);

        $validated = $request->validate([
            'nombre' => [
                'required',
                'string',
                'max:50',
                'regex:/^[\p{L}\p{N}\/ -]+$/u',
                Rule::unique('gestiones', 'nombre')->where(fn ($query) => $query->where('tipo', $tipo)),
            ],
            'tipo' => ['required', Rule::in(['SEMESTRAL', 'ANUAL'])],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
            'activa' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del periodo académico es obligatorio.',
            'nombre.regex' => 'El periodo académico solo puede contener letras, números, espacios, guiones y / (ej. 1/2027, 2/2027 o 2027).',
            'nombre.unique' => 'Ya existe un periodo académico con ese nombre para el régimen seleccionado.',
            'tipo.required' => 'El tipo de régimen del periodo académico es obligatorio.',
            'tipo.in' => 'El tipo de régimen debe ser SEMESTRAL o ANUAL.',
            'fecha_inicio.date' => 'La fecha de inicio no es válida.',
            'fecha_fin.date' => 'La fecha de fin no es válida.',
            'fecha_fin.after_or_equal' => 'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
        ]);

        $activa = (bool) ($validated['activa'] ?? true);

        $gestion = DB::transaction(function () use ($validated, $activa, $request): Gestion {
            if ($activa) {
                Gestion::where('activa', true)
                    ->where('tipo', $validated['tipo'])
                    ->update(['activa' => false]);
            }

            $gestion = Gestion::create([
                ...$validated,
                'activa' => $activa,
                'created_at' => now(),
            ]);

            Auditoria::registrar(
                'CREAR_GESTION',
                'gestiones',
                (string) $gestion->id_gestion,
                "Periodo académico creado ({$gestion->tipo}): {$gestion->nombre}",
                $request->user()?->id_usuario
            );

            return $gestion;
        });

        CatalogoCache::limpiarGestiones();

        return response()->json(['mensaje' => 'Periodo académico creado correctamente.', 'gestion' => $gestion], 201);
    }

    public function show(Gestion $gestion): JsonResponse
    {
        return response()->json(['gestion' => $gestion]);
    }

    public function update(Request $request, Gestion $gestion): JsonResponse
    {
        if ($request->has('tipo')) {
            $request->merge(['tipo' => strtoupper(trim((string) $request->input('tipo')))]);
        }

        $tipoDestino = strtoupper(trim((string) $request->input('tipo', $gestion->tipo ?? 'SEMESTRAL')));

        $validated = $request->validate([
            'nombre' => [
                'sometimes',
                'required',
                'string',
                'max:50',
                'regex:/^[\p{L}\p{N}\/ -]+$/u',
                Rule::unique('gestiones', 'nombre')
                    ->where(fn ($query) => $query->where('tipo', $tipoDestino))
                    ->ignore($gestion->id_gestion, 'id_gestion'),
            ],
            'tipo' => ['sometimes', 'required', Rule::in(['SEMESTRAL', 'ANUAL'])],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
            'activa' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del periodo académico es obligatorio.',
            'nombre.regex' => 'El periodo académico solo puede contener letras, números, espacios, guiones y / (ej. 1/2027, 2/2027 o 2027).',
            'nombre.unique' => 'Ya existe un periodo académico con ese nombre para el régimen seleccionado.',
            'tipo.required' => 'El tipo de régimen del periodo académico es obligatorio.',
            'tipo.in' => 'El tipo de régimen debe ser SEMESTRAL o ANUAL.',
            'fecha_fin.after_or_equal' => 'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
        ]);

        $gestion = DB::transaction(function () use ($gestion, $validated, $tipoDestino, $request): Gestion {
            $seraActiva = array_key_exists('activa', $validated)
                ? (bool) $validated['activa']
                : (bool) $gestion->activa;

            if ($seraActiva) {
                Gestion::where('activa', true)
                    ->where('tipo', $tipoDestino)
                    ->where('id_gestion', '!=', $gestion->id_gestion)
                    ->update(['activa' => false]);
            }

            $gestion->update($validated);

            Auditoria::registrar(
                'ACTUALIZAR_GESTION',
                'gestiones',
                (string) $gestion->id_gestion,
                "Periodo académico actualizado ({$gestion->tipo}): {$gestion->nombre}",
                $request->user()?->id_usuario
            );

            return $gestion->fresh();
        });

        CatalogoCache::limpiarGestiones();

        return response()->json(['mensaje' => 'Periodo académico actualizado correctamente.', 'gestion' => $gestion]);
    }

    public function destroy(Request $request, Gestion $gestion): JsonResponse
    {
        $gestion->update(['activa' => false]);
        CatalogoCache::limpiarGestiones();

        Auditoria::registrar(
            'DESACTIVAR_GESTION',
            'gestiones',
            (string) $gestion->id_gestion,
            'Periodo académico desactivado: '.$gestion->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Periodo académico desactivado correctamente.']);
    }
}
