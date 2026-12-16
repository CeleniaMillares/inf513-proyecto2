<?php

use App\Http\Middleware\ContadorVisitasMiddleware;
use App\Http\Middleware\PermisoMiddleware;
use App\Http\Middleware\SecurityHeadersMiddleware;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withEvents(discover: false)
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->redirectGuestsTo(fn (Request $request) => $request->is('api/*') ? null : '/');
        $middleware->append(SecurityHeadersMiddleware::class);
        $middleware->api(append: [ContadorVisitasMiddleware::class]);
        $middleware->alias([
            'permiso' => PermisoMiddleware::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request, Throwable $error) => $request->is('api/*') || $request->expectsJson()
        );

        $exceptions->render(function (AuthenticationException $error, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json(['mensaje' => 'No autenticado.'], 401);
            }

            return null;
        });
    })->create();
