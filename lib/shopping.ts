"use client";
import { supabaseBrowser } from "@/lib/supabase/client";

// Liste de courses : enregistrée dans Supabase pour les membres connectés
// (synchronisée entre le téléphone et l'ordinateur), sinon dans ce navigateur.

export type Item = {
  id: string;
  text: string;
  recipe_slug: string | null;
  recipe_title: string | null;
  checked: boolean;
  created_at: string;
};

const KEY = "carnet-courses";

function readLocal(): Item[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}
function writeLocal(items: Item[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {}
  window.dispatchEvent(new Event("courses-change"));
}

async function userId(): Promise<string | null> {
  const { data } = await supabaseBrowser().auth.getSession();
  return data.session?.user.id ?? null;
}

export async function loadItems(): Promise<{ items: Item[]; synced: boolean }> {
  const uid = await userId();
  if (!uid) return { items: readLocal(), synced: false };
  const { data, error } = await supabaseBrowser()
    .from("shopping_items")
    .select("id,text,recipe_slug,recipe_title,checked,created_at")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return { items: (data || []) as Item[], synced: true };
}

export async function addItems(texts: string[], recipe?: { slug: string; title: string }) {
  const clean = texts.map((t) => t.trim()).filter(Boolean);
  if (!clean.length) return;
  const rows = clean.map((text) => ({
    text,
    recipe_slug: recipe?.slug ?? null,
    recipe_title: recipe?.title ?? null,
  }));
  if (await userId()) {
    const { error } = await supabaseBrowser().from("shopping_items").insert(rows);
    if (error) throw new Error(error.message);
    window.dispatchEvent(new Event("courses-change"));
  } else {
    const now = new Date().toISOString();
    writeLocal([...readLocal(), ...rows.map((r) => ({ ...r, id: crypto.randomUUID(), checked: false, created_at: now }))]);
  }
}

export async function setChecked(id: string, checked: boolean) {
  if (await userId()) {
    const { error } = await supabaseBrowser().from("shopping_items").update({ checked }).eq("id", id);
    if (error) throw new Error(error.message);
  } else writeLocal(readLocal().map((i) => (i.id === id ? { ...i, checked } : i)));
}

export async function removeItems(ids: string[]) {
  if (!ids.length) return;
  if (await userId()) {
    const { error } = await supabaseBrowser().from("shopping_items").delete().in("id", ids);
    if (error) throw new Error(error.message);
  } else writeLocal(readLocal().filter((i) => !ids.includes(i.id)));
}
