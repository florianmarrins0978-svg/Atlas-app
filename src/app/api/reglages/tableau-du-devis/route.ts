import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { estProprietaire } from "@/server/autorisation";
import { papierDuTableau } from "@/server/repositories/devis";

// La page de « Votre tableau » (sa planche du 27 décembre 2026) : son vrai
// devis habillé de tout ce qu'il règle, et la place de chaque partie du
// tableau (`papierDuTableau`). Sans devis, `{ aucun: true }` : jamais un
// papier d'exemple. Réservée au propriétaire, comme l'écran qui la lit, par le
// même « Introuvable » que « Placer mon logo ». **Rien ne s'écrit.**
export async function GET() {
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;
  if (!(await estProprietaire(ctx))) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  const papier = await papierDuTableau(ctx);
  const sansCache = { headers: { "Cache-Control": "no-store" } };
  if (!papier) return NextResponse.json({ aucun: true }, sansCache);
  return NextResponse.json({ pdf: Buffer.from(papier.pdf).toString("base64"), parties: papier.parties }, sansCache);
}
