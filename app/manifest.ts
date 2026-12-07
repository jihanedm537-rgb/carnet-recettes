import type { MetadataRoute } from "next";

// Permet d'installer le site comme une app sur le téléphone ("Ajouter à l'écran d'accueil").
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: process.env.NEXT_PUBLIC_SITE_NAME || "Le carnet de recettes",
    short_name: "Recettes",
    description: "Mes recettes faites maison et celles trouvées sur le web.",
    start_url: "/",
    display: "standalone",
    background_color: "#FDF4EA",
    theme_color: "#F3D9CB",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
