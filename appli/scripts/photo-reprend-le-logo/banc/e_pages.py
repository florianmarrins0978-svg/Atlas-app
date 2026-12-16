# Le parcours proposé, de bout en bout, sur la page redressée :
# la décision (document, logo ou non), le cadre du logo, la découpe, le fond.
import json, sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from corpus import CORPUS
from decouper import decouper
from evaluer_outils import iou, couvre
B = os.environ.get('BANC', '/tmp/banc-photo-logo').rstrip('/') + '/'
pages = json.load(open(B + 'pages.json'))
photos = json.load(open(B + 'photos.json'))
rep = json.load(open(B + os.environ.get('REP', 'reponses-pages.json')))
attendu = {c[0]: c[2] for c in CORPUS}
for n, e in photos.items(): attendu[n.replace('.jpg', '')] = e['attendu']
FONDS = {'atelier-demo', 'confrere', 'photo-atelier-demo', 'photo-confrere'}
def lire(t):
    d, f = t.find('{'), t.rfind('}')
    try: return json.loads(t[d:f+1])
    except Exception: return None

def garde(bbox):
    """Ce qu'aucun logo ne ressemble : une ligne (date, filet), ou un quart de page."""
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    if w * h > 0.12: return 'trop grand'
    if w / max(h, 1e-6) > 8 or h / max(w, 1e-6) > 8: return 'une ligne, pas un logo'
    return None

modeles = sys.argv[1].split(',')
dossier = B + 'decoupes-pages/'; os.makedirs(dossier, exist_ok=True)
bilan = {}
cadres_sortis = {}
for m in modeles:
    s = dict(n=0, doc=0, dec=0, faux=[], manques=[], bons=[], mauvais=[], refuses=[], ious=[], fond=0, fond_iou=[])
    print(f'\n=== {m}')
    for ident, pg in pages.items():
        # une photo redressée retombe sur la feuille d'origine (coins à 0,2 % près) :
        # sa vérité est celle de la page source, sans l'enflure d'un cadre tourné
        if ident.startswith('photo-') and ident[6:] in pages:
            pg = dict(pg); src = pages[ident[6:]]
            for k in ('logo', 'fond'):
                if k in src: pg[k] = src[k]
        r = rep[m].get(ident)
        if not r or 'texte' not in r: print(ident, 'PAS DE RÉPONSE', r); continue
        d = lire(r['texte']); s['n'] += 1
        if d is None: print(ident, 'JSON ILLISIBLE'); continue
        a = attendu[ident]
        s['doc'] += d.get('document') == (a != 'pas-document')
        logo = d.get('logo') or {}
        prend = logo.get('etat') == 'logo' and isinstance(logo.get('cadre'), list) and len(logo['cadre']) == 4
        s['dec'] += prend == (a == 'logo')
        if prend and a != 'logo': s['faux'].append(ident)
        if a == 'logo' and not prend: s['manques'].append(ident)
        ligne = f'{ident:20} {a:12} etat={logo.get("etat")!s:11}'
        fd = (d.get('fond_de_page') or {})
        s['fond'] += (fd.get('present') is True) == (ident in FONDS)
        if ident in FONDS and 'fond' in pg and fd.get('cadre'):
            fi = iou([v / 1000 for v in fd['cadre']], pg['fond']); s['fond_iou'].append(fi); ligne += f' fondIoU {fi:.2f}'
        if prend:
            cadre = [v / 1000 for v in logo['cadre']]
            img = np.asarray(Image.open(B + f'pages/{ident}.jpg').convert('RGB'))
            res = decouper(img, cadre, page_redressee=True)
            if res is None: s['refuses'].append(ident); ligne += ' découpe: RIEN'
            else:
                bbox, rgba, papier = res
                g = garde(bbox)
                cadres_sortis[f'{ident}--{m}'] = {'logo': [float(v) for v in bbox], 'fond': [v / 1000 for v in fd['cadre']] if fd.get('present') and fd.get('cadre') else None, 'fond_meme': fd.get('meme_dessin_que_logo')}
                Image.fromarray(rgba).save(dossier + f'{ident}--{m}.png')
                if g: s['refuses'].append(ident); ligne += f' découpe REFUSÉE ({g})'
                if 'logo' in pg:
                    ci = iou(cadre, pg['logo']); bi = iou(bbox, pg['logo']); bc = couvre(bbox, pg['logo'])
                    s['ious'].append(ci)
                    ok = bc >= 0.9 and bi >= 0.8 and not g
                    (s['bons'] if ok else s['mauvais']).append(ident)
                    ligne += f' cadre IoU {ci:.2f} → découpe entier {bc:.0%} IoU {bi:.2f} {"BON" if ok else "MAUVAIS"}'
                elif not g:
                    s['mauvais'].append(ident); ligne += ' DÉCOUPE D UN FAUX LOGO'
        print(ligne)
    bilan[m] = s
print()
for m, s in bilan.items():
    moy = lambda a: sum(a) / len(a) if a else 0
    print(f"{m:8} document {s['doc']}/{s['n']}  décision {s['dec']}/{s['n']}  faux {s['faux']}  manqués {s['manques']}  "
          f"cadre IoU {moy(s['ious']):.2f}  découpes bonnes {len(s['bons'])}/11  mauvaises {s['mauvais']}  refusées {s['refuses']}  fond {s['fond']}/{s['n']} fondIoU {moy(s['fond_iou']):.2f}")
json.dump(bilan, open(B + 'bilan-pages.json', 'w'), indent=1)
json.dump(cadres_sortis, open(B + 'cadres-sortis.json', 'w'), indent=1)
