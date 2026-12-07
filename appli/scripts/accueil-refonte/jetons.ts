// Les couleurs des deux chartes que la planche montre, prises à la source
// (`src/lib/chartes.ts`) et non recopiées : une valeur tapée à la main
// divergerait au premier réglage de la charte (`CLAUDE.md` §3).
import { charte, variablesCharte } from "../../../src/lib/chartes";

const enStyle = (nom: string) =>
  Object.entries(variablesCharte(charte(nom)))
    .map(([cle, valeur]) => `${cle}:${valeur}`)
    .join(";");

console.log(JSON.stringify({ origine: enStyle("origine"), nuit: enStyle("nuit") }));
