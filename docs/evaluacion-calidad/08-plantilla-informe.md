# 08. Plantilla de Informe de Evaluación de Calidad

> **Instrucciones de uso:** Reemplazar todos los marcadores entre corchetes `[...]` con los valores reales obtenidos al completar el ciclo de evaluación (Fase 4a + Fase 4b). No reportar indicadores `Pendiente` como aprobados sin evidencia adjunta.

---

# INFORME DE EVALUACIÓN DE CALIDAD DEL PRODUCTO SOFTWARE

**Sistema:** Sistema Web de Admisión y Registro Universitario — FICH-UAGRM (INF513)  
**Versión evaluada:** `[Rama / Tag / Commit — ej. main @ a9db716]`  
**Fecha de emisión:** `[AAAA-MM-DD]`  
**Evaluadores:** `[Nombres y roles de los evaluadores]`  
**Solicitante / Cátedra:** `[FICH-UAGRM / INF513]`

---

## 1. Resumen Ejecutivo

* **Propósito de la evaluación:** `[Describir brevemente si corresponde a pre-empaquetado académico o paso a producción institucional.]`
* **Dictamen global:** `[APROBADO / APROBADO CON OBSERVACIONES / NO APROBADO]`
* **Puntaje ponderado obtenido:** `[XX.XX / 100]` *(sobre `[X/23]` indicadores medidos)*.
* **Reglas de corte (Vetos):** `[Sin vetos activados / Detallar veto activado según 07-metodo-agregacion.md]`.
* **Síntesis de resultados:** `[Resumen en 3–5 líneas de lo verificado, correcciones aplicadas y acciones pendientes.]`

---

## 2. Alcance y Modelo de Calidad Utilizado

* **Módulos cubiertos:** `[CU-1 a CU-9; Portal Público React + API Laravel 12 + PostgreSQL]`.
* **Artefactos evaluados:** Inventario detallado en [`05-artefactos-producto.md`](05-artefactos-producto.md).
* **Modelo de calidad:** **ISO/IEC 25010:2023**, adaptado en [`01-modelo-calidad.md`](01-modelo-calidad.md) con 8 características y criterios de aceptación definidos en [`02-umbrales.md`](02-umbrales.md).

---

## 3. Metodología (ISO/IEC 25040)

La evaluación siguió las cinco actividades del proceso **ISO/IEC 25040** documentadas en [`03-plan-evaluacion.md`](03-plan-evaluacion.md):

1. Establecimiento de requisitos de evaluación (`01-modelo-calidad.md`, `03-plan-evaluacion.md`).
2. Especificación de la evaluación (`02-umbrales.md`, `07-metodo-agregacion.md`).
3. Diseño de la evaluación (`04-entorno-herramientas.md`, `05-artefactos-producto.md`, `06-matriz-trazabilidad.md`).
4. Ejecución de pruebas funcionales, estáticas, de seguridad y de rendimiento (`[Fechas de ejecución]`).
5. Conclusión y emisión del presente informe.

---

## 4. Resultados por Característica

| Característica (ISO/IEC 25010:2023) | Peso (`w_i`) | Indicadores PASS | Indicadores FAIL | Indicadores Pendientes | Puntaje (`0–100`) | Estado |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| Seguridad | `25%` | `[X]` | `[X]` | `[X]` | `[XX.X]` | `[PASS/FAIL]` |
| Adecuación funcional | `25%` | `[X]` | `[X]` | `[X]` | `[XX.X]` | `[PASS/FAIL]` |
| Fiabilidad | `13%` | `[X]` | `[X]` | `[X]` | `[XX.X]` | `[PASS/FAIL]` |
| Eficiencia de desempeño | `12%` | `[X]` | `[X]` | `[X]` | `[XX.X]` | `[PASS/FAIL]` |
| Usabilidad *(Capacidad de interacción)* | `10%` | `[X]` | `[X]` | `[X]` | `[XX.X]` | `[PASS/FAIL]` |
| Mantenibilidad | `8%` | `[X]` | `[X]` | `[X]` | `[XX.X]` | `[PASS/FAIL]` |
| Compatibilidad | `4%` | `[X]` | `[X]` | `[X]` | `[XX.X]` | `[PASS/FAIL]` |
| Portabilidad *(Flexibilidad)* | `3%` | `[X]` | `[X]` | `[X]` | `[XX.X]` | `[PASS/FAIL]` |
| **Total ponderado** | **`100%`** | **`[X]`** | **`[X]`** | **`[X]`** | **`[XX.XX]`** | **`[DICTAMEN]`** |

### Visualización de cumplimiento por característica *(completar valores en `0–100`)*

```mermaid
xychart-beta
    title "Puntaje por Característica ISO/IEC 25010:2023"
    x-axis ["Seguridad", "Funcional", "Fiabilidad", "Desempeño", "Usabilidad", "Mantenib.", "Compat.", "Portab."]
    y-axis "Puntaje (0-100)" 0 --> 100
    bar [0, 0, 0, 0, 0, 0, 0, 0]
```

---

## 5. Hallazgos por Severidad

| ID | Severidad | Característica | Descripción del hallazgo y evidencia (`archivo:línea`) | Estado (`Abierto` / `Cerrado`) | Acción aplicada o planificada |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `H-01` | `[Crítico / Alto / Medio / Bajo]` | `[Ej. Seguridad]` | `[Detalle técnico literal observado]` | `[Cerrado / Abierto]` | `[Acción y verificación posterior]` |
| `H-02` | `[...]` | `[...]` | `[...]` | `[...]` | `[...]` |

---

## 6. Evidencia Documental y Técnica

* Modelo de calidad: [`01-modelo-calidad.md`](01-modelo-calidad.md)
* Plan de evaluación: [`03-plan-evaluacion.md`](03-plan-evaluacion.md)
* Entorno y herramientas ejecutadas: [`04-entorno-herramientas.md`](04-entorno-herramientas.md)
* Inventario de artefactos: [`05-artefactos-producto.md`](05-artefactos-producto.md)
* Árbol de decisiones de negocio y seguridad: [`../ARBOL-DECISIONES.md`](../ARBOL-DECISIONES.md)
* Registros de pruebas ejecutadas: `[Referenciar logs / corridas PHPUnit / reportes k6 / reportes ZAP / salidas build]`

---

## 7. Riesgos Residuales

| Riesgo residual | Probabilidad | Impacto | Condición de aceptación / mitigación |
| :--- | :--- | :--- | :--- |
| `[Ej. Uso de contraseña demo admin123 en seeder]` | `[Alta si no se rota]` | `[Crítico]` | `[Rotación obligatoria previa a despliegue productivo según README.md]` |
| `[Ej. Ausencia de pruebas de carga bajo concurrencia]` | `[Media]` | `[Medio]` | `[Ejecutar campaña k6 antes de apertura masiva de inscripciones]` |

---

## 8. Conclusiones y Recomendaciones

1. **Conclusión principal:** `[Redactar conclusión basada estrictamente en los indicadores medidos y reglas de corte.]`
2. **Recomendaciones priorizadas (Corto / Mediano plazo):**
   * `[Prioridad 1 — Seguridad / Producción]`
   * `[Prioridad 2 — Pruebas automatizadas PHPUnit / Vitest]`
   * `[Prioridad 3 — Rendimiento / Usabilidad / Documentación]`

---

## 9. Anexos

* **Anexo A — Umbrales de aprobación:** [`02-umbrales.md`](02-umbrales.md)
* **Anexo B — Matriz de trazabilidad completa:** [`06-matriz-trazabilidad.md`](06-matriz-trazabilidad.md)
* **Anexo C — Método de ponderación y cálculo:** [`07-metodo-agregacion.md`](07-metodo-agregacion.md)

---

**Firma de conformidad:**  
*Evaluador Responsable:* `____________________________` &nbsp;&nbsp; *Fecha:* `[AAAA-MM-DD]`  
*Responsable Técnico:* `____________________________` &nbsp;&nbsp; *Fecha:* `[AAAA-MM-DD]`
