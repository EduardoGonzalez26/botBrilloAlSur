// Handlers de media: fotos (photo), documentos (docx e imágenes image/*) y
// álbumes (media groups) mediante debounce por media_group_id.
import { States } from "../flow.js";
import { convertDocx } from "../services/docx.js";
import { askCategory, downloadBuffer } from "./actions.js";

const ALBUM_DEBOUNCE_MS = 700;

// Agrupa las imágenes de un álbum por media_group_id y las entrega juntas
// cuando no llegan más fotos del grupo durante ALBUM_DEBOUNCE_MS.
class AlbumCollector {
  constructor(onDeliver) {
    this.onDeliver = onDeliver;
    this.groups = new Map();
    this.timers = new Map();
  }

  add(groupId, chatId, image) {
    if (!this.groups.has(groupId)) {
      this.groups.set(groupId, { chatId, images: [] });
    }
    const group = this.groups.get(groupId);
    group.chatId = chatId;
    group.images.push(image);

    clearTimeout(this.timers.get(groupId));
    this.timers.set(
      groupId,
      setTimeout(() => {
        this.timers.delete(groupId);
        const g = this.groups.get(groupId);
        this.groups.delete(groupId);
        if (g) this.onDeliver(g.images, g.chatId);
      }, ALBUM_DEBOUNCE_MS),
    );
  }

  deliver(images, chatId) {
    this.onDeliver(images, chatId);
  }
}

export function registerMediaHandlers(bot, { sessions, guard }) {
  const album = new AlbumCollector((images, chatId) =>
    deliverImages(bot, sessions, chatId, images),
  );

  bot.on(
    "photo",
    guard((msg) => {
      const photo = msg.photo[msg.photo.length - 1];
      const image = { fileId: photo.file_id, mime: "image/jpeg", name: "photo.jpg" };
      ingestImage(msg, image, album);
    }),
  );

  bot.on(
    "document",
    guard((msg) => {
      const doc = msg.document;
      const mime = doc.mime_type || "";
      const chatId = msg.chat.id;

      const isDocx =
        /\.docx$/i.test(doc.file_name || "") ||
        mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

      if (isDocx) {
        handleDocx(bot, sessions, chatId, doc);
        return;
      }

      if (mime.startsWith("image/")) {
        const image = { fileId: doc.file_id, mime, name: doc.file_name };
        ingestImage(msg, image, album);
        return;
      }

      bot.sendMessage(
        chatId,
        "Ese archivo no es lo que esperaba. Usa /nuevo para empezar de nuevo.",
      );
    }),
  );
}

function ingestImage(msg, image, album) {
  if (msg.media_group_id) {
    album.add(msg.media_group_id, msg.chat.id, image);
  } else {
    album.deliver([image], msg.chat.id);
  }
}

function deliverImages(bot, sessions, chatId, images) {
  const s = sessions.get(chatId);
  if (!s) {
    bot.sendMessage(chatId, "Usa /nuevo para empezar.");
    return;
  }

  if (s.state === States.AWAITING_COVER) {
    s.cover = images[0];
    s.state = States.AWAITING_DOC;
    const message =
      images.length > 1
        ? "Recibí varias imágenes; usé la primera como portada. Ahora envíame el documento de Word (.docx)."
        : "Portada recibida. Ahora envíame el documento de Word (.docx).";
    bot.sendMessage(chatId, message);
    return;
  }

  if (s.state === States.AWAITING_IMAGES) {
    let consumed = 0;
    for (const image of images) {
      if (s.images.length >= s.imageCount) break;
      s.images.push(image);
      consumed += 1;
      bot.sendMessage(chatId, `Imagen ${s.images.length} de ${s.imageCount} recibida…`);
    }
    if (images.length > consumed) {
      bot.sendMessage(
        chatId,
        `Recibí ${images.length} imágenes, pero el documento pide ${s.imageCount}. Usé las primeras ${consumed}.`,
      );
    }
    if (s.images.length >= s.imageCount) {
      askCategory(bot, sessions, chatId);
    }
    return;
  }

  if (s.state === States.AWAITING_DOC) {
    bot.sendMessage(chatId, "Todavía espero el documento de Word (.docx), no otra imagen.");
    return;
  }

  bot.sendMessage(chatId, "Usa /nuevo para empezar.");
}

async function handleDocx(bot, sessions, chatId, doc) {
  const s = sessions.get(chatId);
  if (!s || s.state !== States.AWAITING_DOC) {
    bot.sendMessage(
      chatId,
      s ? "Todavía no espero el documento (usa /nuevo para empezar de nuevo)." : "Usa /nuevo para empezar.",
    );
    return;
  }

  try {
    const buf = await downloadBuffer(bot, doc.file_id);
    const { title, blocks, imageCount } = await convertDocx(buf);

    s.doc = { title, blocks };
    s.imageCount = imageCount;
    s.images = [];

    if (imageCount === 0) {
      askCategory(bot, sessions, chatId);
      return;
    }

    s.state = States.AWAITING_IMAGES;
    bot.sendMessage(
      chatId,
      `Documento recibido.\nTítulo: ${title}\n\nEncontré ${imageCount} marcador(es) [[imagen]] en el cuerpo. ` +
        `Envíame ${imageCount} imagen(es) en el orden en que deben aparecer.`,
    );
  } catch (e) {
    bot.sendMessage(chatId, `No pude leer el documento: ${e.message}`);
  }
}
