import { NextResponse } from "next/server";
import { entreeDesAbsents, fluxDeLArchive, type EntreeArchive } from "@/lib/archive-zip";
import { enTetesDeRemise } from "@/lib/remise-de-fichier";
import { logger } from "@/server/logger";
import { lireObjet } from "@/server/storage";
import { noterLeZip, zipPourLeComptable } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable, poserLaSessionComptable } from "@/server/session-comptable";

/**
 * TOUT UN DOSSIER ARRÊTÉ EN UN .ZIP, POUR LE COMPTABLE INVITÉ (sa planche du
 * 8 décembre, « Tout le mois, rangé ») : Ventes, Achats et frais, Banque, et
 * l'Excel et le FEC dans « Pour votre logiciel » (`fichiersDuZip`).
 *
 * Les refus sont ceux d'un fichier seul (`[forme]/route.ts`) : un 404, le
 * même pour « pas à vous » et « n'existe pas ».
 *
 * **Ce qu'il emporte se lit dans une transaction, le .zip se remplit hors
 * d'elle** : cinquante photos ne tiennent pas une connexion à la base.
 * Chaque pièce se lit au moment de partir, une à la fois.
 *
 * **Une pièce qui manque n'arrête pas le dossier, et elle se DIT** dans
 * « A lire.txt », comme le dossier d'un client (`api/clients/[id]/dossier`) :
 * un .zip qui se tairait laisserait croire qu'il est complet.
 *
 * **Le journal du patron s'écrit avant le catalogue du .zip**, sans lequel
 * aucun .zip ne s'ouvre. Un journal qui refuse fait donc tomber le .zip avec
 * lui : rien ne part chez elle que l'artisan ne voie.
 */
export const dynamic = "force-dynamic";

const INTROUVABLE = () => NextResponse.json({ error: "Introuvable" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ acces: string; dossier: string }> }) {
  const { acces, dossier } = await params;
  const jeton = await jetonDeLaSessionComptable();
  const zip = await zipPourLeComptable(jeton, acces, dossier);
  if (!zip) return INTROUVABLE();
  await poserLaSessionComptable(jeton);
  const { nom, fichiers } = zip;

  async function* entrees(): AsyncGenerator<EntreeArchive> {
    const absents: string[] = [];
    for (const f of fichiers) {
      let contenu: Uint8Array | null = null;
      if (f.cle) {
        try {
          contenu = new Uint8Array(await lireObjet(f.cle));
        } catch (erreur) {
          logger.error("Pièce absente du .zip d'un dossier arrêté", { chemin: f.chemin, erreur: erreur instanceof Error ? erreur.message : String(erreur) });
        }
      }
      if (contenu) yield { nom: f.chemin, contenu };
      else absents.push(f.chemin);
    }
    const aLire = entreeDesAbsents("sont au dossier", absents);
    if (aLire) yield aLire;
    if (!(await noterLeZip(jeton, acces, nom))) throw new Error("Le journal du patron refuse le .zip : la session ou l'accès du comptable ne tient plus.");
  }

  const flux = fluxDeLArchive(entrees(), new Date());

  return new NextResponse(flux, {
    headers: {
      ...enTetesDeRemise({ telecharger: true, nom, type: "application/zip" }),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
