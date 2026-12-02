// Réglages partagés par toute la boutique. Les valeurs marquées [À CONFIRMER] sont à valider par Kellian.

/** Adresse définitive du site (logo : FRANCE VIDEOSURVEILLANCE.FR). */
export const SITE_URL = 'https://francevideosurveillance.fr';
export const SITE_NAME = 'France Vidéosurveillance';

/** false = boutique en préparation : bandeau d'avertissement et pages exclues de Google.
 *  Passer à true une fois les prix, la livraison et les mentions légales validés. */
export const SHOP_OPEN = false;

// Coordonnées : celles de Camepro (même société, cf. camepro-site/CLAUDE.md).
export const PHONE_DISPLAY = '07 50 05 90 35';
export const PHONE_TEL = 'tel:+33750059035';
export const EMAIL = 'contact@camepro.fr'; // [À CONFIRMER : adresse dédiée à la boutique ?]
export const CAMEPRO_URL = 'https://camepro.fr';

export const WA_DEFAULT = "Bonjour, j'ai une question sur un produit de la boutique France Vidéosurveillance.";
export function waLink(message: string = WA_DEFAULT): string {
  return `https://wa.me/33750059035?text=${encodeURIComponent(message)}`;
}

/** Livraison (TTC, en euros). [À CONFIRMER : tarifs et seuil] */
export const SHIPPING = {
  /** Livraison offerte (tous modes) à partir de ce montant TTC. */
  freeFrom: 150,
  countries: ['FR'] as string[],
  // Le fournisseur livre Camepro en 1 jour ouvré, puis Camepro réexpédie au client.
  delay: 'Expédié sous 2 jours ouvrés',
  /** Modes proposés au client. Prix TTC facturés au client [À CONFIRMER par Kellian]. Étiquettes éditées sur Boxtal. */
  methods: [
    { id: 'relais', label: 'Point relais Mondial Relay', short: 'Point relais', price: 5.9, info: 'Retrait dans un commerce ou une consigne près de chez vous, sur présentation d’une pièce d’identité.' },
    { id: 'domicile', label: 'À domicile avec Colissimo', short: 'À domicile', price: 9.9, info: 'Livré à votre adresse par La Poste, avec suivi du colis.' },
  ],
  /** Code enseigne Mondial Relay pour le choix du point relais.
   *  « BDTEST  » = code de test public ; à remplacer par le code de Camepro (compte Mondial Relay / Boxtal) avant l'ouverture. */
  mondialRelayBrand: 'BDTEST  ',
} as const;
export type ShippingId = (typeof SHIPPING.methods)[number]['id'];
export const shippingPrice = (id: string, subtotal: number) => {
  const m = SHIPPING.methods.find((x) => x.id === id);
  return !m ? null : subtotal >= SHIPPING.freeFrom ? 0 : m.price;
};

/** Catégories de la boutique : l'ordre ici est celui du menu. `image` : visuel de la tuile d'accueil. */
export const CATEGORIES = [
  { slug: 'cameras', name: 'Caméras', blurb: 'Dômes, bullets, PTZ, Wi-Fi et 4G.', image: 'cameras' },
  { slug: 'enregistreurs', name: 'Enregistreurs', blurb: 'NVR, DVR et disques durs.', image: 'enregistreurs' },
  { slug: 'kits', name: 'Kits complets', blurb: 'Caméras + enregistreur prêts à poser.', image: 'kits' },
  { slug: 'alarmes', name: 'Alarmes', blurb: 'Centrales, détecteurs, sirènes.', image: 'alarmes' },
  { slug: 'incendie', name: 'Incendie', blurb: 'Détecteurs de fumée, alarmes incendie, déclencheurs manuels.', image: 'incendie' },
  { slug: 'controle-acces', name: "Contrôle d'accès", blurb: 'Lecteurs de badge, claviers, ventouses.', image: 'acces' },
  { slug: 'interphones', name: 'Interphonie', blurb: 'Visiophones, platines, sonnettes vidéo.', image: 'interphones' },
  { slug: 'reseau', name: 'Réseau', blurb: 'Switchs PoE, routeurs, baies.', image: 'reseau' },
  { slug: 'cablage', name: 'Câblage', blurb: 'Câbles réseau et coaxiaux, connecteurs, cordons.', image: 'cablage' },
  { slug: 'accessoires', name: 'Accessoires', blurb: 'Supports, alimentations, signalétique.', image: 'accessoires' },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];
export const categoryName = (slug: string) => CATEGORIES.find((c) => c.slug === slug)?.name ?? slug;
