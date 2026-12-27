// Fige le vrai écran « Ses coordonnées » de SARL Les Tilleuls et du Collège
// Jules Verne (`poser-le-cas.mjs`), pour la planche
// `appli/soignee/societe-sans-pastille.html` : chacun sans pastille, puis sa
// pastille touchée (« Entreprise », « Public »), puis « Mr » touché, trois
// gestes joués sur la vraie page. Usage, le serveur sur la base de
// démonstration :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/societe-sans-pastille/figer.mjs <dossier> <client> <collège>
import { writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";
const [D, client, college] = process.argv.slice(2);
if (!college) throw new Error("Usage : node figer.mjs <dossier> <client> <collège>");
const { nav, contexte, page } = await ouvrir();

async function troisGestes(id, pastille) {
  await page.goto(`${BASE}/clients/${id}/coordonnees`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForSelector(`[data-atlas="civilite-${pastille}"]`, { timeout: 60000 });
  await page.waitForTimeout(800);
  const sans = await corps(page, contexte);
  await page.click(`[data-atlas="civilite-${pastille}"]`);
  await page.waitForSelector('[data-atlas="siret-client"]', { timeout: 30000 });
  await page.waitForTimeout(400);
  const touchee = await corps(page, contexte);
  await page.click('[data-atlas="civilite-mr"]');
  await page.waitForSelector('[data-atlas="siret-client"]', { state: "detached", timeout: 30000 });
  await page.waitForTimeout(400);
  const mr = await corps(page, contexte);
  return { sans, touchee, mr };
}

const t = await troisGestes(client, "entreprise");
const css = await feuilles(page, contexte);
const c = await troisGestes(college, "public");
writeFileSync(
  `${D}/figes.json`,
  JSON.stringify({ css, sans: t.sans, entreprise: t.touchee, mr: t.mr, collegeSans: c.sans, collegePublic: c.touchee, collegeMr: c.mr })
);
await nav.close();
