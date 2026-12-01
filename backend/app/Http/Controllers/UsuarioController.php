<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Usuario;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UsuarioController extends Controller
{
    public function index(): JsonResponse
    {
        $usuarios = Usuario::with(['rol', 'roles', 'preferencia'])
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['usuarios' => $usuarios]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->normalizarRoles($request);

        $validated = $request->validate([
            'id_rol' => ['required', 'uuid', 'exists:roles,id_rol'],
            'roles' => ['nullable', 'array'],
            'roles.*' => ['uuid', 'exists:roles,id_rol'],
            'nombres' => ['required', 'string', 'max:100'],
            'apellidos' => ['required', 'string', 'max:100'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'ci' => ['required', 'string', 'max:20', 'unique:usuarios,ci'],
            'email' => ['required', 'email', 'max:150', 'ends_with:@gmail.com', 'unique:usuarios,email'],
            'password' => ['required', 'string', 'min:8'],
            'foto_perfil' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'activo' => ['nullable', 'boolean'],
        ], $this->mensajes());

        $datos = $validated;
        unset($datos['password'], $datos['foto_perfil'], $datos['roles']);

        $datos['password_hash'] = Hash::make($validated['password']);
        $datos['activo'] = $validated['activo'] ?? true;

        if ($request->hasFile('foto_perfil')) {
            $datos['foto_perfil'] = $request->file('foto_perfil')->store('fotos', 'public');
        }

        $usuario = Usuario::create($datos);
        $rolesSync = collect($validated['roles'] ?? [])
            ->push($validated['id_rol'])
            ->filter()
            ->unique()
            ->values()
            ->all();
        $usuario->roles()->sync($rolesSync);
        $usuario->load(['rol', 'roles', 'preferencia']);

        $this->registrarAuditoria($request, 'CREAR_USUARIO', $usuario, 'Usuario creado correctamente.');

        return response()->json([
            'mensaje' => 'Usuario creado correctamente.',
            'usuario' => $usuario,
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $usuario = Usuario::findOrFail($id);
        $this->normalizarRoles($request);

        $validated = $request->validate([
            'id_rol' => ['sometimes', 'required', 'uuid', 'exists:roles,id_rol'],
            'roles' => ['nullable', 'array'],
            'roles.*' => ['uuid', 'exists:roles,id_rol'],
            'nombres' => ['sometimes', 'required', 'string', 'max:100'],
            'apellidos' => ['sometimes', 'required', 'string', 'max:100'],
            'telefono' => ['sometimes', 'nullable', 'string', 'max:20'],
            'ci' => [
                'sometimes',
                'required',
                'string',
                'max:20',
                Rule::unique('usuarios', 'ci')->ignore($usuario->id_usuario, 'id_usuario'),
            ],
            'email' => [
                'sometimes',
                'required',
                'email',
                'max:150',
                'ends_with:@gmail.com',
                Rule::unique('usuarios', 'email')->ignore($usuario->id_usuario, 'id_usuario'),
            ],
            'password' => ['nullable', 'string', 'min:8'],
            'foto_perfil' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'activo' => ['nullable', 'boolean'],
        ], $this->mensajes());

        $datos = $validated;
        unset($datos['password'], $datos['foto_perfil'], $datos['roles']);

        if (! empty($validated['password'])) {
            $datos['password_hash'] = Hash::make($validated['password']);
        }

        if ($request->hasFile('foto_perfil')) {
            $datos['foto_perfil'] = $request->file('foto_perfil')->store('fotos', 'public');
        }

        $usuario->update($datos);

        if (array_key_exists('roles', $validated) || array_key_exists('id_rol', $validated)) {
            $idRolPrincipal = $validated['id_rol'] ?? $usuario->id_rol;
            $baseRoles = array_key_exists('roles', $validated)
                ? $validated['roles']
                : [$idRolPrincipal];
            $rolesSync = collect($baseRoles)
                ->push($idRolPrincipal)
                ->filter()
                ->unique()
                ->values()
                ->all();
            $usuario->roles()->sync($rolesSync);
        }

        $usuario->load(['rol', 'roles', 'preferencia']);

        $this->registrarAuditoria($request, 'ACTUALIZAR_USUARIO', $usuario, 'Datos del usuario actualizados.');

        return response()->json([
            'mensaje' => 'Usuario actualizado correctamente.',
            'usuario' => $usuario,
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $usuario = Usuario::findOrFail($id);
        $usuario->update(['activo' => false]);
        $usuario->tokens()->delete();

        $this->registrarAuditoria($request, 'DESACTIVAR_USUARIO', $usuario, 'Usuario desactivado lógicamente.');

        return response()->json(['mensaje' => 'Usuario desactivado correctamente.']);
    }

    private function registrarAuditoria(Request $request, string $accion, Usuario $usuario, string $detalle): void
    {
        Auditoria::registrar(
            $accion,
            'usuarios',
            $usuario->id_usuario,
            $detalle,
            $request->user()?->id_usuario
        );
    }

    private function normalizarRoles(Request $request): void
    {
        if (! $request->has('roles')) {
            return;
        }

        $roles = collect($request->input('roles', []))
            ->map(fn ($rol) => is_array($rol) ? ($rol['id_rol'] ?? null) : $rol)
            ->filter(fn ($id) => is_string($id) && trim($id) !== '')
            ->values()
            ->all();

        $request->merge(['roles' => $roles]);
    }

    private function mensajes(): array
    {
        return [
            'id_rol.required' => 'El rol principal es obligatorio.',
            'id_rol.uuid' => 'El rol debe ser un UUID válido.',
            'id_rol.exists' => 'El rol seleccionado no existe.',
            'roles.array' => 'Los roles adicionales deben enviarse como una lista.',
            'roles.*.uuid' => 'Cada rol asignado debe ser un UUID válido.',
            'roles.*.exists' => 'Uno de los roles seleccionados no existe.',
            'nombres.required' => 'El campo nombres es obligatorio.',
            'nombres.string' => 'El campo nombres debe ser una cadena de texto.',
            'nombres.max' => 'Los nombres no pueden superar los 100 caracteres.',
            'apellidos.required' => 'El campo apellidos es obligatorio.',
            'apellidos.string' => 'El campo apellidos debe ser una cadena de texto.',
            'apellidos.max' => 'Los apellidos no pueden superar los 100 caracteres.',
            'telefono.string' => 'El teléfono debe ser una cadena de texto.',
            'telefono.max' => 'El teléfono no puede superar los 20 caracteres.',
            'ci.required' => 'El campo CI es obligatorio.',
            'ci.string' => 'El campo CI debe ser una cadena de texto.',
            'ci.max' => 'El CI no puede superar los 20 caracteres.',
            'ci.unique' => 'El CI ya está registrado.',
            'email.required' => 'El campo correo electrónico es obligatorio.',
            'email.email' => 'El correo electrónico no tiene un formato válido.',
            'email.ends_with' => 'El correo debe ser de Gmail',
            'email.max' => 'El correo electrónico no puede superar los 150 caracteres.',
            'email.unique' => 'El correo electrónico ya está registrado.',
            'password.required' => 'El campo contraseña es obligatorio.',
            'password.string' => 'El campo contraseña debe ser una cadena de texto.',
            'password.min' => 'La contraseña debe tener al menos 8 caracteres.',
            'foto_perfil.image' => 'La foto de perfil debe ser una imagen.',
            'foto_perfil.mimes' => 'La foto debe ser JPG, JPEG, PNG o WEBP.',
            'foto_perfil.max' => 'La foto no puede superar los 2MB.',
            'activo.boolean' => 'El estado activo debe ser verdadero o falso.',
        ];
    }
}
