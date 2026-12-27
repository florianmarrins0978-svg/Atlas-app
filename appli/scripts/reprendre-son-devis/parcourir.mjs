// Parcourt la planche « Reprendre son devis » comme lui, à 390 px, chaque geste
// compris (`CLAUDE.md` §3 bis : chaque bouton fait quelque chose, tout toucher
// avant de donner l'adresse) : les trois chemins ; dans « Placer mon logo »,
// les phrases tirées, retirées, remises, ajoutées, réécrites, et la page que
// reçoit son client ; dans le tableau, les trois parties, leurs traits, leurs
// hauteurs, leurs intitulés réécrits, ce qu'elles montrent, une colonne retirée
// puis ajoutée, et ce qu'un devis doit porter refusé. Une image par geste.
//
// Usage : node appli/scripts/reprendre-son-devis/parcourir.mjs <planche absolue> <dossier des images>
import { lancer } from "../../../scripts/planche-figee/figer.mjs";

const [FICHIER, SORTIE] = process.argv.slice(2);
const nav = await lancer();
const page = await (await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: false })).newPage();
const erreurs = [];
page.on("pageerror", (e) => erreurs.push(e.message));
page.on("console", (m) => m.type() === "error" && erreurs.push(m.text()));
await page.goto(`file://${FICHIER}`);
let n = 0;
const photo = async (nom, pleine = false) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SORTIE}/${String(++n).padStart(2, "0")}-${nom}.png`, fullPage: pleine });
};
const vu = () => page.evaluate(() => document.querySelector("[data-planche]:not([hidden])")?.dataset.planche);
const dit = () => page.evaluate(() => { const d = document.querySelector(".planche-dit"); return d.classList.contains("visible") ? d.textContent : ""; });
const ici = (sel) => page.locator(`[data-planche]:not([hidden]) ${sel}`).first();
const toucher = async (sel, attendu, nom) => {
  const c = ici(sel);
  await c.scrollIntoViewIfNeeded();
  await c.click();
  await page.waitForTimeout(300);
  const v = await vu(), d = await dit();
  const ok = !attendu || attendu === v;
  console.log(`${ok ? "  " : "!!"} ${sel} => ${v}${d ? ` « ${d} »` : ""}${ok ? "" : `  (attendu ${attendu})`}`);
  await photo(nom ?? sel.replace(/[^a-z0-9]+/gi, "_").slice(0, 36));
};
const lire = (fn, arg) => page.evaluate(fn, arg);
const remplir = async (sel, texte) => { await ici(sel).fill(texte); await page.waitForTimeout(150); };
const tirer = async (sel, dx, dy) => {
  const c = ici(sel);
  await c.scrollIntoViewIfNeeded();
  const b = await c.boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
  await page.mouse.up();
  return b;
};

console.log("départ :", await vu(), "| largeur :", await page.evaluate(() => document.documentElement.scrollWidth));
await photo("son-devis", true);

// LE DEVIS EN CASES : ce que la lecture y trouve.
await toucher('button[data-va="aujourdhui"]', "aujourdhui", "l-appli");
await toucher('[data-atlas="photo-devis"]', "lu-cases", "lu-cases");
console.log("   lu :", await lire(() => [...document.querySelectorAll('[data-planche="lu-cases"] .rp-cadre b')].map((b) => b.textContent).join(", ")));
await photo("lu-cases-entier", true);

// LA FORME CAUSE : la phrase et le logo tirés, retirés, remis ; un texte ajouté.
await toucher('button[data-va="placer-cases"]', "placer-cases", "forme-cause");
const P = '[data-planche="placer-cases"]';
const haut = (i) => lire((s) => document.querySelector(s).style.top, `${P} [data-atlas="placer-page"] [data-rp-i="${i}"]`);
const avant = await haut(0);
await tirer('[data-atlas="placer-page"] [data-rp-i="0"]', 0, -40);
console.log(`   la phrase tirée : ${avant} → ${await haut(0)}`);
await photo("phrase-tiree");
await tirer('[data-atlas="placer-page"] [data-atlas="placer-logo"]', -30, 0);
console.log("   l’onglet pris :", await lire((s) => document.querySelector(s + ' [aria-pressed="true"][data-atlas^="placer-choisir"]').textContent, P));
await photo("logo-tire");
// La poignée : le logo pris s'agrandit par son coin, puis la phrase.
const largeurLogo = () => lire((s) => document.querySelector(s).style.width, `${P} [data-atlas="placer-logo"]`);
const lAvant = await largeurLogo();
await tirer(".rp-poignee", 40, 20);
console.log(`   le logo agrandi par son coin : ${lAvant} → ${await largeurLogo()}`);
await photo("logo-agrandi");
await toucher('[data-atlas="placer-choisir-texte"]', "placer-cases", "onglet-texte");
const taille = () => lire((s) => document.querySelector(s + " .tx-nombre").textContent, P);
const tAvant = await taille();
await tirer(".rp-poignee", 50, 0);
console.log(`   la phrase agrandie par son coin : ${tAvant} → ${await taille()} points, sur la page ${await lire((s) => document.querySelector(s).style.font, `${P} [data-rp-i="0"]`)}`);
await photo("phrase-agrandie");
await toucher('[data-atlas="placer-choisir-1"]', "placer-cases", "onglet-logo");
await toucher('[data-atlas="bascule-placer-fond"]', "placer-cases", "filigrane-allume");
await toucher('[data-atlas="bascule-placer-fond"]', "placer-cases", "filigrane-eteint");
await toucher('[data-rp-ligne="0"] [data-atlas="bascule-placer-texte"]', "placer-cases", "phrase-retiree");
console.log("   phrase sur la page :", await ici('[data-atlas="placer-page"] [data-rp-i="0"]').isVisible(), "| sa ligne reste :", await ici('[data-rp-ligne="0"]').isVisible());
await toucher('[data-rp-ligne="0"] [data-atlas="bascule-placer-texte"]', "placer-cases", "phrase-remise");
await toucher(".rp-ajouter-texte", "placer-cases", "texte-ajoute");
await remplir('[data-atlas="placer-texte-valeur"]', "Garantie décennale");
console.log("   le texte ajouté :", await ici('[data-atlas="placer-page"] [data-rp-i="1"]').textContent(), "| sa ligne :", await ici('[data-rp-ligne="1"] .rp-mot').textContent());
await tirer('[data-atlas="placer-page"] [data-rp-i="1"]', 60, 120);
await photo("texte-ajoute-tire");
await toucher('[data-rp-ligne="0"] .rp-mot', "placer-cases", "phrase-choisie-a-la-ligne");
await remplir('[data-atlas="placer-texte-valeur"]', "Le jardin qui pousse");
console.log("   la phrase réécrite :", await ici('[data-atlas="placer-page"] [data-rp-i="0"]').textContent());
await toucher('[data-atlas="placer-texte-gras"]', "placer-cases", "deja-dans-l-appli");
await toucher('[data-rp-ligne="1"] [data-atlas="bascule-placer-texte"]', "placer-cases", "texte-ajoute-retire");
console.log("   ses outils, la phrase retirée :", await ici('[data-atlas="placer-texte-valeur"]').isVisible());
await toucher('button:has-text("Valider le devis")', "devis-a", "devis-a");
console.log("   reçu par le client :", await lire(() => [...document.querySelectorAll('[data-planche="devis-a"] .rp-phrase')].filter((n) => n.style.display !== "none").map((n) => n.textContent + " (" + n.style.fontSize + ")").join(" | ")), "| poignée copiée :", await lire(() => !!document.querySelector('[data-planche="devis-a"] .rp-poignee')));
await photo("devis-a-entier", true);

// SON TABLEAU : ses colonnes lues, chaque intitulé réécrit, chaque mesure tirée.
await page.locator('.planche-etapes button[data-va="lu-cases"]').click();
await toucher('button[data-va="tableau"]', "tableau", "son-tableau");
const T = '[data-planche="tableau"]';
const titres = (partie) => lire((p) => [...document.querySelectorAll(`[data-planche="tableau"] [data-rp-page] .rp-p-${p} th`)].map((t) => t.textContent).join(" | "), partie);
console.log("   lu, les lignes :", await titres("lignes"));
console.log("   lu, les cases :", await titres("cases"), "| les totaux :", await titres("totaux"));
await photo("son-tableau-entier", true);
const feuille = () => lire(() => { const v = document.querySelector('[data-planche="tableau"] [data-rp-voile]'); return v.hidden ? "fermée" : `${v.querySelector("[data-rp-feuille-titre]").textContent} « ${v.querySelector("[data-rp-titre]").value} », montre : ${v.querySelector('[data-rp-donnees] [aria-pressed="true"]')?.textContent}`; });
const colonne = async (titre, nom) => {
  const th = page.locator(`${T} [data-rp-bande] th`, { hasText: titre }).first();
  await th.scrollIntoViewIfNeeded();
  await th.click();
  await page.waitForTimeout(250);
  console.log(`   ${titre} touché : ${await feuille()}`);
  await photo(nom);
};
// « Montant H » mal lu : réécrit.
await colonne("Montant H", "feuille-montant");
await remplir("[data-rp-titre]", "Montant HT");
await toucher("[data-rp-ok]", "tableau", "montant-reecrit");
console.log("   après :", await titres("lignes"));
// « Ref » : la référence de la ligne, quand elle vient d'un prix fournisseur.
await colonne("Ref", "feuille-ref");
const caseRef = () => lire(() => [...document.querySelectorAll('[data-planche="tableau"] [data-rp-page] .rp-p-lignes tr')].slice(2, 7).map((r) => r.cells[0].textContent || "·").join(" "));
console.log("   les cases sous Ref :", await caseRef());
await toucher('[data-rp-donnee="unite"]', "tableau", "ref-montre-l-unite");
console.log("   montrant l’unité :", await caseRef());
await toucher('[data-rp-donnee="reference"]', "tableau", "ref-montre-la-reference");
await toucher("[data-rp-remettre]", "tableau", "ref-remis");
await toucher("[data-rp-ok]", "tableau", "ref-ferme");
// « Remise » retirée ; « Désignation » refusée, à la pastille comme au retrait.
await colonne("Remise", "feuille-remise");
await toucher("[data-rp-retirer]", "tableau", "remise-retiree");
console.log("   après :", await titres("lignes"));
await colonne("Désignation", "feuille-designation");
await toucher("[data-rp-retirer]", "tableau", "designation-refusee");
await toucher('[data-rp-donnee=""]', "tableau", "designation-rien-refuse");
console.log("   montre toujours :", await feuille());
// Un intitulé vidé revient.
await remplir("[data-rp-titre]", "");
await toucher("[data-rp-ok]", "tableau", "intitule-vide");
console.log("   après :", await titres("lignes"));
// Une colonne ajoutée, fermée en touchant à côté.
await toucher("[data-rp-ajouter]", "tableau", "colonne-ajoutee");
console.log("   la nouvelle :", await feuille());
await page.mouse.click(195, 120);
await page.waitForTimeout(250);
console.log("   à côté :", await feuille(), "|", await titres("lignes"));
await photo("colonne-ajoutee-fermee");
// Les mesures des trois parties, et les cases : REFERENCE touchée sur la page.
const mesure = (sel) => lire((s) => document.querySelector('[data-planche="tableau"] [data-rp-page] ' + s)?.style.cssText, sel);
for (const [partie, sel, dx] of [["lignes", ".rp-p-lignes col", -30], ["cases", ".rp-p-cases col", 40], ["totaux", ".rp-p-totaux col", 30]]) {
  await toucher(`[data-rp-choisir="${partie}"]`, "tableau", `partie-${partie}`);
  console.log(`   choisie sur la page : ${await lire(() => document.querySelector('[data-planche="tableau"] [data-rp-page] .rp-choisie')?.dataset.rpGrille)}`);
  const avant = await mesure(sel);
  await tirer('.rp-trait[data-rp-trait="0"]', dx, 0);
  console.log(`   ${partie}, première colonne : ${avant} → ${await mesure(sel)}`);
  await photo(`trait-${partie}`);
  const rang = `.rp-p-${partie} tr:nth-child(${partie === "lignes" ? 3 : 2})`;
  const hAvant = await mesure(rang);
  await tirer(".rp-hauteur", 0, 26);
  console.log(`   ${partie}, hauteur : ${hAvant} → ${await mesure(rang)}`);
  await photo(`hauteur-${partie}`);
}
await page.locator(`${T} [data-rp-page] .rp-p-cases th`).nth(2).click();
await page.waitForTimeout(250);
console.log("   REFERENCE touchée sur la page :", await feuille());
await toucher('[data-rp-donnee="titre"]', "tableau", "reference-montre-le-titre");
await toucher("[data-rp-remettre]", "tableau", "reference-remise-objet");
await toucher("[data-rp-ok]", "tableau", "reference-fermee");
console.log("   les cases :", await titres("cases"), "|", await lire(() => [...document.querySelectorAll('[data-planche="tableau"] [data-rp-page] .rp-p-cases td')].map((t) => t.textContent).join(" | ")));
// La case TVA par taux : lue, réécrite, retirée, remise.
await toucher('[data-rp-choisir="tva"]', "tableau", "partie-tva");
console.log("   lu, la TVA :", await titres("tva"), "|", await lire(() => [...document.querySelectorAll('[data-planche="tableau"] [data-rp-page] .rp-p-tva td')].map((t) => t.textContent).join(" | ")));
await colonne("Code", "feuille-code");
await toucher("[data-rp-retirer]", "tableau", "code-retire");
console.log("   après :", await titres("tva"));
await toucher("[data-rp-retirer-partie]", "tableau", "tva-retiree");
console.log("   case TVA sur la page :", await lire(() => !!document.querySelector('[data-planche="tableau"] [data-rp-page] .rp-p-tva')), "| le bouton :", await ici("[data-rp-retirer-partie]").textContent());
await photo("tva-retiree-entier", true);
await toucher("[data-rp-retirer-partie]", "tableau", "tva-remise");
console.log("   case TVA sur la page :", await lire(() => !!document.querySelector('[data-planche="tableau"] [data-rp-page] .rp-p-tva')));
const tvaRang = ".rp-p-tva tr:nth-child(2)";
const tvaH = await mesure(tvaRang);
await tirer(".rp-hauteur", 0, 26);
console.log(`   tva, hauteur : ${tvaH} → ${await mesure(tvaRang)}`);
await toucher('[data-rp-choisir="totaux"]', "tableau", "totaux-de-nouveau");
await colonne("Acompte", "feuille-acompte");
await toucher("[data-rp-ok]", "tableau", "acompte-ferme");
// Choisir du doigt sur la page : les lignes.
await page.locator(`${T} [data-rp-page] [data-rp-grille="lignes"]`).click({ position: { x: 20, y: 60 } });
console.log("   touchée sur la page :", await lire(() => document.querySelector('[data-planche="tableau"] [data-rp-choisir][aria-pressed="true"]').dataset.rpChoisir), "| feuille :", await feuille());
await photo("choisie-du-doigt");

// PLACER SUR LA FORME TABLEAU, puis ce que reçoit son client.
await toucher('button[data-va="placer-tableau"]', "placer-tableau", "placer-tableau");
await tirer('[data-atlas="placer-page"] [data-atlas="placer-logo"]', -200, 0);
await tirer(".rp-poignee", -30, 0);
await toucher('[data-rp-ligne="0"] [data-atlas="bascule-placer-texte"]', "placer-tableau", "tableau-phrase-retiree");
await toucher('[data-atlas="bascule-placer-fond"]', "placer-tableau", "tableau-filigrane");
await toucher('button:has-text("Valider le devis")', "devis-b", "devis-b");
const finale = await lire(() => {
  const p = document.querySelector("[data-rp-page-finale]");
  const logos = [...p.querySelectorAll("img")];
  return { logo: logos.at(-1)?.style.left + ", " + logos.at(-1)?.style.width, tva: !!p.querySelector(".rp-p-tva"), filigrane: logos.length === 2, phrase: !!p.querySelector(".rp-p-phrase"), cadreDOr: !!p.querySelector(".rp-choisie"), lignes: [...p.querySelectorAll(".rp-p-lignes th")].map((t) => t.textContent).join(" | "), largeurs: [...p.querySelectorAll(".rp-p-lignes col")].map((c) => parseInt(c.style.width)).join(" ") };
});
console.log("   la page finale :", JSON.stringify(finale));
await photo("devis-b-entier", true);
await toucher('button[data-va="aujourdhui"]', "aujourdhui", "revenir-forme-cause");
await page.locator('.planche-etapes button[data-va="tableau"]').click();
await toucher('button.rp-lien[data-va="placer-cases"]', "placer-cases", "garder-la-forme-cause");

// L'AUTRE DEVIS : pas de tableau en cases ; ses deux phrases.
await page.locator('.planche-etapes button[data-va="donne-autre"]').click();
await photo("autre-devis", true);
await toucher('button[data-va="aujourdhui-autre"]', "aujourdhui-autre", "l-appli-autre");
await toucher('[data-atlas="photo-devis"]', "lu-autre", "lu-autre");
console.log("   lu :", await lire(() => [...document.querySelectorAll('[data-planche="lu-autre"] .rp-cadre b')].map((b) => b.textContent).join(", ")), "| choix proposés :", await page.locator('[data-planche="lu-autre"] .rp-carte').count());
await toucher('button[data-va="placer-autre"]', "placer-autre", "forme-cause-autre");
console.log("   ses lignes :", await lire(() => [...document.querySelectorAll('[data-planche="placer-autre"] .rp-mot')].map((n) => n.textContent).join(" | ")));
await toucher('[data-rp-ligne="1"] .rp-mot', "placer-autre", "seconde-choisie");
console.log("   les outils :", await lire(() => { const o = document.querySelector('[data-planche="placer-autre"] .tx-outils'); return `${o.querySelector(".tx-nom-police").textContent} ${o.querySelector(".tx-nombre").textContent}, gras ${o.querySelector('[data-atlas="placer-texte-gras"]').getAttribute("aria-pressed")}, centré ${o.querySelector('[data-atlas="placer-texte-centre"]').getAttribute("aria-pressed")}`; }));
await toucher('[data-rp-ligne="1"] [data-atlas="bascule-placer-texte"]', "placer-autre", "seconde-retiree");
await toucher('button:has-text("Valider le devis")', "devis-autre", "devis-autre");
console.log("   reçu par le client :", await lire(() => [...document.querySelectorAll('[data-planche="devis-autre"] .rp-phrase')].filter((n) => n.style.display !== "none").map((n) => n.textContent).join(" | ")));
await photo("devis-autre-entier", true);

const muets = await page.evaluate(() =>
  [...document.querySelectorAll("[data-planche] a, [data-planche] button")].filter(
    (e) => !e.dataset.va && !e.dataset.dit && !e.closest("[data-rp-editeur], [data-rp-ligne], .rp-ajout-rangee") && !e.matches('[data-atlas^="bascule-placer"], [data-atlas^="placer-choisir"]') && e.getAttribute("role") !== "tab" && !(e.getAttribute("aria-label") || e.textContent || "").trim()
  ).length
);
console.log("gestes :", n, "| sans mot ni réponse :", muets, "| erreurs :", erreurs.length ? erreurs : "aucune");
await nav.close();
