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
- E-mails de commande : `/api/stripe-webhook` (événement Stripe `checkout.session.completed`, signature vérifiée avec
  `STRIPE_WEBHOOK_SECRET`) envoie via Brevo (`BREVO_API_KEY`, expéditeur contact@camepro.fr) la confirmation au client
  (récapitulatif, livraison, étapes suivantes) et une copie « Nouvelle commande » à contact@camepro.fr (adresse pour Boxtal).
  Reçu et facture : envoyés par Stripe (réglage « E-mails clients » du tableau de bord Stripe).
- Panier : localStorage (`src/lib/cart.ts`).
- Catalogue : `src/data/catalog.json`, généré par `npm run import-csv` à partir du tarif **Smart SD**
  (`data/fournisseur/catalogue.csv`, export « Prijslijst SmartSD Security », non versionné : contient les prix d'achat).
  Réglages : `scripts/import-config.json` (colonnes, coefficient de marge, règles de classement par mots-clés, filtres).
  Le script écrit aussi `data/fournisseur/rapport-import.csv` (tous les produits + catégorie + prix achat/vente) pour faire le tri dans Excel.
  Tri des produits à vendre : `data/selection.csv` (ref Smart SD ; prix_ttc et categorie facultatifs).
- Marques vendues (choix de Kellian) : Dahua, Hikvision, Ajax, Elbac, Iiyama, Netgear, Pulsar, Risco, Seagate, Western Digital, Sewosy
  (`filtres.marques`). Marge voulue : coefficient **1,3** sur le prix d'achat HT.
- **Seulement les articles classés A chez Smart SD** (colonne ABC = en stock ; les B ont des délais trop longs) — règle de Kellian.
- Kellian ne veut pas vérifier produit par produit : `python3 scripts/proposer-selection.py --appliquer` applique directement
  le tri automatique (marques, stock A, gammes courantes, pas de pièces détachées / produits « pro », 8 € à 1 500 € TTC).
- Tri : `python3 scripts/proposer-selection.py` note les produits (gammes courantes / Lite, catégorie, prix, signes « pro ») et écrit
  `data/fournisseur/selection-proposee.xlsx` (colonne « Vendre » oui/non pré-remplie). Kellian corrige et renvoie le fichier →
  `python3 scripts/proposer-selection.py --lire <fichier.xlsx>` écrit `data/selection.csv`, puis `npm run import-csv`.
- Photos : autorisation de Smart SD pour reprendre leurs photos. `npm run images` (dans le cloud : `NODE_USE_ENV_PROXY=1`) lit la fiche
  smartsd.com/fr/produit/<ref>/… de chaque produit (`-- --refs a,b` pour des refs ajoutées à selection.csv mais retirées faute de photo) et garde l'URL `cdn.smartsd.com/...` dans `data/images-smartsd.json` ;
  l'import les reprend. Sans photo chez Smart SD : photo du site du fabricant (autorisé par Kellian), réduite et hébergée dans
  `public/produits/`, liste `data/images-fabricants.json` (ref → chemin). Ajax : API publique `ajax.systems/api/products/get-products`
  (photos 251 px, souvent en noir seulement). **Aucun produit sans photo** (règle de Kellian) : l'import retire toute fiche dont
  aucune déclinaison n'a de photo (`exigerPhoto` dans import-config.json, liste affichée à l'import). Une déclinaison sans photo
  reprend celle d'une autre ; si la couleur diffère, la fiche l'indique (« Photo du coloris noir : le produit livré est blanc »).
- Déclinaisons : `scripts/variantes.mjs` regroupe à l'import les références d'un même produit (couleur, objectif, version :
  préfixe de modèle Hikvision `DS-xxxx` / Dahua `DH-XXX-xxxx`, modèle sans couleur pour les autres marques ; garde-fou sur la
  ressemblance des noms ; doublons d'emballage retirés). Une fiche = un groupe (`group` dans catalog.json) → une page
  `/produit/<slug>` avec sélecteurs ; `?v=<ref>` ouvre une déclinaison. Logique côté site : `GROUPS` dans `src/lib/catalog.ts`.
- Filtres de catégorie déduits du texte : `facetsOf()` (forme, résolution, technologie, nb de voies, type, kit) ; choix rapide en
  tête de liste défini par catégorie dans `QUICK` (caméras : IP / analogique / Wi-Fi ; enregistreurs : NVR / DVR / disque ;
  alarmes, contrôle d'accès, câblage… : par type), repris aussi en cases à cocher dans la colonne de gauche (synchronisés).
  Composant `ProductList.astro`, partagé par catégories et pages marques. Filtres « Objectif » (`zoom` : objectif fixe / zoom
  motorisé, d'après le groupe `|zoom`) et « PoE » (`poe` : caméras IP filaires = PoE ; analogiques, Wi-Fi, 4G = non PoE ;
  enregistreurs NVR et switchs d'après la référence / la description).
- Gamme des caméras (`seriesOf()`, 2e choix rapide `QUICK2`) : Light Series = Hikvision Value (DS-2C*1), Dahua Lite (série 1 /
  « lite »), Ajax gamme standard ; Pro Series = Hikvision Pro (AcuSense / ColorVu), Dahua WizSense 2-3 / WizMind, Ajax Superior.
  Projet sur mesure Ajax : jamais Superior ni zoom motorisé ; 4-5 MP la moins chère, 8 MP la moins chère en Premium.
- Catégorie Caméras réservée à Ajax / Dahua / Hikvision (`camerasMarques`) ; catégorie Câblage (câbles, connecteurs, cordons).
- Claviers : `keypadBadge()` (catalog.ts) indique « Compatible badge » / « Code uniquement » (texte de la description, ou badge du
  catalogue qui cite la référence du clavier) → titre, carte produit, ligne de la fiche, filtre « Badge », projet sur mesure.
- Enregistreurs : titre = voies + « avec PoE intégré » / « (non PoE) » (switchs aussi) + différences lues dans la référence
  (IA WizSense / recherche IA AcuSeek, nombre de disques durs, SSD inclus). Versions PoE et non PoE = fiches séparées
  (`variantes.mjs`). Doublons : `exclureRefs` dans import-config.json (avec la raison) ; Dahua « HS » retiré quand la version
  normale existe (règle de Kellian). Disque dur : « pour N disques durs (non inclus) » dans le titre, encadré « Disque dur non
  inclus » sur la fiche + disques 2 / 4 / 8 To proposés (`needsHdd`, `installComplements`). Page `/poe` (PoE expliqué) : lien
  sur toute fiche qui parle de PoE (`mentionsPoe`) et dans le projet sur mesure ; schémas SVG et exemples réels du catalogue.
  Câbles réseau : titre « Câble réseau RJ45 Cat6 UTP intérieur Marque – 305 m » (`titleOf`). Ajax rouge (Type4 Hub 4G Red, ReX Red…) = catégorie Incendie.
- Pages marques : `/marques`, `/marque/<slug>`. Catégorie Incendie à part (détecteurs de fumée, Type4 Fire, EN 54…).
  Ajax = alarme, incendie et vidéo uniquement, jamais en contrôle d'accès (`categoriesParMarque`).
- Projet sur mesure (consignes de Kellian) : gamme « Confort » par défaut = caméras 2 series (Dahua IPC-H…W2xxx hors Lite,
  Hikvision DS-2CD2) ; « Essentiel » = entrée de gamme (Value / série 1) ; toujours en blanc ; intérieur = dôme sans bulle, c.-à-d. tourelle (option dôme
  anti-vandale à bulle vitrée) ; extérieur = dôme anti-vandale ou bullet ; switch PoE de la marque des caméras, sinon Dahua / Hikvision ;
  boîtiers de dérivation au choix ; enregistreur avec PoE intégré en priorité, switch PoE en option (obligatoire seulement si
  l'enregistreur n'a pas assez de prises PoE) ; touret de câble de la même marque que les caméras ; alarme : centrale 4G par
  défaut, clavier avec ou sans lecteur de badge + badges (par lots) ; contrôle d'accès : centrale Dahua ou Hikvision, lecteur
  (badge, code, empreinte, QR) de la même marque, ventouse ou gâche (gâche Sewosy SER2M-203 de préférence), bouton de sortie,
  alimentation 12 V Sewosy, câble SYT. Caméras : toujours la moins chère de la gamme ; enregistreur PoE au plus juste
  (≤4 caméras → 4 voies, ≤8 → 8, ≤16 → 16…). Alarme : badges porte-clés blancs (Ajax Tag, pas les cartes Pass) ; détecteurs
  de mouvement muraux (pas plafond / rideau / caméra) ; Hikvision 4G = centrale AX Pro DS-PWA96-M-WE. Interphone : choix de la
  marque (Dahua / Hikvision), écran de la même marque que la platine. Versions blanches : jamais de photo noire
  (`data/images-similaires.json` → photo d'un modèle similaire en blanc).
- Fiche caméra : `compatibleAccessories()` (supports / boîtiers de même marque citant la série ou la forme de la caméra) et
  `installComplements()` (enregistreur, switch PoE, câble, disque).
- « Projet sur mesure » : `/projet` (questionnaire → liste de vrais produits du catalogue, quantités modifiables, tout au panier) ;
  pools de produits calculés au build par `projectData()`.
- Descriptions de vente (`src/lib/describe.ts`, `salesCopyOf`) : accroche, présentation (gamme, format), points forts expliqués,
  « Idéal pour », « Bon à savoir » ; section « Pourquoi choisir ce produit » de la fiche, description fabricant repliée dessous.
  Uniquement des faits lus dans la description / la référence, ou vérifiés sur le site du fabricant et notés avec leur source
  dans `src/data/fiches-officielles.json` (ref → ip, micro, sd, ia, angle, onvif, modes, source). Validé par Kellian.
- Fiches techniques Smart SD : `NODE_USE_ENV_PROXY=1 node scripts/recuperer-datasheets.mjs` télécharge la datasheet PDF de chaque
  produit sans fiche officielle (visible seulement connecté : cookie Smart SD dans le secret réseau « smartsd.com » de l'environnement,
  valable ~30 jours). PDF dans `data/fournisseur/datasheets/` (non versionné), liste dans `data/datasheets-smartsd.json`.
  Les faits lus dans ces PDF sont dans fiches-officielles.json avec `source` = « Fiche technique <Marque> <fichier.pdf> » (pas de lien
  sur la fiche produit, le PDF n'étant pas public). En cas d'écart entre datasheet et description Smart SD sur un point important
  (alimentation, modèle), la fiche est laissée de côté ; jamais de garantie reprise des datasheets.
- **Conseils (blog)** : `/conseils` (liste) et `/conseils/<slug>` ; un article = `src/content/conseils/<slug>.md` (schéma dans
  `src/content.config.ts` : title, description ≈150 car., chapo, date, visuel = image de `src/assets/categories/`, rubrique,
  `selection` = produits mis en avant choisis au build par `pick()` de `src/lib/conseils.ts` — le moins cher qui correspond aux
  filtres `facetsOf` (ex. `{ forme: "Tourelle", techno: "IP", res: 4 }`), `faq` (balisage FAQPage)). Modèle validé par Kellian :
  `comment-choisir-sa-camera-de-surveillance.md` (6 questions, tableau, encadrés « Bon à savoir », liens internes vers catégories,
  /poe et /projet, résumé, FAQ). File d'attente des sujets : `data/sujets-conseils.json` (statut a-faire / publie).
  **3 articles par semaine publiés automatiquement** (tâche programmée lun/mer/ven, publication directe, choix laissé à Claude) :
  prendre le premier sujet « a-faire », écrire l'article (vouvoiement, simple, 1 000 à 1 500 mots, sans prix ni chiffres
  inventés, sans recopier d'autres sites), vérifier que chaque `selection` trouve un produit, `npm run build`, passer le sujet à
  « publie » avec la date, commit + push sur la branche de production. Quand la liste est vide, ajouter de nouveaux sujets utiles.
- Clients non spécialistes : tout doit être expliqué simplement. `src/lib/specs.ts` lit les caractéristiques clés dans la
  description (`specsOf`, chaque ligne avec une phrase « en clair »), compare les versions d'une fiche (`compareVersions` →
  libellé des boutons + tableau « Quelle version choisir ? ») et explique les termes techniques (`GLOSSAIRE`, rubrique « En clair »).
  `titleOf()` (catalog.ts) donne un titre en clair (« Caméra dôme Dahua 4 MP – vision de nuit hybride ») ; la désignation
  fabricant reste affichée dessous. Ne jamais inventer une caractéristique absente de la description.
- `SHOP_OPEN` dans `src/data/site.ts` : false = bandeau « en préparation » + noindex (+ `public/robots.txt` en Disallow).
  Ne passer à true qu'avec l'accord de Kellian (prix validés, mentions légales et CGV remplies, Stripe en mode réel).
- Chaque push déploie automatiquement sur Vercel (projet `france-videosurveillance-site`, équipe camepro).
- Livraison : deux modes (`SHIPPING.methods` dans `src/data/site.ts`) — point relais Mondial Relay (module officiel de choix
  du point dans le panier, `mondialRelayBrand` = code enseigne Camepro CC246A5W ; « BDTEST » = test) et domicile Colissimo. Prix recalculés par
  `/api/checkout` ; le point relais part dans les métadonnées Stripe (`relais_id`, `relais`). Étiquettes éditées à la main sur Boxtal.
  Smart SD livre Camepro en 1 jour ouvré puis Camepro réexpédie : « Expédié sous 2 jours ouvrés ».
- Informations juridiques de Camepro : `src/data/legal.ts` (mentions légales, CGV).
- Réglages boutique (livraison, coordonnées, catégories) : `src/data/site.ts`.

## Commandes
- `npm install` puis `npm run dev` → http://localhost:4321
- `npm run build` pour vérifier avant de pousser.
