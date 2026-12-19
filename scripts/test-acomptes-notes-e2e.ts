/**
 * ─── LES ACOMPTES NOTÉS AU FIL DU CHANTIER, PAR SON DOIGT ─────────────────
 *
 * Sa demande du 19 décembre 2026 : *« Si c'est un chantier qui dure sur
 * 6 mois, il faut pouvoir noter tous les acomptes. Il y en aura peut-être 5
 * ou 6. Il faut les noter au fur et à mesure. »* Puis, sur la planche
 * (`appli/soignee/acomptes-au-fil-du-chantier.html`) : *« lorsque je note un
 * acompte et qu'après je veux créer la facture, l'acompte que j'ai noté
 * n'apparaît pas »*, et *« Tant que ça fonctionnera dans l'appli »*. Enfin,
 * devant les captures du chemin : *« Très bien code ça pas de batterie »*.
 *
 * **On entre par sa porte** (`CLAUDE.md` §5 quater) : le planning, le chevron
 * du chantier, « Les acomptes », « Noter un acompte », une tuile. Puis
 * « Créer la facture », et la facture qui les reprend cochés, le net à payer
 * baissé d'autant. Ce qui est vérifié l'est à l'écran ET en base.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { eq } from "drizzle-orm";
import type { Page } from "playwright";
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { jourIso, jourNumerique } from "../src/lib/jour";
import { chiffreLisible } from "../src/lib/chiffre-saisi";
import { ADRESSE } from "./_adresse";

const BASE = ADRESSE;
const CAPTURES = process.env.CAPTURES_E2E ?? "/tmp/captures-atlas";
let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

// Les montants portent une espace fine (U+202F) et une insécable (U+00A0) : on les ramène à l'espace.
const lisible = (t: string) => t.replace(/[\u202f\u00a0]/g, " ");

/**
 * Un chantier commencé HIER, son devis parti à deux acomptes : 30 % à la
 * signature et 50 % cumulés à mi-parcours, sur 1 000 € HT à 20 %, soit
 * 1 200 € TTC, 360 € puis 240 €.
 */
async function chantierCommence(nom: string) {
  const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
  if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const [m] = await db
    .select({ e: membresEntreprise.entrepriseId })
    .from(membresEntreprise)
    .where(eq(membresEntreprise.utilisateurId, demo.id))
    .limit(1);
  const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
  const client = await clientsRepo.creerClient(ctx, { nom: `Client ${nom}`, telephone: "06 79 98 45 14" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom, clientId: client.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Reprise de la toiture", "1000.00", { quantite: "1", prixUnitaire: "1000.00", tauxTva: "20.00" });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  for (let i = 0; i < 3 && (await devisRepo.getPromesseDuDevis(ctx, devis.id)).acomptes.length < 2; i++) {
    const pose = await devisRepo.poserAcompteSuivant(ctx, devis.id);
    if (!pose.ok) throw new Error(`Montage : acompte refusé (${pose.raison}).`);
  }
  const promesse = await devisRepo.getPromesseDuDevis(ctx, devis.id);
  assert.deepEqual(promesse.acomptes.map((a) => [a.rang, Number(a.tauxCumule)]), [[1, 30], [2, 50]], "Montage : les acomptes du devis");
  await devisRepo.envoyerDevis(ctx, devis.id);
  const hier = new Date();
  hier.setDate(hier.getDate() - 1);
  await chantiersRepo.planifierChantier(ctx, chantier.id, jourIso(hier));
  return { ctx, chantierId: chantier.id };
}

async function main() {
  mkdirSync(CAPTURES, { recursive: true });
  const NOM = `M. Aubert ${Date.now()}`;
  const { chantierId } = await chantierCommence(NOM);
  const enBase = async () =>
    (
      await pool.query<{ facture: string | null; chantier: string | null; rang: number | null; montant: string; moyen: string; date: string }>(
        `SELECT facture_id::text AS facture, chantier_id::text AS chantier, acompte_rang AS rang, montant::text AS montant, moyen, date_paiement::text AS date
           FROM paiements_facture WHERE chantier_id = $1 ORDER BY date_paiement, created_at`,
        [chantierId]
      )
    ).rows;
  const aujourdHui = jourIso(new Date());

  const navigateur = await lancerNavigateur();
  try {
    const telephone = await navigateur.newContext({ ...ECRAN_DU_PATRON });
    const page = await telephone.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    const feuille = (p: Page) => p.locator('[data-atlas="feuille-du-moyen"]');
    const notes = (p: Page) => p.locator('[data-atlas="acompte-note"]');
    const totalDesAcomptes = async (p: Page) => lisible(await p.locator('[data-atlas="porte-acomptes"] [data-atlas="total-des-acomptes"]').innerText());
    const noter = async (p: Page, montant: string | null, moyen: string) => {
      await p.locator('[data-atlas="noter-un-acompte"]').tap();
      await p.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      if (montant !== null) await feuille(p).locator('[data-atlas="acompte-montant"] input').fill(montant);
      await feuille(p).locator(`[data-atlas="tuile-moyen"][data-moyen="${moyen}"]`).tap();
      await p.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
    };

    await cas("au planning, le chevron du chantier ouvre sa feuille, et « Les acomptes » s'y déplie, vide", async () => {
      await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
      const chevron = page.getByRole("button", { name: `Ouvrir le chantier ${NOM}` }).first();
      // Commencé hier : un lundi, hier est dans la semaine d'avant.
      if ((await chevron.count()) === 0) await page.getByRole("button", { name: "Sept jours avant" }).tap();
      await chevron.scrollIntoViewIfNeeded();
      await chevron.tap();
      const porte = page.locator('[data-atlas="porte-acomptes"]');
      await porte.waitFor({ timeout: 15_000 });
      assert.equal(await porte.getAttribute("aria-expanded"), "false");
      await porte.tap();
      assert.equal(await porte.getAttribute("aria-expanded"), "true");
      assert.equal(await notes(page).count(), 0);
      await page.locator('[data-atlas="noter-un-acompte"]').waitFor({ timeout: 5_000 });
    });

    await cas("« Noter un acompte » ouvre la feuille des quatre tuiles, le montant de l'acompte prévu au devis déjà écrit", async () => {
      await page.locator('[data-atlas="noter-un-acompte"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      assert.equal(lisible(await feuille(page).locator("p").first().innerText()), "Acompte 1");
      // La case le montre comme toute case de chiffre (`ChampChiffre`) : c'est la règle, pas un libellé.
      assert.equal(await feuille(page).locator('[data-atlas="acompte-montant"] input').inputValue(), chiffreLisible("360.00"));
      assert.equal(await feuille(page).locator('[data-atlas="tuile-moyen"]').count(), 4);
      const deborde = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(deborde <= 0, `la feuille déborde de ${deborde} px`);
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-feuille.png` });
      await feuille(page).locator('[data-atlas="tuile-moyen"][data-moyen="cheque"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
    });

    await cas("la tuile touchée note l'acompte : la liste et le total changent, la base a le chèque, sans facture, sur le chantier", async () => {
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 1, null, { timeout: 15_000 });
      assert.match(lisible(await notes(page).first().innerText()), new RegExp(`${jourNumerique(aujourdHui)}[\\s\\S]*chèque[\\s\\S]*360,00 €`));
      assert.equal(await totalDesAcomptes(page), "360,00 €");
      assert.deepEqual(await enBase(), [{ facture: null, chantier: chantierId, rang: 1, montant: "360.00", moyen: "cheque", date: aujourdHui }]);
    });

    await cas("un deuxième, d'un autre montant que le devis, se note aussi : aucune limite, et il n'est pas l'acompte 50 %", async () => {
      await noter(page, "500", "virement");
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 2, null, { timeout: 15_000 });
      assert.equal(await totalDesAcomptes(page), "860,00 €");
      const lignes = await enBase();
      assert.deepEqual(lignes.map((l) => [l.facture, l.rang, l.montant, l.moyen]), [[null, 1, "360.00", "cheque"], [null, null, "500.00", "virement"]]);
    });

    await cas("un troisième, noté puis touché : la même feuille le corrige, puis « Retirer cet acompte » l'enlève", async () => {
      await noter(page, "75", "especes");
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 3, null, { timeout: 15_000 });
      await notes(page).filter({ hasText: "75,00" }).tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      assert.equal(lisible(await feuille(page).locator("p").first().innerText()), "Acompte 3");
      assert.equal(await feuille(page).locator('[data-atlas="tuile-moyen"][data-moyen="especes"]').getAttribute("aria-pressed"), "true");
      await feuille(page).locator('[data-atlas="retirer-l-acompte"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 2, null, { timeout: 15_000 });
      assert.equal(await totalDesAcomptes(page), "860,00 €");
      assert.equal((await enBase()).length, 2);
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-liste.png` });
    });

    await cas("SA REMARQUE : « Créer la facture » les reprend cochés, chacun à son jour et son moyen, et le net baisse d'autant", async () => {
      await page.locator('[data-atlas="porte-facture"]').tap();
      // L'écran de la facture d'un chantier qui n'en a pas encore : son bouton la fait naître.
      await page.getByRole("button", { name: "Créer la facture" }).tap();
      await page.waitForSelector('[data-atlas="reglements-recus"]', { timeout: 30_000 });
      const recus = page.locator('[data-atlas="reglement-recu"]');
      assert.equal(await recus.count(), 2, "les acomptes notés n'apparaissent pas sur la facture");
      assert.match(lisible(await recus.filter({ hasText: "360,00" }).innerText()), /Acompte 30 %/);
      assert.match(lisible(await recus.filter({ hasText: "500,00" }).innerText()), /Acompte/);
      // Le 50 % du devis n'a pas été reçu : il attend, décoché, et ne compte pas.
      assert.equal(await page.locator('[data-atlas="acompte-a-cocher"]').count(), 1);
      assert.equal(lisible(await page.locator('[data-atlas="net-a-payer"]').innerText()), "340,00 €");
      const [f] = (await pool.query<{ id: string }>(`SELECT id::text AS id FROM factures WHERE chantier_id = $1`, [chantierId])).rows;
      assert.ok(f, "la facture n'est pas née");
      assert.deepEqual((await enBase()).map((l) => [l.facture, l.rang, l.montant]), [[f.id, 1, "360.00"], [f.id, null, "500.00"]]);
      await page.locator('[data-atlas="net-a-payer"]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-facture.png` });
    });
  } finally {
    await navigateur.close();
    await pool.end();
  }
  if (echecs > 0) {
    console.error(`\n✗ ${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\n✅ Les acomptes notés au planning arrivent cochés sur la facture.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
