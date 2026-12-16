# 📋 ESPECIFICACIÓN DE CASOS DE USO

Este documento detalla los casos de uso del Sistema de Admisión y Registro FICH, siguiendo el formato profesional de Acción del Actor / Respuesta del Sistema.

---

## CU-1: Gestión de Usuarios, Roles y Auditoría

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-1 |
| **Actor** | Administrador (Principal — gestión de usuarios, roles, permisos y auditoría); Encargado, Secretaria y Auxiliar (Secundarios — inicio de sesión y gestión de su propio perfil). |
| **Descripción** | El Administrador gestiona las cuentas de usuario del personal interno, asignando un rol principal y opcionalmente roles adicionales mediante `usuario_rol` (heredando la unión de permisos). Además, consulta y exporta la bitácora de auditoría con inicios de sesión (exitosos y fallidos), direcciones IP, User-Agent y recursos accedidos. |
| **Propósito** | Garantizar la seguridad, separación de funciones TI/Operación y trazabilidad del sistema según los 5 roles oficiales (`Administrador`, `Encargado`, `Secretaria`, `Auxiliar`, `Postulante`). |
| **Precondiciones** | • El Administrador debe haber iniciado sesión.<br>• Debe contar con los permisos `gestionar_usuarios` / `ver_auditoria`. |
| **Postcondiciones** | • El usuario queda registrado o actualizado en la base de datos.<br>• La bitácora de auditoría registra la acción con fecha, hora e IP. |
| **Flujo Normal** | **Registrar Usuario**<br>**Acción del actor:**<br>• Accede a Usuarios.<br>• Selecciona "Nuevo Usuario".<br>• Ingresa nombres, apellidos, C.I., email, contraseña, sube foto y asigna un Rol.<br>• Presiona "Guardar".<br>**Respuesta del sistema:**<br>• Valida que los datos sean correctos y que la C.I./email no estén duplicados.<br>• Encripta la contraseña (bcrypt).<br>• Registra el usuario en la BD y crea sus preferencias por defecto.<br>• Muestra mensaje de éxito en español.<br><br>**Modificar Usuario**<br>**Acción del actor:**<br>• Accede al listado de usuarios.<br>• Selecciona el usuario.<br>• Actualiza los datos.<br>• Presiona "Guardar Cambios".<br>**Respuesta del sistema:**<br>• Valida los datos modificados.<br>• Actualiza la información en la BD.<br>• Muestra mensaje de confirmación.<br><br>**Desactivar Usuario**<br>**Acción del actor:**<br>• Accede al listado de usuarios.<br>• Selecciona el usuario.<br>• Presiona "Desactivar" y confirma.<br>**Respuesta del sistema:**<br>• Cambia el estado del usuario a Inactivo.<br>• Actualiza la BD.<br>• Muestra mensaje de confirmación. |

---

## CU-2: Gestión de Catálogo Académico

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-2 |
| **Actor** | Encargado y Secretaria (Principales), Postulante (Secundario, solo consulta pública). |
| **Descripción** | El personal administrativo administra las carreras, gestiones académicas, tipos de trámite y requisitos documentales exigidos. El postulante puede consultar esta información desde el portal web. |
| **Propósito** | Centralizar y mantener actualizada la oferta académica de la FICH para la atención en ventanilla y el pre-registro web. |
| **Precondiciones** | • El usuario administrativo debe haber iniciado sesión.<br>• Debe contar con permisos de gestión de catálogo. |
| **Postcondiciones** | • La carrera, gestión, tipo de trámite o requisito queda registrado/actualizado.<br>• Los cambios se reflejan en el portal público. |
| **Flujo Normal** | **Registrar Carrera**<br>**Acción del actor:**<br>• Accede a Catálogo Académico.<br>• Selecciona "Nueva Carrera".<br>• Ingresa nombre y código.<br>• Presiona "Guardar".<br>**Respuesta del sistema:**<br>• Valida que el nombre/código no estén duplicados.<br>• Registra la carrera en la BD.<br>• Muestra mensaje de éxito.<br><br>**Modificar Carrera**<br>**Acción del actor:**<br>• Accede al listado de carreras.<br>• Selecciona la carrera.<br>• Actualiza los datos.<br>• Presiona "Guardar Cambios".<br>**Respuesta del sistema:**<br>• Valida los datos.<br>• Actualiza la BD.<br>• Muestra mensaje de confirmación.<br><br>**Desactivar Carrera**<br>**Acción del actor:**<br>• Accede al listado de carreras.<br>• Selecciona la carrera.<br>• Presiona "Desactivar" y confirma.<br>**Respuesta del sistema:**<br>• Cambia el estado a Inactivo.<br>• Actualiza la BD.<br>• Muestra mensaje de confirmación. |

---

## CU-3: Gestión de Postulantes y Formularios (Ventanilla Rápida)

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-3 |
| **Actor** | Auxiliar, Secretaria y Encargado. |
| **Descripción** | El operador busca al postulante por C.I. para recuperar los datos del Pre-Registro Web (si existe) o registrarlo directamente en ventanilla. Al confirmar, el sistema genera un código único de expediente. |
| **Propósito** | Acelerar la atención en ventanilla mediante la precarga de datos y consolidar la carpeta virtual del postulante sin duplicados. |
| **Precondiciones** | • El operador debe haber iniciado sesión.<br>• El postulante se presenta con su C.I. |
| **Postcondiciones** | • El expediente queda formalizado con un código único (EXP-2026-XXX).<br>• El formulario queda en estado `PRE_REGISTRADO`. |
| **Flujo Normal** | **Buscar Postulante**<br>**Acción del actor:**<br>• Accede a Ventanilla Rápida.<br>• Ingresa la C.I. del postulante.<br>• Presiona "Buscar".<br>**Respuesta del sistema:**<br>• Recupera los datos del Pre-Registro Web (si existen).<br>• Muestra los datos en pantalla.<br><br>**Confirmar Expediente**<br>**Acción del actor:**<br>• Revisa los datos precargados.<br>• Presiona "Confirmar y Generar Expediente".<br>**Respuesta del sistema:**<br>• Genera el código `EXP-2026-XXX`.<br>• Deja el expediente en estado `PRE_REGISTRADO`.<br>• Registra en auditoría y dispara evento Observer.<br>• Muestra mensaje de éxito con el código generado.<br><br>**Registro Directo (sin pre-registro)**<br>**Acción del actor:**<br>• Si no hay pre-registro, ingresa los datos personales.<br>• Presiona "Guardar".<br>**Respuesta del sistema:**<br>• Valida los datos.<br>• Crea el expediente con origen "VENTANILLA".<br>• Genera el código y deja el expediente en estado `PRE_REGISTRADO`. |

---

## CU-4: Gestión de Documentación Física y Cotejo

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-4 |
| **Actor** | Secretaria y Encargado (Principales), Auxiliar (Secundario). |
| **Descripción** | El operador coteja los documentos físicos entregados por el postulante contra los digitales subidos en el Pre-Registro Web. Puede marcarlos como "Validado" u "Observado". |
| **Propósito** | Garantizar la autenticidad del expediente y mantener trazabilidad de quién recibió y validó cada documento. |
| **Precondiciones** | • El expediente debe estar creado (CU3).<br>• Los requisitos deben estar configurados (CU2). |
| **Postcondiciones** | • Cada documento queda en estado "Validado" u "Observado".<br>• Si se observa, se genera una alerta automática (Patrón Observer). |
| **Flujo Normal** | **Validar Documento**<br>**Acción del actor:**<br>• Accede al expediente.<br>• Selecciona la pestaña "Documentación".<br>• Revisa el documento físico vs. digital.<br>• Presiona "Validar".<br>**Respuesta del sistema:**<br>• Marca el documento como "VALIDADO".<br>• Registra el usuario y fecha.<br>• Actualiza el contador de pendientes.<br>• Muestra mensaje de confirmación.<br><br>**Observar Documento**<br>**Acción del actor:**<br>• Selecciona el documento con fallas.<br>• Presiona "Observar".<br>• Ingresa el motivo.<br>• Confirma.<br>**Respuesta del sistema:**<br>• Marca el documento como "OBSERVADO".<br>• Dispara evento Observer y genera alerta.<br>• Muestra mensaje de confirmación. |

---

## CU-5: Gestión de Pagos, Órdenes y Recibos

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-5 |
| **Actor** | Encargado y Secretaria (Principales), Auxiliar (Secundario, solo registra). |
| **Descripción** | El operador genera Órdenes de Pago con múltiples conceptos, registra los Recibos de Caja y valida los comprobantes. |
| **Propósito** | Llevar un control financiero cruzado, evitando recibos duplicados o trámites sin pago confirmado. |
| **Precondiciones** | • El expediente debe estar activo (CU3).<br>• Los conceptos de pago deben estar configurados. |
| **Postcondiciones** | • La Orden de Pago es emitida.<br>• El Recibo es registrado y validado. |
| **Flujo Normal** | **Generar Orden de Pago**<br>**Acción del actor:**<br>• Encargado o Secretaria accede al expediente y selecciona conceptos configurados (`gestionar_pagos`).<br>**Respuesta del sistema:**<br>• Calcula el total, genera el código único y emite la orden `EMITIDA` en PDF.<br><br>**Anular Orden**<br>**Acción del actor:**<br>• Encargado o Secretaria selecciona una orden emitida y escribe el motivo.<br>**Respuesta del sistema:**<br>• Impide la anulación si existe un recibo `VALIDADO`; de lo contrario cambia la orden a `ANULADA` y registra el motivo y responsable.<br><br>**Registrar Recibo**<br>**Acción del actor:**<br>• Encargado, Secretaria o Auxiliar registra número, fecha y monto positivo asociado a la orden.<br>**Respuesta del sistema:**<br>• Valida duplicados y monto, y crea el recibo `REGISTRADO`.<br><br>**Validar Pago**<br>**Acción del actor:**<br>• Encargado o Secretaria valida el recibo sin haberlo registrado.<br>**Respuesta del sistema:**<br>• Cambia el recibo a `VALIDADO` y registra el validador.<br>• Puede disparar solo `PRE_REGISTRADO -> APROBADO` si se cumplen las demás condiciones de D2.<br>• Nunca realiza el cierre a `LISTO_REGISTRO`.<br><br>**Simular Pago**<br>**Acción del actor:**<br>• El postulante accede al enlace público con C.I. y código, sobre su propia orden `EMITIDA`.<br>**Respuesta del sistema:**<br>• Crea un recibo `SIMULADO` ya `VALIDADO`, pasa la orden a `PAGADA` y audita el resultado. La interfaz informa que no tiene valor real. |

---

## CU-6: Gestión de Archivo Físico

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-6 |
| **Actor** | Auxiliar, Secretaria y Encargado. |
| **Descripción** | El operador registra la ubicación física del expediente (Gabinete, Cajón, Posición), genera etiquetas y controla préstamos y devoluciones. |
| **Propósito** | Evitar extravíos de documentación original y mantener trazabilidad de los movimientos físicos. |
| **Precondiciones** | • El expediente debe tener documentación recibida (CU4). |
| **Postcondiciones** | • La ubicación física queda registrada.<br>• El préstamo/devolución queda en el historial. |
| **Flujo Normal** | **Registrar Ubicación**<br>**Acción del actor:**<br>• Accede a Archivo Físico.<br>• Selecciona el expediente.<br>• Ingresa Gabinete, Cajón y Posición.<br>• Presiona "Guardar".<br>**Respuesta del sistema:**<br>• Registra la ubicación en la BD.<br>• Genera la etiqueta imprimible.<br>• Muestra mensaje de éxito.<br><br>**Registrar Préstamo**<br>**Acción del actor:**<br>• Selecciona el expediente.<br>• Presiona "Prestar".<br>• Ingresa responsable y motivo.<br>• Confirma.<br>**Respuesta del sistema:**<br>• Cambia el estado a "PRESTADO".<br>• Registra la fecha y hora.<br>• Muestra mensaje de confirmación.<br><br>**Registrar Devolución**<br>**Acción del actor:**<br>• Selecciona el expediente prestado.<br>• Presiona "Devolver".<br>• Confirma.<br>**Respuesta del sistema:**<br>• Cambia el estado a "EN_ARCHIVO".<br>• Registra la fecha y hora.<br>• Muestra mensaje de confirmación. |

---

## CU-7: Gestión de Seguimiento Integral, Alertas y Cierre

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-7 |
| **Actor** | Encargado y Secretaria (Principales), Auxiliar (Secundario, solo visualiza). |
| **Descripción** | El operador visualiza el semáforo de cumplimiento del expediente. Encargado o Secretaria pueden cerrarlo como "Listo para Registro Institucional"; solo el Encargado puede reabrirlo. |
| **Propósito** | Asegurar el control de calidad total del expediente antes de su remisión institucional. |
| **Precondiciones** | • El expediente debe tener datos en CU3, CU4, CU5 y CU6. |
| **Postcondiciones** | • El expediente queda cerrado y bloqueado para modificaciones.<br>• Se registra en auditoría. |
| **Flujo Normal** | **Verificar y Cerrar Expediente**<br>**Acción del actor:**<br>• Encargado o Secretaria accede al semáforo y solicita el cierre.<br>**Respuesta del sistema:**<br>• Dentro del bloqueo reevalúa las seis condiciones de `docs/estados.md`.<br>• Si falta una condición, conserva el estado y muestra alertas.<br>• Si todas pasan, cambia a `LISTO_REGISTRO`, registra responsable y fecha, y bloquea mutaciones con HTTP 423.<br><br>**Reabrir Expediente**<br>**Acción del actor:**<br>• Solo el Encargado selecciona el expediente cerrado e indica el motivo obligatorio.<br>**Respuesta del sistema:**<br>• Cambia `LISTO_REGISTRO -> APROBADO`, registra el motivo y auditoría y desbloquea las acciones permitidas. |

---

## CU-8: Gestión de Reportes y Estadísticas

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-8 |
| **Actor** | Encargado y Secretaria (reportes operativos, financieros y dashboard), Administrador (reporte de accesos y seguridad), Auxiliar (solo reportes operativos). |
| **Descripción** | El operador genera reportes operativos, financieros y de accesos al sitio web, exportables a PDF y Excel. |
| **Propósito** | Proporcionar información oportuna para la toma de decisiones y rendición de cuentas. |
| **Precondiciones** | • El usuario debe haber iniciado sesión.<br>• Debe haber datos operativos registrados. |
| **Postcondiciones** | • El reporte es visualizado o descargado.<br>• La acción queda registrada en auditoría. |
| **Flujo Normal** | **Generar Reporte**<br>**Acción del actor:**<br>• Accede a Reportes.<br>• Selecciona el tipo de reporte.<br>• Aplica filtros (Gestión, Carrera, Fecha).<br>• Presiona "Exportar a PDF/Excel".<br>**Respuesta del sistema:**<br>• Genera el reporte.<br>• Lo descarga en el formato seleccionado.<br>• Registra la acción en auditoría.<br><br>**Consultar Accesos**<br>**Acción del actor:**<br>• Accede a Reportes de Accesos.<br>• Aplica filtros por fecha.<br>• Presiona "Consultar".<br>**Respuesta del sistema:**<br>• Muestra métricas de visitas y logins fallidos.<br>• Registra la acción en auditoría. |

---

## CU-9: Pre-Registro Web del Postulante

| Campo | Detalle |
| :--- | :--- |
| **ID Caso de Uso** | CU-9 |
| **Actor** | Postulante (Estudiante Nuevo). |
| **Descripción** | El postulante inicia su trámite desde el portal web, completa su formulario, sube documentos digitales y genera un comprobante con código único/QR. |
| **Propósito** | Descongestionar la atención presencial y preparar el expediente virtual antes de acudir a ventanilla. |
| **Precondiciones** | • Deben existir carreras y gestiones activas (CU2).<br>• El postulante debe tener acceso a internet y sus documentos escaneados. |
| **Postcondiciones** | • El expediente se crea en estado "Pre-Registrado (Web)".<br>• El postulante descarga su comprobante con código único. |
| **Flujo Normal** | **Realizar Pre-Registro**<br>**Acción del actor:**<br>• Accede al portal web.<br>• Selecciona "Iniciar Pre-Registro".<br>• Ingresa su C.I., datos personales, carrera y gestión.<br>• Llena el formulario.<br>• Sube sus documentos digitales.<br>• Presiona "Finalizar".<br>**Respuesta del sistema:**<br>• Valida que la C.I. no tenga un trámite activo.<br>• Crea el expediente con origen "WEB".<br>• Genera el código `PRE-2026-XXX`.<br>• Muestra el comprobante descargable con QR.<br><br>**Consultar Estado**<br>**Acción del actor:**<br>• Accede a "Consulta de Estado".<br>• Ingresa su C.I. y código.<br>• Presiona "Consultar".<br>**Respuesta del sistema:**<br>• Muestra el estado del expediente.<br>• Registra la consulta en auditoría. | 