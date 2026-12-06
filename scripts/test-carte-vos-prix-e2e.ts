// LA CARTE « VOS PRIX », SUR L'ACCUEIL D'UN COMPTE SANS PRIX.
//
// Son idée et son oui du 6 décembre 2026
// (`appli/soignee/vos-prix-a-l-accueil.html`) : *« remplissez vos prix pour
// pouvoir commencer à faire vos devis à la dictée »*. La règle validée : elle
// se montre tant qu'aucun prix n'est posé, « Plus tard » la cache jusqu'à la
// prochaine ouverture, un prix posé l'éteint pour de bon.
//
// Ce que la suite joue, par la porte qu'il emprunte (`CLAUDE.md` §5 quater) :
//   · un compte neuf la voit, au-dessus de la visite guidée ;
//   · « Remplir mes prix » ouvre Mes tarifs, et ne l'éteint pas ;
//   · « Plus tard » la retire, elle ne revient pas au rechargement, et revient
//     dans une nouvelle ouverture du navigateur ;
//   · un tarif posé l'éteint.
//
// **Le serveur de ces suites traverse la RLS** : un compte neuf y voit les
// tarifs du jeu de démonstration. Que la carte se montre ici prouve donc aussi
// que le prix d'une autre entreprise ne l'éteint pas (`aDejaUnPrix`).
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Browser, Page } from "playwright";
import { creerSonCompte } from "../src/server/repositories/creation-compte";
import { documentsAAccepter, enregistrerAcceptations } from "../src/server/repositories/documents-legaux";
import { ADRESSE } from "./_adresse";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;
const MOT_DE_PASSE = "trois-mots-tres-courts";
const CARTE = '[data-atlas="carte-vos-prix"]';
const VISITE = '[data-atlas="carte-visite"]';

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

/** Un compte neuf, conditions acceptées, prêt à entrer. */
async function compteNeuf(suffixe: string) {
  const email = `carte-vos-prix-${suffixe}-${Date.now()}@essai.local`;
  const compte = await creerSonCompte({
    civilite: "mr",
    prenom: "Lucien",
    nom: "Vidal",
    email,
    motDePasse: MOT_DE_PASSE,
    entreprise: `Jardins Vidal ${suffixe}`,
    forme: "EI",
    tva: "franchise",
  });
  assert.ok(compte.ok, `le compte d'essai n'a pas pu être créé : ${compte.ok ? "" : compte.refus}`);
  const aAccepter = await documentsAAccepter(compte.utilisateurId);
  if (aAccepter.length > 0) {
    await enregistrerAcceptations(
      compte.utilisateurId,
      aAccepter.map((d) => d.id),
      { adresseIp: "127.0.0.1", agentUtilisateur: "suite d'essai", formuleAcceptee: null }
    );
  }
  return { email, entrepriseId: compte.entrepriseId };
}

async function entrer(page: Page, email: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', MOT_DE_PASSE);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="compteur"]').waitFor({ state: "visible", timeout: 30_000 });
}

async function recharger(page: Page) {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="compteur"]').waitFor({ state: "visible", timeout: 30_000 });
}

/** Une ouverture neuve du navigateur : aucun témoin de session ne survit. */
async function ouvrir(navigateur: Browser, email: string) {
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  await entrer(page, email);
  return { contexte, page };
}

async function main() {
  console.log("=== La carte « Vos prix » sur l'accueil ===\n");
  const neuf = await compteNeuf("neuf");
  const plusTard = await compteNeuf("plus-tard");
  const tarife = await compteNeuf("tarife");
  const navigateur = await lancerNavigateur();

  try {
    await cas("un compte neuf la voit, au-dessus de la visite, et « Remplir mes prix » ouvre Mes tarifs", async () => {
      const { contexte, page } = await ouvrir(navigateur, neuf.email);
      await page.locator(CARTE).waitFor({ state: "visible", timeout: 30_000 });
      const prix = await page.locator(CARTE).boundingBox();
      const visite = await page.locator(VISITE).boundingBox();
      assert.ok(prix && prix.height > 1 && visite && visite.height > 1, "les cartes ne se mesurent pas : rien n'a été éprouvé");
      assert.ok(prix.y < visite.y, "« Vos prix » ne se pose pas au-dessus de la visite");
      // Les deux se serrent, comme sur la planche : douze pixels.
      assert.equal(Math.round(visite.y - (prix.y + prix.height)), 12, "l'écart entre les deux cartes n'est pas celui de la planche");

      await Promise.all([
        page.waitForURL(`${BASE}/reglages/tarifs`, { timeout: 30_000 }),
        page.locator('[data-atlas="carte-vos-prix-remplir"]').click(),
      ]);
      // Ouvrir Mes tarifs sans rien saisir laisse la question entière.
      await recharger(page);
      assert.equal(await page.locator(CARTE).count(), 1, "ouvrir Mes tarifs a éteint la carte sans aucun prix posé");
      await contexte.close();
    });

    await cas("« Plus tard » la retire jusqu'à la prochaine ouverture", async () => {
      const premiere = await ouvrir(navigateur, plusTard.email);
      await premiere.page.locator(CARTE).waitFor({ state: "visible", timeout: 30_000 });
      await premiere.page.locator('[data-atlas="carte-vos-prix-plus-tard"]').click();
      await premiere.page.locator(CARTE).waitFor({ state: "detached", timeout: 10_000 });
      await recharger(premiere.page);
      assert.equal(await premiere.page.locator(CARTE).count(), 0, "remise à plus tard, la carte revient au rechargement");
      // Seule, la visite reprend sa place sous l'en-tête : vingt-huit pixels.
      const marge = await premiere.page.locator(VISITE).evaluate((n) => getComputedStyle(n).marginTop);
      assert.equal(marge, "28px", "la visite reste serrée contre une carte partie");
      await premiere.contexte.close();

      const seconde = await ouvrir(navigateur, plusTard.email);
      await seconde.page.locator(CARTE).waitFor({ state: "visible", timeout: 30_000 });
      await seconde.contexte.close();
    });

    await cas("un tarif posé l'éteint pour de bon", async () => {
      const { contexte, page } = await ouvrir(navigateur, tarife.email);
      await page.locator(CARTE).waitFor({ state: "visible", timeout: 30_000 });
      await pool.query(
        `INSERT INTO tarifs (entreprise_id, intitule, prix, unite) VALUES ($1, 'Main d''œuvre', 220, 'jour/homme')`,
        [tarife.entrepriseId]
      );
      await recharger(page);
      assert.equal(await page.locator(CARTE).count(), 0, "un tarif posé n'éteint pas la carte");
      await contexte.close();
    });
  } finally {
    await navigateur.close();
    for (const c of [neuf, plusTard, tarife]) {
      await pool.query(`DELETE FROM entreprises WHERE id = $1`, [c.entrepriseId]);
      await pool.query(`DELETE FROM users WHERE email = $1`, [c.email]);
    }
    await pool.end();
  }

  console.log("");
  console.log(`La carte « Vos prix » : ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch((fin) => console.error("la base ne s'est pas refermée :", fin));
  process.exit(1);
});
