// Handler de callback queries (selección de categoría).
import { States } from "../flow.js";
import { isAuthorized } from "../auth.js";
import { publish } from "./actions.js";

export function registerCallbackHandlers(bot, { sessions }) {
  bot.on("callback_query", async (q) => {
    if (!isAuthorized(q.message)) return;

    const chatId = q.message.chat.id;
    const s = sessions.get(chatId);
    if (!s || s.state !== States.AWAITING_CATEGORY) {
      await bot.answerCallbackQuery(q.id, { text: "No hay nada pendiente." });
      return;
    }

    const category = q.data;
    await bot.answerCallbackQuery(q.id);

    try {
      await publish(bot, sessions, chatId, s, category);
    } catch (e) {
      bot.sendMessage(chatId, `Error al publicar: ${e.message}`);
    }
    sessions.delete(chatId);
  });
}
