import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { colors } from "../src/lib/design-tokens";
import ChoixDesFactures from "../src/components/atlas/reglages/ChoixDesFactures";
import AvantDePartir from "../src/app/reglages/abonnement/AvantDePartir";

// ═══════════════════════════════════════════════════════════════════════════
// « VOS FACTURES » : CE QUE LES DEUX FEUILLES PEIGNENT (planche du 1er décembre)
// ═══════════════════════════════════════════════════════════════════════════
//
// Rendu sans navigateur ni base, comme `test-abonnement-et-photo-soignes`. Ce
// qui se joue ici : rien n'est choisi d'avance, la réponse choisie s'allume en
// vert, la ligne d'« effacer » dit le jour, et « Résilier quand même » est pâle
// tant qu'il n'a rien répondu. Le geste lui-même (toucher, refus, écriture en
// base) est dans `test-garder-ses-factures-e2e.ts`.

let echecs = 0;
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const LE_17 = "2027-01-17T12:00:00.000Z";
const rendre = (choix: "garder" | "effacer" | null) =>
  renderToStaticMarkup(React.createElement(ChoixDesFactures, { choix, onChoix: () => undefined, effacementLe: LE_17 }));

cas("sans réponse : aucune pastille cochée, aucune ligne dessous", () => {
  const html = rendre(null);
  assert.equal((html.match(/aria-checked="true"/g) ?? []).length, 0);
  assert.equal((html.match(/aria-checked="false"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /ligne-du-choix/);
  assert.match(html, /Les garder dix ans/);
  assert.match(html, /Les effacer/);
});

cas("« Les effacer » s'allume dans le vert de l'appli, et dit le jour", () => {
  const html = rendre("effacer");
  const choisie = html.slice(html.indexOf('data-atlas="factures-effacer"') - 200, html.indexOf('data-atlas="factures-effacer"') + 400);
  assert.ok(choisie.includes(colors.plein), "la réponse choisie n'est pas dans le vert de l'appli");
  assert.match(html, /Effacées le 17 janvier 2027\. Téléchargez-les avant\./);
});

cas("« Les garder dix ans » dit où il les retrouve", () => {
  assert.match(rendre("garder"), /Vous les lisez et les téléchargez avec votre mot de passe\./);
});

cas("Avant de partir pose la question sous « Dites-nous en plus », et « Résilier quand même » est pâle", () => {
  const html = renderToStaticMarkup(
    React.createElement(AvantDePartir, {
      formuleActuelle: "entreprise",
      modules: [],
      periodicite: "mensuelle",
      effacementLe: LE_17,
      fermer: () => undefined,
      proposer: () => undefined,
    })
  );
  const plus = html.indexOf("Dites-nous en plus");
  const question = html.indexOf("Vos factures après votre départ");
  assert.ok(plus >= 0 && question > plus, "la question n'est pas sous « Dites-nous en plus »");
  assert.equal((html.match(/aria-checked="true"/g) ?? []).length, 0, "une réponse est choisie d'avance");
  const resilier = html.slice(html.indexOf("<button", html.indexOf("resilier-quand-meme") - 300), html.indexOf("resilier-quand-meme") + 400);
  assert.match(resilier, /aria-disabled="true"/);
  assert.match(resilier, /opacity:0\.4/);
});

console.log(echecs === 0 ? "\n✅ 0 échec" : `\n❌ ${echecs} échec(s)`);
process.exit(echecs === 0 ? 0 : 1);
