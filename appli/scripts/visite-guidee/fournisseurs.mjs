// La fin de la visite, les fournisseurs, refigée sur l'écran d'aujourd'hui (sa
// demande du 28 décembre 2026 : « corrige la visite guidée »). La fiche d'un
// fournisseur a pris, le 27 décembre, ses gestes de la planche
// `appli/soignee/prix-du-fournisseur.html` : toucher un prix pour le changer,
// « Augmenter les prix », « Choisir », « Scanner une étiquette », « Importer un
// fichier ». La visite montrait encore la fiche du 21 novembre.
//
// Fige la liste, la fiche et la hausse à 10 %, puis les pose
// dans la visite avec leurs étapes. Se rejoue sans rien doubler : les étapes
// qu'il pose portent `fournisseurs`, et il les retire avant de les reposer.
// Suppose `donnees.ts fournisseurs` joué sur une base de démonstration neuve :
//   ATLAS_ADRESSE=http://localhost:3001 node appli/scripts/visite-guidee/fournisseurs.mjs
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE, ouvrir } from "../../../scripts/planche-figee/figer.mjs";
import { figerLaPage, lireLesEtapes, poserLesEcrans, poserLesStyles } from "./_poser.mjs";

const ici = path.dirname(fileURLToPath(import.meta.url));
const VISITE = path.join(ici, "../../visite-guidee.html");

// La taille et la densité des autres écrans de la visite (`figer-neufs.mjs`).
const { nav, contexte, page } = await ouvrir({ largeur: 390, hauteur: 664, densite: 3 });

const ecrans = [];
async function figer(nom) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(700);
  ecrans.push({ nom, ...(await figerLaPage(page, contexte)) });
  console.log(`figé : ${nom}`);
}

await page.goto(`${BASE}/reglages/fournisseurs`);
await page.locator('[data-atlas="societe"]', { hasText: "Pépinière des Saules" }).waitFor();
await figer("r-fournisseurs");

await page.locator('[data-atlas="societe"]', { hasText: "Pépinière des Saules" }).click();
await page.locator('[data-atlas="fiche-societe"]').waitFor();
await figer("r-fournisseurs-fiche");

// La hausse à 10 % : ce que la feuille montre avant qu'il augmente. Rien ne s'écrit,
// la feuille se ferme par « Annuler ».
await page.locator('[data-atlas="augmenter-les-prix"]').click();
const hausse = page.locator('[data-atlas="feuille-hausse"]');
await hausse.waitFor();
await hausse.getByRole("button", { name: "10 %", exact: true }).click();
await hausse.getByText("Augmenter les 4 prix de 10 %").waitFor();
await figer("r-fournisseurs-hausse");
await page.getByRole("button", { name: "Annuler", exact: true }).click();
await hausse.waitFor({ state: "detached" });

await nav.close();

let s = readFileSync(VISITE, "utf8");
s = await poserLesStyles(s, ecrans, "fournisseurs");
s = poserLesEcrans(s, ecrans, "fournisseurs");

const etapes = lireLesEtapes(s);
const C = etapes.C;
C.etapes = C.etapes.filter((e) => !e.fournisseurs);
const fiche = C.etapes.find((e) => e.etat === "r-fournisseurs-fiche");
delete fiche.bulleEnHaut;
Object.assign(fiche, {
  titre: "Ses prix",
  dit: "Sur vos devis, chaque prix revient avec votre marge. Touchez-en un pour le changer, « Choisir » en retire plusieurs.",
  geste: "Touchez Augmenter les prix.",
  cible: '[data-atlas="augmenter-les-prix"]',
});
C.etapes.splice(
  C.etapes.indexOf(fiche) + 1,
  0,
  ...[
    // La feuille monte du bas : le guide se met au-dessus d'elle, sur la page assombrie.
    { etat: "r-fournisseurs-hausse", titre: "Tous ses prix d'un coup", dit: "5, 10, 15 %, ou le vôtre, au centime. « Annuler » le défait quelques secondes.", bulleEnHaut: true },
    // La même fiche, plus bas : la fiche défile dans sa feuille, pas dans la fenêtre, et un
    // second écran figé « en bas » en était la copie exacte. Le guide y descend par `regard`.
    { etat: "r-fournisseurs-fiche", titre: "En pépinière", dit: "Scannez l'étiquette et tapez votre prix. Ou importez son devis : photo, PDF ou Excel.", regard: '[data-atlas="scanner-une-etiquette"]' },
  ].map((e) => ({ ...e, fournisseurs: true }))
);
s = etapes.ecrire(C);
writeFileSync(VISITE, s);
console.log(`${ecrans.length} écrans posés, ${C.etapes.length} étapes`);
