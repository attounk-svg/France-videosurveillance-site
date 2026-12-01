# France Vidéosurveillance — boutique en ligne

Boutique de matériel de sécurité de **Camepro**, sur le domaine **francevideosurveillance.fr**.
Même charte graphique que camepro.fr, mais uniquement de la vente.

## Lancer en local
```bash
npm install
npm run dev
```
puis ouvrir http://localhost:4321

## Pages
| URL | Rôle |
|---|---|
| `/` | Accueil : catégories, sélection du moment, encart installation Camepro |
| `/categorie/<slug>` | Catégorie avec filtres (marque, prix, promotions) et tri |
| `/produit/<slug>` | Fiche produit (générée pour chaque produit du catalogue) |
| `/recherche` | Recherche dans tout le catalogue |
| `/panier` | Panier → paiement Stripe |
| `/commande-confirmee` | Retour après paiement |
| `/cgv`, `/livraison-retours`, `/mentions-legales`, `/confidentialite` | Pages légales (à compléter) |

## Importer le catalogue fournisseur
1. Déposer le CSV dans `data/fournisseur/catalogue.csv`.
2. Dans `scripts/import-config.json`, indiquer les noms des colonnes du CSV, le coefficient de marge
   et la correspondance familles fournisseur → catégories de la boutique.
3. (Facultatif) Lister dans `data/selection.csv` les références à vendre, avec un prix imposé si besoin.
   Vide = toutes les références des catégories reconnues.
4. `npm run import-csv` → génère `src/data/catalog.json` (et retire le bandeau « démonstration »).

## Paiement (Stripe)
1. Créer un compte sur stripe.com (au nom de Camepro) et récupérer la **clé secrète**.
2. Vercel → projet → Settings → Environment Variables : `STRIPE_SECRET_KEY` = la clé.
   Commencer par la clé de test (`sk_test_…`) pour faire des essais avec la carte `4242 4242 4242 4242`.
3. Les commandes, reçus et factures apparaissent dans le tableau de bord Stripe.

## À compléter avant l'ouverture
- Informations légales de Camepro (SIREN, TVA, capital…) dans les pages légales.
- Tarifs et délais de livraison réels (`src/data/site.ts`), transporteur, frais de retour, médiateur.
- Faire relire les CGV.
