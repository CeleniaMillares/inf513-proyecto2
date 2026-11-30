# INF513 - Sistema de Admisión y Registro FICH

React (Vite) + Laravel 12 API + PostgreSQL. Todas las PK/FK son UUID y la autenticación usa Sanctum con token Bearer.

## Cómo levantar el proyecto

### Backend

```powershell
cd backend
$env:XDEBUG_MODE = 'off'
php artisan serve --host=127.0.0.1 --port=8001
```

La API queda en `http://127.0.0.1:8001/api`. Xdebug en modo `coverage` hace que cada request del servidor CLI tarde varios segundos; el cliente limita la concurrencia porque en Windows ese servidor atiende una petición a la vez.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite queda en `http://127.0.0.1:5173`. El cliente Axios usa `http://127.0.0.1:8001/api` y fija `server.host = '127.0.0.1'` en `vite.config.js`.

### Nota de red

Iniciar siempre el backend con `--host=127.0.0.1`; no usar el host por defecto ni enlazar todas las interfaces. Si el puerto 8001 aparece ocupado, verificar procesos en `::1` y `127.0.0.1`:

```powershell
Get-NetTCPConnection -LocalPort 8001 -State Listen
Stop-Process -Id <PID> -Force
```

El listener correcto es únicamente `127.0.0.1:8001`. Un segundo listener en `::1:8001` produce timeouts desde el navegador aunque Postman funcione.

### Script de salud

```bash
bash backend/scripts/health.sh
```

Espera `401` de `GET /api/usuarios` sin token; ese 401 confirma que Laravel está vivo y que el middleware de autenticación responde.

### Usuarios iniciales

- `12345678` / `admin123` — Encargado
- `87654321` / `admin123` — Secretaria
- `11223344` / `admin123` — Auxiliar
