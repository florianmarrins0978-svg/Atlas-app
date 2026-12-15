import { NextResponse } from "next/server";
import { typeDepuisCle } from "@/lib/type-de-fichier";
import { pieceDuDossierEnCours } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable, poserLaSessionComptable } from "@/server/session-comptable";
import { lireObjet } from "@/server/storage";

/**
 * UNE PIÈCE DU DOSSIER EN COURS, POUR LE COMPTABLE INVITÉ : la photo d'un
 * ticket, une facture reçue, ou le PDF d'une vente. Elle s'ouvre à côté, elle
 * ne se télécharge pas : le dossier en cours peut encore changer.
 *
 * Le rang demandé n'ouvre que s'il est dans la liste qu'elle voit
 * (`pieceDuDossierEnCours`), jamais une clé de stockage. Tout refus est le
 * même 404 : la route ne dit pas ce qui existe chez les autres.
 */
const INTROUVABLE = () => NextResponse.json({ error: "Introuvable" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ acces: string; rang: string }> }) {
  const { acces, rang } = await params;
  const jeton = await jetonDeLaSessionComptable();
  const piece = await pieceDuDossierEnCours(jeton, acces, rang);
  if (!piece) return INTROUVABLE();
  const contenu = await lireObjet(piece.cle);
  await poserLaSessionComptable(jeton);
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
