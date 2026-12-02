<?php

namespace Database\Seeders;

use App\Models\Carrera;
use App\Models\Requisito;
use Illuminate\Database\Seeder;

class CatalogoCompletoSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(FichRealDataSeeder::class);

        $totalCarreras = Carrera::where('activo', true)->count();
        $totalRequisitos = Requisito::where('activo', true)->count();

        $this->command?->info(sprintf(
            'Catálogo completo: %d carreras activas y %d requisitos activos vinculados en carrera_requisito.',
            $totalCarreras,
            $totalRequisitos
        ));
    }
}
