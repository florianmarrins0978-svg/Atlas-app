import { exerciceDuJour } from "@/lib/exercice";
import { jourComplet } from "@/lib/pour-mon-comptable";
import { jourIso } from "@/lib/jour";

/**
 * « NOUVEAU DEPUIS VOTRE PASSAGE », chez la comptable — les règles, sans base
 * ni écran.
 *
 * Sa planche du 8 décembre 2026 (`appli/soignee/comptable-acces.html`) :
 * *« En haut, ce qui a bougé depuis son dernier passage : le mois en cours qui
 * avance, le mois que vous venez d'arrêter. Elle n'a plus à chercher ce qui a
 * changé. »* Et sous chaque client de sa liste : « 2 nouveautés depuis votre
 * passage. »
 *
 * ─── CE QU'EST UN PASSAGE ───────────────────────────────────────────────────
 *
 * Un passage n'est pas une ouverture de page. Si chaque ouverture comptait,
 * « Nouveau » s'effacerait dès qu'elle touche « En cours » et revient : la
 * liste disparaîtrait sous ses yeux, au moment même où elle s'en sert. Une
 * **séance** réunit donc les ouvertures qui se suivent à moins de
 * `SEANCE_MS` ; ce qui est nouveau l'est depuis la fin de la séance d'avant,
 * et le reste tant que dure celle-ci.
 *
 * Deux instants suffisent, gardés sur son accès à ce client : le dernier
 * (`dernier`), et celui de la fin de la séance d'avant (`precedent`).
 * `repereDuPassage` et `apresLePassage` sont écrits pour s'accorder : le repère
 * lu AVANT une ouverture est celui lu APRÈS, et la liste des clients (qui lit
 * sans écrire) dit donc le même compte que la page du client (qui écrit).
 */

/**
 * Deux heures : une matinée de saisie avec ses pauses reste une seule séance ;
 * le lendemain en ouvre une autre. Une heure couperait une révision longue en
 * deux, et « Nouveau » s'effacerait au milieu.
 */
export const SEANCE_MS = 2 * 60 * 60 * 1000;

export type Passage = { dernier: Date | null; precedent: Date | null };

/** Depuis quand une chose est nouvelle pour elle. `null` : elle n'est jamais passée, rien n'est « nouveau ». */
export function repereDuPassage(p: Passage, maintenant: Date): Date | null {
  if (!p.dernier) return null;
  return maintenant.getTime() - p.dernier.getTime() < SEANCE_MS ? p.precedent : p.dernier;
}

/** Les deux instants une fois qu'elle a ouvert la page : une séance neuve garde la fin de l'ancienne. */
export function apresLePassage(p: Passage, maintenant: Date): { dernier: Date; precedent: Date | null } {
  const seanceNeuve = !p.dernier || maintenant.getTime() - p.dernier.getTime() >= SEANCE_MS;
  return { dernier: maintenant, precedent: seanceNeuve ? p.dernier : p.precedent };
}

export type Nouveaute =
  | { genre: "en-cours"; ajoutees: number; sansPiece: number }
  | { genre: "arrete"; id: string; du: string; au: string; arreteLe: Date };

/**
 * Ce qui a bougé depuis le repère : le dossier en cours s'il a reçu des
 * pièces, puis chaque dossier arrêté depuis, le plus récent d'abord. Le
 * dossier en cours d'un client qui ne le montre pas n'arrive pas ici
 * (`enCours` à `null`). **Une ligne corrigée après un rejet** (sa planche)
 * n'y est pas : la comptable ne rejette encore rien dans Cause.
 */
export function nouveautesDuClient(a: {
  repere: Date | null;
  enCours: { ajoutees: number; sansPiece: number } | null;
  dossiers: readonly { id: string; du: string; au: string; arreteLe: Date }[];
}): Nouveaute[] {
  const repere = a.repere;
  if (!repere) return [];
  const arretes = a.dossiers
    .filter((d) => d.arreteLe.getTime() > repere.getTime())
    .sort((x, y) => y.arreteLe.getTime() - x.arreteLe.getTime())
    .map((d) => ({ genre: "arrete" as const, id: d.id, du: d.du, au: d.au, arreteLe: d.arreteLe }));
  return [...(a.enCours && a.enCours.ajoutees > 0 ? [{ genre: "en-cours" as const, ...a.enCours }] : []), ...arretes];
}

const compte = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/** La ligne sous une nouveauté : « 6 pièces ajoutées, 3 lignes sans pièce. », « Arrêté le 15 décembre 2026. » */
export function situationDeLaNouveaute(n: Nouveaute): string {
  if (n.genre === "arrete") return `Arrêté le ${jourComplet(jourIso(n.arreteLe))}.`;
  const ajoutees = compte(n.ajoutees, "pièce ajoutée", "pièces ajoutées");
  return n.sansPiece ? `${ajoutees}, ${compte(n.sansPiece, "ligne sans pièce", "lignes sans pièce")}.` : `${ajoutees}.`;
}

/** Où mène une nouveauté : le dossier en cours, ou la carte du dossier arrêté dans son exercice. */
export function adresseDeLaNouveaute(acces: string, n: Nouveaute, moisFin: number): string {
  if (n.genre === "en-cours") return `/comptable/clients/${acces}/en-cours`;
  return `/comptable/clients/${acces}?exercice=${exerciceDuJour(n.au, moisFin)}#dossier-${n.id}`;
}

/** Sous le client, dans sa liste : « 2 nouveautés depuis votre passage. » `null` quand rien n'a bougé. */
export function nouveautesEnMots(n: number): string | null {
  return n > 0 ? `${compte(n, "nouveauté", "nouveautés")} depuis votre passage.` : null;
}
