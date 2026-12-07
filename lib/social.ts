// Récupère la vidéo et la légende d'un lien TikTok ou Instagram, sans service payant,
// puis en extrait des images avec ffmpeg pour que Claude les analyse.
// Ces accès sont publics mais non officiels : ils peuvent cesser de marcher à tout moment.
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const MAX_VIDEO_BYTES = 40_000_000;

export type Social = { caption: string; title: string; videoUrl: string | null; thumbnail: string | null };

function unescapeJson(s: string) {
  try {
    return JSON.parse(`"${s}"`);
  } catch {
    return s;
  }
}

async function getText(url: string) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "fr-FR,fr;q=0.9" }, signal: AbortSignal.timeout(12000) });
    return r.ok ? await r.text() : "";
  } catch {
    return "";
  }
}

export async function tiktokInfo(url: string): Promise<Social> {
  const out: Social = { caption: "", title: "", videoUrl: null, thumbnail: null };
  // Légende + miniature : oEmbed public de TikTok
  try {
    const o = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(8000) });
    if (o.ok) {
      const j = await o.json();
      out.caption = j.title || "";
      out.title = j.title || "";
      out.thumbnail = j.thumbnail_url || null;
    }
  } catch {}
  // Fichier vidéo : service public tikwm (non officiel)
  try {
    const r = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(12000) });
    const j = await r.json();
    if (j?.data?.play) out.videoUrl = j.data.play;
    if (!out.caption && j?.data?.title) out.caption = j.data.title;
    if (!out.thumbnail && j?.data?.cover) out.thumbnail = j.data.cover;
  } catch {}
  return out;
}

export async function instagramInfo(code: string): Promise<Social> {
  const out: Social = { caption: "", title: "", videoUrl: null, thumbnail: null };
  // La page « embed » publique contient souvent la légende, et parfois le lien de la vidéo.
  const html = await getText(`https://www.instagram.com/p/${code}/embed/captioned/`);
  if (html) {
    const v = html.match(/"video_url":"((?:[^"\\]|\\.)*)"/);
    if (v) out.videoUrl = unescapeJson(v[1]);
    const cap =
      html.match(/class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments"/)?.[1] ||
      html.match(/"caption":\{[^}]*"text":"((?:[^"\\]|\\.)*)"/)?.[1] ||
      "";
    out.caption = cap.includes("<")
      ? cap.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/[ \t]+/g, " ").trim()
      : unescapeJson(cap);
    const img = html.match(/<img[^>]+class="EmbeddedMediaImage"[^>]+src="([^"]+)"/)?.[1];
    if (img) out.thumbnail = img.replace(/&amp;/g, "&");
  }
  if (!out.caption) {
    // Repli : la description de la page publique (« … sur Instagram : "légende" »)
    const page = await getText(`https://www.instagram.com/p/${code}/`);
    const d = page.match(/<meta[^>]+property="og:description"[^>]+content="([^"]*)"/)?.[1] || "";
    out.caption = d.replace(/&quot;/g, '"').replace(/&#039;|&#x27;/g, "'").replace(/&amp;/g, "&");
    out.thumbnail ||= page.match(/<meta[^>]+property="og:image"[^>]+content="([^"]*)"/)?.[1]?.replace(/&amp;/g, "&") || null;
  }
  return out;
}

async function ffmpegPath(): Promise<string | null> {
  try {
    const mod = await import("ffmpeg-static");
    return (mod.default as unknown as string) || null;
  } catch {
    return null;
  }
}

// Télécharge la vidéo et renvoie 8 à 14 images JPEG (base64) réparties sur toute la durée.
export async function videoFrames(videoUrl: string): Promise<string[]> {
  const ffmpeg = await ffmpegPath();
  if (!ffmpeg) return [];
  const res = await fetch(videoUrl, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) return [];
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_VIDEO_BYTES || buf.byteLength < 10_000) return [];

  const dir = await mkdtemp(join(tmpdir(), "video-"));
  try {
    const input = join(dir, "in.mp4");
    await writeFile(input, buf);
    // une image par seconde sur 3 minutes maximum, réduite à 640 px de large
    await run(ffmpeg, ["-hide_banner", "-loglevel", "error", "-i", input, "-t", "180", "-vf", "fps=1,scale=640:-2", "-q:v", "6", join(dir, "f%03d.jpg")], {
      timeout: 40000,
    });
    const files = (await readdir(dir)).filter((f) => f.startsWith("f")).sort();
    if (!files.length) return [];
    const want = Math.min(14, Math.max(8, Math.ceil(files.length / 4)));
    const picked = Array.from({ length: Math.min(want, files.length) }, (_, i) => files[Math.floor(((i + 0.5) * files.length) / Math.min(want, files.length))]);
    return Promise.all(picked.map(async (f) => (await readFile(join(dir, f))).toString("base64")));
  } catch {
    return [];
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
