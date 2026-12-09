// LES DEUX DICTÉES RÉDIGENT LEURS LIBELLÉS PAR LA MÊME RÈGLE.
//
// **Sa demande du 8 décembre 2026 :** *« si l'utilisateur fait une phrase pas
// très jolie, pas très professionnelle, que tu la corriges en lui rédigeant une
// phrase qui fait professionnelle »*, puis *« corrige le problème à la
// racine »*.
//
// La règle existait, dans la dictée faite DEPUIS le devis seulement
// (`retouches-devis-service.ts`). La dictée d'un chantier neuf
// (`extraction-service.ts`) n'en avait aucune : selon l'endroit d'où il
// dictait, son libellé était rédigé, ou laissé au hasard du modèle.
//
// Ce contrôle tient que la règle vit UNE fois et que les deux consignes la
// lisent ; il ne prouve rien de ce que le modèle écrit (pas de clé ici).

import assert from "node:assert/strict";
import { REDIGER_UN_LIBELLE } from "../src/lib/rediger-un-libelle";
import { SYSTEME as systemeExtraction } from "../src/server/ai/services/extraction-service";
import { systeme as systemeRetouches } from "../src/server/ai/services/retouches-devis-service";

let echecs = 0;
function cas(nom: string, verifier: () => void): void {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

cas("la dictée d'un chantier neuf rédige ses libellés", () => {
  assert.ok(systemeExtraction.includes(REDIGER_UN_LIBELLE), "l'extraction ne porte pas la règle de rédaction");
});

cas("la dictée dans le devis rédige ses libellés par la même règle", () => {
  assert.ok(systemeRetouches().includes(REDIGER_UN_LIBELLE), "les retouches ne portent pas la règle commune");
});

cas("la règle n'est écrite qu'une fois : aucune consigne ne la recopie à sa façon", () => {
  // La phrase d'ouverture de l'ancienne copie des retouches : si elle revient
  // hors du texte commun, deux règles recommencent à diverger.
  for (const [nom, texte] of [
    ["l'extraction", systemeExtraction.replace(REDIGER_UN_LIBELLE, "")],
    ["les retouches", systemeRetouches().replace(REDIGER_UN_LIBELLE, "")],
  ] as const) {
    assert.doesNotMatch(texte, /LIBELLÉ DE DEVIS, pas la phrase/, `${nom} redit la règle à sa façon`);
  }
});

cas("rédiger n'est pas inventer", () => {
  // Sa limite, qui ne bouge pas (`docs/AGENT.md` §3) : la phrase devient
  // professionnelle, elle ne dit rien de plus que lui.
  assert.match(REDIGER_UN_LIBELLE, /N'ajoute rien/);
});

console.log(`\n${echecs === 0 ? "✅ Toutes les vérifications passent." : `❌ ${echecs} échec(s).`}`);
process.exit(echecs === 0 ? 0 : 1);
