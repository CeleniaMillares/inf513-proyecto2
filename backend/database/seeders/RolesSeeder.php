<?php

namespace Database\Seeders;

use App\Models\Rol;
use Illuminate\Database\Seeder;

class RolesSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            [
                'nombre' => 'Administrador',
                'descripcion' => 'Administrador técnico del sistema: gestión de usuarios, roles, permisos y auditoría de seguridad.',
                'aliases' => ['administrador'],
            ],
            [
                'nombre' => 'Encargado',
                'descripcion' => 'Encargado de Admisiones y Registros: supervisión operativa, validación, cierre y reapertura de expedientes.',
                'aliases' => ['encargado'],
            ],
            [
                'nombre' => 'Apoyo Técnico 1',
                'descripcion' => 'Operador de ventanilla, cotejo documental, pagos, archivo y cierre de expedientes.',
                'aliases' => ['secretaria', 'apoyo técnico 1', 'apoyo tecnico 1'],
            ],
            [
                'nombre' => 'Apoyo Técnico 2',
                'descripcion' => 'Operador de apoyo en ventanilla, recepción física de documentos, registro de recibos y archivo.',
                'aliases' => ['auxiliar', 'apoyo técnico 2', 'apoyo tecnico 2'],
            ],
            [
                'nombre' => 'Postulante',
                'descripcion' => 'Postulante externo: pre-registro web, consulta de estado y simulación de pago.',
                'aliases' => ['postulante'],
            ],
        ];

        foreach ($roles as $datos) {
            $rol = Rol::whereRaw('LOWER(nombre) = ?', [mb_strtolower($datos['nombre'])])->first();

            if (! $rol) {
                $rol = Rol::whereIn(\Illuminate\Support\Facades\DB::raw('LOWER(nombre)'), $datos['aliases'])->first();
            }

            if (! $rol) {
                $rol = new Rol;
                $rol->created_at = now();
            }

            $rol->nombre = $datos['nombre'];
            $rol->descripcion = $datos['descripcion'];
            $rol->save();
        }
    }
}
