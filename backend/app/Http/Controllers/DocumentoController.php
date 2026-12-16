<?php

namespace App\Http\Controllers;

use App\Events\DocumentoObservado;
use App\Models\Alerta;
use App\Models\Auditoria;
use App\Models\DocumentoRecibido;
use App\Models\Expediente;
use App\Support\RequisitosSnapshot;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class DocumentoController extends Controller
{
    public function indexPorExpediente(string $id_expediente): JsonResponse
    {
        try {
            $expediente = Expediente::with([
                'postulante',
                'carrera',
                'gestion',
                'formulario',
                'documentos.requisito',
                'documentos.validador',
            ])
                ->findOrFail($id_expediente);
        } catch (ModelNotFoundException $error) {
            return response()->json(['mensaje' => 'Expediente no encontrado.'], 404);
        }

        RequisitosSnapshot::congelar($expediente);
        RequisitosSnapshot::sincronizarDocumentos($expediente);

        $expediente->load('postulante', 'carrera', 'gestion', 'formulario', 'documentos.requisito', 'documentos.validador');

        $ordenPorRequisito = [];
        foreach (RequisitosSnapshot::requisitos($expediente)->values() as $indice => $req) {
            $idReq = (string) ($req['id_requisito'] ?? '');
            if ($idReq !== '') {
                $ordenPorRequisito[$idReq] = (int) ($req['orden'] ?? ($indice + 1));
            }
        }

        $documentos = $expediente->documentos
            ->sortBy([
                fn ($doc) => $doc->es_adicional ? 1 : 0,
                fn ($doc) => $ordenPorRequisito[(string) $doc->id_requisito] ?? PHP_INT_MAX,
                fn ($doc) => (string) $doc->created_at,
                fn ($doc) => (string) $doc->id_documento,
            ])
            ->values();

        return response()->json([
            'expediente' => [
                'id_expediente' => $expediente->id_expediente,
                'codigo_expediente' => $expediente->codigo_expediente,
                'codigo_preregistro' => $expediente->codigo_preregistro,
                'estado' => $expediente->estado,
                'postulante' => $expediente->postulante,
                'carrera' => $expediente->carrera,
                'gestion' => $expediente->gestion,
                'formulario' => $expediente->formulario,
            ],
            'resumen' => [
                'total' => $documentos->count(),
                'pendientes' => $documentos->where('estado', 'PENDIENTE')->count(),
                'recibidos' => $documentos->where('estado', 'RECIBIDO')->count(),
                'validados' => $documentos->where('estado', 'VALIDADO')->count(),
                'observados' => $documentos->where('estado', 'OBSERVADO')->count(),
            ],
            'documentos' => $documentos->map(fn ($documento) => $this->serializarDocumento($documento))->values(),
        ]);
    }

    private function serializarDocumento(DocumentoRecibido $documento): array
    {
        return [
            'id_documento' => $documento->id_documento,
            'id_expediente' => $documento->id_expediente,
            'id_requisito' => $documento->id_requisito,
            'requisito' => RequisitosSnapshot::serializarRequisito($documento),
            'nombre_requisito' => $documento->nombre_requisito_historico,
            'nombre_requisito_historico' => $documento->nombre_requisito_historico,
            'obligatorio_requisito' => $documento->obligatorio_requisito_historico,
            'obligatorio_requisito_historico' => $documento->obligatorio_requisito_historico,
            'es_adicional' => $documento->es_adicional,
            'estado' => $documento->estado,
            'recibido_fisico' => $documento->recibido_fisico,
            'presentado_fisico' => (bool) $documento->recibido_fisico,
            'archivo_digital' => $documento->archivo_digital,
            'observacion' => $documento->observacion,
            'fecha_validacion' => $documento->fecha_validacion,
            'validador' => $documento->validador,
        ];
    }

    public function marcarRecibido(Request $request, string $id_documento): JsonResponse
    {
        $validated = $request->validate([
            'recibido_fisico' => ['required', 'boolean'],
        ], [
            'recibido_fisico.required' => 'Debe indicar si el documento fue recibido físicamente.',
        ]);

        $documento = DocumentoRecibido::with(['requisito', 'expediente'])->find($id_documento);

        if (! $documento) {
            return response()->json(['mensaje' => 'Documento no encontrado.'], 404);
        }

        $documento->expediente?->verificarNoCerrado();

        $datos = ['recibido_fisico' => $validated['recibido_fisico']];

        if ($validated['recibido_fisico']) {
            $datos['estado'] = 'RECIBIDO';
            $datos['observacion'] = null;
        } elseif ($documento->estado !== 'VALIDADO') {
            $datos['estado'] = 'PENDIENTE';
        }

        $documento->update($datos);
        $documento->expediente?->recalcularEstadoSegunCotejo(
            $request->user()?->id_usuario,
            $request->ip()
        );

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
            'documento' => $this->serializarDocumento($documento->fresh(['requisito', 'validador'])),
            'expediente_estado' => $documento->expediente?->fresh()?->estado,
        ]);
    }

    public function validar(Request $request, string $id_documento): JsonResponse
    {
        $request->validate([
            'recibir_fisico' => ['nullable', 'boolean'],
            'recibido_fisico' => ['nullable', 'boolean'],
            'presentado_fisico' => ['nullable', 'boolean'],
        ]);

        $documento = DocumentoRecibido::with(['requisito', 'expediente'])->find($id_documento);

        if (! $documento) {
            return response()->json(['mensaje' => 'Documento no encontrado.'], 404);
        }

        $documento->expediente?->verificarNoCerrado();

        $recibirFisico = $request->boolean('recibir_fisico')
            || $request->boolean('recibido_fisico')
            || $request->boolean('presentado_fisico');

        if ($documento->estado === 'VALIDADO') {
            return response()->json([
                'mensaje' => 'El documento ya se encuentra aprobado.',
                'documento' => $this->serializarDocumento($documento->fresh(['requisito', 'validador'])),
                'expediente_estado' => $documento->expediente?->fresh()?->estado,
            ]);
        }

        if (! $recibirFisico && (! $documento->recibido_fisico || ! in_array($documento->estado, ['RECIBIDO', 'OBSERVADO'], true))) {
            return response()->json([
                'mensaje' => 'El documento debe recibirse físicamente antes de aprobarlo.',
            ], 422);
        }

        $usuario = $request->user();
        $ip = $request->ip();

        DB::transaction(function () use ($documento, $usuario, $ip, $recibirFisico): void {
            $nombreRequisito = $documento->nombre_requisito_historico;

            $actualizacion = [
                'estado' => 'VALIDADO',
                'observacion' => null,
                'id_usuario_valida' => $usuario?->id_usuario,
                'fecha_validacion' => now(),
            ];
            if ($recibirFisico) {
                $actualizacion['recibido_fisico'] = true;
            }

            $documento->update($actualizacion);

            Alerta::where('id_expediente', $documento->id_expediente)
                ->where('tipo', 'DOCUMENTO_OBSERVADO')
                ->where('resuelta', false)
                ->where('mensaje', 'like', "El documento '{$nombreRequisito}' fue observado.%")
                ->update(['resuelta' => true]);

            $expediente = $documento->expediente;
            if ($expediente) {
                $quedanObservados = $expediente->documentos()->where('estado', 'OBSERVADO')->exists();
                if (! $quedanObservados) {
                    Alerta::where('id_expediente', $expediente->id_expediente)
                        ->where('tipo', 'DOCUMENTO_OBSERVADO')
                        ->where('resuelta', false)
                        ->update(['resuelta' => true]);
                }

                $expediente->recalcularEstadoSegunCotejo($usuario?->id_usuario, $ip);
            }
        });

        Auditoria::registrar(
            'validar_documento',
            'expedientes',
            $documento->id_expediente,
            "Documento {$documento->nombre_requisito_historico} validado.",
            $usuario?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Documento validado correctamente.',
            'documento' => $this->serializarDocumento($documento->fresh(['requisito', 'validador'])),
            'expediente_estado' => $documento->expediente?->fresh()?->estado,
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

        $documento = DocumentoRecibido::with(['requisito', 'expediente'])->find($id_documento);

        if (! $documento) {
            return response()->json(['mensaje' => 'Documento no encontrado.'], 404);
        }

        $documento->expediente?->verificarNoCerrado();

        $motivo = $validated['observacion'] ?? $validated['motivo'];
        $usuario = $request->user();
        $ip = $request->ip();

        DB::transaction(function () use ($documento, $motivo, $usuario, $ip) {
            $documento->update([
                'estado' => 'OBSERVADO',
                'recibido_fisico' => false,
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
            'documento' => $this->serializarDocumento($documento->fresh(['requisito', 'validador'])),
            'expediente_estado' => $documento->expediente?->fresh()?->estado,
        ]);
    }

    public function adjuntar(Request $request, string $id_documento): JsonResponse
    {
        $request->validate([
            'archivo' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'archivo.required' => 'Debe seleccionar un archivo.',
            'archivo.file' => 'El archivo seleccionado no es válido.',
            'archivo.mimes' => 'Solo se permiten archivos .pdf, .jpg, .jpeg, .png o .webp.',
            'archivo.max' => 'El archivo supera los 5MB permitidos.',
        ]);

        $documento = DocumentoRecibido::with('expediente')->find($id_documento);

        if (! $documento) {
            return response()->json(['mensaje' => 'Documento no encontrado.'], 404);
        }

        $documento->expediente?->verificarNoCerrado();

        $ruta = $request->file('archivo')->store('documentos/'.$documento->id_expediente, 'local');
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
            'documento' => $this->serializarDocumento($documento->fresh(['requisito', 'validador'])),
            'expediente_estado' => $documento->expediente?->fresh()?->estado,
        ]);
    }

    public function crearAdicional(Request $request, string $id_expediente): JsonResponse
    {
        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:150'],
            'archivo' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'nombre.required' => 'El nombre del documento adicional es obligatorio.',
            'nombre.max' => 'El nombre del documento adicional no puede superar los 150 caracteres.',
            'archivo.mimes' => 'Solo se permiten archivos .pdf, .jpg, .jpeg, .png o .webp.',
            'archivo.max' => 'El archivo supera los 5MB permitidos.',
        ]);

        $expediente = Expediente::find($id_expediente);

        if (! $expediente) {
            return response()->json(['mensaje' => 'Expediente no encontrado.'], 404);
        }

        $expediente->verificarNoCerrado();

        $ruta = $request->hasFile('archivo')
            ? $request->file('archivo')->store('documentos/'.$expediente->id_expediente, 'local')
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

    public function descargarArchivo(Request $request, string $id_documento): JsonResponse|BinaryFileResponse
    {
        $documento = DocumentoRecibido::with('expediente')->find($id_documento);

        if (! $documento || ! $documento->expediente || ! $documento->archivo_digital) {
            return response()->json(['mensaje' => 'Archivo del documento no encontrado.'], 404);
        }

        $ruta = ltrim(str_replace('\\', '/', (string) $documento->archivo_digital), '/');

        if ($ruta === '' || str_contains($ruta, '..')) {
            return response()->json(['mensaje' => 'Archivo del documento no encontrado.'], 404);
        }

        if (! Storage::disk('local')->exists($ruta)) {
            return response()->json(['mensaje' => 'El archivo físico no existe en el servidor.'], 404);
        }

        Auditoria::registrar(
            'descarga_documento',
            'expedientes',
            $documento->id_expediente,
            "Archivo digital consultado para el documento '{$documento->nombre_requisito_historico}'.",
            $request->user()?->id_usuario
        );

        return response()->file(Storage::disk('local')->path($ruta), [
            'Content-Disposition' => 'inline; filename="'.basename($ruta).'"',
        ]);
    }
}
