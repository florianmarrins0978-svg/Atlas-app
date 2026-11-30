import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { papierDeLAttestationDeCaisse } from "@/server/repositories/attestation-caisse";
import { composerAttestationDeCaisse } from "@/server/pdf/attestation-caisse-pdf";
import { enTetesDeRemise, veutTelecharger } from "@/lib/remise-de-fichier";

/**
 * LE PDF DE L'ATTESTATION DE CAISSE, composé à la demande depuis le même texte
 * que l'écran. **Seulement signée des deux côtés** : un papier à moitié signé
 * qu'on montrerait au contrôleur ne vaudrait rien, et dirait le contraire.
 * Réservé au patron, comme Mes données.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await getCurrentCtx();
  if (!(await estProprietaire(ctx))) return NextResponse.json({ error: "Réservé au patron." }, { status: 403 });
  const { contenu, signee, editeurASigne } = await papierDeLAttestationDeCaisse(ctx);
  if (!signee || !editeurASigne) return NextResponse.json({ error: "L'attestation n'est pas signée." }, { status: 409 });
  const { octets } = await composerAttestationDeCaisse(contenu);
  return new NextResponse(new Uint8Array(octets), {
    headers: {
      ...enTetesDeRemise({ telecharger: veutTelecharger(req.url), nom: "Attestation de caisse.pdf", type: "application/pdf" }),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
