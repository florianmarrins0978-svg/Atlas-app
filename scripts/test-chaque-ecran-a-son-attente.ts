/* =======================================================================
   Chaque dossier d'écrans a son écran d'attente.

   **Sa plainte du 24 décembre 2026 :** *« quand je clique sur un client,
   Ma TVA, mon comptable : hyper lent »*. Mesuré (`docs/lot-ecrans-sans-
   ceremonie.md`) : sur ces écrans, l'ancien restait figé sous son doigt
   jusqu'à la réponse du serveur, quand les onglets du bas montraient leur
   attente en quarante millisecondes.

   **La raison est une règle de Next.js, pas un oubli d'un écran.** Un
   `loading.tsx` n'enveloppe que son propre dossier. Passer de `/termines`
   à `/termines/tva` ne change que ce qui est SOUS `termines/` : l'attente
   de la racine est au-dessus, elle ne se montre pas. L'attente qui se
   montre est celle du dossier le plus profond que les deux écrans
   partagent : il en faut donc une dans chaque dossier qui contient au
   moins deux écrans, le sien compris (`/chantiers/nouveau` et
   `/chantiers/[id]` partagent `chantiers/`, qui n'a pas d'écran à lui).

   **Le dossier se tire du code, pas d'une liste** : un écran neuf ajouté
   sous un dossier qui n'en a pas fait rougir ce contrôle.
   ======================================================================= */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const APP = path.join(__dirname, "..", "src", "app");


function dossiers(d: string): string[] {
  return readdirSync(d)
    .map((n) => path.join(d, n))
    .filter((p) => statSync(p).isDirectory())
    .flatMap((p) => [p, ...dossiers(p)]);
}

function ecransDans(d: string): number {
  return [d, ...dossiers(d)].filter((s) => existsSync(path.join(s, "page.tsx"))).length;
}

function dossiersSansAttente(racine: string = APP): string[] {
  return [racine, ...dossiers(racine)]
    .filter((d) => ecransDans(d) >= 2 && !existsSync(path.join(d, "loading.tsx")))
    .map((d) => path.relative(racine, d) || ".");
}

const manquants = dossiersSansAttente();
assert.deepEqual(
  manquants,
  [],
  `Ces dossiers contiennent au moins deux écrans, sans loading.tsx : ${manquants.join(", ")}.\n` +
    "Sans lui, l'écran d'avant reste figé jusqu'à la réponse du serveur. Ajouter :\n" +
    '  export { default } from "@/app/loading";'
);

// **Chaque attente se laisse reconnaître** : les suites navigateur attendent
// qu'elle parte après un changement d'adresse (`attendreLEcranAvecLAdresse`,
// `scripts/e2e-browser.ts`). Une attente sans marque leur ferait lire l'attente.
function attentesSansMarque(racine: string = APP): string[] {
  return [racine, ...dossiers(racine)]
    .map((d) => path.join(d, "loading.tsx"))
    .filter((f) => existsSync(f))
    .filter((f) => {
      const texte = readFileSync(f, "utf8");
      return !texte.includes('from "@/app/loading"') && !texte.includes('data-atlas="ecran-d-attente"');
    })
    .map((f) => path.relative(racine, f));
}
const sansMarque = attentesSansMarque();
assert.deepEqual(sansMarque, [], `Ces écrans d'attente ne portent pas data-atlas="ecran-d-attente" : ${sansMarque.join(", ")}.`);

// Le contrôle sait rougir : un dossier d'essai sans attente doit être nommé.
const essai = mkdtempSync(path.join(tmpdir(), "attente-"));
try {
  writeFileSync(path.join(essai, "page.tsx"), "");
  writeFileSync(path.join(essai, "loading.tsx"), 'export { default } from "@/app/loading";');
  // Un écran et un écran plus profond, sans attente : « fiche » est nommé.
  mkdirSync(path.join(essai, "fiche", "plus"), { recursive: true });
  writeFileSync(path.join(essai, "fiche", "page.tsx"), "");
  writeFileSync(path.join(essai, "fiche", "plus", "page.tsx"), "");
  // Deux écrans voisins sous un dossier qui n'en a pas à lui : « chantiers » aussi.
  mkdirSync(path.join(essai, "chantiers", "nouveau"), { recursive: true });
  mkdirSync(path.join(essai, "chantiers", "un"), { recursive: true });
  writeFileSync(path.join(essai, "chantiers", "nouveau", "page.tsx"), "");
  writeFileSync(path.join(essai, "chantiers", "un", "page.tsx"), "");
  // Un écran seul dans son dossier n'en demande pas.
  mkdirSync(path.join(essai, "seul"));
  writeFileSync(path.join(essai, "seul", "page.tsx"), "");
  assert.deepEqual(dossiersSansAttente(essai).sort(), ["chantiers", "fiche"]);
  // Une attente écrite à la main, sans sa marque, est nommée.
  writeFileSync(path.join(essai, "seul", "loading.tsx"), "export default function A() { return <div />; }");
  assert.deepEqual(attentesSansMarque(essai), [path.join("seul", "loading.tsx")]);
} finally {
  rmSync(essai, { recursive: true, force: true });
}

console.log("✓ chaque dossier d'écrans a son écran d'attente");
