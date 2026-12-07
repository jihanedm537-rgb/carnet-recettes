"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

// Arrivée depuis l'e-mail « mot de passe oublié » : on choisit un nouveau mot de passe.
export default function NouveauMotDePasse() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Le mot de passe doit contenir au moins 8 caractères.");
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (error) return setError("Le lien a expiré. Refais une demande depuis « Mot de passe oublié ».");
    router.push("/");
    router.refresh();
  }

  return (
    <div className="paper" style={{ maxWidth: 520, margin: "0 auto" }}>
      <h1 style={{ fontSize: 44, textAlign: "center" }}>Nouveau mot de passe</h1>
      <form className="form" onSubmit={save} style={{ marginTop: 16 }}>
        <label>Nouveau mot de passe (8 caractères minimum)
          <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
      </form>
    </div>
  );
}
