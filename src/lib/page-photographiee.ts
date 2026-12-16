import { homographie, type Coins, type ImageRvba, type Point, type TicketTrouve } from "./redresser-ticket";

/**
 * LA PAGE D'UN DEVIS PHOTOGRAPHIÉ, REMISE DROITE ET BLANCHIE, avant que l'IA
 * la lise et que le logo s'y découpe. Sa planche du 16 décembre 2026
 * (`appli/soignee/photo-reprend-le-logo.html`), éprouvée sur le banc du même
 * jour (`docs/essais-photo-reprend-le-logo.md`, étapes 3 et 4).
 *
 * **Le papier se trouve comme celui d'un ticket** (`trouverLeTicket`), et
 * c'est mesuré, pas supposé : sur les treize photos du banc, il pose les
 * quatre coins à moins de 0,7 % près, mieux que la règle écrite pour le banc
 * (« tout ensemble » : 0,6 % contre 10,6 %). Une seconde façon de trouver une
 * feuille serait une seconde réponse à la même question (`CLAUDE.md` §3).
 *
 * **Ce qu'un devis ajoute au ticket : il remplit la photo.** Un ticket est
 * étroit, et le chercheur en accepte un qui couvre 4 % de l'image. Une capture
 * d'écran de devis, elle, n'a pas de fond autour : le chercheur y prend un
 * cadre de l'en-tête pour le papier (la page « SumUp » du banc, un bandeau de
 * 6 %). Recadrée là, la page entière serait perdue. Sous le quart de la photo,
 * ce n'est donc pas la feuille, et la photo est la page (la règle du banc).
 *
 * **Règle pure, sur des pixels** : l'écran la nourrit
 * (`src/components/atlas/photo-du-devis.ts`), `test-logo-de-la-photo.ts`
 * l'éprouve sur des images fabriquées.
 */

/** Le grand côté de la page gardée : celle du banc, et ce que l'IA regarde au plus (environ 1 600 pixels). */
export const PAGE_COTE_MAX = 1600;

/** Sous cette part de la photo, ce qui ressemble au papier n'est pas la feuille du devis. */
export const PART_MIN_DE_LA_FEUILLE = 0.25;

const aire = (q: readonly Point[]) =>
  Math.abs(q.reduce((s, p, n) => s + p[0] * q[(n + 1) % q.length]![1] - q[(n + 1) % q.length]![0] * p[1], 0)) / 2;

/** Le bord du papier rogné de chaque côté, en part de la feuille. */
const BORD_ROGNE = 0.01;

/**
 * Les coins de la feuille à remettre droite, ou `null` : la photo est déjà la
 * page (un scan, une capture), ou le papier ne se trouve pas avec assurance.
 *
 * **Rapprochés d'un centième vers le milieu.** Le chercheur des tickets prend
 * parfois deux ou trois pixels de table avec la feuille ; un ticket n'en
 * souffre pas, mais la découpe du logo y voit une ligne d'encre le long du
 * bord, la colle au logo, et le refuse (mesuré sur le banc : trois photos sur
 * treize perdaient leur logo ainsi). Les marges d'un devis font bien plus d'un
 * centième : rien de ce qu'il imprime n'est rogné.
 */
export function feuilleARedresser(trouve: TicketTrouve | null, largeur: number, hauteur: number): Coins | null {
  if (!trouve?.sur) return null;
  if (aire(trouve.coins) < PART_MIN_DE_LA_FEUILLE * largeur * hauteur) return null;
  const mx = trouve.coins.reduce((s, p) => s + p[0], 0) / 4;
  const my = trouve.coins.reduce((s, p) => s + p[1], 0) / 4;
  const k = 1 - 2 * BORD_ROGNE;
  return trouve.coins.map(([x, y]): Point => [mx + (x - mx) * k, my + (y - my) * k]) as Coins;
}

/**
 * La feuille remise droite, EN COULEUR : ses quatre coins deviennent ceux d'un
 * rectangle, à la moyenne de ses côtés opposés (le banc), `coteMax` au plus.
 * Le ticket, lui, sort en gris comme un scan ; l'allure d'un devis, c'est sa
 * couleur.
 */
export function pageRedressee(img: ImageRvba, coins: Coins, coteMax = PAGE_COTE_MAX): ImageRvba {
  const { data: px, largeur: W0, hauteur: H0 } = img;
  const d = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const larg = (d(coins[0], coins[1]) + d(coins[3], coins[2])) / 2;
  const haut = (d(coins[0], coins[3]) + d(coins[1], coins[2])) / 2;
  const e = Math.min(1, coteMax / Math.max(larg, haut));
  const W = Math.max(8, Math.trunc(larg * e));
  const H = Math.max(8, Math.trunc(haut * e));
  const h = homographie(
    [
      [0, 0],
      [W, 0],
      [W, H],
      [0, H],
    ],
    coins
  );
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // Au centre du pixel, et lu entre les centres de ceux de la photo.
      const cx = x + 0.5;
      const cy = y + 0.5;
      const z = h[6]! * cx + h[7]! * cy + 1;
      const u = (h[0]! * cx + h[1]! * cy + h[2]!) / z - 0.5;
      const v = (h[3]! * cx + h[4]! * cy + h[5]!) / z - 0.5;
      const x0 = Math.max(0, Math.min(W0 - 2, Math.floor(u)));
      const y0 = Math.max(0, Math.min(H0 - 2, Math.floor(v)));
      const fx = Math.min(1, Math.max(0, u - x0));
      const fy = Math.min(1, Math.max(0, v - y0));
      const a = (y0 * W0 + x0) * 4;
      const b = a + 4;
      const c = a + W0 * 4;
      const dd = c + 4;
      const s = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) {
        data[s + k] = (px[a + k]! * (1 - fx) + px[b + k]! * fx) * (1 - fy) + (px[c + k]! * (1 - fx) + px[dd + k]! * fx) * fy;
      }
      data[s + 3] = 255;
    }
  }
  return { data, largeur: W, hauteur: H };
}

/**
 * Un papier BLANC pris sous une lampe tire au beige, et l'encre avec lui. Une
 * page VRAIMENT colorée (rose, bleue) garde sa couleur : sa saturation la
 * distingue d'un blanc mal éclairé. La même règle pour la page entière et pour
 * le papier autour du logo (`decouperLeLogo`).
 */
export function blancMalEclaire(papier: readonly [number, number, number]): boolean {
  const haut = Math.max(...papier);
  const bas = Math.min(...papier);
  return (haut - bas) / Math.max(haut, 1) < 0.2 && bas > 120;
}

/**
 * La page dont on rend le blanc au papier, quand elle vient d'une photo. Le
 * papier se mesure sur le clair de la page (au dessus du 60ᵉ centile de la
 * clarté), à la médiane de chaque couleur. Sinon, la page telle quelle.
 *
 * C'est aussi ce qui évite un fond « crème » lu sur un papier blanc, et posé
 * sur ses devis sans qu'il l'ait choisi (`docs/essais-photo-reprend-le-logo.md`, §5).
 */
export function pageBlanchie(page: ImageRvba): ImageRvba {
  const { data, largeur, hauteur } = page;
  const n = largeur * hauteur;
  const clarte = new Uint8Array(n);
  const parClarte = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const l = Math.trunc(0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!);
    clarte[i] = l;
    parClarte[l]!++;
  }
  let seuil = 0;
  for (let cumul = 0; seuil < 256; seuil++) {
    cumul += parClarte[seuil]!;
    if (cumul >= 0.6 * n) break;
  }
  const parCouleur = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  let clairs = 0;
  for (let i = 0; i < n; i++) {
    if (clarte[i]! < seuil) continue;
    clairs++;
    for (let k = 0; k < 3; k++) parCouleur[k]![data[i * 4 + k]!]!++;
  }
  const mediane = (h: Uint32Array) => {
    let cumul = 0;
    for (let v = 0; v < 256; v++) {
      cumul += h[v]!;
      if (cumul * 2 >= clairs) return v;
    }
    return 255;
  };
  const papier: [number, number, number] = [mediane(parCouleur[0]!), mediane(parCouleur[1]!), mediane(parCouleur[2]!)];
  if (!blancMalEclaire(papier)) return page;
  const sortie = new Uint8ClampedArray(data.length);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) sortie[i * 4 + k] = Math.min(255, Math.floor((data[i * 4 + k]! * 255) / papier[k]!));
    sortie[i * 4 + 3] = 255;
  }
  return { data: sortie, largeur, hauteur };
}
