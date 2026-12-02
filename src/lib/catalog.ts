// Accès au catalogue (src/data/catalog.json, généré par `npm run import-csv`).
// Un « produit » = une référence vendable ; une « fiche » = un groupe de déclinaisons (couleur, objectif, version)
// affiché sur une seule page produit.
import data from '../data/catalog.json';
import { CATEGORIES } from '../data/site';
import { specsOf } from './specs';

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
  /** Titre en clair (type + caractéristiques), sinon la désignation fabricant. */
  title: string;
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
    return { key, slug, name, title: name, brand: main.brand, category: main.category, variants, main, minPrice: main.price, options } as Group;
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
export const fullName = (p: Product) => { const g = groupOf(p); const l = variantLabel(p); return l ? `${g.title} — ${l}` : g.title; };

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
    ref: p.ref, name: g.title, brand: g.brand, model: p.model, price: g.minPrice, oldPrice: p.oldPrice,
    short: p.short && p.short !== p.name ? p.short.slice(0, 110) : undefined,
    image: p.image ?? g.variants.find((x) => x.image)?.image, url: groupUrl(g), stock: p.stock ?? null,
    ...(multi && { from: g.variants.some((x) => x.price !== g.minPrice), opts: optionSummary(g), models: g.variants.map((x) => x.model).join(' ') }),
    designation: g.name,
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
      : /fisheye|fish-eye|\b360 ?°|panoramique 360/.test(t) ? 'Fisheye'
      : /\b(turret|tourelle|eyeball)\b/.test(t) ? 'Tourelle'
      : /\b(bullet|tube|tubulaire)\b/.test(t) ? 'Bullet'
      : /\b(dome|dôme)\b/.test(t) ? 'Dôme'
      : /\b(cube|interieure? wi-?fi|pan[- ]?tilt)\b/.test(t) ? 'Intérieure' : undefined;
    out.techno = /\b(hdcvi|hdtvi|hd-?tvi|hd-?cvi|turbo hd|analogique|ahd|poc)\b/.test(t) ? 'Analogique HD'
      : /\b(4g|lte)\b/.test(t) ? '4G' : /\bwi-?fi\b/.test(t) ? 'Wi-Fi' : 'IP (PoE)';
  }
  if (g.category === 'enregistreurs') {
    out.forme = /\b(xvr|dvr|penta-?brid|video recorder)\b/.test(t) ? 'XVR / DVR (analogique)' : /\bnvr\b/.test(t) ? 'NVR (IP)' : /\b(disque|hdd|purple|skyhawk|drive)\b/.test(t) ? 'Disque dur' : undefined;
    const c = t.match(/\b(\d{1,2})\s?(?:canaux|ch|voies|channels?)\b/); if (c) out.res = +c[1];
  }
  return out;
}

// --- Titre en clair pour les non-spécialistes ---------------------------------------------
// Construit à partir du type de produit et des caractéristiques lues dans la description ;
// si le type n'est pas reconnu, on garde la désignation du fabricant.
const FORME_TITRE: Record<string, string> = { Bullet: 'bullet', 'Dôme': 'dôme', Tourelle: 'tourelle', PTZ: 'motorisée PTZ', Fisheye: 'fisheye 360°', 'Intérieure': 'intérieure' };
const ALARM_TYPES: [RegExp, string][] = [
  [/\bkit\b/, 'Kit alarme'], [/\b(hub|centrale|control panel|panneau de controle)\b/, 'Centrale d’alarme'], [/clavier|keypad/, 'Clavier d’alarme'],
  [/telecommande|spacecontrol|keyfob|remote/, 'Télécommande'], [/sirene|siren/, 'Sirène'], [/fumee|smoke|fireprotect|chaleur/, 'Détecteur de fumée'],
  [/fuite|leak|inondation/, 'Détecteur de fuite d’eau'], [/bris de (vitre|glace)|glassprotect|glass break/, 'Détecteur de bris de vitre'],
  [/contact|ouverture|doorprotect|door contact|magnetique/, 'Détecteur d’ouverture'], [/motioncam/, 'Détecteur de mouvement avec photo'],
  [/rideau|curtain/, 'Détecteur rideau'], [/mouvement|motion|\bpir\b|\birp\b|infrarouge passif/, 'Détecteur de mouvement'],
  [/bouton (panique|d.urgence)|panic|\bbutton\b/, 'Bouton d’urgence'], [/repeteur|rex\b|range extender/, 'Répéteur radio'],
  [/transmetteur|multitransmitter|module/, 'Module d’extension'],
];
const tn = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function titleOf(g: Group): string | undefined {
  const p = g.main, t = tn(`${g.name} ${p.description ?? ''}`), f = facetsOf(g);
  const s = Object.fromEntries(specsOf(p).map((x) => [x.key, x.value]));
  const res = f.res ? ` ${String(f.res).replace('.', ',')} MP` : '';
  if (g.category === 'cameras' && /camera|dome|bullet|turret|tourelle|ptz/.test(t) && !/support|boitier|adaptateur/.test(tn(g.name))) {
    const plus = s.dissuasion ? 'dissuasion lumière et son' : /couleur/.test(s.nuit ?? '') && !/infrarouge/.test(s.nuit ?? '') ? 'vision de nuit couleur'
      : /lumiere blanche/.test(tn(s.nuit ?? '')) ? 'vision de nuit hybride' : /motorise/.test(tn(s.objectif ?? '')) ? 'zoom motorisé'
      : f.techno === '4G' ? '4G autonome' : f.techno === 'Wi-Fi' ? 'Wi-Fi' : '';
    const kind = f.techno === 'Analogique HD' ? ' analogique HD' : '';
    return `Caméra ${f.forme ? `${FORME_TITRE[f.forme]} ` : ''}${g.brand}${res}${kind}${plus ? ` – ${plus}` : ''}`;
  }
  if (g.category === 'enregistreurs') {
    if (f.forme === 'Disque dur') return s.capacite ? `Disque dur vidéosurveillance ${g.brand} ${s.capacite}` : undefined;
    const voies = s.voies?.match(/\d+/)?.[0];
    if (!voies) return undefined;
    if (f.forme === 'NVR (IP)') return `Enregistreur ${g.brand} ${voies} caméras IP${s.poeports ? ' avec PoE intégré' : ''}`;
    if (f.forme === 'XVR / DVR (analogique)') return `Enregistreur ${g.brand} ${voies} caméras analogiques HD`;
    return undefined;
  }
  if (g.category === 'alarmes') {
    // Le nom du produit d'abord (plus fiable), la description ensuite
    const nm = tn(`${g.name} ${p.model ?? ''}`);
    const first = /^(back-?up )?(batterie|battery)|batterie de secours|internal battery/.test(nm) ? 'Batterie de secours'
      : /\b(pass|tag)\b|carte d.acces|\bbadges?\b/.test(nm) && !/clavier|keypad/.test(nm.split(',')[0]) ? 'Badge d’accès' : undefined;
    const type = first ?? ALARM_TYPES.find(([re]) => re.test(nm))?.[1] ?? ALARM_TYPES.find(([re]) => re.test(t))?.[1];
    if (!type) return undefined;
    // Nom commercial du modèle (Ajax : MotionProtect Plus, Hub 2…) quand il est lisible
    const line = g.brand === 'Ajax' ? (p.model ?? '').replace(/\(.*?\)|\b(black|white|noir|blanc)\b|-[bw]\b|^ajax\s+|\bbatch of\b/gi, '').replace(/[\s-]+$/, '').replace(/\s+/g, ' ').trim() : '';
    const radio = /batterie|badge/i.test(type) ? '' : /sans fil/.test(tn(s.radio ?? '')) ? ' sans fil' : /filaire/.test(tn(s.radio ?? '')) ? ' filaire' : '';
    const where = /exterieur|outdoor|externe/.test(t) && /sirene|detecteur|mouvement|motion/.test(tn(type)) ? ' extérieur' : '';
    return cap(`${type}${radio}${where} ${g.brand}${line && line.length < 40 ? ` ${line}` : ''}`);
  }
  if (g.category === 'reseau' && /switch|commutateur/.test(t)) {
    const ports = s.ports?.match(/\d+/)?.[0];
    return ports ? `Switch ${s.budget || /poe/.test(t) ? 'PoE ' : ''}${ports} ports ${g.brand}${/gigabit|1000/.test(t) ? ' Gigabit' : ''}` : undefined;
  }
  if (g.category === 'controle-acces') {
    if (/ventouse|bandeau|cpreg|\bdan\b/.test(t)) return `Ventouse électromagnétique ${/bandeau|cpreg/.test(t) ? 'en bandeau ' : ''}${g.brand}${s.force ? ` ${s.force}` : ''}`;
    if (/gache/.test(t)) return `Gâche électrique ${g.brand}`;
    if (/bouton (poussoir|de sortie)/.test(t)) return `Bouton de sortie ${g.brand}`;
    if (/lecteur|reader/.test(t)) return `Lecteur de badge ${g.brand}${/clavier|keypad/.test(t) ? ' avec clavier' : ''}`;
  }
  if (g.category === 'accessoires') {
    if (/alimentation|psu|power supply/.test(t) && s.tension) return `Alimentation ${s.tension} ${g.brand}`;
    if (/moniteur|ecran|monitor/.test(t)) { const inch = t.match(/(\d{2}(?:[.,]\d)?)\s?(?:pouces|inch|")/); return inch ? `Écran ${inch[1].replace('.', ',')}" ${g.brand}` : undefined; }
  }
  return undefined;
}


for (const g of GROUPS) g.title = titleOf(g) ?? g.name;
