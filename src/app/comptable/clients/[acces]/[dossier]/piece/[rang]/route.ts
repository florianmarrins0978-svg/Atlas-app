import { NextResponse } from "next/server";
import { typeDepuisCle } from "@/lib/type-de-fichier";
import { pieceDuDossierAuCabinet } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable, poserLaSessionComptable } from "@/server/session-comptable";
import { lireObjet } from "@/server/storage";

/**
 * UNE PIÈCE D'UN DOSSIER, POUR LE COMPTABLE INVITÉ : la photo d'un ticket,
 * une facture reçue, ou le PDF d'une vente. Le dossier est `en-cours`
 * (`DOSSIER_EN_COURS`) ou l'identifiant d'un dossier arrêté : la même route
 * sert l'écran du dossier en cours et la recherche sur l'exercice. La pièce
 * s'ouvre à côté, elle ne se télécharge pas.
 *
 * Le rang demandé n'ouvre que s'il est dans la liste qu'elle voit
 * (`pieceDuDossierAuCabinet`), jamais une clé de stockage. Tout refus est le même
 * 404 : la route ne dit pas ce qui existe chez les autres.
 */
const INTROUVABLE = () => NextResponse.json({ error: "Introuvable" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ acces: string; dossier: string; rang: string }> }) {
  const { acces, dossier, rang } = await params;
  const jeton = await jetonDeLaSessionComptable();
  const piece = await pieceDuDossierAuCabinet(jeton, acces, dossier, rang);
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
