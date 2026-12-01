// Index du catalogue complet pour la page /recherche (généré au build).
import type { APIRoute } from 'astro';
import { PRODUCTS, toItem } from '../lib/catalog';
import { categoryName } from '../data/site';

export const GET: APIRoute = () => Response.json(PRODUCTS.map((p) => ({ ...toItem(p), short: undefined, cat: categoryName(p.category) })));
