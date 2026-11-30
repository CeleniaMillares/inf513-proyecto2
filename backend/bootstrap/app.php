<?php

use App\Http\Middleware\ContadorVisitasMiddleware;
use App\Http\Middleware\PermisoMiddleware;
use App\Http\Middleware\RoleMiddleware;
use App\Http\Middleware\TokenQueryMiddleware;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withEvents(discover: false)
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();
        $middleware->api(append: [ContadorVisitasMiddleware::class]);
        $middleware->alias([
            'role' => RoleMiddleware::class,
            'permiso' => PermisoMiddleware::class,
            'token.query' => TokenQueryMiddleware::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
