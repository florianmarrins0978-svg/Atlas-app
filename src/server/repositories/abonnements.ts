// L'ABONNEMENT DE L'ENTREPRISE — lecture, écriture, et le compte de ceux qui
// fabriquent des documents.
//
// **Ce dépôt ne décide rien.** Ni le prix, ni le plafond, ni ce que l'écran
// affiche : ces règles sont pures et vivent dans `src/lib/abonnements.ts`,
// parce que l'écran s'en sert aussi pour éteindre un bouton. Deux
// implémentations d'une même règle finissent toujours par diverger
// (`CLAUDE.md` §3).
//
// **Tout passe par `withEntreprise`** — sauf le chemin du crochet, qui n'a pas
// de session et emploie la serrure par identifiant de prestataire posée par la
// migration 0084. Voir `appliquerDepuisLeCrochet`, et le long paragraphe de la
// migration sur la raison pour laquelle ce n'est pas un affaiblissement.

import { cache } from "react";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../db/client";
import { withEntreprise } from "../db/with-entreprise";
import { abonnements, entreprises, evenementsPaiement, membresEntreprise } from "../db/schema";
import { REPONSE_OUBLIEE, abonnementFermeLeCompte, abonnementRouvreLeCompte } from "@/lib/fermeture-compte";
import { estModule, roleFabrique, type EquipeComptee, type FormuleCode, type ModuleCode, type Periodicite, type StatutAbonnement } from "@/lib/abonnements";
import { lesComptesQuiPartent, memesModules, type Choix } from "@/lib/changement-de-formule";
import { doitPoserSaCarte } from "@/lib/essai-avec-carte";
import { ROLES, type Role } from "@/lib/acces-roles";
import type { Ctx } from "./context";

export type Abonnement = {
  formule: FormuleCode;
  periodicite: Periodicite;
  statut: StatutAbonnement;
  /** Les modules souscrits ; un code inconnu de `MODULES` n'est jamais rendu. */
  modules: ModuleCode[];
  periodeFin: Date | null;
  annulationDemandee: boolean;
  clientPrestataire: string | null;
  abonnementPrestataire: string | null;
  /** Ce qui commence à l'échéance (`changementAVenir`). */
  formulePrevue: FormuleCode | null;
  periodicitePrevue: Periodicite | null;
  modulesPrevus: ModuleCode[] | null;
  /** Son SIREN avait déjà eu l'essai (migration 0195). */
  essaiDejaPris: boolean;
  /** La carte reste à poser avant d'entrer (migration 0199, `doitPoserSaCarte`). */
  carteRequise: boolean;
  /** La fin de l'essai que tient le prestataire, tant qu'il y est. */
  essaiJusquAu: Date | null;
  /** La session de paiement ouverte pour la carte, à relire (migration 0199). */
  sessionDeCarte: string | null;
  /** Le jour où la mise en demeure d'un impayé est partie (migration 0212, `src/lib/impaye.ts`). */
  miseEnDemeureLe: Date | null;
};

/**
 * L'abonnement de l'entreprise, ou `null` — jamais un abonnement inventé.
 *
 * Une ligne `essai` en est un : celle que la porte pose à la création du
 * compte, sans carte, avec sa date de fin (`creation-compte.ts`).
 */
export async function abonnementDeLEntreprise(ctx: Ctx): Promise<Abonnement | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({
        formule: abonnements.formule,
        periodicite: abonnements.periodicite,
        statut: abonnements.statut,
        periodeFin: abonnements.periodeFin,
        essaiDejaPris: abonnements.essaiDejaPris,
        annulationDemandee: abonnements.annulationDemandee,
        clientPrestataire: abonnements.clientPrestataire,
        abonnementPrestataire: abonnements.abonnementPrestataire,
        modules: abonnements.modules,
        formulePrevue: abonnements.formulePrevue,
        periodicitePrevue: abonnements.periodicitePrevue,
        modulesPrevus: abonnements.modulesPrevus,
        carteRequise: abonnements.carteRequise,
        essaiJusquAu: abonnements.essaiJusquAu,
        sessionDeCarte: abonnements.sessionDeCarte,
        miseEnDemeureLe: abonnements.miseEnDemeureLe,
      })
      .from(abonnements)
      .where(eq(abonnements.entrepriseId, ctx.entrepriseId))
      .limit(1);
    // La base refuse déjà un module inconnu (0198) ; le filtre garde le type
    // honnête plutôt que d'affirmer ce que la colonne ne promet pas.
    return ligne
      ? { ...ligne, modules: ligne.modules.filter(estModule), modulesPrevus: ligne.modulesPrevus?.filter(estModule) ?? null }
      : null;
  });
}

/**
 * **LES RÔLES QUI COMPTENT, DÉDUITS DE LA RÈGLE — jamais réécrits ici.**
 *
 * La tentation était d'écrire `["proprietaire", "facturation", "commercial"]`
 * dans la requête. C'eût été une seconde liste : le jour où un rôle s'ajoute,
 * la facture et le plafond diraient deux choses différentes, et personne ne le
 * verrait avant qu'un client paie trop peu. La liste se déduit donc de
 * `roleFabrique`, qui est la règle.
 */
const ROLES_QUI_FABRIQUENT = ROLES.filter(roleFabrique);

/**
 * Combien de personnes fabriquent des devis ou des factures, le patron compris.
 *
 * C'est le nombre que le plafond de la formule borne — sa correction du
 * 9 septembre 2026 : on compte qui FABRIQUE, jamais les salariés au planning.
 */
/**
 * L'ÉQUIPE COMPTÉE, le patron compris : tous les accès, ceux qui fabriquent,
 * les salariés. **Un seul comptage pour les trois**, d'une seule requête :
 * trois requêtes pourraient lire trois équipes différentes à une invitation
 * près, et la phrase de refus dirait un nombre faux.
 */
export async function compterLEquipe(ctx: Ctx): Promise<EquipeComptee> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({
        comptes: sql<number>`count(*)::int`,
        fabricants: sql<number>`(count(*) FILTER (WHERE ${inArray(membresEntreprise.role, ROLES_QUI_FABRIQUENT)}))::int`,
        salaries: sql<number>`(count(*) FILTER (WHERE ${eq(membresEntreprise.role, "salarie")}))::int`,
      })
      .from(membresEntreprise)
      .where(eq(membresEntreprise.entrepriseId, ctx.entrepriseId));
    return { comptes: ligne?.comptes ?? 0, fabricants: ligne?.fabricants ?? 0, salaries: ligne?.salaries ?? 0 };
  });
}

/**
 * CE QUE LE PRESTATAIRE VIENT DE NOUS APPRENDRE.
 *
 * Un seul type pour les deux chemins — le retour de paiement et le crochet —
 * parce qu'ils écrivent exactement la même chose. Deux formes auraient donné
 * deux façons d'enregistrer un abonnement, et la divergence se serait vue le
 * jour d'un renouvellement, pas avant.
 */
export type EtatVenuDuPrestataire = {
  formule: FormuleCode;
  /** Relus sur l'abonnement du prestataire, comme la formule (`lireUnAbonnement`). */
  modules: ModuleCode[];
  periodicite: Periodicite;
  statut: StatutAbonnement;
  periodeFin: Date | null;
  annulationDemandee: boolean;
  clientPrestataire: string;
  abonnementPrestataire: string;
  /**
   * Le prestataire tient un calendrier pour cet abonnement : un changement
   * attend l'échéance. Sans calendrier, plus rien n'est prévu, et la ligne
   * l'oublie ; avec, elle garde ce que l'action y a noté
   * (`noterLeChangementPrevu`), que le prestataire ne redit pas.
   */
  changementPrevu: boolean;
  /**
   * La fin de l'essai que tient le prestataire (`trial_end`), tant que
   * l'abonnement y est (`trialing`) ; `null` sinon. Le statut, lui, reste
   * « actif » : l'appli s'ouvre, et tout ce qui résilie ou change passe par le
   * prestataire comme pour un abonnement payé (migration 0199).
   */
  essaiJusquAu: Date | null;
};

function versLaLigne(etat: EtatVenuDuPrestataire) {
  return {
    formule: etat.formule,
    modules: etat.modules,
    periodicite: etat.periodicite,
    statut: etat.statut,
    periodeFin: etat.periodeFin,
    annulationDemandee: etat.annulationDemandee,
    clientPrestataire: etat.clientPrestataire,
    abonnementPrestataire: etat.abonnementPrestataire,
    essaiJusquAu: etat.essaiJusquAu,
    // L'abonnement existe chez le prestataire : la session qui a posé la carte
    // n'a plus rien à dire.
    sessionDeCarte: null,
    ...(etat.changementPrevu ? {} : { formulePrevue: null, periodicitePrevue: null, modulesPrevus: null }),
    // **L'impayé garde son premier jour** (migration 0212) : le prestataire
    // rejoue « impayé » à chaque relance, et la date ne doit pas avancer avec.
    // Tout autre statut, à commencer par un paiement réussi, efface les deux :
    // la mise en demeure ne vaut que pour l'impayé qu'elle nommait.
    ...(etat.statut === "impaye"
      ? { impayeDepuis: sql`coalesce(${abonnements.impayeDepuis}, now())` }
      : { impayeDepuis: null, miseEnDemeureLe: null }),
    updatedAt: new Date(),
  };
}

/**
 * LA CARTE RESTE-T-ELLE À POSER ? — la question que `garderLaPage` pose à
 * chaque écran (le modèle A, sa réponse du 24 novembre 2026 : *« Oui appli
 * fermée ! »*). La règle est `doitPoserSaCarte` ; ce dépôt ne fait que lire.
 *
 * **`cache()` de React, comme `accesDeLaPersonne`** : une lecture par
 * requête, jamais entre deux. La carte posée à la minute ouvre l'écran suivant.
 * Deux chaînes et non l'objet `ctx` : `cache()` compare par identité.
 */
const lireLaCarteAPoser = cache(async function lireLaCarteAPoser(utilisateurId: string, entrepriseId: string): Promise<boolean> {
  return withEntreprise(utilisateurId, entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({
        carteRequise: abonnements.carteRequise,
        abonnementPrestataire: abonnements.abonnementPrestataire,
        essaiDejaPris: abonnements.essaiDejaPris,
      })
      .from(abonnements)
      .where(eq(abonnements.entrepriseId, entrepriseId))
      .limit(1);
    return doitPoserSaCarte(ligne);
  });
});

export async function carteAPoser(ctx: Ctx): Promise<boolean> {
  return lireLaCarteAPoser(ctx.utilisateurId, ctx.entrepriseId);
}

/**
 * RETENIR LA SESSION DE PAIEMENT ouverte pour la carte, afin de la relire si
 * l'artisan paie puis ferme l'onglet avant le retour (migration 0199).
 *
 * **Permise en lecture seule**, comme `enregistrerLAbonnement` : une entreprise
 * dont le SIREN a déjà eu l'essai est en lecture seule dès sa création, et
 * c'est précisément la carte qui l'en sort.
 */
export async function retenirLaSessionDeCarte(ctx: Ctx, session: string): Promise<void> {
  await withEntreprise(
    ctx.utilisateurId,
    ctx.entrepriseId,
    async (tx) => {
      await tx
        .update(abonnements)
        .set({ sessionDeCarte: session, updatedAt: new Date() })
        .where(and(eq(abonnements.entrepriseId, ctx.entrepriseId), isNull(abonnements.abonnementPrestataire)));
    },
    { pourSortirDeLEssai: true }
  );
}

/**
 * NOTER CE QUI COMMENCE À L'ÉCHÉANCE — après qu'il a confirmé une descente,
 * ou `null` quand il la retire (« Garder Entreprise »). C'est ce que l'état
 * affiche, et ce que le crochet reconnaîtra le jour où elle prend effet.
 */
export async function noterLeChangementPrevu(ctx: Ctx, prevu: Choix | null): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(abonnements)
      .set({
        formulePrevue: prevu?.formule ?? null,
        periodicitePrevue: prevu?.periodicite ?? null,
        modulesPrevus: prevu ? [...prevu.modules] : null,
        updatedAt: new Date(),
      })
      .where(eq(abonnements.entrepriseId, ctx.entrepriseId));
  });
}

/**
 * Les adhésions de l'entreprise, avec ce qu'il faut pour savoir lesquelles
 * partiraient avec une descente (`lesComptesQuiPartent`).
 */
export async function equipeDeLEntreprise(ctx: Ctx): Promise<{ id: string; role: Role; depuis: Date }[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ id: membresEntreprise.id, role: membresEntreprise.role, depuis: membresEntreprise.createdAt })
      .from(membresEntreprise)
      .where(eq(membresEntreprise.entrepriseId, ctx.entrepriseId))
  );
}

/**
 * Écrit l'état DEPUIS UNE SESSION DU PATRON — au retour du paiement.
 *
 * **Pourquoi ce chemin existe alors que le crochet fait déjà le travail.** Le
 * crochet peut n'être pas encore configuré, ou arriver quelques secondes plus
 * tard ; le patron, lui, revient tout de suite sur son écran. Sans cela il
 * lirait « Aucun abonnement » juste après avoir payé — et il rappuierait.
 *
 * Ce n'est pas une seconde règle : les deux chemins écrivent `versLaLigne`, et
 * le second appui est sans effet (le même abonnement écrase le même état).
 */
export async function enregistrerLAbonnement(ctx: Ctx, etat: EtatVenuDuPrestataire): Promise<void> {
  await withEntreprise(
    ctx.utilisateurId,
    ctx.entrepriseId,
    async (tx) => {
      await tx
        .insert(abonnements)
        // Une ligne neuve n'a pas d'impayé d'avant à garder : l'expression qui
        // relit la colonne ne vaut que pour la mise à jour.
        .values({
          entrepriseId: ctx.entrepriseId,
          ...versLaLigne(etat),
          ...(etat.statut === "impaye" ? { impayeDepuis: new Date() } : {}),
        })
        .onConflictDoUpdate({ target: abonnements.entrepriseId, set: versLaLigne(etat) });
      await rouvrirSiRepris(tx, ctx.entrepriseId, etat);
    },
    // **La seule écriture permise en lecture seule.** C'est elle qui met fin à
    // l'essai terminé : sans cette porte, il paierait sans pouvoir rentrer.
    { pourSortirDeLEssai: true }
  );
}

/**
 * L'ÉCRITURE DU CROCHET — sans session, et strictement bornée à un abonnement.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **CE QUI PROTÈGE CETTE FONCTION.** Trois choses, et il en faut trois :
 *
 *  1. la SIGNATURE de l'événement a déjà été vérifiée par l'appelant — sans
 *     elle, cette adresse publique laisserait n'importe qui s'offrir la
 *     formule Illimité ;
 *  2. la politique `abonnements_par_identifiant_prestataire` (migration 0084)
 *     n'ouvre QUE la ligne dont l'identifiant est posé juste avant. Aucune
 *     énumération n'est possible ;
 *  3. l'événement est consigné dans `evenements_paiement`, et **un événement
 *     déjà vu ne fait rien** : Stripe répète tant qu'il n'a pas reçu de 200.
 *
 * **ET LA DESCENTE QU'IL A CONFIRMÉE PREND EFFET ICI**, le jour de l'échéance
 * (sa décision du 23 novembre 2026) : les accès en trop pour la formule qui
 * commence partent (`lesComptesQuiPartent`). Seulement quand la formule qui
 * arrive est celle qu'il avait notée en confirmant, sur la feuille qui le lui
 * annonçait : un premier abonnement, un retour de paiement ou une formule mal
 * lue ne retirent jamais personne.
 *
 * @returns `applique: false` quand l'abonnement est inconnu ou l'événement déjà
 *          traité : les deux valent un 200 pour le prestataire (rien à refaire).
 *          `photosOrphelines` : celles des accès retirés, à effacer du stockage
 *          une fois la transaction faite, comme `retirerUnAccesAction`.
 */
export async function appliquerDepuisLeCrochet(
  evenementId: string,
  typeEvenement: string,
  etat: EtatVenuDuPrestataire
): Promise<{ applique: boolean; entrepriseId: string | null; comptesRetires: number; photosOrphelines: string[] }> {
  const rien = { applique: false, entrepriseId: null, comptesRetires: 0, photosOrphelines: [] };
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.abonnement_prestataire', ${etat.abonnementPrestataire}, true)`);

    const [ligne] = await tx
      .select({
        entrepriseId: abonnements.entrepriseId,
        formule: abonnements.formule,
        periodicite: abonnements.periodicite,
        formulePrevue: abonnements.formulePrevue,
        periodicitePrevue: abonnements.periodicitePrevue,
        modulesPrevus: abonnements.modulesPrevus,
      })
      .from(abonnements)
      .where(eq(abonnements.abonnementPrestataire, etat.abonnementPrestataire))
      .limit(1);

    // **Un abonnement inconnu ne se CRÉE pas ici**, et c'est délibéré : la
    // seule chose que le crochet sait alors, c'est un identifiant que nous
    // n'avons jamais vu. Créer une entreprise ou en deviner une à partir de là
    // serait exactement l'inverse de l'isolation.
    if (!ligne) return rien;

    // Le contexte d'entreprise, DÉDUIT de la ligne — jamais d'une valeur
    // envoyée par le prestataire. Il ouvre l'écriture sur `evenements_paiement`,
    // qui n'a pas de serrure par identifiant d'abonnement (elle n'en a pas
    // besoin : on vient d'établir à qui appartient l'événement).
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${ligne.entrepriseId}, true)`);

    const consigne = await tx
      .insert(evenementsPaiement)
      .values({ id: evenementId, entrepriseId: ligne.entrepriseId, type: typeEvenement })
      .onConflictDoNothing({ target: evenementsPaiement.id })
      .returning({ id: evenementsPaiement.id });

    // Déjà vu : on ne rejoue rien. C'est ce qui empêche un même paiement de
    // prolonger trois fois la période.
    if (consigne.length === 0) return rien;

    await tx
      .update(abonnements)
      .set(versLaLigne(etat))
      .where(eq(abonnements.abonnementPrestataire, etat.abonnementPrestataire));
    // Les deux chemins, et pas seulement le retour du paiement : il peut payer
    // puis fermer l'onglet, et seul le crochet saura alors qu'il est revenu.
    await rouvrirSiRepris(tx, ligne.entrepriseId, etat);
    await fermerSiArreteSansLui(tx, ligne.entrepriseId, etat, new Date());

    // La FORMULE change, et c'est celle qu'il a notée, avec son rythme et ses
    // modules : seul un changement de formule retire des accès, jamais le
    // rythme ni les outils.
    const descenteQuiPrendEffet =
      etat.statut === "actif" &&
      ligne.formulePrevue === etat.formule &&
      ligne.periodicitePrevue === etat.periodicite &&
      memesModules((ligne.modulesPrevus ?? []).filter(estModule), etat.modules) &&
      ligne.formule !== etat.formule;
    if (!descenteQuiPrendEffet) return { applique: true, entrepriseId: ligne.entrepriseId, comptesRetires: 0, photosOrphelines: [] };

    const equipe = await tx
      .select({ id: membresEntreprise.id, role: membresEntreprise.role, depuis: membresEntreprise.createdAt })
      .from(membresEntreprise)
      .where(eq(membresEntreprise.entrepriseId, ligne.entrepriseId))
      .orderBy(asc(membresEntreprise.createdAt));
    const partent = lesComptesQuiPartent(equipe, etat.formule);
    if (partent.length === 0) return { applique: true, entrepriseId: ligne.entrepriseId, comptesRetires: 0, photosOrphelines: [] };

    // L'ADHÉSION seulement, comme `retirerUnAcces` : le compte, ses devis et
    // ses factures restent à l'entreprise.
    const retires = await tx
      .delete(membresEntreprise)
      .where(and(eq(membresEntreprise.entrepriseId, ligne.entrepriseId), inArray(membresEntreprise.id, partent)))
      .returning({ photo: membresEntreprise.photoStorageKey });
    return {
      applique: true,
      entrepriseId: ligne.entrepriseId,
      comptesRetires: retires.length,
      photosOrphelines: retires.map((r) => r.photo).filter((p): p is string => typeof p === "string"),
    };
  });
}

/**
 * Ferme le compte dont le prestataire a arrêté l'abonnement sans geste du
 * patron (`abonnementFermeLeCompte`) : l'effacement de l'article 13 court
 * alors depuis ce jour, comme après une fermeture qu'il aurait demandée.
 *
 * **Une fermeture déjà posée ne bouge pas** (la condition SQL) : s'il a
 * résilié lui-même, sa date et SA réponse restent, et Stripe ne fait que
 * confirmer la fin. Sans fermeture, aucune réponse n'est écrite : les colonnes
 * vides veulent dire « garder », sa règle du 30 novembre 2026.
 */
async function fermerSiArreteSansLui(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  entrepriseId: string,
  etat: EtatVenuDuPrestataire,
  maintenant: Date
): Promise<void> {
  if (!abonnementFermeLeCompte(etat)) return;
  await tx
    .update(entreprises)
    .set({ fermetureDemandeeLe: maintenant, fermetureLe: maintenant, resteEffaceLe: null, prevenuLe: null, updatedAt: maintenant })
    .where(and(eq(entreprises.id, entrepriseId), sql`${entreprises.fermetureLe} IS NULL`));
}

/**
 * Retire la fermeture d'un compte dont l'abonnement reprend
 * (`abonnementRouvreLeCompte`). Ce que la purge a effacé ne revient pas.
 */
async function rouvrirSiRepris(
  tx: Parameters<Parameters<typeof withEntreprise>[2]>[0],
  entrepriseId: string,
  etat: EtatVenuDuPrestataire
): Promise<void> {
  if (!abonnementRouvreLeCompte(etat)) return;
  await tx
    .update(entreprises)
    .set({ fermetureDemandeeLe: null, fermetureLe: null, resteEffaceLe: null, prevenuLe: null, ...REPONSE_OUBLIEE })
    .where(and(eq(entreprises.id, entrepriseId), sql`${entreprises.fermetureLe} IS NOT NULL`));
}
