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

## Mettre à jour le catalogue (tarif Smart SD)
1. Télécharger le tarif CSV sur l'espace pro Smart SD et l'enregistrer sous `data/fournisseur/catalogue.csv`.
2. `npm run import-csv` → génère `src/data/catalog.json` et `data/fournisseur/rapport-import.csv`.
3. Ouvrir le rapport dans Excel pour faire le tri : il liste chaque produit avec sa catégorie, son prix d'achat et son prix de vente calculé.
4. Recopier dans `data/selection.csv` les références (`ref`) à vendre — avec, si besoin, un prix TTC imposé ou une catégorie corrigée —
   puis relancer `npm run import-csv`. Sélection vide = tous les produits classés (hors licences/logiciels).
5. Marge : `coefficient` (prix d'achat HT × coefficient × 1,2), par marque dans `coefficientsParMarque`,
   jamais au-dessus du prix public Smart SD. Classement : `regles` (mots-clés) dans `scripts/import-config.json`.
Le dossier `data/fournisseur/` contient vos prix d'achat : il n'est jamais envoyé sur GitHub.

### Tri assisté et photos
- `python3 scripts/proposer-selection.py` → `data/fournisseur/selection-proposee.xlsx` : tous les produits des marques retenues,
  avec une proposition oui/non. Corriger la colonne « Vendre », puis `python3 scripts/proposer-selection.py --lire <fichier>.xlsx`.
- `npm run images` → récupère l'adresse des photos sur smartsd.com pour les produits du catalogue (seulement les nouveaux),
  puis `npm run import-csv`.

## Paiement (Stripe)
1. Créer un compte sur stripe.com (au nom de Camepro) et récupérer la **clé secrète**.
2. Vercel → projet → Settings → Environment Variables : `STRIPE_SECRET_KEY` = la clé.
   Commencer par la clé de test (`sk_test_…`) pour faire des essais avec la carte `4242 4242 4242 4242`.
3. Les commandes, reçus et factures apparaissent dans le tableau de bord Stripe.

## À compléter avant l'ouverture
- Passer `SHOP_OPEN` à `true` dans `src/data/site.ts` et remettre `Allow: /` + le sitemap dans `public/robots.txt`.
- Informations légales de Camepro (SIREN, TVA, capital…) dans les pages légales.
- Tarifs et délais de livraison réels (`src/data/site.ts`), transporteur, frais de retour, médiateur.
- Faire relire les CGV.
