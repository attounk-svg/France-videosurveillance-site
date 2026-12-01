// Index du catalogue complet (une entrée par fiche) pour la page /recherche.
import type { APIRoute } from 'astro';
import { GROUPS, toItem } from '../lib/catalog';
import { categoryName } from '../data/site';

export const GET: APIRoute = () => Response.json(GROUPS.map((g) => ({ ...toItem(g), short: undefined, cat: categoryName(g.category) })));
