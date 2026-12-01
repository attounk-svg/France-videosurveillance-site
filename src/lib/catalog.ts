// Accès au catalogue (src/data/catalog.json, généré par `npm run import-csv`).
import data from '../data/catalog.json';
import { CATEGORIES } from '../data/site';

export interface Product {
  ref: string;
  name: string;
  brand: string;
  /** Référence fabricant (ex. DS-2CD2047G2H-LIU). */
  model?: string;
  category: string;
  /** Prix de vente TTC en euros. */
  price: number;
  oldPrice?: number;
  /** null = stock inconnu (affiché « Sur commande »). */
  stock?: number | null;
  short?: string;
  description?: string;
  specs?: Record<string, string>;
  /** URL d'image (fournisseur) ou chemin dans /public. */
  image?: string;
}

export const IS_DEMO: boolean = data.demo;

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const productSlug = (p: Product) => `${slugify(p.name)}-${slugify(p.ref)}`;
export const productUrl = (p: Product) => `/produit/${productSlug(p)}`;

const validCats = new Set<string>(CATEGORIES.map((c) => c.slug));
export const PRODUCTS: Product[] = (data.products as Product[]).filter((p) => validCats.has(p.category) && p.price > 0);

export const byCategory = (slug: string) => PRODUCTS.filter((p) => p.category === slug);
export const findByRef = (ref: string) => PRODUCTS.find((p) => p.ref === ref);
export const brandsOf = (list: Product[]) => [...new Set(list.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));

export const fmtPrice = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
export const discount = (p: Product) => (p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);

/** Version légère d'un produit pour les listes chargées côté navigateur. */
export const toItem = (p: Product) => ({
  ref: p.ref, name: p.name, brand: p.brand, model: p.model, price: p.price, oldPrice: p.oldPrice,
  short: p.short && p.short !== p.name ? p.short.slice(0, 110) : undefined, image: p.image, url: productUrl(p), stock: p.stock ?? null,
});
