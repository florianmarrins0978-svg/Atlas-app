import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import type { Locator, Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, majMainDoeuvreDeFacture, terminerChantier } from "../src/server/repositories/factures";
import { creerTarif } from "../src/server/repositories/tarifs";
import { poserReglementRecu } from "../src/server/repositories/paiements-facture";
import { oublierLeChoixDeMainOeuvre } from "./_main-oeuvre-e2e";
import { ADRESSE } from "./_adresse";
import { photoDeTicket } from "./_photo-de-ticket";

// « -50 » TAPÉ PAR LE DOIGT DU PATRON, SUR CHAQUE ÉCRAN QUI L'ACCEPTAIT.
//
// **Sa demande du 17 décembre 2026 :** *« Corrige ça : Huit autres écrans
// acceptent encore un prix négatif. Le pire : un achat de TVA s'enregistre à
// -50 €. »* Le serveur refuse (`test-prix-negatif-partout-db.ts`) ; ici, le
// chemin qu'il emprunte (`CLAUDE.md` §5 quater) : il tape « -50 » dans la
// case, et l'on lit ce que l'écran montre et ce que la BASE a gardé.
//
// Ce que chaque écran faisait avant :
//   l'achat          le bouton s'allumait, l'achat s'écrivait à -50 € ;
//   la main d'œuvre  de la facture, « -50 » effaçait le montant enregistré ;
//   la grille        « -50 » effaçait le prix posé, sans un mot ;
//   Mes tarifs       la case gardait « -50 », la base refusait sans phrase ;
//   le contrat       tant que « -50 » restait, plus rien ne s'enregistrait ;
//   le paiement      en attente, le bouton grisait sans dire pourquoi ;
//   la répartition   de la main d'œuvre dictée, « -50 » devenait 50 €.
//   la feuille       de main d'œuvre, « -50 » au jour par homme partait « à
//                    chiffrer », sans un mot (revue des oublis).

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

/** Relit la base jusqu'à ce qu'elle rende la valeur attendue, dix secondes au plus. */
async function relire<T>(lire: () => Promise<T>, attendu: (v: T) => boolean, page: Page): Promise<T> {
  let v = await lire();
  for (let essai = 0; essai < 40 && !attendu(v); essai++) {
    await page.waitForTimeout(250);
    v = await lire();
  }
  return v;
}

/** La phrase du refus, visible à l'écran, dix secondes au plus. */
async function phraseVue(page: Page, phrase: string) {
  await page.getByText(phrase, { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
}

/**
 * L'APPUI SUR LE BOUTON, la case encore ouverte sur « -50 » : le geste qui la
 * quitte. **Trouvé le 18 décembre 2026, par une sonde** : la case quittée
 * reprenait sa valeur, le bouton se rallumait dans le même geste, et l'appui
 * enregistrait la valeur d'avant (120 € de règlement, 280 € de main d'œuvre).
 * Le doigt, pas la souris : sur un téléphone, l'appui suit la sortie de la
 * case dans la même tâche du navigateur.
 */
async function toucher(doigt: Page, bouton: Locator) {
  await bouton.scrollIntoViewIfNeeded();
  const b = await bouton.boundingBox();
  if (!b || b.width === 0) throw new Error("le bouton n'est pas à l'écran : le cas ne mesure rien");
  await doigt.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}

/** Un nombre de lignes en base qui ne doit PAS bouger : on lui laisse le temps de mentir. */
async function resteA<T>(lire: () => Promise<T>, attendu: T, page: Page, message: string) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  assert.equal(await lire(), attendu, message);
}

/** Une facture émise de 600 € HT au nom de la marque du passage. */
async function factureEmiseDe(ctx: { utilisateurId: string; entrepriseId: string }, nom: string) {
  const client = await clientsRepo.creerClient(ctx, { nom: `Client ${nom}` });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom, clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "600.00");
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  const brouillon = await terminerChantier(ctx, chantier.id);
  return { chantierId: chantier.id, brouillon, emise: () => emettreFacture(ctx, brouillon.id) };
}

async function main() {
  const marque = `Négatif ${Date.now()}`;
  const ctx = await contexteDemo();
  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await seConnecter(page);

  await cas("l'achat : « -50 » en total payé se refuse avant l'appui, la case revient vide", async () => {
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Écrire à la main" }).click();
    await page.locator('[data-atlas="bascule-autoliquidation"]').waitFor({ timeout: 15_000 });
    await page.fill('input[placeholder="Station, magasin…"]', `${marque} ticket`);
    await page.click('[data-nature="autre"]');
    await page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..").locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await page.getByLabel("Taux", { exact: true }).fill("20");
    // **La phrase attend que la case soit quittée** (revue des oublis) : dite
    // à chaque touche, « 12 500 » passait par « « 12 5 » n'est pas un total. ».
    const alertesAvant = await page.getByRole("alert").count();
    await page.getByLabel("Total payé").pressSequentially("12 5");
    assert.equal(await page.getByRole("alert").count(), alertesAvant, "une phrase de refus s'affiche pendant la frappe de « 12 500 »");
    await page.getByLabel("Total payé").pressSequentially("00");
    await page.getByLabel("Total payé").blur();
    assert.equal(await page.getByRole("alert").count(), alertesAvant, "« 12 500 » quitté se refuse");
    // **Refusé et pas affiché** (sa règle du 17 décembre 2026) : la case
    // quittée reprend ce qu'elle portait avant qu'il y touche, ici rien.
    await page.getByLabel("Total payé").fill("");
    await page.getByLabel("Total payé").blur();
    await page.getByLabel("Total payé").fill("-50");
    await page.getByLabel("Total payé").blur();
    await phraseVue(page, "Un total ne se tape pas en négatif.");
    assert.equal(await page.getByLabel("Total payé").inputValue(), "", "la case garde « -50 »");
    assert.equal(await page.locator('[data-atlas="ajouter-aux-achats"]').isDisabled(), true, "« -50 » peut s'ajouter aux achats");
    assert.equal(await page.getByLabel("TVA du ticket").inputValue(), "", "une TVA se calcule sur « -50 »");
    await page.getByLabel("Total payé").fill("120");
    assert.equal(await page.getByText("Un total ne se tape pas en négatif.").count(), 0, "la phrase reste après un total juste");
    assert.equal(await page.locator('[data-atlas="ajouter-aux-achats"]').isDisabled(), false, "un total juste ne s'ajoute pas");
    await page.getByLabel("Total payé").blur();
    assert.equal(await page.getByLabel("TVA du ticket").inputValue(), "20,00");
    // Repris, le total refait ce que sa frappe avait défait : la TVA le suit.
    await page.getByLabel("Total payé").fill("-50");
    await page.getByLabel("Total payé").blur();
    await phraseVue(page, "Un total ne se tape pas en négatif.");
    assert.equal(await page.getByLabel("Total payé").inputValue(), "120", "la case garde « -50 » au lieu de 120");
    assert.equal(await page.getByLabel("TVA du ticket").inputValue(), "20,00", "la TVA reste calculée sur « -50 »");
    // **La revue du 18 décembre** : une TVA refusée reprenait son texte, mais
    // restait « écrite par lui », et ne suivait plus le total.
    await page.getByLabel("TVA du ticket").fill("-5");
    await page.getByLabel("TVA du ticket").blur();
    await phraseVue(page, "Une TVA ne se tape pas en négatif.");
    assert.equal(await page.getByLabel("TVA du ticket").inputValue(), "20,00", "la case de la TVA garde « -5 »");
    await page.getByLabel("Total payé").fill("240");
    await page.getByLabel("Total payé").blur();
    assert.equal(await page.getByLabel("TVA du ticket").inputValue(), "40,00", "la TVA reprise ne suit plus le total");
    await page.getByLabel("Taux", { exact: true }).fill("-20");
    await page.getByLabel("Taux", { exact: true }).blur();
    await phraseVue(page, "Un taux ne se tape pas en négatif.");
    assert.equal(await page.getByLabel("Taux", { exact: true }).inputValue(), "20", "la case du taux garde « -20 »");
    assert.equal(await page.getByLabel("TVA du ticket").inputValue(), "40,00", "la TVA reste calculée sur « -20 »");
  });

  await cas("la main d'œuvre de la facture : « -50 » ne l'efface plus, la case reprend 400", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} facture` });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} facture`, clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "1000.00");
    const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
    await devisRepo.envoyerDevis(ctx, devis.id);
    const facture = await terminerChantier(ctx, chantier.id);
    await majMainDoeuvreDeFacture(ctx, facture.id, "400");
    await page.goto(`${BASE}/chantiers/${chantier.id}/facture/travaux-supplementaires`, { waitUntil: "networkidle" });
    const caseMo = page.locator('[data-atlas="montant-main-doeuvre"]');
    await caseMo.waitFor({ timeout: 20_000 });
    await caseMo.fill("-50");
    await caseMo.press("Tab");
    await phraseVue(page, "Un montant ne se tape pas en négatif.");
    assert.equal(await caseMo.inputValue(), "400", "la case garde « -50 »");
    const enBase = async () =>
      (await pool.query<{ mo: string | null }>(`SELECT main_doeuvre_ht::text AS mo FROM factures WHERE id = $1`, [facture.id])).rows[0]?.mo ?? null;
    assert.equal(await relire(enBase, (v) => v !== "400.00", page), "400.00", "le montant négatif a effacé la main d'œuvre");
  });

  await cas("la grille de prix : « -50 » n'efface plus le prix posé, la case le reprend", async () => {
    const lignes = async () =>
      (await pool.query<{ nature: string; cellule: string; prix: string }>(
        `SELECT nature, cellule, prix::text AS prix FROM grille_prix WHERE entreprise_id = $1 AND nature = 'fendage'`,
        [ctx.entrepriseId]
      )).rows;
    const avant = await lignes();
    const RANGEE = /^Fût 10 à 15 m (Aucun prix|\d+ prix sur \d+)$/;
    const CASE = "Fendre le bois, Fût 10 à 15 m, 40 à 50 cm";
    const ouvrir = async () => {
      await page.goto(`${BASE}/reglages/prix`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: RANGEE }).click();
      await page.locator("li", { has: page.getByRole("button", { name: RANGEE }) }).last().getByRole("button", { name: /^40 à 50 cm/ }).click();
      await page.getByLabel(CASE).waitFor({ timeout: 10_000 });
    };
    await ouvrir();
    await page.getByLabel(CASE).fill("300");
    await page.getByLabel(CASE).press("Tab");
    const posee = await relire(lignes, (ls) => ls.some((l) => l.prix === "300.00" && !avant.some((a) => a.cellule === l.cellule && a.prix === "300.00")), page);
    const cellule = posee.find((l) => l.prix === "300.00")?.cellule;
    assert.ok(cellule, "le prix de 300 € ne s'est pas posé : le cas ne mesure rien");
    try {
      await ouvrir();
      await page.getByLabel(CASE).fill("-50");
      await page.getByLabel(CASE).press("Tab");
      await phraseVue(page, "Un prix ne se tape pas en négatif.");
      assert.equal(await page.getByLabel(CASE).inputValue(), "300", "la case garde « -50 »");
      const garde = await relire(lignes, (ls) => !ls.some((l) => l.cellule === cellule), page);
      assert.equal(garde.find((l) => l.cellule === cellule)?.prix, "300.00", "le prix négatif a effacé la case");
    } finally {
      const ancien = avant.find((a) => a.cellule === cellule);
      if (ancien) await pool.query(`UPDATE grille_prix SET prix = $3 WHERE entreprise_id = $1 AND nature = 'fendage' AND cellule = $2`, [ctx.entrepriseId, cellule, ancien.prix]);
      else await pool.query(`DELETE FROM grille_prix WHERE entreprise_id = $1 AND nature = 'fendage' AND cellule = $2`, [ctx.entrepriseId, cellule]);
    }
  });

  await cas("Mes tarifs : « -50 » se refuse, la case reprend 40", async () => {
    const intitule = `${marque} tarif`;
    const tarif = await creerTarif(ctx, { intitule, prix: "40" });
    try {
      await page.goto(`${BASE}/reglages/tarifs`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="tarif"]', { hasText: intitule }).getByRole("button").first().click();
      const prix = page.getByLabel("Prix du tarif");
      await prix.fill("-50");
      await prix.blur();
      await phraseVue(page, "Un prix ne se tape pas en négatif.");
      assert.equal(await prix.inputValue(), "40", "la case garde « -50 »");
      const enBase = (await pool.query<{ prix: string }>(`SELECT prix::text AS prix FROM tarifs WHERE id = $1`, [tarif.id])).rows[0]?.prix;
      assert.equal(enBase, "40.00");
    } finally {
      await pool.query(`DELETE FROM tarifs WHERE id = $1`, [tarif.id]);
    }
  });

  await cas("le contrat : « -50 » reprend le dernier prix, et ce qu'il touche ensuite s'enregistre", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} contrat`, telephone: "0612345678" });
    const prestation = `Tonte ${Date.now()}`;
    await page.goto(`${BASE}/clients/${client.id}/contrat`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="ecran-contrat-entretien"]');
    await page.getByRole("button", { name: "Ajouter une prestation", exact: true }).click();
    await page.getByLabel("Écrire une prestation").fill(prestation);
    await page.locator('[data-atlas="famille-de-la-fiche"] button').first().click();
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page.locator('[aria-label="avril"]').first().click();
    const prix = page.getByLabel(`Prix du passage de ${prestation}`);
    await prix.fill("45");
    const enBase = async () => {
      const { rows } = await pool.query<{ prestations: { libelle: string; prixPassageHt: string | null; foisParMois: number }[] }>(
        `SELECT prestations FROM contrats_entretien WHERE client_id = $1 AND statut = 'brouillon'`,
        [client.id]
      );
      return rows[0]?.prestations.find((p) => p.libelle === prestation) ?? null;
    };
    assert.equal((await relire(enBase, (p) => p?.prixPassageHt === "45.00", page))?.prixPassageHt, "45.00", "le prix de 45 € ne s'est pas enregistré : le cas ne mesure rien");
    await prix.fill("-50");
    await prix.press("Tab");
    await phraseVue(page, `Le prix de « ${prestation} » ne se tape pas en négatif.`);
    assert.equal(await prix.inputValue(), "45", "la case garde « -50 »");
    await page.getByRole("button", { name: "Un passage de plus" }).first().click();
    const apres = await relire(enBase, (p) => p?.foisParMois === 2, page);
    assert.deepEqual([apres?.foisParMois, apres?.prixPassageHt], [2, "45.00"], "le passage ajouté après le refus ne s'est pas enregistré");
  });

  await cas("le paiement en attente : « -50 » se dit sous la case, qui reprend 120", async () => {
    await pool.query(`UPDATE entreprises SET tva_exigibilite = 'encaissements' WHERE id = $1`, [ctx.entrepriseId]);
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} paiement` });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} paiement`, clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "600.00");
    const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
    await devisRepo.envoyerDevis(ctx, devis.id);
    const facture = await terminerChantier(ctx, chantier.id);
    await emettreFacture(ctx, facture.id);
    const numero = (await pool.query<{ numero: string }>(`SELECT numero_commercial AS numero FROM factures WHERE id = $1`, [facture.id])).rows[0].numero;
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    const ligne = page.locator("li").filter({ hasText: numero });
    await ligne.locator('[data-atlas="noter-un-reglement"]').click();
    const montantRecu = ligne.getByLabel("Montant reçu, en euros");
    await montantRecu.pressSequentially("12 5");
    assert.equal(await ligne.getByRole("alert").count(), 0, "une phrase de refus s'affiche pendant la frappe de « 12 500 »");
    await montantRecu.fill("120");
    await montantRecu.blur();
    // La case quittée reprend ce qu'elle portait avant qu'il y touche : 120.
    await montantRecu.fill("-50");
    await montantRecu.blur();
    await ligne.getByText("Un montant ne se tape pas en négatif.", { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal(await montantRecu.inputValue(), "120", "la case garde « -50 »");
    // Le geste qui a quitté la case n'enregistre rien (`useCaseQuiRefuse`, la
    // sonde du 18 décembre 2026) ; le suivant, si : 120 se garde.
    const enregistrer = ligne.getByRole("button", { name: "Enregistrer ce règlement" });
    assert.equal(await enregistrer.isDisabled(), true, "le geste qui quitte la case sur un refus peut enregistrer");
    await montantRecu.click();
    assert.equal(await enregistrer.isDisabled(), false, "la case reprend 120 et le bouton reste éteint");
    await montantRecu.fill("-50");
    await montantRecu.blur();
    await montantRecu.fill("");
    assert.equal(await ligne.getByText("Un montant ne se tape pas en négatif.").count(), 0, "la phrase reste sur une case vide");
  });

  await cas("la feuille de main d'œuvre : « -50 » au jour par homme se dit, la case reprend 280", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} feuille` });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} feuille`, clientId: client.id });
    await page.goto(`${BASE}/chantiers/${chantier.id}/devis-complet`, { waitUntil: "networkidle" });
    await page.click('[data-atlas="poser-main-doeuvre"]');
    await page.locator('[data-atlas="feuille-mo"]').waitFor();
    const tarif = page.locator('[data-atlas="mo-tarif"]');
    await tarif.fill("280");
    await tarif.blur();
    // La case quittée reprend ce qu'elle portait avant qu'il y touche : 280,
    // même vidée d'abord dans le même geste.
    await tarif.fill("");
    await tarif.pressSequentially("-50");
    await tarif.blur();
    await phraseVue(page, "Un prix ne se tape pas en négatif.");
    assert.equal(await tarif.inputValue(), "280", "la case garde « -50 »");
    // Le geste qui a quitté la case n'enregistre rien ; le suivant, si.
    assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), true, "le geste qui quitte la case sur un refus peut enregistrer");
    await tarif.click();
    assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), false, "la case reprend 280 et le bouton reste éteint");
    await tarif.fill("300");
    assert.equal(await page.getByText("Un prix ne se tape pas en négatif.").count(), 0, "la phrase reste après un prix juste");
    await tarif.blur();
    assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), false, "un prix juste ne s'ajoute pas");
    const lignes = await pool.query(`SELECT count(*)::int AS n FROM lignes_prix WHERE chantier_id = $1`, [chantier.id]);
    assert.equal(lignes.rows[0].n, 0, "une ligne s'est écrite pendant le refus");
  });

  await cas("le prix d'achat d'un fournisseur : « -50 » se dit, la case revient vide", async () => {
    await page.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="nom-nouvelle-societe"]').fill(`${marque} fournisseur`);
    await page.locator('[data-atlas="ajouter-societe"]').click();
    await page.locator('[data-atlas="societe"]', { hasText: `${marque} fournisseur` }).first().click();
    const fiche = page.locator('[data-atlas="fiche-societe"]');
    await fiche.waitFor();
    await page.locator('[data-atlas="partie-prix"]').click();
    await page.locator('[data-atlas="article-nom"]').fill("Terreau");
    const prix = page.locator('[data-atlas="article-prix"]');
    await prix.fill("-50");
    await prix.blur();
    await fiche.getByText("Un prix ne se tape pas en négatif.", { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal(await prix.inputValue(), "", "la case garde « -50 »");
    await prix.fill("12");
    assert.equal(await fiche.getByText("Un prix ne se tape pas en négatif.").count(), 0, "la phrase reste après un prix juste");
  });

  await cas("le total d'une facture hors de Cause : « -50 » se dit, la case revient vide", async () => {
    const libelle = `CB ${marque} HORS CAUSE`;
    await pool.query(
      `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, CURRENT_DATE, 88.88, 'sortie', $3)`,
      [ctx.entrepriseId, `${marque}-HORS`, libelle]
    );
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    const carte = page.locator('[data-atlas="ligne-a-regarder"]', { hasText: libelle });
    await carte.locator('[data-atlas="fichier-facture-hors-atlas"]').setInputFiles({ name: "facture.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket() });
    // Sûr de lui, le téléphone montre la facture gardée avant qu'elle parte.
    await page.click('[data-atlas="continuer-le-ticket"]');
    const total = carte.locator('[data-atlas="total-facture-hors-atlas"]');
    await total.waitFor({ timeout: 30_000 });
    await total.fill("-50");
    await total.blur();
    await carte.getByText("Un total ne se tape pas en négatif.", { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal(await total.inputValue(), "", "la case garde « -50 »");
    assert.equal(await carte.locator('[data-atlas="joindre-facture-hors-atlas"]').isDisabled(), true, "« -50 » peut se joindre");
  });

  await cas("la répartition de la main d'œuvre dictée : « -50 » ne devient plus 50 €", async () => {
    await oublierLeChoixDeMainOeuvre(pool, ctx.entrepriseId);
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} dictée` });
    await pool.query(
      `INSERT INTO notes_vocales (entreprise_id, chantier_id, storage_key, mime_type, taille_octets, checksum, transcription, transcription_statut)
       VALUES ($1, $2, NULL, 'audio/webm', 0, 'essai', $3, 'reussie')`,
      [
        ctx.entrepriseId,
        chantier.id,
        "Une taille de haie de laurier, vingt mètres de long, et un chêne mort à abattre, de vingt mètres de haut. J'estime le temps de travail à deux jours deux hommes.",
      ]
    );
    await page.goto(`${BASE}/chantiers/${chantier.id}/transcription`, { waitUntil: "networkidle" });
    await page.click("text=Créer le devis à partir de ma dictée");
    const carte = page.locator('[data-atlas="question-main-oeuvre"]');
    await carte.waitFor({ timeout: 60_000 });
    const reparti = carte.locator("button", { hasText: /^Répartis sur les travaux$/ });
    if ((await reparti.getAttribute("aria-pressed")) !== "true") await reparti.click();
    await carte.locator('[data-atlas="barre-main-oeuvre"]').waitFor();
    const montants = async () => carte.locator('[data-atlas="montant-main-oeuvre"]').allInnerTexts();
    const avant = await montants();
    assert.ok(avant.length >= 2, `il faut deux travaux pour répartir, la carte en montre ${avant.length}`);
    await carte.locator('[data-atlas="montant-main-oeuvre"]').first().click();
    const champ = carte.locator('input[aria-label^="Montant de"]');
    await champ.fill("-50");
    await champ.press("Enter");
    await carte.getByText("Un montant ne se tape pas en négatif.", { exact: true }).waitFor({ timeout: 10_000 });
    assert.deepEqual(await montants(), avant, "« -50 » a changé la répartition");
  });

  // ── Sa réponse du 18 décembre 2026 : « Oui un nombre négatif ne doit pas
  //    passer ». Le paiement de la facture, son acompte, l'avoir ; puis
  //    l'appui sur le bouton, la case encore ouverte sur « -50 ». ─────────
  const nombreDe = async (sql: string, params: unknown[]) => (await pool.query<{ n: number }>(sql, params)).rows[0].n;
  const paiementsDe = (factureId: string) => nombreDe(`SELECT count(*)::int AS n FROM paiements_facture WHERE facture_id = $1`, [factureId]);

  await cas("le paiement de la facture : « -50 » se dit, la case reprend le reste dû", async () => {
    const f = await factureEmiseDe(ctx, `${marque} paiement de la facture`);
    const facture = await f.emise();
    await page.goto(`${BASE}/chantiers/${f.chantierId}/facture/paiement`, { waitUntil: "networkidle" });
    const combien = page.locator('[data-atlas="paiement-montant"]');
    const reste = await combien.inputValue();
    assert.ok(/\d/.test(reste), `la case n'est pas remplie du reste dû : « ${reste} »`);
    await combien.fill("-50");
    await combien.blur();
    await phraseVue(page, "Un montant ne se tape pas en négatif.");
    assert.equal(await combien.inputValue(), reste, "la case garde « -50 »");
    assert.equal(await paiementsDe(facture.id), 0);
    // « Tout le reste » remplit la case d'un montant juste : la phrase du
    // refus d'avant ne reste pas sous lui (revue des oublis du 18 décembre).
    await combien.fill("300");
    await combien.blur();
    await combien.fill("-50");
    await combien.blur();
    await phraseVue(page, "Un montant ne se tape pas en négatif.");
    await page.locator('[data-atlas="paiement-tout-le-reste"]').click();
    assert.equal(await combien.inputValue(), reste, "« Tout le reste » ne remplit pas la case");
    assert.equal(await page.getByText("Un montant ne se tape pas en négatif.", { exact: true }).count(), 0, "la phrase du refus reste sous le reste dû");
  });

  await cas("l'acompte d'une facture en brouillon : « -50 » se dit, la case reprend 200", async () => {
    const f = await factureEmiseDe(ctx, `${marque} acompte`);
    const r = await poserReglementRecu(ctx, f.brouillon.id, { date: "2026-12-18", montant: "200", moyen: "virement", numero: null });
    assert.equal(r.ok, true, JSON.stringify(r));
    await page.goto(`${BASE}/chantiers/${f.chantierId}/facture/travaux-supplementaires`, { waitUntil: "networkidle" });
    const montant = page.locator('[data-atlas="montant-reglement"]').first();
    await montant.waitFor({ timeout: 20_000 });
    await montant.fill("-50");
    await montant.press("Tab");
    await phraseVue(page, "Un montant ne se tape pas en négatif.");
    assert.equal(await montant.inputValue(), "200", "la case garde « -50 »");
    const enBase = async () => (await pool.query<{ m: string }>(`SELECT montant::text AS m FROM paiements_facture WHERE facture_id = $1`, [f.brouillon.id])).rows.map((x) => x.m);
    assert.deepEqual(await enBase(), ["200.00"], "L'ACOMPTE A CHANGÉ");
  });

  await cas("l'avoir : « -50 » se dit en quittant la case, qui reprend 100 ; « 1 5 » ne gronde pas pendant la frappe", async () => {
    const f = await factureEmiseDe(ctx, `${marque} avoir`);
    await f.emise();
    await page.goto(`${BASE}/chantiers/${f.chantierId}/facture/avoir`, { waitUntil: "networkidle" });
    const montant = page.locator('[data-atlas="avoir-montant"]');
    await montant.pressSequentially("1 5");
    assert.equal(await page.getByText("« 1 5 » n'est pas un montant.").count(), 0, "une phrase de refus s'affiche pendant la frappe de « 1 500 »");
    await montant.fill("100");
    await montant.blur();
    await montant.fill("-50");
    await montant.blur();
    await phraseVue(page, "Un montant ne se tape pas en négatif.");
    assert.equal(await montant.inputValue(), "100", "la case garde « -50 »");
    // Un autre choix fait de son refus le dernier dit : « Une ligne » sans
    // ligne touchée le demande, et la phrase du montant ne le cache pas
    // (revue des oublis du 18 décembre).
    await page.locator('[data-atlas="avoir-sur-ligne"]').click();
    await phraseVue(page, "Touchez la ligne sur laquelle porte l'avoir.");
    assert.equal(await page.getByText("Un montant ne se tape pas en négatif.", { exact: true }).count(), 0, "la phrase du montant cache celle de la ligne");
    await page.locator('[data-atlas="avoir-sur-tout"]').click();
    // Une phrase qui dépend de la facture, elle, se dit toujours pendant la frappe.
    await montant.fill("100000");
    await page.getByText(/^C'est plus que la facture/).waitFor({ timeout: 10_000 });
  });

  const doigt = await (await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  await seConnecter(doigt);

  await cas("APPUI : le paiement de la facture, « -50 » encore dans la case, n'enregistre rien ; l'appui suivant enregistre le reste", async () => {
    const f = await factureEmiseDe(ctx, `${marque} appui paiement`);
    const facture = await f.emise();
    await doigt.goto(`${BASE}/chantiers/${f.chantierId}/facture/paiement`, { waitUntil: "networkidle" });
    const combien = doigt.locator('[data-atlas="paiement-montant"]');
    const reste = await combien.inputValue();
    await combien.fill("-50");
    const noter = doigt.locator('[data-atlas="paiement-noter"]');
    await toucher(doigt, noter);
    await phraseVue(doigt, "Un montant ne se tape pas en négatif.");
    assert.equal(await combien.inputValue(), reste);
    await resteA(() => paiementsDe(facture.id), 0, doigt, "L'APPUI A ENREGISTRÉ UN PAIEMENT");
    await toucher(doigt, noter);
    assert.equal(await relire(() => paiementsDe(facture.id), (n) => n === 1, doigt), 1, "l'appui suivant n'enregistre pas ce que la case montre");
  });

  await cas("APPUI : l'avoir, « -50 » encore dans la case, n'est pas fait", async () => {
    const f = await factureEmiseDe(ctx, `${marque} appui avoir`);
    const facture = await f.emise();
    await doigt.goto(`${BASE}/chantiers/${f.chantierId}/facture/avoir`, { waitUntil: "networkidle" });
    const montant = doigt.locator('[data-atlas="avoir-montant"]');
    await montant.fill("100");
    await montant.blur();
    await montant.fill("-50");
    await toucher(doigt, doigt.locator('[data-atlas="avoir-valider"]'));
    await phraseVue(doigt, "Un montant ne se tape pas en négatif.");
    assert.equal(await montant.inputValue(), "100");
    await resteA(() => nombreDe(`SELECT count(*)::int AS n FROM avoirs WHERE facture_id = $1`, [facture.id]), 0, doigt, "L'APPUI A FAIT UN AVOIR");
  });

  await cas("APPUI : le paiement en attente, « -50 » encore dans la case, n'enregistre pas 120", async () => {
    const f = await factureEmiseDe(ctx, `${marque} appui attente`);
    const facture = await f.emise();
    const numero = (await pool.query<{ numero: string }>(`SELECT numero_commercial AS numero FROM factures WHERE id = $1`, [facture.id])).rows[0].numero;
    await doigt.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    const ligne = doigt.locator("li").filter({ hasText: numero });
    await ligne.locator('[data-atlas="noter-un-reglement"]').click();
    const montantRecu = ligne.getByLabel("Montant reçu, en euros");
    await montantRecu.fill("120");
    await montantRecu.blur();
    await montantRecu.fill("-50");
    await toucher(doigt, ligne.getByRole("button", { name: "Enregistrer ce règlement" }));
    await ligne.getByText("Un montant ne se tape pas en négatif.", { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal(await montantRecu.inputValue(), "120");
    await resteA(() => paiementsDe(facture.id), 0, doigt, "L'APPUI A ENREGISTRÉ 120 €");
  });

  await cas("APPUI : la feuille de main d'œuvre, « -50 » encore dans la case, n'ajoute pas 280", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} appui feuille` });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} appui feuille`, clientId: client.id });
    await doigt.goto(`${BASE}/chantiers/${chantier.id}/devis-complet`, { waitUntil: "networkidle" });
    await doigt.click('[data-atlas="poser-main-doeuvre"]');
    await doigt.locator('[data-atlas="feuille-mo"]').waitFor();
    const tarif = doigt.locator('[data-atlas="mo-tarif"]');
    await tarif.fill("280");
    await tarif.blur();
    await tarif.fill("-50");
    await toucher(doigt, doigt.locator('[data-atlas="mo-valider"]'));
    await phraseVue(doigt, "Un prix ne se tape pas en négatif.");
    assert.equal(await tarif.inputValue(), "280");
    await resteA(() => nombreDe(`SELECT count(*)::int AS n FROM lignes_prix WHERE chantier_id = $1`, [chantier.id]), 0, doigt, "L'APPUI A AJOUTÉ LA MAIN D'ŒUVRE");
  });

  await cas("APPUI : le ticket, « -50 » encore dans le total, ne s'ajoute pas aux achats", async () => {
    await doigt.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    await doigt.getByRole("button", { name: "Écrire à la main" }).click();
    await doigt.locator('[data-atlas="bascule-autoliquidation"]').waitFor({ timeout: 15_000 });
    await doigt.fill('input[placeholder="Station, magasin…"]', `${marque} appui ticket`);
    await doigt.click('[data-nature="autre"]');
    await doigt.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..").locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await doigt.getByLabel("Taux", { exact: true }).fill("20");
    await doigt.getByLabel("Total payé").fill("120");
    await doigt.getByLabel("Total payé").blur();
    await doigt.getByLabel("Total payé").fill("-50");
    await toucher(doigt, doigt.locator('[data-atlas="ajouter-aux-achats"]'));
    await phraseVue(doigt, "Un total ne se tape pas en négatif.");
    assert.equal(await doigt.getByLabel("Total payé").inputValue(), "120");
    await resteA(() => nombreDe(`SELECT count(*)::int AS n FROM achats_tva WHERE fournisseur = $1`, [`${marque} appui ticket`]), 0, doigt, "L'APPUI A AJOUTÉ L'ACHAT");
  });

  await cas("APPUI : le prix d'un fournisseur, « -50 » encore dans la case, garde sa phrase et n'écrit rien", async () => {
    await doigt.goto(`${BASE}/reglages/fournisseurs`, { waitUntil: "networkidle" });
    await doigt.locator('[data-atlas="nom-nouvelle-societe"]').fill(`${marque} appui fournisseur`);
    await doigt.locator('[data-atlas="ajouter-societe"]').click();
    await doigt.locator('[data-atlas="societe"]', { hasText: `${marque} appui fournisseur` }).first().click();
    const fiche = doigt.locator('[data-atlas="fiche-societe"]');
    await fiche.waitFor();
    await doigt.locator('[data-atlas="partie-prix"]').click();
    const article = `Terreau ${marque}`;
    await doigt.locator('[data-atlas="article-nom"]').fill(article);
    const prix = doigt.locator('[data-atlas="article-prix"]');
    await prix.fill("12");
    await prix.blur();
    await prix.fill("-50");
    await toucher(doigt, doigt.locator('[data-atlas="ajouter-prix"]'));
    await fiche.getByText("Un prix ne se tape pas en négatif.", { exact: true }).waitFor({ timeout: 10_000 });
    await resteA(() => nombreDe(`SELECT count(*)::int AS n FROM prix_achat WHERE nom = $1`, [article]), 0, doigt, "L'APPUI A ÉCRIT LE PRIX");
    assert.equal(await fiche.getByText("Un prix ne se tape pas en négatif.", { exact: true }).count(), 1, "la phrase du refus a été remplacée par celle du serveur");
    assert.equal(await prix.inputValue(), "12");
  });

  await cas("APPUI : le contrat, « -50 » encore dans le prix, ne part pas chez le client", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} appui contrat`, telephone: "0612345678" });
    const prestation = `Tonte appui ${Date.now()}`;
    await doigt.goto(`${BASE}/clients/${client.id}/contrat`, { waitUntil: "networkidle" });
    await doigt.waitForSelector('[data-atlas="ecran-contrat-entretien"]');
    await doigt.getByRole("button", { name: "Ajouter une prestation", exact: true }).click();
    await doigt.getByLabel("Écrire une prestation").fill(prestation);
    await doigt.locator('[data-atlas="famille-de-la-fiche"] button').first().click();
    await doigt.getByRole("button", { name: "Ajouter", exact: true }).click();
    await doigt.locator('[aria-label="avril"]').first().click();
    const prix = doigt.getByLabel(`Prix du passage de ${prestation}`);
    await prix.fill("45");
    const statut = async () =>
      (await pool.query<{ statut: string }>(`SELECT statut FROM contrats_entretien WHERE client_id = $1`, [client.id])).rows.map((r) => r.statut).join(",");
    const prixEnBase = async () =>
      (await pool.query<{ p: string | null }>(
        `SELECT p->>'prixPassageHt' AS p FROM contrats_entretien, jsonb_array_elements(prestations) p WHERE client_id = $1 AND p->>'libelle' = $2`,
        [client.id, prestation]
      )).rows[0]?.p ?? null;
    assert.equal(await relire(prixEnBase, (p) => p === "45.00", doigt), "45.00", "le prix de 45 € ne s'est pas enregistré : le cas ne mesure rien");
    await prix.fill("-50");
    await toucher(doigt, doigt.locator('[data-atlas="envoyer-contrat"]'));
    await phraseVue(doigt, `Le prix de « ${prestation} » ne se tape pas en négatif.`);
    assert.equal(await prix.inputValue(), "45");
    await resteA(statut, "brouillon", doigt, "L'APPUI A ENVOYÉ LE CONTRAT");
  });

  await cas("APPUI : la facture hors de Cause, « -50 » sur un total déjà tapé, ne se joint pas", async () => {
    const libelle = `CB ${marque} APPUI HORS CAUSE`;
    await pool.query(
      `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, libelle) VALUES ($1, $2, CURRENT_DATE, 77.77, 'sortie', $3)`,
      [ctx.entrepriseId, `${marque}-APPUI-HORS`, libelle]
    );
    await doigt.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle" });
    const carte = doigt.locator('[data-atlas="ligne-a-regarder"]', { hasText: libelle });
    await carte.locator('[data-atlas="fichier-facture-hors-atlas"]').setInputFiles({ name: "facture.jpg", mimeType: "image/jpeg", buffer: await photoDeTicket() });
    await doigt.click('[data-atlas="continuer-le-ticket"]');
    const total = carte.locator('[data-atlas="total-facture-hors-atlas"]');
    await total.waitFor({ timeout: 30_000 });
    await total.fill("77,77");
    await total.blur();
    await total.fill("-50");
    await toucher(doigt, carte.locator('[data-atlas="joindre-facture-hors-atlas"]'));
    await carte.getByText("Un total ne se tape pas en négatif.", { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal(await total.inputValue(), "77,77");
    const joint = async () =>
      (await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM mouvements_bancaires WHERE cle = $1 AND justification IS NOT NULL`, [`${marque}-APPUI-HORS`])).rows[0].n;
    await resteA(joint, 0, doigt, "L'APPUI A JOINT LA FACTURE");
  });

  // **Trouvé le 19 décembre 2026, en cherchant le défaut du contrat ailleurs** :
  // l'écran Prix reprend lui aussi le montant d'un refus à la sortie de case,
  // et « Préparer le devis » marque les prix validés.
  await cas("APPUI : l'écran Prix, « -50 » encore dans un montant, ne prépare pas le devis", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} appui prix` });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} appui prix`, clientId: client.id });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "600.00");
    await doigt.goto(`${BASE}/chantiers/${chantier.id}/prix?saisie=manuelle`, { waitUntil: "networkidle" });
    const montant = doigt.getByLabel("Montant de la ligne, en euros").first();
    await montant.fill("-50");
    await toucher(doigt, doigt.getByRole("button", { name: "Préparer le devis", exact: true }));
    await phraseVue(doigt, "Un montant ne se tape pas en négatif : retirez plutôt la ligne avec sa croix.");
    assert.equal(await montant.inputValue(), "600,00");
    const valide = async () =>
      (await pool.query<{ v: boolean }>(`SELECT prix_valide_at IS NOT NULL AS v FROM chantiers WHERE id = $1`, [chantier.id])).rows[0].v;
    await resteA(valide, false, doigt, "L'APPUI A PRÉPARÉ LE DEVIS");
    assert.ok(doigt.url().includes("/prix"), "l'appui a quitté l'écran Prix pour le devis");
  });

  await navigateur.close();
  await pool.query(`DELETE FROM achats_tva WHERE fournisseur LIKE $1`, [`${marque}%`]);
  await pool.query(`DELETE FROM mouvements_bancaires WHERE entreprise_id = $1 AND cle LIKE $2`, [ctx.entrepriseId, `${marque}%`]);
  console.log(`\n${echecs === 0 ? "✅" : "❌"} « -50 » sur chaque écran qui l'acceptait : ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
