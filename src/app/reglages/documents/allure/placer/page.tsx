import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { sesAllures } from "@/server/repositories/allures-documents";
import { adresseDe } from "@/lib/reglages-du-papier";
import { typographieDe } from "@/lib/allure-documents";
import RubriqueReservee from "../../../RubriqueReservee";
import PlacerClient from "./PlacerClient";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/**
 * « Placer mon logo » — sa planche du 8 décembre 2026
 * (`appli/logo-a-sa-place.html`), codée sur son « coder cette planche-là » du 9 :
 * ses logos, le texte encadré et le fond de page.
 *
 * Sous « L'allure de mes devis », d'où le bouton « Placer sur la page » y mène.
 * Réservé au propriétaire, comme elle : l'adresse se tape.
 */
export default async function PlacerPage({ searchParams }: { searchParams: Promise<{ document?: string; depuis?: string }> }) {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  if (!(await estProprietaire(ctx))) {
    return (
      <RubriqueReservee
        titre="Placer mon logo"
        quoi="C'est l'aspect des documents que l'entreprise envoie à ses clients."
      />
    );
  }

  const [{ reglages, aValider }, demande] = await Promise.all([sesAllures(ctx), searchParams]);
  const document = demande.document === "facture" ? "facture" : "devis";
  const { allure, logos, places, fond } = reglages[document];

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <EnTeteEcran
        allure="soignee"
        titre="Placer mon logo"
        // Venu de « Votre tableau », sa flèche l'y ramène (sa règle du 24 décembre 2026 : toujours un retour).
        retour={
          demande.depuis === "tableau" && document === "devis"
            ? { href: "/reglages/documents/allure/tableau", libelle: "Retour à Votre tableau" }
            : { href: adresseDe("/reglages/documents/allure", document), libelle: "Retour à L'allure de mes devis" }
        }
      />
      <PlacerClient
        document={document}
        aValiderInitial={aValider}
        logos={logos}
        placesInitiales={places}
        fondInitial={fond}
        // Le texte « dans la police du document » s'écrit dans les fichiers
        // mêmes que le PDF embarque pour sa typographie.
        typographie={typographieDe(allure.typographie).fichiers}
      />
    </div>
  );
}
