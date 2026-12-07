import Link from "next/link";

export default function NotFound() {
  return (
    <div className="paper" style={{ textAlign: "center" }}>
      <h1 style={{ fontSize: 48 }}>Oups !</h1>
      <p>Cette recette n&apos;existe pas (ou plus).</p>
      <Link href="/" className="btn btn-primary">Retour au carnet</Link>
    </div>
  );
}
