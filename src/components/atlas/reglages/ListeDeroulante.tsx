"use client";

import type { ReactNode } from "react";
import { colors, voile } from "@/lib/design-tokens";

/**
 * LA LISTE QUI S'OUVRE SOUS UNE LIGNE DE RÉGLAGE : la boîte et le cadre de ses
 * lignes. Le bandeau déroulant (`BandeauDeroulant` : la forme juridique, la fin
 * de l'année comptable, le métier) et l'indicatif du téléphone
 * (`ChampTelephone`) la recopiaient chacun ; les copies avaient déjà divergé
 * (des lignes de 44 et de 46 points). Ce que dit chaque ligne reste à
 * l'appelant.
 *
 * Sur la plage claire du paquet, la liste se pose sur le fond de la page et un
 * cheveu la borde : en `card`, elle s'y confondait.
 */
export default function ListeDeroulante({ children }: { children: ReactNode }) {
  return (
    <div className="mt-2.5 overflow-hidden rounded-[10px]" style={{ backgroundColor: colors.cream, boxShadow: `inset 0 0 0 1px ${colors.line}` }}>
      {children}
    </div>
  );
}

/** Une ligne de la liste : la choisie voilée d'encre, un filet au-dessus des suivantes. */
export function LigneDeLaListe({
  pris,
  filet,
  onChoisir,
  repere,
  children,
}: {
  pris: boolean;
  filet: boolean;
  onChoisir: () => void;
  repere?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onChoisir}
      aria-pressed={pris}
      className="flex w-full items-center gap-3 px-3.5 text-left"
      style={{
        borderTop: filet ? `1px solid ${colors.line}` : undefined,
        minHeight: 46,
        backgroundColor: pris ? voile(colors.ink, 0.06) : "transparent",
        color: colors.ink,
      }}
      data-atlas={repere}
    >
      {children}
    </button>
  );
}
