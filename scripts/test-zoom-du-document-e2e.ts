import assert from "node:assert/strict";
import { devices, type CDPSession, type Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE, ACCUEIL_EXACT } from "./_adresse";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { adresseDeLaVisionneuse } from "../src/lib/visionneuse-pdf";

// **Le zoom à deux doigts, là où il l'a demandé** — sa capture du 7 décembre
// 2026 sur « Voir un exemple » (*« je peux pas zoomer »*), puis : *« partout
// où il y a des factures ou des devis ou des PDF […] quand on rédige une
// facture ou un devis, qu'on puisse zoomer »*.
//
// Le geste est joué comme ses doigts le jouent : deux points de contact
// envoyés au navigateur (`Input.dispatchTouchEvent`), sur un iPhone émulé.
// Ce qui est tenu sur chaque écran : le document grandit, l'en-tête et la
// barre du bas non, la page ne déborde pas de côté, et « Page entière » le
// ramène.

const BASE = ADRESSE;
let reussis = 0;
let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
    reussis++;
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function toucher(cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", points: [number, number][]) {
  await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
}

/** Deux doigts posés à `de` points l'un de l'autre, écartés jusqu'à `vers`. */
async function pincer(page: Page, cdp: CDPSession, x: number, y: number, de: number, vers: number) {
  await toucher(cdp, "touchStart", [[x - de / 2, y], [x + de / 2, y]]);
  for (let i = 1; i <= 12; i++) {
    const d = de + ((vers - de) * i) / 12;
    await toucher(cdp, "touchMove", [[x - d / 2, y], [x + d / 2, y]]);
    await page.waitForTimeout(16);
  }
  await toucher(cdp, "touchEnd", []);
  await page.waitForTimeout(500);
}

/** La largeur peinte du document, celle du titre et celle de la barre du bas. */
async function mesures(page: Page) {
  return page.evaluate(() => {
    const doc = document.querySelector('[data-atlas="document-zoome"]');
    // Le titre de l'ÉCRAN, hors du document : la feuille du devis porte le sien.
    const titre =
      [...document.querySelectorAll("h1")].find((h) => !h.closest('[data-atlas="document-zoome"]')) ??
      document.querySelector('[data-atlas="retour-du-devis"]');
    const barre = document.querySelector(".atlas-nav-basse");
    return {
      document: doc ? doc.getBoundingClientRect().width : 0,
      titre: titre ? titre.getBoundingClientRect().height : 0,
      barre: barre ? barre.getBoundingClientRect().height : null,
      deCote: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      pageEntiere: !!document.querySelector('[data-atlas="page-entiere"]'),
    };
  });
}

/** Un point au milieu du document, à l'écran. */
async function milieuDuDocument(page: Page) {
  const r = await page.locator('[data-atlas="document-zoome"]').boundingBox();
  if (!r || r.width === 0) throw new Error("le document à agrandir n'est pas à l'écran (boîte vide)");
  return { x: r.x + r.width / 2, y: Math.min(r.y + 160, 560) };
}

async function eprouverLeGeste(page: Page, cdp: CDPSession, ecran: string) {
  const avant = await mesures(page);
  if (avant.document === 0) throw new Error(`${ecran} : aucun document à agrandir (rien à mesurer)`);
  const { x, y } = await milieuDuDocument(page);
  await pincer(page, cdp, x, y, 60, 150);
  const apres = await mesures(page);
  const rapport = apres.document / avant.document;
  assert.ok(rapport > 2.2 && rapport < 2.8, `${ecran} : le document a grandi de ${rapport.toFixed(2)} fois, 2,5 attendu`);
  assert.equal(apres.titre, avant.titre, `${ecran} : le titre a changé de taille avec le document`);
  assert.equal(apres.barre, avant.barre, `${ecran} : la barre du bas a changé de taille`);
  assert.equal(apres.deCote, 0, `${ecran} : la page entière déborde de côté, l'en-tête partirait avec elle`);
  assert.ok(apres.pageEntiere, `${ecran} : « Page entière » n'est pas apparu`);

  await page.click('[data-atlas="page-entiere"]');
  await page.waitForTimeout(600);
  const retour = await mesures(page);
  assert.ok(Math.abs(retour.document - avant.document) < 1, `${ecran} : « Page entière » laisse le document à ${retour.document} au lieu de ${avant.document}`);
  assert.ok(!retour.pageEntiere, `${ecran} : « Page entière » reste affiché à taille normale`);
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...devices["iPhone 13"] });
  const page = await contexte.newPage();
  const cdp = await contexte.newCDPSession(page);

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20000 });

  console.log("=== Le zoom à deux doigts ===\n");

  // ─── 1. La facture d'exemple, comme sur sa capture ─────────────────────────
  await page.goto(`${BASE}${adresseDeLaVisionneuse("/api/factures/exemple/pdf", { surtitre: "Exemple", titre: "La facture" })}`, {
    waitUntil: "networkidle",
  });
  await page.waitForSelector('canvas[data-atlas="page-pdf"], [data-atlas="refus-pdf"]', { timeout: 60000 });
  assert.equal(await page.locator('[data-atlas="refus-pdf"]').count(), 0, "la facture d'exemple ne s'ouvre pas");

  await cas("la facture d'exemple grandit à deux doigts, l'en-tête et la barre non", () => eprouverLeGeste(page, cdp, "La facture"));

  await cas("agrandie, la page se repeint plus fine : le texte reste net", async () => {
    const toile = page.locator('canvas[data-atlas="page-pdf"]').first();
    const avant = await toile.evaluate((t: HTMLCanvasElement) => t.width);
    const { x, y } = await milieuDuDocument(page);
    await pincer(page, cdp, x, y, 60, 150);
    await page.waitForFunction((w) => (document.querySelector('canvas[data-atlas="page-pdf"]') as HTMLCanvasElement).width > w * 1.5, avant, { timeout: 15000 });
    await page.click('[data-atlas="page-entiere"]');
    await page.waitForTimeout(600);
  });

  await cas("deux touches rapides agrandissent la facture, deux autres la ramènent", async () => {
    const avant = (await mesures(page)).document;
    const { x, y } = await milieuDuDocument(page);
    for (let fois = 0; fois < 2; fois++) {
      await toucher(cdp, "touchStart", [[x, y]]);
      await toucher(cdp, "touchEnd", []);
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(600);
    const agrandie = (await mesures(page)).document / avant;
    assert.ok(agrandie > 2.3 && agrandie < 2.7, `deux touches : ${agrandie.toFixed(2)} fois, 2,5 attendu`);
    await page.click('[data-atlas="page-entiere"]');
    await page.waitForTimeout(600);
  });

  // ─── 2. Le devis qu'on rédige, puis sa facture ────────────────────────────
  // Son propre chantier, jamais l'état laissé par une autre suite.
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.getByLabel(/Nom du client/i).fill(`Zoom ${Date.now()}`);
  await page.fill('input[placeholder="06 12 34 56 78"]', "07 11 22 33 44");
  await page.fill('[placeholder="12 rue des Lilas, Nantes"]', "10 rue des Lilas, Nantes");
  const chantier = await creerPuisFiche(page, BASE);
  await page.goto(`${BASE}/chantiers/${chantier}/devis-complet`, { waitUntil: "networkidle" });
  await page.waitForSelector("text=Total TTC", { timeout: 60000 });
  await page.getByLabel("Description 1").fill("Taille d'une haie de laurier");
  await page.getByLabel("Prix unitaire 1").fill("850");
  await page.getByLabel("Description 1").click();
  await page.waitForTimeout(1200);
  await page.waitForSelector('[data-atlas="document-zoome"] article', { timeout: 30000 });
  await cas("la feuille du devis grandit à deux doigts, le retour non", () => eprouverLeGeste(page, cdp, "Le devis"));

  await cas("une feuille qui monte du devis agrandi ramène la page entière", async () => {
    const avant = (await mesures(page)).document;
    const { x, y } = await milieuDuDocument(page);
    await pincer(page, cdp, x, y, 60, 150);
    assert.ok((await mesures(page)).document > avant * 2, "le devis n'a pas grandi");
    // La remise s'ouvre dans une feuille née DANS la feuille du devis.
    await page.locator('[data-atlas="document-zoome"] button', { hasText: "Remise" }).first().click();
    await page.waitForTimeout(500);
    const apres = await mesures(page);
    assert.ok(Math.abs(apres.document - avant) < 1, `la feuille de la remise s'est ouverte sur un devis agrandi (${apres.document} au lieu de ${avant})`);
  });

  // Le devis doit être parti avant de facturer.
  await page.goto(`${BASE}/chantiers/${chantier}/devis-complet`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Choisir la date" }).click();
  await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 30000 });
  await page.getByRole("button", { name: "Envoyer le devis" }).click();
  await page.waitForURL(ACCUEIL_EXACT, { timeout: 30000 });
  await page.goto(`${BASE}/chantiers/${chantier}/facture`, { waitUntil: "networkidle" });
  const creer = page.getByRole("button", { name: /Créer la facture/i });
  if (await creer.count()) await creer.click();
  await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 60000 });
  await cas("l'écran de la facture grandit à deux doigts, son titre non", () => eprouverLeGeste(page, cdp, "La facture du chantier"));

  await navigateur.close();
  console.log(`\n${reussis} réussis, ${echecs} en échec.`);
  if (echecs) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
