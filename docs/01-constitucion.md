# 📜 CONSTITUCIÓN DEL PROYECTO

## Artículo 1: Stack Tecnológico
- Backend: Laravel 12 (API RESTful).
- Frontend: React + Vite + Tailwind CSS v4.
- Base de Datos: PostgreSQL.

## Artículo 2: Identificadores
- Todas las llaves primarias y foráneas son UUID.
- Las columnas se nombran `id_tabla`, por ejemplo `id_usuario` e `id_expediente`.
- Prohibido usar IDs numéricos o `SERIAL`.
- Los modelos usan `$incrementing = false`, `$keyType = 'string'` y `$primaryKey = 'id_tabla'` correspondiente.

## Artículo 3: Roles
- Los únicos roles del sistema son Encargado, Secretaria, Auxiliar y Postulante.
- El Postulante no tiene cuenta ni login: usa C.I. y código en el portal público.

## Artículo 4: Reglas de Negocio Inquebrantables
- El pago es presencial (Orden -> Recibo -> Validación).
- No hay pasarela de pago real; la simulación electrónica no tiene valor real.
- El cotejo de documentos es físico vs. digital.
- El cierre de expediente requiere las seis condiciones definidas en `docs/estados.md`.
- Solo Encargado o Secretaria cierran desde CU-7 y solo Encargado puede reabrir.
- Los expedientes en `LISTO_REGISTRO` responden HTTP 423 ante mutaciones.

## Artículo 5: Requisitos del Docente
- 3 temas dinámicos + modo Día/Noche.
- Accesibilidad (A+, A-, contraste).
- Contador de visitas en el Footer.
- Búsqueda global en el Header.
- Dashboard con gráficos.
- Auditoría de logins, IPs y fallos.

## Artículo 6: Idioma
- Todos los mensajes de error y validaciones se presentan en español.