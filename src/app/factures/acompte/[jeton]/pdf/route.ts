import { NextResponse } from "next/server";
import { pdfFactureDAcompteParJeton } from "@/server/repositories/factures-d-acompte";
import { enTetesDeRemise, veutTelecharger } from "@/lib/remise-de-fichier";

// La facture d'acompte (migration 0256), ouverte par son client depuis le lien
// que le patron lui a envoyé, sans compte : le fichier né avec elle, jamais
// refait, comme la facture (`/factures/[jeton]/pdf`).
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  const fichier = await pdfFactureDAcompteParJeton(jeton);
  // Un lien inconnu et un lien expiré rendent la même page.
  if (!fichier) return NextResponse.redirect(new URL(`/factures/acompte/${encodeURIComponent(jeton)}`, req.url), 303);
  return new NextResponse(new Uint8Array(fichier.octets), {
    headers: {
      ...enTetesDeRemise({ telecharger: veutTelecharger(req.url), nom: fichier.nom, type: "application/pdf" }),
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
