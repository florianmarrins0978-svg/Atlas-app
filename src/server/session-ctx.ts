import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth } from "../auth";
import { db } from "./db/client";
import { membresEntreprise, users } from "./db/schema";
import type { Ctx } from "./repositories/context";
import { coupureDesJetons, sessionFermee } from "./repositories/compte";
import { instantDAuthentification, sessionCoupee, sessionTropAncienne } from "../lib/identite-session";
import { enrichirContexteRequete } from "./request-context";
import { doubleVerificationObligatoire } from "../lib/double-verification";
import { etatDoubleVerification } from "./repositories/double-verification";
import { horsProductionReelle } from "./source-visiteur";

export class NonAuthentifieError extends Error {
  constructor() {
    super("Aucune session valide.");
    this.name = "NonAuthentifieError";
  }
}

export class AucuneEntrepriseError extends Error {
  constructor(utilisateurId: string) {
    super(`L'utilisateur ${utilisateurId} n'a aucune adhésion d'entreprise active.`);
    this.name = "AucuneEntrepriseError";
  }
}

// Contexte authentifié réel, résolu à chaque requête (aucune mise en cache
// inter-requêtes, aucun stub de développement — remplace l'ancien
// src/server/auth-stub.ts). L'entrepriseId n'est JAMAIS lu depuis une donnée
// envoyée par le navigateur (le cookie de session mis à part, signé et
// vérifié par Auth.js) — il est toujours retrouvé ici, côté serveur, à partir
// du seul utilisateurId authentifié. Un utilisateur ne peut donc jamais
// construire un contexte pour une entreprise à laquelle il n'appartient pas.
//
// Limite MVP assumée : un utilisateur n'a qu'une seule entreprise active pour
// l'instant (première adhésion trouvée) — le changement d'entreprise pour un
// utilisateur multi-sociétés n'est pas encore un besoin du produit.
export async function getCurrentCtx(): Promise<Ctx> {
  return resoudreCtx(true);
}

/**
 * **Le même contexte, sans exiger que la double vérification soit active.**
 * Réservé à l'écran qui l'active (`/double-verification`) et à ses actions :
 * c'est le seul endroit où un patron qui ne l'a pas encore doit pouvoir aller,
 * sans quoi `getCurrentCtx` l'y renverrait en boucle. **Et à ce qui se joue
 * AVANT tout écran**, cet écran compris : la garde de page, le rôle lu par le
 * gabarit, les deux étapes du compte qui le précèdent (panne du 5 décembre
 * 2026, `test-double-verification-sans-boucle.ts`).
 */
export async function getCurrentCtxPourActiver(): Promise<Ctx> {
  return resoudreCtx(false);
}

async function resoudreCtx(exigerDoubleVerification: boolean): Promise<Ctx> {
  // Dérogation strictement réservée aux tests automatisés : impossible à
  // activer en production (double garde — NODE_ENV et présence explicite de
  // la variable), utilisée uniquement pour exercer les Server Actions depuis
  // un script Node hors contexte de requête HTTP réel (où `auth()` n'a accès
  // à aucun cookie de session). Jamais un repli implicite : sans cette
  // variable explicitement positionnée par le test lui-même, ce chemin n'est
  // jamais emprunté.
  if (process.env.NODE_ENV !== "production" && process.env.AUTH_TEST_UTILISATEUR_ID) {
    return {
      utilisateurId: process.env.AUTH_TEST_UTILISATEUR_ID,
      entrepriseId: (await resoudreAdhesion(process.env.AUTH_TEST_UTILISATEUR_ID)).entrepriseId,
      /**
       * **De quoi éprouver la ré-authentification récente, et rien de plus.**
       *
       * Sans identité de session, une suite ne pourrait jouer QUE le refus : la
       * garde de M11 refuse toujours quand elle manque. Ce qu'on ne pourrait pas
       * éprouver, c'est le cas d'après — celui où la preuve est là et le geste
       * doit aboutir.
       *
       * **Elle n'affaiblit rien** : cette branche entière est déjà refusée en
       * production, et elle exige que la suite pose elle-même la variable. Sans
       * elle, `sessionId` reste absent — donc aucune preuve, donc refus.
       */
      sessionId: process.env.AUTH_TEST_SESSION_ID,
    };
  }

  const session = await auth();
  const utilisateurId = session?.user?.id;
  if (!utilisateurId) {
    throw new NonAuthentifieError();
  }

  /**
   * **« Me déconnecter partout » se fait ICI, et nulle part ailleurs.**
   *
   * Atlas ne garde aucune session en base (`src/auth.ts` :
   * `session: {strategy: "jwt"}`) : il n'y a rien à supprimer pour fermer une
   * session ouverte sur un téléphone perdu. Ce qu'on peut faire, c'est refuser
   * les jetons signés AVANT une coupure — et il n'existe qu'un seul endroit par
   * où passent toutes les pages et toutes les actions serveur : cette fonction.
   * Le poser dans le `middleware` était impossible, il tourne en Edge et ne
   * peut pas lire la base.
   *
   * **Un jeton sans instant d'émission est laissé passer**, délibérément : ceux
   * d'avant cette version n'en portent pas, et refuser par défaut aurait
   * déconnecté tout le monde au déploiement — un geste que personne n'a demandé.
   */
  const sessionId = session.user.sessionId;
  const [coupure, fermee] = await Promise.all([
    coupureDesJetons(utilisateurId),
    /**
     * **ET LA SESSION FERMÉE PAR « SE DÉCONNECTER » — 23 octobre 2026.**
     *
     * Le cookie effacé à la sortie revenait : chaque réponse du middleware le
     * repose, et une réponse partie avant la sortie le reposait après. Il est
     * signé, rien ne le distinguait d'une session vivante. Ce qui le distingue
     * est la ligne que la sortie pose (`fermerLaSession`), et c'est ICI qu'elle
     * se lit, pour la même raison que la coupure : le middleware tourne en
     * Edge et ne lit pas la base.
     *
     * **Un jeton sans `sessionId` ne peut pas être fermé seul** : il date
     * d'avant le 25 août 2026, et sa sortie n'efface que son cookie, comme
     * avant. Le refuser d'office mettrait dehors des gens qu'aucune sortie n'a
     * visés ; il prend un identifiant à la connexion suivante.
     */
    sessionId ? sessionFermee(utilisateurId, sessionId) : false,
  ]);
  /**
   * **ON COMPARE L'INSTANT DE LA CONNEXION, PLUS CELUI DE LA SIGNATURE.**
   *
   * `emisLe` (l'`iat` du JWT) est **remis à l'instant présent** à chaque
   * réémission par `@auth/core`. Or `GET /api/auth/session` est une route
   * publique qui réémet le jeton sans consulter cette coupure : un cookie
   * pourtant coupé s'y redonnait un `iat` neuf et **rentrait**. Reproduit dans
   * un navigateur le 25 août 2026 (`scripts/sonde-coupure-contournable.mts`).
   *
   * `authentifieLe` est posé une seule fois, à l'authentification, et
   * recopié aux réémissions : le contournement ne l'avance pas.
   *
   * **Le repli sur `emisLe` est délibéré** : un jeton signé avant cette version
   * ne porte pas `connexionLe`, et le refuser d'office déconnecterait tout le
   * monde au déploiement — un geste que personne n'a demandé. Ce repli s'éteint
   * de lui-même quand les anciens jetons expirent.
   */
  const instantSession = instantDAuthentification(session.user);
  if (fermee || sessionCoupee(instantSession, coupure) || sessionTropAncienne(session.user.authentifieLe, new Date())) {
    // La même sortie que pour un compte disparu : la route efface les cookies
    // puis renvoie à la connexion. Lever ici afficherait un écran d'erreur, en
    // laissant le cookie mort dans le navigateur — c'est le piège du 10 août
    // 2026, une soirée perdue à cause d'un cookie que rien n'effaçait.
    redirect("/api/session-perimee");
  }

  const { entrepriseId, role } = await resoudreAdhesion(utilisateurId);

  /**
   * **LA DOUBLE VÉRIFICATION OBLIGATOIRE se tient ICI** — sa réponse « A » du
   * 30 septembre 2026 : le patron et la facturation ne vont nulle part sans
   * l'avoir activée. Ici et pas dans le gabarit des pages : les actions serveur
   * et les routes passent toutes par cette fonction, et une garde d'affichage
   * se contournerait en les appelant directement.
   *
   * En production réelle seulement (`doubleVerificationObligatoire`) : la
   * batterie entre en patron dans plus de cent suites, et le banc d'essai garde
   * ses comptes tels qu'ils sont.
   */
  if (
    exigerDoubleVerification &&
    doubleVerificationObligatoire(role, !horsProductionReelle()) &&
    !(await etatDoubleVerification(utilisateurId)).active
  ) {
    redirect("/double-verification");
  }

  return {
    entrepriseId,
    utilisateurId,
    // Recopié du jeton signé : c'est ce à quoi une preuve de ré-authentification
    // s'accroche, pour qu'une autre session du même utilisateur n'en profite pas.
    sessionId,
  };
}

async function resoudreAdhesion(utilisateurId: string): Promise<{ entrepriseId: string; role: string }> {
  return db.transaction(async (tx) => {
    // Fixe app.utilisateur_id (jamais app.entreprise_id, encore inconnu à ce
    // stade) — condition d'application de la politique RLS dédiée au
    // bootstrap (voir migration 0012_rls_lecture_propre_membre.sql).
    await tx.execute(sql`SELECT set_config('app.utilisateur_id', ${utilisateurId}, true)`);

    const [membre] = await tx
      .select({ entrepriseId: membresEntreprise.entrepriseId, role: membresEntreprise.role })
      .from(membresEntreprise)
      .where(eq(membresEntreprise.utilisateurId, utilisateurId))
      .orderBy(membresEntreprise.createdAt)
      .limit(1);

    if (!membre) {
      // **Deux situations que rien ne distinguait, et qui n'appellent pas du
      // tout le même remède.**
      //
      // Le compte n'existe PLUS : la session est périmée. Le 10 août 2026, le
      // jeu de démonstration a été refait, l'ancien compte supprimé, et le
      // navigateur du patron portait toujours ce fantôme. L'erreur remontait en
      // 500 sur chaque écran, sans jamais dire quoi faire. On l'envoie donc là
      // où le cookie sera effacé, puis à l'écran de connexion.
      //
      // Le compte existe mais n'a aucune adhésion : ce n'est PAS une session
      // périmée, et l'effacer serait pire que le défaut. Le compte se
      // reconnecterait, n'aurait toujours pas d'entreprise, et repartirait vers
      // l'effacement — une boucle dont on ne sort jamais. C'est une anomalie de
      // données, qui doit se voir comme telle : `AucuneEntrepriseError`, ce que
      // `test-auth-autorisation` exige depuis toujours. Le premier correctif
      // avait remplacé les deux cas par le premier, et cassait ce contrôle.
      const [existe] = await tx.select({ id: users.id }).from(users).where(eq(users.id, utilisateurId)).limit(1);
      if (!existe) {
        // `redirect()` lève une exception que Next.js reconnaît : elle traverse
        // ce qui l'appelle sans rien laisser à moitié fait.
        redirect("/api/session-perimee");
      }
      throw new AucuneEntrepriseError(utilisateurId);
    }
    enrichirContexteRequete({ utilisateurId, entrepriseId: membre.entrepriseId });
    return { entrepriseId: membre.entrepriseId, role: membre.role };
  });
}
