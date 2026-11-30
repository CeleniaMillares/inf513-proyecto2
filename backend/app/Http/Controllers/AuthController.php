<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Preferencia;
use App\Models\Usuario;
use Hash;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credenciales = $request->validate([
            'ci' => 'required|string',
            'password' => 'required|string',
        ], [
            'ci.required' => 'La cédula de identidad es obligatoria.',
            'password.required' => 'La contraseña es obligatoria.',
        ]);

        $usuario = Usuario::with(['rol.permisos', 'roles.permisos', 'preferencia'])
            ->where('ci', $credenciales['ci'])
            ->first();

        if (! $usuario || ! $usuario->activo || ! Hash::check($credenciales['password'], $usuario->password_hash)) {
            return response()->json(['mensaje' => 'Credenciales inválidas o usuario inactivo.'], 401);
        }

        $usuario->tokens()->where('name', 'auth-token')->delete();
        $token = $usuario->createToken('auth-token')->plainTextToken;

        if (! $usuario->preferencia) {
            $usuario->preferencia = Preferencia::create([
                'id_usuario' => $usuario->id_usuario,
                'tema' => 'claro',
                'idioma' => 'es',
                'notificaciones' => true,
            ]);
        }

        Auditoria::registrar('login', 'usuarios', $usuario->id_usuario, 'Inicio de sesión');

        return response()->json([
            'token' => $token,
            'usuario' => $usuario,
            'rol' => $usuario->rol,
            'permisos' => $this->permisosDe($usuario),
            'preferencias' => $usuario->preferencia,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $usuario = $request->user();

        if ($usuario) {
            Auditoria::registrar('logout', 'usuarios', $usuario->id_usuario, 'Cierre de sesión');
            $usuario->currentAccessToken()?->delete();
        }

        return response()->json(['mensaje' => 'Sesión cerrada correctamente.']);
    }

    public function me(Request $request): JsonResponse
    {
        $usuario = $request->user();

        if (! $usuario) {
            return response()->json(['mensaje' => 'No autenticado.'], 401);
        }

        $usuario->loadMissing(['rol.permisos', 'roles.permisos', 'preferencia']);

        return response()->json([
            'usuario' => $usuario,
            'rol' => $usuario->rol,
            'permisos' => $this->permisosDe($usuario),
            'preferencias' => $usuario->preferencia,
        ]);
    }

    private function permisosDe(Usuario $usuario): array
    {
        $usuario->loadMissing(['rol.permisos', 'roles.permisos']);

        $delRol = $usuario->rol?->permisos->pluck('nombre') ?? collect();
        $deRoles = $usuario->roles->pluck('permisos')->flatten()->pluck('nombre');

        return $delRol->concat($deRoles)
            ->filter()
            ->map(fn ($nombre) => (string) $nombre)
            ->unique()
            ->values()
            ->all();
    }
}
