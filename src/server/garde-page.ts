import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { accueilDuRole, cheminAutorise } from "@/lib/acces-roles";
import { estCheminPublic } from "@/lib/chemins-publics";
import { accesDeLaPersonne } from "@/server/autorisation";
import { getCurrentCtxPourActiver } from "@/server/session-ctx";
import { garderLAdresseVerifiee, garderLesDocumentsLegaux } from "@/server/garde-etapes-du-compte";
import { CompteFermeError } from "@/server/db/with-entreprise";
import { carteAPoser } from "@/server/repositories/abonnements";
import type { Ctx } from "@/server/repositories/context";
import { logger } from "@/server/logger";

/** L'écran du salarié dont l'entreprise a fermé son compte. */
export const CHEMIN_COMPTE_FERME = "/compte-ferme";

/**
 * L'écran de la carte à poser — le modèle A, sa réponse du 24 novembre 2026 :
 * *« Oui appli fermée ! »*. Tant que `carteAPoser`, tout écran y renvoie, sauf
 * les étapes qui le précèdent (le code, les conditions), les deux écrans qui
 * ne lisent rien de l'entreprise (le compte fermé, la double vérification) :
 * les y renvoyer les ferait tourner en rond. Et **Réglages, Abonnement**, où
 * mène « Changer » : les trois formules y sont, et s'abonner y pose la carte
 * avec l'essai (`sabonnerAction`). Son seul autre geste ouvert est
 * le retour aux réglages, qui ramène ici.
 */
export const CHEMIN_DE_LA_CARTE = "/essai";
const OUVERTS_SANS_CARTE = [
  CHEMIN_DE_LA_CARTE,
  "/verifier-email",
  "/documents-legaux",
  CHEMIN_COMPTE_FERME,
  "/double-verification",
  "/reglages/abonnement",
];

/**
 * LE REFUS DES RÔLES, POSÉ PAR CHAQUE ÉCRAN.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Ce qu'il répare depuis le 25 août 2026.** Un compte non propriétaire
 * atteignait tous les écrans : retirer un bouton n'a jamais fermé une adresse
 * (`docs/QUESTIONS.md` §10).
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **POURQUOI DANS CHAQUE ÉCRAN, ET PLUS DANS LE GABARIT RACINE (audit du
 * 25 octobre 2026, E8).** La garde vivait dans `src/app/layout.tsx`, pour ne
 * pas s'oublier au premier écran neuf. Mais un gabarit partagé NE SE REJOUE PAS
 * à la navigation interne, et il n'empêche pas l'écran d'arriver dans la
 * réponse (`node_modules/next/dist/docs/01-app/02-guides/authentication.md`,
 * « Layouts and auth checks ») : un commercial passé par `/chantiers` lisait
 * Ma TVA. Un chargement complet était refusé ; un clic, non.
 *
 * L'oubli que le gabarit évitait est tenu autrement : `test-pages-gardees.ts`
 * refuse tout écran qui n'appelle pas cette garde en premier.
 *
 * `x-atlas-pathname` est posé par le middleware à CHAQUE requête, navigations
 * internes comprises : c'est ce qui rend la garde juste sur l'écran demandé, et
 * non sur celui d'où l'on vient. Ce qui s'atteint sans compte s'atteint sans
 * rôle (`chemins-publics.ts`, une seule liste).
 *
 * Les routes d'API ont leur propre garde (`exigerOuverture`,
 * `test-acces-routes-gardees.ts`), les actions serveur aussi (`exigerMontants`
 * et les autres, `test-actions-gardees-db.ts`).
 */
export async function garderLaPage(): Promise<void> {

  const chemin = (await headers()).get("x-atlas-pathname");
  // Sans chemin, on ne sait pas de quoi on parle : la garde se tait plutôt que
  // de refuser au hasard. Ce cas n'arrive que hors requête HTTP réelle.
  if (!chemin) return;
  // Les deux étapes du compte d'abord, dans leur ordre (le code reçu, puis les
  // conditions) : elles ont leurs propres chemins exempts, et passent AVANT le
  // test des chemins publics, comme elles le faisaient dans le gabarit.
  await garderLAdresseVerifiee(chemin);
  await garderLesDocumentsLegaux(chemin);
  // Ce qui s'atteint sans compte s'atteint sans rôle. Les mêler ferait naître la
  // seconde liste que ce dépôt a déjà payée deux fois (`chemins-publics.ts`).
  if (estCheminPublic(chemin)) return;

  let ctx;
  let acces;
  try {
    // **Sans exiger la double vérification — la panne du 5 décembre 2026.**
    // Cette garde tourne AUSSI sur `/double-verification` et sur les deux
    // étapes qui la précèdent : l'exiger ici renvoyait l'écran qui l'active à
    // lui-même (« trop de redirections », au premier soir de la production).
    // Elle reste exigée par `getCurrentCtx`, que chaque écran appelle pour lire
    // ses données (`test-double-verification-sans-boucle.ts`).
    ctx = await getCurrentCtxPourActiver();
    acces = await accesDeLaPersonne(ctx);
  } catch (err) {
    /**
     * **UNE REDIRECTION N'EST PAS UNE PANNE, et l'avaler en serait une.**
     *
     * `getCurrentCtx` appelle `redirect("/api/session-perimee")` quand le compte
     * a disparu ou que le jeton précède une coupure — et `redirect()` lève **par
     * conception**. Un `catch` nu la prendrait pour une base muette, la
     * mangerait, et le cookie mort resterait dans le navigateur : c'est le piège
     * du 10 août 2026, une soirée perdue sur un cookie que rien n'effaçait. On
     * la laisse donc repartir.
     */
    if (typeof (err as { digest?: unknown })?.digest === "string") throw err;

    // **Le compte de l'entreprise est fermé, et ce n'est pas le patron** : il
    // lit l'écran qui le dit, plutôt qu'une page d'erreur à chaque adresse
    // (5 novembre 2026). Cet écran-là ne lit rien de l'entreprise.
    if (err instanceof CompteFermeError) {
      if (chemin !== CHEMIN_COMPTE_FERME) redirect(CHEMIN_COMPTE_FERME);
      return;
    }

    // Le reste — pas de session, pas d'adhésion — n'est pas à cette garde de
    // trancher. Le middleware renvoie déjà à la connexion, et `getCurrentCtx`
    // sait distinguer un compte disparu d'une anomalie de données. Refuser ici
    // recouvrirait ses deux réponses par une troisième, moins juste.
    return;
  }

  // Une adhésion retirée entre deux requêtes : plus de rôle, donc plus d'écran.
  // On ne redirige pas — il n'y a nulle part où l'envoyer —, `getCurrentCtx`
  // aura déjà tranché au tour suivant.
  if (!acces) return;

  // **La carte avant tout le reste**, et pour tous les rôles : c'est
  // l'entreprise qui n'est pas ouverte, pas l'écran qui est refusé. L'écran de
  // la carte, lui, s'ouvre à tous (un salarié y lit qu'il attend le patron).
  const ouvertSansCarte = OUVERTS_SANS_CARTE.some((p) => chemin === p || chemin.startsWith(`${p}/`));
  if (!ouvertSansCarte && (await laCarteResteAPoser(ctx))) redirect(CHEMIN_DE_LA_CARTE);
  if (chemin === CHEMIN_DE_LA_CARTE) return;

  if (!cheminAutorise(acces.role, chemin)) {
    redirect(accueilDuRole(acces.role));
  }
}

/**
 * Une base muette ne ferme pas l'application à ceux qui sont déjà entrés : le
 * choix des deux étapes du compte (`garde-etapes-du-compte.ts`), pour la même
 * raison. L'écran suivant reposera la question.
 */
async function laCarteResteAPoser(ctx: Ctx): Promise<boolean> {
  try {
    return await carteAPoser(ctx);
  } catch (err) {
    logger.error("Lecture de la carte à poser impossible", {
      entrepriseId: ctx.entrepriseId,
      erreur: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}
