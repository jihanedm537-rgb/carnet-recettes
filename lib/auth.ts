import { supabaseServer } from "@/lib/supabase/server";

// Personne connectée + son rôle (admin = adresse présente dans la table public.admins).
export async function currentUser() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { user: null, isAdmin: false };
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return { user, isAdmin: isAdmin === true };
}
