<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ConceptoPagoSeeder extends Seeder
{
    public function run(): void
    {
        $conceptos = [
            ['nombre' => 'Inscripción', 'monto' => 50.00],
            ['nombre' => 'Examen de admisión', 'monto' => 80.00],
            ['nombre' => 'Matrícula', 'monto' => 150.00],
        ];

        foreach ($conceptos as $concepto) {
            if (DB::table('conceptos_pago')->where('nombre', $concepto['nombre'])->exists()) {
                continue;
            }

            DB::table('conceptos_pago')->insert([
                'id_concepto' => (string) Str::uuid(),
                'nombre' => $concepto['nombre'],
                'monto' => $concepto['monto'],
                'activo' => true,
            ]);
        }
    }
}
