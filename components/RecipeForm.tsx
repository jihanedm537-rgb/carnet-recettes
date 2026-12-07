"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { SECTIONS, slugify, type Recipe } from "@/lib/types";
import { isVideoLink } from "@/lib/video";
import { extractFrames } from "@/lib/frames";

type Form = {
  title: string; section: string; tags: string; prep: string; cook: string; servings: string; level: number;
  ingredients: string; steps: string; tip: string; photo_url: string; source_url: string; video_url: string;
};

function toForm(r: Partial<Recipe> | null): Form {
  const t = (label: RegExp) => r?.times?.find((x) => label.test(x.label))?.value || "";
  return {
    title: r?.title || "", section: r?.section || "Ajoutées", tags: (r?.tags || []).join(", "),
    prep: t(/pr[ée]pa/i), cook: t(/cuisson|repos|marinade|cong/i), servings: r?.servings || "", level: r?.level || 1,
    ingredients: (r?.ingredients || []).join("\n"), steps: (r?.steps || []).join("\n"), tip: r?.tip || "",
    photo_url: r?.photo_url || "", source_url: r?.source_url || "", video_url: r?.video_url || "",
  };
}

export default function RecipeForm({ initial, userId }: { initial: Recipe | null; userId: string }) {
  const router = useRouter();
  const [f, setF] = useState<Form>(toForm(initial));
  const [link, setLink] = useState("");
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState<"" | "import" | "save" | "photo" | "frames" | "video">("");
  const [frames, setFrames] = useState<string[]>([]);
  const [cover, setCover] = useState(0);
  const [progress, setProgress] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: k === "level" ? Number(e.target.value) : e.target.value });

  async function importer() {
    setBusy("import"); setMsg(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: link.trim(), text: pasted }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setF(toForm(j.draft));
      setMsg({ kind: "ok", text: "Fiche remplie ! Vérifie et corrige si besoin, puis enregistre." });
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message || "L'import a échoué." });
    }
    setBusy("");
  }

  async function pickVideo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("frames"); setMsg(null); setFrames([]);
    try {
      const fr = await extractFrames(file, (d, n) => setProgress(`${d}/${n}`));
      setFrames(fr);
      setCover(fr.length - 1);
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    }
    setProgress(""); setBusy("");
    e.target.value = "";
  }

  async function generateFromVideo() {
    setBusy("video"); setMsg(null);
    try {
      const res = await fetch("/api/import-video", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frames, cover, text: pasted, url: link.trim() }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setF(toForm(j.draft));
      setMsg({ kind: "ok", text: "Recette générée à partir de la vidéo ! Vérifie surtout les quantités, puis enregistre." });
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message || "La génération a échoué." });
    }
    setBusy("");
  }

  async function uploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("photo");
    const path = `${userId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.]/g, "")}`;
    const sb = supabaseBrowser();
    const { error } = await sb.storage.from("photos").upload(path, file, { contentType: file.type });
    if (error) setMsg({ kind: "error", text: error.message });
    else setF({ ...f, photo_url: sb.storage.from("photos").getPublicUrl(path).data.publicUrl });
    setBusy("");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) return setMsg({ kind: "error", text: "Donne un nom à ta recette." });
    setBusy("save"); setMsg(null);
    const lines = (s: string) => s.split("\n").map((x) => x.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim()).filter(Boolean);
    const row = {
      title: f.title.trim(), section: f.section, tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean),
      times: [{ label: "Prépa", value: f.prep }, { label: "Cuisson", value: f.cook }].filter((t) => t.value.trim()),
      servings: f.servings.trim(), level: f.level, ingredients: lines(f.ingredients), steps: lines(f.steps), tip: f.tip.trim(),
      photo_url: f.photo_url || null, source_url: f.source_url || null, video_url: f.video_url || null,
    };
    const sb = supabaseBrowser();
    let slug = initial?.slug;
    let error;
    if (initial) {
      ({ error } = await sb.from("recipes").update(row).eq("slug", initial.slug));
    } else {
      slug = `${slugify(row.title) || "recette"}-${Math.random().toString(36).slice(2, 6)}`;
      ({ error } = await sb.from("recipes").insert({ ...row, slug, created_by: userId }));
    }
    setBusy("");
    if (error) return setMsg({ kind: "error", text: error.message });
    router.push(`/recette/${slug}`);
    router.refresh();
  }

  return (
    <div className="form">
      {!initial && (
        <section className="tip" style={{ transform: "none", marginTop: 0 }}>
          <h3>Importer depuis un lien</h3>
          <p className="hint">Colle le lien d&apos;un site de recettes ou d&apos;une vidéo YouTube, Instagram ou TikTok : Claude lit la page, ou regarde la vidéo et ses sous-titres, puis remplit la fiche.</p>
          <div className="form" style={{ marginTop: 10 }}>
            <label>Lien
              <input type="url" inputMode="url" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
            </label>
            <label>Légende ou texte (facultatif, aide Claude si le lien est bloqué)
              <textarea placeholder="Colle ici le texte sous la vidéo : ingrédients, étapes…" value={pasted} onChange={(e) => setPasted(e.target.value)} />
            </label>
            <button type="button" className="btn btn-primary" onClick={importer} disabled={!!busy || (!link && !pasted)}>
              {busy === "import" ? <><span className="spinner" /> {isVideoLink(link) ? "Claude regarde la vidéo… (jusqu'à 1 min)" : "Claude lit la recette…"}</> : "✨ Générer la recette avec Claude"}
            </button>
          </div>
        </section>
      )}

      {!initial && (
        <section className="tip video-gen" style={{ transform: "none", marginTop: 0 }}>
          <h3>🎬 Le lien ne marche pas ? Envoie la vidéo</h3>
          <p className="hint">
            Si Instagram ou TikTok bloque le lien, ou pour une vidéo filmée par toi : enregistre la vidéo sur ton appareil
            et choisis-la ici. Claude la regarde image par image et rédige la recette.
          </p>
          <label className="btn btn-ghost file-btn">
            {busy === "frames" ? `Lecture de la vidéo… ${progress}` : "Choisir une vidéo"}
            <input type="file" accept="video/*" onChange={pickVideo} disabled={!!busy} />
          </label>
          {frames.length > 0 && (
            <>
              <p className="hint" style={{ marginTop: 12 }}>{frames.length} images extraites. Touche celle qui servira de photo :</p>
              <div className="frames" role="radiogroup" aria-label="Photo de la recette">
                {frames.map((src, i) => (
                  <button
                    type="button" key={i} role="radio" aria-checked={cover === i}
                    aria-label={`Image ${i + 1}`} className="frame" onClick={() => setCover(i)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
              <p className="hint">Astuce : colle aussi la légende de la vidéo dans le champ « Description » au-dessus, Claude s&apos;en servira.</p>
              <button type="button" className="btn btn-primary" onClick={generateFromVideo} disabled={!!busy}>
                {busy === "video" ? <><span className="spinner" /> Claude regarde la vidéo…</> : "✨ Générer la recette"}
              </button>
            </>
          )}
        </section>
      )}

      {msg && <p className={msg.kind} role="status">{msg.text}</p>}

      <form className="form" onSubmit={save}>
        <label>Nom de la recette<input value={f.title} onChange={set("title")} required /></label>
        <div className="row">
          <label>Catégorie
            <select value={f.section} onChange={set("section")}>
              {SECTIONS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>Mots-clés (séparés par des virgules)<input value={f.tags} onChange={set("tags")} placeholder="rapide, healthy" /></label>
        </div>
        <div className="row">
          <label>Préparation<input value={f.prep} onChange={set("prep")} placeholder="15 min" /></label>
          <label>Cuisson<input value={f.cook} onChange={set("cook")} placeholder="20 min" /></label>
          <label>Portions<input value={f.servings} onChange={set("servings")} placeholder="4 pers." /></label>
          <label>Niveau
            <select value={f.level} onChange={set("level")}>
              <option value={1}>★ Facile</option><option value={2}>★★ Moyen</option><option value={3}>★★★ Défi</option>
            </select>
          </label>
        </div>
        <label>Ingrédients (un par ligne)<textarea rows={8} value={f.ingredients} onChange={set("ingredients")} /></label>
        <label>Étapes (une par ligne)<textarea rows={8} value={f.steps} onChange={set("steps")} /></label>
        <label>Astuce<textarea rows={2} value={f.tip} onChange={set("tip")} /></label>
        <div className="row">
          <label>Lien de la vidéo (YouTube, Instagram, TikTok)<input type="url" value={f.video_url} onChange={set("video_url")} /></label>
          <label>Lien du site d&apos;origine<input type="url" value={f.source_url} onChange={set("source_url")} /></label>
        </div>
        {f.video_url && !isVideoLink(f.video_url) && <p className="hint">Ce lien n&apos;est pas une vidéo reconnue : il sera affiché comme simple lien.</p>}
        <label>Photo
          <input type="file" accept="image/*" onChange={uploadPhoto} disabled={!!busy} />
        </label>
        {f.photo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={f.photo_url} alt="Aperçu de la photo" style={{ maxWidth: 260, borderRadius: 8 }} />
        )}
        <button className="btn btn-primary" type="submit" disabled={!!busy}>
          {busy === "save" ? "Enregistrement…" : initial ? "Enregistrer les modifications" : "Ajouter au carnet"}
        </button>
      </form>
    </div>
  );
}
