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
            'ver_dashboard' => 'Acceder al Dashboard principal con métricas adaptadas al rol.',
            'ver_catalogo' => 'Ver catálogo académico, postulantes y conceptos de pago.',
            'gestionar_catalogo' => 'Crear, editar y eliminar catálogo académico y conceptos de pago.',
            'ver_ventanilla' => 'Atender ventanilla, cotejo, archivo físico y seguimiento.',
            'validar_documentos' => 'Validar documentos físicos y digitales y aprobar formularios en cotejo.',
            'gestionar_pagos' => 'Generar órdenes de pago, descargar PDFs y administrar conceptos.',
            'registrar_recibos' => 'Registrar recibos de órdenes de pago desde ventanilla.',
            'validar_recibos' => 'Validar y observar recibos de pago desde ventanilla.',
            'corregir_recibos' => 'Corregir datos de recibos pendientes u observados antes de su validación.',
            'anular_ordenes' => 'Anular órdenes de pago pendientes registrando motivo.',
            'ver_reportes_operativos' => 'Consultar y exportar reportes operativos.',
            'ver_reportes_financieros' => 'Consultar y exportar reportes financieros.',
            'ver_reportes_accesos' => 'Consultar reportes de accesos y auditoría.',
            'gestionar_usuarios' => 'Gestionar usuarios, roles y permisos del sistema.',
            'ver_auditoria' => 'Consultar y exportar la bitácora de auditoría de seguridad.',
            'cerrar_expedientes' => 'Verificar y cerrar expedientes.',
            'reabrir_expedientes' => 'Reabrir expedientes cerrados con motivo.',
        ];

        $ids = [];
        foreach ($catalogo as $nombre => $descripcion) {
            $permiso = Permiso::firstOrNew(['nombre' => $nombre]);
            $permiso->descripcion = $descripcion;
            $permiso->save();
            $ids[$nombre] = $permiso->id_permiso;
        }

        $asignaciones = [
            'Administrador' => [
                $ids['ver_dashboard'],
                $ids['gestionar_usuarios'],
                $ids['ver_auditoria'],
                $ids['ver_reportes_accesos'],
            ],
            'Encargado' => [
                $ids['ver_dashboard'],
                $ids['ver_catalogo'],
                $ids['gestionar_catalogo'],
                $ids['ver_ventanilla'],
                $ids['validar_documentos'],
                $ids['gestionar_pagos'],
                $ids['registrar_recibos'],
                $ids['validar_recibos'],
                $ids['anular_ordenes'],
                $ids['cerrar_expedientes'],
                $ids['reabrir_expedientes'],
                $ids['ver_reportes_operativos'],
                $ids['ver_reportes_financieros'],
            ],
            'Apoyo Técnico 1' => [
                $ids['ver_dashboard'],
                $ids['ver_catalogo'],
                $ids['gestionar_catalogo'],
                $ids['ver_ventanilla'],
                $ids['validar_documentos'],
                $ids['gestionar_pagos'],
                $ids['registrar_recibos'],
                $ids['validar_recibos'],
                $ids['anular_ordenes'],
                $ids['cerrar_expedientes'],
                $ids['ver_reportes_operativos'],
                $ids['ver_reportes_financieros'],
            ],
            'Apoyo Técnico 2' => [
                $ids['ver_dashboard'],
                $ids['ver_catalogo'],
                $ids['ver_ventanilla'],
                $ids['registrar_recibos'],
                $ids['ver_reportes_operativos'],
            ],
            'Postulante' => [],
        ];

        foreach ($asignaciones as $nombreRol => $idPermisos) {
            $rol = Rol::where('nombre', $nombreRol)->first();

            if ($rol) {
                $rol->permisos()->sync($idPermisos);
            }
        }

        Permiso::where('nombre', 'ver_reportes')->delete();
    }
}
