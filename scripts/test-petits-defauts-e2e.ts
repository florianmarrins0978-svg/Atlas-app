import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { ADRESSE } from "./_adresse";

// LES PETITS DÉFAUTS RELEVÉS, JOUÉS PAR LE DOIGT DU PATRON.
//
// **Sa demande du 19 décembre 2026 :** *« Mets le crayon aussi pour remplir la
// facture. Et fais-moi les petits défauts relevés. […] Pas de rustine, pas de
// doublon. Tu vérifies bien tout. »* Chaque cas part de son geste
// (`CLAUDE.md` §5 quater) et relit ce que l'écran montre ET ce que la base a
// gardé. Ce que chacun faisait avant :
//   le crayon       « Remplir la facture » portait un « + » ;
//   le contrat      « 1 factures de 45,00 € HT » pour un seul passage ;
//   le ticket       un taux de « 1000 » allumait le bouton, et l'achat tombait
//                   en erreur à l'écriture (`taux_tva` est un numeric(5, 2)) ;
//   le devis        une description quittée juste après un prix refusé
//                   repartait avec ce prix, et la base refusait les deux ;
//                   « abc » dans un prix enregistré l'écrivait à 0 €, sans un
//                   mot (trouvé en lisant le code pour ce lot) ;
//                   la ligne ouverte déjà en base, vide, ne disait rien de
//                   « abc », sur le devis comme sur la facture.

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

/** Ce qui ne doit PAS bouger en base : on lui laisse le temps de mentir. */
async function resteA<T>(lire: () => Promise<T>, attendu: T, page: Page, message: string) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  assert.deepEqual(await lire(), attendu, message);
}

async function phraseVue(page: Page, phrase: string) {
  await page.getByText(phrase, { exact: true }).first().waitFor({ state: "visible", timeout: 10_000 });
}

const lisible = (t: string) => t.replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim();

/** Le premier trait du crayon (`IconeTrait.tsx`), celui que le « + » n'a pas. */
const TRAIT_DU_CRAYON = "M4.5 19.5l1-4.3L15.6 5.1a2.1 2.1 0 0 1 3 3L8.5 18.5z";

async function main() {
  const marque = `Défauts ${Date.now()}`;
  const ctx = await contexteDemo();
  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await seConnecter(page);

  // Une facture sans devis : « Remplir la facture », puis sa ligne ouverte.
  await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
  await page.click('[data-atlas="creer-une-facture"]');
  await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  await page.fill('input[placeholder="Bernard"]', `${marque} facture`);
  await page.fill('input[placeholder="06 12 34 56 78"]', "06 14 22 87 30");
  await page.click('[data-atlas="action-facture-directe"]');
  await page.waitForURL(/\/chantiers\/[^/]+\/facture$/, { timeout: 20_000 });
  await page.waitForSelector('[data-atlas="ajouter-travaux-supplementaires"]', { timeout: 20_000 });
  const chantierFacture = page.url().split("/").slice(-2)[0];

  await cas("« Remplir la facture » porte le crayon, comme « Modifier la facture »", async () => {
    const pastille = page.locator('[data-atlas="ajouter-travaux-supplementaires"]');
    assert.equal(lisible(await pastille.innerText()), "Remplir la facture", "la pastille ne dit plus « Remplir la facture »");
    assert.equal(await pastille.locator("svg path").first().getAttribute("d"), TRAIT_DU_CRAYON, "la pastille ne porte pas le crayon");
  });

  await cas("la facture : sur sa ligne ouverte déjà en base et vide, « abc » au prix se dit", async () => {
    await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
    await page.waitForURL(/travaux-supplementaires/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    const description = page.locator('[data-atlas="ligne-supplement"] [role="textbox"]').first();
    const prix = page.locator('[data-atlas="ligne-supplement"] input[aria-label^="Prix unitaire"]').first();
    const lignes = async () =>
      (
        await pool.query<{ libelle: string; pu: string }>(
          `SELECT lf.libelle, lf.prix_unitaire::text AS pu FROM lignes_facture lf JOIN factures f ON f.id = lf.facture_id WHERE f.chantier_id = $1`,
          [chantierFacture]
        )
      ).rows;
    // La ligne naît d'une description, puis la description s'efface : elle
    // reste en base, vide.
    await description.click();
    await page.keyboard.type("Tonte");
    await prix.click();
    assert.equal((await relire(lignes, (l) => l[0]?.libelle === "Tonte", page))[0]?.libelle, "Tonte", "la ligne n'est pas née : le cas ne mesure rien");
    await description.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    await prix.click();
    assert.equal((await relire(lignes, (l) => l[0]?.libelle === "", page))[0]?.libelle, "", "la description effacée n'est pas en base : la ligne ouverte déjà née garde « Tonte », que le PDF imprimerait");
    await prix.fill("abc");
    await prix.blur();
    await phraseVue(page, "« abc » n'est pas un prix.");
    await resteA(lignes, [{ libelle: "", pu: "0.00" }], page, "la ligne a changé en base");
  });

  await cas("le contrat : un seul passage fait « 1 facture », sans « s »", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} contrat`, telephone: "0612345678" });
    const prestation = `Tonte ${Date.now()}`;
    await page.goto(`${BASE}/clients/${client.id}/contrat`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="ecran-contrat-entretien"]');
    await page.getByRole("button", { name: "Ajouter une prestation", exact: true }).click();
    await page.getByLabel("Écrire une prestation").fill(prestation);
    await page.locator('[data-atlas="famille-de-la-fiche"] button').first().click();
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page.locator('[aria-label="avril"]').first().click();
    await page.getByLabel(`Prix du passage de ${prestation}`).fill("45");
    const ecran = page.locator('[data-atlas="ecran-contrat-entretien"]');
    const attendue = "1 facture de 45,00 € HT, le jour du compte rendu.";
    for (let essai = 0; essai < 40 && !lisible(await ecran.innerText()).includes(attendue); essai++) await page.waitForTimeout(250);
    const texte = lisible(await ecran.innerText());
    assert.ok(!texte.includes("1 factures"), "le contrat écrit encore « 1 factures »");
    assert.ok(texte.includes(attendue), `la phrase d'un seul passage manque :\n${texte}`);
  });

  await cas("le ticket : un taux de « 1000 » éteint le bouton, se dit, et la case reprend 20", async () => {
    await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Écrire à la main" }).click();
    await page.locator('[data-atlas="bascule-autoliquidation"]').waitFor({ timeout: 15_000 });
    await page.fill('input[placeholder="Station, magasin…"]', `${marque} ticket`);
    await page.click('[data-nature="autre"]');
    await page.locator('[data-atlas="ajouter-aux-achats"]').locator("xpath=..").locator('[data-atlas="moyen-achat"] [data-moyen="carte"]').click();
    await page.getByLabel("Taux", { exact: true }).fill("20");
    await page.getByLabel("Total payé").fill("120");
    await page.getByLabel("Total payé").blur();
    await page.getByLabel("Taux", { exact: true }).fill("1000");
    assert.equal(await page.locator('[data-atlas="ajouter-aux-achats"]').isDisabled(), true, "un taux de 1000 peut s'ajouter aux achats");
    await page.getByLabel("Taux", { exact: true }).blur();
    await phraseVue(page, "« 1000 » est trop grand.");
    assert.equal(await page.getByLabel("Taux", { exact: true }).inputValue(), "20", "la case du taux garde « 1000 »");
    const achats = async () =>
      (await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM achats_tva WHERE fournisseur = $1`, [`${marque} ticket`])).rows[0].n;
    await resteA(achats, 0, page, "un achat s'est écrit");
  });

  // Un devis d'une ligne à 600 €, pour les trois cas qui suivent.
  const client = await clientsRepo.creerClient(ctx, { nom: `Client ${marque} devis` });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: `${marque} devis`, clientId: client.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "600.00");
  const ligneDuDevis = async () =>
    (
      await pool.query<{ libelle: string; pu: string; montant: string }>(
        `SELECT libelle, prix_unitaire::text AS pu, montant::text AS montant FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre`,
        [chantier.id]
      )
    ).rows;

  await cas("le devis : « abc » ou « 12/03 » dans un prix enregistré se refuse, au lieu d'écrire 0 €", async () => {
    await page.goto(`${BASE}/chantiers/${chantier.id}/devis-complet`, { waitUntil: "networkidle" });
    const prix = page.getByLabel("Prix unitaire 1");
    for (const tape of ["abc", "12/03"]) {
      await prix.fill(tape);
      await prix.blur();
      await phraseVue(page, `« ${tape} » n'est pas un prix.`);
      assert.equal(lisible(await prix.inputValue()), "600", `la case garde « ${tape} »`);
      await resteA(ligneDuDevis, [{ libelle: "Taille de la haie", pu: "600.00", montant: "600.00" }], page, `« ${tape} » a changé la ligne en base`);
    }
  });

  await cas("le devis : la description quittée juste après un prix refusé s'enregistre, sans ce prix", async () => {
    await page.goto(`${BASE}/chantiers/${chantier.id}/devis-complet`, { waitUntil: "networkidle" });
    // Le réseau d'un téléphone : chaque écriture met une seconde et demie à
    // revenir, le temps de quitter la description avant la réponse au prix.
    const lent = async (route: import("playwright").Route) => {
      if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    };
    await page.route(/\/devis-complet$/, lent);
    const prix = page.getByLabel("Prix unitaire 1");
    const description = page.getByLabel("Description 1");
    await prix.fill("-50");
    await description.click();
    await page.keyboard.press("End");
    await page.keyboard.type(", côté rue");
    await prix.click();
    await phraseVue(page, "Un prix ne se tape pas en négatif : retirez plutôt la ligne avec sa croix.");
    const apres = await relire(ligneDuDevis, (l) => l[0]?.libelle === "Taille de la haie, côté rue", page);
    await page.unroute(/\/devis-complet$/, lent);
    assert.deepEqual(apres, [{ libelle: "Taille de la haie, côté rue", pu: "600.00", montant: "600.00" }], "la description est repartie avec le prix refusé");
  });

  await cas("le devis : sur sa ligne ouverte déjà en base et vide, « abc » au prix se dit", async () => {
    const vide = await chantiersRepo.creerChantier(ctx, { nom: `${marque} devis vide`, clientId: client.id });
    await page.goto(`${BASE}/chantiers/${vide.id}/devis-complet`, { waitUntil: "networkidle" });
    const description = page.getByLabel("Description 1");
    const prix = page.getByLabel("Prix unitaire 1");
    const lignes = async () =>
      (await pool.query<{ libelle: string; pu: string }>(`SELECT libelle, prix_unitaire::text AS pu FROM lignes_prix WHERE chantier_id = $1`, [vide.id])).rows;
    await description.click();
    await page.keyboard.type("Tonte");
    await prix.click();
    assert.equal((await relire(lignes, (l) => l[0]?.libelle === "Tonte", page))[0]?.libelle, "Tonte", "la ligne n'est pas née : le cas ne mesure rien");
    await description.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    await prix.click();
    assert.equal((await relire(lignes, (l) => l[0]?.libelle === "", page))[0]?.libelle, "", "la description effacée n'est pas en base : la ligne ouverte déjà née garde « Tonte », que le PDF imprimerait");
    await prix.fill("abc");
    await prix.blur();
    await phraseVue(page, "« abc » n'est pas un prix.");
    await resteA(lignes, [{ libelle: "", pu: "0.00" }], page, "la ligne a changé en base");
  });

  await navigateur.close();
  await pool.query(`DELETE FROM achats_tva WHERE fournisseur LIKE $1`, [`${marque}%`]);
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Les petits défauts relevés le 19 décembre : ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
