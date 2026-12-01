// Données légères d'une catégorie, chargées par la page catégorie pour filtrer / trier / paginer.
import type { APIRoute } from 'astro';
import { CATEGORIES } from '../../data/site';
import { byCategory, toItem } from '../../lib/catalog';

export function getStaticPaths() { return CATEGORIES.map((c) => ({ params: { slug: c.slug } })); }
export const GET: APIRoute = ({ params }) => Response.json(byCategory(params.slug!).map(toItem));
