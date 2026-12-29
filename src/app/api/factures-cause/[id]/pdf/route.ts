import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { estEditeur } from "@/server/editeur";
import { pdfDeLaFactureCause } from "@/server/repositories/factures-atlas";
import { enTetesDeRemise, veutTelecharger } from "@/lib/remise-de-fichier";
import { logger } from "@/server/logger";

/**
 * Le PDF d'une facture Cause, tel qu'il est parti, à l'éditeur seul (sa
 * réponse « A » du 28 décembre 2026 : l'écran des factures Cause l'ouvre dans
 * la visionneuse). Pour tout autre compte, elle n'existe pas : 404, comme
 * l'écran (`notFound`).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;
  if (!(await estEditeur(ctx))) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  let facture: Awaited<ReturnType<typeof pdfDeLaFactureCause>>;
  try {
    facture = await pdfDeLaFactureCause(ctx, id);
  } catch (err) {
    // Le fichier manque au stockage : on le dit au journal, et l'écran reçoit
    // un « introuvable » plutôt qu'un identifiant opaque.
    logger.error("PDF de facture Cause illisible", { factureId: id, erreur: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({ error: "Fichier introuvable" }, { status: 404 });
  }
  if (!facture) return NextResponse.json({ error: "Facture introuvable" }, { status: 404 });

  return new NextResponse(new Uint8Array(facture.pdf), {
    headers: enTetesDeRemise({ telecharger: veutTelecharger(req.url), nom: `${facture.numero}.pdf`, type: "application/pdf" }),
  });
}
