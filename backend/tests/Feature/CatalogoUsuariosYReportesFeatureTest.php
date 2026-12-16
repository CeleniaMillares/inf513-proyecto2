<?php

namespace Tests\Feature;

use App\Models\Carrera;
use App\Models\ConceptoPago;
use App\Models\Gestion;
use App\Models\Requisito;
use App\Models\Rol;
use App\Models\Usuario;
use App\Support\CatalogoCache;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CatalogoUsuariosYReportesFeatureTest extends TestCase
{
    use DatabaseTransactions;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        CatalogoCache::limpiarTodo();
        parent::tearDown();
    }

    private function loginBearer(string $ci, string $password = 'admin123', string $ip = '10.60.1.1'): string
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

    public function test_auth_me_logout_y_perfil_completo(): void
    {
        $token = $this->loginBearer('12345678', 'admin123', '10.60.1.2');

        $this->withToken($token)->getJson('/api/me')->assertStatus(200)->assertJsonPath('usuario.ci', '12345678');

        Auth::forgetGuards();
        $this->withToken($token)->getJson('/api/perfil')
            ->assertStatus(200)
            ->assertJsonPath('usuario.ci', '12345678');

        Auth::forgetGuards();
        $this->withToken($token)->putJson('/api/perfil', [
            'nombres' => 'Encargado Editado',
            'apellidos' => 'Admisiones FICH',
            'telefono' => '71122334',
        ])->assertStatus(200)->assertJsonPath('usuario.nombres', 'Encargado Editado');

        Auth::forgetGuards();
        $this->withToken($token)->putJson('/api/perfil/password', [
            'current_password' => 'incorrecta',
            'password' => 'nueva12345',
            'password_confirmation' => 'nueva12345',
        ])->assertStatus(422);

        Auth::forgetGuards();
        $this->withToken($token)->putJson('/api/perfil/password', [
            'current_password' => 'admin123',
            'password' => 'nueva12345',
            'password_confirmation' => 'nueva12345',
        ])->assertStatus(200);

        Storage::fake('public');
        Auth::forgetGuards();
        $this->withToken($token)->post('/api/perfil/foto', [
            'foto' => UploadedFile::fake()->image('avatar.png', 100, 100),
        ], ['Accept' => 'application/json'])->assertStatus(200);

        Auth::forgetGuards();
        $this->withToken($token)->postJson('/api/logout')->assertStatus(200);
        Auth::forgetGuards();
        $this->withToken($token)->getJson('/api/me')->assertStatus(401);
    }

    public function test_token_expira_tras_480_minutos(): void
    {
        $token = $this->loginBearer('12345678', 'admin123', '10.60.1.3');
        Carbon::setTestNow(now()->addMinutes(481));
        Auth::forgetGuards();

        $this->withToken($token)->getJson('/api/me')->assertStatus(401);
    }

    public function test_usuarios_roles_y_rbac_403(): void
    {
        $tokenEncargado = $this->loginBearer('12345678', 'admin123', '10.60.1.4');
        $tokenDecano = $this->loginBearer('10000001', 'admin123', '10.60.1.14');
        $tokenApoyo = $this->loginBearer('87654321', 'admin123', '10.60.1.5');

        Auth::forgetGuards();
        $this->withToken($tokenApoyo)->getJson('/api/usuarios')->assertStatus(403);
        Auth::forgetGuards();
        $this->withToken($tokenDecano)->getJson('/api/usuarios')->assertStatus(403);

        Auth::forgetGuards();
        $this->withToken($tokenEncargado)->getJson('/api/roles')->assertStatus(200)->assertJsonCount(4, 'roles');
        $this->withToken($tokenEncargado)->getJson('/api/usuarios')->assertStatus(200);

        $rolApoyo = Rol::where('nombre', 'Apoyo Técnico')->firstOrFail();

        $creado = $this->withToken($tokenEncargado)->postJson('/api/usuarios', [
            'id_rol' => $rolApoyo->id_rol,
            'nombres' => 'Usuario Prueba',
            'apellidos' => 'Temporal',
            'telefono' => '70099887',
            'ci' => '66554433',
            'email' => 'temporal.fich@gmail.com',
            'password' => 'ClaveSegura123',
        ]);
        $creado->assertStatus(201);
        $idUsuario = (string) $creado->json('usuario.id_usuario');

        $this->withToken($tokenEncargado)->putJson('/api/usuarios/'.$idUsuario, [
            'nombres' => 'Usuario Actualizado',
        ])->assertStatus(200)->assertJsonPath('usuario.nombres', 'Usuario Actualizado');

        $this->withToken($tokenEncargado)->deleteJson('/api/usuarios/'.$idUsuario)->assertStatus(200);
        $this->assertFalse((bool) Usuario::findOrFail($idUsuario)->activo);
    }

    public function test_carreras_gestiones_requisitos_y_conceptos_crud_y_validaciones(): void
    {
        $token = $this->loginBearer('12345678', 'admin123', '10.60.1.6');

        // Públicos y visitas
        $this->getJson('/api/catalogo/carreras')->assertStatus(200);
        $this->getJson('/api/catalogo/gestiones')->assertStatus(200);
        $this->getJson('/api/catalogo/requisitos')->assertStatus(200);
        $this->postJson('/api/visitas/registrar', ['pagina' => '/oferta', 'session_id' => 'test-ses-1'])->assertStatus(200);
        $this->getJson('/api/visitas/total?pagina=/oferta')->assertStatus(200);

        // Carrera CRUD + requisitos
        $this->withToken($token)->getJson('/api/carreras')->assertStatus(200);
        $this->withToken($token)->getJson('/api/admin/requisitos')->assertStatus(200);

        $carreraRes = $this->withToken($token)->postJson('/api/carreras', [
            'codigo' => '998',
            'plan' => '1',
            'nombre' => 'Ingeniería de Pruebas Automatizadas',
            'tipo' => 'SEMESTRAL',
            'activo' => true,
        ]);
        $carreraRes->assertStatus(201);
        $idCarrera = (string) $carreraRes->json('carrera.id_carrera');

        $this->withToken($token)->putJson('/api/carreras/'.$idCarrera, [
            'nombre' => 'Ingeniería de Pruebas Editada',
        ])->assertStatus(200);

        $reqRes = $this->withToken($token)->postJson('/api/admin/requisitos', [
            'nombre' => 'Requisito Automatizado Test',
            'obligatorio' => true,
        ]);
        $reqRes->assertStatus(201);
        $idReq = (string) $reqRes->json('requisito.id_requisito');

        $this->withToken($token)->putJson('/api/admin/requisitos/'.$idReq, [
            'obligatorio' => false,
        ])->assertStatus(200);

        $this->withToken($token)->putJson('/api/admin/carreras/'.$idCarrera.'/requisitos', [
            'requisitos' => [['id_requisito' => $idReq, 'obligatorio' => true, 'orden' => 1]],
        ])->assertStatus(200);

        $this->withToken($token)->getJson('/api/admin/carreras/'.$idCarrera.'/requisitos')->assertStatus(200);
        $this->getJson('/api/carreras/'.$idCarrera.'/requisitos')->assertStatus(200);
        $this->withToken($token)->deleteJson('/api/admin/requisitos/'.$idReq)->assertStatus(200);
        $this->withToken($token)->deleteJson('/api/carreras/'.$idCarrera)->assertStatus(200);

        // Gestiones CRUD + 2/YYYY ANUAL bloqueado + comando Artisan
        $this->withToken($token)->getJson('/api/gestiones')->assertStatus(200);
        $this->withToken($token)->getJson('/api/gestiones/vigente-calendario?fecha=2027-02-15')->assertStatus(200);

        $this->withToken($token)->postJson('/api/gestiones', [
            'nombre' => '2/2030',
            'tipo' => 'ANUAL',
            'fecha_inicio' => '2030-06-01',
            'fecha_fin' => '2030-08-31',
        ])->assertStatus(422);

        $gestionRes = $this->withToken($token)->postJson('/api/gestiones', [
            'nombre' => '2/2030',
            'tipo' => 'SEMESTRAL',
            'fecha_inicio' => '2030-06-01',
            'fecha_fin' => '2030-08-31',
            'activa' => true,
        ]);
        $gestionRes->assertStatus(201);
        $idGestion = (string) $gestionRes->json('gestion.id_gestion');

        $this->withToken($token)->putJson('/api/gestiones/'.$idGestion, [
            'es_vigente_manual' => true,
        ])->assertStatus(200);

        $this->withToken($token)->postJson('/api/gestiones/sincronizar-vigente', [
            'fecha' => '2027-07-15',
            'dry_run' => true,
        ])->assertStatus(200);

        $this->artisan('gestiones:sincronizar-vigente', ['--fecha' => '2027-07-15', '--dry-run' => true])
            ->assertExitCode(0);

        $this->withToken($token)->deleteJson('/api/gestiones/'.$idGestion)->assertStatus(200);

        // Conceptos de pago CRUD
        $this->withToken($token)->getJson('/api/conceptos-pago')->assertStatus(200);
        $conceptoRes = $this->withToken($token)->postJson('/api/conceptos-pago', [
            'nombre' => 'Concepto Prueba QA',
            'monto' => 125.50,
            'etapa' => 2,
            'modalidad' => 'SEMESTRALIZADA',
            'orden' => 99,
        ]);
        $conceptoRes->assertStatus(201);
        $idConcepto = (string) $conceptoRes->json('concepto_pago.id_concepto');

        $this->withToken($token)->putJson('/api/conceptos-pago/'.$idConcepto, [
            'nombre' => 'Concepto Prueba QA Editado',
            'monto' => 150.00,
        ])->assertStatus(200);

        $this->withToken($token)->deleteJson('/api/conceptos-pago/'.$idConcepto)->assertStatus(200);
    }

    public function test_dashboard_reportes_auditoria_busqueda_y_seguridad_endpoints(): void
    {
        $tokenDecano = $this->loginBearer('10000001', 'admin123', '10.60.1.7');
        $carrera = Carrera::where('activo', true)->firstOrFail();
        $gestion = Gestion::where('activa', true)->firstOrFail();

        $this->withToken($tokenDecano)->getJson('/api/dashboard')->assertStatus(200);
        $this->withToken($tokenDecano)->getJson('/api/dashboard?id_gestion=TODAS&id_carrera='.$carrera->id_carrera)->assertStatus(200);
        $this->withToken($tokenDecano)->getJson('/api/dashboard?id_gestion='.$gestion->id_gestion)->assertStatus(200);

        $this->withToken($tokenDecano)->getJson('/api/reportes/operativos')->assertStatus(200);
        $this->withToken($tokenDecano)->getJson('/api/reportes/financieros')->assertStatus(200);
        $this->withToken($tokenDecano)->getJson('/api/reportes/accesos')->assertStatus(200);

        $opPdf = $this->withToken($tokenDecano)->get('/api/reportes/operativos/pdf');
        $opPdf->assertStatus(200);
        $this->assertStringStartsWith('%PDF-', (string) $opPdf->getContent());

        $finPdf = $this->withToken($tokenDecano)->get('/api/reportes/financieros/pdf');
        $finPdf->assertStatus(200);
        $this->assertStringStartsWith('%PDF-', (string) $finPdf->getContent());

        $this->withToken($tokenDecano)->get('/api/reportes/operativos/excel')->assertStatus(200);
        $this->withToken($tokenDecano)->get('/api/reportes/financieros/excel')->assertStatus(200);
        $this->withToken($tokenDecano)->get('/api/reportes/expedientes/excel')->assertStatus(200);

        $this->withToken($tokenDecano)->getJson('/api/admin/auditoria')->assertStatus(200);
        $audPdf = $this->withToken($tokenDecano)->get('/api/auditoria/pdf?accion=QA_FILTRO_RAPIDO');
        $audPdf->assertStatus(200);
        $this->assertStringStartsWith('%PDF-', (string) $audPdf->getContent());

        $tokenEncargado = $this->loginBearer('12345678', 'admin123', '10.60.1.8');
        Auth::forgetGuards();
        $this->withToken($tokenEncargado)->getJson('/api/buscar?q=EXP-2027')->assertStatus(200);
        $this->withToken($tokenEncargado)->getJson('/api/alertas')->assertStatus(200);

        // Seguridad 404 y CORS
        $this->withToken($tokenEncargado)->getJson('/api/expedientes/no-es-uuid')->assertStatus(404);
        $this->options('/api/login', [], [
            'Origin' => 'http://127.0.0.1:5173',
            'Access-Control-Request-Method' => 'POST',
        ])->assertStatus(204);
    }
}
