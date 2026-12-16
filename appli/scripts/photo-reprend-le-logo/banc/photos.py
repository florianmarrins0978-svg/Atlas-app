# Fabrique des « photos de papier » à partir des documents nets : feuille posée
# sur une table, prise de biais, ombre, teinte chaude, flou léger, JPEG.
# La vérité du logo suit la même déformation (homographie).
import os
import json, sys, io
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from corpus import CORPUS, PHOTOS
B = os.environ.get('BANC', '/tmp/banc-photo-logo').rstrip('/') + '/'
P = B + 'corpus/'
verite = json.load(open(B + 'verite.json'))
par_id = {c[0]: c for c in CORPUS}

def homographie(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u*x, -u*y, -u])
        A.append([0, 0, 0, x, y, 1, -v*x, -v*y, -v])
    _, _, vt = np.linalg.svd(np.array(A, float))
    return (vt[-1] / vt[-1, -1]).reshape(3, 3)

def appliquer(Hm, x, y):
    p = Hm @ np.array([x, y, 1.0]); return p[0] / p[2], p[1] / p[2]

sortie = {}
import os; os.makedirs(B + 'photos', exist_ok=True)
for ident, graine in PHOTOS:
    rng = np.random.default_rng(graine)
    _, f, attendu, zone, niveau = par_id[ident]
    doc = Image.open(P + f).convert('RGB')
    # une capture de téléphone porte du noir autour de la feuille : on ne garde
    # que la feuille, comme si on l'avait sous les yeux
    a = np.asarray(doc.convert('L'))
    sombre = (a < 90).mean(axis=1) > 0.5
    # on ne rogne que par les BORDS : un filet de tableau au milieu n'est pas du noir de téléphone
    def premier_clair(seq):
        for k in range(len(seq) - 30):
            if not seq[k:k + 30].any(): return k
        return 0
    haut = premier_clair(sombre)
    bas = len(sombre) - premier_clair(sombre[::-1])
    H0 = doc.height
    doc = doc.crop((0, haut, doc.width, bas))
    w, h = doc.size
    vrai = None
    if ident in verite:
        x0, y0, x1, y1 = verite[ident]
        vrai = (x0, (y0 * H0 - haut) / h, x1, (y1 * H0 - haut) / h)
    # toile : la table, 1.35 fois la feuille
    Wt, Ht = int(w * 1.4), int(h * 1.3)
    table = np.zeros((Ht, Wt, 3), np.float32)
    base = np.array([118, 96, 74], np.float32) + rng.normal(0, 8, 3)  # bois
    yy, xx = np.mgrid[0:Ht, 0:Wt]
    veines = (np.sin(xx / Wt * 40 + np.sin(yy / Ht * 7) * 3) * 10)[..., None]
    table[:] = base + veines + rng.normal(0, 6, (Ht, Wt, 1))
    # coins de la feuille, de biais
    cx, cy = Wt / 2, Ht / 2
    ang = np.deg2rad(rng.uniform(-4, 4))
    coins = np.array([[-w/2, -h/2], [w/2, -h/2], [w/2, h/2], [-w/2, h/2]])
    rot = np.array([[np.cos(ang), -np.sin(ang)], [np.sin(ang), np.cos(ang)]])
    coins = coins @ rot.T
    coins += rng.uniform(-0.05, 0.05, (4, 2)) * [w, h]
    coins *= 0.92
    coins += [cx, cy]
    src = [(0, 0), (w, 0), (w, h), (0, h)]
    Hm = homographie(src, [tuple(c) for c in coins])
    Hinv = np.linalg.inv(Hm); Hinv /= Hinv[2, 2]
    feuille = doc.transform((Wt, Ht), Image.PERSPECTIVE, tuple(Hinv.flatten()[:8]), Image.BICUBIC, fillcolor=(0, 0, 0))
    masque = Image.new('L', doc.size, 255).transform((Wt, Ht), Image.PERSPECTIVE, tuple(Hinv.flatten()[:8]), Image.BILINEAR, fillcolor=0)
    # ombre portée de la feuille
    ombre = masque.filter(ImageFilter.GaussianBlur(w * 0.012))
    o = np.asarray(ombre, np.float32)[..., None] / 255
    o = np.roll(np.roll(o, int(w*0.008), 0), int(w*0.006), 1)
    table *= (1 - 0.45 * o)
    m = np.asarray(masque, np.float32)[..., None] / 255
    img = table * (1 - m) + np.asarray(feuille, np.float32) * m
    # éclairage : dégradé d'ombre (la main, le téléphone) et teinte chaude
    gx, gy = rng.uniform(-1, 1, 2)
    eclair = 1 - 0.22 * np.clip(((xx / Wt - 0.5) * gx + (yy / Ht - 0.5) * gy) + 0.5, 0, 1)
    img *= eclair[..., None]
    img *= np.array([1.0, 0.97, 0.90])
    img += rng.normal(0, 3, img.shape)
    img = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
    # téléphone : 1500 px de haut, JPEG 70
    r = 1500 / Ht
    img = img.resize((int(Wt * r), 1500), Image.LANCZOS)
    tampon = io.BytesIO(); img.save(tampon, 'JPEG', quality=70)
    nom = f'photo-{ident}.jpg'
    open(B + 'photos/' + nom, 'wb').write(tampon.getvalue())
    entree = {'source': ident, 'attendu': attendu, 'feuille': [[c[0] / Wt, c[1] / Ht] for c in coins]}
    if vrai:
        x0, y0, x1, y1 = vrai
        pts = [appliquer(Hm, x * w, y * h) for x, y in [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]]
        xs = [p[0] / Wt for p in pts]; ys = [p[1] / Ht for p in pts]
        entree['logo'] = [min(xs), min(ys), max(xs), max(ys)]
    sortie[nom] = entree
    print(nom, img.size, entree.get('logo'))
json.dump(sortie, open(B + 'photos.json', 'w'), indent=1)
