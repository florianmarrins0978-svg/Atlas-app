// Les jours travaillés d'un salarié, sur un mois.
//
// **Sa demande du 5 novembre 2026** : *« pour le bilan comptable, même pour
// faire les payes, ils sont obligés de donner à chaque fois le nombre de jours
// travaillés par salarié »*, compté sur les absences notées, et *« le compteur
// ne doit pas être bloqué »* : 18 calculés, 15 vrais, il le change. Sa planche
// `appli/soignee/jours-travailles.html`, la A choisie : quand le chiffre bouge,
// un appui dit pourquoi.
//
// **LE CALCUL, et chacun de ses termes se lit à l'écran :**
//   les jours ouvrés du mois, du lundi au vendredi (comme le planning) ;
//   moins les fériés (`src/lib/jours-feries.ts`) ;
//   moins les absences notées, une demi-journée pour une demie, SAUF celles
//     qui comptent travaillées (déplacement, formation :
//     `src/lib/nature-absence.ts`) ;
//   plus les fériés où le planning le met sur un chantier (sa règle du
//     6 novembre 2026 : un férié peut se travailler, et il se compte alors).
// Une absence notée « week-ends compris » ne retire que ses jours ouvrés.
//
// **LE COMPTE NE COUVRE QUE CE QUE CAUSE A VU : de l'inscription de
// l'entreprise à aujourd'hui** (sa capture du 7 décembre 2026, puis sa réponse
// du 8). La planche A du 5 novembre comptait les jours restants travaillés, et
// le PDF seul le disait : Jean et Pierre, jamais mis au planning, affichaient
// 22 jours le 7 décembre, dont dix-sept à venir. *« Si j'envoie ça à mon
// comptable, c'est pas bon. »* Et avant l'inscription, rien à compter : *« il a
// déjà envoyé novembre à son comptable via une autre plateforme »*. Le compte,
// ses absences, ses fériés travaillés et ses zones suivent la même période
// (`dansLaPeriode`).
//
// **La correction ne défait pas le calcul** : les deux restent, et l'écran les
// montre ensemble. Une absence notée APRÈS une correction change le calcul,
// pas le chiffre saisi : il voit l'écart et décide.

import type { JourIso } from "@/lib/disponibilites";
import { libelleAbsence, momentDuJour, type AbsenceEquipe } from "@/lib/absences-equipe";
import { nomDuFerie } from "@/lib/jours-feries";
import { compteTravaille, type NatureAbsence } from "@/lib/nature-absence";

/** « 2026-11 ». */
export type MoisIso = string;

export function moisValide(mois: unknown): mois is MoisIso {
  if (typeof mois !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mois)) return false;
  const annee = Number(mois.slice(0, 4));
  return annee >= 2000 && annee <= 2100;
}

export function moisDuJour(jour: JourIso): MoisIso {
  return jour.slice(0, 7);
}

/** Le mois d'avant ou d'après. */
export function moisVoisin(mois: MoisIso, pas: number): MoisIso {
  const d = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)) - 1 + pas, 1, 12));
  return d.toISOString().slice(0, 7);
}

/** Le premier et le dernier jour du mois. */
export function bornesDuMois(mois: MoisIso): { debut: JourIso; fin: JourIso } {
  const annee = Number(mois.slice(0, 4));
  const m = Number(mois.slice(5, 7));
  const fin = new Date(Date.UTC(annee, m, 0, 12)).toISOString().slice(0, 10);
  return { debut: `${mois}-01`, fin };
}

const MOIS_LONGS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

/** « novembre 2026 ». */
export function nomDuMois(mois: MoisIso): string {
  return `${MOIS_LONGS[Number(mois.slice(5, 7)) - 1]} ${mois.slice(0, 4)}`;
}

function joursDuMois(mois: MoisIso): JourIso[] {
  const { debut, fin } = bornesDuMois(mois);
  const jours: JourIso[] = [];
  for (let d = new Date(`${debut}T12:00:00Z`); d.toISOString().slice(0, 10) <= fin; d.setUTCDate(d.getUTCDate() + 1)) {
    jours.push(d.toISOString().slice(0, 10));
  }
  return jours;
}

function estWeekEnd(jour: JourIso): boolean {
  const j = new Date(`${jour}T12:00:00Z`).getUTCDay();
  return j === 0 || j === 6;
}

/**
 * Les jours ouvrés du mois, et les fériés qu'il a fallu retirer (ceux qui
 * tombent en semaine : un 1er novembre un dimanche ne retire rien).
 */
export function joursOuvresDuMois(mois: MoisIso, alsaceMoselle = false): { ouvres: JourIso[]; feries: { jour: JourIso; nom: string }[] } {
  const ouvres: JourIso[] = [];
  const feries: { jour: JourIso; nom: string }[] = [];
  for (const jour of joursDuMois(mois)) {
    if (estWeekEnd(jour)) continue;
    const nom = nomDuFerie(jour, alsaceMoselle);
    if (nom) feries.push({ jour, nom });
    else ouvres.push(jour);
  }
  return { ouvres, feries };
}

/** Ce qu'une absence retire d'un jour ouvré : 0, une demie ou la journée. */
function partDuJour(absence: AbsenceEquipe, jour: JourIso): number {
  const m = momentDuJour(absence, jour);
  return m === null ? 0 : m === "journee" ? 1 : 0.5;
}

export type AbsenceDuMois = {
  /** « du 23 au 24 novembre », « le 12 novembre au matin ». */
  dit: string;
  /** Les jours ouvrés qu'elle couvre, une demie comptant pour 0,5. */
  jours: number;
  nature: NatureAbsence | null;
  /** Déplacement ou formation : couverte, mais comptée travaillée. */
  travaillee: boolean;
};

export type CompteDuMois = {
  /** Les jours ouvrés comptés, fériés retirés : le mois entier, ou jusqu'à aujourd'hui. */
  ouvres: number;
  /** Le compte que l'appli fait seule. */
  calcul: number;
  absences: AbsenceDuMois[];
  /** Les jours d'absence dont personne n'a dit pourquoi. */
  sansNature: number;
  /** Les fériés où le planning le met sur un chantier, comptés travaillés. */
  feriesTravailles: { jour: JourIso; nom: string; part: number }[];
  /**
   * Les jours ouvrés où il a travaillé au moins une demi-journée : ce que
   * comptent les zones de déplacement (une demi-journée de chantier vaut un
   * jour dans sa zone).
   */
  joursDeTravail: JourIso[];
};

/**
 * Les bornes de ce que Cause a vu : `du`, le jour de l'inscription quand il
 * tombe dans le mois ou après ; `au`, aujourd'hui quand le mois n'est pas fini.
 * `null` ou absent : pas de borne de ce côté.
 */
export type Periode = { du?: JourIso | null; au?: JourIso | null };

/** Ce jour se compte-t-il ? Une seule règle pour le compte, l'écran et le PDF. */
export function dansLaPeriode(jour: JourIso, periode: Periode): boolean {
  return (!periode.du || jour >= periode.du) && (!periode.au || jour <= periode.au);
}

/**
 * Le compte d'un mois pour UN salarié, à partir de SES absences.
 *
 * **Deux absences qui se chevauchent ne retirent pas deux fois le même jour** :
 * un jour ne peut pas être retiré de plus d'une journée.
 */
export function compteDuMois(
  mois: MoisIso,
  absences: readonly AbsenceEquipe[],
  alsaceMoselle = false,
  /** Ce que le planning lui donne à faire, par jour (`partsAuPlanning`) : seuls les fériés sont lus. */
  auPlanning: ReadonlyMap<JourIso, number> = new Map(),
  /** Ce que Cause a vu de ce mois : de l'inscription à aujourd'hui. Vide : le mois entier. */
  periode: Periode = {}
): CompteDuMois {
  const duMois = joursOuvresDuMois(mois, alsaceMoselle);
  const ouvres = duMois.ouvres.filter((j) => dansLaPeriode(j, periode));
  const feries = duMois.feries.filter((f) => dansLaPeriode(f.jour, periode));
  const { debut, fin } = bornesDuMois(mois);
  let retire = 0;
  let sansNature = 0;
  const joursDeTravail: JourIso[] = [];
  for (const jour of ouvres) {
    let absentCeJour = 0;
    let sansNatureCeJour = 0;
    for (const a of absences) {
      const part = partDuJour(a, jour);
      if (part === 0 || compteTravaille(a.nature ?? null)) continue;
      absentCeJour += part;
      if (!a.nature) sansNatureCeJour += part;
    }
    const partRetiree = Math.min(1, absentCeJour);
    retire += partRetiree;
    sansNature += Math.min(partRetiree, sansNatureCeJour);
    if (partRetiree < 1) joursDeTravail.push(jour);
  }

  const lues: AbsenceDuMois[] = absences
    .filter((a) => a.premierJour <= fin && a.dernierJour >= debut)
    .map((a) => {
      const de = a.premierJour < debut ? debut : a.premierJour;
      const a2 = a.dernierJour > fin ? fin : a.dernierJour;
      const jours = ouvres.reduce((t, j) => t + partDuJour(a, j), 0);
      const seul = de === a2 ? momentDuJour(a, de) : "journee";
      const dit =
        de === a2
          ? `${libelleAbsence(de, de)}${seul === "matin" ? " au matin" : seul === "apres_midi" ? " l’après-midi" : ""}`
          : libelleAbsence(de, a2);
      return { de, dit, jours, nature: a.nature ?? null, travaillee: compteTravaille(a.nature ?? null) };
    })
    .filter((a) => a.jours > 0)
    // Dans l'ordre du mois : c'est l'ordre dans lequel il se souvient.
    .sort((x, y) => x.de.localeCompare(y.de))
    .map((x) => ({ dit: x.dit, jours: x.jours, nature: x.nature, travaillee: x.travaillee }));

  // Un férié au planning : une demie par demi-journée de chantier, la journée
  // au plus. Il entre aussi dans les jours de travail, pour sa zone.
  const feriesTravailles = feries
    .map((f) => ({ ...f, part: Math.min(1, auPlanning.get(f.jour) ?? 0) }))
    .filter((f) => f.part > 0);
  const enPlus = feriesTravailles.reduce((t, f) => t + f.part, 0);
  const tousLesJours = [...joursDeTravail, ...feriesTravailles.map((f) => f.jour)].sort();

  return {
    ouvres: ouvres.length,
    calcul: ouvres.length - retire + enPlus,
    absences: lues,
    sansNature,
    feriesTravailles,
    joursDeTravail: tousLesJours,
  };
}

// ─── LA CORRECTION À LA MAIN ────────────────────────────────────────────────

/** Ce qui se dit quand le chiffre BAISSE, puis quand il MONTE (sa planche, la A). */
export const MOTIFS_EN_MOINS = ["conge", "maladie", "sans_solde", "autre"] as const;
export const MOTIFS_EN_PLUS = ["samedi", "ferie", "autre_plus"] as const;
export type MotifCorrection = (typeof MOTIFS_EN_MOINS)[number] | (typeof MOTIFS_EN_PLUS)[number];

export const LIBELLE_MOTIF_CORRECTION: Record<MotifCorrection, string> = {
  conge: "Congé",
  maladie: "Maladie",
  sans_solde: "Sans solde",
  autre: "Autre",
  samedi: "Samedi travaillé",
  ferie: "Férié travaillé",
  autre_plus: "Autre",
};

/** Un motif relu : il doit exister ET aller dans le sens de l'écart. */
export function motifCorrectionLu(valeur: unknown, ecart: number): MotifCorrection | null {
  if (typeof valeur !== "string" || ecart === 0) return null;
  const liste: readonly string[] = ecart < 0 ? MOTIFS_EN_MOINS : MOTIFS_EN_PLUS;
  return liste.includes(valeur) ? (valeur as MotifCorrection) : null;
}

/** Le plafond d'un mois : trente et un jours, samedis et dimanches compris. */
export const JOURS_MAX_DU_MOIS = 31;

/**
 * Un nombre de jours saisi, relu : « 19,5 » comme « 19.5 », par demi-journée,
 * entre 0 et 31. Autre chose ne vaut rien, plutôt que de s'arrondir en silence.
 */
export function joursSaisisLus(valeur: unknown): number | null {
  const n = typeof valeur === "number" ? valeur : typeof valeur === "string" ? Number(valeur.replace(",", ".").trim()) : NaN;
  if (typeof valeur === "string" && valeur.trim() === "") return null;
  if (!Number.isFinite(n) || n < 0 || n > JOURS_MAX_DU_MOIS) return null;
  return Number.isInteger(n * 2) ? n : null;
}

/** « 19,5 » : la virgule française, sans zéro inutile. */
export function nombreDeJours(n: number): string {
  return String(n).replace(".", ",");
}

/** « 1,5 jour », « 2 jours » : le pluriel français commence à deux. */
export function enJours(n: number): string {
  return `${nombreDeJours(n)} ${Math.abs(n) < 2 ? "jour" : "jours"}`;
}

// ─── CE QUI SE LIT, À L'ÉCRAN ET SUR LE PDF ─────────────────────────────────
//
// Une seule rédaction pour les deux : le comptable doit lire ce que le patron a
// vu sous le nom de son salarié.

const LIBELLE_NATURE_EN_TETE: Record<NatureAbsence, string> = {
  conge: "Congé",
  maladie: "Maladie",
  sans_solde: "Sans solde",
  deplacement: "Déplacement",
  formation: "Formation",
  autre: "Absent",
  ecole: "École",
};

/** « Congé du 23 au 24 novembre », « Absent le 12 novembre au matin ». */
export function phraseDeLAbsence(a: AbsenceDuMois): string {
  const tete = a.nature ? LIBELLE_NATURE_EN_TETE[a.nature] : "Absent";
  return `${tete} ${a.dit}${a.travaillee ? ", compté travaillé" : ""}`;
}

/** « Férié travaillé le 11 novembre », « …, une demi-journée ». */
export function phraseDuFerieTravaille(f: { jour: JourIso; part: number }): string {
  return `Férié travaillé ${libelleAbsence(f.jour, f.jour)}${f.part < 1 ? ", une demi-journée" : ""}`;
}

/** Le chiffre du mois : celui saisi, sinon le calcul. */
export function valeurDuMois(compte: CompteDuMois, saisi: number | null): number {
  return saisi ?? compte.calcul;
}

/**
 * La correction, dite : « Maladie, 3 jours », « Samedi travaillé, 1 jour de
 * plus » ; `null` sans écart. Sans motif, `sansMotif` le dit, et l'écran
 * comme le PDF le montrent en couleur.
 */
export function phraseDeLaCorrection(
  compte: CompteDuMois,
  saisi: number | null,
  motif: MotifCorrection | null
): { texte: string; sansMotif: boolean } | null {
  const ecart = valeurDuMois(compte, saisi) - compte.calcul;
  if (ecart === 0) return null;
  if (motif) return { texte: `${LIBELLE_MOTIF_CORRECTION[motif]}, ${enJours(Math.abs(ecart))}${ecart > 0 ? " de plus" : ""}`, sansMotif: false };
  return { texte: `${enJours(Math.abs(ecart))} de ${ecart < 0 ? "moins" : "plus"} que le calcul, sans motif`, sansMotif: true };
}

const quantieme = (j: number) => (j === 1 ? "1ᵉʳ" : String(j));

/** « 3 décembre », « 1ᵉʳ décembre ». */
function leJour(jour: JourIso): string {
  return `${quantieme(Number(jour.slice(8, 10)))} ${MOIS_LONGS[Number(jour.slice(5, 7)) - 1]}`;
}

/** « Cause compte depuis le 3 décembre. » : avant l'inscription, rien n'est compté. */
export function phraseDeLInscription(du: JourIso): string {
  return `Cause compte depuis le ${leJour(du)}.`;
}

/**
 * « 22 jours ouvrés, le 25 est férié. » ; coupé, la période dite :
 * « Au 7 décembre, 5 jours ouvrés sur 22, le 25 est férié. », « Du 3 au
 * 8 décembre, 4 jours ouvrés sur 22… ». Sans elle, « 22 jours ouvrés » à côté
 * de « 5 jours » se lirait dix-sept jours d'absence.
 */
export function resumeDuMois(
  mois: MoisIso,
  ouvres: number,
  feries: readonly { jour: JourIso }[],
  /** La période comptée et ses jours ouvrés. `null` : le mois entier. */
  compte: (Periode & { ouvres: number }) | null
): string {
  const { fin } = bornesDuMois(mois);
  if (compte?.du && compte.du > fin) return phraseDeLInscription(compte.du);
  const jours = feries.map((f) => Number(f.jour.slice(8, 10)));
  const ferie =
    jours.length === 0
      ? ""
      : jours.length === 1
        ? `, le ${quantieme(jours[0])} est férié`
        : `, ${jours.slice(0, -1).map(quantieme).join(", ")} et ${jours[jours.length - 1]} fériés`;
  if (!compte || (!compte.du && !compte.au)) return `${ouvres} jours ouvrés${ferie}.`;
  const dernier = leJour(compte.au ?? fin);
  const periode = compte.du ? `Du ${quantieme(Number(compte.du.slice(8, 10)))} au ${dernier}` : `Au ${dernier}`;
  const comptes = `${nombreDeJours(compte.ouvres)} ${compte.ouvres < 2 ? "jour ouvré" : "jours ouvrés"}`;
  return `${periode}, ${comptes} sur ${ouvres}${ferie}.`;
}
