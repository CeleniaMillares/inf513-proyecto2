<?php

namespace Database\Seeders;

use App\Models\Carrera;
use App\Models\Gestion;
use App\Models\Requisito;
use App\Models\TipoTramite;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CatalogoCompletoSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(FichRealDataSeeder::class);

        $gestion = Gestion::where('nombre', 'I/2027')->firstOrFail();
        $carreras = Carrera::where('activo', true)->get();
        $idsCarreras = $carreras->pluck('id_carrera')->all();

        $datosPivote = [];
        foreach ($carreras as $carrera) {
            $datosPivote[$carrera->id_carrera] = [
                'activa' => true,
                'cupo_maximo' => FichRealDataSeeder::CUPOS_OFICIALES[$carrera->nombre] ?? null,
            ];
        }

        $gestion->carreras()->syncWithoutDetaching($datosPivote);
        DB::table('carrera_gestion')
            ->where('id_gestion', $gestion->id_gestion)
            ->whereIn('id_carrera', $idsCarreras)
            ->update(['activa' => true]);

        $tipo = TipoTramite::where('nombre', 'Ingreso Libre Planificado')->firstOrFail();
        $idsRequisitos = Requisito::where('activo', true)->pluck('id_requisito')->all();

        $tipo->requisitos()->sync($idsRequisitos);

        $this->command?->info(sprintf(
            'Catálogo completo: %d carreras en I/2027 y %d requisitos en Ingreso Libre Planificado.',
            count($idsCarreras),
            count($idsRequisitos)
        ));
    }
}
