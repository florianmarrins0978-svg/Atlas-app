// Fige les VRAIS écrans des quatre planches de `appli/soignee/sans-banque-suite.html`
// (son « 2 ok » du 21 décembre 2026, `TODO.md`) : « Payé par » sur un ticket
// déjà saisi, la catégorie d'un ticket « Autre » sans banque, les factures de
// fournisseurs, et la carte d'un ticket rejeté dans Mes dossiers. `CLAUDE.md`
// §3 bis : la planche se pose sur le vrai écran figé, seul le changement s'y
// ajoute (`composer.mjs`).
//
// Deux comptes d'essai se créent (rien ne se vide) :
//   « Atelier Démo », SANS banque : novembre arrêté avec deux tickets écrits à
//   la main, dont Point P que sa comptable rejette faute de photo ; décembre en cours avec trois tickets
//   (un sans « Payé par », un « Autre ») et une facture de fournisseur reçue ;
//   « Atelier Banque », AVEC des lignes de banque : seule sa feuille des
//   catégories sert, celle qu'un ticket « Autre » ouvrirait.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/sans-banque-suite/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import { creerAchatTva } from "../../../src/server/repositories/achats-tva";
import { ajouterDevisRecu, creerSociete, poserTotauxDuDevisRecu } from "../../../src/server/repositories/fournisseurs-partenaires";
import { arreterLeDossier } from "../../../src/server/dossier-comptable";
import { listerDossiers } from "../../../src/server/repositories/dossiers-comptables";
import { creerLienComptable, poserVerdictParJeton } from "../../../src/server/repositories/verification-comptable";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const maintenant = new Date();
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();

async function compte(nom: string) {
  const email = `planche-suite-${nom.toLowerCase().replace(/\W+/g, "-")}-${Date.now()}@cause.test`;
  const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom }, { email });
  const motDePasse = `planche-${utilisateurId}`;
  // Sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
  await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
  return { email, motDePasse, ctx: { utilisateurId, entrepriseId: entreprise.id } };
}

// ─── « Atelier Démo », sans banque ───────────────────────────────────────────
const demo = await compte("Atelier Démo");
const ctx = demo.ctx;
const achat = (dateAchat: string, fournisseur: string, totalTtc: number, tvaTicket: number, nature: "materiel" | "carburant" | "autre", moyenPaiement: "carte" | "especes" | null) =>
  creerAchatTva(ctx, { dateAchat, fournisseur, totalTtc, tauxTva: 20, tvaTicket, nature, saisie: "main", moyenPaiement });
const pointP = await achat("2026-11-12", "Point P", 86.4, 14.4, "materiel", "carte");
await achat("2026-11-20", "Station du Val", 62.35, 10.39, "carburant", "carte");
const arret = await arreterLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant });
if (!arret.ok) throw new Error(`Novembre ne s'arrête pas : ${arret.raison}`);
const [novembre] = await listerDossiers(ctx);
const lien = await creerLienComptable(ctx, novembre!.id, maintenant);
if (!lien.ok) throw new Error("Le lien de sa comptable ne se crée pas.");
const rejet = await poserVerdictParJeton(lien.jeton, pointP.id, "rejete", "Il manque la photo du ticket");
if (!rejet.ok) throw new Error(`Le rejet de Point P est refusé : ${JSON.stringify(rejet)}`);

await achat("2026-12-03", "Leroy Merlin", 54, 9, "materiel", "carte");
// Saisi sans dire comment il a été payé : « Paiement non dit », comme ses trois tickets d'avant.
await achat("2026-12-09", "Quincaillerie Moreau", 143.2, 23.87, "materiel", null);
// « Autre » : au 471, À classer, que rien ne change après.
await achat("2026-12-15", "Bricoman", 38.9, 6.48, "autre", "carte");
const pepiniere = await creerSociete(ctx, "fournisseur", "Pépinière des Coteaux");
const facture = await ajouterDevisRecu(ctx, pepiniere.id, { nom: "Arbustes, chantier Durand", fichierCle: `planche/${ctx.entrepriseId}/facture.pdf`, fichierNom: "facture-pepiniere.pdf", nature: "pdf", genre: "facture" });
await poserTotauxDuDevisRecu(ctx, facture.id, { totalHt: "1041.67", totalTtc: "1250.00" }, null);

// ─── « Atelier Banque » : ses lignes, dans le contexte de l'entreprise (la RLS refuse sinon) ──
const banque = await compte("Atelier Banque");
await proprietaire.query("BEGIN");
await proprietaire.query("SELECT set_config('app.entreprise_id', $1, true)", [banque.ctx.entrepriseId]);
const LIGNES: [string, string, number, string][] = [
  ["2026-12-05", "CB LE RELAIS", 28.6, "Le Relais"],
  ["2026-12-11", "CB BRICOMAN", 38.9, "Bricoman"],
];
let posees = 0;
for (const [i, [jour, libelle, montant, contrepartie]] of LIGNES.entries()) {
  const r = await proprietaire.query(
    `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, contrepartie, libelle) VALUES ($1, $2, $3, $4, 'sortie', $5, $6)`,
    [banque.ctx.entrepriseId, `PLANCHE-SUITE-${i}`, jour, montant, contrepartie, libelle]
  );
  posees += r.rowCount ?? 0;
}
await proprietaire.query("COMMIT");
await proprietaire.end();
if (posees !== LIGNES.length) throw new Error(`${posees} lignes posées sur ${LIGNES.length} : la RLS en a refusé.`);
for (const c of [demo, banque]) {
  const { rows } = await pool.query("SELECT public.verifier_mot_de_passe($1, $2) AS id", [c.email, c.motDePasse]);
  if (rows[0]?.id !== c.ctx.utilisateurId) throw new Error(`Le mot de passe du compte d'essai ${c.email} ne se vérifie pas en base.`);
}
await pool.end();

const nav = await lancer();
async function entrer(c: { email: string; motDePasse: string }) {
  const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await contexte.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill('input[name="email"]', c.email);
  await page.fill('input[name="password"]', c.motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 90_000 }).catch(() => {});
  await page.waitForLoadState("networkidle");
  if (page.url().includes("/login")) throw new Error(`La connexion de ${c.email} est refusée : « ${(await page.innerText("body")).replace(/\s+/g, " ").slice(0, 400)} »`);
  for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
    const cases = page.locator('input[type="checkbox"]');
    for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
    await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
  }
  const ouvrir = async (adresse: string, repere: string) => {
    await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    if (page.url().includes("/documents-legaux")) {
      await page.getByRole("button", { name: /^accepter$/i }).click();
      await page.waitForURL((u: URL) => !u.pathname.startsWith("/documents-legaux"), { timeout: 60_000 });
      await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    }
    await page.locator(repere).first().waitFor({ timeout: 60_000 }).catch(async (e: unknown) => {
      throw new Error(`${adresse} n'est pas venu : arrêté sur ${page.url()}, « ${(await page.innerText("body")).slice(0, 300)} »`, { cause: e });
    });
    await page.waitForTimeout(800);
  };
  const figer = async (nom: string, pleine = true) => {
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: pleine });
  };
  return { page, contexte, ouvrir, figer };
}

try {
  const lui = await entrer(demo);
  await lui.ouvrir("/termines/tva", '[data-atlas="ligne-achat"]');
  writeFileSync(`${S}/css.txt`, await feuilles(lui.page, lui.contexte));
  await lui.figer("1-tva");
  // La feuille d'un achat, remplie comme un ticket déjà saisi : celle qu'il rouvrirait.
  const feuilleRemplie = async (nom: string, t: { ou: string; jour: string; total: string; moyen: string | null }) => {
    await lui.ouvrir("/termines/tva", '[data-atlas="ligne-achat"]');
    await lui.page.getByRole("button", { name: /écrire à la main/i }).click();
    await lui.page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ timeout: 30_000 });
    await lui.page.fill('input[placeholder="Station, magasin…"]', t.ou);
    await lui.page.fill('input[type="date"]', t.jour);
    await lui.page.locator('[data-atlas="nature-achat"] button', { hasText: /matériel/i }).first().click();
    await lui.page.fill('input[placeholder="0,00 €"]', t.total);
    if (t.moyen) await lui.page.locator(`[data-atlas="moyen-achat"] [data-moyen="${t.moyen}"]`).click();
    await lui.page.waitForTimeout(900);
    await lui.figer(nom, false);
  };
  await feuilleRemplie("2-feuille", { ou: "Quincaillerie Moreau", jour: "2026-12-09", total: "143,20", moyen: null });
  await feuilleRemplie("7-feuille-point-p", { ou: "Point P", jour: "2026-11-12", total: "86,40", moyen: "carte" });
  await lui.ouvrir("/termines/comptable/2026-12", '[data-atlas="releve"]');
  await lui.figer("3-releve");
  await lui.ouvrir("/reglages/fournisseurs", '[data-atlas="societe"]');
  await lui.page.locator('[data-atlas="societe"]').first().click();
  await lui.page.locator('[data-atlas="partie-factures"]').first().click();
  await lui.page.locator('[data-atlas="facture-recue"]').first().waitFor({ timeout: 30_000 });
  await lui.page.waitForTimeout(800);
  await lui.figer("4-fournisseur");
  await lui.ouvrir("/termines/comptable/dossiers", '[data-atlas="mes-dossiers"], main');
  await lui.figer("5-dossiers");

  const autre = await entrer(banque);
  await autre.ouvrir("/termines/comptable/2026-12", '[data-atlas="releve"]');
  await autre.page.locator('[data-atlas="ligne-du-releve"]', { hasText: "BRICOMAN" }).first().click();
  await autre.page.locator('[data-atlas="feuille-categories"]').waitFor({ timeout: 30_000 });
  await autre.page.waitForTimeout(900);
  await autre.figer("6-categories", false);
  console.log(`Figé : ${S} (${demo.email}, ${banque.email})`);
} finally {
  await nav.close();
}
