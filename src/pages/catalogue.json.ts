// Index léger du catalogue, utilisé par la page /recherche (généré au build).
import type { APIRoute } from 'astro';
import { PRODUCTS, productUrl } from '../lib/catalog';
import { categoryName } from '../data/site';

export const GET: APIRoute = () =>
  Response.json(PRODUCTS.map((p) => ({
    ref: p.ref, name: p.name, brand: p.brand, cat: categoryName(p.category), price: p.price,
    oldPrice: p.oldPrice, short: p.short, image: p.image, url: productUrl(p), stock: p.stock ?? null,
  })));
