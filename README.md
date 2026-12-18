# botBrilloAlSur

Bot de Telegram que publica artículos en el sitio "Brillo al Sur" (brilloalsur) escribiendo directamente en Supabase.

## Flujo

`/nuevo` →

1. **Imagen de portada** — se guarda en `cover_image`.
2. **Documento Word `.docx`** — la primera línea es el título; el resto es el cuerpo.
3. **Selección de párrafo** — el bot muestra la lista numerada de los párrafos del *cuerpo* y pregunta **"¿después de qué párrafo agrego la imagen?"**. Respondes con un número.
4. **Imagen inline** — envías la imagen que va después del párrafo indicado.
5. **¿Otra imagen?** — botones **Sí / No**. Si respondes **Sí**, vuelve al paso 3; si respondes **No**, continúa.
6. **Categoría** — teclado inline.
7. **Publica** en la tabla `posts` con `status: "published"`.

### Numeración de párrafos

- El **título no se cuenta**: el cuerpo se numera **desde 1**.
- La imagen se inserta **después** del párrafo del cuerpo que indiques (si eliges el último párrafo, la imagen va al final del contenido).
- El bot valida contra el número real de párrafos del cuerpo (`N`), mostrando la misma lista numerada para que el número que escribes coincida con lo que ves.

El `excerpt` se autogenera (primeros ~150 caracteres del cuerpo, sin título, sin HTML, con `…` si se trunca) y `images` guarda las URLs públicas de las imágenes inline, en el orden en que las fuiste agregando.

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

## Despliegue en Dokploy

El bot es un **worker** con long polling: no expone puerto HTTP ni necesita dominio.

1. Crea un proyecto y una **Application** en Dokploy y conecta este repositorio (GitHub/Git).
2. En **Build Type** elige **Dockerfile** (ruta por defecto: `Dockerfile`).
3. No configures dominio, puerto público ni healthcheck HTTP.
4. En **Environment Variables** agrega `BOT_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `ALLOWED_CHAT_IDS`.
5. Despliega y revisa los logs: debe aparecer `Bot listo. Sitio: brilloalsur...`.
6. Verifica en Telegram con `/id` o `/start` desde un chat autorizado.

El `Dockerfile` usa Node 22 Alpine, instala solo dependencias de producción y ejecuta el proceso como usuario `node`. `.dockerignore` excluye `.env` para que los secretos solo se inyecten desde Dokploy.

El bot publica en la tabla `posts` con `status: "published"`.

## Estructura del código

`index.mjs` es solo el bootstrap. La lógica está modularizada en `src/`:

- `src/config.js` — carga/valida env y constantes (SITE, BUCKET, CATEGORIES, TTL, whitelist).
- `src/auth.js` — `isAuthorized(msg)`.
- `src/supabase.js` — cliente Supabase, `uploadToStorage`, `insertPost`.
- `src/flow.js` — `SessionStore` (Map + TTL + limpieza) y estados.
- `src/bot.js` — `createBot` + registro de handlers + middleware de auth.
- `src/handlers/` — `commands`, `media` (fotos, documentos, álbumes), `callbacks` y `actions` (flujo compartido).
- `src/services/` — `docx` (conversión a `{ title, body }`) y `post` (construcción de HTML por párrafo + excerpt/readTime).
- `src/utils/` — `mime` y `text` (slugify, excerpt, readTime).

## Seguridad

- El bot responde únicamente a los chats listados en `ALLOWED_CHAT_IDS`; cualquier otro mensaje se ignora sin responder.
- Las sesiones de conversación expiran a los 10 minutos de inactividad (TTL + expiración perezosa + limpieza cada 60 s). Si una sesión expira a mitad del flujo, basta con volver a ejecutar `/nuevo`.
