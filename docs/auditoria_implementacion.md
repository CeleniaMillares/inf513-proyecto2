# Auditoría de implementación por Caso de Uso (SOLO LECTURA)

## 0. Resumen ejecutivo

- Alcance: CU-0 transversal y CU-1 a CU-9, backend `backend/`, frontend `frontend/` y documentación raíz.
- Metodología: revisión estática; no se ejecutaron migraciones, seeders, tests ni comandos de escritura sobre código. Todo hallazgo incluye evidencia `ruta:línea` o `NO ENCONTRADO`.
- Resultado general: la implementación cubre la mayoría de los flujos funcionales, pero persisten brechas críticas en auditoría de autenticación, persistencia de preferencias, separación CU-5/CU-7, bloqueo posterior al cierre, privacidad de consulta pública, simulación de pago y trazabilidad documental.
- Contradicciones documentales principales: Laravel 12 vs Laravel 11, matriz `docs/03-matriz-trazabilidad.md` con encabezado RBAC y sin filas RF/RNF, numeración CU-6/CU-7, ausencia de `docs/estados.md` y corrupción de `docs/01-constitucion.md:30`.

### Conteo de hallazgos

| Severidad | Total |
| :--- | ---: |
| Crítica | 5 |
| Alta | 10 |
| Media | 35 |
| Baja | 18 |
| **Total** | **68** |

---

## 1. Documentación base y contradicciones

| ID | Tipo | Descripción corta | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- | :--- |
| DOC-H01 | Contradicción | Laravel 12 en Constitución y Composer; Laravel 11 en reglas maestras | `docs/01-constitucion.md:4`; `backend/composer.json:11`; `.opencode-rules:6` | Alta | P1 |
| DOC-H02 | Contradicción | `docs/03-matriz-trazabilidad.md` dice “Matriz RBAC corregida”, contiene solo RBAC y no RF/RNF | `docs/03-matriz-trazabilidad.md:1,5-42`; versión `HEAD` con RF1-RF9 en `git show HEAD:docs/03-matriz-trazabilidad.md:1-9` | Alta | P1 |
| DOC-H03 | Contradicción | Usuario denomina CU-7 a Archivo Físico; documentación define CU-6 Archivo y CU-7 Seguimiento | `docs/04-casos-de-uso.md:77-101`; `docs/02-matriz-rbac.md:10-11` | Alta | P1 |
| DOC-H04 | Vacío documental | `docs/estados.md` NO ENCONTRADO; estados y transiciones viven en código | `NO ENCONTRADO`; `backend/app/Support/EstadoExpediente.php:7-20` | Media | P1 |
| DOC-H05 | Corrupción | Línea final de Constitución corrupta | `docs/01-constitucion.md:30` (`Español.cd bac`) | Media | P1 |
| DOC-H06 | Truncamiento | RN-06 termina sin cierre | `docs/05-requisitos.md:77` | Media | P1 |
| DOC-H07 | Idioma | Documento HTML del frontend usa `lang="en"` | `frontend/index.html:1` | Media | P1 |
| DOC-H08 | Contradicción | Matriz da login/perfil/preferencias al Postulante; Constitución limita roles a personal + postulante web sin login | `docs/03-matriz-trazabilidad.md:7`; `docs/01-constitucion.md:12-13`; `backend/routes/api.php:41-45` | Media | P1 |

---

## 2. CU-0: Transversal

### 2.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU0-F01 | UUID en migraciones base | `backend/database/migrations/2026_01_01_000001_create_roles_table.php:13`; `backend/database/migrations/2026_01_01_000014_create_expedientes_table.php:13` | Backend |
| CU0-F02 | Modelos con `HasUuids`, `$incrementing=false`, `$keyType='string'` | `backend/app/Models/Usuario.php:16-22`; `backend/app/Models/Auditoria.php:12-20` | Backend |
| CU0-F03 | Aliases `role`, `permiso`, `token.query` y middleware de visitas | `backend/bootstrap/app.php:19-25` | Backend |
| CU0-F04 | `PermisoMiddleware` y `RoleMiddleware` validan permisos/roles | `backend/app/Http/Middleware/PermisoMiddleware.php:35-50`; `backend/app/Http/Middleware/RoleMiddleware.php:27-40` | Backend |
| CU0-F05 | Seeders de roles, permisos y catálogo | `backend/database/seeders/RolesSeeder.php:12-17`; `backend/database/seeders/PermisosSeeder.php:13-22`; `backend/database/seeders/FichRealDataSeeder.php:32-39` | Backend |
| CU0-F06 | Helper `Auditoria::registrar` con IP, recurso, resultado y fecha | `backend/app/Models/Auditoria.php:46-63` | Backend |
| CU0-F07 | Eventos/listeners de dominio registrados | `backend/bootstrap/providers.php:6-9`; `backend/app/Providers/EventServiceProvider.php:13-20` | Backend |
| CU0-F08 | Sesión React con `/me`, login y normalización de permisos | `frontend/src/context/AuthContext.jsx:29-52,78-100,136-142` | Frontend |
| CU0-F09 | Guard de ruta por autenticación, permiso y rol | `frontend/src/routes/ProtectedRoute.jsx:4-35` | Frontend |
| CU0-F10 | Tres temas, día/noche, A+/A- y alto contraste | `frontend/src/components/layout/ThemeSwitcher.jsx:3-71`; `frontend/src/context/ThemeContext.jsx:10-28` | Frontend |
| CU0-F11 | Buscador global con debounce y contador de visitas | `frontend/src/components/layout/BuscadorGlobal.jsx:14-45`; `frontend/src/components/layout/Footer.jsx:8-33` | Frontend |
| CU0-F12 | Axios con token, cola de refresco y timeout | `frontend/src/services/api.js:3-13,15-35,37-72` | Frontend |

### 2.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU0-H01 | Login importa `App\Models\Preferencia`, clase NO ENCONTRADO; existe `PreferenciaUsuario` | `backend/app/Http/Controllers/AuthController.php:6,36`; `backend/app/Models/PreferenciaUsuario.php:10`; `NO ENCONTRADO` | Crítica | P0 |
| CU0-H02 | Login fallido no registra auditoría; RF03/RNF13 exigen fallos | `backend/app/Http/Controllers/AuthController.php:28-30`; `backend/app/Models/Auditoria.php:46-63` | Crítica | P0 |
| CU0-H03 | Auditoría de login/logout omite `id_usuario`: se pasa como identificador, no como usuario | `backend/app/Http/Controllers/AuthController.php:44,60`; `backend/app/Models/Auditoria.php:46-57` | Alta | P0 |
| CU0-H04 | No hay FormRequest, Services ni Policies; validaciones y reglas viven en controladores | `NO ENCONTRADO`; `backend/app/Http/Controllers/PagoController.php:67`; `backend/app/Http/Controllers/DocumentoController.php:64-68` | Media | P1 |
| CU0-H05 | `personal_access_tokens` usa ID numérico, violando regla UUID | `backend/database/migrations/2026_11_23_150618_create_personal_access_tokens_table.php:15-16`; `.opencode-rules:11-13` | Media | P0 |
| CU0-H06 | `token.query` se registra después de `auth:sanctum`, por lo que no puede autenticar la petición | `backend/routes/api.php:43,93-96`; `backend/app/Http/Middleware/TokenQueryMiddleware.php:14-22` | Media | P0 |
| CU0-H07 | Sin `lang/es`; mensajes 404 de `findOrFail()` quedan en inglés | `NO ENCONTRADO`; `backend/bootstrap/app.php:27-29`; `docs/01-constitucion.md:29-30` | Baja | P1 |
| CU0-H08 | Solo tests de ejemplo; sin pruebas de negocio por CU | `backend/tests/Feature/ExampleTest.php:13-17`; `backend/tests/Unit/ExampleTest.php:12-15` | Alta | P0 |
| CU0-H09 | PHPUnit usa SQLite en memoria mientras el proyecto exige PostgreSQL y usa SQL PG | `backend/phpunit.xml:26-27`; `docs/01-constitucion.md:6`; `backend/app/Http/Controllers/BusquedaController.php:28` | Media | P1 |
| CU0-H10 | Auditoría de roles omite usuario responsable | `backend/app/Http/Controllers/RolController.php:48,85,121`; `backend/app/Models/Auditoria.php:51-55` | Media | P0 |
| CU0-H11 | Código muerto: `User`, `UserFactory`, `CatalogoCompletoSeeder`, `EstadoExpediente::mapa()` | `backend/app/Models/User.php:11`; `backend/database/factories/UserFactory.php:5`; `backend/database/seeders/DatabaseSeeder.php:11-15`; `backend/app/Support/EstadoExpediente.php:23-26` | Baja | P2 |
| CU0-H12 | Preferencias solo en `localStorage`; no consumen `preferencias_usuario` | `frontend/src/context/ThemeContext.jsx:17-28`; `backend/database/migrations/2026_01_01_000005_create_preferencias_usuario_table.php:12-26` | Media | P1 |
| CU0-H13 | URLs hardcodeadas; acoplan despliegue a localhost | `frontend/src/services/api.js:3`; `frontend/src/services/preregistroService.js:51-52`; `frontend/src/components/layout/Sidebar.jsx:5` | Media | P1 |
| CU0-H14 | Endpoints GET mutan estado al congelar/sincronizar requisitos | `backend/app/Http/Controllers/DocumentoController.php:26-27`; `backend/app/Http/Controllers/ExpedienteController.php:58-59` | Media | P0 |

---

## 3. CU-1: Gestión de Usuarios, Roles y Auditoría

### 3.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU1-F01 | Login con C.I./contraseña, token Sanctum y throttle | `backend/routes/api.php:41`; `backend/app/Http/Controllers/AuthController.php:14-33` | Backend |
| CU1-F02 | CRUD de usuarios con validación y `Hash::make` | `backend/app/Http/Controllers/UsuarioController.php:25-34,39,62-90` | Backend |
| CU1-F03 | Desactivar usuario elimina tokens | `backend/app/Http/Controllers/UsuarioController.php:113-117` | Backend |
| CU1-F04 | Roles con `sync()` transaccional | `backend/app/Http/Controllers/RolController.php:37-46,74-83` | Backend |
| CU1-F05 | Panel React de usuarios, roles y permisos | `frontend/src/pages/admin/Usuarios.jsx:196-248,273-328,381-423` | Frontend |
| CU1-F06 | Consulta/exportación de auditoría | `backend/app/Http/Controllers/AuditoriaController.php:38-68`; `frontend/src/pages/admin/Auditoria.jsx:120-230` | Backend/Frontend |

### 3.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU1-H01 | No existe edición de perfil propia ni en backend ni en frontend | `NO ENCONTRADO`; `frontend/src/components/layout/Sidebar.jsx:339-370`; `backend/routes/api.php:44-45,56-59` | Alta | P0 |
| CU1-H02 | Crear usuario no usa transacción; usuario + rol pueden quedar inconsistentes | `backend/app/Http/Controllers/UsuarioController.php:42-48` | Media | P1 |
| CU1-H03 | Email forzado a `@gmail.com`, más restrictivo que el requisito | `backend/app/Http/Controllers/UsuarioController.php:30,78` | Baja | P1 |
| CU1-H04 | Actualización de usuario por `POST` + `_method` | `backend/routes/api.php:58`; `frontend/src/services/usuarioService.js:37-39` | Baja | P2 |
| CU1-H05 | Seeder usa contraseña fija | `backend/database/seeders/UsuariosSeeder.php:29` | Media | P1 |

---

## 4. CU-2: Gestión de Catálogo Académico

### 4.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU2-F01 | Catálogo público sin autenticación | `backend/routes/api.php:29-34`; `backend/app/Http/Controllers/CarreraController.php:19-21` | Backend |
| CU2-F02 | Catálogo administrativo por permisos `ver_catalogo`/`gestionar_catalogo` | `backend/routes/api.php:103-125` | Backend |
| CU2-F03 | CRUD de carreras, gestiones, trámites y requisitos | `backend/app/Http/Controllers/CarreraController.php:49-111`; `backend/app/Http/Controllers/GestionController.php:27-102`; `backend/app/Http/Controllers/TipoTramiteController.php:28-84`; `backend/app/Http/Controllers/RequisitoController.php:27-98` | Backend |
| CU2-F04 | Conceptos de pago administrados desde el catálogo | `backend/app/Http/Controllers/ConceptoPagoController.php:30`; `frontend/src/pages/admin/GestionConceptos.jsx:265-337` | Backend/Frontend |
| CU2-F05 | Catálogo FICH sembrado | `backend/database/seeders/FichRealDataSeeder.php:32-39,62-74` | Backend |
| CU2-F06 | Oferta académica pública y cupo | `frontend/src/pages/public/OfertaAcademica.jsx:15-26,96-104` | Frontend |

### 4.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU2-H01 | Crear/sincronizar catálogo sin transacción | `backend/app/Http/Controllers/CarreraController.php:58-88`; `backend/app/Http/Controllers/TipoTramiteController.php:42-51` | Media | P1 |
| CU2-H02 | Desactivar carrera puede chocar con FK restrictiva de expedientes | `backend/app/Http/Controllers/CarreraController.php:150`; `backend/database/migrations/2026_01_01_000014_create_expedientes_table.php:27-30` | Media | P1 |

---

## 5. CU-3: Ventanilla Rápida

### 5.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU3-F01 | Búsqueda por C.I./código con auditoría | `backend/app/Http/Controllers/ExpedienteController.php:25-71` | Backend |
| CU3-F02 | Búsqueda global limitada | `backend/app/Http/Controllers/BusquedaController.php:17-31,41-56` | Backend |
| CU3-F03 | Confirmación de pre-registro con transacción y `lockForUpdate` | `backend/app/Http/Controllers/ExpedienteController.php:107-111,145-162` | Backend |
| CU3-F04 | Registro directo con origen `VENTANILLA` | `backend/app/Http/Controllers/ExpedienteController.php:167-215` | Backend |
| CU3-F05 | Código `EXP-YYYY-NNN` con restricción única | `backend/app/Http/Controllers/ExpedienteController.php:361-375`; `backend/database/migrations/2026_01_01_000014_create_expedientes_table.php:19` | Backend |
| CU3-F06 | Congelación y sincronización de requisitos | `backend/app/Support/RequisitosSnapshot.php:33-46,73-89` | Backend |
| CU3-F07 | Validación de cupo con bloqueo | `backend/app/Models/Carrera.php:63-81`; `backend/app/Http/Controllers/ExpedienteController.php:203` | Backend |
| CU3-F08 | UI de búsqueda/confirmación y registro directo | `frontend/src/pages/admin/VentanillaRapida.jsx:30-75,112-225`; `frontend/src/pages/admin/GestionPostulantes.jsx:115-145` | Frontend |

### 5.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU3-H01 | Generación de código con `orderByDesc + exists`, sin reintento atómico bajo concurrencia | `backend/app/Http/Controllers/ExpedienteController.php:365-373` | Media | P1 |
| CU3-H02 | Teléfono validado hasta 30 caracteres, BD permite 20 | `backend/app/Http/Controllers/PostulanteController.php:50`; `backend/database/migrations/2026_01_01_000013_create_postulantes_table.php:18` | Media | P1 |
| CU3-H03 | Email unique solo en aplicación; migración no declara única | `backend/app/Http/Controllers/ExpedienteController.php:127-133,183-190`; `backend/database/migrations/2026_01_01_000013_create_postulantes_table.php:17` | Media | P1 |
| CU3-H04 | Búsqueda por C.I. sin validación de entrada | `backend/app/Http/Controllers/ExpedienteController.php:25-27`; `backend/routes/api.php:68` | Baja | P1 |

---

## 6. CU-4: Cotejo de Documentos

### 6.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU4-F01 | Listado de documentos y resumen por expediente | `backend/app/Http/Controllers/DocumentoController.php:17-59` | Backend |
| CU4-F02 | Recepción física registrada | `backend/app/Http/Controllers/DocumentoController.php:62-100` | Backend |
| CU4-F03 | Validar exige estado `RECIBIDO` y guarda usuario/fecha | `backend/app/Http/Controllers/DocumentoController.php:118-129` | Backend |
| CU4-F04 | Observar transaccional dispara evento | `backend/app/Http/Controllers/DocumentoController.php:145-178`; `backend/app/Providers/EventServiceProvider.php:17-19` | Backend |
| CU4-F05 | Alerta automática y correo tolerante a fallo | `backend/app/Listeners/GenerarAlertaDocumento.php:21-43` | Backend |
| CU4-F06 | Adjuntar archivos y crear documentos adicionales | `backend/app/Http/Controllers/DocumentoController.php:194-225,228-273` | Backend |
| CU4-F07 | UI de recepción, validación, observación y adjuntos | `frontend/src/pages/admin/CotejoDocumentos.jsx:53-82,97-126,128-157,169-232,411-425` | Frontend |

### 6.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU4-H01 | Observar no exige estado previo; puede observar un documento ya validado | `backend/app/Http/Controllers/DocumentoController.php:145-171` | Media | P1 |
| CU4-H02 | Auditoría de observación se registra fuera de la transacción | `backend/app/Http/Controllers/DocumentoController.php:165-186` | Media | P0 |
| CU4-H03 | Marcar como no recibido conserva estado `VALIDADO` | `backend/app/Http/Controllers/DocumentoController.php:78-83` | Media | P1 |
| CU4-H04 | IDs de documento/expediente en URL sin validación UUID | `backend/app/Http/Controllers/DocumentoController.php:62,103,145`; `backend/routes/api.php:80-84` | Baja | P1 |
| CU4-H05 | Guardar archivo y fila BD sin transacción conjunta | `backend/app/Http/Controllers/DocumentoController.php:211-212,246-260` | Baja | P1 |
| CU4-H06 | Control de rol en frontend solo oculta botones | `frontend/src/pages/admin/CotejoDocumentos.jsx:112-126,382-390` | Media | P1 |

---

## 7. CU-5: Pagos, Órdenes y Recibos

### 7.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU5-F01 | Conceptos con UUID, monto decimal y activo | `backend/database/migrations/2026_01_01_000017_create_conceptos_pago_table.php:12-16`; `backend/database/seeders/ConceptoPagoSeeder.php:13-28` | Backend |
| CU5-F02 | Generar orden valida UUID/conceptos y calcula total | `backend/app/Http/Controllers/PagoController.php:65-93` | Backend |
| CU5-F03 | Orden + detalles en `DB::transaction` | `backend/app/Http/Controllers/PagoController.php:95-114` | Backend |
| CU5-F04 | Numeración `ORD-YYYY-NNN` con secuencia y bloqueo | `backend/app/Http/Controllers/PagoController.php:401-429` | Backend |
| CU5-F05 | Orden en PDF con leyenda de pago presencial | `backend/resources/views/pdf/orden_pago.blade.php:29-79` | Backend |
| CU5-F06 | Registro de recibo con número único, fecha y monto | `backend/app/Http/Controllers/PagoController.php:132-183`; `backend/database/migrations/2026_01_01_000020_create_recibos_table.php:13-24` | Backend |
| CU5-F07 | Diferencia de monto obliga observación | `backend/app/Http/Controllers/PagoController.php:158-174` | Backend |
| CU5-F08 | Validar/observar/corregir/anular con auditoría | `backend/app/Http/Controllers/PagoController.php:201-376` | Backend |
| CU5-F09 | UI de órdenes, recibos y acciones | `frontend/src/pages/admin/GestionPagos.jsx:252-394,488-503,744-796` | Frontend |

### 7.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU5-H01 | Matriz permite Auxiliar generar orden; backend exige `gestionar_pagos` no asignado | `docs/03-matriz-trazabilidad.md:23`; `backend/database/seeders/PermisosSeeder.php:34-39`; `backend/routes/api.php:127-129` | Media | P0 |
| CU5-H02 | Validar recibo marca expediente `LISTO_REGISTRO`, saltando cierre CU-7 y `id_usuario_cierre/fecha_cierre` | `backend/app/Http/Controllers/PagoController.php:229-233`; `backend/database/migrations/2026_01_01_000014_create_expedientes_table.php:24-25`; `docs/04-casos-de-uso.md:100-101` | Crítica | P0 |
| CU5-H03 | `anularOrden` no impide anular una orden con recibo validado | `backend/app/Http/Controllers/PagoController.php:349-362` | Alta | P0 |
| CU5-H04 | Falta botón/flujo “Simular Pago” de RN-02 | `NO ENCONTRADO`; `docs/05-requisitos.md:73`; `docs/03-matriz-trazabilidad.md:27` | Alta | P0 |
| CU5-H05 | PDF usa token en query string, exponiéndolo en URL/historial | `backend/routes/api.php:131-133`; `backend/app/Http/Middleware/TokenQueryMiddleware.php:14-18`; `frontend/src/services/api.js:75-79` | Media | P1 |
| CU5-H06 | `monto.min:0` permite recibo en cero; solo se detecta diferencia contra total | `backend/app/Http/Controllers/PagoController.php:137,158-171,216-220` | Baja | P1 |
| CU5-H07 | Listado de órdenes sin filtros por expediente, gestión o estado | `backend/app/Http/Controllers/PagoController.php:31-38` | Baja | P2 |

---

## 8. CU-6: Archivo Físico

> Nota: el usuario denomina “CU-7” a este módulo; la documentación lo identifica como CU-6. Ver DOC-H03.

### 8.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU6-F01 | Migraciones UUID con checks `EN_ARCHIVO/PRESTADO` y `PRESTADO/DEVUELTO` | `backend/database/migrations/2026_01_01_000021_create_ubicaciones_archivo_table.php:12-24`; `backend/database/migrations/2026_01_01_000022_create_prestamos_expediente_table.php:12-24` | Backend |
| CU6-F02 | Rutas de ubicación, préstamo, devolución, etiqueta e historial | `backend/routes/api.php:87-95` | Backend |
| CU6-F03 | Registrar/actualizar ubicación con validación y auditoría | `backend/app/Http/Controllers/ArchivoController.php:16-65` | Backend |
| CU6-F04 | Préstamo transaccional con `lockForUpdate` | `backend/app/Http/Controllers/ArchivoController.php:67-126` | Backend |
| CU6-F05 | Devolución transaccional con cambio de estado | `backend/app/Http/Controllers/ArchivoController.php:128-162` | Backend |
| CU6-F06 | Etiqueta A6 en PDF con bitácora de éxito/fallo | `backend/app/Http/Controllers/ArchivoController.php:164-198`; `backend/resources/views/pdf/etiqueta_expediente.blade.php:1` | Backend |
| CU6-F07 | UI de búsqueda, ubicación, etiqueta, préstamo y devolución | `frontend/src/pages/admin/ArchivoFisico.jsx:79-179,342-444` | Frontend |

### 8.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU6-H01 | Semáforo considera “archivo” en verde si existe ubicación aunque esté `PRESTADO` | `backend/app/Http/Controllers/SeguimientoController.php:169-173`; `backend/app/Http/Controllers/PreregistroController.php:459-464` | Alta | P0 |
| CU6-H02 | Upsert de ubicación y auditoría fuera de transacción | `backend/app/Http/Controllers/ArchivoController.php:32-57` | Baja | P1 |
| CU6-H03 | Acciones de archivo protegidas solo por `ver_ventanilla`, sin permiso propio | `backend/routes/api.php:87-91`; `backend/database/seeders/PermisosSeeder.php:16,34-39` | Baja | P1 |
| CU6-H04 | BD permite gabinete/cajón/posición `nullable`; request los exige | `backend/database/migrations/2026_01_01_000021_create_ubicaciones_archivo_table.php:15-17`; `backend/app/Http/Controllers/ArchivoController.php:20-22` | Baja | P1 |
| CU6-H05 | Devolución ya registrada vuelve a escribir auditoría | `backend/app/Http/Controllers/ArchivoController.php:135-156` | Baja | P1 |
| CU6-H06 | Seeders de ubicaciones/préstamos NO ENCONTRADO | `NO ENCONTRADO`; `backend/database/seeders/DatabaseSeeder.php:9-16` | Baja | P2 |

---

## 9. CU-7: Seguimiento, Alertas y Cierre

### 9.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU7-F01 | Rutas de semáforo y cierre por permisos | `backend/routes/api.php:91,150-152` | Backend |
| CU7-F02 | Consulta de semáforo, faltantes, estado legible e historial | `backend/app/Http/Controllers/SeguimientoController.php:31-65` | Backend |
| CU7-F03 | Evaluación de formulario, documentos, pagos y archivo | `backend/app/Http/Controllers/SeguimientoController.php:143-190` | Backend |
| CU7-F04 | Cierre transaccional con `lockForUpdate`, usuario y fecha | `backend/app/Http/Controllers/SeguimientoController.php:67-104` | Backend |
| CU7-F05 | Evento `ExpedienteEstadoCambiado` y listener de auditoría | `backend/app/Http/Controllers/SeguimientoController.php:106-113`; `backend/app/Listeners/RegistrarAuditoriaExpediente.php:10-20` | Backend |
| CU7-F06 | Correo de aviso al postulante al quedar listo | `backend/app/Http/Controllers/SeguimientoController.php:123-141` | Backend |
| CU7-F07 | Historial por recurso/ID/código sin filtro de postulante | `backend/app/Support/HistorialExpediente.php:25-81` | Backend |
| CU7-F08 | UI de semáforo, faltantes, historial y cierre | `frontend/src/pages/admin/Seguimiento.jsx:93-177,245-360` | Frontend |

### 9.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU7-H01 | No hay guard que bloquee modificaciones tras `LISTO_REGISTRO` | `NO ENCONTRADO`; `backend/app/Http/Controllers/SeguimientoController.php:85-90`; `docs/04-casos-de-uso.md:100-101` | Crítica | P0 |
| CU7-H02 | Evaluación de condiciones se hace antes de adquirir el lock de cierre | `backend/app/Http/Controllers/SeguimientoController.php:72-95` | Media | P1 |
| CU7-H03 | Panel no consulta `alertas`; RF25 no integrado en verificación | `backend/app/Http/Controllers/SeguimientoController.php:143-190`; `backend/app/Models/Expediente.php:75-78` | Media | P0 |
| CU7-H04 | Reabrir expediente con motivo (matriz) sin ruta ni UI | `NO ENCONTRADO`; `docs/03-matriz-trazabilidad.md:35` | Media | P1 |

---

## 10. CU-8: Reportes y Estadísticas

### 10.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU8-F01 | Rutas con permisos granulares para operativos, financieros y accesos; Dashboard financiero | `backend/routes/api.php:48-49,166-181` | Backend |
| CU8-F02 | Reporte operativo filtrable por estado, origen, carrera y expediente | `backend/app/Http/Controllers/ReporteController.php:33-70` | Backend |
| CU8-F03 | Órdenes y recibos por estado, recaudación por concepto y detalle | `backend/app/Http/Controllers/ReporteController.php:73-168` | Backend |
| CU8-F04 | Visitas, logins exitosos/fallidos y auditoría reciente | `backend/app/Http/Controllers/ReporteController.php:169-252` | Backend |
| CU8-F05 | Exportaciones PDF/Excel operativas y financieras | `backend/app/Http/Controllers/ReporteController.php:258-380`; `backend/app/Exports/ExpedientesExport.php` | Backend |
| CU8-F06 | Dashboard filtrable por gestión, carrera, estado y fechas | `backend/app/Http/Controllers/DashboardController.php:23-127`; `frontend/src/pages/admin/Dashboard.jsx` | Full stack |
| CU8-F07 | Pestañas y exportaciones visibles solo con el permiso correspondiente | `frontend/src/pages/admin/Reportes.jsx:116-220,320-433`; `frontend/src/components/layout/Sidebar.jsx:271-345` | Frontend |

### 10.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU8-H01 | RESUELTO: filtros de gestión, carrera, estado y fechas en los reportes | `backend/app/Http/Controllers/ReporteController.php:387-430`; `backend/app/Http/Controllers/DashboardController.php:25-39`; `frontend/src/pages/admin/Reportes.jsx:342-401` | Alta | P0 |
| CU8-H02 | RESUELTO: consultas y exportaciones registran auditoría | `backend/app/Http/Controllers/ReporteController.php:55,148,228,262,318`; `backend/app/Http/Controllers/DashboardController.php:87-93` | Media | P0 |
| CU8-H03 | RESUELTO: cuenta `login` y `login_fallido` en el período filtrado, con últimos siete días por defecto | `backend/app/Http/Controllers/ReporteController.php:200-207`; `backend/app/Http/Controllers/AuthController.php:28-30` | Media | P0 |
| CU8-H04 | RESUELTO: accesos quedan restringidos al permiso exclusivo de Encargado | `backend/database/seeders/PermisosSeeder.php:22-62`; `backend/routes/api.php:180-182` | Media | P0 |
| CU8-H05 | RESUELTO: Auxiliar puede consultar solo reportes operativos | `backend/database/seeders/PermisosSeeder.php:46-52`; `backend/routes/api.php:166-171` | Media | P0 |
| CU8-H06 | Rol “Autoridades” (solo lectura) NO ENCONTRADO | `NO ENCONTRADO`; `docs/04-casos-de-uso.md:110`; `backend/database/seeders/RolesSeeder.php:12-17` | Baja | P1 |
| CU8-H07 | RESUELTO: los estados de expediente están validados y se incluyen en el resumen | `backend/app/Http/Controllers/ReporteController.php:36-43,463-470`; `backend/database/migrations/2026_01_01_000014_create_expedientes_table.php:35` | Baja | P1 |

---

## 11. CU-9: Pre-Registro Web y Consulta Pública

### 11.1 Flujos implementados

| ID | Flujo | Evidencia | Capa |
| :--- | :--- | :--- | :--- |
| CU9-F01 | Rutas públicas con throttle para pre-registro y consulta | `backend/routes/api.php:36-39` | Backend |
| CU9-F02 | Validación servidor con mensajes en español y formatos PDF/JPG/PNG ≤5MB | `backend/app/Http/Controllers/PreregistroController.php:26-55` | Backend |
| CU9-F03 | Verifica carrera/gestión/trámite activos y cupo | `backend/app/Http/Controllers/PreregistroController.php:57-70,80-81` | Backend |
| CU9-F04 | Rechaza duplicado de CI por gestión y trámite | `backend/app/Http/Controllers/PreregistroController.php:72-78` | Backend |
| CU9-F05 | Transacción crea postulante, códigos `PRE/EXP-YYYY-NNN` y expediente `WEB` | `backend/app/Http/Controllers/PreregistroController.php:80-118` | Backend |
| CU9-F06 | Congela requisitos, crea formulario y persiste documentos digitales | `backend/app/Http/Controllers/PreregistroController.php:120-148` | Backend |
| CU9-F07 | Consulta pública por CI + código y por código | `backend/routes/api.php:37-38`; `backend/app/Http/Controllers/PreregistroController.php:164-237,327-504` | Backend |
| CU9-F08 | Comprobante PDF con QR y CI parcial | `backend/app/Http/Controllers/PreregistroController.php:240-283,316-325`; `backend/app/Support/QrCodePng.php:12-24`; `backend/resources/views/pdf/comprobante_publico.blade.php:87` | Backend |
| CU9-F09 | UI multipaso, consulta con dos pestañas y enlace al PDF | `frontend/src/pages/public/PreRegistro.jsx:20-99,171-199`; `frontend/src/pages/public/ConsultaEstado.jsx:77-121,133-252`; `frontend/src/services/preregistroService.js:23-52` | Frontend |

### 11.2 Hallazgos

| ID | Hallazgo | Evidencia | Severidad | Fase |
| :--- | :--- | :--- | :--- | :--- |
| CU9-H01 | Consulta pública CI+código devuelve `postulante` completo sin autenticación | `backend/app/Http/Controllers/PreregistroController.php:474-503` | Crítica | P0 |
| CU9-H02 | No valida que `id_requisito` pertenezca al trámite seleccionado | `backend/app/Http/Controllers/PreregistroController.php:38,120,137-147` | Media | P1 |
| CU9-H03 | Archivo se escribe en filesystem dentro de transacción; rollback no lo elimina | `backend/app/Http/Controllers/PreregistroController.php:80,136-148` | Media | P1 |
| CU9-H04 | Email restringido a `@gmail.com`, más estricto que RF29 | `backend/app/Http/Controllers/PreregistroController.php:30,45`; `docs/05-requisitos.md:35` | Baja | P1 |
| CU9-H05 | Secuencia `PRE` usa `count()+1`, sin bloqueo atómico | `backend/app/Http/Controllers/PreregistroController.php:96-106` | Baja | P1 |

---

## 12. Matriz RF → implementación

> Los estados “OK/PARCIAL/NO” son de auditoría. Los casos PARCIAL/NO enlazan hallazgos ya contabilizados; no duplican severidad.

| RF | Estado | Evidencia / hallazgo |
| :--- | :--- | :--- |
| RF01 | OK | `backend/routes/api.php:56`; `backend/app/Http/Controllers/UsuarioController.php:25-90` |
| RF02 | PARCIAL | Login OK en `backend/app/Http/Controllers/AuthController.php:14-33`; edición de perfil NO ENCONTRADO (CU1-H01) |
| RF03 | NO | Login fallido no auditado (CU0-H02); login/logout sin `id_usuario` (CU0-H03) |
| RF04 | OK | `backend/app/Http/Controllers/CarreraController.php:47-111` |
| RF05 | OK | `backend/app/Http/Controllers/GestionController.php:25-102` |
| RF06 | OK | `backend/app/Http/Controllers/TipoTramiteController.php:28-84` |
| RF07 | OK | `backend/routes/api.php:29-34`; `frontend/src/pages/public/OfertaAcademica.jsx:15-26` |
| RF08 | OK | `backend/app/Http/Controllers/ExpedienteController.php:167-215` |
| RF09 | OK | `backend/app/Http/Controllers/PreregistroController.php:122-148`; `backend/app/Http/Controllers/ExpedienteController.php:145-162` |
| RF10 | OK | `backend/app/Http/Controllers/ExpedienteController.php:254`; `backend/app/Support/HistorialExpediente.php:25-81` |
| RF11 | OK | `backend/app/Http/Controllers/DocumentoController.php:62-100` |
| RF12 | OK | `backend/app/Http/Controllers/DocumentoController.php:145-225` |
| RF13 | OK | `backend/app/Http/Controllers/TipoTramiteController.php:21-35`; `backend/app/Support/RequisitosSnapshot.php:33-46` |
| RF14 | OK | `backend/app/Http/Controllers/ConceptoPagoController.php:30`; `backend/database/seeders/ConceptoPagoSeeder.php:13-28` |
| RF15 | OK | `backend/app/Http/Controllers/PagoController.php:48-63`; `backend/resources/views/pdf/orden_pago.blade.php:29-79` |
| RF16 | OK | `backend/app/Http/Controllers/PagoController.php:341-376` |
| RF17 | OK | `backend/app/Http/Controllers/PagoController.php:132-183` |
| RF18 | OK | `backend/app/Http/Controllers/PagoController.php:201-249` |
| RF19 | OK | `backend/app/Http/Controllers/PreregistroController.php:403-426` |
| RF20 | OK | `backend/app/Http/Controllers/ArchivoController.php:16-65` |
| RF21 | OK | `backend/app/Http/Controllers/ArchivoController.php:67-162` |
| RF22 | OK | `backend/app/Http/Controllers/ArchivoController.php:200-219` |
| RF23 | OK | `backend/app/Http/Controllers/SeguimientoController.php:31-65` |
| RF24 | PARCIAL | Cierre implementado en `SeguimientoController.php:67-104`, pero CU5-H02 y CU7-H01 afectan cierre real |
| RF25 | PARCIAL | Documentos observados en `backend/app/Listeners/GenerarAlertaDocumento.php:21-43`; pagos pendientes NO ENCONTRADO (CU7-H03) |
| RF26 | OK | `backend/app/Http/Controllers/ReporteController.php:95-124` |
| RF27 | PARCIAL | JSON financiero en `ReporteController.php:53-63`; export financiero NO ENCONTRADO |
| RF28 | OK | `frontend/src/pages/admin/Dashboard.jsx:235-251` |
| RF29 | OK | `backend/routes/api.php:36`; `frontend/src/pages/public/PreRegistro.jsx:20-99` |
| RF30 | OK | `backend/app/Http/Controllers/PreregistroController.php:120-148,240-283`; `backend/app/Support/QrCodePng.php:12-24` |
| RF31 | OK | `backend/app/Http/Controllers/ExpedienteController.php:25-71`; `backend/app/Http/Controllers/BusquedaController.php:17-31` |

## 13. Matriz RNF/RN → implementación

| Req. | Estado | Evidencia / hallazgo |
| :--- | :--- | :--- |
| RNF-01 | PARCIAL | Mensajes claros en `frontend/src/pages/public/PreRegistro.jsx:49`; sin medición de usabilidad |
| RNF-02 | OK | `backend/app/Http/Controllers/UsuarioController.php:39,90` |
| RNF-03 | PARCIAL | Rutas protegidas en `backend/routes/api.php:43-160`; RBAC inconsistente (CU5-H01, CU8-H04, CU8-H05) |
| RNF-04 | PARCIAL | Helper en `backend/app/Models/Auditoria.php:46-63`; huecos CU0-H02, CU0-H03, CU8-H02 |
| RNF-05 | OK | `backend/database/migrations/2026_01_01_000014_create_expedientes_table.php:19`; `backend/app/Http/Controllers/PreregistroController.php:96-106` |
| RNF-06 | PARCIAL | Validación en `frontend/src/pages/public/PreRegistro.jsx:171-199` y `backend/app/Http/Controllers/PreregistroController.php:26-55`; `lang="en"` (DOC-H07) |
| RNF-07 | NO | NO ENCONTRADO medición de 3 segundos |
| RNF-08 | NO | NO ENCONTRADO evidencia de disponibilidad 24/7 |
| RNF-09 | PARCIAL | `frontend/src/components/layout/ThemeSwitcher.jsx:3-34`; selector ausente en `PublicLayout.jsx:4-12` |
| RNF-10 | PARCIAL | `frontend/src/components/layout/ThemeSwitcher.jsx:46-71`; no accesible en portal público |
| RNF-11 | PARCIAL | `frontend/src/components/layout/Footer.jsx:8-33`; `PublicLayout.jsx:4-12` sin Footer |
| RNF-12 | PARCIAL | `frontend/src/components/layout/BuscadorGlobal.jsx:14-45`; `PublicHeader.jsx:27-35` sin buscador |
| RNF-13 | NO | CU0-H02 y CU0-H03 |
| RNF-14 | OK | `frontend/src/components/layout/Sidebar.jsx:267-337`; `AuthContext.jsx:136-142` |
| RNF-15 | OK | `frontend/src/pages/admin/Dashboard.jsx:235-251` |
| RNF-16 | OK | `backend/app/Http/Middleware/ContadorVisitasMiddleware.php:16-24`; `backend/database/migrations/2026_01_01_000006_create_visitas_table.php:12-18` |
| RNF-17 | OK | `backend/database/migrations/2026_01_01_000004_create_auditoria_table.php:15-20`; `Auditoria.php:24-32` |
| RNF-18 | PARCIAL | Tabla existe en `backend/database/migrations/2026_01_01_000005_create_preferencias_usuario_table.php:12-26`; frontend usa `localStorage` (CU0-H12) y login usa clase inexistente (CU0-H01) |
| RNF-19 | OK | `backend/composer.json:11`; `frontend/package.json:13-18`; `docs/01-constitucion.md:4-6` |
| RNF-20 | PARCIAL | Clases responsive en `frontend/src/components/layout/Sidebar.jsx:174`; sin evidencia de prueba en tablet |
| RN-01 | OK | `backend/app/Http/Controllers/PagoController.php:201-249`; sin pasarela real |
| RN-02 | NO | CU5-H04 |
| RN-03 | OK | `backend/app/Http/Controllers/DocumentoController.php:118-129` |
| RN-04 | OK | `backend/app/Support/EstadoExpediente.php:7-20` |
| RN-05 | PARCIAL | RN respetado en validación/cierre, pero no en generación de orden (CU5-H01) |
| RN-06 | PARCIAL | Códigos únicos por BD, con debilidades de concurrencia (CU3-H01, CU9-H05) y documento truncado (DOC-H06) |

---

## 14. Violaciones de Constitución y RBAC

| ID | Violación | Evidencia | Severidad |
| :--- | :--- | :--- | :--- |
| VIO-01 | Artículo 2: ID numérico en `personal_access_tokens` | `backend/database/migrations/2026_11_23_150618_create_personal_access_tokens_table.php:15`; `docs/01-constitucion.md:8-10` | Media |
| VIO-02 | Artículo 4: cierre CU-7 puede ser saltado desde validación de recibo | `backend/app/Http/Controllers/PagoController.php:229-233`; `docs/01-constitucion.md:19` | Crítica |
| VIO-03 | Artículo 4 / RN-02: “solo simulación” no implementada como botón/flujo | `NO ENCONTRADO`; `docs/01-constitucion.md:16-17`; `docs/05-requisitos.md:73` | Alta |
| VIO-04 | Artículo 6: mensajes 404 del framework sin traducir y documento HTML en inglés | `backend/bootstrap/app.php:27-29`; `frontend/index.html:1`; `docs/01-constitucion.md:29-30` | Media |
| VIO-05 | RBAC: Auxiliar no puede generar orden aunque la matriz se lo permite | `docs/03-matriz-trazabilidad.md:23`; `backend/database/seeders/PermisosSeeder.php:34-39`; `backend/routes/api.php:127-129` | Media |
| VIO-06 | RESUELTO: Secretaria no tiene acceso al reporte de accesos | `backend/database/seeders/PermisosSeeder.php:42-44`; `backend/routes/api.php:180-182` | Media |
| VIO-07 | RESUELTO: Auxiliar tiene permiso de solo lectura para reportes operativos | `docs/02-matriz-rbac.md:33-37`; `backend/database/seeders/PermisosSeeder.php:46-52` | Media |
| VIO-08 | Requisitos docente: temas/accesibilidad/contador/buscador ausentes en layout público | `docs/01-constitucion.md:22-25`; `frontend/src/components/layout/PublicLayout.jsx:4-12`; `frontend/src/components/layout/PublicHeader.jsx:27-35` | Media |

---

## 15. Dependencias y supuestos

| Dependencia / supuesto | Evidencia | Observación |
| :--- | :--- | :--- |
| Laravel 12 + Sanctum 4 + DomPDF 3 + Excel 3 + simple-qrcode 4.2 | `backend/composer.json:9-15` | Coincide con Constitución; contradice `.opencode-rules:6` |
| React 19 + Vite 8 + Tailwind 4 + Axios + Recharts | `frontend/package.json:13-28` | Coincide con Constitución |
| PostgreSQL local | `docs/01-constitucion.md:6`; `backend/.env.example` | Tests usan SQLite, ver CU0-H09 |
| Servidor backend en 8001 y frontend en 5173 | `.opencode-rules:7-9`; `frontend/src/services/api.js:3`; `frontend/src/services/preregistroService.js:51-52` | URLs hardcodeadas, ver CU0-H13 |
| QR con `simple-qrcode` + fallback Bacon/GD | `backend/app/Support/QrCodePng.php:12-24` | `imagick` no instalado; fallback verificado en Fase 1 |
| Auditoría, visitas y preferencias requieren migraciones aplicadas | `backend/database/migrations/2026_01_01_000004*,000005*,000006*` | No se ejecutaron migraciones en esta auditoría |
| Sin pasarela de pago real | `docs/01-constitucion.md:16-17`; `docs/05-requisitos.md:72-73` | Simulación pendiente (CU5-H04) |
| No se implementan planes, suscripciones ni módulos fuera de CU1-CU9 | `AGENTS.md` | Sin hallazgo de módulos externos en código revisado |

---

## 16. Fases de corrección propuestas

### P0 — Bloqueantes

1. Corregir `AuthController` para usar `PreferenciaUsuario` y auditar login fallido con `id_usuario`, IP, recurso y resultado.
2. Quitar el salto de cierre en `PagoController::validarRecibo`; dejar que CU-7 sea el único que escriba `LISTO_REGISTRO`, `id_usuario_cierre` y `fecha_cierre`.
3. Bloquear mutaciones posteriores a `LISTO_REGISTRO` y reevaluar condiciones dentro del lock de cierre.
4. Sanitizar la respuesta pública de consulta; exponer solo campos públicos y CI parcial.
5. Implementar flujo “Simular Pago” o resolver documentalmente su eliminación.
6. Alinear RBAC de generación de orden y reportes con la matriz aprobada.
7. Corregir middleware `token.query` o mover su registro antes de `auth:sanctum`.
8. Sustituir desactivación de carrera por políticas de inactivación sin FK restrictiva.
9. Añadir transacciones donde auditoría/archivo/requisitos puedan quedar huérfanos.
10. Crear pruebas de negocio mínimas por CU y eliminar dependencia de SQLite para SQL PostgreSQL.

### P1 — Alta prioridad

1. Persistir preferencias desde frontend contra API.
2. Incorporar filtros Gestión/Carrera/Fecha a reportes y exportaciones.
3. Integrar alertas en semáforo y generar alertas por pagos pendientes.
4. Implementar edición de perfil y reabrir expediente con motivo según matriz.
5. Corregir contradicciones documentales y crear `docs/estados.md`.
6. Traducir mensajes framework y fijar `lang="es"`.
7. Reemplazar URLs hardcodeadas por configuración de entorno.
8. Corregir semáforo de archivo para considerar `PRESTADO` como no disponible.
9. Añadir índices secundarios a FK/columnas de filtro.
10. Publicar controles de tema/accesibilidad/contador/buscador en layout público.

### P2 — Mejoras

1. Eliminar código muerto (`User`, `UserFactory`, `CatalogoCompletoSeeder`, `EstadoExpediente::mapa()`).
2. Usar `PUT/PATCH` reales en lugar de `POST + _method`.
3. Añadir filtros y paginación a listados administrativos.
4. Sembrar datos de archivo para pruebas demostrativas.
5. Revisar relajación de validación de email a dominios institucionales permitidos.
6. Formalizar reintentos atómicos de códigos `EXP/PRE/ORD`.

---

## 17. 10 hallazgos críticos principales

| # | ID | Severidad | Hallazgo | Evidencia |
| --: | :--- | :--- | :--- | :--- |
| 1 | CU0-H01 | Crítica | Clase `Preferencia` inexistente en login | `backend/app/Http/Controllers/AuthController.php:6,36` |
| 2 | CU0-H02 | Crítica | Login fallido no auditado | `backend/app/Http/Controllers/AuthController.php:28-30` |
| 3 | CU5-H02 | Crítica | Validar recibo cierra expediente saltando CU-7 | `backend/app/Http/Controllers/PagoController.php:229-233` |
| 4 | CU7-H01 | Crítica | No hay bloqueo de modificaciones tras cierre | `backend/app/Http/Controllers/SeguimientoController.php:85-90` |
| 5 | CU9-H01 | Crítica | Consulta pública expone datos completos del postulante | `backend/app/Http/Controllers/PreregistroController.php:474-503` |
| 6 | CU5-H03 | Alta | Anulación de orden permite orden con recibo validado | `backend/app/Http/Controllers/PagoController.php:349-362` |
| 7 | CU5-H04 | Alta | Falta flujo “Simular Pago” | `NO ENCONTRADO`; `docs/05-requisitos.md:73` |
| 8 | CU8-H01 | Alta | Reportes sin filtros de Gestión/Carrera/Fecha | `docs/04-casos-de-uso.md:115`; `backend/app/Http/Controllers/ReporteController.php:17` |
| 9 | CU1-H01 | Alta | Falta edición de perfil | `NO ENCONTRADO`; `backend/routes/api.php:44-45` |
| 10 | DOC-H01 | Alta | Contradicción Laravel 12 vs Laravel 11 | `docs/01-constitucion.md:4`; `.opencode-rules:6` |

---

## 18. Alcance no ejecutado

- No se modificaron archivos de código, migraciones, configuración ni documentación distinta de este informe.
- No se ejecutaron `migrate`, `migrate:fresh`, seeders ni tests.
- No se validó comportamiento en navegador ni rendimiento real; por eso RNF-07/RNF-08 quedan sin evidencia.
