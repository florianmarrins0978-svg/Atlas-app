/**
 * Planche du second regard : la carte d'un réseau, peinte par le VRAI
 * `PlanDessine`. Seul change le dessin qu'on lui donne, une fois le second
 * regard placé : ses réseaux partent de lui (`magasin.ts`).
 */
import PlanDessine from "@/app/paysage/arrosage/PlanDessine";
import { dessinsDesDeuxRegards, useMagasin } from "./magasin";

export { LegendeDesSymboles } from "@/app/paysage/arrosage/PlanDessine";

export default function PlanDessinePlanche(props: Parameters<typeof PlanDessine>[0]) {
  const { parametres, place, voiesDuPremier } = useMagasin();
  if (!parametres || !place || voiesDuPremier === null || props.reseau === undefined) return <PlanDessine {...props} />;
  const deux = dessinsDesDeuxRegards(parametres, place, voiesDuPremier);
  if (!deux) return <PlanDessine {...props} />;
  const dessin = props.reseau < voiesDuPremier ? deux.premier : deux.second;
  return <PlanDessine {...props} dessin={dessin} liaisons={dessin.liaisons} />;
}
