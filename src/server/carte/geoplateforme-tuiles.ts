import sharp from "sharp";
import { FONDS_DE_CARTE, TAILLE_D_UNE_TUILE, ZOOM_PAR_DEFAUT, lireLeGps, tuilesAutour, type CarteSignee, type FondDeCarte } from "@/lib/carte-du-point";

/**
 * Une tuile de carte, demandée à la Géoplateforme de l'IGN par Atlas — jamais
 * par le téléphone.
 *
 * **Pourquoi ce détour.** La politique de sécurité des pages n'admet que nos
 * propres images (`next.config.ts`, `img-src 'self'`), et le PDF de la fiche
 * doit pouvoir poser la même carte : les deux passent donc par ici. Même choix
 * que le temps de route (`src/server/itineraire/geoplateforme.ts`) : un service
 * public, sans compte ni clé, et rien d'autre ne part qu'un numéro de tuile.
 */
const BASE_PAR_DEFAUT = "https://data.geopf.fr";

/** Une carte qui tarde ne doit pas retenir l'écran ni le PDF. */
const DELAI_MS = 6_000;

export async function lireUneTuile(
  fond: FondDeCarte,
  z: number,
  x: number,
  y: number,
  base: string = process.env.CARTE_BASE_URL || BASE_PAR_DEFAUT
): Promise<{ octets: Uint8Array; mime: string } | null> {
  const { couche, format } = FONDS_DE_CARTE[fond];
  const url = new URL("/wmts", base);
  url.search = new URLSearchParams({
    SERVICE: "WMTS",
    REQUEST: "GetTile",
    VERSION: "1.0.0",
    STYLE: "normal",
    TILEMATRIXSET: "PM",
    LAYER: couche,
    FORMAT: format,
    TILEMATRIX: String(z),
    TILECOL: String(x),
    TILEROW: String(y),
  }).toString();
  try {
    const reponse = await fetch(url, { signal: AbortSignal.timeout(DELAI_MS) });
    const mime = reponse.headers.get("content-type")?.split(";")[0].trim() ?? "";
    if (!reponse.ok || (mime !== "image/png" && mime !== "image/jpeg")) {
      console.error("[carte] tuile refusée", { fond, z, x, y, statut: reponse.status, mime });
      return null;
    }
    return { octets: new Uint8Array(await reponse.arrayBuffer()), mime };
  } catch (erreur) {
    console.error("[carte] tuile injoignable", { fond, z, x, y, erreur: String(erreur) });
    return null;
  }
}

/**
 * La carte imprimée : UNE image, les tuiles déjà assemblées et rognées à la vue,
 * le point en son centre. Une seule image, parce que c'est elle que la signature
 * garde (`CarteSignee`, migration 0266) : la fiche signée imprime la carte du
 * jour où elle a été signée, plus celle que l'IGN rend ce jour-là (sa règle du
 * 26 décembre 2026, « une fiche qui est signée arrêtée, on ne peut pas modifier
 * les informations », puis « il faut [la] garde[r] au moment de la signature »).
 * `incomplete` : une tuile n'a pas pu être posée, et la feuille le dit.
 */
export type CarteImprimee = { largeur: number; hauteur: number; png: Uint8Array; incomplete: boolean };

const VUE_IMPRIMEE = { largeur: 640, hauteur: 250 };

/**
 * La carte du point pour le PDF, au plan IGN : c'est elle que lisent les
 * secours. `null` sans point lisible, ou quand aucune tuile n'a pu être posée :
 * le PDF le dit plutôt qu'un cadre vide.
 */
export async function carteDuPointImprimee(gps: string): Promise<CarteImprimee | null> {
  const point = lireLeGps(gps);
  if (!point) return null;
  const posees = tuilesAutour(point, ZOOM_PAR_DEFAUT, VUE_IMPRIMEE.largeur, VUE_IMPRIMEE.hauteur);
  const lues = await Promise.all(posees.map(async (p) => ({ gauche: p.gauche, haut: p.haut, octets: (await lireUneTuile("plan", ZOOM_PAR_DEFAUT, p.x, p.y))?.octets ?? null })));
  return composerLaCarte(VUE_IMPRIMEE, lues);
}

/**
 * Les tuiles assemblées en une image de la taille de la vue. Une tuile absente
 * (l'IGN n'a pas répondu) ou illisible laisse un trou, et la carte se dit
 * incomplète : les deux étaient autrefois distinguées, la première muette.
 * Exportée pour la suite, qui pose des tuiles fabriquées sans réseau.
 */
export async function composerLaCarte(
  vue: { largeur: number; hauteur: number },
  tuiles: { gauche: number; haut: number; octets: Uint8Array | null }[]
): Promise<CarteImprimee | null> {
  const lisibles = (
    await Promise.all(
      tuiles.map(async (t) => {
        if (!t.octets) return null;
        try {
          return { gauche: t.gauche, haut: t.haut, png: await sharp(t.octets).png().toBuffer() };
        } catch (erreur) {
          console.error("[carte] tuile illisible", { gauche: t.gauche, haut: t.haut, erreur: String(erreur) });
          return null;
        }
      })
    )
  ).filter((t) => t !== null);
  if (!lisibles.length) return null;
  // Une tuile déborde de la vue d'un côté ou de l'autre : la toile les prend
  // toutes, puis la vue s'y découpe. `sharp` refuse une image posée hors de sa toile.
  const gauche = Math.min(0, ...lisibles.map((t) => t.gauche));
  const haut = Math.min(0, ...lisibles.map((t) => t.haut));
  const largeur = Math.max(vue.largeur, ...lisibles.map((t) => t.gauche + TAILLE_D_UNE_TUILE)) - gauche;
  const hauteur = Math.max(vue.hauteur, ...lisibles.map((t) => t.haut + TAILLE_D_UNE_TUILE)) - haut;
  const toile = await sharp({ create: { width: largeur, height: hauteur, channels: 3, background: "#ffffff" } })
    .composite(lisibles.map((t) => ({ input: t.png, left: t.gauche - gauche, top: t.haut - haut })))
    .png()
    .toBuffer();
  const png = await sharp(toile).extract({ left: -gauche, top: -haut, width: vue.largeur, height: vue.hauteur }).png().toBuffer();
  return { largeur: vue.largeur, hauteur: vue.hauteur, png: new Uint8Array(png), incomplete: lisibles.length < tuiles.length };
}

/** La carte telle que la base la garde : l'image en base64, datée de la signature. */
export function versLaCarteGardee(carte: CarteImprimee, arreteLe: Date): CarteSignee {
  return { arreteLe: arreteLe.toISOString(), image: { base64: Buffer.from(carte.png).toString("base64"), largeur: carte.largeur, hauteur: carte.hauteur } };
}

/** Une carte gardée est entière : seule une carte entière se garde (`laCarteDeLaFicheSignee`). */
export function depuisLaCarteGardee(gardee: CarteSignee): CarteImprimee {
  const i = gardee.image;
  return { largeur: i.largeur, hauteur: i.hauteur, png: new Uint8Array(Buffer.from(i.base64, "base64")), incomplete: false };
}
