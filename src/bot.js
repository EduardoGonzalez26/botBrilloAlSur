// Creación del bot y registro de handlers con middleware de autorización.
import TelegramBot from "node-telegram-bot-api";
import { BOT_TOKEN } from "./config.js";
import { isAuthorized } from "./auth.js";
import { normalizeCommand, registerCommandHandlers } from "./handlers/commands.js";
import { registerMediaHandlers } from "./handlers/media.js";
import { registerCallbackHandlers } from "./handlers/callbacks.js";

export function createBot({ sessions }) {
  const bot = new TelegramBot(BOT_TOKEN, { polling: true });

  // Middleware: ignora (sin responder) todo mensaje cuyo chat no esté
  // autorizado. La autorización se resuelve en src/auth.js.
  // Excepción: el comando /id se permite siempre, porque sirve para descubrir
  // el ID del chat ANTES de configurar la whitelist.
  const guard = (handler) => (msg) => {
    if (!isAuthorized(msg)) {
      const command = normalizeCommand((msg.text || "").trim());
      if (command !== "/id") return;
    }
    return handler(msg);
  };

  registerCommandHandlers(bot, { sessions, guard });
  registerMediaHandlers(bot, { sessions, guard });
  registerCallbackHandlers(bot, { sessions });

  bot.on("polling_error", (err) => console.error("polling_error:", err.message));

  return bot;
}
