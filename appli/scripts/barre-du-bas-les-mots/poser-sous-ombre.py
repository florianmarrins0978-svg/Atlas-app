# La vignette de la visite : la barre y est sous le voile de la visite ET
# sous l'ombre de la bulle du guide, qui fonce vers le haut et s'éclaircit
# sur les bords. Le voile est un noir translucide : il MULTIPLIE. Son
# facteur se lit pixel par pixel là où l'ancienne barre (ou la page juste
# au-dessus) est du fond uni, se lisse, se prolonge sous les lettres, et
# s'applique à la barre neuve.
#   python3 appli/scripts/barre-du-bas-les-mots/poser-sous-ombre.py <original> <ancienne.png> <neuve.png> <sortie>
import sys, numpy as np
from PIL import Image
f_o, f_old, f_new, sortie = sys.argv[1:5]
F = np.asarray(Image.open(f_o).convert('RGB')).astype(float)
Ro = np.asarray(Image.open(f_old).convert('RGB')).astype(float)
Rn = np.asarray(Image.open(f_new).convert('RGB')).astype(float)
H, W = F.shape[:2]; d = 3.0
fond = Rn[5, 5]
haut_old = H - 47.75 * d; haut_new = H - 51.25 * d
r0 = int(np.floor(haut_new)) - 12
base = Ro.copy()
base[: int(np.ceil(haut_old)) + 1] = fond   # au-dessus de l'ancienne barre : la page, du fond uni
zone = slice(r0, H)
valide = (np.abs(base[zone] - fond).max(axis=2) < 2)
# on écarte les bords des lettres et du filet (l'anticrénelage n'est pas du fond)
v = valide.copy()
for dy in (-2, -1, 1, 2):
    v &= np.roll(valide, dy, axis=0)
for dx in (-2, -1, 1, 2):
    v &= np.roll(valide, dx, axis=1)
def lisser(a, m, rayon=14, passes=3):
    a = a * m; m = m.astype(float)
    for _ in range(passes):
        for ax in (0, 1):
            k = np.ones(2 * rayon + 1) / (2 * rayon + 1)
            a = np.apply_along_axis(lambda x: np.convolve(x, k, mode='same'), ax, a)
            m = np.apply_along_axis(lambda x: np.convolve(x, k, mode='same'), ax, m)
    return a, m
O = F.copy()
for c in range(3):
    rapport = F[zone][..., c] / base[zone][..., c]
    a, m = lisser(rapport, v)
    facteur = a / np.maximum(m, 1e-6)
    # là où le lissage n'a rien vu (m minuscule), le facteur de la rangée
    rn = int(np.floor(haut_new)) - r0
    nouv = Rn[zone][..., c] * facteur
    O[r0 + rn:, :, c] = nouv[rn:]
    part = haut_new - np.floor(haut_new)
    O[r0 + rn, :, c] = nouv[rn] + part * (F[r0 + rn, :, c] - fond[c] * facteur[rn])
    # contrôle : l'ancienne barre sous le même facteur doit retomber sur l'originale
    a_old = Ro[zone][..., c] * facteur
    lo = int(np.ceil(haut_old)) - r0 + 1
    print('couleur', c, 'écart ancienne barre recomposée %.2f' % np.abs(a_old[lo:] - F[zone][lo:, :, c]).mean(), 'max rangée %.2f' % np.abs(a_old[lo:] - F[zone][lo:, :, c]).mean(axis=1).max())
Image.fromarray(np.clip(O + 0.5, 0, 255).astype(np.uint8)).save(sortie)
