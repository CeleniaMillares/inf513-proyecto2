# Árbol de Decisiones — Sistema de Admisión y Registro Universitario FICH-UAGRM (INF513)

**Fecha:** 2026-12-16  
**Alcance:** Backend Laravel 12 (API RESTful, Sanctum 100% Bearer Token, PostgreSQL) + Frontend React (Vite + Tailwind CSS)  
**Propósito:** Documentar formalmente todas las reglas de negocio, validaciones, transiciones de estado, controles de seguridad y caminos de decisión implementados en el código fuente del Sistema de Admisión y Registro Universitario de la FICH-UAGRM, sirviendo como respaldo técnico y de negocio para defensa académica (INF513).

---

## 1. Cómo leer este documento

Cada árbol de decisión sigue la convención estándar:

* **Nodos (`¿...?`):** Puntos de evaluación o regla de negocio ejecutada por el sistema.
* **Ramas (`SÍ` / `NO` / condición):** Condiciones evaluadas según parámetros de entrada, estado en base de datos, rol/permiso o fechas del calendario.
* **Hojas (`→ Resultado`):** Acción ejecutada, código HTTP retornado, estado persistido o bloqueo aplicado.
* **Evidencia literal (`archivo:línea`):** Ubicación exacta en el código fuente donde se implementa la regla. Las rutas relativas parten de `backend/` o `frontend/`.
* **Etiqueta `[Deuda técnica]`:** Aspecto identificado en el código pero dejado explícitamente documentado como pendiente para endurecimiento futuro (no se inventa comportamiento inexistente).

---

## 2. Árbol General del Flujo de Admisión (Principio a Fin)

```text
INICIO DEL TRÁMITE DE ADMISIÓN (FICH-UAGRM)
│
├── ¿Cómo ingresa el postulante?
│   │
│   ├── [A] Portal Web Público (/preregistro)  [PreregistroController.php:36]
│   │   ├── ¿Carrera y Gestión son compatibles? (SEMESTRAL vs ANUAL/MEDICINA)  [PreregistroController.php:125, CalendarioGestion.php:128]
│   │   │   ├── NO → HTTP 422 (Rechazo con mensaje de incompatibilidad)
│   │   │   └── SÍ → ¿La gestión está vencida (fecha > fecha_fin sin override)?  [PreregistroController.php:131, CalendarioGestion.php:71]
│   │   │       ├── SÍ → HTTP 422 (Periodo vencido)
│   │   │       └── NO → ¿Gestión aún no inicia (anticipada)?  [PreregistroController.php:138-139]
│   │   │           ├── SÍ → Permite pre-registro anticipado (pendiente de inicio para ventanilla)
│   │   │           └── NO (vigente) → Pre-registro normal
│   │   │       → Genera PRE-AAAA-XXXX + EXP-AAAA-XXXX (año de gestión, lock PostgreSQL)  [CodigoGenerador.php:11-63]
│   │   │       → Congela snapshot de requisitos + guarda archivos en disco 'local'  [PreregistroController.php:236,252]
│   │   │       → Estado inicial: PRE_REGISTRADO (origen WEB) → Comprobante PDF con QR  [PreregistroController.php:232,409]
│   │   │
│   │   └── Consulta / Subsanación / Simulación de Pago Pública (/consulta)
│   │       ├── ¿C.I. + Código coinciden?  [PreregistroController.php:295-408]
│   │       │   ├── NO → HTTP 404 / 422
│   │       │   └── SÍ → Muestra estado, línea de tiempo y Comprobante QR
│   │       │       ├── ¿Tiene documento OBSERVADO? → Permite re-subir archivo o aclaración  [PreregistroController.php:605-740]
│   │       │       └── ¿Tiene Orden PENDIENTE? → Permite simulación de pago (sin valor bancario)  [PreregistroController.php:471-603]
│   │
│   └── [B] Ventanilla Rápida (Operador autenticado)  [ExpedienteController.php:33,379]
│       ├── ¿El postulante ya tiene pre-registro WEB (búsqueda por C.I./código)?  [ExpedienteController.php:33]
│       │   ├── SÍ (Flujo normal con precarga)  [ExpedienteController.php:432-575]
│       │   │   ├── ¿Operador cambia la carrera?  [ExpedienteController.php:445-448]
│       │   │   │   ├── ¿Tiene órdenes de pago != ANULADA? → SÍ → HTTP 422 (Bloqueado)  [ExpedienteController.php:449-453]
│       │   │   │   └── NO → Valida carrera activa + gestión compatible + actualiza snapshot + preserva PRE  [ExpedienteController.php:455-558]
│       │   │   ├── ¿Gestión del expediente está vigente?  [ExpedienteController.php:475,494]
│       │   │   │   ├── NO → HTTP 422 (Bloquea formalización hasta vigencia u override manual)
│       │   │   │   └── SÍ → Formaliza expediente (PRE_REGISTRADO) + guarda ficha + asigna gabinete si aplica
│       │   │
│       │   └── NO (Plan B: Registro Directo en Ventanilla)  [ExpedienteController.php:581-699]
│       │       ├── ¿Carrera y Gestión son compatibles y la gestión está vigente?  [ExpedienteController.php:601-607]
│       │       │   ├── NO → HTTP 422
│       │       │   └── SÍ → Crea Postulante (o reutiliza por CI), genera EXP-AAAA-XXXX (origen VENTANILLA, PRE_REGISTRADO), congela snapshot y ubica en gabinete si se indicó  [ExpedienteController.php:651-672]
│
▼
ETAPA DE REVISIÓN DOCUMENTAL (CU-4)  [DocumentoController.php, FormularioController.php]
├── ¿Postulante entregó papel físico? → Toggle recibido_fisico=true → Estado RECIBIDO  [DocumentoController.php:102-125]
├── ¿Se valida documento?  [DocumentoController.php:150-233]
│   ├── ¿No tiene recibido_fisico ni estado RECIBIDO/OBSERVADO? → HTTP 422  [DocumentoController.php:178]
│   └── SÍ → Estado VALIDADO (pasa a pestaña "Aprobados"; resuelve alerta si había)  [DocumentoController.php:191-215]
├── ¿Documento tiene error? → Observar con motivo → Estado OBSERVADO + Alerta + Email  [DocumentoController.php:237-286]
├── ¿Formulario completo validado? → Aprobar formulario (APROBADO) u Observar (OBSERVADO)  [FormularioController.php:81,136]
└── Recálculo automático de Expediente: OBSERVADO | APROBADO | PRE_REGISTRADO  [Expediente.php:105-135]
│
▼
ETAPA DE PAGOS SECUENCIALES (CU-5)  [PagoController.php, PagosSecuenciales.php]
├── Orden 1: ¿Modalidad coincide con la carrera?  [PagoController.php:229-238]
│   ├── NO → HTTP 422 ("La carrera ... corresponde únicamente a modalidad ...")
│   └── SÍ → ¿Ya existe Orden 1 pendiente o pagada?  [PagoController.php:243-253] → SÍ: HTTP 422 | NO: Crea Orden 1 (PENDIENTE)
├── Recibo Orden 1: Confirmar Pago (VALIDADO directo) o Registrar/Validar (con separación de funciones)  [PagoController.php:356,455]
├── Orden 2: ¿Orden 1 tiene recibo VALIDADO (orden1_aceptada)?  [PagoController.php:255]
│   ├── NO → HTTP 422 ("La Orden de Pago 2 solo se habilita cuando la Orden 1...")
│   └── SÍ → ¿Modalidad es MEDICINA (CUP)?  [PagoController.php:273-287]
│       ├── SÍ → ¿aprobado_cupo_medicina=true y monto_variable > 0? → NO: HTTP 422 | SÍ: Emite Orden 2
│       └── NO (SEMESTRALIZADA/ANUALIZADA) → Emite Orden 2 con conceptos configurados para Etapa 2
│
▼
ETAPA DE ARCHIVO FÍSICO (CU-6)  [ArchivoController.php]
├── Registra ubicación (gabinete, cajón, posición) → Estado EN_ARCHIVO  [ArchivoController.php:19-75]
├── ¿Carpeta solicitada en préstamo? → PRESTADO (solo si existe ubicación y != PRESTADO)  [ArchivoController.php:77-151]
└── Al devolver carpeta → Préstamo DEVUELTO + Ubicación EN_ARCHIVO  [ArchivoController.php:153-194]
│
▼
ETAPA DE SEGUIMIENTO Y CIERRE (CU-7)  [SeguimientoController.php]
├── Evalúa semáforo de 6 condiciones  [SeguimientoController.php:282-344]
│   ├── 1. Formulario APROBADO
│   ├── 2. Todos los requisitos obligatorios del snapshot VALIDADO
│   ├── 3. Cero documentos OBSERVADO
│   ├── 4. Al menos un pago PAGADA+VALIDADO y cero órdenes/recibos PENDIENTE u OBSERVADO
│   ├── 5. Ubicación en Archivo Físico en estado EN_ARCHIVO
│   └── 6. Cero alertas administrativas sin resolver
├── ¿Las 6 condiciones están en VERDE?
│   ├── NO → HTTP 422 al intentar cerrar (lista faltantes)  [SeguimientoController.php:96-100]
│   └── SÍ → Cierra expediente → Estado LISTO_REGISTRO + Auditoría + Email  [SeguimientoController.php:104-125]
└── ¿Se requiere reabrir un expediente cerrado? → Solo con permiso reabrir_expedientes + motivo (5..500 chars) → Recalcula estado  [SeguimientoController.php:137-189]
```

---

## 3. Árboles de Decisión por Módulo

### 3.1. CU-1: Usuarios, Roles, Autenticación y Auditoría

#### A. Decisión de Login (`POST /api/login`)
1. **Validación de entrada (`ci`, `password` requeridos):** [`AuthController.php:15-21`](backend/app/Http/Controllers/AuthController.php#L15-L21) → si faltan, HTTP `422`.
2. **Rate limit por IP en ruta:** `middleware('throttle:5,1')` en [`api.php:43`](backend/routes/api.php#L43) → si supera 5 peticiones/minuto desde la misma IP, HTTP `429`.
3. **Rate limit por cuenta + IP (`login:{ci}|{ip}`):** [`AuthController.php:26-43`](backend/app/Http/Controllers/AuthController.php#L26-L43):
   - ¿`RateLimiter::tooManyAttempts($claveRateLimit, 5)` es verdadero?
     - **SÍ →** Registra auditoría `login_bloqueado` (resultado `FALLO`, con `ip` y `user_agent`) y devuelve HTTP `429` (`"Demasiados intentos fallidos de inicio de sesión. Intente nuevamente en {segundos} segundos."`).
     - **NO →** Continúa a verificación de credenciales.
   - *(Nota `[Deuda técnica]` — [`AuthController.php:25`](backend/app/Http/Controllers/AuthController.php#L25): el bloqueo persistente por cuenta en BD tras N fallos queda documentado como deuda técnica para producción.)*
4. **Verificación de usuario, estado activo y contraseña:** [`AuthController.php:45-63`](backend/app/Http/Controllers/AuthController.php#L45-L63):
   - ¿Existe el usuario por `ci`, tiene `activo === true` y `Hash::check($password, $usuario->password_hash)` es verdadero?
     - **NO →** Ejecuta `RateLimiter::hit($claveRateLimit, 60)`, registra auditoría `login_fallido` (`Usuario no encontrado` / `Usuario inactivo` / `Contraseña incorrecta`) con `ip` y `user_agent` ([`Auditoria.php:60-61`](backend/app/Models/Auditoria.php#L60-L61)) y retorna HTTP `401`.
     - **SÍ →** Limpia `RateLimiter::clear($claveRateLimit)`, revoca tokens previos `auth-token` del usuario, emite token Sanctum con expiración `SANCTUM_EXPIRATION` (`480` min por defecto en [`sanctum.php:47`](backend/config/sanctum.php#L47)) en `createToken('auth-token', ['*'], $expiraEn)` ([`AuthController.php:65-71`](backend/app/Http/Controllers/AuthController.php#L65-L71)) y registra auditoría `login` (`EXITO`).

#### B. Decisión RBAC (Middleware de Permisos)
* Evaluado en [`PermisoMiddleware.php:12-41`](backend/app/Http/Middleware/PermisoMiddleware.php#L12-L41) y [`Usuario.php:98-116`](backend/app/Models/Usuario.php#L98-L116):
  - ¿`$request->user()` existe (token Bearer válido y no expirado)? → **NO:** HTTP `401`.
  - ¿La lista de permisos requeridos está vacía o el usuario no posee al menos uno de los permisos requeridos en su rol? → **NO:** HTTP `403` (`"No tienes permisos para acceder a este recurso."`).
  - **SÍ →** Permite el acceso al controlador.
* **Roles institucionales fijos (4):** [`RolesSeeder.php:13-34`](backend/database/seeders/RolesSeeder.php#L13-L34) y [`PermisosSeeder.php:42-64`](backend/database/seeders/PermisosSeeder.php#L42-L64): `Decano`, `Vicedecano`, `Encargado` y `Apoyo Técnico`. *(Nota: la interfaz de Roles es solo lectura; no existen endpoints para crear/editar/eliminar roles en `api.php`.)*

#### C. CRUD de Usuarios (`UsuarioController.php`) y Perfil (`PerfilController.php`)
* **Crear/Editar usuario** ([`UsuarioController.php:23-107`](backend/app/Http/Controllers/UsuarioController.php#L23-L107)):
  - Exige `permiso:gestionar_usuarios` ([`api.php:61-67`](backend/routes/api.php#L61-L67)).
  - Valida `id_rol` UUID existente en `roles`, `ci` único, `email` `@gmail.com` único, `password` mín. 8 caracteres (obligatoria al crear, opcional al editar) y `foto_perfil` imagen `jpg,jpeg,png,webp` ≤ 2 MB.
  - Hashea contraseña con `Hash::make()` ([`UsuarioController.php:40,91`](backend/app/Http/Controllers/UsuarioController.php#L40)); `$hidden = ['password_hash']` en [`Usuario.php:42-44`](backend/app/Models/Usuario.php#L42-L44) evita exponerla en JSON.
  - Registra auditoría `CREAR_USUARIO` / `ACTUALIZAR_USUARIO`.
* **Desactivar usuario** ([`UsuarioController.php:109-118`](backend/app/Http/Controllers/UsuarioController.php#L109-L118)):
  - Borrado lógico `activo = false`, revocación inmediata de todos sus tokens (`$usuario->tokens()->delete()`) y auditoría `DESACTIVAR_USUARIO`.
* **Perfil propio (`/api/perfil*`)** ([`PerfilController.php:13-189`](backend/app/Http/Controllers/PerfilController.php#L13-L189)):
  - Opera exclusivamente sobre `$request->user()` (sin ID en URL).
  - Cambio de contraseña ([`PerfilController.php:100-139`](backend/app/Http/Controllers/PerfilController.php#L100-L139)): valida `Hash::check($current_password, $usuario->password_hash)` → si falla, HTTP `422`; si acierta, guarda `Hash::make($password)`.
  - Foto de perfil ([`PerfilController.php:141-190`](backend/app/Http/Controllers/PerfilController.php#L141-L190)): valida imagen ≤ 2 MB, elimina foto anterior de `disk('public')` si existe, guarda la nueva en `fotos` y audita `ACTUALIZAR_FOTO_PERFIL`.

---

### 3.2. CU-2: Catálogo Académico y Snapshot de Requisitos

* **CRUD Carreras (`CarreraController.php`)**:
  - Valida `nombre` único, `codigo`, `plan`, `tipo` (`SEMESTRAL` o `ANUAL`). Borrado lógico con `activo = false` ([`CarreraController.php:279-293`](backend/app/Http/Controllers/CarreraController.php#L279-L293)), invalida caché (`CatalogoCache::limpiarCarreras`) y audita (`CREAR_CARRERA`, `ACTUALIZAR_CARRERA`, `DESACTIVAR_CARRERA`).
  - Asignación de requisitos por carrera (`sincronizarRequisitos`, [`CarreraController.php:84-154`](backend/app/Http/Controllers/CarreraController.php#L84-L154)): valida array de requisitos UUID existentes, sincroniza `obligatorio` y `orden` en tabla pivote y audita `ACTUALIZAR_REQUISITOS_CARRERA`.
* **CRUD Gestiones (`GestionController.php`)**:
  - Valida `nombre` con regex `^[\p{L}\p{N}\/ -]+$` único por `(nombre, tipo)`, `tipo` ∈ `{SEMESTRAL, ANUAL}`, `fecha_inicio`, `fecha_fin >= fecha_inicio` y `es_vigente_manual`.
  - Si `activa = true`, desactiva las demás gestiones del mismo `tipo` dentro de `DB::transaction` ([`GestionController.php:161-165,239-244`](backend/app/Http/Controllers/GestionController.php#L239-L244)).
  - Borrado lógico con `activa = false` ([`GestionController.php:265-279`](backend/app/Http/Controllers/GestionController.php#L265-L279)).
  - Parámetro de ruta corregido a `gestion` en [`api.php:133-135`](backend/routes/api.php#L133-L135) (`->parameters(['gestiones' => 'gestion'])`).
* **CRUD Requisitos (`RequisitoController.php`)**:
  - Valida `nombre` único ≤ 150 chars, `obligatorio`, `activo`; borrado lógico `activo = false` ([`RequisitoController.php:111-125`](backend/app/Http/Controllers/RequisitoController.php#L111-L125)).
* **Snapshot de Requisitos (`RequisitosSnapshot.php`)**:
  - Excluye conceptos no documentales mediante `REQUISITOS_GENERALES_EXCLUIDOS_REGEX` (folder amarillo / boleta de pago de matrícula, [`RequisitosSnapshot.php:21,33`](backend/app/Support/RequisitosSnapshot.php#L21-L36)).
  - **Regla de selección (`paraCarrera`, líneas 38–111):**
    1. Si la carrera tiene requisitos activos vinculados en pivote → usa esos con su `obligatorio` y `orden` del pivote.
    2. Si no tiene vinculados y es Medicina (`codigo === '129'` o nombre contiene `'medicina'`) → usa los 3 requisitos específicos (`REQUISITOS_MEDICINA`, líneas 15–19, 68–88).
    3. En otro caso → usa los requisitos activos generales (excluyendo los exclusivos de Medicina).
  - **Congelado (`congelar`, líneas 113–124):** se ejecuta al crear el expediente (tanto web como ventanilla). Si `requisitos_snapshot` ya es array, no se sobreescribe; desactivar un requisito posteriormente **no afecta** expedientes ya congelados (su `documentos_recibidos` conserva `nombre_requisito_snapshot` y `obligatorio_snapshot`).
* **Endpoints Públicos (`api.php:28-34`)**:
  - `GET /catalogo/carreras` ([`CarreraController.php:23-50`](backend/app/Http/Controllers/CarreraController.php#L23-L50)) filtra `where('activo', true)`.
  - `GET /catalogo/gestiones` ([`GestionController.php:115-129`](backend/app/Http/Controllers/GestionController.php#L115-L129)) filtra `where('activa', true)` y adjunta atributo calculado `vigente`.
  - `GET /catalogo/requisitos` ([`RequisitoController.php:26-50`](backend/app/Http/Controllers/RequisitoController.php#L26-L50)) devuelve solo requisitos activos según `paraCarrera`.

---

### 3.3. CU-3: Ventanilla Rápida y Ficha UAGRM

* **Búsqueda de expediente/pre-registro (`GET /expedientes/buscar/{ci}`):** [`ExpedienteController.php:33-88`](backend/app/Http/Controllers/ExpedienteController.php#L33-L88):
  - Busca coincidencia exacta por `codigo_expediente`, `codigo_preregistro` o `postulante.ci` (o por nombre/apellido en listado [`listarPreregistrosVentanilla`](backend/app/Http/Controllers/ExpedienteController.php#L90-L181)).
  - Si no existe → HTTP `404` (el frontend habilita el botón **Registro Directo en Ventanilla — Plan B**).
  - Si existe → congela/sincroniza snapshot, adjunta vigencia de la gestión y sugerencia de ubicación física.
* **Confirmar / Formalizar en Ventanilla (`POST /expedientes/confirmar`):** [`ExpedienteController.php:379-701`](backend/app/Http/Controllers/ExpedienteController.php#L379-L701):
  - **Rama 1: Precarga de expediente existente (`id_expediente` presente, líneas 432–580):**
    1. Bloquea fila con `lockForUpdate()` y ejecuta `verificarNoCerrado()`.
    2. ¿Se solicitó cambio de carrera (`id_carrera !== expediente->id_carrera`)?
       - ¿Tiene órdenes de pago con estado distinto de `ANULADA`? → **SÍ:** HTTP `422` (`"No se puede cambiar la carrera porque el expediente ya tiene órdenes de pago activas..."`, [`ExpedienteController.php:449-453`](backend/app/Http/Controllers/ExpedienteController.php#L449-L453)).
       - **NO:** Valida que la nueva carrera esté activa, verifica compatibilidad con la gestión (o busca gestión compatible vigente, [`ExpedienteController.php:465-473`](backend/app/Http/Controllers/ExpedienteController.php#L465-L473)), exige que esa gestión esté vigente ([`ExpedienteController.php:475`](backend/app/Http/Controllers/ExpedienteController.php#L475)), actualiza `id_carrera` / `id_gestion`, actualiza el snapshot con `RequisitosSnapshot::actualizarParaCarrera` (eliminando solo documentos `PENDIENTE` sin físico ni archivo digital que ya no apliquen, [`RequisitosSnapshot.php:126-156`](backend/app/Support/RequisitosSnapshot.php#L126-L156)), **preserva `codigo_preregistro` y `codigo_expediente`** y audita `CAMBIO_CARRERA_VENTANILLA` ([`ExpedienteController.php:541`](backend/app/Http/Controllers/ExpedienteController.php#L541)).
    3. ¿Gestión incompatible o no vigente? → HTTP `422` ([`ExpedienteController.php:488-496`](backend/app/Http/Controllers/ExpedienteController.php#L488-L496)).
    4. Si no tenía `codigo_expediente`, genera `EXP-AAAA-XXXX` usando el año de la gestión ([`ExpedienteController.php:836-845`](backend/app/Http/Controllers/ExpedienteController.php#L836-L845)); guarda Ficha UAGRM (`guardarFicha`) y asigna gabinete si `asignar_gabinete=true`.
  - **Rama 2: Registro Directo en Ventanilla — Plan B (sin `id_expediente`, líneas 581–699):**
    1. Valida carrera activa y compatibilidad carrera–gestión ([`ExpedienteController.php:601`](backend/app/Http/Controllers/ExpedienteController.php#L601)).
    2. Exige que la gestión esté **vigente** (`CalendarioGestion::estaVigente($gestion)`) → si no, HTTP `422` ([`ExpedienteController.php:607`](backend/app/Http/Controllers/ExpedienteController.php#L607)).
    3. Busca o crea `Postulante` por `ci`, genera `EXP-AAAA-XXXX` con `CodigoGenerador::siguienteParaGestion('EXP', $gestion)` (`pg_advisory_xact_lock`, 4 dígitos, [`CodigoGenerador.php:43-62`](backend/app/Support/CodigoGenerador.php#L43-L62)), crea expediente con `origen = 'VENTANILLA'`, `estado = 'PRE_REGISTRADO'` ([`ExpedienteController.php:651-652`](backend/app/Http/Controllers/ExpedienteController.php#L651-L652)), congela snapshot y registra ubicación física si `asignar_gabinete=true`.
* *(Nota sobre Ficha Oficial UAGRM: La ficha solo se llena, edita y revisa en pantalla; los endpoints y botones de descarga en PDF `/ficha-pdf` fueron retirados explícitamente.)*

---

### 3.4. CU-4: Revisión de Documentos

* **Marcar recibido físico (`PUT /documentos/{id}/recibido`):** [`DocumentoController.php:102-148`](backend/app/Http/Controllers/DocumentoController.php#L102-L148):
  - Exige expediente no cerrado (`verificarNoCerrado()`).
  - Si `recibido_fisico === true` → `estado = 'RECIBIDO'`.
  - Si `recibido_fisico === false` y `estado !== 'VALIDADO'` → `estado = 'PENDIENTE'`.
  - Recalcula estado del expediente y audita `marcar_documento_recibido` / `marcar_documento_no_recibido`.
* **Validar documento (`PUT /documentos/{id}/validar`):** [`DocumentoController.php:150-235`](backend/app/Http/Controllers/DocumentoController.php#L150-L235):
  - Exige `permiso:validar_documentos`.
  - Si ya está `VALIDADO` → retorna 200 idempotente.
  - **Regla de recepción previa ([`DocumentoController.php:178-181`](backend/app/Http/Controllers/DocumentoController.php#L178-L181)):** si no viene `recibido_fisico=true` en el request Y el documento no tiene `recibido_fisico=true` ni estado en `['RECIBIDO', 'OBSERVADO']` → HTTP `422` (en el frontend `RevisionDocumentos.jsx`, el botón Aprobar se deshabilita si no está recibido/observado).
  - Cambia a `estado = 'VALIDADO'`, registra `id_validador` y `fecha_validacion`, resuelve alertas `DOCUMENTO_OBSERVADO` del documento (y todas las del expediente si ya no quedan otros documentos observados, líneas 202–215), recalcula estado del expediente y audita `validar_documento`. En la vista `RevisionDocumentos.jsx`, el documento pasa automáticamente a la subpestaña **Aprobados**.
* **Observar documento (`PUT /documentos/{id}/observar`):** [`DocumentoController.php:237-288`](backend/app/Http/Controllers/DocumentoController.php#L237-L288):
  - Exige `observacion`/`motivo` (≤ 1000 chars), pasa a `estado = 'OBSERVADO'`, dispara evento `DocumentoObservado` (genera `Alerta` y envía correo de observación) y recalcula el expediente a `OBSERVADO`.
* **Adjuntar archivo / Documento adicional (`POST /documentos/{id}/adjuntar`, `POST /expedientes/{id}/documentos-adicionales`):** [`DocumentoController.php:290-375`](backend/app/Http/Controllers/DocumentoController.php#L290-L375):
  - Valida `mimes:pdf,jpg,jpeg,png,webp` y `max:5120` (5 MB); almacena en `Storage::disk('local')` bajo `documentos/{id_expediente}` ([`DocumentoController.php:309,348`](backend/app/Http/Controllers/DocumentoController.php#L309)).
* **Descarga / Vista previa segura (`GET /documentos/{id}/archivo`):** [`DocumentoController.php:377-407`](backend/app/Http/Controllers/DocumentoController.php#L377-L407):
  - Protegido con `auth:sanctum` + `permiso:ver_ventanilla`, valida path traversal (`str_contains($ruta, '..')`), sirve únicamente desde `Storage::disk('local')` (sin fallback a `public`) y audita `descarga_documento`. En `RevisionDocumentos.jsx:1052,1077`, la vista previa se abre en un modal dentro de la misma página usando `obtenerBlobAutenticado` (Blob URL para PDF/imagen).
* **Formulario completo (`FormularioController.php`):** [`FormularioController.php:17-199`](backend/app/Http/Controllers/FormularioController.php#L17-L199):
  - `actualizar` (`operar_ventanilla`): verifica no cerrado, normaliza datos con `FichaUagrmData`, guarda y audita `ACTUALIZAR_FICHA_UAGRM`.
  - `aprobar` (`validar_documentos`): marca formulario `APROBADO`, recalcula expediente y audita `APROBAR_FORMULARIO`.
  - `observar` (`validar_documentos`): marca formulario `OBSERVADO` con motivo, recalcula expediente a `OBSERVADO` y audita `OBSERVAR_FORMULARIO`.

---

### 3.5. CU-5: Pagos, Órdenes de Pago, Recibos y PDF

#### A. Emisión Secuencial y Conceptos Libres (`PagoController.php`)
* **Generar con conceptos libres (`POST /ordenes-pago` sin `etapa_orden`/`modalidad_pago`):** [`PagoController.php:102-188`](backend/app/Http/Controllers/PagoController.php#L102-L188):
  - Valida `id_concepto.*` activos; bloquea (`422`) si algún concepto tiene una modalidad específica distinta a la de la carrera del expediente ([`PagoController.php:131-151`](backend/app/Http/Controllers/PagoController.php#L131-L151)).
* **Emisión Secuencial (`emitirOrden`, [`PagoController.php:190-354`](backend/app/Http/Controllers/PagoController.php#L190-L354)):**
  - **Restricción de modalidad por carrera:** calcula `$modalidadEsperada = PagosSecuenciales::detectarModalidad($expediente)` ([`PagosSecuenciales.php:36-52`](backend/app/Support/PagosSecuenciales.php#L36-L52): Medicina → `MEDICINA`; `carrera.tipo === 'ANUAL'` → `ANUALIZADA`; resto → `SEMESTRALIZADA`). Si `$modalidad !== $modalidadEsperada` → HTTP `422` ([`PagoController.php:229-238`](backend/app/Http/Controllers/PagoController.php#L229-L238)). En frontend [`OrdenesPago.jsx:1514-1545`](frontend/src/pages/admin/OrdenesPago.jsx#L1514-L1545), el campo aparece bloqueado si la carrera define modalidad.
  - **Si `etapa === 1` (Orden 1):** [`PagoController.php:242-253`](backend/app/Http/Controllers/PagoController.php#L242-L253)
    - ¿`orden1_aceptada` es true? → HTTP `422` (no se duplica Orden 1 pagada).
    - ¿Existe Orden 1 pendiente? → HTTP `422` (debe registrarse recibo o anularse primero).
    - **NO →** Toma conceptos activos de `etapa=1` + `modalidad` ([`PagosSecuenciales.php:63-103`](backend/app/Support/PagosSecuenciales.php#L63-L103)); en Medicina CUP permite descripción editable.
  - **Si `etapa === 2` (Orden 2):** [`PagoController.php:254-288`](backend/app/Http/Controllers/PagoController.php#L254-L288)
    - ¿`orden1_aceptada` es true (Orden 1 `PAGADA` con recibo `VALIDADO`)? → **NO:** HTTP `422` ([`PagoController.php:255-259`](backend/app/Http/Controllers/PagoController.php#L255-L259)).
    - ¿Ya existe Orden 2 pagada o pendiente? → HTTP `422`.
    - ¿La modalidad es `MEDICINA` (CUP)? → Exige `aprobado_cupo_medicina === true` ([`PagoController.php:273-279`](backend/app/Http/Controllers/PagoController.php#L273-L279)) Y `monto_variable > 0` ([`PagoController.php:281-286`](backend/app/Http/Controllers/PagoController.php#L281-L286)); si falla cualquiera → HTTP `422`.

#### B. Ciclo de Recibos y Anulación
* **Confirmar pago en ventanilla (`POST /ordenes-pago/{id}/confirmar-pago`):** [`PagoController.php:356-453`](backend/app/Http/Controllers/PagoController.php#L356-L453):
  - Exige `permiso:registrar_recibos`. Bloquea si orden es `PAGADA` o `ANULADA` (`422`).
  - Crea o actualiza el recibo directamente a `estado = 'VALIDADO'` con monto = `orden.monto_total` y actualiza la orden a `estado = 'PAGADA'`.
* **Validar recibo (`PUT /recibos/{id}/validar`):** [`PagoController.php:455-524`](backend/app/Http/Controllers/PagoController.php#L455-L524):
  - Exige `permiso:validar_recibos`. Bloquea si orden es `ANULADA` o recibo ya está `VALIDADO`.
  - **Separación de funciones ([`PagoController.php:475-498`](backend/app/Http/Controllers/PagoController.php#L475-L498)):** si `recibo.id_usuario_registra === $idUsuarioActual`, rechaza con HTTP `422` (quien registra el recibo no puede auto-validarlo cuando proviene de registro pendiente).
* **Observar recibo (`PUT /recibos/{id}/observar`):** [`PagoController.php:526-562`](backend/app/Http/Controllers/PagoController.php#L526-L562) → prohibido si ya está `VALIDADO` (`422`); pasa a `OBSERVADO` con motivo.
* **Corregir recibo (`PUT /recibos/{id}/corregir`):** [`PagoController.php:564-622`](backend/app/Http/Controllers/PagoController.php#L564-L622) → prohibido si está `VALIDADO` (`422`); permite corregir número/monto antes de validar.
* **Anular orden (`PUT /ordenes-pago/{id}/anular`):** [`PagoController.php:624-671`](backend/app/Http/Controllers/PagoController.php#L624-L671) → exige `motivo`, prohibido si ya `ANULADA`, `PAGADA` o tiene recibo `VALIDADO` (`422`).

#### C. PDF de Orden de Pago y Configuración de Órdenes
* **PDF oficial (`GET /ordenes-pago/{id}/pdf`):** [`PagoController.php:64-89`](backend/app/Http/Controllers/PagoController.php#L64-L89) y [`orden_pago.blade.php:295-437`](backend/resources/views/pdf/orden_pago.blade.php#L295-L437):
  - En [`OrdenesPago.jsx:260,285`](frontend/src/pages/admin/OrdenesPago.jsx#L260), **Imprimir** carga `/ordenes-pago/{id}/pdf?inline=1` vía Blob autenticado en modal; **Descargar PDF** descarga el archivo.
  - Diferencia Etapa 1 (Matrícula / Inscripción CUP) vs Etapa 2 (Valores Universitarios).
  - En Etapa 2, `COD. CARRERA` muestra `codigo - plan`, `MODALIDAD INGRESO` muestra el nombre completo de la gestión (`$orden->expediente?->gestion?->nombre`, ej. `1/2027` o `2/2027`, líneas 311–318, 437), y `N° DE REGISTRO` rechaza valores con prefijo `DEMO-`, `EXP-` o `PRE-` mostrando una línea en blanco si el estudiante aún no tiene número asignado ([`orden_pago.blade.php:326`](backend/resources/views/pdf/orden_pago.blade.php#L326)).
* **Configuración de Órdenes (`GET /ordenes-pago/configuracion`, `POST/PUT/DELETE /conceptos-pago`):** [`PagoController.php:50`](backend/app/Http/Controllers/PagoController.php#L50), [`ConceptoPagoController.php:31-175`](backend/app/Http/Controllers/ConceptoPagoController.php#L31-L175):
  - Permite editar montos/nombres, agregar conceptos por `(etapa, modalidad)` y desactivarlos (`activo = false`). Las órdenes ya emitidas conservan su snapshot histórico de montos y nombres en la tabla pivote `detalle_orden_pago`.

---

### 3.6. CU-6: Archivo Físico por Gabinete

* **Registrar ubicación (`POST /archivo/ubicacion`):** [`ArchivoController.php:19-75`](backend/app/Http/Controllers/ArchivoController.php#L19-L75):
  - Exige `permiso:operar_ventanilla`, busca sugerencia estándar FICH (`Carrera Código-Plan` + inicial de apellido en `ArchivoFisicoSugerencia`), guarda o actualiza `ubicacion_archivo` en `estado = 'EN_ARCHIVO'` (o conserva `PRESTADO` si ya estaba prestado) y audita.
* **Registrar préstamo (`POST /archivo/prestamo`):** [`ArchivoController.php:77-151`](backend/app/Http/Controllers/ArchivoController.php#L77-L151):
  - Valida `prestado_a` y `motivo`. Si el expediente no tiene ubicación registrada o `ubicacion.estado === 'PRESTADO'` → HTTP `422` ([`ArchivoController.php:114-120`](backend/app/Http/Controllers/ArchivoController.php#L114-L120)). Caso contrario, crea registro `PRESTADO`, pasa `ubicacion.estado = 'PRESTADO'` y audita `registrar_prestamo_expediente`.
* **Registrar devolución (`PUT /archivo/devolucion/{id}`):** [`ArchivoController.php:153-194`](backend/app/Http/Controllers/ArchivoController.php#L153-L194):
  - Si `prestamo.estado === 'DEVUELTO'` → HTTP `422`. Caso contrario, actualiza préstamo a `DEVUELTO`, ubicación a `EN_ARCHIVO` y audita `registrar_devolucion_expediente`.
* **Etiqueta PDF (`GET /archivo/etiqueta/{id}`) y Movimientos (`GET /archivo/movimientos`):** [`ArchivoController.php:196-325`](backend/app/Http/Controllers/ArchivoController.php#L196-L325):
  - Si no tiene ubicación física registrada → HTTP `422` y audita el rechazo; si existe, genera `pdf.etiqueta_expediente`. `movimientos` retorna los últimos préstamos/devoluciones para el modal de historial.

---

### 3.7. CU-7: Seguimiento y Cierre de Expediente

* **Evaluación del semáforo de 6 condiciones (`evaluar`, [`SeguimientoController.php:282-344`](backend/app/Http/Controllers/SeguimientoController.php#L282-L344)):**
  1. `formulario`: `Formulario` del expediente en estado `APROBADO`.
  2. `documentos`: todos los requisitos obligatorios activos del snapshot tienen `DocumentoRecibido.estado === 'VALIDADO'`.
  3. `documentos_sin_observaciones`: ningún documento del expediente tiene estado `OBSERVADO`.
  4. `pagos`: existe al menos una `OrdenPago` `PAGADA` con `Recibo` `VALIDADO`, Y **no existen** órdenes `PENDIENTE` ni recibos `PENDIENTE`/`OBSERVADO` en órdenes activas/pagadas ([`SeguimientoController.php:306-317`](backend/app/Http/Controllers/SeguimientoController.php#L306-L317)).
  5. `archivo`: `UbicacionArchivo` del expediente en `estado = 'EN_ARCHIVO'` (una carpeta prestada bloquea el cierre).
  6. `alertas`: 0 registros en `alertas` con `resuelta = false`.
* **Cierre (`POST /expedientes/{id}/cerrar`):** [`SeguimientoController.php:74-135`](backend/app/Http/Controllers/SeguimientoController.php#L74-L135):
  - Requiere `permiso:cerrar_expedientes` (`Encargado`).
  - ¿Ya está en `LISTO_REGISTRO`? → HTTP `422`.
  - ¿Alguna de las 6 condiciones es falsa (`faltantes !== []`)? → HTTP `422` con detalle exacto de faltantes.
  - **Las 6 en verde →** `estado = 'LISTO_REGISTRO'`, registra historial, audita `CERRAR_EXPEDIENTE` y envía correo `AvisoExpedienteListo`. A partir de aquí, `Expediente::verificarNoCerrado()` ([`Expediente.php:96-103`](backend/app/Models/Expediente.php#L96-L103)) bloquea modificaciones de formulario, documentos y pagos.
* **Reapertura (`POST /expedientes/{id}/reabrir`):** [`SeguimientoController.php:137-189`](backend/app/Http/Controllers/SeguimientoController.php#L137-L189):
  - Requiere `permiso:reabrir_expedientes` (`Encargado`) y `motivo` obligatorio (5 a 500 caracteres).
  - Si no está en `LISTO_REGISTRO` → HTTP `422`. Si lo está, recalcula estado según documentos/formulario (`recalcularEstadoSegunCotejo`), registra historial y audita `REABRIR_EXPEDIENTE`.

---

### 3.8. CU-9: Pre-Registro Web y Consulta Pública

* **Pre-registro público (`POST /preregistro`, `throttle:10,1`):** [`PreregistroController.php:36-290`](backend/app/Http/Controllers/PreregistroController.php#L36-L290):
  - Valida ficha UAGRM, carrera activa, gestión activa y archivos digitales (`pdf,jpg,jpeg,png,webp`).
  - Evalúa compatibilidad carrera–gestión ([`PreregistroController.php:125`](backend/app/Http/Controllers/PreregistroController.php#L125)) → incompatible: HTTP `422`.
  - Evalúa si la gestión está vencida ([`PreregistroController.php:131`](backend/app/Http/Controllers/PreregistroController.php#L131)) → vencida: HTTP `422`.
  - Si la gestión aún no inicia (anticipada): permite el pre-registro marcando `$pendienteVigencia = true` ([`PreregistroController.php:138-139`](backend/app/Http/Controllers/PreregistroController.php#L138-L139)).
  - Genera `PRE-AAAA-XXXX` y `EXP-AAAA-XXXX` con año de la gestión ([`PreregistroController.php:176-178`](backend/app/Http/Controllers/PreregistroController.php#L176-L178)), congela snapshot ([`PreregistroController.php:236`](backend/app/Http/Controllers/PreregistroController.php#L236)) y guarda documentos adjuntos en `disk('local')` ([`PreregistroController.php:252`](backend/app/Http/Controllers/PreregistroController.php#L252)).
* **Consulta pública y Comprobante QR (`GET /consulta/estado`, `GET /consulta/estado-publico`, `GET /consulta/{codigo}/pdf`):** [`PreregistroController.php:295-469`](backend/app/Http/Controllers/PreregistroController.php#L295-L469):
  - Protegida con `throttle:10,1` / `throttle:5,1`. Exige coincidencia de `C.I.` + `código` (`PRE-` o `EXP-`) → si no coincide, HTTP `404` sin filtrar existencia de terceros.
  - Devuelve estado legible, línea de tiempo simplificada, detalle de documentos/órdenes y comprobante PDF con código QR (`QrCodePng::base64`).
* **Subsanación pública (`POST /preregistro/subsanar`, `throttle:5,1`):** [`PreregistroController.php:605-740`](backend/app/Http/Controllers/PreregistroController.php#L605-L740):
  - Valida `C.I.` + `código`; exige que el documento pertenezca al expediente y esté en `OBSERVADO`; guarda el nuevo archivo en `disk('local')` ([`PreregistroController.php:666`](backend/app/Http/Controllers/PreregistroController.php#L666)), recalcula estado del expediente y audita `corregir_observacion_publica`.
* **Simulación pública de pago (`POST /consulta/simular-pago`, `throttle:5,1`):** [`PreregistroController.php:471-603`](backend/app/Http/Controllers/PreregistroController.php#L471-L603):
  - Simula pago sin valor financiero real sobre una orden `PENDIENTE` asociada al expediente verificado por `C.I. + código` y registra auditoría `SIMULAR_PAGO`.

---

### 3.9. Transversal: Gestiones Académicas (`CalendarioGestion.php`)

* **Cálculo de vigencia (`estaVigente`, [`CalendarioGestion.php:54-69`](backend/app/Support/CalendarioGestion.php#L54-L69)):**
  1. ¿`es_vigente_manual === true` (override manual)? → **Vigente** (`true`), y `estaVencida` retorna `false` ([`CalendarioGestion.php:73`](backend/app/Support/CalendarioGestion.php#L73)).
  2. ¿Falta `fecha_inicio` o `fecha_fin`? → **No vigente** (`false`).
  3. ¿`fecha_inicio <= hoy <= fecha_fin`? → **SÍ:** Vigente; si `hoy > fecha_fin` → **Vencida** (`estaVencida = true`); si `hoy < fecha_inicio` → **Anticipada** (no vigente aún, no vencida).
* **Compatibilidad Carrera ↔ Gestión (`esCompatible`, [`CalendarioGestion.php:128-171`](backend/app/Support/CalendarioGestion.php#L128-L171)):**
  - Extrae semestre (`1` o `2`) desde `nombreGestion` (`1/2027`, `2/2027`, etc.).
  - **Medicina (`esMedicina($carrera)`):** solo `semestre === 1` y (`tipoGestion === null || 'ANUAL'`).
  - **Carrera `ANUAL`:** solo `semestre === 1` y (`tipoGestion === null || 'ANUAL'`).
  - **Carrera `SEMESTRAL`:** admite `semestre` ∈ `{1, 2}` y (`tipoGestion === null || 'SEMESTRAL'`).
* **Sincronización (`sincronizarVigentes`, [`CalendarioGestion.php:236-330`](backend/app/Support/CalendarioGestion.php#L236-L330)):**
  - Ejecutable vía comando Artisan `php artisan gestiones:sincronizar-vigente {--fecha=} {--dry-run}` ([`SincronizarGestionVigente.php:11-45`](backend/app/Console/Commands/SincronizarGestionVigente.php#L11-L45)) o botón UI (`POST /gestiones/sincronizar-vigente`).
  - Agrupa las gestiones vigentes en la fecha evaluada por `tipo` (`SEMESTRAL` / `ANUAL`), activa las ganadoras y **desactiva las demás gestiones activas, incluidas las de tipos sin ganadora vigente** (blindaje de mediados de año cuando solo `2/YYYY SEMESTRAL` está vigente y `1/YYYY ANUAL` ya venció, [`CalendarioGestion.php:291-308`](backend/app/Support/CalendarioGestion.php#L291-L308)).
* **Consultas históricas:** `GET /api/gestiones` (`api.php:51-52`) permite consultar todas las gestiones (activas e inactivas/vencidas) en Dashboard, Auditoría, Reportes y Exportación Excel sin bloquear registros históricos.

---

### 3.10. Transversal: Seguridad

* **Autenticación Bearer + Expiración:** `SANCTUM_STATEFUL_DOMAINS=` vacío, `'stateful' => []` ([`sanctum.php:20`](backend/config/sanctum.php#L20)), `'expiration' => env('SANCTUM_EXPIRATION', 480)` ([`sanctum.php:47`](backend/config/sanctum.php#L47)) persistido en `personal_access_tokens.expires_at`.
* **RBAC:** 73 rutas internas bajo `auth:sanctum` + `permiso:...` ([`api.php:48-192`](backend/routes/api.php#L48-L192)); 0 rutas de escritura internas sin autenticación.
* **Rate Limiting:** `throttle:5,1` por IP en `/login` + `RateLimiter` `login:{ci}|{ip}` (5 intentos / 60 s → `429`); `throttle:5,1` / `10,1` / `30,1` en endpoints públicos.
* **Restricción UUID en rutas:** `AppServiceProvider::boot()` ([`AppServiceProvider.php:17-25`](backend/app/Providers/AppServiceProvider.php#L17-L25)) aplica regex UUID canónico a `id`, `id_expediente`, `carrera`, `gestion` y `requisito` → IDs inválidos devuelven `404` en lugar de `500 SQLSTATE[22P02]`.
* **CORS acotado:** [`cors.php:4-14`](backend/config/cors.php#L4-L14) restringe `allowed_origins` desde `CORS_ALLOWED_ORIGINS`, `allowed_methods` a `GET, POST, PUT, PATCH, DELETE, OPTIONS`, `allowed_headers` a `Content-Type, Authorization, Accept, X-Requested-With, X-Visit-Session` y `'supports_credentials' => false`.
* **Cabeceras de seguridad:** [`SecurityHeadersMiddleware.php:11-25`](backend/app/Http/Middleware/SecurityHeadersMiddleware.php#L11-L25) registrado globalmente en [`bootstrap/app.php:22`](backend/bootstrap/app.php#L22) añade `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` y `Strict-Transport-Security` en HTTPS/`production`.
* **Documentos privados:** almacenamiento exclusivo en `Storage::disk('local')` ([`DocumentoController.php:309,348,391`](backend/app/Http/Controllers/DocumentoController.php#L391), [`PreregistroController.php:252,666`](backend/app/Http/Controllers/PreregistroController.php#L252)), sin enlaces `/storage/` para documentos de postulantes ni `?token=` en URLs.
* **Auditoría y variables de entorno:** `Auditoria::registrar()` registra eventos sensibles con `ip` y `user_agent`; `.env` excluido en raíz `.gitignore`, `backend/.gitignore` y `frontend/.gitignore`; plantilla productiva en `backend/.env.production.example` (`APP_DEBUG=false` para producción, `APP_DEBUG=true` conservado solo en `backend/.env` local).

---

### 3.11. Módulos Adicionales Implementados en el Código ("¿Qué más hay?")

Además de los CU centrales, el código implementa cuatro capacidades transversales con reglas propias:

1. **CU-8 Reportes, Dashboard Adaptativo y Bitácora de Auditoría (`DashboardController.php`, `ReporteController.php`, `AuditoriaController.php`):**
   - **Dashboard adaptativo ([`DashboardController.php:39-53`](backend/app/Http/Controllers/DashboardController.php#L39-L53)):** determina el perfil (`ENCARGADO`, `AUTORIDAD`, `APOYO_FINANCIERO`, `APOYO_OPERATIVO`) y habilita secciones según permisos del usuario; por defecto filtra por gestiones activas vigentes, o todas si `id_gestion === 'TODAS'`.
   - **Reportes (`operativos`, `financieros`, `accesos`) y exportaciones:** cada tipo está protegido con su permiso granular (`ver_reportes_operativos`, `ver_reportes_financieros`, `ver_reportes_accesos`), exporta PDF y Excel, y audita cada consulta/descarga.
   - **Auditoría ([`AuditoriaController.php:13-95`](backend/app/Http/Controllers/AuditoriaController.php#L13-L95)):** paginación de 50 registros, métricas agregadas de logins exitosos/fallidos, IPs únicas, recursos más accedidos, páginas más visitadas y exportación PDF.
2. **Buscador Global Administrativo (`GET /api/buscar`, `BusquedaController.php`):**
   - Bajo `permiso:ver_ventanilla` ([`api.php:80`](backend/routes/api.php#L80)), busca simultáneamente (`ilike`) en **Postulantes** (CI, nombres, apellidos), **Expedientes** (`PRE-` / `EXP-`), **Carreras** (nombre) y **Órdenes/Recibos** (`numero_orden` / `numero_recibo`), enlazando directo a la vista correspondiente y registrando auditoría `buscar_global` ([`BusquedaController.php:28-96`](backend/app/Http/Controllers/BusquedaController.php#L28-L96)).
3. **Eventos, Listeners y Notificaciones por Correo:**
   - `DocumentoObservado` → `GenerarAlertaDocumento` (crea alerta `DOCUMENTO_OBSERVADO` y envía correo `AvisoDocumentoObservado`).
   - `ExpedienteEstadoCambiado` → `RegistrarAuditoriaExpediente` (registra transición de estado en auditoría).
   - Emisión de orden y cierre de expediente → `AvisoOrdenPago` y `AvisoExpedienteListo` (con `try/catch` logueado sin abortar la operación principal, [`PagoController.php:682-693`](backend/app/Http/Controllers/PagoController.php#L682-L693), [`SeguimientoController.php:270-279`](backend/app/Http/Controllers/SeguimientoController.php#L270-L279)).
4. **Contador de Visitas Persistente por Página y Sesión (`VisitaController.php`, `ContadorVisitasMiddleware.php`):**
   - Normaliza UUIDs de rutas a `:id`, registra una visita única por sesión (`X-Visit-Session`) y ruta normalizada, protegido con `throttle:30,1` en `POST /api/visitas/registrar` ([`api.php:26`](backend/routes/api.php#L26)).

---

## 4. Matrices de Decisión Resumidas

### 4.1. Compatibilidad Carrera ↔ Gestión (`CalendarioGestion.php:128-171`)

| Tipo de Carrera | Gestión `1/YYYY (SEMESTRAL)` | Gestión `2/YYYY (SEMESTRAL)` | Gestión `1/YYYY (ANUAL)` | Gestión `2/YYYY (ANUAL)` | Gestión Vencida (sin override) | Gestión Anticipada (no iniciada) |
| --- | :---: | :---: | :---: | :---: | --- | --- |
| **SEMESTRAL** (Sistemas, Redes, etc.) | Compatible | Compatible | Incompatible (`422`) | Incompatible (`422`) | Bloqueada (`422`) | Web: SÍ (anticipada) / Ventanilla: NO (`422`) |
| **ANUAL** (p. ej. Derecho / anualizadas) | Incompatible (`422`) | Incompatible (`422`) | Compatible | Incompatible (`422`) | Bloqueada (`422`) | Web: SÍ (anticipada) / Ventanilla: NO (`422`) |
| **MEDICINA** (`codigo='129'` o nombre "medicina") | Incompatible (`422`) | Incompatible (`422`) | Compatible | Incompatible (`422`) | Bloqueada (`422`) | Web: SÍ (anticipada) / Ventanilla: NO (`422`) |

### 4.2. Estados del Expediente y Transiciones (`Expediente.php:105-135`, `SeguimientoController.php:74-189`)

| Estado | Cuándo se asigna | ¿Editable? | Transiciones permitidas |
| --- | --- | :---: | --- |
| **`PRE_REGISTRADO`** | Al crear por Web (`PreregistroController`) o Ventanilla directa (`ExpedienteController`), o mientras falte validar obligatorios o aprobar formulario. | SÍ | → `OBSERVADO` (si se observa doc o formulario)<br>→ `APROBADO` (obligatorios `VALIDADO` + formulario `APROBADO`) |
| **`OBSERVADO`** | Existe al menos 1 documento en `OBSERVADO` o formulario en `OBSERVADO`. | SÍ | → `PRE_REGISTRADO` / `APROBADO` (tras validar docs corregidos y aprobar formulario) |
| **`APROBADO`** | Todos los requisitos obligatorios del snapshot están `VALIDADO`, 0 observados y formulario `APROBADO`. | SÍ | → `OBSERVADO` (si se observa algo)<br>→ `LISTO_REGISTRO` (cierre CU-7 con 6 condiciones en verde) |
| **`LISTO_REGISTRO`** | Cierre formal ejecutado (`POST /expedientes/{id}/cerrar`). | **NO** (`verificarNoCerrado()`) | → Solo mediante reapertura (`POST /expedientes/{id}/reabrir` + motivo, recalcula estado) |

### 4.3. Estados de Documento (`DocumentoController.php:102-288`)

| Estado | Disparador | Condición requerida | Efecto colateral |
| --- | --- | --- | --- |
| **`PENDIENTE`** | Creación por snapshot o desmarcar físico (`recibido_fisico=false`) | No estar `VALIDADO` al desmarcar | Recalcula expediente |
| **`RECIBIDO`** | Toggle `recibido_fisico=true` | Expediente no cerrado | Habilita botón Validar/Aprobar en UI |
| **`VALIDADO`** | `PUT /documentos/{id}/validar` | `recibido_fisico=true` o estado en `{RECIBIDO, OBSERVADO}` | Resuelve alerta `DOCUMENTO_OBSERVADO`; mueve a pestaña "Aprobados" |
| **`OBSERVADO`** | `PUT /documentos/{id}/observar` | Motivo/observación obligatorio (≤ 1000 chars) | Crea `Alerta`, envía email, expediente pasa a `OBSERVADO` |

### 4.4. Estados de Orden de Pago y Recibo (`PagoController.php`)

| Entidad | Estado | Cómo llega ahí | Acciones permitidas / bloqueos |
| --- | --- | --- | --- |
| **OrdenPago** | **`PENDIENTE`** | Emisión Orden 1 o Orden 2 | Permite confirmar pago, registrar recibo o anular (`motivo` requerido). |
| **OrdenPago** | **`PAGADA`** | Confirmar pago o validar recibo | **Bloqueada:** no permite anular ni re-emitir la misma etapa. |
| **OrdenPago** | **`ANULADA`** | `PUT /ordenes-pago/{id}/anular` | Solo desde `PENDIENTE` sin recibo `VALIDADO`; habilita re-emitir esa etapa. |
| **Recibo** | **`PENDIENTE`** | Recibo registrado pendiente de validación | Permite validar (por **otro** usuario), observar o corregir. |
| **Recibo** | **`OBSERVADO`** | `PUT /recibos/{id}/observar` | Bloquea cierre CU-7; permite corregir o validar. |
| **Recibo** | **`VALIDADO`** | `confirmarPago` o `validarRecibo` | **Inmutable:** no se puede observar, corregir ni anular su orden. |

### 4.5. Roles → Permisos → Capacidades Principales (`RolesSeeder.php`, `PermisosSeeder.php`, `api.php`)

| Rol | Permisos asignados | Módulos / Rutas habilitadas | Restricciones clave |
| --- | --- | --- | --- |
| **Decano** | `ver_dashboard`, `ver_catalogo`, `ver_reportes_operativos`, `ver_reportes_financieros`, `ver_reportes_accesos`, `ver_auditoria` | Dashboard ejecutivo, Catálogo (solo lectura), Reportes (Operativos, Financieros, Accesos), Auditoría, Perfil | Sin mutación operativa ni gestión de usuarios |
| **Vicedecano** | Idéntico a Decano (6 permisos de supervisión) | Dashboard ejecutivo, Catálogo (solo lectura), Reportes, Auditoría, Perfil | Sin mutación operativa ni gestión de usuarios |
| **Encargado** | **Todos los 18 permisos** | Ventanilla, Revisión, Pagos (emitir/validar/anular/configurar), Archivo, Seguimiento, **Cierre y Reapertura**, Catálogo (CRUD), Usuarios/Roles, Reportes, Auditoría | Acceso total administrativo y operativo |
| **Apoyo Técnico** | `ver_dashboard`, `ver_catalogo`, `ver_ventanilla`, `operar_ventanilla`, `validar_documentos`, `registrar_recibos`, `ver_reportes_operativos` | Dashboard operativo, Ventanilla, Revisión y validación documental, **Registrar recibos** (sin emitir/anular órdenes), Archivo físico, Reportes operativos | No emite ni anula órdenes, no valida recibos de terceros, no cierra ni reabre expedientes, no gestiona usuarios/catálogo |
| **Postulante (Público)** | Sin login (acceso por `C.I. + Código` con `throttle`) | `/preregistro`, `/consulta`, `/oferta`, descarga Comprobante QR PDF, subsanación observados, simulación pago | No accede a rutas internas ni archivos de otros postulantes |

### 4.6. Códigos `PRE` y `EXP` (`CodigoGenerador.php:11-63`)

| Aspecto | Regla implementada | Evidencia |
| --- | --- | --- |
| **Formato** | `{PRE\|EXP}-{AAAA}-{XXXX}` (4 dígitos con ceros a la izquierda) | [`CodigoGenerador.php:27,62`](backend/app/Support/CodigoGenerador.php#L27-L62) |
| **Año (`AAAA`)** | Extraído de `gestion->nombre` (ej. `1/2027` y `2/2027` → ambos usan `2027`) | [`CodigoGenerador.php:11-24`](backend/app/Support/CodigoGenerador.php#L11-L24) |
| **Concurrencia** | `SELECT pg_advisory_xact_lock(hashtext('PRE-2027'))` dentro de `DB::transaction` | [`CodigoGenerador.php:43`](backend/app/Support/CodigoGenerador.php#L43) |
| **Reinicio** | Anual por prefijo+año (no se reinicia entre `1/YYYY` y `2/YYYY`) | [`CodigoGenerador.php:41,45`](backend/app/Support/CodigoGenerador.php#L41-L45) |

### 4.7. Condiciones de Cierre — Semáforo CU-7 (`SeguimientoController.php:282-344`)

| # | Clave | Condición exacta para estar en VERDE (`true`) | Bloquea cierre si falla |
| :-: | --- | --- | :---: |
| 1 | `formulario` | `Formulario.estado === 'APROBADO'` | SÍ (`422`) |
| 2 | `documentos` | Todos los requisitos obligatorios activos del snapshot tienen `DocumentoRecibido.estado === 'VALIDADO'` | SÍ (`422`) |
| 3 | `documentos_sin_observaciones` | Cero documentos del expediente en estado `OBSERVADO` | SÍ (`422`) |
| 4 | `pagos` | Existe orden `PAGADA` con recibo `VALIDADO`, Y cero órdenes `PENDIENTE`, Y cero recibos `PENDIENTE`/`OBSERVADO` | SÍ (`422`) |
| 5 | `archivo` | `UbicacionArchivo.estado === 'EN_ARCHIVO'` | SÍ (`422`) |
| 6 | `alertas` | Cero filas en `alertas` del expediente con `resuelta === false` | SÍ (`422`) |

---

## 5. Casos Borde y Excepciones Documentadas

| Caso borde | Comportamiento real en el sistema | HTTP | Evidencia |
| --- | --- | :-: | --- |
| **Gestión no vigente** | En Web: si está vencida → rechaza (`422`); si es anticipada → permite pre-registro (`pendienteVigencia=true`). En Ventanilla (confirmar o Plan B): exige vigente u override manual (`es_vigente_manual=true`), si no rechaza. | `422` / `201` | [`PreregistroController.php:131-139`](backend/app/Http/Controllers/PreregistroController.php#L131-L139), [`ExpedienteController.php:475,494,607`](backend/app/Http/Controllers/ExpedienteController.php#L475) |
| **Carrera ANUAL o Medicina en `2/YYYY`** | Rechaza el pre-registro, confirmación o cambio de carrera indicando que solo admiten `1/YYYY` anualizada. | `422` | [`CalendarioGestion.php:145-183`](backend/app/Support/CalendarioGestion.php#L145-L183) |
| **Modalidad de pago incorrecta** | Si se intenta emitir orden secuencial o libre con modalidad/concepto de otra carrera, rechaza. | `422` | [`PagoController.php:131-151,229-238`](backend/app/Http/Controllers/PagoController.php#L229-L238) |
| **ID no-UUID en ruta** | Patrones `Route::pattern` en `AppServiceProvider` rechazan el enrutamiento antes de llegar a PostgreSQL (evita `500 SQLSTATE[22P02]`). | `404` | [`AppServiceProvider.php:17-25`](backend/app/Providers/AppServiceProvider.php#L17-L25) |
| **Token Sanctum expirado o revocado** | Guard `auth:sanctum` invalida tras `SANCTUM_EXPIRATION` (480 min) o al desactivar usuario (`tokens()->delete()`). | `401` | [`sanctum.php:47`](backend/config/sanctum.php#L47), [`UsuarioController.php:113`](backend/app/Http/Controllers/UsuarioController.php#L113), [`app.php:33`](backend/bootstrap/app.php#L33) |
| **Rate limit de login superado** | `throttle:5,1` por IP y `RateLimiter` `login:{ci}\|{ip}` bloquean por 60 s tras 5 fallos y auditan `login_bloqueado`. | `429` | [`api.php:43`](backend/routes/api.php#L43), [`AuthController.php:26-43`](backend/app/Http/Controllers/AuthController.php#L26-L43) |
| **Documento observado** | Genera `Alerta`, envía email, recalcula expediente a `OBSERVADO` y bloquea cierre hasta validarse. | `200` / `422` al cerrar | [`DocumentoController.php:261-280`](backend/app/Http/Controllers/DocumentoController.php#L261-L280), [`SeguimientoController.php:302`](backend/app/Http/Controllers/SeguimientoController.php#L302) |
| **Orden 2 sin recibo validado de Orden 1** | Bloquea emisión mientras `orden1_aceptada` sea `false`. | `422` | [`PagoController.php:255-259`](backend/app/Http/Controllers/PagoController.php#L255-L259) |
| **Medicina CUP Orden 2 sin aprobación o monto ≤ 0** | Exige `aprobado_cupo_medicina=true` y `monto_variable > 0`. | `422` | [`PagoController.php:273-286`](backend/app/Http/Controllers/PagoController.php#L273-L286) |
| **Cambio de carrera en ventanilla** | Prohibido (`422`) si existen órdenes de pago no anuladas. Si procede: actualiza carrera/gestión, actualiza snapshot conservando docs ya trabajados/adjuntos, **preserva código `PRE`** y audita `CAMBIO_CARRERA_VENTANILLA`. | `200` / `422` | [`ExpedienteController.php:448-558`](backend/app/Http/Controllers/ExpedienteController.php#L448-L558), [`RequisitosSnapshot.php:126-156`](backend/app/Support/RequisitosSnapshot.php#L126-L156) |

---

## 6. Diagramas de Flujo y Decisión (Mermaid)

### 6.1. Flujo General de Admisión (FICH-UAGRM)

```mermaid
flowchart TD
    A["Inicio del Postulante"] --> B{"Canal de ingreso"}
    B -->|"Portal Web"| C["Pre-Registro Web (/preregistro)"]
    B -->|"Ventanilla Directa"| D["Ventanilla Rápida (/admin/ventanilla)"]

    C --> C1{"¿Carrera y Gestión compatibles?"}
    C1 -->|"No"| ERR1["HTTP 422 Rechazo"]
    C1 -->|"Sí"| C2{"¿Gestión vencida?"}
    C2 -->|"Sí"| ERR1
    C2 -->|"No"| C3["Genera PRE-AAAA-XXXX y EXP-AAAA-XXXX + Snapshot + Comprobante QR"]
    C3 --> D1

    D --> D0{"¿Existe Pre-Registro previo?"}
    D0 -->|"Sí"| D1["Precarga expediente en Ventanilla"]
    D0 -->|"No"| D2["Plan B: Registro Directo (VENTANILLA)"]
    D1 --> D3{"¿Gestión vigente o con override?"}
    D2 --> D3
    D3 -->|"No"| ERR2["HTTP 422 Bloquea formalización"]
    D3 -->|"Sí"| E["Expediente Formalizado (PRE_REGISTRADO)"]

    E --> F["CU-4 Revisión de Documentos y Ficha"]
    F --> G["CU-5 Pagos Secuenciales (Orden 1 -> Orden 2)"]
    G --> H["CU-6 Archivo Físico (Gabinete Código-Plan + Letra)"]
    H --> I{"CU-7 ¿6 condiciones del semáforo en verde?"}
    I -->|"No"| ERR3["HTTP 422 Lista faltantes"]
    I -->|"Sí"| J["Cierre: Estado LISTO_REGISTRO + Email + Auditoría"]
```

### 6.2. Login + RBAC (`AuthController` + `PermisoMiddleware`)

```mermaid
flowchart TD
    L0["POST /api/login (ci, password)"] --> L1{"¿Supera throttle:5,1 por IP?"}
    L1 -->|"Sí"| R429["HTTP 429 Too Many Requests"]
    L1 -->|"No"| L2{"¿RateLimiter login:ci+ip >= 5?"}
    L2 -->|"Sí"| R429B["Auditoria login_bloqueado -> HTTP 429"]
    L2 -->|"No"| L3{"¿Usuario existe, activo=true y Hash::check OK?"}
    L3 -->|"No"| L4["RateLimiter::hit(60s) + Auditoria login_fallido -> HTTP 401"]
    L3 -->|"Sí"| L5["RateLimiter::clear + Token Sanctum (expires_at = 480 min) + Auditoria login -> HTTP 200"]

    L5 --> P0["Petición a ruta protegida"]
    P0 --> P1{"¿Token Bearer válido y no expirado?"}
    P1 -->|"No"| R401["HTTP 401 No autenticado"]
    P1 -->|"Sí"| P2{"¿Rol del usuario posee el permiso requerido?"}
    P2 -->|"No"| R403["HTTP 403 Sin permisos"]
    P2 -->|"Sí"| P3["Ejecuta Controlador"]
```

### 6.3. Compatibilidad Carrera–Gestión y Vigencia (`CalendarioGestion`)

```mermaid
flowchart TD
    G0["Evaluar Carrera + Gestión + Fecha"] --> G1{"¿Gestión marcada es_vigente_manual=true?"}
    G1 -->|"Sí"| V1["Estado Vigencia: VIGENTE"]
    G1 -->|"No"| G2{"¿fecha_inicio <= hoy <= fecha_fin?"}
    G2 -->|"Sí"| V1
    G2 -->|"No, hoy > fecha_fin"| V2["Estado Vigencia: VENCIDA"]
    G2 -->|"No, hoy < fecha_inicio"| V3["Estado Vigencia: ANTICIPADA"]

    V1 --> C0{"Evaluar Tipo de Carrera"}
    V3 --> C0
    V2 --> BLK["Rechazo en Web y Ventanilla (HTTP 422)"]

    C0 -->|"MEDICINA o ANUAL"| C1{"¿Gestión es 1/YYYY tipo ANUAL?"}
    C1 -->|"No"| ERR["HTTP 422 Incompatible"]
    C1 -->|"Sí"| OK["Compatible"]

    C0 -->|"SEMESTRAL"| C2{"¿Gestión es 1/YYYY o 2/YYYY tipo SEMESTRAL?"}
    C2 -->|"No"| ERR
    C2 -->|"Sí"| OK

    OK --> FIN{"¿Flujo actual?"}
    FIN -->|"Pre-Registro Web"| WEB["Permite si VIGENTE o ANTICIPADA"]
    FIN -->|"Ventanilla Confirmar/Directo"| VEN["Solo permite si VIGENTE (V1)"]
```

### 6.4. Flujo de Pagos Secuenciales (Orden 1 / Orden 2 / Medicina CUP)

```mermaid
flowchart TD
    P0["POST /api/ordenes-pago (emitirOrden)"] --> P1{"¿Modalidad enviada coincide con carrera?"}
    P1 -->|"No"| E1["HTTP 422 Modalidad bloqueada por carrera"]
    P1 -->|"Sí"| P2{"¿Etapa solicitada?"}

    P2 -->|"Etapa 1"| O1A{"¿Orden 1 ya PAGADA o PENDIENTE?"}
    O1A -->|"Sí"| E2["HTTP 422 Evita duplicidad"]
    O1A -->|"No"| O1B["Emite Orden 1 (PENDIENTE)"]

    O1B --> R1["Confirmar Pago (VALIDADO) o Registrar+Validar Recibo"]
    R1 --> P3["Orden 1 pasa a PAGADA (orden1_aceptada=true)"]

    P2 -->|"Etapa 2"| O2A{"¿orden1_aceptada == true?"}
    O2A -->|"No"| E3["HTTP 422 Requiere Orden 1 pagada y validada"]
    O2A -->|"Sí"| O2B{"¿Orden 2 ya PAGADA o PENDIENTE?"}
    O2B -->|"Sí"| E2
    O2B -->|"No"| O2C{"¿Modalidad == MEDICINA?"}
    O2C -->|"No"| O2F["Emite Orden 2 con conceptos Etapa 2"]
    O2C -->|"Sí"| O2M{"¿aprobado_cupo_medicina=true y monto_variable > 0?"}
    O2M -->|"No"| E4["HTTP 422 Requiere cupo aprobado y monto > 0"]
    O2M -->|"Sí"| O2F
```

### 6.5. Revisión de Documentos (`DocumentoController`)

```mermaid
flowchart TD
    D0["Documento en expediente (PENDIENTE)"] --> D1{"¿Entregó físico? (toggle)"}
    D1 -->|"Sí"| D2["Estado RECIBIDO"]
    D1 -->|"No"| D0

    D2 --> D3{"Decisión del revisor"}
    D3 -->|"Validar"| D4{"¿Tiene recibido_fisico o estado RECIBIDO/OBSERVADO?"}
    D4 -->|"No"| D4E["HTTP 422 Marque recibido físico primero"]
    D4 -->|"Sí"| D5["Estado VALIDADO + Resuelve alertas + Mueve a Aprobados"]

    D3 -->|"Observar + motivo"| D6["Estado OBSERVADO + Alerta DOCUMENTO_OBSERVADO + Email"]
    D6 --> D7["Postulante subsana en /consulta o Ventanilla adjunta archivo (disk local)"]
    D7 --> D3

    D5 --> D8["Expediente::recalcularEstadoSegunCotejo()"]
```

### 6.6. Cierre y Reapertura de Expediente (`SeguimientoController`)

```mermaid
flowchart TD
    S0["POST /api/expedientes/{id}/cerrar"] --> S1{"¿Expediente ya en LISTO_REGISTRO?"}
    S1 -->|"Sí"| S1E["HTTP 422 Ya cerrado"]
    S1 -->|"No"| S2{"¿Las 6 condiciones del semáforo en true?"}
    S2 -->|"No"| S2E["HTTP 422 Detalla condiciones faltantes"]
    S2 -->|"Sí"| S3["Estado LISTO_REGISTRO + Historial + Auditoría + Email"]
    S3 --> S4["Expediente bloqueado ante modificaciones"]

    S4 --> R0{"¿Se solicita Reapertura? (POST .../reabrir)"}
    R0 -->|"Sin permiso reabrir_expedientes"| R403["HTTP 403"]
    R0 -->|"Con permiso + motivo (5..500 chars)"| R1["Recalcula estado real + Historial + Auditoría REABRIR_EXPEDIENTE"]
```

---

## 7. Resumen Ejecutivo — Los 10 Caminos de Decisión Más Importantes

1. **Ingreso dual controlado (`WEB` vs `VENTANILLA`):** Todo postulante inicia por pre-registro web (`PRE-AAAA-XXXX` + `EXP-AAAA-XXXX`) o registro directo en ventanilla (`EXP-AAAA-XXXX`), congelando desde el primer instante su `requisitos_snapshot` por carrera.
2. **Regla estricta de calendario y compatibilidad (`CalendarioGestion`):** `SEMESTRAL` opera en `1/YYYY` y `2/YYYY`, mientras que `ANUAL` y `MEDICINA` operan exclusivamente en `1/YYYY` anualizado; las gestiones vencidas bloquean cualquier registro nuevo.
3. **Pre-registro anticipado vs formalización en ventanilla:** El portal web permite registrar postulaciones antes de la `fecha_inicio` de la gestión (`pendienteVigencia`), pero Ventanilla solo formaliza cuando la gestión está vigente (por rango de fechas o `es_vigente_manual=true`).
4. **Inmutabilidad del historial en cambios de carrera:** En ventanilla solo se permite cambiar de carrera si no existen órdenes de pago activas (`!= ANULADA`); si procede, se actualiza el snapshot preservando los documentos ya validados/recibidos y manteniendo el `codigo_preregistro` original.
5. **Generación atómica de códigos (`CodigoGenerador`):** Los códigos `PRE` y `EXP` usan el año de la gestión académica, 4 dígitos secuenciales continuos por año (sin reinicio entre semestres) y `pg_advisory_xact_lock` en PostgreSQL para evitar colisiones concurrentes.
6. **Cotejo físico previo a la validación (`DocumentoController`):** Ningún documento puede pasar a `VALIDADO` sin haberse marcado antes como recibido físico (`RECIBIDO`) u observado (`OBSERVADO`), y los documentos validados resuelven automáticamente sus alertas y pasan a la subpestaña *Aprobados*.
7. **Pagos secuenciales con modalidad bloqueada (`PagoController` + `PagosSecuenciales`):** La modalidad de cobro se deduce automáticamente de la carrera (impidiendo emitir conceptos de otra modalidad) y la Orden 2 queda bloqueada (`422`) hasta que la Orden 1 cuente con recibo `VALIDADO`.
8. **Flujo especial de Medicina CUP y separación de funciones:** La Etapa 2 de Medicina (CUP) exige marcar explícitamente `aprobado_cupo_medicina` y un `monto_variable > 0`; además, cuando un recibo pasa por registro previo pendiente, quien lo registró no puede auto-validarlo.
9. **Cierre exclusivo por semáforo completo (`SeguimientoController`):** Solo usuarios con `cerrar_expedientes` pueden llevar un expediente a `LISTO_REGISTRO` cuando las 6 condiciones (formulario, obligatorios validados, 0 observados, pagos validados sin pendientes, carpeta `EN_ARCHIVO` y 0 alertas abiertas) están en verde; una vez cerrado, el expediente queda bloqueado hasta una reapertura auditada con motivo.
10. **Defensa en profundidad en API y archivos:** El sistema combina Sanctum 100% Bearer con expiración (`480` min), RBAC granular en 73 rutas, doble rate limit en login (`IP` y `CI+IP`), patrones UUID en rutas (evitando errores SQL 500), CORS acotado, cabeceras de seguridad HTTP (`SecurityHeadersMiddleware`), documentos privados servidos exclusivamente desde `Storage::disk('local')` y auditoría trazable de cada evento crítico.
