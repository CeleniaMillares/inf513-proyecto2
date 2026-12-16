<?php

namespace Tests\Feature;

use App\Models\Carrera;
use App\Models\ConceptoPago;
use App\Models\Expediente;
use App\Models\Gestion;
use App\Models\Recibo;
use App\Models\Usuario;
use App\Support\CatalogoCache;
use App\Support\PagosSecuenciales;
use App\Support\RequisitosSnapshot;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CicloExpedienteYPagosFeatureTest extends TestCase
{
    use DatabaseTransactions;

    protected function tearDown(): void
    {
        CatalogoCache::limpiarTodo();
        parent::tearDown();
    }

    private function loginBearer(string $ci, string $password = 'admin123', string $ip = '10.61.1.1'): string
    {
        RateLimiter::clear('login:'.$ci.'|'.$ip);
        Auth::forgetGuards();

        $res = $this->withServerVariables(['REMOTE_ADDR' => $ip])
            ->postJson('/api/login', [
                'ci' => $ci,
                'password' => $password,
            ]);

        $res->assertStatus(200);

        return (string) $res->json('token');
    }

    private function fichaCompleta(string $ci, string $apPat = 'PEREZ', string $nombres = 'CARLOS'): array
    {
        return [
            'forma_ingreso' => 'CUP_PSA',
            'datos_personales' => [
                'apellido_paterno' => $apPat,
                'apellido_materno' => 'ROJAS',
                'nombres' => $nombres,
                'email' => strtolower($nombres).'.'.$ci.'@gmail.com',
                'celular' => '70011223',
                'semestre_ingreso' => '1',
                'anio_ingreso' => '2027',
            ],
            'seguro_salud' => ['tiene_seguro' => 'NO'],
            'documento_identidad' => [
                'tipo_documento' => 'NACIONAL',
                'ci' => $ci,
            ],
        ];
    }

    public function test_ciclo_completo_preregistro_ventanilla_revision_pagos_archivo_y_cierre(): void
    {
        Storage::fake('local');

        $carreraSem = Carrera::where('tipo', 'SEMESTRAL')->where('activo', true)->firstOrFail();
        $gestionSem = Gestion::where('nombre', '1/2027')->where('tipo', 'SEMESTRAL')->where('activa', true)->firstOrFail();

        $ci = '77889911';
        $reqsObligatorios = array_values(array_filter(
            RequisitosSnapshot::paraCarrera($carreraSem),
            fn (array $r): bool => (bool) ($r['obligatorio'] ?? true)
        ));

        // 1. Pre-registro público con adjuntos obligatorios completos
        $payloadPre = [
            'ci' => $ci,
            'nombres' => 'CARLOS',
            'apellidos' => 'PEREZ ROJAS',
            'email' => 'carlos.77889911@gmail.com',
            'telefono' => '70011223',
            'id_carrera' => $carreraSem->id_carrera,
            'id_gestion' => $gestionSem->id_gestion,
            'datos_formulario' => $this->fichaCompleta($ci),
            'documentos' => array_map(fn (array $r, int $i): array => [
                'id_requisito' => $r['id_requisito'],
                'archivo' => UploadedFile::fake()->create("req-{$i}.pdf", 50, 'application/pdf'),
            ], $reqsObligatorios, array_keys($reqsObligatorios)),
        ];

        $resPre = $this->post('/api/preregistro', $payloadPre, ['Accept' => 'application/json']);
        $resPre->assertStatus(201);
        $idExp = (string) $resPre->json('expediente.id_expediente');
        $codigoPre = (string) $resPre->json('expediente.codigo_preregistro');
        $this->assertStringStartsWith('PRE-2027-', $codigoPre);

        // Consulta pública y comprobante PDF
        $this->getJson("/api/consulta/estado?ci={$ci}&codigo={$codigoPre}")->assertStatus(200);
        $this->getJson("/api/consulta/estado-publico?ci={$ci}&codigo={$codigoPre}")->assertStatus(200);
        $compPdf = $this->get("/api/consulta/{$codigoPre}/pdf?ci={$ci}");
        $compPdf->assertStatus(200);
        $this->assertStringStartsWith('%PDF-', (string) $compPdf->getContent());

        // 2. Ventanilla: buscar, listar, confirmar PRE -> EXP
        $tokenEncargado = $this->loginBearer('12345678', 'admin123', '10.61.1.2');
        $tokenApoyo = $this->loginBearer('87654321', 'admin123', '10.61.1.3');

        Auth::forgetGuards();
        $this->withToken($tokenApoyo)->getJson('/api/expedientes')->assertStatus(200);
        $this->withToken($tokenApoyo)->getJson("/api/expedientes/buscar/{$ci}")->assertStatus(200);
        $this->withToken($tokenApoyo)->getJson('/api/ventanilla/preregistros')->assertStatus(200);
        $this->withToken($tokenApoyo)->getJson('/api/ventanilla/catalogo')->assertStatus(200);
        $this->withToken($tokenApoyo)->getJson("/api/expedientes/{$idExp}")->assertStatus(200);

        $expPdf = $this->withToken($tokenApoyo)->get("/api/expedientes/{$idExp}/pdf");
        $expPdf->assertStatus(200);
        $this->assertStringStartsWith('%PDF-', (string) $expPdf->getContent());

        $conf = $this->withToken($tokenApoyo)->postJson('/api/expedientes/confirmar', [
            'id_expediente' => $idExp,
            'asignar_gabinete' => true,
        ]);
        $conf->assertStatus(200);
        $codigoExp = (string) $conf->json('expediente.codigo_expediente');
        $this->assertStringStartsWith('EXP-2027-', $codigoExp);

        // 3. Revisión de documentos y formulario (observar, subsanar público, aprobar todo)
        $docsRes = $this->withToken($tokenApoyo)->getJson("/api/expedientes/{$idExp}/documentos");
        $docsRes->assertStatus(200);
        $docs = $docsRes->json('documentos');
        $this->assertNotEmpty($docs);

        $doc0 = $docs[0]['id_documento'];
        $this->withToken($tokenApoyo)->putJson("/api/documentos/{$doc0}/observar", [
            'motivo' => 'Copia borrosa',
        ])->assertStatus(200);

        $this->post('/api/preregistro/subsanar', [
            'ci' => $ci,
            'codigo' => $codigoExp,
            'id_documento' => $doc0,
            'archivo' => UploadedFile::fake()->create('ci-claro.pdf', 90, 'application/pdf'),
            'aclaracion' => 'Archivo nítido reenviado',
        ], ['Accept' => 'application/json'])->assertStatus(200);

        // Descarga privada autenticada vs sin auth
        Auth::forgetGuards();
        $this->flushHeaders()->getJson("/api/documentos/{$doc0}/archivo")->assertStatus(401);
        Auth::forgetGuards();
        $this->withToken($tokenApoyo)->get("/api/documentos/{$doc0}/archivo")->assertStatus(200);

        // Agregar documento adicional
        $this->withToken($tokenApoyo)->post("/api/expedientes/{$idExp}/documentos-adicionales", [
            'nombre' => 'Carta de compromiso',
            'archivo' => UploadedFile::fake()->create('carta.pdf', 40, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertStatus(201);

        // Validar todos los documentos obligatorios (Encargado)
        Auth::forgetGuards();
        foreach ($docs as $d) {
            $idDoc = $d['id_documento'];
            $this->withToken($tokenEncargado)->putJson("/api/documentos/{$idDoc}/recibido", [
                'recibido_fisico' => true,
            ])->assertStatus(200);
            $this->withToken($tokenEncargado)->putJson("/api/documentos/{$idDoc}/validar", [
                'recibido_fisico' => true,
            ])->assertStatus(200);
        }

        // Actualizar, observar y aprobar formulario
        $this->withToken($tokenEncargado)->putJson("/api/expedientes/{$idExp}/formulario", [
            'datos_json' => $this->fichaCompleta($ci, 'PEREZ', 'CARLOS EDITADO'),
        ])->assertStatus(200);

        $this->withToken($tokenEncargado)->postJson("/api/expedientes/{$idExp}/formulario/observar", [
            'motivo' => 'Revisar apellido',
        ])->assertStatus(200);

        $this->withToken($tokenEncargado)->putJson("/api/expedientes/{$idExp}/formulario/aprobar")
            ->assertStatus(200);

        // 4. Pagos secuenciales (Orden 1 -> Recibo -> Validar por otro usuario -> Orden 2 -> PDFs)
        $this->withToken($tokenEncargado)->getJson('/api/ordenes-pago/configuracion')->assertStatus(200);
        $this->withToken($tokenEncargado)->getJson('/api/ordenes-pago')->assertStatus(200);

        // Bloquear modalidad incorrecta para carrera semestralizada
        $this->withToken($tokenEncargado)->postJson('/api/ordenes-pago', [
            'id_expediente' => $idExp,
            'etapa_orden' => 1,
            'modalidad_pago' => 'MEDICINA',
        ])->assertStatus(422);

        // Emitir Orden 1
        $ord1Res = $this->withToken($tokenEncargado)->postJson('/api/ordenes-pago', [
            'id_expediente' => $idExp,
            'etapa_orden' => 1,
            'modalidad_pago' => 'SEMESTRALIZADA',
        ]);
        $ord1Res->assertStatus(201);
        $idOrd1 = (string) $ord1Res->json('orden_pago.id_orden_pago');

        // PDF Orden 1 inline y download
        $pdf1 = $this->withToken($tokenEncargado)->get("/api/ordenes-pago/{$idOrd1}/pdf?inline=1");
        $pdf1->assertStatus(200);
        $this->assertStringStartsWith('%PDF-', (string) $pdf1->getContent());

        // No permite Orden 2 sin Orden 1 validada
        $this->withToken($tokenEncargado)->postJson('/api/ordenes-pago', [
            'id_expediente' => $idExp,
            'etapa_orden' => 2,
            'modalidad_pago' => 'SEMESTRALIZADA',
        ])->assertStatus(422);

        // Confirmar pago Orden 1 con Apoyo Técnico -> 200 y recibo VALIDADO
        Auth::forgetGuards();
        $rec1Res = $this->withToken($tokenApoyo)->postJson("/api/ordenes-pago/{$idOrd1}/confirmar-pago", [
            'numero_recibo' => 'REC-QA-0001',
        ]);
        $rec1Res->assertStatus(200)->assertJsonPath('recibo.estado', 'VALIDADO');

        // Emitir Orden 2 + PDF Etapa 2 + probar corregir, observar y validar recibo con separación de funciones
        Auth::forgetGuards();
        $ord2Res = $this->withToken($tokenEncargado)->postJson('/api/ordenes-pago', [
            'id_expediente' => $idExp,
            'etapa_orden' => 2,
            'modalidad_pago' => 'SEMESTRALIZADA',
            'numero_registro' => '223118508',
        ]);
        $ord2Res->assertStatus(201);
        $idOrd2 = (string) $ord2Res->json('orden_pago.id_orden_pago');
        $montoOrd2 = (float) $ord2Res->json('orden_pago.monto_total');

        $pdf2 = $this->withToken($tokenEncargado)->get("/api/ordenes-pago/{$idOrd2}/pdf");
        $pdf2->assertStatus(200);
        $this->assertStringStartsWith('%PDF-', (string) $pdf2->getContent());

        $apoyoUser = Usuario::where('ci', '87654321')->firstOrFail();
        $reciboPend = Recibo::create([
            'id_orden_pago' => $idOrd2,
            'numero_recibo' => 'REC-QA-PEND-02',
            'fecha_recibo' => now()->toDateString(),
            'monto' => $montoOrd2,
            'estado' => 'PENDIENTE',
            'id_usuario_registra' => $apoyoUser->id_usuario,
        ]);

        Auth::forgetGuards();
        $this->withToken($tokenApoyo)->putJson("/api/recibos/{$reciboPend->id_recibo}/validar")->assertStatus(403);
        $this->withToken($tokenApoyo)->putJson("/api/recibos/{$reciboPend->id_recibo}/corregir", [
            'numero_recibo' => 'REC-QA-PEND-02C',
        ])->assertStatus(403);

        Auth::forgetGuards();
        $this->withToken($tokenEncargado)->putJson("/api/recibos/{$reciboPend->id_recibo}/corregir", [
            'numero_recibo' => 'REC-QA-PEND-02C',
        ])->assertStatus(200);
        $this->withToken($tokenEncargado)->putJson("/api/recibos/{$reciboPend->id_recibo}/observar", [
            'motivo' => 'Verificando comprobante',
        ])->assertStatus(200);
        $this->withToken($tokenEncargado)->putJson("/api/recibos/{$reciboPend->id_recibo}/validar")->assertStatus(200);

        // 5. Archivo físico: ubicación, préstamo, devolución, movimientos y etiqueta PDF
        $this->withToken($tokenEncargado)->postJson('/api/archivo/ubicacion', [
            'id_expediente' => $idExp,
            'gabinete' => 'G-TEST',
            'cajon' => 'P',
            'posicion' => '01',
        ])->assertStatus(200);

        $this->withToken($tokenEncargado)->getJson("/api/archivo/ubicacion/{$idExp}")->assertStatus(200);

        $prestRes = $this->withToken($tokenEncargado)->postJson('/api/archivo/prestamo', [
            'id_expediente' => $idExp,
            'prestado_a' => 'Decanato FICH',
            'motivo' => 'Verificación académica',
        ]);
        $prestRes->assertStatus(201);
        $idPrestamo = (string) $prestRes->json('prestamo.id_prestamo');

        $this->withToken($tokenEncargado)->putJson("/api/archivo/devolucion/{$idPrestamo}")->assertStatus(200);
        $this->withToken($tokenEncargado)->getJson('/api/archivo/movimientos')->assertStatus(200);

        $etiquetaPdf = $this->withToken($tokenEncargado)->get("/api/archivo/etiqueta/{$idExp}");
        $etiquetaPdf->assertStatus(200);
        $this->assertStringStartsWith('%PDF-', (string) $etiquetaPdf->getContent());

        // 6. Seguimiento: semáforo en verde, cerrar expediente, bloqueo 423, reapertura Encargado (y 403 Apoyo)
        $seg = $this->withToken($tokenEncargado)->getJson("/api/expedientes/{$idExp}/seguimiento");
        $seg->assertStatus(200)->assertJsonPath('puede_cerrar', true);

        $this->withToken($tokenEncargado)->postJson("/api/expedientes/{$idExp}/cerrar")
            ->assertStatus(200)
            ->assertJsonPath('expediente.estado', 'LISTO_REGISTRO');

        // Bloqueo HTTP 423 sobre expediente cerrado
        $this->withToken($tokenEncargado)->postJson('/api/ordenes-pago', [
            'id_expediente' => $idExp,
            'etapa_orden' => 2,
            'modalidad_pago' => 'SEMESTRALIZADA',
        ])->assertStatus(423);

        // Apoyo Técnico no puede reabrir (403)
        Auth::forgetGuards();
        $this->withToken($tokenApoyo)->postJson("/api/expedientes/{$idExp}/reabrir", [
            'motivo' => 'Intento sin permiso',
        ])->assertStatus(403);

        // Encargado sí puede reabrir
        Auth::forgetGuards();
        $this->withToken($tokenEncargado)->postJson("/api/expedientes/{$idExp}/reabrir", [
            'motivo' => 'Corrección de datos solicitada por postulante',
        ])->assertStatus(200)->assertJsonPath('expediente.estado', 'APROBADO');
    }

    public function test_plan_b_ventanilla_directo_cambio_carrera_y_anular_orden(): void
    {
        $tokenEncargado = $this->loginBearer('12345678', 'admin123', '10.61.1.4');
        $medicina = Carrera::where('codigo', '129')->where('activo', true)->firstOrFail();
        $semestral = Carrera::where('tipo', 'SEMESTRAL')->where('activo', true)->firstOrFail();
        $gestionAnual = Gestion::where('nombre', '1/2027')->where('tipo', 'ANUAL')->where('activa', true)->firstOrFail();

        $ci = '77889922';
        $resDirecto = $this->withToken($tokenEncargado)->postJson('/api/expedientes/confirmar', [
            'ci' => $ci,
            'nombres' => 'LUCÍA',
            'apellidos' => 'MENDOZA',
            'email' => 'lucia.77889922@gmail.com',
            'id_carrera' => $medicina->id_carrera,
            'id_gestion' => $gestionAnual->id_gestion,
            'asignar_gabinete' => true,
            'datos_formulario' => $this->fichaCompleta($ci, 'MENDOZA', 'LUCÍA'),
        ]);
        $resDirecto->assertStatus(200);
        $idExp = (string) $resDirecto->json('expediente.id_expediente');
        $codigoOriginal = (string) $resDirecto->json('expediente.codigo_expediente');
        $this->assertStringStartsWith('EXP-2027-', $codigoOriginal);

        // Emitir Orden 1 Medicina y luego anularla
        $ordMed = $this->withToken($tokenEncargado)->postJson('/api/ordenes-pago', [
            'id_expediente' => $idExp,
            'etapa_orden' => 1,
            'modalidad_pago' => 'MEDICINA',
        ]);
        $ordMed->assertStatus(201);
        $idOrdMed = (string) $ordMed->json('orden_pago.id_orden_pago');

        $this->withToken($tokenEncargado)->putJson("/api/ordenes-pago/{$idOrdMed}/anular", [
            'motivo' => 'Cambio de carrera solicitado antes de pagar',
        ])->assertStatus(200)->assertJsonPath('orden_pago.estado', 'ANULADA');

        // Emisión por concepto libre compatible (Medicina) + simular pago público
        $conceptoMed = ConceptoPago::where('activo', true)->where('modalidad', 'MEDICINA')->where('etapa', 1)->first();
        if ($conceptoMed) {
            $ordLibre = $this->withToken($tokenEncargado)->postJson('/api/ordenes-pago', [
                'id_expediente' => $idExp,
                'id_concepto' => [$conceptoMed->id_concepto],
            ]);
            $ordLibre->assertStatus(201);
            $idOrdLibre = (string) $ordLibre->json('orden_pago.id_orden_pago');

            $this->postJson('/api/consulta/simular-pago', [
                'ci' => $ci,
                'codigo' => $codigoOriginal,
                'id_orden_pago' => $idOrdLibre,
            ])->assertStatus(200);
        }

        // Cambio de carrera a semestralizada con el formulario no borra ni cambia el código EXP
        $gestionSem = Gestion::where('nombre', '1/2027')->where('tipo', 'SEMESTRAL')->where('activa', true)->firstOrFail();
        $exp = Expediente::findOrFail($idExp);
        $exp->update(['id_carrera' => $semestral->id_carrera, 'id_gestion' => $gestionSem->id_gestion]);
        $this->assertSame($codigoOriginal, $exp->fresh()->codigo_expediente);
    }
}
