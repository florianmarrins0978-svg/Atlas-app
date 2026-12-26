// Fige les vrais écrans de la planche `appli/soignee/porte-de-l-hivernage.html`
// (sa demande du 26 décembre 2026 : « Il faut savoir qu'il faut cliquer sur
// modifier les coordonnées pour ensuite ajouter le contrat d'hivernage. Est-ce
// qu'on peut pas faire une porte plus simple, plus visible ? »).
//
// Le geste d'aujourd'hui est JOUÉ, pas redessiné : la fiche d'un client du jeu
// de démonstration, « Modifier ses coordonnées », la case « Arrosage
// automatique », celle de l'hivernage qui paraît alors ; puis la fiche qui pose
// la seconde question, et la carte de la saison après « Oui ». Il faut une base
// fraîchement semée : le client ne doit encore rien dire de son arrosage.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/porte-de-l-hivernage/figer.mjs <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2];
if (!S) throw new Error("Usage : node figer.mjs <dossier>");
mkdirSync(S, { recursive: true });
// Un client qui a un devis : sa fiche montre ses trois gestes, comme la plupart.
const CLIENT = "M. Faucher";

const { nav, contexte, page } = await ouvrir();
try {
  let css = "";
  const figer = async (nom) => {
    await page.waitForTimeout(700);
    css += "\n" + (await feuilles(page, contexte));
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    writeFileSync(`${S}/${nom}.txt`, await page.locator("body").innerText());
  };

  await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
  const href = await page.locator('a[href^="/clients/"]', { hasText: CLIENT }).first().getAttribute("href");
  const fiche = `${BASE}${href.split("?")[0]}`;
  await page.goto(fiche, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="modifier-le-client"]').waitFor({ timeout: 60000 });
  if (await page.locator('[data-atlas="question-arrosage"], [data-atlas="question-hivernage"], [data-atlas="arrosage-a-hiverner"]').count()) {
    throw new Error(`${CLIENT} dit déjà quelque chose de son arrosage : semer une base fraîche avant de figer.`);
  }
  await figer("fiche");

  // Aujourd'hui : le chemin par ses coordonnées, case après case.
  await page.locator('[data-atlas="modifier-le-client"]').click();
  await page.locator('[data-atlas="case-arrosage"]').waitFor({ timeout: 60000 });
  await figer("coordonnees");
  await page.locator('[data-atlas="case-arrosage"]').click();
  await page.locator('[data-atlas="case-hivernage"]').waitFor();
  await figer("coordonnees-arrosage");
  await page.locator('[data-atlas="case-hivernage"]').click();
  await figer("coordonnees-les-deux");

  // La carte de la seconde question, telle que la fiche la pose : on enregistre
  // la seule case de l'arrosage, l'hivernage reste jamais demandé.
  await page.goto(`${fiche}/coordonnees`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="case-arrosage"]').click();
  await page.locator('[data-atlas="enregistrer-coordonnees"]').click();
  await page.waitForURL((u) => u.pathname === new URL(fiche).pathname, { timeout: 60000 });
  await page.locator('[data-atlas="question-hivernage"]').waitFor({ timeout: 60000 });
  await figer("fiche-question");

  // « Oui » : la carte de la saison (le 26 décembre, l'hivernage est en saison).
  await page.locator('[data-atlas="repondre-oui"]').click();
  await page.locator('[data-atlas="arrosage-a-hiverner"]').waitFor({ timeout: 60000 });
  await figer("fiche-notee");

  writeFileSync(`${S}/css.txt`, css);
  console.log(`Figé dans ${S} : fiche, coordonnees, coordonnees-arrosage, coordonnees-les-deux, fiche-question, fiche-notee.`);
} finally {
  await nav.close();
}
