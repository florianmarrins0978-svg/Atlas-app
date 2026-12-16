"use server";

import { exigerGestionDevis } from "@/server/garde-action";
import { getCurrentCtx } from "@/server/session-ctx";
import {
  ajouterUnEspaceDevant,
  basculerSautDePage,
  retirerLesEspacesDevant,
  retirerLesSautsDePage,
} from "@/server/repositories/devis";
import { cleDeSaut } from "@/lib/sauts-de-page";
import { leChantierAChange } from "@/server/le-chantier-a-change";

/**
 * « Nouvelle page ici », et la croix d'un saut — sa planche du 3 novembre
 * 2026. **Un refus attendu se rend en valeur de retour** (`AGENTS.md`, piège
 * 0 ter) : un devis parti, une clé qui ne désigne rien. Le message d'une
 * exception levée ici ne lui parviendrait jamais.
 */
export async function basculerSautDePageAction(
  devisId: string,
  cle: string
): Promise<{ ok: true; sauts: string[] } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "mettre en page un devis");
  const valide = cleDeSaut(cle);
  if (!valide) return { ok: false, raison: "Cette ligne ne se coupe pas." };
  // L'écran du devis montre ses sauts, et sa croix les BASCULE : revenu de
  // l'aperçu sans eux, il rajoutait celui qu'on venait d'y retirer (§712).
  const fait = await basculerSautDePage(ctx, devisId, valide);
  leChantierAChange();
  return fait;
}

/** « Tout remettre » : la mise en page d'Atlas, sans ses sauts ni ses espaces. */
export async function retirerLesSautsDePageAction(devisId: string): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "mettre en page un devis");
  const fait = await retirerLesSautsDePage(ctx, devisId);
  leChantierAChange();
  return fait;
}

/**
 * « Un espace ici », « Encore un espace » : sa réponse du 4 novembre 2026,
 * plusieurs « d'affilée ». Le refus « Plus de place sur cette page. » se rend
 * en valeur, et l'aperçu le dit à la place du bouton.
 */
export async function ajouterUnEspaceAction(
  devisId: string,
  cle: string
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "mettre en page un devis");
  const valide = cleDeSaut(cle);
  if (!valide) return { ok: false, raison: "Cette ligne ne prend pas d'espace." };
  const fait = await ajouterUnEspaceDevant(ctx, devisId, valide);
  leChantierAChange();
  return fait;
}

/** La croix de la puce des espaces. */
export async function retirerLesEspacesAction(
  devisId: string,
  cle: string
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerGestionDevis(ctx, "mettre en page un devis");
  const valide = cleDeSaut(cle);
  if (!valide) return { ok: false, raison: "Cette ligne ne prend pas d'espace." };
  const fait = await retirerLesEspacesDevant(ctx, devisId, valide);
  leChantierAChange();
  return fait;
}
