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
            ['nombres' => 'Decano', 'apellidos' => 'FICH', 'ci' => '10000001', 'email' => 'decano.fich@gmail.com', 'telefono' => '7000000001', 'rol' => 'Decano'],
            ['nombres' => 'Vicedecano', 'apellidos' => 'FICH', 'ci' => '11223344', 'email' => 'vicedecano.fich@gmail.com', 'telefono' => '7000000004', 'rol' => 'Vicedecano'],
            ['nombres' => 'Encargado', 'apellidos' => 'Admisiones', 'ci' => '12345678', 'email' => 'admin.fich@gmail.com', 'telefono' => '7000000002', 'rol' => 'Encargado'],
            ['nombres' => 'Apoyo Técnico', 'apellidos' => 'Ventanilla', 'ci' => '87654321', 'email' => 'apoyo.fich@gmail.com', 'telefono' => '7000000003', 'rol' => 'Apoyo Técnico'],
        ];

        foreach ($usuarios as $datos) {
            $rol = Rol::where('nombre', $datos['rol'])->firstOrFail();

            $usuario = Usuario::firstOrNew(['ci' => $datos['ci']]);
            $usuario->fill([
                'id_rol' => $rol->id_rol,
                'nombres' => $datos['nombres'],
                'apellidos' => $datos['apellidos'],
                'email' => $datos['email'],
                'telefono' => $datos['telefono'],
                'password_hash' => Hash::make('admin123'),
                'activo' => true,
            ]);
            $usuario->save();
        }
    }
}
