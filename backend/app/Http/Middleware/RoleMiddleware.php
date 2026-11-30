<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RoleMiddleware
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $usuario = $request->user();

        if (! $usuario) {
            return response()->json([
                'mensaje' => 'No autenticado.',
            ], 401);
        }

        $rolesPermitidos = collect($roles)
            ->flatMap(fn ($rol) => explode(',', $rol))
            ->map(fn ($rol) => mb_strtolower(trim($rol)))
            ->filter()
            ->values();

        $usuario->loadMissing(['roles', 'rol']);

        $nombresUsuario = $usuario->roles->pluck('nombre')
            ->push($usuario->rol?->nombre)
            ->filter()
            ->map(fn ($nombre) => mb_strtolower($nombre));

        $tieneRol = $rolesPermitidos->intersect($nombresUsuario)->isNotEmpty();

        if (! $tieneRol) {
            return response()->json([
                'mensaje' => 'No tienes permisos para acceder a este recurso.',
            ], 403);
        }

        return $next($request);
    }
}
