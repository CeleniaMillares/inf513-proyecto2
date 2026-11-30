<?php

namespace Database\Seeders;

use App\Models\Rol;
use Illuminate\Database\Seeder;

class RolesSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            ['nombre' => 'Encargado', 'descripcion' => 'Administrador del sistema con acceso total.'],
            ['nombre' => 'Secretaria', 'descripcion' => 'Gestión administrativa y atención de trámites.'],
            ['nombre' => 'Auxiliar', 'descripcion' => 'Apoyo operativo en registro y archivo.'],
            ['nombre' => 'Postulante', 'descripcion' => 'Usuario postulante con acceso a sus trámites.'],
        ];

        foreach ($roles as $datos) {
            $rol = Rol::firstOrNew(['nombre' => $datos['nombre']]);
            $rol->descripcion = $datos['descripcion'];

            if (! $rol->exists) {
                $rol->created_at = now();
            }

            $rol->save();
        }
    }
}
