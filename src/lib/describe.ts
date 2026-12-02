// Descriptions de vente : rédigées pour donner envie d'acheter ET faire comprendre le produit.
// Règle : on ne dit que ce que la description du fabricant (ou la référence) indique, reformulé en bénéfices concrets.
// Les textes par gamme ne contiennent que des informations générales vraies pour toute la gamme.
import type { Group, Product } from './catalog';
import { facetsOf, seriesOf, keypadBadge, needsHdd, hddIncluded, mentionsPoe } from './catalog';
import { specsOf } from './specs';
import OFFICIEL from '../data/fiches-officielles.json';

/** Informations vérifiées sur le site du fabricant (src/data/fiches-officielles.json). */
interface Officiel { found?: boolean; source: string; ip?: string; ik?: string; micro?: boolean; hautParleur?: boolean; sd?: number; ia?: string; angle?: number; onvif?: boolean; modes?: string; faits?: Point[] }
const officielOf = (ref: string) => { const o = (OFFICIEL as unknown as Record<string, Officiel>)[ref]; return o && o.found !== false && o.source ? o : undefined; };

export interface Point { t: string; d: string }
export interface Note { text: string; href?: string; link?: string }
export interface SalesCopy { accroche: string; intro: string[]; points: Point[]; usages: string[]; notes: Note[]; source?: string }

const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
const fr = (x: string | number) => String(x).replace('.', ',');
const join = (l: string[]) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);

/** Textes de gamme : informations générales, vraies pour tous les produits de la gamme. */
function seriesText(g: Group): string | undefined {
  const sr = seriesOf(g)?.label ?? '';
  const t = n(`${g.name} ${g.main.description ?? ''}`);
  if (g.brand === 'Dahua' && /\bhac-|hdcvi|analogique/.test(t) && !/Lite/.test(sr)) return undefined;
  if (g.brand === 'Dahua') {
    if (/WizSense 2/.test(sr)) return 'La gamme WizSense 2 de Dahua est le cœur de gamme du fabricant : détection intelligente des personnes et des véhicules intégrée à la caméra, pour des alertes fiables sans fausses alarmes à répétition.';
    if (/WizSense 3/.test(sr)) return 'La gamme WizSense 3 de Dahua ajoute des fonctions d’analyse plus poussées à la détection des personnes et des véhicules : un cran au-dessus pour les sites professionnels.';
    if (/WizMind/.test(sr)) return 'WizMind est la gamme professionnelle de Dahua, dotée d’une intelligence artificielle avancée pour les sites exigeants.';
    if (/Lite/.test(sr)) return 'La gamme Lite de Dahua va à l’essentiel : une image nette et fiable à un prix contenu, idéale pour équiper une maison ou un petit commerce sans se ruiner.';
  }
  if (g.brand === 'Hikvision') {
    if (/Value/.test(sr)) return 'La gamme Value de Hikvision offre la qualité d’image de l’un des leaders mondiaux de la vidéosurveillance, à un prix d’entrée de gamme.';
    if (/ColorVu/.test(sr)) return 'Avec la technologie ColorVu de Hikvision, l’image reste en couleur même la nuit : vêtements, véhicules et visages sont bien plus faciles à identifier.';
    if (/AcuSense/.test(sr)) return 'La technologie AcuSense de Hikvision reconnaît les personnes et les véhicules : vous n’êtes alerté que lorsque c’est vraiment utile.';
  }
  if (g.brand === 'Ajax') {
    if (/superior/.test(t)) return 'La gamme Superior d’Ajax est la ligne professionnelle du fabricant, pensée pour les installations exigeantes (entreprises, commerces, sites sensibles).';
    return 'Ajax est l’une des références européennes de l’alarme sans fil : design soigné, installation rapide et pilotage complet depuis l’application Ajax.';
  }
  return undefined;
}

const usagesCam = (f: ReturnType<typeof facetsOf>, ext: boolean): string[] => {
  if (f.techno === '4G') return ['Chantier', 'Terrain ou entrepôt sans internet', 'Résidence secondaire'];
  if (f.forme === 'PTZ') return ['Parking', 'Cour ou grand terrain', 'Entrepôt', 'Façade de commerce'];
  if (f.zoom === 'Zoom motorisé') return ['Portail ou entrée éloignée', 'Parking', 'Allée', 'Cour d’immeuble'];
  if (f.forme === 'Bullet') return ['Façade', 'Jardin et allée', 'Portail', 'Parking'];
  if (f.forme === 'Dôme') return ['Hall d’entrée', 'Commerce ouvert au public', 'Couloir', 'Lieu exposé au vandalisme'];
  if (f.forme === 'Intérieure' || f.techno === 'Wi-Fi') return ['Pièce de vie', 'Bureau', 'Boutique', 'Résidence secondaire'];
  return ext ? ['Entrée et façade', 'Boutique', 'Bureau', 'Garage'] : ['Entrée', 'Boutique', 'Bureau', 'Couloir'];
};

/** Description de vente pour une fiche (et la version choisie). */
export function salesCopyOf(g: Group, p: Product = g.main): SalesCopy {
  const f = facetsOf(g);
  const sp = Object.fromEntries(specsOf(p).map((x) => [x.key, x]));
  const t = n(`${p.name} ${p.description ?? ''} ${p.model ?? ''}`);
  const has = (re: RegExp) => re.test(t);
  const intro: string[] = []; const points: Point[] = []; let usages: string[] = []; const notes: Note[] = [];
  const pt = (k: string, title: string, fallback?: string) => { const s = sp[k]; if (s) points.push({ t: title.replace('{v}', title.startsWith('{v}') ? s.value : s.value.charAt(0).toLowerCase() + s.value.slice(1)), d: s.plain ?? fallback ?? '' }); };
  const poeNote = () => { if (mentionsPoe(g) && f.poe !== 'Non PoE') notes.push({ text: 'Vous découvrez le PoE ?', href: '/poe', link: 'Le PoE expliqué simplement' }); };
  let accroche = '';
  const st = seriesText(g);

  // ---------------------------------------------------------------- Caméras
  const off = officielOf(p.ref);
  if (g.category === 'cameras' && (f.forme || /^Caméra/.test(g.title))) {
    // Compléments vérifiés sur le site du fabricant
    if (off?.ip && !sp.ip) sp.ip = { key: 'ip', label: 'Utilisation', value: `Intérieur et extérieur (${off.ip})`, plain: 'Étanche à la pluie et à la poussière.' };
    if (off?.ia) sp.ia = { key: 'ia', label: 'Détection intelligente', value: 'Personnes et véhicules', plain: `${off.ia.replace(/\.$/, '')} : des alertes fiables, sans fausse alarme à cause des animaux ou de la pluie.` };
    if (off?.micro && off?.hautParleur && (!sp.audio || sp.audio.value === 'Micro intégré')) sp.audio = { key: 'audio', label: 'Audio', value: 'Micro et haut-parleur intégrés', plain: 'On peut écouter et parler à distance depuis le téléphone.' };
    else if (off?.micro && !sp.audio) sp.audio = { key: 'audio', label: 'Audio', value: 'Micro intégré', plain: 'Enregistre le son avec l’image.' };
    if (off?.ik && !sp.ik) sp.ik = { key: 'ik', label: 'Anti-vandale', value: `Oui (${off.ik})`, plain: 'Résiste aux coups.' };
    if (off?.sd && !sp.sd) sp.sd = { key: 'sd', label: 'Stockage intégré', value: `Carte microSD jusqu’à ${off.sd} Go`, plain: 'Peut enregistrer seule, sans enregistreur.' };
    const ext = !!sp.ip || f.forme === 'Bullet';
    const res = f.res ?? 0;
    const img = res >= 8 ? 'image 4K ultra détaillée' : res >= 5 ? `image très nette (${fr(res)} MP)` : res >= 4 ? 'image 2K nette' : res ? 'image Full HD' : 'image nette';
    const nuit = sp.nuit ? (/couleur/.test(sp.nuit.value) && !/infrarouge/.test(sp.nuit.value) ? 'couleur même la nuit' : /lumi[eè]re/.test(sp.nuit.value) ? 'couleur la nuit dès qu’un intrus approche' : `vision de nuit${sp.nuit.value.match(/(\d{2,3}) m/) ? ` jusqu’à ${sp.nuit.value.match(/(\d{2,3}) m/)![1]} m` : ''}`) : '';
    const feats = [img, nuit, sp.ia ? 'détection des personnes et des véhicules' : ''].filter(Boolean);
    const forme = ({ Bullet: 'bullet', Tourelle: 'tourelle', 'Dôme': 'dôme', PTZ: 'motorisée PTZ', Fisheye: 'fisheye 360°', 'Intérieure': 'intérieure' } as Record<string, string>)[f.forme ?? ''] ?? '';
    const where = ext ? 'votre façade, votre entrée ou votre terrain' : f.forme === 'Intérieure' ? 'votre intérieur' : 'votre maison ou votre commerce';
    const j = join(feats);
    accroche = `${j[0].toUpperCase()}${j.slice(1)} : cette caméra ${forme ? `${forme} ` : ''}${g.brand}${sp.ip ? ' étanche' : ''} protège ${where}, de jour comme de nuit.`;
    if (st) intro.push(st);
    if (f.forme === 'Tourelle') intro.push('Le format tourelle est le plus polyvalent : discret, facile à orienter, et sans bulle devant l’objectif, donc pas de reflet la nuit ni de toile d’araignée qui gêne l’image.');
    if (f.forme === 'Bullet') intro.push('Le format bullet est très visible : il dissuade avant même d’enregistrer, et sa visière protège l’objectif de la pluie et du soleil.');
    if (f.forme === 'Dôme') intro.push(sp.ik ? 'Le dôme anti-vandale protège l’objectif derrière une coque renforcée : le bon choix pour un lieu accessible à tous.' : 'Le format dôme est compact et discret : il se fond au plafond et on ne sait pas où il regarde.');
    if (f.forme === 'PTZ') intro.push('Une caméra PTZ tourne, s’incline et zoome à distance : une seule caméra peut surveiller tout un espace et suivre ce qui s’y passe.');
    if (f.zoom === 'Zoom motorisé' && f.forme !== 'PTZ') intro.push('Son zoom motorisé se règle depuis l’ordinateur ou le téléphone : on cadre exactement la zone voulue, même une fois la caméra posée.');
    pt('res', 'Résolution {v}');
    pt('nuit', 'Vision de nuit : {v}');
    pt('ia', 'Détection intelligente des personnes et véhicules');
    pt('objectif', 'Objectif {v}');
    if (off?.angle && sp.objectif && /objectif/i.test(points.at(-1)?.t ?? '')) points[points.length - 1].d = off.angle >= 80 ? `Grand angle : environ ${off.angle}° de champ horizontal, de quoi couvrir une entrée, une pièce ou une cour.` : `Champ horizontal d’environ ${off.angle}° : une vue plus serrée, qui porte plus loin.`;
    if (off?.modes) points.push({ t: 'Éclairage au choix', d: `${off.modes} : vous choisissez entre discrétion et image en couleur.` });
    pt('dissuasion', 'Dissuasion active');
    pt('audio', '{v}');
    pt('ip', 'Étanche : {v}');
    pt('ik', 'Anti-vandale IK10');
    pt('sd', '{v}');
    if (has(/\bwdr\b/)) points.push({ t: 'WDR (contre-jour)', d: 'Image lisible même face à une porte vitrée ou une fenêtre ensoleillée.' });
    if (has(/h\.?265/)) points.push({ t: 'Compression H.265', d: 'Prend moins de place sur le disque dur : plus de jours d’enregistrement gardés.' });
    if (off?.onvif || has(/onvif/)) points.push({ t: 'Compatible ONVIF', d: 'Fonctionne aussi avec des enregistreurs d’autres marques.' });
    usages = usagesCam(f, ext);
    if (f.techno === 'IP') {
      notes.push({ text: `Se branche avec un câble réseau RJ45 sur un enregistreur NVR${g.brand === 'Ajax' ? ' Ajax' : ` (idéalement ${g.brand})`} ou un switch PoE : un seul câble pour le courant et l’image.` });
      if (g.brand === 'Ajax') notes.push({ text: 'Se configure et se consulte dans l’application Ajax, avec le reste de votre système Ajax.' });
    }
    if (f.techno === 'Analogique HD') notes.push({ text: 'Caméra analogique HD : elle se branche en câble coaxial sur un enregistreur XVR / DVR et demande une alimentation électrique séparée. Idéale pour remplacer d’anciennes caméras en gardant les câbles existants.' });
    if (f.techno === 'Wi-Fi') notes.push({ text: 'Connexion Wi-Fi : pas de câble réseau à tirer, prévoyez simplement une prise électrique à proximité.' });
    if (f.techno === '4G') notes.push({ text: 'Connexion 4G : prévoyez une carte SIM avec forfait data.' });
    if (sp.sd) notes.push({ text: 'Peut enregistrer seule sur carte microSD (carte non fournie), même sans enregistreur.' });
    poeNote();
  }

  // ---------------------------------------------------------------- Enregistreurs et disques
  else if (g.category === 'enregistreurs' && f.forme === 'Disque dur') {
    const to = sp.capacite?.value;
    accroche = `${to ? `${to} ` : ''}conçus pour la vidéosurveillance : ce disque dur ${g.brand} enregistre vos caméras jour et nuit, en continu.`;
    if (has(/purple|skyhawk|surveillance/)) intro.push('Contrairement à un disque d’ordinateur classique, un disque « vidéosurveillance » est fait pour écrire en permanence, 24 h/24, plusieurs flux vidéo à la fois.');
    intro.push('Il s’installe à l’intérieur de l’enregistreur (NVR ou XVR) : plus la capacité est grande, plus vous gardez de jours d’images.');
    pt('capacite', 'Capacité {v}');
    usages = ['Enregistreur NVR ou XVR', 'Remplacement d’un disque plein ou en panne', 'Allonger la durée de conservation'];
    notes.push({ text: 'Vérifiez le nombre d’emplacements de votre enregistreur (indiqué sur sa fiche) et la capacité maximale qu’il accepte.' });
  } else if (g.category === 'enregistreurs' && f.forme) {
    const ip = f.forme === 'NVR (IP)';
    const voies = f.res;
    accroche = `${voies ? `Jusqu’à ${voies} caméras` : 'Vos caméras'} enregistrées en continu et visibles sur votre téléphone${f.poe === 'PoE' ? ', branchées directement sur l’enregistreur grâce au PoE intégré' : ''} : le cœur de votre installation ${g.brand}.`;
    intro.push(ip ? 'Un enregistreur NVR reçoit les images des caméras IP, les garde sur son disque dur et vous les envoie sur l’application mobile : en direct, en relecture, et avec une alerte en cas de détection.'
      : 'Un enregistreur XVR / DVR reçoit les images des caméras analogiques HD par câble coaxial, les enregistre et vous les envoie sur l’application mobile.');
    if (f.poe === 'PoE') intro.push('Avec le PoE intégré, chaque caméra se branche directement derrière l’enregistreur avec un seul câble réseau RJ45, qui apporte le courant et l’image : pas de switch ni de prise électrique supplémentaire.');
    if (f.poe === 'Non PoE' && ip) intro.push('Cet enregistreur n’a pas de PoE : les caméras se branchent sur un switch PoE (ou ont chacune leur alimentation), lui-même relié à l’enregistreur.');
    if (has(/wizsense/)) intro.push('Grâce à l’intelligence WizSense de Dahua, il fait la différence entre une personne, un véhicule et le reste : les recherches et les alertes vont à l’essentiel.');
    if (has(/acusense/)) intro.push('Avec AcuSense de Hikvision, il distingue les personnes et les véhicules : moins de fausses alertes et des recherches plus rapides.');
    if (has(/acuseek/)) intro.push('La recherche AcuSeek permet de retrouver un passage en tapant simplement une description, sans faire défiler des heures de vidéo.');
    pt('voies', '{v}');
    pt('poeports', '{v} PoE');
    pt('baies', 'Disques durs : {v}');
    if (has(/h\.?265/)) points.push({ t: 'Compression H.265', d: 'Prend moins de place : plus de jours d’enregistrement sur le même disque.' });
    if (has(/hdmi/)) points.push({ t: 'Sortie HDMI', d: 'Branchez un écran ou une télévision pour voir les caméras sur place.' });
    if (has(/(\d{1,2}) ?mp/)) { const m = t.match(/jusqu.(?:a|à) (\d{1,2}) ?mp|(\d{1,2}) ?mp/); const v = m?.[1] ?? m?.[2]; if (v && +v >= 4) points.push({ t: `Caméras jusqu’à ${v} MP`, d: 'Accepte des caméras haute résolution.' }); }
    usages = voies && voies <= 4 ? ['Maison', 'Petit commerce', 'Cabinet, bureau'] : voies && voies <= 8 ? ['Maison avec terrain', 'Commerce', 'Bureaux'] : ['Entreprise', 'Entrepôt', 'Copropriété', 'Grand commerce'];
    if (needsHdd(g)) notes.push({ text: 'Disque dur non inclus : ajoutez-en un pour enregistrer (choix proposés plus bas sur cette page).' });
    if (hddIncluded(g)) notes.push({ text: 'Livré avec son stockage : prêt à enregistrer dès l’installation.' });
    notes.push({ text: ip ? `Idéalement avec des caméras IP ${g.brand === 'Ajax' ? 'Ajax' : g.brand} pour profiter de toutes les fonctions intelligentes.` : 'Se raccorde aux caméras analogiques HD par câble coaxial (connecteurs BNC).' });
    poeNote();
  }

  // ---------------------------------------------------------------- Alarmes
  else if (g.category === 'alarmes') {
    const ty = f.type ?? '';
    const ajax = g.brand === 'Ajax';
    const wl = sp.radio?.value;
    const devices = t.match(/jusqu.(?:a|à) (\d{2,4}) (?:appareils|peripheriques|zones|detecteurs|dispositifs)/)?.[1];
    if (ty === 'Centrales' || ty === 'Kits alarme') {
      const links = [has(/ethernet|\blan\b|tcp\/ip/) && 'Ethernet', has(/wi-?fi/) && 'Wi-Fi', has(/\b4g\b|lte/) && '4G', !has(/\b4g\b|lte/) && has(/\b2g\b|gprs|gsm/) && '2G', has(/2 ?sim|deux cartes sim|double sim/) && 'deux cartes SIM'].filter(Boolean) as string[];
      accroche = ty === 'Kits alarme' ? `Tout pour démarrer dans une seule boîte : la centrale ${g.brand} et ses premiers détecteurs, prêts à protéger votre maison ou votre local.` : `Le cerveau de votre alarme ${g.brand} : il reçoit les détecteurs, déclenche les sirènes et vous prévient instantanément sur votre téléphone.`;
      if (st && ajax) intro.push(st);
      if (links.length) intro.push(`Elle communique par ${join(links)} : si une connexion tombe, l’alarme peut passer par une autre pour vous prévenir.`);
      if (devices) points.push({ t: `Jusqu’à ${devices} appareils`, d: 'De quoi équiper une maison comme un grand local.' });
      if (has(/\b4g\b|lte/)) points.push({ t: 'Connexion 4G', d: 'Continue de vous prévenir même si internet est coupé.' });
      if (has(/batterie|battery|backup/)) points.push({ t: 'Batterie de secours', d: 'Reste active pendant une coupure de courant.' });
      if (has(/photo|verification/)) points.push({ t: 'Vérification par photo', d: 'Compatible avec les détecteurs qui prennent une photo lors d’une alarme.' });
      pt('radio', 'Liaison {v}');
      usages = ['Maison', 'Appartement', 'Commerce', 'Bureaux'];
      if (has(/ax ?pro/)) notes.push({ text: 'Fonctionne avec les détecteurs, sirènes et claviers sans fil Hikvision AX Pro.' });
      if (ajax) notes.push({ text: 'Se pilote depuis l’application Ajax : armement, alertes, historique et réglages.' });
      if (has(/\b(2g|4g|gsm|gprs|lte|sim)\b/)) notes.push({ text: 'Carte SIM non fournie.' });
    } else {
      const what = /mouvement/.test(ty) ? 'détecteur de mouvement' : /ouverture/.test(ty) ? 'détecteur d’ouverture' : /photo/.test(ty) ? 'détecteur avec prise de photo' : /Sirènes/.test(ty) ? 'sirène' : /Claviers/.test(ty) ? (/badge|tag|pass/.test(n(g.title)) ? 'badge' : 'clavier') : /Télécommandes/.test(ty) ? 'télécommande' : /Répéteurs/.test(ty) ? 'module' : /Capteurs/.test(ty) ? 'capteur' : 'accessoire';
      const role: Record<string, string> = {
        'détecteur de mouvement': 'repère toute présence dans la pièce et déclenche l’alarme en quelques instants',
        'détecteur d’ouverture': 'vous prévient dès qu’une porte ou une fenêtre s’ouvre, avant même que l’intrus n’entre',
        'détecteur avec prise de photo': 'détecte l’intrus et vous envoie des photos : vous savez tout de suite s’il s’agit d’une vraie intrusion',
        sirène: 'fait fuir l’intrus et alerte le voisinage',
        clavier: 'permet d’armer et de désarmer l’alarme en un geste',
        badge: 'arme et désarme l’alarme sans code, d’un simple passage devant le clavier',
        télécommande: 'arme, désarme ou déclenche une alerte depuis votre poche',
        module: 'complète votre système d’alarme',
        capteur: 'surveille votre logement au-delà des intrusions',
        accessoire: 'complète votre système d’alarme',
      };
      accroche = `Ce ${what} ${g.brand}${wl === 'Sans fil' || wl === 'Sans fil bidirectionnel' ? ' sans fil' : ''} ${role[what]}.`;
      if (/fumee|smoke/.test(t) && what === 'capteur') accroche = `Ce détecteur ${g.brand} vous alerte dès l’apparition de fumée, pour réagir avant que le feu ne se propage.`;
      if (/fuite|leak|eau/.test(t) && what === 'capteur') accroche = `Ce détecteur de fuite d’eau ${g.brand} vous prévient au moindre dégât des eaux, avant que les dégâts ne s’étendent.`;
      if (/repeteur|rex|range extender/.test(t)) accroche = `Ce répéteur ${g.brand} prolonge la portée radio de votre alarme : idéal pour une grande maison, un sous-sol ou un bâtiment annexe.`;
      if (ajax && st) intro.push(st);
      if (what === 'détecteur de mouvement' && has(/exterieur|outdoor/)) intro.push('Conçu pour l’extérieur, il détecte les intrus avant même qu’ils n’atteignent la maison.');
      if (what === 'détecteur avec prise de photo') intro.push('Les photos arrivent dans l’application en quelques secondes : fini le doute entre fausse alerte et vraie intrusion.');
      const kb = keypadBadge(g);
      if (kb === 'Compatible badge') points.push({ t: 'Compatible badges', d: 'Désarmement d’un simple passage de badge, sans retenir de code.' });
      if (kb === 'Code uniquement') points.push({ t: 'Code d’accès', d: 'Armement et désarmement par code.' });
      const db = t.match(/(\d{2,3})\s?db/)?.[1]; if (db && what === 'sirène') points.push({ t: `Puissance ${db} dB`, d: 'Un volume qui s’entend de loin.' });
      if (what === 'sirène' && has(/flash|led|lumin/)) points.push({ t: 'Flash lumineux', d: 'Repérable de loin, même en pleine nuit.' });
      pt('radio', 'Liaison {v}');
      pt('portee', 'Portée radio {v}');
      pt('pile', '{v}');
      pt('animaux', '{v}');
      pt('zone', 'Détection {v}');
      if (has(/anti-?masqu|antimask/)) points.push({ t: 'Anti-masquage', d: 'Détecte si quelqu’un tente de le cacher ou de le couvrir.' });
      if (has(/autoprotection|tamper|anti-?sabotage/)) points.push({ t: 'Anti-sabotage', d: 'Alerte si quelqu’un tente de l’ouvrir ou de l’arracher.' });
      const pack = t.match(/\((\d+) ?(?:pcs|pieces)\)|lot de (\d+)/); if (pack) points.unshift({ t: `Lot de ${pack[1] ?? pack[2]}`, d: 'Un badge par personne, à associer en quelques secondes.' });
      usages = what === 'détecteur d’ouverture' ? ['Porte d’entrée', 'Porte-fenêtre', 'Fenêtre', 'Garage'] : what === 'sirène' ? (has(/exterieur|outdoor|street/) ? ['Façade', 'Pignon visible de la rue'] : ['Couloir', 'Pièce principale']) : what === 'détecteur de mouvement' || what === 'détecteur avec prise de photo' ? ['Séjour', 'Couloir', 'Bureau', 'Boutique'] : [];
      if (ajax && !/hub/.test(n(g.title))) notes.push({ text: 'Nécessite une centrale Ajax (Hub). Se configure en quelques secondes dans l’application Ajax.' });
      if (has(/ax ?pro/)) notes.push({ text: 'Compatible avec la centrale Hikvision AX Pro.' });
    }
  }

  // ---------------------------------------------------------------- Incendie
  else if (g.category === 'incendie') {
    accroche = /fumee|smoke/.test(t) ? `Ce détecteur ${g.brand} donne l’alerte dès les premières fumées, pour sortir à temps et protéger les vôtres.`
      : /\bco\b|monoxyde|carbon/.test(t) ? `Ce détecteur ${g.brand} surveille le monoxyde de carbone, un gaz invisible et inodore, et vous alerte avant qu’il ne devienne dangereux.`
      : /chaleur|heat/.test(t) ? `Ce détecteur ${g.brand} réagit à une hausse anormale de la température : idéal dans une cuisine ou un garage, où la fumée déclencherait de fausses alertes.`
      : /sirene|sounder|flash|vad/.test(t) ? `Cette sirène incendie ${g.brand} alerte tous les occupants, par le son${/flash|vad/.test(t) ? ' et la lumière' : ''}, pour une évacuation rapide.`
      : `Un équipement de sécurité incendie ${g.brand} pour protéger les personnes et les bâtiments.`;
    if (/alimentation|psu|power supply/.test(t)) {
      const v = t.match(/(\d{2}[.,]?\d?) ?v/)?.[1], a = t.match(/(\d{1,2}[.,]?\d?) ?a\b/)?.[1];
      accroche = `Alimentation ${g.brand}${v ? ` ${fr(v)} V` : ''}${a ? ` – ${fr(a)} A` : ''} certifiée pour les systèmes de détection incendie : elle garde votre installation sous tension, même pendant une coupure de courant grâce à ses batteries.`;
      if (has(/sabotage|tamper/)) points.push({ t: 'Anti-sabotage', d: 'Signale toute ouverture du boîtier.' });
      if (has(/defaut|fault/)) points.push({ t: 'Sorties de défaut', d: 'Signale à la centrale une coupure secteur ou une batterie faible.' });
      const bat = t.match(/batterie max\.? ?(\d)x ?(\d{1,2}) ?ah/); if (bat) points.push({ t: `Batteries jusqu’à ${bat[1]} × ${bat[2]} Ah`, d: 'Batteries vendues à part : autonomie selon la capacité choisie.' });
    }
    if (g.brand === 'Ajax') intro.push('Les équipements incendie Ajax se relient sans fil à leur centrale et envoient l’alerte sur le téléphone, même quand personne n’est sur place.');
    if (has(/en ?54/)) points.push({ t: 'Norme EN 54', d: 'Norme européenne des systèmes de détection incendie pour les bâtiments.' });
    if (has(/en ?14604/)) points.push({ t: 'Norme EN 14604', d: 'Norme des détecteurs de fumée pour les logements.' });
    pt('radio', 'Liaison {v}'); pt('portee', 'Portée radio {v}'); pt('pile', '{v}');
    usages = ['Logement', 'Commerce', 'Bureaux', 'Établissement recevant du public'];
  }

  // ---------------------------------------------------------------- Contrôle d'accès
  else if (g.category === 'controle-acces') {
    const ty = f.type ?? '';
    if (/Ventouses/.test(ty)) {
      accroche = `Cette ventouse électromagnétique ${g.brand} verrouille votre porte avec ${sp.force ? `une force de ${sp.force.value}` : 'une grande force'} et la libère instantanément au passage d’un badge ou à l’appui sur le bouton de sortie.`;
      intro.push('Sans pièce mécanique qui s’use, la ventouse est fiable et silencieuse. En cas de coupure de courant, elle se libère : la porte reste ouvrable pour l’évacuation.');
      pt('force', 'Force de retenue {v}'); pt('tension', 'Alimentation {v}');
      usages = ['Porte d’entrée de bureaux', 'Local technique', 'Hall d’immeuble', 'Porte de service'];
    } else if (/Gâches/.test(ty)) {
      accroche = `Cette gâche électrique ${g.brand} se pose dans l’encadrement de la porte : discrète, elle déverrouille la porte à distance, au badge ou au bouton.`;
      if (has(/emission/)) intro.push('Gâche « à émission » : la porte reste verrouillée même en cas de coupure de courant.');
      if (has(/rupture/)) intro.push('Gâche « à rupture » : la porte se déverrouille en cas de coupure de courant, pour faciliter l’évacuation.');
      pt('tension', 'Alimentation {v}');
      usages = ['Porte d’entrée', 'Portillon', 'Porte de bureau'];
    } else if (/Lecteurs/.test(ty) || /reconnaissance faciale|face recognition|terminal|lecteur/.test(n(g.title))) {
      const modes = [has(/badge|rfid|mifare|em ?id|carte|card/) && 'badge', has(/clavier|keypad|code/) && 'code', has(/empreinte|fingerprint/) && 'empreinte digitale', has(/qr/) && 'QR code', has(/visage|face|facial/) && 'reconnaissance du visage'].filter(Boolean) as string[];
      accroche = `Ouvrez la porte ${modes.length ? `par ${join(modes)}` : 'en un geste'} : ce lecteur ${g.brand} remplace les clés et vous dit qui est entré, et quand.`;
      intro.push('Un badge perdu se désactive en quelques secondes : plus besoin de changer la serrure.');
      if (sp.ip) points.push({ t: 'Pose en extérieur', d: sp.ip.value });
      usages = ['Entrée de bureaux', 'Local réservé au personnel', 'Résidence', 'Salle serveur'];
      notes.push({ text: 'Se raccorde à une centrale de contrôle d’accès, de préférence de la même marque.' });
    } else if (/Centrales/.test(ty)) {
      const portes = t.match(/(\d)\s?portes?|(\d)\s?doors?/); const np = portes?.[1] ?? portes?.[2];
      accroche = `Le cerveau de votre contrôle d’accès ${g.brand}${np ? ` pour ${np} porte${+np > 1 ? 's' : ''}` : ''} : qui peut entrer, où et à quelle heure, tout se règle simplement.`;
      intro.push('Les lecteurs, ventouses ou gâches et boutons de sortie s’y raccordent ; chaque badge peut avoir ses propres droits et horaires.');
      usages = ['Bureaux', 'Entreprise', 'Résidence', 'Établissement recevant du public'];
    } else if (/Boutons/.test(ty)) {
      accroche = has(/bris de glace|\bdm\b|urgence|emergency/) ? `Ce boîtier ${g.brand} déverrouille la porte en cas d’urgence : indispensable pour sécuriser l’évacuation d’un local équipé d’un contrôle d’accès.`
        : `Ce bouton de sortie ${g.brand} déverrouille la porte de l’intérieur d’un simple appui : sortir reste aussi simple qu’avant.`;
      usages = ['Côté intérieur d’une porte contrôlée', 'Issue de secours'];
    } else if (/Alimentations/.test(ty)) {
      accroche = `Une alimentation ${g.brand} ${sp.tension ? sp.tension.value : ''} fiable et stable pour vos lecteurs, ventouses et gâches.`.replace(/\s+/g, ' ');
      pt('tension', 'Sortie {v}');
      if (has(/batterie|battery/)) points.push({ t: 'Batterie de secours possible', d: 'Le contrôle d’accès continue de fonctionner pendant une coupure de courant.' });
    } else accroche = `${g.title} : un équipement ${g.brand} pour sécuriser et simplifier l’accès à vos locaux.`;
  }

  // ---------------------------------------------------------------- Interphonie
  else if (g.category === 'interphones') {
    const ty = f.type ?? '';
    const pouces = t.match(/(\d{1,2}(?:[.,]\d)?)\s?(?:"|pouces|inch|”)/)?.[1];
    if (f.kit === 'Kit complet') accroche = `Voyez qui sonne avant d’ouvrir : ce kit d’interphone vidéo ${g.brand} réunit la platine de rue et l’écran intérieur, prêts à poser.`;
    else if (/Moniteurs/.test(ty)) accroche = `Un écran ${pouces ? `de ${fr(pouces)} pouces ` : ''}clair pour voir et parler à vos visiteurs, et ouvrir la porte ou le portail sans vous déplacer.`;
    else if (/Platines/.test(ty)) accroche = `La platine de rue ${g.brand} filme et identifie chaque visiteur : vous voyez qui est là avant d’ouvrir.`;
    else if (/Sonnettes/.test(ty)) accroche = `Cette sonnette vidéo ${g.brand} vous montre qui sonne, sur votre téléphone, même quand vous n’êtes pas chez vous.`;
    else accroche = `${g.title} : pour compléter votre interphone ${g.brand}.`;
    if (f.techno === 'IP') intro.push('En version IP, l’appel peut aussi arriver sur votre téléphone : vous répondez où que vous soyez.');
    if (has(/2 fils|2-wire/) && has(/\bip\b|rj45|sip/)) intro.push('Il fonctionne aussi bien en IP qu’en 2 fils : pratique pour moderniser un ancien interphone en gardant les câbles en place.');
    else if (f.techno === 'Analogique (2 fils)') intro.push('En 2 fils, l’interphone utilise seulement deux fils : parfait pour remplacer un ancien interphone sans recâbler.');
    if (pouces) points.push({ t: `Écran ${fr(pouces)} pouces`, d: 'Une image bien lisible pour reconnaître vos visiteurs.' });
    if (has(/wi-?fi/)) points.push({ t: 'Wi-Fi', d: 'Moins de câbles à tirer.' });
    if (has(/vision de nuit|night|ir\b|infrarouge/)) points.push({ t: 'Vision de nuit', d: 'Vous voyez vos visiteurs même dans l’obscurité.' });
    pt('res', 'Caméra {v}'); pt('ip', 'Platine étanche : {v}');
    usages = ['Maison', 'Portail', 'Petit immeuble', 'Entrée de bureaux'];
  }

  // ---------------------------------------------------------------- Réseau
  else if (g.category === 'reseau') {
    if (f.type === 'Switchs') {
      const ports = sp.ports?.value;
      accroche = f.poe === 'PoE' ? `Branchez et alimentez vos caméras IP avec un seul câble : ce switch PoE ${g.brand}${ports ? ` ${ports}` : ''} apporte à la fois le réseau et le courant.`
        : `Ce switch ${g.brand}${ports ? ` ${ports}` : ''} relie vos équipements réseau entre eux, simplement et de façon fiable.`;
      if (f.poe === 'PoE') intro.push('Idéal quand l’enregistreur n’a pas assez de prises PoE, ou pour regrouper des caméras éloignées avant de rejoindre l’enregistreur.');
      if (f.poe === 'Non PoE') intro.push('Ce switch n’alimente pas les caméras (non PoE) : il convient pour relier un enregistreur, une box ou des ordinateurs.');
      pt('ports', '{v}'); pt('budget', '{v} de puissance PoE'); pt('manage', '{v}');
      usages = f.poe === 'PoE' ? ['Installation de caméras IP', 'Points d’accès Wi-Fi', 'Téléphones IP'] : ['Baie informatique', 'Bureau', 'Relier enregistreur et box'];
    } else if (f.type === 'Injecteurs PoE') {
      accroche = `Cet injecteur PoE ${g.brand} alimente une caméra IP par son câble réseau : la solution simple quand on n’a ni enregistreur ni switch PoE.`;
      usages = ['Ajouter une caméra isolée', 'Point d’accès Wi-Fi'];
    } else accroche = `${g.title} : un équipement réseau ${g.brand} fiable pour votre installation.`;
    poeNote();
  }

  // ---------------------------------------------------------------- Câblage
  else if (g.category === 'cablage') {
    const ty = f.type ?? '';
    if (/RJ45/.test(ty) && /^Câble réseau RJ45/.test(g.title)) {
      const ext = /extérieur/.test(g.title);
      accroche = `Le câble réseau RJ45 ${g.brand} pour relier vos caméras IP à l’enregistreur ou au switch : il transporte l’image et, en PoE, le courant.`;
      if (/Cat6/.test(g.title)) intro.push('Le Cat6 offre de la marge pour aujourd’hui et pour demain : caméras 4K, réseau Gigabit.');
      if (/Cat5e/.test(g.title)) intro.push('Le Cat5e suffit pour la grande majorité des caméras de vidéosurveillance, à un prix plus doux.');
      if (/FTP/.test(g.title)) intro.push('Blindé (FTP), il résiste mieux aux perturbations électriques, par exemple quand il passe près de câbles de courant.');
      if (ext) intro.push('Gaine extérieure : il peut passer dehors, le long d’une façade ou en gaine.');
      if (has(/lszh/)) points.push({ t: 'Gaine LSZH', d: 'En cas d’incendie, dégage peu de fumée et pas de gaz halogénés : recommandé dans les bâtiments.' });
      const len = g.title.match(/(\d{2,3}) m$/)?.[1]; if (len) points.push({ t: `${len} mètres`, d: 'De quoi câbler plusieurs caméras (100 m maximum par câble entre caméra et enregistreur).' });
      usages = ext ? ['Façade', 'Passage extérieur en gaine', 'Liaison entre bâtiments'] : ['Câblage intérieur', 'Faux plafond', 'Goulotte'];
      notes.push({ text: 'Connecteurs RJ45 et pince à sertir à prévoir pour faire vos raccordements.' });
      poeNote();
    } else if (/Coaxial/.test(ty)) accroche = `${g.title} : pour raccorder vos caméras analogiques HD à l’enregistreur XVR / DVR.`;
    else if (/alarme/.test(ty)) {
      const paires = t.match(/(\d{1,2}) paires?/)?.[1]; const cond = t.match(/(\d{1,2}) ?x ?0[,.]\d{1,2}/)?.[0];
      const len = t.match(/(\d{2,3}) ?m\b/)?.[1];
      accroche = `Câble ${g.brand}${paires ? ` ${paires} paires` : cond ? ` ${cond.replace(/ /g, '')} mm²` : ''}${has(/blinde/) ? ' blindé' : ''} pour raccorder détecteurs, claviers, sirènes ou lecteurs de badge à leur centrale.`;
      if (has(/blinde/)) points.push({ t: 'Blindé', d: 'Protégé des perturbations électriques : pas de fausse alarme due au câble.' });
      if (has(/syt/)) points.push({ t: 'Type SYT', d: 'Le câble de référence des installateurs pour l’alarme et le contrôle d’accès.' });
      if (has(/souple/)) points.push({ t: 'Souple', d: 'Facile à passer dans les gaines et les angles.' });
      if (len) points.push({ t: `${len} mètres`, d: 'Longueur du rouleau.' });
      if (has(/cpr/)) points.push({ t: 'Conforme CPR', d: 'Classement au feu obligatoire pour les câbles posés dans les bâtiments.' });
    }
    else accroche = `${g.title} : un indispensable ${g.brand} pour une installation propre et fiable.`;
  }

  // ---------------------------------------------------------------- Accessoires
  else if (g.category === 'accessoires') {
    const ty = f.type ?? '';
    if (/Supports/.test(ty)) {
      const ou = [has(/mural|wall/) && 'au mur', has(/plafond|ceiling/) && 'au plafond', has(/poteau|pole|mat\b/) && 'sur un poteau', has(/angle|corner/) && 'en angle'].filter(Boolean) as string[];
      accroche = `Ce support ${g.brand} fixe votre caméra ${ou.length ? join(ou) : 'proprement'}, solidement et avec un rendu soigné.`;
      notes.push({ text: 'Vérifiez la compatibilité avec votre caméra dans la description du fabricant ci-dessous.' });
    } else if (/Boîtiers/.test(ty)) {
      accroche = `Ce boîtier de dérivation ${g.brand} cache et protège les branchements de la caméra : une pose plus propre, des connexions à l’abri de la pluie.`;
      notes.push({ text: 'Vérifiez la compatibilité avec votre caméra dans la description du fabricant ci-dessous.' });
    } else if (/Alimentations/.test(ty)) {
      accroche = `Une alimentation ${g.brand} ${sp.tension?.value ?? ''} fiable pour vos caméras ou équipements de sécurité.`.replace(/\s+/g, ' ');
      pt('tension', 'Sortie {v}'); pt('secours', '{v}');
    } else if (/Écrans/.test(ty)) {
      const pouces = t.match(/(\d{2})\s?(?:"|pouces|inch|”)/)?.[1];
      accroche = `${pouces ? `Un écran ${pouces} pouces` : 'Un écran'} ${g.brand} pour afficher vos caméras en direct à l’accueil, au comptoir ou dans le bureau.`;
      if (has(/24\/7|24h|24 h/)) points.push({ t: 'Fonctionnement 24 h/24', d: 'Conçu pour rester allumé en permanence.' });
      if (has(/hdmi/)) points.push({ t: 'Entrée HDMI', d: 'Se branche directement sur l’enregistreur.' });
    } else accroche = `${g.title} : un accessoire ${g.brand} pour compléter votre installation.`;
  }

  // Petits équipements reconnus par mots-clés (connecteurs, outillage, accessoires de pose…)
  const generic = !accroche || /: un (accessoire|équipement|indispensable|produit)|: pour compléter/.test(accroche);
  if (generic) {
    const nm = n(g.title);
    const qty = t.match(/(\d{2,3}) (?:pieces|pcs)/)?.[1];
    const K: [RegExp, () => string][] = [
      [/pince a sertir/, () => `Cette pince à sertir ${g.brand} pose vos connecteurs RJ45 proprement et du premier coup : des raccordements fiables, sans faux contact.`],
      [/pince a (denuder|compression)/, () => `Outil ${g.brand} de l’installateur pour préparer et poser les connecteurs coaxiaux proprement : des raccordements fiables et durables.`],
      [/^(kit )?(connecteur|kit) rj45|^connecteur rj45/, () => `Connecteurs RJ45 ${g.brand}${qty ? ` (boîte de ${qty})` : ''} pour terminer vos câbles réseau proprement${has(/traversant/) ? ' : le modèle traversant facilite le sertissage et évite les erreurs de câblage' : ''}.`],
      [/manchon/, () => `Manchons ${g.brand}${qty ? ` (boîte de ${qty})` : ''} pour protéger vos connecteurs RJ45 : la prise ne se casse plus quand on tire sur le câble.`],
      [/coupleur rj45/, () => `Ce coupleur RJ45 ${g.brand} relie deux câbles réseau entre eux${has(/ip6[78]/) ? ', même à l’extérieur grâce à son étanchéité' : ''}.`],
      [/connecteur rj11/, () => `Connecteurs RJ11/RJ12 ${g.brand}${qty ? ` (boîte de ${qty})` : ''} pour vos lignes téléphoniques et bus d’équipements.`],
      [/bnc/, () => `Connecteurs BNC ${g.brand}${qty ? ` (boîte de ${qty})` : ''} pour raccorder vos caméras analogiques HD à l’enregistreur sur câble coaxial.`],
      [/cable coaxial|^cable microphone/, () => /coax/.test(nm) ? `Câble coaxial ${g.brand} pour caméras analogiques HD (HDCVI, HDTVI, AHD) : il transporte l’image de la caméra jusqu’à l’enregistreur.` : `Câble ${g.brand} souple et discret pour vos raccordements audio.`],
      [/hdmi|kvm|usb 2/, () => `Ce kit ${g.brand} déporte l’image${has(/usb|kvm/) ? ' (et la souris / le clavier)' : ''} d’un enregistreur vers un écran éloigné, sur un simple câble réseau : idéal pour afficher les caméras à l’accueil ou dans un bureau.`],
      [/ip sur utp|paires torsadees|eoc|coaxial cable/, () => `Ce convertisseur ${g.brand} fait passer le réseau sur un câble existant (coaxial ou paire torsadée) : pratique pour passer à la vidéo IP sans recâbler.`],
      [/ferme-?porte/, () => `Ce ferme-porte ${g.brand} referme la porte en douceur à chaque passage : indispensable pour que le verrouillage électrique se fasse à coup sûr.`],
      [/equerre|profile u|plaques? d.ancrage|capot|kit ef|flasques/, () => `Accessoire de pose ${g.brand} pour ventouse électromagnétique : il adapte la ventouse à votre porte (ouverture, vitrage, encadrement) pour un montage solide et propre.`],
      [/badge|mifare|carte/, () => `Badges ${g.brand} pour votre contrôle d’accès : on entre d’un simple geste, et un badge perdu se désactive à distance en quelques secondes.`],
      [/boitier|boite|junction|jonction|cover ?holder/, () => `Ce boîtier ${g.brand} cache et protège les branchements : une pose plus propre, des connexions à l’abri de la pluie et des regards.`],
      [/support/, () => `Ce support ${g.brand} permet de fixer votre équipement solidement, à l’endroit idéal, avec un rendu soigné.`],
      [/sirene/, () => `Cette sirène sans fil ${g.brand} fait retentir l’appel de l’interphone dans une autre pièce : vous ne manquez plus aucun visiteur.`],
      [/batterie|battery/, () => `Batterie ${g.brand} pour garder votre équipement en fonctionnement, même sans courant sur place.`],
    ];
    const hit = K.find(([re]) => re.test(nm));
    if (hit) accroche = hit[1]();
    if (/boitier|boite|junction|jonction|support/.test(nm) && !notes.some((x) => /compatibilit/.test(x.text))) notes.push({ text: 'Vérifiez la compatibilité avec votre équipement dans la description du fabricant ci-dessous.' });
  }
  if (!accroche) accroche = `${g.title} : un produit ${g.brand} sélectionné par un installateur professionnel.`;
  // Points forts relevés sur la fiche officielle du fabricant (sans doublon avec ceux déjà présents)
  for (const x of off?.faits ?? []) {
    const k = n(x.t).split(' ').filter((w) => w.length > 3);
    if (x.t && x.d && !points.some((y) => k.some((w) => n(y.t).includes(w)))) points.push(x);
  }
  return { accroche, intro, points: points.filter((x) => x.t).slice(0, 10), usages, notes, source: off?.source };
}

/** Accroche seule (meta description, cartes). */
export const accrocheOf = (g: Group) => salesCopyOf(g).accroche;
