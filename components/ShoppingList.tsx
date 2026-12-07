"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { addItems, loadItems, removeItems, setChecked, type Item } from "@/lib/shopping";

export default function ShoppingList() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [synced, setSynced] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await loadItems();
      setItems(r.items);
      setSynced(r.synced);
      setError("");
    } catch (e) {
      setError((e as Error).message);
      setItems([]);
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener("courses-change", refresh);
    return () => window.removeEventListener("courses-change", refresh);
  }, [refresh]);

  // Regroupe les ingrédients par recette ; les ajouts à la main vont dans « Divers ».
  const groups = useMemo(() => {
    const m = new Map<string, { title: string; slug: string | null; items: Item[] }>();
    for (const it of items || []) {
      const key = it.recipe_slug || "_divers";
      if (!m.has(key)) m.set(key, { title: it.recipe_title || "Divers", slug: it.recipe_slug, items: [] });
      m.get(key)!.items.push(it);
    }
    return [...m.values()];
  }, [items]);

  async function toggle(it: Item) {
    setItems((xs) => xs!.map((x) => (x.id === it.id ? { ...x, checked: !x.checked } : x)));
    try {
      await setChecked(it.id, !it.checked);
    } catch (e) {
      setError((e as Error).message);
      refresh();
    }
  }
  async function remove(ids: string[]) {
    setItems((xs) => xs!.filter((x) => !ids.includes(x.id)));
    try {
      await removeItems(ids);
    } catch (e) {
      setError((e as Error).message);
      refresh();
    }
  }
  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    await addItems([draft]);
    setDraft("");
    refresh();
  }
  async function share() {
    const text = groups
      .map((g) => `${g.title}\n` + g.items.filter((i) => !i.checked).map((i) => `- ${i.text}`).join("\n"))
      .filter((s) => s.includes("- "))
      .join("\n\n");
    try {
      if (navigator.share) await navigator.share({ title: "Liste de courses", text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {}
  }

  if (items === null) return <p className="empty">Chargement…</p>;

  const checkedIds = items.filter((i) => i.checked).map((i) => i.id);
  const left = items.length - checkedIds.length;

  return (
    <div className="shop">
      <p className="hint" style={{ textAlign: "center", margin: "6px 0 18px" }}>
        {synced
          ? "Ta liste est synchronisée entre ton téléphone et ton ordinateur."
          : "Ta liste est gardée sur cet appareil. Connecte-toi pour la retrouver partout."}
      </p>

      <form className="shop-new" onSubmit={addManual}>
        <label className="sr-only" htmlFor="new-item">Ajouter un article</label>
        <input id="new-item" className="search" style={{ marginTop: 0 }} placeholder="Ajouter un article (ex. 1 l de lait)" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button className="btn btn-primary" type="submit">Ajouter</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}

      {items.length === 0 ? (
        <p className="empty">
          Ta liste est vide. Ouvre une <Link href="/">recette</Link> et touche « Ajouter à ma liste de courses ».
        </p>
      ) : (
        <>
          <p className="count">{left} article{left > 1 ? "s" : ""} à acheter</p>
          {groups.map((g) => (
            <section key={g.slug || "divers"} className="shop-group">
              <div className="shop-head">
                <h2>{g.slug ? <Link href={`/recette/${g.slug}`}>{g.title}</Link> : g.title}</h2>
                <button className="link-btn" onClick={() => remove(g.items.map((i) => i.id))}>Retirer</button>
              </div>
              <ul className="ingredients">
                {g.items.map((it) => (
                  <li key={it.id} className="shop-item">
                    <label>
                      <input type="checkbox" checked={it.checked} onChange={() => toggle(it)} />
                      <span>{it.text}</span>
                    </label>
                    <button className="icon-btn" aria-label={`Supprimer ${it.text}`} onClick={() => remove([it.id])}>×</button>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <div className="actions">
            <button className="btn btn-ghost" onClick={share}>{copied ? "Copiée ✓" : "Partager la liste"}</button>
            {checkedIds.length > 0 && (
              <button className="btn btn-ghost" onClick={() => remove(checkedIds)}>Retirer les articles cochés</button>
            )}
            {confirmAll ? (
              <>
                <button className="btn btn-primary" onClick={() => { remove(items.map((i) => i.id)); setConfirmAll(false); }}>Oui, tout vider</button>
                <button className="btn btn-ghost" onClick={() => setConfirmAll(false)}>Annuler</button>
              </>
            ) : (
              <button className="btn btn-ghost" onClick={() => setConfirmAll(true)}>Vider la liste</button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
