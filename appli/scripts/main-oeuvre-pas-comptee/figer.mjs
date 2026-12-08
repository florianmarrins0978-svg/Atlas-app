// Fige le VRAI écran « Mes tarifs », pour la planche « Pas compté comme main
// d'œuvre » (sa capture du 8 décembre 2026 : « Mains d'œuvre, 400 €, par
// Homme », et sur son devis la ligne « Main d'œuvre » restée « à chiffrer »).
//
// La base de démonstration porte ses trois tarifs, recopiés de sa capture :
// Mains d'œuvre 400 € par Homme, Mini pelle 500 €, Broyeur 250 € par forfait.
// Le geste se joue pour de vrai : la ligne s'ouvre, « jour/homme » se touche,
// « Valider » la replie. Trois écrans en sortent. Le script rend l'unité
// « Homme » à la fin, pour pouvoir le rejouer.
// Usage, le serveur tournant sur la base de démo :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/main-oeuvre-pas-comptee/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
const ecrire = async (nom) => {
  await page.waitForTimeout(900);
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
};

await page.goto(`${BASE}/reglages/tarifs`);
const mo = page.locator('[data-atlas="tarif"]').first();
await mo.waitFor();
await page.waitForTimeout(1500);
await ecrire("liste");
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));

await mo.locator("button").first().click();
await page.getByRole("group", { name: "Unité du tarif" }).waitFor();
await ecrire("ouvert");

await page.getByRole("group", { name: "Unité du tarif" }).getByRole("button", { name: "jour/homme" }).click();
await page.waitForTimeout(800);
await ecrire("ouvert-corrige");
await page.getByRole("button", { name: "Valider" }).click();
await page.waitForTimeout(800);
await ecrire("corrige");

// On rend le tarif tel qu'on l'a trouvé.
await mo.locator("button").first().click();
await page.getByLabel("Une autre unité").fill("Homme");
await page.getByLabel("Une autre unité").press("Enter");
await page.waitForTimeout(1200);
await nav.close();
console.log("figé dans", S);
