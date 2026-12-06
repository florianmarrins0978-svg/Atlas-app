import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// ═══════════════════════════════════════════════════════════════════════════
// L'ÉCRAN D'ERREUR DU GABARIT RACINE : EN FRANÇAIS, ET IL DIT LA CAUSE
// ═══════════════════════════════════════════════════════════════════════════
//
// **Sa capture du 6 décembre 2026**, sur son iPhone, depuis l'icône de Cause :
// la page anglaise de Next.js, « This page couldn't load. Reload to try again,
// or go back. », et rien d'autre. Recharger ne changeait rien.
//
// Deux défauts dans cette page, et le second est le pire :
//
// 1. elle est en anglais, sans le nom de l'application ;
// 2. **elle tait la cause.** Le dépôt n'avait pas de `global-error.tsx` : une
//    panne du gabarit racine tombait dans l'écran par défaut de Next.js, qui
//    n'affiche rien de l'erreur. Le parcours entier passait ici, dans Chrome,
//    sur le vrai serveur ; la panne ne vivait que sur son téléphone, et
//    personne ne pouvait la lire. `AGENTS.md` : devant un défaut muet, la
//    première livraison est de le rendre bavard.
//
// Ce que cette suite tient, sans navigateur : la fonction qui met une erreur en
// mots, quelle que soit la forme de ce qui a été levé, et l'écran qui la montre
// EN PRODUCTION. La preuve dans un vrai navigateur est
// `test-ecran-erreur-global-e2e.ts`.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}\n   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

/** Ce que Safari écrit dans `stack` : la pile seule, sans le message. */
function erreurDeSafari() {
  const e = new TypeError("undefined is not an object (evaluating 'n.nom')");
  e.stack =
    "Ab@https://app.cause.fr/_next/static/chunks/0a1b2c.js:1:2345\n" +
    "ui@https://app.cause.fr/_next/static/chunks/0a1b2c.js:1:6789\n" +
    "@https://app.cause.fr/_next/static/chunks/framework.js:9:1000";
  return e;
}

/** Ce que Chrome écrit : le message en tête de la pile. */
function erreurDeChrome() {
  const e = new TypeError("Cannot read properties of undefined (reading 'nom')");
  e.stack =
    "TypeError: Cannot read properties of undefined (reading 'nom')\n" +
    "    at Ab (https://app.cause.fr/_next/static/chunks/0a1b2c.js:1:2345)\n" +
    "    at ui (https://app.cause.fr/_next/static/chunks/0a1b2c.js:1:6789)";
  return e;
}

async function main() {
  // Le module se lit APRÈS avoir posé la production : la décision de montrer
  // la cause en dépend, et c'est en production que vit son téléphone.
  (process.env as Record<string, string>).NODE_ENV = "production";
  const { detailDeLErreur } = await import("../src/lib/reprise-erreur");
  const { default: EcranErreur } = await import("../src/components/atlas/EcranErreur");

  // ── La mise en mots ────────────────────────────────────────────────────────

  await test("Safari : le nom, le message, puis la pile", () => {
    const d = detailDeLErreur(erreurDeSafari());
    assert.ok(d, "rien n'est rendu pour une vraie erreur");
    const lignes = d.split("\n");
    assert.equal(lignes[0], "TypeError: undefined is not an object (evaluating 'n.nom')");
    assert.equal(lignes[1], "Ab@0a1b2c.js:1:2345");
  });

  // Vu sur la première capture de l'écran : l'adresse du site devant chaque
  // fichier faisait passer chaque appel sur trois lignes.
  await test("Les appels tiennent sur une ligne : ni retrait, ni adresse du site", () => {
    const d = detailDeLErreur(erreurDeChrome());
    assert.ok(d);
    assert.doesNotMatch(d, /https?:\/\//);
    assert.match(d, /^at Ab \(0a1b2c\.js:1:2345\)$/m);
  });

  await test("Chrome : le message n'apparaît pas deux fois", () => {
    const d = detailDeLErreur(erreurDeChrome());
    assert.ok(d);
    const occurrences = d.split("Cannot read properties of undefined").length - 1;
    assert.equal(occurrences, 1, `le message est répété :\n${d}`);
    assert.match(d, /at Ab \(/);
  });

  await test("La pile est bornée : l'écran reste lisible sur un téléphone", () => {
    const e = new Error("profonde");
    e.stack = ["Error: profonde", ...Array.from({ length: 40 }, (_, i) => `    at f${i} (x.js:${i}:1)`)].join("\n");
    const d = detailDeLErreur(e);
    assert.ok(d);
    assert.ok(d.split("\n").length <= 7, `trop de lignes : ${d.split("\n").length}`);
  });

  // La documentation de Next.js le dit : ce qu'un composant client lève arrive
  // TEL QUEL, et ce n'est pas forcément une `Error`.
  await test("Une chaîne levée se lit telle quelle", () => {
    assert.equal(detailDeLErreur("refus du stockage"), "refus du stockage");
  });

  await test("Un objet levé se lit, sans « [object Object] »", () => {
    const d = detailDeLErreur({ code: 42, raison: "quota" });
    assert.ok(d);
    assert.doesNotMatch(d, /\[object Object\]/);
    assert.match(d, /quota/);
  });

  await test("Rien levé, rien à dire : pas de bloc vide", () => {
    assert.equal(detailDeLErreur(null), null);
    assert.equal(detailDeLErreur(undefined), null);
  });

  await test("La cause enveloppée se lit aussi", () => {
    const e = new Error("Le rendu a échoué", { cause: new RangeError("Invalid time value") });
    const d = detailDeLErreur(e);
    assert.ok(d);
    assert.match(d, /RangeError: Invalid time value/);
  });

  // ── L'écran ───────────────────────────────────────────────────────────────

  const rien = () => {};

  await test("En production, l'écran du gabarit montre la cause", () => {
    const html = renderToStaticMarkup(
      React.createElement(EcranErreur, { error: erreurDeSafari(), reset: rien, montrerLaCause: true })
    );
    assert.match(html, />Une erreur</);
    assert.match(html, /undefined is not an object/);
  });

  // Les autres écrans gardent leur règle : la cause n'y paraît qu'en
  // développement. Ce lot ne la change pas.
  await test("En production, sans la demande, la cause reste tue", () => {
    const html = renderToStaticMarkup(React.createElement(EcranErreur, { error: erreurDeSafari(), reset: rien }));
    assert.match(html, />Une erreur</);
    assert.doesNotMatch(html, /undefined is not an object/);
  });

  await test("Une valeur levée qui n'est pas une Error ne fait pas tomber l'écran", () => {
    const html = renderToStaticMarkup(
      React.createElement(EcranErreur, { error: "refus du stockage", reset: rien, montrerLaCause: true })
    );
    assert.match(html, /refus du stockage/);
  });

  // ── Le fichier que Next.js cherche ─────────────────────────────────────────
  //
  // Sans lui, rien de ce qui précède n'est monté : c'est son absence qui
  // donnait la page anglaise. Il importe `globals.css`, que ce script ne sait
  // pas charger ; le navigateur le prouve (`-e2e`), ceci empêche seulement
  // qu'on l'efface sans le voir.
  await test("src/app/global-error.tsx existe, en français, et montre la cause", () => {
    const chemin = join(__dirname, "..", "src", "app", "global-error.tsx");
    assert.ok(existsSync(chemin), "global-error.tsx est absent : Next.js affiche sa page anglaise");
    const source = readFileSync(chemin, "utf8");
    assert.match(source, /<html lang="fr"/);
    assert.match(source, /montrerLaCause/);
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
  if (failed > 0) process.exit(1);
}

main();
