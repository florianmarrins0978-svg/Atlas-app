import { lireLesCotesLues, type CotesLues } from "./lu-sur-la-photo";
import { CATALOGUE } from "./catalogue.js";
import type { Depart, Montage } from "./robinet";
import { regardsTiennentDebout, type Regards } from "./regards";

/**
 * CE QUE LA DISCUSSION A LE DROIT DE CHANGER — et rien d'autre.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * **Sa demande du 21 août 2026 :** *« j'ai besoin que si l'utilisateur a besoin
 * de te demander de faire une modification, qu'il puisse le faire — une petite
 * interface pour qu'il puisse discuter avec toi »*. Avec deux bornes qu'il a
 * posées lui-même, et qui commandent tout ce fichier :
 *
 *   · *« La discussion ne doit JAMAIS créer un plan avec des réseaux. Elle peut
 *     seulement modifier ou recréer si un croquis avec tous les bons éléments
 *     aux bons endroits a été fourni. »*
 *   · *« Il ne faut pas mettre les phrases pré-écrites, mais il faut un endroit
 *     où on puisse discuter avec toi. »*
 *
 * ─────────────────────────────────────────────────────────────────────────
 * **ATLAS NE DESSINE PAS LE PLAN. IL POSE UN PARAMÈTRE.**
 *
 * C'est la phrase de la maquette qu'il a validée, et c'est l'architecture
 * entière : ce qui sort de la discussion n'est jamais un tracé, jamais un
 * chiffre, jamais une liste de pièces — c'est **une consigne** prise dans la
 * liste ci-dessous. Le calcul refait ensuite le plan comme il l'aurait fait
 * d'un croquis.
 *
 * **Pourquoi cette borne est vitale.** Un plan retouché à la main ne se
 * recalcule plus : la fois d'après, le tracé, les métrés et les pièces ne
 * viennent plus de la même source, et deux d'entre eux finissent par se
 * contredire (`CLAUDE.md` §3). En passant par les paramètres, tout ce qui
 * s'affiche reste issu du même calcul — y compris ce que la modification
 * casse ailleurs, qu'on peut alors DIRE.
 *
 * **Et rien n'est inventé** (`CLAUDE.md` §4) : une marque, un corps ou une buse
 * qui ne sont pas au catalogue sont REFUSÉS, pas rapprochés du plus proche. Un
 * modèle qui répond « passez en 5006 » ne doit pas faire commander une
 * référence qui n'existe pas.
 */

/** Une modification que la discussion peut poser sur le calcul. */
export type Consigne =
  | { quoi: "marque"; valeur: string }
  | { quoi: "corps"; valeur: string }
  | { quoi: "materiel"; zone: number; valeur: "turbine" | "tuyere" | "auto" }
  | { quoi: "buse"; zone: number; valeur: string }
  | { quoi: "sonde"; valeur: boolean };

/** Une zone du plan, telle que les paramètres la portent. */
export type ZoneParametre = {
  id: number;
  type: string;
  nom?: string;
  L?: number;
  l?: number;
  ml?: number;
  x?: number;
  y?: number;
  /** Imposé par lui dans la discussion : 'turbine', 'tuyere' ou 'auto'. */
  materiel?: string;
  /** La référence de buse qu'il a demandée, ou rien — et le calcul choisit. */
  buse?: string;
  /** Une haie ou un massif : combien de lignes de goutte-à-goutte, choisi par lui sur le dessin. */
  lignes?: number;
  /** Un massif : l'écart entre deux lignes, en mètres, qu'il a tapé ou que ses lignes donnent. Sans lui, 60 cm d'office. */
  ecartLignes?: number;
  /** Un massif : du bord à la première ligne, en mètres. Sans lui, l'écart d'office. */
  ecartBord?: number;
  /** Un massif : ses lignes dans la longueur ou dans la largeur. Sans lui, sur le grand côté. */
  sensLignes?: "longueur" | "largeur";
  /** Un massif en goutte-à-goutte : une seule ligne, ou deux en circuit fermé. Sans réponse, rien n'est compté. */
  sortieGoutte?: "ligne" | "boucle";
  /** Ajoutée à la main et pas encore glissée à sa place : posée sous les autres, et le plan le dit (20 octobre 2026). */
  aPlacer?: boolean;
  /** Ce que l'IA avait lu de cette zone sur la photo (`lu-sur-la-photo.ts`) ; le calcul ne le lit pas. */
  luSurLaPhoto?: CotesLues;
};

/** Tout ce qu'il faut pour refaire le plan, sans la photo. */
export type ParametresPlan = {
  seau: number;
  temps: number;
  pression: number;
  compteur: string;
  regardVersZone: number;
  /** Du piquage à la nourrice, en mètres — calculée sur le croquis ; zéro si elle n'a pas pu l'être. */
  amenee: number;
  zones: ZoneParametre[];
  marque?: string;
  corps?: string;
  sonde?: boolean;
  /** La couronne de tube goutte-à-goutte : 50 m par défaut, 100 m au choix (18 octobre 2026). */
  couronne?: 50 | 100;
  /**
   * L'endroit du regard, en mètres, sur le repère où les zones sont posées.
   *
   * **Il voyage avec les paramètres, mais il NE SE DISCUTE PAS.** Il vient du
   * croquis, et `CLAUDE.md` §4 bis est sans appel : *« c'est l'utilisateur qui
   * placera la nourrice où il veut »*. Aucune consigne ne peut le changer —
   * pour le déplacer, on corrige le croquis et on le renvoie. Il est ici parce
   * que le DESSIN en a besoin à chaque recalcul, pas parce qu'il est réglable.
   */
  nourrice: { x: number; y: number } | null;
  /**
   * L'endroit du piquage, en mètres, sur le même repère que la nourrice — lu
   * sur le croquis comme elle (c'est le troisième élément obligatoire). Au
   * programmateur en nez de robinet, il n'y a pas de nourrice : les réseaux
   * partent de là. `null` quand le croquis ne le situe pas.
   */
  piquage?: { x: number; y: number } | null;
  /**
   * Sur un robinet, ce qu'il a choisi du montage (18 octobre 2026) : le
   * programmateur en nez de robinet ou la nourrice, la double sortie proposée,
   * et le tuyau qui part (`null` : celui que l'outil choisit). Rien de tout
   * cela n'entre dans le calcul ; cela voyage avec les paramètres parce que le
   * DESSIN en dépend (d'où partent les réseaux), comme la nourrice.
   */
  robinet?: { montage: Montage; double: boolean; depart: Depart | null };
  /**
   * Le tuyau qu'il a choisi, sur l'amenée et réseau par réseau (son numéro,
   * à partir de 0). Sans choix : l'amenée prend ce que l'outil propose, les
   * réseaux le Ø25 (sa règle du 20 octobre 2026, « la C »).
   */
  diametres?: { amenee?: 25 | 32; reseaux?: Record<number, 25 | 32> };
  /**
   * Au-delà de six voies, le second regard (sa planche du 29 novembre 2026,
   * `appli/arrosage-deux-regards.html`) : côte à côte ou ailleurs, et la
   * distance entre les deux regards qu'il tape, en mètres (`null` : à mesurer,
   * rien ne se devine). Le tuyau du té au second regard la prend, et sa perte
   * entre dans la pression (`calcul.js`, `amenee`).
   */
  regards?: Regards;
};

export type LectureConsigne =
  | { ok: true; consigne: Consigne }
  | { ok: false; raison: string };

/**
 * Ce que le modèle a rendu, transformé en consigne — ou refusé.
 *
 * **Chaque refus nomme ce qui n'existe pas**, jamais « demande invalide ». Le
 * patron doit pouvoir corriger sans deviner : s'il a dit « 5006 » et que le
 * catalogue n'a pas de 5006, c'est cela qu'il faut lire.
 */
export function lireConsigne(brut: unknown, parametres: ParametresPlan): LectureConsigne {
  if (typeof brut !== "object" || brut === null) {
    return { ok: false, raison: "aucune modification n’a été comprise" };
  }
  const o = brut as Record<string, unknown>;
  const quoi = typeof o.quoi === "string" ? o.quoi : "";

  if (quoi === "sonde") {
    if (typeof o.valeur !== "boolean") return { ok: false, raison: "la sonde de pluie se met ou se retire, rien d’autre" };
    return { ok: true, consigne: { quoi: "sonde", valeur: o.valeur } };
  }

  if (quoi === "marque") {
    const cle = String(o.valeur ?? "").toLowerCase();
    const connue = CATALOGUE.marques.find((m: { cle: string }) => m.cle === cle);
    if (!connue) {
      return {
        ok: false,
        raison: `« ${o.valeur} » n’est pas une marque du catalogue (${CATALOGUE.marques
          .filter((m: { cache?: boolean }) => !m.cache)
          .map((m: { nom: string }) => m.nom)
          .join(", ")})`,
      };
    }
    return { ok: true, consigne: { quoi: "marque", valeur: cle } };
  }

  if (quoi === "corps") {
    const ref = String(o.valeur ?? "");
    const connu = CATALOGUE.corps.find((c: { ref: string }) => c.ref === ref);
    if (!connu) return { ok: false, raison: `le corps « ${ref} » n’est pas au catalogue` };
    return { ok: true, consigne: { quoi: "corps", valeur: ref } };
  }

  const zone = Number(o.zone);
  const laZone = parametres.zones.find((z) => z.id === zone);
  if (quoi === "materiel" || quoi === "buse") {
    if (!laZone) return { ok: false, raison: `aucune zone n’a le numéro ${o.zone} sur ce plan` };
  }

  if (quoi === "materiel") {
    const v = String(o.valeur ?? "");
    if (v !== "turbine" && v !== "tuyere" && v !== "auto") {
      return { ok: false, raison: `« ${v} » n’est ni une turbine, ni une tuyère` };
    }
    return { ok: true, consigne: { quoi: "materiel", zone, valeur: v } };
  }

  if (quoi === "buse") {
    const ref = String(o.valeur ?? "");
    const connue = CATALOGUE.buses.find((b: { ref: string }) => b.ref === ref);
    if (!connue) return { ok: false, raison: `la buse « ${ref} » n’est pas au catalogue` };
    return { ok: true, consigne: { quoi: "buse", zone, valeur: ref } };
  }

  return { ok: false, raison: "aucune modification n’a été comprise" };
}

/**
 * Les paramètres, une consigne posée dessus.
 *
 * **On rend une COPIE.** Les paramètres d'origine voyagent depuis l'écran et
 * repartent vers lui : les modifier sur place ferait diverger ce qu'il voit de
 * ce que le calcul a reçu, et le prochain message partirait d'un état que
 * personne n'a affiché.
 */
export function appliquer(parametres: ParametresPlan, consigne: Consigne): ParametresPlan {
  const zones = parametres.zones.map((z) => ({ ...z }));
  const suivant: ParametresPlan = { ...parametres, zones };

  switch (consigne.quoi) {
    case "marque":
      suivant.marque = consigne.valeur;
      // **Le corps est remis au choix du calcul.** Un corps Rain Bird gardé
      // après un passage chez Hunter ferait commander une référence que le
      // fournisseur n'a pas — et la marque a été changée pour de bon.
      delete suivant.corps;
      zones.forEach((z) => delete z.buse);
      break;
    case "corps":
      suivant.corps = consigne.valeur;
      // Changer de corps change les buses possibles : celles qu'il avait
      // imposées appartiennent à l'ancien, et le calcul doit re-choisir.
      zones.forEach((z) => delete z.buse);
      break;
    case "sonde":
      suivant.sonde = consigne.valeur;
      break;
    case "materiel": {
      const z = zones.find((x) => x.id === consigne.zone);
      if (z) {
        z.materiel = consigne.valeur;
        // Une turbine et une tuyère n'ont pas les mêmes buses.
        delete z.buse;
      }
      break;
    }
    case "buse": {
      const z = zones.find((x) => x.id === consigne.zone);
      if (z) z.buse = consigne.valeur;
      break;
    }
  }
  return suivant;
}

/**
 * LES COTES D'UN PLAN TIENNENT-ELLES DEBOUT ?
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **LE DÉNI DE SERVICE QUE CETTE FONCTION FERME** — audit final, 29 août 2026.
 *
 * `discuterDuPlan` reçoit ses paramètres **du navigateur**, et les passait au
 * calcul sans les regarder — avec un `as never` qui retirait jusqu'au typage.
 * Or `poser()` calcule `nx = ceil(L / ecartMax) + 1`, puis empile `nx × ny`
 * points, puis `couvreTout` échantillonne sur toute la surface.
 *
 * Avec `L = l = 100000` et une portée de cinq mètres, cela fait de l'ordre de
 * **deux cent quarante millions** d'objets poussés dans un tableau, sur le fil
 * de l'événement. Le processus bloque ou tombe — et il emporte les requêtes de
 * toutes les entreprises servies par cette instance, pas seulement celle qui a
 * posté.
 *
 * **La lecture de croquis, elle, plafonnait déjà** (`lire-croquis.ts` : 100 m
 * de côté, 200 ml de linéaire). Ce chemin-ci contournait ce plafond, parce que
 * ses paramètres ne passent pas par la photo. Les mêmes valeurs sont donc
 * reprises ici — **pas réinventées** : deux plafonds différents pour la même
 * grandeur finiraient par diverger, et l'on ne saurait plus lequel fait foi
 * (`CLAUDE.md` §3).
 *
 * **Ce n'est pas une règle métier**, et il ne faut pas la lire comme telle : un
 * jardin de plus de cent mètres de côté existe. C'est une borne de survie, et
 * le refus le dit — on ne prétend pas que la mesure est fausse, on dit qu'on ne
 * la calcule pas ici.
 */
export function cotesDuPlanTiennentDebout(
  parametres: ParametresPlan
): { ok: true } | { ok: false; raison: string } {
  /** Les mêmes plafonds que `lire-croquis.ts`, et pour la même raison. */
  const COTE_MAX_M = 100;
  const LINEAIRE_MAX_ML = 200;
  /** Au-delà, ce n'est plus un jardin : c'est une saisie qui a dérapé. */
  const ZONES_MAX = 40;
  /** Le plafond du calcul (`calcul.js`, massif) : 100 m de large à 40 cm. */
  const LIGNES_MAX = 250;
  /** Un écart de lignes, en mètres : ni moins de 5 cm, ni plus de 5 m. */
  const ECART_MAX_M = 5;

  if (!Array.isArray(parametres?.zones)) {
    return { ok: false, raison: "Ce plan n'est pas lisible." };
  }
  if (parametres.zones.length > ZONES_MAX) {
    return { ok: false, raison: `Ce plan porte plus de ${ZONES_MAX} zones : il ne peut pas être recalculé.` };
  }

  for (const z of parametres.zones) {
    const nom = z?.nom || z?.type || "une zone";
    // **`Number.isFinite` avant la comparaison.** `NaN > 100` est faux : sans
    // cette ligne, une cote non numérique franchissait la borne en silence et
    // repartait vers le calcul — le contrôle aurait été vert sur le cas qu'il
    // existe pour attraper.
    for (const [valeur, plafond, quoi] of [
      [z?.L, COTE_MAX_M, "La longueur"],
      [z?.l, COTE_MAX_M, "La largeur"],
      [z?.ml, LINEAIRE_MAX_ML, "Le métrage"],
      [z?.lignes, LIGNES_MAX, "Le nombre de lignes"],
      [z?.ecartLignes, ECART_MAX_M, "L'écart des lignes"],
      [z?.ecartBord, ECART_MAX_M, "L'écart du bord"],
    ] as const) {
      if (valeur === undefined || valeur === null) continue;
      if (!Number.isFinite(valeur) || valeur < 0 || valeur > plafond) {
        return {
          ok: false,
          raison: `${quoi} de « ${nom} » sort de ce que cet outil sait calculer (${plafond} maximum).`,
        };
      }
    }
  }
  for (const z of parametres.zones) {
    if (z?.sensLignes !== undefined && z.sensLignes !== "longueur" && z.sensLignes !== "largeur") {
      return { ok: false, raison: `Le sens des lignes de « ${z?.nom || z?.type || "une zone"} » n’est pas lisible.` };
    }
    // Elles partent dans la saisie d'un dossier et se relisent à l'écran : relues comme le reste.
    if (lireLesCotesLues(z?.luSurLaPhoto, COTE_MAX_M) === "faux") {
      return { ok: false, raison: `Ce que la photo disait de « ${z?.nom || z?.type || "une zone"} » n’est pas lisible.` };
    }
  }
  // **Le tuyau choisi n'est que 25 ou 32**, et il vise un réseau qui peut
  // exister : le reste viendrait d'un navigateur qui ne joue pas le jeu.
  const d = parametres.diametres;
  if (d !== undefined) {
    const diametre = (x: unknown) => x === 25 || x === 32;
    const reseaux = d?.reseaux ?? {};
    if (typeof d !== "object" || d === null || (d.amenee !== undefined && !diametre(d.amenee)) || typeof reseaux !== "object" || reseaux === null) {
      return { ok: false, raison: "Le tuyau choisi n’est ni du Ø25, ni du Ø32." };
    }
    for (const [cle, valeur] of Object.entries(reseaux)) {
      const n = Number(cle);
      if (!Number.isInteger(n) || n < 0 || n >= ZONES_MAX * 4 || !diametre(valeur)) {
        return { ok: false, raison: "Le tuyau choisi n’est ni du Ø25, ni du Ø32." };
      }
    }
  }
  // **La distance entre les deux regards** (sa planche du 29 novembre 2026) :
  // elle entre dans la pression ; relue avec la même borne que l'écran.
  if (parametres.regards !== undefined && !regardsTiennentDebout(parametres.regards)) {
    return { ok: false, raison: "La distance entre les deux regards n’est pas lisible." };
  }
  return { ok: true };
}
