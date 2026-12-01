# France Vidéosurveillance — site e-commerce

Boutique en ligne de matériel de sécurité (caméras, enregistreurs, kits, alarmes, interphones, accessoires).
Site 100 % statique : HTML / CSS / JavaScript, sans dépendance ni étape de build.

## Lancer en local

```bash
python3 -m http.server 8000
```
puis ouvrir http://localhost:8000

## Pages
| Fichier | Rôle |
|---|---|
| `index.html` | Accueil : bannière, catégories, promotions |
| `boutique.html` | Catalogue avec filtres (catégorie, prix, promo), tri et recherche (`?q=`, `?cat=`) |
| `produit.html?id=…` | Fiche produit : description, caractéristiques, quantité, produits similaires |
| `panier.html` | Panier (sauvegardé dans le navigateur), livraison offerte dès 150 € |
| `commande.html` | Formulaire de commande et confirmation |
| `contact.html` | Demande de devis / installation |

## Modifier le catalogue
Tout est dans `js/products.js` : ajoutez un objet au tableau `PRODUCTS` (id, nom, catégorie, prix, stock, caractéristiques…).

## Avant la mise en production
- **Paiement** : la commande est simulée. Brancher un prestataire (Stripe Checkout, PayPal, SumUp…).
- **Formulaires** : brancher l'envoi (Formspree, backend, CRM…).
- **Photos** : les visuels sont des illustrations SVG ; remplacer par de vraies photos produits.
- **Mentions légales, CGV, RGPD** : pages à rédiger (liens présents dans le pied de page).

## Hébergement
Compatible GitHub Pages, Netlify, OVH… (déposer les fichiers tels quels).
