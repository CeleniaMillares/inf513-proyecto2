# Estados y transiciones del expediente

## Estados

| Estado | Significado |
| :--- | :--- |
| `PRE_REGISTRADO` | Expediente creado desde el portal o en ventanilla. |
| `OBSERVADO` | Existe al menos una observación documental abierta. |
| `APROBADO` | Documentación validada y pagos validados. |
| `LISTO_REGISTRO` | Expediente cerrado con las seis condiciones de cierre cumplidas. |

## Transiciones de expediente

| Desde | Hacia | Disparador | Responsable |
| :--- | :--- | :--- | :--- |
| Nuevo | `PRE_REGISTRADO` | Pre-registro web o registro en ventanilla | Postulante u operador |
| `PRE_REGISTRADO` | `OBSERVADO` | Se observa un documento recibido | Operador |
| `OBSERVADO` | `PRE_REGISTRADO` | Se subsanan todas las observaciones | Automático |
| `PRE_REGISTRADO` | `APROBADO` | Todos los documentos están validados y el pago está validado | Automático |
| `APROBADO` | `OBSERVADO` | Se observa un documento nuevo | Operador |
| `APROBADO` | `LISTO_REGISTRO` | Cierre que cumple las seis condiciones | Encargado o Secretaria mediante CU-7 |
| `LISTO_REGISTRO` | `APROBADO` | Reapertura con motivo | Solo Encargado |

Ningún otro flujo puede escribir `LISTO_REGISTRO`. Las transiciones deben centralizarse en `ExpedienteEstadoService`.

## Condiciones del cierre

Un expediente solo puede cerrar cuando las seis condiciones se cumplen simultáneamente y dentro del bloqueo o transacción del cierre:

1. Todos los requisitos del trámite fueron recibidos y están `VALIDADO`.
2. No existen observaciones abiertas.
3. Todas las órdenes no anuladas están `PAGADA`.
4. Todos los recibos están `VALIDADO`.
5. Tiene ubicación física asignada.
6. El expediente no está `PRESTADO`.

La deuda o alerta pendiente impide el cierre. Un expediente en `LISTO_REGISTRO` queda bloqueado: documentos, órdenes, recibos, préstamos y formulario responden HTTP 423 con mensaje en español. Solo la reapertura del Encargado lo devuelve a `APROBADO`.

## Glosario documental

### Documento

`PENDIENTE -> RECIBIDO -> VALIDADO | OBSERVADO -> subsanado -> RECIBIDO`

- `PENDIENTE`: requisito todavía no recibido.
- `RECIBIDO`: documentación física digitalizada o recibida.
- `VALIDADO`: cotejo físico-digital aprobado.
- `OBSERVADO`: requiere corrección o subsanación.
- Al subsanar, el documento vuelve a `RECIBIDO` para un nuevo cotejo.

### Orden de pago

`EMITIDA -> PAGADA | ANULADA`

### Recibo

`REGISTRADO -> VALIDADO`

### Archivo físico

`EN_ARCHIVO ⇄ PRESTADO`
