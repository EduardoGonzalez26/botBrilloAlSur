// Conversión de .docx a HTML y detección de marcadores de imagen.
import mammoth from "mammoth";
import { parse } from "node-html-parser";

const IMAGE_MARKER_RE = /\[\[imagen\]\]/gi;

// Convierte el HTML de mammoth en bloques de primer nivel (p, h1..h6, ul, ...),
// descartando los vacíos.
function parseDocx(html) {
  const root = parse(html);
  return root.childNodes.filter(
    (n) => n.nodeType === 1 && (n.textContent || "").trim() !== "",
  );
}

// Cuenta cuántos marcadores [[imagen]] (sin distinguir mayúsculas) hay en los
// bloques dados (normalmente el cuerpo, sin el título).
function countMarkers(blocks) {
  let total = 0;
  for (const block of blocks) {
    total += (block.textContent || "").match(IMAGE_MARKER_RE)?.length || 0;
  }
  return total;
}

// Convierte un buffer .docx en { title, blocks, imageCount }.
// `title` es la primera línea; `blocks` el resto; `imageCount` los marcadores.
export async function convertDocx(buffer) {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const blocks = parseDocx(html);
  if (blocks.length === 0) throw new Error("El documento está vacío.");
  const title = (blocks[0].textContent || "").trim();
  if (!title) throw new Error("No encontré el título (primera línea).");
  const body = blocks.slice(1);
  const imageCount = countMarkers(body);
  return { title, blocks: body, imageCount };
}
