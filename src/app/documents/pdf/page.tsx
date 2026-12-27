import { notFound } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import PieceALEncre from "@/components/atlas/PieceALEncre";
import { colors, font } from "@/lib/design-tokens";
import {
  adresseDeLaMiseEnPage,
  devisAMettreEnPage,
  estLePapierDeLaPiece,
  fichierAccepteParLaVisionneuse,
  surlignageDeLAdresse,
} from "@/lib/visionneuse-pdf";
import VisionneusePdf from "./VisionneusePdf";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/**
 * L'écran qui peint un PDF DANS l'application — sa capture du 11 septembre
 * 2026 : *« quand j'ouvre le pdf pour voir la facture j'ai pas de touche
 * retour »*. Le pourquoi et ce que l'adresse accepte sont dans
 * `src/lib/visionneuse-pdf.ts`.
 *
 * Aucune lecture en base ici : le fichier est demandé par le navigateur à sa
 * route, qui pose elle-même l'entreprise et le rôle (`exigerOuverture`). Cet
 * écran ne sait rien de plus sur le document que son adresse et son titre.
 */
export default async function VisionneusePdfPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await garderLaPage();
  const params = await searchParams;
  const fichier = fichierAccepteParLaVisionneuse(
    typeof params.fichier === "string" ? params.fichier : undefined
  );
  if (!fichier) notFound();
  const titre = typeof params.titre === "string" && params.titre.trim() ? params.titre.trim() : "Document";
  const surtitre = typeof params.de === "string" && params.de.trim() ? params.de.trim() : undefined;
  // L'aperçu d'un devis brouillon se met en page d'un doigt (sa planche du
  // 3 novembre 2026). L'écran n'en sait toujours pas plus : la route de mise
  // en page dit si ce devis et ce rôle le permettent.
  const devisId = devisAMettreEnPage(fichier, params.couper);

  const ecran = (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        <EnTeteEcran
          surtitre={surtitre}
          titre={titre}
          // Le repli, quand aucun écran ne précède : ouvert à froid depuis un
          // signet, il n'y a rien à quoi revenir sinon l'accueil.
          retour={{ href: "/", libelle: "Retour à l'accueil" }}
        />
        <VisionneusePdf
          fichier={fichier}
          miseEnPage={devisId ? { devisId, adresse: adresseDeLaMiseEnPage(devisId) } : null}
          surligner={surlignageDeLAdresse(params.surligner, params.note)}
        />
      </div>
    </div>
  );
  // L'écran est partagé par tous les documents ; quand il montre le devis,
  // la facture ou l'avoir, il est la pièce, et s'écrit à l'encre comme elle.
  return estLePapierDeLaPiece(fichier) ? <PieceALEncre>{ecran}</PieceALEncre> : ecran;
}
