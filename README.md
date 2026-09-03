# botBrilloAlSur

Bot de Telegram que publica artículos en el sitio "Brillo al Sur" (brilloalsur) escribiendo directamente en Supabase.

## Flujo

`/nuevo` →

1. **Imagen de portada** — se guarda en `cover_image`.
2. **Documento Word `.docx`** — la primera línea es el título; el resto es el cuerpo.
3. **Imágenes inline** — el bot cuenta los marcadores `[[imagen]]` (no distingue mayúsculas) que escribas en el *cuerpo* del documento y te pide exactamente esa cantidad de imágenes, en orden, mostrando el progreso (`Imagen 1 de N recibida…`). Si no hay marcadores, salta directo a la categoría. Puedes enviarlas una a una o todas juntas como álbum.
4. **Categoría** — teclado inline.
5. **Publica** en la tabla `posts` con `status: "published"`.

Cada marcador `[[imagen]]` se sustituye por `<img>` en el HTML final: si ocupa un párrafo completo, se sustituye el bloque entero; si está mezclado con texto, se reemplaza solo el token. El `excerpt` se autogenera (primeros ~150 caracteres del cuerpo, sin título, sin HTML y sin marcadores, con `…` si se trunca) y `images` guarda las URLs públicas de las imágenes inline, en orden.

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
- `ALLOWED_CHAT_IDS` — IDs de chat autorizados, separados por coma. Solo estos chats (grupos o privados) pueden usar el bot; el resto se ignora silenciosamente. Si no se configura o es inválida, el bot arranca pero deniega todo el acceso (default seguro).

Para obtener el ID de un grupo: añade el bot al grupo y escribe `/id`; el propio bot te responde con el ID y el tipo de chat. Como alternativa, puedes usar un bot externo como @userinfobot o @RawDataBot. Los supergrupos suelen tener ID negativo (ej. `-1001234567890`).

## Despliegue en Railway

1. Conecta el repositorio en Railway.
2. Define el servicio como **Worker** (no expone puerto HTTP).
3. Start command: `npm start`.
4. Agrega las variables de entorno `BOT_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `ALLOWED_CHAT_IDS`.
5. Asegúrate de no configurar healthcheck de puerto (no es un servidor web).

El bot publica en la tabla `posts` con `status: "published"`.

## Estructura del código

`index.mjs` es solo el bootstrap. La lógica está modularizada en `src/`:

- `src/config.js` — carga/valida env y constantes (SITE, BUCKET, CATEGORIES, TTL, marcador, whitelist).
- `src/auth.js` — `isAuthorized(msg)`.
- `src/supabase.js` — cliente Supabase, `uploadToStorage`, `insertPost`.
- `src/flow.js` — `SessionStore` (Map + TTL + limpieza) y estados.
- `src/bot.js` — `createBot` + registro de handlers + middleware de auth.
- `src/handlers/` — `commands`, `media` (fotos, documentos, álbumes), `callbacks` y `actions` (flujo compartido).
- `src/services/` — `docx` (conversión) y `post` (construcción de HTML/excerpt/readTime).
- `src/utils/` — `mime` y `text` (slugify, excerpt, readTime).

## Seguridad

- El bot responde únicamente a los chats listados en `ALLOWED_CHAT_IDS`; cualquier otro mensaje se ignora sin responder.
- Las sesiones de conversación expiran a los 10 minutos de inactividad (TTL + expiración perezosa + limpieza cada 60 s). Si una sesión expira a mitad del flujo, basta con volver a ejecutar `/nuevo`.
