<?php

namespace Tests\Feature;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\DocumentoRecibido;
use App\Models\Expediente;
use App\Models\Gestion;
use App\Support\CatalogoCache;
use App\Support\RequisitosSnapshot;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdmisionEvaluacionFeatureTest extends TestCase
{
    use DatabaseTransactions;

    protected function tearDown(): void
    {
        CatalogoCache::limpiarTodo();
        parent::tearDown();
    }

    private function loginBearer(string $ci, string $password = 'admin123', string $ip = '127.0.0.50'): string
    {
        Auth::forgetGuards();
        $res = $this->withServerVariables(['REMOTE_ADDR' => $ip])
            ->postJson('/api/login', [
                'ci' => $ci,
                'password' => $password,
            ]);

        $res->assertStatus(200);

        return (string) $res->json('token');
    }

    private function fichaBase(string $ci, string $apPat = 'PRUEBA', string $nombres = 'JUAN'): array
    {
        return [
            'forma_ingreso' => 'CUP_PSA',
            'datos_personales' => [
                'apellido_paterno' => $apPat,
                'apellido_materno' => 'TEST',
                'nombres' => $nombres,
                'email' => strtolower($nombres).'.'.preg_replace('/[^a-z0-9]/i', '', $ci).'@gmail.com',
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

    public function test_login_exitoso_devuelve_token_bearer(): void
    {
        $res = $this->withServerVariables(['REMOTE_ADDR' => '10.50.1.1'])
            ->postJson('/api/login', [
                'ci' => '12345678',
                'password' => 'admin123',
            ]);

        $res->assertStatus(200)
            ->assertJsonStructure(['token', 'usuario', 'permisos']);
        $this->assertNotEmpty($res->json('token'));
    }

    public function test_login_fallido_devuelve_401_y_registra_auditoria(): void
    {
        $ip = '10.50.1.2';
        RateLimiter::clear('login:12345678|'.$ip);

        try {
            $res = $this->withServerVariables(['REMOTE_ADDR' => $ip])
                ->postJson('/api/login', [
                    'ci' => '12345678',
                    'password' => 'clave_incorrecta',
                ]);

            $res->assertStatus(401);
            $this->assertTrue(
                Auditoria::where('accion', 'login_fallido')
                    ->where('ip', $ip)
                    ->exists()
            );
        } finally {
            RateLimiter::clear('login:12345678|'.$ip);
        }
    }

    public function test_login_rate_limit_devuelve_429_al_sexto_intento(): void
    {
        $ip = '10.50.1.3';
        RateLimiter::clear('login:12345678|'.$ip);

        try {
            for ($i = 1; $i <= 5; $i++) {
                $this->withServerVariables(['REMOTE_ADDR' => $ip])
                    ->postJson('/api/login', [
                        'ci' => '12345678',
                        'password' => 'mala'.$i,
                    ])
                    ->assertStatus(401);
            }

            $bloqueado = $this->withServerVariables(['REMOTE_ADDR' => $ip])
                ->postJson('/api/login', [
                    'ci' => '12345678',
                    'password' => 'mala6',
                ]);

            $bloqueado->assertStatus(429);
        } finally {
            RateLimiter::clear('login:12345678|'.$ip);
        }
    }

    public function test_rbac_usuarios_bloquea_apoyo_y_permite_encargado(): void
    {
        $tokApoyo = $this->loginBearer('87654321', 'admin123', '10.50.1.4');
        Auth::forgetGuards();
        $this->withToken($tokApoyo)
            ->getJson('/api/usuarios')
            ->assertStatus(403);

        $tokEncargado = $this->loginBearer('12345678', 'admin123', '10.50.1.5');
        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->getJson('/api/usuarios')
            ->assertStatus(200);
    }

    public function test_preregistro_publico_crea_expediente_con_codigo_pre_2027(): void
    {
        Storage::fake('local');

        $carrera = Carrera::where('codigo', '187')->where('plan', '4')->firstOrFail();
        $gestion = Gestion::where('nombre', '1/2027')->where('tipo', 'SEMESTRAL')->firstOrFail();

        $reqs = array_values(array_filter(
            RequisitosSnapshot::paraCarrera($carrera),
            fn (array $r): bool => (bool) ($r['obligatorio'] ?? false)
        ));

        $documentos = [];
        foreach ($reqs as $idx => $req) {
            $documentos[$idx] = [
                'id_requisito' => $req['id_requisito'],
                'archivo' => UploadedFile::fake()->createWithContent(
                    "req_{$idx}.pdf",
                    "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
                ),
            ];
        }

        $ci = '77990011';
        $res = $this->withServerVariables(['REMOTE_ADDR' => '10.50.1.6'])
            ->post('/api/preregistro', [
                'ci' => $ci,
                'nombres' => 'SOFIA',
                'apellidos' => 'VARGAS',
                'email' => 'sofia.vargas7799@gmail.com',
                'telefono' => '70011999',
                'colegio_procedencia' => 'Colegio Nacional',
                'id_carrera' => $carrera->id_carrera,
                'id_gestion' => $gestion->id_gestion,
                'datos_formulario' => $this->fichaBase($ci, 'VARGAS', 'SOFIA'),
                'documentos' => $documentos,
            ], ['Accept' => 'application/json']);

        $res->assertStatus(201);
        $this->assertMatchesRegularExpression('/^PRE-2027-\d{4}$/', (string) $res->json('codigo_preregistro'));
        $this->assertSame('PRE_REGISTRADO', $res->json('expediente.estado'));
    }

    public function test_gestion_semestre_2_anual_devuelve_422_y_semestral_201(): void
    {
        $tokEncargado = $this->loginBearer('12345678', 'admin123', '10.50.1.7');

        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->postJson('/api/gestiones', [
                'nombre' => '2/2028',
                'tipo' => 'ANUAL',
                'fecha_inicio' => '2028-06-01',
                'fecha_fin' => '2028-08-31',
                'activa' => false,
            ])
            ->assertStatus(422);

        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->postJson('/api/gestiones', [
                'nombre' => '2/2028',
                'tipo' => 'SEMESTRAL',
                'fecha_inicio' => '2028-06-01',
                'fecha_fin' => '2028-08-31',
                'activa' => false,
            ])
            ->assertStatus(201);
    }

    public function test_orden_pago_modalidad_incorrecta_para_carrera_devuelve_422(): void
    {
        $tokEncargado = $this->loginBearer('12345678', 'admin123', '10.50.1.8');
        $carrera = Carrera::where('codigo', '187')->where('plan', '4')->firstOrFail();
        $gestion = Gestion::where('nombre', '1/2027')->where('tipo', 'SEMESTRAL')->firstOrFail();

        Auth::forgetGuards();
        $expRes = $this->withToken($tokEncargado)
            ->postJson('/api/expedientes/confirmar', [
                'ci' => '77990022',
                'nombres' => 'CARLOS',
                'apellidos' => 'MENDEZ',
                'id_carrera' => $carrera->id_carrera,
                'id_gestion' => $gestion->id_gestion,
                'datos_formulario' => $this->fichaBase('77990022', 'MENDEZ', 'CARLOS'),
            ])
            ->assertStatus(200);

        $expId = (string) $expRes->json('expediente.id_expediente');

        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->postJson('/api/ordenes-pago', [
                'id_expediente' => $expId,
                'etapa_orden' => 1,
                'modalidad_pago' => 'ANUALIZADA',
            ])
            ->assertStatus(422);
    }

    public function test_validar_documento_sin_recibido_fisico_devuelve_422(): void
    {
        $tokEncargado = $this->loginBearer('12345678', 'admin123', '10.50.1.9');
        $carrera = Carrera::where('codigo', '187')->where('plan', '4')->firstOrFail();
        $gestion = Gestion::where('nombre', '1/2027')->where('tipo', 'SEMESTRAL')->firstOrFail();

        Auth::forgetGuards();
        $expRes = $this->withToken($tokEncargado)
            ->postJson('/api/expedientes/confirmar', [
                'ci' => '77990033',
                'nombres' => 'ELENA',
                'apellidos' => 'TORRES',
                'id_carrera' => $carrera->id_carrera,
                'id_gestion' => $gestion->id_gestion,
                'datos_formulario' => $this->fichaBase('77990033', 'TORRES', 'ELENA'),
            ])
            ->assertStatus(200);

        $doc = DocumentoRecibido::where('id_expediente', (string) $expRes->json('expediente.id_expediente'))->firstOrFail();

        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->putJson("/api/documentos/{$doc->id_documento}/validar")
            ->assertStatus(422);
    }

    public function test_cerrar_expediente_sin_ubicacion_fisica_devuelve_422_y_sin_permiso_403(): void
    {
        $tokEncargado = $this->loginBearer('12345678', 'admin123', '10.50.1.10');
        $tokApoyo = $this->loginBearer('87654321', 'admin123', '10.50.1.11');
        $carrera = Carrera::where('codigo', '187')->where('plan', '4')->firstOrFail();
        $gestion = Gestion::where('nombre', '1/2027')->where('tipo', 'SEMESTRAL')->firstOrFail();

        Auth::forgetGuards();
        $expRes = $this->withToken($tokEncargado)
            ->postJson('/api/expedientes/confirmar', [
                'ci' => '77990044',
                'nombres' => 'DIEGO',
                'apellidos' => 'PAREDES',
                'id_carrera' => $carrera->id_carrera,
                'id_gestion' => $gestion->id_gestion,
                'datos_formulario' => $this->fichaBase('77990044', 'PAREDES', 'DIEGO'),
            ])
            ->assertStatus(200);

        $expId = (string) $expRes->json('expediente.id_expediente');

        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->putJson("/api/expedientes/{$expId}/formulario/aprobar")
            ->assertStatus(200);

        foreach (DocumentoRecibido::where('id_expediente', $expId)->get() as $doc) {
            Auth::forgetGuards();
            $this->withToken($tokEncargado)
                ->putJson("/api/documentos/{$doc->id_documento}/validar", ['recibido_fisico' => true])
                ->assertStatus(200);
        }

        Auth::forgetGuards();
        $ordRes = $this->withToken($tokEncargado)
            ->postJson('/api/ordenes-pago', [
                'id_expediente' => $expId,
                'etapa_orden' => 1,
                'modalidad_pago' => 'SEMESTRALIZADA',
            ])
            ->assertStatus(201);

        $ordId = (string) $ordRes->json('orden_pago.id_orden_pago');
        Auth::forgetGuards();
        $this->withToken($tokApoyo)
            ->postJson("/api/ordenes-pago/{$ordId}/confirmar-pago", ['numero_recibo' => 'REC-PHPUNIT-1'])
            ->assertStatus(200);

        // Sin ubicación física: Encargado -> 422
        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->postJson("/api/expedientes/{$expId}/cerrar")
            ->assertStatus(422);

        // Sin permiso cerrar_expedientes: Apoyo Técnico -> 403
        Auth::forgetGuards();
        $this->withToken($tokApoyo)
            ->postJson("/api/expedientes/{$expId}/cerrar")
            ->assertStatus(403);
    }

    public function test_ruta_con_id_no_uuid_devuelve_404(): void
    {
        $tokEncargado = $this->loginBearer('12345678', 'admin123', '10.50.1.12');

        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->getJson('/api/expedientes/no-es-uuid')
            ->assertStatus(404);
    }

    public function test_cabeceras_seguridad_http_presentes(): void
    {
        $res = $this->getJson('/api/visitas/total');

        $res->assertStatus(200)
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

        $this->assertStringContainsString("default-src 'none'", (string) $res->headers->get('Content-Security-Policy'));
    }

    public function test_confirmar_orden_2_no_autocierra_expediente(): void
    {
        $tokEncargado = $this->loginBearer('12345678', 'admin123', '10.50.1.13');
        $tokApoyo = $this->loginBearer('87654321', 'admin123', '10.50.1.14');
        $carrera = Carrera::where('codigo', '187')->where('plan', '4')->firstOrFail();
        $gestion = Gestion::where('nombre', '1/2027')->where('tipo', 'SEMESTRAL')->firstOrFail();

        Auth::forgetGuards();
        $expRes = $this->withToken($tokEncargado)
            ->postJson('/api/expedientes/confirmar', [
                'ci' => '77990055',
                'nombres' => 'LUCIA',
                'apellidos' => 'SUAREZ',
                'id_carrera' => $carrera->id_carrera,
                'id_gestion' => $gestion->id_gestion,
                'datos_formulario' => $this->fichaBase('77990055', 'SUAREZ', 'LUCIA'),
            ])
            ->assertStatus(200);

        $expId = (string) $expRes->json('expediente.id_expediente');

        Auth::forgetGuards();
        $this->withToken($tokEncargado)
            ->putJson("/api/expedientes/{$expId}/formulario/aprobar")
            ->assertStatus(200);

        foreach (DocumentoRecibido::where('id_expediente', $expId)->get() as $doc) {
            Auth::forgetGuards();
            $this->withToken($tokEncargado)
                ->putJson("/api/documentos/{$doc->id_documento}/validar", ['recibido_fisico' => true])
                ->assertStatus(200);
        }

        Auth::forgetGuards();
        $ord1Id = (string) $this->withToken($tokEncargado)
            ->postJson('/api/ordenes-pago', [
                'id_expediente' => $expId,
                'etapa_orden' => 1,
                'modalidad_pago' => 'SEMESTRALIZADA',
            ])
            ->assertStatus(201)
            ->json('orden_pago.id_orden_pago');

        Auth::forgetGuards();
        $this->withToken($tokApoyo)
            ->postJson("/api/ordenes-pago/{$ord1Id}/confirmar-pago", ['numero_recibo' => 'REC-PHPUNIT-O1'])
            ->assertStatus(200);

        Auth::forgetGuards();
        $ord2Id = (string) $this->withToken($tokEncargado)
            ->postJson('/api/ordenes-pago', [
                'id_expediente' => $expId,
                'etapa_orden' => 2,
                'modalidad_pago' => 'SEMESTRALIZADA',
            ])
            ->assertStatus(201)
            ->json('orden_pago.id_orden_pago');

        Auth::forgetGuards();
        $this->withToken($tokApoyo)
            ->postJson("/api/ordenes-pago/{$ord2Id}/confirmar-pago", ['numero_recibo' => 'REC-PHPUNIT-O2'])
            ->assertStatus(200);

        $exp = Expediente::findOrFail($expId)->fresh();
        $this->assertSame('APROBADO', $exp->estado);
        $this->assertNull($exp->id_usuario_cierre);
    }
}
