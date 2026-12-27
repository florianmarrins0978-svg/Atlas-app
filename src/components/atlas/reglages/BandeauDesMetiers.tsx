"use client";

import { useState } from "react";
import { metiersTrouves } from "@/lib/recherche-metier";
import BandeauDeroulant, { type GroupeDuBandeau } from "@/components/atlas/reglages/BandeauDeroulant";

/**
 * SON MÉTIER, EN BANDEAU DÉROULANT — sa planche du 27 décembre 2026
 * (`appli/soignee/metier-en-bandeau.html`), la même à la création du compte et
 * dans Mon entreprise. Le nom du métier, sans note à droite : il se lit seul.
 * Vide : rien de choisi, aucune ligne entourée, et le bandeau le dit en pâle.
 *
 * Les trois du jardin en tête, puis chaque famille sous son nom, puis « Autre
 * métier » ; la barre de recherche en tête réduit la liste à ce qu'il tape
 * (`metiersTrouves`).
 */
export default function BandeauDesMetiers({ metier, onChoix }: { metier: string; onChoix: (metier: string) => void }) {
  const [saisie, setSaisie] = useState("");
  const groupes: GroupeDuBandeau[] = metiersTrouves(saisie).map((part) => ({
    famille: part.famille,
    repere: part.famille ? "famille-metier" : undefined,
    choix: part.metiers.map((nom) => ({ valeur: nom, titre: nom, repere: "choix-metier" })),
  }));
  return (
    <BandeauDeroulant
      valeur={metier}
      vide="Paysagiste, élagueur, jardinier…"
      groupes={groupes}
      pris={metier}
      onChoix={onChoix}
      repere="bandeau-metier"
      recherche={{ valeur: saisie, onChange: setSaisie, placeholder: "Chercher un métier", repere: "chercher-metier" }}
    />
  );
}
