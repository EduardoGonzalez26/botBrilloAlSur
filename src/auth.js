// Autorización por whitelist de chat IDs.
import { ALLOWED_CHAT_IDS } from "./config.js";

// Devuelve true solo si el chat del mensaje (o del callback, vía `q.message`)
// está explícitamente en ALLOWED_CHAT_IDS. Los chats privados se ignoran salvo
// que su ID figure en la whitelist (se comprueba únicamente chat.id).
export function isAuthorized(msg) {
  const chat = msg?.chat;
  if (!chat) return false;
  return ALLOWED_CHAT_IDS.has(chat.id);
}
