#!/usr/bin/env python3
"""Propose une sélection « produits qui partent le plus » à partir du rapport d'import.

Note chaque produit (gamme grand public / Lite, catégorie, prix, signes « pro uniquement »)
et écrit data/fournisseur/selection-proposee.xlsx : colonne « Vendre » pré-remplie (oui/non)
à corriger, puis renvoyer → data/selection.csv.
Usage : python3 scripts/proposer-selection.py            → écrit le fichier Excel
        python3 scripts/proposer-selection.py --lire F.xlsx → fichier trié renvoyé → data/selection.csv
        python3 scripts/proposer-selection.py --appliquer   → applique directement la proposition (data/selection.csv)
        python3 scripts/proposer-selection.py --stats       → statistiques et échantillons
"""
import csv, io, re, unicodedata, json, sys
from collections import Counter

ROOT = __file__.rsplit('/scripts/', 1)[0]
cfg = json.load(open(f'{ROOT}/scripts/import-config.json'))
MARQUES = set(cfg['filtres']['marques'])

def norm(s): return unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()

# ABC Smart SD (A = article courant) depuis le tarif d'origine
raw = open(f'{ROOT}/data/fournisseur/catalogue.csv', encoding='utf-8-sig').read()
rows = list(csv.reader(io.StringIO(raw, newline=''), delimiter=';')); h = rows[0]
ABC = {r[0]: dict(zip(h, r)).get('ABC', '') for r in rows[1:]}

rep = list(csv.DictReader(open(f'{ROOT}/data/fournisseur/rapport-import.csv', encoding='utf-8-sig'), delimiter=';'))

# --- Gammes qui se vendent le plus (+3) -------------------------------------------------
PLUS = {
 'Hikvision': [r'ds-7[1-7]\d\dn', r'\bnvr\b', r'\bdvr\b', r'ds-2cd1', r'ds-2cd2[01345]\d', r'colorvu', r'acusense', r'\blite\b', r'ds-76(04|08|16)ni', r'ds-71(04|08|16)', r'ds-7[12]\d\dhqhi', r'ax ?pro', r'ds-pd', r'ds-pw', r'ds-pk', r'ds-ps', r'ds-kis', r'ds-kv6113', r'ds-kh6', r'ds-kd8003', r'villa', r'ds-kv', r'ds-3e0[35]', r'ds-3e1[35]', r'ds-k1t3', r'ds-k1t6', r'ds-k1a', r'ds-2ce1', r'ds-2ce7', r'turbo hd', r'ezviz'],
 'Dahua': [r'\bnvr\b', r'\bxvr\b', r'\blite\b', r'wizsense', r'ipc-hfw1', r'ipc-hfw2', r'ipc-hdw1', r'ipc-hdw2', r'ipc-hdbw2', r'ipc-hdbw1', r'ipc-hdw3', r'ipc-hfw3', r'nvr21', r'nvr41\d\d', r'nvr2104', r'nvr4104', r'nvr4108', r'nvr4116', r'nvr4208', r'nvr4216', r'xvr1b', r'xvr51', r'xvr41', r'hac-hfw1', r'hac-hdw1', r'hac-hfw2', r'hac-hdw2', r'vto2', r'vth2', r'ktp', r'kit', r'pfs30', r'pfs31', r'pfs32', r'asi1', r'asr1', r'airshield', r'arc', r'dhi-arm'],
 'Ajax': [r'spacecontrol', r'keypad', r'\bhub\b', r'hub 2', r'hub plus', r'motionprotect', r'motioncam', r'doorprotect', r'glassprotect', r'combiprotect', r'streetsiren', r'homesiren', r'keypad', r'spacecontrol', r'button', r'fireprotect', r'leaksprotect', r'socket', r'relay', r'wallswitch', r'starterkit', r'kit', r'rex', r'bulletcam', r'turretcam', r'domecam', r'indoorcam', r'tag', r'pass', r'doorbell', r'\bnvr\b'],
 'Risco': [r'lightsys', r'agility', r'wicomm', r'kit', r'iwise', r'wireless', r'sans fil', r'bware', r'watchout', r'clavier', r'sirene', r'detecteur'],
 'Sewosy': [r'ventouse', r'\bef\d{3}', r'gache', r'bouton (poussoir|de sortie)', r'boitier bris de glace', r'bris de glace', r'ferme-porte', r'alimentation'],
 'Netgear': [r'gs30\d', r'gs31\d', r'gs10\d', r'gs11\d', r'poe', r'unmanaged', r'non manageable', r'plus switch'],
 'Pulsar': [r'alimentation', r'psu', r'\bhpsb\b', r'\bpsbc?\b', r'\bawz\b', r'poe', r'switch'],
 'Elbac': [r'cat ?6', r'cat ?5e', r'rj45', r'patch', r'u/utp', r'f/utp', r'\bftp\b', r'bobine', r'305 ?m', r'connecteur', r'keystone', r'alimentation 12', r'poe'],
 'Iiyama': [r'prolite', r'moniteur', r'ecran', r'\b2[2-7]"?', r'\b3[2]"?', r'surveillance'],
 'Seagate': [r'skyhawk', r'surveillance', r'\b[1-8] ?(to|tb)\b'],
 'Western Digital': [r'purple', r'surveillance', r'\b[1-8] ?(to|tb)\b'],
}
# --- Signes « pro / niche » (-4) -------------------------------------------------------
MOINS = [r'thermique', r'thermal', r'\batex\b', r'antideflagrant', r'explosion', r'anpr', r'\blpr\b', r'lecture de plaque', r'trafic', r'\bitc\b', r'radar',
         r'\bmdvr\b', r'embarque', r'(camera|nvr|dvr|enregistreur) (pour |de )?vehicule', r'\bbus\b', r'body ?cam', r'\bmdvr\b', r'ascenseur', r'elevator', r'pcb', r'carte (electronique|mere|d.extension)', r'\bmodule\b',
         r'piece de rechange', r'rechange', r'remplacement', r'extension (de )?(zone|bus)', r'expander', r'\bblack ?box', r'serveur', r'\b(42|47)u\b', r'\b(24|48) ports?\b',
         r'\b(64|128) (canaux|ch)\b', r'\bivss\b', r'\bevs\b', r'decodeur', r'video ?wall', r'mur d.images', r'speed ?dome', r'dome rapide', r'\bptz\b.*(2[5-9]|[3-9]\d)x', r'zoom (2[5-9]|[3-9]\d)x', r'\bfibre\b',
         r'\bsfp\b', r'anticorrosion', r'anti-corrosion', r'inox 316', r'marine', r'solaire.*kit|kit.*solaire', r'\bfibra\b', r'\btesteur\b', r'kit de test', r'\bdemo\b', r'outil', r'echantillon',
         r'manageable l3', r'\bl3\b', r'industriel', r'industrial', r'din rail', r'rail din', r'multi-?capteur', r'multi-?sensor', r'panoramique 180']
MOINS_CAM = [r'\b12 ?mp', r'\b16 ?mp', r'\b32 ?mp']

def score(r):
    b, cat, d = r['marque'], r['categorie'], norm(f"{r['modele']} {r['nom']} {r['description']}")
    try: p = float(r['prix_vente_ttc'] or 0)
    except ValueError: p = 0
    s, why = 0, []
    if cat in ('exclure', ''): return -99, 'licence/logiciel'
    base = {'cameras': 2, 'enregistreurs': 2, 'alarmes': 2, 'interphones': 1, 'controle-acces': 1, 'reseau': 1, 'cablage': 1, 'incendie': 1, 'accessoires': -1}[cat]
    s += base
    hits = [k for k in PLUS.get(b, []) if re.search(k, d)]
    if hits: s += 3; why.append('gamme courante')
    bad = [k for k in MOINS + (MOINS_CAM if cat == 'cameras' else []) if re.search(k, d)]
    if bad: s -= 4; why.append('pro / niche')
    badge = b in ('Ajax', 'Hikvision', 'Dahua') and re.search(r'\b(badge|badges|tag|pass|mifare|desfire|carte de proximite|cles? de mifare|card)\b', d) and not re.search(r'lecteur|reader|clavier|keypad|terminal|platine|controleur', norm(r['nom']))
    if badge: s += 5; why.append('badge (vendu avec clavier / centrale)')
    elif p < 8: s -= 3; why.append('prix trop bas pour l\'envoi')
    elif p > (2000 if cat == 'enregistreurs' else 1500): s -= 4; why.append('prix élevé (chantier pro)')
    elif p > 700 and cat != 'enregistreurs': s -= 2; why.append('prix élevé')
    # Accessoires utiles et simples : supports de caméra, alimentations, disques, câbles RJ45
    # Accessoires de pose des caméras Ajax / Dahua / Hikvision (proposés sur les fiches caméra)
    if cat == 'accessoires' and b in ('Ajax', 'Dahua', 'Hikvision') and re.search(r'support|boitier|boite|bracket|mount|adaptateur|poteau|plafond|jonction|derivation|tube d.extension', d) and not re.search(r'moniteur|monitor|ecran|sirene|siren|keypad|clavier', d):
        s += 6; why.append('accessoire de pose caméra')
    if cat == 'accessoires' and re.search(r'support (mural|de montage|plafond|poteau|d.angle)|boite de jonction|alimentation 12|microsd|carte sd|cable (rj45|reseau)|ecran|moniteur', d):
        s += 2; why.append('accessoire courant')
    # Marques dont le cœur de gamme est classé en accessoires / réseau (alimentations, câbles, écrans, disques…)
    # Contrôle d'accès Dahua / Hikvision (centrales, lecteurs badge / code / empreinte / QR) et câble SYT
    if cat == 'controle-acces' and b in ('Dahua', 'Hikvision') and re.search(r'controleur|controller|lecteur|reader|terminal|empreinte|fingerprint|mifare|qr', d) and not re.search(r'licen|logiciel|interphon|vto\b|alarm', d):
        s += 5; why.append('contrôle d’accès Dahua / Hikvision')
    if re.search(r'\bsyt\b', d): s += 5; why.append('câble SYT')
    if b in ('Dahua', 'Hikvision') and re.search(r'\bswitch\b|commutateur', d) and re.search(r'\be?poe\b', d) and not re.search(r'\b48 ports?|l3\b|industriel|industrial|rail din|fibre|interphon', d):
        s += 5; why.append('switch PoE Dahua / Hikvision')
    if b == 'Sewosy' and re.search(r'alimentation', d) and re.search(r'\b12 ?v', d): s += 4; why.append('alimentation 12 V')
    # Tourets de câble 305 m (toutes marques, dont Dahua / Hikvision pour les projets d'une seule marque)
    if re.search(r'\b(cable|cat ?5e|cat ?6)\b', d) and re.search(r'305 ?m|bobine|touret', d) and not re.search(r'cat ?6a|cat ?7|650 ?mhz', d):
        s += 5; why.append('touret de câble')
    if b in ('Pulsar', 'Elbac', 'Sewosy', 'Iiyama', 'Netgear', 'Seagate', 'Western Digital') and hits and base < 2:
        s += 2 - base
    return s, ', '.join(why) or ('catégorie principale' if base >= 2 else 'neutre')

out = []
for r in rep:
    if r['marque'] not in MARQUES: continue
    # Règle de Kellian : seulement les articles A (en stock chez Smart SD) ; les B ont des délais trop longs
    if ABC.get(r['ref']) != 'A': continue
    if not r['prix_vente_ttc'] or not r['prix_achat_ht'] or float(r['prix_achat_ht']) <= 0: continue
    s, why = score(r)
    if s == -99: continue
    out.append({**r, 'score': s, 'raison': why, 'proposition': 'oui' if s >= 4 else 'non'})

if __name__ == '__main__' and '--stats' in sys.argv:
    c = Counter((o['marque'], o['proposition']) for o in out)
    print('oui', sum(1 for o in out if o['proposition'] == 'oui'), '/', len(out))
    for b in sorted(MARQUES): print(f"  {b:16} oui {c[(b,'oui')]:4}  non {c[(b,'non')]:4}")
    print(Counter(o['categorie'] for o in out if o['proposition'] == 'oui'))
    import random; random.seed(int(sys.argv[-1]) if sys.argv[-1].isdigit() else 1)
    for prop in ('oui', 'non'):
        print('=====', prop)
        for o in random.sample([o for o in out if o['proposition'] == prop], 22):
            print(f"  {o['score']:3} {o['marque'][:9]:9} {o['categorie'][:8]:8} {o['prix_vente_ttc']:>8} | {o['nom'][:62]:62} | {o['raison']}")


# ---------------------------------------------------------------------------------------
def write_xlsx(path):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.worksheet.datavalidation import DataValidation
    from openpyxl.formatting.rule import FormulaRule
    from openpyxl.comments import Comment

    F = 'Arial'
    head_font = Font(name=F, bold=True, color='FFFFFF'); head_fill = PatternFill('solid', fgColor='000000')
    yellow = PatternFill('solid', fgColor='FFFF00'); body = Font(name=F, size=10); blue = Font(name=F, size=10, color='0000FF')
    wb = Workbook()

    # Réglages
    st = wb.active; st.title = 'Reglages'
    st['A1'] = 'Sélection des produits — France Vidéosurveillance'; st['A1'].font = Font(name=F, bold=True, size=14)
    lines = [
        ('Coefficient de marge', 1.3, 'Prix de vente HT = prix d\'achat HT (Prix Net Smart SD) × coefficient. Valeur donnée par Kellian.'),
        ('TVA', 0.2, 'TVA française 20 %.'),
    ]
    for i, (k, v, note) in enumerate(lines, start=3):
        st.cell(i, 1, k).font = Font(name=F, bold=True)
        c = st.cell(i, 2, v); c.font = Font(name=F, color='0000FF'); c.fill = yellow
        c.number_format = '0.00' if i == 3 else '0%'
        st.cell(i, 3, note).font = Font(name=F, italic=True, color='666666')
    help_ = [
        'Mode d\'emploi',
        '1. Onglet « A trier » : la colonne A « Vendre » (en jaune) est pré-remplie avec ma proposition. Changez oui / non avec la liste déroulante.',
        '2. Utilisez les filtres de la ligne d\'en-tête (marque, catégorie, proposition…) pour passer en revue par lots.',
        '3. Les colonnes Prix de vente TTC et Marge se recalculent si vous changez le coefficient ci-dessus (cellule B3).',
        '4. Arrondi identique au site : prix TTC arrondi à ,90 au-dessus, jamais plus cher que le prix public Smart SD TTC.',
        '5. Renvoyez le fichier : seules les lignes « oui » seront mises en vente.',
        'Score : gamme courante (+3), catégorie principale (+2), article A chez Smart SD (+1), pro / niche (-4), prix < 8 € (-3), prix > 700 € (-2) ou > 1500 € (-4). Proposition « oui » à partir de 5.',
        'Ce fichier contient vos prix d\'achat : ne pas le diffuser.',
    ]
    for i, t in enumerate(help_, start=7):
        c = st.cell(i, 1, t); c.font = Font(name=F, bold=(i == 7))
    st.column_dimensions['A'].width = 24; st.column_dimensions['B'].width = 10; st.column_dimensions['C'].width = 90

    ws = wb.create_sheet('A trier')
    cols = [('Vendre', 9), ('Proposition', 12), ('Score', 7), ('Raison', 30), ('Catégorie', 15), ('Marque', 14), ('Modèle', 26), ('Nom', 60),
            ('Prix achat HT (€)', 12), ('Prix public HT (€)', 12), ('Prix vente TTC (€)', 13), ('Marge HT (€)', 11), ('Marge %', 9), ('Réf. Smart SD', 13), ('Description', 80)]
    for j, (name, w) in enumerate(cols, start=1):
        c = ws.cell(1, j, name); c.font = head_font; c.fill = head_fill; c.alignment = Alignment(vertical='center', wrap_text=True)
        ws.column_dimensions[c.column_letter].width = w
    ws.row_dimensions[1].height = 30
    CATN = {'cameras': 'Caméras', 'enregistreurs': 'Enregistreurs', 'alarmes': 'Alarmes', 'controle-acces': "Contrôle d'accès",
            'interphones': 'Interphonie', 'reseau': 'Réseau', 'accessoires': 'Accessoires'}
    order = sorted(out, key=lambda o: (o['proposition'] != 'oui', list(CATN).index(o['categorie']), o['marque'], -o['score'], o['nom']))
    num = lambda v: float(v) if v not in ('', None) else None
    for i, o in enumerate(order, start=2):
        vals = [o['proposition'], o['proposition'], o['score'], o['raison'], CATN[o['categorie']], o['marque'], o['modele'], o['nom'],
                num(o['prix_achat_ht']), num(o['prix_public_ht']), None, None, None, o['ref'], o['description'][:1000]]
        for j, v in enumerate(vals, start=1):
            c = ws.cell(i, j, v); c.font = body
        ws.cell(i, 1).fill = yellow; ws.cell(i, 1).font = blue
        ws.cell(i, 11, f'=IF(I{i}="","",MIN(MAX(CEILING(I{i}*Reglages!$B$3*(1+Reglages!$B$4),1)-0.1,0.9),IF(J{i}>0,ROUND(J{i}*(1+Reglages!$B$4),2),1E+9)))')
        ws.cell(i, 12, f'=IF(K{i}="","",K{i}/(1+Reglages!$B$4)-I{i})')
        ws.cell(i, 13, f'=IF(OR(K{i}="",K{i}=0),"",L{i}/(K{i}/(1+Reglages!$B$4)))')
        for j in (11, 12, 13): ws.cell(i, j).font = body
        for j in (9, 10, 11, 12): ws.cell(i, j).number_format = '#,##0.00;-#,##0.00;-'
        ws.cell(i, 13).number_format = '0.0%'
    n = len(order) + 1
    dv = DataValidation(type='list', formula1='"oui,non"', allow_blank=False); ws.add_data_validation(dv); dv.add(f'A2:A{n}')
    ws.conditional_formatting.add(f'A2:H{n}', FormulaRule(formula=['$A2="oui"'], fill=PatternFill('solid', fgColor='E2F5E6')))
    ws.conditional_formatting.add(f'A2:A{n}', FormulaRule(formula=['$A2="non"'], fill=PatternFill('solid', fgColor='EEEEEE')))
    ws['A1'].comment = Comment('À remplir : oui = mettre en vente, non = ne pas vendre. Pré-rempli avec la proposition (colonne B).', 'Claude')
    ws['K1'].comment = Comment('Formule : achat HT × coefficient (Reglages!B3) × (1 + TVA), arrondi à ,90 ; plafonné au prix public Smart SD TTC.', 'Claude')
    ws.freeze_panes = 'B2'; ws.auto_filter.ref = f'A1:O{n}'
    wb.active = 1
    wb.save(path)
    return n - 1

def read_back(path):
    """Lit le fichier trié renvoyé par Kellian et écrit data/selection.csv (lignes « oui »)."""
    from openpyxl import load_workbook
    ws = load_workbook(path, read_only=True)['A trier']
    hdr = [c.value for c in next(ws.iter_rows(max_row=1))]
    iv, ir = hdr.index('Vendre'), hdr.index('Réf. Smart SD')
    refs = [str(r[ir]) for r in ws.iter_rows(min_row=2, values_only=True) if r[ir] and str(r[iv] or '').strip().lower() == 'oui']
    with open(f'{ROOT}/data/selection.csv', 'w', encoding='utf-8') as f:
        f.write('ref;prix_ttc;categorie\n' + ''.join(f'{x};;\n' for x in refs))
    return len(refs)

if __name__ == '__main__' and '--stats' not in sys.argv:
    if '--appliquer' in sys.argv:
        refs = [o['ref'] for o in out if o['proposition'] == 'oui']
        with open(f'{ROOT}/data/selection.csv', 'w', encoding='utf-8') as f:
            f.write('ref;prix_ttc;categorie\n' + ''.join(f'{x};;\n' for x in refs))
        print(len(refs), 'produits retenus écrits dans data/selection.csv')
    elif len(sys.argv) > 2 and sys.argv[1] == '--lire':
        print(read_back(sys.argv[2]), 'produits « oui » écrits dans data/selection.csv')
    else:
        dest = f'{ROOT}/data/fournisseur/selection-proposee.xlsx'
        print(write_xlsx(dest), 'produits →', dest, '| proposés oui :', sum(1 for o in out if o['proposition'] == 'oui'))
