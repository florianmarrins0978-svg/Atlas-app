// Parcourt la planche comme lui, sur un téléphone : son geste entier, puis
// chaque réglage de la facture, et le devis qui ne bouge pas.
//
// Usage : node appli/scripts/devis-et-facture/parcourir.mjs <image à donner.png> <dossier des captures> [adresse]
import path from "node:path";
import { pathToFileURL } from "node:url";
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const [IMAGE, S, ADRESSE = pathToFileURL(path.resolve("appli/soignee/la-meme-chose-pour-la-facture.html")).href] = process.argv.slice(2);
const nav = await lancer();
const page = await (await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
const erreurs = [];
page.on("pageerror", (e) => erreurs.push(e.message));
page.on("console", (m) => m.type() === "error" && erreurs.push(m.text()));
page.on("requestfailed", (r) => r.url().startsWith("blob:") || erreurs.push(`requête perdue : ${r.url().slice(0, 90)}`));

let rouges = 0;
const dire = (nom, ok, vu = "") => {
  if (!ok) rouges++;
  console.log(`${ok ? "✓" : "✗"} ${nom}${ok ? "" : ` (vu : ${vu})`}`);
};
const at = (r) => page.locator(`[data-atlas="${r}"]`);
const toucher = async (r) => { await at(r).first().click(); await page.waitForTimeout(150); };
const barre = async () => ((await at("barre-enregistrer").count()) ? (await at("barre-enregistrer").innerText()).trim() : "");
const feuille = () => at("allure-feuille").evaluate((f) => ({
  mots: f.innerText.replace(/\s+/g, " "), fond: f.style.backgroundColor, police: f.style.fontFamily,
  accent: [...f.querySelectorAll("p")].find((p) => p.textContent.startsWith("CLIENT")).style.color,
  images: [...f.querySelectorAll("img")].map((i) => `${i.src.length}${i.src.slice(-40)}|${i.style.cssText}`).join(" ; "),
}));
const sansLeNom = (f) => JSON.stringify({ ...f, mots: "" });
const capture = (n) => page.screenshot({ path: `${S}/${n}.png` });

await page.goto(ADRESSE);
await page.waitForTimeout(900);
await capture("1-devis");
const devis = await feuille();
dire("le devis s'ouvre, photographié", devis.mots.includes("DEVIS n° 2026-000012") && devis.police.includes("Carlito"), JSON.stringify(devis));
dire("la barre propose de valider le devis", (await barre()) === "Valider le devis", await barre());
await toucher("allure-document-facture");
await page.waitForTimeout(300);
await capture("2-facture-avant");
dire("la facture porte encore l'allure d'avant", sansLeNom(await feuille()) !== sansLeNom(devis) && (await feuille()).mots.includes("FACTURE"));
dire("depuis la facture, le bouton reprend le devis", (await at("allure-meme-chose").innerText()) === "La même chose que le devis");
await toucher("allure-meme-chose");
await page.waitForTimeout(300);
dire("touché depuis la facture, il reprend le devis", sansLeNom(await feuille()) === sansLeNom(devis) && (await feuille()).mots.includes("FACTURE"));
await page.reload();
await page.waitForTimeout(700);
dire("le bouton demandé", (await at("allure-meme-chose").innerText()) === "La même chose pour la facture");
await toucher("allure-meme-chose");
await page.waitForTimeout(300);
await capture("3-facture-pareille");
const facture = await feuille();
dire("la facture est pareille, à son nom", sansLeNom(facture) === sansLeNom(devis) && facture.mots.includes("FACTURE"), sansLeNom(facture));
dire("elle le dit", (await at("allure-pareils").count()) === 1);
dire("la barre propose les deux", (await barre()) === "Valider les deux", await barre());

// Chaque réglage de la facture.
const bouge = async (nom, geste) => {
  const avant = sansLeNom(await feuille());
  await geste();
  await page.waitForTimeout(250);
  dire(nom, sansLeNom(await feuille()) !== avant);
};
await bouge("police", () => toucher("typo-lora"));
await bouge("fond de page, la couleur", () => toucher("rapide-fond-ece9e1"));
await bouge("couleur d'accent", () => toucher("rapide-accent-6e2433"));
await bouge("fond de page éteint", () => toucher("bascule-fond-de-page"));
await bouge("fond de page rallumé", () => toucher("bascule-fond-de-page"));
const donner = async (repere) => {
  const [choix] = await Promise.all([page.waitForEvent("filechooser"), at(repere).first().click()]);
  await choix.setFiles(IMAGE);
  await page.waitForTimeout(500);
};
await bouge("changer le logo", () => donner("logo-choisir"));
await bouge("ajouter un logo", () => donner("logo-ajouter"));
await bouge("changer l'image du fond", () => donner("fond-changer"));
await bouge("le fond reprend le logo", () => toucher("fond-mon-logo"));
await bouge("retirer un logo", () => at("logo-retirer").last().click());
await donner("photo-facture");
dire("la photo dit ce qu'elle réglerait", (await at("allure-refus").innerText()).includes("sans toucher à celle du devis"));

// Placer sur la page, celle de la facture.
const couleurs = () => at("placer-page").evaluate(async (p) => {
  const vues = new Set();
  for (const im of p.querySelectorAll("img[src^='data:'], img[src^='blob:']")) {
    const c = document.createElement("canvas");
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext("2d"); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) vues.add([d[i], d[i + 1], d[i + 2]].join());
  }
  return [...vues];
});
await toucher("logo-placer");
await page.waitForTimeout(900);
await capture("4-placer");
dire("l'écran « Placer mon logo » s'ouvre", (await at("placer-logo").count()) === 1 && (await at("placer-page").locator("img").count()) >= 6);
const vues = (await couleurs()).map((v) => v.split(",").map(Number));
dire("la page porte l'accent choisi, plus celui de la photo", vues.some((v) => v.every((n, i) => Math.abs(n - [110, 36, 51][i]) < 4)), vues.length);
dire("elle se nomme facture", (await at("placer-page").getAttribute("aria-label")).endsWith("facture"));
const glisser = async (repere, dx, dy) => {
  const b = await at(repere).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const a = await at(repere).boundingBox();
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
};
dire("le logo se glisse", (await glisser("placer-logo", -90, 20)) > 40);
await toucher("placer-choisir-fond");
dire("le fond se glisse", (await glisser("placer-fond", 10, 70)) > 40);
const large = (await at("placer-fond").boundingBox()).width;
await glisser("placer-poignee", 50, 40);
dire("le fond s'agrandit par son coin", (await at("placer-fond").boundingBox()).width > large + 5);
dire("les pages du fond : la facture seule", (await page.getByText("Sur la facture", { exact: true }).count()) === 1 && (await page.getByText("Sur le formulaire de rétractation").count()) === 0);
await toucher("bascule-placer-texte");
await page.waitForTimeout(400);
dire("un texte se pose", (await at("placer-texte").count()) === 1);
const force = await at("placer-fond").locator("img").evaluate((i) => i.style.opacity);
await at("placer-visibilite-fond").fill("80");
dire("la visibilité du fond", (await at("placer-fond").locator("img").evaluate((i) => i.style.opacity)) !== force);
await toucher("bascule-placer-fond-document");
dire("le fond de la facture s'éteint", (await at("bascule-placer-fond-document").getAttribute("aria-checked")) === "false");
await toucher("bascule-placer-fond-document");
await page.evaluate(() => window.scrollTo(0, 0));
await capture("5-place");
await toucher("placer-remettre");
dire("remettre le logo à sa place d'aujourd'hui", (await at("placer-remettre").count()) === 0);
await page.locator('[data-ecran="placer"] [data-geste-retour]').click();
await page.waitForTimeout(500);

// Le devis n'a pas bougé, puis on valide.
await page.evaluate(() => window.scrollTo(0, 0));
await capture("6-facture-reglee");
await toucher("allure-document-devis");
await page.waitForTimeout(300);
dire("le devis n'a pas bougé", JSON.stringify(await feuille()) === JSON.stringify(devis), sansLeNom(await feuille()));
await donner("photo-devis");
dire("la photo du devis dit ce qu'elle réglerait", (await at("allure-refus").innerText()).includes("sans toucher à celle de la facture"));
await toucher("logo-placer");
await page.waitForTimeout(700);
for (const p of ["document", "conditions", "retractation"]) {
  const avant = await at(`bascule-placer-fond-${p}`).getAttribute("aria-checked");
  await toucher(`bascule-placer-fond-${p}`);
  dire(`le devis, ses pages du fond : ${p}`, (await at(`bascule-placer-fond-${p}`).getAttribute("aria-checked")) !== avant);
}
await page.waitForTimeout(400);
await page.locator('[data-ecran="placer"] [data-geste-retour]').click();
await page.locator('[data-atlas="barre-enregistrer"] button').click();
await page.waitForTimeout(700);
dire("validé, la barre le dit", (await barre()) === "Enregistré ✓", await barre());
await page.waitForTimeout(2700);
dire("puis s'en va", (await barre()) === "", await barre());
await toucher("allure-document-facture");
await toucher("typo-roboto");
dire("la facture seule changée", (await barre()) === "Valider la facture", await barre());
await page.locator('[data-atlas="barre-enregistrer"] button').click();
await page.waitForTimeout(600);
await toucher("allure-document-devis");
await toucher("typo-inter");
dire("un seul changé, un seul à valider", (await barre()) === "Valider le devis", await barre());
await toucher("allure-meme-chose");
await toucher("allure-defaut");
await page.waitForTimeout(200);
dire("revenir aux réglages d'aujourd'hui, la facture seule", (await barre()) === "Valider les deux" && !(await feuille()).police.includes("Inter"), await barre());
await page.locator('[data-ecran="allure"] nav a').first().click();
dire("la barre du bas répond", (await page.locator(".planche-dit.visible").count()) === 1);
dire("rien ne déborde en largeur", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
dire("aucune erreur", erreurs.length === 0, erreurs.join(" | "));
await nav.close();
console.log(rouges ? `${rouges} ROUGE(S)` : "tout est vert");
process.exit(rouges ? 1 : 0);
