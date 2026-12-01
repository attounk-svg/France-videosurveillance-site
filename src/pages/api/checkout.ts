// Fonction serveur (Vercel) : crée une session de paiement Stripe Checkout à partir du panier.
// Les prix sont TOUJOURS recalculés ici depuis le catalogue : le navigateur n'envoie que des références et quantités.
//
// Variable d'environnement (Vercel → Settings → Environment Variables) :
//   STRIPE_SECRET_KEY  clé secrète Stripe (sk_test_… pour les essais, sk_live_… en production)
//
// Stripe se charge de la page de paiement (CB, Apple Pay, Google Pay… selon le tableau de bord Stripe),
// de l'adresse de livraison, de l'e-mail de reçu et de la facture.
import type { APIRoute } from 'astro';
import { findByRef, fullName } from '../../lib/catalog';
import { SHIPPING, SITE_NAME } from '../../data/site';

export const prerender = false;

const env = (k: string): string | undefined =>
  (typeof process !== 'undefined' ? process.env[k] : undefined) ?? (import.meta.env as Record<string, string | undefined>)[k];
const cents = (n: number) => Math.round(n * 100);

export const POST: APIRoute = async ({ request, url }) => {
  const key = env('STRIPE_SECRET_KEY');
  if (!key) return Response.json({ error: "Le paiement en ligne n'est pas encore activé. Contactez-nous pour commander." }, { status: 503 });

  let body: { items?: { ref?: unknown; qty?: unknown }[] };
  try { body = await request.json(); } catch { return Response.json({ error: 'Requête invalide.' }, { status: 400 }); }
  const items = Array.isArray(body.items) ? body.items.slice(0, 100) : [];

  const lines = [];
  for (const it of items) {
    const p = typeof it.ref === 'string' ? findByRef(it.ref) : undefined;
    const qty = Math.floor(Number(it.qty));
    if (!p || !(qty >= 1 && qty <= 99)) continue;
    if (p.stock === 0) return Response.json({ error: `« ${p.name} » est épuisé. Retirez-le du panier pour continuer.` }, { status: 409 });
    if (p.stock != null && qty > p.stock) return Response.json({ error: `Il ne reste que ${p.stock} « ${p.name} » en stock.` }, { status: 409 });
    lines.push({ p, qty });
  }
  if (!lines.length) return Response.json({ error: 'Votre panier est vide.' }, { status: 400 });

  const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0);
  const shipping = subtotal >= SHIPPING.freeFrom ? 0 : SHIPPING.cost;

  const f = new URLSearchParams();
  f.set('mode', 'payment');
  f.set('locale', 'fr');
  f.set('success_url', `${url.origin}/commande-confirmee?session_id={CHECKOUT_SESSION_ID}`);
  f.set('cancel_url', `${url.origin}/panier`);
  f.set('billing_address_collection', 'required');
  f.set('phone_number_collection[enabled]', 'true');
  f.set('invoice_creation[enabled]', 'true');
  f.set('consent_collection[terms_of_service]', 'required');
  f.set('custom_text[terms_of_service_acceptance][message]', `J'accepte les [conditions générales de vente](${url.origin}/cgv) de ${SITE_NAME}.`);
  SHIPPING.countries.forEach((c, i) => f.set(`shipping_address_collection[allowed_countries][${i}]`, c));
  f.set('shipping_options[0][shipping_rate_data][type]', 'fixed_amount');
  f.set('shipping_options[0][shipping_rate_data][display_name]', shipping ? 'Livraison' : 'Livraison offerte');
  f.set('shipping_options[0][shipping_rate_data][fixed_amount][amount]', String(cents(shipping)));
  f.set('shipping_options[0][shipping_rate_data][fixed_amount][currency]', 'eur');
  lines.forEach(({ p, qty }, i) => {
    const k = `line_items[${i}]`;
    f.set(`${k}[quantity]`, String(qty));
    f.set(`${k}[price_data][currency]`, 'eur');
    f.set(`${k}[price_data][unit_amount]`, String(cents(p.price)));
    f.set(`${k}[price_data][product_data][name]`, fullName(p).slice(0, 250));
    f.set(`${k}[price_data][product_data][metadata][ref]`, p.ref);
    if (p.image?.startsWith('https://')) f.set(`${k}[price_data][product_data][images][0]`, p.image);
  });
  f.set('metadata[refs]', lines.map((l) => `${l.p.ref}×${l.qty}`).join(', ').slice(0, 500));

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: f,
  });
  const data = await res.json();
  if (!res.ok) {
    console.error('Stripe', res.status, data?.error?.message);
    return Response.json({ error: 'Le paiement est momentanément indisponible. Réessayez ou contactez-nous.' }, { status: 502 });
  }
  return Response.json({ url: data.url });
};
