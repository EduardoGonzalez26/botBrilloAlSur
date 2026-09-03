// Cliente Supabase + helpers de almacenamiento e inserción.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON, SITE, BUCKET } from "./config.js";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON);

// Sube un buffer al bucket y devuelve su URL pública.
// `filename` es la extensión final (ej. "jpg"); el nombre real se compone
// con un aleatorio de 6 caracteres y un timestamp, como en la versión original.
export async function uploadToStorage(buffer, filename, contentType) {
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

// Inserta un post en la tabla `posts` y devuelve la fila creada.
export async function insertPost(post) {
  const { data, error } = await supabase.from("posts").insert(post).select().single();
  if (error) throw new Error(error.message);
  return data;
}
