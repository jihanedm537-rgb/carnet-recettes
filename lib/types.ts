export type Recipe = {
  id?: string;
  slug: string;
  title: string;
  section: string;
  tags: string[];
  times: { label: string; value: string }[];
  servings: string;
  level: number;
  ingredients: string[];
  steps: string[];
  tip: string;
  photo_url: string | null;
  source_url: string | null;
  video_url: string | null;
  created_by?: string | null;
  created_at?: string;
};

export const SECTIONS = [
  "Petit-déjeuner & brunch",
  "Salades & entrées",
  "Apéro & petits fours",
  "Plats du quotidien",
  "Plats du soir",
  "Recettes d'hiver",
  "Recettes du monde",
  "Healthy",
  "Douceurs",
  "Ajoutées",
];

export function slugify(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
