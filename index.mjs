// Bootstrap del bot de Telegram para "Brillo al Sur".
//
// Uso:
//   1. Crea el bot en @BotFather y copia el token en .env (ver .env.example).
//   2. npm install
//   3. npm start
//   4. En Telegram: /nuevo  y sigue las instrucciones.
//
// La lógica vive en src/ (config, auth, supabase, flow, handlers y servicios).
// Este archivo solo inicializa el SessionStore, crea el bot y arranca la
// limpieza periódica de sesiones expiradas.

import { SITE, SESSION_TTL_MS } from "./src/config.js";
import { SessionStore } from "./src/flow.js";
import { createBot } from "./src/bot.js";

const sessions = new SessionStore(SESSION_TTL_MS);
createBot({ sessions });
sessions.startCleanup(60 * 1000);

console.log(`Bot listo. Sitio: ${SITE}. Envía /start en Telegram.`);
