import sharp from "sharp";

/**
 * UN LONG TICKET, ET UN LECTEUR QUI LE LIT VRAIMENT.
 *
 * Chaque ligne porte son numéro en dix pavés, noirs pour 1, vides pour 0, entre
 * deux pavés toujours noirs : l'article à gauche, le prix à droite. Le lecteur
 * les relit dans l'image REÇUE, réduite d'abord comme un vrai modèle la réduit.
 * Une ligne tranchée, perdue, doublée ou trop petite se voit donc à ce qu'il
 * rend, sans qu'aucune suite sache où le ticket a été coupé.
 */

/** Une imprimante de caisse sur papier de 80 mm : 640 points de large, une ligne tous les 30. */
const LARGE = 640;
const LIGNE = 30;
const MARGE_HAUTE = 60;
const PAVES = 12;
const paveA = (i: number) => (i < PAVES / 2 ? 40 + i * 30 : LARGE - 40 - (PAVES - i) * 30);

function encre(n: number, u: number, v: number): boolean {
  const l = Math.floor((v - MARGE_HAUTE) / LIGNE);
  const dans = v - MARGE_HAUTE - l * LIGNE;
  if (v < MARGE_HAUTE || l >= n || dans < 7 || dans > 23) return false;
  for (let i = 0; i < PAVES; i++) {
    const x = paveA(i);
    if (u >= x && u < x + 22) return i === 0 || i === PAVES - 1 || ((l >> (i - 1)) & 1) === 1;
  }
  // Des traits fins au milieu, comme des lettres : sans eux, le téléphone juge
  // la photo floue (`avisSurLaPhoto`), et il a raison, rien n'y est fin.
  return u >= 226 && u < 406 && (u - 226) % 9 < 4;
}

/** Le ticket de `n` lignes dans la photo d'un téléphone (3024 sur 4032), penché de `degres`, le papier gondolé. */
export async function photoDuLongTicket(n: number, degres = 1.2): Promise<Buffer> {
  const W = 3024;
  const H = 4032;
  const haute = n * LIGNE + 2 * MARGE_HAUTE;
  const k = Math.min((H * 0.92) / haute, (W * 0.8) / LARGE);
  const a = (degres * Math.PI) / 180;
  const data = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x - W / 2;
      const dy = y - H / 2;
      const u = (dx * Math.cos(a) + dy * Math.sin(a)) / k + LARGE / 2;
      const v = (-dx * Math.sin(a) + dy * Math.cos(a)) / k + haute / 2;
      const papier = u >= 0 && v >= 0 && u < LARGE && v < haute;
      const creux = papier ? (LIGNE / 3) * Math.sin((Math.PI * u) / LARGE) * Math.sin((Math.PI * v) / haute) : 0;
      const [r, g, b] = papier ? (encre(n, u, v + creux) ? [45, 45, 48] : [243, 241, 234]) : [112, 70, 38];
      const o = (y * W + x) * 3;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
    }
  return sharp(data, { raw: { width: W, height: H, channels: 3 } }).blur(0.8).jpeg({ quality: 88 }).toBuffer();
}

/** Les numéros de ligne qu'un modèle lit dans cette image, de haut en bas ; une ligne trop petite pour lui n'y est pas. */
export async function numerosLus(image: Buffer): Promise<number[]> {
  // La réduction d'Anthropic : 1 568 pixels de côté, 1,15 million en tout.
  const m = await sharp(image).metadata();
  const e = Math.min(1, 1568 / Math.max(m.width!, m.height!), Math.sqrt(1_150_000 / (m.width! * m.height!)));
  const { data, info } = await sharp(image).resize({ width: Math.round(m.width! * e) }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const noir = (i: number, y: number) => y >= 0 && y < H && data[Math.round(y) * W + Math.round(((paveA(i) + 11) / LARGE) * W)]! < 128;
  const numeros: number[] = [];
  for (let y = 0; y < H; y++) {
    if (!noir(0, y)) continue;
    let bas = y;
    while (noir(0, bas)) bas++;
    // Sous sept pixels de haut, un vrai modèle ne lit plus : il devine. Au-delà
    // de soixante, c'est la table, pas une ligne.
    if (bas - y >= 7 && bas - y <= 60) {
      const milieu = (y + bas) / 2;
      // Un modèle suit une ligne décalée d'un tiers de sa hauteur, pas plus : il passe à la voisine.
      const vu = (i: number) => [-0.35, 0, 0.35].some((d) => noir(i, milieu + d * (bas - y)));
      let numero = 0;
      for (let i = 1; i < PAVES - 1; i++) if (vu(i)) numero |= 1 << (i - 1);
      if (vu(PAVES - 1)) numeros.push(numero);
    }
    y = bas;
  }
  return numeros;
}
