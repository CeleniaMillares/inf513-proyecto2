<?php

namespace Database\Seeders;

use App\Models\Carrera;
use App\Models\ConceptoPago;
use App\Models\Gestion;
use App\Models\Requisito;
use App\Support\CatalogoCache;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class FichRealDataSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $this->sincronizarGestion();
            $idsCarreras = $this->sincronizarCarreras();
            $requisitos = $this->sincronizarRequisitos();

            $this->sincronizarCarreraRequisitos($idsCarreras, $requisitos['generales'], $requisitos['medicina']);
            $this->sincronizarConceptos();
        });

        CatalogoCache::limpiarGestiones();

        $this->command?->info('Datos reales de la FICH cargados: gestiones 1/2027 (SEMESTRAL y ANUAL) y 2/2027 (SEMESTRAL), 13 carreras (8 semestralizadas y 5 anualizadas), requisitos vinculados en carrera_requisito y conceptos.');
    }

    private function sincronizarGestion(): void
    {
        $oficiales = [
            [
                'nombre' => '1/2027',
                'tipo' => 'SEMESTRAL',
                'fecha_inicio' => '2026-12-14',
                'fecha_fin' => '2027-03-31',
                'activa' => true,
                'es_vigente_manual' => false,
            ],
            [
                'nombre' => '1/2027',
                'tipo' => 'ANUAL',
                'fecha_inicio' => '2026-12-14',
                'fecha_fin' => '2027-03-31',
                'activa' => true,
                'es_vigente_manual' => false,
            ],
            [
                'nombre' => '2/2027',
                'tipo' => 'SEMESTRAL',
                'fecha_inicio' => '2027-06-01',
                'fecha_fin' => '2027-08-31',
                'activa' => true,
                'es_vigente_manual' => false,
            ],
        ];

        Gestion::where('tipo', 'SEMESTRAL')
            ->whereNotIn('nombre', ['1/2027', '2/2027'])
            ->update(['activa' => false]);

        Gestion::where('tipo', 'ANUAL')
            ->where('nombre', '!=', '1/2027')
            ->update(['activa' => false]);

        foreach ($oficiales as $datos) {
            $gestion = Gestion::firstOrNew([
                'nombre' => $datos['nombre'],
                'tipo' => $datos['tipo'],
            ]);
            $gestion->fecha_inicio = $datos['fecha_inicio'];
            $gestion->fecha_fin = $datos['fecha_fin'];
            $gestion->activa = $datos['activa'];
            $gestion->es_vigente_manual = $datos['es_vigente_manual'];

            if (! $gestion->exists) {
                $gestion->created_at = now();
            }

            $gestion->save();
        }
    }

    private function sincronizarCarreras(): array
    {
        $oficiales = [
            // Semestralizadas (8)
            ['codigo' => '105', 'plan' => '5', 'nombre' => 'Contaduría Pública', 'tipo' => 'SEMESTRAL', 'legacy_codigo' => 'CONT', 'legacy_nombre' => 'Contaduría'],
            ['codigo' => '187', 'plan' => '6', 'nombre' => 'Ingeniería Informática', 'tipo' => 'SEMESTRAL', 'legacy_codigo' => 'ING-INF', 'legacy_nombre' => 'Ing. Informática'],
            ['codigo' => '187', 'plan' => '4', 'nombre' => 'Ingeniería de Sistemas', 'tipo' => 'SEMESTRAL', 'legacy_codigo' => 'ING-SIS', 'legacy_nombre' => 'Ing. de Sistemas'],
            ['codigo' => '101', 'plan' => '4', 'nombre' => 'Administración de Empresas', 'tipo' => 'SEMESTRAL', 'legacy_codigo' => 'ADM-EMP', 'legacy_nombre' => 'Administración de Empresas'],
            ['codigo' => '122', 'plan' => '3', 'nombre' => 'Ingeniería Industrial', 'tipo' => 'SEMESTRAL', 'legacy_codigo' => 'ING-IND', 'legacy_nombre' => 'Ing. Industrial'],
            ['codigo' => '238', 'plan' => '1', 'nombre' => 'Ingeniería Socio Ambiental', 'tipo' => 'SEMESTRAL', 'legacy_codigo' => 'ING-SOC', 'legacy_nombre' => 'Ing. Socioambiental'],
            ['codigo' => '145', 'plan' => 'N', 'nombre' => 'Ciencias de la Educación', 'tipo' => 'SEMESTRAL', 'legacy_codigo' => 'CIE-EDU', 'legacy_nombre' => 'Ciencias de la Educación'],
            ['codigo' => '234', 'plan' => '6', 'nombre' => 'Ing. del Petróleo, Gas y Energía Renovable', 'tipo' => 'SEMESTRAL', 'legacy_codigo' => 'ING-PGE', 'legacy_nombre' => 'Ing. Del Petróleo Gas y Energía Renovables'],
            // Anualizadas (5)
            ['codigo' => '157', 'plan' => '1', 'nombre' => 'Derecho', 'tipo' => 'ANUAL', 'legacy_codigo' => 'DER', 'legacy_nombre' => 'Derecho'],
            ['codigo' => '131', 'plan' => '3', 'nombre' => 'Enfermería', 'tipo' => 'ANUAL', 'legacy_codigo' => 'ENF', 'legacy_nombre' => 'Enfermería'],
            ['codigo' => '132', 'plan' => '0', 'nombre' => 'Odontología', 'tipo' => 'ANUAL', 'legacy_codigo' => 'ODO', 'legacy_nombre' => 'Odontología'],
            ['codigo' => '236', 'plan' => '3', 'nombre' => 'Ingeniería en Agropecuaria', 'tipo' => 'ANUAL', 'legacy_codigo' => 'ING-AGRO', 'legacy_nombre' => 'Ing. Agropecuaria'],
            ['codigo' => '129', 'plan' => '1', 'nombre' => 'Medicina', 'tipo' => 'ANUAL', 'legacy_codigo' => null, 'legacy_nombre' => null],
        ];

        $ids = [];
        foreach ($oficiales as $datos) {
            $descripcion = $datos['tipo'] === 'SEMESTRAL'
                ? 'Carrera semestralizada - Ingreso Libre Planificado 1/2027'
                : 'Carrera anualizada - Ingreso Libre Planificado 1/2027';

            $carrera = Carrera::where('codigo', $datos['codigo'])
                ->where('plan', $datos['plan'])
                ->first();

            if (! $carrera) {
                $carrera = Carrera::where('nombre', $datos['nombre'])->first();
            }

            if (! $carrera && $datos['legacy_codigo']) {
                $carrera = Carrera::where('codigo', $datos['legacy_codigo'])->first();
            }

            if (! $carrera && $datos['legacy_nombre']) {
                $carrera = Carrera::where('nombre', $datos['legacy_nombre'])->first();
            }

            if ($carrera) {
                $carrera->fill([
                    'codigo' => $datos['codigo'],
                    'plan' => $datos['plan'],
                    'nombre' => $datos['nombre'],
                    'tipo' => $datos['tipo'],
                    'descripcion' => $descripcion,
                    'activo' => true,
                ]);
                $carrera->save();
            } else {
                $carrera = Carrera::updateOrCreate(
                    ['codigo' => $datos['codigo'], 'plan' => $datos['plan']],
                    [
                        'nombre' => $datos['nombre'],
                        'tipo' => $datos['tipo'],
                        'descripcion' => $descripcion,
                        'activo' => true,
                        'created_at' => now(),
                    ]
                );
            }

            $ids[] = $carrera->id_carrera;
        }

        // Limpiar o desactivar cualquier carrera ajena a las 13 oficiales sin perder expedientes
        $sobrantes = Carrera::whereNotIn('id_carrera', $ids)->get();
        foreach ($sobrantes as $sobrante) {
            if (! $sobrante->expedientes()->exists()) {
                $sobrante->delete();
            } else {
                $sobrante->update(['activo' => false]);
            }
        }

        return $ids;
    }

    private function sincronizarRequisitos(): array
    {
        $generales = [
            'Formulario web',
            'Fotocopia legalizada del título',
            '2 fotocopias de C.I.',
            'Certificado de nacimiento',
            '2 fotos 3x3',
            'Formulario de datos personales',
        ];

        $medicinaExclusivos = [
            'Fotocopia de Cédula de Identidad (C.I.)',
            'Diploma / Título de Bachiller',
            'Libreta Escolar',
        ];

        $todosActivos = array_merge($generales, $medicinaExclusivos);
        Requisito::whereNotIn('nombre', $todosActivos)->update(['activo' => false]);

        $idsGenerales = [];
        foreach ($generales as $nombre) {
            $requisito = Requisito::firstOrNew(['nombre' => $nombre]);
            $requisito->descripcion = 'Requisito documental general. Presentar en folder amarillo en Ventanilla de la FICH.';
            $requisito->obligatorio = true;
            $requisito->activo = true;

            if (! $requisito->exists) {
                $requisito->created_at = now();
            }

            $requisito->save();
            $idsGenerales[] = $requisito->id_requisito;
        }

        $idsMedicina = [];
        foreach ($medicinaExclusivos as $nombre) {
            $requisito = Requisito::firstOrNew(['nombre' => $nombre]);
            $requisito->descripcion = 'Requisito obligatorio para postulantes a Medicina (129-1). Presentar en folder amarillo en Ventanilla de la FICH.';
            $requisito->obligatorio = true;
            $requisito->activo = true;

            if (! $requisito->exists) {
                $requisito->created_at = now();
            }

            $requisito->save();
            $idsMedicina[] = $requisito->id_requisito;
        }

        return [
            'generales' => $idsGenerales,
            'medicina' => $idsMedicina,
        ];
    }

    private function sincronizarCarreraRequisitos(array $idsCarreras, array $idsGenerales, array $idsMedicina): void
    {
        $carreras = Carrera::whereIn('id_carrera', $idsCarreras)->get();
        foreach ($carreras as $carrera) {
            $esMedicina = trim((string) $carrera->codigo) === '129'
                || stripos((string) $carrera->nombre, 'medicina') !== false;
            $lista = $esMedicina ? $idsMedicina : $idsGenerales;

            $syncData = [];
            foreach (array_values($lista) as $indice => $idRequisito) {
                $syncData[$idRequisito] = [
                    'obligatorio' => true,
                    'orden' => $indice + 1,
                ];
            }

            $carrera->requisitos()->sync($syncData);
        }
    }

    private function sincronizarConceptos(): void
    {
        (new ConceptoPagoSeeder)->run();
    }
}
