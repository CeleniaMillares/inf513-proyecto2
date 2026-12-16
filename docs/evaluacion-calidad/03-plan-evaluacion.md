# 03. Plan de Evaluación de Calidad — ISO/IEC 25040

**Proyecto:** Sistema Web de Admisión y Registro Universitario — FICH-UAGRM (INF513)  
**Fecha:** 2026-12-16  
**Norma de proceso:** ISO/IEC 25040 (*Evaluation Process*)  
**Norma de producto:** ISO/IEC 25010:2023 ([`01-modelo-calidad.md`](01-modelo-calidad.md))

---

## 1. Propósito de la evaluación

Evaluar de manera objetiva, trazable y repetible la calidad técnica y funcional del Sistema de Admisión y Registro Universitario FICH-UAGRM previo al empaquetado académico final (INF513) y como línea base previa a un eventual paso a producción institucional. La evaluación busca:

1. Verificar el cumplimiento de los 9 Casos de Uso (`CU-1` a `CU-9`), requisitos funcionales (`RF01`–`RF31`), no funcionales (`RNF-01`–`RNF-20`) y reglas de negocio (`RN-01`–`RN-06`).
2. Confirmar que los controles críticos de seguridad (Sanctum Bearer, RBAC de 4 roles fijos, almacenamiento privado, cabeceras HTTP y rate limiting) no presentan hallazgos críticos ni altos abiertos.
3. Identificar con transparencia qué métricas ya cuentan con evidencia empírica verificada y cuáles permanecen **pendientes de medición**.

---

## 2. Alcance

### 2.1. Módulos y Casos de Uso incluidos
* **CU-1:** Usuarios, 4 roles fijos (`Decano`, `Vicedecano`, `Encargado`, `Apoyo Técnico`), autenticación Bearer y auditoría.
* **CU-2:** Catálogo académico (Carreras, Gestiones con calendario automático semestral/anual, Requisitos).
* **CU-3:** Ventanilla Rápida, búsqueda por C.I., confirmación y registro directo Plan B, cambio de carrera controlado.
* **CU-4:** Revisión documental por secciones, toggle físico, observación con alertas y descarga privada autenticada.
* **CU-5:** Pagos secuenciales (Orden 1 → Orden 2), bloqueo de modalidad por carrera, recibos, anulación y boletas PDF oficiales.
* **CU-6:** Archivo físico (ubicación por gabinete/cajón/posición, préstamos, devoluciones y etiquetas PDF).
* **CU-7:** Seguimiento integral (semáforo de 6 condiciones), cierre explícito (`LISTO_REGISTRO`) y reapertura exclusiva con motivo.
* **CU-8:** Dashboard ejecutivo, reportes operativos/financieros/accesos (JSON y PDF) y auditoría filtrable.
* **CU-9:** Portal público (`Postulante` externo sin login): pre-registro con adjuntos, consulta por C.I. + código, comprobante PDF QR, subsanación y simulación de pago.

### 2.2. Versión y componentes cubiertos
* **Backend:** Laravel `^12.0` sobre PHP `8.2.12` + PostgreSQL (`admision_fich_local`).
* **Frontend:** React `^19.3.1` + Vite `8.3.8` + Tailwind CSS `^4.3.5`.
* **Corte evaluado:** Rama `main`, commit base `a9db716` junto con la documentación de arquitectura [`docs/ARBOL-DECISIONES.md`](../ARBOL-DECISIONES.md) y las correcciones de las reglas `2/YYYY ANUAL` y eliminación de auto-cierre en `PagoController`.

---

## 3. Medidas, indicadores y criterios de aceptación

* **Medidas e indicadores:** Definidos por característica y subcaracterística en [`01-modelo-calidad.md`](01-modelo-calidad.md).
* **Criterios de aceptación (umbrales mínimo y objetivo):** Definidos en [`02-umbrales.md`](02-umbrales.md).
* **Método de ponderación, agregación y reglas de corte:** Definidos en [`07-metodo-agregacion.md`](07-metodo-agregacion.md).

---

## 4. Recursos necesarios

| Tipo | Recurso | Estado / Detalle |
| :--- | :--- | :--- |
| **Humanos** | Equipo de desarrollo INF513 / Evaluador técnico QA / Revisor funcional de negocio | Asignados para revisión documental, auditoría y ejecución de pruebas locales. *(Dedicación estimada: 16–24 horas en fase inicial + 8 horas recomendadas para pruebas de carga/DAST)*. |
| **Hardware / Entorno** | Estación Windows con PHP `8.2.12`, PostgreSQL `127.0.0.1:5432`, Node `v22.17.0` | Disponible y operativo localmente (puertos `8001` backend, `5173` frontend). |
| **Software y herramientas** | Laravel Artisan, `oxlint`, Vite, `curl.exe`, PHP CLI transaccional (`DB::rollBack()`), Git; opcionales recomendadas: PHPUnit (suite ampliada), k6/JMeter, OWASP ZAP | Detalladas en [`04-entorno-herramientas.md`](04-entorno-herramientas.md). |

---

## 5. Cronograma de evaluación por fases (ISO/IEC 25040)

*(Las duraciones futuras están marcadas como **Estimado**).*

| Actividad ISO/IEC 25040 | Tareas clave | Duración | Estado al 2026-12-16 |
| :--- | :--- | :--- | :--- |
| **1. Establecer requisitos de evaluación** | Definir propósito, partes interesadas, alcance (`CU-1`–`CU-9`) y seleccionar características ISO/IEC 25010:2023. | 1 sesión (Completada) | **Completado** (`01-modelo-calidad.md`, `03-plan-evaluacion.md`) |
| **2. Especificar la evaluación** | Fijar indicadores, umbrales (`U-01`–`U-23`), método de agregación y reglas de corte. | 1 sesión (Completada) | **Completado** (`02-umbrales.md`, `07-metodo-agregacion.md`) |
| **3. Diseñar la evaluación** | Mapear inventario de artefactos (`05`), matriz de trazabilidad (`06`), entorno/herramientas (`04`) y casos de humo (`90` escenarios). | 1 sesión (Completada) | **Completado** (`04`, `05`, `06`) |
| **4. Ejecutar la evaluación** | **4a.** Análisis estático (`php -l`, `oxlint`), auditoría de seguridad (12 chequeos), pruebas de humo (`89+7 PASS`) y build Vite.<br>**4b.** Pruebas pendientes de rendimiento (`k6`), DAST (`OWASP ZAP`), suite PHPUnit/Vitest y usabilidad SUS. | **4a:** Completada (2026-12-16)<br>**4b:** 1–2 semanas *(Estimado)* | **4a: Completado**<br>**4b: Pendiente** |
| **5. Concluir la evaluación** | Consolidar puntajes en plantilla (`08-plantilla-informe.md`), emitir dictamen y plan de cierre de pendientes pre-producción. | 1 sesión *(Estimado)* | **Parcial** *(plantilla creada; dictamen definitivo sujeto a Fase 4b)* |

---

## 6. Roles y responsabilidades

| Rol | Responsabilidades en la evaluación |
| :--- | :--- |
| **Evaluador Líder (QA / Auditor)** | Configura el plan ISO/IEC 25040, ejecuta o supervisa las pruebas de humo, auditoría de seguridad y análisis estático, y elabora el informe final evitando métricas no verificadas. |
| **Responsable Técnico Backend/Frontend** | Prepara el entorno reproducible (`migrate:fresh --seed`, servidores locales), corrige los hallazgos detectados (`FAIL`) sin romper compatibilidad ni reglas del proyecto y ejecuta `php -l` / `npm run build`. |
| **Representante Funcional (FICH-UAGRM / Cátedra INF513)** | Valida la correspondencia entre reglas de negocio reales (catálogo UAGRM, boletas de pago, semáforo de cierre) y la evidencia documentada en `docs/ARBOL-DECISIONES.md`. |

---

## 7. Entregables esperados

1. Conjunto normativo en `docs/evaluacion-calidad/` (`01-modelo-calidad.md` a `08-plantilla-informe.md`).
2. Evidencia de ejecución de pruebas de humo globales (`89 PASS / 1 FAIL`) y verificación de correcciones (`7 PASS`, `ROLLBACK_MATCH=TRUE`).
3. Evidencia de verificación estática (`php -l`, `oxlint`) y compilación de producción (`vite build`).
4. Informe final de evaluación completado a partir de [`08-plantilla-informe.md`](08-plantilla-informe.md) una vez ejecutadas las pruebas pendientes de Fase 4b.

---

## 8. Riesgos de la evaluación y mitigación

| Riesgo | Probabilidad | Impacto | Mitigación aplicada o recomendada |
| :--- | :--- | :--- | :--- |
| **Contaminación de la BD durante pruebas** | Media | Alto | Ejecutar todas las pruebas funcionales mutantes dentro de transacciones PostgreSQL con `DB::rollBack()`, limpieza de caché (`CatalogoCache::limpiarTodo()`) y borrado de archivos temporales en disco `local`, validando `CONTEOS_BASE === CONTEOS_DESPUES`. |
| **Falsa sensación de cobertura por ausencia de PHPUnit/Vitest** | Alta | Medio | No reportar cobertura de pruebas unitarias como `100%`; marcar explícitamente `U-21` como **Pendiente** y documentar que la evidencia actual proviene de pruebas de integración HTTP transaccionales (`90` escenarios). |
| **Diferencias entre entorno local (`APP_DEBUG=true`) y producción** | Media | Alto | Verificar cabeceras HTTP y CORS contra servidor PHP real (`curl.exe`), auditar la presencia de `backend/.env.production.example` y exigir pruebas DAST + carga en entorno staging equivalente a producción antes del despliegue oficial. |
| **Desactualización puntual de documentación heredada** | Media | Bajo | Documentar en `05-artefactos-producto.md` las divergencias detectadas (ej. menciones a `JWT`, `/ficha-pdf` y 5 roles en docs antiguos frente a la implementación actual en `ARBOL-DECISIONES.md`). |
