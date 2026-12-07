"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Mode = "login" | "signup" | "forgot";

function frMessage(m: string) {
  if (/invalid login credentials/i.test(m)) return "E-mail ou mot de passe incorrect.";
  if (/already registered|already been registered/i.test(m)) return "Un compte existe déjà avec cette adresse. Connecte-toi.";
  if (/at least 6|password should be/i.test(m)) return "Le mot de passe doit contenir au moins 8 caractères.";
  if (/email not confirmed/i.test(m)) return "Confirme d'abord ton adresse avec le lien reçu par e-mail.";
  if (/rate limit|too many/i.test(m)) return "Trop d'essais d'un coup. Patiente quelques minutes puis réessaie.";
  if (/signups not allowed/i.test(m)) return "La création de compte est fermée pour le moment.";
  return m;
}

export default function Connexion() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  function switchTo(m: Mode) {
    setMode(m);
    setMsg(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = supabaseBrowser();
    const origin = window.location.origin;
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/");
        router.refresh();
        return;
      }
      if (mode === "signup") {
        if (password.length < 8) throw new Error("Le mot de passe doit contenir au moins 8 caractères.");
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: `${origin}/auth/callback` },
        });
        if (error) throw error;
        if (data.session) {
          router.push("/");
          router.refresh();
          return;
        }
        setMsg({ kind: "ok", text: "Compte créé ! Ouvre l'e-mail de confirmation, puis connecte-toi." });
        setMode("login");
      }
      if (mode === "forgot") {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/mot-de-passe` });
        if (error) throw error;
        setMsg({ kind: "ok", text: "Si un compte existe avec cette adresse, tu vas recevoir un lien pour choisir un nouveau mot de passe." });
      }
    } catch (err) {
      setMsg({ kind: "error", text: frMessage((err as Error).message || "Une erreur est survenue.") });
    }
    setBusy(false);
  }

  const title = mode === "login" ? "Se connecter" : mode === "signup" ? "Créer un compte" : "Mot de passe oublié";

  return (
    <div className="paper" style={{ maxWidth: 520, margin: "0 auto" }}>
      <h1 style={{ fontSize: 46, textAlign: "center" }}>{title}</h1>

      {mode !== "forgot" && (
        <div className="tabs" role="tablist" aria-label="Connexion ou création de compte">
          <button role="tab" aria-selected={mode === "login"} className="chip" onClick={() => switchTo("login")}>J&apos;ai un compte</button>
          <button role="tab" aria-selected={mode === "signup"} className="chip" onClick={() => switchTo("signup")}>Je crée mon compte</button>
        </div>
      )}

      <form className="form" onSubmit={submit}>
        {mode === "signup" && (
          <label>Prénom
            <input autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label>Adresse e-mail
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {mode !== "forgot" && (
          <label>Mot de passe{mode === "signup" && " (8 caractères minimum)"}
            <span className="pw">
              <input
                type={show ? "text" : "password"} required minLength={mode === "signup" ? 8 : undefined}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password} onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="link-btn" onClick={() => setShow(!show)} aria-pressed={show}>
                {show ? "Masquer" : "Afficher"}
              </button>
            </span>
          </label>
        )}

        {msg && <p className={msg.kind} role={msg.kind === "error" ? "alert" : "status"}>{msg.text}</p>}

        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Un instant…" : mode === "login" ? "Me connecter" : mode === "signup" ? "Créer mon compte" : "Recevoir le lien"}
        </button>

        {mode === "login" && (
          <button type="button" className="link-btn" onClick={() => switchTo("forgot")}>Mot de passe oublié ?</button>
        )}
        {mode === "forgot" && (
          <button type="button" className="link-btn" onClick={() => switchTo("login")}>← Retour à la connexion</button>
        )}
      </form>
    </div>
  );
}
