# 🔐 MATRIZ RBAC

`✅` permitido; `👁️` solo lectura; `❌` prohibido; `🔸` solo lo propio.

## Acciones por rol

| Acción | Encargado | Secretaria | Auxiliar | Postulante |
| :--- | :---: | :---: | :---: | :---: |
| Login, perfil propio y preferencias | ✅ | ✅ | ✅ | ❌ |
| CRUD de usuarios y roles (CU-1) | ✅ | ❌ | ❌ | ❌ |
| CRUD de carrera, gestión, trámite y requisitos (CU-2) | ✅ | ✅ | ❌ | ❌ |
| Consulta pública del catálogo (CU-2/CU-9) | — | — | — | 👁️ |
| Ventanilla rápida por C.I./código (CU-3) | ✅ | ✅ | ✅ | ❌ |
| Registrar/observar documentos (CU-4) | ✅ | ✅ | ✅ | ❌ |
| Validar documentos (CU-4) | ✅ | ✅ | ❌ | ❌ |
| Generar órdenes (CU-5) | ✅ | ✅ | ✅ | ❌ |
| Anular órdenes con motivo (CU-5) | ✅ | ✅ | ❌ | ❌ |
| Registrar recibos (CU-5) | ✅ | ✅ | ✅ | ❌ |
| Validar recibos (CU-5) | ✅ | ✅ | ❌ | ❌ |
| Simular pago público (CU-5/D5) | ❌ | ❌ | ❌ | 🔸 |
| Consultar estado de pagos (CU-5) | ✅ | ✅ | ✅ | 🔸 |
| Gestión de ubicación, préstamo y devolución (CU-6) | ✅ | ✅ | ✅ | ❌ |
| Ver semáforo y alertas (CU-7) | ✅ | ✅ | 👁️ | ❌ |
| Cerrar expediente (CU-7) | ✅ | ✅ | ❌ | ❌ |
| Reabrir expediente con motivo (CU-7) | ✅ | ❌ | ❌ | ❌ |
| Reportes operativos (CU-8) | ✅ | ✅ | 👁️ | ❌ |
| Reportes financieros y dashboard (CU-8) | ✅ | ✅ | ❌ | ❌ |
| Reporte de accesos (CU-8) | ✅ | ❌ | ❌ | ❌ |
| Pre-registro y carga de documentos (CU-9) | ❌ | ❌ | ❌ | 🔸 |
| Consulta pública limitada por C.I. + código (CU-9) | ❌ | ❌ | ❌ | 🔸 |

## Separación de permisos financieros

- `generar_ordenes`: Encargado, Secretaria y Auxiliar.
- `anular_ordenes`: Encargado y Secretaria, con motivo. Una orden con recibo `VALIDADO` no puede anularse.
- `registrar_recibos`: Encargado, Secretaria y Auxiliar.
- `validar_recibos`: Encargado y Secretaria. Quien registra un recibo no puede validarlo.