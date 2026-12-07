import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { extractFromFrames } from "@/lib/extract";

export const maxDuration = 60;

const MAX_FRAMES = 16;
const MAX_FRAME_BYTES = 450_000;

// Reçoit des images extraites d'une vidéo par le navigateur, et renvoie une fiche recette.
export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Connecte-toi pour générer une recette." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const frames: string[] = Array.isArray(body?.frames) ? body.frames : [];
  const cover = Number.isInteger(body?.cover) ? body.cover : frames.length - 1;
  const text = String(body?.text || "").slice(0, 8000);
  const url = String(body?.url || "").trim();

  const clean = frames
    .slice(0, MAX_FRAMES)
    .map((f) => String(f).replace(/^data:image\/jpeg;base64,/, ""))
    .filter((f) => /^[A-Za-z0-9+/=]+$/.test(f) && f.length * 0.75 < MAX_FRAME_BYTES);
  if (clean.length < 3) return NextResponse.json({ error: "Impossible de lire assez d'images dans cette vidéo." }, { status: 400 });

  try {
    const draft = await extractFromFrames(clean, text, url);

    // L'image choisie devient la photo de la recette.
    const chosen = clean[Math.min(Math.max(cover, 0), clean.length - 1)];
    const path = `videos/${data.user.id}/${crypto.randomUUID()}.jpg`;
    const up = await supabase.storage.from("photos").upload(path, Buffer.from(chosen, "base64"), { contentType: "image/jpeg" });
    if (!up.error) draft.photo_url = supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;

    return NextResponse.json({ draft });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "La génération a échoué." }, { status: 500 });
  }
}
