import type { Metadata, Viewport } from "next";
import "@fontsource/dancing-script/600.css";
import "@fontsource/dancing-script/700.css";
import "@fontsource/patrick-hand/400.css";
import "@fontsource/quicksand/500.css";
import "@fontsource/quicksand/700.css";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import "./globals.css";


const SITE = process.env.NEXT_PUBLIC_SITE_NAME || "Le carnet de recettes";

export const metadata: Metadata = {
  title: { default: SITE, template: `%s · ${SITE}` },
  description: "Mes recettes faites maison, et celles trouvées sur le web, Instagram et YouTube.",
  appleWebApp: { capable: true, title: SITE, statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#F3D9CB", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = await currentUser();

  return (
    <html lang="fr">
      <body>
        <header className="topbar">
          <Link href="/" className="brand">{SITE}</Link>
          <nav className="topnav">
            <Link href="/courses" className="btn btn-ghost" aria-label="Ma liste de courses">🛒 Courses</Link>
            {user ? (
              <>
                {isAdmin && <span className="admin-badge" title="Tu peux modifier toutes les recettes">Admin</span>}
                <Link href="/ajouter" className="btn btn-primary">+ Ajouter</Link>
                <form action="/auth/deconnexion" method="post">
                  <button className="btn btn-ghost" type="submit">Déconnexion</button>
                </form>
              </>
            ) : (
              <Link href="/connexion" className="btn btn-primary">Se connecter / Créer un compte</Link>
            )}
          </nav>
        </header>
        <main className="wrap">{children}</main>
        <footer className="foot">
          Fait maison avec ♥ · Photos du carnet : Unsplash
        </footer>
      </body>
    </html>
  );
}
