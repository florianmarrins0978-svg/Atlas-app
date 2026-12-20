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
 *
 * **Les acomptes ne dépassent pas le devis** (sa réponse du 20 décembre 2026,
 * *« les accompte ne doivent pas dépasser le devis ! »*) : au-delà, la feuille
 * le dit et rien ne s'écrit. **Et depuis Terminés** (sa réponse « 2. Oui » à la
 * planche `appli/soignee/acomptes-termines-et-quatrieme.html`) : la ligne du
 * chantier mène à sa facture à créer, où « Les acomptes » se notent aussi.
 *
 * **Puis la banque, par l'accueil** (même planche) : une remise de chèque
 * s'appelle « Chèque déposé » et se note en chèque sur son chantier ; une
 * ligne qui ne dit pas son moyen le demande par les tuiles ; la remise d'un
 * chèque noté à la main s'y relie, sans le compter deux fois.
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
import { lireUnMontantTape } from "../src/lib/import-tarifs";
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
 * Un chantier commencé il y a `jours` jours, son devis parti à deux acomptes :
 * 30 % à la signature et 50 % cumulés à mi-parcours, sur `ht` € HT à 20 %
 * (1 000 € : 1 200 € TTC, 360 € puis 240 €).
 */
async function chantierCommence(nom: string, clientNom = `Client ${nom}`, ht = "1000.00", jours = 1) {
  const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
  if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const [m] = await db
    .select({ e: membresEntreprise.entrepriseId })
    .from(membresEntreprise)
    .where(eq(membresEntreprise.utilisateurId, demo.id))
    .limit(1);
  const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
  const client = await clientsRepo.creerClient(ctx, { nom: clientNom, telephone: "06 79 98 45 14" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom, clientId: client.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Reprise de la toiture", ht, { quantite: "1", prixUnitaire: ht, tauxTva: "20.00" });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  for (let i = 0; i < 3 && (await devisRepo.getPromesseDuDevis(ctx, devis.id)).acomptes.length < 2; i++) {
    const pose = await devisRepo.poserAcompteSuivant(ctx, devis.id);
    if (!pose.ok) throw new Error(`Montage : acompte refusé (${pose.raison}).`);
  }
  const promesse = await devisRepo.getPromesseDuDevis(ctx, devis.id);
  assert.deepEqual(promesse.acomptes.map((a) => [a.rang, Number(a.tauxCumule)]), [[1, 30], [2, 50]], "Montage : les acomptes du devis");
  await devisRepo.envoyerDevis(ctx, devis.id);
  const debut = new Date();
  debut.setDate(debut.getDate() - jours);
  await chantiersRepo.planifierChantier(ctx, chantier.id, jourIso(debut));
  return { ctx, chantierId: chantier.id };
}

/** Huit lettres au hasard : le nom que seul ce passage porte (le rapprochement ne lit pas les chiffres). */
const motAuHasard = () => Array.from({ length: 8 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join("");

async function main() {
  mkdirSync(CAPTURES, { recursive: true });
  const NOM = `M. Aubert ${Date.now()}`;
  // 2 000 € HT : 2 400 € TTC, 720 € puis 480 €. Assez pour que 1 100 € en
  // espèces passent sous le devis (le plafond des espèces se mesure au-delà de
  // 1 000 €, celui du devis refuse ce qui le dépasse).
  const { chantierId } = await chantierCommence(NOM, `Client ${NOM}`, "2000.00");
  const enBase = async () =>
    (
      await pool.query<{ facture: string | null; chantier: string | null; rang: number | null; montant: string; moyen: string; date: string }>(
        `SELECT facture_id::text AS facture, chantier_id::text AS chantier, acompte_rang AS rang, montant::text AS montant, moyen, date_paiement::text AS date
           FROM paiements_facture WHERE chantier_id = $1 ORDER BY date_paiement, created_at`,
        [chantierId]
      )
    ).rows;
  const aujourdHui = jourIso(new Date());

  // Le chantier de la banque : un montant que nul autre passage ne porte
  // (1 234 € HT, soit 1 480,80 € TTC : 444,24 € puis 296,16 €), et un nom
  // que seul ce passage porte, que la banque écrit dans ses libellés.
  const MOT = motAuHasard();
  const CLIENT = `Durand ${MOT.charAt(0)}${MOT.slice(1).toLowerCase()}`;
  const NOM_BANQUE = `Chantier de la banque ${Date.now()}`;
  const banque = await chantierCommence(NOM_BANQUE, CLIENT, "1234.00");
  // Commencé il y a six jours, rangé dans Terminés : on y entre par sa ligne.
  const termine = await chantierCommence(`Chantier de Terminés ${Date.now()}`, undefined, "1000.00", 6);
  const notesDeLaBanque = async () =>
    (
      await pool.query<{ rang: number | null; montant: string; moyen: string | null; virement: string | null }>(
        `SELECT p.acompte_rang AS rang, p.montant::text AS montant, p.moyen,
                (SELECT v.etat FROM virements_recus v WHERE v.paiement_id = p.id) AS virement
           FROM paiements_facture p WHERE p.chantier_id = $1 AND p.facture_id IS NULL ORDER BY p.created_at`,
        [banque.chantierId]
      )
    ).rows;
  /** Une ligne que la banque apporte : ce que `ajouterVirements` écrirait. */
  const ligneDeLaBanque = async (libelle: string, montant: string) => {
    await pool.query(
      `INSERT INTO virements_recus (entreprise_id, cle, jour, montant, payeur, libelle) VALUES ($1, $2, $3, $4, NULL, $5)`,
      [banque.ctx.entrepriseId, `e2e:${MOT}:${libelle}`, aujourdHui, montant, libelle]
    );
  };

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
    /** La carte de l'accueil qui porte ce libellé ; l'accueil n'en montre qu'une, les autres sous « … à regarder ». */
    const carteDe = async (p: Page, libelle: string) => {
      await p.goto(`${BASE}/`, { waitUntil: "networkidle" });
      const carte = p.locator('[data-atlas="carte-virement"]').filter({ hasText: libelle });
      if ((await carte.count()) === 0) await p.getByRole("button", { name: /à regarder/ }).first().tap();
      await carte.waitFor({ timeout: 15_000 });
      await carte.scrollIntoViewIfNeeded();
      return carte;
    };
    /** Le chantier de la banque au planning, « Les acomptes » dépliés. */
    const acomptesAuPlanning = async (p: Page) => {
      await p.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
      const chevron = p.getByRole("button", { name: `Ouvrir le chantier ${NOM_BANQUE}` }).first();
      if ((await chevron.count()) === 0) await p.getByRole("button", { name: "Sept jours avant" }).tap();
      await chevron.scrollIntoViewIfNeeded();
      await chevron.tap();
      const porte = p.locator('[data-atlas="porte-acomptes"]');
      await porte.waitFor({ timeout: 15_000 });
      if ((await porte.getAttribute("aria-expanded")) === "false") await porte.tap();
      await p.locator('[data-atlas="noter-un-acompte"]').waitFor({ timeout: 5_000 });
    };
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
      assert.equal(await feuille(page).locator('[data-atlas="acompte-montant"] input').inputValue(), chiffreLisible("720.00"));
      assert.equal(await feuille(page).locator('[data-atlas="tuile-moyen"]').count(), 4);
      const deborde = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(deborde <= 0, `la feuille déborde de ${deborde} px`);
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-feuille.png` });
      await feuille(page).locator('[data-atlas="tuile-moyen"][data-moyen="cheque"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
    });

    await cas("la tuile touchée note l'acompte : la liste et le total changent, la base a le chèque, sans facture, sur le chantier", async () => {
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 1, null, { timeout: 15_000 });
      assert.match(lisible(await notes(page).first().innerText()), new RegExp(`${jourNumerique(aujourdHui)}[\\s\\S]*chèque[\\s\\S]*720,00 €`));
      assert.equal(await totalDesAcomptes(page), "720,00 €");
      assert.deepEqual(await enBase(), [{ facture: null, chantier: chantierId, rang: 1, montant: "720.00", moyen: "cheque", date: aujourdHui }]);
    });

    await cas("un deuxième, d'un autre montant que le devis, se note aussi : aucune limite, et il n'est pas l'acompte 50 %", async () => {
      await noter(page, "500", "virement");
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 2, null, { timeout: 15_000 });
      assert.equal(await totalDesAcomptes(page), "1 220,00 €");
      const lignes = await enBase();
      assert.deepEqual(lignes.map((l) => [l.facture, l.rang, l.montant, l.moyen]), [[null, 1, "720.00", "cheque"], [null, null, "500.00", "virement"]]);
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
      assert.equal(await totalDesAcomptes(page), "1 220,00 €");
      assert.equal((await enBase()).length, 2);
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-liste.png` });
    });

    await cas("plus de 1 000 € en espèces : l'avertissement de la facture est là aussi, et part avec elles", async () => {
      const plafond = page.locator('[data-atlas="acomptes-du-chantier"] [data-atlas="plafond-especes"]');
      assert.equal(await plafond.count(), 0, "l'avertissement est là sans espèces");
      await noter(page, "1100", "especes");
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 3, null, { timeout: 15_000 });
      await plafond.waitFor({ timeout: 5_000 });
      await notes(page).filter({ hasText: /100,00/ }).tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      await feuille(page).locator('[data-atlas="retirer-l-acompte"]').tap();
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 2, null, { timeout: 15_000 });
      assert.equal(await plafond.count(), 0, "l'avertissement reste après le retrait des espèces");
    });

    await cas("SA RÉPONSE : au-delà du devis, la feuille dit ce qui reste, reste ouverte, et rien ne s'écrit", async () => {
      // 2 400 € au devis, 1 220 € notés : il en reste 1 180.
      await page.locator('[data-atlas="noter-un-acompte"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      await feuille(page).locator('[data-atlas="acompte-montant"] input').fill("1180,01");
      await feuille(page).locator('[data-atlas="tuile-moyen"][data-moyen="cheque"]').tap();
      const refus = feuille(page).getByRole("alert");
      await refus.waitFor({ timeout: 15_000 });
      assert.equal(lisible(await refus.innerText()), "Il ne reste que 1 180,00 € à recevoir sur le devis.");
      assert.equal(await feuille(page).count(), 1, "la feuille s'est refermée sur un refus");
      assert.equal((await enBase()).length, 2, "l'acompte au-delà du devis s'est écrit");
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-au-dela-du-devis.png` });
      await feuille(page).getByRole("button", { name: "Annuler" }).tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
      assert.equal(await totalDesAcomptes(page), "1 220,00 €");
    });

    // Son geste du 20 décembre 2026 sur la planche (« quand je note un
    // acompte rien ne se passe ») : une tuile touchée sans montant. Dans
    // l'appli, la feuille dit pourquoi sous les tuiles et reste ouverte.
    await cas("SON GESTE : le montant effacé, la tuile touchée dit pourquoi, la feuille reste, rien ne s'écrit", async () => {
      await page.locator('[data-atlas="noter-un-acompte"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      await feuille(page).locator('[data-atlas="acompte-montant"] input').fill("");
      await feuille(page).locator('[data-atlas="tuile-moyen"][data-moyen="virement"]').tap();
      const refus = feuille(page).getByRole("alert");
      await refus.waitFor({ timeout: 15_000 });
      assert.equal(lisible(await refus.innerText()), "Le montant reçu doit être un nombre positif.");
      assert.equal(await feuille(page).count(), 1, "la feuille s'est refermée sans rien noter");
      assert.equal((await enBase()).length, 2, "un acompte sans montant s'est écrit");
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-sans-montant.png` });
      await feuille(page).getByRole("button", { name: "Annuler" }).tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
    });

    // La règle de toute case où se tape un montant (`HANDOVER.md`, « ce qui
    // est refusé ne reste pas affiché ») : « -50 » tapé puis la tuile touchée,
    // la case reprend ce qu'elle portait, la phrase dit pourquoi, et rien ne
    // s'écrit. La revue de la batterie commune du 20 décembre l'a trouvée
    // seule à ne pas la suivre.
    await cas("un montant négatif : la case reprend ce qu'elle portait, la phrase dit pourquoi, rien ne s'écrit", async () => {
      await page.locator('[data-atlas="noter-un-acompte"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      const caseMontant = feuille(page).locator('[data-atlas="acompte-montant"] input');
      const avant = await caseMontant.inputValue();
      await caseMontant.tap();
      await caseMontant.fill("-50");
      await feuille(page).locator('[data-atlas="tuile-moyen"][data-moyen="cheque"]').tap();
      const refus = feuille(page).getByRole("alert");
      await refus.waitFor({ timeout: 15_000 });
      const attendue = lireUnMontantTape("-50");
      assert.ok(!attendue.ok);
      assert.equal(lisible(await refus.innerText()), lisible(attendue.raison));
      assert.equal(await caseMontant.inputValue(), avant, "« -50 » est resté dans la case");
      assert.equal(await feuille(page).count(), 1, "la feuille s'est refermée");
      assert.equal((await enBase()).length, 2, "un acompte négatif s'est écrit");
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-negatif.png` });
      await feuille(page).getByRole("button", { name: "Annuler" }).tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
    });

    await cas("SA REMARQUE : « Créer la facture » les reprend cochés, chacun à son jour et son moyen, et le net baisse d'autant", async () => {
      await page.locator('[data-atlas="porte-facture"]').tap();
      // L'écran de la facture d'un chantier qui n'en a pas encore : son bouton la fait naître.
      await page.getByRole("button", { name: "Créer la facture" }).tap();
      await page.waitForSelector('[data-atlas="reglements-recus"]', { timeout: 30_000 });
      const recus = page.locator('[data-atlas="reglement-recu"]');
      assert.equal(await recus.count(), 2, "les acomptes notés n'apparaissent pas sur la facture");
      assert.match(lisible(await recus.filter({ hasText: "720,00" }).innerText()), /Acompte 30 %/);
      assert.match(lisible(await recus.filter({ hasText: "500,00" }).innerText()), /Acompte/);
      // Le 50 % du devis n'a pas été reçu : il attend, décoché, et ne compte pas.
      assert.equal(await page.locator('[data-atlas="acompte-a-cocher"]').count(), 1);
      assert.equal(lisible(await page.locator('[data-atlas="net-a-payer"]').innerText()), "1 180,00 €");
      const [f] = (await pool.query<{ id: string }>(`SELECT id::text AS id FROM factures WHERE chantier_id = $1`, [chantierId])).rows;
      assert.ok(f, "la facture n'est pas née");
      assert.deepEqual((await enBase()).map((l) => [l.facture, l.rang, l.montant]), [[f.id, 1, "720.00"], [f.id, null, "500.00"]]);
      await page.locator('[data-atlas="net-a-payer"]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-facture.png` });
    });

    // ─── Terminés : la facture à créer porte « Les acomptes » ──────────────

    await cas("SA RÉPONSE « 2. Oui » : dans Terminés, la ligne du chantier mène à sa facture, « Les acomptes » y est déplié", async () => {
      await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
      // L'œil montre ce qui attend, tous mois confondus : six jours plus tôt
      // peut tomber dans le mois d'avant.
      const oeil = page.locator('[data-atlas="oeil-a-facturer"]');
      await oeil.waitFor({ state: "visible", timeout: 15_000 });
      await oeil.tap();
      const ligne = page.locator(`a[data-atlas="ligne-terminee"][href^="/chantiers/${termine.chantierId}/facture"]`);
      await ligne.waitFor({ state: "visible", timeout: 15_000 });
      await ligne.tap();
      const porte = page.locator('[data-atlas="porte-acomptes"]');
      await porte.waitFor({ timeout: 15_000 });
      assert.equal(await porte.getAttribute("aria-expanded"), "true");
      assert.equal(await notes(page).count(), 0);
      await page.getByRole("button", { name: "Créer la facture" }).waitFor({ timeout: 5_000 });
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-termines-facture.png` });
    });

    await cas("noté sur la facture à créer, l'acompte du devis y est, puis « Créer la facture » le reprend coché", async () => {
      await page.locator('[data-atlas="noter-un-acompte"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
      assert.equal(await feuille(page).locator('[data-atlas="acompte-montant"] input').inputValue(), chiffreLisible("360.00"));
      await feuille(page).locator('[data-atlas="tuile-moyen"][data-moyen="cheque"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 1, null, { timeout: 15_000 });
      assert.equal(await totalDesAcomptes(page), "360,00 €");
      await page.getByRole("button", { name: "Créer la facture" }).tap();
      await page.waitForSelector('[data-atlas="reglements-recus"]', { timeout: 30_000 });
      const recus = page.locator('[data-atlas="reglement-recu"]');
      assert.equal(await recus.count(), 1, "l'acompte noté sur la facture à créer n'y est pas");
      assert.match(lisible(await recus.first().innerText()), /Acompte 30 %[\s\S]*360,00 €/);
      assert.equal(await page.locator('[data-atlas="porte-acomptes"]').count(), 0, "« Les acomptes » reste sur une facture née");
      assert.equal(lisible(await page.locator('[data-atlas="net-a-payer"]').innerText()), "840,00 €");
    });

    // ─── La banque, par l'accueil ───────────────────────────────────────────

    await cas("une remise de chèque : « Chèque déposé », l'acompte du devis nommé par son client, « Oui » le note en chèque", async () => {
      const libelle = `REMISE CHEQUE ${MOT}`;
      await ligneDeLaBanque(libelle, "444.24");
      const carte = await carteDe(page, libelle);
      const texte = lisible(await carte.innerText());
      assert.ok(texte.startsWith("Chèque déposé"), `la carte s'appelle : ${texte.slice(0, 40)}`);
      assert.ok(texte.includes("Pas de numéro sur la remise, mais le montant et le nom correspondent."), `une remise n'est pas un virement : ${texte}`);
      assert.match(texte, new RegExp(`C'est l'acompte 30 % du devis de \\S+ ${CLIENT} \\?`));
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-cheque-depose.png` });
      await carte.locator('[data-atlas="oui-virement"]').tap();
      const fait = carte.locator('[data-atlas="virement-repondu"]');
      await fait.waitFor({ timeout: 15_000 });
      assert.match(lisible(await fait.locator("p").first().innerText()), new RegExp(`^Noté en chèque le \\d+ \\S+, sur le chantier de \\S+ ${CLIENT}\\.$`));
      assert.deepEqual(await notesDeLaBanque(), [{ rang: 1, montant: "444.24", moyen: "cheque", virement: "confirme" }]);
    });

    await cas("noté par la banque, il est au planning, dans la liste et le total, comme un acompte noté à la main", async () => {
      await acomptesAuPlanning(page);
      assert.equal(await notes(page).count(), 1);
      assert.match(lisible(await notes(page).first().innerText()), /chèque[\s\S]*444,24 €/);
      assert.equal(await totalDesAcomptes(page), "444,24 €");
    });

    await cas("une ligne qui ne dit pas son moyen : « Oui » ouvre les quatre tuiles, et la tuile touchée le note", async () => {
      const libelle = `${MOT} TRAVAUX`;
      await ligneDeLaBanque(libelle, "296.16");
      const carte = await carteDe(page, libelle);
      assert.ok(lisible(await carte.innerText()).startsWith("Virement reçu"));
      await carte.locator('[data-atlas="oui-virement"]').tap();
      const tuiles = carte.locator('[data-atlas="moyen-du-virement"] [data-atlas="tuile-moyen"]');
      await tuiles.first().waitFor({ timeout: 10_000 });
      assert.equal(await tuiles.count(), 4);
      assert.deepEqual(await notesDeLaBanque(), [{ rang: 1, montant: "444.24", moyen: "cheque", virement: "confirme" }], "rien ne se note avant la tuile");
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-banque-tuiles.png` });
      await carte.locator('[data-atlas="tuile-moyen"][data-moyen="carte"]').tap();
      await carte.locator('[data-atlas="virement-repondu"]').waitFor({ timeout: 15_000 });
      assert.match(lisible(await carte.locator('[data-atlas="virement-repondu"] p').first().innerText()), /^Noté en carte le /);
      assert.deepEqual((await notesDeLaBanque()).map((n) => [n.rang, n.montant, n.moyen]), [[1, "444.24", "cheque"], [2, "296.16", "carte"]]);
    });

    await cas("SA PLANCHE : le chèque noté à la main, puis sa remise : « C'est le chèque noté… », relié, il ne compte pas deux fois", async () => {
      await acomptesAuPlanning(page);
      await noter(page, "500", "cheque");
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-note"]').length === 3, null, { timeout: 15_000 });
      const libelle = `REM CHQ ${MOT}`;
      await ligneDeLaBanque(libelle, "500.00");
      const carte = await carteDe(page, libelle);
      assert.match(lisible(await carte.innerText()), new RegExp(`C'est le chèque noté le \\d+ \\S+ sur son chantier \\?`));
      await page.screenshot({ path: `${CAPTURES}/acomptes-notes-remise-reliee.png` });
      await carte.locator('[data-atlas="oui-virement"]').tap();
      await carte.locator('[data-atlas="virement-repondu"]').waitFor({ timeout: 15_000 });
      assert.equal(lisible(await carte.locator('[data-atlas="virement-repondu"] p').first().innerText()), "Relié au chèque noté. Il ne compte pas deux fois.");
      const lignes = await notesDeLaBanque();
      assert.equal(lignes.length, 3, "la remise a noté un second chèque");
      assert.deepEqual(lignes[2], { rang: null, montant: "500.00", moyen: "cheque", virement: "confirme" });
      await acomptesAuPlanning(page);
      assert.equal(await totalDesAcomptes(page), "1 240,40 €");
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
