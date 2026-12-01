import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { listerCartes, motsAProposer } from "@/server/repositories/mots-catalogue";
import CatalogueClient from "./CatalogueClient";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/**
 * Le catalogue — le vocabulaire du métier, et ses mots à lui par-dessus.
 *
 * **Il a posé la même question deux fois**, capture à l'appui (14 puis 17 août
 * 2026) : *« À quoi sert cette page ?? On peut rien modifier rajouter »*. Un
 * écran qu'il faut expliquer deux fois n'est pas mal compris : il ne dit pas ce
 * qu'il fait. Arrangement **B** de `docs/maquettes/72-mes-mots-au-catalogue.html`.
 *
 * **Trois choses ont changé, et chacune répare un défaut qu'il a vu :**
 *
 *   - **la flèche de retour** existe enfin. On arrive ici depuis « Tarifs &
 *     catalogue » et on n'en repartait que par la barre du bas ;
 *   - **« Aucun prix encore constaté par votre entreprise » a disparu.** Cette
 *     phrase interrogeait `historique_prix`, une mémoire que l'application
 *     n'écrit nulle part : elle ne se serait JAMAIS éteinte. Aucun montant ne
 *     la remplace — la mémoire vivante (`lecons_prix`) range par nature de
 *     chantier, pas par mot de catalogue, et afficher un prix d'abattage sous
 *     « Élagage » serait pire que la phrase d'hier, qui au moins n'inventait
 *     rien (question laissée ouverte au bas de la planche) ;
 *   - **« Synonymes » et « Variantes » disaient la même chose.** Un seul mot
 *     désormais : « Aussi appelé ».
 */
export default async function CataloguePage() {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  const [prestations, materiels, proposes] = await Promise.all([
    listerCartes(ctx, "prestation"),
    listerCartes(ctx, "materiel"),
    // Ce qu'Atlas a entendu et ne connaît pas (17 août 2026). Vide la plupart
    // du temps : il faut une dictée récente, un mot inconnu dedans, et une
    // ligne retenue que le catalogue reconnaît.
    motsAProposer(ctx),
  ]);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        {/* **L'EN-TÊTE SOIGNÉE DEPUIS LE 30 NOVEMBRE 2026**, celle de « Mes
            tarifs » (planche `appli/soignee/mes-prix-et-catalogue.html`). Le
            titre reprend le nom de la ligne qui y mène, « Le catalogue », et le
            surtitre « Réglages » part. La phrase ne change pas. */}
        <EnTeteEcran
          allure="soignee"
          titre="Le catalogue"
          retour={{ href: "/reglages/tarifs", libelle: "Retour aux tarifs" }}
          precision="Les mots que Cause reconnaît quand vous dictez."
        />

        <CatalogueClient prestations={prestations} materiels={materiels} proposes={proposes} />
      </div>
    </div>
  );
}
