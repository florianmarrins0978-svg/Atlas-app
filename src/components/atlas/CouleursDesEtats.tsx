import type { CSSProperties, ReactNode } from "react";
import { charte, type NomCharte } from "@/lib/chartes";
import { variablesDesEtats, type CouleursPlanning } from "@/lib/couleurs-planning";
import { variablesDesApprentis, type Apprenti } from "@/lib/jours-d-ecole";

/**
 * Pose les couleurs du planning de l'entreprise sur ce qu'il enveloppe.
 *
 * **Au-dessus de l'écran, pas dans chaque carré** : les barres, la légende et
 * les pastilles lisent `fondDeLEtat`, qui lit la variable. Un écran qui montre
 * ces quatre états n'a qu'à être enveloppé, et aucun ne peut garder l'ancienne
 * couleur parce qu'on aurait oublié de lui passer la nouvelle.
 *
 * **`display: contents`** : l'enveloppe ne dessine rien et ne décale rien, elle
 * ne fait que transmettre ses variables.
 *
 * **La couleur de chaque apprenti passe par le même chemin** (sa planche du
 * 9 décembre 2026) : la case du mois, la légende, la pastille et « Couleurs »
 * lisent `--atlas-etat-ecole-N`, posée ici une fois.
 */
export default function CouleursDesEtats({
  couleurs,
  nomCharte,
  apprentis = [],
  children,
}: {
  couleurs: CouleursPlanning;
  nomCharte: NomCharte | null;
  /** Les apprentis et leur couleur choisie : sans eux, aucune variable de plus. */
  apprentis?: readonly Apprenti[];
  children: ReactNode;
}) {
  const apparence = charte(nomCharte);
  const style = {
    display: "contents",
    ...variablesDesEtats(couleurs, apparence),
    ...variablesDesApprentis(apprentis, apparence),
  } as CSSProperties;
  return <div style={style}>{children}</div>;
}
