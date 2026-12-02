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
                ->orderBy('nombre')
                ->get()
                ->toArray();
        });

        return response()->json([
            'conceptos_pago' => $conceptos,
        ]);
    }

    public function adminIndex(): JsonResponse
    {
        $conceptos = CatalogoCache::remember('catalogo:conceptos:admin', function () {
            return ConceptoPago::orderBy('activo', 'desc')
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
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:100', 'unique:conceptos_pago,nombre'],
            'monto' => ['required', 'numeric', 'gt:0', 'max:99999999.99'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del concepto es obligatorio.',
            'nombre.max' => 'El nombre del concepto no puede superar los 100 caracteres.',
            'nombre.unique' => 'Ya existe un concepto de pago con ese nombre.',
            'monto.required' => 'El monto es obligatorio.',
            'monto.numeric' => 'El monto debe ser un número válido.',
            'monto.gt' => 'El monto debe ser mayor a 0.',
            'monto.max' => 'El monto es demasiado grande.',
            'activo.boolean' => 'El estado debe ser verdadero o falso.',
        ]);

        $concepto = ConceptoPago::create([
            'nombre' => $validated['nombre'],
            'monto' => $validated['monto'],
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

        $validated = $request->validate([
            'nombre' => [
                'required',
                'string',
                'max:100',
                Rule::unique('conceptos_pago', 'nombre')->ignore($id, 'id_concepto'),
            ],
            'monto' => ['required', 'numeric', 'gt:0', 'max:99999999.99'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del concepto es obligatorio.',
            'nombre.max' => 'El nombre del concepto no puede superar los 100 caracteres.',
            'nombre.unique' => 'Ya existe un concepto de pago con ese nombre.',
            'monto.required' => 'El monto es obligatorio.',
            'monto.numeric' => 'El monto debe ser un número válido.',
            'monto.gt' => 'El monto debe ser mayor a 0.',
            'monto.max' => 'El monto es demasiado grande.',
            'activo.boolean' => 'El estado debe ser verdadero o falso.',
        ]);

        $concepto->update([
            'nombre' => $validated['nombre'],
            'monto' => $validated['monto'],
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
