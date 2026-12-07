# Le carnet de recettes — notes pour Claude Code

Site + app installable (PWA) de recettes de Jihane. Interface et contenus **en français** (tutoiement).

## Stack
- Next.js 15 (App Router, TypeScript), React 19, CSS maison dans `app/globals.css` (pas de Tailwind).
- Supabase : tables `public.recipes` et `public.shopping_items` (liste de courses par membre), bucket `photos`, connexion par lien magique (inscriptions fermées : membres invités seulement). Schéma : `supabase/schema.sql`, données : `supabase/seed.sql`.
- Claude (SDK `@anthropic-ai/sdk`) dans `lib/extract.ts` : transforme un lien (site, YouTube, Instagram, TikTok) ou un texte collé en fiche recette JSON. Route : `app/api/import/route.ts` (réservée aux membres connectés) ; pour YouTube, les sous-titres sont lus et transmis à Claude.
- Liens TikTok / Instagram : `lib/social.ts` récupère légende + fichier vidéo par des accès publics gratuits et non officiels (oEmbed TikTok, tikwm, page embed Instagram), puis `ffmpeg-static` extrait 8 à 14 images envoyées à Claude (vision). Fragile : si un accès casse, l'utilisatrice peut coller la légende ou envoyer la vidéo.
- Envoi d'une vidéo (secours) : `lib/frames.ts` extrait 8 à 16 images dans le navigateur, `app/api/import-video/route.ts` les envoie à Claude (vision) et enregistre l'image choisie comme photo. Le son n'est pas analysé.
- Polices auto-hébergées via `@fontsource` (Dancing Script, Patrick Hand, Quicksand).

## Projet Supabase
- Réf. projet : `npjcmywvnnhfalvtaapj` → URL `https://npjcmywvnnhfalvtaapj.supabase.co`
- Clés dans `.env.local` (jamais commitées) — voir `.env.example`.

## Commandes
- `npm install`, `npm run dev` (http://localhost:3000), `npm run build` avant chaque commit important.

## Règles du projet
- Recettes halal / sans porc / sans alcool ; viandes notées « halal » dans les ingrédients.
- Style « carnet » : fond vichy, papier crème, titres manuscrits, polaroids, couleurs `--brick` / `--peach` / `--sage`.
- Accessibilité : cibles ≥ 44 px, vrais `<button>` / `<label>`, contraste suffisant.
- Ne jamais exposer `ANTHROPIC_API_KEY` ni la clé `service_role` côté client.
- Toute modification du schéma : l'ajouter à `supabase/schema.sql` (idempotent) et l'appliquer dans le SQL Editor de Supabase.

## Pages
`/` accueil (recherche + catégories) · `/recette/[slug]` fiche · `/ajouter` (import par lien, création, `?modifier=slug`) · `/courses` (liste de courses : Supabase si connecté, sinon localStorage — `lib/shopping.ts`) · `/connexion` · `/auth/callback` · `/auth/deconnexion`
