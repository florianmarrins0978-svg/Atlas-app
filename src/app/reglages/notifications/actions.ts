"use server";

import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { ecrireReglagesRappels } from "@/server/repositories/rappels";
import type { ReglagesRappels } from "@/lib/rappels";
import type { HeuresDesRappels, TypeTelephone } from "@/lib/notifications-telephone";
import {
  abonnerCeTelephone,
  desabonnerCeTelephone,
  ecrireChoixTelephone,
  ecrireHeuresDesRappels,
  envoyerUnEssai,
} from "@/server/repositories/notifications-telephone";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";

/**
 * Les deux rappels, réglés depuis « Notifications ».
 *
 * **Réservé au propriétaire, et c'est discutable — donc expliqué.** Ces rappels
 * portent sur les devis et les factures de l'entreprise : un salarié qui les
 * couperait priverait le patron d'une alerte qui n'est pas la sienne. La
 * rubrique vit pourtant dans l'ensemble « Moi » du sommaire, parce que c'est là
 * qu'il l'a placée sur sa planche — le jour où un salarié aura ses propres
 * alertes, elles se régleront à côté de celles-ci, pas à leur place.
 *
 * **Le retour est une valeur, jamais une exception** : le message d'une erreur
 * levée par une action serveur n'arrive jamais jusqu'au patron
 * (`HANDOVER.md`, piège 0 ter).
 */
export type ResultatRappels = { ok: true; reglages: ReglagesRappels } | { ok: false; raison: string };

export async function ecrireRappelsAction(saisie: Partial<ReglagesRappels>): Promise<ResultatRappels> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "régler les rappels");
  } catch {
    return { ok: false, raison: "Seul le patron peut régler ces rappels." };
  }

  try {
    const reglages = await ecrireReglagesRappels(ctx, saisie);
    declarerLEcriture();
    return { ok: true, reglages };
  } catch (erreur) {
    // Journalisé AVANT de rendre : un défaut muet se répare à l'aveugle.
    console.error("[reglages/notifications] écriture refusée", erreur);
    return { ok: false, raison: "Impossible d'enregistrer pour l'instant. Réessayez." };
  }
}

/**
 * LES NOTIFICATIONS SUR LE TÉLÉPHONE (sa planche du 8 décembre 2026, codée le
 * 9). Réservées au patron pour la même raison que les rappels : elles portent
 * sur les réponses des clients de l'entreprise. **Aucun SMS** : sa décision du
 * 9 décembre 2026.
 */
export type ResultatTelephone = { ok: true } | { ok: false; raison: string };

export async function abonnerCeTelephoneAction(abonnement: unknown): Promise<ResultatTelephone> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "recevoir les notifications");
  } catch {
    return { ok: false, raison: "Seul le patron peut recevoir ces notifications." };
  }
  try {
    if (!(await abonnerCeTelephone(ctx, abonnement))) {
      return { ok: false, raison: "Ce téléphone n'a pas pu être enregistré. Réessayez." };
    }
    declarerLEcriture();
    return { ok: true };
  } catch (erreur) {
    console.error("[reglages/notifications] abonnement refusé", erreur);
    return { ok: false, raison: "Impossible d'enregistrer ce téléphone pour l'instant. Réessayez." };
  }
}

export async function desabonnerCeTelephoneAction(endpoint: string): Promise<ResultatTelephone> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "couper les notifications");
  } catch {
    return { ok: false, raison: "Seul le patron peut régler ces notifications." };
  }
  try {
    await desabonnerCeTelephone(ctx, String(endpoint));
    declarerLEcriture();
    return { ok: true };
  } catch (erreur) {
    console.error("[reglages/notifications] désabonnement refusé", erreur);
    return { ok: false, raison: "Impossible de couper pour l'instant. Réessayez." };
  }
}

export type ResultatChoixTelephone = { ok: true; choix: TypeTelephone[] } | { ok: false; raison: string };

export async function ecrireChoixTelephoneAction(choix: unknown): Promise<ResultatChoixTelephone> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "choisir les notifications");
  } catch {
    return { ok: false, raison: "Seul le patron peut régler ces notifications." };
  }
  try {
    const ecrit = await ecrireChoixTelephone(ctx, choix);
    declarerLEcriture();
    return { ok: true, choix: ecrit };
  } catch (erreur) {
    console.error("[reglages/notifications] choix refusé", erreur);
    return { ok: false, raison: "Impossible d'enregistrer pour l'instant. Réessayez." };
  }
}

export type ResultatHeures = { ok: true; heures: HeuresDesRappels } | { ok: false; raison: string };

/** Les heures de la tournée des rappels, réglées par le patron comme le choix de ce qui sonne. */
export async function ecrireHeuresDesRappelsAction(heures: unknown): Promise<ResultatHeures> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "régler les heures des rappels");
  } catch {
    return { ok: false, raison: "Seul le patron peut régler ces notifications." };
  }
  try {
    const ecrites = await ecrireHeuresDesRappels(ctx, heures);
    // Un refus attendu : l'écran n'envoie que des heures du cadran, et une
    // autre valeur ne peut venir que d'une page trafiquée.
    if (!ecrites) return { ok: false, raison: "Une heure va de 0 h à 23 h." };
    declarerLEcriture();
    return { ok: true, heures: ecrites };
  } catch (erreur) {
    console.error("[reglages/notifications] heures refusées", erreur);
    return { ok: false, raison: "Impossible d'enregistrer pour l'instant. Réessayez." };
  }
}

export async function envoyerUnEssaiAction(endpoint: string): Promise<ResultatTelephone> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "s'envoyer un essai");
  } catch {
    return { ok: false, raison: "Seul le patron peut recevoir ces notifications." };
  }
  try {
    const r = await envoyerUnEssai(ctx, String(endpoint));
    switch (r.issue) {
      case "parti":
        return { ok: true };
      case "perime":
      case "inconnu":
        return { ok: false, raison: "Ce téléphone n'est plus enregistré. Coupez puis rallumez les notifications." };
      case "sans-cles":
        return { ok: false, raison: "Les notifications ne sont pas encore en service." };
      case "refuse":
        return { ok: false, raison: "L'essai n'est pas parti. Réessayez dans un instant." };
    }
  } catch (erreur) {
    console.error("[reglages/notifications] essai refusé", erreur);
    return { ok: false, raison: "L'essai n'est pas parti. Réessayez dans un instant." };
  }
}
