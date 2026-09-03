// Construcción del contenido HTML final a partir del cuerpo y las URLs de las
// imágenes inline, sustituyendo los marcadores [[imagen]] en orden.
import { excerpt, readTimeMinutes } from "../utils/text.js";

const IMAGE_MARKER_RE = /\[\[imagen\]\]/gi;

// body: array de nodos node-html-parser (bloques de primer nivel).
// imageUrls: URLs públicas de las imágenes inline, en orden de aparición.
// Devuelve { content, excerpt, readTime }.
export function buildContent(body, imageUrls) {
  const parts = [];
  let idx = 0;

  for (const block of body) {
    const markerCount = ((block.textContent || "").match(IMAGE_MARKER_RE) || []).length;

    if (markerCount === 0) {
      parts.push(block.outerHTML);
      continue;
    }

    // Si el marcador ocupa el párrafo completo, sustituye el bloque entero.
    if (markerCount === 1 && (block.textContent || "").trim().toLowerCase() === "[[imagen]]") {
      const url = imageUrls[idx++] || "";
      parts.push(url ? `<img src="${url}" alt="">` : "");
      continue;
    }

    // Si está mezclado con texto, reemplaza solo el token dentro del HTML.
    let html = block.outerHTML;
    html = html.replace(IMAGE_MARKER_RE, () => {
      const url = imageUrls[idx++] || "";
      return `<img src="${url}" alt="">`;
    });
    parts.push(html);
  }

  // Texto plano sin título, sin HTML y sin marcadores, para excerpt/read_time.
  const plain = body
    .map((b) => (b.textContent || "").replace(IMAGE_MARKER_RE, ""))
    .join(" ");
  const clean = plain.replace(/\s+/g, " ").trim();

  return {
    content: parts.join(""),
    excerpt: excerpt(clean),
    readTime: `${readTimeMinutes(clean)} min`,
  };
}

export { slugify } from "../utils/text.js";
