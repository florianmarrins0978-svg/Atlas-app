"use server";

import { enEuros } from "@/lib/euros";
import { enCentimes, facturesProposees, montantANoter, proposerPourLeVirement } from "@/lib/rapprochement-bancaire";
import { pieceDuVirement } from "@/lib/virement-en-mots";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerFacturation } from "@/server/garde-action";
import { confirmerAcompte, confirmerVirement, defaireReponse, ecarterVirement, virementsDepuis } from "@/server/repositories/banque";
import { ciblesARapprocher, debutDesQuestions } from "@/server/banque/questions";

/**
 * LES TROIS RÉPONSES À UN VIREMENT REÇU — partagées par l'accueil et Ma TVA.
 *
 * Ses choix du 23 octobre 2026 : la même question aux deux endroits, et une
 * réponse donnée à l'un vaut pour l'autre. Les droits sont ceux de « J'ai reçu
 * le paiement » (`exigerFacturation`) : un « oui » note un règlement, c'est le
 * même geste.
 *
 * **Aucun refus ne lève** : il revient en valeur, avec sa phrase. Une
 * exception en action serveur arrive chez lui en identifiant opaque
 * (`AGENTS.md`).
 */

export type ReponseVirement = { ok: true; fait: string } | { ok: false; raison: string };

// **Pas de déclaration ici, et c'est voulu.** Elle relirait l'écran dans la
// foulée de l'appui : la carte de l'accueil disparaîtrait avant qu'il ait lu
// « la facture est payée », et avec elle le bouton Annuler. C'est l'écran qui
// décide quand se relire (`ReponseVirement`, prop `relire`).

/**
 * « Oui » : ce virement paie cette facture, ou cet acompte d'un devis parti.
 *
 * **La proposition est RECALCULÉE ici**, contre les factures et les acomptes
 * du moment, avec la même règle que l'écran (`proposerPourLeVirement`,
 * `CLAUDE.md` §3). Entre l'affichage et l'appui, la facture a pu être soldée
 * à la main, l'acompte coché : on refuse alors plutôt que de noter un second
 * paiement.
 */
export async function confirmerVirementAction(virementId: string, choisi: string): Promise<ReponseVirement> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "noter un paiement reçu par virement");

  const [virements, cibles] = await Promise.all([virementsDepuis(ctx, debutDesQuestions(new Date())), ciblesARapprocher(ctx)]);
  const v = virements.find((x) => x.id === virementId);
  if (!v) return { ok: false, raison: "Ce virement est introuvable." };
  const p = proposerPourLeVirement(v, cibles);
  if (p.cible === "acompte") {
    const acompte = facturesProposees(p.proposition).find((a) => a.id === choisi);
    if (!acompte) return { ok: false, raison: "Cet acompte n'est plus proposé pour ce virement. L'écran va se relire." };
    const r = await confirmerAcompte(ctx, virementId, acompte);
    if (!r.ok) return r;
    const piece = pieceDuVirement("acompte", acompte);
    if (r.rattache) return { ok: true, fait: `Relié à ${piece}, déjà coché sur sa facture.` };
    const surSaFacture = r.coche ? "Il est coché sur sa facture." : "Il sera coché sur sa facture.";
    const attendu = enCentimes(acompte.reste);
    const recu = enCentimes(v.montant);
    if (attendu === null || recu === null) return { ok: true, fait: surSaFacture };
    if (recu < attendu) return { ok: true, fait: `${enEuros(recu / 100)} notés sur ${piece}. ${surSaFacture}` };
    const recuEnEntier = `${piece.charAt(0).toUpperCase()}${piece.slice(1)} est reçu. ${surSaFacture}`;
    if (recu > attendu) {
      const client = acompte.clientNom ? ` avec ${acompte.clientNom}` : "";
      return { ok: true, fait: `${recuEnEntier} Les ${enEuros((recu - attendu) / 100)} en trop restent à régler${client}.` };
    }
    return { ok: true, fait: recuEnEntier };
  }
  const facture = facturesProposees(p.proposition).find((f) => f.id === choisi);
  if (!facture) return { ok: false, raison: "Cette facture n'est plus proposée pour ce virement. L'écran va se relire." };

  const centimes = montantANoter(v, facture);
  const reste = enCentimes(facture.reste);
  const recu = enCentimes(v.montant);
  if (centimes === null || reste === null || recu === null) return { ok: false, raison: "Ce montant est illisible." };

  const r = await confirmerVirement(ctx, virementId, facture.id, (centimes / 100).toFixed(2));
  if (!r.ok) return r;
  // Relié au règlement qu'il avait déjà noté : rien de plus n'est payé, le reste ne bouge pas.
  if (r.rattache) return { ok: true, fait: `Relié au paiement déjà noté sur la facture ${facture.numero}.` };

  if (centimes < reste) {
    return {
      ok: true,
      fait: `${enEuros(centimes / 100)} notés sur la facture ${facture.numero}. Il reste ${enEuros((reste - centimes) / 100)} à recevoir.`,
    };
  }
  if (recu > reste) {
    const client = facture.clientNom ? ` avec ${facture.clientNom}` : "";
    return {
      ok: true,
      fait: `La facture ${facture.numero} est payée. Les ${enEuros((recu - reste) / 100)} en trop restent à régler${client}.`,
    };
  }
  return { ok: true, fait: `La facture ${facture.numero} est payée. Elle entre au relevé de TVA.` };
}

/** « Non » : ce virement ne paie aucune facture. Rien n'entre au relevé. */
export async function ecarterVirementAction(virementId: string): Promise<ReponseVirement> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "écarter un virement reçu");
  const r = await ecarterVirement(ctx, virementId);
  if (!r.ok) return r;
  return { ok: true, fait: "Noté comme sans facture. Rien n'entre au relevé." };
}

/** « Annuler » : la réponse se défait, le paiement noté par un oui est retiré. */
export async function defaireVirementAction(virementId: string): Promise<ReponseVirement> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "annuler une réponse à un virement");
  const r = await defaireReponse(ctx, virementId);
  if (!r.ok) return r;
  return { ok: true, fait: "" };
}
