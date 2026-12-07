"use client";
import Link from "next/link";
import { useState } from "react";
import { addItems } from "@/lib/shopping";
import { splitLine } from "@/lib/ingredients";

export default function AddToShopping({ slug, title, ingredients }: { slug: string; title: string; ingredients: string[] }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  async function add() {
    setState("busy");
    try {
      await addItems(ingredients.flatMap(splitLine), { slug, title });
      setState("done");
    } catch {
      setState("error");
    }
  }

  if (state === "done")
    return (
      <p className="ok shop-done" role="status">
        ✓ {ingredients.length} ingrédients ajoutés · <Link href="/courses">Voir ma liste de courses</Link>
      </p>
    );
  return (
    <div className="shop-add">
      <button className="btn btn-ghost" onClick={add} disabled={state === "busy"}>
        🛒 {state === "busy" ? "Ajout…" : "Ajouter à ma liste de courses"}
      </button>
      {state === "error" && <p className="error" role="alert">Impossible d&apos;ajouter les ingrédients. Réessaie.</p>}
    </div>
  );
}
