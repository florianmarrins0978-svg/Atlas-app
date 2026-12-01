import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { peutOuvrir } from "@/server/autorisation";
import { composerLeDossier } from "@/server/dossier-comptable";
import { enTetesDeRemise } from "@/lib/remise-de-fichier";
import { demandeDApercu } from "@/lib/apercu-du-dossier";

/**
 * LE PDF DE L'APERÇU, avant l'arrêt : composé à la demande par la même
 * fonction que l'arrêt (`composerLeDossier`), jamais rangé. Réservé à qui
 * ouvre Pour mon comptable, comme le PDF d'un dossier rangé.
 */
export async function GET(req: Request) {
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;
  if (!(await peutOuvrir(ctx, "/termines/comptable"))) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  const p = new URL(req.url).searchParams;
  const demande = demandeDApercu({ du: p.get("du") ?? undefined, au: p.get("au") ?? undefined });
  if (!demande) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const r = await composerLeDossier(ctx, { ...demande, maintenant: new Date() });
  // Le refus se lit sur l'écran de l'aperçu, qui compose de son côté.
  if (!r.ok) return NextResponse.json({ error: r.raison }, { status: 409 });
  return new NextResponse(new Uint8Array(r.dossier.pdf), {
    headers: {
      ...enTetesDeRemise({ telecharger: false, nom: `Aperçu du dossier du ${r.dossier.du} au ${r.dossier.au}.pdf`, type: "application/pdf" }),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
