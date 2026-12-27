import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { getEntreprise } from "@/server/repositories/entreprises";
import { sesAllures } from "@/server/repositories/allures-documents";
import RubriqueReservee from "../../RubriqueReservee";
import AllureClient from "./AllureClient";
import { situationOrdinaire } from "@/lib/tableau-en-cases";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/** « L'allure de mes devis » — sa demande du 23 août 2026, écran à part. */
export default async function AllurePage({ searchParams }: { searchParams: Promise<{ document?: string }> }) {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  if (!(await estProprietaire(ctx))) {
    return (
      <RubriqueReservee
        titre="L'allure de mes devis"
        quoi="C'est l'aspect des documents que l'entreprise envoie à ses clients."
      />
    );
  }

  const [entreprise, allures, { document }] = await Promise.all([getEntreprise(ctx), sesAllures(ctx), searchParams]);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <EnTeteEcran
        allure="soignee"
        titre="L'allure de mes devis"
        retour={{ href: "/reglages/documents", libelle: "Retour à Devis & factures" }}
      />
      <AllureClient
        alluresInitiales={allures}
        documentInitial={document === "facture" ? "facture" : "devis"}
        entrepriseNom={entreprise?.nom ?? ""}
        // L'aperçu porte le numéro à droite du titre, comme le PDF, et au
        // format qu'il a choisi.
        formatNumero={entreprise?.formatNumero ?? null}
        // Son régime de TVA : le tableau de l'appli et l'aperçu en cases ne
        // montrent que ce que ses devis imprimeront.
        situation={situationOrdinaire(entreprise?.regimeTva)}
      />
    </div>
  );
}
