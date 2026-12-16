# La vérité de chaque logo : l'encre serrée dans la zone posée à la main.
# « Encre » = ce qui s'écarte de la couleur du papier autour (le logo blanc sur
# fond rose compte), jamais seulement ce qui est sombre.
import os, json, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from corpus import CORPUS
B = os.environ.get('BANC', '/tmp/banc-photo-logo').rstrip('/') + '/'
P = B + 'corpus/'
verite = {}
for ident, f, attendu, zone, _ in CORPUS:
    if not zone: continue
    im = np.asarray(Image.open(P + f).convert('RGB'), dtype=np.float32)
    H, W, _ = im.shape
    x0, y0, x1, y1 = int(zone[0]*W), int(zone[1]*H), int(zone[2]*W), int(zone[3]*H)
    z = im[y0:y1, x0:x1]
    bord = np.concatenate([z[0], z[-1], z[:, 0], z[:, -1]])
    papier = np.median(bord, axis=0)
    ecart = np.abs(z - papier).sum(axis=2)
    encre = ecart > 90
    ys, xs = np.where(encre)
    # on écarte les points isolés : 0,5 % de l'encre la plus excentrée de chaque côté
    q = lambda a, p: int(np.percentile(a, p))
    bx0, bx1 = x0 + q(xs, 0.2), x0 + q(xs, 99.8) + 1
    by0, by1 = y0 + q(ys, 0.2), y0 + q(ys, 99.8) + 1
    verite[ident] = [bx0 / W, by0 / H, bx1 / W, by1 / H]
    print(ident, [round(v, 3) for v in verite[ident]], 'papier', papier.astype(int).tolist())
json.dump(verite, open(B + 'verite.json', 'w'), indent=1)

# Le fond de page des deux documents qui en portent un : le dessin pâle sous le
# logo, relevé par sa densité (ni le texte noir, ni son liseré).
from PIL import ImageFilter
fonds = {}
for ident, f in [('atelier-demo', 'fictive-atelier-demo.png'), ('confrere', 'confrere.png')]:
    if not os.path.exists(P + f): continue
    g = np.asarray(Image.open(P + f).convert('L'), np.float32); H, W = g.shape
    sombre = np.asarray(Image.fromarray(((g < 185) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 0
    pale = (g > 195) & (g < 242) & ~sombre
    pale[: int(0.33 * H)] = False
    lignes = np.convolve(pale.sum(axis=1), np.ones(15) / 15, 'same')
    cols = np.convolve(pale.sum(axis=0), np.ones(15) / 15, 'same')
    ys = np.flatnonzero(lignes > 0.15 * lignes.max()); xs = np.flatnonzero(cols > 0.15 * cols.max())
    fonds[ident] = [xs.min() / W, ys.min() / H, (xs.max() + 1) / W, (ys.max() + 1) / H]
json.dump(fonds, open(B + 'verite-fond.json', 'w'))
