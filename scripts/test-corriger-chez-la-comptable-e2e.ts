import assert from "node:assert/strict";
import type { Page } from "playwright";
import { accesDeLEntreprise, inviterUnComptable } from "../src/server/repositories/acces-comptables";
import { ajouterMouvements } from "../src/server/repositories/banque";
import { poserMotif, relierTicket } from "../src/server/repositories/pour-mon-comptable";
import { emporterLeDossier } from "../src/server/dossier-comptable";
import { dossierDesTickets } from "../src/server/repositories/achats-tva";
import { enregistrerObjet } from "../src/server/storage";
import { ADRESSE } from "./_adresse";
import { arreter, j, DEUX, MAINTENANT } from "./_dossier-arrete";
import { dansUneEntrepriseDEssai } from "./_entreprise-d-essai";
import { photoDeTicket } from "./_photo-de-ticket";
import { entrer } from "./_session-de-la-comptable";
import { acheter, ligneBanque, ligneDe, type Ctx } from "./_simulation-du-dossier";
import { ECRAN_DU_PATRON, lancerNavigateur } from "./e2e-browser";

/**
 * SA COMPTABLE CORRIGE UNE LIGNE À L'ÉCRAN (`appli/soignee/la-comptable-
 * corrige.html`, son choix A du 23 décembre 2026) : un crayon où ça se change,
 * la photo au-dessus des cases, la ligne verte, et où la correction s'écrit.
 *
 * Ce que chaque correction écrit dans les trois fichiers :
 * `test-corriger-chez-la-comptable-db.ts`. Une entreprise à elle, effacée à la fin.
 */
let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

/** Un seul jour : le dossier n'a qu'un mois, et la liste montre tout. */
const JOUR = j(-20);

const VUES = process.env.VUES_DE_LA_SUITE;
let vue = 0;
/** Chaque écran d'une étape, à relire à l'œil : `VUES_DE_LA_SUITE=<dossier>`. */
const montrer = async (p: Page, nom: string) => void (VUES && (await p.screenshot({ path: `${VUES}/${String(++vue).padStart(2, "0")}-${nom}.png` })));

const a = (nom: string) => `[data-atlas="${nom}"]`;

async function derouler(ctx: Ctx, marque: number) {
  process.env.AUTH_TEST_UTILISATEUR_ID = ctx.utilisateurId;
  const photo = await enregistrerObjet(dossierDesTickets(ctx.entrepriseId), await photoDeTicket(), ".jpg", "image/jpeg");
  // Le serveur d'essai traverse la RLS : des noms à elle, et des comptes relatifs, jamais ceux d'une autre suite.
  const m = String(marque).slice(-4);
  const [GARAGE, LOYER, CB] = [`Garage ${m}`, `PRLV SCI ${m}`, `CB STATION ${m}`];
  const garage = await acheter({ fournisseur: GARAGE, date: JOUR, ttc: "148", tva: "24,67", moyen: "carte", photoCle: photo.storageKey });
  await acheter({ fournisseur: "Cedeo", date: JOUR, ttc: "60", tva: "10", moyen: "carte" });
  await ajouterMouvements(ctx, [ligneBanque("loyer", JOUR, "350.00", "sortie", LOYER), ligneBanque("cb", JOUR, "60.00", "sortie", CB)]);
  const [loyer, cb] = [await ligneDe(ctx, LOYER, ...DEUX), await ligneDe(ctx, CB, ...DEUX)];
  assert.ok((await poserMotif(ctx, loyer.id, "loyer")).ok);
  const plein = await acheter({ fournisseur: "Station du Val", date: JOUR, ttc: "60", tva: "10", moyen: "carte", nature: "carburant" });
  const relie = await relierTicket(ctx, cb.id, plein, "patron");
  assert.ok(relie.ok, JSON.stringify(relie));
  const dossier = await arreter(ctx, DEUX, MAINTENANT, true);

  const browser = await lancerNavigateur();
  try {
    const telephone = await browser.newContext({ ...ECRAN_DU_PATRON });
    const page = await telephone.newPage();
    const lien = `${ADRESSE}/comptable/${dossier.jeton}`;
    const rangee = (p: Page, nom: string) => p.locator(a("ligne-du-comptable"), { hasText: nom });
    const ouvrir = async (p: Page, nom: string) => {
      await rangee(p, nom).locator(a("ouvrir-justificatif")).click();
      await p.locator(a("carte-de-la-ligne")).waitFor();
    };

    let nb = 0;
    await test("la liste dit la catégorie et son numéro ; la carte porte un crayon où ça se change", async () => {
      await page.goto(lien, { waitUntil: "networkidle" });
      assert.equal(await rangee(page, GARAGE).locator(a("rangement-de-la-ligne")).innerText(), "Matériaux et plants, 601");
      nb = await page.locator(a("ligne-du-comptable")).count();
      assert.ok(nb >= 4, `${nb} ligne(s) : le compte ne se mesure pas`);
      await montrer(page, "liste");
      await ouvrir(page, GARAGE);
      const crayons = async () => page.locator(`${a("carte-de-la-ligne")} button`).evaluateAll((l) => l.map((b) => (b as HTMLElement).dataset.atlas));
      assert.deepEqual(await crayons(), ["corriger-fournisseur", "corriger-montant", "corriger-categorie", "corriger-compte"]);
      await montrer(page, "carte");
      await page.getByRole("button", { name: "Fermer", exact: true }).click();
      await ouvrir(page, LOYER);
      assert.deepEqual(await crayons(), ["corriger-categorie", "corriger-compte"], "le montant d'une ligne de banque ne se touche pas");
      await page.getByRole("button", { name: "Fermer", exact: true }).click();
      await ouvrir(page, CB);
      assert.deepEqual(await crayons(), ["corriger-montant", "corriger-categorie", "corriger-compte"], "seule sa TVA se corrige");
      await montrer(page, "carte-de-la-banque");
      await page.getByRole("button", { name: "Fermer", exact: true }).click();
    });

    await test("le montant se tape la photo sous les yeux, la TVA suit, un refus se dit ; la ligne passe au vert", async () => {
      await ouvrir(page, GARAGE);
      await page.locator(a("corriger-montant")).click();
      await page.locator(a("total-corrige")).waitFor();
      await page.locator(a("original")).waitFor();
      const [photoVue, cases] = [(await page.locator(a("original")).boundingBox())!, (await page.locator(a("saisie-du-montant")).boundingBox())!];
      assert.ok(photoVue.y < cases.y, "la photo n'est pas au-dessus des cases");
      assert.equal(await page.locator(a("carte-de-la-ligne")).count(), 0);
      assert.ok(!(await page.locator(a("onglets-de-la-piece")).isVisible()));
      await page.locator(a("total-corrige")).fill("48");
      assert.equal(await page.locator(a("tva-corrigee")).inputValue(), "8");
      await montrer(page, "montant");
      await page.locator(a("tva-corrigee")).fill("50");
      await page.locator(a("enregistrer-la-correction")).click();
      assert.match(await page.locator(a("saisie-du-montant")).innerText(), /La TVA ne dépasse pas le total\./);
      await page.locator(a("tva-corrigee")).fill("8");
      await page.locator(a("enregistrer-la-correction")).click();
      const correction = page.locator(a("correction-de-la-ligne"));
      await correction.waitFor();
      assert.match(await correction.innerText(), /Corrigée : 48,00\s€ au lieu de 148,00\s€, TVA 8,00\s€ au lieu de 24,67\s€\./);
      assert.equal(await page.locator(a("fichiers-refaits-sous-la-ligne")).innerText(), "Le PDF, l’Excel et le FEC sont refaits.");
      assert.equal(await page.locator(`aside ${a("accord")}`).innerText(), "Validée.");
      await montrer(page, "corrigee");
      await page.getByRole("button", { name: "Fermer", exact: true }).click();
      assert.match(await rangee(page, GARAGE).innerText(), /−48,00\s€/);
      assert.equal(await rangee(page, GARAGE).locator(a("rond-valider")).getAttribute("aria-pressed"), "true");
      assert.match(await page.locator(a("avancement")).innerText(), new RegExp(`^1 sur ${nb}`));
      assert.match(await page.locator(a("fichiers-refaits")).innerText(), /Les trois fichiers sont refaits/);
      await montrer(page, "liste-corrigee");
    });

    await test("sa catégorie, « Toujours pour Garage du Pont », puis son numéro et son intitulé", async () => {
      await ouvrir(page, GARAGE);
      await page.locator(a("corriger-categorie")).click();
      await page.locator(a("feuille-categories")).waitFor();
      await montrer(page, "categories");
      await page.locator(a("categorie-entretien")).click();
      await page.locator(a("toujours")).waitFor();
      await montrer(page, "toujours");
      assert.equal(await page.locator(a("toujours")).innerText(), `Toujours pour ${GARAGE}`);
      await page.locator(a("toujours")).click();
      await page.locator(a("correction-de-la-ligne"), { hasText: `Retenu pour ${GARAGE}.` }).waitFor();
      await page.locator(a("corriger-compte")).click();
      await page.locator(a("saisie-du-compte")).fill("61");
      assert.equal(await page.locator(a("enregistrer-le-compte")).isDisabled(), true);
      await page.locator(a("saisie-du-compte")).fill("6156");
      await page.locator(a("intitule-du-compte")).fill("Entretien du camion");
      await montrer(page, "compte");
      await page.locator(a("enregistrer-le-compte")).click();
      await page.locator(a("corriger-compte"), { hasText: "6156, Entretien du camion" }).waitFor();
      await page.locator(a("feuille-compte")).waitFor({ state: "detached" });
    });

    await test("« Remettre comme avant » rend la ligne, à revoir", async () => {
      await page.locator(a("remettre-comme-avant")).click();
      await page.locator(a("correction-de-la-ligne")).waitFor({ state: "detached" });
      await page.getByRole("button", { name: "Fermer", exact: true }).click();
      assert.match(await rangee(page, GARAGE).innerText(), /−148,00\s€/);
      assert.match(await page.locator(a("avancement")).innerText(), new RegExp(`^0 sur ${nb}`));
      assert.equal(await page.locator(a("fichiers-refaits")).count(), 0);
    });

    await test("dans son espace et sur un ordinateur, le dossier déjà emporté : la correction part au suivant, ou « Déjà fait »", async () => {
      const email = `corriger-${marque}@cabinet.test`;
      assert.ok((await inviterUnComptable(ctx, { email, nom: "Claire Essai" }, `${ADRESSE}/comptable/connexion`)).ok);
      const session = await entrer(email);
      const acces = (await accesDeLEntreprise(ctx)).personnes[0]!.id;
      assert.ok(await emporterLeDossier(ctx, dossier.id, "fec"));
      const bureau = await browser.newContext({ viewport: { width: 1280, height: 860 } });
      await bureau.addCookies([{ name: "cause-comptable", value: session, url: `${ADRESSE}/comptable` }]);
      const p = await bureau.newPage();
      await p.goto(`${ADRESSE}/comptable/clients/${acces}/${dossier.id}/verifier`, { waitUntil: "networkidle" });
      await ouvrir(p, GARAGE);
      await p.locator(a("corriger-montant")).click();
      await p.locator(a("total-corrige")).fill("48,00");
      await p.locator(a("enregistrer-la-correction")).click();
      await p.locator(a("ecrire-au-suivant")).waitFor();
      assert.equal(await p.locator(a("ecrire-au-suivant")).getAttribute("aria-pressed"), "true");
      assert.match(await p.locator(a("dossier-deja-telecharge")).innerText(), /Dossier déjà téléchargé/);
      await montrer(p, "ordinateur-au-suivant");
      await p.locator(a("deja-fait")).click();
      await p.locator(`${a("deja-fait")}[aria-pressed="true"]`).waitFor();
      assert.equal(await p.locator(a("dossier-deja-telecharge")).count(), 0);
      assert.ok((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, "la page déborde");
    });

    await test("un ticket retiré par le patron reste à lire, sans verdict", async () => {
      const { poserVerdictParJeton } = await import("../src/server/repositories/verification-comptable");
      const { supprimerAchatAction } = await import("../src/app/termines/tva/actions");
      assert.ok((await poserVerdictParJeton(dossier.jeton, garage, "rejete", "Pas à vous")).ok);
      assert.ok((await supprimerAchatAction(garage)).ok);
      await page.goto(lien, { waitUntil: "networkidle" });
      const retiree = page.locator(a("ligne-retiree"));
      assert.match(await retiree.innerText(), new RegExp(`${GARAGE}, payé par carte[^]*Retirée par Corriger E2E\\.`));
      assert.equal(await rangee(page, GARAGE).count(), 0);
      await retiree.locator(a("ecrire-au-suivant")).waitFor();
      await retiree.scrollIntoViewIfNeeded();
      await montrer(page, "retiree");
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, "la page déborde");
    });
  } finally {
    await browser.close();
  }
}

dansUneEntrepriseDEssai("Corriger E2E", derouler)
  .then(() => {
    console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
    if (failed) process.exitCode = 1;
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
