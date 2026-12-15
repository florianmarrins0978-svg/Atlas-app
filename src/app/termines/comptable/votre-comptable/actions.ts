"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { exigerPreuveRecente, PreuveRecenteExigeeError } from "@/server/preuve-recente";
import { GESTES_SENSIBLES } from "@/lib/preuve-recente";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { originePublique } from "@/server/origine-publique";
import { inviterUnComptable, reglerCeQueLeComptableVoit, renvoyerLInvitation, retirerUnComptable } from "@/server/repositories/acces-comptables";

/**
 * VOTRE COMPTABLE — les trois gestes du patron (planche
 * `appli/soignee/comptable-acces.html`).
 *
 * **Au patron seul** : ouvrir ses comptes à quelqu'un du dehors est de la
 * famille des accès, que la facturation ne donne pas. **Inviter exige une
 * preuve récente**, comme donner un accès (E11) : une session volée qui
 * inviterait sa propre adresse garderait une porte que le changement de mot de
 * passe ne ferme pas. Retirer n'en demande pas : c'est le geste qu'on fait
 * vite, quand quelque chose ne va pas.
 *
 * Chaque refus revient en VALEUR : le message d'une exception d'action
 * serveur ne parvient jamais à l'écran (`AGENTS.md`).
 */

export type ResultatDuGeste = { ok: true; message: string } | { ok: false; message: string; preuveExigee?: true };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REFUS_ROLE: ResultatDuGeste = { ok: false, message: "Seul le patron donne cet accès." };

async function contexteDuPatron() {
  const ctx = await getCurrentCtx();
  return (await estProprietaire(ctx)) ? ctx : null;
}

async function laPorte(): Promise<string> {
  return `${originePublique(await headers())}/comptable/connexion`;
}

async function borne(entrepriseId: string): Promise<ResultatDuGeste | null> {
  const limite = await verifierLimite(`invitation-comptable:${entrepriseId}`, LIMITES.invitationComptable);
  return limite.autorise ? null : { ok: false, message: "Trop d’invitations d’un coup. Réessayez dans dix minutes." };
}

function phraseDeLEnvoi(envoye: boolean, email: string): string {
  return envoye ? `Invitation envoyée à ${email}.` : "L’invitation est posée, mais l’e-mail n’est pas parti. Appuyez sur « Renvoyer ».";
}

export async function inviterUnComptableAction(saisie: { email: string; nom: string }): Promise<ResultatDuGeste> {
  const ctx = await contexteDuPatron();
  if (!ctx) return REFUS_ROLE;
  try {
    await exigerPreuveRecente(ctx, GESTES_SENSIBLES.accesDuComptable);
  } catch (erreur) {
    if (erreur instanceof PreuveRecenteExigeeError) return { ok: false, message: erreur.message, preuveExigee: true };
    throw erreur;
  }
  const trop = await borne(ctx.entrepriseId);
  if (trop) return trop;
  const r = await inviterUnComptable(ctx, saisie, await laPorte());
  if (!r.ok) return { ok: false, message: r.raison };
  revalidatePath("/termines/comptable", "layout");
  return { ok: true, message: phraseDeLEnvoi(r.envoye, String(saisie.email).trim().toLowerCase()) };
}

export async function renvoyerLInvitationAction(accesId: string): Promise<ResultatDuGeste> {
  const ctx = await contexteDuPatron();
  if (!ctx) return REFUS_ROLE;
  if (!UUID.test(accesId)) return { ok: false, message: "Cette invitation n’existe plus." };
  const trop = await borne(ctx.entrepriseId);
  if (trop) return trop;
  const r = await renvoyerLInvitation(ctx, accesId, await laPorte());
  if (!r.ok) return { ok: false, message: r.raison };
  return { ok: true, message: r.envoye ? "Invitation renvoyée." : "L’e-mail n’est pas parti. Réessayez dans un instant." };
}

export async function retirerUnComptableAction(accesId: string): Promise<ResultatDuGeste> {
  const ctx = await contexteDuPatron();
  if (!ctx) return REFUS_ROLE;
  if (!UUID.test(accesId)) return { ok: false, message: "Cet accès n’existe plus." };
  const r = await retirerUnComptable(ctx, accesId, new Date());
  if (!r.ok) return { ok: false, message: r.raison };
  revalidatePath("/termines/comptable", "layout");
  return { ok: true, message: "Accès retiré. Plus rien ne s’ouvre pour cette personne." };
}

/**
 * « Ce que votre comptable voit » : le dossier en cours aussi, ou les dossiers
 * arrêtés seulement (lot B1). Pas de preuve récente : montrer plus ne sert
 * qu'à une adresse déjà invitée, et l'invitation, elle, en exige une.
 */
export async function reglerCeQueLeComptableVoitAction(voitEnCours: boolean): Promise<ResultatDuGeste> {
  const ctx = await contexteDuPatron();
  if (!ctx) return REFUS_ROLE;
  if (typeof voitEnCours !== "boolean") return { ok: false, message: "Ce choix n’existe pas." };
  await reglerCeQueLeComptableVoit(ctx, voitEnCours);
  revalidatePath("/termines/comptable", "layout");
  return { ok: true, message: voitEnCours ? "Votre comptable voit aussi le dossier en cours." : "Votre comptable ne voit plus que vos dossiers arrêtés." };
}
