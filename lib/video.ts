export type VideoInfo =
  | { kind: "youtube"; id: string; embed: string }
  | { kind: "instagram"; id: string; embed: string }
  | { kind: "tiktok"; id: string; embed: string }
  | { kind: "other"; embed: null };

// Transforme un lien YouTube / Instagram / TikTok en lien intégrable dans la page.
export function parseVideo(url: string | null | undefined): VideoInfo | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");

  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    if (id) return { kind: "youtube", id, embed: `https://www.youtube-nocookie.com/embed/${id}` };
  }
  if (host.endsWith("youtube.com")) {
    const id =
      u.searchParams.get("v") ||
      u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ||
      "";
    if (id) return { kind: "youtube", id, embed: `https://www.youtube-nocookie.com/embed/${id}` };
  }
  if (host.endsWith("instagram.com")) {
    const code = u.pathname.match(/^\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/)?.[1];
    if (code) return { kind: "instagram", id: code, embed: `https://www.instagram.com/p/${code}/embed/captioned/` };
  }
  if (host.endsWith("tiktok.com")) {
    const id = u.pathname.match(/\/video\/(\d+)/)?.[1];
    if (id) return { kind: "tiktok", id, embed: `https://www.tiktok.com/embed/v2/${id}` };
  }
  return { kind: "other", embed: null };
}

export function isVideoLink(url: string) {
  const v = parseVideo(url);
  return !!v && v.kind !== "other";
}
