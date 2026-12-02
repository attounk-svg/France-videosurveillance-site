// Rendu d'une carte produit côté navigateur (recherche, catégories) : même HTML que ProductCard.astro.
import { fmt } from './cart';
export type Item = {
  ref: string; name: string; brand: string; model?: string; cat?: string; price: number; oldPrice?: number; short?: string;
  image?: string; url: string; stock: number | null; from?: boolean; opts?: string; models?: string;
  res?: number; forme?: string; techno?: string; designation?: string; kb?: string; serie?: string; gamme?: string;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ht = (n: number) => fmt(Math.round((n / 1.2) * 100) / 100);

export function card(p: Item): string {
  const off = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  const data = esc(JSON.stringify({ ref: p.ref, name: p.name, price: p.price, url: p.url, image: p.image, max: p.stock }));
  const btn = p.opts
    ? `<a class="btn btn-dark btn-sm" href="${p.url}">Choisir</a>`
    : `<button type="button" class="btn btn-dark btn-sm" data-add="${data}" ${p.stock === 0 ? 'disabled' : ''}>${p.stock === 0 ? 'Épuisé' : 'Ajouter'}</button>`;
  return `<article class="pcard">
    <div class="pcard-media">${off ? `<span class="badge-promo">-${off} %</span>` : ''}
      ${p.image ? `<img class="pimg" src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : `<div class="noimg"><img src="/symbole.png" alt=""></div>`}</div>
    <div class="pcard-body">
      <span class="pcard-brand">${esc(p.brand || p.cat || '')}${p.model && !p.opts ? `<span class="pcard-ref"> · ${esc(p.model)}</span>` : ''}</span>
      <h3><a href="${p.url}">${esc(p.name)}</a></h3>
      ${p.serie ? `<span class="pcard-serie${p.gamme === 'Pro Series' ? ' pro' : ''}">${esc(p.gamme ?? '')} · ${esc(p.serie)}</span>` : ''}
      ${p.opts ? `<span class="pcard-opts">${esc(p.opts)}</span>` : ''}
      ${p.kb ? `<span class="pcard-kb${p.kb === 'Compatible badge' ? '' : ' no'}">${p.kb === 'Compatible badge' ? '✓ Compatible badge' : 'Code uniquement (sans badge)'}</span>` : ''}
      ${p.designation && p.designation !== p.name ? `<p>${esc(p.designation)}</p>` : p.short ? `<p>${esc(p.short)}</p>` : ''}
      <div class="pcard-foot"><span class="price">${p.from ? '<small>dès </small>' : ''}${fmt(p.price)}${off ? `<s>${fmt(p.oldPrice!)}</s>` : ''}<span class="ht">${ht(p.price)} HT</span></span>
      ${btn}</div>
    </div></article>`;
}
