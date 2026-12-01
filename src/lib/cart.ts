// Panier côté navigateur (localStorage). Les prix stockés servent à l'affichage :
// le serveur (/api/checkout) recalcule tout à partir du catalogue avant le paiement.
export interface CartLine { ref: string; qty: number; name: string; price: number; url: string; image?: string; max?: number | null; }

const KEY = 'fvs-cart-v1';
const EVENT = 'fvs-cart';

export function lines(): CartLine[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function save(l: CartLine[]) {
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* navigation privée */ }
  window.dispatchEvent(new Event(EVENT));
}
const cap = (qty: number, max?: number | null) => Math.max(0, Math.min(qty, max ?? 99, 99));

export function add(item: Omit<CartLine, 'qty'>, qty = 1) {
  const l = lines();
  const found = l.find((x) => x.ref === item.ref);
  if (found) { Object.assign(found, item); found.qty = cap(found.qty + qty, item.max); }
  else l.push({ ...item, qty: cap(qty, item.max) });
  save(l.filter((x) => x.qty > 0));
}
export function setQty(ref: string, qty: number) {
  save(lines().map((x) => (x.ref === ref ? { ...x, qty: cap(qty, x.max) } : x)).filter((x) => x.qty > 0));
}
export const clear = () => save([]);
export const count = () => lines().reduce((s, x) => s + x.qty, 0);
export const subtotal = () => lines().reduce((s, x) => s + x.qty * x.price, 0);

export function onChange(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', (e) => { if (e.key === KEY) fn(); });
}

export const fmt = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export function toast(msg: string) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout((toast as any)._t);
  (toast as any)._t = setTimeout(() => t!.classList.remove('show'), 2400);
}
