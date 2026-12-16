# Le parcours entier sur les photos dures : feuille redressée, blanchie, lue,
# logo découpé, jugé contre la page source.
import json, sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from decouper import redresser, blanchir, decouper
from lire import appeler, SYSTEME_ETENDU, CONSIGNE_ETENDU
from evaluer_outils import iou, couvre
from concurrent.futures import ThreadPoolExecutor
B = os.environ.get('BANC', '/tmp/banc-photo-logo').rstrip('/') + '/'
dures = json.load(open(B + 'dures.json')); pages = json.load(open(B + 'pages.json'))
os.makedirs(B + 'dures-pages', exist_ok=True); os.makedirs(B + 'decoupes-dures', exist_ok=True)
modeles = sys.argv[1].split(',')
travail = []
for nom, e in dures.items():
    ident = nom.replace('.jpg', '')
    img = np.asarray(Image.open(B + 'dures/' + nom).convert('RGB')); H, W, _ = img.shape
    page, Hm, coins = redresser(img)
    redressee = not np.allclose(coins / [W, H], [[0, 0], [1, 0], [1, 1], [0, 1]], atol=0.01)
    if redressee: page, _ = blanchir(page)
    Image.fromarray(page).save(B + f'dures-pages/{ident}.jpg', quality=88)
    ecart = float(np.abs(np.array(e['feuille']) - coins / [W, H]).max())
    travail.append((ident, e['source'], ecart))
def faire(t):
    ident, src, ecart = t
    return [(m, ident, src, ecart, appeler(m, SYSTEME_ETENDU, CONSIGNE_ETENDU, B + f'dures-pages/{ident}.jpg')) for m in modeles]
with ThreadPoolExecutor(6) as ex:
    res = [x for l in ex.map(faire, travail) for x in l]
for m, ident, src, ecart, r in sorted(res):
    t = r.get('texte', ''); d0, f0 = t.find('{'), t.rfind('}')
    try: d = json.loads(t[d0:f0 + 1])
    except Exception: print(f'{m:8} {ident:20} RÉPONSE ILLISIBLE : {(t or r.get("erreur", ""))[:200]!r}'); continue
    logo = d.get('logo') or {}
    ligne = f'{m:8} {ident:20} coins à {ecart:.3f}  document={d.get("document")} etat={logo.get("etat")}'
    if logo.get('etat') == 'logo' and logo.get('cadre'):
        page = np.asarray(Image.open(B + f'dures-pages/{ident}.jpg').convert('RGB'))
        sortie = decouper(page, [v / 1000 for v in logo['cadre']], page_redressee=True)
        if sortie is None: ligne += '  découpe: RIEN'
        else:
            bbox, rgba, papier = sortie
            Image.fromarray(rgba).save(B + f'decoupes-dures/{ident}--{m}.png')
            vrai = pages[src]['logo']
            ligne += f'  découpe entier {couvre(bbox, vrai):.0%} IoU {iou(bbox, vrai):.2f}  (logo {rgba.shape[1]} px de large)'
    print(ligne)
