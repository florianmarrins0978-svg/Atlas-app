// Parcourt la planche « Le prix de l'étiquette » comme lui, à 390 px, chaque
// geste compris (`CLAUDE.md` §3 bis : chaque bouton fait quelque chose, tout
// toucher avant de donner l'adresse) : les trois variantes, chaque bouton de
// chacune, puis le prix de l'étiquette touché avant et après la TVA, la TVA
// changée, la case retapée, et les deux boutons. Chaque montant attendu est
// comparé à celui de la case et de la ligne dessous ; un écart ou un geste
// muet fait échouer le parcours.
//
// Usage : node appli/scripts/prix-de-l-etiquette/parcourir.mjs <planche absolue> <dossier des images>
import { mkdirSync } from "node:fs";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";
import { toucherTout } from "../_toucher-tout.mjs";

const [FICHIER, SORTIE] = process.argv.slice(2);
mkdirSync(SORTIE, { recursive: true });
const nav = await lancer();
const page = await (await nav.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const erreurs = [];
page.on("pageerror", (e) => erreurs.push(e.message));
await page.goto(`file://${FICHIER}`);
let n = 0, ecarts = 0;
const couverts = [];
const photo = async (nom) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${SORTIE}/${String(++n).padStart(2, "0")}-${nom}.png` });
};
const vu = () => page.evaluate(() => document.querySelector("[data-planche]:not([hidden])")?.dataset.planche);
const dit = () => page.evaluate(() => { const d = document.querySelector(".planche-dit"); return d.classList.contains("visible") ? d.textContent : ""; });
const ici = (sel) => page.locator(`[data-planche]:not([hidden]) ${sel}`).first();
const variante = (va) => page.locator(`.planche-variantes button[data-va="${va}"]`).click();
const espaces = (t) => t.replace(/\s+/g, " ").trim();
const attendu = async (quoi, lu, voulu) => {
  const ok = espaces(lu) === espaces(voulu);
  if (!ok) ecarts++;
  console.log(`${ok ? "  " : "!!"} ${quoi} : « ${espaces(lu)} »${ok ? "" : ` attendu « ${voulu} »`}`);
};
const lecture = async () => ({
  case: await ici('[data-atlas="feuille-etiquette-case"]').inputValue(),
  signe: (await ici("[data-signe]").textContent()) ?? "",
  ligne: (await ici('[data-atlas="feuille-etiquette-ttc"]').textContent()) ?? "",
});
const taux = (t) => ici(`[data-taux="${t}"]`).click();
const prendre = () => ici("[data-prendre]").click();
const fermerLaBulle = () => page.evaluate(() => document.querySelector(".planche-dit").classList.remove("visible"));

console.log("départ :", await vu(), "| largeur :", await page.evaluate(() => document.documentElement.scrollWidth));
await photo("depart");

// Chaque bouton de chaque variante : un état montré, ou ce qu'il ferait dit.
for (const va of ["aujourdhui", "a", "b"]) {
  await variante(va);
  console.log(`${(await vu()) === va ? "  " : "!!"} variante ${va} => ${await vu()}`);
  await photo(va);
  const r = await toucherTout(page, va, { revenir: () => variante(va), sauf: "[data-taux], [data-prendre]" });
  console.log(`   ${va} : ${r.touches} boutons touchés`);
  r.muets.forEach((m) => console.log(`!! muet dans ${m}`));
  ecarts += r.muets.length;
  couverts.push(...r.couverts);
}

// Aujourd'hui : la note ne se prend pas ; la TVA et la case répondent comme dans l'appli.
await page.reload();
await variante("aujourdhui");
await ici("[data-dit^='Aujourd']").click();
await attendu("aujourd'hui, la note touchée", await dit(), "Aujourd’hui : une note, rien ne se passe. Vous tapez votre prix hors taxes.");
await taux("10");
await ici('[data-atlas="feuille-etiquette-case"]').fill("24");
await attendu("aujourd'hui, 24 tapé à 10 %", (await lecture()).ligne, "Vous payez 26,40 € TTC, TVA 10 % comprise.");

// A : la TVA d'abord, puis le prix pris ; puis l'inverse ; la TVA changée ; la case retapée.
await page.reload();
await variante("a");
await attendu("A, le signe de la case", (await lecture()).signe, "€ HT");
await taux("10");
await prendre();
let l = await lecture();
await attendu("A, 10 % puis le prix pris : la case", l.case, "32,64");
await attendu("A, 10 % puis le prix pris : dessous", l.ligne, "Vous payez 35,90 € TTC, TVA 10 % comprise.");
await attendu("A, le bouton", await ici("[data-prendre-mot]").textContent(), "Pris");
await photo("a-pris-a-10");
await taux("20");
l = await lecture();
await attendu("A, passé à 20 % : la case", l.case, "29,92");
await attendu("A, passé à 20 % : dessous", l.ligne, "Vous payez 35,90 € TTC, TVA 20 % comprise.");
await taux("5.5");
await attendu("A, passé à 5,5 % : la case", (await lecture()).case, "34,03");
await taux("0");
l = await lecture();
await attendu("A, sans TVA : la case", l.case, "35,9");
await attendu("A, sans TVA : dessous", l.ligne, "Sans TVA : vous payez 35,90 €.");
await ici('[data-atlas="feuille-etiquette-case"]').fill("30");
await attendu("A, retapé : le bouton redevient", await ici("[data-prendre-mot]").textContent(), "Prendre ce prix");
await ici('[data-atlas="feuille-etiquette-valider"]').click();
await attendu("A, ajouté après la case retapée", await dit(), "Le photinia entre chez Pépinière du Val à 30,00 € HT, sans TVA. L’appareil se rouvre, la TVA reste choisie.");
await page.reload();
await variante("a");
await prendre();
l = await lecture();
await attendu("A, pris sans TVA : la case attend", l.case, "");
await attendu("A, pris sans TVA : dessous", l.ligne, "Sa TVA, et le prix de l’étiquette se pose hors taxes : un toucher.");
await photo("a-pris-sans-tva");
await fermerLaBulle();
await ici('[data-atlas="etiquette-terminer"]').click();
await attendu("A, terminer sans prix", await dit(), "Tapez votre prix hors taxes, ou touchez celui de l’étiquette.");
await taux("10");
await attendu("A, puis 10 % : la case se pose", (await lecture()).case, "32,64");
await ici('[data-atlas="etiquette-terminer"]').click();
await attendu("A, terminé", await dit(), "Le photinia entre chez Pépinière du Val à 32,64 € HT, vous payez 35,90 € TTC.");
await photo("a-termine");

// B : la case passe en TTC ; sans TVA, rien n'entre ; à 10 %, le hors taxes dessous.
await page.reload();
await variante("b");
await prendre();
l = await lecture();
await attendu("B, pris : la case", l.case, "35,9");
await attendu("B, pris : le signe", l.signe, "€ TTC");
await attendu("B, pris sans TVA : dessous", l.ligne, "Sa TVA : un toucher, pour en tirer le hors taxes.");
await photo("b-pris-sans-tva");
await ici('[data-atlas="feuille-etiquette-valider"]').click();
await attendu("B, ajouté sans TVA", await dit(), "Sa TVA d’abord : le prix de l’étiquette est TTC, le hors taxes se tire d’elle.");
await taux("10");
await attendu("B, à 10 % : dessous", (await lecture()).ligne, "Soit 32,64 € HT, TVA 10 %.");
await photo("b-a-10");
await fermerLaBulle();
await ici('[data-atlas="etiquette-terminer"]').click();
await attendu("B, terminé", await dit(), "Le photinia entre chez Pépinière du Val à 32,64 € HT, vous payez 35,90 € TTC.");
await taux("0");
await attendu("B, sans TVA : dessous", (await lecture()).ligne, "Sans TVA : 35,90 € hors taxes.");

console.log(`couverts par l'écran, hors d'atteinte : ${couverts.length ? couverts.join(" ; ") : "aucun"}`);
console.log(`écarts et muets : ${ecarts} | erreurs : ${erreurs.length ? erreurs.join(" ; ") : "aucune"}`);
await nav.close();
if (ecarts || erreurs.length) process.exit(1);
