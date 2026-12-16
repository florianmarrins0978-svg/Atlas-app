def iou(a, b):
    ix = max(0, min(a[2], b[2]) - max(a[0], b[0])); iy = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    ua = (a[2]-a[0])*(a[3]-a[1]) + (b[2]-b[0])*(b[3]-b[1]) - inter
    return inter / ua if ua > 0 else 0

def couvre(cadre, vrai):
    ix = max(0, min(cadre[2], vrai[2]) - max(cadre[0], vrai[0])); iy = max(0, min(cadre[3], vrai[3]) - max(cadre[1], vrai[1]))
    return ix * iy / ((vrai[2]-vrai[0])*(vrai[3]-vrai[1]))

