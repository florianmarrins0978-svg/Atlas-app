import { estUnIdentifiant } from "@/lib/identifiant";
import { NextResponse } from "next/server";
import { factureAnnuleeParJeton, pieceParJeton } from "@/server/repositories/verification-comptable";
import { lireObjet } from "@/server/storage";
import { typeDepuisCle } from "@/lib/type-de-fichier";

/**
 * LA PIÈCE D'ORIGINE D'UNE LIGNE, pour le comptable : la photo du ticket ou la
 * facture reçue. Elle prend le jeton et l'identifiant de la LIGNE, jamais une
 * clé de stockage : une ligne hors du dossier, ou d'une autre entreprise, rend
 * « introuvable » (`pieceParJeton`). `facture-<numéro>` ouvre la facture d'un
 * règlement que ce dossier annule (`factureAnnuleeParJeton`), comme depuis son
 * espace.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ jeton: string; ligne: string }> }) {
  const { jeton, ligne } = await params;
  const facture = /^facture-(.+)$/.exec(ligne)?.[1];
  const piece = facture ? await factureAnnuleeParJeton(jeton, facture) : estUnIdentifiant(ligne) ? await pieceParJeton(jeton, ligne) : null;
  if (!piece) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  const contenu = await lireObjet(piece.cle);
  return new NextResponse(new Uint8Array(contenu), {
    headers: {
      "Content-Type": typeDepuisCle(piece.cle),
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
