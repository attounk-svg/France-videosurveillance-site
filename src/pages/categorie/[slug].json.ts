// Données légères d'une catégorie (une entrée par fiche), chargées par la page catégorie pour filtrer / trier / paginer.
import type { APIRoute } from 'astro';
import { CATEGORIES } from '../../data/site';
import { groupsByCategory, toItem, facetsOf } from '../../lib/catalog';

export function getStaticPaths() { return CATEGORIES.map((c) => ({ params: { slug: c.slug } })); }
export const GET: APIRoute = ({ params }) => Response.json(groupsByCategory(params.slug!).map((g) => ({ ...toItem(g), ...facetsOf(g) })));
