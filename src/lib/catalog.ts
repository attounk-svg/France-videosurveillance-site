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
  /** Photo reprise d'un modèle similaire (version blanche sans photo en blanc). */
  photoSimilaire?: boolean;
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
    ref: p.ref, name: g.title, brand: g.brand, model: multi ? (() => { const ms = g.variants.map((v) => v.model ?? ''); let pre = ms[0]; for (const m of ms) while (!m.startsWith(pre)) pre = pre.slice(0, -1); return pre.replace(/[-(/\s]+$/, '') || p.model; })() : p.model, price: g.minPrice, oldPrice: p.oldPrice,
    short: p.short && p.short !== p.name ? p.short.slice(0, 110) : undefined,
    image: p.image ?? g.variants.find((x) => x.image)?.image, url: groupUrl(g), stock: p.stock ?? null,
    ...(multi && { from: g.variants.some((x) => x.price !== g.minPrice), opts: optionSummary(g), models: g.variants.map((x) => x.model).join(' ') }),
    designation: g.name, kb: keypadBadge(g), serie: g.category === 'cameras' ? seriesOf(g)?.label : undefined, gamme: g.category === 'cameras' ? seriesOf(g)?.gamme : undefined,
  };
};

// --- Caractéristiques déduites du texte (filtres de catégorie) ---------------------------
const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export interface Facets { res?: number; forme?: string; techno?: string; type?: string; kit?: string; badge?: string; gamme?: string; serie?: string; zoom?: string; poe?: string }
/** Type de produit par catégorie (choix rapide en tête de liste) : on lit le nom d'abord, puis la description. */
const TYPES: Record<string, [RegExp, string][]> = {
  alarmes: [
    [/^(?:[a-z0-9 ]{0,12})?(bracket|support|batterie|battery|back-?up|psu|alimentation|antenne|antenna|ext antenna|plaque|boitier|case|cadre|smartbracket|casing)\b|^(?:ajax )?(12-24v|12v|6v|220v)\b/, 'Accessoires d’alarme'],
    [/^(?:ajax |airshield )?(carte|cartes|badge|badges|pass|tag|batch of|cles? de mifare|mifare card|desfire card|lot de \d+ (badges|cartes))\b|^(?:dahua )?(ic-sm|mw-desfire)|^ds-k7m/, 'Claviers et badges'], [/\bkit\b/, 'Kits alarme'], [/\b(hub|centrale|control panel|panneau de controle)\b|^ax pro avec|^ds-pwa\d/, 'Centrales'],
    [/motioncam|camera irp|pir-?cam/, 'Détecteurs avec photo'], [/mouvement|motion|\bpir\b|\birp\b|infrarouge passif|double technologie|rideau|curtain|barriere/, 'Détecteurs de mouvement'],
    [/contact|ouverture|doorprotect|magnetique|magnet\b/, 'Détecteurs d’ouverture'],
    [/fumee|smoke|fireprotect|chaleur|incendie|\bco\b|monoxyde|fuite|leak|inondation|bris de (vitre|glace)|glassprotect|choc|vibration|shock|temperature/, 'Capteurs (fumée, eau, chocs…)'],
    [/clavier|keypad|\bpass\b|\btag\b|badge/, 'Claviers et badges'], [/sirene|siren/, 'Sirènes'],
    [/telecommande|spacecontrol|keyfob|porte-?cles|remote|bouton (panique|d.urgence)|panic|\bbutton\b/, 'Télécommandes et boutons'],
    [/repeteur|\brex\b|range extender|transmetteur|module|multitransmitter|relais|relay|socket|prise|wallswitch|lightswitch/, 'Répéteurs, modules, domotique'],
  ],
  incendie: [
    [/centrale|panneau|control panel|\bhub\b|tableau/, 'Centrales incendie'], [/fumee|smoke|optique/, 'Détecteurs de fumée'],
    [/chaleur|heat|thermo|monoxyde|\bco\b|gaz/, 'Détecteurs de chaleur, CO, gaz'], [/declencheur|call ?point|\bdm\b|bris de glace/, 'Déclencheurs manuels'],
    [/sirene|sounder|flash|beacon|evacuation|diffuseur/, 'Sirènes et flashs'], [/alimentation|\bpsu\b|batterie|battery/, 'Alimentations EN 54'],
    [/socle|base|support|capot|\bcle\b|test|cabletrunk|goulotte/, 'Accessoires incendie'],
  ],
  'controle-acces': [
    [/^(?:ajax )?(carte|cartes|badge|badges|pass|tag|batch of|cles? de mifare|lot de \d+ (badges|cartes))\b|^(?:dahua )?(ic-sm|mw-desfire)|^ds-k7m/, 'Badges et télécommandes'], [/\bkit\b/, 'Kits'], [/controleur|centrale|unite de controle|control panel|access controller/, 'Centrales et contrôleurs'],
    [/ventouse|electro-?aimant|cpreg|bandeau|\bef\d{3}/, 'Ventouses'], [/gache|roureg/, 'Gâches électriques'],
    [/bris de glace|\bdm\b|declencheur manuel|stopper|boitier vert|call ?point/, 'DM (bris de glace)'],
    [/bouton|poussoir|sortie|exit/, 'Boutons poussoirs'], [/lecteur|reader|clavier|keypad|biometr|empreinte|reconnaissance faciale|terminal/, 'Lecteurs et claviers'],
    [/badge|carte|tag|\bpass\b|telecommande/, 'Badges et télécommandes'], [/ferme-?porte|doorcloser/, 'Ferme-portes'],
    [/alimentation|psu|power/, 'Alimentations'],
  ],
  interphones: [
    [/moniteur|monitor|ecran|indoor|interieur|vth|ds-kh/, 'Moniteurs intérieurs'], [/sonnette|doorbell/, 'Sonnettes vidéo'],
    [/platine|poste exterieur|station de porte|door station|portier|vto|ds-kv|ds-kd|module (principal|camera)|unite principale/, 'Platines de rue (portiers)'],
    [/combine|audio|parlophone/, 'Interphones audio'],
  ],
  cablage: [
    [/coax|bnc|rg59|rg6|kx6|idef/, 'Câble coaxial et BNC'], [/patch|cordon|jarretiere/, 'Cordons (patch)'],
    [/connecteur|rj45|rj11|keystone|sertir|embout/, 'Connecteurs'], [/alarme|syt|incendie|signal/, 'Câble alarme'],
    [/hdmi|vga|usb|deport|convertisseur|kvm/, 'Vidéo (HDMI, déport)'], [/cat ?\d|utp|ftp|reseau|ethernet/, 'Câble réseau (RJ45)'],
  ],
  reseau: [
    [/switch|commutateur/, 'Switchs'], [/routeur|router|4g|lte/, 'Routeurs 4G'], [/point d.acces|access point|wi-?fi|pont|bridge/, 'Wi-Fi et ponts'],
    [/baie|rack|coffret/, 'Baies et coffrets'], [/injecteur|poe/, 'Injecteurs PoE'], [/convertisseur|media|sfp|fibre/, 'Fibre et convertisseurs'],
  ],
  accessoires: [
    [/derivation|jonction|junction|boitier de (connexion|montage)/, 'Boîtiers de dérivation'], [/support|bracket|mount|adaptateur|poteau|plafond|tube d.extension|fixation/, 'Supports de caméra'],
    [/moniteur|monitor|ecran|display/, 'Écrans'], [/alimentation|psu|power supply|chargeur/, 'Alimentations'], [/batterie|battery|pile/, 'Batteries et piles'],
    [/carte (micro)?sd|microsd/, 'Cartes mémoire'], [/panneau|signaletique|autocollant/, 'Signalétique'], [/onduleur|ups|parafoudre|foudre/, 'Protection électrique'],
  ],
};
const memo = new Map<string, Facets>();
/** Gamme des caméras : Light Series (entrée de gamme) ou Pro Series, avec le nom propre à chaque marque. */
export function seriesOf(g: Group): { gamme: 'Light Series' | 'Pro Series'; label: string } | undefined {
  const t = n(`${g.name} ${g.main.description ?? ''} ${g.variants.map((v) => v.model).join(' ')}`);
  if (g.brand === 'Hikvision') return /\bds-2c[de]1|value series|hiwatch/.test(t) ? { gamme: 'Light Series', label: 'Value Series' }
    : { gamme: 'Pro Series', label: /colorvu/.test(t) ? 'Pro Series ColorVu' : /acusense/.test(t) ? 'Pro Series AcuSense' : 'Pro Series' };
  if (g.brand === 'Dahua') return /lite series|\blite\b|\b(?:dhi?-)?(ipc|hac)-h[a-z]*w1\d/.test(t) ? { gamme: 'Light Series', label: 'Lite Series' }
    : { gamme: 'Pro Series', label: /wizmind/.test(t) ? 'WizMind' : /\b(ipc|hac)-h[a-z]*w3\d|3 series/.test(t) ? 'WizSense 3 Series' : /\b(ipc|hac)-h[a-z]*w2\d|2 ?series/.test(t) ? 'WizSense 2 Series' : 'Pro Series' };
  if (g.brand === 'Ajax') return /superior/.test(t) ? { gamme: 'Pro Series', label: 'Superior' } : { gamme: 'Light Series', label: 'Gamme standard' };
  return undefined;
}
// Claviers : compatibles badge si la description le dit, ou si un badge du catalogue cite la référence du clavier
const BADGE_TEXT = () => (BADGE_TEXT_CACHE ??= PRODUCTS.filter((p) => /^(carte|cartes|badge|badges|tag|pass|cles? de mifare)|\b(card|carte de proximite)\b/.test(n(`${p.name} ${p.model ?? ''}`).slice(0, 60))).map((p) => n(`${p.name} ${p.description ?? ''} ${p.model ?? ''}`)).join(' | '));
let BADGE_TEXT_CACHE: string | undefined;
export function keypadBadge(g: Group): 'Compatible badge' | 'Code uniquement' | undefined {
  if (!['alarmes', 'controle-acces'].includes(g.category)) return undefined;
  const nm = n(`${g.name} ${g.main.model ?? ''}`);
  if (!/clavier|keypad|riscontrol/.test(nm) || /^(carte|cartes|badges?|tag|pass|ajax batch|batch of)/.test(n(g.name)) || /^(?:[a-z0-9 ]{0,12})?(spare battery|batterie|battery case|support|bracket|boitier de piles)/.test(n(g.name)) || /battery case|kit cr123/.test(n(g.main.model ?? ''))) return undefined;
  const t = n(`${g.name} ${g.main.description ?? ''} ${g.main.model ?? ''}`);
  if (/badge|rfid|\bpass\b|\btag\b|lecteur|proximit|mifare|\bcartes?\b|\bcard\b|keypad (plus|touch|outdoor)|nfc/.test(t)) return 'Compatible badge';
  const ref = n(g.main.model ?? '').replace(/^dhi?-/, '').match(/^[a-z]{2,4}\d{2,4}[a-z]?/)?.[0];
  if (ref && ref.length >= 5 && BADGE_TEXT().includes(ref)) return 'Compatible badge';
  return 'Code uniquement';
}
export function facetsOf(g: Group): Facets {
  const hit = memo.get(g.key); if (hit) return hit;
  const t = n(`${g.name} ${g.main.description ?? ''} ${g.main.model ?? ''}`);
  const nm = n(`${g.name} ${g.main.model ?? ''}`);
  const out: Facets = {};
  memo.set(g.key, out);
  const rules = TYPES[g.category];
  if (rules) out.type = (rules.find(([re]) => re.test(nm)) ?? rules.find(([re]) => re.test(t)))?.[1] ?? 'Autres';
  const kb = keypadBadge(g);
  if (kb) out.badge = kb;
  if (g.category === 'interphones') {
    out.techno = /\b(2 ?fils|2-?wire|deux fils|analogique|4 ?fils)\b/.test(t) ? 'Analogique (2 fils)' : /\b(ip|poe|sip|reseau|wi-?fi|rj45)\b/.test(t) ? 'IP' : undefined;
    out.kit = /\bkit\b/.test(nm) || /\bkit\b/.test(t.slice(0, 80)) ? 'Kit complet' : 'À l’unité';
  }
  if (g.category === 'cameras' || g.category === 'interphones' || g.category === 'kits') {
    const m = t.match(/\b(\d{1,2}(?:[.,]\d)?)\s?(?:mp|mpx|megapixels?|mega pixels?)\b/);
    if (m) out.res = parseFloat(m[1].replace(',', '.'));
    else if (/\b4k\b/.test(t)) out.res = 8; else if (/\b3k\b/.test(t)) out.res = 5;
  }
  if (g.category === 'cameras') {
    const sr = seriesOf(g); if (sr) { out.gamme = sr.gamme; out.serie = sr.label; }
    out.forme = /\b(ptz|speed ?dome|dome rapide|motorisee? pan)/.test(t) ? 'PTZ'
      : /fisheye|fish-eye|\b360 ?°|panoramique 360/.test(t) ? 'Fisheye'
      : /\b(turret|tourelle|eyeball|turretcam)\b/.test(t) ? 'Tourelle'
      : /\b(bullet|tube|tubulaire|bulletcam)\b/.test(t) ? 'Bullet'
      : /\b(dome|dôme|domecam)\b/.test(t) ? 'Dôme'
      : /\b(cube|interieure? wi-?fi|pan[- ]?tilt)\b/.test(t) ? 'Intérieure' : undefined;
    out.techno = /\b(hdcvi|hdtvi|hd-?tvi|hd-?cvi|turbo hd|analogique|ahd|poc)\b/.test(t) ? 'Analogique HD'
      : /\b(4g|lte)\b/.test(t) ? '4G' : /\bwi-?fi\b/.test(t) ? 'Wi-Fi' : 'IP';
    // Objectif : les zooms sont des fiches à part (variantes.mjs ajoute « |zoom » au groupe)
    out.zoom = g.key.includes('|zoom') || out.forme === 'PTZ' ? 'Zoom motorisé' : 'Objectif fixe';
    // PoE : caméras IP filaires (alimentées par le câble réseau) ; analogiques, Wi-Fi et 4G : non PoE
    out.poe = /\bpoe\b/.test(t) && !/sans poe|non[- ]poe/.test(t) ? 'PoE' : out.techno === 'IP' ? 'PoE' : 'Non PoE';
  }
  if (g.category === 'reseau' && out.type === 'Switchs') {
    out.poe = /\bpoe\b/.test(t) && !/sans (ports? )?poe|non[- ]poe/.test(t) ? 'PoE' : 'Non PoE';
  }
  if (g.category === 'enregistreurs') {
    out.forme = /\b(psu|alimentation|bloc d.alimentation|converter|convertisseur|eoc|extender|transceiver)\b/.test(nm) ? undefined
      : /\b(disque dur|disque de surveillance|hdd|purple|skyhawk|drive)\b/.test(nm) ? 'Disque dur'
      : /\b(xvr|dvr|penta-?brid|turbo ?hd|hdtvi|hdcvi|analogique)\b/.test(t) || (/\bvideo recorder\b/.test(t) && !/network video recorder|\bnvr\b/.test(t)) ? 'XVR / DVR (analogique)'
      : /\bnvr\b|enregistreur (video )?reseau|network video|netwerk|\bds-\d{2}\d{2}n[a-z]*i\b|\bds-76\d{2}ni|\bnxi\b/.test(t) || /^(i?ds-7\d{3}n|ds-e\d{2}ni)/i.test(g.main.model ?? '') ? 'NVR (IP)' : /\b(disque|hdd)\b/.test(t) ? 'Disque dur' : undefined;
    const c = t.match(/\b(\d{1,2})\s?(?:canaux|ch|voies|channels?)\b/); if (c) out.res = +c[1];
    if (out.forme === 'NVR (IP)') { const m = g.main.model ?? '';
      out.poe = /[-/]\d{0,2}H?P(-|\b)/i.test(m) || /\d{1,2}PAC\b/.test(m) || /\d\s?(x\s?)?(ports? )?poe\b|avec poe|poe integre/.test(t) ? 'PoE' : 'Non PoE'; }
  }
  return out;
}

// --- Titre en clair pour les non-spécialistes ---------------------------------------------
// Construit à partir du type de produit et des caractéristiques lues dans la description ;
// si le type n'est pas reconnu, on garde la désignation du fabricant.
const FORME_TITRE: Record<string, string> = { Bullet: 'bullet', 'Dôme': 'dôme', Tourelle: 'tourelle', PTZ: 'motorisée PTZ', Fisheye: 'fisheye 360°', 'Intérieure': 'intérieure' };
const ALARM_TYPES: [RegExp, string][] = [
  [/\bkit\b/, 'Kit alarme'], [/\b(hub|centrale|control panel|panneau de controle)\b|^ax pro avec|^ds-pwa\d/, 'Centrale d’alarme'], [/clavier|keypad/, 'Clavier d’alarme'],
  [/telecommande|spacecontrol|keyfob|porte-?cles|remote/, 'Télécommande'], [/sirene|siren/, 'Sirène'], [/fumee|smoke|fireprotect|chaleur/, 'Détecteur de fumée'],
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
      : /lumiere blanche/.test(tn(s.nuit ?? '')) ? 'vision de nuit hybride'
      : f.techno === '4G' ? '4G autonome' : f.techno === 'Wi-Fi' ? 'Wi-Fi' : '';
    // Zoom toujours indiqué (même info que le filtre « Objectif ») ; une PTZ est motorisée par définition
    const zoom = f.zoom === 'Zoom motorisé' && f.forme !== 'PTZ' ? 'zoom motorisé' : '';
    const kind = f.techno === 'Analogique HD' ? ' analogique HD' : '';
    const extra = [zoom, plus].filter(Boolean).join(', ');
    return `Caméra ${f.forme ? `${FORME_TITRE[f.forme]} ` : ''}${g.brand}${res}${kind}${extra ? ` – ${extra}` : ''}`;
  }
  if (g.category === 'enregistreurs') {
    if (f.forme === 'Disque dur') return s.capacite ? `Disque dur vidéosurveillance ${g.brand} ${s.capacite}` : undefined;
    const voies = s.voies?.match(/\d+/)?.[0];
    if (!voies) return undefined;
    if (f.forme === 'NVR (IP)') {
      const m = g.main.model ?? '';
      const poe = s.poeports || /[-/]\d{0,2}H?P(-|\b)/i.test(m) || /\d{1,2}PAC\b/.test(m);
      // Dahua : le 2e chiffre du modèle = nombre de disques durs (NVR4104 → 1, NVR4204 → 2) ; WizSense = détection IA humains / véhicules
      // Hikvision : K1 / I2 / M4… = nombre de disques durs ; SSD inclus si indiqué dans le modèle
      const hdd = g.brand === 'Dahua' ? m.match(/NVR\d(\d)\d{2}/)?.[1] : g.brand === 'Hikvision' ? m.match(/-(?:K|I|M|Q)(\d)\b/)?.[1] : undefined;
      const ssd = m.match(/SSD ?(\d+) ?T/i)?.[1];
      const plus = [/wizsense/.test(t) ? 'IA WizSense' : '', /acuseek/.test(t) ? 'recherche IA AcuSeek' : '', ssd ? `SSD ${ssd} To inclus` : hdd ? `pour ${hdd} disque${+hdd > 1 ? 's durs' : ' dur'} (non inclus)` : 'disque dur non inclus'].filter(Boolean).join(', ');
      return `Enregistreur ${g.brand} ${voies} caméras IP${poe ? ' avec PoE intégré' : ' (non PoE)'}${plus ? ` – ${plus}` : ''}`;
    }
    if (f.forme === 'XVR / DVR (analogique)') return `Enregistreur ${g.brand} ${voies} caméras analogiques HD`;
    return undefined;
  }
  if (g.category === 'alarmes') {
    // Le nom du produit d'abord (plus fiable), la description ensuite
    const nm = tn(`${g.name} ${p.model ?? ''}`);
    const first = /^(back-?up )?(batterie|battery)|batterie de secours|internal battery/.test(nm) ? 'Batterie de secours'
      : /^(?:ajax |airshield )?(carte|cartes|badges?|pass|tag|batch of|mifare card|desfire card)\b|carte d.acces|carte de proximite|\b(mifare|desfire) card\b/.test(nm) ? 'Badge d’accès' : undefined;
    const type = first ?? ALARM_TYPES.find(([re]) => re.test(nm))?.[1] ?? ALARM_TYPES.find(([re]) => re.test(t))?.[1];
    if (!type) return undefined;
    // Nom commercial du modèle (Ajax : MotionProtect Plus, Hub 2…) quand il est lisible
    const line = g.brand === 'Ajax' ? (p.model ?? '').replace(/\(.*?\)|\b(black|white|noir|blanc)\b|-[bw]\b|^ajax\s+|\bbatch of\b/gi, '').replace(/[\s-]+$/, '').replace(/\s+/g, ' ').trim() : '';
    const radio = /batterie|badge/i.test(type) ? '' : /sans fil/.test(tn(s.radio ?? '')) ? ' sans fil' : /filaire/.test(tn(s.radio ?? '')) ? ' filaire' : '';
    const where = /exterieur|outdoor|externe/.test(t) && /sirene|detecteur|mouvement|motion/.test(tn(type)) ? ' extérieur' : '';
    const kbT = type === 'Clavier d’alarme' && keypadBadge(g) === 'Compatible badge' ? ' avec lecteur de badge' : '';
    return cap(`${type}${radio}${kbT}${where} ${g.brand}${line && line.length < 40 ? ` ${line}` : ''}`);
  }
  if (g.category === 'incendie') {
    const ty = facetsOf(g).type;
    const line = g.brand === 'Ajax' ? (p.model ?? '').replace(/\(.*?\)|\b(black|white|red|noir|blanc|rouge)\b|-[bwr]\b/gi, '').replace(/\s+/g, ' ').trim() : '';
    const base: Record<string, string> = { 'Détecteurs de fumée': /chaleur|heat|co\b|monoxyde/.test(t) ? 'Détecteur de fumée et chaleur' : 'Détecteur de fumée',
      'Détecteurs de chaleur, CO, gaz': /monoxyde|\bco\b/.test(t) ? 'Détecteur de monoxyde de carbone' : /gaz/.test(t) ? 'Détecteur de gaz' : 'Détecteur de chaleur',
      'Sirènes et flashs': /vad|flash|beacon/.test(t) && /sounder|sirene/.test(t) ? 'Sirène et flash incendie' : /vad|flash|beacon/.test(t) ? 'Flash incendie' : 'Sirène incendie',
      'Déclencheurs manuels': 'Déclencheur manuel incendie', 'Centrales incendie': 'Centrale incendie', 'Alimentations EN 54': 'Alimentation EN 54' };
    const b0 = base[ty ?? ''];
    if (b0) return `${b0}${/sans fil|wireless|jeweller/.test(t) ? ' sans fil' : ''} ${g.brand}${line && line.length < 40 ? ` ${line}` : ''}${ty === 'Alimentations EN 54' && s.tension ? ` ${s.tension}` : ''}`;
  }
  if (g.category === 'cablage' && f.type === 'Câble réseau (RJ45)' && !/\b[12] paires?\b|osdp/.test(t)) {
    // « Câble réseau RJ45 » en tête pour que tout le monde comprenne, puis catégorie, blindage, usage, couleur, longueur
    const cat = t.match(/\bcat ?(5e|6a|6|7)\b/)?.[1]?.toUpperCase().replace('E', 'e');
    const blind = t.match(/\b(s\/ftp|u\/ftp|f\/utp|u\/utp|sftp|ftp|utp)\b/)?.[1]?.toUpperCase();
    const ext = /outdoor|exterieur|\bpe\b/.test(t) ? 'extérieur' : /interieur|interne|indoor|lszh/.test(t) ? 'intérieur' : '';
    const len = `${p.model ?? ''} ${t}`.match(/\b(100|200|250|300|305|500)\s?m(?:etres?)?\b/i)?.[1] ?? (/\b305\b/.test(t) ? '305' : undefined);
    return `Câble réseau RJ45${cat ? ` Cat${cat}` : ''}${blind ? ` ${blind}` : ''}${ext ? ` ${ext}` : ''} ${g.brand}${len ? ` – ${len} m` : ''}`;
  }
  if (g.category === 'reseau' && /switch|commutateur/.test(t)) {
    const poe = s.budget || (/poe/.test(t) && !/sans (ports? )?poe|non[- ]poe/.test(t));
    // Switch PoE : nombre de prises PoE (celles où se branchent les caméras), pas le total avec les ports réseau
    const ports = (poe && s.poeports?.match(/\d+/)?.[0]) || s.ports?.match(/\d+/)?.[0];
    return ports ? `Switch ${poe ? 'PoE ' : ''}${ports} ports ${g.brand}${/gigabit|1000/.test(t) ? ' Gigabit' : ''}${poe ? '' : ' (non PoE)'}` : undefined;
  }
  if (g.category === 'controle-acces') {
    if (/ventouse|bandeau|cpreg|\bdan\b/.test(t)) return `Ventouse électromagnétique ${/bandeau|cpreg/.test(t) ? 'en bandeau ' : ''}${g.brand}${s.force ? ` ${s.force}` : ''}`;
    if (/gache/.test(t)) return `Gâche électrique ${g.brand}`;
    if (/bouton (poussoir|de sortie)/.test(t)) return `Bouton de sortie ${g.brand}`;
    const portes = t.match(/(\d)\s?portes?|pour (deux|quatre|huit) portes/); const wp: Record<string, string> = { deux: '2', quatre: '4', huit: '8' };
    if (/controleur|controller/.test(t) && portes && !/^(lecteur|terminal)/.test(n(g.name))) return `Centrale de contrôle d’accès ${g.brand} ${portes[1] ?? wp[portes[2]]} portes`;
    if ((/^(cles?|cartes?|badges?|tags?)\b/.test(n(g.name)) || /cles? de mifare|smart card|mifare.*\bcard\b/.test(t.slice(0, 80))) && !/reader|lecteur|keypad|clavier/.test(n(g.name))) return `Badge d’accès ${g.brand}${/mifare/.test(t) ? ' Mifare' : ''}`;
    if (/reconnaissance faciale|facial|visage/.test(t)) return `Terminal de reconnaissance faciale ${g.brand}`;
    if (/empreinte|fingerprint|biometr/.test(t)) return `Lecteur d’empreinte digitale ${g.brand}`;
    if (/\bqr/.test(t)) return `Lecteur QR code et badge ${g.brand}${/clavier|keypad/.test(t) ? ' avec clavier' : ''}`;
    if (/lecteur|reader/.test(t)) return `Lecteur de badge ${g.brand}${/clavier|keypad/.test(t) ? ' avec clavier' : ''}`;
  }
  if (g.category === 'accessoires') {
    if (/alimentation|psu|power supply/.test(t) && s.tension) return `Alimentation ${s.tension} ${g.brand}`;
    if (/moniteur|ecran|monitor/.test(t)) { const inch = t.match(/(\d{2}(?:[.,]\d)?)\s?(?:pouces|inch|")/); return inch ? `Écran ${inch[1].replace('.', ',')}" ${g.brand}` : undefined; }
  }
  return undefined;
}


for (const g of GROUPS) g.title = titleOf(g) ?? g.name;

/** Deuxième choix rapide (sous le premier). */
export const QUICK2: Record<string, { key: keyof Facets; question: string; help?: Record<string, string>; order?: string[] }> = {
  cameras: { key: 'gamme', question: 'Quelle gamme ?', order: ['Light Series', 'Pro Series'], help: {
    'Light Series': 'Entrée de gamme, le meilleur prix : Hikvision Value, Dahua Lite, Ajax gamme standard.',
    'Pro Series': 'Haut de gamme, détection et image supérieures : Hikvision Pro (AcuSense, ColorVu), Dahua WizSense / WizMind, Ajax Superior.' } },
};
/** Filtre principal (choix rapide en tête de liste) par catégorie, avec une explication pour chaque choix. */
export const QUICK: Record<string, { key: keyof Facets | 'cat'; question: string; help?: Record<string, string>; order?: string[] }> = {
  cameras: { key: 'techno', question: 'Quelle technologie ?', order: ['IP', 'Analogique HD', 'Wi-Fi', '4G'], help: {
    IP: 'Câble réseau (RJ45) : image HD, le choix le plus courant.', 'Analogique HD': 'Câble coaxial : pour remplacer d’anciennes caméras sans recâbler.',
    'Wi-Fi': 'Sans câble réseau, une prise électrique suffit.', '4G': 'Avec carte SIM : sans internet sur place (chantier, site isolé).' } },
  enregistreurs: { key: 'forme', question: 'Pour quelles caméras ?', order: ['NVR (IP)', 'XVR / DVR (analogique)', 'Disque dur'], help: {
    'NVR (IP)': 'Pour caméras IP (câble réseau).', 'XVR / DVR (analogique)': 'Pour caméras analogiques (câble coaxial).', 'Disque dur': 'Le stockage des vidéos, à mettre dans l’enregistreur.' } },
  interphones: { key: 'techno', question: 'Quel type d’installation ?', order: ['IP', 'Analogique (2 fils)'], help: {
    IP: 'Sur le réseau : réponse depuis le téléphone, câble RJ45.', 'Analogique (2 fils)': 'Sur 2 fils : idéal pour remplacer un ancien interphone.' } },
  alarmes: { key: 'type', question: 'Que cherchez-vous ?', order: ['Kits alarme', 'Centrales', 'Détecteurs de mouvement', 'Détecteurs d’ouverture', 'Détecteurs avec photo', 'Capteurs (fumée, eau, chocs…)', 'Claviers et badges', 'Sirènes', 'Télécommandes et boutons', 'Répéteurs, modules, domotique', 'Autres'] },
  incendie: { key: 'type', question: 'Que cherchez-vous ?', order: ['Détecteurs de fumée', 'Détecteurs de chaleur, CO, gaz', 'Déclencheurs manuels', 'Sirènes et flashs', 'Centrales incendie', 'Alimentations EN 54', 'Accessoires incendie', 'Autres'] },
  'controle-acces': { key: 'type', question: 'Que cherchez-vous ?', order: ['Kits', 'Centrales et contrôleurs', 'Lecteurs et claviers', 'Gâches électriques', 'Ventouses', 'DM (bris de glace)', 'Boutons poussoirs', 'Badges et télécommandes', 'Ferme-portes', 'Alimentations', 'Autres'] },
  cablage: { key: 'type', question: 'Que cherchez-vous ?' },
  reseau: { key: 'type', question: 'Que cherchez-vous ?' },
  accessoires: { key: 'type', question: 'Que cherchez-vous ?' },
};

// --- Marques -------------------------------------------------------------------------------
export const BRANDS = brandsOf(GROUPS).map((name) => ({ name, slug: slugify(name), groups: GROUPS.filter((g) => g.brand === name) }));

// --- Accessoires compatibles et compléments d'installation (fiches caméra) -----------------
const FORME_RE: Record<string, RegExp> = {
  Bullet: /\b(bullet|bulletcam|tubulaire)\b|\btube\b(?! d.extension)/, 'Dôme': /\b(dome|domes)\b/, Tourelle: /\b(turret|tourelle|eyeball)\b/,
  PTZ: /\b(ptz|speed ?dome|dome rapide)\b/, Fisheye: /\b(fisheye|fish-eye|panovu)\b/,
};
const modelFamilies = (t: string) => [...t.matchAll(/\b(?:dhi?-)?(ipc-[a-z]+\d{3,4}[a-z]?\d?[a-z]*|hac-[a-z]+\d{3,4}[a-z]*|ds-2c[de]\d[\dx]{2,4}[a-z]*\d?)/g)].map((m) => m[1]);

export function compatibleAccessories(g: Group, limit = 8): Group[] {
  if (g.category !== 'cameras') return [];
  const f = facetsOf(g);
  const camText = n(`${g.name} ${g.main.description ?? ''}`);
  const camModels = g.variants.map((v) => n(v.model ?? '').replace(/^dhi?-/, ''));
  const mini = /\bmini\b/.test(camText);
  const scored: [number, Group][] = [];
  for (const a of GROUPS) {
    if (a.category !== 'accessoires' || a.brand !== g.brand) continue;
    const type = facetsOf(a).type;
    if (type !== 'Boîtiers de dérivation' && type !== 'Supports de caméra') continue;
    const t = n(`${a.name} ${a.main.description ?? ''}`);
    let s = 0;
    // Série citée dans la description de l'accessoire (DS-2CD17xx, IPC-HDBW2449F…)
    if (modelFamilies(t).some((fam) => { const re = new RegExp('^' + fam.replace(/x+/g, '\\w*').replace(/[-]/g, '-?')); return camModels.some((m) => re.test(m)); })) s += 10;
    // Forme : l'accessoire doit correspondre à la forme de la caméra et ne pas viser une autre forme
    const formes = Object.entries(FORME_RE).filter(([, re]) => re.test(t)).map(([k]) => k);
    if (!formes.length && /tube d.extension|suspendu|pendant|plafond/.test(t)) formes.push('Dôme', 'PTZ');
    const otherForm = formes.length > 0 && f.forme && !formes.includes(f.forme) && !(f.forme === 'Tourelle' && formes.includes('Dôme') && /turret|tourelle|eyeball/.test(t));
    if (otherForm && s < 10) continue;
    if (f.forme && formes.includes(f.forme)) s += 5;
    if (/\bmini ?dome\b/.test(t)) s += mini ? 2 : -4;
    if (!formes.length && s < 10) s += /universel|toutes? (les )?cameras?/.test(t) ? 3 : /\b(cameras?|cam)\b/.test(t) ? (g.brand === 'Ajax' ? 5 : 3) : 0;
    if (s >= 5) scored.push([s + (type === 'Boîtiers de dérivation' ? 1 : 0), a]);
  }
  return uniqByTitle(scored.sort((x, y) => y[0] - x[0] || x[1].minPrice - y[1].minPrice).map((x) => x[1])).slice(0, limit);
}
/** Un seul exemplaire par titre affiché (variantes blanc / noir vendues sous des références séparées). */
const uniqByTitle = (list: Group[]) => { const seen = new Set<string>(); return list.filter((g) => { const k = n(g.title); if (seen.has(k)) return false; seen.add(k); return true; }); };

/** Ce qu'il faut en plus pour faire fonctionner la caméra : enregistreur, switch, câble, disque. */
/** Enregistreur vendu avec son disque dur / SSD (rare : la plupart sont livrés sans). */
export function hddIncluded(g: Group): boolean {
  return /ssd ?\d|disque dur (inclus|installe|integre|fourni)|hdd (inclus|included|installed|integre)|avec disque dur|with hdd/.test(n(`${g.main.model ?? ''} ${g.main.description ?? ''}`));
}
/** Le disque dur est-il à acheter à part ? (enregistreurs NVR / XVR) */
export function needsHdd(g: Group): boolean {
  return g.category === 'enregistreurs' && ['NVR (IP)', 'XVR / DVR (analogique)'].includes(facetsOf(g).forme ?? '') && !hddIncluded(g);
}
/** Le produit parle de PoE (nom, référence, description, type) : lien vers la page d'explication. */
export function mentionsPoe(g: Group): boolean {
  return g.variants.some((v) => /\bpoe\b|\d{1,2}pac\b/.test(n(`${v.name} ${v.model ?? ''} ${v.description ?? ''}`))) || /\bPoE\b/.test(g.title);
}

export function installComplements(g: Group): { label: string; groups: Group[] }[] {
  if (needsHdd(g)) {
    // Disques durs vidéosurveillance : le moins cher par capacité (2, 4, 8 To de préférence)
    const hdds = GROUPS.filter((x) => facetsOf(x).forme === 'Disque dur').sort((a, b) => a.minPrice - b.minPrice);
    const byCap = new Map<number, Group>();
    for (const h of hdds) { const c = parseFloat(specsOf(h.main).find((x) => x.key === 'capacite')?.value ?? '') || 0; if (c && !byCap.has(c)) byCap.set(c, h); }
    const pick = [2, 4, 8].map((c) => byCap.get(c)).filter(Boolean) as Group[];
    const list = pick.length ? pick : hdds.slice(0, 3);
    return list.length ? [{ label: 'Disque dur (non inclus avec l’enregistreur)', groups: list }] : [];
  }
  if (g.category !== 'cameras') return [];
  const f = facetsOf(g);
  const analog = f.techno === 'Analogique HD';
  if (f.techno === '4G' || f.techno === 'Wi-Fi') return [];
  const byPrice = (list: Group[]) => [...list].sort((a, b) => a.minPrice - b.minPrice);
  const rec = byPrice(GROUPS.filter((x) => x.category === 'enregistreurs' && x.brand === g.brand && facetsOf(x).forme === (analog ? 'XVR / DVR (analogique)' : 'NVR (IP)')));
  // un petit, un moyen : 4 et 8 caméras de préférence
  const pickRec = [rec.find((x) => (facetsOf(x).res ?? 0) <= 4), rec.find((x) => (facetsOf(x).res ?? 0) === 8)].filter(Boolean) as Group[];
  const hdd = byPrice(GROUPS.filter((x) => facetsOf(x).forme === 'Disque dur')).slice(0, 1);
  const out = [{ label: analog ? 'Enregistreur pour caméras analogiques' : 'Enregistreur pour caméras IP', groups: (pickRec.length ? pickRec : rec.slice(0, 2)) }];
  if (!analog) {
    const sw = uniqByTitle(byPrice(GROUPS.filter((x) => x.category === 'reseau' && facetsOf(x).type === 'Switchs' && /poe/.test(n(`${x.name} ${x.main.description ?? ''}`)) && !/sans (ports? )?poe|non[- ]poe/.test(n(`${x.name} ${x.main.description ?? ''}`))))).slice(0, 2);
    if (sw.length) out.push({ label: 'Switch PoE (si l’enregistreur n’a pas assez de prises)', groups: sw });
  }
  const cable = uniqByTitle(byPrice(GROUPS.filter((x) => x.category === 'cablage' && facetsOf(x).type === (analog ? 'Câble coaxial et BNC' : 'Câble réseau (RJ45)')))).slice(0, 2);
  if (cable.length) out.push({ label: analog ? 'Câble coaxial et connecteurs BNC' : 'Câble réseau RJ45', groups: cable });
  if (hdd.length) out.push({ label: 'Disque dur pour l’enregistreur', groups: hdd });
  return out.filter((x) => x.groups.length);
}

// --- Données de l'assistant « Projet sur mesure » ------------------------------------------
/** Produits candidats par usage, calculés au build. Chaque entrée : fiche principale (la moins chère). */
export function projectData() {
  const it = (g: Group) => ({ ref: g.main.ref, t: g.title, p: g.main.price, u: groupUrl(g), i: g.main.image ?? g.variants.find((v) => v.image)?.image });
  const sp = (g: Group) => Object.fromEntries(specsOf(g.main).map((x) => [x.key, x.value]));
  const num = (v?: string) => (v ? parseFloat(v.replace(',', '.').match(/\d+(?:\.\d+)?/)?.[0] ?? '0') : 0);
  // Toujours la déclinaison blanche (le noir se vend peu) ; une fiche uniquement noire est écartée
  const isBlack = (v: Product) => v.variant?.couleur === 'Noir' || /\b(black|noir|noire|blk)\b|[-/(]b\)?$|-b-|\/bl\b/i.test(`${v.model ?? ''}`) || /\b(noir|noire|black)\b/i.test(v.name);
  const white = (g: Group) => g.variants.filter((v) => !isBlack(v)).sort((a, b) => a.price - b.price)[0];
  const itW = (g: Group) => { const v = white(g); return v ? { ref: v.ref, t: g.title, p: v.price, u: productUrl(v), i: v.image ?? g.main.image ?? g.variants.find((x) => x.image)?.image } : null; };
  const cams = GROUPS.filter((g) => g.category === 'cameras' && white(g)).map((g) => {
    const f = facetsOf(g), s = sp(g);
    const boxG = compatibleAccessories(g, 10).find((a) => facetsOf(a).type === 'Boîtiers de dérivation' && white(a));
    const box = boxG ? itW(boxG) : null;
    const outdoor = s.ip || f.forme === 'Bullet' || (g.brand === 'Ajax' && !/indoor|interieur/.test(n(`${g.name} ${g.main.model ?? ''}`)));
    // « 2 series » : gamme conseillée par Camepro pour les kits (Dahua WizSense 2 series, Hikvision DS-2CD2…)
    const tx = n(`${g.name} ${g.main.description ?? ''} ${g.variants.map((v) => v.model).join(' ')}`);
    const s2 = g.brand === 'Dahua' ? /\bipc-h[a-z]*w2\d{3}/.test(tx) && !/lite series|\blite\b/.test(tx) : g.brand === 'Hikvision' ? /\bds-2cd2/.test(tx) : false;
    const sr = seriesOf(g); const moto = /motoris|varifocal|\bhlvf\b|\bvf\b|zoom/.test(tx);
    return { ...itW(g)!, b: g.brand, s2: s2 ? 1 : 0, pro: sr?.gamme === 'Pro Series' ? 1 : 0, moto: moto ? 1 : 0, forme: f.forme ?? '', techno: f.techno ?? '', res: f.res ?? 0,
      color: /couleur|lumiere blanche|hybride/.test(n(`${s.nuit ?? ''} ${g.main.description ?? ''}`)) ? 1 : 0, ext: outdoor ? 1 : 0, ia: s.ia || /\bia\b|intelligence artificielle|alimentee par ia/.test(n(g.main.description ?? '')) ? 1 : 0, ik: s.ik ? 1 : 0, box };
  }).filter((c) => c.forme && c.forme !== 'PTZ' && c.forme !== 'Fisheye');
  const recs = GROUPS.filter((g) => g.category === 'enregistreurs' && ['NVR (IP)', 'XVR / DVR (analogique)'].includes(facetsOf(g).forme ?? '')).map((g) => {
    const s = sp(g); const mp = (g.main.model ?? '').match(/[-/](\d{1,2})H?P\b/i) ?? (g.main.model ?? '').match(/\b[A-Z0-9]*?(\d{1,2})PAC\b/);
    const ch = facetsOf(g).res ?? 0;
    // Dahua : « -P » sans chiffre (NVR4104-P, NVR4104HS-P) = une prise PoE par caméra
    const allPoe = g.brand === 'Dahua' && /-P(-|$)/i.test(g.main.model ?? '');
    return { ...it(g), b: g.brand, ip: facetsOf(g).forme === 'NVR (IP)' ? 1 : 0, ch, poe: num(s.poeports) || (mp ? +mp[1] : 0) || (allPoe ? ch : 0) };
  }).filter((r) => r.ch > 0);
  const hdds = GROUPS.filter((g) => facetsOf(g).forme === 'Disque dur').map((g) => ({ ...it(g), to: num(sp(g).capacite) })).filter((h) => h.to > 0);
  const switches = GROUPS.filter((g) => g.category === 'reseau' && facetsOf(g).type === 'Switchs' && /poe/.test(n(`${g.name} ${g.main.description ?? ''}`)) && !/sans (ports? )?poe/.test(n(`${g.name} ${g.main.description ?? ''}`)))
    .map((g) => ({ ...it(g), b: g.brand, ports: num(sp(g).poeports) ? num(sp(g).poeports) + 1 : num(sp(g).ports) }))  // prises PoE + 1 port vers l'enregistreur.filter((x) => x.ports > 0);
  const cab = (type: string, re?: RegExp) => GROUPS.filter((g) => g.category === 'cablage' && facetsOf(g).type === type && (!re || re.test(n(`${g.name} ${g.main.description ?? ''}`))))
    .map((g) => { const d = n(`${g.name} ${g.main.description ?? ''}`); const m = d.match(/(?:bobine|rouleau|touret|carton|box|longueur)[^.]{0,40}?(\d{2,4})\s?(?:m|metres?|meters?)\b/) ?? d.match(/\b(100|200|250|300|305|500)\s?(?:m|metres?|meters?)\b/); return { ...it(g), b: g.brand, len: m ? +m[1] : 0, pro: /cat ?6a|cat ?7|650 ?mhz/.test(d) ? 1 : 0 }; })
    .sort((a, b) => a.p - b.p);
  const byType = (cat: string, type: string, extra?: (g: Group) => boolean) => GROUPS.filter((g) => g.category === cat && facetsOf(g).type === type && (!extra || extra(g)))
    .map((g) => { const d = n(`${g.name} ${g.main.description ?? ''} ${g.main.model ?? ''}`); return { ...(itW(g) ?? it(g)), b: g.brand,
      ext: /exterieur|outdoor|externe|street/.test(d) ? 1 : 0, wl: g.brand === 'Ajax' || /sans fil|wireless|jeweller|868|airshield/.test(d) ? 1 : 0,
      g4: /\b(4g|lte)\b/.test(d) ? 1 : 0, rfid: keypadBadge(g) === 'Compatible badge' ? 1 : 0,
      badge: /^(?:ajax )?(carte|cartes|badges?|pass|tag|batch of)\b|^badge/.test(n(g.title)) || /^(carte|badge|pass|tag|batch)/.test(n(g.main.model ?? '')) ? 1 : 0,
      pro: /type4|superior|fire hub|incendie|hybrid/.test(d) ? 1 : 0,
      // détecteur « mural » classique : ni plafond, ni rideau, ni caméra, ni bris de vitre
      mural: /plafond|ceiling|360 ?°|rideau|curtain|camera|\bcam\b|brise? de vitre|glass/.test(d) ? 0 : 1,
      carte: /\bpass\b|carte|card/.test(n(`${g.title} ${g.main.model ?? ''}`)) ? 1 : 0, pack: +(d.match(/\((\d+) ?(?:pcs|pieces)\)|lot de (\d+)/)?.slice(1).find(Boolean) ?? 1) }; })
    .sort((a, b) => a.p - b.p);
  const alarm = Object.fromEntries((['Kits alarme', 'Centrales', 'Détecteurs de mouvement', 'Détecteurs d’ouverture', 'Sirènes', 'Claviers et badges', 'Télécommandes et boutons'] as const).map((t) => [t, byType('alarmes', t)]));
  const inter = GROUPS.filter((g) => g.category === 'interphones').map((g) => ({ ...it(g), b: g.brand, techno: facetsOf(g).techno ?? '', kit: facetsOf(g).kit === 'Kit complet' ? 1 : 0, type: facetsOf(g).type ?? '' })).sort((a, b) => a.p - b.p);
  const access = Object.fromEntries((['Lecteurs et claviers', 'Ventouses', 'Gâches électriques', 'Boutons poussoirs', 'Centrales et contrôleurs', 'Alimentations'] as const).map((t) => [t, byType('controle-acces', t)]));
  const accAlim = byType('accessoires', 'Alimentations', (g) => /12 ?v/.test(n(`${g.name} ${g.main.description ?? ''}`)));
  // Contrôle d'accès : centrales et lecteurs Dahua / Hikvision, alimentations 12 V Sewosy, câble SYT
  const acTxt = (g: Group) => n(`${g.name} ${g.main.description ?? ''} ${g.main.model ?? ''}`);
  const acCentrales = GROUPS.filter((g) => g.category === 'controle-acces' && ['Dahua', 'Hikvision'].includes(g.brand) && /controleur|controller|centrale|unite de controle/.test(acTxt(g)) && !/^(lecteur|terminal|cles?|carte|badge)/.test(n(g.title)) && !/autonome|rs485 pour|doit etre connecte|tout-en-un|reconnaissance faciale/.test(acTxt(g)))
    .map((g) => { const m = acTxt(g).match(/(\d)\s?portes?|(\d)\s?doors?|pour (deux|quatre|huit) portes/); const w: Record<string, number> = { deux: 2, quatre: 4, huit: 8 };
      return { ...it(g), b: g.brand, portes: m ? +(m[1] ?? m[2] ?? 0) || w[m[3]] : 0 }; }).filter((x) => x.portes > 0).sort((a, b) => a.p - b.p);
  const acLecteurs = GROUPS.filter((g) => g.category === 'controle-acces' && ['Dahua', 'Hikvision'].includes(g.brand) && /lecteur|reader|terminal|empreinte|fingerprint|mifare|qr|asr\d|ds-k11/.test(acTxt(g)) && !/controleur de porte|access controller|\d portes|(deux|quatre|huit) portes/.test(acTxt(g)) && !/^(cles?|cartes?|badges?|tags?)\b/.test(n(g.name)))
    .map((g) => { const t = acTxt(g); return { ...it(g), b: g.brand, code: /clavier|keypad|code\b/.test(t) ? 1 : 0, emp: /empreinte|fingerprint|biometr/.test(t) ? 1 : 0, qr: /\bqr/.test(t) ? 1 : 0, face: /facial|visage|face/.test(t) ? 1 : 0 }; })
    .sort((a, b) => a.p - b.p);
  const acBadges = GROUPS.filter((g) => ['controle-acces', 'accessoires'].includes(g.category) && ['Dahua', 'Hikvision'].includes(g.brand) && /^(carte|cartes|badge|badges|tag|porte-cles|cles? de mifare)|\b(cartes?|badges?|cles?) (de )?(mifare|rfid|em|desfire)\b|mifare.*card|smart card/.test(n(`${g.name} ${g.main.description ?? ''}`).slice(0, 120)) && !/lecteur|reader|clavier|terminal/.test(n(g.name))).map((g) => ({ ...it(g), b: g.brand })).sort((a, b) => a.p - b.p);
  const sewosyAlim = GROUPS.filter((g) => g.brand === 'Sewosy' && /alimentation/.test(acTxt(g)) && /\b12 ?v/.test(acTxt(g)) && !/24 ?v ?dc ?\/|24vdc\/|rail din/.test(acTxt(g)))
    .map((g) => { const a = acTxt(g).match(/12 ?v(?:dc)? ?\/ ?(\d+(?:[.,]\d)?) ?a/); return { ...it(g), boitier: /stabilisee.*boitier|boitier metallique/.test(acTxt(g)) ? 1 : 0, amp: a ? parseFloat(a[1].replace(',', '.')) : 0 }; }).sort((a, b) => a.p - b.p);
  const syt = GROUPS.filter((g) => /\bsyt\b/.test(acTxt(g))).map((g) => { const m = acTxt(g).match(/(\d)\s?paires?/); return { ...it(g), paires: m ? +m[1] : 0 }; }).sort((a, b) => a.p - b.p);
  return { cams, recs, hdds, switches, cables: { rj45: cab('Câble réseau (RJ45)'), coax: cab('Câble coaxial et BNC', /cable|coax/), bnc: cab('Câble coaxial et BNC', /connecteur|bnc/) }, alarm, inter, access, accAlim, ac: { centrales: acCentrales, lecteurs: acLecteurs, badges: acBadges, alims: sewosyAlim, syt } };
}
