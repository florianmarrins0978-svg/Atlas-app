// Les photos du document « Questions pour mon comptable » : les états des
// planches, à la largeur d'un téléphone, en double densité.
const { chromium } = require("/home/user/Atlas-app/node_modules/playwright");
const DOSSIER = "/home/user/Atlas-app/appli/soignee/questions-au-comptable";
const P = (n) => "file:///home/user/Atlas-app/appli/soignee/" + n;
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--lang=fr-FR"] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "fr-FR" });
  const p = await ctx.newPage();
  const sansTete = async () => p.addStyleTag({ content: ".planche-tete, .planche-dit { display: none !important; } [data-planche] .fixed.inset-0.z-40 { top: 0 !important; }" });
  // Le champ de date natif s'écrit à l'américaine dans ce navigateur sans
  // langue ; sur son téléphone, il lit 29/11/2026. La photo montre ce qu'il voit.
  const datesFr = () => p.evaluate(() => document.querySelectorAll('input[type="date"]').forEach((i) => {
    const [a, m, j] = i.value.split("-");
    const t = document.createElement("span");
    t.textContent = `${j}/${m}/${a}`;
    t.className = i.className;
    t.style.cssText = i.style.cssText + ";display:block;text-align:left";
    i.replaceWith(t);
  }));
  const photo = async (nom, clip) => { await datesFr(); await p.waitForTimeout(350); await p.screenshot({ path: `${DOSSIER}/${nom}.png`, clip, fullPage: true }); console.log(nom); };
  const aller = async (va) => { await p.evaluate((v) => document.querySelector(`.planche-tete [data-va="${v}"]`).click(), va); await p.waitForTimeout(300); };

  // 1 à 3 : l'autoliquidation.
  await p.goto(P("autoliquidation.html")); await sansTete();
  await p.evaluate(() => { const f = document.querySelector('[data-planche="facture"] .atlas-feuille'); f.scrollTop = 260; });
  await photo("1-autoliquidation-facture", { x: 0, y: 0, width: 390, height: 700 });
  await aller("ma-tva"); await sansTete(); await p.evaluate(() => window.scrollTo(0, 0));
  await photo("2-autoliquidation-ma-tva", { x: 0, y: 140, width: 390, height: 380 });
  await aller("franchise"); await p.evaluate(() => document.querySelector('[data-planche="franchise"] [data-atlas="ajouter-aux-achats"]').click()); await p.waitForTimeout(300); await sansTete(); await p.evaluate(() => window.scrollTo(0, 0));
  await photo("3-autoliquidation-franchise", { x: 0, y: 140, width: 390, height: 380 });

  // 4 et 5 : le FEC, deux cas (écritures proposées).
  await p.goto(P("fec-deux-cas.html"));
  await p.evaluate(() => { document.querySelector(".pl-tete").style.display = "none"; });
  const ecritures = async (nom) => { const e = await p.locator("#ecritures").boundingBox(); await photo(nom, { x: 0, y: e.y - 70, width: 390, height: e.height + 80 }); };
  await p.evaluate(() => window.scrollTo(0, 0));
  await ecritures("4-fec-autoliquidation");
  await p.click('[data-cas="especes"]'); await p.waitForTimeout(250);
  await ecritures("5-fec-especes-deposees");
  await p.click('[data-argent="garde"]'); await p.waitForTimeout(250);
  await ecritures("6-fec-especes-gardees");

  // 7 : plus de 1 000 € en espèces.
  await p.goto(P("especes-plafond.html")); await sansTete();
  await aller("especes"); await sansTete();
  await photo("7-especes-plafond", { x: 0, y: 160, width: 390, height: 640 });

  // 8 et 9 : rien ne s'efface, Mes données et l'attestation.
  await p.goto(P("journal-des-paiements.html")); await sansTete();
  await aller("donnees"); await sansTete(); await p.evaluate(() => window.scrollTo(0, 260));
  await photo("8-mes-donnees-paiements", { x: 0, y: 0, width: 390, height: 600 });
  await aller("attestation"); await sansTete(); await p.evaluate(() => window.scrollTo(0, 0));
  await photo("9-attestation", { x: 0, y: 0, width: 390, height: 590 });
  await b.close();
})();
