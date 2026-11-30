<?php

namespace App\Http\Controllers;

use App\Events\DocumentoObservado;
use App\Models\Auditoria;
use App\Models\DocumentoRecibido;
use App\Models\Expediente;
use App\Support\RequisitosSnapshot;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DocumentoController extends Controller
{
    public function indexPorExpediente(string $id_expediente): JsonResponse
    {
        try {
            $expediente = Expediente::with(['documentos.requisito', 'documentos.validador'])
                ->findOrFail($id_expediente);
        } catch (ModelNotFoundException $error) {
            return response()->json(['mensaje' => 'Expediente no encontrado.'], 404);
        }

        RequisitosSnapshot::congelar($expediente);
        RequisitosSnapshot::sincronizarDocumentos($expediente);

        $expediente->load('documentos.requisito', 'documentos.validador');

        $documentos = $expediente->documentos;

        return response()->json([
            'expediente' => [
                'id_expediente' => $expediente->id_expediente,
                'codigo_expediente' => $expediente->codigo_expediente,
            ],
            'resumen' => [
                'total' => $documentos->count(),
                'pendientes' => $documentos->where('estado', 'PENDIENTE')->count(),
                'recibidos' => $documentos->where('estado', 'RECIBIDO')->count(),
                'validados' => $documentos->where('estado', 'VALIDADO')->count(),
                'observados' => $documentos->where('estado', 'OBSERVADO')->count(),
            ],
            'documentos' => $documentos->map(fn ($documento) => [
                'id_documento' => $documento->id_documento,
                'id_requisito' => $documento->id_requisito,
                'requisito' => RequisitosSnapshot::serializarRequisito($documento),
                'nombre_requisito' => $documento->nombre_requisito_historico,
                'obligatorio_requisito' => $documento->obligatorio_requisito_historico,
                'es_adicional' => $documento->es_adicional,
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

        $datos = ['recibido_fisico' => $validated['recibido_fisico']];

        if ($validated['recibido_fisico']) {
            $datos['estado'] = 'RECIBIDO';
            $datos['observacion'] = null;
        } elseif ($documento->estado !== 'VALIDADO') {
            $datos['estado'] = 'PENDIENTE';
        }

        $documento->update($datos);

        Auditoria::registrar(
            $validated['recibido_fisico'] ? 'marcar_documento_recibido' : 'marcar_documento_no_recibido',
            'expedientes',
            $documento->id_expediente,
            "Documento {$documento->nombre_requisito_historico} marcado como ".($validated['recibido_fisico'] ? 'recibido' : 'no recibido').'.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => $validated['recibido_fisico']
                ? 'Documento recibido físicamente.'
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

        if ($documento->estado === 'VALIDADO') {
            return response()->json([
                'mensaje' => 'El documento ya se encuentra validado.',
                'documento' => $documento->fresh(['requisito', 'validador']),
            ]);
        }

        if ($documento->estado !== 'RECIBIDO' || ! $documento->recibido_fisico) {
            return response()->json([
                'mensaje' => 'El documento debe estar RECIBIDO físicamente antes de validarlo.',
            ], 422);
        }

        $documento->update([
            'estado' => 'VALIDADO',
            'observacion' => null,
            'id_usuario_valida' => $request->user()?->id_usuario,
            'fecha_validacion' => now(),
        ]);

        Auditoria::registrar(
            'validar_documento',
            'expedientes',
            $documento->id_expediente,
            "Documento {$documento->nombre_requisito_historico} validado.",
            $request->user()?->id_usuario
        );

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

        Auditoria::registrar(
            'observar_documento',
            'expedientes',
            $documento->id_expediente,
            "Documento {$documento->nombre_requisito_historico} observado. Motivo: {$motivo}",
            $usuario?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Documento observado correctamente.',
            'documento' => $documento->fresh(['requisito', 'validador']),
        ]);
    }

    public function adjuntar(Request $request, string $id_documento): JsonResponse
    {
        $request->validate([
            'archivo' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ], [
            'archivo.required' => 'Debe seleccionar un archivo.',
            'archivo.file' => 'El archivo seleccionado no es válido.',
            'archivo.mimes' => 'Solo se permiten archivos .pdf, .jpg, .jpeg o .png.',
            'archivo.max' => 'El archivo supera los 5MB permitidos.',
        ]);

        $documento = DocumentoRecibido::find($id_documento);

        if (! $documento) {
            return response()->json(['mensaje' => 'Documento no encontrado.'], 404);
        }

        $ruta = $request->file('archivo')->store('documentos/'.$documento->id_expediente, 'public');
        $documento->update(['archivo_digital' => $ruta]);

        Auditoria::registrar(
            'adjuntar_documento',
            'expedientes',
            $documento->id_expediente,
            "Archivo actualizado para el documento {$documento->nombre_requisito_historico}.",
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Archivo adjuntado correctamente.',
            'documento' => $documento->fresh(['requisito', 'validador']),
        ]);
    }

    public function crearAdicional(Request $request, string $id_expediente): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:150'],
            'archivo' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ], [
            'nombre.required' => 'El nombre del documento adicional es obligatorio.',
            'nombre.max' => 'El nombre del documento adicional no puede superar los 150 caracteres.',
            'archivo.mimes' => 'Solo se permiten archivos .pdf, .jpg, .jpeg o .png.',
            'archivo.max' => 'El archivo supera los 5MB permitidos.',
        ]);

        $expediente = Expediente::find($id_expediente);

        if (! $expediente) {
            return response()->json(['mensaje' => 'Expediente no encontrado.'], 404);
        }

        $ruta = $request->hasFile('archivo')
            ? $request->file('archivo')->store('documentos/'.$expediente->id_expediente, 'public')
            : null;

        $documento = DocumentoRecibido::create([
            'id_expediente' => $expediente->id_expediente,
            'id_requisito' => null,
            'nombre_requisito_snapshot' => $validated['nombre'],
            'obligatorio_snapshot' => false,
            'archivo_digital' => $ruta,
            'recibido_fisico' => false,
            'estado' => 'PENDIENTE',
            'es_adicional' => true,
            'created_at' => now(),
        ]);

        Auditoria::registrar(
            'crear_documento_adicional',
            'expedientes',
            $expediente->id_expediente,
            "Documento adicional {$validated['nombre']} creado.",
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Documento adicional agregado correctamente.',
            'documento' => $documento->load('validador'),
        ], 201);
    }
}
