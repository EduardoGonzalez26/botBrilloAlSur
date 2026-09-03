// Carga y valida las variables de entorno y expone las constantes del bot.
import "dotenv/config";

function required(name, hint) {
  const value = process.env[name];
  if (!value) {
    console.error(`Falta ${name}. ${hint}`);
    process.exit(1);
  }
  return value;
}

export const BOT_TOKEN = required(
  "BOT_TOKEN",
  "Copia el token de BotFather en .env (ver .env.example).",
);
export const SUPABASE_URL = required(
  "SUPABASE_URL",
  "Copia la URL de Supabase en .env (ver .env.example).",
);
export const SUPABASE_ANON = required(
  "SUPABASE_ANON_KEY",
  "Copia la anon key de Supabase en .env (ver .env.example).",
);

export const SITE = "brilloalsur";
export const BUCKET = "post-images";

export const CATEGORIES = [
  "Comunicado",
  "Economía",
  "Agenda",
  "Propuesta",
  "Turismo",
  "Infraestructura",
];

export const SESSION_TTL_MS = 10 * 60 * 1000; // 10 minutos de inactividad
export const IMAGE_MARKER = "[[imagen]]";

export const AUTHOR = "Redacción";
export const STATUS = "published";

// Autorización por whitelist. `ALLOWED_CHAT_IDS` acepta IDs separados por coma
// (ej. "-1001234567890,12345678"). Si no está configurada o no contiene ningún
// ID válido, el bot arranca igual pero DENIEGA todo el acceso (default seguro).
function parseAllowedChatIds() {
  const raw = process.env.ALLOWED_CHAT_IDS;
  const ids = new Set();

  if (!raw || !raw.trim()) {
    console.warn(
      "[config] ALLOWED_CHAT_IDS no está configurada. El bot denegará TODOS los mensajes " +
        "hasta que configures la variable (IDs separados por coma, ej. -1001234567890).",
    );
    return ids;
  }

  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (/^-?\d+$/.test(trimmed)) {
      ids.add(Number(trimmed));
    }
  }

  if (ids.size === 0) {
    console.error(
      "[config] ALLOWED_CHAT_IDS está configurada pero no contiene ningún ID numérico válido. " +
        "Se denegará todo el acceso.",
    );
  }

  return ids;
}

export const ALLOWED_CHAT_IDS = parseAllowedChatIds();
