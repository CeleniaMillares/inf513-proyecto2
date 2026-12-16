# 07. Método de Ponderación y Agregación de Calidad

**Proyecto:** Sistema Web de Admisión y Registro Universitario — FICH-UAGRM (INF513)  
**Fecha:** 2026-12-16  
**Referencias:** [`01-modelo-calidad.md`](01-modelo-calidad.md) y [`02-umbrales.md`](02-umbrales.md)

---

## 1. Escala de puntuación

Cada indicador y cada característica ISO/IEC 25010:2023 se evalúa en una escala normalizada de **`0` a `100` puntos**:

| Rango de puntaje | Calificación cualitativa | Interpretación |
| :--- | :--- | :--- |
| `90 – 100` | **Excelente** | Cumple holgadamente los umbrales objetivo. |
| `80 – 89` | **Aprobado** | Cumple los umbrales mínimos con observaciones menores no bloqueantes. |
| `70 – 79` | **Aprobado con observaciones** | Requiere plan de remediación acotado antes de producción. |
| `< 70` | **No aprobado** | Incumple criterios mínimos críticos; bloquea el pase a la siguiente etapa. |

---

## 2. Ponderación por criticidad (Total = 100%)

Los pesos reflejan la criticidad operativa del sistema FICH-UAGRM (datos personales de postulantes, integridad de pagos y validez jurídica de expedientes):

| # | Característica (ISO/IEC 25010:2023) | Peso (`w_i`) | Justificación del peso |
| :--- | :--- | :---: | :--- |
| 1 | **Seguridad** | `25%` (`0.25`) | Protege documentos de identidad privados, RBAC de 4 roles, trazabilidad de auditoría e integridad de boletas/expedientes. |
| 2 | **Adecuación funcional** | `25%` (`0.25`) | Garantiza el cumplimiento exacto de `CU-1` a `CU-9`, compatibilidad académica, pagos secuenciales y semáforo de cierre. |
| 3 | **Fiabilidad** | `13%` (`0.13`) | Evita corrupción de correlativos (`PRE`/`EXP`/`ORD`), caídas HTTP `500` y pérdida de integridad en operaciones compuestas. |
| 4 | **Eficiencia de desempeño** | `12%` (`0.12`) | Responde al requisito `RNF-07` (ventanilla ≤ 3 s), paginación de 12 registros y picos en fechas de inscripción. |
| 5 | **Usabilidad** *(Capacidad de interacción)* | `10%` (`0.10`) | Reduce errores en ventanilla mediante ficha por secciones, mensajes en español, `BotonVolver` y accesibilidad WCAG. |
| 6 | **Mantenibilidad** | `8%` (`0.08`) | Facilita evolución académica en INF513/UAGRM con código limpio, arquitectura modular y pruebas reproducibles. |
| 7 | **Compatibilidad** | `4%` (`0.04`) | Asegura contratos CORS entre SPA y API y generación estándar de PDF/Excel/QR. |
| 8 | **Portabilidad** *(Flexibilidad)* | `3%` (`0.03`) | Permite instalación reproducible y paso de local a servidor institucional vía `.env`. |
| — | **Total** | **`100%` (`1.00`)** | Suma ponderada completa de las 8 características del modelo. |

---

## 3. Fórmula de agregación

### 3.1. Puntaje por característica (`P_i`)
Sea $k_i$ el número de indicadores definidos en [`02-umbrales.md`](02-umbrales.md) para la característica $i$, con puntajes individuales $m_{i,j} \in [0, 100]$:

$$P_i = \frac{1}{k_i} \sum_{j=1}^{k_i} m_{i,j}$$

Criterio base para puntuar indicadores discretos:
* Indicador en **PASS** cumpliendo umbral objetivo = `100`.
* Indicador en **PASS** cumpliendo umbral mínimo pero bajo el objetivo (ej. `oxlint` con `0` errores y `34` warnings > `20`) = `85`.
* Indicador en **FAIL** = `0` (o proporcional si es tasa parcial inferior al mínimo).
* Indicador en **Pendiente**:
  * Para el **Puntaje Estricto Global**, se computa como `0` hasta contar con evidencia medida (evita falsos positivos).
  * Complementariamente, se reporta el **Puntaje sobre Evidencia Medida (`P_medido`)** excluyendo los pendientes del denominador, declarando explícitamente el porcentaje de cobertura de medición de la característica.

### 3.2. Puntaje global ponderado (`P_total`)

$$P_{\text{total}} = \sum_{i=1}^{8} w_i \cdot P_i$$

---

## 4. Reglas de corte (Vetos obligatorios)

Independientemente de que el promedio ponderado `P_total` alcance `≥ 80`, el producto recibe dictamen **NO APROBADO** si se cumple cualquiera de las siguientes condiciones de veto:

1. **Veto de Seguridad:** $P_{\text{Seguridad}} < 80$ **o** existe al menos **1 hallazgo Crítico o Alto abierto**.
2. **Veto Funcional:** $P_{\text{Adecuación funcional}} < 85$ **o** algún flujo crítico `CU-1`–`CU-9` falla en pruebas de humo sin remediación verificada.
3. **Veto de Fiabilidad:** $P_{\text{Fiabilidad}} < 80$ **o** se registran errores HTTP `500` / corrupción transaccional en flujos principales.
4. **Veto de Aprobación Global:** $P_{\text{total}} < 80$ (sobre indicadores medidos en evaluación actual, o sobre el total completo en evaluación final pre-producción).

---

## 5. Ejemplo de cálculo con los resultados reales al 2026-12-16

Los datos provienen directamente de [`02-umbrales.md`](02-umbrales.md) tras cerrar `U-10` (`k6` vía Docker), `U-21` (ampliación de PHPUnit a `26/26` tests / `285` assertions / **`84.0%`** cobertura Xdebug + Vitest `6/6` archivos / `11/11` tests) y `U-23` (Chrome `159`, Edge `159`, Firefox `137.0.1` vía BiDi, Chrome Móvil `390x844` y Tablet `768x1024`), manteniendo `U-09` (`0 High`, `0 Medium` en ZAP) y `U-18` (`0` violaciones WCAG en `axe-core`):

| Característica | Peso | Indicadores medidos (`Resultado`) | Indicadores `Pendiente` | Puntaje sobre lo medido (`P_i,medido`) | Puntaje estricto con pendientes = 0 (`P_i,estricto`) |
| :--- | :---: | :--- | :--- | :---: | :---: |
| **Seguridad** | `25%` | `U-04..U-09` (`6/6 PASS`: `0 High`, `0 Medium` en ZAP) | `0` *(ZAP autenticado Bearer pendiente para staging)* | `100.0` | `100.0` |
| **Adecuación funcional** | `25%` | `U-01, U-02, U-03` (`3/3 PASS`) | `0` | `100.0` | `100.0` `(300 / 3)` |
| **Fiabilidad** | `13%` | `U-13, U-14` (`2/2 PASS`) | `U-15` (Uptime prod) | `100.0` | `66.7` `(200 / 3)` |
| **Eficiencia de desempeño** | `12%` | `U-10` (`FAIL=0`: `p95=55.36s` en `artisan serve`, `0.00%` error), `U-11` (`100`), `U-12` (`100`) | `0` | `66.7` `(200 / 3)` | `66.7` `(200 / 3)` |
| **Usabilidad** | `10%` | `U-17` (`PASS=100`), `U-18` (`PASS=85`: `0` errores WCAG A/AA en `axe-core`; SUS pendiente) | `0` *(SUS pendiente)* | `92.5` `(185 / 2)` | `92.5` `(185 / 2)` |
| **Mantenibilidad** | `8%` | `U-19` (`85`), `U-20` (`100`), `U-21` (`PASS=100`: `84.0%` Xdebug ≥ 80% + Vitest `6/6`) | `0` | `95.0` `(285 / 3)` | `95.0` `(285 / 3)` |
| **Compatibilidad** | `4%` | `U-16` (`1/1 PASS`) | `0` | `100.0` | `100.0` `(100 / 1)` |
| **Portabilidad** | `3%` | `U-22` (`100`), `U-23` (`PASS=85`: Chrome + Edge + Firefox + Móvil/Tablet; sin Safari/físico) | `0` | `92.5` `(185 / 2)` | `92.5` `(185 / 2)` |
| **Total ponderado** | **`100%`** | **`22/23` medidos (`21 PASS`, `1 FAIL`)** | **`1` pendiente (`U-15`)** | **`94.63 / 100`** | **`90.29 / 100`** |

*(Nota aritmética: utilizando fracciones exactas `(200/3)` y `(285/3)` antes del redondeo final: `P_medido = 94.6250 → 94.63` y `P_estricto = 90.2917 → 90.29`.)*

### Interpretación transparente del cálculo actual

1. **Cierre de `U-21` (Mantenibilidad) y `U-23` (Portabilidad):** La ampliación de pruebas PHPUnit (`26/26` PASS, `285` assertions, cobertura real Xdebug **`84.0%`** ≥ objetivo `80%`) eleva Mantenibilidad de `61.7` a **`95.0`** (`U-21 = 100`), y la ejecución completa de los 5 flujos en Chrome `159`, Edge `159`, Firefox `137.0.1` y viewport móvil/tablet eleva Portabilidad estricta de `50.0` a **`92.5`** (`U-23 = 85`).
2. **Medición real de `U-10` con `k6` vía Docker:** Aunque `0.00%` de las peticiones fallaron (`31/31` checks PASS), el servidor embebido monohilo `php artisan serve` registró `p(95)=55.36s` (`> 3.0s`) al atender 50 VUs en serie; por ello Eficiencia de desempeño pasa a `66.7` y `P_medido` refleja `94.63 / 100` (antes `96.18` al estar excluido del denominador). Es obligatorio re-medir `U-10` contra Nginx + PHP-FPM con múltiples workers.
3. **Puntaje estricto global (`90.29 / 100`):** Con `22` de `23` indicadores medidos (`95.7%` de cobertura evaluada) y ningún veto activo en Seguridad (`100.0`), Funcionalidad (`100.0`) ni Fiabilidad (`100.0` medido), el índice estricto sube de `86.35` a **`90.29 / 100`**, dejando como único pendiente estructural `U-15` (uptime en producción continua) y la re-medición de `U-10` bajo PHP-FPM.
