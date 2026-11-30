# Reglas y decisiones para la corrección de hallazgos

## Reglas para el agente (aplican a todas las fases)
1. Lee antes: `docs/auditoria_implementacion.md`, la Constitución, `.opencode-rules`, `AGENTS.md` y este archivo.
2. Por cada ID: (a) verifica que el hallazgo sigue existiendo en la evidencia citada; si ya no existe, márcalo NO APLICA con prueba; (b) corrige con el diff mínimo; (c) agrega o ajusta un test que falle antes y pase después.
3. Alcance: toca SOLO lo necesario para los IDs del prompt. Prohibido refactorizar por gusto, renombrar, agregar dependencias o implementar cosas fuera de CU0–CU9. Si algo exige salir del alcance, detente y pregunta.
4. Reglas del proyecto: PK/FK UUID con nomenclatura `id_tabla`; modelos con `$incrementing=false`, `$keyType='string'`, `$primaryKey`; Laravel 12; mensajes y validaciones en español; la lógica nueva va en `app/Services` o `app/Support`, no en controladores.
5. Migraciones: si el proyecto no está desplegado, se pueden editar las existentes y correr `migrate:fresh --seed` SOLO en la BD local de desarrollo; anúncialo en el informe.
6. Al terminar ejecuta `php artisan test` y, en `frontend/`, `npm run build` y `npm run lint` (si existe). Corrige lo que falle por tu causa; reporta lo ajeno sin ocultarlo.
7. Registra en `docs/correcciones.md` una fila por ID: `ID | Estado (CORREGIDO / NO APLICA / BLOQUEADO / PENDIENTE) | Archivos tocados | Test | Notas`.
8. Un commit por prompt: `fix(<id del prompt>): <resumen>`. Sin push.
9. Salida final en consola: IDs corregidos, NO APLICA o BLOQUEADOS con motivo, resultado de tests/build y preguntas pendientes.
10. Ejecuta SOLO lo pedido y detente.

## Decisiones de diseño aprobadas (fuente de verdad)

**D1 Roles:** solo 4: Encargado, Secretaria, Auxiliar, Postulante. El Postulante NO tiene cuenta ni login: accede al portal público por C.I. + código. No existe el rol "Autoridades".

**D2 Estados del expediente:**
| Desde | Hacia | Disparador | Quién |
|---|---|---|---|
| (nuevo) | PRE_REGISTRADO | Pre-registro web o registro en ventanilla | Postulante / Operador |
| PRE_REGISTRADO | OBSERVADO | Se observa un documento | Operador |
| OBSERVADO | PRE_REGISTRADO | Se subsanan todas las observaciones | Automático |
| PRE_REGISTRADO | APROBADO | Todos los documentos VALIDADOS y pago validado | Automático |
| APROBADO | OBSERVADO | Se observa un documento nuevo | Operador |
| APROBADO | LISTO_REGISTRO | Cierre con las 6 condiciones | Encargado o Secretaria (SOLO CU-7) |
| LISTO_REGISTRO | APROBADO | Reapertura con motivo | Solo Encargado |
Ningún otro flujo puede escribir LISTO_REGISTRO. Las transiciones se centralizan en `ExpedienteEstadoService`.

**D3 Cierre ("todo en verde"), las 6 a la vez:** (1) requisitos del trámite recibidos y VALIDADOS; (2) cero observaciones abiertas; (3) órdenes no anuladas PAGADAS; (4) recibos VALIDADOS; (5) ubicación física asignada; (6) expediente no PRESTADO. Se reevalúan DENTRO del lock del cierre. En LISTO_REGISTRO el expediente queda bloqueado: documentos, órdenes, recibos, préstamos y formulario responden HTTP 423 con mensaje en español.

**D4 Permisos de pagos:** `generar_ordenes` (Encargado, Secretaria, Auxiliar); `anular_ordenes` con motivo (Encargado, Secretaria; no si hay recibo VALIDADO); `registrar_recibos` (Encargado, Secretaria, Auxiliar); `validar_recibos` (Encargado, Secretaria). Separación de funciones: quien registró un recibo NO puede validarlo. Validar un recibo nunca cierra el expediente; solo puede disparar PRE_REGISTRADO → APROBADO según D2.

**D5 Simular Pago (RN-02):** endpoint público con throttle, autenticado por C.I. + código, solo sobre órdenes propias EMITIDAS. Crea un recibo `origen='SIMULADO'` ya VALIDADO (automático, sin usuario validador), pasa la orden a PAGADA y audita. La UI indica que es una simulación sin valor real.

**D6 Reportes:** operativos: Encargado, Secretaria y Auxiliar (solo lectura). Financieros y dashboard: Encargado y Secretaria. Accesos: solo Encargado. Toda consulta y exportación se audita. Filtros obligatorios: Gestión, Carrera y rango de Fechas.

**D7 Reabrir:** solo Encargado, con motivo obligatorio, auditado.

**D8 Consulta pública:** solo código, estado, carrera, gestión, trámite, nombre abreviado (primer nombre + inicial de apellido), C.I. enmascarada, estado de requisitos y de pagos. NUNCA teléfono, email, dirección, fecha de nacimiento ni datos completos.

**D9 Email:** cualquier email válido (se elimina la restricción `@gmail.com`).
