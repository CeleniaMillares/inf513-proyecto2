<?php

namespace App\Events;

use App\Models\DocumentoRecibido;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DocumentoObservado
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public DocumentoRecibido $documento,
        public ?string $idUsuario,
        public ?string $ip
    ) {}
}
