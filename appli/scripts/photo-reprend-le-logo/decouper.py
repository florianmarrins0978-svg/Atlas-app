# Prototype : trouver la feuille par les pixels, puis l'encre autour de l'indice du modèle.
import sys
from PIL import Image, ImageFilter
import numpy as np
src, hint, sortie = sys.argv[1], [float(v) for v in sys.argv[2].split(',')], sys.argv[3]
im = Image.open(src).convert('RGB')
g = np.asarray(im.convert('L'), dtype=np.float32)
H, W = g.shape
# 1. la feuille : la plus longue suite de lignes claires, puis de colonnes
def plus_longue(bool_arr):
    best=(0,0); deb=None
    for i,v in enumerate(list(bool_arr)+[False]):
        if v and deb is None: deb=i
        if not v and deb is not None:
            if i-deb>best[1]-best[0]: best=(deb,i)
            deb=None
    return best
# une ligne de FOND (bandeau d'écran, table) est presque entièrement sombre ;
# un filet de tableau, lui, ne fait qu'un ou deux pixels : on comble les trous courts
sombre = g < 90
def sans_trous(b, trou=12):
    b=b.copy(); i=0; n=len(b)
    while i<n:
        if not b[i]:
            j=i
            while j<n and not b[j]: j+=1
            if j-i<trou and i>0 and j<n: b[i:j]=True
            i=j
        else: i+=1
    return b
lignes = plus_longue(sans_trous(sombre.mean(axis=1) < 0.5))
cols = plus_longue(sans_trous(sombre[lignes[0]:lignes[1]].mean(axis=0) < 0.5))
py0,py1 = lignes; px0,px1 = cols
print('feuille', px0,py0,px1,py1)
# 2. l'indice, relatif à la feuille, élargi de moitié
x,y,w,h = hint
pw,ph = px1-px0, py1-py0
# la boîte du modèle elle-même : c'est le groupe qui l'occupe le plus qui est
# le logo (le plus fourni de la zone serait souvent le tableau, tout en filets)
hx0, hx1 = int(px0 + x*pw), int(px0 + (x+w)*pw)
hy0, hy1 = int(py0 + y*ph), int(py0 + (y+h)*ph)
cx0 = px0 + (x - w*0.5)*pw; cx1 = px0 + (x + w*1.5)*pw
cy0 = py0 + (y - h*0.5)*ph; cy1 = py0 + (y + h*1.5)*ph
cx0,cy0 = max(px0,int(cx0)), max(py0,int(cy0)); cx1,cy1 = min(px1,int(cx1)), min(py1,int(cy1))
# 3. l'encre dans la zone, regroupée par dilatation ; on garde le groupe le plus
# fourni. S'il touche un bord de la zone, la zone s'agrandit de ce côté et l'on
# recommence : l'indice du modèle est approché, le logo ne doit pas être coupé.
from collections import deque
# Les morceaux d'un logo (couronne, nom, fleuron) sont séparés de moins de
# 2,4 % de la largeur de la feuille ; le logo et le bloc du client, de plus.
RAYON = int(0.024 * (px1 - px0)) | 1
def groupe(cx0,cy0,cx1,cy1):
    zone = g[cy0:cy1, cx0:cx1]
    encre = zone < 170
    m = np.asarray(Image.fromarray((encre*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(RAYON))) > 0
    lab = np.zeros(m.shape, dtype=np.int32); n=0
    for yy in range(m.shape[0]):
        for xx in range(m.shape[1]):
            if m[yy,xx] and not lab[yy,xx]:
                n+=1; q=deque([(yy,xx)]); lab[yy,xx]=n
                while q:
                    a,b=q.popleft()
                    for da,db in ((1,0),(-1,0),(0,1),(0,-1)):
                        u,v=a+da,b+db
                        if 0<=u<m.shape[0] and 0<=v<m.shape[1] and m[u,v] and not lab[u,v]:
                            lab[u,v]=n; q.append((u,v))
    dedans = np.zeros(m.shape, dtype=bool)
    dedans[max(0,hy0-cy0):max(0,hy1-cy0), max(0,hx0-cx0):max(0,hx1-cx0)] = True
    k = max(range(1,n+1), key=lambda i:((encre & dedans & (lab==i)).sum(), (encre & (lab==i)).sum()))
    ys,xs = np.where(lab==k)
    return xs.min()+cx0, ys.min()+cy0, xs.max()+cx0+1, ys.max()+cy0+1
for tour in range(6):
    bx0,by0,bx1,by1 = groupe(cx0,cy0,cx1,cy1)
    pas_x, pas_y = int(0.15*pw), int(0.15*ph)
    bouge=False
    if bx0<=cx0+2 and cx0>px0: cx0=max(px0,cx0-pas_x); bouge=True
    if by0<=cy0+2 and cy0>py0: cy0=max(py0,cy0-pas_y); bouge=True
    if bx1>=cx1-2 and cx1<px1: cx1=min(px1,cx1+pas_x); bouge=True
    if by1>=cy1-2 and cy1<py1: cy1=min(py1,cy1+pas_y); bouge=True
    if not bouge: break
print('logo', bx0,by0,bx1,by1, 'relatif feuille', round((bx0-px0)/pw,3), round((by0-py0)/ph,3), round((bx1-bx0)/pw,3), round((by1-by0)/ph,3))
# 4. le papier devient transparent
logo = im.crop((bx0,by0,bx1,by1)).convert('RGBA')
a = np.asarray(logo).copy()
l = np.asarray(logo.convert('L'), dtype=np.float32)
alpha = np.clip((235 - l) / (235-120), 0, 1) * 255
a[...,3] = alpha.astype(np.uint8)
Image.fromarray(a).save(sortie)
