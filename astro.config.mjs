// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import { SITE_URL } from './src/data/site.ts';

// Site statique (pages produits générées au build) ; seule la route /api/checkout
// s'exécute côté serveur (fonction Vercel qui crée le paiement Stripe).
export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'never',
  devToolbar: { enabled: false },
  build: { format: 'file' },
  adapter: vercel(),
  integrations: [
    sitemap({ filter: (page) => !/\/(panier|commande-confirmee)/.test(page) }),
  ],
});
