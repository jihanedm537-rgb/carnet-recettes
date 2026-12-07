"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function DeleteButton({ slug }: { slug: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const { error } = await supabaseBrowser().from("recipes").delete().eq("slug", slug);
    setBusy(false);
    if (error) return alert(error.message);
    router.push("/");
    router.refresh();
  }

  if (!confirm) return <button className="btn btn-ghost" onClick={() => setConfirm(true)}>Supprimer</button>;
  return (
    <>
      <button className="btn btn-primary" onClick={remove} disabled={busy}>Oui, supprimer</button>
      <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Annuler</button>
    </>
  );
}
