// Regroupe les déclinaisons d'un même produit (couleur, objectif, version) sous une seule fiche.
// variantInfo() renvoie { group, couleur?, objectif?, version? } à partir de la marque, du modèle et du texte.
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const COULEURS = [
  ['Noir', /\b(noire?s?|black|blk|zwart|bl)\b|[-/(\s]b\)?$|[-/(]b(?=[\s)/-]|$)|\(b\)|-wb\b|-b-/],
  ['Blanc', /\b(blanche?s?|white|wit)\b|[-/(\s]w\)?$|[-/(]w(?=[\s)/-]|$)|\(w\)|-we\b|-w-/],
  ['Gris', /\b(gris|grey|gray|anthracite)\b/],
  ['Graphite', /\bgraphite\b/],
  ['Huître', /\b(huitre|oyster|oyste)\b/],
  ['Ivoire', /\b(ivoire|ivory)\b/],
  ['Brouillard', /\bfog\b/],
  ['Olive', /\bolive\b/],
  ['Sable', /\b(sable|sand)\b/],
];
// Repère de couleur dans le modèle uniquement (le texte décrit parfois « LED blanche », « noir et blanc »…)
function couleurDe(model, name) {
  const m = norm(model), n = norm(name);
  for (const [c, re] of COULEURS) if (re.test(m)) return c;
  for (const [c, re] of COULEURS.slice(0, 2)) {
    const w = c === 'Noir' ? /\b(couleur|version|finition|en) noire?\b|\bnoire?\.?$|, noire?\b/ : /\b(couleur|version|finition|en) blanche?\b|\bblanche?\.?$|, blanche?\b/;
    if (w.test(n)) return c;
  }
  for (const [c, re] of COULEURS.slice(2)) if (new RegExp(`couleur ${re.source}`).test(n)) return c;
  return undefined;
}
const fmtMm = (a, b) => `${String(a).replace('.', ',')}${b ? `–${String(b).replace('.', ',')}` : ''} mm`;
function objectifDe(model) {
  const m = model.toLowerCase();
  // Double objectif : (2.8/4mm), (28/4), (2.8/6)
  let d = m.match(/\((\d{1,2}(?:[.,]\d)?)\/(\d{1,2}(?:[.,]\d)?)\s?(?:mm)?\)/);
  if (d) { const a = d[1].length === 2 && !/[.,]/.test(d[1]) && +d[1] > 12 ? `${d[1][0]}.${d[1][1]}` : d[1].replace(',', '.'); return `Double ${String(a).replace('.', ',')} + ${d[2].replace('.', ',')} mm`; }
  let r = m.match(/(\d{1,2}(?:[.,]\d)?)\s?-\s?(\d{1,2}(?:[.,]\d)?)\s?mm/); if (r) return fmtMm(r[1].replace(',', '.'), r[2].replace(',', '.'));
  r = m.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s?mm/); if (r) return fmtMm(r[1].replace(',', '.'));
  // Dahua : -0280B = 2,8 mm, -0360B = 3,6 mm ; -27135 = 2,7–13,5 mm ; -2712 = 2,7–12 mm
  r = m.match(/-(\d{2})(\d{2})b?(?=-|$|\s)/); if (r && +r[1] < 30 && /^0/.test(r[1])) return fmtMm(+`${+r[1]}.${r[2][0]}` );
  if (/-27135(?=-|$)/.test(m)) return fmtMm(2.7, 13.5);
  if (/-2712(?=-|$)/.test(m)) return fmtMm(2.7, 12);
  return undefined;
}
// Morceaux du modèle qui ne changent pas le produit (conditionnement, région, révision d'emballage)
const PACKAGING = /\((?:e?f|o-std|std|t|c|eu|europe bv)\)|\/(?:e?f|o-std|std|eu)\b|\(europe bv\)|\/europe bv|-?\(o-std\)/gi;

export function variantInfo(brand, model, name) {
  const couleur = couleurDe(model, name);
  const objectif = objectifDe(model);
  let m = model.replace(PACKAGING, '').replace(/e?F(?=[)/]|$)/g, '');
  m = m.replace(/\(\d{1,2}(?:[.,]\d)?\/\d{1,2}(?:[.,]\d)?\s?(?:mm)?\)/gi, '');
  // Retire couleur et objectif du modèle
  m = m.replace(/\(?\d{1,2}(?:[.,]\d)?\s?-\s?\d{1,2}(?:[.,]\d)?\s?mm\)?/gi, '').replace(/\(?\d{1,2}(?:[.,]\d{1,2})?\s?mm\)?/gi, '');
  m = m.replace(/-0\d{3}b?(?=-|$|\s)/gi, '').replace(/-(27135|2712)(?=-|$)/g, '');
  m = m.replace(/[(/\s-]*(black|white|blk|noir|blanc|zwart|wit|grey|gray|graphite|oyster|oyste|fog|ivory|olive|sand|bl)\)?(?=$|[\s)/-])/gi, '');
  m = m.replace(/-[bw](?=\s|$)/gi, '').replace(/[-/(]\(?[bw]\)?$/i, '').replace(/\(\s*\)/g, '').replace(/[\s\-/]+$/g, '').trim();
  let base = m, version;
  if (brand === 'Hikvision') {
    const r = m.match(/^(DS-[0-9A-Z]+?)(?:-([A-Z0-9/().+-]+))?$/i);
    if (r) { base = r[1]; version = r[2]?.replace(/[()]/g, '').replace(/^-|-$/g, '') || undefined; }
  } else if (brand === 'Dahua') {
    const r = m.replace(/^DHI-/i, 'DH-').match(/^(DH-[A-Z]+-[0-9A-Z]+?)(?:-(.+))?$/i);
    if (r) { base = r[1]; version = r[2]?.replace(/-?S\d$/i, '').replace(/^-|-$/g, '') || undefined; }
  }
  // Objectif fixe et zoom motorisé / varifocal : deux fiches distinctes (prix et usage très différents)
  const zoom = /–|\+|-z[a-z]*s?\b|-z-|zoom|motoris|varifocal|\bvf\b/i.test(`${objectif ?? ''} ${model}`) && !/^Double/.test(objectif ?? '');
  // Enregistreur avec PoE intégré (/4P, -8P, -P, 16PAC…) et sans PoE : deux fiches distinctes
  const poe = /NVR|NXI|\bNI-|-E\d{2}NI/i.test(model) && /[-/]\d{0,2}H?P(\b|[-(/])|\d{1,2}PAC\b/i.test(model);
  return { group: `${brand}|${norm(base).replace(/[^a-z0-9]+/g, '')}${zoom ? '|zoom' : ''}${poe ? '|poe' : ''}`, couleur, objectif, version };
}

// --- Seconde passe : nettoyage des groupes ----------------------------------------------
const STOP = new Set('de du des la le les et en avec pour a au aux un une sans fil camera reseau noir noire blanc blanche black white objectif fixe mm'.split(' '));
const words = (s) => new Set(norm(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+(mm)?$/.test(w)));
const jaccard = (a, b) => { let i = 0; for (const w of a) if (b.has(w)) i++; return i / (a.size + b.size - i || 1); };

/** products : [{ ref, brand, model, name, price, … }] → ajoute group, variant { couleur, objectif, version, hint } ; retire les doublons. */
export function buildVariants(products) {
  const groups = new Map();
  for (const p of products) {
    const v = variantInfo(p.brand, p.model ?? '', p.name);
    p.group = v.group; p.variant = { couleur: v.couleur, objectif: v.objectif, version: v.version };
    (groups.get(v.group) ?? groups.set(v.group, []).get(v.group)).push(p);
  }
  const keep = new Set();
  for (const [key, list] of groups) {
    // Découpe si les noms sont trop différents (deux produits distincts sous un même préfixe de modèle)
    const clusters = [];
    for (const p of list.sort((a, b) => a.price - b.price)) {
      const w = words(p.name);
      const c = clusters.find((c) => jaccard(c.w, w) >= 0.45);
      if (c) c.items.push(p); else clusters.push({ w, items: [p] });
    }
    clusters.forEach((c, i) => {
      const items = c.items;
      if (i > 0) items.forEach((p) => (p.group = `${key}#${i}`));
      // Hikvision / Dahua : sans mention de couleur = blanc, si une version noire existe
      if (items.some((p) => p.variant.couleur === 'Noir')) items.forEach((p) => (p.variant.couleur ??= 'Blanc'));
      // Doublons (mêmes options) : on garde le moins cher
      const seen = new Set();
      for (const p of items) {
        const sig = `${p.variant.couleur}|${p.variant.objectif}|${p.variant.version}`;
        if (items.length > 1 && seen.has(sig)) continue;
        seen.add(sig); keep.add(p);
      }
      const kept = items.filter((p) => keep.has(p));
      // Options inutiles (identiques pour toutes les déclinaisons) : retirées
      for (const k of ['couleur', 'objectif', 'version']) {
        const vals = new Set(kept.map((p) => p.variant[k] ?? ''));
        if (vals.size <= 1) kept.forEach((p) => delete p.variant[k]);
      }
      // Indice lisible pour les versions : mots présents seulement dans les noms de cette version
      if (kept.some((p) => p.variant.version)) {
        const byVersion = new Map();
        for (const p of kept) (byVersion.get(p.variant.version) ?? byVersion.set(p.variant.version, new Set()).get(p.variant.version)).add(p);
        const vw = new Map([...byVersion].map(([v, ps]) => [v, new Set([...ps].flatMap((p) => [...words(p.name)]))]));
        const brandW = words(kept[0].brand);
        for (const p of kept) {
          const others = new Set([...vw].filter(([v]) => v !== p.variant.version).flatMap(([, w]) => [...w]));
          const own = [...words(p.name)].filter((w) => !others.has(w) && !brandW.has(w) && !['comprend', 'serie', 'series', 'kit'].includes(w));
          const orig = p.name.replace(/[.,;:()]/g, ' ').split(/\s+/).filter((w) => own.includes(norm(w).replace(/[^a-z0-9]+/g, '')));
          if (orig.length) p.variant.hint = [...new Set(orig)].slice(0, 4).join(' ');
        }
      }
      if (kept.length === 1) { delete kept[0].variant; }
      for (const p of kept) if (p.variant && !Object.keys(p.variant).length) delete p.variant;
    });
  }
  return products.filter((p) => keep.has(p));
}
