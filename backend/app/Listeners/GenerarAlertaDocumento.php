<?php

namespace App\Listeners;

use App\Events\DocumentoObservado;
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
        $nombreRequisito = $documento->requisito?->nombre ?? 'Documento';
        $motivo = $documento->observacion ? " Motivo: {$documento->observacion}" : '';
        $postulante = $documento->expediente?->postulante;

        Alerta::create([
            'id_expediente' => $documento->id_expediente,
            'tipo' => 'DOCUMENTO_OBSERVADO',
            'mensaje' => "El documento '{$nombreRequisito}' fue observado.{$motivo}",
            'resuelta' => false,
            'created_at' => now(),
        ]);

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
