#!/usr/bin/env node
// Récupère l'adresse de la photo de chaque produit du catalogue sur smartsd.com
// (autorisation donnée par Smart SD à Camepro). Résultat : data/images-smartsd.json  { ref: url | null }.
// Seuls les produits absents du fichier sont interrogés ; `--tout` pour tout revérifier.
//   npm run images            (ou : npm run images -- --refs 20321824,20321851)
// Puis relancer `npm run import-csv` pour que les photos apparaissent sur le site.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const OUT = new URL('data/images-smartsd.json', root);
const UA = 'Mozilla/5.0 (compatible; FVS-image-sync/1.0)';
const CONCURRENCY = 2, PAUSE_MS = 400;

const catalog = JSON.parse(readFileSync(new URL('src/data/catalog.json', root), 'utf8')).products;
const known = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
// `--refs 123,456` : vérifie ces références même si elles ne sont pas (encore) au catalogue
// (un produit sans photo est retiré du catalogue à l'import : utile pour un produit ajouté à data/selection.csv)
const refsArg = process.argv.indexOf('--refs');
const todo = refsArg > 0 ? process.argv[refsArg + 1].split(',').map((r) => r.trim()).filter(Boolean)
  : catalog.map((p) => p.ref).filter((r) => process.argv.includes('--tout') || !(r in known));
console.log(`${catalog.length} produits au catalogue, ${todo.length} à vérifier sur smartsd.com`);
if (!todo.length) process.exit(0);

// Adresses des pages produit : sitemap FR de Smart SD (…/fr/produit/<ref>/<slug>)
const sitemap = await (await fetch('https://smartsd.com/sitemaps/sitemap-products-fr-1.xml', { headers: { 'User-Agent': UA } })).text();
const pages = new Map([...sitemap.matchAll(/<loc>(https:\/\/smartsd\.com\/fr\/produit\/(\d+)\/[^<]+)<\/loc>/g)].map((m) => [m[2], m[1]]));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let done = 0, found = 0;
const save = () => writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(known).sort()), null, 0).replace(/,"/g, ',\n"') + '\n');

async function one(ref) {
  const url = pages.get(ref);
  if (!url) { known[ref] = null; return; }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'fr' } });
      if (res.status === 429 || res.status >= 500) { await sleep(5000 * (attempt + 1)); continue; }
      const html = await res.text();
      // Première image du bloc photo de la fiche (l'image suivante est le bandeau de la marque)
      const block = html.slice(html.indexOf('product--image'), html.indexOf('product--image') + 1500);
      const m = block.match(/<img[^>]+src="(https:\/\/cdn\.smartsd\.com\/[^"]+\.(?:jpe?g|png|webp))"/i);
      known[ref] = m ? m[1] : null;
      if (m) found++;
      return;
    } catch { await sleep(3000); }
  }
}

const queue = [...todo];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (queue.length) {
    await one(queue.shift());
    if (++done % 50 === 0) { save(); console.log(`${done}/${todo.length} — ${found} photos trouvées`); }
    await sleep(PAUSE_MS);
  }
}));
save();
console.log(`Terminé : ${found} photos trouvées sur ${todo.length} produits vérifiés → data/images-smartsd.json`);
