import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { parseVideo } from "@/lib/video";
import type { Recipe } from "@/lib/types";
import Ingredients from "@/components/Ingredients";
import DeleteButton from "@/components/DeleteButton";
import AddToShopping from "@/components/AddToShopping";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("recipes").select("*").eq("slug", slug).maybeSingle();
  return data as Recipe | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await load((await params).slug);
  return r ? { title: r.title, openGraph: { images: r.photo_url ? [r.photo_url] : [] } } : {};
}

export default async function RecipePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) notFound();

  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  const canEdit = !!auth.user && (!r.created_by || r.created_by === auth.user.id);
  const video = parseVideo(r.video_url);

  return (
    <article className="paper">
      <div className="recipe-head">
        <div>
          <div className="kicker">{r.section}{r.tags?.length ? ` · ${r.tags.join(" · ")}` : ""}</div>
          <h1>{r.title}</h1>
          {r.servings && <span className="ribbon">♥ Pour {r.servings} ♥</span>}
        </div>
        {r.photo_url && (
          <div className="polaroid">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.photo_url} alt={r.title} />
          </div>
        )}
      </div>

      <div className="facts">
        {r.times?.map((t) => (
          <div className="fact" key={t.label}><b>{t.label}</b>{t.value}</div>
        ))}
        <div className="fact"><b>Niveau</b>{"★".repeat(r.level)}{"☆".repeat(3 - r.level)}</div>
      </div>

      <div className="cols">
        <section>
          <h2 className="label">Ingrédients ♡</h2>
          <Ingredients items={r.ingredients} />
          <AddToShopping slug={r.slug} title={r.title} ingredients={r.ingredients} />
        </section>
        <section>
          <h2 className="label">Préparation ♡</h2>
          <ol className="steps">
            {r.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </section>
      </div>

      {r.tip && (
        <div className="tip">
          <h3>Astuce</h3>
          <p style={{ margin: "4px 0 0" }}>{r.tip}</p>
        </div>
      )}

      {video && video.embed && (
        <div className="video">
          <h2 className="label">La vidéo ♡</h2>
          <iframe
            className={video.kind === "youtube" ? "yt" : "vertical"}
            src={video.embed}
            title={`Vidéo : ${r.title}`}
            loading="lazy"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      )}

      {(r.source_url || (r.video_url && video?.kind === "other")) && (
        <p className="source">
          Recette d&apos;origine : <a href={r.source_url || r.video_url!} target="_blank" rel="noopener noreferrer">{new URL(r.source_url || r.video_url!).hostname}</a>
        </p>
      )}

      <div className="actions">
        <Link href="/" className="btn btn-ghost">← Toutes les recettes</Link>
        {canEdit && <Link href={`/ajouter?modifier=${r.slug}`} className="btn btn-ghost">Modifier</Link>}
        {canEdit && <DeleteButton slug={r.slug} />}
      </div>
    </article>
  );
}
