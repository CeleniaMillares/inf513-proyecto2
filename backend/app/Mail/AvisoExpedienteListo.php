<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class AvisoExpedienteListo extends Mailable
{
    public function __construct(
        public string $nombre
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Expediente listo para registro - Admisión FICH'
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.aviso_listo',
            with: [
                'nombre' => $this->nombre,
            ]
        );
    }
}
