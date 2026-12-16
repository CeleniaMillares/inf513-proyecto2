<?php

namespace App\Http\Middleware;

use App\Models\Auditoria;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class ContadorVisitasMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public function terminate(Request $request, Response $response): void
    {
        try {
            $ruta = ltrim($request->path(), '/');

            if (
                $request->isMethod('OPTIONS')
                || str_starts_with($ruta, 'api/visitas')
                || str_starts_with($ruta, 'api/auditoria')
                || str_starts_with($ruta, 'api/admin/auditoria')
                || in_array($ruta, ['api/me', 'api/login', 'api/logout', 'up'], true)
            ) {
                return;
            }

            $rutaNormalizada = preg_replace(
                '/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/',
                ':id',
                $ruta
            ) ?: $ruta;

            $metodo = strtoupper($request->getMethod());
            $recurso = mb_substr("{$metodo} /{$rutaNormalizada}", 0, 150, 'UTF-8');
            $status = $response->getStatusCode();

            Auditoria::create([
                'id_usuario' => $request->user()?->id_usuario,
                'accion' => 'acceso_recurso',
                'recurso' => $recurso,
                'resultado' => $status >= 400 ? 'FALLO' : 'EXITO',
                'ip' => $request->ip() ?? '0.0.0.0',
                'user_agent' => mb_substr((string) ($request->userAgent() ?? ''), 0, 500, 'UTF-8') ?: null,
                'detalle' => "HTTP {$status} sobre /{$rutaNormalizada}",
                'created_at' => now(),
            ]);
        } catch (Throwable $error) {
            Log::warning('No se pudo registrar el acceso en auditoría.', [
                'ruta' => $request->path(),
                'metodo' => $request->getMethod(),
                'error' => $error->getMessage(),
            ]);
        }
    }
}
