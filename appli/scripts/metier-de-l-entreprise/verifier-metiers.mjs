// Contrôle de `metiers.mjs` contre la liste officielle des activités de
// l'artisanat (NAFA rév. 2), que data.gouv.fr publie :
//   https://static.data.gouv.fr/resources/nomenclature-dactivites-francaise-de-lartisanat-revision-2/20221024-145533/nafa.csv
// Il refuse un métier nommé deux fois, un code absent de la liste, un métier
// sans code ; il compte les activités couvertes et nomme les autres.
// Usage : node appli/scripts/metier-de-l-entreprise/verifier-metiers.mjs <nafa.csv>
import { readFileSync } from "node:fs";
import { FAMILLES, METIERS_DU_JARDIN, AUTRE_METIER } from "./metiers.mjs";

const fichier = process.argv[2];
if (!fichier) throw new Error("Usage : node verifier-metiers.mjs <nafa.csv>");

// Une ligne du fichier : index, code NAFA rév. 2, son libellé, puis l'ancien
// code et son libellé. Un champ entre guillemets peut porter des virgules.
const champs = (ligne) => {
  const sortie = [];
  let champ = "", guillemets = false;
  for (const c of ligne) {
    if (c === '"') guillemets = !guillemets;
    else if (c === "," && !guillemets) (sortie.push(champ), (champ = ""));
    else champ += c;
  }
  return [...sortie, champ];
};
const nafa = new Map();
for (const ligne of readFileSync(fichier, "utf8").trim().split("\n").slice(1)) {
  const [, code, libelle] = champs(ligne);
  if (!nafa.has(code)) nafa.set(code, libelle);
}
if (nafa.size === 0) throw new Error("Aucune activité lue : ce n'est pas le fichier de la NAFA.");

const noms = new Set([...METIERS_DU_JARDIN, AUTRE_METIER]);
const fautes = [];
const couverts = new Set();
let nommes = 0;
for (const f of FAMILLES) {
  for (const [nom, ...codes] of f.metiers) {
    nommes++;
    if (noms.has(nom)) fautes.push(`${nom} : nommé deux fois`);
    noms.add(nom);
    if (codes.length === 0) fautes.push(`${nom} : aucun code`);
    for (const c of codes) (nafa.has(c) ? couverts.add(c) : fautes.push(`${nom} : ${c} absent de la NAFA`));
  }
}
const reste = [...nafa].filter(([c]) => !couverts.has(c));
console.log(`${nafa.size} activités dans la NAFA ; ${nommes} métiers nommés (${FAMILLES.map((f) => `${f.famille} ${f.metiers.length}`).join(", ")}) ; ${couverts.size} activités couvertes, ${reste.length} sous « ${AUTRE_METIER} ».`);
for (const [c, l] of reste) console.log(`  ${c}  ${l}`);
if (fautes.length) {
  console.error(fautes.join("\n"));
  process.exit(1);
}
