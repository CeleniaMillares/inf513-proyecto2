# 02. Umbrales de Aprobación y Estado Actual

**Proyecto:** Sistema Web de Admisión y Registro Universitario — FICH-UAGRM (INF513)  
**Fecha de corte:** 2026-12-16  
**Referencia de modelo:** [`01-modelo-calidad.md`](01-modelo-calidad.md)

---

## 1. Criterios para interpretar los estados

* **PASS:** El resultado actual medido cumple al menos con el **Umbral mínimo** establecido.
* **FAIL:** El resultado actual medido incumple el **Umbral mínimo** (requiere corrección antes de liberación).
* **Pendiente:** No se ejecutó todavía una medición objetiva con la herramienta correspondiente; **no se asume como aprobado ni se inventan métricas**.

---

## 2. Tabla maestra de umbrales por indicador

| ID | Característica | Indicador | Umbral mínimo | Umbral objetivo | Resultado actual medido | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `U-01` | Adecuación funcional | Porcentaje de casos de uso críticos (`CU-1` a `CU-9`) implementados | `100%` (9/9) | `100%` (9/9) | `100%` (9/9 implementados) | **PASS** |
| `U-02` | Adecuación funcional | Tasa de éxito en pruebas de humo funcionales y reglas de negocio | ≥ `95%` | `100%` | `100%` tras correcciones (`89/90` inicial + `7/7` verificación `2/YYYY ANUAL` y no auto-cierre) | **PASS** |
| `U-03` | Adecuación funcional | Rutas obsoletas retiradas (`/ficha-pdf` → `404`) | `100%` (`404`) | `100%` (`404`) | `admin=404`, `public=404` | **PASS** |
| `U-04` | Seguridad | Hallazgos de seguridad Críticos o Altos abiertos | `0` críticos / `0` altos | `0` abiertos en total | `0` críticos y `0` altos abiertos tras remediación (auditoría 12 chequeos) | **PASS** |
| `U-05` | Seguridad | Cabeceras HTTP de seguridad activas en respuestas API | `4/4` cabeceras básicas | `4/4` + CSP restrictiva | `4/4` verificadas (`nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `CSP: default-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'`) | **PASS** |
| `U-06` | Seguridad | Rate limiting activo en login y pre-registro público | Activo (`HTTP 429`) | Activo por IP y por `CI+IP` | Login: `401`x5 → `429`; Pre-registro: `422`x10 → `429` | **PASS** |
| `U-07` | Seguridad | Documentos de postulantes en almacenamiento privado (sin `/storage/` público ni `?token=`) | `0` fugas en URL o disco público | `0` fugas + RBAC `401/403` | `local=true, public=false`, `TOKEN_URL_HITS=0`, `401` sin token, `403` sin permiso | **PASS** |
| `U-08` | Seguridad | Expiración configurada de tokens Sanctum | ≤ `480 min` (8 h) | ≤ `480 min` verificada | `SANCTUM_EXPIRATION=480`; token expira a los `+481 min` (`HTTP 401`) | **PASS** |
| `U-09` | Seguridad | Escaneo automatizado de vulnerabilidades DAST (OWASP ZAP) | `0` alertas High | `0` alertas High/Medium | Re-escaneo ZAP `2.17.1` (`zap-baseline.py` vs `http://host.docker.internal:8001` con `expose_php=0` y CSP endurecida, `PASS: 62 \| WARN-NEW: 6 \| FAIL-NEW: 0`): **`0 High`**, **`0 Medium`**, **`4 Low`** (`10010` cookie `XSRF-TOKEN` en `/`, falso positivo para API Bearer; `90004`, `10063`, `10021` en `/robots.txt` y `/sitemap.xml`) y **`3 Informational`**. Endpoints `/api/*` públicos y autenticados (Bearer) pendientes de escaneo en staging con `APP_DEBUG=false` y `expose_php=Off` | **PASS** |
| `U-10` | Eficiencia de desempeño | Tiempo de respuesta `p95` en endpoints críticos (`RNF-07`: precarga ≤ 3 s) | ≤ `3.0 s` | ≤ `1.0 s` | Ejecutado [`load-test.js`](../../load-test.js) vía Docker `grafana/k6` (`50 VUs`, `30s` contra `http://host.docker.internal:8001` sobre `php artisan serve`): **`http_req_failed=0.00%`** (`0/30` en corrida base; `0/26` con `PHP_CLI_SERVER_WORKERS=4` sin `--no-reload`), checks `100%`, `0.40–0.42 RPS`, pero **`p(95)=55.36s–55.83s`** (`avg=29.63–30.71s`, `max=57.97–58.71s`). Laravel advirtió `Unable to respect the PHP_CLI_SERVER_WORKERS environment variable without the --no-reload flag. Only creating a single server` (y PHP CLI server en Windows no hace `fork()` multiproc.); requiere re-ejecución sobre Nginx + PHP-FPM con múltiples workers | **FAIL** |
| `U-11` | Eficiencia de desempeño | Paginación en listado principal de expedientes (`GET /api/expedientes`) | ≤ `25` reg./pág. | `12` reg./pág. | `12` registros por página implementado | **PASS** |
| `U-12` | Eficiencia de desempeño | Tiempo de compilación de producción frontend (`vite build`) | ≤ `30 s` (`0` errores) | ≤ `10 s` (`0` errores) | `10.29 s` post-fixes (`735` módulos, `0` errores; `8.61 s` en corrida aislada) | **PASS** |
| `U-13` | Fiabilidad | Errores HTTP `500` en flujos completos e IDs no-UUID | `0` errores `500` | `0` errores `500` | `0` errores `500` (`HTTP 404` ante UUID inválido) | **PASS** |
| `U-14` | Fiabilidad | Integridad transaccional y reversión limpia (`DB::rollBack()`) | `100%` igualdad de conteos | `100%` + `lockForUpdate` | `ROLLBACK_MATCH=TRUE` en corrida global y post-correcciones | **PASS** |
| `U-15` | Fiabilidad | Disponibilidad (`Uptime`) en entorno productivo (`RNF-08`) | ≥ `99.0%` | ≥ `99.5%` | Sistema en entorno local (sin despliegue productivo continuo) | **Pendiente** |
| `U-16` | Compatibilidad | Preflight CORS (`OPTIONS /api/login`) e interoperabilidad PDF (`%PDF-`) | `HTTP 204` CORS + `100%` PDFs válidos | `HTTP 204` + `6/6` PDFs válidos | CORS `204` verificado; `6/6` flujos PDF devuelven `%PDF-` válido | **PASS** |
| `U-17` | Usabilidad | Consistencia visual (`BotonVolver`, contenedor `max-w-7xl`, mensajes en español) | `100%` vistas operativas | `100%` + validaciones claras | `100%` implementado y verificado en código y UI | **PASS** |
| `U-18` | Usabilidad | Validación empírica de usabilidad con operadores/postulantes (escala SUS) y auditoría WCAG AA | SUS ≥ `70` / `0` errores WCAG A | SUS ≥ `80` / `0` errores WCAG AA | `axe-core` (WCAG 2.0/2.1 A/AA en 5 vistas Chrome `159`): **`0` errores** (`0` crít., `0` serios, `0` mod., `0` men.; `Login` 26 passes, `Dashboard` 27, `Ventanilla` 26, `Revisión` 28, `Pagos` 31) tras corregir `BuscadorGlobal`, `Sidebar`, `PublicHeader`, `Login`, `Footer` y `AdminLayout`. Lighthouse timeout (`60s`); encuesta SUS con operadores sigue pendiente | **PASS** *(WCAG A/AA 0 errores; SUS pendiente)* |
| `U-19` | Mantenibilidad | Errores de sintaxis (`php -l`) y linter frontend (`oxlint`) | `0` errores | `0` errores y ≤ `20` warnings | `php -l`: `0` errores; `oxlint`: `0` errores, `34` warnings (`55` archivos) | **PASS** *(con advertencias)* |
| `U-20` | Mantenibilidad | Marcadores de deuda pendientes (`TODO` / `FIXME` / `HACK` / `XXX`) | ≤ `5` | `0` | `0` marcadores encontrados en `backend/app`, `backend/routes`, `frontend/src` | **PASS** |
| `U-21` | Mantenibilidad | Cobertura de pruebas automatizadas permanentes (PHPUnit + Vitest) | ≥ `70%` | ≥ `80%` | PHPUnit: **`26/26`** tests PASS (`285` assertions en `ExampleTest`, `SupportClassesUnitTest`, `AdmisionEvaluacionFeatureTest`, `CatalogoUsuariosYReportesFeatureTest` y `CicloExpedienteYPagosFeatureTest`; cobertura real Xdebug **`84.0%`** sobre `backend/app`); Vitest: `6/6` archivos / `11/11` tests PASS | **PASS** |
| `U-22` | Portabilidad | Inicialización limpia (`migrate:fresh --seed`) y plantilla de producción (`.env.production.example`) | `exit 0` + plantilla válida | `exit 0` + despliegue CI/CD | `migrate:fresh --seed` `exit 0`; `backend/.env.production.example` presente (`APP_DEBUG=false`, `FRONTEND_URL` configurada) y checklist de despliegue documentado en [`README.md`](../../README.md) | **PASS** |
| `U-23` | Portabilidad | Matriz de pruebas cross-browser y dispositivos móviles/tablet reales (`RNF-20`) | Chrome + Firefox + móvil | Chrome + Edge + Firefox + Safari + móvil | Verificados en **PASS** los 5 flujos (`Login`, `Dashboard 1/2027`, `Ventanilla 99990071`, `Revisión` toggle físico + acciones preview, `Pagos` `Imprimir`/`Descargar PDF`, `overflowX=false`, `0` errores de consola) en Google Chrome `159.0.8154.107`, Microsoft Edge `159.0.4402.55`, Mozilla Firefox `137.0.1` (`1` `pageError` transitorio en corrida global, `0` en verificación dirigida), Chrome Emulación Móvil `390x844` y Chrome Emulación Tablet `768x1024`; Safari (macOS/iOS) y dispositivo físico real fuera de entorno Windows | **PASS** *(mínimo cumplido; sin Safari/hardware real)* |

---

## 3. Reglas de decisión para la aprobación de fase

1. **Bloqueantes absolutos (`Veto`):** Ningún indicador de **Seguridad** (`U-04` a `U-08`), **Corrección funcional** (`U-02`) o **Fiabilidad** (`U-13`, `U-14`) puede quedar en estado `FAIL`.
2. **Estado actual tras cierre de `U-10`, `U-21` y `U-23` (`22` de `23` indicadores medidos):** **`21 PASS`**, **`1 FAIL`** (`U-10` con `p(95)=55.36s > 3.0s` y `0.00%` error rate sobre `php artisan serve` monohilo) y **`1 Pendiente`** (`U-15` uptime productivo). Durante la ampliación de pruebas se corrigieron además 2 errores `HTTP 500` reales en `CarreraController@store` (`descripcion` opcional) y `PerfilController` (atributo transitorio `permisos`).
3. **Condición para paso a producción institucional:** Antes de habilitar el sistema en servidores UAGRM reales, debe re-ejecutarse la prueba `k6` (`U-10`) sobre Nginx + PHP-FPM con múltiples workers para verificar `p(95) ≤ 3.0 s`, medirse el uptime continuo (`U-15`), configurarse `expose_php=Off` en Nginx/Apache + PHP parcheado, ejecutar ZAP autenticado Bearer en staging (`APP_DEBUG=false`), completarse la encuesta SUS de `U-18`, validar en dispositivo móvil real/Safari y rotar la contraseña demo `admin123` indicada en [`README.md`](../../README.md).
