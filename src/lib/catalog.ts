// Accès au catalogue (src/data/catalog.json, généré par `npm run import-csv`).
// Un « produit » = une référence vendable ; une « fiche » = un groupe de déclinaisons (couleur, objectif, version)
// affiché sur une seule page produit.
import data from '../data/catalog.json';
import { CATEGORIES } from '../data/site';

export interface Variant { couleur?: string; objectif?: string; version?: string; hint?: string; }
export interface Product {
  ref: string;
  name: string;
  brand: string;
  /** Référence fabricant (ex. DS-2CD2047G2H-LIU). */
  model?: string;
  category: string;
  /** Prix de vente TTC en euros. */
  price: number;
  oldPrice?: number;
  /** null = stock inconnu (affiché « Disponible sur commande »). */
  stock?: number | null;
  short?: string;
  description?: string;
  specs?: Record<string, string>;
  /** URL d'image (fournisseur) ou chemin dans /public. */
  image?: string;
  /** Clé de la fiche qui regroupe les déclinaisons. */
  group?: string;
  variant?: Variant;
}
export interface Group {
  key: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  /** Déclinaisons triées : blanc avant noir, puis objectif, puis prix. */
  variants: Product[];
  /** Déclinaison affichée par défaut (la moins chère). */
  main: Product;
  minPrice: number;
  /** Options qui varient au sein de la fiche. */
  options: OptionKey[];
}
export type OptionKey = 'couleur' | 'objectif' | 'version';
export const OPTION_LABELS: Record<OptionKey, string> = { couleur: 'Couleur', objectif: 'Objectif', version: 'Version' };

export const IS_DEMO: boolean = data.demo;

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const validCats = new Set<string>(CATEGORIES.map((c) => c.slug));
export const PRODUCTS: Product[] = (data.products as Product[]).filter((p) => validCats.has(p.category) && p.price > 0);
const BY_REF = new Map(PRODUCTS.map((p) => [p.ref, p]));
export const findByRef = (ref: string) => BY_REF.get(ref);

// Nom de fiche : nom de la déclinaison principale sans la mention de couleur
const COLOR_WORDS = /[\s,(-]*\b(noire?|blanche?|black|white)\b\)?\.?/gi;
const LENS_WORDS = /[\s,(]*\b\d{1,2}(?:[.,]\d{1,2})?(?:\s?-\s?\d{1,2}(?:[.,]\d{1,2})?)?\s?mm\b\)?/gi;
const groupName = (p: Product, list: Product[]) => {
  let n = p.name;
  if (list.length > 1 && list.some((x) => x.variant?.couleur)) n = n.replace(COLOR_WORDS, '');
  if (list.length > 1 && new Set(list.map((x) => x.variant?.objectif ?? '')).size > 1) n = n.replace(LENS_WORDS, '');
  return n.replace(/\s+,/g, ',').replace(/[\s,;-]+$/, '').replace(/\s{2,}/g, ' ').trim();
};
const ORDER_COLOR = ['Blanc', 'Noir', 'Gris', 'Graphite', 'Huître', 'Ivoire', 'Brouillard', 'Olive', 'Sable'];
const lensValue = (o?: string) => (o ? parseFloat(o.replace(/^Double /, '').replace(',', '.')) : 0);

export const GROUPS: Group[] = (() => {
  const map = new Map<string, Product[]>();
  for (const p of PRODUCTS) { const k = p.group ?? p.ref; (map.get(k) ?? map.set(k, []).get(k)!).push(p); }
  const used = new Set<string>();
  return [...map].map(([key, list]) => {
    const variants = [...list].sort((a, b) =>
      ORDER_COLOR.indexOf(a.variant?.couleur ?? 'Blanc') - ORDER_COLOR.indexOf(b.variant?.couleur ?? 'Blanc')
      || lensValue(a.variant?.objectif) - lensValue(b.variant?.objectif)
      || (a.variant?.version ?? '').localeCompare(b.variant?.version ?? '') || a.price - b.price);
    const main = [...list].sort((a, b) => a.price - b.price)[0];
    const multi = list.length > 1;
    const name = groupName(main, list);
    let slug = `${slugify(name).slice(0, 70).replace(/-[^-]*$/, '')}-${slugify(multi ? key.split('|')[1] ?? main.ref : main.model ?? main.ref)}`.replace(/^-/, '');
    if (used.has(slug)) slug = `${slug}-${slugify(main.ref)}`;
    used.add(slug);
    const options = (['couleur', 'objectif', 'version'] as OptionKey[]).filter((k) => new Set(list.map((p) => p.variant?.[k] ?? '')).size > 1);
    return { key, slug, name, brand: main.brand, category: main.category, variants, main, minPrice: main.price, options };
  });
})();
const GROUP_OF = new Map(GROUPS.flatMap((g) => g.variants.map((p) => [p.ref, g] as const)));
export const groupOf = (p: Product) => GROUP_OF.get(p.ref)!;

export const groupUrl = (g: Group) => `/produit/${g.slug}`;
export const productUrl = (p: Product) => { const g = groupOf(p); return g.variants.length > 1 ? `${groupUrl(g)}?v=${encodeURIComponent(p.ref)}` : groupUrl(g); };

/** « Noir, 2,8 mm, IS2U/SL » : libellé d'une déclinaison (pour le panier, Stripe…). */
export const variantLabel = (p: Product) => {
  const v = p.variant; if (!v || groupOf(p).variants.length < 2) return '';
  return [v.couleur, v.objectif, v.version].filter(Boolean).join(', ');
};
export const fullName = (p: Product) => { const l = variantLabel(p); return l ? `${groupOf(p).name} — ${l}` : p.name; };

/** Résumé des options d'une fiche : « 2 couleurs · 3 objectifs ». */
export function optionSummary(g: Group): string {
  const parts: string[] = [];
  for (const k of g.options) {
    const n = new Set(g.variants.map((p) => p.variant?.[k] ?? '')).size;
    parts.push(`${n} ${k === 'couleur' ? 'couleurs' : k === 'objectif' ? 'objectifs' : 'versions'}`);
  }
  return parts.join(' · ');
}

export const groupsByCategory = (slug: string) => GROUPS.filter((g) => g.category === slug);
/** Compatibilité : nombre de fiches d'une catégorie. */
export const byCategory = groupsByCategory;
export const brandsOf = (list: { brand: string }[]) => [...new Set(list.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));

export const fmtPrice = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
export const fmtHT = (n: number) => fmtPrice(Math.round((n / 1.2) * 100) / 100);
export const discount = (p: Product) => (p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);

/** Version légère d'une fiche pour les listes chargées côté navigateur. */
export const toItem = (g: Group) => {
  const p = g.main;
  const multi = g.variants.length > 1;
  return {
    ref: p.ref, name: g.name, brand: g.brand, model: p.model, price: g.minPrice, oldPrice: p.oldPrice,
    short: p.short && p.short !== p.name ? p.short.slice(0, 110) : undefined,
    image: p.image ?? g.variants.find((x) => x.image)?.image, url: groupUrl(g), stock: p.stock ?? null,
    ...(multi && { from: g.variants.some((x) => x.price !== g.minPrice), opts: optionSummary(g), models: g.variants.map((x) => x.model).join(' ') }),
  };
};

// --- Caractéristiques déduites du texte (filtres de catégorie) ---------------------------
const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function facetsOf(g: Group): { res?: number; forme?: string; techno?: string } {
  const t = n(`${g.name} ${g.main.description ?? ''} ${g.main.model ?? ''}`);
  const out: { res?: number; forme?: string; techno?: string } = {};
  if (g.category === 'cameras' || g.category === 'interphones' || g.category === 'kits') {
    const m = t.match(/\b(\d{1,2}(?:[.,]\d)?)\s?(?:mp|mpx|megapixels?|mega pixels?)\b/);
    if (m) out.res = parseFloat(m[1].replace(',', '.'));
    else if (/\b4k\b/.test(t)) out.res = 8; else if (/\b3k\b/.test(t)) out.res = 5;
  }
  if (g.category === 'cameras') {
    out.forme = /\b(ptz|speed ?dome|dome rapide|motorisee? pan)/.test(t) ? 'PTZ'
      : /fisheye|fish-eye|360/.test(t) ? 'Fisheye'
      : /\b(turret|tourelle|eyeball)\b/.test(t) ? 'Tourelle'
      : /\b(bullet|tube|tubulaire)\b/.test(t) ? 'Bullet'
      : /\b(dome|dôme)\b/.test(t) ? 'Dôme'
      : /\b(cube|interieure? wi-?fi|pan[- ]?tilt)\b/.test(t) ? 'Intérieure' : undefined;
    out.techno = /\b(hdcvi|hdtvi|hd-?tvi|hd-?cvi|turbo hd|analogique|ahd|poc)\b/.test(t) ? 'Analogique HD'
      : /\b(4g|lte)\b/.test(t) ? '4G' : /\bwi-?fi\b/.test(t) ? 'Wi-Fi' : 'IP (PoE)';
  }
  if (g.category === 'enregistreurs') {
    out.forme = /\b(disque|hdd|purple|skyhawk)\b/.test(t) ? 'Disque dur' : /\b(xvr|dvr)\b/.test(t) ? 'XVR / DVR (analogique)' : /\bnvr\b/.test(t) ? 'NVR (IP)' : undefined;
    const c = t.match(/\b(\d{1,2})\s?(?:canaux|ch|voies|channels?)\b/); if (c) out.res = +c[1];
  }
  return out;
}
