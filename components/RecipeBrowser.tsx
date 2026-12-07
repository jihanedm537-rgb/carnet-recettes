"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SECTIONS, type Recipe } from "@/lib/types";

const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function RecipeBrowser({ recipes }: { recipes: Recipe[] }) {
  const [q, setQ] = useState("");
  const [section, setSection] = useState<string | null>(null);

  const present = SECTIONS.filter((s) => recipes.some((r) => r.section === s));
  const list = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return recipes.filter((r) => {
      if (section && r.section !== section) return false;
      const hay = norm([r.title, r.section, ...(r.tags || [])].join(" "));
      return words.every((w) => hay.includes(w));
    });
  }, [recipes, q, section]);

  return (
    <>
      <input
        className="search"
        type="search"
        placeholder="Chercher une recette, un ingrédient, « healthy »…"
        aria-label="Chercher une recette"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="chips" role="group" aria-label="Catégories">
        <button className="chip" aria-pressed={section === null} onClick={() => setSection(null)}>Toutes</button>
        {present.map((s) => (
          <button key={s} className="chip" aria-pressed={section === s} onClick={() => setSection(section === s ? null : s)}>
            {s}
          </button>
        ))}
      </div>
      <p className="count">{list.length} recette{list.length > 1 ? "s" : ""}</p>

      {list.length === 0 ? (
        <p className="empty">Aucune recette ne correspond. Essaie un autre mot !</p>
      ) : (
        <div className="grid">
          {list.map((r) => {
            const time = r.times?.[0]?.value;
            return (
              <Link key={r.slug} href={`/recette/${r.slug}`} className="card">
                {r.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="card-img" src={r.photo_url} alt="" loading="lazy" />
                ) : (
                  <div className="card-img" />
                )}
                <div className="card-title">{r.title}</div>
                <div className="card-meta">
                  {time && <span>⏱ {time}</span>}
                  <span aria-label={`Niveau ${r.level} sur 3`}>{"★".repeat(r.level)}{"☆".repeat(3 - r.level)}</span>
                  {r.video_url && <span className="badge-video">▶ vidéo</span>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
