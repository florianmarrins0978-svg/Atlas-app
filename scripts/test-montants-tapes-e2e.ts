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

// UN MONTANT TAPÉ, PAR LE DOIGT DU PATRON, SUR LES TROIS ÉCRANS QUI L'ÉCRIVENT
// (vague 2 des doublons, 17 décembre 2026, `docs/lot-vague-2-argent.md`).
//
// Sa demande, devant des suites sans base et un contrôle des types : *« je veux
// que tu fasses de réels tests »*. Les règles se tiennent sans navigateur
// (`test-chiffre-saisi.ts`, `test-achat-tva.ts`, `test-paiements-facture-db.ts`) ;
// ici, le chemin qu'il emprunte (`CLAUDE.md` §5 quater) : il tape dans la case,
// et l'on lit ce que la BASE a gardé, ou ce que l'écran calcule.
//
// Ce qui était faux avant la vague, et que chaque cas refait :
//   le devis   « 1 234,56 » dans un prix de ligne s'écrivait 0 ; tapé dans la
//              ligne ouverte d'un devis vide, il ne s'écrivait pas du tout ;
//   le paiement « 1,005 » s'écrivait 1,00 € ; « 1e3 » s'écrivait 1 000 € ;
//   le ticket  « 12/03 » valait 1 203 €, et sa TVA de 200,50 € s'ajoutait.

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

async function contexteDemo() {
  const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
  if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const [m] = await db.select({ e: membresEntreprise.entrepriseId }).from(membresEntreprise).where(eq(membresEntreprise.utilisateurId, demo.id)).limit(1);
  return { utilisateurId: demo.id, entrepriseId: m!.e };
}

async function seConnecter(page: Page) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
}

/** Relit la base jusqu'à ce qu'elle rende une valeur, dix secondes au plus. */
async function relire<T>(lire: () => Promise<T | undefined>, attendu: (v: T | undefined) => boolean, page: Page): Promise<T | undefined> {
  let v = await lire();
  for (let essai = 0; essai < 40 && !attendu(v); essai++) {
    await page.waitForTimeout(250);
    v = await lire();
  }
  return v;
}

async function main() {
  const marque = `Montants ${Date.now()}`;
  const ctx = await contexteDemo();
  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await seConnecter(page);

  await cas("le devis : « 1 234,56 » tapé dans un prix de ligne s'écrit 1 234,56 €, jamais 0", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} devis` });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} devis`, clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie de thuyas", "200.00", { quantite: "2", prixUnitaire: "100.00", unite: "ml" });
    await page.goto(`${BASE}/chantiers/${chantier.id}/devis-complet`, { waitUntil: "networkidle" });
    const prix = page.getByLabel("Prix unitaire 1", { exact: true });
    await prix.waitFor({ state: "visible", timeout: 20_000 });
    await prix.fill("1 234,56");
    await prix.press("Tab");
    const ligne = await relire(
      async () =>
        (await pool.query<{ pu: string; montant: string }>(
          `SELECT prix_unitaire::text AS pu, montant::text AS montant FROM lignes_prix WHERE chantier_id = $1`,
          [chantier.id]
        )).rows[0],
      (l) => l?.pu !== "100.00",
      page
    );
    assert.deepEqual(ligne, { pu: "1234.56", montant: "2469.12" }, `la base a gardé ${JSON.stringify(ligne)}`);
  });

  await cas("le devis vide : « 1 234,56 » tapé dans la ligne ouverte d'avance, avant la description, fait naître la ligne", async () => {
    // Trouvé par la relecture de la vague 2 : la question « y a-t-il quelque
    // chose à écrire ? » lisait le prix par `Number()`, qui ne lit pas
    // « 1 234,56 ». La ligne ne naissait pas, et le prix tapé se perdait.
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} ligne ouverte` });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} ligne ouverte`, clientId: client.id });
    await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
    await page.goto(`${BASE}/chantiers/${chantier.id}/devis-complet`, { waitUntil: "networkidle" });
    const prix = page.getByLabel("Prix unitaire 1", { exact: true });
    await prix.waitFor({ state: "visible", timeout: 20_000 });
    assert.equal((await page.getByLabel("Description 1", { exact: true }).innerText()).trim(), "", "la ligne ouverte n'est pas vide");
    await prix.fill("1 234,56");
    await prix.press("Tab");
    const ligne = await relire(
      async () =>
        (await pool.query<{ pu: string; montant: string }>(
          `SELECT prix_unitaire::text AS pu, montant::text AS montant FROM lignes_prix WHERE chantier_id = $1`,
          [chantier.id]
        )).rows[0],
      // La ligne naît, puis son prix s'écrit : la naissance seule ne prouve rien.
      (l) => l !== undefined && l.pu !== "0.00",
      page
    );
    assert.deepEqual(ligne, { pu: "1234.56", montant: "1234.56" }, `la base a gardé ${JSON.stringify(ligne)}`);
  });

  await cas("la main d'œuvre : « 12/03 » tapé en prix du jour ne vaut rien, la ligne reste à chiffrer", async () => {
    // Trouvé par la revue des oublis de la vague 2 : le prix du jour se lisait
    // en retirant tout ce qui n'est pas chiffre, « 12/03 » valait 1 203 € le
    // jour, « 1e3 » 13 €.
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} main d'œuvre` });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} main d'œuvre`, clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie de thuyas", "200.00", { quantite: "2", prixUnitaire: "100.00", unite: "ml" });
    await page.goto(`${BASE}/chantiers/${chantier.id}/devis-complet`, { waitUntil: "networkidle" });
    await page.click('[data-atlas="poser-main-doeuvre"]');
    await page.locator('[data-atlas="feuille-mo"]').waitFor({ timeout: 10_000 });
    const total = page.locator('[data-atlas="mo-total"]');
    await page.fill('[data-atlas="mo-tarif"]', "450");
    assert.notEqual((await total.innerText()).trim(), "à chiffrer", "« 450 » n'a pas été lu");
    for (const illisible of ["12/03", "1e3"]) {
      await page.fill('[data-atlas="mo-tarif"]', illisible);
      assert.equal((await total.innerText()).trim(), "à chiffrer", `« ${illisible} » a été lu comme un prix : ${await total.innerText()}`);
    }
  });

  // Une facture partie de 1 440 € TTC, comme celle du plafond des espèces.
  const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} paiement` });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} paiement`, clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie de thuyas", "456.00", { quantite: "38", prixUnitaire: "12.00", unite: "ml" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Évacuation des déchets verts", "744.00");
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  await emettreFacture(ctx, (await terminerChantier(ctx, chantier.id)).id);
  const paiements = async () =>
    (await pool.query<{ montant: string }>(
      `SELECT p.montant::text AS montant FROM paiements_facture p JOIN factures f ON f.id = p.facture_id
        WHERE f.chantier_id = $1 ORDER BY p.created_at`,
      [chantier.id]
    )).rows.map((r) => r.montant);

  const ouvrirLePaiement = async () => {
    await page.goto(`${BASE}/chantiers/${chantier.id}/facture/paiement`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="paiement-montant"]');
    await page.click('[data-atlas="paiement-moyen-virement"]');
  };

  await cas("le paiement : « 1e3 » est refusé à l'écran, et rien ne s'écrit", async () => {
    await ouvrirLePaiement();
    await page.fill('[data-atlas="paiement-montant"]', "1e3");
    await page.click('[data-atlas="paiement-noter"]');
    const refus = page.locator('[data-atlas="paiement-saisie"] [role="alert"]');
    await refus.waitFor({ timeout: 10_000 });
    // La phrase d'un montant illisible, depuis le 18 décembre 2026 : celle
    // d'une case vide (« nombre positif ») ne disait pas ce qui était faux.
    assert.strictEqual((await refus.innerText()).trim(), "« 1e3 » n'est pas un montant.");
    assert.deepEqual(await paiements(), [], "un paiement s'est écrit");
  });

  await cas("le paiement : « 1,005 » s'écrit 1,01 €, le centime que le refus a lu", async () => {
    await ouvrirLePaiement();
    await page.fill('[data-atlas="paiement-montant"]', "1,005");
    await page.click('[data-atlas="paiement-noter"]');
    await page.waitForURL(/\/termines/, { timeout: 20_000 });
    const ecrits = await relire(paiements, (p) => (p?.length ?? 0) > 0, page);
    assert.deepEqual(ecrits, ["1.01"]);
  });

  await cas("le ticket : « 12/03 » ne vaut rien, « 1 234,56 » vaut 1 234,56 € et 205,76 € de TVA", async () => {
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Écrire à la main" }).click();
    await page.locator('[data-atlas="bascule-autoliquidation"]').waitFor({ timeout: 15_000 });
    await page.fill('input[placeholder="Station, magasin…"]', `${marque} ticket`);
    await page.click('[data-nature="autre"]');
    const total = page.getByLabel("Total payé");
    const taux = page.getByLabel("Taux", { exact: true });
    const tva = page.getByLabel("TVA du ticket");
    const ajouter = page.locator('[data-atlas="ajouter-aux-achats"]');
    await page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..").locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await taux.fill("20");
    await total.fill("12/03");
    assert.equal(await tva.inputValue(), "", "une TVA est calculée sur « 12/03 »");
    assert.equal(await ajouter.isDisabled(), true, "« 12/03 » peut s'ajouter aux achats");
    await total.fill("1 234,56");
    assert.equal(await tva.inputValue(), "205,76");
    assert.equal(await ajouter.isDisabled(), false, "« 1 234,56 » ne s'ajoute pas aux achats");
  });

  await navigateur.close();
  await pool.query(`DELETE FROM achats_tva WHERE fournisseur LIKE $1`, [`${marque}%`]);
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Un montant tapé, sur les trois écrans qui l'écrivent : ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
