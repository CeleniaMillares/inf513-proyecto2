# 📊 MATRIZ DE TRAZABILIDAD RF/RNF → CU

## Requisitos funcionales

| RF | Caso de Uso | Evidencia documental |
| :--- | :--- | :--- |
| RF01-RF03 | CU-1 | Usuarios, roles, autenticación, perfil y auditoría |
| RF04-RF06, RF13-RF14 | CU-2 | Carreras, gestiones, tipos de trámite, requisitos y conceptos |
| RF07 | CU-2/CU-9 | Consulta pública de catálogo |
| RF08-RF10 | CU-3 | Expedientes, formularios e historial |
| RF11-RF12 | CU-4 | Recepción, observación y adjuntos documentales |
| RF15-RF19 | CU-5 | Órdenes, recibos, validación y consulta de pagos |
| RF20-RF22 | CU-6 | Ubicación, préstamo y devolución |
| RF23-RF25 | CU-7 | Semáforo, cierre, reapertura y alertas |
| RF26-RF28 | CU-8 | Reportes operativos, financieros y dashboard |
| RF29-RF31 | CU-9/CU-3 | Pre-registro, comprobante QR y precarga por C.I./código |

## Requisitos no funcionales

| RNF | Caso de Uso / transversal | Evidencia documental |
| :--- | :--- | :--- |
| RNF-01, RNF-06 | Todos | Interfaz clara y validación de formularios con mensajes en español |
| RNF-02-RNF-03 | CU-0/CU-1 | Credenciales cifradas y control RBAC |
| RNF-04, RNF-13, RNF-17 | CU-0/CU-1/CU-8 | Auditoría completa, incluidos fallos e IP |
| RNF-05 | CU-3/CU-9 | Códigos EXP/PRE únicos |
| RNF-07 | CU-3 | Precarga máxima esperada de 3 segundos |
| RNF-08 | CU-9 | Portal público disponible |
| RNF-09-RNF-12 | CU-0/CU-9 | Temas, accesibilidad, visitas y búsqueda global |
| RNF-14 | Todos | Menú por permisos |
| RNF-15 | CU-8 | Dashboard estadístico |
| RNF-16-RNF-18 | CU-0/CU-8 | Persistencia de visitas, auditoría y preferencias |
| RNF-19-RNF-20 | Transversal | React/Laravel/PostgreSQL y compatibilidad multiplataforma |

La matriz RBAC detallada y separada se mantiene en `docs/02-matriz-rbac.md`.