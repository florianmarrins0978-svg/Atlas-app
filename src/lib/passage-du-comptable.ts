import { exerciceDuJour } from "@/lib/exercice";
import type { EtatDeVerification } from "@/lib/pour-mon-comptable";
import { jourDeLettre, jourIso } from "@/lib/jour";

/**
 * « NOUVEAU DEPUIS VOTRE PASSAGE », chez la comptable — les règles, sans base
 * ni écran.
 *
 * Sa planche du 8 décembre 2026 (`appli/soignee/comptable-acces.html`) :
 * *« En haut, ce qui a bougé depuis son dernier passage : le mois en cours qui
 * avance, le mois que vous venez d'arrêter, la ligne corrigée après son
 * rejet. Elle n'a plus à chercher ce qui a changé. »* Et sous chaque client de
 * sa liste : « 2 nouveautés depuis votre passage. »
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
  | { genre: "arrete"; id: string; du: string; au: string; arreteLe: Date }
  | { genre: "corrigees"; id: string; du: string; au: string; lignes: number };

/** Les lignes d'un dossier arrêté, chacune avec son état tel que sa vérification le montre (`etatDeVerification`). */
export type DossierVerifie = {
  id: string;
  du: string;
  au: string;
  lignes: readonly { verification: EtatDeVerification; justifieLe: Date | null }[];
};

/**
 * Ce qui a bougé depuis le repère : le dossier en cours s'il a reçu des
 * pièces, puis chaque dossier arrêté depuis, puis chaque dossier où le patron
 * a justifié à nouveau une ligne qu'elle avait rejetée, le plus récent
 * d'abord. Le dossier en cours d'un client qui ne le montre pas n'arrive pas
 * ici (`enCours` à `null`).
 *
 * **Une ligne corrigée** l'est au sens de SA vérification (`etatDeVerification`,
 * « 1 ligne corrigée, à revoir ») : rejetée, puis justifiée autrement. Elle est
 * nouvelle quand cette justification date d'après le repère. Une ligne dont la
 * pièce est partie (`justifieLe` à `null`) reste à revoir dans sa vérification,
 * mais rien ne dit QUAND elle a bougé : elle n'est pas annoncée ici.
 */
export function nouveautesDuClient(a: {
  repere: Date | null;
  enCours: { ajoutees: number; sansPiece: number } | null;
  dossiers: readonly { id: string; du: string; au: string; arreteLe: Date }[];
  corrigees: readonly DossierVerifie[];
}): Nouveaute[] {
  const repere = a.repere;
  if (!repere) return [];
  const arretes = a.dossiers
    .filter((d) => d.arreteLe.getTime() > repere.getTime())
    .sort((x, y) => y.arreteLe.getTime() - x.arreteLe.getTime())
    .map((d) => ({ genre: "arrete" as const, id: d.id, du: d.du, au: d.au, arreteLe: d.arreteLe }));
  const corrigees = a.corrigees
    .map((d) => {
      const depuis = d.lignes.flatMap((l) => (l.verification.etat === "corrigee" && l.justifieLe && l.justifieLe.getTime() > repere.getTime() ? [l.justifieLe.getTime()] : []));
      return { genre: "corrigees" as const, id: d.id, du: d.du, au: d.au, lignes: depuis.length, derniere: Math.max(0, ...depuis) };
    })
    .filter((d) => d.lignes > 0)
    .sort((x, y) => y.derniere - x.derniere)
    .map((d) => ({ genre: d.genre, id: d.id, du: d.du, au: d.au, lignes: d.lignes }));
  return [...(a.enCours && a.enCours.ajoutees > 0 ? [{ genre: "en-cours" as const, ...a.enCours }] : []), ...arretes, ...corrigees];
}

const compte = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

/** La ligne sous une nouveauté : « 6 pièces ajoutées, 3 lignes sans pièce. », « Arrêté le 15 décembre 2026. », « 1 ligne corrigée depuis votre rejet. » */
export function situationDeLaNouveaute(n: Nouveaute): string {
  if (n.genre === "arrete") return `Arrêté le ${jourDeLettre(jourIso(n.arreteLe))}.`;
  if (n.genre === "corrigees") return `${compte(n.lignes, "ligne corrigée", "lignes corrigées")} depuis votre rejet.`;
  const ajoutees = compte(n.ajoutees, "pièce ajoutée", "pièces ajoutées");
  return n.sansPiece ? `${ajoutees}, ${compte(n.sansPiece, "ligne sans pièce", "lignes sans pièce")}.` : `${ajoutees}.`;
}

/** Où mène une nouveauté : le dossier en cours, la carte du dossier arrêté dans son exercice, ou sa vérification pour une ligne corrigée. */
export function adresseDeLaNouveaute(acces: string, n: Nouveaute, moisFin: number): string {
  if (n.genre === "en-cours") return `/comptable/clients/${acces}/en-cours`;
  if (n.genre === "corrigees") return `/comptable/clients/${acces}/${n.id}/verifier`;
  return `/comptable/clients/${acces}?exercice=${exerciceDuJour(n.au, moisFin)}#dossier-${n.id}`;
}

/** Sous le client, dans sa liste : « 2 nouveautés depuis votre passage. » `null` quand rien n'a bougé. */
export function nouveautesEnMots(n: number): string | null {
  return n > 0 ? `${compte(n, "nouveauté", "nouveautés")} depuis votre passage.` : null;
}
