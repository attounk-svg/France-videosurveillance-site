// Fonction serveur (Vercel) appelée par Stripe après chaque paiement réussi (événement checkout.session.completed).
// Elle envoie, via l'API Brevo :
//   1. au client : un e-mail « Commande confirmée » (récapitulatif, livraison, suite des étapes) ;
//   2. à Camepro : un e-mail « Nouvelle commande » avec l'adresse à reporter sur Boxtal.
//
// Variables d'environnement (Vercel → Settings → Environment Variables) :
//   STRIPE_SECRET_KEY      déjà utilisée par /api/checkout (lecture des articles de la commande)
//   STRIPE_WEBHOOK_SECRET  « Signing secret » (whsec_…) du webhook créé dans Stripe → Développeurs → Webhooks,
//                          URL https://www.francevideosurveillance.fr/api/stripe-webhook, événement checkout.session.completed
//   BREVO_API_KEY          clé API Brevo (la même que pour camepro.fr ; expéditeur contact@camepro.fr validé dans Brevo)
import type { APIRoute } from 'astro';
import { findByRef, fullName } from '../../lib/catalog';
import { EMAIL, PHONE_DISPLAY, SHIPPING, SITE_NAME, SITE_URL } from '../../data/site';

export const prerender = false;

const env = (k: string): string | undefined =>
  (typeof process !== 'undefined' ? process.env[k] : undefined) ?? (import.meta.env as Record<string, string | undefined>)[k];

const eur = (cents: number) => (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Vérifie la signature Stripe (en-tête Stripe-Signature : t=…,v1=…) — HMAC-SHA256 de « t.corps » avec le secret du webhook. */
async function verify(body: string, header: string | null, secret: string): Promise<boolean> {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]));
  const t = parts.t;
  const sigs = header.split(',').filter((kv) => kv.startsWith('v1=')).map((kv) => kv.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t}.${body}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return sigs.some((s) => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}

type Line = { name: string; qty: number; total: number };

/** Articles de la commande : lus chez Stripe ; à défaut, reconstruits depuis metadata.refs (« ref×qté, … »). */
async function linesOf(session: any): Promise<Line[]> {
  const key = env('STRIPE_SECRET_KEY');
  if (key) {
    try {
      const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${session.id}/line_items?limit=100`, { headers: { Authorization: `Bearer ${key}` } });
      if (r.ok) {
        const d = await r.json();
        if (Array.isArray(d.data) && d.data.length) return d.data.map((l: any) => ({ name: l.description, qty: l.quantity, total: l.amount_total }));
      }
    } catch { /* repli ci-dessous */ }
  }
  return String(session.metadata?.refs ?? '').split(',').map((s) => s.trim().split('×')).flatMap(([ref, q]) => {
    const p = ref ? findByRef(ref) : undefined; const qty = Number(q) || 1;
    return p ? [{ name: fullName(p), qty, total: Math.round(p.price * 100) * qty }] : [];
  });
}

async function sendMail(to: { email: string; name?: string }[], subject: string, html: string, replyTo?: { email: string; name?: string }) {
  const key = env('BREVO_API_KEY');
  if (!key) { console.error('BREVO_API_KEY manquante : e-mail non envoyé :', subject); return false; }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender: { name: SITE_NAME, email: EMAIL }, to, subject, htmlContent: html, replyTo: replyTo ?? { email: EMAIL, name: SITE_NAME } }),
  });
  if (!r.ok) console.error('Brevo', r.status, await r.text());
  return r.ok;
}

const shell = (title: string, inner: string) => `<!doctype html><html lang="fr"><body style="margin:0;background:#f5f5f7;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1d1d1f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:20px;overflow:hidden">
<tr><td style="background:#000;padding:22px 28px"><a href="${SITE_URL}" style="color:#fff;text-decoration:none;font-size:17px;font-weight:700;letter-spacing:.02em">FRANCE <span style="color:#40b0ff">VIDÉOSURVEILLANCE</span>.FR</a></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 12px;font-size:24px;letter-spacing:-.02em">${title}</h1>
${inner}
</td></tr>
<tr><td style="padding:18px 28px;background:#f5f5f7;color:#6e6e73;font-size:12px;line-height:1.5">${SITE_NAME} — boutique en ligne de Camepro, installateur en sécurité en Île-de-France.<br>${esc(EMAIL)} · ${esc(PHONE_DISPLAY)} · <a href="${SITE_URL}" style="color:#1a7fc4">${SITE_URL.replace('https://', '')}</a></td></tr>
</table></td></tr></table></body></html>`;

const table = (lines: Line[], shipping: number, total: number) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-collapse:collapse;margin:8px 0 20px">
${lines.map((l) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e5ea">${esc(l.name)}<br><span style="color:#6e6e73">Quantité : ${l.qty}</span></td><td align="right" style="padding:10px 0 10px 12px;border-bottom:1px solid #e5e5ea;white-space:nowrap">${eur(l.total)}</td></tr>`).join('')}
<tr><td style="padding:10px 0;color:#6e6e73">Livraison</td><td align="right" style="padding:10px 0;white-space:nowrap">${shipping ? eur(shipping) : 'Offerte'}</td></tr>
<tr><td style="padding:10px 0;font-weight:700;border-top:2px solid #1d1d1f">Total TTC payé</td><td align="right" style="padding:10px 0;font-weight:700;border-top:2px solid #1d1d1f;white-space:nowrap">${eur(total)}</td></tr>
</table>`;

export const POST: APIRoute = async ({ request }) => {
  const secret = env('STRIPE_WEBHOOK_SECRET');
  const body = await request.text();
  if (!secret || !(await verify(body, request.headers.get('stripe-signature'), secret))) return new Response('Signature invalide', { status: 400 });

  const event = JSON.parse(body);
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return new Response('ok');
  const s = event.data.object;
  if (s.payment_status !== 'paid') return new Response('ok'); // paiement différé : on attend async_payment_succeeded

  const cust = s.customer_details ?? {};
  const email: string | undefined = cust.email;
  const name: string = cust.name ?? '';
  const first = name.split(' ')[0] || '';
  const num = String(s.id).slice(-8).toUpperCase();
  const lines = await linesOf(s);
  const shipping: number = s.shipping_cost?.amount_total ?? s.total_details?.amount_shipping ?? 0;
  const total: number = s.amount_total ?? 0;
  const relais: string | undefined = s.metadata?.relais;
  const addr = s.collected_information?.shipping_details?.address ?? s.shipping_details?.address ?? cust.address;
  const shipName = s.collected_information?.shipping_details?.name ?? s.shipping_details?.name ?? name;
  const addrTxt = addr ? [addr.line1, addr.line2, `${addr.postal_code ?? ''} ${addr.city ?? ''}`.trim()].filter(Boolean).join('<br>') : '';
  const livraison = relais
    ? `<b>Point relais Mondial Relay</b><br>${esc(relais)}`
    : `<b>${esc(s.metadata?.livraison ?? 'Livraison à domicile')}</b><br>${esc(shipName)}<br>${addr ? [addr.line1, addr.line2, `${addr.postal_code ?? ''} ${addr.city ?? ''}`.trim()].filter(Boolean).map(esc).join('<br>') : ''}`;

  const p = (t: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55">${t}</p>`;
  const h = (t: string) => `<h2 style="margin:22px 0 6px;font-size:16px">${t}</h2>`;

  if (email) {
    const inner =
      p(`Bonjour${first ? ` ${esc(first)}` : ''},`) +
      p(`Merci pour votre commande <b>n° ${num}</b> : votre paiement est bien confirmé.`) +
      h('Et maintenant ?') +
      `<ol style="margin:0 0 14px;padding-left:20px;font-size:15px;line-height:1.6">
<li>Nous préparons votre commande. ${esc(SHIPPING.delay)}.</li>
<li>Dès l’expédition, vous recevez un e-mail avec le <b>numéro de suivi</b> de votre colis.</li>
<li>${relais ? 'Vous êtes prévenu quand le colis arrive au point relais : retrait sur présentation d’une pièce d’identité.' : 'Le colis est livré à l’adresse indiquée ci-dessous.'}</li>
</ol>` +
      h('Récapitulatif') + table(lines, shipping, total) +
      h('Livraison') + p(livraison) +
      p('Votre reçu de paiement et votre facture vous sont envoyés séparément par notre prestataire de paiement Stripe.') +
      p(`Une question sur votre commande ? Répondez simplement à cet e-mail ou appelez-nous au ${esc(PHONE_DISPLAY)}, en indiquant le numéro <b>${num}</b>.`) +
      p('À très bientôt,<br>L’équipe France Vidéosurveillance');
    await sendMail([{ email, name: name || undefined }], `Commande n° ${num} confirmée – ${SITE_NAME}`, shell('Merci pour votre commande !', inner));
  }

  // Copie pour Camepro : tout ce qu'il faut pour préparer l'envoi sur Boxtal
  const admin =
    p(`<b>${eur(total)}</b> payés — commande n° ${num}`) +
    p(`<b>Client</b><br>${esc(name)}<br>${esc(email ?? '')}<br>${esc(cust.phone ?? '')}`) +
    p(relais ? `<b>Point relais</b> (${esc(s.metadata?.relais_id ?? '')})<br>${esc(relais)}` : `<b>Domicile (Colissimo)</b><br>${esc(shipName)}<br>${addrTxt.split('<br>').map(esc).join('<br>')}`) +
    table(lines, shipping, total) +
    p(`Références Smart SD : ${esc(s.metadata?.refs ?? '')}`) +
    p(`<a href="https://dashboard.stripe.com/payments/${esc(s.payment_intent ?? '')}" style="color:#1a7fc4">Voir le paiement dans Stripe</a>`);
  await sendMail([{ email: EMAIL, name: 'Camepro' }], `Nouvelle commande ${num} – ${eur(total)} – ${relais ? 'Point relais' : 'Domicile'}`, shell('Nouvelle commande', admin), email ? { email, name } : undefined);

  return new Response('ok');
};
