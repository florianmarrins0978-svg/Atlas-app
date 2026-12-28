import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { estEditeur } from "@/server/editeur";
import { lesFacturesCause } from "@/server/repositories/factures-atlas";
import { lireObjet } from "@/server/storage";
import { logger } from "@/server/logger";
import { entreeDesAbsents, fluxDeLArchive, type EntreeArchive } from "@/lib/archive-zip";
import { fichiersPourLeComptable } from "@/lib/factures-cause";
import { jourIso } from "@/lib/jour";
import { enTetesDeRemise } from "@/lib/remise-de-fichier";
import { ecrireClasseur } from "@/lib/xlsx";

// « Pour votre comptable », sous les factures Cause émises (sa réponse « A »
// du 28 décembre 2026, `appli/soignee/factures-cause.html`) : la liste de
// l'année et ses PDF, l'année en cours et la précédente, en un fichier que
// `BoutonTelechargerDocument` range par la feuille de partage.
//
// **Une adresse, pas une action serveur**, comme « Tout télécharger » d'un
// client : un fichier n'a pas à traverser le mécanisme des actions.

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;
  if (!(await estEditeur(ctx))) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const maintenant = new Date();
  const { emises } = await lesFacturesCause(ctx, jourIso(maintenant));
  const fichiers = fichiersPourLeComptable(emises, jourIso(maintenant));

  async function* entrees(): AsyncGenerator<EntreeArchive> {
    const absents: string[] = [];
    for (const annee of fichiers.annees) {
      yield { nom: annee.liste.nom, contenu: await ecrireClasseur([annee.liste.feuille], maintenant) };
      for (const pdf of annee.pdfs) {
        // **Un PDF qui manque n'arrête pas le fichier, et il se DIT** : le
        // reste part, « A lire.txt » nomme ce qui n'a pas pu suivre.
        try {
          yield { nom: pdf.chemin, contenu: new Uint8Array(await lireObjet(pdf.cle)) };
        } catch (err) {
          logger.error("PDF absent du fichier des factures Cause", { chemin: pdf.chemin, erreur: err instanceof Error ? err.message : String(err) });
          absents.push(pdf.chemin);
        }
      }
    }
    const aLire = entreeDesAbsents("sont dans la liste de leur année", absents);
    if (aLire) yield aLire;
  }

  return new NextResponse(fluxDeLArchive(entrees(), maintenant), {
    headers: {
      ...enTetesDeRemise({ telecharger: true, nom: fichiers.nom, type: "application/zip" }),
      "Cache-Control": "no-store",
    },
  });
}
