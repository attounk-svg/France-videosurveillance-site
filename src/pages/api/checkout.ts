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
import { SHIPPING, SITE_NAME, shippingPrice } from '../../data/site';

export const prerender = false;

const env = (k: string): string | undefined =>
  (typeof process !== 'undefined' ? process.env[k] : undefined) ?? (import.meta.env as Record<string, string | undefined>)[k];
const cents = (n: number) => Math.round(n * 100);

export const POST: APIRoute = async ({ request, url }) => {
  const key = env('STRIPE_SECRET_KEY');
  if (!key) return Response.json({ error: "Le paiement en ligne n'est pas encore activé. Contactez-nous pour commander." }, { status: 503 });

  let body: { items?: { ref?: unknown; qty?: unknown }[]; livraison?: { mode?: unknown; relais?: Record<string, unknown> } };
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
  // Livraison : mode choisi dans le panier (prix recalculé ici) ; point relais obligatoire en mode relais
  const mode = typeof body.livraison?.mode === 'string' ? body.livraison.mode : 'domicile';
  const method = SHIPPING.methods.find((m) => m.id === mode);
  const shipping = shippingPrice(mode, subtotal);
  if (!method || shipping === null) return Response.json({ error: 'Mode de livraison inconnu.' }, { status: 400 });
  const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
  const r = body.livraison?.relais ?? {};
  const relais = mode === 'relais' ? { id: str(r.id, 20), nom: str(r.nom, 60), adresse: str(r.adresse, 100), cp: str(r.cp, 5), ville: str(r.ville, 50) } : null;
  if (relais && (!/^[A-Z]{2}-\d{4,8}$/.test(relais.id) || !relais.nom || !/^\d{5}$/.test(relais.cp)))
    return Response.json({ error: 'Choisissez votre point relais avant de payer.' }, { status: 400 });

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
  if (!relais) SHIPPING.countries.forEach((c, i) => f.set(`shipping_address_collection[allowed_countries][${i}]`, c));
  else {
    f.set('custom_text[submit][message]', `Livraison au point relais Mondial Relay : ${relais.nom}, ${relais.adresse}, ${relais.cp} ${relais.ville}.`.slice(0, 1200));
    f.set('metadata[relais_id]', relais.id);
    f.set('metadata[relais]', `${relais.nom} — ${relais.adresse}, ${relais.cp} ${relais.ville}`.slice(0, 500));
  }
  f.set('metadata[livraison]', method.label);
  f.set('shipping_options[0][shipping_rate_data][type]', 'fixed_amount');
  f.set('shipping_options[0][shipping_rate_data][display_name]', `${method.label}${relais ? ` — ${relais.nom}, ${relais.cp} ${relais.ville}` : ''}${shipping ? '' : ' (offerte)'}`.slice(0, 100));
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
