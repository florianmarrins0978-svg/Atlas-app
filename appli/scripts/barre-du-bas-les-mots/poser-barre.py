# Pose la barre neuve sur des images d'un film (ou une image fixe) tournées
# avec l'ancienne. La barre d'avant, rendue par l'appli (`rendre-barre.cjs`),
# sert de mire : pour chaque image on cherche le zoom de la caméra (centrée,
# calée en bas, comme le fait la pellicule) et le voile éventuel (k, b par
# couleur) qui la font retomber sur l'image ; puis la barre neuve est rendue
# au même cadrage, sous le même voile. Une rangée où l'ancienne barre ne se
# retrouve pas (une feuille passe dessus) garde ses pixels.
#
#   python3 appli/scripts/barre-du-bas-les-mots/poser-barre.py <entrée> <sortie> <ancienne.png> <neuve.png> <dpr rendu> <dpr image> [zmax]
#   (entrée et sortie : un dossier d'images, ou un fichier)
import sys, os, glob, json, numpy as np
from PIL import Image

entree, sortie, f_old, f_new = sys.argv[1:5]
D = float(sys.argv[5]); s = float(sys.argv[6]); zmax = float(sys.argv[7]) if len(sys.argv) > 7 else 1.0
R_old = Image.open(f_old).convert('RGB'); R_new = Image.open(f_new).convert('RGB')
H_OLD, H_NEW, LW, LH = 47.75, 51.25, 390.0, 664.0
BG = np.asarray(R_new.crop((0, 0, 50, 50))).reshape(-1, 3).mean(axis=0)

def bande(R, z, r0, Fw, Fh):
    x0 = D * (195 - 195 / z); x1 = D * (195 + 195 / z)
    y0 = D * (LH - (Fh - r0) / (s * z)); y1 = D * LH
    return np.asarray(R.resize((Fw, Fh - r0), Image.LANCZOS, box=(x0, y0, x1, y1))).astype(float)

def ajuster(F, M):
    # F ≈ k·M + b, par couleur, au sens des moindres carrés
    k = np.ones(3); b = np.zeros(3)
    for c in range(3):
        m = M[..., c].ravel(); f = F[..., c].ravel()
        A = np.vstack([m, np.ones_like(m)]).T
        (k[c], b[c]), *_ = np.linalg.lstsq(A, f, rcond=None)
    return k, b

def mesurer(F, z):
    Fh, Fw = F.shape[:2]
    r0 = int(np.ceil(Fh - H_OLD * s * z)) + 2
    M = bande(R_old, z, r0, Fw, Fh)
    k, b = ajuster(F[r0:], M)
    res = np.abs(F[r0:] - (M * k + b)).mean(axis=(1, 2))
    return res, r0, k, b

precedent = [None]
def autour(F, z0, large, pas):
    zs = np.arange(max(1.0, z0 - large), min(zmax, z0 + large) + 1e-9, pas)
    score = [np.median(mesurer(F, z)[0]) for z in zs]
    i = int(np.argmin(score)); return float(zs[i]), score[i]

def chercher(F):
    if zmax <= 1.0: return 1.0
    # la caméra glisse d'une image à l'autre : on cherche d'abord près du zoom
    # de l'image d'avant, et partout seulement si l'on ne l'y retrouve pas
    if precedent[0] is not None:
        z, _ = autour(F, precedent[0], 0.05, 0.005)
        z, sc = autour(F, z, 0.006, 0.0005)
        if sc < 1.0:
            precedent[0] = z; return z
    zs = np.arange(1.0, zmax + 1e-9, 0.01)
    score = [np.median(mesurer(F, z)[0]) for z in zs]
    z0 = zs[int(np.argmin(score))]
    fins = np.arange(max(1.0, z0 - 0.012), z0 + 0.012, 0.0005)
    score = [np.median(mesurer(F, z)[0]) for z in fins]
    precedent[0] = float(fins[int(np.argmin(score))])
    return precedent[0]

def poser(img):
    F = np.asarray(img.convert('RGB')).astype(float)
    Fh, Fw = F.shape[:2]
    z = chercher(F)
    res, r0, k, b = mesurer(F, z)
    barre = res < 12
    info = {'z': round(z, 4), 'ecart': round(float(np.median(res)), 2), 'rangees': int(barre.sum()), 'sur': len(res), 'k': [round(x, 3) for x in k], 'b': [round(x, 1) for x in b]}
    # Un voile assombrit, il n'efface pas : k proche de 0 veut dire qu'une
    # surface unie (une feuille) passe pour « la barre sous un voile noir ».
    if not (0.5 < k.min() and k.max() < 1.2):
        info['pose'] = False; info['raison'] = 'barre couverte'
        return img, info
    if np.median(res) > 6 and barre.sum() < len(res) * 0.5:
        # l'ancienne barre n'est pas là (une feuille la couvre) : rien à poser
        if barre.sum() > 0: info['attention'] = 'quelques rangées seulement'
        info['pose'] = False
        return img, info
    haut_neuf = Fh - H_NEW * s * z
    rn = int(np.floor(haut_neuf))
    N = bande(R_new, z, rn, Fw, Fh) * k + b
    O = F.copy()
    # les rangées de l'ancienne barre : posées là où elle se retrouve
    for i, v in enumerate(range(r0, Fh)):
        if barre[i]: O[v] = N[v - rn]
    # au-dessus de l'ancienne barre (la neuve est plus haute), jusqu'à r0 :
    # seulement si le haut de l'ancienne barre était visible
    if barre[:4].all():
        for v in range(rn, r0):
            O[v] = N[v - rn]
        part = haut_neuf - rn
        O[rn] = N[0] + part * (F[rn] - (BG * k + b))
    else:
        info['haut'] = 'couvert'
    info['pose'] = True
    return Image.fromarray(np.clip(O + 0.5, 0, 255).astype(np.uint8)), info

if os.path.isdir(entree):
    os.makedirs(sortie, exist_ok=True)
    for f in sorted(glob.glob(os.path.join(entree, '*.png'))):
        out, info = poser(Image.open(f))
        out.save(os.path.join(sortie, os.path.basename(f)))
        print(os.path.basename(f), json.dumps(info, ensure_ascii=False), flush=True)
else:
    out, info = poser(Image.open(entree))
    out.save(sortie, quality=92) if sortie.endswith('.jpg') else out.save(sortie)
    print(os.path.basename(entree), json.dumps(info, ensure_ascii=False))
