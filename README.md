# Sistema Web de Admisión y Registro — FICH UAGRM

Plataforma web integral diseñada bajo una **Arquitectura de 3 Capas** para gestionar el proceso oficial de **Ingreso Libre** de la **Facultad Integral del Chaco (FICH)** de la **Universidad Autónoma Gabriel René Moreno (UAGRM)** — Camiri, Santa Cruz, Bolivia.

---

## Arquitectura del Sistema (3 Capas)

1. **Capa de Presentación (Frontend):** SPA desarrollada en **React + Vite + Tailwind CSS**, con consumo de API RESTful mediante **Axios**, búsqueda global en tiempo real, temas dinámicos segmentados (*Niños, Jóvenes, Adultos*), Modo Día/Noche (manual y automático por horario) y herramientas de accesibilidad WCAG (escalado tipográfico y alto contraste).
2. **Capa de Lógica de Negocio (Backend):** API RESTful desarrollada en **Laravel (PHP)** con autenticación **JWT**, control de acceso basado en roles (**RBAC**) con menú dinámico, validaciones en español, generación de reportes **PDF** y **Excel**, contador de visitas persistente por página y bitácora de auditoría.
3. **Capa de Persistencia (Base de Datos):** **PostgreSQL**, gestionando relaciones académicas, expedientes, órdenes de pago secuenciales, archivo físico por gabinetes y trazabilidad completa.

---

## Módulos Principales

* **Portal Público del Postulante:**
  * Pre-registro en línea con generación automática de código (`PRE-...`) y carga digital de requisitos por carrera.
  * Consulta pública de estado con **línea de tiempo horizontal** de 5 etapas (*Pre-Registro, Entrega de Carpeta, Revisión de Documentos, Órdenes y Pagos, Registrado en la U*), alertas de observación y descarga de Ficha UAGRM en PDF.
* **Ventanilla Rápida y Recepción:**
  * Atención de pre-registros web o registro directo en ventanilla, recepción de carpeta física y creación atómica de expedientes (`EXP-...`) con asignación inmediata de gabinete.
* **Revisión de Documentos:**
  * Verificación de datos de la Ficha UAGRM por secciones, aprobación o registro de observaciones y recepción de documentos corregidos.
* **Órdenes de Pago y Recibos:**
  * Emisión secuencial de **Orden 1** (*Aporte Facultativo / Derecho CUP*) y **Orden 2** (*Valores Universitarios y Confirmación de N° de Registro*) en formato boleta oficial FICH - UAGRM, con bloqueo anti-duplicación tras pago confirmado y catálogo editable de conceptos.
* **Archivo Físico por Gabinetes:**
  * Organización automática por **Carrera, Código-Plan y letra inicial del primer apellido** (ej. `Gabinete Ing. en Sistemas 187-4 — Letra M`) y control de préstamos/devoluciones de carpetas físicas.
* **Catálogo Académico, Reportes y Auditoría:**
  * Gestión de periodos académicos (*Semestralizadas* y *Anualizadas*), catálogo de carreras y requisitos, exportación de expedientes a **Excel** con filtros, estadísticas de negocio/tráfico y bitácora de seguridad.

---

## Estructura del Repositorio

```text
├── backend/     # API RESTful en Laravel (Controladores, Modelos, Vistas PDF, Rutas)
├── frontend/    # Aplicación SPA en React + Vite + Tailwind CSS
└── README.md    # Documentación e instrucciones de despliegue