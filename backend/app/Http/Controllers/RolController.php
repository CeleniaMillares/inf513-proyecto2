<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Rol;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RolController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'roles' => Rol::with('permisos')->withCount('usuarios')->orderBy('nombre')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge([
            'nombre' => trim((string) $request->input('nombre', '')),
            'descripcion' => $request->filled('descripcion') ? trim((string) $request->input('descripcion')) : null,
        ]);
        $this->normalizarPermisos($request);

        $validated = $request->validate([
            'nombre' => 'required|string|max:50|unique:roles,nombre',
            'descripcion' => 'nullable|string|max:500',
            'id_permisos' => 'nullable|array',
            'id_permisos.*' => 'uuid|exists:permisos,id_permiso',
        ], [
            'nombre.required' => 'El nombre del rol es obligatorio.',
            'nombre.unique' => 'Ya existe un rol con ese nombre.',
            'id_permisos.array' => 'Los permisos deben enviarse como una lista.',
            'id_permisos.*.uuid' => 'Cada permiso debe tener un UUID válido.',
            'id_permisos.*.exists' => 'Uno de los permisos seleccionados no existe.',
        ]);

        $rol = DB::transaction(function () use ($validated) {
            $rol = Rol::create([
                'nombre' => $validated['nombre'],
                'descripcion' => $validated['descripcion'] ?? null,
            ]);

            $rol->permisos()->sync($validated['id_permisos'] ?? []);

            return $rol;
        });

        Auditoria::registrar('crear_rol', 'roles', $rol->id_rol, "Rol creado: {$rol->nombre}", $request->user()?->id_usuario);

        return response()->json([
            'mensaje' => 'Rol creado correctamente.',
            'rol' => $rol->load('permisos')->loadCount('usuarios'),
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $rol = Rol::findOrFail($id);
        $request->merge([
            'nombre' => trim((string) $request->input('nombre', '')),
            'descripcion' => $request->filled('descripcion') ? trim((string) $request->input('descripcion')) : null,
        ]);
        $this->normalizarPermisos($request);

        $validated = $request->validate([
            'nombre' => 'required|string|max:50|unique:roles,nombre,'.$rol->id_rol.',id_rol',
            'descripcion' => 'nullable|string|max:500',
            'id_permisos' => 'nullable|array',
            'id_permisos.*' => 'uuid|exists:permisos,id_permiso',
        ], [
            'nombre.required' => 'El nombre del rol es obligatorio.',
            'nombre.unique' => 'Ya existe un rol con ese nombre.',
            'id_permisos.array' => 'Los permisos deben enviarse como una lista.',
            'id_permisos.*.uuid' => 'Cada permiso debe tener un UUID válido.',
            'id_permisos.*.exists' => 'Uno de los permisos seleccionados no existe.',
        ]);

        DB::transaction(function () use ($rol, $validated) {
            $rol->update([
                'nombre' => $validated['nombre'],
                'descripcion' => $validated['descripcion'] ?? null,
            ]);

            if (array_key_exists('id_permisos', $validated)) {
                $rol->permisos()->sync($validated['id_permisos']);
            }
        });

        Auditoria::registrar('editar_rol', 'roles', $rol->id_rol, "Rol actualizado: {$rol->nombre}", $request->user()?->id_usuario);

        return response()->json([
            'mensaje' => 'Rol actualizado correctamente.',
            'rol' => $rol->load('permisos')->loadCount('usuarios'),
        ]);
    }

    private function normalizarPermisos(Request $request): void
    {
        if (! $request->has('id_permisos') && ! $request->has('permisos')) {
            return;
        }

        $entrada = $request->has('id_permisos')
            ? $request->input('id_permisos', [])
            : $request->input('permisos', []);

        $ids = collect($entrada)
            ->map(fn ($permiso) => is_array($permiso) ? ($permiso['id_permiso'] ?? null) : $permiso)
            ->filter(fn ($id) => is_string($id) && $id !== '')
            ->unique()
            ->values()
            ->all();

        $request->merge(['id_permisos' => $ids]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $rol = Rol::findOrFail($id);

        if ($rol->usuariosDirectos()->exists() || $rol->usuarios()->exists()) {
            return response()->json([
                'mensaje' => 'No se puede eliminar el rol porque está asignado a usuarios.',
            ], 422);
        }

        $nombre = $rol->nombre;
        $rol->delete();

        Auditoria::registrar('eliminar_rol', 'roles', $id, "Rol eliminado: {$nombre}", $request->user()?->id_usuario);

        return response()->json(['mensaje' => 'Rol eliminado correctamente.']);
    }
}
