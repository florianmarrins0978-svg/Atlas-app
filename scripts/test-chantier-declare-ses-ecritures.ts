/**
 * ─── TOUTE ÉCRITURE D'UN CHANTIER LE DÉCLARE CHANGÉ ─────────────────────────
 *
 * **Sa remarque du 16 décembre 2026 :** *« quand je clique sur aperçu et que
 * je reviens en arrière, le gras souligné du devis a disparu »*.
 *
 * Vingt-deux des vingt-cinq écritures de l'écran du devis ne le déclaraient
 * pas changé, ni les quatre de l'aperçu, ni aucune des vingt-huit de la
 * facture, ni l'envoi du devis : au retour, l'écran ressortait tel qu'au premier chargement, et le
 * geste suivant réécrivait en base ce qu'il montrait (`ARCHITECTURE.md` §712,
 * §713). Les suites navigateur éprouvent les gestes
 * (`test-devis-retour-apres-apercu-e2e.ts`, `test-facture-retour-apres-pdf-e2e.ts`) ;
 * celle-ci tient la règle pour la prochaine action qu'on écrira : chaque
 * action exportée appelle `leChantierAChange()` après son écriture, elle-même
 * ou par une fonction du même fichier qui l'appelle, ou dit ici pourquoi elle
 * n'a rien à déclarer.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FICHIERS = [
  "src/app/chantiers/[id]/devis-complet/actions.ts",
  "src/app/documents/pdf/actions.ts",
  "src/app/chantiers/[id]/facture/actions.ts",
  "src/app/chantiers/[id]/export/actions.ts",
];

/** Les actions qui n'ont rien à déclarer, chacune avec sa raison. */
const SANS_DECLARATION: Record<string, string> = {
  dicterRetouchesDevisAction:
    "Elle rend ce qu'elle a compris de la dictée, et ne touche aucune ligne : c'est appliquerRetouchesAction qui écrit.",
  verifierJourProposeAction: "Elle lit le planning, et n'écrit rien.",
  preparerEnvoiAction:
    "Elle recompose le brouillon depuis des lignes que les gestes de l'écran ont déjà écrites et déclarées, comme le rendu de l'écran le fait lui-même ; la déclarer relirait la page entière à chaque durée changée.",
  chargerDevisAction:
    "Même recomposition, et seule appliquerPropositionsAction l'appelle, côté serveur : hors de Next (les suites base), une déclaration ici lèverait, et l'assistant dirait à tort que le devis n'a pas pu être actualisé.",
  enregistrerCoordonneeClientAction:
    "Elle précède l'ouverture de la messagerie, qu'iOS refuse quand elle tarde après le geste (ouvrir-messagerie.ts) ; l'écran porte déjà la coordonnée écrite, et un retour qui la montrerait absente la redemanderait sans rien écraser.",
};

const DECLARATION = "leChantierAChange()";

/** Le code d'un morceau, sans ses commentaires : un commentaire ne déclare rien. */
const sansCommentaires = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

/** Les actions exportées d'un fichier qui ne déclarent pas le chantier changé. */
function quiNeDeclarentRien(source: string): string[] {
  // Une fonction du fichier qui déclare (les règlements passent tous par une
  // seule) vaut déclaration pour l'action qui l'appelle.
  const relais = [...source.matchAll(/^(?:async )?function (\w+)[\s\S]*?^\}/gm)]
    .filter((m) => sansCommentaires(m[0]).includes(DECLARATION))
    .map((m) => m[1]);
  const muettes: string[] = [];
  for (const morceau of source.split(/^export /m).slice(1)) {
    const nom = /^async function (\w+)/.exec(morceau)?.[1];
    if (!nom) continue;
    const code = sansCommentaires(morceau);
    const declare = code.includes(DECLARATION) || relais.some((r) => new RegExp(`\\b${r}\\(`).test(code));
    if (!declare) muettes.push(nom);
  }
  return muettes;
}

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("Toute écriture d'un chantier le déclare changé :");

cas("le contrôle sait échouer : une action muette est désignée, une action qui déclare ne l'est pas", () => {
  const exemple = [
    "export async function muetteAction(id: string) {\n  await ecrire(id);\n  // leChantierAChange();\n}\n",
    "export async function bavardeAction(id: string): Promise<{ ok: true }> {\n  await ecrire(id);\n  leChantierAChange();\n  return { ok: true };\n}\n",
    "async function parLeRelais(fn: () => Promise<void>) {\n  await fn();\n  leChantierAChange();\n}\n",
    "async function relaisMuet(fn: () => Promise<void>) {\n  await fn();\n}\n",
    "export async function relayeeAction(id: string) {\n  return parLeRelais(() => ecrire(id));\n}\n",
    "export async function malRelayeeAction(id: string) {\n  return relaisMuet(() => ecrire(id));\n}\n",
    "export type Forme = { ok: true };\n",
  ].join("\n");
  assert.deepEqual(quiNeDeclarentRien(exemple), ["muetteAction", "malRelayeeAction"]);
});

for (const fichier of FICHIERS) {
  cas(`${fichier} : chaque action exportée déclare le chantier changé, ou dit pourquoi elle n'a rien à déclarer`, () => {
    const muettes = quiNeDeclarentRien(readFileSync(fichier, "utf8")).filter((nom) => !(nom in SANS_DECLARATION));
    assert.deepEqual(
      muettes,
      [],
      `Ces actions écrivent sans déclarer le chantier changé : au retour de l'aperçu ou du PDF, l'écran les ` +
        `montrera d'avant et le geste suivant les défera (§712). Appeler leChantierAChange() après l'écriture : ` +
        muettes.join(", ")
    );
  });
}

cas("chaque action dispensée de déclarer existe encore", () => {
  const toutes = FICHIERS.map((f) => readFileSync(f, "utf8")).join("\n");
  const disparues = Object.keys(SANS_DECLARATION).filter((nom) => !new RegExp(`export async function ${nom}\\b`).test(toutes));
  assert.deepEqual(disparues, [], `Exception pour une action qui n'existe plus : ${disparues.join(", ")}`);
});

if (echecs) {
  console.error(`\n${echecs} cas en échec.`);
  process.exit(1);
}
console.log("\nTous les cas passent.");
