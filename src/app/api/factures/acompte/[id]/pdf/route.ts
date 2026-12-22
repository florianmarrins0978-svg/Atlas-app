import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { pdfDeLaFactureDAcompte } from "@/server/repositories/factures-d-acompte";
import { enTetesDeRemise, veutTelecharger } from "@/lib/remise-de-fichier";
import { logger } from "@/server/logger";

/**
 * Le PDF d'une facture d'acompte (migration 0256), tel qu'il est né. Sous
 * `/api/factures/` : la porte de la facture, fermée au commercial par
 * `FACTURE_DU_CHANTIER` (`src/lib/acces-roles.ts`) ; la RLS ne laisse lire que
 * celles de l'entreprise.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;

  let piece: Awaited<ReturnType<typeof pdfDeLaFactureDAcompte>>;
  try {
    piece = await pdfDeLaFactureDAcompte(ctx, id);
  } catch (err) {
    // Le fichier manque au stockage : le journal le dit, l'écran reçoit un « introuvable ».
    logger.error("PDF de facture d'acompte illisible", { factureDAcompteId: id, erreur: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({ error: "Fichier introuvable" }, { status: 404 });
  }
  if (!piece) return NextResponse.json({ error: "Facture d'acompte introuvable" }, { status: 404 });

  return new NextResponse(new Uint8Array(piece.pdf), {
    headers: enTetesDeRemise({ telecharger: veutTelecharger(req.url), nom: `${piece.numero}.pdf`, type: "application/pdf" }),
  });
}
