// Rendu d'une carte produit côté navigateur (recherche, catégories) : même HTML que ProductCard.astro.
import { fmt } from './cart';
export type Item = { ref: string; name: string; brand: string; model?: string; cat?: string; price: number; oldPrice?: number; short?: string; image?: string; url: string; stock: number | null };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function card(p: Item): string {
  const off = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  const data = esc(JSON.stringify({ ref: p.ref, name: p.name, price: p.price, url: p.url, image: p.image, max: p.stock }));
  return `<article class="pcard">
    <div class="pcard-media">${off ? `<span class="badge-promo">-${off} %</span>` : ''}
      ${p.image ? `<img class="pimg" src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : `<div class="noimg"><img src="/symbole.png" alt=""></div>`}</div>
    <div class="pcard-body">
      <span class="pcard-brand">${esc(p.brand || p.cat || '')}</span>
      <h3><a href="${p.url}">${esc(p.name)}</a></h3>
      ${p.short ? `<p>${esc(p.short)}</p>` : ''}
      <div class="pcard-foot"><span class="price">${fmt(p.price)}${off ? `<s>${fmt(p.oldPrice!)}</s>` : ''}</span>
      <button type="button" class="btn btn-dark btn-sm" data-add="${data}" ${p.stock === 0 ? 'disabled' : ''}>${p.stock === 0 ? 'Épuisé' : 'Ajouter'}</button></div>
    </div></article>`;
}
