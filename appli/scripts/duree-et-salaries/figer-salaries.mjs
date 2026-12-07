// Fige le VRAI choix des salariés de la carte du jour, pour la même planche
// (sa demande du 7 décembre 2026, capture à l'appui : « Fermer » ne se voit
// pas, et les gens veulent toucher un prénom et que ça s'ajoute tout seul).
//
// Le geste se joue pour de vrai sur la base de démonstration, où trois
// salariés inventés existent (Jean, Pierre, Karim) et où M. Garnier est posé
// sur le mardi 15 décembre (`figer.mjs`). Trois écrans en sortent : la carte
// fermée (« + Salarié »), la liste ouverte, et la ligne refermée sur Jean. Le
// script rend la carte telle qu'il l'a trouvée : Jean est décoché à la fin.
// Usage, le serveur tournant sur la base de démo :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/duree-et-salaries/figer-salaries.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
const ecrire = async (nom) => {
  await page.waitForTimeout(700);
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png` });
};

await page.goto(`${BASE}/planning`);
await page.waitForTimeout(2500);
await page.locator('[data-atlas="grille-mois"] button[aria-label^="15 décembre"]').first().click();
await page.getByText("M. Garnier").first().waitFor();
await page.waitForTimeout(900);
// La fiche d'intervention refermée, comme sur ses captures et dans `figer.mjs`.
const ficheOuverte = await page.evaluate(() =>
  /rotate\(180deg\)/.test(document.querySelector('[data-atlas="chevron-fiche"]')?.getAttribute("style") ?? "")
);
if (ficheOuverte) {
  await page.locator('[data-atlas="chevron-fiche"]').first().click();
  await page.waitForTimeout(700);
}
const matin = page.locator('[data-atlas="demi"][data-bloc="matin"]').first();
await matin.scrollIntoViewIfNeeded();
await ecrire("salaries-ferme");

await matin.locator('[data-atlas="equipe"]').click();
await matin.locator("[data-choix]").first().waitFor();
await ecrire("salaries-ouvert");

// Jean coché : l'appli l'enregistre au toucher, la liste reste ouverte.
await matin.locator('[data-choix="1"]').click();
await page.waitForFunction(() => document.querySelector('[data-atlas="demi"][data-bloc="matin"] [data-choix="1"]')?.getAttribute("aria-pressed") === "true");
await ecrire("salaries-jean-ouvert");

await matin.locator('[data-fini="1"]').click();
await matin.locator('[data-atlas="equipe"][data-vide="0"]').waitFor();
await ecrire("salaries-jean");

// On rend la carte telle qu'on l'a trouvée.
await matin.locator('[data-atlas="equipe"]').click();
await matin.locator('[data-choix="1"]').click();
await page.waitForFunction(() => document.querySelector('[data-atlas="demi"][data-bloc="matin"] [data-choix="1"]')?.getAttribute("aria-pressed") === "false");
await matin.locator('[data-fini="1"]').click();
await nav.close();
console.log("figé dans", S);
