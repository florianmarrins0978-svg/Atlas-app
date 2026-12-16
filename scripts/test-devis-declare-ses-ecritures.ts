/**
 * ─── TOUTE ÉCRITURE DU DEVIS LE DÉCLARE CHANGÉ ──────────────────────────────
 *
 * **Sa remarque du 16 décembre 2026 :** *« quand je clique sur aperçu et que
 * je reviens en arrière, le gras souligné du devis a disparu »*.
 *
 * Vingt-deux des vingt-cinq écritures de l'écran du devis ne le déclaraient
 * pas changé, ni les quatre de l'aperçu : au retour, l'écran ressortait tel
 * qu'au premier chargement, et le geste suivant réécrivait en base ce qu'il
 * montrait (`ARCHITECTURE.md` §709). Cette règle-ci aurait désigné les
 * vingt-deux. La suite navigateur (`test-devis-retour-apres-apercu-e2e.ts`) éprouve les
 * gestes ; celle-ci tient la règle pour la prochaine action qu'on écrira :
 * chaque action exportée des écrans du devis appelle `leDevisAChange()`, ou
 * déclare l'adresse du devis, ou dit ici pourquoi elle n'écrit rien.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FICHIERS = ["src/app/chantiers/[id]/devis-complet/actions.ts", "src/app/documents/pdf/actions.ts"];

/** Les actions qui n'écrivent rien, chacune avec sa raison. */
const N_ECRIVENT_RIEN: Record<string, string> = {
  dicterRetouchesDevisAction:
    "Elle rend ce qu'elle a compris de la dictée, et ne touche aucune ligne : c'est appliquerRetouchesAction qui écrit.",
};

/** Les actions exportées d'un fichier qui ne déclarent pas le devis changé. */
function quiNeDeclarentRien(source: string): string[] {
  const muettes: string[] = [];
  const morceaux = source.split(/^export /m).slice(1);
  for (const morceau of morceaux) {
    const nom = /^async function (\w+)/.exec(morceau)?.[1];
    if (!nom) continue;
    // Les commentaires ne déclarent rien : la ligne doit s'exécuter.
    const code = morceau.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
    const declare = code.includes("leDevisAChange()") || /revalidatePath\(`\/chantiers\/\$\{\w+\}\/devis-complet`\)/.test(code);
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

console.log("Toute écriture du devis le déclare changé :");

cas("le contrôle sait échouer : une action muette est désignée, une action qui déclare ne l'est pas", () => {
  const exemple = [
    "export async function muetteAction(id: string) {\n  await ecrire(id);\n  // leDevisAChange();\n}\n",
    "export async function bavardeAction(id: string): Promise<{ ok: true }> {\n  await ecrire(id);\n  leDevisAChange();\n  return { ok: true };\n}\n",
    "export async function repriseAction(chantierId: string) {\n  revalidatePath(`/chantiers/${chantierId}/devis-complet`);\n}\n",
    "export type Forme = { ok: true };\n",
  ].join("\n");
  assert.deepEqual(quiNeDeclarentRien(exemple), ["muetteAction"]);
});

for (const fichier of FICHIERS) {
  cas(`${fichier} : chaque action exportée déclare le devis changé, ou dit pourquoi elle n'écrit rien`, () => {
    const muettes = quiNeDeclarentRien(readFileSync(fichier, "utf8")).filter((nom) => !(nom in N_ECRIVENT_RIEN));
    assert.deepEqual(
      muettes,
      [],
      `Ces actions écrivent sans déclarer le devis changé : au retour de l'aperçu, l'écran les montrera d'avant ` +
        `et le geste suivant les défera (§709). Appeler leDevisAChange() après l'écriture : ${muettes.join(", ")}`
    );
  });
}

cas("chaque action qui « n'écrit rien » existe encore", () => {
  const toutes = FICHIERS.map((f) => readFileSync(f, "utf8")).join("\n");
  const disparues = Object.keys(N_ECRIVENT_RIEN).filter((nom) => !new RegExp(`export async function ${nom}\\b`).test(toutes));
  assert.deepEqual(disparues, [], `Exception pour une action qui n'existe plus : ${disparues.join(", ")}`);
});

if (echecs) {
  console.error(`\n${echecs} cas en échec.`);
  process.exit(1);
}
console.log("\nTous les cas passent.");
