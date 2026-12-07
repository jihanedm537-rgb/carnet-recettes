import { supabaseServer } from "@/lib/supabase/server";
import RecipeBrowser from "@/components/RecipeBrowser";
import type { Recipe } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("recipes")
    .select("slug,title,section,tags,times,level,photo_url,video_url,created_at")
    .order("created_at", { ascending: false });

  return (
    <>
      <section className="hero">
        <h1>{process.env.NEXT_PUBLIC_SITE_NAME || "Le carnet de recettes"}</h1>
        <p>Mes recettes faites maison, et celles trouvées sur le web, Instagram et YouTube.</p>
      </section>
      {error ? (
        <p className="error">Impossible de charger les recettes : {error.message}</p>
      ) : (
        <RecipeBrowser recipes={(data || []) as Recipe[]} />
      )}
    </>
  );
}
