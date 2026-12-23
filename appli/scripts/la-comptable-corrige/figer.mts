// Fige les VRAIS écrans de `appli/soignee/la-comptable-corrige.html` : le
// dossier arrêté que la comptable vérifie ligne à ligne, un ticket ouvert et sa
// photo, ses achats du dossier en cours, et chez le patron Mes dossiers, la
// feuille des catégories et Numéros de compte (sa réponse du 23 décembre 2026 :
// « Oui » à la maquette).
//
// Un compte d'essai se crée (rien ne se vide), sans banque : un garage lu
// 148,00 € quand son ticket dit 48,00 €, rangé en Matériaux et plants.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/la-comptable-corrige/figer.mts <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { hash } from "bcryptjs";
import { sql } from "drizzle-orm";
import { Client } from "pg";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../../../src/server/repositories/factures";
import { creerAchatTva } from "../../../src/server/repositories/achats-tva";
import { arreterLeDossier } from "../../../src/server/dossier-comptable";
import { listerDossiers } from "../../../src/server/repositories/dossiers-comptables";
import { accesDeLEntreprise, demanderUnCodeComptable, entrerAvecLeCode, inviterUnComptable } from "../../../src/server/repositories/acces-comptables";
import { empreinteDuCode } from "../../../src/server/empreinte-du-code";
import { COOKIE_COMPTABLE } from "../../../src/server/session-comptable";
import { getEnv } from "../../../src/server/env";
import { db, pool } from "../../../src/server/db/client";
import { CLES_COMPTA, intituleDuCompte, nomCategorie, numeroDuCompte } from "../../../src/lib/categories-comptables";
import { enregistrerObjet } from "../../../src/server/storage";
import { BASE, corps, feuilles, lancer } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const marque = Date.now();
const email = `planche-corrige-${marque}@cause.test`;
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo", siret: "12345678900012" }, { email });
const ctx = { utilisateurId, entrepriseId: entreprise.id };
const nav = await lancer();

/** Le ticket tel qu'il est sur le papier, photographié : c'est lui qui a raison. */
const LIGNES = [
  ["GARAGE DU PONT", null],
  ["Entretien et réparation", null],
  ["28/11/2026   10:42", null],
  ["", null],
  ["Vidange", "26,00"],
  ["Filtre à huile", "14,00"],
  ["", null],
  ["Total HT", "40,00"],
  ["TVA 20 %", "8,00"],
  ["TOTAL TTC", "48,00 €"],
  ["Carte bancaire", "48,00 €"],
] as const;
const atelier = await nav.newPage({ viewport: { width: 280, height: 330 }, deviceScaleFactor: 2 });
await atelier.setContent(
  `<body style="margin:0;background:#8d8577;display:grid;place-items:center;height:330px"><div style="width:228px;background:#fbfaf6;padding:14px 16px;font:13px/1.45 ui-monospace,Consolas,monospace;color:#26241f;transform:rotate(-1.2deg);box-shadow:0 6px 18px rgba(0,0,0,.35)">${LIGNES.map(
    ([g, d], i) => `<div style="display:flex;justify-content:${d ? "space-between" : "center"};min-height:8px;${i === 0 || i === 9 ? "font-weight:700;font-size:15px" : ""}"><span>${g}</span>${d ? `<span>${d}</span>` : ""}</div>`
  ).join("")}</div></body>`
);
const photo = await enregistrerObjet(`entreprises/${entreprise.id}/tickets`, await atelier.screenshot({ type: "png" }), ".png", "image/png");
await atelier.close();

const quand = new Date("2026-11-24T10:00:00Z");
const c = await clientsRepo.creerClient(ctx, { nom: "Mme Durand", telephone: "0612345678" });
const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Taille de haie", clientId: c.id });
await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie", "1000");
await devisRepo.envoyerDevis(ctx, (await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id)).id);
await emettreFacture(ctx, (await terminerChantier(ctx, chantier.id, quand)).id, quand);
const achat = (dateAchat: string, fournisseur: string, totalTtc: number, tvaTicket: number, nature: "materiel" | "carburant", photoCle: string | null = null) =>
  creerAchatTva(ctx, { dateAchat, fournisseur, totalTtc, tauxTva: 20, tvaTicket, nature, vehicule: nature === "carburant" ? "utilitaire" : null, saisie: photoCle ? "scan" : "main", photoCle, moyenPaiement: "carte" });
await achat("2026-11-12", "Point P", 86.4, 14.4, "materiel");
await achat("2026-11-19", "Station du Val", 62.4, 10.4, "carburant");
await achat("2026-11-28", "Garage du Pont", 148, 24.67, "materiel", photo.storageKey);
const arret = await arreterLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant: new Date() });
if (!arret.ok) throw new Error(`Le dossier ne s'arrête pas : ${arret.raison}`);
const novembre = (await listerDossiers(ctx)).find((d) => d.du === "2026-11-01")!;
// En décembre, le même garage : c'est lui qui montrera ce que Cause a retenu.
await achat("2026-12-04", "Point P", 54, 9, "materiel");
await achat("2026-12-14", "Garage du Pont", 96, 16, "materiel");

// Sa comptable : invitée, puis entrée par un code que la planche pose elle-même.
const cabinet = `comptable-${marque}@cabinet.test`;
const invite = await inviterUnComptable(ctx, { email: cabinet, nom: "Claire Martin" }, `${BASE}/comptable/connexion`);
if (!invite.ok) throw new Error(invite.raison);
await demanderUnCodeComptable(cabinet, new Date());
await db.transaction(async (tx) => {
  await tx.execute(sql`SELECT set_config('app.comptable_email', ${cabinet}, true)`);
  await tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode("424242", cabinet, getEnv().authSecret)}`);
});
const entree = await entrerAvecLeCode(cabinet, "424242", new Date());
if (!entree.ok) throw new Error(entree.raison);
const acces = (await accesDeLEntreprise(ctx)).personnes[0]!.id;

// Le mot de passe sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
const motDePasse = `planche-${utilisateurId}`;
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();
await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
await proprietaire.end();

try {
  const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await contexte.addCookies([{ name: COOKIE_COMPTABLE, value: entree.jeton, url: BASE }]);
  const page = await contexte.newPage();
  const ouvrir = async (adresse: string, repere: string) => {
    await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
      const cases = page.locator('input[type="checkbox"]');
      for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
      await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(800);
      await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
    }
    await page.locator(repere).first().waitFor({ timeout: 60_000 }).catch(async (e: unknown) => {
      throw new Error(`${adresse} n'est pas venu : arrêté sur ${page.url()}, « ${(await page.innerText("body")).slice(0, 300)} »`, { cause: e });
    });
    await page.waitForTimeout(900);
  };
  const figer = async (nom: string) => {
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
  };

  // ─── Chez elle ───
  await ouvrir(`/comptable/clients/${acces}/${novembre.id}/verifier`, '[data-atlas="lignes-du-comptable"]');
  await figer("liste");
  await page.locator('[data-atlas="ligne-du-comptable"]', { hasText: "Garage du Pont" }).locator('[data-atlas="ouvrir-justificatif"]').click();
  await page.waitForTimeout(500);
  await figer("ticket");
  await page.locator('[data-atlas="onglet-origine"]').click();
  await page.waitForTimeout(900);
  await figer("ticket-photo");
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  // L'intitulé de chaque numéro : la feuille des catégories ne montre que le nom.
  const { situation, choisis } = await entreprisesRepo.numerosDesComptes(ctx);
  writeFileSync(
    `${S}/comptes.data.json`,
    JSON.stringify(
      Object.fromEntries(
        CLES_COMPTA.map((cle) => {
          const numero = numeroDuCompte(cle, situation, choisis);
          return [cle, { nom: nomCategorie(cle), numero, intitule: intituleDuCompte(numero) ?? "" }];
        })
      )
    )
  );
  await ouvrir(`/comptable/clients/${acces}/en-cours?rangee=achats`, '[data-atlas="rangee-achats"]');
  await figer("en-cours-achats");

  // ─── Chez lui ───
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 90_000 });
  await ouvrir("/termines/comptable/dossiers", '[data-atlas="dossier-range"]');
  await figer("mes-dossiers");
  await ouvrir("/reglages/comptes", '[data-atlas="comptes-situation"]');
  await figer("comptes");
  await page.locator('[data-atlas="compte-entretien"]').click();
  await page.waitForTimeout(700);
  await figer("feuille-numero");
  await ouvrir("/termines/comptable/2026-12", '[data-atlas="releve"]');
  await figer("releve");
  await page.locator('[data-atlas="ligne-du-releve"]', { hasText: "Garage du Pont" }).click();
  await page.waitForTimeout(700);
  await figer("feuille-categories");
  console.log(`Figé : ${S}`);
} finally {
  await nav.close();
  await pool.end();
}
