// Les jours d'école d'un apprenti : les règles, sans base ni écran.
//
// Sa planche du 9 décembre 2026, choisie et codée le même soir
// (`appli/soignee/apprentie-ecole.html`) : *« J'ai une apprentie, il faudrait
// pouvoir dans les équipes cocher apprentie quand c'en est un et rentrer ses
// dates pour que sur le planning elle s'affiche d'une certaine couleur comme
// les jours fériés. »*
//
// **Ses jours d'école sont des absences de nature `ecole`** (migration 0224) :
// tout ce qui sait qu'un salarié n'est pas là ce jour-là le sait déjà. Ce
// fichier ne décide que de ce qui leur est propre : relire les périodes saisies,
// passer des jours touchés au calendrier aux périodes et retour, la phrase de
// sa ligne d'Équipe, et la couleur de chaque apprenti.
//
// **Une seule rédaction pour l'écran et le serveur** (`CLAUDE.md` §3) : la
// fiche relit ses périodes avec `relirePeriodesDEcole` avant de les envoyer,
// l'action les relit avec la même avant d'écrire.

import type { JourIso } from "./disponibilites";
import { momentDuJour, type AbsenceEquipe } from "./absences-equipe";
import { duJourAuJour } from "./jour";
import { couleurNettoyee } from "./allure-documents";
import { contraste, detacher, estSombre, type Charte } from "./chartes";
import { nomDuFerie } from "./jours-feries";
import { texteSurLeFond } from "./couleurs-planning";

export type PeriodeDEcole = { premierJour: JourIso; dernierJour: JourIso };

/** Une ligne de la fiche telle qu'il l'a laissée : une date peut manquer. */
export type PeriodeSaisie = { premierJour: string; dernierJour: string };

/**
 * Au-delà, une saisie n'est plus un calendrier de CFA : une semaine par mois
 * sur deux ans en fait vingt-quatre. Le plafond garde la base d'un envoi fou.
 */
export const MAX_PERIODES_ECOLE = 60;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function dateVraie(j: string): boolean {
  if (!DATE.test(j)) return false;
  const d = new Date(`${j}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === j;
}

/**
 * Les périodes de la fiche, relues avant d'entrer.
 *
 * **Une ligne vide s'efface** : « Ajouter une période » touché par erreur ne
 * doit pas bloquer « Valider ». **Une ligne à moitié remplie, ou qui finit
 * avant de commencer, se refuse en une phrase** : deviner la date manquante
 * mettrait au planning un jour qu'il n'a pas dit (`docs/AGENT.md` §3).
 * Deux périodes qui se touchent ou se chevauchent n'en font qu'une.
 */
export function relirePeriodesDEcole(
  brutes: readonly PeriodeSaisie[]
): { ok: true; periodes: PeriodeDEcole[] } | { ok: false; raison: string } {
  const gardees = brutes.filter((p) => (p.premierJour ?? "").trim() || (p.dernierJour ?? "").trim());
  if (gardees.length > MAX_PERIODES_ECOLE) return { ok: false, raison: "Trop de périodes d'un coup." };
  for (const p of gardees) {
    if (!dateVraie(p.premierJour ?? "") || !dateVraie(p.dernierJour ?? "")) {
      return { ok: false, raison: "Une période n'a pas ses deux dates." };
    }
    if (p.dernierJour < p.premierJour) return { ok: false, raison: "Une période finit avant de commencer." };
  }
  const triees = gardees
    .map((p) => ({ premierJour: p.premierJour, dernierJour: p.dernierJour }))
    .sort((a, b) => (a.premierJour < b.premierJour ? -1 : a.premierJour > b.premierJour ? 1 : 0));
  const fondues: PeriodeDEcole[] = [];
  for (const p of triees) {
    const derniere = fondues[fondues.length - 1];
    if (derniere && p.premierJour <= lendemain(derniere.dernierJour)) {
      if (p.dernierJour > derniere.dernierJour) derniere.dernierJour = p.dernierJour;
    } else fondues.push({ ...p });
  }
  return { ok: true, periodes: fondues };
}

export function lendemain(j: JourIso): JourIso {
  const d = new Date(`${j}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Un jour où l'on travaille : ni samedi, ni dimanche, ni férié. */
export function jourOuvre(j: JourIso, alsaceMoselle = false): boolean {
  const js = new Date(`${j}T12:00:00Z`).getUTCDay();
  return js !== 0 && js !== 6 && nomDuFerie(j, alsaceMoselle) === null;
}

/** Les jours ouvrés que des périodes couvrent : ce que le calendrier allume. */
export function joursDesPeriodes(periodes: readonly PeriodeSaisie[], alsaceMoselle = false): Set<JourIso> {
  const jours = new Set<JourIso>();
  for (const p of periodes) {
    if (!dateVraie(p.premierJour) || !dateVraie(p.dernierJour) || p.dernierJour < p.premierJour) continue;
    for (let j = p.premierJour; j <= p.dernierJour; j = lendemain(j)) if (jourOuvre(j, alsaceMoselle)) jours.add(j);
  }
  return jours;
}

/**
 * Des jours touchés au calendrier aux périodes.
 *
 * **Deux jours ne font qu'une période quand rien d'ouvré ne les sépare** : le
 * vendredi et le lundi suivant, le jeudi et le lundi d'un pont férié. Sans
 * cela, une semaine de CFA à cheval sur un week-end deviendrait deux lignes.
 */
export function periodesDesJours(jours: Iterable<JourIso>, alsaceMoselle = false): PeriodeDEcole[] {
  const tries = [...new Set(jours)].filter(dateVraie).sort();
  const sortie: PeriodeDEcole[] = [];
  for (const j of tries) {
    const derniere = sortie[sortie.length - 1];
    if (derniere) {
      let k = lendemain(derniere.dernierJour);
      while (k < j && !jourOuvre(k, alsaceMoselle)) k = lendemain(k);
      if (k === j) {
        derniere.dernierJour = j;
        continue;
      }
    }
    sortie.push({ premierJour: j, dernierJour: j });
  }
  return sortie;
}

/**
 * Un jour touché au calendrier : il entre ou il sort, et les périodes suivent.
 * Une ligne pas encore remplie reste à la fin, telle quelle : le calendrier
 * ne jette pas ce qu'il ne sait pas lire.
 */
export function basculerUnJour(
  periodes: readonly PeriodeSaisie[],
  jour: JourIso,
  alsaceMoselle = false
): PeriodeSaisie[] {
  const completes = periodes.filter((p) => dateVraie(p.premierJour) && dateVraie(p.dernierJour) && p.dernierJour >= p.premierJour);
  const enCours = periodes.filter((p) => !completes.includes(p));
  const jours = joursDesPeriodes(completes, alsaceMoselle);
  if (jours.has(jour)) jours.delete(jour);
  else if (jourOuvre(jour, alsaceMoselle)) jours.add(jour);
  return [...periodesDesJours(jours, alsaceMoselle), ...enCours.map((p) => ({ ...p }))];
}

/**
 * La ligne sous son nom dans Équipe : sa prochaine période, ou rien.
 * « À l'école du 14 au 18 décembre », « À l'école le 9 janvier ».
 */
export function phraseDesJoursDEcole(periodes: readonly PeriodeDEcole[], aujourdHui: JourIso): string | null {
  const prochaine = [...periodes]
    .filter((p) => p.dernierJour >= aujourdHui)
    .sort((a, b) => (a.premierJour < b.premierJour ? -1 : 1))[0];
  return prochaine ? `À l'école ${duJourAuJour(prochaine.premierJour, prochaine.dernierJour)}` : null;
}

// ─── LA COULEUR DE CHAQUE APPRENTI ──────────────────────────────────────────
//
// Sa demande du même soir : *« si on a plusieurs apprentis, il faut pouvoir
// régler une couleur par apprenti, et s'ils sont absents les mêmes jours, il
// faut que sur le planning ça puisse se voir »*.

/**
 * Les quatre couleurs d'un geste, celles de la planche, avec le chiffre posé
 * dessus. Aucune ne ressemble à une couleur du mois : vert des états, bleu du
 * férié, beige du week-end, or d'aujourd'hui.
 */
export const PALETTE_ECOLE: readonly { fond: string; texte: string; mot: string }[] = [
  { fond: "#e1cdf0", texte: "#6a4a8c", mot: "Violet pâle" },
  { fond: "#f1e3b5", texte: "#76581a", mot: "Jaune pâle" },
  { fond: "#cfe6df", texte: "#2f6a5c", mot: "Vert d'eau" },
  { fond: "#f3d3d8", texte: "#8a3b4a", mot: "Rose pâle" },
];

export type Apprenti = { rang: number; couleur: string | null };

/**
 * La couleur de chacun : la sienne, sinon la première de la palette qu'aucun
 * autre apprenti ne porte, par rang. Deux apprentis d'une même couleur ne se
 * distingueraient plus au planning.
 */
export function couleursDesApprentis(apprentis: readonly Apprenti[]): Map<number, string> {
  const sortie = new Map<number, string>();
  const prises = new Set<string>();
  const tries = [...apprentis].sort((a, b) => a.rang - b.rang);
  for (const a of tries) {
    const propre = couleurNettoyee(a.couleur);
    if (propre) {
      sortie.set(a.rang, propre);
      prises.add(propre);
    }
  }
  for (const a of tries) {
    if (sortie.has(a.rang)) continue;
    const libre = PALETTE_ECOLE.find((p) => !prises.has(p.fond))?.fond ?? PALETTE_ECOLE[(a.rang - 1) % PALETTE_ECOLE.length].fond;
    sortie.set(a.rang, libre);
    prises.add(libre);
  }
  return sortie;
}

/** Un autre apprenti porte-t-il déjà cette couleur ? Son rang, ou `null`. */
export function couleurDejaPrise(apprentis: readonly Apprenti[], rang: number, couleur: string): number | null {
  const propre = couleurNettoyee(couleur);
  if (!propre) return null;
  const couleurs = couleursDesApprentis(apprentis);
  for (const [autre, c] of couleurs) if (autre !== rang && c === propre) return autre;
  return null;
}

export function variableEcole(rang: number): string {
  return `--atlas-etat-ecole-${rang}`;
}

export function variableTexteEcole(rang: number): string {
  return `--atlas-etat-ecole-texte-${rang}`;
}

/**
 * Les variables CSS de chaque apprenti, sur la charte de la personne.
 *
 * **Sur une apparence sombre, le fond s'éclaircit juste assez pour se voir**,
 * comme les couleurs du planning (`variablesDesEtats`). Le chiffre prend la
 * teinte foncée de la palette quand elle se lit (4,5), sinon l'encre ou la
 * plage de la charte, la plus lisible.
 */
export function variablesDesApprentis(apprentis: readonly Apprenti[], c: Charte): Record<string, string> {
  const sombre = estSombre(c.jetons);
  const sortie: Record<string, string> = {};
  for (const [rang, couleur] of couleursDesApprentis(apprentis)) {
    const fond = sombre ? detacher(couleur, [c.jetons.cream, c.jetons.card], 3, 1) : couleur;
    const teinte = PALETTE_ECOLE.find((p) => p.fond === couleur)?.texte;
    sortie[variableEcole(rang)] = fond;
    sortie[variableTexteEcole(rang)] = teinte && contraste(fond, teinte) >= 4.5 ? teinte : texteSurLeFond(fond, c);
  }
  return sortie;
}

/**
 * Le fond d'une case du mois : la couleur de l'apprenti, ou, quand plusieurs
 * sont à l'école le même jour, une bande verticale chacun.
 */
export function fondDesJoursDEcole(rangs: readonly number[]): string | null {
  if (rangs.length === 0) return null;
  if (rangs.length === 1) return `var(${variableEcole(rangs[0])})`;
  const part = 100 / rangs.length;
  const bandes = rangs.map((r, k) => `var(${variableEcole(r)}) ${k * part}% ${(k + 1) * part}%`);
  return `linear-gradient(90deg, ${bandes.join(", ")})`;
}

/** « Léa à l'école », « Jean et Léa à l'école ». */
export function quiEstALEcole(noms: readonly string[]): string | null {
  if (noms.length === 0) return null;
  const liste = noms.length === 1 ? noms[0] : `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}`;
  return `${liste} à l'école`;
}

// ─── AU PLANNING ────────────────────────────────────────────────────────────

/** Ce que le planning sait d'une absence : ses bornes, sa nature, et le rang. */
/**
 * Les absences qu'on règle comme des absences : toutes, sauf l'école.
 *
 * **Les jours d'école se règlent dans la fiche de l'apprenti, et nulle part
 * ailleurs** (`ARCHITECTURE.md` §686). Ils restent des absences pour tout ce qui
 * compte qui est là ; mais la liste des absences d'Équipe et la feuille
 * « Salarié absent ? » du planning ne les montrent pas. Le 10 décembre 2026, la
 * fiche du jour disait « Absent Léa, journée », croix comprise, juste sous la
 * pastille « Léa à l'école » (`test-apprentie-ecole-e2e`).
 */
export function sansLesJoursDEcole<A extends { nature?: string | null }>(absences: readonly A[]): A[] {
  return absences.filter((a) => a.nature !== "ecole");
}

export type AbsenceAuPlanning = Omit<AbsenceEquipe, "equipeId"> & { rang: number };

/**
 * Les apprentis à l'école ce jour-là, par rang croissant.
 *
 * Une absence `ecole` qui couvre le jour, et seulement un jour ouvré : **le
 * week-end n'est jamais peint, et le férié garde sa couleur** (la planche : un
 * 25 décembre dans une semaine de CFA reste Noël). Seuls ceux qui sont encore
 * apprentis comptent : un salarié éteint garde ses jours d'école passés en
 * base, pour ses jours travaillés, mais n'a plus de couleur au planning.
 */
export function rangsALEcole(
  absences: readonly AbsenceAuPlanning[],
  jour: JourIso,
  apprentis: ReadonlySet<number>,
  alsaceMoselle = false
): number[] {
  if (!jourOuvre(jour, alsaceMoselle)) return [];
  const rangs = new Set<number>();
  for (const a of absences) {
    if (a.nature === "ecole" && apprentis.has(a.rang) && momentDuJour(a, jour) !== null) rangs.add(a.rang);
  }
  return [...rangs].sort((x, y) => x - y);
}

/**
 * La légende du mois : le premier jour d'école de chaque apprenti dans les
 * jours donnés (« 14 Léa », « 16 Jean »), par rang croissant. Un apprenti sans
 * jour d'école ce mois-là n'y est pas : la légende ne nomme que ce qui se voit.
 */
export function premiersJoursDEcole(
  jours: readonly JourIso[],
  rangsDuJour: (jour: JourIso) => readonly number[]
): { rang: number; premier: JourIso }[] {
  const premiers = new Map<number, JourIso>();
  for (const j of [...jours].sort()) {
    for (const r of rangsDuJour(j)) if (!premiers.has(r)) premiers.set(r, j);
  }
  return [...premiers].sort((a, b) => a[0] - b[0]).map(([rang, premier]) => ({ rang, premier }));
}
