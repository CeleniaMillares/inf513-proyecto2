# 📋 REQUISITOS DEL SISTEMA

## 1. REQUISITOS FUNCIONALES (RF)

| Nro. | Nombre | Descripción | Prioridad |
| :--- | :--- | :--- | :--- |
| **RF01** | Gestión de Usuarios y Roles | El sistema debe permitir crear, modificar, desactivar y asignar roles a los usuarios. | Crítica |
| **RF02** | Autenticación y Perfil | El sistema debe permitir el inicio de sesión seguro con C.I. y contraseña, y la edición del perfil. | Crítica |
| **RF03** | Gestión de Auditoría | El sistema debe registrar logins exitosos, fallidos, IPs y recursos accedidos. | Crítica |
| **RF04** | Gestión de Carreras | El sistema debe permitir crear, modificar y desactivar carreras. | Alta |
| **RF05** | Gestión de Gestiones Académicas | El sistema debe permitir crear y modificar gestiones (periodos). | Alta |
| **RF06** | Gestión de Tipos de Trámite | El sistema debe permitir crear y modificar tipos de trámite. | Alta |
| **RF07** | Consulta de Catálogo Académico | El postulante debe poder consultar carreras, gestiones y requisitos desde el portal web. | Importante |
| **RF08** | Gestión de Postulantes y Expedientes | El sistema debe permitir registrar postulantes y generar su expediente único. | Crítica |
| **RF09** | Gestión de Formularios | El sistema debe permitir el llenado de formularios de admisión (web y ventanilla). | Crítica |
| **RF10** | Consulta de Expedientes e Historial | El sistema debe permitir consultar el historial de un expediente. | Crítica |
| **RF11** | Gestión de Recepción Documental | El sistema debe permitir registrar la recepción de documentos físicos. | Crítica |
| **RF12** | Gestión de Observaciones y Adjuntos | El sistema debe permitir observar documentos y adjuntar archivos digitales. | Alta |
| **RF13** | Consulta y Lista de Requisitos | El sistema debe mostrar la lista de requisitos exigidos por tipo de trámite. | Crítica |
| **RF14** | Gestión de Conceptos e Importes | El sistema debe permitir configurar conceptos de pago y sus montos. | Crítica |
| **RF15** | Gestión de Órdenes de Pago | El sistema debe generar órdenes de pago en PDF. | Crítica |
| **RF16** | Gestión de Anulación de Órdenes | El sistema debe permitir anular órdenes de pago con un motivo. | Alta |
| **RF17** | Gestión de Registro de Recibos | El sistema debe permitir registrar recibos de caja asociados a órdenes. | Crítica |
| **RF18** | Gestión de Validación de Pagos | El sistema debe permitir validar recibos de pago. | Crítica |
| **RF19** | Consulta de Estado de Pagos | El sistema debe mostrar el estado de pagos por expediente. | Crítica |
| **RF20** | Gestión de Ubicación de Expedientes | El sistema debe registrar la ubicación física del expediente (Gabinete, Cajón, Posición). | Crítica |
| **RF21** | Gestión de Préstamos y Devoluciones | El sistema debe registrar préstamos y devoluciones de expedientes. | Alta |
| **RF22** | Consulta y Movimientos Físicos | El sistema debe mostrar el historial de movimientos físicos. | Crítica |
| **RF23** | Gestión de Seguimiento Integral | El sistema debe mostrar un semáforo de cumplimiento por expediente. | Crítica |
| **RF24** | Gestión de Verificación y Cierre | El sistema debe permitir cerrar un expediente como "Listo para Registro Institucional". | Crítica |
| **RF25** | Gestión de Alertas Administrativas | El sistema debe generar alertas automáticas por documentos observados o pagos pendientes. | Alta |
| **RF26** | Gestión de Reportes Operativos | El sistema debe generar reportes operativos exportables a PDF/Excel. | Alta |
| **RF27** | Gestión de Reportes Financieros | El sistema debe generar reportes financieros exportables a PDF/Excel. | Alta |
| **RF28** | Gestión de Estadísticas y Exportación | El sistema debe mostrar un dashboard con gráficos estadísticos. | Alta |
| **RF29** | Pre-Registro Web y Llenado de Formulario en Línea | El postulante debe poder pre-registrarse desde el portal web. | Crítica |
| **RF30** | Carga Digital Previa de Requisitos y Comprobante QR | El postulante debe poder subir documentos digitales y obtener un comprobante con QR. | Alta |
| **RF31** | Búsqueda y Precarga en Ventanilla Rápida por Código/C.I. | El operador debe poder buscar un pre-registro por C.I. o código para precargar datos. | Crítica |

---

## 2. REQUISITOS NO FUNCIONALES (RNF)

| Nro. | Nombre | Descripción | Prioridad |
| :--- | :--- | :--- | :--- |
| **RNF-01** | Interfaz intuitiva | El sistema deberá presentar opciones, formularios y mensajes claros para facilitar su uso. | Alta |
| **RNF-02** | Seguridad de credenciales | Las contraseñas deberán almacenarse encriptadas con bcrypt. | Crítica |
| **RNF-03** | Control de acceso (RBAC) | El sistema deberá restringir el acceso a rutas y acciones según el rol. | Crítica |
| **RNF-04** | Trazabilidad de acciones | Toda operación sensible deberá registrar usuario, fecha y hora en auditoría. | Crítica |
| **RNF-05** | Integridad de códigos únicos | El sistema deberá garantizar la unicidad de códigos EXP y PRE. | Alta |
| **RNF-06** | Validación en cliente y servidor | Los formularios deberán validarse en ambos lados con mensajes en español. | Alta |
| **RNF-07** | Rendimiento en Ventanilla Rápida | La precarga de datos deberá completarse en máximo 3 segundos. | Alta |
| **RNF-08** | Disponibilidad del portal web | El portal de Pre-Registro deberá estar disponible 24/7. | Alta |
| **RNF-09** | Temas dinámicos | La interfaz deberá permitir 3 temas (Aspirante, Administrativo, Institucional) y modo Día/Noche. | Alta |
| **RNF-10** | Accesibilidad universal | La interfaz deberá incluir controles para escalar fuente y alternar alto contraste (WCAG). | Alta |
| **RNF-11** | Contador de visitas persistente | Cada vista deberá mostrar un contador de accesos en el Footer. | Media |
| **RNF-12** | Búsqueda global | El Header deberá incluir una barra de búsqueda predictiva. | Alta |
| **RNF-13** | Bitácora de auditoría ampliada | Se deberán registrar logins exitosos, fallidos, IPs y recursos accedidos. | Crítica |
| **RNF-14** | Menú dinámico por rol | El menú de React deberá renderizarse según los permisos del rol. | Alta |
| **RNF-15** | Dashboard estadístico | El sistema deberá proveer un panel analítico con gráficos. | Alta |
| **RNF-16** | Persistencia de visitas | Se deberá crear una tabla en PostgreSQL para el registro de visitas. | Media |
| **RNF-17** | Persistencia de auditoría ampliada | Se deberá ampliar la tabla de auditoría con campos `ip`, `recurso` y `resultado`. | Crítica |
| **RNF-18** | Persistencia de preferencias de usuario | Se deberá crear una tabla para almacenar el tema y accesibilidad por usuario. | Media |
| **RNF-19** | Arquitectura de 3 capas | El sistema deberá implementarse con React, Laravel API y PostgreSQL. | Crítica |
| **RNF-20** | Compatibilidad multiplataforma | El sistema deberá ser accesible desde navegadores modernos en escritorio y tablets. | Media |

---

## 3. REGLAS DE NEGOCIO (RN)

| Nro. | Nombre | Descripción |
| :--- | :--- | :--- |
| **RN-01** | Pago presencial | El pago es presencial (Orden de Pago -> Recibo de Caja -> Validación). No hay pasarela real. |
| **RN-02** | Simulación de Pago Electrónico | Se agregará un botón "Simular Pago" que registra una transacción ficticia y cambia el estado a PAGADA. No hay planes de pago ni suscripciones. |
| **RN-03** | Cotejo físico-digital | El operador debe validar los documentos físicos contra los digitales subidos en el Pre-Registro. |
| **RN-04** | Estados del Expediente | Los estados son: PRE_REGISTRADO, OBSERVADO, APROBADO, LISTO_REGISTRO. |
| **RN-05** | Roles y Permisos (5 Roles + Multi-rol) | Existen 5 roles oficiales (`Administrador`, `Encargado`, `Secretaria`, `Auxiliar`, `Postulante`) asignables individual o simultáneamente mediante `usuario_rol`. `Administrador` gestiona seguridad, usuarios, auditoría y accesos; `Encargado` y `Secretaria` validan pagos y cierran expedientes; solo `Encargado` reabre expedientes cerrados. |
| **RN-06** | Código único de expediente | El sistema debe generar códigos únicos para expedientes y pre-registros con formato `EXP-AAAA-XXX` y `PRE-AAAA-XXX`, respectivamente. La generación debe usar una secuencia o bloqueo que garantice unicidad bajo concurrencia. |