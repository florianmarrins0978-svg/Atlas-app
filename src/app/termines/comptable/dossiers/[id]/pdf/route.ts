import { estUnIdentifiant } from "@/lib/identifiant";
import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { peutOuvrir } from "@/server/autorisation";
import { emporterLeDossier, regarderLeDossier } from "@/server/dossier-comptable";
import { enTetesDeRemise, veutTelecharger } from "@/lib/remise-de-fichier";

/**
 * LE PDF D'UN DOSSIER RANGÉ — « Ouvrir » (dans la visionneuse, d'où son
 * `/pdf` final) et « Télécharger » de Mes dossiers justifiés. Relu sous la RLS
 * par son identifiant, jamais par une clé de stockage ; réservé à qui ouvre le
 * dossier. Le regarder ne le fait pas sortir, le télécharger si
 * (`sortirLeDossier`).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;
  if (!(await peutOuvrir(ctx, "/termines/comptable"))) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  if (!estUnIdentifiant(id)) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const telecharger = veutTelecharger(req.url);
  const pdf = telecharger ? await emporterLeDossier(ctx, id, "pdf") : await regarderLeDossier(ctx, id);
  if (!pdf) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  return new NextResponse(new Uint8Array(pdf.contenu), {
    headers: {
      ...enTetesDeRemise({ telecharger, nom: pdf.nom, type: "application/pdf" }),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
