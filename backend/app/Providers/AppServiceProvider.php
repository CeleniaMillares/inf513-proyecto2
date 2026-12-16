<?php

namespace App\Providers;

use App\Models\Usuario;
use App\Observers\UsuarioObserver;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        $uuidPattern = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

        Route::pattern('id', $uuidPattern);
        Route::pattern('id_expediente', $uuidPattern);
        Route::pattern('carrera', $uuidPattern);
        Route::pattern('gestion', $uuidPattern);
        Route::pattern('requisito', $uuidPattern);

        Usuario::observe(UsuarioObserver::class);
    }
}
