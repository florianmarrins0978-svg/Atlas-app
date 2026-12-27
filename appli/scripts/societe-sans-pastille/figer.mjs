// Fige le vrai écran « Ses coordonnées » de SARL Les Tilleuls (`poser-le-cas.mjs`),
// pour la planche `appli/soignee/societe-sans-pastille.html` : sans pastille,
// puis « Entreprise » touché, puis « Mr » touché, trois gestes joués sur la
// vraie page. Usage, le serveur sur la base de démonstration :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/societe-sans-pastille/figer.mjs <dossier> <client>
import { writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";
const [D, client] = process.argv.slice(2);
if (!client) throw new Error("Usage : node figer.mjs <dossier> <client>");
const { nav, contexte, page } = await ouvrir();
await page.goto(`${BASE}/clients/${client}/coordonnees`, { waitUntil: "networkidle", timeout: 120000 });
await page.waitForSelector('[data-atlas="civilite-entreprise"]', { timeout: 60000 });
await page.waitForTimeout(800);
const css = await feuilles(page, contexte);
const sans = await corps(page, contexte);
await page.click('[data-atlas="civilite-entreprise"]');
await page.waitForSelector('[data-atlas="siret-client"]', { timeout: 30000 });
await page.waitForTimeout(400);
const entreprise = await corps(page, contexte);
await page.click('[data-atlas="civilite-mr"]');
await page.waitForSelector('[data-atlas="siret-client"]', { state: "detached", timeout: 30000 });
await page.waitForTimeout(400);
const mr = await corps(page, contexte);
writeFileSync(`${D}/figes.json`, JSON.stringify({ css, sans, entreprise, mr }));
await nav.close();
