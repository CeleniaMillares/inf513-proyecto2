<?php

namespace App\Http\Middleware;

use App\Models\Usuario;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PermisoMiddleware
{
    public function handle(Request $request, Closure $next, string ...$permisos): Response
    {
        /** @var Usuario|null $usuario */
        $usuario = $request->user();

        if (! $usuario) {
            return response()->json([
                'mensaje' => 'No autenticado.',
            ], 401);
        }

        $permitidos = collect($permisos)
            ->flatMap(fn ($permiso) => explode(',', $permiso))
            ->map(fn ($permiso) => mb_strtolower(trim($permiso)))
            ->filter()
            ->values();

        if ($permitidos->isEmpty()) {
            return response()->json([
                'mensaje' => 'No tienes permisos para acceder a este recurso.',
            ], 403);
        }

        $usuario->loadMissing(['rol.permisos', 'roles.permisos']);

        $delRol = $usuario->rol?->permisos->pluck('nombre') ?? collect();
        $deRoles = $usuario->roles->pluck('permisos')->flatten()->pluck('nombre');

        $nombres = $delRol->concat($deRoles)
            ->filter()
            ->map(fn ($nombre) => mb_strtolower(trim($nombre)))
            ->unique()
            ->values();

        if ($permitidos->intersect($nombres)->isEmpty()) {
            return response()->json([
                'mensaje' => 'No tienes permisos para acceder a este recurso.',
            ], 403);
        }

        return $next($request);
    }
}
