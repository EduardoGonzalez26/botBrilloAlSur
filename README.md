# botBrilloAlSur

Bot de Telegram que publica artículos en el sitio "Brillo al Sur" (brilloalsur) escribiendo directamente en Supabase.

## Flujo

`/nuevo` → imagen de portada → documento Word `.docx` (primera línea = título) → imagen inline → categoría → publica.

## Requisitos

- Node.js >= 22

## Instalación y arranque local

```bash
npm install
npm start
```

Configura las variables de entorno en un archivo `.env` (ver `.env.example`):

- `BOT_TOKEN` — token del bot (BotFather).
- `SUPABASE_URL` — URL del proyecto Supabase.
- `SUPABASE_ANON_KEY` — anon key (pública) de Supabase.

## Despliegue en Railway

1. Conecta el repositorio en Railway.
2. Define el servicio como **Worker** (no expone puerto HTTP).
3. Start command: `npm start`.
4. Agrega las variables de entorno `BOT_TOKEN`, `SUPABASE_URL` y `SUPABASE_ANON_KEY`.
5. Asegúrate de no configurar healthcheck de puerto (no es un servidor web).

El bot publica en la tabla `posts` con `status: "published"`.
