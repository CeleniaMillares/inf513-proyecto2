<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\ConceptoPago;
use App\Support\CatalogoCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ConceptoPagoController extends Controller
{
    public function index(): JsonResponse
    {
        $conceptos = CatalogoCache::remember('catalogo:conceptos:activos', function () {
            return ConceptoPago::where('activo', true)
                ->where('monto', '>', 0)
                ->orderBy('etapa')
                ->orderBy('orden')
                ->orderBy('nombre')
                ->get()
                ->toArray();
        });

        return response()->json([
            'conceptos_pago' => $conceptos,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $etapaObjetivo = $request->filled('etapa') ? (int) $request->input('etapa') : null;
        $modalidadObjetivo = $request->filled('modalidad') ? strtoupper(trim((string) $request->input('modalidad'))) : null;
        $permiteCero = $etapaObjetivo === 2 && $modalidadObjetivo === 'MEDICINA';

        $validated = $request->validate([
            'nombre' => [
                'required',
                'string',
                'max:100',
                Rule::unique('conceptos_pago', 'nombre')->where(function ($query) use ($etapaObjetivo, $modalidadObjetivo) {
                    $etapaObjetivo === null ? $query->whereNull('etapa') : $query->where('etapa', $etapaObjetivo);
                    $modalidadObjetivo === null ? $query->whereNull('modalidad') : $query->where('modalidad', $modalidadObjetivo);
                }),
            ],
            'monto' => ['required', 'numeric', $permiteCero ? 'gte:0' : 'gt:0', 'max:99999999.99'],
            'etapa' => ['nullable', 'integer', Rule::in([1, 2])],
            'modalidad' => ['nullable', 'string', Rule::in(['SEMESTRALIZADA', 'ANUALIZADA', 'MEDICINA', 'COMUN'])],
            'orden' => ['nullable', 'integer', 'min:0', 'max:999'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del concepto es obligatorio.',
            'nombre.max' => 'El nombre del concepto no puede superar los 100 caracteres.',
            'nombre.unique' => 'Ya existe un concepto de pago con ese nombre en esa etapa y modalidad.',
            'monto.required' => 'El monto es obligatorio.',
            'monto.numeric' => 'El monto debe ser un número válido.',
            'monto.gt' => 'El monto debe ser mayor a 0.',
            'monto.gte' => 'El monto debe ser mayor o igual a 0.',
            'monto.max' => 'El monto es demasiado grande.',
            'activo.boolean' => 'El estado debe ser verdadero o falso.',
        ]);

        $concepto = ConceptoPago::create([
            'nombre' => $validated['nombre'],
            'monto' => $validated['monto'],
            'etapa' => $etapaObjetivo,
            'modalidad' => $modalidadObjetivo,
            'orden' => $validated['orden'] ?? 0,
            'activo' => $validated['activo'] ?? true,
        ]);

        CatalogoCache::limpiarConceptos();

        Auditoria::registrar(
            'crear_concepto_pago',
            'conceptos_pago',
            $concepto->id_concepto,
            "Concepto de pago '{$concepto->nombre}' creado con monto {$concepto->monto} Bs.",
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Concepto de pago creado correctamente.',
            'concepto_pago' => $concepto,
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $concepto = ConceptoPago::findOrFail($id);
        $etapaObjetivo = $request->has('etapa')
            ? ($request->filled('etapa') ? (int) $request->input('etapa') : null)
            : $concepto->etapa;
        $modalidadObjetivo = $request->has('modalidad')
            ? ($request->filled('modalidad') ? strtoupper(trim((string) $request->input('modalidad'))) : null)
            : $concepto->modalidad;
        $permiteCero = $etapaObjetivo === 2 && $modalidadObjetivo === 'MEDICINA';

        $validated = $request->validate([
            'nombre' => [
                'required',
                'string',
                'max:100',
                Rule::unique('conceptos_pago', 'nombre')
                    ->where(function ($query) use ($etapaObjetivo, $modalidadObjetivo) {
                        $etapaObjetivo === null ? $query->whereNull('etapa') : $query->where('etapa', $etapaObjetivo);
                        $modalidadObjetivo === null ? $query->whereNull('modalidad') : $query->where('modalidad', $modalidadObjetivo);
                    })
                    ->ignore($id, 'id_concepto'),
            ],
            'monto' => ['required', 'numeric', $permiteCero ? 'gte:0' : 'gt:0', 'max:99999999.99'],
            'etapa' => ['nullable', 'integer', Rule::in([1, 2])],
            'modalidad' => ['nullable', 'string', Rule::in(['SEMESTRALIZADA', 'ANUALIZADA', 'MEDICINA', 'COMUN'])],
            'orden' => ['nullable', 'integer', 'min:0', 'max:999'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del concepto es obligatorio.',
            'nombre.max' => 'El nombre del concepto no puede superar los 100 caracteres.',
            'nombre.unique' => 'Ya existe un concepto de pago con ese nombre en esa etapa y modalidad.',
            'monto.required' => 'El monto es obligatorio.',
            'monto.numeric' => 'El monto debe ser un número válido.',
            'monto.gt' => 'El monto debe ser mayor a 0.',
            'monto.gte' => 'El monto debe ser mayor o igual a 0.',
            'monto.max' => 'El monto es demasiado grande.',
            'activo.boolean' => 'El estado debe ser verdadero o falso.',
        ]);

        $concepto->update([
            'nombre' => $validated['nombre'],
            'monto' => $validated['monto'],
            'etapa' => $etapaObjetivo,
            'modalidad' => $modalidadObjetivo,
            'orden' => array_key_exists('orden', $validated) ? ($validated['orden'] ?? 0) : $concepto->orden,
            'activo' => array_key_exists('activo', $validated) ? $validated['activo'] : $concepto->activo,
        ]);

        CatalogoCache::limpiarConceptos();

        Auditoria::registrar(
            'actualizar_concepto_pago',
            'conceptos_pago',
            $concepto->id_concepto,
            "Concepto de pago '{$concepto->nombre}' actualizado (monto: {$concepto->monto} Bs, activo: ".($concepto->activo ? 'sí' : 'no').').',
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Concepto de pago actualizado correctamente.',
            'concepto_pago' => $concepto,
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $concepto = ConceptoPago::findOrFail($id);
        $concepto->activo = false;
        $concepto->save();

        CatalogoCache::limpiarConceptos();

        Auditoria::registrar(
            'desactivar_concepto_pago',
            'conceptos_pago',
            $concepto->id_concepto,
            "Concepto de pago '{$concepto->nombre}' desactivado.",
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Concepto de pago desactivado correctamente.',
            'concepto_pago' => $concepto,
        ]);
    }
}
