# 01. Modelo de Calidad — ISO/IEC 25010:2023

**Proyecto:** Sistema Web de Admisión y Registro Universitario — FICH-UAGRM (INF513)  
**Fecha:** 2026-12-16  
**Versión de referencia:** Rama `main` (commit base `a9db716` + correcciones de validación `2/YYYY ANUAL` y cierre explícito en `SeguimientoController`)  
**Norma aplicada:** ISO/IEC 25010:2023 (*Product Quality Model*)

---

## 1. Propósito del modelo

Adaptar las características y subcaracterísticas de calidad de producto definidas en **ISO/IEC 25010:2023** al contexto operativo del sistema de Admisión y Registro de la Facultad Integral del Chaco (FICH - UAGRM), estableciendo indicadores medibles y fuentes de verificación reales (pruebas de humo transaccionales, análisis estático, auditoría de seguridad y compilación de producción).

> **Nota sobre ISO/IEC 25010:2023 (*Safety* / Seguridad operativa):** La edición 2023 incorpora *Safety* (protección frente a daños físicos, económicos o ambientales graves) y actualiza las denominaciones de *Usabilidad* → *Capacidad de interacción (Interaction capability)* y *Portabilidad* → *Flexibilidad (Flexibility)*. Dado que este sistema es administrativo universitario y **no** procesa pagos bancarios reales ni controla hardware físico, *Safety* se aborda de forma acotada dentro de **Seguridad** y **Fiabilidad** mediante salvaguardas contra acciones irreversibles erróneas (bloqueo HTTP `423` de expedientes `LISTO_REGISTRO`, prohibición de anular órdenes `PAGADA`, y exigencia explícita de las 6 condiciones del semáforo para cerrar). Para mantener compatibilidad con la estructura requerida en el proyecto, se utilizan los nombres clásicos junto con su equivalencia 2023 entre paréntesis.

---

## 2. Características, subcaracterísticas e indicadores

### 2.1. Adecuación Funcional (*Functional Suitability*)

| Subcaracterística | Justificación en el proyecto | Indicadores medibles | Fuente de medición |
| :--- | :--- | :--- | :--- |
| **Completitud funcional** | Debe cubrir íntegramente los Casos de Uso oficiales `CU-1` a `CU-9` (`RF01`–`RF31`) sin inventar módulos ajenos ni omitir reglas de admisión FICH. | • Cobertura de CU-1 a CU-9 implementados = `100%` (9/9).<br>• Tasa de aprobación en flujo crítico (`Pre-Registro` → `Ventanilla` → `Revisión` → `Pagos` → `Archivo` → `Cierre`) = `100%`. | Pruebas de humo globales (Bloques 2–9) y matriz `06-matriz-trazabilidad.md`. |
| **Corrección funcional** | Reglas críticas como compatibilidad `SEMESTRAL`/`ANUAL`, modalidad de pago fija por carrera, secuencia Orden 1 → Orden 2, semáforo de 6 condiciones y códigos `PRE-AAAA-XXXX` / `EXP-AAAA-XXXX` no admiten desviaciones. | • Tasa de éxito en pruebas de reglas de negocio (`90/90` escenarios tras correcciones) = `100%`.<br>• `0` discrepancias en cálculo de montos (`300`, `270`, `700`, `310` Bs) y correlativos. | Pruebas de humo globales (`89 PASS` + `7 PASS` post-corrección `C1.1–C1.4`, `C2.1–C2.3`), `docs/ARBOL-DECISIONES.md`. |
| **Pertinencia funcional** | La Ficha Oficial UAGRM en 6 secciones, el semáforo de seguimiento y la boleta de pago Etapa 1 / Etapa 2 facilitan la operación real en ventanilla sin pasos redundantes. | • Eliminación de rutas obsoletas (`/ficha-pdf` → HTTP `404`) y unificación de `Conceptos de Pago` en `OrdenesPago.jsx`.<br>• Tasa de adopción / satisfacción operativa con usuarios reales = **Pendiente de medición**. | Pruebas de humo (`4.8`), revisión de UI, encuesta futura a operadores. |

---

### 2.2. Eficiencia de Desempeño (*Performance Efficiency*)

| Subcaracterística | Justificación en el proyecto | Indicadores medibles | Fuente de medición |
| :--- | :--- | :--- | :--- |
| **Comportamiento temporal** | `RNF-07` exige precarga en Ventanilla Rápida ≤ `3 s`; las consultas públicas, login y emisión de boletas PDF deben responder con agilidad en horarios pico de inscripción. | • Tiempo de respuesta en endpoints críticos (`login`, búsqueda por C.I., consulta pública) < `3 s` (`p95`).<br>• Paginación servidor en `GET /api/expedientes` = `12 registros/página`.<br>• Tiempo de build Vite (`735` módulos) < `10 s`. | `Vite build` observado (`4.59 s`), inspección de código (`ExpedienteController@index`). Latencia `p95` bajo carga = **Pendiente de medición** (k6 / JMeter / ab). |
| **Utilización de recursos** | El sistema cachea catálogos (`CatalogoCache`) y pagina listados para evitar sobrecarga de PostgreSQL y memoria PHP en generación de PDFs (`DomPDF`). | • Uso de paginación y caché de catálogos habilitado = `100%`.<br>• Consumo de CPU/RAM por petición en servidor bajo concurrencia = **Pendiente de medición**. | Revisión de código (`CatalogoCache.php`, `ExpedienteController.php`) y monitoreo futuro. |
| **Capacidad** | Durante periodos de inscripción semestral y anual (`1/YYYY`, `2/YYYY`), múltiples operadores de ventanilla y postulantes web operan simultáneamente. | • Usuarios concurrentes soportados sin degradación (> 50 VUs) = **Pendiente de medición**.<br>• Control de concurrencia en correlativos `PRE`/`EXP`/`ORD` con `lockForUpdate()` = `100%` implementado. | Pruebas de carga pendientes; inspección de código (`CodigoGenerador.php`, `PagoController.php`). |

---

### 2.3. Compatibilidad (*Compatibility*)

| Subcaracterística | Justificación en el proyecto | Indicadores medibles | Fuente de medición |
| :--- | :--- | :--- | :--- |
| **Coexistencia** | El frontend SPA (`127.0.0.1:5173`) y la API Laravel (`127.0.0.1:8001`) coexisten con PostgreSQL (`127.0.0.1:5432`) mediante contratos REST JSON estrictos y cabeceras CORS explícitas. | • Preflight `OPTIONS /api/login` con `Origin: http://127.0.0.1:5173` → HTTP `204` y `Access-Control-Allow-Origin` exacto = `100%`. | Prueba en vivo `curl` (`10.4` de pruebas de humo). |
| **Interoperabilidad** | El sistema exporta boletas/reportes en PDF estándar (`%PDF-`, DomPDF), planillas Excel (`Maatwebsite Excel`) y códigos QR en comprobantes, además de intercambiar fechas ISO y JSON UTF-8. | • Validez de firma `%PDF-` en comprobante público, boletas Etapa 1/2, etiqueta de archivo, reportes y auditoría = `100%` (`6/6` endpoints PDF probados). | Pruebas de humo (`3.10`, `6.11`, `6.12`, `7.5`, `9.4`, `9.6`). |

---

### 2.4. Usabilidad (*Capacidad de Interacción / Interaction Capability*)

| Subcaracterística | Justificación en el proyecto | Indicadores medibles | Fuente de medición |
| :--- | :--- | :--- | :--- |
| **Reconocibilidad de idoneidad / Operabilidad** | El flujo de 6 pestañas en la Ficha UAGRM, la separación de documentos (`Pendientes` vs `Aprobados`), los KPIs clicables y el `BotonVolver` consistente reducen errores en ventanilla. | • Presencia de mensajes de validación en español en backend y frontend = `100%`.<br>• Presencia de `BotonVolver.jsx` y contenedor estándar `max-w-7xl` en vistas operativas = `100%`.<br>• Puntaje SUS / tasa de éxito de tareas con usuarios reales = **Pendiente de medición**. | Revisión de componentes (`FichaPostulanteForm.jsx`, `BotonVolver.jsx`, `AdminLayout.jsx`), pruebas de humo (`2.2`, `C1.1`, `C2.2`). |
| **Protección contra errores de usuario** | Se previenen errores operativos típicos: validar documento sin recibido físico (`422`), cambiar modalidad de carrera (`422`), cerrar expediente incompleto (`422`) o editar expediente cerrado (`423`). | • Tasa de bloqueos preventivos verificados ante entradas inválidas = `100%` (`16/16` escenarios negativos HTTP `422`/`423` en humo). | Pruebas de humo (`3.3–3.5`, `4.3`, `4.5`, `4.7`, `5.2`, `6.2`, `6.5`, `6.7`, `6.10`, `7.3`, `8.2`, `8.5`, `C1.1`, `C1.3`). |
| **Accesibilidad** | `RNF-09` y `RNF-10` exigen temas adaptativos (Aspirante, Administrativo, Institucional), modo Día/Noche automático/manual, escalado tipográfico y alto contraste. | • Controles de accesibilidad (`ThemeSwitcher.jsx`) implementados y persistentes en BD (`preferencias_usuario`) = `100%`.<br>• Auditoría WCAG 2.1 AA automatizada (Lighthouse / axe-core) = **Pendiente de medición**. | Revisión de `ThemeContext.jsx`, `ThemeSwitcher.jsx` y `README.md`. |

---

### 2.5. Fiabilidad (*Reliability*)

| Subcaracterística | Justificación en el proyecto | Indicadores medibles | Fuente de medición |
| :--- | :--- | :--- | :--- |
| **Madurez** | El sistema no debe producir errores HTTP `500` ni excepciones no controladas ante UUIDs malformados o flujos completos de registro y cierre. | • Errores HTTP `500` en batería de humo (`90` escenarios) = `0`.<br>• Rutas con ID no-UUID devuelven HTTP `404` = `100%`.<br>• Errores de sintaxis PHP (`php -l`) y build Vite = `0`. | Pruebas de humo (`1.9` y flujos completos), `php -l`, `npm.cmd run build`. |
| **Disponibilidad** | `RNF-08` requiere portal web 24/7 para postulantes y operación continua en ventanilla durante inscripciones. | • Uptime medido en servidor de producción = **Pendiente de medición** (no desplegado en entorno productivo continuo). | Monitoreo de infraestructura futuro. |
| **Tolerancia a fallos / Recuperabilidad** | Las operaciones compuestas (pre-registro + snapshot + archivos, confirmación de expediente, cierre y reapertura) usan transacciones `DB::transaction` y bloqueos pesimistas. | • Limpieza e integridad ante reversión (`ROLLBACK_MATCH=TRUE` en pruebas transaccionales) = `100%`.<br>• Registro de fallos y trazabilidad en `backend/storage/logs/laravel.log` y tabla `auditoria` = `100%`. | Pruebas transaccionales (`task-6358`, `task-6426`), verificación de `CatalogoCache` y `DB::rollBack()`. |

---

### 2.6. Seguridad (*Security*)

| Subcaracterística | Justificación en el proyecto | Indicadores medibles | Fuente de medición |
| :--- | :--- | :--- | :--- |
| **Confidencialidad** | Cédulas de identidad y documentos adjuntos son datos personales sensibles; no deben exponerse en `/storage/` público ni con tokens en query string. | • Documentos almacenados exclusivamente en disco privado `local` (`public=false`) = `100%`.<br>• Apariciones de `?token=` / `token.query` = `0`.<br>• Descarga sin token → `401`; sin permiso → `403` = `100%`. | Pruebas de humo (`3.6`, `5.5–5.7`, `10.2`, `10.3`). |
| **Integridad** | Se exige `Hash::make` (`bcrypt`), separación de funciones en recibos, inmutabilidad de snapshot de requisitos, cabeceras HTTP seguras y bloqueo de expedientes cerrados (`423`). | • Hallazgos críticos/altos abiertos tras remediación = `0`.<br>• Cabeceras HTTP (`nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `CSP`) presentes = `100%`.<br>• Escaneo automatizado DAST (OWASP ZAP) = **Pendiente de medición**. | Pruebas de humo (`1.10`, `8.5`, `10.1`), auditoría de 12 chequeos. |
| **No repudio y Trazabilidad** | `RNF-04`, `RNF-13` y `RNF-17` obligan a auditar inicios de sesión (exitosos/fallidos), sincronización de gestiones, cambios de carrera, cierres y reaperturas con usuario, IP y recurso. | • Cobertura de auditoría en operaciones críticas verificadas (`login_fallido`, `SINCRONIZAR_GESTION_VIGENTE`, `CAMBIO_CARRERA_VENTANILLA`, `CERRAR_EXPEDIENTE`, `REABRIR_EXPEDIENTE`) = `100%`. | Pruebas de humo (`1.2`, `2.3`, `4.6`, `8.8`, `9.5`). |
| **Autenticidad y Control de Acceso** | Solo 4 roles internos fijos (`Decano`, `Vicedecano`, `Encargado`, `Apoyo Técnico`) con RBAC granular (`PermisoMiddleware`), expiración Sanctum (`480 min`) y rate limiting anti fuerza bruta. | • Control RBAC (`403`) y expiración token (`401` a los `481` min) = `100%`.<br>• Rate limit activo: `/api/login` (`429` al 6° fallo) y `/api/preregistro` (`429` al 11° intento) = `100%`. | Pruebas de humo (`1.1–1.8`, `2.4`, `8.7`, `10.5b`). |

---

### 2.7. Mantenibilidad (*Maintainability*)

| Subcaracterística | Justificación en el proyecto | Indicadores medibles | Fuente de medición |
| :--- | :--- | :--- | :--- |
| **Modularidad y Reutilización** | Arquitectura desacoplada: Backend Laravel en 22 controladores, 20 modelos y 13 clases `Support`; Frontend React en 17 páginas, 12 componentes compartidos (ej. `FichaPostulanteForm.jsx`) y 15 servicios Axios centralizados (`VITE_API_URL`). | • Rutas huérfanas, archivos muertos eliminados (`ficha_uagrm.blade.php`, `PermisoController.php`) = `0` pendientes conocidos.<br>• Marcadores `TODO`/`FIXME`/`HACK`/`XXX` en código fuente = `0`. | Inspección del repositorio (`Select-String`, conteo de artefactos). |
| **Analizabilidad** | Código legible en español, reglas documentadas en `docs/ARBOL-DECISIONES.md`, logs estructurados en `laravel.log` y linter estático configurado. | • Errores de `oxlint` (`frontend/`) = `0` (`34` advertencias no bloqueantes sobre `55` archivos).<br>• Errores de `php -l` = `0`.<br>• Cobertura PHPStan / SonarQube = **Pendiente de medición**. | `npm.cmd run lint`, `php -l`. |
| **Modificabilidad y Capacidad de prueba (*Testability*)** | Reglas de negocio encapsuladas en `CalendarioGestion`, `PagosSecuenciales`, `CodigoGenerador` y `RequisitosSnapshot`; sin embargo, la suite PHPUnit/Vitest formal aún es mínima. | • Cobertura de pruebas unitarias/integración automatizadas permanentes (PHPUnit / Vitest) = **Pendiente de medición** (actualmente `backend/tests` solo contiene los 2 `ExampleTest.php` base).<br>• Verificación empírica vía scripts transaccionales = `90/90 PASS`. | Inventario `backend/tests/`, `smoke_test_global.php`, `verify_fixes_27_84.php`. |

---

### 2.8. Portabilidad (*Flexibilidad / Flexibility*)

| Subcaracterística | Justificación en el proyecto | Indicadores medibles | Fuente de medición |
| :--- | :--- | :--- | :--- |
| **Adaptabilidad** | El proyecto debe pasar de entorno local (`APP_ENV=local`, `127.0.0.1`) a despliegue institucional mediante variables de entorno sin código hardcodeado. | • URL base centralizada en `VITE_API_URL` (`frontend/src/services/api.js`) = `100%`.<br>• Plantilla de producción `backend/.env.production.example` válida (`APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`) = Presente.<br>• Compatibilidad responsive en navegadores/dispositivos reales = **Pendiente de medición formal**. | Pruebas de humo (`10.6`, `10.7`), revisión de `api.js`. |
| **Instalabilidad** | Debe poder inicializarse desde cero con Composer, Artisan (`migrate:fresh --seed`) y Vite en entorno estándar PHP 8.2 + PostgreSQL + Node 22. | • Éxito de inicialización limpia `php artisan migrate:fresh --seed` = `100%` (`exit 0`, 6 seeders).<br>• Éxito de compilación `vite build` = `100%` (`exit 0`, `4.59 s`). | Ejecución real (`0.1`, `npm.cmd run build`). |
| **Reemplazabilidad** | El uso de drivers estándar Laravel (`pgsql`, `local` storage, Axios) permite migrar almacenamiento o servidor web sin reescribir lógica de dominio. | • Acoplamiento directo a rutas físicas absolutas de SO en código de aplicación = `0` (uso de `Storage::disk('local')` y `import.meta.env`). | Revisión de `PreregistroController.php` y `api.js`. |

---

## 3. Tabla resumen consolidada (ISO/IEC 25010:2023)

| # | Característica (ISO/IEC 25010:2023) | Subcaracterísticas aplicables | Indicadores clave | Fuente principal de medición |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Adecuación funcional** | Completitud, Corrección, Pertinencia | Cobertura CU 1–9 (`100%`); éxito flujo completo (`90/90 PASS`); satisfacción operativa (**Pendiente**) | Pruebas de humo globales + verificación post-fixes |
| 2 | **Eficiencia de desempeño** | Comportamiento temporal, Utilización de recursos, Capacidad | Tiempo endpoints < `3 s` (**Pendiente** p95); paginación `12` reg.; build Vite `4.59 s`; `lockForUpdate` (`100%`) | `vite build`, revisión código; k6/JMeter (**Pendiente**) |
| 3 | **Compatibilidad** | Coexistencia, Interoperabilidad | CORS `OPTIONS 204` (`100%`); exportación PDF `%PDF-` (`6/6` endpoints `PASS`) y Excel | Prueba `curl` CORS, pruebas de humo PDF |
| 4 | **Usabilidad** *(Capacidad de interacción)* | Operabilidad, Protección contra errores, Accesibilidad | Mensajes ES + `BotonVolver` (`100%`); bloqueos preventivos `422/423` (`16/16 PASS`); WCAG/SUS (**Pendiente**) | Revisión UI, pruebas de humo negativas |
| 5 | **Fiabilidad** | Madurez, Disponibilidad, Tolerancia a fallos, Recuperabilidad | `0` HTTP `500`; `404` en IDs no-UUID; `ROLLBACK_MATCH=TRUE`; uptime prod (**Pendiente**) | Pruebas transaccionales `DB::rollBack()`, `laravel.log` |
| 6 | **Seguridad** | Confidencialidad, Integridad, No repudio, Autenticidad, Control de acceso | `0` hallazgos críticos/altos; disco `local`; `0` tokens en URL; cabeceras HTTP; rate limit `429`; ZAP (**Pendiente**) | Auditoría 12 chequeos, `curl`, pruebas de humo |
| 7 | **Mantenibilidad** | Modularidad, Reutilización, Analizabilidad, Modificabilidad, Testabilidad | `0` errores `oxlint` (`34` warnings); `0` errores `php -l`; `0` `TODO/FIXME`; cobertura PHPUnit/Vitest (**Pendiente**) | `oxlint`, `php -l`, `Select-String`, `backend/tests` |
| 8 | **Portabilidad** *(Flexibilidad)* | Adaptabilidad, Instalabilidad, Reemplazabilidad | `migrate:fresh --seed` (`exit 0`); `vite build` (`exit 0`); `.env.production.example` presente | Ejecución CLI real, inspección de entorno |
