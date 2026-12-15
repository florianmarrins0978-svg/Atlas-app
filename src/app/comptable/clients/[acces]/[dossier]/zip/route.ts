import { NextResponse } from "next/server";
import { ecrireArchiveZip, type EntreeArchive } from "@/lib/archive-zip";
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
      const contenu = f.cle ? await lirePiece(f.cle, f.chemin) : null;
      if (contenu) yield { nom: f.chemin, contenu };
      else absents.push(f.chemin);
    }
    if (absents.length) {
      yield {
        nom: "A lire.txt",
        contenu: new TextEncoder().encode(
          "Ces pièces sont au dossier, mais leur fichier n'a pas été retrouvé.\nAucune n'a été refaite à la place de l'original.\n\n" + absents.join("\n") + "\n"
        ),
      };
    }
    if (!(await noterLeZip(jeton, acces, nom))) throw new Error("Le journal du patron refuse le .zip : la session ou l'accès du comptable ne tient plus.");
  }

  // Construit UNE fois, hors du flux : dans `pull`, il repartirait de zéro à
  // chaque morceau demandé (`api/mes-donnees`).
  const archive = ecrireArchiveZip(entrees(), new Date());
  const flux = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await archive.next();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    async cancel() {
      await archive.return(undefined);
    },
  });

  return new NextResponse(flux, {
    headers: {
      ...enTetesDeRemise({ telecharger: true, nom, type: "application/zip" }),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Une pièce du stockage, ou `null` quand il ne la rend pas : elle part dans « A lire.txt ». */
async function lirePiece(cle: string, chemin: string): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await lireObjet(cle));
  } catch (erreur) {
    logger.error("Pièce absente du .zip d'un dossier arrêté", { chemin, erreur: erreur instanceof Error ? erreur.message : String(erreur) });
    return null;
  }
}
