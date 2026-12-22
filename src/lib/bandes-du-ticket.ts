import type { ImageRvba } from "./redresser-ticket";

/**
 * LE TICKET COUPÉ EN BANDES, pour que l'IA le lise à sa finesse.
 *
 * Un modèle réduit toute image à une taille fixe avant de la lire (1 568 pixels
 * de long chez Anthropic, 2 048 chez OpenAI). Un ticket de caisse est étroit :
 * plus il est long, plus ses lettres rapetissent, jusqu'à des chiffres de cinq
 * pixels. Le 22 décembre 2026, un ticket de 180 lignes à 3 760,00 € s'est lu
 * 3 760,80 €. Coupé, chaque morceau arrive à sa taille, quelle que soit la
 * longueur du ticket.
 *
 * **La coupe passe ENTRE deux lignes et suit leur pente** : un ticket gondole,
 * une coupe droite trancherait les chiffres d'un côté. Les bandes ne se
 * recouvrent donc pas, et il n'y a pas de ligne en double à deviner ensuite :
 * trois articles identiques à la suite restent trois articles.
 *
 * Règle pure, sur les pixels d'un ticket redressé et nettoyé comme un scan
 * (`redresser`) : sur une photo prise telle quelle, le fond n'est pas blanc et
 * la coupe ne saurait pas où passer.
 */

/**
 * La plus haute bande, en largeurs de ticket : environ trente-cinq lignes d'un
 * ticket de 80 mm ; une page A4 reste entière. Plus basse (1,2), elle ne se lit
 * pas mieux et coûte un tiers d'appels de plus ; plus haute (2), un ticket de
 * 160 lignes en perd (133 justes sur 156, contre 156).
 */
const HAUTEUR_DE_BANDE = 1.6;
/** De part et d'autre de sa place idéale, où la coupe peut passer, en largeurs : au moins deux lignes de texte. */
const JEU = 0.12;
/** Le pas de la coupe, en pixels : au plus un pixel de pente pour quatre d'avancée, un ticket gondolé et pas plus. */
const PAS = 4;
/** L'encre commence sous ce gris : le grain du papier nettoyé et le bruit du JPEG n'en sont pas. */
const PAPIER = 200;
/** Ce que la coupe laisse de blanc entre elle et une lettre quand il y en a, en largeurs. */
const MARGE = 0.004;
/** Ce que coûte un pixel de pente. Elle ne sert qu'à éviter de l'encre : dans un blanc, la coupe reste droite. */
const PENTE = 40;

/**
 * Le chemin de gauche à droite qui traverse le moins d'encre autour de `y` :
 * la hauteur de la coupe à chaque pas.
 */
function coupeEntreLesLignes(img: ImageRvba, y: number): Int32Array {
  const { data, largeur: W, hauteur: H } = img;
  const jeu = Math.round(W * JEU);
  const haut = Math.max(0, y - jeu);
  const N = Math.min(H, y + jeu + 1) - haut;
  const M = Math.ceil(W / PAS);
  const marge = Math.max(1, Math.round(W * MARGE));
  const venu = new Int8Array(M * N);
  let cout = new Float64Array(N);
  for (let m = 0; m < M; m++) {
    const suivant = new Float64Array(N);
    const encres = Float64Array.from({ length: N }, (_, n) => {
      let encre = 0;
      for (let x = m * PAS; x < Math.min(W, (m + 1) * PAS); x++) encre += Math.max(0, PAPIER - data[((haut + n) * W + x) * 4]!);
      return encre;
    });
    for (let n = 0; n < N; n++) {
      // Sur l'encre, ou tout contre : la coupe se tient au milieu du blanc.
      const encre = encres[n]! + ((encres[n - marge] ?? 0) + (encres[n + marge] ?? 0)) / 2;
      let meilleur = cout[n]!;
      for (const d of [-1, 1]) {
        const c = cout[n + d];
        if (c !== undefined && c + PENTE < meilleur) {
          meilleur = c + PENTE;
          venu[m * N + n] = d;
        }
      }
      suivant[n] = meilleur + encre;
    }
    cout = suivant;
  }
  // À encre égale, la coupe la plus proche de sa place : les bandes restent de même taille.
  let n = y - haut;
  for (let k = 0; k < N; k++) {
    const ecart = cout[k]! - cout[n]!;
    if (ecart < 0 || (ecart === 0 && Math.abs(k - (y - haut)) < Math.abs(n - (y - haut)))) n = k;
  }
  const coupe = new Int32Array(M);
  for (let m = M - 1; m >= 0; m--) {
    coupe[m] = haut + n;
    n += venu[m * N + n]!;
  }
  return coupe;
}

/** Les colonnes où se mesure le tracé des lignes. */
const COLONNES = 24;
/** Une colonne qui croise moins de lignes ne dit rien de leur tracé : elle n'a que le liseré de la table, au bord du papier. */
const LIGNES_CROISEES_MIN = 3;
/** Le plus grand écart qu'une ligne prend sur la largeur, de biais ou en creux, et le pas où on le cherche, en largeurs. */
const ECART_MAX = 0.04;
const PAS_ECART = 0.004;

/**
 * La bande aux lignes remises à plat. Les quatre coins se trouvent sur une image
 * réduite (`DETECTION`), un ticket s'arrache de travers, et le papier gondole :
 * une ligne redressée garde un biais et un creux d'une demi-ligne sur un ticket
 * étroit, assez pour que l'IA lise en face d'un article le prix du suivant.
 *
 * Le bon tracé est celui qui range l'encre en lignes bien séparées. **Chaque
 * colonne y compte autant** : sur l'encre seule, les libellés l'emportent, et
 * les mettre à plat fait descendre les prix. À égalité, le tracé le plus droit
 * gagne : le suivant décalerait tout d'une ligne.
 */
function lignesAPlat(img: ImageRvba): ImageRvba {
  const { data, largeur: W, hauteur: H } = img;
  const profils: { t: number; encre: Float64Array }[] = [];
  for (let c = 0; c < COLONNES; c++) {
    const x0 = Math.floor((c * W) / COLONNES);
    const x1 = Math.floor(((c + 1) * W) / COLONNES);
    const encre = new Float64Array(H);
    for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) encre[y]! += Math.max(0, PAPIER - data[(y * W + x) * 4]!);
    const croisees = encre.reduce((n, e, y) => n + (e > 0 && !(encre[y - 1]! > 0) ? 1 : 0), 0);
    if (croisees < LIGNES_CROISEES_MIN) continue;
    const norme = Math.sqrt(encre.reduce((a, e) => a + e * e, 0));
    profils.push({ t: ((c + 0.5) / COLONNES) * 2 - 1, encre: encre.map((e) => e / norme) });
  }
  // De -1 à 1 sur la largeur : le biais fait monter un bord et descendre l'autre, le creux abaisse le milieu.
  const decalage = (t: number, biais: number, creux: number) => Math.round(((biais * t) / 2 + creux * (1 - t * t)) * W);
  let meilleur = { biais: 0, creux: 0, note: 0 };
  const pas = Math.round(ECART_MAX / PAS_ECART);
  for (let b = -pas; b <= pas; b++)
    for (let c = -pas; c <= pas; c++) {
      const biais = b * PAS_ECART;
      const creux = c * PAS_ECART;
      const rangees = new Float64Array(H);
      for (const p of profils) {
        const d = decalage(p.t, biais, creux);
        for (let y = Math.max(0, d); y < Math.min(H, H + d); y++) rangees[y - d]! += p.encre[y]!;
      }
      const note = rangees.reduce((a, r) => a + r * r, 0) * (1 - (Math.abs(b) + Math.abs(c)) / (pas * 20));
      if (note > meilleur.note) meilleur = { biais, creux, note };
    }
  if (meilleur.biais === 0 && meilleur.creux === 0) return img;
  const plate = new Uint8ClampedArray(data.length).fill(255);
  for (let x = 0; x < W; x++) {
    const d = decalage((x / W) * 2 - 1, meilleur.biais, meilleur.creux);
    for (let y = Math.max(0, d); y < Math.min(H, H + d); y++) {
      const de = (y * W + x) * 4;
      plate.set(data.subarray(de, de + 4), ((y - d) * W + x) * 4);
    }
  }
  return { data: plate, largeur: W, hauteur: H };
}

/** Le ticket en bandes, `auPlus` nombreuses, du haut en bas, chaque ligne dans une seule ; lui seul quand il est assez court. */
export function bandesDuTicket(img: ImageRvba, auPlus = Infinity): ImageRvba[] {
  const { data, largeur: W, hauteur: H } = img;
  const n = Math.min(auPlus, Math.ceil(H / (W * HAUTEUR_DE_BANDE)));
  if (n <= 1) return [img];
  const M = Math.ceil(W / PAS);
  // Un bord blanc : une lettre au ras de l'image se lit mal, et la mise à plat y prend sa place.
  const bord = Math.round(W * 0.05);
  const coupes = [
    new Int32Array(M),
    ...Array.from({ length: n - 1 }, (_, i) => coupeEntreLesLignes(img, Math.round((H * (i + 1)) / n))),
    new Int32Array(M).fill(H),
  ];
  return coupes.slice(1).map((bas, i) => {
    const dessus = coupes[i]!;
    const y0 = dessus.reduce((a, b) => Math.min(a, b)) - bord;
    const h = bas.reduce((a, b) => Math.max(a, b)) + bord - y0;
    // Blanche partout, puis ses pixels : ce qui dépasse de la coupe appartient à la voisine.
    const bande = new Uint8ClampedArray(W * h * 4).fill(255);
    for (let x = 0; x < W; x++) {
      const m = Math.floor(x / PAS);
      for (let y = dessus[m]!; y < bas[m]!; y++) {
        const de = (y * W + x) * 4;
        bande.set(data.subarray(de, de + 4), ((y - y0) * W + x) * 4);
      }
    }
    return lignesAPlat({ data: bande, largeur: W, hauteur: h });
  });
}
