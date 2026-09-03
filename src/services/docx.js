// Conversión de .docx a HTML en bloques de primer nivel.
import mammoth from "mammoth";
import { parse } from "node-html-parser";

// Convierte el HTML de mammoth en bloques de primer nivel (p, h1..h6, ul, ...),
// descartando los vacíos.
function parseDocx(html) {
  const root = parse(html);
  return root.childNodes.filter(
    (n) => n.nodeType === 1 && (n.textContent || "").trim() !== "",
  );
}

// Convierte un buffer .docx en { title, body }.
// `title` es el texto del primer bloque; `body` son los bloques restantes
// (el cuerpo, sin contar el título).
export async function convertDocx(buffer) {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const blocks = parseDocx(html);
  if (blocks.length === 0) throw new Error("El documento está vacío.");
  const title = (blocks[0].textContent || "").trim();
  if (!title) throw new Error("No encontré el título (primera línea).");
  return { title, body: blocks.slice(1) };
}
