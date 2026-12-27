import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { sesAllures } from "@/server/repositories/allures-documents";
import { getEntreprise } from "@/server/repositories/entreprises";
import { adresseDe } from "@/lib/reglages-du-papier";
import RubriqueReservee from "../../../RubriqueReservee";
import TableauClient from "./TableauClient";
import { situationOrdinaire } from "@/lib/tableau-en-cases";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/**
 * « Votre tableau » : son devis en cases, sa planche du 27 décembre 2026
 * (`appli/soignee/reprendre-son-devis.html`), codée sur son « tu peux coder
 * tout ce qu'on a vu ». Le tableau lu sur sa photo, ou celui de l'appli tout
 * prêt ; chaque geste attend « Valider », comme le reste du papier.
 *
 * Réservé au propriétaire, comme « L'allure de mes devis » : l'adresse se tape.
 */
export default async function TableauPage() {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  if (!(await estProprietaire(ctx))) {
    return <RubriqueReservee titre="Votre tableau" quoi="C'est l'aspect des documents que l'entreprise envoie à ses clients." />;
  }
  const [{ reglages, aValider }, entreprise] = await Promise.all([sesAllures(ctx), getEntreprise(ctx)]);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <EnTeteEcran
        allure="soignee"
        titre="Votre tableau"
        retour={{ href: adresseDe("/reglages/documents/allure", "devis"), libelle: "Retour à L'allure de mes devis" }}
      />
      <TableauClient
        formeInitiale={reglages.devis.forme}
        formeQuittee={reglages.devis.formeQuittee}
        aValiderInitial={aValider}
        // En franchise, la TVA n'est pas une donnée qu'un devis doit porter : ses gestes le savent.
        situation={situationOrdinaire(entreprise?.regimeTva)}
      />
    </div>
  );
}
