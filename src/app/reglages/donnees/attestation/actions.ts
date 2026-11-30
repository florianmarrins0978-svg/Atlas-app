"use server";

/**
 * SIGNER L'ATTESTATION DE CAISSE, le volet de l'artisan (sa planche
 * `attestation-de-caisse.html`, validée le 30 novembre 2026). Réservé au
 * patron : il signe pour son entreprise. Le refus se rend en valeur, son
 * message n'arriverait jamais jusqu'à lui autrement (`AGENTS.md`).
 */
import { revalidatePath } from "next/cache";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerProprietaire } from "@/server/autorisation";
import { signerAttestation } from "@/server/repositories/attestation-caisse";

export async function signerAttestationAction(): Promise<{ ok: true } | { ok: false; message: string }> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "signer l'attestation de caisse");
  const r = await signerAttestation(ctx);
  if (!r.ok) return { ok: false, message: r.raison };
  revalidatePath("/reglages/donnees/attestation");
  return { ok: true };
}
