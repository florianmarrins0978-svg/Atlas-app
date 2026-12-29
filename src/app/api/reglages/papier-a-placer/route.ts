import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { estProprietaire } from "@/server/autorisation";
import { papierPourPlacerLeLogo } from "@/server/repositories/devis";
import { papierDeLaFacturePourPlacerLeLogo } from "@/server/repositories/factures";
import { estUnDocumentHabille } from "@/lib/reglages-du-papier";

// La page de l'écran « Placer mon logo » (sa planche du 8 décembre 2026) : son
// vrai devis, sans logo ni fond peint, les deux blocs de son en-tête tels que
// la fabrique les a mesurés, et le logo des services à la personne que
// l'écran pose à côté des siens (`papierPourPlacerLeLogo`). `?document=facture` :
// la même chose, sur sa vraie facture. Sans aucun, `{ aucun: true }` : jamais
// un papier d'exemple.
//
// **Réservée au propriétaire, comme l'écran qui la lit**, et par le même
// « Introuvable » que la facture d'exemple : une adresse d'API se tape.
//
// **Rien ne s'écrit** : ni devis, ni fichier, ni numéro.
export async function GET(req: Request) {
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;
  if (!(await estProprietaire(ctx))) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const document = new URL(req.url).searchParams.get("document");
  if (!estUnDocumentHabille(document)) return NextResponse.json({ error: "Document inconnu" }, { status: 400 });

  const papier = document === "facture" ? await papierDeLaFacturePourPlacerLeLogo(ctx) : await papierPourPlacerLeLogo(ctx);
  const sansCache = { headers: { "Cache-Control": "no-store" } };
  if (!papier) return NextResponse.json({ aucun: true }, sansCache);
  const { pdf, enTete, fond, services, basDuPied } = papier;
  return NextResponse.json({ pdf: Buffer.from(pdf).toString("base64"), enTete, fond, services, basDuPied }, sansCache);
}
