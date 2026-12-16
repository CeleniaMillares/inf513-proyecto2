<?php

namespace Database\Seeders;

use App\Models\Rol;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RolesSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            [
                'nombre' => 'Decano',
                'descripcion' => 'Autoridad facultativa: supervisión ejecutiva, dashboard, catálogo, reportes y auditoría.',
                'aliases' => ['administrador', 'decano'],
            ],
            [
                'nombre' => 'Vicedecano',
                'descripcion' => 'Autoridad facultativa: supervisión ejecutiva, dashboard, catálogo, reportes y auditoría.',
                'aliases' => ['vicedecano'],
            ],
            [
                'nombre' => 'Encargado',
                'descripcion' => 'Encargado de Admisiones y Registros: acceso completo operativo, financiero, catálogo, usuarios y auditoría.',
                'aliases' => ['encargado'],
            ],
            [
                'nombre' => 'Apoyo Técnico',
                'descripcion' => 'Personal operativo de ventanilla, validación documental, registro de recibos, archivo y reportes operativos.',
                'aliases' => ['apoyo técnico', 'apoyo tecnico', 'apoyo técnico 1', 'apoyo tecnico 1', 'secretaria', 'auxiliar'],
            ],
        ];

        foreach ($roles as $datos) {
            $rol = Rol::whereRaw('LOWER(nombre) = ?', [mb_strtolower($datos['nombre'])])->first();

            if (! $rol) {
                $rol = Rol::whereIn(DB::raw('LOWER(nombre)'), $datos['aliases'])->first();
            }

            if (! $rol) {
                $rol = new Rol;
                $rol->created_at = now();
            }

            $rol->nombre = $datos['nombre'];
            $rol->descripcion = $datos['descripcion'];
            $rol->save();
        }

        Rol::whereNotIn('nombre', ['Decano', 'Vicedecano', 'Encargado', 'Apoyo Técnico'])
            ->whereDoesntHave('usuarios')
            ->delete();
    }
}
