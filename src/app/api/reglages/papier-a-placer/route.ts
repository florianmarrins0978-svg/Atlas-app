import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { estProprietaire } from "@/server/autorisation";
import { papierPourPlacerLeLogo } from "@/server/repositories/factures";

// La page de l'écran « Placer mon logo » (sa planche du 8 décembre 2026) : son
// dernier devis envoyé, sans logo ni fond peint, les deux blocs de son en-tête
// tels que la fabrique les a mesurés, et le logo des services à la personne
// que l'écran pose à côté des siens (`papierPourPlacerLeLogo`).
//
// **Réservée au propriétaire, comme l'écran qui la lit**, et par le même
// « Introuvable » que la facture d'exemple : une adresse d'API se tape.
//
// **Rien ne s'écrit** : ni devis, ni fichier, ni numéro.
export async function GET() {
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;
  if (!(await estProprietaire(ctx))) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const { pdf, enTete, fond, services } = await papierPourPlacerLeLogo(ctx);
  return NextResponse.json(
    { pdf: Buffer.from(pdf).toString("base64"), enTete, fond, services },
    { headers: { "Cache-Control": "no-store" } }
  );
}
