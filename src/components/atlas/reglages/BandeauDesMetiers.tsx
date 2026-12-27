"use client";

import { AUTRE_METIER, FAMILLES, METIERS_DU_JARDIN } from "@/lib/metiers";
import BandeauDeroulant, { type GroupeDuBandeau } from "@/components/atlas/reglages/BandeauDeroulant";

const enChoix = (noms: readonly string[]) => noms.map((nom) => ({ valeur: nom, titre: nom, repere: "choix-metier" }));

/** Les trois du jardin en tête, puis chaque famille sous son nom, puis « Autre métier ». */
const GROUPES: readonly GroupeDuBandeau[] = [
  { choix: enChoix(METIERS_DU_JARDIN) },
  ...FAMILLES.map((f) => ({ famille: f.famille, repere: "famille-metier", choix: enChoix(f.metiers.map(([nom]) => nom)) })),
  { choix: enChoix([AUTRE_METIER]) },
];

/**
 * SON MÉTIER, EN BANDEAU DÉROULANT — sa planche du 27 décembre 2026
 * (`appli/soignee/metier-en-bandeau.html`), la même à la création du compte et
 * dans Mon entreprise. Le nom du métier, sans note à droite : il se lit seul.
 * Vide : rien de choisi, aucune ligne entourée, et le bandeau le dit en pâle.
 */
export default function BandeauDesMetiers({ metier, onChoix }: { metier: string; onChoix: (metier: string) => void }) {
  return (
    <BandeauDeroulant
      valeur={metier}
      vide="Paysagiste, élagueur, jardinier…"
      groupes={GROUPES}
      pris={metier}
      onChoix={onChoix}
      repere="bandeau-metier"
    />
  );
}
