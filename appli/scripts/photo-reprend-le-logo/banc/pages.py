# Étape « feuille » : chaque image redressée en page ; la vérité suit.
import json, sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from decouper import redresser, porter
from lire import images
B = os.environ.get('BANC', '/tmp/banc-photo-logo').rstrip('/') + '/'
verite = json.load(open(B + 'verite.json')); vf = json.load(open(B + 'verite-fond.json'))
photos = json.load(open(B + 'photos.json'))
os.makedirs(B + 'pages', exist_ok=True)
sortie = {}
for ident, chemin in images():
    img = np.asarray(Image.open(chemin).convert('RGB')); H, W, _ = img.shape
    page, Hm, coins = redresser(img)
    ph, pw, _ = page.shape
    Image.fromarray(page).save(B + f'pages/{ident}.jpg', quality=88)
    e = {'taille': [pw, ph], 'coins': (coins / [W, H]).round(3).tolist()}
    vrai = verite.get(ident) or (photos.get(ident + '.jpg') or {}).get('logo')
    if vrai: e['logo'] = porter(Hm, vrai, W, H, pw, ph)
    src = ident.replace('photo-', '')
    if src in vf and ident == src: e['fond'] = porter(Hm, vf[src], W, H, pw, ph)
    # la feuille vraie des photos : ses coins doivent tomber aux coins de la page
    if ident + '.jpg' in photos:
        vc = np.array(photos[ident + '.jpg']['feuille'])
        e['ecart_coins'] = float(np.abs(vc - coins / [W, H]).max())
    sortie[ident] = e
    print(f"{ident:20} page {pw}x{ph}  coins {e['coins']}  " + (f"écart coins {e['ecart_coins']:.3f}" if 'ecart_coins' in e else ''))
json.dump(sortie, open(B + 'pages.json', 'w'), indent=1)
