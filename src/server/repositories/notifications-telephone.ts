import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "../db/client";
import { abonnementsNotifications, chantiers, devis, entreprises, envoisDevis, notificationsPoussees } from "../db/schema";
import { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import { getEnv } from "../env";
import { logger } from "../logger";
import { envoyerAuNavigateur, type IssueDEnvoi } from "../notifications/web-push";
import type { Ctx } from "./context";
import { envoisCaducs } from "./envois-devis";
import { rappelsEnCours } from "./rappels";
import {
  MESSAGE_D_ESSAI,
  TYPES_TELEPHONE,
  aPousser,
  abonnementRecevable,
  choixRecevable,
  estTypeTelephone,
  heureDePousserLesRappels,
  messageDeLaCarte,
  messageDesRappels,
  type AbonnementTelephone,
  type MessageTelephone,
  type TypeTelephone,
} from "../../lib/notifications-telephone";
import { accordVersCarte, caducVersCarte, rappelAffiche, rappelVersCarte, versCarte } from "../../lib/cartes-de-l-accueil";
import { avecCivilite } from "../../lib/civilite";
import { finDuDelai } from "../../lib/accord-avant-le-delai";

/**
 * LES NOTIFICATIONS SUR LE TÉLÉPHONE, côté base (sa planche du 8 décembre
 * 2026, codée le 9). **Aucun SMS** : sa décision du 9 décembre.
 *
 * Deux portes, et elles ne se ressemblent pas :
 *   · ce que LUI règle depuis « Réglages › Notifications » passe par
 *     `withEntreprise`, comme tout geste d'un compte : abonner ce téléphone,
 *     choisir ce qui sonne, s'envoyer un essai ;
 *   · ce qui SONNE part sans lui : la réponse d'un client (personne n'est
 *     connecté, c'est le client qui agit) et la tournée des rappels (personne
 *     non plus). Le contexte d'entreprise se pose alors depuis une ligne de la
 *     base, jamais depuis une valeur reçue, comme `impayes.ts` le fait.
 *
 * **Le réseau ne s'ouvre jamais dans une transaction** : un service d'Apple qui
 * met dix secondes à répondre tiendrait sinon une connexion de la base pendant
 * dix secondes, à chaque réponse de client. On lit, on ferme, on envoie, puis
 * on rouvre pour oublier les abonnements morts.
 */

/**
 * Combien d'appareils une entreprise garde. Au-delà, le plus ancien s'oublie :
 * sans plafond, un compte qui s'abonnerait mille fois ferait partir mille
 * requêtes à chaque réponse de client. Dix couvre un patron, son associé et
 * leurs téléphones changés.
 */
const APPAREILS_MAX = 10;

/** Ce que l'écran a besoin de savoir pour se dessiner. */
export type EtatTelephone = {
  /** La clé publique que le navigateur reçoit en s'abonnant ; absente, rien ne peut s'activer. */
  clePublique: string | null;
  choix: TypeTelephone[];
};

export async function lireEtatTelephone(ctx: Ctx): Promise<EtatTelephone> {
  const choix = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLeChoix(tx, ctx.entrepriseId));
  return { clePublique: getEnv().vapid?.publique ?? null, choix };
}

export async function ecrireChoixTelephone(ctx: Ctx, brut: unknown): Promise<TypeTelephone[]> {
  const choix = choixRecevable(brut);
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.update(entreprises).set({ notificationsTelephone: choix }).where(eq(entreprises.id, ctx.entrepriseId))
  );
  return choix;
}

/**
 * Ce téléphone a dit oui : on le garde. Rejouer l'abonnement d'un téléphone
 * déjà connu ne crée rien de plus (l'appareil est unique par entreprise), et
 * c'est ce que fait l'écran à chaque ouverture pour rester d'accord avec le
 * navigateur.
 *
 * @returns `false` si ce que le navigateur a rendu ne se garde pas.
 */
export async function abonnerCeTelephone(ctx: Ctx, brut: unknown): Promise<boolean> {
  const abonnement = abonnementRecevable(brut);
  if (!abonnement) return false;
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .insert(abonnementsNotifications)
      .values({
        entrepriseId: ctx.entrepriseId,
        utilisateurId: ctx.utilisateurId,
        endpoint: abonnement.endpoint,
        cleP256dh: abonnement.p256dh,
        cleAuth: abonnement.auth,
      })
      .onConflictDoUpdate({
        target: [abonnementsNotifications.entrepriseId, abonnementsNotifications.endpoint],
        set: { utilisateurId: ctx.utilisateurId, cleP256dh: abonnement.p256dh, cleAuth: abonnement.auth },
      });
    const gardes = await tx
      .select({ id: abonnementsNotifications.id })
      .from(abonnementsNotifications)
      .where(eq(abonnementsNotifications.entrepriseId, ctx.entrepriseId))
      .orderBy(sql`${abonnementsNotifications.creeLe} DESC`)
      .limit(APPAREILS_MAX);
    await tx.delete(abonnementsNotifications).where(
      and(
        eq(abonnementsNotifications.entrepriseId, ctx.entrepriseId),
        notInArray(
          abonnementsNotifications.id,
          gardes.map((g) => g.id)
        )
      )
    );
  });
  return true;
}

/** Ce téléphone ne veut plus rien recevoir. L'accueil, lui, garde tout. */
export async function desabonnerCeTelephone(ctx: Ctx, endpoint: string): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .delete(abonnementsNotifications)
      .where(and(eq(abonnementsNotifications.entrepriseId, ctx.entrepriseId), eq(abonnementsNotifications.endpoint, endpoint)))
  );
}

/**
 * « M'envoyer un essai » : à CE téléphone seulement, quel que soit le choix
 * des types. Un téléphone que le serveur ne connaît pas ne reçoit rien.
 */
export async function envoyerUnEssai(ctx: Ctx, endpoint: string): Promise<IssueDEnvoi | { issue: "inconnu" } | { issue: "sans-cles" }> {
  const cles = getEnv().vapid;
  if (!cles) return { issue: "sans-cles" };
  const [abonnement] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    lireLesAppareils(tx, ctx.entrepriseId, endpoint)
  );
  if (!abonnement) return { issue: "inconnu" };
  const issue = await envoyerAuNavigateur(abonnement, MESSAGE_D_ESSAI, cles, { urgence: "high" });
  if (issue.issue === "perime") await desabonnerCeTelephone(ctx, endpoint);
  if (issue.issue === "refuse") logger.warn("Essai de notification refusé par le service", { statut: issue.statut, detail: issue.detail });
  return issue;
}

/**
 * La réponse d'un client, sur le téléphone de son artisan : « Correction
 * demandée », « Devis accepté »… Les mots de la carte de l'accueil
 * (`versCarte`), le chantier et le client, jamais ce que le client a écrit.
 *
 * Appelée APRÈS la réponse (`after()`), et ne lève jamais : une notification
 * qui ne part pas ne doit pas faire croire au client que sa réponse est perdue.
 */
export async function pousserLaReponseDuClient(jeton: string): Promise<void> {
  await pousserDepuisLeJeton(jeton, "réponse", async (tx, envoiId) => {
    const [ligne] = await tx
      .select({
        envoiId: envoisDevis.id,
        chantierId: envoisDevis.chantierId,
        chantierNom: chantiers.nom,
        reponse: envoisDevis.reponse,
        responduAt: envoisDevis.responduAt,
        dateRetenue: envoisDevis.dateRetenue,
        dateContreProposee: envoisDevis.dateContreProposee,
        precisionClient: envoisDevis.precisionClient,
        joursSouhaites: envoisDevis.joursSouhaites,
        datePlanifiee: chantiers.datePlanifiee,
        clientNom: devis.clientNom,
        clientCivilite: devis.clientCivilite,
      })
      .from(envoisDevis)
      .innerJoin(chantiers, eq(envoisDevis.chantierId, chantiers.id))
      .innerJoin(devis, eq(envoisDevis.devisId, devis.id))
      .where(eq(envoisDevis.id, envoiId))
      .limit(1);
    if (!ligne?.reponse) return null;
    const { clientNom, clientCivilite, ...n } = ligne;
    const carte = versCarte({ ...n, reponse: ligne.reponse as "acceptee" | "refusee" | "correction" });
    return messageDeLaCarte(carte, avecCivilite(clientNom, clientCivilite) || null);
  });
}

/** « Date confirmée » ou « Préfère attendre » : sa réponse à la question des 14 jours. */
export async function pousserLAccordDuClient(jeton: string): Promise<void> {
  await pousserDepuisLeJeton(jeton, "accord", async (tx, envoiId) => {
    const [l] = await tx
      .select({
        envoiId: envoisDevis.id,
        chantierId: envoisDevis.chantierId,
        chantierNom: chantiers.nom,
        reponse: envoisDevis.accordReponse,
        jour: envoisDevis.accordDemandePour,
        responduAt: envoisDevis.responduAt,
        reponduAt: envoisDevis.accordReponduAt,
        clientNom: devis.clientNom,
        clientCivilite: devis.clientCivilite,
      })
      .from(envoisDevis)
      .innerJoin(chantiers, eq(envoisDevis.chantierId, chantiers.id))
      .innerJoin(devis, eq(envoisDevis.devisId, devis.id))
      .where(eq(envoisDevis.id, envoiId))
      .limit(1);
    if (!l?.reponse || !l.jour || !l.responduAt || !l.reponduAt) return null;
    const qui = avecCivilite(l.clientNom, l.clientCivilite) || null;
    const carte = accordVersCarte({
      envoiId: l.envoiId,
      chantierId: l.chantierId,
      chantierNom: l.chantierNom,
      qui: qui ?? "Votre client",
      reponse: l.reponse,
      jour: l.jour,
      fin: finDuDelai(l.responduAt),
      reponduAt: l.reponduAt,
    });
    return messageDeLaCarte(carte, qui);
  });
}

/**
 * Le chemin commun aux deux réponses : retrouver l'entreprise par le jeton
 * (sous sa propre politique), puis lire, sous le contexte de CETTE entreprise
 * déduite de la ligne, la carte, le choix et les appareils.
 */
async function pousserDepuisLeJeton(
  jeton: string,
  quoi: string,
  message: (tx: DbOrTx, envoiId: string) => Promise<MessageTelephone | null>
): Promise<void> {
  try {
    const cles = getEnv().vapid;
    if (!cles || !jeton) return;
    const envoi = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.jeton_envoi', ${jeton}, true)`);
      const [e] = await tx
        .select({ id: envoisDevis.id, entrepriseId: envoisDevis.entrepriseId })
        .from(envoisDevis)
        .where(eq(envoisDevis.jeton, jeton))
        .limit(1);
      return e ?? null;
    });
    if (!envoi) return;
    const lu = await sousLEntreprise(envoi.entrepriseId, async (tx) => {
      const choix = await lireLeChoix(tx, envoi.entrepriseId);
      if (!choix.includes("reponse-devis")) return null;
      const appareils = await lireLesAppareils(tx, envoi.entrepriseId);
      if (appareils.length === 0) return null;
      const m = await message(tx, envoi.id);
      return m ? { appareils, message: m } : null;
    });
    if (!lu) return;
    await envoyerATous(envoi.entrepriseId, lu.appareils, lu.message, "high");
  } catch (erreur) {
    // Journalisé, jamais levé : le client a déjà sa confirmation, et la carte
    // est sur l'accueil de son artisan quoi qu'il arrive ici.
    logger.error(`Notification de la ${quoi} du client non partie`, { erreur: erreur instanceof Error ? erreur.message : String(erreur) });
  }
}

/** Ce que la tournée a fait, pour le journal du planificateur. */
export type BilanTournee = { horsHeures: true } | { horsHeures: false; entreprises: number; parties: number };

/**
 * LA TOURNÉE DES RAPPELS, toutes les heures : ce qui vient d'apparaître sur
 * l'accueil et que l'entreprise a choisi de faire sonner.
 *
 * Les cartes sont celles de l'accueil, calculées par les mêmes fonctions
 * (`rappelsEnCours`, `envoisCaducs`) sous le compte qui a abonné le téléphone :
 * un rappel qu'un « J'ai vu » a fait taire se tait aussi ici. Rien entre 20 h et
 * 8 h (`heureDePousserLesRappels`) : un rappel décrit une situation qui dure,
 * il attend le matin.
 */
export async function tourneeDesNotifications(maintenant: Date = new Date()): Promise<BilanTournee> {
  if (!heureDePousserLesRappels(maintenant)) return { horsHeures: true };
  const cles = getEnv().vapid;
  if (!cles) return { horsHeures: false, entreprises: 0, parties: 0 };

  // Les seules entreprises qui ont choisi au moins un type que la tournée
  // pousse : par défaut, aucune (seules les réponses sonnent, et elles partent
  // à l'instant). `entreprises` n'est pas sous RLS, sa liste se lit sans contexte.
  const sonnentEnTournee = TYPES_TELEPHONE.filter((t) => t !== "reponse-devis");
  const comptes = await db
    .select({ id: entreprises.id })
    .from(entreprises)
    .where(sql`${entreprises.notificationsTelephone} && ARRAY[${sql.join(sonnentEnTournee.map((t) => sql`${t}`), sql`, `)}]::text[]`);

  let parties = 0;
  for (const { id } of comptes) {
    try {
      parties += await tourneeDeLEntreprise(id, maintenant);
    } catch (erreur) {
      // Une entreprise qui échoue est reprise à la tournée suivante, sans
      // arrêter les autres.
      logger.error("Tournée des notifications : une entreprise a échoué", {
        entrepriseId: id,
        erreur: erreur instanceof Error ? erreur.message : String(erreur),
      });
    }
  }
  return { horsHeures: false, entreprises: comptes.length, parties };
}

async function tourneeDeLEntreprise(entrepriseId: string, maintenant: Date): Promise<number> {
  const etat = await sousLEntreprise(entrepriseId, async (tx) => {
    const [reglage] = await tx
      .select({ choix: entreprises.notificationsTelephone, rythme: entreprises.rappelFactureRythmeJours })
      .from(entreprises)
      .where(eq(entreprises.id, entrepriseId))
      .limit(1);
    const appareils = await lireLesAppareils(tx, entrepriseId);
    const dejaPoussees = await tx
      .select({ cle: notificationsPoussees.cle, le: notificationsPoussees.pousseeLe })
      .from(notificationsPoussees)
      .where(eq(notificationsPoussees.entrepriseId, entrepriseId));
    return { reglage, appareils, dejaPoussees };
  });
  if (!etat.reglage || etat.appareils.length === 0) return 0;
  const choix = new Set(choixRecevable(etat.reglage.choix));

  // Le compte qui a abonné le dernier appareil : il voit l'accueil que la
  // tournée doit raconter, avec ses « J'ai vu ».
  const ctx: Ctx = { utilisateurId: etat.appareils[0].utilisateurId, entrepriseId };
  const [rappels, caducs] = await Promise.all([
    rappelsEnCours(ctx, maintenant),
    choix.has("devis-caduc") ? envoisCaducs(ctx, maintenant) : [],
  ]);

  const courantes: { cle: string; type: TypeTelephone; message: MessageTelephone }[] = [];
  for (const r of rappels) {
    if (!estTypeTelephone(r.genre) || !choix.has(r.genre)) continue;
    const carte = rappelVersCarte(rappelAffiche(r, maintenant));
    courantes.push({ cle: carte.envoiId, type: r.genre, message: messageDeLaCarte(carte, null) });
  }
  for (const e of caducs) {
    const carte = caducVersCarte(e);
    courantes.push({ cle: `caduc-${carte.envoiId}`, type: "devis-caduc", message: messageDeLaCarte(carte, null) });
  }

  const { nouvelles, perimees } = aPousser({
    courantes,
    dejaPoussees: new Map(etat.dejaPoussees.map((d) => [d.cle, d.le])),
    maintenant,
    rythmeFactureJours: etat.reglage.rythme,
  });
  const aDire = courantes.filter((c) => nouvelles.includes(c.cle));
  const message = messageDesRappels(aDire.map((c) => c.message));
  const parties = message ? await envoyerATous(entrepriseId, etat.appareils, message, "normal") : 0;

  // Retenu seulement s'il est parti quelque part : un service injoignable ce
  // matin, et la tournée suivante réessaie au lieu de se taire pour toujours.
  const retenues = parties > 0 ? aDire.map((c) => c.cle) : [];
  if (retenues.length > 0 || perimees.length > 0) {
    await sousLEntreprise(entrepriseId, async (tx) => {
      if (perimees.length > 0) {
        await tx
          .delete(notificationsPoussees)
          .where(and(eq(notificationsPoussees.entrepriseId, entrepriseId), inArray(notificationsPoussees.cle, perimees)));
      }
      if (retenues.length > 0) {
        await tx
          .insert(notificationsPoussees)
          .values(retenues.map((cle) => ({ entrepriseId, cle, pousseeLe: maintenant })))
          .onConflictDoUpdate({
            target: [notificationsPoussees.entrepriseId, notificationsPoussees.cle],
            set: { pousseeLe: maintenant },
          });
      }
    });
  }
  return parties;
}

/**
 * Envoie à chaque appareil de l'entreprise, puis oublie ceux qui n'existent
 * plus. Un refus se journalise avec son code : c'est ce qu'on lira le jour où
 * il dira « mon téléphone ne sonne pas ».
 *
 * @returns le nombre d'appareils atteints.
 */
async function envoyerATous(
  entrepriseId: string,
  appareils: readonly (AbonnementTelephone & { id: string })[],
  message: MessageTelephone,
  urgence: "normal" | "high"
): Promise<number> {
  const cles = getEnv().vapid;
  if (!cles) return 0;
  const issues = await Promise.all(appareils.map((a) => envoyerAuNavigateur(a, message, cles, { urgence })));
  const morts = appareils.filter((_, i) => issues[i].issue === "perime").map((a) => a.id);
  issues.forEach((issue) => {
    if (issue.issue === "refuse") {
      logger.warn("Notification refusée par le service", { entrepriseId, statut: issue.statut, detail: issue.detail });
    }
  });
  if (morts.length > 0) {
    await sousLEntreprise(entrepriseId, (tx) =>
      tx
        .delete(abonnementsNotifications)
        .where(and(eq(abonnementsNotifications.entrepriseId, entrepriseId), inArray(abonnementsNotifications.id, morts)))
    );
  }
  return issues.filter((i) => i.issue === "parti").length;
}

/**
 * Une transaction sous le contexte d'UNE entreprise, pour ce qui sonne sans
 * personne de connecté. L'identifiant vient toujours d'une ligne de la base
 * (un envoi retrouvé par son jeton, la liste des entreprises), jamais d'une
 * valeur reçue.
 */
function sousLEntreprise<T>(entrepriseId: string, fn: (tx: DbOrTx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${entrepriseId}, true)`);
    return fn(tx);
  });
}

async function lireLeChoix(tx: DbOrTx, entrepriseId: string): Promise<TypeTelephone[]> {
  const [ligne] = await tx
    .select({ choix: entreprises.notificationsTelephone })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .limit(1);
  return choixRecevable(ligne?.choix);
}

/** Les appareils de l'entreprise, le plus récent d'abord ; un seul si `endpoint` est donné. */
async function lireLesAppareils(
  tx: DbOrTx,
  entrepriseId: string,
  endpoint?: string
): Promise<(AbonnementTelephone & { id: string; utilisateurId: string })[]> {
  const lignes = await tx
    .select({
      id: abonnementsNotifications.id,
      utilisateurId: abonnementsNotifications.utilisateurId,
      endpoint: abonnementsNotifications.endpoint,
      p256dh: abonnementsNotifications.cleP256dh,
      auth: abonnementsNotifications.cleAuth,
    })
    .from(abonnementsNotifications)
    .where(
      endpoint === undefined
        ? eq(abonnementsNotifications.entrepriseId, entrepriseId)
        : and(eq(abonnementsNotifications.entrepriseId, entrepriseId), eq(abonnementsNotifications.endpoint, endpoint))
    )
    .orderBy(sql`${abonnementsNotifications.creeLe} DESC`, asc(abonnementsNotifications.id));
  return lignes;
}
