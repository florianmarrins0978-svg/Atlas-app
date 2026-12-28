// Fige la vraie fiche client (nouveau chantier), un SIRET tapé sous Entreprise
// puis sous Public, pour la planche `appli/soignee/siret-remplit-la-fiche-client.html`
// (sa question du 28 décembre 2026 : « quand je tape le siret de l'entreprise
// ça serait bien qu'il remplisse automatiquement les infos qu'il connaît »).
// Rien n'est demandé au registre ici : la planche montre une réponse inventée,
// l'entreprise et la commune sont inventées.
import { writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles } from "../../../scripts/planche-figee/figer.mjs";

const { nav, contexte, page } = await ouvrir();
const BASE = process.env.ATLAS_ADRESSE ?? "http://localhost:3000";
await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);

const pastille = (mot) => page.locator("button[aria-pressed]", { hasText: new RegExp(`^${mot}$`) }).first();
const sortie = {};

await pastille("Entreprise").click();
await page.getByLabel("SIRET", { exact: true }).fill("812 345 678 00021");
await page.waitForTimeout(400);
sortie.entreprise = await corps(page, contexte);

await pastille("Public").click();
await page.getByLabel("SIRET", { exact: true }).fill("214 409 876 00012");
await page.waitForTimeout(400);
sortie.public = await corps(page, contexte);

sortie.css = await feuilles(page, contexte);
writeFileSync(process.argv[2], JSON.stringify(sortie));
await page.screenshot({ path: process.argv[2].replace(/\.json$/, ".png"), fullPage: true });
await nav.close();
console.log("figé :", Object.keys(sortie).join(", "));
