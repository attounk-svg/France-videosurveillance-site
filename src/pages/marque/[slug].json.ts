import type { APIRoute } from 'astro';
import { BRANDS, toItem, facetsOf } from '../../lib/catalog';
import { categoryName } from '../../data/site';
export function getStaticPaths() { return BRANDS.map((b) => ({ params: { slug: b.slug } })); }
export const GET: APIRoute = ({ params }) => Response.json(BRANDS.find((b) => b.slug === params.slug)!.groups.map((g) => ({ ...toItem(g), ...facetsOf(g), cat: categoryName(g.category) })));
