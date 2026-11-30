<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class AvisoOrdenPago extends Mailable
{
    public function __construct(
        public string $nombre,
        public string $numeroOrden,
        public string $monto
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Orden de pago generada - '.$this->numeroOrden
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.aviso_pago',
            with: [
                'nombre' => $this->nombre,
                'numeroOrden' => $this->numeroOrden,
                'monto' => $this->monto,
            ]
        );
    }
}
