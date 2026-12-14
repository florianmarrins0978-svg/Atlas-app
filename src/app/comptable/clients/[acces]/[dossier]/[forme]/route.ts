import { NextResponse } from "next/server";
import { estFormeDuDossier, type FormeDuDossier } from "@/lib/acces-comptable";
import { enTetesDeRemise } from "@/lib/remise-de-fichier";
import { fichierPourLeComptable } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable, poserLaSessionComptable } from "@/server/session-comptable";

/**
 * UN FICHIER D'UN DOSSIER ARRÊTÉ, POUR LE COMPTABLE INVITÉ.
 *
 * Rien ne vient du navigateur sinon le cookie de sa session et deux
 * identifiants : l'entreprise se déduit de l'ACCÈS, sous la RLS, et un
 * identifiant d'un autre cabinet ne rend rien (`fichierPourLeComptable`).
 * Tout refus est un 404, le même pour « pas à vous » et « n'existe pas » : la
 * route ne dit pas ce qui existe chez les autres.
 *
 * Chaque fichier remis s'écrit au journal du patron, dans la transaction qui
 * le lit. **Et le cookie se renouvelle** pour 400 jours : sa connexion n'a pas
 * de fin (sa décision du 14 décembre 2026), mais un navigateur n'en garde pas
 * davantage ; tant qu'elle vient chercher ses fichiers, elle ne retape rien.
 */
const TYPE: Record<FormeDuDossier, string> = {
  pdf: "application/pdf",
  excel: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  // Le FEC est en ISO 8859-15 : le dire évite qu'un éditeur le lise en UTF-8.
  fec: "text/plain; charset=iso-8859-15",
};

const INTROUVABLE = () => NextResponse.json({ error: "Introuvable" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ acces: string; dossier: string; forme: string }> }) {
  const { acces, dossier, forme } = await params;
  if (!estFormeDuDossier(forme)) return INTROUVABLE();
  const jeton = await jetonDeLaSessionComptable();
  const fichier = await fichierPourLeComptable(jeton, acces, dossier, forme);
  if (!fichier) return INTROUVABLE();
  await poserLaSessionComptable(jeton);
  return new NextResponse(new Uint8Array(fichier.contenu), {
    headers: {
      ...enTetesDeRemise({ telecharger: true, nom: fichier.nom, type: TYPE[forme] }),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
