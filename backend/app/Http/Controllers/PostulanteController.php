<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Postulante;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PostulanteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $termino = trim((string) $request->query('q', ''));
        $porPagina = (int) $request->query('per_page', 15);
        $porPagina = max(1, min(50, $porPagina));

        $consulta = Postulante::query()
            ->when($termino !== '', function ($query) use ($termino): void {
                $query->where(function ($subconsulta) use ($termino): void {
                    $subconsulta->where('ci', 'ilike', '%'.$termino.'%')
                        ->orWhere('nombres', 'ilike', '%'.$termino.'%')
                        ->orWhere('apellidos', 'ilike', '%'.$termino.'%');
                });
            })
            ->orderBy('apellidos')
            ->orderBy('nombres');

        $pagina = $consulta->paginate($porPagina)->withQueryString();

        return response()->json([
            'postulantes' => $pagina->items(),
            'paginacion' => [
                'total' => $pagina->total(),
                'por_pagina' => $pagina->perPage(),
                'pagina_actual' => $pagina->currentPage(),
                'ultima_pagina' => $pagina->lastPage(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ci' => ['required', 'string', 'max:20', 'unique:postulantes,ci'],
            'nombres' => ['required', 'string', 'max:100'],
            'apellidos' => ['required', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:150', 'ends_with:@gmail.com', Rule::unique('postulantes', 'email')],
            'telefono' => ['nullable', 'string', 'max:30'],
            'colegio_procedencia' => ['nullable', 'string', 'max:150'],
        ], [
            'ci.required' => 'La C.I. es obligatoria.',
            'ci.string' => 'La C.I. debe ser texto.',
            'ci.max' => 'La C.I. no puede superar los 20 caracteres.',
            'ci.unique' => 'La C.I. ya está registrada.',
            'nombres.required' => 'Los nombres son obligatorios.',
            'nombres.string' => 'Los nombres deben ser texto.',
            'nombres.max' => 'Los nombres no pueden superar los 100 caracteres.',
            'apellidos.required' => 'Los apellidos son obligatorios.',
            'apellidos.string' => 'Los apellidos deben ser texto.',
            'apellidos.max' => 'Los apellidos no pueden superar los 100 caracteres.',
            'email.email' => 'El correo electrónico no tiene un formato válido.',
            'email.ends_with' => 'El correo debe ser de Gmail',
            'email.max' => 'El correo electrónico no puede superar los 150 caracteres.',
            'email.unique' => 'El correo electrónico ya está registrado.',
            'telefono.string' => 'El teléfono debe ser texto.',
            'telefono.max' => 'El teléfono no puede superar los 30 caracteres.',
            'colegio_procedencia.string' => 'El colegio de procedencia debe ser texto.',
            'colegio_procedencia.max' => 'El colegio de procedencia no puede superar los 150 caracteres.',
        ]);

        $postulante = Postulante::create([
            'ci' => $validated['ci'],
            'nombres' => $validated['nombres'],
            'apellidos' => $validated['apellidos'],
            'email' => ($validated['email'] ?? null) ?: null,
            'telefono' => ($validated['telefono'] ?? null) ?: null,
            'colegio_procedencia' => ($validated['colegio_procedencia'] ?? null) ?: null,
            'created_at' => now(),
        ]);

        Auditoria::create([
            'id_usuario' => $request->user()?->id_usuario,
            'accion' => 'CREAR_POSTULANTE',
            'recurso' => 'postulantes/'.$postulante->id_postulante,
            'resultado' => 'EXITO',
            'ip' => $request->ip() ?? '0.0.0.0',
            'detalle' => 'Postulante registrado desde gestión interna.',
            'created_at' => now(),
        ]);

        return response()->json([
            'mensaje' => 'Postulante creado correctamente.',
            'postulante' => $postulante,
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $postulante = Postulante::findOrFail($id);
        $postulante->expedientes()->where('estado', 'LISTO_REGISTRO')->first()?->verificarNoCerrado();

        $validated = $request->validate([
            'nombres' => ['sometimes', 'required', 'string', 'max:100'],
            'apellidos' => ['sometimes', 'required', 'string', 'max:100'],
            'email' => [
                'nullable',
                'email',
                'max:150',
                'ends_with:@gmail.com',
                Rule::unique('postulantes', 'email')->ignore($postulante->id_postulante, 'id_postulante'),
            ],
            'telefono' => ['nullable', 'string', 'max:30'],
            'colegio_procedencia' => ['nullable', 'string', 'max:150'],
        ], [
            'nombres.required' => 'Los nombres son obligatorios.',
            'nombres.string' => 'Los nombres deben ser texto.',
            'nombres.max' => 'Los nombres no pueden superar los 100 caracteres.',
            'apellidos.required' => 'Los apellidos son obligatorios.',
            'apellidos.string' => 'Los apellidos deben ser texto.',
            'apellidos.max' => 'Los apellidos no pueden superar los 100 caracteres.',
            'email.email' => 'El correo electrónico no tiene un formato válido.',
            'email.ends_with' => 'El correo debe ser de Gmail',
            'email.max' => 'El correo electrónico no puede superar los 150 caracteres.',
            'email.unique' => 'El correo electrónico ya está registrado.',
            'telefono.string' => 'El teléfono debe ser texto.',
            'telefono.max' => 'El teléfono no puede superar los 30 caracteres.',
            'colegio_procedencia.string' => 'El colegio de procedencia debe ser texto.',
            'colegio_procedencia.max' => 'El colegio de procedencia no puede superar los 150 caracteres.',
        ]);

        foreach (['email', 'telefono', 'colegio_procedencia'] as $campoOpcional) {
            if (array_key_exists($campoOpcional, $validated)) {
                $validated[$campoOpcional] = $validated[$campoOpcional] ?: null;
            }
        }

        $postulante->update($validated);

        Auditoria::create([
            'id_usuario' => $request->user()?->id_usuario,
            'accion' => 'ACTUALIZAR_POSTULANTE',
            'recurso' => 'postulantes/'.$postulante->id_postulante,
            'resultado' => 'EXITO',
            'ip' => $request->ip() ?? '0.0.0.0',
            'detalle' => 'Datos personales del postulante actualizados.',
            'created_at' => now(),
        ]);

        return response()->json([
            'mensaje' => 'Datos del postulante actualizados correctamente.',
            'postulante' => $postulante->fresh(),
        ]);
    }
}
