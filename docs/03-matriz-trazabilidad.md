# 📊 MATRIZ DE TRAZABILIDAD

| RF | Caso de Uso | Endpoint Laravel | Componente React | Tabla PostgreSQL |
| :--- | :--- | :--- | :--- | :--- |
| RF1 | CU1 | POST /api/login | Login.jsx | usuarios, auditoria |
| RF2 | CU2 | GET /api/catalogo/carreras | Catalogo.jsx | carreras, gestiones |
| RF3 | CU3 | GET /api/expedientes/buscar/{ci} | VentanillaRapida.jsx | expedientes, postulantes |
| RF4 | CU4 | PUT /api/documentos/{id}/validar | CotejoDocumentos.jsx | documentos_recibidos |
| RF5 | CU5 | POST /api/ordenes-pago | GestionPagos.jsx | ordenes_pago, recibos |
| RF6 | CU6 | POST /api/ubicaciones | ArchivoFisico.jsx | ubicaciones_archivo |
| RF7 | CU7 | POST /api/expedientes/cerrar | Seguimiento.jsx | expedientes, alertas |
| RF8 | CU8 | GET /api/reportes | Reportes.jsx | auditoria, visitas |
| RF9 | CU9 | POST /api/preregistro | PreRegistro.jsx | postulantes, formularios | 