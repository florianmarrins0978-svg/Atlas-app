import { and, desc, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm";
import { chantiers, clients, devis, envoisDevis } from "../db/schema";
import { withEntreprise } from "../db/with-entreprise";
import type { Ctx } from "./context";
import { nomAvecForme } from "../../lib/formes-juridiques";
import type { CiviliteClient } from "../../lib/civilite";
import { parTelephone, type CanalClient } from "../../lib/canal-client";
import {
  accordADemander,
  accordAuPlanning,
  finDuDelai,
  type AccordAuPlanning,
  type DecisionDAccord,
  type EnvoiPourLAccord,
} from "../../lib/accord-avant-le-delai";
import { avecCivilite } from "../../lib/civilite";
import type { Creneau } from "../../lib/disponibilites";
import { jourIso } from "../../lib/jour";

type Tx = Parameters<Parameters<typeof withEntreprise>[2]>[0];

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * LA FEUILLE « COMMENCER LE JEUDI 10 ? », CÔTÉ BASE — sa planche du
 * 8 décembre 2026. Les règles : `src/lib/accord-avant-le-delai.ts`.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * **Jugée par le seul écrivain des créneaux** (`ecrireLesCreneaux`), et c'est
 * tout l'intérêt : poser depuis « Sans date », déplacer, reposer une
 * demi-journée, changer son moment, la dictée de l'assistant. Cinq portes
 * mènent un chantier sur un jour ; une condition recopiée dans chacune aurait
 * oublié la sixième (`CLAUDE.md` §3). Ce qui se juge, c'est le PREMIER jour
 * où il est posé après le geste, et rien d'autre.
 *
 * **Le refus se LÈVE ici, il se rend en valeur plus haut** : c'est le seul
 * moyen d'arrêter le geste dans la transaction qui l'écrit, avant que rien ne
 * soit posé. Chaque action le rattrape et le rend à l'écran, qui ouvre la
 * feuille (`AGENTS.md`, piège 0 ter). Même forme que
 * `DeplanificationImpossibleError`.
 *
 * **Sa décision s'écrit DANS la même transaction que la pose.** Écrite avant,
 * dans une autre, elle survivrait à une pose qui échoue : « sans son accord »
 * resterait noté pour un chantier jamais posé, et la question ne reviendrait
 * plus.
 */

/** Ce que la feuille écrit : le jour touché, la fin du délai, et son nom. */
export type AccordAProposer = {
  /** Le premier jour où il serait posé, « AAAA-MM-JJ ». */
  jour: string;
  /** Le dernier jour de son délai. */
  fin: string;
  /** « Mme Aubry », comme le devis la nomme. */
  qui: string;
};

export class AccordADeciderError extends Error {
  constructor(readonly accord: AccordAProposer) {
    super("accord_a_decider");
    this.name = "AccordADeciderError";
  }
}

/**
 * Le dernier envoi du chantier, tel que la règle le lit — ou `null`.
 *
 * **Le dernier, et verrouillé** : c'est lui que le client a dans les mains, et
 * sa réponse à la question peut arriver pendant ce geste. Sans le verrou, sa
 * confirmation et « sans son accord » s'écriraient ensemble.
 */
export async function lireLAccordDuChantier(tx: Tx, chantierId: string) {
  const [e] = await tx
    .select({
      id: envoisDevis.id,
      reponse: envoisDevis.reponse,
      responduAt: envoisDevis.responduAt,
      demarrageAnticipe: envoisDevis.demarrageAnticipe,
      poseSansAccordLe: envoisDevis.poseSansAccordLe,
      accordDemandeLe: envoisDevis.accordDemandeLe,
      accordDemandePour: envoisDevis.accordDemandePour,
      accordReponse: envoisDevis.accordReponse,
      sousTraitance: devis.autoliquidation,
      clientNom: devis.clientNom,
      clientCivilite: devis.clientCivilite,
    })
    .from(envoisDevis)
    .innerJoin(devis, eq(devis.id, envoisDevis.devisId))
    .where(eq(envoisDevis.chantierId, chantierId))
    .orderBy(desc(envoisDevis.envoyeAt))
    .limit(1)
    .for("update", { of: envoisDevis });
  if (!e) return null;
  const envoi: EnvoiPourLAccord & { id: string; qui: string } = {
    id: e.id,
    reponse: e.reponse,
    responduAt: e.responduAt,
    demarrageAnticipe: e.demarrageAnticipe,
    sousTraitance: e.sousTraitance,
    poseSansAccordLe: e.poseSansAccordLe,
    accordDemandeLe: e.accordDemandeLe,
    accordDemandePour: e.accordDemandePour,
    accordReponse: e.accordReponse,
    qui: avecCivilite(e.clientNom, e.clientCivilite) || "Votre client",
  };
  return envoi;
}

/**
 * Le geste peut-il poser le chantier sur ces demi-journées ?
 *
 * Rien ne se passe hors du délai, pour une entreprise, ou une fois la question
 * réglée. Sinon : sans `decision`, le geste s'arrête et la feuille s'ouvre ;
 * avec, elle s'écrit, et la pose continue.
 *
 * **Une décision qui n'est plus nécessaire ne s'écrit pas** : elle a pu
 * confirmer entre l'ouverture de la feuille et l'appui. « Sans son accord »
 * noté par-dessus son accord mentirait sur ce qui s'est passé.
 */
export async function trancherLAccord(
  tx: Tx,
  qui: { utilisateurId?: string | null },
  chantierId: string,
  poses: readonly Creneau[],
  decision: DecisionDAccord | undefined,
  maintenant: Date = new Date()
): Promise<void> {
  if (poses.length === 0) return;
  const premierJour = poses.map((c) => c.jour as string).sort()[0];
  const envoi = await lireLAccordDuChantier(tx, chantierId);
  if (!envoi || !accordADemander(envoi, premierJour)) return;
  if (!decision) {
    throw new AccordADeciderError({ jour: premierJour, fin: finDuDelai(envoi.responduAt!), qui: envoi.qui });
  }
  if (decision === "sans_accord") {
    await tx
      .update(envoisDevis)
      .set({ poseSansAccordLe: maintenant, poseSansAccordPar: qui.utilisateurId ?? null })
      .where(eq(envoisDevis.id, envoi.id));
    return;
  }
  // **Une demande neuve efface la réponse d'avant** : elle avait préféré
  // attendre, il repose le chantier et redemande. La carte de sa réponse
  // reviendra, pour celle-ci.
  await tx
    .update(envoisDevis)
    .set({
      accordDemandeLe: maintenant,
      accordDemandePour: premierJour,
      accordReponse: null,
      accordReponduAt: null,
      accordAdresseIp: null,
      accordAgentUtilisateur: null,
      accordVuParPatronAt: null,
    })
    .where(eq(envoisDevis.id, envoi.id));
}

/**
 * « Continuer sans son accord », depuis la feuille de l'attente : le chantier
 * est déjà posé, seule sa décision s'écrit. Rend `false` quand plus rien
 * n'attend (elle a répondu, ou il est déjà passé outre).
 */
export async function continuerSansAccordEnBase(
  tx: Tx,
  qui: { entrepriseId: string; utilisateurId: string },
  chantierId: string,
  maintenant: Date = new Date()
): Promise<boolean> {
  const envoi = await lireLAccordDuChantier(tx, chantierId);
  if (!envoi || envoi.reponse !== "acceptee" || envoi.accordDemandeLe === null || envoi.accordReponse !== null) {
    return false;
  }
  if (envoi.demarrageAnticipe || envoi.poseSansAccordLe !== null) return false;
  await tx
    .update(envoisDevis)
    .set({ poseSansAccordLe: maintenant, poseSansAccordPar: qui.utilisateurId })
    .where(and(eq(envoisDevis.id, envoi.id), eq(envoisDevis.entrepriseId, qui.entrepriseId)));
  return true;
}

/**
 * Le dernier envoi de chaque chantier dont l'accord peut encore se lire au
 * planning, par chantier.
 *
 * **Bornée aux réponses des quinze derniers jours** : passé son délai, plus
 * rien ne s'écrit (ni la ligne rouge, ni « après le 22 »). Mais c'est le
 * DERNIER envoi du chantier qui compte, pas le dernier accepté : un devis
 * renvoyé depuis repart sans question. La borne choisit donc les chantiers,
 * et l'ordre leur dernier envoi.
 */
export async function accordsDuPlanning(tx: Tx, entrepriseId: string, maintenant: Date = new Date()) {
  const recents = tx
    .select({ chantierId: envoisDevis.chantierId })
    .from(envoisDevis)
    .where(
      and(
        eq(envoisDevis.entrepriseId, entrepriseId),
        gte(envoisDevis.responduAt, new Date(maintenant.getTime() - 15 * 86_400_000))
      )
    );
  const lignes = await tx
    .selectDistinctOn([envoisDevis.chantierId], {
      chantierId: envoisDevis.chantierId,
      reponse: envoisDevis.reponse,
      responduAt: envoisDevis.responduAt,
      demarrageAnticipe: envoisDevis.demarrageAnticipe,
      poseSansAccordLe: envoisDevis.poseSansAccordLe,
      accordDemandeLe: envoisDevis.accordDemandeLe,
      accordDemandePour: envoisDevis.accordDemandePour,
      accordReponse: envoisDevis.accordReponse,
      sousTraitance: devis.autoliquidation,
      clientNom: devis.clientNom,
      clientCivilite: devis.clientCivilite,
    })
    .from(envoisDevis)
    .innerJoin(devis, eq(devis.id, envoisDevis.devisId))
    .where(and(eq(envoisDevis.entrepriseId, entrepriseId), inArray(envoisDevis.chantierId, recents)))
    .orderBy(envoisDevis.chantierId, desc(envoisDevis.envoyeAt));
  return new Map(
    lignes.map(({ chantierId, clientNom, clientCivilite, ...e }) => [
      chantierId,
      { ...e, qui: avecCivilite(clientNom, clientCivilite) || "Votre client" },
    ])
  );
}

/**
 * DE QUOI ÉCRIRE LE MESSAGE qui demande son accord — rien de plus.
 *
 * **Le message s'écrit dans son téléphone, pas ici** : il part de SA
 * messagerie, comme le devis (`ouvrirLaMessagerie`). Le serveur rend le lien,
 * le canal par lequel le devis lui est parvenu et le jour dont parle la
 * demande ; l'écran compose et ouvre.
 *
 * `null` quand aucune demande ne court : elle a répondu, ou il est passé
 * outre. « Renvoyer le message » n'a alors plus rien à renvoyer.
 */
export type DemandeDAccord = {
  jeton: string;
  canal: CanalClient;
  /** Le numéro ou l'adresse, tels qu'ils sont sur sa fiche ; vide s'il n'y en a pas. */
  destinataire: string;
  clientNom: string;
  clientCivilite: CiviliteClient | null;
  entrepriseNom: string;
  /** Le jour dont parle la demande, « AAAA-MM-JJ ». */
  jour: string;
};

export async function demandeDAccordDuChantier(ctx: Ctx, chantierId: string): Promise<DemandeDAccord | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [e] = await tx
      .select({
        jeton: envoisDevis.jeton,
        canal: envoisDevis.canal,
        reponse: envoisDevis.reponse,
        accordDemandeLe: envoisDevis.accordDemandeLe,
        accordDemandePour: envoisDevis.accordDemandePour,
        accordReponse: envoisDevis.accordReponse,
        poseSansAccordLe: envoisDevis.poseSansAccordLe,
        clientNom: devis.clientNom,
        clientCivilite: devis.clientCivilite,
        entrepriseNom: devis.entrepriseNom,
        entrepriseFormeJuridique: devis.entrepriseFormeJuridique,
        telephone: clients.telephone,
        email: clients.email,
        telephoneDuChantier: chantiers.telephone,
      })
      .from(envoisDevis)
      .innerJoin(devis, eq(devis.id, envoisDevis.devisId))
      .innerJoin(chantiers, eq(chantiers.id, envoisDevis.chantierId))
      .leftJoin(clients, eq(clients.id, chantiers.clientId))
      .where(and(eq(envoisDevis.chantierId, chantierId), eq(envoisDevis.entrepriseId, ctx.entrepriseId)))
      .orderBy(desc(envoisDevis.envoyeAt))
      .limit(1);
    if (!e || e.reponse !== "acceptee" || !e.accordDemandeLe || !e.accordDemandePour) return null;
    if (e.accordReponse !== null || e.poseSansAccordLe !== null) return null;
    // **Par où son devis lui est parvenu** : c'est le canal qu'elle lit, et
    // celui où elle retrouvera ce lien-là.
    const destinataire = parTelephone(e.canal)
      ? (e.telephone ?? e.telephoneDuChantier ?? "")
      : (e.email ?? "");
    return {
      jeton: e.jeton,
      canal: e.canal,
      destinataire,
      clientNom: e.clientNom ?? "",
      clientCivilite: e.clientCivilite,
      entrepriseNom: nomAvecForme(e.entrepriseNom, e.entrepriseFormeJuridique),
      jour: e.accordDemandePour,
    };
  });
}

/** « Continuer sans son accord », dans sa propre transaction. */
export async function continuerSansAccord(ctx: Ctx, chantierId: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    continuerSansAccordEnBase(tx, ctx, chantierId)
  );
}

/** Une réponse du client à la question des 14 jours, pour la carte de l'accueil. */
export type AccordRecu = {
  envoiId: string;
  chantierId: string;
  chantierNom: string;
  /** « Mme Aubry » : la carte parle d'elle, comme la feuille. */
  qui: string;
  reponse: "oui" | "attendre";
  /** Le jour que son artisan lui demandait. */
  jour: string;
  /** Le dernier jour de son délai. */
  fin: string;
  reponduAt: Date;
};

/**
 * Les réponses que le patron n'a pas encore vues : « Date confirmée » et
 * « Préfère attendre » sur l'accueil (sa planche du 8 décembre 2026).
 *
 * **Un acquittement à part**, `accord_vu_par_patron_at`, et non
 * `vu_par_patron_at` : la carte « Devis accepté » du même envoi a pu être vue
 * hier, et la réponse d'aujourd'hui est une nouvelle de plus.
 */
export async function accordsNonVus(ctx: Ctx): Promise<AccordRecu[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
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
      .where(
        and(
          eq(envoisDevis.entrepriseId, ctx.entrepriseId),
          isNotNull(envoisDevis.accordReponse),
          isNull(envoisDevis.accordVuParPatronAt),
          isNull(chantiers.deletedAt)
        )
      )
      .orderBy(desc(envoisDevis.accordReponduAt));
    return lignes.flatMap((l) =>
      l.reponse && l.jour && l.responduAt && l.reponduAt
        ? [
            {
              envoiId: l.envoiId,
              chantierId: l.chantierId,
              chantierNom: l.chantierNom,
              qui: avecCivilite(l.clientNom, l.clientCivilite) || "Votre client",
              reponse: l.reponse,
              jour: l.jour,
              fin: finDuDelai(l.responduAt),
              reponduAt: l.reponduAt,
            },
          ]
        : []
    );
  });
}

/** « J'ai vu » sur la carte de sa réponse : la carte s'en va, la preuve reste. */
export async function marquerAccordVu(ctx: Ctx, envoiId: string, maintenant: Date = new Date()) {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(envoisDevis)
      .set({ accordVuParPatronAt: maintenant })
      .where(and(eq(envoisDevis.id, envoiId), eq(envoisDevis.entrepriseId, ctx.entrepriseId)));
  });
}

/**
 * Ce que le planning montre de la question, juste après un geste : la ligne
 * rouge, ou rien. **Relu en base, jamais déduit à l'écran** : un chantier qui
 * attendait et qu'on déplace hors du délai n'attend plus, et seule la règle
 * le sait (`accordAuPlanning`).
 */
export async function accordAuPlanningDuChantier(
  ctx: Ctx,
  chantierId: string,
  premierJour: string | null,
  maintenant: Date = new Date()
): Promise<AccordAuPlanning | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const envoi = await lireLAccordDuChantier(tx, chantierId);
    return envoi ? accordAuPlanning(envoi, premierJour, jourIso(maintenant)) : null;
  });
}
