// Utilidades de MIME / extensión para las imágenes.
export const MIME_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

// Devuelve la extensión a partir del MIME; si no hay mapa, intenta extraerla
// del nombre de archivo; en último caso "jpg".
export function extFor(mime, name) {
  if (MIME_EXT[mime]) return MIME_EXT[mime];
  const m = /\.([a-z0-9]{2,5})$/i.exec(name || "");
  return m ? m[1].toLowerCase() : "jpg";
}
