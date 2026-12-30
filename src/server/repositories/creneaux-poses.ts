import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { chantiers, creneauxChantier, equipesDuChantier, factures } from "../db/schema";
import { creneauxOccupes, dateDesTravauxQuiSuit, resumeDesCreneaux, type ChantierAPoser } from "../../lib/creneaux-chantier";
import { reporterEquipes, type LigneEquipe } from "../../lib/equipes-par-jour";
import type { Creneau } from "../../lib/disponibilites";
import type { withEntreprise } from "../db/with-entreprise";
import type { DbOrTx } from "../db/client";
import type { DecisionDAccord } from "../../lib/accord-avant-le-delai";
import { trancherLAccord } from "./accord-avant-le-delai";

type Tx = Parameters<Parameters<typeof withEntreprise>[2]>[0];

/**
 * Ce qu'un chantier occupe en base, vide s'il n'a jamais été morcelé. La seule
 * lecture des demi-journées d'un chantier, posée à côté de leur écrivain
 * (`ecrireLesCreneaux`, plus bas ; `deplanifierDansLaTransaction` les efface
 * seule) : la facture, l'envoi du devis, les heures d'intervention et
 * l'écrivain lui-même la recopiaient (`docs/doublons-et-rustines.md`, « Dates »).
 */
export async function lireLesCreneaux(tx: DbOrTx, chantierId: string): Promise<Creneau[]> {
  const lignes = await tx
    .select({ jour: creneauxChantier.jour, demi: creneauxChantier.demi })
    .from(creneauxChantier)
    .where(eq(creneauxChantier.chantierId, chantierId));
  return lignes.map((l) => ({ jour: l.jour, moment: l.demi }));
}

/**
 * La pose d'un chantier, ses trois colonnes et la durée dictée qui en tient
 * lieu tant qu'aucune n'est réservée ; `null` s'il n'existe pas ou plus.
 * **Un chantier supprimé n'est posé nulle part** : aucune porte ne le fait
 * revenir (`deleted_at` ne se remet jamais à vide). La seule lecture de la pose
 * d'UN chantier : la facture, l'envoi du devis, l'écrivain, les équipes et les
 * gestes du planning (poser une moitié, déplacer) la recopiaient, et les deux
 * premiers lisaient encore le supprimé.
 */
export async function lireLaPose(tx: DbOrTx, chantierId: string): Promise<ChantierAPoser | null> {
  const [pose] = await tx
    .select({
      jour: chantiers.datePlanifiee,
      moment: chantiers.creneauDebut,
      dureeDemiJournees: chantiers.dureeDemiJournees,
      dureePrevue: chantiers.dureePrevue,
    })
    .from(chantiers)
    .where(and(eq(chantiers.id, chantierId), isNull(chantiers.deletedAt)))
    .limit(1);
  return pose ?? null;
}

/** Ce que le chantier occupe au planning, son bloc s'il n'a jamais été morcelé (`creneauxOccupes`). */
export async function lireCeQuIlOccupe(tx: DbOrTx, chantierId: string): Promise<Creneau[]> {
  const pose = await lireLaPose(tx, chantierId);
  return pose ? creneauxOccupes(pose, await lireLesCreneaux(tx, chantierId)) : [];
}

/**
 * OÙ LE CHANTIER EST POSÉ — le SEUL écrivain, et c'est tout l'intérêt.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi cette fonction a quitté `chantiers.ts`, le 10 septembre 2026.**
 *
 * Elle y était privée, et le lot qui l'a créée affirmait « un seul écrivain ».
 * C'était faux : `envois-devis.ts` pose lui aussi un chantier — quand le client
 * accepte une date — et il écrivait `date_planifiee` **sans** toucher aux
 * créneaux. Le chantier restait alors affiché à son ancienne place, et la date
 * choisie par le client n'apparaissait nulle part au planning.
 *
 * Deux écrivains pour une même vérité, c'est la divergence garantie que
 * `CLAUDE.md` §3 interdit. Ils partagent donc la même porte.
 * Seul l'effacement entier d'un chantier qu'on retire du planning passe
 * ailleurs (`deplanifierDansLaTransaction`, `chantiers.ts`).
 * ───────────────────────────────────────────────────────────────────────────
 *
 * **Ce qu'elle n'écrit JAMAIS : `duree_demi_journees`.** C'est ce que le devis
 * a vendu ; l'écart entre cette durée et le nombre de créneaux est précisément
 * ce qui attend une place (`ARCHITECTURE.md` §322). Le réduire au passage
 * ferait disparaître la demi-journée rendue sans un mot.
 *
 * `date_planifiee` et `creneau_debut` sont **dérivées** du premier créneau :
 * une vingtaine d'endroits les lisent encore, et elles ne doivent jamais
 * raconter autre chose que la table.
 */
export async function ecrireLesCreneaux(
  tx: Tx,
  qui: { entrepriseId: string; utilisateurId?: string | null },
  chantierId: string,
  poses: readonly Creneau[],
  /**
   * Sa réponse à la feuille « Commencer le jeudi 10 ? », quand le geste la
   * rejoue (sa planche du 8 décembre 2026). Absente, un premier jour dans le
   * délai de son client arrête le geste (`AccordADeciderError`).
   */
  decision?: DecisionDAccord
) {
  // **Le délai de son client se juge ICI, avant toute écriture** : c'est la
  // seule porte par laquelle un chantier arrive sur un jour, et le geste qui
  // s'arrête ne doit rien avoir posé (`accord-avant-le-delai.ts`).
  await trancherLAccord(tx, qui, chantierId, poses, decision);

  // **Où il était AVANT** — pour que ses équipes datées le suivent (0093).
  const avant = await lireCeQuIlOccupe(tx, chantierId);

  await tx.delete(creneauxChantier).where(eq(creneauxChantier.chantierId, chantierId));
  if (poses.length > 0) {
    await tx.insert(creneauxChantier).values(
      poses.map((c) => ({
        entrepriseId: qui.entrepriseId,
        chantierId,
        jour: c.jour,
        demi: c.moment,
      }))
    );
  }
  const resume = resumeDesCreneaux(poses);
  await tx
    .update(chantiers)
    .set({
      datePlanifiee: resume.jour,
      creneauDebut: resume.moment,
      // **Personne, quand c'est le CLIENT qui pose.** Il répond depuis un lien
      // public, sans compte : écrire un `updated_by` reviendrait à attribuer
      // son geste à quelqu'un de l'entreprise.
      ...(qui.utilisateurId ? { updatedBy: qui.utilisateurId } : {}),
      updatedAt: new Date(),
    })
    .where(eq(chantiers.id, chantierId));

  await reporterLesEquipes(tx, qui.entrepriseId, chantierId, avant, poses);
  await reporterLaDateDesTravaux(tx, chantierId, avant, poses);
}

/**
 * QUAND LE CHANTIER BOUGE, LA DATE DES TRAVAUX DE SA FACTURE EN BROUILLON LE
 * SUIT (`dateDesTravauxQuiSuit`) : une facture ouverte avant son dernier jour
 * laisse le chantier au planning (sa 2 du 28 décembre 2026). Une facture
 * partie ne bouge plus (`trg_facture_immuable`) : seul le brouillon suit.
 */
async function reporterLaDateDesTravaux(tx: Tx, chantierId: string, avant: readonly Creneau[], apres: readonly Creneau[]) {
  const [brouillon] = await tx
    .select({ id: factures.id, dateTravaux: factures.dateTravaux })
    .from(factures)
    .where(and(eq(factures.chantierId, chantierId), eq(factures.statut, "brouillon")))
    .limit(1);
  if (!brouillon) return;
  const suit = dateDesTravauxQuiSuit(brouillon.dateTravaux, avant, apres);
  if (suit !== null) await tx.update(factures).set({ dateTravaux: suit }).where(eq(factures.id, brouillon.id));
}

/**
 * QUAND LE CHANTIER BOUGE, SES ÉQUIPES DATÉES LE SUIVENT — migration 0093.
 *
 * Depuis le 15 septembre 2026 une affectation peut porter un jour (« Julien à
 * partir du 4e jour »). Un chantier reposé une autre semaine emmènerait sinon
 * des lignes datées de la semaine d'avant : personne dessus au planning, et
 * Julien annoncé sur des jours où le chantier n'est plus. La règle — mêmes
 * jours : rien ; d'autres jours : le 4e reste le 4e ; plus de jours : repli en
 * lignes sans jour — vit dans `reporterEquipes`, pas ici.
 *
 * **Appelée par le seul écrivain des créneaux**, et par `deplanifierChantier`
 * qui les efface sans passer par lui.
 */
export async function reporterLesEquipes(
  tx: Tx,
  entrepriseId: string,
  chantierId: string,
  avant: readonly Creneau[],
  apres: readonly Creneau[]
) {
  const lignes = await tx
    .select({
      id: equipesDuChantier.id,
      jour: equipesDuChantier.jour,
      demi: equipesDuChantier.demi,
      equipeId: equipesDuChantier.equipeId,
    })
    .from(equipesDuChantier)
    .where(
      and(eq(equipesDuChantier.entrepriseId, entrepriseId), eq(equipesDuChantier.chantierId, chantierId))
    );
  // `null` est le patron (migration 0216) : il se reporte comme un salarié.
  const plates: LigneEquipe<string | null>[] = lignes.map((l) => ({
    jour: l.jour,
    demi: l.demi,
    equipe: l.equipeId,
  }));
  const reportees = reporterEquipes(plates, avant, apres);
  if (reportees === null) return;

  await tx
    .delete(equipesDuChantier)
    .where(
      and(
        eq(equipesDuChantier.entrepriseId, entrepriseId),
        eq(equipesDuChantier.chantierId, chantierId),
        isNotNull(equipesDuChantier.jour)
      )
    );
  if (reportees.length > 0) {
    await tx.insert(equipesDuChantier).values(
      reportees.map((l) => ({
        entrepriseId,
        chantierId,
        jour: l.jour,
        demi: l.demi,
        equipeId: l.equipe,
      }))
    );
  }
}
