"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { addItems, loadItems, removeItems, setChecked, type Item } from "@/lib/shopping";
import { AISLE_ORDER, buildList, type Line } from "@/lib/ingredients";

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

  // Tous les ingrédients ensemble : les quantités d'un même article sont additionnées,
  // puis tout est rangé par rayon du magasin.
  const lines = useMemo(() => buildList(items || []), [items]);
  const aisles = useMemo(
    () => AISLE_ORDER.map((a) => ({ aisle: a, lines: lines.filter((l) => l.aisle === a) })).filter((g) => g.lines.length),
    [lines]
  );

  async function toggle(line: Line) {
    const next = !line.checked;
    setItems((xs) => xs!.map((x) => (line.ids.includes(x.id) ? { ...x, checked: next } : x)));
    try {
      await Promise.all(line.ids.map((id) => setChecked(id, next)));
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
    const text = aisles
      .map((g) => {
        const todo = g.lines.filter((l) => !l.checked);
        return todo.length ? `${g.aisle}\n` + todo.map((l) => `- ${l.name}${l.amounts ? ` : ${l.amounts}` : ""}`).join("\n") : "";
      })
      .filter(Boolean)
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
  const left = lines.filter((l) => !l.checked).length;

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
          {aisles.map((g) => (
            <section key={g.aisle} className="shop-group">
              <h2 className="shop-aisle">{g.aisle}</h2>
              <ul className="ingredients">
                {g.lines.map((l) => (
                  <li key={l.key} className="shop-item">
                    <label>
                      <input type="checkbox" checked={l.checked} onChange={() => toggle(l)} />
                      <span>
                        {l.name}
                        {l.amounts && <span className="shop-qty"> · {l.amounts}</span>}
                      </span>
                    </label>
                    <button className="icon-btn" aria-label={`Supprimer ${l.name}`} onClick={() => remove(l.ids)}>×</button>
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
