import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { getEntreprise } from "@/server/repositories/entreprises";
import { lirePlaces } from "@/lib/places-du-papier";
import RubriqueReservee from "../../../RubriqueReservee";
import PlacerClient from "./PlacerClient";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/**
 * « Placer mon logo » — sa planche du 8 décembre 2026
 * (`appli/logo-a-sa-place.html`), codée sur son « coder cette planche-là » du 9.
 *
 * Sous « L'allure de mes devis », d'où le bouton « Placer sur la page » y mène.
 * Réservé au propriétaire, comme elle : l'adresse se tape.
 */
export default async function PlacerPage() {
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

  const entreprise = await getEntreprise(ctx);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <EnTeteEcran
        allure="soignee"
        titre="Placer mon logo"
        retour={{ href: "/reglages/documents/allure", libelle: "Retour à L'allure de mes devis" }}
      />
      <PlacerClient logo={entreprise?.logoStorageKey ?? null} placesInitiales={lirePlaces(entreprise?.docPlaces)} />
    </div>
  );
}
