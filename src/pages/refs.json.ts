// Index minimal des références en vente : { ref: [prix TTC, URL, nom, stock] }.
// Le panier s'en sert pour se remettre à jour (prix, liens) et retirer les produits qui ne sont plus vendus.
import type { APIRoute } from 'astro';
import { PRODUCTS, productUrl, fullName } from '../lib/catalog';

export const GET: APIRoute = () => Response.json(Object.fromEntries(PRODUCTS.map((p) => [p.ref, [p.price, productUrl(p), fullName(p), p.stock ?? null]])));
