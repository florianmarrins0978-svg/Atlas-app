/**
 * ─── LA FACTURE D'ACOMPTE, PAR SON DOIGT ───────────────────────────────────
 *
 * Sa B du 22 décembre 2026 (`appli/soignee/facture-d-acompte.html`) : sous
 * chaque acompte d'un client professionnel, « Pas de facture d'acompte » et
 * « La faire » ; faite, « Facture d'acompte F-… » ouvre son papier. Puis sa
 * décision : *« il faut pouvoir les envoyer aussi par le même chemin qu'une
 * facture normale »*.
 *
 * **On entre par sa porte** (`CLAUDE.md` §5 quater) : le planning, le chevron
 * du chantier, « Les acomptes », « La faire ». Puis le numéro, l'écran de la
 * pièce, « Envoyer la facture d'acompte au client », et le lien que son client
 * ouvre sans compte. Ce qui est vérifié l'est à l'écran ET en base.
 *
 * Puis sa A du 28 décembre 2026 (`appli/soignee/facture-d-acompte-pour-tous.html`) :
 * sur la facture d'une cliente particulière née sans devis, « Facture
 * d'acompte », le montant tapé, le moyen touché ; l'acompte et sa pièce d'un
 * seul geste.
 *
 * Puis sa 2 du 28 décembre 2026 (`appli/soignee/facture-avant-le-dernier-jour.html`,
 * *« Je confirme la 2 »*) : au jour 1 d'un chantier de quatre jours, « Créer
 * une facture », son nom, sa facture et sa facture d'acompte ; le chantier
 * reste au planning, Terminés ne l'a pas, sa facture propose son dernier jour.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { eq } from "drizzle-orm";
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { noterAcompteDuChantier } from "../src/server/repositories/paiements-facture";
import { faireLaFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { ajouterLigneDeFacture, creerFactureSansDevis, majLigneDeFacture, terminerChantier } from "../src/server/repositories/factures";
import { jourIso, jourLisible } from "../src/lib/jour";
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

/** Un chantier commencé hier, son devis parti (30 % à la signature), et l'acompte de 360 € noté. */
async function chantierAvecAcompte(nom: string, client: { nom: string; civilite: "entreprise" | "mr"; adresse?: string; siret?: string }) {
  const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
  if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const [m] = await db.select({ e: membresEntreprise.entrepriseId }).from(membresEntreprise).where(eq(membresEntreprise.utilisateurId, demo.id)).limit(1);
  const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
  const { siret, ...fiche } = client;
  const c = await clientsRepo.creerClient(ctx, { ...fiche, telephone: "06 79 98 45 14" });
  // Une entreprise établie en France a son SIRET : sans lui, sa facture
  // d'acompte s'arrête au 1er septembre 2027 (`siretDuClientManque`), et la
  // suite rougirait ce jour-là (trouvaille 3 de la quatrième revue).
  if (siret) await clientsRepo.mettreAJourClient(ctx, c.id, { siret });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom, clientId: c.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Reprise de la toiture", "1000.00", { quantite: "1", prixUnitaire: "1000.00", tauxTva: "20.00" });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  const pose = await devisRepo.poserAcompteSuivant(ctx, devis.id);
  if (!pose.ok) throw new Error(`Montage : acompte refusé (${pose.raison}).`);
  await devisRepo.envoyerDevis(ctx, devis.id);
  const hier = new Date();
  hier.setDate(hier.getDate() - 1);
  await chantiersRepo.planifierChantier(ctx, chantier.id, jourIso(hier));
  const note = await noterAcompteDuChantier(ctx, chantier.id, { date: jourIso(new Date()), montant: "360.00", moyen: "cheque" });
  if (!note.ok) throw new Error(`Montage : acompte non noté (${note.raison}).`);
  return { ctx, chantierId: chantier.id, paiementId: note.acomptes.notes[0]!.id };
}

async function main() {
  mkdirSync(CAPTURES, { recursive: true });
  const NOM_PRO = `Charpente ${Date.now()}`;
  const NOM_PARTICULIER = `Haie ${Date.now()}`;
  const pro = await chantierAvecAcompte(NOM_PRO, { nom: `SARL Bâtir Ouest ${Date.now()}`, civilite: "entreprise", adresse: "3 quai des Docks, 44000 Nantes", siret: "552 100 554 00025" });
  await chantierAvecAcompte(NOM_PARTICULIER, { nom: `Aubert ${Date.now()}`, civilite: "mr", adresse: "1 rue Basse, Nantes" });
  const enBase = async () =>
    (await pool.query<{ id: string; numero: string }>("SELECT id::text, numero FROM factures_d_acompte WHERE paiement_id = $1", [pro.paiementId])).rows;

  const navigateur = await lancerNavigateur();
  try {
    const telephone = await navigateur.newContext({ ...ECRAN_DU_PATRON });
    const page = await telephone.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    const acomptesAuPlanning = async (nom: string) => {
      await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
      const chevron = page.getByRole("button", { name: `Ouvrir le chantier ${nom}` }).first();
      if ((await chevron.count()) === 0) await page.getByRole("button", { name: "Sept jours avant" }).tap();
      await chevron.scrollIntoViewIfNeeded();
      await chevron.tap();
      const porte = page.locator('[data-atlas="porte-acomptes"]');
      await porte.waitFor({ timeout: 15_000 });
      if ((await porte.getAttribute("aria-expanded")) === "false") await porte.tap();
      await page.locator('[data-atlas="acompte-note"]').first().waitFor({ timeout: 10_000 });
    };

    await cas("sous l'acompte d'un particulier, rien de la facture d'acompte", async () => {
      await acomptesAuPlanning(NOM_PARTICULIER);
      assert.equal(await page.locator('[data-atlas="facture-d-acompte"]').count(), 0);
    });

    await cas("sous l'acompte d'un client professionnel : « Pas de facture d'acompte » et « La faire »", async () => {
      await acomptesAuPlanning(NOM_PRO);
      const ligne = page.locator('[data-atlas="facture-d-acompte"]');
      await ligne.waitFor({ timeout: 10_000 });
      assert.match(await ligne.innerText(), /Pas de facture d’acompte[\s\S]*La faire/);
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-a-faire.png` });
    });

    let numero = "";
    await cas("« La faire » la fait : son numéro remplace le bouton, la base l'a", async () => {
      await page.locator('[data-atlas="faire-la-facture-d-acompte"]').tap();
      const lien = page.locator('[data-atlas="ouvrir-la-facture-d-acompte"]');
      await lien.waitFor({ timeout: 20_000 });
      const lignes = await enBase();
      assert.equal(lignes.length, 1, "la base n'a pas sa facture d'acompte");
      numero = lignes[0]!.numero;
      assert.equal((await lien.innerText()).trim(), `Facture d’acompte ${numero}`);
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-faite.png` });
    });

    await cas("son numéro ouvre son écran : la pièce, « Voir la facture », et l'envoi de la facture", async () => {
      await page.locator('[data-atlas="ouvrir-la-facture-d-acompte"]').tap();
      await page.waitForURL(/\/facture\/acompte\//, { timeout: 15_000 });
      await page.locator('[data-atlas="facture-d-acompte-faite"]').waitFor({ timeout: 15_000 });
      const texte = await page.locator("main").innerText();
      assert.ok(texte.includes(numero), "le numéro n'est pas à l'écran");
      await page.locator('[data-atlas="facture-d-acompte-voir-pdf"]').waitFor({ timeout: 5_000 });
      await page.getByRole("button", { name: "Envoyer la facture d’acompte au client" }).waitFor({ timeout: 5_000 });
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-ecran.png` });
    });

    let lienClient = "";
    await cas("« Envoyer la facture d'acompte au client » prépare son lien : le SMS porte son adresse", async () => {
      await page.getByRole("button", { name: "Envoyer la facture d’acompte au client" }).tap();
      const sms = page.locator('[data-atlas="transmission-sms"]');
      await sms.waitFor({ timeout: 15_000 });
      const href = decodeURIComponent((await sms.getAttribute("href")) ?? "");
      const trouve = href.match(/https?:\/\/[^\s]+\/factures\/acompte\/[A-Za-z0-9_-]+/);
      assert.ok(trouve, `le message ne porte pas le lien de la facture d'acompte : ${href}`);
      assert.ok(href.includes(`facture d'acompte ${numero}`), "le message ne nomme pas la pièce");
      lienClient = trouve[0];
      const { rows } = await pool.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM envois_factures_d_acompte e JOIN factures_d_acompte f ON f.id = e.facture_d_acompte_id WHERE f.paiement_id = $1",
        [pro.paiementId]
      );
      assert.equal(rows[0]?.n, 1);
    });

    await cas("son client ouvre le lien sans compte : sa pièce, et son papier en PDF", async () => {
      const inconnu = await navigateur.newContext({ ...ECRAN_DU_PATRON });
      const p = await inconnu.newPage();
      const chemin = new URL(lienClient).pathname;
      await p.goto(`${BASE}${chemin}`, { waitUntil: "networkidle" });
      // `textContent` : le numéro est coupé exprès en morceaux, pour que le
      // téléphone n'en fasse pas un lien (`NumeroDeDocument.tsx`).
      const texte = (await p.locator("body").textContent()) ?? "";
      assert.match(texte, /Facture d’acompte/i);
      assert.ok(texte.includes(numero), "le numéro manque sur la page du client");
      await p.screenshot({ path: `${CAPTURES}/facture-d-acompte-client.png` });
      const pdf = await p.request.get(`${BASE}${chemin}/pdf`);
      assert.equal(pdf.status(), 200);
      assert.equal(pdf.headers()["content-type"], "application/pdf");
      await inconnu.close();
    });

    await cas("revenu au planning, l'acompte facturé ne s'ouvre plus pour se corriger ni se retirer", async () => {
      await acomptesAuPlanning(NOM_PRO);
      const note = page.locator('[data-atlas="acompte-note"]').first();
      assert.equal(await note.isDisabled(), true, "la note d'un acompte facturé ouvre encore sa feuille de correction");
      const { rows } = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM paiements_facture WHERE id = $1", [pro.paiementId]);
      assert.equal(rows[0]?.n, 1);
    });

    await cas("la facture des travaux née, son numéro sous l'acompte rouvre la facture d'acompte", async () => {
      await terminerChantier(pro.ctx, pro.chantierId);
      await page.goto(`${BASE}/chantiers/${pro.chantierId}/facture`, { waitUntil: "networkidle" });
      const lien = page.locator('[data-atlas="facture-d-acompte-du-reglement"]').first();
      await lien.waitFor({ timeout: 15_000 });
      assert.match((await lien.textContent()) ?? "", new RegExp(numero.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      await lien.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-sur-la-facture.png` });
      await lien.tap();
      await page.waitForURL(/\/facture\/acompte\//, { timeout: 15_000 });
      await page.locator('[data-atlas="envoyer-facture-d-acompte"]').waitFor({ timeout: 15_000 });
    });

    await cas("sur la facture des travaux en cours, « La faire » sous l'acompte la fait, et son numéro la rouvre", async () => {
      const tard = await chantierAvecAcompte(`Bardage ${Date.now()}`, { nom: `SAS Démo Bardage ${Date.now()}`, civilite: "entreprise", adresse: "5 rue du Port, 44000 Nantes", siret: "552 100 554 00025" });
      await terminerChantier(tard.ctx, tard.chantierId);
      await page.goto(`${BASE}/chantiers/${tard.chantierId}/facture`, { waitUntil: "networkidle" });
      const faire = page.locator('[data-atlas="faire-la-facture-d-acompte-sur-la-facture"]');
      await faire.waitFor({ timeout: 15_000 });
      await faire.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-a-faire-sur-la-facture.png` });
      await faire.tap();
      const lien = page.locator('[data-atlas="facture-d-acompte-du-reglement"]');
      await lien.waitFor({ timeout: 15_000 });
      const { rows } = await pool.query<{ numero: string }>("SELECT numero FROM factures_d_acompte WHERE paiement_id = $1", [tard.paiementId]);
      assert.equal(rows.length, 1, "la base n'a pas la facture d'acompte");
      assert.ok(((await lien.textContent()) ?? "").includes(rows[0]!.numero));
      assert.equal(await faire.count(), 0, "« La faire » reste après qu'elle est faite");
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-faite-sur-la-facture.png` });
    });

    // La trouvaille 5 de la revue de la fusion : sa facture d'acompte faite, le
    // numéro du chèque se tape encore dans « Remplir la facture » (il le tape
    // souvent après coup, `rienDeSaPieceNeChange`) ; rien ne le jouait à l'écran.
    await cas("sa facture d'acompte faite, le numéro du chèque se tape encore dans « Remplir la facture »", async () => {
      const cheque = await chantierAvecAcompte(`Gouttières ${Date.now()}`, { nom: `SAS Démo Gouttières ${Date.now()}`, civilite: "entreprise", adresse: "5 rue du Port, 44000 Nantes", siret: "552 100 554 00025" });
      await terminerChantier(cheque.ctx, cheque.chantierId);
      const faite = await faireLaFactureDAcompte(cheque.ctx, cheque.paiementId);
      if (!faite.ok) throw new Error(`Montage : facture d'acompte refusée (${faite.raison}).`);
      await page.goto(`${BASE}/chantiers/${cheque.chantierId}/facture/travaux-supplementaires`, { waitUntil: "networkidle" });
      const numero = page.locator('[data-atlas="numero-cheque"]');
      await numero.waitFor({ timeout: 15_000 });
      assert.equal(await numero.count(), 1, "l'acompte facturé n'offre pas son numéro de chèque, ou plusieurs lignes l'offrent");
      await numero.scrollIntoViewIfNeeded();
      await numero.fill("4821736");
      // Quitter la case l'enregistre par l'action serveur : la suite attend sa réponse, pas une durée.
      const enregistre = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/travaux-supplementaires"), { timeout: 15_000 });
      await numero.press("Tab");
      await enregistre;
      const lu = (await pool.query<{ numero: string | null }>("SELECT numero FROM paiements_facture WHERE id = $1", [cheque.paiementId])).rows[0]?.numero ?? null;
      assert.equal(lu, "4821736", "le numéro tapé n'est pas arrivé en base");
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-numero-du-cheque.png` });
      // Son montant, lui, ne se retape pas : la pièce l'a imprimé.
      const { rows } = await pool.query<{ montant: string }>("SELECT montant::text AS montant FROM paiements_facture WHERE id = $1", [cheque.paiementId]);
      assert.equal(rows[0]?.montant, "360.00");
    });

    await cas("sans devis, chez une particulière : « Facture d'acompte », 700 tapés, Virement, et sa pièce nomme les travaux", async () => {
      const nom = `Terrasse ${Date.now()}`;
      const cliente = await clientsRepo.creerClient(pro.ctx, { nom: `Garnier ${Date.now()}`, civilite: "mme", adresse: "4 rue des Tilleuls, 44000 Nantes", telephone: "06 79 98 45 15" });
      const chantier = await chantiersRepo.creerChantier(pro.ctx, { nom, clientId: cliente.id, adresseChantier: "4 rue des Tilleuls, 44000 Nantes" });
      const facture = await creerFactureSansDevis(pro.ctx, chantier.id);
      for (const [taux, libelle, prix] of [["10.00", "Pose de la terrasse", "2000.00"], ["20.00", "Fourniture des lames", "500.00"]] as const) {
        const l = await ajouterLigneDeFacture(pro.ctx, facture.id, taux);
        if (!l.ok) throw new Error(`Montage : ligne refusée (${l.raison}).`);
        await majLigneDeFacture(pro.ctx, facture.id, l.ligne.id, { libelle, quantite: "1", prixUnitaire: prix });
      }
      await page.goto(`${BASE}/chantiers/${chantier.id}/facture`, { waitUntil: "networkidle" });
      const pastille = page.locator('[data-atlas="faire-une-facture-d-acompte"]');
      await pastille.waitFor({ timeout: 15_000 });
      await pastille.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-pastille.png` });
      await pastille.tap();
      const montant = page.locator('[data-atlas="montant-de-la-facture-d-acompte"]');
      await montant.waitFor({ timeout: 10_000 });
      // Rien d'office : la pièce née ne se reprend pas.
      assert.equal(await montant.inputValue(), "");
      await montant.fill("700");
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-feuille.png` });
      await page.locator('[data-atlas="tuile-moyen"][data-moyen="virement"]').tap();
      const lien = page.locator('[data-atlas="facture-d-acompte-du-reglement"]');
      await lien.waitFor({ timeout: 20_000 });
      const { rows } = await pool.query<{ numero: string; devis: string | null; travaux: string | null; ttc: string; tva: string }>(
        `SELECT f.numero, f.devis_numero AS devis, f.travaux, f.total_ttc::text AS ttc, f.total_tva::text AS tva
           FROM factures_d_acompte f JOIN paiements_facture p ON p.id = f.paiement_id WHERE p.facture_id = $1`,
        [facture.id]
      );
      assert.equal(rows.length, 1, "la base n'a pas la facture d'acompte");
      assert.deepEqual([rows[0]!.devis, rows[0]!.travaux, rows[0]!.ttc, rows[0]!.tva], [null, nom, "700.00", "75.00"]);
      assert.ok(((await lien.textContent()) ?? "").includes(rows[0]!.numero), "la ligne du règlement ne nomme pas sa pièce");
      await lien.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-faite-sans-devis.png` });
      await lien.tap();
      await page.waitForURL(/\/facture\/acompte\//, { timeout: 15_000 });
      await page.locator('[data-atlas="facture-d-acompte-faite"]').waitFor({ timeout: 15_000 });
      assert.ok(((await page.locator("main").textContent()) ?? "").includes(nom), "l'écran de la pièce ne nomme pas les travaux");
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-ecran-sans-devis.png` });

      // Ma TVA : l'acompte se déclare sous sa facture d'acompte, qu'elle nomme ; touché, il dit
      // qu'un acompte paie toute la facture (la fusion de la méthode des taux).
      const serre = (t: string | null) => (t ?? "").replace(/\s+/g, "");
      await page.goto(`${BASE}/termines/tva`, { waitUntil: "networkidle" });
      const auReleve = page.locator("main").getByText(`Acompte, facture n°`).filter({ hasText: rows[0]!.numero });
      await auReleve.first().waitFor({ timeout: 20_000 });
      await auReleve.first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-releve-sans-devis.png` });
      await page.goto(`${BASE}/termines/tva/collectee`, { waitUntil: "networkidle" });
      const piece = page.locator('[data-atlas="ligne-calculette"]', { hasText: rows[0]!.numero });
      await piece.waitFor({ timeout: 20_000 });
      // Son numéro seul, comme une facture : « Facture d'acompte » devant sortait de la colonne.
      const sous = (await piece.locator("td").first().locator("p").allTextContents()).map((t) => t.trim());
      assert.equal(sous[1], rows[0]!.numero, `la pièce ne se nomme pas par son numéro : « ${sous.join(" | ")} »`);
      // Le contrôle sait échouer : l'ancien libellé, posé dans la même colonne, en sort.
      // Sans fonction nommée dans la page : tsx la réécrit avec `__name`, que le navigateur n'a pas.
      const debords = await piece.locator("td").first().evaluate((td, ancien) => {
        const lignes = [...td.querySelectorAll("p")];
        const temoin = lignes[1]!.cloneNode() as HTMLElement;
        temoin.textContent = ancien;
        lignes[1]!.after(temoin);
        const lui = temoin.scrollWidth > temoin.clientWidth;
        temoin.remove();
        // Le nom passe à la ligne entre ses mots ; celui de l'essai finit par treize chiffres d'un seul tenant.
        const sortent = lignes.slice(1).filter((p) => p.scrollWidth > p.clientWidth).map((p) => `« ${p.textContent} » ${p.scrollWidth} px pour ${p.clientWidth}`);
        return { sortent, ancien: lui };
      }, `Facture d’acompte ${rows[0]!.numero}`);
      assert.equal(debords.ancien, true, "le témoin ne sort pas de sa colonne : la mesure ne mesure rien");
      assert.deepEqual(debords.sortent, [], "une ligne sous le nom sort de sa colonne");
      await piece.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-ma-tva-sans-devis.png` });
      await piece.locator('[role="button"]').first().click();
      const detail = piece.locator('xpath=following-sibling::tr[@data-atlas="detail-calculette"]').first();
      await detail.waitFor({ timeout: 10_000 });
      assert.equal(serre(await detail.textContent()), serre("Un acompte paie toute la facture, à proportion de ses taux : 21 % à 20 %, 79 % à 10 %."));
      await page.screenshot({ path: `${CAPTURES}/facture-d-acompte-ma-tva-sans-devis-touchee.png` });
    });

    await cas("sa 2 : au jour 1 de quatre, « Créer une facture » et son nom ; sa facture d'acompte faite, le planning le garde et Terminés ne l'a pas", async () => {
      const nom = `Terrasse au jour 1 ${Date.now()}`;
      const nomCliente = `Garnier ${Date.now()}`;
      const cliente = await clientsRepo.creerClient(pro.ctx, { nom: nomCliente, civilite: "mme", adresse: "4 rue des Tilleuls, 44000 Nantes", telephone: "06 79 98 45 16" });
      const chantier = await chantiersRepo.creerChantier(pro.ctx, { nom, clientId: cliente.id, adresseChantier: "4 rue des Tilleuls, 44000 Nantes", dureeDemiJournees: 8 });
      await prixRepo.ajouterLignePrix(pro.ctx, chantier.id, "Pose de la terrasse", "2000.00", { quantite: "1", prixUnitaire: "2000.00", tauxTva: "10.00" });
      await devisRepo.envoyerDevis(pro.ctx, (await devisRepo.getOuCreerDevisBrouillon(pro.ctx, chantier.id)).id);
      const aujourdHui = jourIso(new Date());
      await chantiersRepo.planifierChantier(pro.ctx, chantier.id, aujourdHui, { demi: "matin" });
      const { rows: poses } = await pool.query<{ dernier: string; n: number }>(
        "SELECT max(jour)::text AS dernier, count(*)::int AS n FROM creneaux_chantier WHERE chantier_id = $1",
        [chantier.id]
      );
      assert.equal(poses[0]?.n, 8, "le chantier n'est pas posé sur huit demi-journées : le montage ne mesure rien");
      const dernier = poses[0]!.dernier;
      assert.ok(dernier > aujourdHui, "son dernier jour n'est pas après aujourd'hui");

      // Son chemin : Terminés, « Créer une facture », son nom, « Faire la facture ».
      await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
      await page.click('[data-atlas="creer-une-facture"]');
      await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15_000 });
      await page.waitForLoadState("networkidle");
      await page.fill('input[placeholder="Bernard"]', nomCliente);
      await page.waitForSelector('[data-atlas="client-reconnu"]', { timeout: 15_000 });
      await page.click('[data-atlas="action-facture-directe"]');
      await page.waitForURL(new RegExp(`/chantiers/${chantier.id}/facture$`), { timeout: 20_000 });
      await page.locator('[data-atlas="envoyer-la-facture"]').waitFor({ timeout: 20_000 });
      const texte = (await page.locator("main").textContent()) ?? "";
      assert.ok(texte.includes(`Travaux réalisés le ${jourLisible(dernier)}`), `sa facture ne propose pas son dernier jour (${jourLisible(dernier)})`);
      await page.screenshot({ path: `${CAPTURES}/la-2-sa-facture-au-jour-1.png` });

      const pastille = page.locator('[data-atlas="faire-une-facture-d-acompte"]');
      await pastille.scrollIntoViewIfNeeded();
      await pastille.tap();
      const montant = page.locator('[data-atlas="montant-de-la-facture-d-acompte"]');
      await montant.waitFor({ timeout: 10_000 });
      await montant.fill("700");
      await page.locator('[data-atlas="tuile-moyen"][data-moyen="virement"]').tap();
      await page.locator('[data-atlas="facture-d-acompte-du-reglement"]').waitFor({ timeout: 20_000 });

      const { rows } = await pool.query<{ termine: string | null }>("SELECT termine_at::text AS termine FROM chantiers WHERE id = $1", [chantier.id]);
      assert.equal(rows[0]?.termine, null, "sa facture ouverte au jour 1 l'a déclaré terminé");

      await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
      const auPlanning = page.getByRole("button", { name: `Ouvrir le chantier ${nom}` }).first();
      await auPlanning.waitFor({ timeout: 15_000 });
      await auPlanning.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/la-2-le-planning-le-garde.png` });

      await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="creer-une-facture"]').waitFor({ timeout: 15_000 });
      assert.equal(await page.locator(`[id="chantier-${chantier.id}"]`).count(), 0, "il est déjà dans Terminés");
      await page.screenshot({ path: `${CAPTURES}/la-2-terminés-ne-l-a-pas.png` });
    });
  } finally {
    await navigateur.close();
    await pool.end();
  }
  if (echecs > 0) {
    console.error(`\n✗ ${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\n✅ La facture d'acompte se fait sous l'acompte et part comme une facture.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
