<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class AvisoDocumentoObservado extends Mailable
{
    public function __construct(
        public string $nombre,
        public string $nombreDocumento,
        public string $motivo
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Documento observado - Admisión FICH'
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.aviso_observado',
            with: [
                'nombre' => $this->nombre,
                'nombreDocumento' => $this->nombreDocumento,
                'motivo' => $this->motivo,
            ]
        );
    }
}
