// Caractéristiques clés lues dans la description fournisseur, et expliquées simplement pour un non-spécialiste.
// Rien n'est inventé : une caractéristique n'apparaît que si la description la mentionne.
import type { Product } from './catalog';

export interface Spec { key: string; label: string; value: string; plain?: string; }

const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
const num = (s: string) => s.replace('.', ',');

/** Explications courtes des termes techniques (affichées dans « En clair »). */
export const GLOSSAIRE: { re: RegExp; term: string; plain: string }[] = [
  { re: /\bpoe\b/, term: 'PoE', plain: 'Un seul câble réseau (RJ45) apporte le courant et transmet l’image : pas de prise électrique à côté de la caméra.' },
  { re: /\bpoc\b/, term: 'PoC', plain: 'Le câble coaxial apporte à la fois le courant et l’image (caméras analogiques).' },
  { re: /acusense/, term: 'AcuSense', plain: 'Détection intelligente Hikvision : reconnaît les personnes et les véhicules, et ignore les animaux, les feuilles ou la pluie. Beaucoup moins de fausses alertes.' },
  { re: /acuseek/, term: 'AcuSeek', plain: 'Recherche intelligente Hikvision : on retrouve vite un passage dans les enregistrements en tapant une description (« homme en rouge », « voiture blanche »…).' },
  { re: /wizsense/, term: 'WizSense', plain: 'Détection intelligente Dahua : distingue les personnes et les véhicules du reste pour éviter les fausses alertes.' },
  { re: /wizmind/, term: 'WizMind', plain: 'Gamme professionnelle Dahua à intelligence avancée (comptage, reconnaissance, analyse de scène).' },
  { re: /colorvu|full ?colou?r|wizcolor/, term: 'Couleur la nuit (ColorVu / Full Color)', plain: 'Image en couleur même la nuit grâce à une petite lumière blanche intégrée, au lieu du noir et blanc habituel.' },
  { re: /smart (hybrid|dual) light|dual illumination|double eclairage/, term: 'Éclairage hybride (Smart Hybrid / Dual Light)', plain: 'La nuit, la caméra filme en infrarouge (noir et blanc, discret) et allume sa lumière blanche pour passer en couleur quand quelqu’un est détecté.' },
  { re: /\bwdr\b/, term: 'WDR', plain: 'Image lisible même à contre-jour (entrée vitrée, porte ouverte sur l’extérieur ensoleillé).' },
  { re: /starlight|darkfighter|low ?light/, term: 'Basse lumière (Starlight / DarkFighter)', plain: 'Capteur très sensible : image exploitable avec très peu de lumière.' },
  { re: /h\.?265/, term: 'H.265', plain: 'Compression vidéo moderne : moins de place sur le disque dur pour la même qualité.' },
  { re: /\bonvif\b/, term: 'ONVIF', plain: 'Norme commune : la caméra fonctionne aussi avec des enregistreurs d’autres marques.' },
  { re: /hd-?tvi|hd-?cvi|turbo hd|\bahd\b/, term: 'Analogique HD (HDTVI / HDCVI)', plain: 'Caméra qui se branche en câble coaxial sur un enregistreur XVR/DVR : idéal pour remplacer d’anciennes caméras sans recâbler.' },
  { re: /\bip6[5-9]\b/, term: 'IP66 / IP67', plain: 'Étanche à la poussière et à la pluie : peut être installée dehors.' },
  { re: /\bik10\b/, term: 'IK10', plain: 'Anti-vandale : résiste aux coups.' },
  { re: /\bnvr\b/, term: 'NVR', plain: 'Enregistreur pour caméras IP (réseau) : il enregistre les vidéos sur son disque dur et permet de les voir sur le téléphone.' },
  { re: /\b(xvr|dvr)\b/, term: 'XVR / DVR', plain: 'Enregistreur pour caméras analogiques (câble coaxial) ; les XVR acceptent aussi quelques caméras IP.' },
  { re: /jeweller/, term: 'Jeweller', plain: 'Liaison radio sans fil sécurisée d’Ajax entre les détecteurs et la centrale, longue portée.' },
  { re: /bidirectionnel|two-?way|2-?way/, term: 'Sans fil bidirectionnel', plain: 'Le détecteur et la centrale se parlent dans les deux sens : la centrale sait si le détecteur fonctionne bien et si sa pile est faible.' },
  { re: /\b(pir|irp)\b/, term: 'Détecteur infrarouge (PIR)', plain: 'Détecte le mouvement d’une personne grâce à la chaleur du corps.' },
  { re: /\bptz\b|speed ?dome/, term: 'PTZ', plain: 'Caméra motorisée qui tourne, s’incline et zoome à distance.' },
  { re: /varifocal|motorise/, term: 'Objectif varifocal', plain: 'Le cadrage (angle de vue) se règle : plus large ou plus serré selon ce qu’on veut voir.' },
  { re: /hik-?connect|dmss|ajax app|application/, term: 'Application mobile', plain: 'Les images et les alertes s’affichent sur votre téléphone, où que vous soyez.' },
];

/** Caractéristiques clés détectées dans la description d'un produit. */
export function specsOf(p: Product): Spec[] {
  const raw = `${p.name}. ${p.description ?? ''}`;
  const t = n(raw);
  const out: Spec[] = [];
  const push = (key: string, label: string, value: string, plain?: string) => { if (!out.some((s) => s.key === key)) out.push({ key, label, value, plain }); };
  const cam = p.category === 'cameras' || /\bcamera\b/.test(t);

  // Image
  const mp = t.match(/\b(\d{1,2}(?:[.,]\d)?)\s?(?:mp|mpx|megapixels?)\b/);
  if (mp) {
    const v = parseFloat(mp[1].replace(',', '.'));
    push('res', 'Résolution', `${num(mp[1])} mégapixels`, v <= 2 ? 'Full HD : visages reconnaissables de près.' : v <= 4 ? 'Environ 2K : image nette, bon compromis.' : v <= 6 ? 'Très net : on peut zoomer sur l’enregistrement.' : '4K : détails très fins, idéal pour les grandes zones.');
  } else if (/\b4k\b/.test(t)) push('res', 'Résolution', '4K (8 mégapixels)', '4K : détails très fins, idéal pour les grandes zones.');
  if (cam) {
    const vari = t.match(/(\d{1,2}(?:[.,]\d)?)\s?-\s?(\d{1,2}(?:[.,]\d)?)\s?mm/);
    const fixe = t.match(/(?:objectif|lens|focale)[^.]{0,30}?(\d{1,2}(?:[.,]\d{1,2})?)\s?mm/) ?? t.match(/\b(\d{1,2}(?:[.,]\d{1,2})?)\s?mm\b/);
    if (vari) push('objectif', 'Objectif', `${num(vari[1])} à ${num(vari[2])} mm, ${/motoris/.test(t) ? 'motorisé (zoom réglable à distance)' : 'réglable'}`, 'Angle de vue réglable : plus large ou plus serré selon le besoin.');
    else if (fixe) {
      const f = parseFloat(fixe[1].replace(',', '.'));
      push('objectif', 'Objectif', `Fixe ${num(fixe[1])} mm`, f <= 3 ? 'Grand angle : couvre une pièce, une entrée ou une cour.' : f <= 4.5 ? 'Angle moyen : un peu plus serré, voit un peu plus loin.' : 'Angle étroit : pour surveiller loin (allée, portail éloigné).');
    }
    const ir = t.match(/(?:\bir\b|infrarouge|infrared|eclairage|lumiere|light|illumination)[^.]{0,60}?(?:max\.?|jusqu.a|up to|de)?\s?(\d{2,3})\s?(?:m\b|metres?|meters?)/) ?? t.match(/(\d{2,3})\s?m(?:etres?)?\s?(?:d.)?(?:ir|infrarouge)/);
    const color = /colorvu|full ?colou?r|wizcolor|couleur (la|de) nuit/.test(t);
    const hybrid = /smart (hybrid|dual) light|dual illumination|lumiere visible et ir|ir et eclairage blanc|double eclairage/.test(t);
    if (ir || color || hybrid) {
      const mode = color && !hybrid ? 'en couleur' : hybrid ? 'infrarouge + lumière blanche (couleur sur détection)' : 'infrarouge (noir et blanc)';
      push('nuit', 'Vision de nuit', `${ir ? `Jusqu’à ${ir[1]} m, ` : ''}${mode}`, color && !hybrid ? 'Image en couleur la nuit grâce à une lumière blanche intégrée.' : hybrid ? 'Discrète en infrarouge, passe en couleur quand quelqu’un approche.' : 'Voit dans le noir complet, image en noir et blanc.');
    }
    if (/dissuasion active|active deterrence|strobe|stroboscop|alarme? (haut-parleur|sirene)|sirene|\bflash\b|alarm led/.test(t))
      push('dissuasion', 'Dissuasion active', 'Lumière clignotante + alarme sonore', 'Quand un intrus est détecté, la caméra clignote et émet un son pour le faire fuir.');
    if (/audio bidirectionnel|two-?way audio|haut-parleur integre|speaker/.test(t)) push('audio', 'Audio', 'Micro et haut-parleur intégrés', 'On peut écouter et parler à distance depuis le téléphone.');
    else if (/micro(phone)? integr|built-in mic|\bmicro\b|microphone/.test(t)) push('audio', 'Audio', 'Micro intégré', 'Enregistre le son avec l’image.');
    if (/acusense|wizsense|wizmind|humain|vehicule|human|vehicle|personnes? et (les )?vehicules|\bsmd\b/.test(t)) push('ia', 'Détection intelligente', 'Personnes et véhicules', 'Ignore les animaux, la pluie ou les branches : alertes beaucoup plus fiables.');
    if (/hd-?tvi|hd-?cvi|turbo hd|\bahd\b|analogique/.test(t)) push('techno', 'Technologie', 'Analogique HD (câble coaxial)', 'Se branche sur un enregistreur XVR/DVR. Pratique pour remplacer d’anciennes caméras.');
    else if (/\b4g\b|\blte\b/.test(t)) push('techno', 'Technologie', 'Connexion 4G (carte SIM)', 'Fonctionne sans internet sur place : idéal pour les chantiers.');
    else if (/wi-?fi/.test(t)) push('techno', 'Technologie', 'Wi-Fi', 'Se connecte sans câble réseau (prévoir une prise électrique).');
    else if (/\bip\b|reseau|network|poe/.test(t)) push('techno', 'Technologie', 'IP (réseau)', 'Se branche sur un enregistreur NVR ou un switch réseau.');
    const sd = t.match(/(?:micro ?sd|carte sd|sd card)[^.]{0,40}?(\d{2,4})\s?(?:go|gb)/);
    if (sd) push('sd', 'Stockage intégré', `Carte microSD jusqu’à ${sd[1]} Go`, 'Peut enregistrer seule, sans enregistreur.');
  }
  // Protection, alimentation
  const ip = t.match(/\bip(6[5-9])\b/);
  if (ip) push('ip', 'Utilisation', `Intérieur et extérieur (IP${ip[1]})`, 'Étanche à la pluie et à la poussière.');
  if (/\bik10\b|anti-?vandal/.test(t)) push('ik', 'Anti-vandale', 'Oui (IK10)', 'Résiste aux coups.');
  if (/\bpoe\b/.test(t) && cam) push('alim', 'Alimentation', /12 ?v/.test(t) ? 'PoE ou 12 V' : 'PoE', 'PoE : un seul câble réseau pour le courant et l’image.');

  // Alarme sans fil
  if (p.category === 'alarmes' || /detecteur|sirene|centrale|clavier|contact/.test(t)) {
    if (/sans fil|wireless|jeweller|868/.test(t)) push('radio', 'Liaison', /bidirectionnel|two-?way|2-?way/.test(t) ? 'Sans fil bidirectionnel' : 'Sans fil', 'Pas de câble à tirer : installation rapide.');
    else if (/filaire|wired|\bbus\b|fibra/.test(t)) push('radio', 'Liaison', 'Filaire', 'Relié par câble à la centrale : aucune pile à changer.');
    const porte = t.match(/portee[^.]{0,25}?(\d{3,4})\s?m/) ?? t.match(/(\d{3,4})\s?m(?:etres?)?\s?(?:en )?champ libre/);
    if (porte) push('portee', 'Portée radio', `Jusqu’à ${porte[1]} m (champ libre)`, 'Distance maximale avec la centrale sans obstacle ; moins à travers les murs.');
    const pile = t.match(/(\d{1,2})\s?ans? d.autonomie|autonomie[^.]{0,20}?(\d{1,2})\s?ans?|(\d{1,2})\s?years? (of )?battery/);
    if (pile) push('pile', 'Autonomie', `Jusqu’à ${pile[1] ?? pile[2] ?? pile[3]} ans sur piles`);
    const pet = t.match(/(?:immunite|immunity|pet)[^.]{0,30}?(\d{2})\s?kg/);
    if (pet) push('animaux', 'Animaux', `Ignore les animaux jusqu’à ${pet[1]} kg`, 'Pas de fausse alarme à cause du chien ou du chat.');
    const det = t.match(/(\d{1,2})\s?m(?:etres?)?\s?(?:x|de portee|detection|range)/);
    if (det && /detecteur|detector|pir|irp/.test(t)) push('zone', 'Zone de détection', `Jusqu’à ${det[1]} m`);
  }
  // Enregistreurs, disques, réseau, accès, alimentations
  const ch = t.match(/\b(\d{1,2})\s?(?:canaux|ch\b|voies|channels?)/);
  if (p.category === 'enregistreurs' && ch) push('voies', 'Nombre de caméras', `Jusqu’à ${ch[1]} caméras`);
  const poePorts = t.match(/(\d{1,2}) ports? rj-?45 (?:10\/100\/1000 mbps )?(?:gigabit )?\(?e?poe/) ?? t.match(/(\d{1,2})\s?(?:x\s?)?(?:ports? )?e?poe/) ?? t.match(/\be?poe (?:a |sur )?(\d{1,2}) ports/);
  if ((p.category === 'enregistreurs' || p.category === 'reseau') && poePorts && +poePorts[1] > 1) push('poeports', 'Ports PoE', `${poePorts[1]} ports`, 'Les caméras se branchent directement dessus, sans switch ni alimentation en plus.');
  // Nombre de disques : lu dans la description, sinon dans la référence (Dahua NVR4104 → 1, NVR4204 → 2 ; Hikvision -K1, -I2, -M4…)
  const mdl = p.model ?? '';
  const hddN = t.match(/(\d{1,2})\s?(?:x\s?)?(?:hdd|baies?|disques? durs?|sata)/)?.[1]
    ?? (/nvr|nxi|\bni-/i.test(mdl) ? (p.brand === 'Dahua' ? mdl.match(/NVR\d(\d)\d{2}/)?.[1] : p.brand === 'Hikvision' ? mdl.match(/-(?:K|I|M|Q)(\d)\b/)?.[1] : undefined) : undefined);
  if (p.category === 'enregistreurs' && hddN && !/disque dur de|drive/.test(t)) push('baies', 'Disques durs', `${hddN} emplacement${+hddN > 1 ? 's' : ''}`,
    +hddN > 1 ? 'Plusieurs disques : plus de jours d’enregistrement gardés (disques vendus à part).' : 'Un disque dur à ajouter (vendu à part) : suffit pour la plupart des petites installations.');
  const to = t.match(/(\d{1,2})\s?(?:to|tb)\b/);
  if (to && /disque|drive|hdd|purple|skyhawk/.test(t)) push('capacite', 'Capacité', `${to[1]} To`, 'Plus la capacité est grande, plus on garde de jours d’enregistrement.');
  if (p.category === 'reseau') {
    const ports = t.match(/(\d{1,2})\s?ports?/); if (ports) push('ports', 'Ports réseau', `${ports[1]} ports${/gigabit|1000/.test(t) ? ' Gigabit' : ''}`);
    const w = t.match(/(\d{2,3})\s?w\b/); if (w && /poe/.test(t)) push('budget', 'Puissance PoE totale', `${w[1]} W`, 'Puissance partagée entre les caméras branchées.');
    if (/non manageable|unmanaged|non-manag/.test(t)) push('manage', 'Configuration', 'Prêt à l’emploi (non manageable)', 'Rien à configurer : on branche et ça marche.');
  }
  const force = t.match(/(\d{3,4})\s?(?:kg|dan)/);
  if (p.category === 'controle-acces' && force) push('force', 'Force de retenue', `${force[1]} kg`, 'Force qu’il faut pour forcer la porte fermée.');
  const volt = t.match(/(12|13[.,]8|24|27[.,]6)\s?v(?:dc|cc)?\b/);
  if ((p.category === 'controle-acces' || p.category === 'accessoires') && volt) {
    const amp = t.match(/(\d{1,2}(?:[.,]\d)?)\s?a\b/);
    push('tension', 'Tension', `${num(volt[1])} V${amp && /alimentation|psu|power supply/.test(t) ? ` – ${num(amp[1])} A` : ''}`);
  }
  if (/batterie|battery/.test(t) && p.category === 'accessoires' && /alimentation|psu/.test(t)) push('secours', 'Secours', 'Emplacement batterie de secours', 'Continue de fonctionner pendant une coupure de courant.');
  return out;
}

/** Termes techniques présents dans le texte, avec leur explication. */
export function glossaryOf(p: Product) {
  const t = n(`${p.name} ${p.description ?? ''}`);
  return GLOSSAIRE.filter((g) => g.re.test(t)).slice(0, 6);
}

/**
 * Pour une fiche à plusieurs versions : ce que chaque version a de différent, en clair.
 * Renvoie { [version]: ['Dissuasion active', 'Micro intégré'] } et les lignes du tableau comparatif.
 */
export function compareVersions(variants: Product[]) {
  const byVersion = new Map<string, Product>();
  for (const p of variants) { const v = p.variant?.version; if (v && !byVersion.has(v)) byVersion.set(v, p); }
  const versions = [...byVersion.keys()];
  const specs = new Map(versions.map((v) => [v, specsOf(byVersion.get(v)!)]));
  const keys = [...new Set([...specs.values()].flatMap((s) => s.map((x) => x.key)))].filter((k) => k !== 'objectif');
  const rows: { label: string; values: (string | null)[] }[] = [];
  for (const k of keys) {
    const vals = versions.map((v) => specs.get(v)!.find((s) => s.key === k)?.value ?? null);
    if (new Set(vals).size > 1) rows.push({ label: specs.get(versions.find((v, i) => vals[i])!)!.find((s) => s.key === k)!.label, values: vals });
  }
  const summary: Record<string, string> = {};
  for (const [i, v] of versions.entries()) {
    const own = rows.filter((r) => r.values[i] && (r.values.filter((x) => x === r.values[i]).length < versions.length)).map((r) => (r.label === 'Dissuasion active' || r.label === 'Audio' || r.label === 'Détection intelligente' ? r.values[i]! : `${r.label} : ${r.values[i]}`));
    if (own.length) summary[v] = own.slice(0, 2).join(' · ');
  }
  return { versions, rows, summary };
}
