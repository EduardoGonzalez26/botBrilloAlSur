// Utilidades de texto: slug, conteo de palabras, tiempo de lectura y excerpt.
export function slugify(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function wordCount(text) {
  return (text || "").split(/\s+/).filter(Boolean).length;
}

// Palabras / 200, con un mínimo de 1 minuto.
export function readTimeMinutes(text) {
  return Math.max(1, Math.round(wordCount(text) / 200));
}

// Autogenera un excerpt de ~`maxLength` caracteres con corte en límite de
// palabra y elipsis "…" si se trunca.
export function excerpt(text, maxLength = 150) {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLength) return clean;
  const slice = clean.slice(0, maxLength);
  const cut = slice.lastIndexOf(" ");
  const base = cut > 0 ? slice.slice(0, cut) : slice;
  return `${base.replace(/[\s,;:.!?]+$/u, "")}…`;
}
