<?php

namespace App\Listeners;

use App\Events\ExpedienteEstadoCambiado;
use App\Models\Auditoria;

class RegistrarAuditoriaExpediente
{
    public function handle(ExpedienteEstadoCambiado $event): void
    {
        Auditoria::create([
            'id_usuario' => $event->idUsuario,
            'accion' => 'CAMBIO_ESTADO_EXPEDIENTE',
            'recurso' => 'expedientes/'.$event->expediente->id_expediente,
            'resultado' => 'EXITO',
            'ip' => $event->ip ?? '0.0.0.0',
            'detalle' => $event->detalle ?? "Estado cambiado de {$event->estadoAnterior} a {$event->estadoNuevo}.",
            'created_at' => now(),
        ]);
    }
}
