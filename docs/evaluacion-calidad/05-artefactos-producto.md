# 05. Inventario de Artefactos del Producto

**Proyecto:** Sistema Web de Admisión y Registro Universitario — FICH-UAGRM (INF513)  
**Fecha de corte:** 2026-12-16  
**Rama / Commit base:** `main` (`a9db716` + cambios locales verificados)

---

## 1. Tabla maestra de artefactos evaluados

| Artefacto | Ubicación | Versión / Fecha / Volumen | Estado |
| :--- | :--- | :--- | :--- |
| **Controladores Backend** | `backend/app/Http/Controllers/` | `22` archivos PHP (Laravel `^12.0`, PHP `8.2.12`) | **Evaluado (`php -l` y humo PASS)** |
| **Modelos Eloquent (UUID)** | `backend/app/Models/` | `20` modelos con UUID v7/string | **Evaluado en humo** |
| **Middlewares HTTP y Seguridad** | `backend/app/Http/Middleware/` | `3` middlewares (`ContadorVisitasMiddleware`, `PermisoMiddleware`, `SecurityHeadersMiddleware`) | **Evaluado en humo y `curl`** |
| **Clases de Soporte y Negocio** | `backend/app/Support/` | `13` clases (`CalendarioGestion`, `PagosSecuenciales`, `CodigoGenerador`, `RequisitosSnapshot`, `CatalogoCache`, `ArchivoFisicoSugerencia`, etc.) | **Evaluado en humo** |
| **Comandos Artisan** | `backend/app/Console/Commands/SincronizarGestionVigente.php` | `1` comando (`gestiones:sincronizar-vigente`) | **Implementado / Evaluado vía calendario** |
| **Enrutamiento API REST** | `backend/routes/api.php` | `193` líneas / `111` definiciones `Route::` (`2026-12-16`) | **Evaluado (sin rutas fantasma ni `/ficha-pdf`)** |
| **Páginas Frontend SPA** | `frontend/src/pages/` | `17` vistas JSX (`12` admin, `1` auth, `4` public) | **Evaluado (`oxlint` 0 errores + `vite build`)** |
| **Componentes Frontend** | `frontend/src/components/` | `12` componentes reutilizables (`FichaPostulanteForm`, `OrdenPagoTicket`, `AdminLayout`, `BotonVolver`, `BuscadorGlobal`, `ThemeSwitcher`, etc.) | **Evaluado (`oxlint` + `vite build`)** |
| **Capa de Servicios HTTP** | `frontend/src/services/` | `15` módulos Axios (`api.js` centraliza `VITE_API_URL`) | **Evaluado (`vite build`, 0 URLs hardcodeadas)** |
| **Migraciones de Base de Datos** | `backend/database/migrations/` | `23` migraciones PostgreSQL (UUID, sin migraciones nuevas añadidas) | **Verificado con `migrate:fresh --seed`** |
| **Seeders Oficiales y Demo** | `backend/database/seeders/` | `8` archivos (`RolesSeeder`, `PermisosSeeder`, `UsuariosSeeder`, `ConceptoPagoSeeder`, `FichRealDataSeeder`, `DemoExpedientesSeeder`, `CatalogoCompletoSeeder`, `DatabaseSeeder`) | **Verificado (`exit 0`, 4 usuarios, 8 exp. demo)** |
| **Plantillas PDF Blade** | `backend/resources/views/pdf/` | Comprobante QR, boleta `orden_pago.blade.php` (Etapa 1/2), etiqueta archivo, reportes y auditoría (`ficha_uagrm.blade.php` retirado) | **Verificado (`6/6` PDFs válidos `%PDF-`)** |
| **Build de Producción Frontend** | `frontend/dist/` | Vite `8.3.8` (`735` módulos, `2026-12-16`) | **Compilado (`4.59 s`, `exit 0`)** |
| **Configuración de Producción** | `backend/.env.production.example` | `APP_ENV=production`, `APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`, `SANCTUM_EXPIRATION=480` | **Presente y verificado** |
| **Configuración Local** | `backend/.env` | `APP_ENV=local`, `APP_DEBUG=true`, `SANCTUM_EXPIRATION=480` | **Verificado (intencional para desarrollo)** |
| **Documentación Base del Proyecto** | `README.md`, `docs/01-constitucion.md` .. `docs/05-requisitos.md`, `docs/estados.md`, `docs/02-matriz-rbac.md` | `2026` (`README.md` 46 líneas) | **Revisado** *(ver notas de desactualización abajo)* |
| **Documentación de Auditoría y Decisiones** | `docs/ARBOL-DECISIONES.md`, `docs/auditoria_implementacion.md`, `docs/correcciones.md`, `docs/decisiones_correccion.md` | `601` líneas en `ARBOL-DECISIONES.md` (`2026-12-16`) | **Vigente y trazado al código (`archivo:línea`)** |
| **Suite de Evaluación de Calidad** | `docs/evaluacion-calidad/` | `8` documentos (`01` a `08`, `2026-12-16`) | **Generado bajo ISO/IEC 25010:2023 e ISO/IEC 25040** |
| **Pruebas Permanentes PHPUnit** | `backend/tests/` | `3` archivos scaffold (`TestCase.php`, `Feature/ExampleTest.php`, `Unit/ExampleTest.php`) | **Scaffold base (suite de dominio pendiente)** |
| **Scripts de Verificación Transaccional** | Carpeta de sesión `scratch/` (`smoke_test_global.php`, `verify_fixes_27_84.php`) | Ejecución `2026-12-16` (`task-6358`, `task-6426`) | **Ejecutado fuera del repo (`89+7 PASS`, rollback limpio)** |

---

## 2. Observaciones de consistencia documental detectadas

Al contrastar la documentación heredada contra el código fuente vigente (`a9db716` + correcciones) se observaron 3 diferencias menores que deben mantenerse presentes durante la defensa o actualizarse en una limpieza documental posterior:

1. **Autenticación en `README.md:10`:** El texto menciona "autenticación JWT", mientras que el sistema real implementa **Laravel Sanctum `^4.5` con tokens Bearer opacos** (`SANCTUM_EXPIRATION=480` min), sin JWT ni cookies stateful.
2. **Descarga de Ficha PDF en `README.md:19`:** El texto aún menciona "descarga de Ficha UAGRM en PDF", funcionalidad que fue retirada por decisión de negocio (`GET /api/expedientes/{id}/ficha-pdf` y `/api/preregistro/{codigo}/ficha-pdf` devuelven HTTP `404` en la prueba `4.8` y `ficha_uagrm.blade.php` fue eliminado).
3. **Roles en `docs/04-casos-de-uso.md` y `docs/05-requisitos.md` (`RN-05`):** Los documentos iniciales mencionan 5 roles (`Administrador`, `Encargado`, `Secretaria`, `Auxiliar`, `Postulante`), mientras que la implementación vigente consolidó **4 roles internos fijos** (`Decano`, `Vicedecano`, `Encargado`, `Apoyo Técnico`) más `Postulante` externo sin login, tal como ya refleja [`docs/ARBOL-DECISIONES.md`](../ARBOL-DECISIONES.md).
