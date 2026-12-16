# Le prototype de la découpe du logo, éprouvé par le banc (`banc/`, compte rendu
# dans docs/essais-photo-reprend-le-logo.md). Ce n'est pas le code de l'appli :
# c'est la règle qu'elle reprendra, en TypeScript, sur le téléphone.
#
# L'encre est ce qui s'écarte de la couleur du PAPIER autour (et non ce qui est
# sombre) : un logo jaune sur blanc, ou blanc sur une page rose, compte.
#
# Usage : python3 -I decouper.py <image> g,h,d,b <sortie.png>
#   g,h,d,b : le cadre du logo lu par le modèle, en fractions de l'image.
#   L'image est d'abord redressée (la feuille seule, remise droite).
import numpy as np
from PIL import Image, ImageFilter
from collections import deque

def etiqueter(m):
    lab = np.zeros(m.shape, np.int32); n = 0
    H, W = m.shape
    for y0 in range(H):
        ligne = m[y0]
        for x0 in np.flatnonzero(ligne & (lab[y0] == 0)):
            if lab[y0, x0]: continue
            n += 1; q = deque([(y0, x0)]); lab[y0, x0] = n
            while q:
                a, b = q.popleft()
                for u, v in ((a+1, b), (a-1, b), (a, b+1), (a, b-1)):
                    if 0 <= u < H and 0 <= v < W and m[u, v] and not lab[u, v]:
                        lab[u, v] = n; q.append((u, v))
    return lab, n

def otsu(l):
    hist = np.bincount(l.ravel().astype(np.uint8), minlength=256).astype(np.float64)
    p = hist / hist.sum(); w = np.cumsum(p); mu = np.cumsum(p * np.arange(256)); mt = mu[-1]
    with np.errstate(divide='ignore', invalid='ignore'):
        s = (mt * w - mu) ** 2 / (w * (1 - w))
    return int(np.nanargmax(s))

def masque_feuille(img):
    """La feuille : la plus grande plage CLAIRE, trous bouchés (le texte est dedans).
    Une table, un bandeau de téléphone, l'ombre autour en sortent. Si cette plage
    ne couvre pas le quart de l'image, il n'y a rien autour : toute l'image."""
    H, W, _ = img.shape
    r = max(1, max(H, W) // 500)
    petit = img[::r, ::r].astype(np.float32)
    l = petit @ np.array([0.299, 0.587, 0.114])
    clair = l > otsu(l)
    # refermer : le texte et les filets ne coupent pas la feuille en morceaux
    m = Image.fromarray((clair * 255).astype(np.uint8))
    m = np.asarray(m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))) > 0
    lab, n = etiqueter(m)
    if n == 0: return np.ones((H, W), bool)
    tailles = np.bincount(lab.ravel()); tailles[0] = 0
    feuille = lab == int(tailles.argmax())
    # boucher les trous : est dehors ce qui, hors de la feuille, touche le bord
    hors, n2 = etiqueter(~feuille)
    bords = set(np.unique(np.concatenate([hors[0], hors[-1], hors[:, 0], hors[:, -1]]))) - {0}
    dehors = np.isin(hors, list(bords))
    feuille = ~dehors
    if feuille.mean() < 0.25: return np.ones((H, W), bool)
    grand = np.kron(feuille, np.ones((r, r), bool))[:H, :W]
    return np.pad(grand, ((0, H - grand.shape[0]), (0, W - grand.shape[1])), mode='edge')

def decouper(img, cadre, feuille=None, seuil=60, rayon_rel=0.024, croissance=0.15, page_redressee=False, seuil_auto=True):
    """img : tableau HxWx3 ; cadre, feuille : [g,h,d,b] en fractions de l'image."""
    H, W, _ = img.shape
    # sur une page déjà redressée, tout est feuille : chercher la feuille une
    # seconde fois y prendrait une ombre pour le bord du papier
    sur_feuille = np.ones(img.shape[:2], bool) if page_redressee else masque_feuille(img)
    ys_, xs_ = np.where(sur_feuille)
    fx0, fy0, fx1, fy1 = xs_.min(), ys_.min(), xs_.max() + 1, ys_.max() + 1
    fw, fh = fx1 - fx0, fy1 - fy0
    hx0, hy0, hx1, hy1 = int(cadre[0] * W), int(cadre[1] * H), int(cadre[2] * W), int(cadre[3] * H)
    w, h = hx1 - hx0, hy1 - hy0
    cx0, cy0 = max(fx0, int(hx0 - w * 0.5)), max(fy0, int(hy0 - h * 0.5))
    cx1, cy1 = min(fx1, int(hx1 + w * 0.5)), min(fy1, int(hy1 + h * 0.5))
    rayon = max(3, int(rayon_rel * fw)) | 1
    pas = max(1, int(max(cx1 - cx0, cy1 - cy0) / 400))  # étiqueter sur une image réduite
    imf = img.astype(np.float32)

    def papier_de(z, f):
        # le papier : le bord de la zone, sur la feuille seulement
        bz = np.concatenate([z[0], z[-1], z[:, 0], z[:, -1]])
        bf = np.concatenate([f[0], f[-1], f[:, 0], f[:, -1]])
        if bf.sum() > 20: return np.median(bz[bf], axis=0)
        return np.median(z[f], axis=0) if f.any() else np.median(bz, axis=0)

    def groupe(cx0, cy0, cx1, cy1):
        if cx1 - cx0 < 8 or cy1 - cy0 < 8: return None  # le cadre tombe hors de la feuille
        z = imf[cy0:cy1, cx0:cx1]
        f = sur_feuille[cy0:cy1, cx0:cx1]
        papier = papier_de(z, f)
        dist = np.sqrt(((z - papier) ** 2).sum(axis=2))
        # le seuil se cale sur la zone : une ombre de main y fait un « gris »
        # entre le papier et l'encre, et le séparer de l'encre demande de le voir
        s_zone = seuil if not seuil_auto else max(seuil, otsu(np.clip(dist[f], 0, 255)) if f.any() else seuil)
        encre = (dist > s_zone) & f
        m = np.asarray(Image.fromarray((encre * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(rayon))) > 0
        lab, n = etiqueter(m[::pas, ::pas])
        if n == 0: return None
        lab = np.kron(lab, np.ones((pas, pas), np.int32))[:m.shape[0], :m.shape[1]]
        lab = np.pad(lab, ((0, m.shape[0] - lab.shape[0]), (0, m.shape[1] - lab.shape[1])), mode='edge') * m
        dedans = np.zeros(m.shape, bool)
        dedans[max(0, hy0 - cy0):max(0, hy1 - cy0), max(0, hx0 - cx0):max(0, hx1 - cx0)] = True
        e_in = np.bincount(lab[encre & dedans], minlength=n + 1); e_in[0] = 0
        e_tot = np.bincount(lab[encre], minlength=n + 1); e_tot[0] = 0
        k = int(np.lexsort((e_tot, e_in))[-1])
        if e_tot[k] == 0: return None
        # un logo en plusieurs morceaux (un fleuron posé au-dessus de la couronne) :
        # un morceau dont le CADRE touche celui du logo à moins d'un demi-rayon le
        # rejoint ; on recommence tant qu'un morceau s'ajoute. L'adresse, la date,
        # le titre du document restent plus loin que ça.
        cadres = {}
        for i in range(1, n + 1):
            if e_tot[i] == 0: continue
            yy, xx = np.where((lab == i) & encre)
            cadres[i] = (xx.min(), yy.min(), xx.max() + 1, yy.max() + 1)
        bx = list(cadres[k]); pris = {k}
        def ecart(c):
            return max(0, c[0] - bx[2], bx[0] - c[2], c[1] - bx[3], bx[1] - c[3])
        ajoute = True
        while ajoute:
            ajoute = False
            for i, c in cadres.items():
                if i not in pris and ecart(c) <= rayon // 2:
                    pris.add(i); ajoute = True
                    bx = [min(bx[0], c[0]), min(bx[1], c[1]), max(bx[2], c[2]), max(bx[3], c[3])]
        ys, xs = np.where(np.isin(lab, list(pris)) & encre)
        return xs.min() + cx0, ys.min() + cy0, xs.max() + cx0 + 1, ys.max() + cy0 + 1, papier

    res = None
    for tour in range(6):
        res = groupe(cx0, cy0, cx1, cy1)
        if res is None: return None
        bx0, by0, bx1, by1, papier = res
        px, py = int(croissance * fw), int(croissance * fh)
        bouge = False
        if bx0 <= cx0 + rayon and cx0 > fx0: cx0 = max(fx0, cx0 - px); bouge = True
        if by0 <= cy0 + rayon and cy0 > fy0: cy0 = max(fy0, cy0 - py); bouge = True
        if bx1 >= cx1 - rayon and cx1 < fx1: cx1 = min(fx1, cx1 + px); bouge = True
        if by1 >= cy1 - rayon and cy1 < fy1: cy1 = min(fy1, cy1 + py); bouge = True
        if not bouge: break
    bx0, by0, bx1, by1, papier = res
    z = imf[by0:by1, bx0:bx1]
    # un papier BLANC pris sous une lampe chaude tire au beige, et l'encre avec
    # lui : on rend au papier son blanc. Une page vraiment colorée (rose, bleue)
    # garde sa couleur : sa saturation la distingue d'un blanc mal éclairé.
    satur = (papier.max() - papier.min()) / max(papier.max(), 1)
    if satur < 0.2 and papier.min() > 120:
        z = np.clip(z * (255.0 / papier), 0, 255); papier = np.array([255.0, 255.0, 255.0])
    # le papier devient transparent, et la couleur se « démêle » du papier
    dist = np.sqrt(((z - papier) ** 2).sum(axis=2))
    alpha = np.clip((dist - 25) / (110 - 25), 0, 1)
    a = alpha[..., None]
    couleur = np.where(a > 0.02, (z - (1 - a) * papier) / np.maximum(a, 0.02), z)
    rgba = np.dstack([np.clip(couleur, 0, 255), alpha * 255]).astype(np.uint8)
    return (bx0 / W, by0 / H, bx1 / W, by1 / H), rgba, papier

def homographie(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u*x, -u*y, -u])
        A.append([0, 0, 0, x, y, 1, -v*x, -v*y, -v])
    _, _, vt = np.linalg.svd(np.array(A, float))
    return (vt[-1] / vt[-1, -1]).reshape(3, 3)

def redresser(img, cote_max=1600):
    """La feuille seule, remise droite : ses quatre coins deviennent ceux d'un
    rectangle. Rend (page, Hm) où Hm envoie un point de l'image sur la page."""
    H, W, _ = img.shape
    m = masque_feuille(img)
    if m.all():
        coins = np.array([[0, 0], [W, 0], [W, H], [0, H]], float)
    else:
        ys, xs = np.nonzero(m)
        s, d = xs + ys, xs - ys
        coins = np.array([[xs[s.argmin()], ys[s.argmin()]], [xs[d.argmax()], ys[d.argmax()]],
                          [xs[s.argmax()], ys[s.argmax()]], [xs[d.argmin()], ys[d.argmin()]]], float)
    larg = (np.linalg.norm(coins[1] - coins[0]) + np.linalg.norm(coins[2] - coins[3])) / 2
    haut = (np.linalg.norm(coins[3] - coins[0]) + np.linalg.norm(coins[2] - coins[1])) / 2
    k = min(1.0, cote_max / max(larg, haut))
    pw, ph = int(larg * k), int(haut * k)
    Hm = homographie([tuple(c) for c in coins], [(0, 0), (pw, 0), (pw, ph), (0, ph)])
    Hinv = np.linalg.inv(Hm); Hinv /= Hinv[2, 2]
    page = Image.fromarray(img).transform((pw, ph), Image.PERSPECTIVE, tuple(Hinv.flatten()[:8]), Image.BICUBIC)
    return np.asarray(page), Hm, coins

def porter(Hm, cadre, W, H, pw, ph):
    """Un cadre en fractions de l'image, porté sur la page (fractions de la page)."""
    x0, y0, x1, y1 = cadre
    pts = []
    for x, y in [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]:
        p = Hm @ np.array([x * W, y * H, 1.0]); pts.append((p[0] / p[2] / pw, p[1] / p[2] / ph))
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return [min(xs), min(ys), max(xs), max(ys)]

def blanchir(page):
    """Un papier blanc photographié sous une lampe tire au beige : on lui rend son
    blanc. Une page VRAIMENT colorée (rose, bleue) garde sa couleur : sa
    saturation la distingue d'un blanc mal éclairé. Rend (page, papier mesuré)."""
    p = page.astype(np.float32)
    l = p @ np.array([0.299, 0.587, 0.114])
    clair = p[l >= np.percentile(l, 60)]
    papier = np.median(clair, axis=0)
    satur = (papier.max() - papier.min()) / max(papier.max(), 1)
    if satur < 0.2 and papier.min() > 120:
        return np.clip(p * (255.0 / papier), 0, 255).astype(np.uint8), papier
    return page, papier

if __name__ == '__main__':
    import sys
    source, cadre, sortie = sys.argv[1], [float(v) for v in sys.argv[2].split(',')], sys.argv[3]
    img = np.asarray(Image.open(source).convert('RGB')); H, W, _ = img.shape
    page, Hm, coins = redresser(img)
    ph, pw, _ = page.shape
    if not np.allclose(coins / [W, H], [[0, 0], [1, 0], [1, 1], [0, 1]], atol=0.01):
        page, _ = blanchir(page)
    r = decouper(page, porter(Hm, cadre, W, H, pw, ph), page_redressee=True)
    if r is None:
        sys.exit('aucun logo trouvé dans ce cadre')
    bbox, rgba, papier = r
    Image.fromarray(rgba).save(sortie)
    print('logo', [round(float(v), 3) for v in bbox], 'en fractions de la page redressée,', rgba.shape[1], 'px de large')
