// Fige le vrai écran « Pour mon comptable » SANS BANQUE pour la planche
// `appli/soignee/dossier-sans-banque.html` (sa règle du 20 décembre 2026 :
// « Même si j'ai pas de banque reliée, le dossier comptable doit pouvoir se
// remplir manuellement »). `CLAUDE.md` §3 bis : la planche se pose sur le vrai
// écran figé.
//
// Un compte d'essai se crée (rien ne se vide) : aucune banque, deux factures
// payées (un chèque, un virement notés à la main), une en attente, trois
// tickets saisis dans Ma TVA. C'est son cas : tout est saisi, rien n'arrive
// par la banque. Sa comptable y entre par sa porte (invitation, code,
// session) : « autant elle que moi ».
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/dossier-sans-banque/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../../../src/server/repositories/factures";
import { noterPaiement } from "../../../src/server/repositories/paiements-facture";
import { creerAchatTva } from "../../../src/server/repositories/achats-tva";
import { comptableDeLaSession, demanderUnCodeComptable, entrerAvecLeCode, inviterUnComptable } from "../../../src/server/repositories/acces-comptables";
import { empreinteDuCode } from "../../../src/server/empreinte-du-code";
import { COOKIE_COMPTABLE } from "../../../src/server/session-comptable";
import { getEnv } from "../../../src/server/env";
import { db } from "../../../src/server/db/client";
import { sql } from "drizzle-orm";
import { jourIso } from "../../../src/lib/jour";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const email = `planche-sans-banque-${Date.now()}@cause.test`;
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email });
const ctx = { utilisateurId, entrepriseId: entreprise.id };
const motDePasse = `planche-${utilisateurId}`;
const maintenant = new Date();
// Comptés en jours depuis aujourd'hui : une date en dur sortirait du dossier en cours.
const jour = (ilYa: number) => jourIso(new Date(maintenant.getTime() - ilYa * 86_400_000));

async function facture(client: string, prestation: string, ht: string) {
  const c = await clientsRepo.creerClient(ctx, { nom: client, telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: prestation, clientId: c.id });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, prestation, ht);
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  return emettreFacture(ctx, (await terminerChantier(ctx, chantier.id, maintenant)).id, maintenant);
}
const durand = await facture("Mme Durand", "Taille de haie", "1000.00");
const petit = await facture("M. Petit", "Élagage", "450.00");
await facture("Mme Roux", "Tonte", "180.00");
for (const [f, moyen] of [[durand, "cheque"], [petit, "virement"]] as const) {
  const r = await noterPaiement(ctx, f.id, { date: jour(0), montant: String(f.totalTtc), moyen });
  if (!r.ok) throw new Error(`Le règlement de ${f.numeroCommercial} est refusé : ${JSON.stringify(r)}`);
}
for (const t of [
  { ilYa: 6, fournisseur: "LEROY MERLIN", totalTtc: 120, tvaTicket: 20, nature: "materiel" as const },
  { ilYa: 4, fournisseur: "STATION DU VAL", totalTtc: 62.35, tvaTicket: 10.39, nature: "carburant" as const, vehicule: "utilitaire" as const },
  { ilYa: 2, fournisseur: "QUINCAILLERIE MOREAU", totalTtc: 143.2, tvaTicket: 23.87, nature: "materiel" as const },
]) {
  await creerAchatTva(ctx, { dateAchat: jour(t.ilYa), fournisseur: t.fournisseur, totalTtc: t.totalTtc, tauxTva: 20, tvaTicket: t.tvaTicket, nature: t.nature, vehicule: "vehicule" in t ? t.vehicule : null, saisie: "main" });
}

// Sa comptable, par la porte : l'invitation, un code (celui de l'e-mail se
// pose ici sous sa politique, comme `scripts/test-acces-comptables-db.ts`),
// puis la session que le code ouvre.
const cabinet = `cabinet-${Date.now()}@cause.test`;
const invite = await inviterUnComptable(ctx, { email: cabinet, nom: "Claire Martin" }, `${BASE}/comptable/connexion`);
if (!invite.ok) throw new Error(`L'invitation de la comptable est refusée : ${JSON.stringify(invite)}`);
await demanderUnCodeComptable(cabinet, maintenant);
await db.transaction(async (tx) => {
  await tx.execute(sql`SELECT set_config('app.comptable_email', ${cabinet}, true)`);
  await tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode("424242", cabinet, getEnv().authSecret)}`);
});
const entree = await entrerAvecLeCode(cabinet, "424242", maintenant);
if (!entree.ok) throw new Error(`La comptable n'entre pas : ${JSON.stringify(entree)}`);
const clients = (await comptableDeLaSession(entree.jeton))?.clients ?? [];
if (clients.length !== 1) throw new Error(`La comptable voit ${clients.length} client, pas un.`);
const accesId = clients[0].accesId;

// Le mot de passe sous le propriétaire : `atlas_app` n'a aucun droit sur le condensat (migration 0064).
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();
await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
await proprietaire.end();
const { rows: verifie } = await pool.query("SELECT public.verifier_mot_de_passe($1, $2) AS id", [email, motDePasse]);
await pool.end();
if (verifie[0]?.id !== utilisateurId) throw new Error(`Le mot de passe du compte d'essai ${email} ne se vérifie pas en base.`);

const nav = await lancer();
const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await contexte.newPage();
async function ouvrir(adresse: string, repere: string) {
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
}
try {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 90_000 }).catch(() => {});
  await page.waitForLoadState("networkidle");
  if (page.url().includes("/login")) throw new Error(`La connexion du compte d'essai est refusée : « ${(await page.innerText("body")).replace(/\s+/g, " ").slice(0, 400)} »`);
  for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
    const cases = page.locator('input[type="checkbox"]');
    for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
    await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
  }
  await ouvrir("/termines/comptable", '[data-atlas="mes-dossiers"]');
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/1-ecran.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/1-ecran.png`, fullPage: true });
  await ouvrir("/termines/tva", '[data-atlas="releve-tva"], main');
  writeFileSync(`${S}/2-tva.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/2-tva.png`, fullPage: true });
  // La feuille d'un achat écrit à la main : c'est là que se dirait comment il a été payé.
  await page.getByRole("button", { name: /écrire à la main/i }).click();
  await page.locator('[data-atlas="ajouter-aux-achats"]').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(900);
  writeFileSync(`${S}/3-feuille.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/3-feuille.png` });
  // Chez sa comptable : le dossier en cours, ses trois rangées, puis les achats et les ventes.
  await contexte.addCookies([{ name: COOKIE_COMPTABLE, value: entree.jeton, url: BASE }]);
  for (const [nom, adresse] of [
    ["4-cabinet", `/comptable/clients/${accesId}/en-cours`],
    ["5-achats", `/comptable/clients/${accesId}/en-cours?rangee=achats`],
    ["6-ventes", `/comptable/clients/${accesId}/en-cours?rangee=ventes`],
  ] as const) {
    await ouvrir(adresse, "main");
    writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
    await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
  }
  console.log(`Figé : ${S} (${email}, ${cabinet})`);
} finally {
  await nav.close();
}
