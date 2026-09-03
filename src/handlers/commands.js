// Handlers de comandos de texto: /start, /nuevo, /help, /cancel, /id.
import { States } from "../flow.js";
import { startNew, handleParagraphNumber, handleMoreAnswer } from "./actions.js";

// Normaliza "/comando@NombreDelBot" a "/comando".
export function normalizeCommand(text) {
  return text.replace(/^(\/[a-z0-9_]+)@[a-z0-9_]+$/i, "$1");
}

export function registerCommandHandlers(bot, { sessions, guard }) {
  bot.on(
    "text",
    guard((msg) => {
      const text = (msg.text || "").trim();
      const command = normalizeCommand(text);

      if (command === "/start" || command === "/nuevo") {
        return startNew(bot, sessions, msg.chat.id);
      }

      if (command === "/id") {
        return bot.sendMessage(
          msg.chat.id,
          `ID de este chat: ${msg.chat.id}\nTipo: ${msg.chat.type}`,
        );
      }

      if (command === "/help") {
        return bot.sendMessage(
          msg.chat.id,
          "Comandos disponibles:\n" +
            "/nuevo — publicar un artículo en Brillo al Sur\n" +
            "/cancel — cancelar la sesión en curso\n" +
            "/id — ver el ID de este chat\n" +
            "/help — ver esta ayuda",
        );
      }

      if (command === "/cancel") {
        sessions.delete(msg.chat.id);
        return bot.sendMessage(msg.chat.id, "Cancelado. Usa /nuevo para empezar.");
      }

      const s = sessions.get(msg.chat.id);
      if (!s || s.state === States.IDLE) {
        return bot.sendMessage(msg.chat.id, "Usa /nuevo para empezar.");
      }

      if (s.state === States.AWAITING_PARAGRAPH) {
        return handleParagraphNumber(bot, sessions, msg.chat.id, s, text);
      }

      if (s.state === States.AWAITING_MORE) {
        const answer = text.toLowerCase();
        if (answer === "si" || answer === "sí") {
          return handleMoreAnswer(bot, sessions, msg.chat.id, s, "yes");
        }
        if (answer === "no") {
          return handleMoreAnswer(bot, sessions, msg.chat.id, s, "no");
        }
        return bot.sendMessage(msg.chat.id, "Responde con los botones Sí o No.");
      }

      bot.sendMessage(msg.chat.id, "No esperaba texto. Sigue las instrucciones o usa /cancel.");
    }),
  );
}
