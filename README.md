# Sistema Web de Admisión y Registro — FICH UAGRM

Plataforma web integral diseñada bajo una **Arquitectura de 3 Capas** para gestionar el proceso oficial de **Ingreso Libre** de la **Facultad Integral del Chaco (FICH)** de la **Universidad Autónoma Gabriel René Moreno (UAGRM)** — Camiri, Santa Cruz, Bolivia.

---

## Arquitectura del Sistema (3 Capas)

1. **Capa de Presentación (Frontend):** SPA desarrollada en **React + Vite + Tailwind CSS**, con consumo de API RESTful mediante **Axios**, búsqueda global en tiempo real, temas dinámicos segmentados (*Niños, Jóvenes, Adultos*), Modo Día/Noche (manual y automático por horario) y herramientas de accesibilidad WCAG (escalado tipográfico y alto contraste).
2. **Capa de Lógica de Negocio (Backend):** API RESTful desarrollada en **Laravel 12 (PHP)** con autenticación **Laravel Sanctum (100% Bearer Token)**, control de acceso basado en roles (**RBAC** de 4 roles fijos y permisos granulares) con menú dinámico, validaciones en español, generación de reportes **PDF** y **Excel**, contador de visitas persistente por página y bitácora de auditoría.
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
├── backend/       # API RESTful en Laravel 12 (Controladores, Modelos, Vistas PDF, Rutas, Tests PHPUnit)
├── frontend/      # Aplicación SPA en React + Vite + Tailwind CSS + Tests Vitest
├── docs/          # Documentación de arquitectura (ARBOL-DECISIONES.md) y evaluación ISO/IEC 25010/25040
├── load-test.js   # Script de prueba de carga k6 (50 VUs, 30s)
└── README.md      # Documentación, instalación local, despliegue y checklist de defensa
```

---

## Requisitos Previos

* **PHP** `>= 8.2` (extensiones: `pdo_pgsql`, `pgsql`, `mbstring`, `openssl`, `gd`, `xml`, `zip`)
* **Composer** `>= 2.x`
* **Node.js** `>= 20.x` y **npm**
* **PostgreSQL** `>= 14`
* **Git**

---

## Instalación y Ejecución Local

### 1. Clonar el repositorio

```bash
git clone https://github.com/CeleniaMillares/inf513-proyecto2.git
cd inf513-proyecto2
```

### 2. Configurar y levantar el Backend (Laravel API)

1. Crear una base de datos vacía en PostgreSQL (por ejemplo, `admision_fich_local`).
2. Configurar variables de entorno y dependencias:

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
```

3. Editar `backend/.env` colocando las credenciales locales de PostgreSQL (`DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`).
4. Ejecutar migraciones, datos iniciales (`seeders`) y levantar el servidor API en el puerto `8001`:

```bash
php artisan migrate --seed
php artisan serve --port=8001
```

### 3. Configurar y levantar el Frontend (React + Vite)

```bash
cd ../frontend
cp .env.example .env
npm install
npm run dev
```

* Portal web disponible en: **`http://127.0.0.1:5173/`**
* API disponible en: **`http://127.0.0.1:8001/api`**

### 4. Pruebas automatizadas locales

```bash
# Backend (PHPUnit)
cd backend && php artisan test

# Frontend (Vitest + compilación)
cd frontend && npm run test:run && npm run build
```

---

## Estados del expediente (RN-04)

El sistema maneja exactamente **4 estados oficiales** para un expediente:

| Estado | Descripción |
| :--- | :--- |
| `PRE_REGISTRADO` | Pre-registro web recibido o expediente en proceso de cotejo/validación. |
| `OBSERVADO` | Expediente con algún documento o dato de ficha observado, o **rechazado en ventanilla** con motivo registrado. |
| `APROBADO` | Ficha aprobada y todos los requisitos documentales obligatorios validados. |
| `LISTO_REGISTRO` | Expediente cerrado (las 6 condiciones en verde); solo el rol Encargado puede reabrirlo con motivo. |

> **Nota sobre expedientes rechazados:** No existe un estado `RECHAZADO` separado (RN-04). Cuando un operador rechaza un expediente desde **Ventanilla de Registro y Admisiones**, el sistema lo marca como `OBSERVADO` con el motivo `"Rechazado en ventanilla: <motivo>"`, genera una alerta pendiente y registra la acción `RECHAZAR_EXPEDIENTE` en la auditoría.

---

## Solución de problemas comunes

Si al clonar y levantar el proyecto aparecen errores en el asistente de Pre-Registro:

* **Paso 1:** *"No se pudieron cargar los catálogos académicos"*
* **Paso 7:** *"La carrera seleccionada no existe. The selected documentos.0.id_requisito is invalid..."* *(suele ocurrir cuando la BD está vacía o quedaron UUIDs antiguos guardados en el navegador tras recrear la BD)*

Verifica estos puntos en orden:

1. **Backend en `127.0.0.1:8001` (no `localhost`):**
   ```bash
   cd backend
   php artisan serve --host=127.0.0.1 --port=8001
   ```
   Comprueba en el navegador o con `curl` que `http://127.0.0.1:8001/api/catalogo/carreras` responda `HTTP 200` con la lista de carreras.
2. **Base de datos vacía o sin seeders:** Si no existen carreras, gestiones o requisitos, ejecuta:
   ```bash
   cd backend
   php artisan migrate:fresh --seed
   ```
3. **Archivo `frontend/.env` correcto:** Verifica que contenga exactamente:
   ```env
   VITE_API_URL=http://127.0.0.1:8001/api
   ```
   Si modificas `frontend/.env`, detén y vuelve a levantar `npm run dev`.
4. **Limpiar caché y datos del navegador:** Presiona **`F12`** → pestaña **Application** → **Storage** → **Clear site data** (borra `localStorage`, caché y UUIDs antiguos del borrador del Pre-Registro) y recarga con `Ctrl + Shift + R`.
5. **Limpiar caché de Laravel tras editar `.env`:** Si cambiaste cualquier variable en `backend/.env`, ejecuta:
   ```bash
   cd backend
   php artisan config:clear
   php artisan cache:clear
   ```
6. **Usar `127.0.0.1` en ambos lados para evitar CORS:** Abre el frontend en `http://127.0.0.1:5173/` (no mezcles `localhost:5173` con `127.0.0.1:8001`) y confirma que `CORS_ALLOWED_ORIGINS` en `backend/.env` incluya `http://127.0.0.1:5173,http://localhost:5173`.

---

## Credenciales de Prueba (Entorno Demo)

El seeder `UsuariosSeeder` crea los 4 roles oficiales del sistema con la contraseña de demostración `admin123`:

| Rol | C.I. | Correo | Contraseña demo | Alcance principal |
| :--- | :--- | :--- | :--- | :--- |
| **Decano** | `10000001` | `decano.fich@gmail.com` | `admin123` | Supervisión ejecutiva, dashboard, catálogo, reportes y auditoría |
| **Vicedecano** | `11223344` | `vicedecano.fich@gmail.com` | `admin123` | Supervisión ejecutiva, dashboard, catálogo, reportes y auditoría |
| **Encargado** | `12345678` | `admin.fich@gmail.com` | `admin123` | Operación completa, usuarios, pagos, catálogo, cierre y reapertura |
| **Apoyo Técnico** | `87654321` | `apoyo.fich@gmail.com` | `admin123` | Ventanilla rápida, recepción física, recibos, archivo y reportes operativos |

> ⚠️ **Importante:** La clave `admin123` es exclusivamente para demostración/desarrollo. **Debe rotarse obligatoriamente** antes de habilitar el sistema en producción.

---

## Documentación Adicional

* [Árbol de Decisiones del Sistema](docs/ARBOL-DECISIONES.md): flujo completo de estados, validaciones, compatibilidad académica, pagos secuenciales y reglas de negocio con referencias al código.
* [Evaluación de Calidad ISO/IEC 25010:2023 y 25040](docs/evaluacion-calidad/01-modelo-calidad.md): modelo de calidad, [umbrales y resultados medidos](docs/evaluacion-calidad/02-umbrales.md), plan de evaluación y [método de ponderación](docs/evaluacion-calidad/07-metodo-agregacion.md).

---

## Configuración de Producción y Seguridad

* **Variables de entorno:** Para despliegue en producción, utilizar como plantilla [`backend/.env.production.example`](backend/.env.production.example) (`APP_ENV=production`, `APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`, `CORS_ALLOWED_ORIGINS=https://tu-dominio-frontend` y `SANCTUM_EXPIRATION=480`). En el entorno de desarrollo local (`backend/.env`), `APP_DEBUG=true` y `APP_ENV=local` se mantienen únicamente para depuración controlada.
* **Rotación de contraseña demo:** El seeder `UsuariosSeeder` crea los usuarios iniciales con la contraseña de demostración `admin123`. Es **obligatorio rotar esa contraseña** (desde Gestión de Usuarios / Perfil) antes de habilitar el sistema en producción.
* **Control de fuerza bruta en login:** El endpoint `/api/login` combina `throttle:5,1` por IP con un `RateLimiter` por `CI + IP` (bloqueo temporal de 60 segundos con código HTTP `429` tras 5 fallos). Un bloqueo persistente por cuenta en base de datos tras *N* intentos fallidos queda registrado como deuda técnica para producción.

---

## Despliegue en producción

### 1. Backend (Laravel API + PostgreSQL)

1. Copiar `backend/.env.production.example` a `backend/.env` en el servidor destino y completar credenciales reales de PostgreSQL, SMTP y dominios HTTPS (`APP_URL`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`). Mantener `APP_ENV=production` y `APP_DEBUG=false`.
2. Instalar dependencias y preparar caché optimizada:

```bash
cd backend
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan db:seed --force   # Solo en el primer despliegue (carga inicial de roles y catálogo)
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

3. Verificar permisos de escritura para el usuario del servidor web (`www-data` / `nginx`) únicamente en `backend/storage/` y `backend/bootstrap/cache/`.
4. Configurar un cron del sistema operativo para sincronizar gestiones vigentes según calendario académico (`* * * * * php /ruta/backend/artisan schedule:run >> /dev/null 2>&1` o ejecución diaria de `php artisan gestiones:sincronizar-vigente`).

### 2. Frontend (React + Vite SPA)

1. Instalar dependencias de forma reproducible y definir la URL pública de la API antes de compilar:

```bash
cd frontend
npm ci
VITE_API_URL=https://tu-dominio-api npm run build
```

2. Publicar el contenido estático generado en `frontend/dist/` detrás de Nginx o Apache con fallback SPA (`index.html`) para las rutas del cliente.

### 3. Servidor web (Nginx / Apache), PHP y HTTPS

* **HTTPS obligatorio (Let's Encrypt):** Emitir certificado TLS con `certbot --nginx` (o `certbot --apache`) y redirigir todo el tráfico HTTP (80) hacia HTTPS (443).
* **Configuración recomendada de `php.ini` / PHP-FPM:**
  * `expose_php = Off` (evita exponer `X-Powered-By: PHP/...` en respuestas de error o archivos estáticos).
  * `upload_max_filesize = 10M`
  * `post_max_size = 12M`
  * `memory_limit = 256M`
* **Ejemplo de bloque Nginx (API + SPA con límite de carga ≥ 5 MB y cabeceras de seguridad):**

```nginx
server {
    listen 443 ssl http2;
    server_name tu-dominio-frontend;

    ssl_certificate     /etc/letsencrypt/live/tu-dominio-frontend/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tu-dominio-frontend/privkey.pem;

    root /var/www/admision-fich/frontend/dist;
    index index.html;

    client_max_body_size 10M;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    location / {
        try_files $uri $uri/ /index.html;
    }
}

server {
    listen 443 ssl http2;
    server_name tu-dominio-api;

    ssl_certificate     /etc/letsencrypt/live/tu-dominio-api/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tu-dominio-api/privkey.pem;

    root /var/www/admision-fich/backend/public;
    index index.php;

    client_max_body_size 10M;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        fastcgi_pass unix:/run/php/php8.2-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
        fastcgi_hide_header X-Powered-By;
    }
}
```

> En Apache (`httpd`/`apache2`), habilitar `mod_ssl`, `mod_rewrite`, `mod_headers`, configurar `LimitRequestBody 10485760` y usar `Header always unset X-Powered-By` junto con `expose_php = Off`.

### 4. Monitoreo y bitácora operativa

* **Disponibilidad (Uptime):** Configurar un monitor HTTPS cada 1–5 minutos (UptimeRobot, Pingdom o Grafana Cloud) sobre `GET https://tu-dominio-api/api/catalogo/carreras` esperando `HTTP 200`.
* **Registros de servidor:** Supervisar `backend/storage/logs/laravel.log` con `logrotate` diario y nivel `LOG_LEVEL=warning` para detectar excepciones sin llenar el disco.

---

## Checklist de defensa / pruebas de seguridad

Antes de iniciar la defensa o habilitar el acceso en servidor real, verificar en vivo cada punto:

1. **Consola y red del navegador (F12 → Console / Network):** Navegar por Portal Público, Login, Dashboard, Ventanilla, Revisión y Pagos sin errores `4xx`/`5xx` inesperados en flujos válidos, sin `console.log`/`console.error` de depuración ni tokens/datos sensibles expuestos.
2. **Endpoint protegido sin token → `HTTP 401`:** Consultar `GET /api/expedientes` sin cabecera `Authorization: Bearer ...` y confirmar respuesta `401 Unauthorized`.
3. **Endpoint sin permiso del rol → `HTTP 403`:** Autenticarse con rol `Apoyo Técnico` y solicitar una ruta administrativa (p. ej. `GET /api/usuarios` o `POST /api/seguimiento/{expediente}/reabrir`), confirmando `403 Forbidden`.
4. **Ruta obsoleta y UUID inválido → `HTTP 404`:** Verificar `GET /api/expedientes/{id}/ficha-pdf` y `GET /api/expedientes/no-es-uuid`, confirmando `404 Not Found` (sin errores `500`).
5. **Bloqueo por fuerza bruta → `HTTP 429`:** Ejecutar 5 intentos fallidos en `POST /api/login`; el 6.º intento debe devolver `429 Too Many Requests`.
6. **Cabeceras de seguridad HTTP y sin `X-Powered-By`:** Inspeccionar cabeceras de respuesta de la API y comprobar `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Content-Security-Policy` restrictiva y ausencia total de `X-Powered-By`.
7. **Documentos privados sin exposición pública:** Confirmar que los adjuntos viven en disco `local` (`storage/app/private` / `storage/app/documentos`), se visualizan solo vía endpoint autenticado Bearer en modal (`blob:`) y no existen rutas `/storage/...` ni `?token=` en URLs.
8. **Rotación de contraseña demo:** Cambiar la contraseña inicial `admin123` de las cuentas del seeder antes de exponer el sistema en red pública/institucional.
9. **Modo debug desactivado en producción:** Confirmar `APP_DEBUG=false` y `APP_ENV=production` en el `.env` del servidor desplegado (manteniendo `APP_DEBUG=true` únicamente en desarrollo local).
