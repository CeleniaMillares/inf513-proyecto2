<?php

namespace App\Listeners;

use App\Events\DocumentoObservado;
use App\Events\ExpedienteEstadoCambiado;
use App\Mail\AvisoDocumentoObservado;
use App\Models\Alerta;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class GenerarAlertaDocumento
{
    public function handle(DocumentoObservado $event): void
    {
        $documento = $event->documento->loadMissing(['requisito', 'expediente.postulante']);
        $nombreRequisito = $documento->nombre_requisito_historico;
        $motivo = $documento->observacion ? " Motivo: {$documento->observacion}" : '';
        $expediente = $documento->expediente;
        $postulante = $expediente?->postulante;

        Alerta::create([
            'id_expediente' => $documento->id_expediente,
            'tipo' => 'DOCUMENTO_OBSERVADO',
            'mensaje' => "El documento '{$nombreRequisito}' fue observado.{$motivo}",
            'resuelta' => false,
            'created_at' => now(),
        ]);

        if ($expediente && ! $expediente->estaCerrado() && $expediente->estado !== 'OBSERVADO') {
            $estadoAnterior = $expediente->estado;
            $expediente->update(['estado' => 'OBSERVADO']);

            event(new ExpedienteEstadoCambiado(
                $expediente,
                $estadoAnterior,
                'OBSERVADO',
                $event->idUsuario,
                $event->ip,
                "Expediente actualizado a OBSERVADO por observación en '{$nombreRequisito}'."
            ));
        }

        if (! $postulante?->email) {
            return;
        }

        try {
            Mail::to($postulante->email)->send(new AvisoDocumentoObservado(
                trim($postulante->nombres.' '.$postulante->apellidos),
                $nombreRequisito,
                $documento->observacion ?? 'Sin motivo registrado'
            ));
        } catch (Throwable $error) {
            Log::error('No se pudo enviar el aviso de documento observado.', [
                'id_documento' => $documento->id_documento,
                'error' => $error->getMessage(),
            ]);
        }
    }
}
