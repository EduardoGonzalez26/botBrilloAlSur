// Acciones compartidas del flujo de conversación (arrancar, pedir categoría,
// seleccionar párrafo, publicar) y descarga de archivos de Telegram.
import { BOT_TOKEN, CATEGORIES, SITE, AUTHOR, STATUS } from "../config.js";
import { States } from "../flow.js";
import { extFor } from "../utils/mime.js";
import { slugify } from "../utils/text.js";
import { buildContent } from "../services/post.js";
import { uploadToStorage, insertPost } from "../supabase.js";

// Descarga el contenido binario de un file_id de Telegram.
export async function downloadBuffer(bot, fileId) {
  const file = await bot.getFile(fileId);
  const url = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Telegram no entregó el archivo (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

// Preview de un párrafo para la lista numerada (colapsa espacios y trunca).
function previewText(text, max = 50) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
}

// Inicia una sesión de publicación pidiendo la portada.
export function startNew(bot, sessions, chatId) {
  sessions.set(chatId, { state: States.AWAITING_COVER });
  bot.sendMessage(
    chatId,
    "Vamos a publicar en Brillo al Sur. Envíame en este orden:\n" +
      "1. La imagen de portada\n" +
      "2. El documento de Word (.docx) — la primera línea será el título\n" +
      "3. Para cada imagen, te preguntaré después de qué párrafo del cuerpo va\n\n" +
      "Empieza enviando la imagen de portada.",
  );
}

// Pide la categoría con un teclado inline.
export async function askCategory(bot, sessions, chatId) {
  const s = sessions.get(chatId);
  s.state = States.AWAITING_CATEGORY;
  await bot.sendMessage(chatId, "¿En qué categoría lo publico?", {
    reply_markup: {
      inline_keyboard: [CATEGORIES.map((c) => ({ text: c, callback_data: c }))],
    },
  });
}

// Pregunta después de qué párrafo del cuerpo va la siguiente imagen, mostrando
// la lista numerada (sin contar el título). Si el cuerpo está vacío, salta
// directo a la categoría.
export function askParagraph(bot, sessions, chatId) {
  const s = sessions.get(chatId);
  const body = s.doc.body || [];
  const N = body.length;

  if (N === 0) {
    return askCategory(bot, sessions, chatId);
  }

  s.state = States.AWAITING_PARAGRAPH;
  const lines = [
    `Título: ${s.doc.title}`,
    `El documento tiene ${N} párrafo(s) (sin contar el título). ¿Después de qué párrafo agrego la imagen? Responde con un número del 1 al ${N}.`,
    "",
  ];
  body.forEach((block, i) => {
    lines.push(`${i + 1}. ${previewText(block.textContent)}`);
  });

  return bot.sendMessage(chatId, lines.join("\n"));
}

// Valida el número de párrafo (1..N) y pide la imagen correspondiente.
export function handleParagraphNumber(bot, sessions, chatId, s, text) {
  const body = s.doc.body || [];
  const N = body.length;
  const trimmed = (text || "").trim();
  const n = /^\d+$/.test(trimmed) ? parseInt(trimmed, 10) : NaN;

  if (!Number.isInteger(n) || n < 1 || n > N) {
    bot.sendMessage(
      chatId,
      `Ese número no es válido. El documento tiene ${N} párrafos; responde con un número del 1 al ${N}.`,
    );
    return askParagraph(bot, sessions, chatId);
  }

  s.pendingAfter = n;
  s.state = States.AWAITING_IMAGE;
  return bot.sendMessage(chatId, `Envíame la imagen que va después del párrafo ${n}.`);
}

// Recibe la imagen inline y pregunta si hay otra más.
export function handleImage(bot, sessions, chatId, s, image) {
  s.placements.push({ after: s.pendingAfter, image });
  s.pendingAfter = undefined;
  s.state = States.AWAITING_MORE;
  return askMoreImages(bot, sessions, chatId);
}

// Pregunta si quiere agregar otra imagen (Sí / No).
export function askMoreImages(bot, sessions, chatId) {
  return bot.sendMessage(chatId, "¿Quieres agregar otra imagen?", {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Sí", callback_data: "more:yes" },
          { text: "No", callback_data: "more:no" },
        ],
      ],
    },
  });
}

// Resuelve la respuesta de "¿otra imagen?" (yes → párrafo, no → categoría).
export function handleMoreAnswer(bot, sessions, chatId, s, answer) {
  if (answer === "yes") {
    return askParagraph(bot, sessions, chatId);
  }
  if (answer === "no") {
    return askCategory(bot, sessions, chatId);
  }
}

// Publica el post: sube portada + imágenes inline, construye el HTML e inserta.
export async function publish(bot, sessions, chatId, s, category) {
  await bot.sendMessage(chatId, "Subiendo imágenes y publicando...");

  const coverUrl = await uploadToStorage(
    await downloadBuffer(bot, s.cover.fileId),
    extFor(s.cover.mime, s.cover.name),
    s.cover.mime,
  );

  const inlineUrls = [];
  const newPlacements = [];
  for (const p of s.placements || []) {
    const url = await uploadToStorage(
      await downloadBuffer(bot, p.image.fileId),
      extFor(p.image.mime, p.image.name),
      p.image.mime,
    );
    inlineUrls.push(url);
    newPlacements.push({ after: p.after, url });
  }

  const title = s.doc.title;
  const { content, excerpt, readTime } = buildContent(s.doc.body, newPlacements);

  const data = await insertPost({
    site: SITE,
    title,
    slug: slugify(title),
    excerpt,
    content,
    cover_image: coverUrl,
    images: inlineUrls,
    category,
    author: AUTHOR,
    read_time: readTime,
    status: STATUS,
  });

  await bot.sendMessage(
    chatId,
    `Publicado.\n\nTítulo: ${title}\nCategoría: ${category}\nLectura: ${readTime}\nEnlace: https://brilloalsur.com/noticias/${data.slug}`,
  );
}
