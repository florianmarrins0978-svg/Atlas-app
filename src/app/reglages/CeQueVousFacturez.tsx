"use client";

import { useState } from "react";
import { colors } from "@/lib/design-tokens";
import ChoixEnRangees from "@/components/atlas/reglages/ChoixEnRangees";
import type { CeQueLOnFacture } from "@/lib/cadre-de-facturation";
import { reglerCeQueVousFacturezAction } from "./actions";

/**
 * « Vous facturez » — sa planche du 27 décembre 2026
 * (`appli/soignee/ce-que-vous-facturez.html`), dans « Votre TVA ».
 *
 * **Rien de coché d'office** (son choix B) : la loi demande à chaque facture
 * s'il s'agit de biens, de services ou des deux (CGI, ann. II, art. 242 nonies
 * A, I-8° bis), et Cause ne devine pas un fait de son métier. Sa première
 * facture attend la réponse, comme une adresse manquante
 * (`manquesDeLaFacture`), et « Compléter » mène ici.
 *
 * **La même pièce que « Je reverse ma TVA aux impôts »** (`ChoixEnRangees`),
 * juste au-dessus. Il paraît aussi en franchise : la mention ne dépend pas de
 * la TVA.
 */
export default function CeQueVousFacturez({ initial }: { initial: CeQueLOnFacture | null }) {
  const [choisi, setChoisi] = useState<CeQueLOnFacture | null>(initial);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  async function choisir(valeur: CeQueLOnFacture) {
    if (valeur === choisi) return;
    const avant = choisi;
    setChoisi(valeur);
    setRefus(null);
    setEnCours(true);
    try {
      const r = await reglerCeQueVousFacturezAction(valeur);
      if (!r.ok) {
        setChoisi(avant);
        setRefus(r.raison);
      }
    } catch {
      // L'appel n'a pas abouti (réseau, droits) : la rangée revient à ce qui
      // est enregistré, comme `ExigibiliteTva`, et il le lit.
      setChoisi(avant);
      setRefus("Le changement n'a pas pu être enregistré. Réessayez.");
    } finally {
      setEnCours(false);
    }
  }

  const OPTIONS: { valeur: CeQueLOnFacture; titre: string; quoi: string; dataAtlas: string }[] = [
    { valeur: "prestations", titre: "Des prestations", quoi: "Travaux et entretien, fournitures posées comprises.", dataAtlas: "vous-facturez-prestations" },
    { valeur: "biens", titre: "Des ventes de biens", quoi: "Vous vendez sans poser.", dataAtlas: "vous-facturez-biens" },
    { valeur: "les_deux", titre: "Les deux", quoi: "Chaque facture le dira.", dataAtlas: "vous-facturez-les_deux" },
  ];

  return (
    <div className="mt-[18px]" data-atlas="ce-que-vous-facturez">
      <p className="mb-0.5 text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
        Vous facturez
      </p>
      <ChoixEnRangees libelle="Ce que vous facturez" options={OPTIONS} valeur={choisi} onChoix={choisir} enCours={enCours} />
      {refus && (
        <p role="alert" className="mx-0.5 mt-2 text-[13.5px] font-semibold leading-[1.4]" style={{ color: colors.carteRougeTexte }}>
          {refus}
        </p>
      )}
    </div>
  );
}
