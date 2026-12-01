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
            ['nombres' => 'Administrador', 'apellidos' => 'TI', 'ci' => '10000001', 'email' => 'ti.fich@gmail.com', 'telefono' => '7000000001', 'rol' => 'Administrador'],
            ['nombres' => 'Encargado', 'apellidos' => 'Admisiones', 'ci' => '12345678', 'email' => 'admin.fich@gmail.com', 'telefono' => '7000000002', 'rol' => 'Encargado'],
            ['nombres' => 'Apoyo Técnico 1', 'apellidos' => 'Admisiones', 'ci' => '87654321', 'email' => 'apoyo1.fich@gmail.com', 'telefono' => '7000000003', 'rol' => 'Apoyo Técnico 1'],
            ['nombres' => 'Apoyo Técnico 2', 'apellidos' => 'Ventanilla', 'ci' => '11223344', 'email' => 'apoyo2.fich@gmail.com', 'telefono' => '7000000004', 'rol' => 'Apoyo Técnico 2'],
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

            $usuario->roles()->sync([$rol->id_rol]);
        }
    }
}
