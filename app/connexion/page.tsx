"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Connexion() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email,
      // seules les personnes invitées peuvent se connecter
      options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setErr(error.message.includes("Signups not allowed") ? "Cette adresse n'est pas invitée. Demande une invitation à Jihane !" : error.message);
      setState("error");
    } else setState("sent");
  }

  return (
    <div className="paper" style={{ maxWidth: 520, margin: "0 auto" }}>
      <h1 style={{ fontSize: 46, textAlign: "center" }}>Se connecter</h1>
      <p className="hint" style={{ textAlign: "center", margin: "8px 0 18px" }}>
        Réservé aux membres du carnet. Tu reçois un lien magique par e-mail, pas de mot de passe.
      </p>
      {state === "sent" ? (
        <p className="ok" role="status">C&apos;est envoyé ! Ouvre l&apos;e-mail et clique sur le lien pour te connecter.</p>
      ) : (
        <form className="form" onSubmit={send}>
          <label>Ton adresse e-mail
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {state === "error" && <p className="error" role="alert">{err}</p>}
          <button className="btn btn-primary" disabled={state === "sending"}>
            {state === "sending" ? "Envoi…" : "Recevoir mon lien de connexion"}
          </button>
        </form>
      )}
    </div>
  );
}
