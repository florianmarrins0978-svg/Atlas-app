import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { getRole } from "@/server/autorisation";
import { exigerChantierDansSaPortee } from "@/server/garde-action";
import { peutPoserUnRetour } from "@/lib/acces-roles";
import { lireObjet } from "@/server/storage";
import { pdfDeLaFicheDeSecurite } from "@/server/pdf/pdf-de-la-fiche-de-securite";
import { carteDuPointImprimee } from "@/server/carte/geoplateforme-tuiles";
import { enTetesDeRemise, veutTelecharger } from "@/lib/remise-de-fichier";

// LE PDF DE LA FICHE DE SÉCURITÉ — refait à la demande depuis le contenu gardé.
//
// Sous /planning, comme la fiche elle-même : un salarié doit pouvoir l'ouvrir
// sur le chantier (« disponible en permanence sur le chantier »). Le même
// chemin sert « Ouvrir » (dans le navigateur), « Enregistrer » (`?telecharger=1`,
// le téléphone le range dans ses fichiers) et « Transmettre » (le PDF lu puis
// posé sur la feuille de partage).

export async function GET(requete: Request, { params }: { params: Promise<{ chantierId: string }> }) {
  const { chantierId } = await params;
  const ctx = await getCurrentCtx();
  const role = await getRole(ctx);
  if (!role || !peutPoserUnRetour(role)) return NextResponse.json({ error: "Interdit" }, { status: 403 });
  await exigerChantierDansSaPortee(ctx, chantierId, "ouvrir le PDF de la fiche de sécurité");
  const pdf = await pdfDeLaFicheDeSecurite(ctx, chantierId, { lire: lireObjet, carte: carteDuPointImprimee });
  if (!pdf) return NextResponse.json({ error: "Aucune fiche pour ce chantier" }, { status: 404 });
  return new NextResponse(new Uint8Array(pdf), {
    headers: enTetesDeRemise({
      telecharger: veutTelecharger(requete.url),
      nom: "fiche-de-securite.pdf",
      type: "application/pdf",
    }),
  });
}
