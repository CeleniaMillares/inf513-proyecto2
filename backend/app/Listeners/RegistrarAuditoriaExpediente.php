<?php

namespace App\Listeners;

use App\Events\ExpedienteEstadoCambiado;
use App\Models\Auditoria;

class RegistrarAuditoriaExpediente
{
    public function handle(ExpedienteEstadoCambiado $event): void
    {
        Auditoria::registrar(
            'CAMBIO_ESTADO_EXPEDIENTE',
            'expedientes',
            (string) $event->expediente->id_expediente,
            $event->detalle ?? "Estado cambiado de {$event->estadoAnterior} a {$event->estadoNuevo}.",
            $event->idUsuario
        );
    }
}
