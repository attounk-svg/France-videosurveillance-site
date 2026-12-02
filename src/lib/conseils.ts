import { getCollection } from 'astro:content';
import { groupsByCategory, facetsOf, type Group } from './catalog';

export const articles = async () =>
  (await getCollection('conseils', (a) => !a.data.brouillon)).sort((a, b) => +b.data.date - +a.data.date);

/** Produit du catalogue le moins cher qui correspond aux filtres (ex. { forme: 'Tourelle', techno: 'IP' }). */
export function pick(categorie: string, filtres: Record<string, string | number>): Group | undefined {
  return groupsByCategory(categorie)
    .filter((g) => g.main.image && Object.entries(filtres).every(([k, v]) => (facetsOf(g) as Record<string, unknown>)[k] === v))
    .sort((a, b) => a.minPrice - b.minPrice)[0];
}

export const fmtDate = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
/** Temps de lecture estimé (≈ 220 mots / minute). */
export const readingTime = (body = '') => Math.max(2, Math.round(body.split(/\s+/).length / 220));
