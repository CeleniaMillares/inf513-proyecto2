<?php

namespace Database\Seeders;

use App\Models\Rol;
use App\Models\Usuario;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UsuariosSeeder extends Seeder
{
    public function run(): void
    {
        $usuarios = [
            ['nombres' => 'Administrador', 'apellidos' => 'Sistema', 'ci' => '12345678', 'email' => 'admin.fich@gmail.com', 'rol' => 'Encargado'],
            ['nombres' => 'Secretaria', 'apellidos' => 'Admisiones', 'ci' => '87654321', 'email' => 'secretaria.fich@gmail.com', 'rol' => 'Secretaria'],
            ['nombres' => 'Auxiliar', 'apellidos' => 'Ventanilla', 'ci' => '11223344', 'email' => 'auxiliar.fich@gmail.com', 'rol' => 'Auxiliar'],
        ];

        foreach ($usuarios as $datos) {
            $rol = Rol::where('nombre', $datos['rol'])->firstOrFail();

            $usuario = Usuario::firstOrNew(['ci' => $datos['ci']]);
            $usuario->fill([
                'id_rol' => $rol->id_rol,
                'nombres' => $datos['nombres'],
                'apellidos' => $datos['apellidos'],
                'email' => $datos['email'],
                'password_hash' => Hash::make('admin123'),
                'activo' => true,
            ]);
            $usuario->save();

            $usuario->roles()->syncWithoutDetaching([$rol->id_rol]);
        }
    }
}
