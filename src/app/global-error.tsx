"use client";

import "./globals.css";
import EcranErreur from "@/components/atlas/EcranErreur";

// **QUAND LE GABARIT RACINE TOMBE — 6 décembre 2026.**
//
// Sa capture, sur son iPhone, depuis l'icône de Cause : « This page couldn't
// load. Reload to try again, or go back. » C'est la page que Next.js pose
// quand le gabarit racine (`layout.tsx`, son cadre, sa barre, l'assistant)
// tombe au navigateur et que l'application n'a pas de `global-error`. Elle est
// en anglais, et surtout elle TAIT la cause : la panne ne se reproduisait que
// sur son téléphone, et personne ne pouvait la lire.
//
// Ce fichier la remplace par l'écran d'erreur de Cause, et c'est le seul écran
// d'erreur qui écrit la cause en production (`montrerLaCause`). Une capture
// suffit alors à savoir ce qui a échoué. Un morceau de code périmé, lui,
// recharge la page tout seul, une fois (`src/lib/reprise-erreur.ts`).
//
// **Il remplace le gabarit, donc il pose son propre document** : `<html>`,
// `<body>` et la feuille de style. `lang="fr"` et `translate="no"` comme le
// gabarit, sans quoi Safari propose de traduire l'écran.
//
// `retry` et non `reset` : il redemande la page au serveur avant de la
// redessiner. Un gabarit tombé sur une réponse périmée a une chance de s'en
// relever ; refaire le même dessin avec les mêmes données n'en a aucune.

export default function ErreurDuGabarit({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="fr" translate="no">
      <body className="font-body antialiased">
        <title>Cause</title>
        <EcranErreur error={error} reset={retry} montrerLaCause />
      </body>
    </html>
  );
}
