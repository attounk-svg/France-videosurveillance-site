#!/usr/bin/env node
// Importe le tarif CSV Smart SD (ou d'un autre fournisseur) et génère src/data/catalog.json.
//
//   npm run import-csv                       → utilise scripts/import-config.json
//   npm run import-csv -- autre-fichier.csv  → autre fichier source
//
// Étapes :
//   1. lecture du CSV (UTF-8 ou Windows-1252, séparateur ; , ou tabulation, champs sur plusieurs lignes)
//   2. classement automatique dans les catégories de la boutique (règles de import-config.json)
//   3. calcul du prix de vente TTC (prix net × coefficient × TVA, plafonné au prix public)
//   4. filtre par data/selection.csv (le « tri » : les produits que vous voulez vendre)
//   5. écriture de src/data/catalog.json + d'un rapport complet data/fournisseur/rapport-import.csv
//      (tous les produits, avec catégorie, prix d'achat et de vente : à ouvrir dans Excel pour faire le tri).
//      Le rapport contient vos prix d'achat : il n'est jamais versionné (voir .gitignore).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { buildVariants } from './variantes.mjs';

const root = new URL('..', import.meta.url);
const cfg = JSON.parse(readFileSync(new URL('scripts/import-config.json', root), 'utf8'));
const src = process.argv[2] ?? cfg.fichier;

function readText(path) {
  const buf = readFileSync(path);
  const utf8 = buf.toString('utf8');
  return (utf8.includes('�') ? new TextDecoder('windows-1252').decode(buf) : utf8).replace(/^﻿/, '');
}
function parseCsv(text) {
  const first = text.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell); if (row.some((v) => v.trim())) rows.push(row);
  const [head, ...body] = rows;
  // En-têtes en double (ex. « Action », « Remise ») : on garde la première occurrence.
  const keys = head.map((h) => h.trim());
  return body.map((r) => { const o = {}; keys.forEach((k, i) => { if (!(k in o)) o[k] = (r[i] ?? '').trim(); }); return o; });
}

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
  .replace(/\s+/g, ' ').trim();
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/\s|€/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const round90 = (n) => (cfg.arrondi90 ? Math.max(Math.ceil(n) - 0.1, 0.9) : Math.round(n * 100) / 100);
const round2 = (n) => Math.round(n * 100) / 100;
const col = (row, key) => (cfg.colonnes[key] ? decode(row[cfg.colonnes[key]] ?? '') : '');

const rules = cfg.regles.map((r) => ({ ...r, si: r.si.map((k) => new RegExp(k)), sauf: (r.sauf ?? []).map((k) => new RegExp(k)) }));
function classify(text) {
  const t = norm(text);
  for (const r of rules) if (r.si.some((k) => k.test(t)) && !r.sauf.some((k) => k.test(t))) return r.categorie;
  return cfg.categorieParDefaut ?? null;
}
function brandName(raw) {
  if (cfg.marques?.[raw]) return cfg.marques[raw];
  return raw === raw.toUpperCase() && raw.length > 3 ? raw.charAt(0) + raw.slice(1).toLowerCase() : raw;
}
// Nom court lisible tiré de la description : sans la marque en tête, coupé proprement vers 80 caractères.
function shortName(desc, brand, model) {
  let d = desc.replace(new RegExp(`^(${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|[A-Za-z]+)\\s*[,:-]?\\s*`, 'i'), (m) => (norm(m).startsWith(norm(brand).slice(0, 4)) ? '' : m));
  d = d.split(/(?<=[a-z0-9)])\.\s/i)[0];
  if (d.length > 80) { const cut = d.slice(0, 80); d = cut.slice(0, Math.max(cut.lastIndexOf(','), cut.lastIndexOf(' '), 40)).replace(/[,;:\s-]+$/, ''); }
  d = d.charAt(0).toUpperCase() + d.slice(1);
  return d || model;
}
const csvCell = (v) => (/[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));

if (!existsSync(src)) {
  console.error(`Fichier introuvable : ${src}\nDéposez le CSV fournisseur à cet endroit (ou passez son chemin en argument).`);
  process.exit(1);
}
const rows = parseCsv(readText(src));
const missing = Object.entries(cfg.colonnes).filter(([, h]) => h && !(h in rows[0]));
if (missing.length) {
  console.error('Colonnes absentes du CSV :', missing.map(([k, h]) => `${k} → "${h}"`).join(', '));
  console.error('Colonnes disponibles :', Object.keys(rows[0]).join(' | '));
  process.exit(1);
}

// Photos Smart SD (npm run images) : { ref: url | null }
const readJson = (f) => (existsSync(new URL(f, root)) ? JSON.parse(readFileSync(new URL(f, root), 'utf8')) : {});
const IMAGES = readJson('data/images-smartsd.json');
// Photos reprises des sites fabricants quand Smart SD n'en a pas (fichiers dans public/produits/)
const FABRICANTS = readJson('data/images-fabricants.json');
// Version blanche sans photo en blanc : photo d'un modèle similaire en blanc (ref → ref du modèle similaire)
const SIMILAIRES = readJson('data/images-similaires.json');

const selection = new Map();
if (cfg.selection && existsSync(cfg.selection)) for (const r of parseCsv(readText(cfg.selection))) if (r.ref) selection.set(r.ref.trim(), r);

const out = []; const report = [];
const stats = { total: 0, exclus: 0, sansPrix: 0, horsSelection: 0 };
const seen = new Set();
for (const r of rows) {
  const ref = col(r, 'ref'); if (!ref || seen.has(ref)) continue;
  seen.add(ref); stats.total++;
  const sel = selection.get(ref);
  const brand = brandName(col(r, 'marque'));
  const model = col(r, 'modele');
  const description = col(r, 'description') || col(r, 'descriptionSecours');
  let category = (sel?.categorie || '').trim() || classify(`${description} ${model}`);
  if (category === 'cameras' && cfg.camerasMarques && !cfg.camerasMarques.includes(brand)) category = 'accessoires';
  if (cfg.categoriesParMarque?.[brand]?.[category]) category = cfg.categoriesParMarque[brand][category];
  // Ajax : tout ce qui est rouge appartient à la gamme incendie (Type4 Hub 4G Red, ReX Red…)
  if (brand === 'Ajax' && category && category !== 'exclure' && /\b(red|rouge)\b/i.test(`${model} ${description}`)) category = 'incendie';
  // Références retirées à la main (doublons quasi identiques…), voir import-config.json
  if (cfg.exclureRefs?.some((x) => x.ref === ref)) category = 'exclure';
  const buy = num(col(r, 'prixAchatHT'));
  const publicHT = num(col(r, 'prixPublicHT'));
  const coef = cfg.coefficientsParMarque?.[brand] ?? cfg.coefficient;
  let price = num(sel?.prix_ttc) ?? num(col(r, 'prixPublicTTC'));
  if (!price && buy) {
    price = round90(buy * coef * (1 + cfg.tva));
    if (cfg.plafondPrixPublic && publicHT && price > publicHT * (1 + cfg.tva)) price = round2(publicHT * (1 + cfg.tva));
  }
  const name = shortName(description, brand, model);
  report.push([ref, brand, model, name, category ?? '', buy ?? '', publicHT ?? '', price ?? '', selection.size ? (sel ? 'oui' : '') : '', description]);

  if (category === 'exclure' || !category) { stats.exclus++; continue; }
  if (!price) { stats.sansPrix++; continue; }
  if (selection.size && !sel) { stats.horsSelection++; continue; }
  const f = cfg.filtres ?? {};
  if (!selection.size && ((f.marques?.length && !f.marques.includes(brand)) || price < (f.prixMinTTC ?? 0) || (f.categories?.length && !f.categories.includes(category)))) { stats.horsSelection++; continue; }
  out.push({
    ref, name, brand, model, category, price,
    stock: null,
    short: description.split(/(?<=[a-z0-9)])\.\s/i)[0].slice(0, 160),
    description,
    ...((IMAGES[ref] || FABRICANTS[ref] || col(r, 'image')) && { image: IMAGES[ref] || FABRICANTS[ref] || col(r, 'image') }),
  });
}

// Déclinaisons (couleur, objectif, version) regroupées sous une même fiche ; doublons d'emballage retirés
const before = out.length;
// Dahua : la version « HS » (boîtier compact) d'un enregistreur est quasi identique à la version normale → on ne garde que la normale
const modeles = new Set(out.map((p) => p.model));
const hsRetires = out.filter((p) => p.brand === 'Dahua' && /^(DHI?-)?NVR\d{4}HS-/.test(p.model ?? '') && modeles.has(p.model.replace(/(NVR\d{4})HS-/, '$1-')));
for (const p of hsRetires) out.splice(out.indexOf(p), 1);
if (hsRetires.length) console.log(`Doublons « HS » Dahua retirés : ${hsRetires.map((p) => p.model).join(', ')}`);
for (const p of out) {
  const de = SIMILAIRES[p.ref]; if (!de || p.image) continue;
  const src = out.find((x) => x.ref === de);
  if (src?.image) { p.image = src.image; p.photoSimilaire = true; } else console.log(`Photo similaire introuvable pour ${p.ref} (modèle ${de} absent ou sans photo)`);
}
let final = buildVariants(out);
// Règle de Kellian : aucun produit sans photo. Une fiche dont aucune déclinaison n'a de photo n'est pas mise en vente.
const sansPhoto = [];
if (cfg.exigerPhoto !== false) {
  const avecPhoto = new Set(final.filter((p) => p.image).map((p) => p.group));
  for (const p of final) if (!avecPhoto.has(p.group)) sansPhoto.push(p);
  final = final.filter((p) => avecPhoto.has(p.group));
}
const nGroups = new Set(final.map((p) => p.group)).size;
writeFileSync(new URL('src/data/catalog.json', root), JSON.stringify({ demo: false, source: src.split('/').pop(), generatedAt: new Date().toISOString(), products: final }) + '\n');
if (cfg.rapport) {
  const head = ['ref', 'marque', 'modele', 'nom', 'categorie', 'prix_achat_ht', 'prix_public_ht', 'prix_vente_ttc', 'selectionne', 'description'];
  writeFileSync(cfg.rapport, '﻿' + [head, ...report].map((l) => l.map(csvCell).join(';')).join('\r\n') + '\r\n');
}
const byCat = final.reduce((m, p) => ((m[p.category] = (m[p.category] ?? 0) + 1), m), {});
console.log(`${stats.total} produits lus dans ${src}`);
console.log(`→ ${final.length} importés dans src/data/catalog.json (${nGroups} fiches produit, ${before - final.length} doublons retirés)`, byCat);
if (sansPhoto.length) console.log(`Sans photo, retirés de la vente (${sansPhoto.length}) :`, sansPhoto.map((p) => `${p.ref} ${p.brand} ${p.model}`).join(' · '));
console.log(`Écartés : ${stats.exclus} (licences, logiciels…), ${stats.sansPrix} (sans prix), ${stats.horsSelection} (hors sélection / filtres)`);
if (cfg.rapport) console.log(`Rapport complet (avec prix d'achat, ne pas publier) : ${cfg.rapport}`);
