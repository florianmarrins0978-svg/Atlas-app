// Fige le vrai écran « Numéros de compte » (Réglages) pour la planche
// `appli/soignee/numeros-du-comptable.html` : l'écran, puis sa feuille
// ouverte, dont la planche reprend le moule pour le fichier du comptable.
//
// Un compte d'essai se crée pour la planche (rien ne se vide) ; la connexion
// franchit l'acceptation des documents comme `voir-un-ecran.mts`. Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/numeros-du-comptable/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const email = `planche-comptes-${Date.now()}@cause.test`;
const { utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email });
// Le mot de passe se pose sous le propriétaire : `atlas_app` n'a aucun droit
// sur le condensat (migration 0064). `prouverIdentite` rend une session de
// preuve, pas un mot de passe : s'en servir ici faisait refuser la connexion.
const motDePasse = `planche-${utilisateurId}`;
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
const garder = async (nom: string) => writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
try {
  // Le formulaire ne se remplit qu'une fois la page hydratée : rempli avant,
  // il partait vide de son action et revenait « Email ou mot de passe incorrect ».
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 60_000 }).catch(() => {});
  await page.waitForLoadState("networkidle");
  if (page.url().includes("/login")) throw new Error(`La connexion du compte d'essai est refusée : « ${(await page.innerText("body")).replace(/\s+/g, " ").slice(0, 400)} »`);
  for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
    const cases = page.locator('input[type="checkbox"]');
    for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
    await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
  }
  // Les documents à accepter s'ouvrent au premier écran demandé : on les
  // accepte comme lui, d'un appui, puis on revient à l'écran voulu.
  await page.goto(`${BASE}/reglages/comptes`, { waitUntil: "networkidle" });
  if (page.url().includes("/documents-legaux")) {
    await page.getByRole("button", { name: /^accepter$/i }).click();
    await page.waitForURL((u: URL) => !u.pathname.startsWith("/documents-legaux"), { timeout: 60_000 });
    await page.goto(`${BASE}/reglages/comptes`, { waitUntil: "networkidle" });
  }
  // Un mur de plus que la connexion ne franchit pas se DIT : l'adresse et le
  // début de l'écran où l'on s'est arrêté.
  await page.locator('[data-atlas="compte-carburant"]').waitFor({ timeout: 30_000 }).catch(async (e: unknown) => {
    throw new Error(`L'écran des numéros n'est pas venu : arrêté sur ${page.url()}, « ${(await page.innerText("body")).slice(0, 300)} »`, { cause: e });
  });
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  await garder("1-comptes");
  await page.click('[data-atlas="compte-carburant"]');
  await page.locator('[data-atlas="feuille-compte"]').waitFor();
  await page.waitForTimeout(400);
  await garder("2-feuille");
} finally {
  await nav.close();
}
