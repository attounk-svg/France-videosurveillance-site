// Données légères d'une catégorie (une entrée par fiche) pour filtrer / trier / paginer côté navigateur.
import type { APIRoute } from 'astro';
import { CATEGORIES, categoryName } from '../../data/site';
import { groupsByCategory, toItem, facetsOf } from '../../lib/catalog';

export function getStaticPaths() { return CATEGORIES.map((c) => ({ params: { slug: c.slug } })); }
export const GET: APIRoute = ({ params }) => Response.json(groupsByCategory(params.slug!).map((g) => ({ ...toItem(g), ...facetsOf(g), cat: categoryName(g.category) })));
