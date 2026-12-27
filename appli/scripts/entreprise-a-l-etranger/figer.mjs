// Fige le vrai écran « Ses coordonnées » de Domaine Peeters (`poser-le-cas.mjs`),
// pour la planche `appli/soignee/entreprise-a-l-etranger.html`. Usage, le
// serveur sur la base de démonstration :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/entreprise-a-l-etranger/figer.mjs <dossier> <client>
import { writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";
const [D, client] = process.argv.slice(2);
if (!client) throw new Error("Usage : node figer.mjs <dossier> <client>");
const { nav, contexte, page } = await ouvrir();
await page.goto(`${BASE}/clients/${client}/coordonnees`, { waitUntil: "networkidle", timeout: 120000 });
await page.waitForSelector('[data-atlas="siret-client"]', { timeout: 60000 });
await page.waitForTimeout(800);
const css = await feuilles(page, contexte);
const fiche = await corps(page, contexte);
writeFileSync(`${D}/figes.json`, JSON.stringify({ css, fiche }));
await nav.close();
