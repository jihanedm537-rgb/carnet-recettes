import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { extractRecipe } from "@/lib/extract";

export const maxDuration = 60;

export async function POST(req: Request) {
  // Réservé aux membres connectés, pour que personne d'autre n'utilise ta clé Claude.
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Connecte-toi pour importer une recette." }, { status: 401 });

  const { url = "", text = "" } = await req.json().catch(() => ({}));
  if (!url && !text) return NextResponse.json({ error: "Colle un lien ou un texte." }, { status: 400 });
  if (url && !/^https?:\/\//i.test(url)) return NextResponse.json({ error: "Le lien doit commencer par https://" }, { status: 400 });
  if (url) {
    const host = new URL(url).hostname;
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/i.test(host) || !host.includes(".")) {
      return NextResponse.json({ error: "Ce lien n'est pas accepté." }, { status: 400 });
    }
  }

  try {
    const draft = await extractRecipe(String(url).trim(), String(text).slice(0, 20000));

    // Image tirée de la vidéo (TikTok / Instagram) : elle devient la photo de la recette.
    if (draft.photo_b64) {
      const path = `videos/${data.user.id}/${crypto.randomUUID()}.jpg`;
      const up = await supabase.storage.from("photos").upload(path, Buffer.from(draft.photo_b64, "base64"), { contentType: "image/jpeg" });
      if (!up.error) draft.photo_url = supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
      delete draft.photo_b64;
    }
    // On garde une copie de la photo dans ton espace Supabase (les liens Instagram expirent).
    if (draft.photo_url && !draft.photo_url.includes("/storage/v1/object/public/photos/")) {
      try {
        const img = await fetch(draft.photo_url, { signal: AbortSignal.timeout(10000) });
        const type = img.headers.get("content-type") || "";
        const buf = await img.arrayBuffer();
        if (img.ok && type.startsWith("image/") && buf.byteLength < 6_000_000) {
          const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
          const path = `imports/${crypto.randomUUID()}.${ext}`;
          const up = await supabase.storage.from("photos").upload(path, buf, { contentType: type });
          if (!up.error) draft.photo_url = supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
        }
      } catch {
        // on garde le lien d'origine
      }
    }
    return NextResponse.json({ draft });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "L'import a échoué." }, { status: 500 });
  }
}
