import Anthropic from "@anthropic-ai/sdk";
import { parseVideo } from "./video";
import { instagramInfo, tiktokInfo, videoFrames } from "./social";

export type Draft = {
  title: string;
  section: string;
  tags: string[];
  times: { label: string; value: string }[];
  servings: string;
  level: number;
  ingredients: string[];
  steps: string[];
  tip: string;
  photo_url: string | null;
  source_url: string | null;
  video_url: string | null;
  photo_b64?: string; // image tirée de la vidéo, envoyée dans Supabase par la route
};

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function fetchText(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return "";
    return (await res.text()).slice(0, 3_000_000);
  } catch {
    return "";
  }
}

function decodeEntities(s: string) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function meta(html: string, prop: string) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`,
    "i"
  );
  const m = html.match(re);
  return m ? decodeEntities(m[1] ?? m[2] ?? "") : "";
}

// "PT1H15M" -> "1 h 15"
function isoDuration(d?: string) {
  if (!d || typeof d !== "string") return "";
  const m = d.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return "";
  const h = Number(m[2] || 0) + Number(m[1] || 0) * 24;
  const min = Number(m[3] || 0);
  if (!h && !min) return "";
  if (!h) return `${min} min`;
  return min ? `${h} h ${String(min).padStart(2, "0")}` : `${h} h`;
}

function text(x: unknown): string {
  if (!x) return "";
  if (typeof x === "string") return decodeEntities(x.replace(/<[^>]+>/g, "")).trim();
  if (Array.isArray(x)) return text(x[0]);
  if (typeof x === "object" && x && "text" in x) return text((x as { text: unknown }).text);
  return "";
}

function flattenSteps(ins: unknown): string[] {
  if (!ins) return [];
  if (typeof ins === "string") return ins.split(/\n+/).map((s) => text(s)).filter(Boolean);
  if (Array.isArray(ins)) return ins.flatMap((i) => flattenSteps(i));
  if (typeof ins === "object") {
    const o = ins as Record<string, unknown>;
    if (o.itemListElement) return flattenSteps(o.itemListElement);
    const t = text(o.text || o.name);
    return t ? [t] : [];
  }
  return [];
}

// 1. Les sites de recettes publient presque tous leur recette en données structurées (JSON-LD).
function fromJsonLd(html: string): Partial<Draft> | null {
  const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of blocks) {
    let data: unknown;
    try {
      data = JSON.parse(b[1].trim());
    } catch {
      continue;
    }
    const stack: unknown[] = [data];
    while (stack.length) {
      const node = stack.pop();
      if (!node || typeof node !== "object") continue;
      if (Array.isArray(node)) {
        stack.push(...node);
        continue;
      }
      const o = node as Record<string, unknown>;
      if (o["@graph"]) stack.push(o["@graph"]);
      const type = o["@type"];
      const isRecipe = type === "Recipe" || (Array.isArray(type) && type.includes("Recipe"));
      if (!isRecipe) continue;
      const times = [
        { label: "Prépa", value: isoDuration(o.prepTime as string) },
        { label: "Cuisson", value: isoDuration(o.cookTime as string) },
      ].filter((t) => t.value);
      const img = o.image as unknown;
      const photo =
        typeof img === "string" ? img : Array.isArray(img) ? text(img[0]) || (img[0] as { url?: string })?.url : (img as { url?: string })?.url;
      return {
        title: text(o.name),
        ingredients: ((o.recipeIngredient as unknown[]) || []).map(text).filter(Boolean),
        steps: flattenSteps(o.recipeInstructions),
        servings: text(o.recipeYield),
        times,
        photo_url: photo || null,
      };
    }
  }
  return null;
}

// Sous-titres de la vidéo (manuels ou automatiques) : c'est là que se trouve la recette
// quand elle est seulement dite à l'oral.
async function youtubeTranscript(html: string): Promise<string> {
  const m = html.match(/"captionTracks":(\[.*?\])/);
  if (!m) return "";
  let tracks: { baseUrl: string; languageCode: string; kind?: string }[] = [];
  try {
    tracks = JSON.parse(m[1]);
  } catch {
    return "";
  }
  const pick =
    tracks.find((t) => t.languageCode.startsWith("fr") && t.kind !== "asr") ||
    tracks.find((t) => t.languageCode.startsWith("fr")) ||
    tracks.find((t) => t.kind !== "asr") ||
    tracks[0];
  if (!pick) return "";
  try {
    const r = await fetch(pick.baseUrl.replace(/\\u0026/g, "&") + "&fmt=json3", { signal: AbortSignal.timeout(10000) });
    const j = await r.json();
    return (j.events || [])
      .flatMap((e: { segs?: { utf8: string }[] }) => (e.segs || []).map((s) => s.utf8))
      .join("")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 20000);
  } catch {
    return "";
  }
}

// 2. YouTube : titre + miniature (oEmbed), description et sous-titres de la vidéo.
async function youtubeInfo(url: string, id: string) {
  let title = "";
  let description = "";
  try {
    const o = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (o.ok) title = (await o.json()).title || "";
  } catch {}
  if (process.env.YOUTUBE_API_KEY) {
    try {
      const r = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${process.env.YOUTUBE_API_KEY}`
      );
      const j = await r.json();
      description = j.items?.[0]?.snippet?.description || "";
      title ||= j.items?.[0]?.snippet?.title || "";
    } catch {}
  }
  const html = await fetchText(`https://www.youtube.com/watch?v=${id}&hl=fr`);
  if (!description) {
    const m = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
    if (m) {
      try {
        description = JSON.parse(`"${m[1]}"`);
      } catch {}
    }
  }
  const transcript = await youtubeTranscript(html);
  return { title, description, transcript, thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
}

// 3. Claude met en forme le texte (description, légende, page) en fiche recette.
async function withClaude(material: string, hint: Partial<Draft>, images: string[] = []): Promise<Partial<Draft>> {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Clé ANTHROPIC_API_KEY manquante sur le serveur.");
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const intro = images.length
    ? `Tu reçois ${images.length} images tirées, dans l'ordre, d'une vidéo de recette (Reel, TikTok, Short…), parfois avec sa légende. Lis le texte affiché à l'écran et observe les gestes et les ingrédients pour reconstituer la recette. Estime les quantités seulement si elles sont visibles ou écrites ; sinon, écris l'ingrédient sans quantité.`
    : "Tu reçois le contenu d'une recette trouvée en ligne (page web, description et transcription de vidéo YouTube, légende Instagram ou TikTok, ou texte collé).";
  const prompt = `${intro}
Rédige la fiche recette EN FRANÇAIS (traduis si besoin), sans inventer : si une info manque, laisse le champ vide.
Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, de la forme :
{"title": "", "section": "une de : Petit-déjeuner & brunch | Salades & entrées | Apéro & petits fours | Plats du quotidien | Plats du soir | Recettes d'hiver | Recettes du monde | Healthy | Douceurs",
 "tags": ["2 ou 3 mots-clés courts"], "times": [{"label": "Prépa", "value": "15 min"}, {"label": "Cuisson", "value": "20 min"}],
 "servings": "4 pers.", "level": 1, "ingredients": ["200 g de farine", "..."], "steps": ["Étape courte et claire", "..."], "tip": "une astuce si le contenu en donne une, sinon vide"}
level : 1 = facile, 2 = moyen, 3 = difficile. Étapes : 4 à 10 phrases à l'impératif, tutoiement.

Indices déjà trouvés : ${JSON.stringify(hint)}

Contenu :
"""
${material.slice(0, 15000)}
"""`;
  const msg = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
    max_tokens: 2500,
    messages: [
      {
        role: "user",
        content: [
          ...images.map((data) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: "image/jpeg" as const, data },
          })),
          { type: "text" as const, text: prompt },
        ],
      },
    ],
  });
  const out = msg.content.map((c) => ("text" in c ? c.text : "")).join("");
  const json = out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1);
  return JSON.parse(json);
}

function pageText(html: string) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

export async function extractRecipe(url: string, pasted: string): Promise<Draft> {
  const video = parseVideo(url);
  const isVideo = !!video && video.kind !== "other";
  let hint: Partial<Draft> = {};
  let material = pasted ? `Texte collé par l'utilisateur :\n${pasted}\n\n` : "";
  let photo: string | null = null;

  if (url && video?.kind === "youtube") {
    const yt = await youtubeInfo(url, video.id);
    hint.title = yt.title;
    photo = yt.thumbnail;
    material += `Titre de la vidéo : ${yt.title}\nDescription :\n${yt.description}\n`;
    if (yt.transcript) material += `\nTranscription de ce qui est dit dans la vidéo :\n${yt.transcript}\n`;
  } else if (url && (video?.kind === "tiktok" || video?.kind === "instagram")) {
    // Lien TikTok / Instagram : légende + images de la vidéo (accès publics, gratuits, non officiels)
    const info = video.kind === "tiktok" ? await tiktokInfo(url) : await instagramInfo(video.id);
    if (info.caption) material += `Légende de la vidéo :\n${info.caption}\n`;
    const frames = info.videoUrl ? await videoFrames(info.videoUrl) : [];
    if (!frames.length && !info.caption && !pasted) {
      throw new Error(
        video.kind === "instagram"
          ? "Instagram ne laisse pas lire cette vidéo. Colle sa légende dans le champ texte, ou enregistre la vidéo et utilise « Générer depuis une vidéo »."
          : "TikTok ne laisse pas lire cette vidéo pour le moment. Colle sa description, ou enregistre la vidéo et utilise « Générer depuis une vidéo »."
      );
    }
    const draft = await withClaude(material, {}, frames);
    return {
      title: draft.title || "Nouvelle recette",
      section: draft.section || "Ajoutées",
      tags: draft.tags || [],
      times: (draft.times || []).filter((t) => t.value),
      servings: draft.servings || "",
      level: Math.min(3, Math.max(1, Number(draft.level) || 1)),
      ingredients: draft.ingredients || [],
      steps: draft.steps || [],
      tip: draft.tip || "",
      photo_url: frames.length ? null : info.thumbnail,
      photo_b64: frames.length ? frames[frames.length - 1] : undefined,
      source_url: null,
      video_url: url,
    };
  } else if (url) {
    const html = await fetchText(url);
    const ld = html ? fromJsonLd(html) : null;
    photo = ld?.photo_url || meta(html, "og:image") || null;
    if (ld && ld.ingredients?.length && ld.steps?.length) hint = ld;
    const title = meta(html, "og:title");
    const desc = meta(html, "og:description");
    material += `Titre : ${title}\nDescription : ${desc}\n`;
    if (!isVideo) material += `Texte de la page : ${pageText(html).slice(0, 12000)}\n`;
  }

  if (!material.trim() && !hint.title) {
    throw new Error("Impossible de lire ce lien. Colle la description ou la légende de la vidéo dans le champ texte.");
  }

  let draft: Partial<Draft>;
  if (hint.ingredients?.length && hint.steps?.length && !process.env.ANTHROPIC_API_KEY) {
    draft = hint; // recette structurée trouvée, pas besoin de Claude
  } else {
    draft = await withClaude(material, hint);
  }

  return {
    title: draft.title || hint.title || "Nouvelle recette",
    section: draft.section || "Ajoutées",
    tags: draft.tags || [],
    times: (draft.times || hint.times || []).filter((t) => t.value),
    servings: draft.servings || hint.servings || "",
    level: Math.min(3, Math.max(1, Number(draft.level) || 1)),
    ingredients: draft.ingredients?.length ? draft.ingredients : hint.ingredients || [],
    steps: draft.steps?.length ? draft.steps : hint.steps || [],
    tip: draft.tip || "",
    photo_url: photo,
    source_url: isVideo ? null : url || null,
    video_url: isVideo ? url : null,
  };
}

// 4. Vidéo envoyée depuis le téléphone : le navigateur en extrait des images,
// Claude les regarde (texte à l'écran, gestes, ingrédients) et rédige la fiche.
export async function extractFromFrames(frames: string[], pasted: string, url: string): Promise<Draft> {
  const video = parseVideo(url);
  const isVideo = !!video && video.kind !== "other";
  const material = pasted ? `Légende ou description de la vidéo :\n${pasted}` : "(pas de légende)";
  const draft = await withClaude(material, {}, frames);
  return {
    title: draft.title || "Nouvelle recette",
    section: draft.section || "Ajoutées",
    tags: draft.tags || [],
    times: (draft.times || []).filter((t) => t.value),
    servings: draft.servings || "",
    level: Math.min(3, Math.max(1, Number(draft.level) || 1)),
    ingredients: draft.ingredients || [],
    steps: draft.steps || [],
    tip: draft.tip || "",
    photo_url: null,
    source_url: url && !isVideo ? url : null,
    video_url: isVideo ? url : null,
  };
}
