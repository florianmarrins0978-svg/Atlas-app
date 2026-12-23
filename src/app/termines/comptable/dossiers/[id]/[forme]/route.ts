import { estUnIdentifiant } from "@/lib/identifiant";
import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { peutOuvrir } from "@/server/autorisation";
import { emporterLeDossier } from "@/server/dossier-comptable";
import { enTetesDeRemise } from "@/lib/remise-de-fichier";

/**
 * L'EXCEL ET LE FEC D'IMPORT D'UN DOSSIER RANGÉ (ses choix du 24 novembre
 * 2026) : rangés avec le PDF au même instant, relus sous la RLS par
 * l'identifiant du dossier, jamais par une clé de stockage ; réservés à qui
 * ouvre le dossier, comme le PDF (`../pdf/route.ts`).
 *
 * Ils se TÉLÉCHARGENT toujours : ni l'un ni l'autre ne se regarde dans la
 * visionneuse, ils s'ouvrent dans le tableur ou le logiciel du comptable.
 */
const TYPE = {
  excel: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  // Le FEC est en ISO 8859-15 : le dire évite qu'un éditeur le lise en UTF-8
  // et casse chaque accent.
  fec: "text/plain; charset=iso-8859-15",
} as const;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; forme: string }> }) {
  const { id, forme } = await params;
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;
  if (!(await peutOuvrir(ctx, "/termines/comptable"))) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  if (!estUnIdentifiant(id) || (forme !== "excel" && forme !== "fec")) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const fichier = await emporterLeDossier(ctx, id, forme);
  if (!fichier) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  return new NextResponse(new Uint8Array(fichier.contenu), {
    headers: {
      ...enTetesDeRemise({ telecharger: true, nom: fichier.nom, type: TYPE[forme] }),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
