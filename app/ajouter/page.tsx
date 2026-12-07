import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import RecipeForm from "@/components/RecipeForm";
import type { Recipe } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ajouter une recette" };

export default async function AddPage({ searchParams }: { searchParams: Promise<{ modifier?: string }> }) {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/connexion");

  const { modifier } = await searchParams;
  let initial: Recipe | null = null;
  if (modifier) {
    const res = await supabase.from("recipes").select("*").eq("slug", modifier).maybeSingle();
    initial = (res.data as Recipe) || null;
  }

  return (
    <div className="paper">
      <h1 style={{ fontSize: 48, textAlign: "center", marginBottom: 16 }}>
        {initial ? "Modifier la recette" : "Ajouter une recette"}
      </h1>
      <RecipeForm initial={initial} userId={data.user.id} />
    </div>
  );
}
