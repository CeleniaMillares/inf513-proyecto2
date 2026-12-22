# 09. Auditoría de Leyes y Principios de UX y Diseño

**Proyecto:** Sistema Web de Admisión y Registro Universitario — FICH-UAGRM (INF513)  
**Fecha:** 2026-12-22  
**Alcance:** Inspección de código real (solo lectura) en `frontend/src/` y `backend/app/` (sin modificar código fuente).  
**Criterio de evaluación:** `✅ Aplicado` · `⚠️ Parcial` · `❌ No aplicado`

---

## Evaluación de las 15 Leyes y Principios de UX y Diseño

### 1. Ley de Tesler (conservación de la complejidad)
1. **Definición breve:** La complejidad inherente de un proceso debe absorberla el sistema en lugar de trasladarla al usuario.
2. **Aplicación en el proyecto:**
   - Sede académica auto-seleccionada en `Camiri` y bloqueada en solo lectura: `frontend/src/components/formularios/FichaPostulanteForm.jsx:83, 147, 444`.
   - Gestión académica auto-seleccionada según fecha vigente y tipo de carrera (`SEMESTRAL`/`ANUAL`) y bloqueada en `<input readOnly>`: `frontend/src/pages/public/PreRegistro.jsx:158, 298, 843-856` y `frontend/src/utils/gestionCalendario.js:100-116`.
   - Generación automática de códigos correlativos `PRE-AAAA-XXXX` y `EXP-AAAA-XXXX` con año de gestión y `str_pad(..., 4, '0')`: `backend/app/Support/CodigoGenerador.php:21-62`.
   - Sugerencia y asignación automática de gabinete/sección física por carrera y apellido: `backend/app/Support/ArchivoFisicoSugerencia.php:211` y `frontend/src/pages/admin/ArchivoFisico.jsx:75, 177, 394-399`.
   - Detección automática y bloqueo de la modalidad de pago por carrera tanto en frontend como en backend: `frontend/src/pages/admin/OrdenesPago.jsx:133, 702-703, 1540` y `backend/app/Http/Controllers/PagoController.php:226-236`.
   - Autocompletado de código y plan de carrera en campos `readOnly`: `frontend/src/components/formularios/FichaPostulanteForm.jsx:440-441`.
   - Validación centralizada de nombres sin números, edad 15–80 años y mensajes 422 en español: `backend/app/Http/Controllers/PreregistroController.php:39-105` y `backend/lang/es/validation.php`.
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** Mantener la estrategia actual; como mejora opcional futura, autoderivar también `departamento_ue` al elegir una universidad/SEDUCA boliviana en `FichaPostulanteForm.jsx`.

---

### 2. Carga cognitiva
1. **Definición breve:** Minimizar el esfuerzo mental necesario para comprender la interfaz y completar cada tarea.
2. **Aplicación en el proyecto:**
   - Pre-Registro dividido en 7 pasos numerados con barra de progreso porcentual y variante compacta móvil: `frontend/src/components/formularios/StepperPreRegistro.jsx:1-145` y `frontend/src/pages/public/PreRegistro.jsx:752`.
   - Ficha Oficial UAGRM fragmentada en 6 secciones temáticas numeradas: `frontend/src/components/formularios/FichaPostulanteForm.jsx:62-69, 232-242, 374, 415, 451, 524, 785, 797`.
   - Ayuda contextual integrada (`PanelAyudaContextual` y `TooltipAyudaInline`): `frontend/src/components/formularios/AyudaContextualPreRegistro.jsx:3-133` y `frontend/src/pages/public/PreRegistro.jsx:1088`.
   - Textos descriptivos cortos en puntos de fricción: libreta de 6to grado (`FichaPostulanteForm.jsx:803`), título de bachiller (`L858`), y explicación automática de gestión (`PreRegistro.jsx:857-859`).
   - En Consulta de Estado, se ocultan el selector de pestañas y el formulario al mostrar el resultado para focalizar la lectura: `frontend/src/pages/public/ConsultaEstado.jsx:710-820`.
   - Dashboard ejecutivo depurado a 4 KPIs y 2 gráficos principales: `frontend/src/pages/admin/Dashboard.jsx:294-336, 629-647`.
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** No se detectan brechas críticas; mantener el enfoque de una tarea por vista/paso.

---

### 3. Ley de proximidad
1. **Definición breve:** Los elementos que están espacialmente cercanos se perciben como relacionados entre sí.
2. **Aplicación en el proyecto:**
   - Agrupación lógica de campos por dominio en `FichaPostulanteForm.jsx`: Forma de ingreso (`L374`), Carrera (`L415`), Datos personales con Seguro de salud separado por `border-t` (`L451, L472`), Documento de identidad + nacimiento + grupo sanguíneo (`L524`), Dirección (`L785`) y Unidad educativa (`L797`).
   - Botones de acción relacionados agrupados en una misma barra: `Recibir`, `Rechazar` e `Ir a Revisión de Documentos` en `frontend/src/pages/admin/VentanillaRapida.jsx:1888-1916`.
   - Acciones post-registro juntas (`Descargar comprobante`, `Imprimir`, `Consultar estado`, `Volver al inicio`) en `frontend/src/pages/public/PreRegistro.jsx:661-689` (mientras `Copiar código` se ubica junto al código `PRE-...` en `L675`).
   - Tarjetas de `Orden de Pago 1` y `Orden de Pago 2` dispuestas lado a lado (`lg:grid-cols-2`), cada una junto a su bloque de recibo: `frontend/src/pages/admin/OrdenesPago.jsx:1782-1845`.
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** Mantener la proximidad entre cada grupo de datos y su botón de acción asociado.

---

### 4. Regla del pico y el final
1. **Definición breve:** Las personas evalúan una experiencia principalmente por su momento emocional más intenso y por cómo termina.
2. **Aplicación en el proyecto:**
   - Modal previo de confirmación clara antes del envío definitivo (`ModalConfirmacionPreRegistro.jsx:9-129` montado en `PreRegistro.jsx:1090-1095`).
   - Pantalla de cierre satisfactorio `"¡Tu pre-registro fue creado correctamente!"` con código `PRE-...` resaltado y botón `"Copiar código"` (`PreRegistro.jsx:631-693`), aviso de folder amarillo y enlaces inmediatos (`Descargar comprobante`, `Imprimir`, `Consultar estado`, `Volver al inicio`).
   - Retroalimentación explícita al completar la recepción en ventanilla: `"Expediente recibido. Ahora puede revisar los documentos en Revisión de Documentos."` (`frontend/src/pages/admin/VentanillaRapida.jsx:722`).
   - Cierre de sesión protegido con confirmación explícita para evitar salidas accidentales: `frontend/src/components/layout/Sidebar.jsx:203-209`.
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** Agregar un botón de `"Copiar código"` equivalente en la pantalla de confirmación de `VentanillaRapida.jsx` tras generar el código `EXP-...` para replicar el cierre ágil del Pre-Registro.

---

### 5. Principio de Pareto (80/20)
1. **Definición breve:** Aproximadamente el 80% de los resultados proviene del 20% de las acciones más frecuentes o críticas.
2. **Aplicación en el proyecto:**
   - 4 KPIs de alto valor en la cabecera del Dashboard (`Total Expedientes`, `En Proceso`, `Listos para Registro`, `Recaudación`): `frontend/src/pages/admin/Dashboard.jsx:294-336`.
   - KPIs clicables que actúan como filtros de un solo clic + botón `"Limpiar filtros · Ver Todos"`: `frontend/src/pages/admin/Seguimiento.jsx:513-598, 616-625` y `frontend/src/pages/admin/RevisionDocumentos.jsx:302-375`.
   - `BuscadorGlobal` omnipresente en el encabezado administrativo para saltar por C.I., `EXP-...`, `PRE-...` o nombre: `frontend/src/components/layout/AdminLayout.jsx:42` y `frontend/src/components/layout/BuscadorGlobal.jsx:36, 137`.
   - Separación inmediata en `Pendientes de revisión` vs `Aprobados` en `RevisionDocumentos.jsx:630-638, 1686-1713` para concentrar al operador en lo que falta validar.
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** Ninguna crítica; opcionalmente añadir un atajo directo en `Dashboard.jsx` desde las tarjetas KPI hacia las vistas filtradas (`Seguimiento` o `Revisión`).

---

### 6. Ley de similitud
1. **Definición breve:** Los elementos que comparten apariencia visual se perciben como del mismo tipo o con la misma función.
2. **Aplicación en el proyecto:**
   - Colores semánticos consistentes en estados: verde/emerald = aprobado/recibir, azul = en curso/recibido/acción primaria, ámbar = advertencia/pendiente, rojo/rose = observado/rechazar/cerrar sesión.
   - Badges definidos en `RevisionDocumentos.jsx:50-66`, `Seguimiento.jsx:606`, `ArchivoFisico.jsx:121-130` y `VentanillaRapida.jsx:29-34`.
   - Conjunto homogéneo de íconos SVG (`strokeWidth="1.8"`, `h-5 w-5`) en `frontend/src/components/layout/Sidebar.jsx:46-100`.
   - **Brecha:** no existe un componente compartido `EstadoBadge` ni variantes unificadas de botones; cada vista declara sus propias clases Tailwind inline, generando pequeñas diferencias (`rounded-md` vs `rounded-lg`, `bg-green-600` en `VentanillaRapida.jsx:1894` vs `bg-emerald-700` en `RevisionDocumentos.jsx:1707` / `PreRegistro.jsx:666`).
3. **Estado:** ⚠️ Parcial
4. **Recomendación concreta:** Crear componentes reutilizables `EstadoBadge.jsx` y `Boton.jsx` (variantes `primario`, `exito`, `peligro`, `secundario`) en `frontend/src/components/ui/` para garantizar uniformidad absoluta.

---

### 7. Divulgación progresiva
1. **Definición breve:** Mostrar únicamente la información esencial en cada momento y revelar detalles avanzados bajo demanda.
2. **Aplicación en el proyecto:**
   - Flujo del Pre-Registro dividido en 7 pasos secuenciales (`StepperPreRegistro.jsx:1-145`, `PreRegistro.jsx:752`).
   - Campos condicionales que aparecen solo cuando aplican: `otra_forma_ingreso` solo si `forma_ingreso === 'OTRAS'` (`FichaPostulanteForm.jsx:396-412`), datos del seguro solo si `tiene_seguro === 'SI'` (`L487-495`), campos de país de emisión/nacionalidad solo para `EXTRANJERO` (`L566`).
   - `TooltipAyudaInline` y `PanelAyudaContextual` desplegables bajo clic (`AyudaContextualPreRegistro.jsx:40-133`).
   - Modales de confirmación y rechazo (`ModalConfirmacionPreRegistro.jsx:9-129`, `VentanillaRapida.jsx:1920-1925`).
   - Tarjeta de `Orden de Pago 2` visualmente atenuada (`opacity-85 bg-slate-50`) hasta completar `Orden de Pago 1` (`OrdenesPago.jsx:1841-1845`).
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** Aplicar el mismo patrón colapsable en los filtros avanzados de `Reportes.jsx` y `Auditoria.jsx` si crecen en futuras versiones.

---

### 8. Efecto de estética y usabilidad
1. **Definición breve:** Un diseño visualmente limpio, atractivo y consistente se percibe como más fácil de usar y genera mayor confianza.
2. **Aplicación en el proyecto:**
   - Estilizado moderno con Tailwind CSS v4 (`frontend/package.json:35`, `frontend/src/index.css:1`) y contenedores amplios `max-w-7xl mx-auto` (`Dashboard.jsx:367`).
   - Soporte multi-tema (`Tema Adultos`, `Tema Jóvenes`, `Tema Niños`), modos `Día`/`Noche`/`Auto`, ajuste de tamaño de fuente y **alto contraste**: `frontend/src/components/layout/ThemeSwitcher.jsx:4-29, 103-118` y `frontend/src/index.css:5-60`.
   - **Brecha:** persiste un atributo HTML de prueba `class="bg-red-500"` en `frontend/src/components/layout/AdminLayout.jsx:32` (ignorado por React en `LogoInstitucional`) y un warning de consola por prop `key` faltante en las secciones renderizadas por `FichaPostulanteForm.jsx:232-242`. Además, algunos estilos de botones/badges varían levemente entre módulos.
3. **Estado:** ⚠️ Parcial
4. **Recomendación concreta:** Eliminar el atributo `class="bg-red-500"` en `AdminLayout.jsx:32`, añadir `key` única al `<section>` de `FichaPostulanteForm.jsx:233` y unificar radios/colores de controles.

---

### 9. Efecto de posición serial
1. **Definición breve:** Los usuarios recuerdan y atienden mejor los elementos ubicados al inicio y al final de una lista o flujo.
2. **Aplicación en el proyecto:**
   - KPIs más importantes ubicados al inicio de las vistas operativas: `Dashboard.jsx:294-336`, `Seguimiento.jsx:513-598`, `RevisionDocumentos.jsx:302-375`.
   - En `Sidebar.jsx`, `Dashboard` y `Ventanilla de Registro y Admisiones` aparecen al principio (`L279-291`) y la acción terminal `Cerrar sesión` (en rojo) al final (`L386-393`).
   - Botones de acción primaria (`Siguiente`, `Finalizar y Registrar Pre-Registro`, `Recibir`, `Rechazar`) ubicados al final de cada formulario (`PreRegistro.jsx:1080-1086`, `VentanillaRapida.jsx:1888-1916`).
   - Guía rápida de 5 pasos en `Home.jsx:152-167` inicia con la elección de ingreso y culmina con guardar el código de pre-registro.
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** Mantener este ordenamiento en futuras tablas y formularios.

---

### 10. Reconocer en vez de recordar
1. **Definición breve:** Es preferible ofrecer opciones visibles, etiquetas explícitas y ejemplos antes que exigir al usuario memorizar formatos o códigos.
2. **Aplicación en el proyecto:**
   - `<select>` con etiquetas completas: expediciones `SC — Santa Cruz`, `LP — La Paz`, etc. (`FichaPostulanteForm.jsx:18-28, 561`), carreras con `nombre (código-plan)` (`L433-435`), gestiones `"1/2027 — Semestral"` (`PreRegistro.jsx:56-60, 849-855`).
   - Placeholders instructivos: `"Ej. Avenida Humberto Suárez Roca"` (`FichaPostulanteForm.jsx:790`) y `"Buscar C.I., EXP-..., PRE-... o nombre..."` (`BuscadorGlobal.jsx:137`).
   - Nombre del paso actual visible en el stepper (`StepperPreRegistro.jsx:59`).
   - Banner de recuperación de borrador guardado (`PreRegistro.jsx:761`).
   - Errores 422 traducidos a español claro (`frontend/src/utils/preregistroUx.js:6-117` y `backend/lang/es/validation.php`).
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** En `ConsultaEstado.jsx`, actualizar el placeholder `"PRE-2026-001 o EXP-2026-001"` al formato actual de 4 dígitos (`PRE-2027-0001 o EXP-2027-0001`).

---

### 11. Ley de Parkinson
1. **Definición breve:** El trabajo tiende a expandirse hasta llenar el tiempo disponible; reducir campos superfluos y pasos innecesarios acelera la finalización.
2. **Aplicación en el proyecto:**
   - Auto-selección bloqueada de sede (`Camiri`), gestión vigente y modalidad de pago por carrera (`FichaPostulanteForm.jsx:444`, `PreRegistro.jsx:843-856`, `OrdenesPago.jsx:702`).
   - `Barrio` pasó a opcional (`FichaPostulanteForm.jsx:792`) y se eliminaron los textos `"Seleccione..."` redundantes de los `<select>`.
   - Sugerencia automática de ubicación en archivo físico (`ArchivoFisico.jsx:394-399`).
   - **Brecha:** en el Paso 3 del Pre-Registro público (`FichaPostulanteForm.jsx:468-470`) siguen visibles los campos `Registro`, `Semestre de Ingreso` y `Año de Ingreso`, aunque para un postulante nuevo el semestre y año se autocompletan al enviar (`PreRegistro.jsx:578-579`) y el N° de Registro aún no existe.
3. **Estado:** ⚠️ Parcial
4. **Recomendación concreta:** Ocultar `Registro`, `Semestre de Ingreso` y `Año de Ingreso` en el Pre-Registro público (mostrarlos solo en `VentanillaRapida.jsx` / `RevisionDocumentos.jsx` mediante una prop como `modoPublico`).

---

### 12. Ley de región común
1. **Definición breve:** Los elementos encerrados dentro de un mismo borde, fondo o tarjeta se perciben como pertenecientes al mismo grupo.
2. **Aplicación en el proyecto:**
   - Secciones de la ficha encerradas en tarjetas `theme-surface rounded-xl border p-4 shadow-sm` (`FichaPostulanteForm.jsx:233`).
   - Tarjetas delimitadas para Oferta Académica y los 5 pasos de la guía rápida (`Home.jsx:17, 160, 214`).
   - Tarjetas KPI `rounded-2xl border bg-white` en `Seguimiento.jsx:513-598` y `RevisionDocumentos.jsx:302-375`.
   - Bloques separados para `Orden de Pago 1` y `Orden de Pago 2` (`OrdenesPago.jsx:1784-1845`).
   - Contenedores de resumen y advertencia en `ModalConfirmacionPreRegistro.jsx:30, 43`.
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** Ninguna crítica; el uso de regiones comunes es claro en todo el sistema.

---

### 13. Efecto por defecto
1. **Definición breve:** Las opciones preseleccionadas guían la decisión de la mayoría de los usuarios y previenen errores de elección.
2. **Aplicación en el proyecto:**
   - `lugar_provincia_estudiar: 'Camiri'` por defecto (`FichaPostulanteForm.jsx:83, 147`).
   - `tipo_documento: 'NACIONAL'` y `pais_nacimiento: 'Bolivia'` por defecto (`FichaPostulanteForm.jsx:102, 107`), excluyendo `"Extranjero"` en departamento para bolivianos (`L339, L688-694`).
   - Gestión vigente preseleccionada automáticamente (`PreRegistro.jsx:158, 298`).
   - Modalidad de pago pre-derivada y bloqueada por carrera (`OrdenesPago.jsx:133, 702-703, 1540`).
   - Grupo sanguíneo Tipo/Factor inicializado vacío (`null`) para no registrar valores falsos por omisión (`FichaPostulanteForm.jsx:756-778`).
   - Subpestaña `"Pendientes de revisión"` abierta por defecto en `RevisionDocumentos.jsx:615`.
3. **Estado:** ✅ Aplicado
4. **Recomendación concreta:** Ninguna crítica; todos los valores por defecto reflejan fielmente las reglas de negocio de la FICH-UAGRM.

---

### 14. Paradoja del usuario activo
1. **Definición breve:** Los usuarios tienden a lanzarse a usar el sistema sin leer manuales; las funciones que no se explican en contexto se ignoran o se usan mal.
2. **Aplicación en el proyecto:**
   - Guía rápida de 5 pasos en `Home.jsx:139-167`.
   - `TooltipAyudaInline` y `PanelAyudaContextual` integrados en `PreRegistro.jsx:1088` y `FichaPostulanteForm.jsx:547` (`Expedido`), `L864` (`SEDUCA`), además de textos de ayuda en Unidad Educativa (`L803, L858`).
   - **Brecha:** los módulos administrativos complejos carecen de tooltips o guías contextuales integradas para operadores nuevos (`OrdenesPago.jsx` — bloqueo secuencial Orden 1 → Orden 2 y modalidad fija; `Seguimiento.jsx` — explicación interactiva de cada una de las 6 condiciones del semáforo; `ArchivoFisico.jsx` — flujo de préstamo/devolución).
3. **Estado:** ⚠️ Parcial
4. **Recomendación concreta:** Reutilizar `TooltipAyudaInline` en `OrdenesPago.jsx`, `Seguimiento.jsx` y `ArchivoFisico.jsx` junto a los controles críticos (emisión secuencial, semáforo de cierre y préstamos de carpetas).

---

### 15. Conexión uniforme (ley de uniformidad / consistencia)
1. **Definición breve:** Los elementos conectados visual o estructuralmente (líneas, encabezados, rutas, botones de retorno) comunican relación y continuidad en la navegación.
2. **Aplicación en el proyecto:**
   - Líneas conectoras entre pasos en `StepperPreRegistro.jsx:133-145` y en el timeline de `ConsultaEstado.jsx:287-305`.
   - Navegación lateral consistente en `Sidebar.jsx:277-381` y layout raíz unificado (`AdminLayout.jsx:55-68`).
   - Componente compartido `BotonVolver.jsx:6-42` presente en vistas de detalle (`VentanillaRapida.jsx`, `RevisionDocumentos.jsx:1266`, `Seguimiento.jsx:467`, `OrdenesPago.jsx:1468, 1754`, `ArchivoFisico.jsx:4`).
   - **Brecha:** no existen **breadcrumbs (migas de pan)** en ninguna vista de `frontend/src/` (0 coincidencias) para mostrar la jerarquía actual (por ejemplo, `Revisión de Documentos › EXP-2027-0001`).
3. **Estado:** ⚠️ Parcial
4. **Recomendación concreta:** Crear un componente `Breadcrumbs.jsx` e integrarlo junto a `BotonVolver` en las vistas de detalle administrativas (`RevisionDocumentos`, `Seguimiento`, `ArchivoFisico`, `OrdenesPago`, `VentanillaRapida`).

---

## Tabla Resumen

| # | Ley / Principio | Estado | Evidencia principal | Recomendación |
| :---: | :--- | :---: | :--- | :--- |
| 1 | Ley de Tesler | ✅ Aplicado | `FichaPostulanteForm.jsx:444`, `PreRegistro.jsx:843-856`, `CodigoGenerador.php:21-62`, `PagoController.php:226-236` | Autoderivar departamento UE al elegir SEDUCA (opcional). |
| 2 | Carga cognitiva | ✅ Aplicado | `StepperPreRegistro.jsx:1-145`, `AyudaContextualPreRegistro.jsx:3-133`, `Dashboard.jsx:294-336` | Mantener división actual por pasos y secciones. |
| 3 | Ley de proximidad | ✅ Aplicado | `FichaPostulanteForm.jsx:374-797`, `VentanillaRapida.jsx:1888-1916`, `OrdenesPago.jsx:1782-1845` | Mantener agrupación campo–acción. |
| 4 | Regla del pico y el final | ✅ Aplicado | `ModalConfirmacionPreRegistro.jsx:9-129`, `PreRegistro.jsx:631-693`, `Sidebar.jsx:203-209` | Añadir `"Copiar código"` en confirmación de Ventanilla. |
| 5 | Principio de Pareto (80/20) | ✅ Aplicado | `Dashboard.jsx:294-336`, `Seguimiento.jsx:513-598`, `BuscadorGlobal.jsx:36, 137` | Atajos directos desde KPIs del Dashboard (opcional). |
| 6 | Ley de similitud | ⚠️ Parcial | `RevisionDocumentos.jsx:50-66`, `VentanillaRapida.jsx:29-34`, `Sidebar.jsx:46-100` | Extraer `EstadoBadge.jsx` y `Boton.jsx` compartidos. |
| 7 | Divulgación progresiva | ✅ Aplicado | `FichaPostulanteForm.jsx:396-412, 487-495`, `AyudaContextualPreRegistro.jsx:40-133`, `OrdenesPago.jsx:1841-1845` | Colapsar filtros avanzados en Reportes/Auditoría si crecen. |
| 8 | Efecto de estética y usabilidad | ⚠️ Parcial | `ThemeSwitcher.jsx:4-29, 103-118`, `index.css:1-60`, `AdminLayout.jsx:32` | Quitar `class="bg-red-500"` en `AdminLayout.jsx:32` y warning `key` en `FichaPostulanteForm.jsx:233`. |
| 9 | Efecto de posición serial | ✅ Aplicado | `Sidebar.jsx:279-291, 386-393`, `PreRegistro.jsx:1080-1086`, `Home.jsx:152-167` | Mantener KPIs al inicio y acciones finales abajo. |
| 10 | Reconocer en vez de recordar | ✅ Aplicado | `FichaPostulanteForm.jsx:18-28, 790`, `PreRegistro.jsx:849-855`, `preregistroUx.js:6-117` | Actualizar placeholder `PRE-2026-001` a 4 dígitos en `ConsultaEstado.jsx`. |
| 11 | Ley de Parkinson | ⚠️ Parcial | `FichaPostulanteForm.jsx:468-470`, `PreRegistro.jsx:578-579` | Ocultar `Registro`, `Semestre` y `Año de Ingreso` en Pre-Registro público. |
| 12 | Ley de región común | ✅ Aplicado | `FichaPostulanteForm.jsx:233`, `Home.jsx:17, 160, 214`, `OrdenesPago.jsx:1784-1845` | Mantener uso consistente de tarjetas delimitadas. |
| 13 | Efecto por defecto | ✅ Aplicado | `FichaPostulanteForm.jsx:83, 102, 107, 756-778`, `RevisionDocumentos.jsx:615` | Sin brechas críticas. |
| 14 | Paradoja del usuario activo | ⚠️ Parcial | `Home.jsx:139-167`, `AyudaContextualPreRegistro.jsx:3-133`, `FichaPostulanteForm.jsx:547, 864` | Reutilizar `TooltipAyudaInline` en `OrdenesPago`, `Seguimiento` y `ArchivoFisico`. |
| 15 | Conexión uniforme | ⚠️ Parcial | `StepperPreRegistro.jsx:133-145`, `ConsultaEstado.jsx:287-305`, `BotonVolver.jsx:6-42` | Agregar `Breadcrumbs.jsx` en vistas de detalle admin. |

**Balance:** **10 ✅ Aplicado** · **5 ⚠️ Parcial** · **0 ❌ No aplicado**

---

## TOP 5 Mejoras de UX (priorizadas por impacto)

1. **Ocultar campos de uso interno en el Paso 3 del Pre-Registro público (`Ley de Parkinson`)** — Agregar prop `modoPublico` en `FichaPostulanteForm.jsx` para ocultar `Registro`, `Semestre de Ingreso` y `Año de Ingreso` al postulante (que ya se autocompletan al enviar en `PreRegistro.jsx:578-579`), reduciendo fricción y confusión.
2. **Unificar componentes de `EstadoBadge` y `Boton` (`Ley de similitud` + `Estética y usabilidad`)** — Centralizar badges de estado (`PRE_REGISTRADO`, `OBSERVADO`, `APROBADO`, `LISTO_REGISTRO`) y variantes de botón en `frontend/src/components/ui/` para eliminar diferencias menores de color, radio y padding entre vistas.
3. **Extender `TooltipAyudaInline` a módulos administrativos (`Paradoja del usuario activo`)** — Integrar explicaciones contextuales breves en `OrdenesPago.jsx` (flujo secuencial Orden 1 → Orden 2), `Seguimiento.jsx` (6 condiciones del semáforo de cierre) y `ArchivoFisico.jsx` (préstamos/devoluciones).
4. **Incorporar `Breadcrumbs.jsx` en vistas de detalle (`Conexión uniforme`)** — Mostrar la ruta jerárquica (ej. `Revisión de Documentos › EXP-2027-0001`) junto al componente `BotonVolver` para reforzar la orientación del operador.
5. **Limpieza puntual de detalles visuales y de calidad (`Estética y usabilidad` + `Reconocer en vez de recordar`)** — Quitar `class="bg-red-500"` en `AdminLayout.jsx:32`, agregar `key` al `<section>` de `FichaPostulanteForm.jsx:233`, actualizar el placeholder de código a 4 dígitos en `ConsultaEstado.jsx` y añadir botón `"Copiar código"` en la confirmación de `VentanillaRapida.jsx`.

---

## Conclusión

El Sistema Web de Admisión y Registro FICH-UAGRM demuestra un diseño UX **sólido y orientado a la reducción de errores**: cumple **10 de las 15 leyes/principios** evaluados de forma plena y **5 de forma parcial**, sin ningún principio ausente (`0 ❌`). Sus mayores fortalezas están en el asistente de Pre-Registro (auto-selecciones bloqueadas, carga cognitiva controlada, ayuda contextual, cierre satisfactorio con código copiable y mensajes 422 en español) y en la accesibilidad visual multi-tema con alto contraste. Las oportunidades de mejora restantes son puntuales y de bajo costo —principalmente unificar componentes base de UI, ocultar campos internos al postulante, añadir *breadcrumbs* y extender los tooltips al panel administrativo— y pueden abordarse de forma incremental tras la defensa sin alterar las reglas de negocio.
