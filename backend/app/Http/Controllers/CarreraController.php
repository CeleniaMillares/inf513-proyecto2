<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Gestion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CarreraController extends Controller
{
    public function index(): JsonResponse
    {
        return $this->listar(false);
    }

    public function indexPublic(): JsonResponse
    {
        return $this->listar(true);
    }

    private function listar(bool $soloActivos): JsonResponse
    {
        $gestion = $this->gestionActiva();
        $query = Carrera::query();

        if ($soloActivos) {
            $query->where('activo', true);
        }

        $carreras = $query->orderBy('nombre')->get()->map(function (Carrera $carrera) use ($gestion) {
            return array_merge(
                $carrera->toArray(),
                $gestion ? $carrera->cuposPara($gestion) : [
                    'cupo_maximo' => null,
                    'cupos_ocupados' => 0,
                    'cupos_disponibles' => null,
                ]
            );
        });

        return response()->json(['carreras' => $carreras]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:150', 'unique:carreras,nombre'],
            'codigo' => ['required', 'string', 'max:20', 'unique:carreras,codigo'],
            'tipo' => ['required', Rule::in(['ANUAL', 'SEMESTRAL'])],
            'descripcion' => ['nullable', 'string', 'max:1000'],
            'activo' => ['nullable', 'boolean'],
            'cupo_maximo' => ['nullable', 'integer', 'min:1', 'max:10000'],
        ], $this->mensajes());

        $carrera = Carrera::create([
            'nombre' => $validated['nombre'],
            'codigo' => $validated['codigo'],
            'tipo' => $validated['tipo'],
            'descripcion' => $validated['descripcion'] ?: null,
            'activo' => $validated['activo'] ?? true,
            'created_at' => now(),
        ]);

        Auditoria::registrar(
            'CREAR_CARRERA',
            'carreras',
            (string) $carrera->id_carrera,
            'Carrera creada: '.$carrera->nombre,
            $request->user()?->id_usuario
        );

        if (array_key_exists('cupo_maximo', $validated)) {
            $gestion = $this->gestionActiva();
            if (! $gestion) {
                return response()->json([
                    'mensaje' => 'No hay un periodo académico activo para asignar el cupo.',
                ], 422);
            }

            $gestion->carreras()->syncWithoutDetaching([
                $carrera->id_carrera => [
                    'activa' => true,
                    'cupo_maximo' => $validated['cupo_maximo'],
                ],
            ]);
        }

        return response()->json([
            'mensaje' => 'Carrera creada correctamente.',
            'carrera' => $this->serializar($carrera),
        ], 201);
    }

    public function show(Carrera $carrera): JsonResponse
    {
        return response()->json(['carrera' => $carrera->load('gestiones')]);
    }

    public function update(Request $request, Carrera $carrera): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:150', Rule::unique('carreras', 'nombre')->ignore($carrera->id_carrera, 'id_carrera')],
            'codigo' => ['sometimes', 'required', 'string', 'max:20', Rule::unique('carreras', 'codigo')->ignore($carrera->id_carrera, 'id_carrera')],
            'tipo' => ['sometimes', 'required', Rule::in(['ANUAL', 'SEMESTRAL'])],
            'descripcion' => ['nullable', 'string', 'max:1000'],
            'activo' => ['nullable', 'boolean'],
            'cupo_maximo' => ['nullable', 'integer', 'min:1', 'max:10000'],
        ], $this->mensajes());

        $cupoMaximo = $validated['cupo_maximo'] ?? null;
        unset($validated['cupo_maximo']);

        $carrera->update($validated);

        Auditoria::registrar(
            'ACTUALIZAR_CARRERA',
            'carreras',
            (string) $carrera->id_carrera,
            'Carrera actualizada: '.$carrera->nombre,
            $request->user()?->id_usuario
        );

        if ($request->has('cupo_maximo')) {
            $gestion = $this->gestionActiva();
            if (! $gestion) {
                return response()->json([
                    'mensaje' => 'No hay un periodo académico activo para asignar el cupo.',
                ], 422);
            }

            $gestion->carreras()->syncWithoutDetaching([
                $carrera->id_carrera => [
                    'activa' => true,
                    'cupo_maximo' => $cupoMaximo,
                ],
            ]);
        }

        return response()->json([
            'mensaje' => 'Carrera actualizada correctamente.',
            'carrera' => $this->serializar($carrera),
        ]);
    }

    public function destroy(Request $request, Carrera $carrera): JsonResponse
    {
        $carrera->update(['activo' => false]);

        Auditoria::registrar(
            'DESACTIVAR_CARRERA',
            'carreras',
            (string) $carrera->id_carrera,
            'Carrera desactivada: '.$carrera->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Carrera desactivada correctamente.']);
    }

    private function gestionActiva(): ?Gestion
    {
        return Gestion::where('activa', true)->orderByDesc('created_at')->first();
    }

    private function serializar(Carrera $carrera): array
    {
        $gestion = $this->gestionActiva();

        return array_merge(
            $carrera->toArray(),
            $gestion ? $carrera->cuposPara($gestion) : [
                'cupo_maximo' => null,
                'cupos_ocupados' => 0,
                'cupos_disponibles' => null,
            ]
        );
    }

    private function mensajes(): array
    {
        return [
            'nombre.required' => 'El nombre es obligatorio.',
            'nombre.string' => 'El nombre debe ser texto.',
            'nombre.max' => 'El nombre no puede superar los 150 caracteres.',
            'nombre.unique' => 'El nombre de la carrera ya existe.',
            'codigo.required' => 'El código es obligatorio.',
            'codigo.string' => 'El código debe ser texto.',
            'codigo.max' => 'El código no puede superar los 20 caracteres.',
            'codigo.unique' => 'El código de la carrera ya existe.',
            'tipo.required' => 'El tipo de carrera es obligatorio.',
            'tipo.in' => 'El tipo de carrera debe ser ANUAL o SEMESTRAL.',
            'descripcion.string' => 'La descripción debe ser texto.',
            'descripcion.max' => 'La descripción no puede superar los 1000 caracteres.',
            'activo.boolean' => 'El estado activo debe ser verdadero o falso.',
            'cupo_maximo.integer' => 'El cupo máximo debe ser un número entero.',
            'cupo_maximo.min' => 'El cupo máximo debe ser al menos 1.',
            'cupo_maximo.max' => 'El cupo máximo no puede superar 10000.',
        ];
    }
}
