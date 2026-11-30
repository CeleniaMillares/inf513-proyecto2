<?php

namespace App\Http\Controllers;

use App\Models\ConceptoPago;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ConceptoPagoController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'conceptos_pago' => ConceptoPago::where('activo', true)
                ->orderBy('nombre')
                ->get(),
        ]);
    }

    public function adminIndex(): JsonResponse
    {
        return response()->json([
            'conceptos_pago' => ConceptoPago::orderBy('activo', 'desc')
                ->orderBy('nombre')
                ->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:100', 'unique:conceptos_pago,nombre'],
            'monto' => ['required', 'numeric', 'min:0', 'max:99999999.99'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del concepto es obligatorio.',
            'nombre.max' => 'El nombre del concepto no puede superar los 100 caracteres.',
            'nombre.unique' => 'Ya existe un concepto de pago con ese nombre.',
            'monto.required' => 'El monto es obligatorio.',
            'monto.numeric' => 'El monto debe ser un número válido.',
            'monto.min' => 'El monto no puede ser negativo.',
            'monto.max' => 'El monto es demasiado grande.',
            'activo.boolean' => 'El estado debe ser verdadero o falso.',
        ]);

        $concepto = ConceptoPago::create([
            'nombre' => $validated['nombre'],
            'monto' => $validated['monto'],
            'activo' => $validated['activo'] ?? true,
        ]);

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
            'monto' => ['required', 'numeric', 'min:0', 'max:99999999.99'],
            'activo' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del concepto es obligatorio.',
            'nombre.max' => 'El nombre del concepto no puede superar los 100 caracteres.',
            'nombre.unique' => 'Ya existe un concepto de pago con ese nombre.',
            'monto.required' => 'El monto es obligatorio.',
            'monto.numeric' => 'El monto debe ser un número válido.',
            'monto.min' => 'El monto no puede ser negativo.',
            'monto.max' => 'El monto es demasiado grande.',
            'activo.boolean' => 'El estado debe ser verdadero o falso.',
        ]);

        $concepto->update([
            'nombre' => $validated['nombre'],
            'monto' => $validated['monto'],
            'activo' => array_key_exists('activo', $validated) ? $validated['activo'] : $concepto->activo,
        ]);

        return response()->json([
            'mensaje' => 'Concepto de pago actualizado correctamente.',
            'concepto_pago' => $concepto,
        ]);
    }

    public function destroy(string $id): JsonResponse
    {
        $concepto = ConceptoPago::findOrFail($id);
        $concepto->activo = false;
        $concepto->save();

        return response()->json([
            'mensaje' => 'Concepto de pago desactivado correctamente.',
            'concepto_pago' => $concepto,
        ]);
    }
}
