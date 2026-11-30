<?php

namespace App\Http\Controllers;

use App\Events\DocumentoObservado;
use App\Models\DocumentoRecibido;
use App\Models\Expediente;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DocumentoController extends Controller
{
    public function indexPorExpediente(string $id_expediente): JsonResponse
    {
        try {
            $expediente = Expediente::with(['tipoTramite.requisitos', 'documentos.requisito', 'documentos.validador'])
                ->findOrFail($id_expediente);
        } catch (ModelNotFoundException $error) {
            return response()->json(['mensaje' => 'Expediente no encontrado.'], 404);
        }

        $requisitos = $expediente->tipoTramite?->requisitos ?? collect();
        foreach ($requisitos as $requisito) {
            DocumentoRecibido::firstOrCreate(
                ['id_expediente' => $expediente->id_expediente, 'id_requisito' => $requisito->id_requisito],
                ['estado' => 'PENDIENTE', 'recibido_fisico' => false, 'created_at' => now()]
            );
        }

        $expediente->load('documentos.requisito', 'documentos.validador');

        return response()->json([
            'expediente' => [
                'id_expediente' => $expediente->id_expediente,
                'codigo_expediente' => $expediente->codigo_expediente,
            ],
            'documentos' => $expediente->documentos->map(fn ($documento) => [
                'id_documento' => $documento->id_documento,
                'id_requisito' => $documento->id_requisito,
                'requisito' => $documento->requisito,
                'estado' => $documento->estado,
                'recibido_fisico' => $documento->recibido_fisico,
                'archivo_digital' => $documento->archivo_digital,
                'observacion' => $documento->observacion,
                'fecha_validacion' => $documento->fecha_validacion,
                'validador' => $documento->validador,
            ])->values(),
        ]);
    }

    public function marcarRecibido(Request $request, string $id_documento): JsonResponse
    {
        $validated = $request->validate([
            'recibido_fisico' => ['required', 'boolean'],
        ], [
            'recibido_fisico.required' => 'Debe indicar si el documento fue recibido físicamente.',
        ]);

        $documento = DocumentoRecibido::with('requisito')->find($id_documento);

        if (! $documento) {
            return response()->json(['mensaje' => 'Documento no encontrado.'], 404);
        }

        $documento->update(['recibido_fisico' => $validated['recibido_fisico']]);

        return response()->json([
            'mensaje' => $validated['recibido_fisico']
                ? 'Documento marcado como recibido físicamente.'
                : 'Documento marcado como no recibido físicamente.',
            'documento' => $documento->fresh(['requisito', 'validador']),
        ]);
    }

    public function validar(Request $request, string $id_documento): JsonResponse
    {
        $documento = DocumentoRecibido::with('requisito')->find($id_documento);

        if (! $documento) {
            return response()->json(['mensaje' => 'Documento no encontrado.'], 404);
        }

        if (! $documento->recibido_fisico) {
            return response()->json([
                'mensaje' => 'Marque el documento como recibido físicamente antes de validarlo.',
            ], 422);
        }

        $documento->update([
            'estado' => 'VALIDADO',
            'observacion' => null,
            'id_usuario_valida' => $request->user()?->id_usuario,
            'fecha_validacion' => now(),
        ]);

        return response()->json([
            'mensaje' => 'Documento validado correctamente.',
            'documento' => $documento->fresh(['requisito', 'validador']),
        ]);
    }

    public function observar(Request $request, string $id_documento): JsonResponse
    {
        $validated = $request->validate([
            'observacion' => ['required_without:motivo', 'string', 'max:1000'],
            'motivo' => ['required_without:observacion', 'string', 'max:1000'],
        ], [
            'observacion.required_without' => 'La observación es obligatoria.',
            'motivo.required_without' => 'El motivo de la observación es obligatorio.',
        ]);

        $documento = DocumentoRecibido::with('requisito')->find($id_documento);

        if (! $documento) {
            return response()->json(['mensaje' => 'Documento no encontrado.'], 404);
        }

        $motivo = $validated['observacion'] ?? $validated['motivo'];
        $usuario = $request->user();
        $ip = $request->ip();

        DB::transaction(function () use ($documento, $motivo, $usuario, $ip) {
            $documento->update([
                'estado' => 'OBSERVADO',
                'observacion' => $motivo,
                'id_usuario_valida' => $usuario?->id_usuario,
                'fecha_validacion' => now(),
            ]);

            event(new DocumentoObservado(
                $documento->fresh(['requisito', 'expediente']),
                $usuario?->id_usuario,
                $ip
            ));
        });

        return response()->json([
            'mensaje' => 'Documento observado correctamente.',
            'documento' => $documento->fresh(['requisito', 'validador']),
        ]);
    }
}
