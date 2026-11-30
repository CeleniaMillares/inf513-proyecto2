<?php

namespace Database\Seeders;

use App\Models\Permiso;
use App\Models\Rol;
use Illuminate\Database\Seeder;

class PermisosSeeder extends Seeder
{
    public function run(): void
    {
        $catalogo = [
            'ver_catalogo' => 'Ver catálogo académico, postulantes y conceptos de pago.',
            'gestionar_catalogo' => 'Crear, editar y eliminar catálogo académico y conceptos de pago.',
            'ver_ventanilla' => 'Atender ventanilla, cotejo, archivo físico y seguimiento.',
            'gestionar_pagos' => 'Generar órdenes de pago, descargar PDFs y administrar conceptos.',
            'registrar_recibos' => 'Registrar recibos de órdenes de pago desde ventanilla.',
            'ver_reportes' => 'Consultar y exportar reportes del sistema.',
            'gestionar_usuarios' => 'Gestionar usuarios, roles, permisos y auditoría.',
            'cerrar_expedientes' => 'Verificar y cerrar expedientes.',
        ];

        $ids = [];
        foreach ($catalogo as $nombre => $descripcion) {
            $permiso = Permiso::firstOrNew(['nombre' => $nombre]);
            $permiso->descripcion = $descripcion;
            $permiso->save();
            $ids[$nombre] = $permiso->id_permiso;
        }

        $todos = array_values($ids);

        $asignaciones = [
            'Encargado' => $todos,
            'Secretaria' => array_values(array_diff($todos, [$ids['gestionar_usuarios']])),
            'Auxiliar' => [$ids['ver_ventanilla'], $ids['registrar_recibos']],
            'Postulante' => [],
        ];

        foreach ($asignaciones as $nombreRol => $idPermisos) {
            $rol = Rol::where('nombre', $nombreRol)->first();

            if ($rol) {
                $rol->permisos()->sync($idPermisos);
            }
        }
    }
}
