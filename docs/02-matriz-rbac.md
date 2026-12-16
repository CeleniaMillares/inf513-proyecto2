# 🔐 MATRIZ RBAC (5 ROLES OFICIALES)

`✅` permitido; `👁️` solo lectura; `❌` prohibido; `🔸` solo lo propio (con C.I. + código).

> **Soporte Multi-Rol (`usuario_rol`):** Todo usuario interno posee un rol principal (`usuarios.id_rol`) y puede recibir roles adicionales en `usuario_rol` (por ejemplo, `Administrador` + `Encargado`), heredando automáticamente la unión de permisos de todos sus roles activos.

## Credenciales Internas Sembradas (`UsuariosSeeder`)
- `10000001` — **Administrador TI** (`Administrador`) — clave inicial: `admin123`
- `12345678` — **Encargado Admisiones** (`Encargado`) — clave inicial: `admin123`
- `87654321` — **Secretaria Admisiones** (`Secretaria`) — clave inicial: `admin123`
- `11223344` — **Auxiliar Ventanilla** (`Auxiliar`) — clave inicial: `admin123`

## Acciones por Rol

| Acción / Permiso | Administrador | Encargado | Secretaria | Auxiliar | Postulante |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Login, perfil propio y preferencias | ✅ | ✅ | ✅ | ✅ | ❌ |
| CRUD de usuarios, roles y permisos (`gestionar_usuarios` - CU-1) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Bitácora de auditoría y exportación PDF (`ver_auditoria` - CU-1) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Ver catálogo académico y conceptos (`ver_catalogo` - CU-2) | ❌ | ✅ | ✅ | 👁️ | 👁️ |
| CRUD de catálogo y conceptos de pago (`gestionar_catalogo` - CU-2/CU-5) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Ventanilla rápida y postulantes (`ver_ventanilla` - CU-3) | ❌ | ✅ | ✅ | ✅ | ❌ |
| Recibir y observar documentos (`ver_ventanilla` - CU-4) | ❌ | ✅ | ✅ | ✅ | ❌ |
| Validar documentos y aprobar formulario (`validar_documentos` - CU-4) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Generar órdenes de pago y PDF (`gestionar_pagos` - CU-5) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Anular órdenes pendientes con motivo (`anular_ordenes` - CU-5) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Registrar recibos de pago (`registrar_recibos` - CU-5) | ❌ | ✅ | ✅ | ✅ | ❌ |
| Validar y observar recibos (`validar_recibos` - CU-5) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Corregir recibos no validados (`corregir_recibos` - CU-5) | ❌ | ❌ | ❌ | ❌ | ❌ |
| Simular pago electrónico público (CU-5 / RN-02) | ❌ | ❌ | ❌ | ❌ | 🔸 |
| Gestión de ubicación, etiqueta, préstamo y devolución (`ver_ventanilla` - CU-6) | ❌ | ✅ | ✅ | ✅ | ❌ |
| Ver semáforo de cumplimiento y alertas (`ver_ventanilla` - CU-7) | ❌ | ✅ | ✅ | 👁️ | ❌ |
| Cerrar expediente y resolver alertas (`cerrar_expedientes` - CU-7) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Reabrir expediente cerrado con motivo (`reabrir_expedientes` - CU-7) | ❌ | ✅ | ❌ | ❌ | ❌ |
| Reportes operativos (`ver_reportes_operativos` - CU-8) | ❌ | ✅ | ✅ | 👁️ | ❌ |
| Reportes financieros y Dashboard (`ver_reportes_financieros` - CU-8) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Reporte de accesos y seguridad (`ver_reportes_accesos` - CU-8) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Pre-registro web y carga digital (CU-9) | ❌ | ❌ | ❌ | ❌ | 🔸 |
| Consulta pública de estado y comprobante QR por C.I. + código (CU-9) | ❌ | ❌ | ❌ | ❌ | 🔸 |

## Reglas Críticas de Segregación
- **Separación TI vs. Operación:** `Administrador` gestiona exclusivamente seguridad, cuentas, auditoría y reportes de accesos; `Encargado` gestiona y supervisa el flujo académico/administrativo sin administrar cuentas de usuarios.
- **Separación de funciones financieras (`CU-5`):** Quien registra un recibo (`id_usuario_registra`) está bloqueado con `HTTP 403` para validarlo, incluso si posee `validar_recibos`.
- **Protección de órdenes pagadas (`CU-5`):** Una orden `'PAGADA'` o con recibo `'VALIDADO'` no puede anularse (`HTTP 422`).
