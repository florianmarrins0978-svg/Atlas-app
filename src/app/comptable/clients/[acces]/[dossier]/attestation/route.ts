import { NextResponse } from "next/server";
import { enTetesDeRemise, veutTelecharger } from "@/lib/remise-de-fichier";
import { fichierDeLAttestationAuCabinet } from "@/server/repositories/verification-comptable";
import { jetonDeLaSessionComptable, poserLaSessionComptable } from "@/server/session-comptable";
import { lireObjet } from "@/server/storage";

/**
 * L'ATTESTATION SIGNÉE D'UN DOSSIER, POUR LA COMPTABLE INVITÉE (16 décembre
 * 2026) : la dernière de ce dossier, par sa session, SON accès et le dossier,
 * jamais une clé de stockage venue du navigateur. Tout refus est le même 404,
 * comme ses autres fichiers (`[forme]/route.ts`).
 */
export async function GET(req: Request, { params }: { params: Promise<{ acces: string; dossier: string }> }) {
  const { acces, dossier } = await params;
  const jeton = await jetonDeLaSessionComptable();
  const a = await fichierDeLAttestationAuCabinet(jeton, acces, dossier);
  if (!a) return NextResponse.json({ error: "Introuvable" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const contenu = await lireObjet(a.cle);
  await poserLaSessionComptable(jeton);
  return new NextResponse(new Uint8Array(contenu), {
    headers: {
      ...enTetesDeRemise({ telecharger: veutTelecharger(req.url), nom: "Attestation de vérification.pdf", type: "application/pdf" }),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
