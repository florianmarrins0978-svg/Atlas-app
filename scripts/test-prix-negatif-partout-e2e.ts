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
import { emettreFacture, majMainDoeuvreDeFacture, terminerChantier } from "../src/server/repositories/factures";
import { creerTarif } from "../src/server/repositories/tarifs";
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
    assert.equal(await ligne.getByRole("button", { name: "Enregistrer ce règlement" }).isDisabled(), false, "la case reprend 120 et le bouton reste éteint");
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
