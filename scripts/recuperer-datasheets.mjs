#!/usr/bin/env node
// Télécharge la fiche technique (datasheet PDF du fabricant) de chaque produit du catalogue depuis smartsd.com.
// Les documents ne sont visibles qu'avec le compte Smart SD de Camepro : dans le cloud, le cookie de connexion
// est ajouté par le proxy (secret réseau « smartsd.com », en-tête Cookie) ; lancer avec NODE_USE_ENV_PROXY=1.
//   node scripts/recuperer-datasheets.mjs            → produits sans fiche officielle (src/data/fiches-officielles.json)
//   node scripts/recuperer-datasheets.mjs --tout     → tout le catalogue
//   node scripts/recuperer-datasheets.mjs --refs 20503159,20321295
// PDF : data/fournisseur/datasheets/<ref>.pdf (non versionné). Liste : data/datasheets-smartsd.json
//   { ref: { fichier, titre, documents: [titres] } | null (aucune fiche technique) }.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const OUT = new URL('data/datasheets-smartsd.json', root);
const DIR = new URL('data/fournisseur/datasheets/', root);
mkdirSync(DIR, { recursive: true });
const UA = 'Mozilla/5.0 (compatible; FVS-datasheet-sync/1.0)';
const CONCURRENCY = 2, PAUSE_MS = 400;
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };

const catalog = JSON.parse(readFileSync(new URL('src/data/catalog.json', root), 'utf8')).products;
const officielles = JSON.parse(readFileSync(new URL('src/data/fiches-officielles.json', root), 'utf8'));
const known = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
let todo = catalog.map((p) => p.ref);
if (arg('--refs')) todo = arg('--refs').split(',');
else if (!process.argv.includes('--tout')) todo = todo.filter((r) => !(r in officielles));
if (!process.argv.includes('--refaire')) todo = todo.filter((r) => !(r in known) || (known[r] && !existsSync(new URL(`${r}.pdf`, DIR))));
console.log(`${todo.length} produits à vérifier sur smartsd.com`);
if (!todo.length) process.exit(0);

const sitemap = await (await fetch('https://smartsd.com/sitemaps/sitemap-products-fr-1.xml', { headers: { 'User-Agent': UA } })).text();
const pages = new Map([...sitemap.matchAll(/<loc>(https:\/\/smartsd\.com\/fr\/produit\/(\d+)\/[^<]+)<\/loc>/g)].map((m) => [m[2], m[1]]));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = () => writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(known).sort()), null, 0).replace(/,"(\d)/g, ',\n"$1') + '\n');

// Ordre de préférence : fiche technique en français, puis anglais, puis toute autre « fiche technique / datasheet ».
const score = (t) => {
  const s = t.toLowerCase();
  if (!/fiche technique|datasheet|data sheet|spec/.test(s)) return 0;
  return /\(fr\)|fran/.test(s) ? 3 : /\(en\)|eng/.test(s) ? 2 : 1;
};

let loggedOut = 0;
async function get(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'fr' } });
      if (res.status === 429 || res.status >= 500) { await sleep(5000 * (attempt + 1)); continue; }
      return res;
    } catch { await sleep(3000); }
  }
  return null;
}

async function one(ref) {
  const url = pages.get(ref) ?? `https://smartsd.com/fr/produit/${ref}/x`;
  const res = await get(url);
  if (!res || !res.ok) return;
  const html = await res.text();
  if (!/remember_client|Déconnexion|logout/i.test(html) && !html.includes('product/download')) loggedOut++;
  const docs = [...html.matchAll(/<a href="(https:\/\/smartsd\.com\/product\/download\/[^"]+)"[^>]*title="([^"]*)"/g)]
    .map((m) => ({ url: m[1], titre: m[2].replace(/&amp;/g, '&') }));
  const uniq = [...new Map(docs.map((d) => [d.titre + d.url, d])).values()];
  const best = uniq.filter((d) => score(d.titre)).sort((a, b) => score(b.titre) - score(a.titre))[0];
  if (!best) { known[ref] = uniq.length ? { fichier: null, titre: null, documents: uniq.map((d) => d.titre) } : null; return; }
  const pdf = await get(best.url);
  if (!pdf || !pdf.ok) return;
  const buf = Buffer.from(await pdf.arrayBuffer());
  if (buf.subarray(0, 4).toString() !== '%PDF') return;
  writeFileSync(new URL(`${ref}.pdf`, DIR), buf);
  const nom = (pdf.headers.get('content-disposition') ?? '').match(/filename="?([^";]+)/)?.[1] ?? null;
  known[ref] = { fichier: nom, titre: best.titre, documents: uniq.map((d) => d.titre) };
}

let done = 0;
const queue = [...todo];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (queue.length) {
    await one(queue.shift());
    if (++done % 50 === 0) { save(); console.log(`${done}/${todo.length}`); }
    if (loggedOut > 20 && done < 40) { console.error('Pas de documents visibles : le cookie Smart SD est sans doute expiré.'); process.exit(1); }
    await sleep(PAUSE_MS);
  }
}));
save();
const res = todo.map((r) => known[r]);
console.log(`Terminé : ${res.filter((k) => k?.fichier !== undefined && k?.titre).length} fiches techniques téléchargées, `
  + `${res.filter((k) => k === null || (k && !k.titre)).length} produits sans fiche technique, ${res.filter((k) => k === undefined).length} erreurs.`);
