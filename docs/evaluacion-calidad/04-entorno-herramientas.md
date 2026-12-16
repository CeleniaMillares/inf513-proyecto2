# 04. Entorno de Evaluación y Herramientas

**Proyecto:** Sistema Web de Admisión y Registro Universitario — FICH-UAGRM (INF513)  
**Fecha:** 2026-12-16

---

## 1. Entorno de ejecución verificado

| Componente | Especificación verificada | Observaciones |
| :--- | :--- | :--- |
| **Sistema Operativo** | Windows (PowerShell 5.1) | Entorno local de desarrollo y evaluación. |
| **Runtime Backend** | PHP `8.2.12`, Composer + Laravel `^12.0`, Sanctum `^4.5` | Servidor local ejecutado en `http://127.0.0.1:8001` (pruebas `curl` en `127.0.0.1:8099`). |
| **Base de Datos** | PostgreSQL (`127.0.0.1:5432`, BD `admision_fich_local`) | Poblada mediante `php backend/artisan migrate:fresh --seed` con 6 seeders activos. |
| **Runtime Frontend** | Node `v22.17.0`, Vite `8.3.8` (`^8.3.6`), React `^19.3.1`, Tailwind CSS `^4.3.5` | Dev server en `http://127.0.0.1:5173`; build de producción en `frontend/dist/`. |
| **Configuración local vs prod** | `backend/.env` (`APP_ENV=local`, `APP_DEBUG=true`, `SANCTUM_EXPIRATION=480`) | Plantilla productiva validada en `backend/.env.production.example` (`APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`). |

---

## 2. Catálogo de herramientas por categoría

### 2.1. Resumen comparativo

| Categoría | Herramienta | Propósito | Estado en el proyecto | Evidencia real |
| :--- | :--- | :--- | :--- | :--- |
| **Análisis estático (JS/React)** | `oxlint` (`^1.90.0`) | Detección rápida de errores y anti-patrones en React/JS | **Instalada y aplicada** | `frontend/package.json:9,25`; `npm.cmd run lint` ejecutado: `0 errors`, `34 warnings`, `55 files`, `104 rules`, `3.0s`. |
| **Análisis estático (PHP)** | `php -l` (PHP CLI `8.2.12`) | Verificación sintáctica de archivos PHP | **Instalada y aplicada** | Ejecutado sobre controladores editados (`GestionController.php`, `PagoController.php`): `No syntax errors detected`. |
| **Análisis estático (PHP estilo)** | `laravel/pint` (`^1.24`) | Formateo PSR-12 / Laravel preset | **Instalada / No aplicada en evaluación** | Declarada en `backend/composer.json:20`. |
| **Análisis estático (PHP tipos)** | PHPStan / Larastan | Análisis estático de tipos y detección de bugs ocultos | **Recomendada (No instalada)** | No figura en `backend/composer.json`. |
| **Calidad integral / Deuda** | SonarQube / SonarCloud | Métricas de complejidad ciclomática, duplicación y *code smells* | **Recomendada (No instalada)** | Pendiente de configuración en CI/CD. |
| **Pruebas automatizadas (Backend)** | `phpunit/phpunit` (`^11.5.50`) | Pruebas unitarias y de integración permanentes | **Instalada (solo scaffold)** | Declarada en `backend/composer.json:24`; `backend/tests/` solo contiene `TestCase.php`, `Feature/ExampleTest.php` y `Unit/ExampleTest.php`. |
| **Pruebas automatizadas (E2E/API)** | Scripts PHP HTTP Kernel + `DB::rollBack()` | Pruebas de humo integrales (`90` escenarios) con reversión limpia | **Aplicada** | Corrida global `89 PASS / 1 FAIL` + corrida post-corrección `7/7 PASS` (`ROLLBACK_MATCH=TRUE`). Scripts almacenados en carpeta `scratch/` fuera del repo. |
| **Pruebas automatizadas (Frontend)** | Vitest / React Testing Library | Pruebas unitarias y de componentes React | **Recomendada (No instalada)** | No figura en `frontend/package.json`. |
| **Pruebas de rendimiento** | k6 / Apache Bench (`ab`) / Apache JMeter | Medición de `p95`, throughput y concurrencia | **Recomendada (No aplicada)** | Sin evidencia de ejecución; métricas de carga marcadas como **Pendiente** en `02-umbrales.md`. |
| **Pruebas de seguridad (Manual + HTTP)** | Auditoría de 12 chequeos + `curl.exe` | Verificación de hashes, RBAC, disco privado, CORS, cabeceras y `.env` | **Aplicada** | Verificadas cabeceras `SecurityHeadersMiddleware`, CORS `204`, `0` fugas `?token=` y `/storage/`, rate limit `429`. |
| **Pruebas de seguridad (DAST)** | OWASP ZAP | Escaneo dinámico automatizado (XSS, CSRF, inyección, fuzzing) | **Recomendada (No aplicada)** | Pendiente antes de salida a producción. |
| **Monitoreo y Logs** | `backend/storage/logs/laravel.log`, tabla `auditoria`, `laravel/pail` (`^1.2.2`) | Trazabilidad de excepciones PHP y acciones sensibles de usuario | **Instalada y operativa** | `laravel.log` presente (`~1.94 MB`); tabla `auditoria` validada en pruebas de humo (`1.2`, `2.3`, `4.6`, `8.8`, `9.5`); `laravel/pail` en `composer.json:19`. |
| **Revisión de código y build** | Git (`git diff`), `vite build`, `Select-String` | Inspección de cambios, detección de `TODO/FIXME` y empaquetado SPA | **Aplicada** | `git diff` verificado; `0` marcadores `TODO/FIXME`; `vite build` (`735` módulos, `4.59 s`, `exit 0`). |

---

## 3. Detalle operativo de herramientas aplicadas en esta evaluación

1. **Verificación sintáctica y linter (`php -l`, `oxlint`):**
   * En Windows PowerShell con política restrictiva de scripts `.ps1`, la ejecución de scripts npm se realiza mediante `npm.cmd run lint` y `npm.cmd run build`.
   * `oxlint` reportó `0 errores` y `34 advertencias` (principalmente `react(only-export-components)` por exportar constantes junto a componentes en `FichaPostulanteForm.jsx`, `AuthContext.jsx`, `ThemeContext.jsx`, `Sidebar.jsx`, y `react(purity)` / `react(set-state-in-effect)` en `OrdenPagoTicket.jsx` y `OrdenesPago.jsx`).
2. **Pruebas transaccionales HTTP Kernel (`DB::rollBack()`):**
   * Al invocar `Illuminate\Contracts\Http\Kernel::handle()` dentro de una transacción PostgreSQL única (`DB::beginTransaction()` ... `DB::rollBack()`), se ejercitaron rutas reales, middlewares (`PermisoMiddleware`, `SecurityHeadersMiddleware`, `throttle`), controladores, modelos, PDFs (`DomPDF`) y auditoría sin ensuciar la base de datos.
3. **Verificación en servidor HTTP real (`php -S` + `curl.exe`):**
   * Necesaria para confirmar cabeceras de servidor HTTP (`10.1`) y negociación preflight CORS (`OPTIONS /api/login` → `204`, `10.4`), ya que `Kernel::handle()` no pasa por el SAPI/servidor web completo.

---

## 4. Brechas de herramientas recomendadas para etapa productiva

1. Incorporar pruebas permanentes en `backend/tests/Feature/` usando `RefreshDatabase` (o transacciones PostgreSQL) migrando progresivamente los 90 escenarios de humo a PHPUnit (`php artisan test`).
2. Configurar **PHPStan/Larastan** (nivel 5+) en backend y **Vitest** en frontend para regresión continua.
3. Ejecutar al menos un perfil de carga con **k6** (50–100 usuarios virtuales simultáneos sobre `/api/preregistro`, `/api/login` y `/api/expedientes`) y un escaneo pasivo/activo con **OWASP ZAP** sobre entorno staging con `APP_DEBUG=false`.
