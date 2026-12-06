"use client";

import { colors, font, smallCaps } from "@/lib/design-tokens";
import CorpsErreur from "@/components/atlas/CorpsErreur";

// L'écran d'erreur de TOUTE l'application : celui des pages (`src/app/error.tsx`)
// et celui du gabarit racine (`src/app/global-error.tsx`).
//
// Deux fichiers parce que Next.js en cherche deux : le premier vit DANS le
// gabarit racine et ne voit donc pas ses pannes ; le second le remplace quand
// c'est lui qui tombe. Un seul dessin, pour que les deux pannes se lisent
// pareil : le 6 décembre 2026, faute du second, son iPhone affichait la page
// anglaise de Next.js.

export default function EcranErreur({
  error,
  reset,
  montrerLaCause = false,
}: {
  error: unknown;
  reset: () => void;
  /** Voir `CorpsErreur` : réservé au gabarit racine. */
  montrerLaCause?: boolean;
}) {
  return (
    <div
      style={{
        backgroundColor: colors.cream,
        color: colors.ink,
        fontFamily: font.body,
        minHeight: "100%",
      }}
    >
      <div className="px-6 pt-9">
        <p className={smallCaps} style={{ color: colors.rust, marginBottom: 8 }}>
          Cause
        </p>
        <h1 className="text-[36px] leading-none" style={{ fontFamily: font.display }}>
          Une erreur
        </h1>
      </div>

      <div className="mt-8 px-6">
        <CorpsErreur
          erreur={error}
          reset={reset}
          phrase="Cette page n'a pas pu s'afficher."
          aire={32}
          montrerLaCause={montrerLaCause}
        />
      </div>
    </div>
  );
}
