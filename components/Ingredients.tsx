"use client";
// Liste d'ingrédients à cocher pendant qu'on cuisine.
export default function Ingredients({ items }: { items: string[] }) {
  return (
    <ul className="ingredients">
      {items.map((it, i) => (
        <li key={i}>
          <label>
            <input type="checkbox" />
            <span>{it}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
