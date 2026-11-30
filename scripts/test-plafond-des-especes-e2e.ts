import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { ADRESSE } from "./_adresse";

// PLUS DE 1 000 € EN ESPÈCES, PAR LE GESTE DU PATRON — sa planche du
// 29 novembre 2026 (`appli/soignee/especes-plafond.html`), validée le soir même.
//
// Joué par les portes qu'il emprunte (`CLAUDE.md` §5 quater) : « Il vous a
// payé », puis la carte de Ma TVA. La règle se tient dans
// `test-plafond-des-especes.ts` ; ici, que l'avertissement vienne et parte
// avec le moyen et le montant, et qu'il n'empêche jamais de noter.

const BASE = ADRESSE;
let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Une facture partie de 1 440 € TTC au nom de ce chantier, sur le compte de démonstration. */
async function facturePartie(nom: string): Promise<string> {
  const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
  if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const [m] = await db.select({ e: membresEntreprise.entrepriseId }).from(membresEntreprise).where(eq(membresEntreprise.utilisateurId, demo.id)).limit(1);
  const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
  const client = await clientsRepo.creerClient(ctx, { nom: `Client ${nom}`, telephone: "06 79 98 45 14" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom, clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie de thuyas", "456.00", { quantite: "38", prixUnitaire: "12.00", unite: "ml" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Évacuation des déchets verts", "744.00");
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  await emettreFacture(ctx, (await terminerChantier(ctx, chantier.id)).id);
  return chantier.id;
}

async function seConnecter(page: Page) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
}

const avertissement = (page: Page) => page.locator('[data-atlas="plafond-especes"]');

async function main() {
  const nom = `Plafond ${Date.now()}`;
  const chantier = await facturePartie(nom);
  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await seConnecter(page);

  await cas("« Il vous a payé » : l'avertissement vient avec les espèces au-delà de 1 000 €, et part avec un autre moyen ou un petit montant", async () => {
    await page.goto(`${BASE}/chantiers/${chantier}/facture/paiement`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="paiement-montant"]');
    assert.equal(await avertissement(page).count(), 0, "l'avertissement est là sur un chèque");
    await page.click('[data-atlas="paiement-moyen-especes"]');
    await avertissement(page).waitFor({ timeout: 5_000 });
    assert.match(await avertissement(page).innerText(), /Plus de 1\s000\s€ en espèces/);
    await page.fill('[data-atlas="paiement-montant"]', "900,00");
    assert.equal(await avertissement(page).count(), 0, "900 € en espèces ne dépassent pas");
    await page.click('[data-atlas="paiement-tout-le-reste"]');
    await avertissement(page).waitFor({ timeout: 5_000 });
    await page.click('[data-atlas="paiement-moyen-virement"]');
    assert.equal(await avertissement(page).count(), 0, "un virement ne dit rien");
    // Il n'empêche rien : le bouton reste là, armé.
    assert.equal(await page.locator('[data-atlas="paiement-noter"]').isDisabled(), false);
  });

  await cas("Ma TVA : avant « J'ai reçu le paiement » en espèces, puis dans la saisie d'une partie", async () => {
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    const carte = page.locator("li", { hasText: `Client ${nom}` }).filter({ has: page.locator('[data-atlas="noter-un-reglement"]') }).first();
    await carte.waitFor({ timeout: 15_000 });
    assert.equal(await carte.locator('[data-atlas="plafond-especes"]').count(), 0);
    await carte.locator('[data-atlas="moyen-du-reglement"]').selectOption("especes");
    await carte.locator('[data-atlas="plafond-especes"]').waitFor({ timeout: 5_000 });
    assert.equal(await carte.locator('[data-atlas="solder-la-facture"]').isDisabled(), false, "l'avertissement empêche de solder");
    await carte.locator('[data-atlas="noter-un-reglement"]').click();
    await carte.locator('input[aria-label="Montant reçu, en euros"]').fill("500,00");
    assert.equal(await carte.locator('[data-atlas="plafond-especes"]').count(), 0, "500 € en espèces ne dépassent pas");
    await carte.locator('input[aria-label="Montant reçu, en euros"]').fill("1 200,00");
    await carte.locator('[data-atlas="plafond-especes"]').waitFor({ timeout: 5_000 });
  });

  await navigateur.close();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Plus de 1 000 € en espèces — ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
