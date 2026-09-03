// Construcción del contenido HTML final a partir del cuerpo y las posiciones
// de las imágenes inline (inserción por párrafo, sin marcadores).
import { excerpt, readTimeMinutes } from "../utils/text.js";

// body: array de nodos node-html-parser (bloques del cuerpo, longitud M).
// placements: array de { after, url }; `after` es el número de párrafo del
// cuerpo (1..M) después del cual va la imagen.
// Devuelve { content, excerpt, readTime }.
export function buildContent(body, placements) {
  // Cada slot[i] guarda las URLs de las imágenes que van después de body[i].
  const slots = Array.from({ length: body.length }, () => []);
  for (const { after, url } of placements || []) {
    if (after >= 1 && after <= body.length) {
      slots[after - 1].push(url);
    }
  }

  const parts = [];
  for (let i = 0; i < body.length; i += 1) {
    parts.push(body[i].outerHTML);
    for (const url of slots[i]) {
      parts.push(url ? `<img src="${url}" alt="">` : "");
    }
  }

  // Texto plano del cuerpo (sin título ni HTML) para excerpt/read_time.
  const clean = body
    .map((b) => b.textContent || "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    content: parts.join(""),
    excerpt: excerpt(clean),
    readTime: `${readTimeMinutes(clean)} min`,
  };
}

export { slugify } from "../utils/text.js";
