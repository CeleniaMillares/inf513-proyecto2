<?php

namespace Database\Seeders;

use App\Models\Carrera;
use App\Models\ConceptoPago;
use App\Models\Gestion;
use App\Models\Requisito;
use App\Models\TipoTramite;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class FichRealDataSeeder extends Seeder
{
    public const CUPOS_OFICIALES = [
        'Contaduría Pública' => 45,
        'Ingeniería Informática' => 45,
        'Ingeniería de Sistemas' => 50,
        'Administración de Empresas' => 60,
        'Ingeniería Industrial' => 40,
        'Ingeniería Socio Ambiental' => 30,
        'Ciencias de la Educación' => 60,
        'Ing. del Petróleo, Gas y Energía Renovable' => 35,
        'Derecho' => 100,
        'Enfermería' => 30,
        'Odontología' => 25,
        'Ingeniería en Agropecuaria' => 30,
        'Medicina' => 40,
    ];

    public function run(): void
    {
        DB::transaction(function () {
            $gestion = $this->sincronizarGestion();
            $idsCarreras = $this->sincronizarCarreras($gestion);
            $requisitos = $this->sincronizarRequisitos();

            $this->sincronizarTipoTramite($requisitos['generales']);
            $this->sincronizarCarreraRequisitos($idsCarreras, $requisitos['generales'], $requisitos['medicina']);
            $this->sincronizarConceptos();
        });

        $this->command?->info('Datos reales de la FICH cargados: gestión I/2027, 13 carreras (8 semestralizadas y 5 anualizadas), requisitos vinculados en carrera_requisito, 1 trámite oficial de Ingreso Libre y 2 conceptos.');
    }

    private function sincronizarGestion(): Gestion
    {
        Gestion::where('tipo', 'SEMESTRAL')
            ->where('nombre', '!=', 'I/2027')
            ->update(['activa' => false]);

        $gestion = Gestion::firstOrNew(['nombre' => 'I/2027', 'tipo' => 'SEMESTRAL']);
        $gestion->activa = true;

        if (! $gestion->exists) {
            $gestion->created_at = now();
        }

        $gestion->save();

        return $gestion;
    }

    private function sincronizarCarreras(Gestion $gestion): array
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
        $datosPivote = [];
        foreach ($oficiales as $datos) {
            $descripcion = $datos['tipo'] === 'SEMESTRAL'
                ? 'Carrera semestralizada - Ingreso Libre Planificado I/2027'
                : 'Carrera anualizada - Ingreso Libre Planificado I/2027';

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
            $datosPivote[$carrera->id_carrera] = [
                'activa' => true,
                'cupo_maximo' => self::CUPOS_OFICIALES[$datos['nombre']] ?? null,
            ];
        }

        // Limpiar o desactivar cualquier carrera ajena a las 13 oficiales sin perder expedientes
        $sobrantes = Carrera::whereNotIn('id_carrera', $ids)->get();
        foreach ($sobrantes as $sobrante) {
            if (! $sobrante->expedientes()->exists()) {
                DB::table('carrera_gestion')->where('id_carrera', $sobrante->id_carrera)->delete();
                $sobrante->delete();
            } else {
                $sobrante->update(['activo' => false]);
                DB::table('carrera_gestion')
                    ->where('id_carrera', $sobrante->id_carrera)
                    ->update(['activa' => false]);
            }
        }

        $gestion->carreras()->syncWithoutDetaching($datosPivote);
        DB::table('carrera_gestion')
            ->where('id_gestion', $gestion->id_gestion)
            ->whereIn('id_carrera', $ids)
            ->update(['activa' => true]);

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

    private function sincronizarTipoTramite(array $idsRequisitos): void
    {
        TipoTramite::where('nombre', '!=', 'Ingreso Libre Planificado')->update(['activo' => false]);

        $tipo = TipoTramite::firstOrNew(['nombre' => 'Ingreso Libre Planificado']);
        $tipo->descripcion = 'Trámite oficial de Ingreso Libre Planificado - FICH UAGRM.';
        $tipo->activo = true;

        if (! $tipo->exists) {
            $tipo->created_at = now();
        }

        $tipo->save();
        $tipo->requisitos()->sync($idsRequisitos);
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
        $oficiales = [
            'Aporte Facultativo' => 300.00,
            'Matrícula' => 50.00,
        ];

        ConceptoPago::whereNotIn('nombre', array_keys($oficiales))->update(['activo' => false]);

        foreach ($oficiales as $nombre => $monto) {
            $concepto = ConceptoPago::firstOrNew(['nombre' => $nombre]);
            $concepto->monto = $monto;
            $concepto->activo = true;
            $concepto->save();
        }
    }
}
