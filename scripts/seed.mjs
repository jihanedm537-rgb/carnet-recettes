// Importe les recettes du carnet (data/recettes.json) dans Supabase.
// Usage : npm run seed   (lit NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans .env.local)
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

for (const file of [".env.local", ".env"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("❌ Ajoute NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans .env.local");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const recettes = JSON.parse(readFileSync(new URL("../data/recettes.json", import.meta.url), "utf8"));

const { error } = await supabase.from("recipes").upsert(recettes, { onConflict: "slug" });
if (error) {
  console.error("❌ Erreur :", error.message);
  process.exit(1);
}
console.log(`✅ ${recettes.length} recettes importées dans Supabase.`);
