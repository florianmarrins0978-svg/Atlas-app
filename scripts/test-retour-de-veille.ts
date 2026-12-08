/* =======================================================================
   LA PAGE INERTE AU RETOUR — la règle, sans navigateur.

   Sa phrase du 7 décembre 2026 : « quand je quitte l'appli et que je
   reviens genre 5-6 minutes après, [...] elle devient bloquée, inerte ».
   `src/lib/retour-de-veille.ts` dit pourquoi ; le geste lui-même est
   éprouvé dans un vrai navigateur par `test-page-figee-au-retour-e2e.ts`.
   ======================================================================= */
import assert from "node:assert/strict";
import {
  ABSENCE_LONGUE_MS,
  FENETRE_APRES_RETOUR_MS,
  aSurveiller,
  adresseARouvrir,
} from "../src/lib/retour-de-veille";

console.log("=== Le retour de veille ===\n");

const REVENU = 1_000_000;
const longue = { revenuA: REVENU, absenceMs: 6 * 60_000 };
const courte = { revenuA: REVENU, absenceMs: 10_000 };

// ── 1. Quand surveiller ─────────────────────────────────────────────────────
assert.equal(aSurveiller(null, REVENU + 1000), false, "jamais quitté : rien à surveiller");
assert.equal(aSurveiller(courte, REVENU + 1000), false, "dix secondes d'absence ne coupent rien");
assert.equal(
  aSurveiller({ revenuA: REVENU, absenceMs: ABSENCE_LONGUE_MS }, REVENU + 1000),
  true,
  "la borne de la longue absence est comprise"
);
assert.equal(aSurveiller(longue, REVENU + 500), true, "un lien touché juste après le retour");
assert.equal(aSurveiller(longue, REVENU + FENETRE_APRES_RETOUR_MS), true, "la fin de la fenêtre est comprise");
assert.equal(
  aSurveiller(longue, REVENU + FENETRE_APRES_RETOUR_MS + 1),
  false,
  "passé la fenêtre, une page lente reste une page lente"
);
assert.equal(aSurveiller(longue, REVENU - 1), false, "un lien touché avant le retour n'est pas de ce retour");
console.log("✓ on ne surveille que les liens touchés peu après une longue absence");

// ── 2. Que rouvrir ──────────────────────────────────────────────────────────
const ACCUEIL = "https://app.cause.fr/";
const PLANNING = "https://app.cause.fr/planning";
const lien = { cible: PLANNING, depuis: ACCUEIL, toucheA: REVENU };

assert.equal(adresseARouvrir(lien, ACCUEIL), PLANNING, "resté sur l'accueil : on rouvre le planning");
assert.equal(adresseARouvrir(lien, PLANNING), null, "arrivé : rien à faire");
assert.equal(
  adresseARouvrir(lien, "https://app.cause.fr/login"),
  null,
  "renvoyé ailleurs, la page a répondu : la rouvrir referait un chargement pour rien"
);
assert.equal(
  adresseARouvrir({ cible: ACCUEIL, depuis: ACCUEIL, toucheA: REVENU }, ACCUEIL),
  null,
  "un lien vers la page où il est déjà ne change pas l'adresse : il n'y a rien à rattraper"
);
assert.equal(
  adresseARouvrir({ cible: `${ACCUEIL}#haut`, depuis: ACCUEIL, toucheA: REVENU }, ACCUEIL),
  null,
  "une ancre sur la même page n'est pas un lien resté sans effet"
);
assert.equal(
  adresseARouvrir(lien, `${ACCUEIL}#haut`),
  PLANNING,
  "une ancre posée sur la page de départ ne vaut pas un départ"
);
console.log("✓ on ne rouvre que le lien resté sur sa page de départ");

console.log("\n✅ La règle du retour de veille tient.");
