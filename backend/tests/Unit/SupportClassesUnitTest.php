<?php

namespace Tests\Unit;

use App\Models\Carrera;
use App\Models\ConceptoPago;
use App\Models\Expediente;
use App\Models\Gestion;
use App\Models\OrdenPago;
use App\Models\Postulante;
use App\Support\ArchivoFisicoSugerencia;
use App\Support\CalendarioGestion;
use App\Support\CatalogoCache;
use App\Support\CodigoGenerador;
use App\Support\EstadoExpediente;
use App\Support\FichaUagrmData;
use App\Support\MontoLiteral;
use App\Support\PagosSecuenciales;
use App\Support\QrCodePng;
use App\Support\RequisitosSnapshot;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SupportClassesUnitTest extends TestCase
{
    use DatabaseTransactions;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        CatalogoCache::limpiarTodo();
        parent::tearDown();
    }

    public function test_calendario_gestion_extraer_periodo_y_vigencia(): void
    {
        $this->assertSame(['semestre' => 1, 'anio' => 2027], CalendarioGestion::extraerPeriodo('1/2027'));
        $this->assertSame(['semestre' => 2, 'anio' => 2027], CalendarioGestion::extraerPeriodo('II-2027'));
        $this->assertSame(['semestre' => 1, 'anio' => 2028], CalendarioGestion::extraerPeriodo('2028'));
        $this->assertSame(['semestre' => null, 'anio' => null], CalendarioGestion::extraerPeriodo('INVALIDO'));

        $this->assertSame(
            ['fecha_inicio' => '2026-12-14', 'fecha_fin' => '2027-03-31'],
            CalendarioGestion::fechasBasePara('1/2027')
        );
        $this->assertSame(
            ['fecha_inicio' => '2027-06-01', 'fecha_fin' => '2027-08-31'],
            CalendarioGestion::fechasBasePara('2/2027')
        );
        $this->assertNull(CalendarioGestion::fechasBasePara('SIN-FORMATO'));

        $gestion = new Gestion([
            'nombre' => '1/2027',
            'tipo' => 'SEMESTRAL',
            'fecha_inicio' => '2026-12-14',
            'fecha_fin' => '2027-03-31',
            'es_vigente_manual' => false,
        ]);

        $this->assertTrue(CalendarioGestion::estaVigente($gestion, Carbon::parse('2027-01-15')));
        $this->assertFalse(CalendarioGestion::estaVigente($gestion, Carbon::parse('2027-05-10')));
        $this->assertTrue(CalendarioGestion::estaVencida($gestion, Carbon::parse('2027-04-01')));

        $gestion->es_vigente_manual = true;
        $this->assertTrue(CalendarioGestion::estaVigente($gestion, Carbon::parse('2027-05-10')));
        $this->assertFalse(CalendarioGestion::estaVencida($gestion, Carbon::parse('2027-05-10')));

        $this->assertTrue(CalendarioGestion::estaVigenteDatos([
            'fecha_inicio' => '2026-12-14',
            'fecha_fin' => '2027-03-31',
            'es_vigente_manual' => false,
        ], Carbon::parse('2027-02-01')));
        $this->assertFalse(CalendarioGestion::estaVigenteDatos(['fecha_inicio' => 'invalida', 'fecha_fin' => 'invalida']));
    }

    public function test_calendario_gestion_compatibilidad_y_sincronizacion(): void
    {
        $medicina = Carrera::where('codigo', '129')->first();
        $this->assertNotNull($medicina);
        $this->assertTrue(CalendarioGestion::esMedicina($medicina));
        $this->assertFalse(CalendarioGestion::esMedicina(null));

        $this->assertTrue(CalendarioGestion::esCompatible('SEMESTRAL', '2/2027', null, 'SEMESTRAL'));
        $this->assertFalse(CalendarioGestion::esCompatible('ANUAL', '2/2027', null, 'ANUAL'));
        $this->assertFalse(CalendarioGestion::esCompatible('SEMESTRAL', '2/2027', $medicina, 'SEMESTRAL'));
        $this->assertTrue(CalendarioGestion::esCompatible('ANUAL', '1/2027', $medicina, 'ANUAL'));

        $this->assertStringContainsString('Medicina', CalendarioGestion::mensajeCompatibilidad('ANUAL', '2/2027', $medicina));
        $this->assertStringContainsString('anualizado', CalendarioGestion::mensajeCompatibilidad('ANUAL', '2/2027'));
        $this->assertStringContainsString('semestralizado', CalendarioGestion::mensajeCompatibilidad('SEMESTRAL', '1/2027'));

        $resJulio = CalendarioGestion::sincronizarVigentes(Carbon::parse('2027-07-15'), true);
        $this->assertArrayHasKey('gestiones_vigentes', $resJulio);

        $resSinVigencia = CalendarioGestion::sincronizarVigentes(Carbon::parse('2035-05-05'), true);
        $this->assertStringContainsString('Sin gestión vigente', $resSinVigencia['mensaje']);
    }

    public function test_monto_literal_y_estado_expediente(): void
    {
        $this->assertSame('CERO 00/100 BOLIVIANOS', MontoLiteral::aLetras(0));
        $this->assertSame('TRESCIENTOS 50/100 BOLIVIANOS', MontoLiteral::aLetras(300.50));
        $this->assertSame('SETECIENTOS 00/100 BOLIVIANOS', MontoLiteral::aLetras(700));
        $this->assertSame('MIL DOSCIENTOS TREINTA Y CUATRO 99/100 BOLIVIANOS', MontoLiteral::aLetras(1234.99));
        $this->assertSame('UN MILLÓN DOS 00/100 BOLIVIANOS', MontoLiteral::aLetras(1000002));

        $this->assertSame('En revisión', EstadoExpediente::etiqueta('PRE_REGISTRADO'));
        $this->assertSame('Observado', EstadoExpediente::etiqueta('OBSERVADO'));
        $this->assertSame('Documentos Aprobados', EstadoExpediente::etiqueta('APROBADO'));
        $this->assertSame('Listo para Registro', EstadoExpediente::etiqueta('LISTO_REGISTRO'));
        $this->assertSame('Estado desconocido', EstadoExpediente::etiqueta(null));
        $this->assertCount(4, EstadoExpediente::mapa());
    }

    public function test_pagos_secuenciales_codigo_generador_y_qr(): void
    {
        $semestral = Carrera::where('tipo', 'SEMESTRAL')->first();
        $anual = Carrera::where('tipo', 'ANUAL')->where('codigo', '!=', '129')->first();
        $medicina = Carrera::where('codigo', '129')->first();

        $expSem = new Expediente();
        $expSem->setRelation('carrera', $semestral);
        $this->assertSame(PagosSecuenciales::MODALIDAD_SEMESTRALIZADA, PagosSecuenciales::detectarModalidad($expSem));

        if ($anual) {
            $expAnu = new Expediente();
            $expAnu->setRelation('carrera', $anual);
            $this->assertSame(PagosSecuenciales::MODALIDAD_ANUALIZADA, PagosSecuenciales::detectarModalidad($expAnu));
        }

        if ($medicina) {
            $expMed = new Expediente();
            $expMed->setRelation('carrera', $medicina);
            $this->assertSame(PagosSecuenciales::MODALIDAD_MEDICINA, PagosSecuenciales::detectarModalidad($expMed));
        }

        $itemsSem1 = PagosSecuenciales::itemsPara(1, 'SEMESTRALIZADA');
        $itemsSem2 = PagosSecuenciales::itemsPara(2, 'SEMESTRALIZADA');
        $itemsMed2 = PagosSecuenciales::itemsPara(2, 'MEDICINA', null, 450.0);
        $this->assertNotEmpty($itemsSem1);
        $this->assertNotEmpty($itemsSem2);
        $this->assertSame(450.0, $itemsMed2[0]['monto'] ?? null);

        $config = PagosSecuenciales::configuracionModalidades();
        $this->assertArrayHasKey('SEMESTRALIZADA', $config);
        $this->assertArrayHasKey('ANUALIZADA', $config);
        $this->assertArrayHasKey('MEDICINA', $config);

        $g2027 = new Gestion(['nombre' => '2/2027', 'tipo' => 'SEMESTRAL']);
        $this->assertSame('2027', CodigoGenerador::anioDesdeGestion($g2027));
        $codigoPre = DB::transaction(fn () => CodigoGenerador::siguienteParaGestion('PRE', $g2027));
        $this->assertMatchesRegularExpression('/^PRE-2027-\d{4}$/', $codigoPre);

        $pngBase64 = QrCodePng::base64('https://fich.uagrm.edu.bo/consulta?codigo=EXP-2027-0001');
        $this->assertNotEmpty($pngBase64);
        $this->assertNotFalse(base64_decode($pngBase64, true));
    }

    public function test_archivo_sugerencia_y_ficha_uagrm_y_requisitos_snapshot(): void
    {
        $carrera = Carrera::where('tipo', 'SEMESTRAL')->firstOrFail();
        $postulante = new Postulante([
            'ci' => '55443322',
            'nombres' => 'MARÍA',
            'apellidos' => 'ÁLVAREZ GÓMEZ',
            'apellido_paterno' => 'ÁLVAREZ',
        ]);
        $exp = new Expediente(['codigo_expediente' => 'EXP-2027-9999']);
        $exp->setRelation('carrera', $carrera);
        $exp->setRelation('postulante', $postulante);

        $sugerencia = ArchivoFisicoSugerencia::paraExpediente($exp);
        $this->assertSame('A', $sugerencia['letra_apellido']);
        $this->assertNotEmpty($sugerencia['gabinete_codigo']);

        $ficha = FichaUagrmData::paraExpediente([
            'forma_ingreso' => 'CUP_PSA',
            'datos_personales' => ['apellido_paterno' => 'ÁLVAREZ', 'nombres' => 'MARÍA'],
            'seguro_salud' => ['tiene_seguro' => 'NO'],
            'documento_identidad' => ['tipo_documento' => 'NACIONAL', 'ci' => '55443322'],
        ], $carrera, $exp);
        $this->assertSame('ÁLVAREZ', $ficha['datos_personales']['apellido_paterno']);

        $requisitos = RequisitosSnapshot::paraCarrera($carrera);
        $this->assertNotEmpty($requisitos);
        $this->assertTrue(RequisitosSnapshot::esExcluido('Folder amarillo'));
        $this->assertFalse(RequisitosSnapshot::esExcluido('Fotocopia de Cédula de Identidad'));
    }
}
