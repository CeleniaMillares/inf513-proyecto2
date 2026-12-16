<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class PerfilController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $usuario = $request->user();

        if (! $usuario) {
            return response()->json(['mensaje' => 'No autenticado.'], 401);
        }

        $usuario->loadMissing(['rol.permisos', 'preferencia']);
        $roles = $usuario->todosLosRoles();
        $permisos = $usuario->nombresPermisos();
        $usuarioSerializado = array_merge($usuario->toArray(), ['permisos' => $permisos]);

        return response()->json([
            'user' => $usuarioSerializado,
            'usuario' => $usuarioSerializado,
            'rol' => $usuario->rol,
            'roles' => $roles,
            'permisos' => $permisos,
            'preferencias' => $usuario->preferencia,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nombres' => ['required', 'string', 'min:2', 'max:100'],
            'apellidos' => ['required', 'string', 'min:2', 'max:100'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'password_actual' => ['nullable', 'string', 'required_with:password_nueva'],
            'password_nueva' => ['nullable', 'string', 'min:6', 'confirmed'],
        ], [
            'nombres.required' => 'Los nombres son obligatorios.',
            'nombres.min' => 'Los nombres deben tener al menos 2 caracteres.',
            'nombres.max' => 'Los nombres no pueden superar los 100 caracteres.',
            'apellidos.required' => 'Los apellidos son obligatorios.',
            'apellidos.min' => 'Los apellidos deben tener al menos 2 caracteres.',
            'apellidos.max' => 'Los apellidos no pueden superar los 100 caracteres.',
            'telefono.max' => 'El teléfono no puede superar los 20 caracteres.',
            'password_actual.required_with' => 'La contraseña actual es obligatoria para cambiar la contraseña.',
            'password_nueva.min' => 'La nueva contraseña debe tener al menos 6 caracteres.',
            'password_nueva.confirmed' => 'La confirmación de la nueva contraseña no coincide.',
        ]);

        $usuario = $request->user();
        $usuario->nombres = $validated['nombres'];
        $usuario->apellidos = $validated['apellidos'];
        $usuario->telefono = $validated['telefono'] ?? null;

        if (! empty($validated['password_nueva'])) {
            if (! Hash::check($validated['password_actual'], $usuario->password_hash)) {
                return response()->json([
                    'mensaje' => 'La contraseña actual es incorrecta.',
                    'errors' => [
                        'password_actual' => ['La contraseña actual es incorrecta.'],
                    ],
                ], 422);
            }

            $usuario->password_hash = Hash::make($validated['password_nueva']);
        }

        $usuario->save();
        $usuario->load(['rol.permisos', 'preferencia']);

        Auditoria::registrar(
            'ACTUALIZAR_PERFIL',
            'usuarios',
            $usuario->id_usuario,
            'Actualización de datos de perfil propio.',
            $usuario->id_usuario
        );

        $roles = $usuario->todosLosRoles();
        $permisos = $usuario->nombresPermisos();
        $usuarioSerializado = array_merge($usuario->toArray(), ['permisos' => $permisos]);

        return response()->json([
            'mensaje' => 'Perfil actualizado correctamente.',
            'user' => $usuarioSerializado,
            'usuario' => $usuarioSerializado,
            'rol' => $usuario->rol,
            'roles' => $roles,
            'permisos' => $permisos,
        ]);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'current_password.required' => 'La contraseña actual es obligatoria.',
            'current_password.string' => 'La contraseña actual debe ser una cadena de texto.',
            'password.required' => 'La nueva contraseña es obligatoria.',
            'password.string' => 'La nueva contraseña debe ser una cadena de texto.',
            'password.min' => 'La nueva contraseña debe tener al menos 8 caracteres.',
            'password.confirmed' => 'La confirmación de la nueva contraseña no coincide.',
        ]);

        $usuario = $request->user();

        if (! Hash::check($request->current_password, $usuario->password_hash)) {
            return response()->json([
                'mensaje' => 'La contraseña actual es incorrecta.',
                'errors' => [
                    'current_password' => ['La contraseña actual es incorrecta.'],
                ],
            ], 422);
        }

        $usuario->password_hash = Hash::make($request->password);
        $usuario->save();

        Auditoria::registrar(
            'perfil_password',
            'usuarios',
            $usuario->id_usuario,
            'Contraseña actualizada desde Mi Perfil',
            $usuario->id_usuario
        );

        return response()->json([
            'mensaje' => 'Contraseña actualizada correctamente.',
        ]);
    }

    public function updateFoto(Request $request): JsonResponse
    {
        $request->validate([
            'foto' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ], [
            'foto.required' => 'Debe seleccionar una foto de perfil.',
            'foto.image' => 'El archivo seleccionado debe ser una imagen.',
            'foto.mimes' => 'La foto debe estar en formato JPG, JPEG, PNG o WEBP.',
            'foto.max' => 'La foto no debe superar los 2 MB.',
        ]);

        $usuario = $request->user();

        if ($usuario->foto_perfil) {
            $rutaAnterior = $usuario->foto_perfil;
            if (str_contains($rutaAnterior, '/storage/')) {
                $rutaAnterior = ltrim(
                    substr($rutaAnterior, strpos($rutaAnterior, '/storage/') + strlen('/storage/')),
                    '/'
                );
            }

            if (
                $rutaAnterior !== ''
                && ! str_contains(strtolower($rutaAnterior), 'default')
                && Storage::disk('public')->exists($rutaAnterior)
            ) {
                Storage::disk('public')->delete($rutaAnterior);
            }
        }

        $ruta = $request->file('foto')->store('fotos', 'public');

        $usuario->foto_perfil = $ruta;
        $usuario->save();

        Auditoria::registrar(
            'perfil_foto',
            'usuarios',
            $usuario->id_usuario,
            'Foto de perfil actualizada',
            $usuario->id_usuario
        );

        return response()->json([
            'mensaje' => 'Foto actualizada correctamente.',
            'url' => asset('storage/'.$ruta),
            'foto_perfil' => $ruta,
        ]);
    }
}
