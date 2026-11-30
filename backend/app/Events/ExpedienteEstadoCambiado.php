<?php

namespace App\Events;

use App\Models\Expediente;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ExpedienteEstadoCambiado
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public Expediente $expediente,
        public string $estadoAnterior,
        public string $estadoNuevo,
        public ?string $idUsuario,
        public ?string $ip,
        public ?string $detalle = null
    ) {}
}
