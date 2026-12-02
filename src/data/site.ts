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
  cost: 9.9,
  freeFrom: 150,
  countries: ['FR'] as string[],
  /** Délai affiché sur les fiches produit. */
  // Le fournisseur livre Camepro en 1 jour ouvré, puis Camepro réexpédie au client.
  delay: 'Expédié sous 2 jours ouvrés',
};

/** Catégories de la boutique : l'ordre ici est celui du menu. `image` : visuel de la tuile d'accueil. */
export const CATEGORIES = [
  { slug: 'cameras', name: 'Caméras', blurb: 'Dômes, bullets, PTZ, Wi-Fi et 4G.', image: 'cameras' },
  { slug: 'enregistreurs', name: 'Enregistreurs', blurb: 'NVR, DVR et disques durs.', image: 'enregistreurs' },
  { slug: 'kits', name: 'Kits complets', blurb: 'Caméras + enregistreur prêts à poser.', image: 'cameras' },
  { slug: 'alarmes', name: 'Alarmes', blurb: 'Centrales, détecteurs, sirènes.', image: 'alarmes' },
  { slug: 'controle-acces', name: "Contrôle d'accès", blurb: 'Lecteurs de badge, claviers, ventouses.', image: 'acces' },
  { slug: 'interphones', name: 'Interphonie', blurb: 'Visiophones, platines, sonnettes vidéo.', image: 'interphones' },
  { slug: 'reseau', name: 'Réseau', blurb: 'Switchs PoE, câbles, baies.', image: 'reseau' },
  { slug: 'accessoires', name: 'Accessoires', blurb: 'Supports, alimentations, signalétique.', image: 'reseau' },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];
export const categoryName = (slug: string) => CATEGORIES.find((c) => c.slug === slug)?.name ?? slug;
