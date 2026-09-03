// Acciones compartidas del flujo de conversación (arrancar, pedir categoría,
// publicar) y descarga de archivos de Telegram.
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

// Inicia una sesión de publicación pidiendo la portada.
export function startNew(bot, sessions, chatId) {
  sessions.set(chatId, { state: States.AWAITING_COVER });
  bot.sendMessage(
    chatId,
    "Vamos a publicar en Brillo al Sur. Envíame en este orden:\n" +
      "1. La imagen de portada\n" +
      "2. El documento de Word (.docx) — la primera línea será el título\n" +
      "3. Las imágenes inline: escribe [[imagen]] en el cuerpo del documento donde quieras cada imagen\n\n" +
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

// Publica el post: sube portada + imágenes inline, construye el HTML e inserta.
export async function publish(bot, sessions, chatId, s, category) {
  await bot.sendMessage(chatId, "Subiendo imágenes y publicando...");

  const coverUrl = await uploadToStorage(
    await downloadBuffer(bot, s.cover.fileId),
    extFor(s.cover.mime, s.cover.name),
    s.cover.mime,
  );

  const inlineUrls = [];
  for (const img of s.images || []) {
    inlineUrls.push(
      await uploadToStorage(
        await downloadBuffer(bot, img.fileId),
        extFor(img.mime, img.name),
        img.mime,
      ),
    );
  }

  const title = s.doc.title;
  const body = s.doc.blocks;
  const { content, excerpt, readTime } = buildContent(body, inlineUrls);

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
