<?php

namespace App\Providers;

use App\Events\DocumentoObservado;
use App\Events\ExpedienteEstadoCambiado;
use App\Listeners\GenerarAlertaDocumento;
use App\Listeners\RegistrarAuditoriaExpediente;
use Illuminate\Foundation\Support\Providers\EventServiceProvider as ServiceProvider;

class EventServiceProvider extends ServiceProvider
{
    protected $listen = [
        ExpedienteEstadoCambiado::class => [
            RegistrarAuditoriaExpediente::class,
        ],
        DocumentoObservado::class => [
            GenerarAlertaDocumento::class,
        ],
    ];

    public function shouldDiscoverEvents(): bool
    {
        return false;
    }
}
