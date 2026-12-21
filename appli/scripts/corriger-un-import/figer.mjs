// Fige les VRAIS écrans de la planche « Corriger un import » (ses réponses du
// 21 décembre 2026 : *« 1 oui, 2 oui, 3 rajouter un bouton cliquable supprimer
// le client en même temps »*) : retirer une pièce avant de ranger, changer un
// nom lu, et supprimer la fiche avec sa seule pièce.
//
// Tout passe par la porte de l'appli : les PDF se choisissent sur l'écran
// d'import et se lisent sans l'IA (leur texte dit tout), comme
// `test-importer-pieces-e2e.ts`. Le serveur tourne sur le code de la branche
// qui porte « Supprimer cette facture » (`ARCHITECTURE.md` §740).
//
// Usage : ATLAS_ADRESSE=http://localhost:<port> node <ce dossier>/figer.mjs <dossier de sortie>
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { BASE, ouvrir, feuilles, corps } from "../../../scripts/planche-figee/figer.mjs";

const exiger = createRequire(import.meta.url);
const { PDFDocument, StandardFonts } = exiger("pdf-lib");

const [SORTIE] = process.argv.slice(2);
mkdirSync(SORTIE, { recursive: true });
// Chaque passage a ses numéros : une empreinte déjà connue serait écartée.
const marque = Math.random().toString(36).slice(2, 6).toUpperCase();

async function pdf(lignes) {
  const doc = await PDFDocument.create();
  const police = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  lignes.forEach((l, i) => page.drawText(l, { x: 50, y: 780 - i * 20, size: 12, font: police }));
  return Buffer.from(await doc.save());
}

// Une facture à lui, dont le nom est mal lu : sa fiche s'appelle « M. Bernard ».
const MAL_LUE = ["Atelier Démo", `FACTURE n° F-${marque}-31`, "Date 18/11/2025", "Client : M. Bernardin", "06 47 22 18 90", "Total TTC 380,00"];

const { nav, contexte, page } = await ouvrir();
const attendre = async () => {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2000);
};

// Des PDF arrivés et pas rangés reviennent à chaque ouverture de l'import, et
// rien ne les écarte : c'est le besoin même de la planche. On les range.
async function ouvrirLImport() {
  await page.goto(`${BASE}/clients/importer`);
  const ecran = page.locator('[data-atlas="choisir-pieces"], [data-atlas="import-tableau"]').first();
  await ecran.waitFor({ state: "attached", timeout: 60000 });
  // Un fichier choisi avant que la page réponde ne part nulle part.
  await attendre();
  if ((await page.locator('[data-atlas="import-tableau"]').count()) === 0) return;
  await page.click('[data-atlas="ranger-tableau"]');
  await page.waitForURL(`${BASE}/clients`, { timeout: 60000 });
  await page.locator('[data-atlas="bandeau-rangement"]').waitFor({ state: "hidden", timeout: 30000 });
  await page.goto(`${BASE}/clients/importer`);
  await page.locator('[data-atlas="choisir-pieces"]').waitFor({ state: "attached", timeout: 60000 });
  await attendre();
}

// Une lecture qui n'aboutit pas dit ce que l'écran montre, au lieu d'un simple délai dépassé.
async function attendreLeTableau() {
  try {
    await page.locator('[data-atlas="import-tableau"]').waitFor({ state: "visible", timeout: 180000 });
  } catch (e) {
    await page.screenshot({ path: `${SORTIE}/echec.png`, fullPage: true });
    console.error((await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 800));
    throw e;
  }
}

// La fiche qui naît de l'erreur doit n'avoir que cette pièce : un nom que la
// base ne porte pas encore.
await page.goto(`${BASE}/clients`);
await attendre();
const dejaLa = await page.locator("body").innerText();
const [NOM, NOM2] = ["Garnier", "Lemaire", "Perrin", "Royer", "Marchal", "Poulain", "Vasseur", "Leclerc"].filter((n) => !dejaLa.includes(n));
if (!NOM2) throw new Error("les noms de la planche sont déjà des clients de la base");

// La facture d'une autre entreprise, importée par erreur : son client n'est pas le sien.
const ETRANGERE = ["Négoce Durand", "Zone des Landes 44300 Nantes", `FACTURE n° FN-${marque}`, "Date 05/11/2025", `Client : M. ${NOM}`, "4 allée des Pins 44700 Orvault", "Total TTC 490,80"];
// Une seconde facture étrangère, d'un client qu'il n'a jamais eu : celle qu'on retire.
const ETRANGERE_2 = ["Négoce Durand", "Zone des Landes 44300 Nantes", `FACTURE n° FN-${marque}-2`, "Date 12/11/2025", `Client : M. ${NOM2}`, "9 rue du Moulin 44240 Sucé-sur-Erdre", "Total TTC 1 126,40"];

// ── 1. La facture étrangère, rangée : sa fiche, puis sa feuille, puis la confirmation.
await ouvrirLImport();
await page.setInputFiles('[data-atlas="choisir-pieces"]', [{ name: "facture-negoce.pdf", mimeType: "application/pdf", buffer: await pdf(ETRANGERE) }]);
await attendreLeTableau();
await page.click('[data-atlas="ranger-tableau"]');
await page.waitForURL(`${BASE}/clients`, { timeout: 60000 });
await page.locator('[data-atlas="bandeau-rangement"]').waitFor({ state: "hidden", timeout: 20000 });
await page.goto(`${BASE}/clients`);
await page.getByText(new RegExp(`^\\S+ ${NOM}$`)).first().click();
await page.locator('[data-atlas="registre"]').first().waitFor({ state: "visible", timeout: 60000 });
await page.locator('[data-atlas="registre"]:text-is("Factures")').click();
await page.locator('[role="tabpanel"]:not([hidden]) [data-atlas="piece"]').first().click();
await page.locator('[data-atlas="supprimer-piece"]').waitFor({ state: "visible", timeout: 30000 });
await attendre();
await page.screenshot({ path: `${SORTIE}/piece-figee.png` });
const piece = await corps(page, contexte);
await page.click('[data-atlas="supprimer-piece"]');
await page.locator('[data-atlas="confirmer-suppression"]').waitFor({ state: "visible", timeout: 30000 });
await attendre();
await page.screenshot({ path: `${SORTIE}/confirmer-figee.png` });
const confirmer = await corps(page, contexte);
await page.getByRole("button", { name: "Annuler" }).click();

// ── 2. Vos clients, sans lui : là où la confirmation ramène.
await page.goto(`${BASE}/clients`);
await page.locator('[data-atlas="supprimer-client"], [data-atlas="porte-import"]').first().waitFor({ state: "attached", timeout: 60000 });
await attendre();
const liste = await corps(page, contexte);

// ── 3. L'import « Par client », avant de ranger : la facture mal lue et l'étrangère.
await ouvrirLImport();
await page.setInputFiles('[data-atlas="choisir-pieces"]', [
  { name: "facture-bernard.pdf", mimeType: "application/pdf", buffer: await pdf(MAL_LUE) },
  { name: "facture-negoce-2.pdf", mimeType: "application/pdf", buffer: await pdf(ETRANGERE_2) },
]);
await attendreLeTableau();
await attendre();
await page.screenshot({ path: `${SORTIE}/import-fige.png`, fullPage: true });
const importe = await corps(page, contexte);

writeFileSync(`${SORTIE}/ecrans.json`, JSON.stringify({ css: await feuilles(page, contexte), importe, piece, confirmer, liste, marque, nom: NOM, etranger: NOM2 }));
console.log(`figé (${marque}, ${NOM}) : import ${importe.html.length}, pièce ${piece.html.length}, confirmation ${confirmer.html.length}, liste ${liste.html.length}`);
await nav.close();
