# Le carnet de recettes

Site + app (installable sur téléphone) de recettes, avec import depuis un lien web, YouTube, Instagram ou TikTok.

- **Next.js 15** (le site), **Supabase** (base de données, connexion par e-mail, photos), **Claude** (remplit les fiches à partir des liens).
- Les recettes sont visibles par tout le monde ; seules les personnes invitées peuvent en ajouter.
- 68 recettes du carnet incluses dans `data/recettes.json`, photos dans `public/photos/` (Unsplash).

## Démarrage rapide

1. Crée un projet sur https://supabase.com, colle `supabase/schema.sql` dans le SQL Editor et lance-le.
2. Copie `.env.example` en `.env.local` et remplis les clés.
3. `npm install` puis `npm run seed` (importe les 68 recettes).
4. `npm run dev` puis ouvre http://localhost:3000
5. Mise en ligne : importe le dossier sur GitHub puis sur https://vercel.com (voir le guide).

## Structure

```
app/                 pages (accueil, recette, ajouter, connexion) + API d'import
components/          recherche, formulaire, liste d'ingrédients à cocher
lib/extract.ts       lecture des liens (données structurées, YouTube) + Claude
lib/video.ts         lecteurs YouTube / Instagram / TikTok
supabase/schema.sql  tables, droits d'accès, espace photos
scripts/seed.mjs     import des recettes du carnet
```
