<?php

namespace App\Http\Middleware;

use App\Models\Visita;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ContadorVisitasMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($request->isMethod('GET')
            && ! $request->user()
            && ! $request->is('api/visitas/total', 'api/buscar', 'up')) {
            Visita::create([
                'pagina' => '/'.ltrim($request->path(), '/'),
                'ip' => $request->ip(),
                'fecha' => now()->toDateString(),
                'created_at' => now(),
            ]);
        }

        return $response;
    }
}
