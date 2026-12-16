<?php

namespace Database\Seeders;

use App\Models\ConceptoPago;
use Illuminate\Database\Seeder;

class ConceptoPagoSeeder extends Seeder
{
    public function run(): void
    {
        $conceptos = [
            // Etapa 1
            [
                'nombre' => 'Matrícula',
                'monto' => 300.00,
                'etapa' => 1,
                'modalidad' => 'SEMESTRALIZADA',
                'orden' => 1,
            ],
            [
                'nombre' => 'Matrícula',
                'monto' => 300.00,
                'etapa' => 1,
                'modalidad' => 'ANUALIZADA',
                'orden' => 1,
            ],
            [
                'nombre' => 'Inscripción CUP',
                'monto' => 700.00,
                'etapa' => 1,
                'modalidad' => 'MEDICINA',
                'orden' => 1,
            ],
            // Etapa 2 específicas por modalidad
            [
                'nombre' => 'Matrícula universitaria',
                'monto' => 40.00,
                'etapa' => 2,
                'modalidad' => 'SEMESTRALIZADA',
                'orden' => 1,
            ],
            [
                'nombre' => 'Matrícula universitaria',
                'monto' => 80.00,
                'etapa' => 2,
                'modalidad' => 'ANUALIZADA',
                'orden' => 1,
            ],
            [
                'nombre' => 'Monto variable Medicina CUP',
                'monto' => 0.00,
                'etapa' => 2,
                'modalidad' => 'MEDICINA',
                'orden' => 1,
            ],
            // Etapa 2 comunes (compartidas por Semestralizada y Anualizada)
            [
                'nombre' => 'Servicio fotográfico',
                'monto' => 12.00,
                'etapa' => 2,
                'modalidad' => 'COMUN',
                'orden' => 2,
            ],
            [
                'nombre' => 'Servicio de orientación vocacional',
                'monto' => 3.00,
                'etapa' => 2,
                'modalidad' => 'COMUN',
                'orden' => 3,
            ],
            [
                'nombre' => 'Actualización de datos personales',
                'monto' => 25.00,
                'etapa' => 2,
                'modalidad' => 'COMUN',
                'orden' => 4,
            ],
            [
                'nombre' => 'Aporte extraordinario club',
                'monto' => 20.00,
                'etapa' => 2,
                'modalidad' => 'COMUN',
                'orden' => 5,
            ],
            [
                'nombre' => 'Análisis de provincia - Facultad Chaco y otros aranceles',
                'monto' => 170.00,
                'etapa' => 2,
                'modalidad' => 'COMUN',
                'orden' => 6,
            ],
        ];

        // Desactivar conceptos genéricos y nombres anteriores de Etapa 1 si existieran
        ConceptoPago::whereIn('nombre', ['Aporte Facultativo', 'Matrícula'])
            ->whereNull('etapa')
            ->update(['activo' => false]);

        ConceptoPago::where('etapa', 1)
            ->whereIn('nombre', ['Semestralizada', 'Anualizada', 'Medicina (CUP)'])
            ->update(['activo' => false]);

        foreach ($conceptos as $item) {
            ConceptoPago::updateOrCreate(
                [
                    'nombre' => $item['nombre'],
                    'etapa' => $item['etapa'],
                    'modalidad' => $item['modalidad'],
                ],
                [
                    'monto' => $item['monto'],
                    'orden' => $item['orden'],
                    'activo' => true,
                ]
            );
        }
    }
}
