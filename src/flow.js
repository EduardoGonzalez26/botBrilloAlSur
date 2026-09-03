// Máquina de sesiones de conversación (Map + TTL + limpieza periódica).
import { SESSION_TTL_MS } from "./config.js";

export const States = Object.freeze({
  IDLE: "idle",
  AWAITING_COVER: "awaiting_cover",
  AWAITING_DOC: "awaiting_doc",
  AWAITING_PARAGRAPH: "awaiting_paragraph",
  AWAITING_IMAGE: "awaiting_image",
  AWAITING_MORE: "awaiting_more",
  AWAITING_CATEGORY: "awaiting_category",
});

// Almacén de sesiones con expiración perezosa (al acceder, si venció se
// descarta) y una limpieza periódica opcional. El timer se reinicia en cada
// acceso, por lo que el TTL mide inactividad (10 minutos sin mensajes).
export class SessionStore {
  #map = new Map();
  #ttl;
  #timer;

  constructor(ttl = SESSION_TTL_MS) {
    this.#ttl = ttl;
  }

  get(chatId) {
    const entry = this.#map.get(chatId);
    if (!entry) return undefined;
    if (Date.now() - entry.updatedAt > this.#ttl) {
      this.#map.delete(chatId);
      return undefined;
    }
    entry.updatedAt = Date.now();
    return entry.session;
  }

  set(chatId, session) {
    this.#map.set(chatId, { session, updatedAt: Date.now() });
  }

  has(chatId) {
    const entry = this.#map.get(chatId);
    if (!entry) return false;
    if (Date.now() - entry.updatedAt > this.#ttl) {
      this.#map.delete(chatId);
      return false;
    }
    return true;
  }

  delete(chatId) {
    return this.#map.delete(chatId);
  }

  // Arranca la limpieza periódica de sesiones expiradas (idempotente).
  startCleanup(intervalMs = 60 * 1000) {
    if (this.#timer) return;
    this.#timer = setInterval(() => this.purgeExpired(), intervalMs);
  }

  stopCleanup() {
    if (this.#timer) {
      clearInterval(this.#timer);
      this.#timer = undefined;
    }
  }

  purgeExpired() {
    const now = Date.now();
    for (const [chatId, entry] of this.#map) {
      if (now - entry.updatedAt > this.#ttl) this.#map.delete(chatId);
    }
  }
}
