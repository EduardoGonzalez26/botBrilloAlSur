// Bot de Telegram para publicar artículos en "Brillo al Sur" (brilloalsur).
//
// Uso:
//   1. Crea el bot en @BotFather y copia el token en bot/.env (ver .env.example).
//   2. npm install   (dentro de la carpeta bot/)
//   3. npm start
//   4. En Telegram: /nuevo  y sigue las instrucciones.
//
// Flujo: portada -> documento Word (.docx) -> imagen entre párrafos -> categoría -> publica.
// La primera línea del documento es el título; el resto es el cuerpo.
// La imagen se inserta entre el primer y segundo párrafo del cuerpo (sin contar el título).

import "dotenv/config";
import TelegramBot from "node-telegram-bot-api";
import mammoth from "mammoth";
import { parse } from "node-html-parser";
import { createClient } from "@supabase/supabase-js";

const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) {
  console.error("Falta BOT_TOKEN. Copia el token de BotFather en bot/.env (ver .env.example).");
  process.exit(1);
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON = process.env.SUPABASE_ANON_KEY;
if (!SUPABASE_URL || !SUPABASE_ANON) {
  console.error("Faltan SUPABASE_URL o SUPABASE_ANON_KEY en bot/.env (ver .env.example).");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON);
const bot = new TelegramBot(BOT_TOKEN, { polling: true });

const SITE = "brilloalsur";
const BUCKET = "post-images";
const CATEGORIES = ["Comunicado", "Economía", "Agenda", "Propuesta", "Turismo", "Infraestructura"];

// chatId -> { state, cover, doc, inline }
const sessions = new Map();

const MIME_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function extFor(mime, name) {
  if (MIME_EXT[mime]) return MIME_EXT[mime];
  const m = /\.([a-z0-9]{2,5})$/i.exec(name || "");
  return m ? m[1].toLowerCase() : "jpg";
}

function slugify(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function session(chatId) {
  if (!sessions.has(chatId)) sessions.set(chatId, { state: "idle" });
  return sessions.get(chatId);
}

async function downloadBuffer(fileId) {
  const file = await bot.getFile(fileId);
  const url = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Telegram no entregó el archivo (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

async function uploadToStorage(buffer, filename, contentType) {
  const rand = Math.random().toString(36).slice(2, 8);
  const name = `${SITE}/${Date.now()}-${rand}.${filename}`;
  const { error } = await supabase.storage.from(BUCKET).upload(name, buffer, {
    contentType,
    upsert: true,
    cacheControl: "31536000",
  });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(name);
  if (!data?.publicUrl) throw new Error(`El bucket "${BUCKET}" no es público.`);
  return data.publicUrl;
}

// Convierte el HTML de mammoth en bloques de primer nivel (p, h1..h6, ul, ...),
// descartando los vacíos.
function parseDocx(html) {
  const root = parse(html);
  return root.childNodes.filter(
    (n) => n.nodeType === 1 && (n.textContent || "").trim() !== "",
  );
}

function startNew(chatId) {
  sessions.set(chatId, { state: "awaiting_cover" });
  bot.sendMessage(
    chatId,
    "Vamos a publicar en Brillo al Sur. Envíame en este orden:\n" +
      "1. La imagen de portada\n" +
      "2. El documento de Word (.docx) — la primera línea será el título\n" +
      "3. La imagen que va entre el primer y segundo párrafo (sin contar el título)\n\n" +
      "Empieza enviando la imagen de portada.",
  );
}

async function askCategory(chatId) {
  const s = session(chatId);
  s.state = "awaiting_category";
  await bot.sendMessage(chatId, "¿En qué categoría lo publico?", {
    reply_markup: {
      inline_keyboard: [CATEGORIES.map((c) => ({ text: c, callback_data: c }))],
    },
  });
}

async function publish(chatId, s, category) {
  await bot.sendMessage(chatId, "Subiendo imágenes y publicando...");

  const coverBuf = await downloadBuffer(s.cover.fileId);
  const inlineBuf = await downloadBuffer(s.inline.fileId);

  const coverUrl = await uploadToStorage(coverBuf, extFor(s.cover.mime, s.cover.name), s.cover.mime);
  const inlineUrl = await uploadToStorage(inlineBuf, extFor(s.inline.mime, s.inline.name), s.inline.mime);

  const title = s.doc.title;
  const body = s.doc.blocks;

  // Imagen entre el primer y segundo párrafo del cuerpo.
  const imgTag = `<img src="${inlineUrl}" alt="">`;
  const parts = [];
  for (let i = 0; i < body.length; i++) {
    parts.push(body[i].outerHTML);
    if (i === 0) parts.push(imgTag);
  }
  const content = parts.join("");

  const firstText = (body[0]?.textContent || "").trim();
  const excerpt = firstText.slice(0, 200);
  const allText = body.map((b) => b.textContent || "").join(" ");
  const words = allText.split(/\s+/).filter(Boolean).length;
  const readTime = `${Math.max(1, Math.round(words / 200))} min`;

  const { data, error } = await supabase
    .from("posts")
    .insert({
      site: SITE,
      title,
      slug: slugify(title),
      excerpt,
      content,
      cover_image: coverUrl,
      images: [],
      category,
      author: "Redacción",
      read_time: readTime,
      status: "published",
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  await bot.sendMessage(
    chatId,
    `Publicado.\n\nTítulo: ${title}\nCategoría: ${category}\nLectura: ${readTime}\nSlug: /${data.slug}`,
  );
}

bot.on("photo", async (msg) => {
  const chatId = msg.chat.id;
  const s = session(chatId);
  const photo = msg.photo[msg.photo.length - 1];

  if (s.state === "awaiting_cover") {
    s.cover = { fileId: photo.file_id, mime: "image/jpeg", name: "cover.jpg" };
    s.state = "awaiting_doc";
    bot.sendMessage(chatId, "Portada recibida. Ahora envíame el documento de Word (.docx).");
  } else if (s.state === "awaiting_inline") {
    s.inline = { fileId: photo.file_id, mime: "image/jpeg", name: "inline.jpg" };
    await askCategory(chatId);
  } else if (s.state === "awaiting_doc") {
    bot.sendMessage(chatId, "Todavía espero el documento de Word (.docx), no otra imagen.");
  } else {
    bot.sendMessage(chatId, "Usa /nuevo para empezar.");
  }
});

bot.on("document", async (msg) => {
  const chatId = msg.chat.id;
  const s = session(chatId);
  const doc = msg.document;
  const mime = doc.mime_type || "";

  if (s.state === "awaiting_doc") {
    const isDocx =
      /\.docx$/i.test(doc.file_name || "") ||
      mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    if (!isDocx) {
      bot.sendMessage(chatId, "Necesito un archivo .docx (Word). Envíalo de nuevo.");
      return;
    }
    try {
      const buf = await downloadBuffer(doc.file_id);
      const { value: html } = await mammoth.convertToHtml({ buffer: buf });
      const blocks = parseDocx(html);
      if (blocks.length === 0) throw new Error("El documento está vacío.");
      const title = (blocks[0].textContent || "").trim();
      if (!title) throw new Error("No encontré el título (primera línea).");
      s.doc = { title, blocks: blocks.slice(1) };
      s.state = "awaiting_inline";
      bot.sendMessage(
        chatId,
        `Documento recibido.\nTítulo: ${title}\n\nAhora envíame la imagen que va entre el primer y segundo párrafo.`,
      );
    } catch (e) {
      bot.sendMessage(chatId, `No pude leer el documento: ${e.message}`);
    }
    return;
  }

  if (mime.startsWith("image/")) {
    if (s.state === "awaiting_cover") {
      s.cover = { fileId: doc.file_id, mime, name: doc.file_name };
      s.state = "awaiting_doc";
      bot.sendMessage(chatId, "Portada recibida. Ahora envíame el documento de Word (.docx).");
    } else if (s.state === "awaiting_inline") {
      s.inline = { fileId: doc.file_id, mime, name: doc.file_name };
      await askCategory(chatId);
    } else if (s.state === "awaiting_doc") {
      bot.sendMessage(chatId, "Todavía espero el documento de Word (.docx).");
    } else {
      bot.sendMessage(chatId, "Usa /nuevo para empezar.");
    }
    return;
  }

  bot.sendMessage(chatId, "Ese archivo no es lo que esperaba. Usa /nuevo para empezar de nuevo.");
});

bot.on("callback_query", async (q) => {
  const chatId = q.message.chat.id;
  const s = sessions.get(chatId);
  if (!s || s.state !== "awaiting_category") {
    bot.answerCallbackQuery(q.id, { text: "No hay nada pendiente." });
    return;
  }
  const category = q.data;
  bot.answerCallbackQuery(q.id);
  try {
    await publish(chatId, s, category);
  } catch (e) {
    bot.sendMessage(chatId, `Error al publicar: ${e.message}`);
  }
  sessions.delete(chatId);
});

bot.on("text", (msg) => {
  const text = (msg.text || "").trim();
  const command = text.replace(/^(\/[a-z0-9_]+)@[a-z0-9_]+$/i, "$1");
  if (command === "/start" || command === "/nuevo") return startNew(msg.chat.id);
  if (command === "/help") {
    return bot.sendMessage(
      msg.chat.id,
      "Comandos disponibles:\n" +
        "/nuevo — publicar un artículo en Brillo al Sur\n" +
        "/cancel — cancelar la sesión en curso\n" +
        "/help — ver esta ayuda",
    );
  }
  if (command === "/cancel") {
    sessions.delete(msg.chat.id);
    return bot.sendMessage(msg.chat.id, "Cancelado. Usa /nuevo para empezar.");
  }
  const s = sessions.get(msg.chat.id);
  if (!s || s.state === "idle") {
    return bot.sendMessage(msg.chat.id, "Usa /nuevo para empezar.");
  }
  bot.sendMessage(msg.chat.id, "No esperaba texto. Sigue las instrucciones o usa /cancel.");
});

bot.on("polling_error", (err) => console.error("polling_error:", err.message));

console.log(`Bot listo. Sitio: ${SITE}. Envía /start en Telegram.`);
