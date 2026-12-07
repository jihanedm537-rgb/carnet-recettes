// Transforme les lignes d'ingrédients des recettes en liste de courses :
// sépare les lignes multiples, additionne les quantités d'un même ingrédient
// et range chaque article par rayon.

export type Part = { qty: number | null; unit: string; name: string; key: string; source: string };

export type Line = {
  key: string;
  name: string;
  amounts: string; // « 470 g + 2 »
  aisle: string;
  ids: string[];
  checked: boolean;
};

const UNITS: [RegExp, string, string][] = [
  // [motif, unité au singulier, unité au pluriel]
  [/^c\.?\s*à\s*s\.?/i, "c. à s.", "c. à s."],
  [/^c\.?\s*à\s*c\.?/i, "c. à c.", "c. à c."],
  [/^kg\b/i, "kg", "kg"],
  [/^g\b/i, "g", "g"],
  [/^cl\b/i, "cl", "cl"],
  [/^ml\b/i, "ml", "ml"],
  [/^l\b/i, "l", "l"],
  [/^sachets?\b/i, "sachet", "sachets"],
  [/^pots?\b/i, "pot", "pots"],
  [/^bottes?\b/i, "botte", "bottes"],
  [/^gousses?\b/i, "gousse", "gousses"],
  [/^poignées?\b/i, "poignée", "poignées"],
  [/^boîtes?\b/i, "boîte", "boîtes"],
  [/^tranches?\b/i, "tranche", "tranches"],
  [/^pincées?\b/i, "pincée", "pincées"],
  [/^bouquets?\b/i, "bouquet", "bouquets"],
  [/^branches?\b/i, "branche", "branches"],
  [/^morceaux?\b/i, "morceau", "morceaux"],
  [/^barquettes?\b/i, "barquette", "barquettes"],
  [/^bâtons?\b/i, "bâton", "bâtons"],
  [/^verres?\b/i, "verre", "verres"],
  [/^pavés?\b/i, "pavé", "pavés"],
  [/^filets?\b/i, "filet", "filets"],
  [/^steaks?\b/i, "steak", "steaks"],
];

const AISLES: [string, string[]][] = [
  ["Fruits & légumes", ["oignon", "ail", "echalote", "tomate", "poivron", "courgette", "carotte", "pomme de terre", "patate", "potiron", "butternut", "poireau", "epinard", "brocoli", "chou", "concombre", "avocat", "citron", "banane", "pomme", "mangue", "fraise", "fruit", "kiwi", "grenade", "salade", "laitue", "romaine", "champignon", "haricot vert", "pois gourmand", "navet", "celeri", "persil", "coriandre", "menthe", "basilic", "aneth", "ciboulette", "herbe", "gingembre", "pousse", "oignon nouveau", "chataigne", "myrtille", "framboise", "peche"]],
  ["Viandes & poissons", ["poulet", "boeuf", "agneau", "dinde", "viande", "saumon", "thon", "cabillaud", "crevette", "poisson", "kefta", "hache"]],
  ["Crèmerie & œufs", ["oeuf", "lait", "beurre", "creme", "yaourt", "fromage", "feta", "parmesan", "mozzarella", "mascarpone", "emmental", "ricotta", "tofu", "chantilly"]],
  ["Épices & condiments", ["sel", "poivre", "cumin", "paprika", "curcuma", "cannelle", "muscade", "curry", "ras el-hanout", "garam masala", "safran", "origan", "thym", "romarin", "laurier", "piment", "harissa", "sauce soja", "moutarde", "vinaigre", "gingembre moulu", "epice", "herbes de provence", "vanille", "fleur d'oranger", "mayonnaise"]],
  ["Épicerie", ["farine", "sucre", "levure", "semoule", "riz", "pate", "nouille", "spaghetti", "lasagne", "quinoa", "boulgour", "frik", "lentille", "pois chiche", "haricot", "mais", "flocon", "avoine", "chocolat", "cacao", "miel", "sirop", "huile", "bouillon", "tomates concassees", "concentre", "coulis", "lait de coco", "noix", "amande", "cajou", "cacahuete", "pignon", "graine", "sesame", "chia", "datte", "raisin sec", "cranberr", "olive", "tahini", "biscuit", "cafe", "the", "pain", "galette", "tortilla", "agar", "maizena", "vermicelle", "pate brisee", "eau de fleur", "granola"]],
  ["Surgelés", ["surgele", "petit poi", "edamame"]],
];

export function norm(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/œ/g, "oe")
    .toLowerCase()
    .trim();
}

function singular(words: string) {
  return words
    .split(" ")
    .map((w) => (w.length > 3 && /[sx]$/.test(w) && !/(ss|is|us|ras|riz|noix)$/.test(w) ? w.slice(0, -1) : w))
    .join(" ");
}

function num(s: string): number {
  if (s.includes("/")) {
    const [a, b] = s.split("/").map(Number);
    return b ? a / b : a;
  }
  return Number(s.replace(",", "."));
}

// « Béchamel : 50 g de beurre, 50 g de farine » → ["50 g de beurre", "50 g de farine"]
export function splitLine(line: string): string[] {
  return line
    .replace(/^[^:]{2,30}:\s*/, "")
    .replace(/\([^)]*\)/g, "")
    .split(/,\s+|\s\+\s/)
    .map((s) =>
      s
        .replace(/\bpour (servir|saupoudrer|enrober|le façonnage)\b.*$/i, "")
        .replace(/\s{2,}/g, " ")
        .trim()
    )
    .filter((s) => s.length > 1 && !/^(eau|eau tiède|eau froide)$/i.test(s));
}

export function parse(piece: string): Part {
  let rest = piece.trim();
  let qty: number | null = null;
  const m = rest.match(/^(\d+(?:[.,]\d+)?(?:\/\d+)?|½|¼)(?:\s*(?:à|-)\s*\d+(?:[.,]\d+)?)?\s*/);
  if (m) {
    qty = m[1] === "½" ? 0.5 : m[1] === "¼" ? 0.25 : num(m[1]);
    rest = rest.slice(m[0].length);
  }
  let unit = "";
  if (qty !== null) {
    for (const [re, sing] of UNITS) {
      const u = rest.match(re);
      if (u) {
        unit = sing;
        rest = rest.slice(u[0].length).trim();
        break;
      }
    }
  }
  rest = rest.replace(/^(de |d'|d’|des |du )/i, "").trim();
  // « beurre fondu », « beurre mou » → « beurre » (même article au magasin)
  rest = rest.replace(/\s+(fondu|mou|froid|ramolli|frais|fraîches?|tiède|bien mûres?|très mûres?|mûres?|râpée?s?|émincée?s?|en dés)$/i, "").trim();
  const name = rest.charAt(0).toUpperCase() + rest.slice(1);
  return { qty, unit, name, key: singular(norm(rest)), source: piece };
}

function unitLabel(unit: string, qty: number) {
  const u = UNITS.find(([, s]) => s === unit);
  return u ? (qty > 1 ? u[2] : u[1]) : unit;
}

function fmt(n: number) {
  const r = Math.round(n * 100) / 100;
  if (r === 0.5) return "½";
  if (r === 0.25) return "¼";
  return String(r).replace(".", ",");
}

export function aisleOf(key: string) {
  // l'ordre compte : « lait de coco » doit aller en épicerie, pas en crèmerie
  if (/lait de coco|tomates? concassee|coulis|concentre|pate brisee/.test(key)) return "Épicerie";
  if (/sauce soja|gingembre moulu/.test(key)) return "Épices & condiments";
  for (const [aisle, words] of AISLES) {
    if (words.some((w) => new RegExp(`(^|\\W)${w}`).test(key))) return aisle;
  }
  return "Divers";
}

export const AISLE_ORDER = ["Fruits & légumes", "Viandes & poissons", "Crèmerie & œufs", "Épicerie", "Épices & condiments", "Surgelés", "Divers"];

// items : les lignes enregistrées (texte brut + id + coché)
export function buildList(items: { id: string; text: string; checked: boolean }[]): Line[] {
  const map = new Map<string, { name: string; sums: Map<string, number>; noQty: boolean; ids: Set<string>; checked: boolean[] }>();
  for (const it of items) {
    for (const piece of splitLine(it.text)) {
      const p = parse(piece);
      if (!p.key || (/^eau\b/.test(p.key) && !/^eau de/.test(p.key))) continue;
      if (!map.has(p.key)) map.set(p.key, { name: p.name, sums: new Map(), noQty: false, ids: new Set(), checked: [] });
      const e = map.get(p.key)!;
      if (p.qty === null) e.noQty = true;
      else e.sums.set(p.unit, (e.sums.get(p.unit) || 0) + p.qty);
      if (!e.ids.has(it.id)) {
        e.ids.add(it.id);
        e.checked.push(it.checked);
      }
    }
  }
  const lines: Line[] = [];
  for (const [key, e] of map) {
    const amounts = [...e.sums].map(([u, q]) => (u ? `${fmt(q)} ${unitLabel(u, q)}` : fmt(q))).join(" + ");
    lines.push({ key, name: e.name, amounts, aisle: aisleOf(key), ids: [...e.ids], checked: e.checked.every(Boolean) });
  }
  return lines.sort((a, b) => AISLE_ORDER.indexOf(a.aisle) - AISLE_ORDER.indexOf(b.aisle) || a.key.localeCompare(b.key));
}
