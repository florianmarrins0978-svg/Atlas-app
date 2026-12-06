"use client";

import EcranErreur from "@/components/atlas/EcranErreur";

// Écran d'erreur de TOUTE l'application, pas seulement des chantiers.
//
// Il annonçait « Impossible de charger vos chantiers » quelle que soit la page
// en panne : une connexion qui échoue, un planning, des réglages, tout sortait
// habillé en défaut de chantiers. Le patron a cherché du côté des chantiers un
// problème qui n'y était pas. Un message qui désigne le mauvais coupable coûte
// plus cher que pas de message du tout.
//
// Le corps — la carte, la cause en développement, la référence et le bouton —
// vit dans `CorpsErreur`, partagé par les neuf écrans d'erreur. C'est lui qui
// sait qu'un morceau de code manquant ne se répare pas avec « Réessayer » :
// voir `src/lib/reprise-erreur.ts`. Le dessin de l'écran est partagé avec
// `global-error.tsx`, qui prend le relais quand c'est le gabarit qui tombe.

export default function Erreur({ error, reset }: { error: unknown; reset: () => void }) {
  return <EcranErreur error={error} reset={reset} />;
}
