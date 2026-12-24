import { AsyncLocalStorage } from "node:async_hooks";
import { cache } from "react";
import { and, eq, sql } from "drizzle-orm";
import type { PgTransactionConfig } from "drizzle-orm/pg-core";
import { db, type DbOrTx } from "./client";
import { abonnements, entreprises, membresEntreprise } from "./schema";
import { enLectureSeule } from "@/lib/abonnements";
import { compteFerme } from "@/lib/fermeture-compte";
import { logger } from "../logger";

// Cœur de la sécurité multi-entreprise (voir docs/ARCHITECTURE_DONNEES.md §7 et
// docs/ARCHITECTURE_DONNEES_v2.1_corrections.md, corrections 2, 3, 8).
//
// - Le contexte RLS est fixé via set_config(..., true) : portée strictement
//   limitée à la transaction courante (jamais à la connexion, qui est mutualisée).
// - L'adhésion de l'utilisateur à l'entreprise est revalidée à CHAQUE appel,
//   même si l'entrepriseId provient d'un JWT signé côté serveur — une adhésion
//   a pu être révoquée depuis l'émission du jeton.
// - Aucune fonction de repository ne doit appeler `db` directement : tout passe
//   par withEntreprise().
//
// ═══════════════════════════════════════════════════════════════════════════
// ET C'EST ICI QUE L'ESSAI TERMINÉ SE REFERME — 13 septembre 2026.
//
// Sa décision du 10 septembre, au 16ᵉ jour de l'essai gratuit : *« il ne doit
// plus rien pouvoir faire à part enregistrer ses documents, ses clients »*.
// Tout se lit, rien ne s'écrit.
//
// L'application compte 176 gestes qui écrivent. Les fermer un par un — une
// garde par action — finirait par diverger, et il suffirait d'un oubli pour
// que l'un d'eux reste ouvert : c'est exactement le trou que `garde-action.ts`
// raconte pour les rôles. La fermeture se pose donc à L'UNIQUE endroit par où
// passe tout ce qu'un utilisateur fait dans sa session : **la transaction est
// déclarée `READ ONLY`**, et c'est Postgres qui refuse la première écriture
// (erreur 25006), quel que soit le chemin qui l'a demandée.
//
// Ce que cela ne touche PAS, et c'est structurel : les chemins sans session —
// la rétention, l'exécuteur d'agenda, le crochet de paiement — posent leur
// contexte eux-mêmes et ne passent pas ici. Purger un audio au bout de trente
// jours reste dû, essai fini ou non.
//
// **Une seule porte reste ouverte** : s'abonner (`pourSortirDeLEssai`). Sans
// elle, l'enregistrement du paiement serait lui-même refusé, et il ne pourrait
// jamais rouvrir ce qu'il vient de payer.
//
// ET LE COMPTE FERMÉ SE REFERME ICI AUSSI — 5 novembre 2026 (question 33 de
// `docs/QUESTIONS.md`). Passé sa date d'effet, un compte fermé est en lecture
// seule comme un essai terminé, par la même porte, et **seul le patron y
// entre** : la planche le lui a dit, « vos salariés n'auront plus accès à
// Atlas ». Ce refus vit ici plutôt que dans chaque écran pour la même raison
// que la lecture seule : un écran oublié leur laisserait voir les factures.

export class AccesRefuseError extends Error {
  constructor(utilisateurId: string, entrepriseId: string) {
    super(`Utilisateur ${utilisateurId} n'est pas membre de l'entreprise ${entrepriseId}.`);
    this.name = "AccesRefuseError";
  }
}

/**
 * Le compte de l'entreprise est fermé, et celui qui frappe n'en est pas le
 * patron (5 novembre 2026). Un refus d'accès comme un autre pour tout ce qui
 * l'attrape déjà ; `garderLaPage` le reconnaît pour lui montrer l'écran qui
 * le dit (`/compte-ferme`) plutôt qu'une page d'erreur.
 */
export class CompteFermeError extends AccesRefuseError {
  constructor(utilisateurId: string, entrepriseId: string) {
    super(utilisateurId, entrepriseId);
    this.name = "CompteFermeError";
  }
}

/**
 * Levée quand un geste tente d'écrire en lecture seule : essai terminé,
 * abonnement résilié depuis le 18 octobre 2026, compte fermé depuis le
 * 5 novembre 2026.
 *
 * Le message ne parvient jamais à l'écran tel quel (Next.js le remplace en
 * production, `AGENTS.md` piège 0 ter) : c'est le ruban de l'accueil et la
 * phrase sous le bouton éteint qui le disent. Cette classe sert à qui lit le
 * journal — et aux suites, qui vérifient que c'est bien CE refus-là.
 */
export class LectureSeuleError extends Error {
  constructor(entrepriseId: string) {
    super(`L'entreprise ${entrepriseId} est en lecture seule : essai terminé, abonnement résilié ou compte fermé.`);
    this.name = "LectureSeuleError";
  }
}

/** Le code Postgres d'une écriture dans une transaction en lecture seule. */
const READ_ONLY_SQL_TRANSACTION = "25006";

function estUnRefusDeLectureSeule(e: unknown): boolean {
  // Drizzle enveloppe l'erreur du pilote : le code est sur `cause`, pas sur
  // l'erreur reçue (`test-drizzle-enveloppe`). On regarde les deux.
  const codes = [(e as { code?: unknown })?.code, (e as { cause?: { code?: unknown } })?.cause?.code];
  return codes.includes(READ_ONLY_SQL_TRANSACTION);
}

export type OptionsEntreprise = {
  /**
   * Autorise l'écriture MÊME en lecture seule (essai terminé, abonnement
   * résilié). Réservé à l'enregistrement de l'abonnement : c'est le geste qui
   * y met fin, et il doit pouvoir s'écrire depuis elle.
   */
  pourSortirDeLEssai?: true;
  /**
   * Autorise l'écriture sur un compte FERMÉ, pour le seul geste qui le rouvre
   * (`fermeture-compte.ts`). La lecture seule de l'abonnement, elle, tient
   * toujours : rouvrir un compte n'offre pas un abonnement.
   */
  pourRouvrirLeCompte?: true;
  /**
   * Autorise à noter qu'un dossier arrêté vient de sortir (`sortirLeDossier`),
   * MÊME en lecture seule : il télécharge ses fichiers comme avant, et une
   * correction faite après lui n'y entrera plus. Ce n'est pas un geste de plus,
   * c'est la trace d'une lecture.
   */
  pourNoterUneSortie?: true;
};

export async function withEntreprise<T>(
  utilisateurId: string,
  entrepriseId: string,
  fn: (tx: DbOrTx) => Promise<T>,
  options: OptionsEntreprise = {}
): Promise<T> {
  const lecture = lectureEnCours.getStore();
  if (lecture && laLecturePeutServir(lecture, utilisateurId, entrepriseId, options)) {
    const reponse = await dansLaLecture(lecture, fn);
    if (reponse.servie) return reponse.valeur;
  }
  return transactionDeLEntreprise(utilisateurId, entrepriseId, fn, options);
}

// ═══════════════════════════════════════════════════════════════════════════
// UNE SEULE TRANSACTION POUR LES LECTURES D'UN ÉCRAN — 7 décembre 2026.
//
// Sa phrase : *« quand je clique pour passer de page en page, il y a presque
// une demi-seconde à chaque fois »*. Mesuré (`scripts/mesurer-changement-d-
// ecran.mts`) : un écran attend la base en file, un aller après l'autre, et
// chaque lecture paie ici cinq allers (ouvrir, poser le contexte, relire
// l'adhésion, lire, fermer) pour UN seul utile. Terminés en fait 117.
//
// `lireLEcran` ouvre UNE transaction en lecture seule, vérifie l'adhésion UNE
// fois, et chaque `withEntreprise` appelé dedans pour la même personne et la
// même entreprise y lit directement : un aller au lieu de cinq. Rien ne change
// dans les dépôts, et rien ne change de ce qu'ils rendent :
//
// - **la vérification n'est pas sautée**, elle est faite une fois pour
//   l'écran, au même endroit, par le même code (`transactionDeLEntreprise`) ;
// - **une autre entreprise, une autre personne, une option** (`pourSortirDe
//   LEssai`, `pourRouvrirLeCompte`) : sa propre transaction, comme avant ;
// - **une écriture** est refusée par Postgres (lecture seule), puis rejouée
//   dans sa propre transaction, qui décide comme avant (y compris la lecture
//   seule d'un essai terminé). Rien ne s'écrit dans la transaction partagée ;
// - **une erreur de la base** abîme la transaction entière (Postgres refuse
//   alors toute requête suivante) : la lecture fautive et toutes celles
//   d'après sont rejouées chacune dans la sienne, et rendent ce qu'elles
//   rendaient. L'erreur qui doit remonter remonte, telle qu'elle remontait ;
// - **une erreur avalée** par une lecture (un `catch` qui rend une valeur par
//   défaut) se voit quand même : chaque requête de la transaction partagée
//   porte un témoin posé avant celui de la lecture (`surveillerLesErreurs`),
//   et cette lecture est rejouée aussi. Une écriture tentée puis avalée
//   s'écrit donc, comme avant ;
// - **la transaction ne se referme qu'une fois rendue la dernière lecture**
//   commencée dedans, même oubliée par l'écran (`enCours`). Sans cela, une
//   lecture en retard écrirait sur une connexion rendue au pool, donc dans la
//   transaction d'un autre, sous le contexte d'une autre entreprise.
//
// Ce qui n'y entre pas : un appel extérieur (URSSAF, banque) et une écriture
// volontaire. Ils tiendraient la connexion ouverte pour rien, ou seraient
// rejoués : on les laisse hors de `lireLEcran`.
//
// **Ce qui ne passe pas d'une lecture à l'autre** : un réglage posé par une
// lecture (`set_config`) vivrait jusqu'à la fin de la transaction partagée.
// Aucun dépôt appelé par `withEntreprise` ne pose `app.utilisateur_id` : ceux
// qui le font ouvrent leur propre `db.transaction` (vérifié le 7 décembre 2026,
// `scripts/test-lecture-d-ecran-db.ts` le tient).
// ═══════════════════════════════════════════════════════════════════════════

type LectureDEcran = {
  utilisateurId: string;
  entrepriseId: string;
  tx: DbOrTx;
  /** Une erreur de la base l'a abîmée : plus rien n'y lit, et ce qui y finit se rejoue. */
  brisee: boolean;
  /** Ce que Postgres dit de la transaction, en plus de ce qu'on a vu passer. */
  enEchec: () => boolean;
  /** L'écran a fini : ce qui arrive maintenant ouvre sa propre transaction. */
  fermee: boolean;
  enCours: Set<Promise<unknown>>;
};

const lectureEnCours = new AsyncLocalStorage<LectureDEcran>();

/**
 * Lit tout un écran dans une seule transaction en lecture seule. `fn` appelle
 * les dépôts comme d'habitude ; ceux qui passent par `withEntreprise` pour ce
 * même contexte y lisent sans rouvrir de transaction.
 */
export async function lireLEcran<T>(
  ctx: { utilisateurId: string; entrepriseId: string },
  fn: () => Promise<T>
): Promise<T> {
  // Déjà dans une lecture : on n'en ouvre pas une seconde, qui tiendrait une
  // connexion de plus pendant que la première attend.
  if (lectureEnCours.getStore()) return fn();
  const ouverture = { faite: false };
  try {
    return await transactionDeLEntreprise(
      ctx.utilisateurId,
      ctx.entrepriseId,
      async (tx) => {
        ouverture.faite = true;
        const connexion = connexionDe(tx);
        if (!connexion) {
          // Sans la connexion, une erreur avalée passerait inaperçue : on ne
          // partage rien. `test-lecture-d-ecran-db` rougit si une montée de
          // version de drizzle en est la cause.
          logger.error("Lecture d'écran impossible à surveiller : chaque lecture ouvre sa transaction", {
            entrepriseId: ctx.entrepriseId,
          });
          return fn();
        }
        const lecture: LectureDEcran = {
          utilisateurId: ctx.utilisateurId,
          entrepriseId: ctx.entrepriseId,
          tx,
          brisee: false,
          enEchec: () => lecture.brisee || connexion.getTransactionStatus() === "E",
          fermee: false,
          enCours: new Set(),
        };
        const rendre = surveillerLesErreurs(connexion, () => {
          lecture.brisee = true;
        });
        try {
          return await lectureEnCours.run(lecture, fn);
        } finally {
          lecture.fermee = true;
          while (lecture.enCours.size > 0) await Promise.allSettled([...lecture.enCours]);
          rendre();
        }
      },
      {},
      { accessMode: "read only" }
    );
  } catch (e) {
    if (ouverture.faite) throw e;
    // L'ouverture a échoué (accès refusé, compte fermé, base muette) : chaque
    // lecture repasse par sa propre porte, et rend l'erreur qu'elle rendait.
    // Les écrans qui distinguent ces refus les reçoivent donc à l'identique.
    return fn();
  }
}

function laLecturePeutServir(
  lecture: LectureDEcran,
  utilisateurId: string,
  entrepriseId: string,
  options: OptionsEntreprise
): boolean {
  return (
    !lecture.fermee &&
    !lecture.brisee &&
    lecture.utilisateurId === utilisateurId &&
    lecture.entrepriseId === entrepriseId &&
    // Toute option, présente ou à venir, est un geste qui écrit : il garde sa
    // propre transaction plutôt que d'y être relu un jour par erreur.
    !Object.values(options).some(Boolean) &&
    !lecture.enEchec()
  );
}

async function dansLaLecture<T>(
  lecture: LectureDEcran,
  fn: (tx: DbOrTx) => Promise<T>
): Promise<{ servie: true; valeur: T } | { servie: false }> {
  const essai = (async (): Promise<{ servie: true; valeur: T } | { servie: false }> => {
    try {
      const valeur = await fn(lecture.tx);
      if (!lecture.enEchec()) return { servie: true, valeur };
    } catch (e) {
      if (!vientDeLaBase(e) && !lecture.enEchec()) throw e;
    }
    lecture.brisee = true;
    return { servie: false };
  })();
  lecture.enCours.add(essai);
  try {
    return await essai;
  } finally {
    lecture.enCours.delete(essai);
  }
}

/** Une erreur rendue par Postgres ou par la connexion porte un code. */
function vientDeLaBase(e: unknown): boolean {
  const codes = [(e as { code?: unknown })?.code, (e as { cause?: { code?: unknown } })?.cause?.code];
  return codes.some((c) => typeof c === "string" && c.length > 0);
}

type Connexion = {
  query: (...args: unknown[]) => unknown;
  getTransactionStatus: () => unknown;
};

/**
 * La connexion de `pg` sous la transaction : drizzle ne la montre pas, d'où le
 * chemin par sa session. Rend `null` si elle n'est plus lisible.
 */
function connexionDe(tx: DbOrTx): Connexion | null {
  const client = (tx as unknown as { _?: { session?: { client?: Partial<Connexion> } } })._?.session?.client;
  if (!client || typeof client.query !== "function" || typeof client.getTransactionStatus !== "function") return null;
  return client as Connexion;
}

/**
 * **Toute erreur de la base, vue AVANT que la lecture puisse l'avaler.**
 *
 * L'état que Postgres annonce (« E », transaction abîmée) arrive dans le
 * message qui suit l'erreur, et une lecture qui l'attrape peut rendre la main
 * avant qu'il soit lu : une écriture tentée puis avalée se serait perdue. On
 * pose donc un témoin sur chaque requête de la transaction partagée, attaché
 * avant celui de la lecture, et rendu à la connexion avant qu'elle retourne au
 * pool.
 */
function surveillerLesErreurs(connexion: Connexion, surErreur: () => void): () => void {
  // Celle qu'on remplace est toujours propre à la connexion : sa file, posée à
  // sa naissance (`une-requete-a-la-fois.ts`). C'est elle qu'on lui rend.
  const query = connexion.query;
  connexion.query = function (this: unknown, ...args: unknown[]) {
    const reponse = query.apply(this, args);
    if (reponse instanceof Promise) reponse.then(undefined, surErreur);
    return reponse;
  };
  return () => {
    connexion.query = query;
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// L'ADHÉSION LUE UNE FOIS PAR RENDU — 24 décembre 2026.
//
// Sa plainte du même jour : *« les écrans vos clients, quand je clique sur un
// client, Ma TVA, mon comptable, Réglages : hyper lent »*. Mesuré
// (`docs/lot-ecrans-sans-ceremonie.md`) : sur Ma TVA, 46 transactions relisaient
// chacune la même adhésion, pour la même personne et la même entreprise, dans
// le même rendu. En ligne, chaque aller coûte environ quatre millisecondes.
//
// **La mémoire est celle de React (`cache()`), et c'est ce qui la rend sûre.**
// Elle ne vit que dans la requête d'un rendu : hors d'elle, React donne une
// mémoire neuve à chaque appel (`resolveRequest`, `react-server-dom-webpack-
// server.node.production.js`). Une action serveur, une route d'API, un script
// relisent donc à chaque transaction, comme avant (`ARCHITECTURE.md` §667, la
// note sur `getCurrentCtx`). L'objection du 7 décembre (« une action qui change
// l'abonnement puis relit verrait l'ancien ») ne peut donc pas se produire :
// le rendu qui suit une action repart d'une mémoire vide.
//
// **Un `after()` lancé par un rendu, lui, la réutilise** (la documentation de
// Next, `after.md`, « The callback reuses values already computed during the
// render ») : la ligne lue au début du rendu sert encore quelques secondes plus
// tard. Ce qui en décide (fermeture, lecture seule) se recalcule toujours à
// l'heure de la transaction ; seul un changement d'adhésion survenu dans ces
// secondes-là ne se verrait qu'à la requête suivante.
//
// **Seule la ligne est gardée, jamais la décision** : la fermeture, la lecture
// seule et les options se recalculent à chaque transaction, sur l'heure de
// chacune (`transactionDeLEntreprise`).
//
// **Une lecture qui échoue n'est pas partagée** : la transaction qui attendait
// celle d'une autre relit dans la sienne, et rend sa propre erreur.
// ═══════════════════════════════════════════════════════════════════════════

type Adhesion = Awaited<ReturnType<typeof lireLAdhesion>>;

const adhesionDuRendu = cache((_utilisateurId: string, _entrepriseId: string): { lue?: Promise<Adhesion> } => ({}));

async function lireLAdhesion(tx: DbOrTx, utilisateurId: string, entrepriseId: string) {
  const [adhesion] = await tx
    .select({
      id: membresEntreprise.id,
      role: membresEntreprise.role,
      statut: abonnements.statut,
      periodeFin: abonnements.periodeFin,
      miseEnDemeureLe: abonnements.miseEnDemeureLe,
      fermetureDemandeeLe: entreprises.fermetureDemandeeLe,
      fermetureLe: entreprises.fermetureLe,
      resteEffaceLe: entreprises.resteEffaceLe,
    })
    .from(membresEntreprise)
    .innerJoin(entreprises, eq(entreprises.id, membresEntreprise.entrepriseId))
    .leftJoin(abonnements, eq(abonnements.entrepriseId, membresEntreprise.entrepriseId))
    .where(
      and(eq(membresEntreprise.utilisateurId, utilisateurId), eq(membresEntreprise.entrepriseId, entrepriseId))
    )
    .limit(1);
  return adhesion;
}

function adhesionDe(tx: DbOrTx, utilisateurId: string, entrepriseId: string): Promise<Adhesion> {
  const memoire = adhesionDuRendu(utilisateurId, entrepriseId);
  if (memoire.lue) return memoire.lue.then(undefined, () => lireLAdhesion(tx, utilisateurId, entrepriseId));
  const lue = lireLAdhesion(tx, utilisateurId, entrepriseId);
  memoire.lue = lue;
  return lue;
}

async function transactionDeLEntreprise<T>(
  utilisateurId: string,
  entrepriseId: string,
  fn: (tx: DbOrTx) => Promise<T>,
  options: OptionsEntreprise,
  config?: PgTransactionConfig
): Promise<T> {
  return db.transaction(async (tx) => {
    // Contexte RLS — SET LOCAL n'accepte pas de paramètre lié côté protocole
    // Postgres ; set_config(), lui, est un appel de fonction normal, paramétrable.
    // L'auteur, sous un nom qu'AUCUNE politique ne lit : poser
    // `app.utilisateur_id` ici ouvrirait les tables cloisonnées par personne
    // dans toutes les transactions. Il ne sert qu'au journal des paiements, qui
    // écrit qui a fait le geste (migration 0204).
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${entrepriseId}, true), set_config('app.auteur_id', ${utilisateurId}, true)`);

    // **L'adhésion et l'abonnement en UNE requête**, pas deux : cette fonction
    // ouvre chaque transaction de l'application, et un aller-retour de plus ici
    // se paie sur tous les écrans. L'abonnement est en jointure externe — la
    // plupart des entreprises n'en ont pas, et elles ne doivent rien sentir.
    // La fermeture du compte vient dans la même requête, pour la même raison.
    const adhesion = await adhesionDe(tx, utilisateurId, entrepriseId);

    if (!adhesion) {
      throw new AccesRefuseError(utilisateurId, entrepriseId);
    }

    const maintenant = new Date();
    const ferme = compteFerme(
      { demandeeLe: adhesion.fermetureDemandeeLe, effectiveLe: adhesion.fermetureLe, resteEffaceLe: adhesion.resteEffaceLe },
      maintenant
    );
    if (ferme && adhesion.role !== "proprietaire") {
      logger.warn("Accès refusé : compte fermé, réservé au patron", { entrepriseId });
      throw new CompteFermeError(utilisateurId, entrepriseId);
    }

    const abonnementFerme =
      !options.pourSortirDeLEssai &&
      adhesion.statut !== null &&
      enLectureSeule(
        { statut: adhesion.statut, periodeFin: adhesion.periodeFin, miseEnDemeureLe: adhesion.miseEnDemeureLe },
        maintenant
      );
    const lectureSeule = abonnementFerme || (ferme && !options.pourSortirDeLEssai && !options.pourRouvrirLeCompte);

    if (!lectureSeule || options.pourNoterUneSortie) return fn(tx);

    // Passer en lecture seule est permis à tout moment d'une transaction ;
    // c'est le sens inverse que Postgres refuse après la première requête.
    await tx.execute(sql`SET TRANSACTION READ ONLY`);
    try {
      return await fn(tx);
    } catch (e) {
      if (!estUnRefusDeLectureSeule(e)) throw e;
      // Rendre le refus bavard AVANT de le lever : sans cette ligne, un « ça ne
      // marche pas » chez lui n'aurait aucune trace à lire (`AGENTS.md`).
      logger.warn("Écriture refusée : lecture seule (essai terminé, abonnement résilié, impayé après mise en demeure, ou compte fermé)", { entrepriseId, ferme });
      throw new LectureSeuleError(entrepriseId);
    }
  }, config);
}
