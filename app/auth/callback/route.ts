import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Les liens reçus par e-mail (confirmation, mot de passe oublié) arrivent ici.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    await supabase.auth.exchangeCodeForSession(code);
  }
  // « next » permet d'arriver sur la page du nouveau mot de passe ; on n'accepte qu'un chemin du site.
  const next = url.searchParams.get("next") || "/";
  return NextResponse.redirect(new URL(next.startsWith("/") && !next.startsWith("//") ? next : "/", url.origin));
}
