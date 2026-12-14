// Fige le vrai écran « Pour mon comptable » pour la planche
// `appli/soignee/comptable-acces-porte.html` : la porte « Votre comptable » se
// pose dessus, sous « Mes dossiers justifiés » (CLAUDE.md §3 bis, 2 quinquies).
//
// Un compte d'essai se crée pour la planche (rien ne se vide), avec quelques
// lignes de banque de novembre et de décembre : sans elles, l'écran montre
// « Aucune banque reliée » à la place du dossier, et ce n'est pas le sien.
// Usage :
//   ATLAS_ADRESSE=http://localhost:3000 DATABASE_URL=… DATABASE_ADMIN_URL=… npx tsx appli/scripts/comptable-acces/figer.mts <dossier>
import { writeFileSync, mkdirSync } from "node:fs";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import { pool } from "../../../src/server/db/client";
import { Client } from "pg";
import { hash } from "bcryptjs";
import { lancer, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const email = `planche-comptable-${Date.now()}@cause.test`;
const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom: "Atelier Démo" }, { email });
const entrepriseId = entreprise.id;
const motDePasse = `planche-${utilisateurId}`;

// Les lignes du relevé, du mois en cours et du précédent, comptées en jours
// depuis aujourd'hui : une date en dur sortirait du dossier en cours.
const jour = (ilYa: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - ilYa);
  return d.toISOString().slice(0, 10);
};
const LIGNES: [number, string, number, "entree" | "sortie", string, string | null][] = [
  [40, "VIR DURAND", 1250, "entree", "Durand", "remboursement"],
  [36, "PRLV PRET CAMION", 412.5, "sortie", "Banque", "pret"],
  [31, "VIR PEPINIERE DES COTEAUX", 685.93, "sortie", "Pépinière des Coteaux", "fournisseur"],
  [12, "CB STATION DU VAL", 62.35, "sortie", "Station du Val", null],
  [10, "CB LE RELAIS", 28.6, "sortie", "Le Relais", null],
  [9, "PRLV PRET CAMION", 412.5, "sortie", "Banque", "pret"],
  [7, "VIR PETIT", 1694, "entree", "Petit", null],
  [5, "CB QUINCAILLERIE MOREAU", 143.2, "sortie", "Quincaillerie Moreau", null],
  [3, "PRLV URSSAF", 612, "sortie", "Urssaf", "impots"],
];

// Sous le propriétaire, qui n'a pas BYPASSRLS : le mot de passe d'abord
// (`atlas_app` n'a aucun droit sur le condensat, migration 0064), puis les
// lignes, dans le contexte de l'entreprise, faute de quoi la RLS les refuse.
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();
await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), utilisateurId]);
await proprietaire.query("BEGIN");
await proprietaire.query("SELECT set_config('app.entreprise_id', $1, true)", [entrepriseId]);
let posees = 0;
for (const [i, [ilYa, libelle, montant, sens, contrepartie, motif]] of LIGNES.entries()) {
  const r = await proprietaire.query(
    `INSERT INTO mouvements_bancaires (entreprise_id, cle, jour, montant, sens, contrepartie, libelle, justification, motif)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [entrepriseId, `PLANCHE-${i}`, jour(ilYa), montant, sens, contrepartie, libelle, motif ? "motif" : null, motif]
  );
  posees += r.rowCount ?? 0;
}
await proprietaire.query("COMMIT");
await proprietaire.end();
if (posees !== LIGNES.length) throw new Error(`${posees} lignes posées sur ${LIGNES.length} : la RLS en a refusé.`);
const { rows: verifie } = await pool.query("SELECT public.verifier_mot_de_passe($1, $2) AS id", [email, motDePasse]);
await pool.end();
if (verifie[0]?.id !== utilisateurId) throw new Error(`Le mot de passe du compte d'essai ${email} ne se vérifie pas en base.`);

const nav = await lancer();
const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await contexte.newPage();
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
  await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle", timeout: 180_000 });
  if (page.url().includes("/documents-legaux")) {
    await page.getByRole("button", { name: /^accepter$/i }).click();
    await page.waitForURL((u: URL) => !u.pathname.startsWith("/documents-legaux"), { timeout: 60_000 });
    await page.goto(`${BASE}/termines/comptable`, { waitUntil: "networkidle", timeout: 180_000 });
  }
  // Un mur que la connexion ne franchit pas se DIT : l'adresse et le début de l'écran.
  await page.locator('[data-atlas="mes-dossiers"]').waitFor({ timeout: 60_000 }).catch(async (e: unknown) => {
    throw new Error(`L'écran Pour mon comptable n'est pas venu : arrêté sur ${page.url()}, « ${(await page.innerText("body")).slice(0, 300)} »`, { cause: e });
  });
  await page.waitForTimeout(800);
  writeFileSync(`${S}/css.txt`, await feuilles(page, contexte));
  writeFileSync(`${S}/1-ecran.json`, JSON.stringify(await corps(page, contexte)));
  await page.screenshot({ path: `${S}/1-ecran.png`, fullPage: true });
  console.log(`Figé : ${S}/1-ecran.json (${email})`);
} finally {
  await nav.close();
}
