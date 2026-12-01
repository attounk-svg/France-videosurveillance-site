#!/usr/bin/env node
// Importe le catalogue CSV du fournisseur et génère src/data/catalog.json.
//
//   npm run import-csv                      → utilise scripts/import-config.json
//   npm run import-csv -- autre-fichier.csv → autre fichier source
//
// Le tri des produits à vendre se fait dans data/selection.csv (une référence par ligne,
// avec en option un prix TTC imposé et un ancien prix barré). Si ce fichier est vide,
// TOUS les produits des catégories reconnues sont importés.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const cfg = JSON.parse(readFileSync(new URL('scripts/import-config.json', root), 'utf8'));
const src = process.argv[2] ?? cfg.fichier;

// Lecture tolérante : UTF-8 ou Windows-1252 (exports Excel), séparateur ; , ou tabulation.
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
  const keys = head.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/\s|€/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const round90 = (n) => (cfg.arrondi90 ? Math.max(Math.ceil(n) - 0.1, 0.9) : Math.round(n * 100) / 100);
const col = (row, key) => (cfg.colonnes[key] ? row[cfg.colonnes[key]] ?? '' : '');

function mapCategory(family) {
  const f = family.toLowerCase();
  for (const [k, v] of Object.entries(cfg.categories)) if (f.startsWith(k.toLowerCase()) || f.includes(k.toLowerCase())) return v;
  return null;
}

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

// Sélection (tri) : ref;prix_ttc;ancien_prix_ttc
const selection = new Map();
if (cfg.selection && existsSync(cfg.selection)) {
  for (const r of parseCsv(readText(cfg.selection))) if (r.ref) selection.set(r.ref, r);
}

const out = []; const skipped = { categorie: 0, prix: 0, selection: 0 };
for (const r of rows) {
  const ref = col(r, 'ref'); if (!ref) continue;
  const sel = selection.get(ref);
  if (selection.size && !sel) { skipped.selection++; continue; }
  const category = mapCategory(col(r, 'categorie'));
  if (!category) { skipped.categorie++; continue; }
  const buy = num(col(r, 'prixAchatHT'));
  const pub = num(col(r, 'prixPublicTTC'));
  const price = num(sel?.prix_ttc) ?? pub ?? (buy ? round90(buy * cfg.coefficient * (1 + cfg.tva)) : null);
  if (!price) { skipped.prix++; continue; }
  const stock = num(col(r, 'stock'));
  const description = col(r, 'description');
  out.push({
    ref,
    name: col(r, 'nom'),
    brand: col(r, 'marque'),
    category,
    price,
    ...(num(sel?.ancien_prix_ttc) > price ? { oldPrice: num(sel.ancien_prix_ttc) } : {}),
    stock: stock === null ? null : Math.max(0, Math.floor(stock)),
    short: description.split(/(?<=[.!?])\s/)[0].slice(0, 140),
    description,
    image: col(r, 'image') || undefined,
  });
}

writeFileSync(new URL('src/data/catalog.json', root), JSON.stringify({ demo: false, generatedAt: new Date().toISOString(), products: out }, null, 2) + '\n');
console.log(`${out.length} produits importés dans src/data/catalog.json`);
console.log(`Ignorés : ${skipped.categorie} (catégorie non reconnue), ${skipped.prix} (sans prix)${selection.size ? `, ${skipped.selection} (hors sélection)` : ''}`);
