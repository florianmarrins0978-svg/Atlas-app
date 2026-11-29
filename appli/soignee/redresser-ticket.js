/*
  ASSEMBLÉ, NE PAS RETOUCHER ICI : c'est src/lib/redresser-ticket.ts, la règle de
  l'appli, assemblée par
    npx esbuild src/lib/redresser-ticket.ts --bundle --format=iife --global-name=RedresserTicket
  Une règle changée là se réassemble ici, sinon la planche ment.
*/
"use strict";
var RedresserTicket = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/lib/redresser-ticket.ts
  var redresser_ticket_exports = {};
  __export(redresser_ticket_exports, {
    COTE_GARDE: () => COTE_GARDE,
    LARGEUR_MIN: () => LARGEUR_MIN,
    SEUIL_NETTETE: () => SEUIL_NETTETE,
    avisSurLaPhoto: () => avisSurLaPhoto,
    homographie: () => homographie,
    nettete: () => nettete,
    nettoyerTicket: () => nettoyerTicket,
    redresser: () => redresser,
    reduire: () => reduire,
    trouverLeTicket: () => trouverLeTicket
  });
  var DETECTION = 640;
  var COTE_GARDE = 2400;
  var SEUIL_NETTETE = 6;
  var LARGEUR_MIN = 650;
  function blancheur(r, g, b) {
    const mi = Math.min(r, g, b);
    const ma = Math.max(r, g, b);
    return mi - 0.6 * (ma - mi);
  }
  function seuilOtsu(valeurs) {
    const h = new Array(256).fill(0);
    const n = valeurs.length;
    for (let i = 0; i < n; i++) h[Math.max(0, Math.min(255, valeurs[i] | 0))]++;
    let somme = 0;
    for (let t = 0; t < 256; t++) somme += t * h[t];
    let sB = 0;
    let wB = 0;
    let meilleur = 0;
    let seuil = 128;
    for (let t = 0; t < 256; t++) {
      wB += h[t];
      if (!wB) continue;
      const wF = n - wB;
      if (!wF) break;
      sB += t * h[t];
      const mB = sB / wB;
      const mF = (somme - sB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > meilleur) {
        meilleur = v;
        seuil = t;
      }
    }
    return seuil;
  }
  function reduire(img, coteMax) {
    const e = Math.min(1, coteMax / Math.max(img.largeur, img.hauteur));
    if (e === 1) return img;
    const w = Math.max(1, Math.round(img.largeur * e));
    const h = Math.max(1, Math.round(img.hauteur * e));
    const data = new Uint8ClampedArray(w * h * 4);
    const f = 1 / e;
    for (let y = 0; y < h; y++) {
      const y0 = Math.floor(y * f);
      const y1 = Math.min(img.hauteur, Math.max(y0 + 1, Math.floor((y + 1) * f)));
      for (let x = 0; x < w; x++) {
        const x0 = Math.floor(x * f);
        const x1 = Math.min(img.largeur, Math.max(x0 + 1, Math.floor((x + 1) * f)));
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let yy = y0; yy < y1; yy++) {
          for (let xx = x0; xx < x1; xx++) {
            const k = (yy * img.largeur + xx) * 4;
            r += img.data[k];
            g += img.data[k + 1];
            b += img.data[k + 2];
            n++;
          }
        }
        const s = (y * w + x) * 4;
        data[s] = r / n;
        data[s + 1] = g / n;
        data[s + 2] = b / n;
        data[s + 3] = 255;
      }
    }
    return { data, largeur: w, hauteur: h };
  }
  function plusGrandeTache(masque, w, h) {
    const etiquette = new Int32Array(w * h);
    const pile = new Int32Array(w * h);
    let meilleure = 0;
    let taille = 0;
    let num = 0;
    for (let d = 0; d < w * h; d++) {
      if (!masque[d] || etiquette[d]) continue;
      num++;
      let haut = 0;
      let n = 0;
      pile[haut++] = d;
      etiquette[d] = num;
      while (haut) {
        const p = pile[--haut];
        n++;
        const x = p % w;
        const y = p / w | 0;
        if (x > 0 && masque[p - 1] && !etiquette[p - 1]) {
          etiquette[p - 1] = num;
          pile[haut++] = p - 1;
        }
        if (x < w - 1 && masque[p + 1] && !etiquette[p + 1]) {
          etiquette[p + 1] = num;
          pile[haut++] = p + 1;
        }
        if (y > 0 && masque[p - w] && !etiquette[p - w]) {
          etiquette[p - w] = num;
          pile[haut++] = p - w;
        }
        if (y < h - 1 && masque[p + w] && !etiquette[p + w]) {
          etiquette[p + w] = num;
          pile[haut++] = p + w;
        }
      }
      if (n > taille) {
        taille = n;
        meilleure = num;
      }
    }
    return { etiquette, num: meilleure, taille };
  }
  function enveloppe(points) {
    points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const bas = [];
    const haut = [];
    for (const p of points) {
      while (bas.length >= 2 && cross(bas[bas.length - 2], bas[bas.length - 1], p) <= 0) bas.pop();
      bas.push(p);
    }
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      while (haut.length >= 2 && cross(haut[haut.length - 2], haut[haut.length - 1], p) <= 0) haut.pop();
      haut.push(p);
    }
    haut.pop();
    bas.pop();
    return bas.concat(haut);
  }
  function intersection(a1, a2, b1, b2) {
    const d = (a1[0] - a2[0]) * (b1[1] - b2[1]) - (a1[1] - a2[1]) * (b1[0] - b2[0]);
    if (Math.abs(d) < 1e-6) return null;
    const t = ((a1[0] - b1[0]) * (b1[1] - b2[1]) - (a1[1] - b1[1]) * (b1[0] - b2[0])) / d;
    return [a1[0] + t * (a2[0] - a1[0]), a1[1] + t * (a2[1] - a1[1])];
  }
  function boucherLesTrous(masque, w, h) {
    const dehors = new Uint8Array(w * h);
    const pile = new Int32Array(w * h);
    let haut = 0;
    const poser = (p) => {
      if (!masque[p] && !dehors[p]) {
        dehors[p] = 1;
        pile[haut++] = p;
      }
    };
    for (let x = 0; x < w; x++) {
      poser(x);
      poser((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      poser(y * w);
      poser(y * w + w - 1);
    }
    while (haut) {
      const p = pile[--haut];
      const px = p % w;
      const py = p / w | 0;
      if (px > 0) poser(p - 1);
      if (px < w - 1) poser(p + 1);
      if (py > 0) poser(p - w);
      if (py < h - 1) poser(p + w);
    }
    for (let k = 0; k < w * h; k++) if (!dehors[k]) masque[k] = 1;
  }
  var aireDe = (q) => Math.abs(q.reduce((s, p, n) => s + p[0] * q[(n + 1) % q.length][1] - q[(n + 1) % q.length][0] * p[1], 0)) / 2;
  function ticketAuSeuil(score, w, h, seuil) {
    const masque = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) masque[i] = score[i] > seuil ? 1 : 0;
    boucherLesTrous(masque, w, h);
    const t = plusGrandeTache(masque, w, h);
    if (t.taille < w * h * 0.04) return null;
    const bord = [];
    let touche = { haut: false, bas: false, gauche: false, droite: false };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        if (t.etiquette[k] !== t.num) continue;
        if (y === 0) touche = { ...touche, haut: true };
        if (y === h - 1) touche = { ...touche, bas: true };
        if (x === 0) touche = { ...touche, gauche: true };
        if (x === w - 1) touche = { ...touche, droite: true };
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || t.etiquette[k - 1] !== t.num || t.etiquette[k + 1] !== t.num || t.etiquette[k - w] !== t.num || t.etiquette[k + w] !== t.num) bord.push([x, y]);
      }
    }
    const env = enveloppe(bord);
    if (env.length < 4) return null;
    const aireEnv = aireDe(env);
    const extreme = (f) => env.reduce((m, p, j) => f(p) > f(env[m]) ? j : m, 0);
    const coins = [extreme((p) => -p[0] - p[1]), extreme((p) => p[0] - p[1]), extreme((p) => p[0] + p[1]), extreme((p) => -p[0] + p[1])];
    const bords = [];
    const chaines = [];
    for (let b = 0; b < 4; b++) {
      const de = coins[b];
      const a = coins[(b + 1) % 4];
      let long = -1;
      let seg = null;
      let j = de;
      const chaine = [];
      while (j !== a) {
        const s2 = (j + 1) % env.length;
        const l = Math.hypot(env[s2][0] - env[j][0], env[s2][1] - env[j][1]);
        chaine.push({ seg: [env[j], env[s2]], l });
        if (l > long) {
          long = l;
          seg = [env[j], env[s2]];
        }
        j = s2;
        if (j === de) break;
      }
      if (!seg) return null;
      bords.push(seg);
      chaines.push({ morceaux: chaine, long });
    }
    const angle = (sg) => Math.atan2(sg[1][1] - sg[0][1], sg[1][0] - sg[0][0]);
    const ecart = (a1, a2) => {
      const d = Math.abs(a1 - a2) % Math.PI;
      return Math.min(d, Math.PI - d);
    };
    for (let passe = 0; passe < 2; passe++) {
      for (let b = 0; b < 4; b++) {
        const face = angle(bords[(b + 2) % 4]);
        let mieux = bords[b];
        let score2 = ecart(angle(bords[b]), face);
        for (const m of chaines[b].morceaux) {
          if (m.l < 0.25 * chaines[b].long) continue;
          const e2 = ecart(angle(m.seg), face);
          if (e2 + 0.02 < score2) {
            score2 = e2;
            mieux = m.seg;
          }
        }
        bords[b] = mieux;
      }
    }
    const prolonge = [];
    const direct = [];
    let horsImage = false;
    for (let b = 0; b < 4; b++) {
      const p = intersection(bords[(b + 3) % 4][0], bords[(b + 3) % 4][1], bords[b][0], bords[b][1]) ?? env[coins[b]];
      if (p[0] < -0.03 * w || p[0] > 1.03 * w || p[1] < -0.03 * h || p[1] > 1.03 * h) horsImage = true;
      prolonge.push(p);
      direct.push(env[coins[b]]);
    }
    const fiable = !horsImage && aireDe(prolonge) <= 1.25 * aireEnv;
    const choisi = (fiable ? prolonge : direct).map((p) => [Math.max(0, Math.min(w, p[0])), Math.max(0, Math.min(h, p[1]))]);
    const plenitude = t.taille / Math.max(1, aireEnv);
    const aire = aireDe(choisi);
    const bordsTouches = Object.values(touche).filter(Boolean).length;
    const sur = fiable && aire > 0.04 * w * h && plenitude > 0.9 && bordsTouches <= 2 && aire >= 0.85 * t.taille && aire <= 1.3 * t.taille;
    return { coins: choisi, plenitude, sur };
  }
  function trouverLeTicket(img) {
    const petit = reduire(img, DETECTION);
    const { largeur: w, hauteur: h, data: px } = petit;
    if (w < 16 || h < 16) return null;
    const score = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) score[i] = blancheur(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    const t1 = seuilOtsu(score);
    const clairs = [];
    for (let i = 0; i < w * h; i++) if (score[i] > t1) clairs.push(score[i]);
    const essais = [ticketAuSeuil(score, w, h, t1)];
    if (clairs.length > 100) essais.push(ticketAuSeuil(score, w, h, seuilOtsu(clairs)));
    const meilleur = essais.reduce((m, e) => e && (!m || e.plenitude > m.plenitude) ? e : m, null);
    if (!meilleur) return null;
    const ex = img.largeur / w;
    const ey = img.hauteur / h;
    return { coins: meilleur.coins.map((p) => [p[0] * ex, p[1] * ey]), sur: meilleur.sur };
  }
  function homographie(d, s) {
    const A = [];
    const B = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = d[i];
      const [X, Y] = s[i];
      A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]);
      B.push(X);
      A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]);
      B.push(Y);
    }
    for (let i = 0; i < 8; i++) {
      let p = i;
      for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]];
      [B[i], B[p]] = [B[p], B[i]];
      for (let r = 0; r < 8; r++) {
        if (r === i) continue;
        const f = A[r][i] / A[i][i];
        for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c];
        B[r] -= f * B[i];
      }
    }
    return B.map((b, i) => b / A[i][i]);
  }
  function nettete(gris, W, H) {
    const f = Math.max(1, W / 420);
    const w = Math.max(8, Math.floor(W / f));
    const h = Math.max(8, Math.floor(H / f));
    const r = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        let n = 0;
        for (let yy = Math.floor(y * f); yy < Math.min(H, Math.floor((y + 1) * f)); yy++) {
          for (let xx = Math.floor(x * f); xx < Math.min(W, Math.floor((x + 1) * f)); xx++) {
            s += gris[yy * W + xx];
            n++;
          }
        }
        r[y * w + x] = n ? s / n : 0;
      }
    }
    let somme = 0;
    let k = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        somme += Math.abs(4 * r[i] - r[i - 1] - r[i + 1] - r[i - w] - r[i + w]);
        k++;
      }
    }
    const tri = Float32Array.from(r).sort();
    const contraste = tri[Math.floor(tri.length * 0.95)] - tri[Math.floor(tri.length * 0.05)];
    return k ? somme / k / Math.max(10, contraste) * 100 : 0;
  }
  function commeUnScan(gris, W, H) {
    const net = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let m = 0;
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const u = x + dx;
            const v2 = y + dy;
            if (u >= 0 && u < W && v2 >= 0 && v2 < H) {
              m += gris[v2 * W + u];
              c++;
            }
          }
        }
        net[y * W + x] = gris[y * W + x] + 0.8 * (gris[y * W + x] - m / c);
      }
    }
    const I = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) {
      let ligne = 0;
      for (let x = 0; x < W; x++) {
        ligne += net[y * W + x];
        I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + ligne;
      }
    }
    const R = Math.max(8, Math.round(Math.min(W, H) / 14));
    const v = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const x1 = Math.max(0, x - R);
        const x2 = Math.min(W, x + R + 1);
        const y1 = Math.max(0, y - R);
        const y2 = Math.min(H, y + R + 1);
        const fond = (I[y2 * (W + 1) + x2] - I[y1 * (W + 1) + x2] - I[y2 * (W + 1) + x1] + I[y1 * (W + 1) + x1]) / ((x2 - x1) * (y2 - y1));
        v[y * W + x] = Math.min(1.2, net[y * W + x] / Math.max(1, fond));
      }
    }
    const tri = Float32Array.from(v).sort();
    const bas = tri[Math.floor(tri.length * 0.01)];
    const haut = tri[Math.floor(tri.length * 0.5)];
    const sortie = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const t = Math.max(0, Math.min(1, (v[i] - bas) / Math.max(0.02, haut - bas)));
      const g = 255 * Math.pow(t, 1.3);
      sortie[i * 4] = sortie[i * 4 + 1] = sortie[i * 4 + 2] = g;
      sortie[i * 4 + 3] = 255;
    }
    return sortie;
  }
  function redresser(img, coins, coteMax = COTE_GARDE) {
    const { data: px, largeur: W0, hauteur: H0 } = img;
    const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const largeur = Math.max(dist(coins[0], coins[1]), dist(coins[3], coins[2]));
    const hauteur = Math.max(dist(coins[0], coins[3]), dist(coins[1], coins[2]));
    const e = Math.min(1, coteMax / Math.max(largeur, hauteur));
    const W = Math.max(40, Math.round(largeur * e));
    const H = Math.max(40, Math.round(hauteur * e));
    const h = homographie(
      [
        [0, 0],
        [W, 0],
        [W, H],
        [0, H]
      ],
      coins
    );
    const gris = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const z = h[6] * x + h[7] * y + 1;
        const u = (h[0] * x + h[1] * y + h[2]) / z;
        const v = (h[3] * x + h[4] * y + h[5]) / z;
        const x0 = Math.max(0, Math.min(W0 - 2, Math.floor(u)));
        const y0 = Math.max(0, Math.min(H0 - 2, Math.floor(v)));
        const fx = Math.min(1, Math.max(0, u - x0));
        const fy = Math.min(1, Math.max(0, v - y0));
        const lum = (k) => 0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2];
        const a = lum((y0 * W0 + x0) * 4);
        const b = lum((y0 * W0 + x0 + 1) * 4);
        const c = lum(((y0 + 1) * W0 + x0) * 4);
        const d = lum(((y0 + 1) * W0 + x0 + 1) * 4);
        gris[y * W + x] = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
      }
    }
    return { image: { data: commeUnScan(gris, W, H), largeur: W, hauteur: H }, nettete: nettete(gris, W, H), largeur: Math.round(largeur) };
  }
  function avisSurLaPhoto(m) {
    if (m.nettete < SEUIL_NETTETE) return "Photo floue : le texte ne se lira pas mieux. Reprenez-la sans bouger, avec plus de lumi\xE8re.";
    if (m.largeur < LARGEUR_MIN) return "Le ticket est petit dans la photo : approchez le t\xE9l\xE9phone, ou prenez un long ticket en deux fois.";
    return null;
  }
  function nettoyerTicket(img, coteMax = COTE_GARDE) {
    const trouve = trouverLeTicket(img);
    return trouve?.sur ? redresser(img, trouve.coins, coteMax) : null;
  }
  return __toCommonJS(redresser_ticket_exports);
})();
