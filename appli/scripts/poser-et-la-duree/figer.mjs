// Fige le VRAI « Ajouter » de la carte du jour, pour la planche « Poser, et
// la durée » (sa réponse du 8 décembre 2026 : « 3 oui », une planche pour
// « Poser » sur un client en attente, qui ne lit pas les cases de durée).
//
// Le geste se joue pour de vrai, sur le code du lot « Ajouter dans la carte »
// et la base de démonstration. Six écrans en sortent :
//   ouvert        Ajouter ouvert, la liste en attente, la durée « À choisir » ;
//   ouvert-matin  Matin coché ;
//   pose-journee  « Poser » sur M. Faucher, Matin coché : une journée entière ;
//   retenu        M. Faucher retenu par la recherche, « Changer » à droite ;
//   retenu-matin  le même, Matin coché ;
//   pose-matin    posé par « Poser » en bas : une demi-journée, le matin.
// Le script rend la journée telle qu'il l'a trouvée : la pose d'une ligne
// en attente est retirée, le chantier créé par la recherche est supprimé.
// Usage, le serveur tournant sur la base de démo :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/poser-et-la-duree/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [S] = process.argv.slice(2);
mkdirSync(S, { recursive: true });
const { nav, contexte, page } = await ouvrir();
// Une pose fait glisser le calendrier jusqu'à son jour : figé trop tôt, le
// mois est coupé en deux. D'où l'attente plus longue après un « Poser ».
const ecrire = async (nom, attente = 900) => {
  await page.waitForTimeout(attente);
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
  console.log("figé", nom);
};
const carte = () => page.locator('[data-atlas="carte-jour"]').first();
const ouvrirLeJour = async () => {
  await page.goto(`${BASE}/planning`);
  await page.waitForTimeout(2500);
  await page.locator('[data-atlas="grille-mois"] button[aria-label^="15 décembre"]').first().click();
  await carte().waitFor();
  await page.waitForTimeout(700);
};
const ouvrirAjouter = async () => {
  await carte().locator('[data-atlas="ajouter"]').click();
  await carte().locator('[data-atlas="ajout-ouvert"]').waitFor();
};
const matin = () => carte().locator('[data-atlas="quand-poser"][data-quand="matin"]');
// **On appuie comme le pouce, pas comme l'outil.** « Poser », en bas de la
// carte, est sous le tiroir quand la page n'a pas défilé : le clic de
// Playwright fait alors défiler le calendrier DE CÔTÉ pour le centrer, et le
// mois figé sort coupé en deux. Lui fait défiler la page, puis touche.
const appuyer = async (cible) => {
  await cible.evaluate((e) => e.scrollIntoView({ block: "center", inline: "nearest" }));
  await page.waitForTimeout(500);
  const b = await cible.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
};

// On part d'un jour vide : rien ne doit cacher la liste en attente.
await ouvrirLeJour();
if (await carte().locator('[data-atlas="bloc-chantier"]').count()) {
  throw new Error("Le 15 décembre porte déjà un chantier : la planche part d'un jour vide.");
}

await ouvrirAjouter();
await ecrire("ouvert");
writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
await matin().click();
await ecrire("ouvert-matin");
await appuyer(carte().locator('[data-atlas="en-attente"] button', { hasText: "M. Faucher" }));
await carte().locator('[data-atlas="bloc-chantier"]').waitFor();
await ecrire("pose-journee", 2500);
await carte().locator('[data-atlas="retirer"]').first().click();
await page.waitForFunction(() => !document.querySelector('[data-atlas="carte-jour"] [data-atlas="bloc-chantier"]'));

await ouvrirLeJour();
await ouvrirAjouter();
await carte().locator('[data-atlas="nom-du-client"]').fill("Fau");
await carte().locator('[data-atlas="client-trouve"]').first().click();
await carte().locator('[data-atlas="client-retenu"]').waitFor();
await ecrire("retenu");
await matin().click();
await ecrire("retenu-matin");
await appuyer(carte().locator('[data-atlas="poser-le-client"]'));
await carte().locator('[data-atlas="bloc-chantier"]').waitFor();
await ecrire("pose-matin", 2500);

// Le chantier créé par la recherche s'en va ; la journée redevient vide.
await carte().locator('[data-atlas="supprimer"]').first().click();
await page.locator('[data-atlas="confirmer-suppression"]').click();
// « Retiré à l'instant, Annuler » tient six secondes avant que la base
// l'efface : refermé plus tôt, le navigateur emporterait la suppression.
await page.waitForTimeout(8000);
await nav.close();
console.log("figé dans", S);
