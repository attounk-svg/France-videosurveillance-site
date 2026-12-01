# francevideosurveillance.fr — boutique en ligne de Camepro

Site **e-commerce uniquement** de Camepro (installateur sécurité, Vincennes). Le site vitrine et les devis
d'installation restent sur camepro.fr (dépôt `attounk-svg/camepro-site`). Ici : vente de matériel.

## Règles
- **Même DA que camepro.fr** : `src/styles/global.css` reprend la charte de camepro-site à l'identique
  (noir / gris clair `#f5f5f7`, bleu `#40b0ff`, Inter auto-hébergée, boutons pilule, cartes 24–28 px).
  Si la charte évolue sur camepro.fr, reporter les changements ici.
- **Ne pas recopier les textes de camepro.fr** (contenu dupliqué = mauvais pour Google).
- Ne jamais inventer de chiffres, d'avis, de délais ou de garanties : laisser `[À CONFIRMER]` / `[À COMPLÉTER]`.
- Logo : composant `src/components/Logo.astro` (reproduit en code le logo de Kellian : symbole + FR▲NCE + VIDEOSURVEILLANCE.FR).

## Stack
- Astro (pages statiques, une page par produit) + Vercel. Seule `/api/checkout` tourne côté serveur.
- Paiement : **Stripe Checkout** (`STRIPE_SECRET_KEY` dans les variables Vercel, jamais dans le code).
  Le serveur recalcule les prix depuis le catalogue ; le navigateur n'envoie que références + quantités.
- Panier : localStorage (`src/lib/cart.ts`).
- Catalogue : `src/data/catalog.json`, généré par `npm run import-csv` à partir du tarif **Smart SD**
  (`data/fournisseur/catalogue.csv`, export « Prijslijst SmartSD Security », non versionné : contient les prix d'achat).
  Réglages : `scripts/import-config.json` (colonnes, coefficient de marge, règles de classement par mots-clés, filtres).
  Le script écrit aussi `data/fournisseur/rapport-import.csv` (tous les produits + catégorie + prix achat/vente) pour faire le tri dans Excel.
  Tri des produits à vendre : `data/selection.csv` (ref Smart SD ; prix_ttc et categorie facultatifs).
- Pas de photos dans le tarif Smart SD : visuel de remplacement (symbole) tant que `image` est vide.
- `SHOP_OPEN` dans `src/data/site.ts` : false = bandeau « en préparation » + noindex (+ `public/robots.txt` en Disallow).
  Ne passer à true qu'avec l'accord de Kellian (prix validés, mentions légales et CGV remplies, Stripe en mode réel).
- Chaque push déploie automatiquement sur Vercel (projet `france-videosurveillance-site`, équipe camepro).
- Réglages boutique (livraison, coordonnées, catégories) : `src/data/site.ts`.

## Commandes
- `npm install` puis `npm run dev` → http://localhost:4321
- `npm run build` pour vérifier avant de pousser.
