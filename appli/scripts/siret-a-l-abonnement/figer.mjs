// Fige les vrais écrans de la planche `appli/soignee/siret-a-l-abonnement.html`,
// au moment que `poser-le-cas.mjs` a posé :
//   carte : « Votre essai. », l'écran de la carte juste après la création du compte ;
//   essai : l'accueil trois jours avant le premier prélèvement, et Mon entreprise.
// Le serveur tourne sur la base de démonstration avec le paiement branché
// (une clé factice suffit : aucun appel ne part pendant qu'on fige).
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/siret-a-l-abonnement/figer.mjs <dossier> <carte|essai>
import { writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";
const [D, moment] = process.argv.slice(2);
if (moment !== "carte" && moment !== "essai") throw new Error("Usage : node figer.mjs <dossier> <carte|essai>");
const { nav, contexte, page } = await ouvrir();

async function figer(chemin, marque) {
  await page.goto(`${BASE}${chemin}`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForSelector(marque, { timeout: 60000 });
  await page.waitForTimeout(800);
  return corps(page, contexte);
}

if (moment === "carte") {
  const votreEssai = await figer("/essai?debut=1", '[data-atlas="votre-essai"]');
  writeFileSync(`${D}/figes-carte.json`, JSON.stringify({ votreEssai }));
} else {
  const accueil = await figer("/", '[data-atlas="ruban-essai"]');
  const css = await feuilles(page, contexte);
  const identite = await figer("/reglages/identite", 'input[placeholder="14 chiffres"]');
  writeFileSync(`${D}/figes-essai.json`, JSON.stringify({ css, accueil, identite }));
}
await nav.close();
