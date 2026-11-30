<?php

namespace App\Http\Controllers;

use App\Events\ExpedienteEstadoCambiado;
use App\Mail\AvisoExpedienteListo;
use App\Models\Auditoria;
use App\Models\Expediente;
use App\Models\Formulario;
use App\Models\OrdenPago;
use App\Models\UbicacionArchivo;
use App\Support\EstadoExpediente;
use App\Support\HistorialExpediente;
use App\Support\RequisitosSnapshot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class SeguimientoController extends Controller
{
    private const ETIQUETAS = [
        'formulario' => 'formulario aprobado',
        'documentos' => 'documentos requeridos validados',
        'pagos' => 'recibo de pago validado',
        'archivo' => 'ubicación registrada en el archivo físico',
    ];

    public function estadoExpediente(Request $request, string $id_expediente): JsonResponse
    {
        $expediente = Expediente::with('postulante', 'tipoTramite.requisitos')
            ->findOrFail($id_expediente);

        $evaluacion = $this->evaluar($expediente);
        $historial = HistorialExpediente::obtener($expediente);

        Auditoria::registrar(
            'consultar_seguimiento',
            'expedientes',
            $expediente->id_expediente,
            'Semáforo e historial de seguimiento consultados desde el administrador.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'formulario' => $evaluacion['formulario'],
            'documentos' => $evaluacion['documentos'],
            'pagos' => $evaluacion['pagos'],
            'archivo' => $evaluacion['archivo'],
            'faltantes' => $evaluacion['faltantes'],
            'puede_cerrar' => count($evaluacion['faltantes']) === 0,
            'estado_expediente' => $expediente->estado,
            'estado_expediente_legible' => EstadoExpediente::etiqueta($expediente->estado),
            'historial' => $historial,
            'expediente' => [
                'id_expediente' => $expediente->id_expediente,
                'codigo_expediente' => $expediente->codigo_expediente,
                'estado' => $expediente->estado,
                'estado_legible' => EstadoExpediente::etiqueta($expediente->estado),
                'postulante' => $expediente->postulante,
            ],
        ]);
    }

    public function cerrarExpediente(Request $request, string $id_expediente): JsonResponse
    {
        $expediente = Expediente::with('tipoTramite.requisitos')
            ->findOrFail($id_expediente);

        $evaluacion = $this->evaluar($expediente);

        if (count($evaluacion['faltantes']) > 0) {
            return response()->json([
                'mensaje' => 'No se puede cerrar el expediente. Falta: '.implode(', ', $evaluacion['faltantes']).'.',
                'faltantes' => $evaluacion['faltantes'],
                'formulario' => $evaluacion['formulario'],
                'documentos' => $evaluacion['documentos'],
                'pagos' => $evaluacion['pagos'],
                'archivo' => $evaluacion['archivo'],
            ], 400);
        }

        if ($expediente->estado === 'LISTO_REGISTRO') {
            return response()->json([
                'mensaje' => 'El expediente ya se encuentra listo para registro institucional.',
                'expediente' => $expediente,
            ]);
        }

        $estadoAnterior = $expediente->estado;

        $expediente = DB::transaction(function () use ($id_expediente, $request): Expediente {
            $expediente = Expediente::whereKey($id_expediente)->lockForUpdate()->firstOrFail();

            $expediente->update([
                'estado' => 'LISTO_REGISTRO',
                'id_usuario_cierre' => $request->user()->id_usuario,
                'fecha_cierre' => now(),
            ]);

            return $expediente->load('postulante');
        });

        event(new ExpedienteEstadoCambiado(
            $expediente,
            $estadoAnterior,
            'LISTO_REGISTRO',
            $request->user()?->id_usuario,
            $request->ip(),
            'Expediente cerrado con semáforo en verde.'
        ));

        $this->notificarExpedienteListo($expediente);

        return response()->json([
            'mensaje' => 'Expediente marcado como listo para registro institucional.',
            'expediente' => $expediente,
        ]);
    }

    private function notificarExpedienteListo(Expediente $expediente): void
    {
        $postulante = $expediente->postulante;

        if (! $postulante?->email) {
            return;
        }

        try {
            Mail::to($postulante->email)->send(new AvisoExpedienteListo(
                trim($postulante->nombres.' '.$postulante->apellidos)
            ));
        } catch (Throwable $error) {
            Log::error('No se pudo enviar el aviso de expediente listo.', [
                'id_expediente' => $expediente->id_expediente,
                'error' => $error->getMessage(),
            ]);
        }
    }

    private function evaluar(Expediente $expediente): array
    {
        $formularioOk = Formulario::where('id_expediente', $expediente->id_expediente)
            ->where('estado', 'APROBADO')
            ->exists();

        $requisitosRequeridos = RequisitosSnapshot::requisitos($expediente)->filter(
            fn ($requisito) => $requisito['obligatorio'] && $requisito['activo']
        );

        $idsRequeridos = $requisitosRequeridos->pluck('id_requisito')->all();
        $documentos = $expediente->documentos()->get();
        $documentosRequeridos = $documentos->filter(
            fn ($documento) => in_array($documento->id_requisito, $idsRequeridos, true)
        );
        $documentosPorRequisito = $documentosRequeridos->keyBy('id_requisito');
        $hayDocumentosPendientes = $documentosRequeridos->contains(
            fn ($documento) => in_array($documento->estado, ['PENDIENTE', 'OBSERVADO'], true)
        );

        $documentosOk = $requisitosRequeridos->isEmpty()
            || (! $hayDocumentosPendientes
                && $requisitosRequeridos->every(
                    fn ($requisito) => $documentosPorRequisito->get($requisito['id_requisito'])?->estado === 'VALIDADO'
                ));

        $pagosOk = OrdenPago::where('id_expediente', $expediente->id_expediente)
            ->whereHas('recibo', fn ($query) => $query->where('estado', 'VALIDADO'))
            ->exists();

        $archivoOk = UbicacionArchivo::where('id_expediente', $expediente->id_expediente)->exists();

        $estado = [
            'formulario' => $formularioOk,
            'documentos' => $documentosOk,
            'pagos' => $pagosOk,
            'archivo' => $archivoOk,
        ];

        $faltantes = [];

        foreach (self::ETIQUETAS as $clave => $etiqueta) {
            if (! $estado[$clave]) {
                $faltantes[] = $etiqueta;
            }
        }

        return array_merge($estado, ['faltantes' => $faltantes]);
    }
}
