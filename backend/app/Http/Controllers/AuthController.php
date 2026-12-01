<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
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
            $motivo = ! $usuario
                ? 'Usuario no encontrado'
                : (! $usuario->activo ? 'Usuario inactivo' : 'Contraseña incorrecta');
            Auditoria::registrar(
                'login_fallido',
                'usuarios',
                $credenciales['ci'],
                "Intento de inicio de sesión fallido ({$motivo}) para C.I. {$credenciales['ci']}.",
                $usuario?->id_usuario,
                'FALLO'
            );

            return response()->json(['mensaje' => 'Credenciales inválidas o usuario inactivo.'], 401);
        }

        $usuario->tokens()->where('name', 'auth-token')->delete();
        $token = $usuario->createToken('auth-token')->plainTextToken;
        $roles = $usuario->todosLosRoles();
        $permisos = $usuario->nombresPermisos();
        $usuario->setAttribute('permisos', $permisos);
        $nombresRoles = $roles->pluck('nombre')->filter()->implode(', ') ?: ($usuario->rol?->nombre ?? 'Sin rol');

        Auditoria::registrar(
            'login',
            'usuarios',
            $usuario->id_usuario,
            "Inicio de sesión exitoso · Rol(es): {$nombresRoles}",
            $usuario->id_usuario,
            'EXITO'
        );

        return response()->json([
            'token' => $token,
            'user' => $usuario,
            'usuario' => $usuario,
            'rol' => $usuario->rol,
            'roles' => $roles,
            'permisos' => $permisos,
            'preferencias' => $usuario->preferencia,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $usuario = $request->user();

        if ($usuario) {
            Auditoria::registrar('logout', 'usuarios', $usuario->id_usuario, 'Cierre de sesión', $usuario->id_usuario);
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
        $roles = $usuario->todosLosRoles();
        $permisos = $usuario->nombresPermisos();
        $usuario->setAttribute('permisos', $permisos);

        return response()->json([
            'user' => $usuario,
            'usuario' => $usuario,
            'rol' => $usuario->rol,
            'roles' => $roles,
            'permisos' => $permisos,
            'preferencias' => $usuario->preferencia,
        ]);
    }
}
