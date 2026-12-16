# E1 : la lecture d'aujourd'hui (couleurs, police, mentions), jugée sur ce qui
# finirait imprimé sur SES devis.
import os, json, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from corpus import CORPUS
B = os.environ.get('BANC', '/tmp/banc-photo-logo').rstrip('/') + '/'
fichier = sys.argv[1]
r = json.load(open(B + fichier))
def lire(t):
    d, f = t.find('{'), t.rfind('}')
    try: return json.loads(t[d:f+1])
    except Exception: return None
def lum(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    c = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def contraste(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + 0.05) / (lb + 0.05)
IDENTITE = re.compile(r'siret|siren|\brcs\b|capital|iban|\bbic\b|fr\d{2}\s?\d{4}|@|\btél|\btel\b|\b0[1-9](\s?\d{2}){4}\b|\b\d{5}\s+[A-ZÉ]|rue |avenue|\bn°\s*tva|tva intra', re.I)
SANS_SENS = re.compile(r'^\s*(page\s*\d|signature|pour l.entreprise|devis\s+\S+\s*\|\s*page|nom \+ prénom)', re.I)
PHOTOS_BLANCHES = {'photo-batirenov', 'photo-dupont', 'photo-renovia', 'photo-atelier-demo', 'photo-confrere', 'photo-sumup', 'photo-office-cadre'}
for m in r:
    n = 0; illisible = []; creme = []; accent_pale = []; pied_id = []; pied_vide_de_sens = []; iban = []; police = 0; tva = []
    for ident, rep in r[m].items():
        d = lire(rep.get('texte', ''))
        if ident == 'pas-un-devis':
            continue
        n += 1
        if d is None: illisible.append(ident); continue
        fond = (d.get('fond') or '#ffffff').lower(); acc = d.get('accent')
        if ident in PHOTOS_BLANCHES and fond != '#ffffff': creme.append(f'{ident}:{fond}')
        if acc and re.match(r'^#[0-9a-fA-F]{6}$', acc) and re.match(r'^#[0-9a-f]{6}$', fond) and contraste(acc, fond) < 3: accent_pale.append(f'{ident}:{acc}')
        c = d.get('conditions') or {}
        pied = c.get('pied') or ''
        if pied and IDENTITE.search(pied): pied_id.append(ident)
        elif pied and SANS_SENS.search(pied): pied_vide_de_sens.append(ident)
        if pied and re.search(r'tva non applicable|293\s*b', pied, re.I): tva.append(ident)
        mp = c.get('moyens_paiement') or ''
        if re.search(r'iban|bic|fr\d{2}\s?\d{4}', mp, re.I): iban.append(f'{ident}:{mp[:30]}')
        if (d.get('police') or {}).get('nom'): police += 1
    print(f'\n=== {m}  ({fichier}, {n} documents)')
    print(f'  JSON illisible            : {illisible}')
    print(f'  police reconnue           : {police}/{n}')
    print(f'  papier blanc lu en crème  : {len(creme)}/7 photos  {creme}')
    print(f'  accent illisible (<3:1)   : {len(accent_pale)}  {accent_pale}')
    print(f'  pied = coordonnées d un autre (SIRET, adresse…) : {len(pied_id)}  {pied_id}')
    print(f'  pied sans sens (page, signature) : {len(pied_vide_de_sens)}  {pied_vide_de_sens}')
    print(f'  pied « TVA non applicable » : {tva}')
    print(f'  IBAN dans moyens de paiement : {iban}')
