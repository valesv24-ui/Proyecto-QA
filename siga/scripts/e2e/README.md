# Pruebas E2E con Puppeteer (SIGA)

| Código | Archivo | Flujo |
|---|---|---|
| CP-F-025 | cp-f-025-login-roles.mjs | Inicio de sesión y acceso por rol |
| CP-F-026 | cp-f-026-crear-levantamiento.mjs | Crear levantamiento con adjunto |
| CP-F-027 | cp-f-027-cambiar-estado.mjs | Registro cambia el estado |

## Antes de correr (cada vez)
1. `php artisan migrate:fresh --seed`
2. `npm run build` (o `npm run dev` en otra terminal) y `php artisan serve`
3. Opcional: `APP_LOCALE=es` en `.env` (los scripts reconocen español e inglés)

## Correr
`node scripts/e2e/run-all.mjs`   (o un script suelto: `node scripts/e2e/cp-f-026-crear-levantamiento.mjs`)

Capturas y un JSON por caso quedan en `docs/evidencias-e2e/`. `HEADLESS=false` muestra el navegador; `BASE_URL` cambia el servidor.
CP-F-026 y CP-F-027 modifican datos: reiniciar la base antes de repetirlos.
