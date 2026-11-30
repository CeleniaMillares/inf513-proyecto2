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
        'Ing. Industrial' => 40,
        'Ciencias de la Educación' => 60,
        'Ing. de Sistemas' => 50,
        'Ing. Informática' => 45,
        'Ing. Socioambiental' => 30,
        'Ing. Del Petróleo Gas y Energía Renovables' => 35,
        'Administración de Empresas' => 60,
        'Contaduría' => 45,
        'Derecho' => 100,
        'Enfermería' => 30,
        'Odontología' => 25,
        'Ing. Agropecuaria' => 30,
    ];

    public function run(): void
    {
        DB::transaction(function () {
            $gestion = $this->sincronizarGestion();
            $idsCarreras = $this->sincronizarCarreras($gestion);
            $idsRequisitos = $this->sincronizarRequisitos();

            $this->sincronizarTipoTramite($idsRequisitos);
            $this->sincronizarConceptos();
        });

        $this->command?->info('Datos reales de la FICH cargados: gestión I/2027, 12 carreras, 8 requisitos, 1 trámite y 2 conceptos.');
    }

    private function sincronizarGestion(): Gestion
    {
        Gestion::where('nombre', '!=', 'I/2027')->update(['activa' => false]);

        $gestion = Gestion::firstOrNew(['nombre' => 'I/2027']);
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
            ['nombre' => 'Ing. Industrial', 'codigo' => 'ING-IND', 'tipo' => 'SEMESTRAL', 'descripcion' => 'Carrera semestralizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Ing. Industrial']],
            ['nombre' => 'Ciencias de la Educación', 'codigo' => 'CIE-EDU', 'tipo' => 'SEMESTRAL', 'descripcion' => 'Carrera semestralizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Ciencias de la Educación']],
            ['nombre' => 'Ing. de Sistemas', 'codigo' => 'ING-SIS', 'tipo' => 'SEMESTRAL', 'descripcion' => 'Carrera semestralizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Ing. de Sistemas']],
            ['nombre' => 'Ing. Informática', 'codigo' => 'ING-INF', 'tipo' => 'SEMESTRAL', 'descripcion' => 'Carrera semestralizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Ing. Informática']],
            ['nombre' => 'Ing. Socioambiental', 'codigo' => 'ING-SOC', 'tipo' => 'SEMESTRAL', 'descripcion' => 'Carrera semestralizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Ing. Socioambiental']],
            ['nombre' => 'Ing. Del Petróleo Gas y Energía Renovables', 'codigo' => 'ING-PGE', 'tipo' => 'SEMESTRAL', 'descripcion' => 'Carrera semestralizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Ing. Del Petróleo Gas y Energía Renovables']],
            ['nombre' => 'Administración de Empresas', 'codigo' => 'ADM-EMP', 'tipo' => 'SEMESTRAL', 'descripcion' => 'Carrera semestralizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Administración de Empresas']],
            ['nombre' => 'Contaduría', 'codigo' => 'CONT', 'tipo' => 'SEMESTRAL', 'descripcion' => 'Carrera semestralizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Contaduría']],
            ['nombre' => 'Derecho', 'codigo' => 'DER', 'tipo' => 'ANUAL', 'descripcion' => 'Carrera anualizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Derecho']],
            ['nombre' => 'Enfermería', 'codigo' => 'ENF', 'tipo' => 'ANUAL', 'descripcion' => 'Carrera anualizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Enfermería']],
            ['nombre' => 'Odontología', 'codigo' => 'ODO', 'tipo' => 'ANUAL', 'descripcion' => 'Carrera anualizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Odontología']],
            ['nombre' => 'Ing. Agropecuaria', 'codigo' => 'ING-AGRO', 'tipo' => 'ANUAL', 'descripcion' => 'Carrera anualizada - Ingreso Libre Planificado I/2027', 'cupo_maximo' => self::CUPOS_OFICIALES['Ing. Agropecuaria']],
        ];

        $nombres = array_column($oficiales, 'nombre');
        Carrera::whereNotIn('nombre', $nombres)->update(['activo' => false]);

        $ids = [];
        $datosPivote = [];
        foreach ($oficiales as $datos) {
            $carrera = Carrera::firstOrNew(['nombre' => $datos['nombre']]);
            $carrera->codigo = $datos['codigo'];
            $carrera->tipo = $datos['tipo'];
            $carrera->descripcion = $datos['descripcion'];
            $carrera->activo = true;

            if (! $carrera->exists) {
                $carrera->created_at = now();
            }

            $carrera->save();
            $ids[] = $carrera->id_carrera;
            $datosPivote[$carrera->id_carrera] = [
                'activa' => true,
                'cupo_maximo' => $datos['cupo_maximo'],
            ];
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
        $oficiales = [
            'Formulario web',
            'Fotocopia legalizada del título',
            '2 fotocopias de C.I.',
            'Certificado de nacimiento',
            '2 fotos 3x3',
            'Folder amarillo',
            'Boleta de pago de matrícula',
            'Formulario de datos personales',
        ];

        Requisito::whereNotIn('nombre', $oficiales)->update(['activo' => false]);

        $ids = [];
        foreach ($oficiales as $nombre) {
            $requisito = Requisito::firstOrNew(['nombre' => $nombre]);
            $requisito->descripcion = 'Requisito oficial del afiche de Ingreso Libre Planificado I/2027.';
            $requisito->obligatorio = true;
            $requisito->activo = true;

            if (! $requisito->exists) {
                $requisito->created_at = now();
            }

            $requisito->save();
            $ids[] = $requisito->id_requisito;
        }

        return $ids;
    }

    private function sincronizarTipoTramite(array $idsRequisitos): void
    {
        TipoTramite::where('nombre', '!=', 'Ingreso Libre Planificado')->update(['activo' => false]);

        $tipo = TipoTramite::firstOrNew(['nombre' => 'Ingreso Libre Planificado']);
        $tipo->descripcion = 'Trámite oficial de Ingreso Libre Planificado - Gestión I/2027.';
        $tipo->activo = true;

        if (! $tipo->exists) {
            $tipo->created_at = now();
        }

        $tipo->save();
        $tipo->requisitos()->sync($idsRequisitos);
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
