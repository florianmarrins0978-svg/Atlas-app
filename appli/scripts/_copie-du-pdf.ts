// Une copie retouchée d'un code de PDF de `src/server/pdf/`, pour composer la
// variante d'une planche sans toucher à `src/` : le papier reste celui du
// moteur, seuls les repères retouchés changent. Un repère qui n'est plus une
// fois et une seule dans le code lève : la planche ne compose jamais un papier
// que le code n'imprime plus. Employée par les planches du dossier du comptable
// (`annulations-sur-le-pdf`, `factures-d-acompte-au-dossier`,
// `dossier-dit-la-methode`).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * @param fichier    le code du PDF, depuis `src/server/pdf/` (« dossier-comptable-pdf.ts »)
 * @param sortie     où écrire la copie (le dossier de travail de la planche)
 * @param retouches  chaque repère, et ce qui le remplace (pour ajouter avant
 *                   ou après un repère, le remplacement le reprend)
 */
export async function copieRetouchee<M>(fichier: string, sortie: string, retouches: readonly (readonly [string, string])[]): Promise<M> {
  let source = readFileSync(`${RACINE}/src/server/pdf/${fichier}`, "utf8")
    .replace(/from "@\//g, `from "${RACINE}/src/`)
    .replace(`from "../logger"`, `from "${RACINE}/src/server/logger"`)
    .replace(`from "./image-du-pdf"`, `from "${RACINE}/src/server/pdf/image-du-pdf"`)
    .replace(`from "pdf-lib"`, `from "${RACINE}/node_modules/pdf-lib/cjs/index.js"`);
  for (const [repere, remplace] of retouches) {
    if (source.split(repere).length !== 2) throw new Error(`Le repère « ${repere.trim().slice(0, 60)} » n'est plus une fois et une seule dans le code du PDF.`);
    source = source.replace(repere, () => remplace);
  }
  writeFileSync(sortie, source);
  return (await import(pathToFileURL(sortie).href)) as M;
}
