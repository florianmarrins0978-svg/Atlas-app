import assert from "node:assert/strict";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { jourDuPatron } from "./_jour-e2e";
import { daterLeChantier } from "./_dater-chantier-e2e";
import { ADRESSE } from "./_adresse";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { creerEnvoi } from "../src/server/repositories/envois-devis";
import { debutDeLaSaison } from "../src/lib/hivernage";
import { accepterEnSignant } from "./_signer-au-doigt";

// ═════════════════════════════════════════════════════════════════════════════
// LE DEVIS ACCEPTÉ QUI POSE UN ARROSAGE AUTOMATIQUE — sa demande du
// 26 décembre 2026, par la porte d'entrée (`CLAUDE.md` §5 quater).
//
// *« lorsque je rédige un devis avec un arrosage automatique et que ce devis
// est accepté, qu'automatiquement tu enregistres que c'est un client qui a un
// arrosage automatique et donc potentiellement un hivernage, et que
// l'application me le propose d'elle-même en temps et en heure. »*
//
// Le client signe sur SON lien, comme chez lui ; le patron ouvre ensuite sa
// fiche, ses coordonnées, puis Vos clients. Les règles de fond (le papier,
// l'acceptation défaite, sa réponse datée, l'autre entreprise, la saison au
// jour près) sont tenues sous la RLS par `test-hivernage-db.ts` ; ici, que ce
// que la base sait se voit à l'écran, sur les trois écrans qui en parlent.
//
// **La saison n'a pas d'horloge à figer côté serveur** : ce qui se vérifie
// dans Vos clients est la règle du jour où la suite tourne, goutte en saison,
// aucune hors saison. Les deux branches sont des règles vraies.
// ═════════════════════════════════════════════════════════════════════════════

const BASE = ADRESSE;
const ECRAN = devices["iPhone 13"];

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

async function main() {
  console.log("=== Le devis accepté qui pose un arrosage automatique ===\n");

  const [moi] = (
    await pool.query(
      `SELECT m.utilisateur_id, m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id
        WHERE u.email = 'demo@atlas.local' AND m.role = 'proprietaire' LIMIT 1`
    )
  ).rows;
  if (!moi) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const ctx = { utilisateurId: moi.utilisateur_id as string, entrepriseId: moi.entreprise_id as string };

  // **Son devis tel qu'il le rédige** : une ligne qui écrit le mot, envoyée.
  const nom = `M. Perrin ${Date.now()}`;
  const client = await clientsRepo.creerClient(ctx, { nom, telephone: "06 11 22 33 44" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: `Jardin de ${nom}`, clientId: client.id });
  await chantiersRepo.mettreAJourDureeEquipe(ctx, chantier.id, { dureePrevue: "1 jour" });
  await ajouterLignePrix(ctx, chantier.id, "Fourniture et pose d'un arrosage automatique, 3 réseaux", "2400.00");
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, devis.id);
  // Au-delà de ses 14 jours : la case de la demande écrite a sa suite à elle.
  const jour = jourDuPatron(-40);
  const envoi = await creerEnvoi(ctx, {
    chantierId: chantier.id,
    devisId: devis.id,
    canal: "sms",
    datesProposees: [jour],
    contenuDevis: nom,
  });

  const navigateur = await lancerNavigateur();
  const patron = await navigateur.newContext({ ...ECRAN });
  const page = await patron.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  const fiche = async () => {
    await page.goto(`${BASE}/clients/${client.id}`, { waitUntil: "networkidle" });
    // Le lien de SES coordonnées, et non son nom : enregistrer ses coordonnées
    // range à part la civilité que le nom portait (« M. »), et le titre change.
    await page.locator(`a[href="/clients/${client.id}/coordonnees"]`).waitFor({ timeout: 15_000 });
  };

  await cas("envoyé, sans réponse : sa fiche ne dit rien de son arrosage", async () => {
    await fiche();
    assert.equal(await page.locator('[data-atlas="question-arrosage"]').count(), 0);
    assert.equal(await page.locator('[data-atlas="question-hivernage"]').count(), 0, "un devis sans réponse n'a rien engagé");
  });

  const leClient = await navigateur.newContext({ ...ECRAN });
  const sienne = await leClient.newPage();

  await cas("le client signe sur son lien", async () => {
    await sienne.goto(`${BASE}/devis/${envoi.jeton}`, { waitUntil: "networkidle" });
    await sienne.locator(`input[name="choixDate"][value="${jour}"]`).check();
    await accepterEnSignant(sienne);
    await sienne.waitForSelector("text=Votre artisan est prévenu", { timeout: 15_000 });
    const lu = (await pool.query(`SELECT reponse FROM envois_devis WHERE id = $1`, [envoi.id])).rows[0];
    assert.equal(lu.reponse, "acceptee");
  });

  await cas("sa fiche sait qu'il a un arrosage, et ne demande que l'hivernage", async () => {
    await fiche();
    assert.equal(await page.locator('[data-atlas="question-arrosage"]').count(), 0, "elle redemande s'il a un arrosage");
    await page.locator('[data-atlas="question-hivernage"]').waitFor({ timeout: 10_000 });
    assert.ok(await page.getByText("Vous faites son hivernage ?").isVisible());
  });

  await cas("ses coordonnées cochent « Arrosage automatique », comme sa fiche le dit", async () => {
    // Par sa porte, la fiche puis son lien : « Enregistrer » ramène d'où il
    // vient (`usePagePrecedente`), et une adresse tapée après la liste y
    // ramènerait.
    await fiche();
    await page.locator(`a[href="/clients/${client.id}/coordonnees"]`).click();
    await page.waitForURL(`${BASE}/clients/${client.id}/coordonnees`, { timeout: 15_000 });
    const caseArrosage = page.locator('[data-atlas="case-arrosage"]');
    await caseArrosage.waitFor({ timeout: 15_000 });
    assert.equal(await caseArrosage.getAttribute("aria-checked"), "true", "la case dément sa fiche");
  });

  // **Sa revue du 26 décembre** : la case, cochée par le devis, repartait
  // telle quelle à chaque enregistrement et s'écrivait comme sa réponse. Une
  // acceptation défaite ensuite ne l'aurait plus retirée.
  await cas("corriger son téléphone ne répond pas à sa place sur l'arrosage", async () => {
    await page.getByLabel("Téléphone", { exact: true }).fill("0611223355");
    await page.locator('[data-atlas="enregistrer-coordonnees"]').click();
    await page.waitForURL(`${BASE}/clients/${client.id}`, { timeout: 15_000 });
    const lu = (
      await pool.query(`SELECT telephone, arrosage_automatique, arrosage_repondu_le FROM clients WHERE id = $1`, [client.id])
    ).rows[0];
    assert.match(lu.telephone, /55$/, "le téléphone ne s'est pas enregistré");
    assert.equal(lu.arrosage_automatique, null, "la case du devis s'est écrite comme sa réponse");
    assert.equal(lu.arrosage_repondu_le, null);
  });

  const enSaison = debutDeLaSaison(jourDuPatron()) !== null;
  console.log(`  · aujourd'hui ${jourDuPatron()}, ${enSaison ? "en saison" : "hors saison"}`);

  const goutteDansLaListe = async () => {
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    // Sa LIGNE, celle qui porte son nom : venant de sa fiche, la flèche
    // « Retour » de la liste vise la même adresse.
    const ligne = page.locator(`a[href="/clients/${client.id}"]`).filter({ has: page.locator('[data-atlas="nom-client"]') });
    await ligne.waitFor({ timeout: 15_000 });
    return { gouttes: await ligne.locator('[data-atlas="goutte-hivernage"]').count(), texte: await ligne.innerText() };
  };

  await cas(
    enSaison
      ? "en saison, Vos clients le propose d'elle-même : la goutte à côté de son nom"
      : "hors saison, Vos clients ne porte pas de goutte",
    async () => {
      const { gouttes, texte } = await goutteDansLaListe();
      assert.equal(gouttes, enSaison ? 1 : 0, `sa ligne : ${JSON.stringify(texte)}`);
    }
  );

  await cas("« Oui » à son hivernage s'écrit, et la carte suit la saison", async () => {
    await fiche();
    await page.locator('[data-atlas="question-hivernage"] [data-atlas="repondre-oui"]').click();
    await page.locator('[data-atlas="question-hivernage"]').waitFor({ state: "detached", timeout: 10_000 });
    const lu = (
      await pool.query(`SELECT arrosage_automatique, hivernage_par_nous FROM clients WHERE id = $1`, [client.id])
    ).rows[0];
    assert.equal(lu.hivernage_par_nous, true, "sa réponse ne s'est pas écrite");
    // « Il a un arrosage automatique. Vous faites son hivernage ? Oui » : son
    // « Oui » dit les deux, et l'arrosage tient désormais sans le devis.
    assert.equal(lu.arrosage_automatique, true, "son « Oui » n'a pas dit l'arrosage qu'il suppose");
    assert.equal(await page.locator('[data-atlas="arrosage-a-hiverner"]').count(), enSaison ? 1 : 0);
  });

  await cas("décoché dans ses coordonnées, son hivernage ne se propose plus", async () => {
    // Par sa porte, la fiche puis son lien : « Enregistrer » ramène d'où il
    // vient (`usePagePrecedente`), et une adresse tapée après la liste y
    // ramènerait.
    await fiche();
    await page.locator(`a[href="/clients/${client.id}/coordonnees"]`).click();
    await page.waitForURL(`${BASE}/clients/${client.id}/coordonnees`, { timeout: 15_000 });
    const caseHivernage = page.locator('[data-atlas="case-hivernage"]');
    await caseHivernage.waitFor({ timeout: 15_000 });
    assert.equal(await caseHivernage.getAttribute("aria-checked"), "true");
    await caseHivernage.click();
    await page.locator('[data-atlas="enregistrer-coordonnees"]').click();
    await page.waitForURL(`${BASE}/clients/${client.id}`, { timeout: 15_000 });
    const lu = (
      await pool.query(
        `SELECT arrosage_automatique, arrosage_repondu_le IS NOT NULL AS date, hivernage_par_nous FROM clients WHERE id = $1`,
        [client.id]
      )
    ).rows[0];
    assert.equal(lu.hivernage_par_nous, false);
    // « Non » à son hivernage ne dit rien de son arrosage : il reste celui que
    // son « Oui » avait noté.
    assert.equal(lu.arrosage_automatique, true);
    assert.equal(lu.date, true);
    assert.equal((await goutteDansLaListe()).gouttes, 0);
  });

  // **Par ses coordonnées aussi, son « Oui » dit l'arrosage** (« la B »,
  // 26 décembre 2026) : la case de son hivernage paraît sous l'arrosage que le
  // devis coche, sans qu'il l'ait touché. On le remet là où seul le devis le dit.
  await cas("dans ses coordonnées, cocher son hivernage sous l'arrosage du devis note les deux", async () => {
    const remis = await pool.query(
      `UPDATE clients SET arrosage_automatique = NULL, arrosage_repondu_le = NULL, hivernage_par_nous = NULL WHERE id = $1`,
      [client.id]
    );
    assert.equal(remis.rowCount, 1, "le montage n'a pas remis le client sans réponse : il n'y a rien à mesurer");
    // Par sa porte, la fiche puis son lien : « Enregistrer » ramène d'où il
    // vient (`usePagePrecedente`), et une adresse tapée après la liste y
    // ramènerait.
    await fiche();
    await page.locator(`a[href="/clients/${client.id}/coordonnees"]`).click();
    await page.waitForURL(`${BASE}/clients/${client.id}/coordonnees`, { timeout: 15_000 });
    const caseArrosage = page.locator('[data-atlas="case-arrosage"]');
    const caseHivernage = page.locator('[data-atlas="case-hivernage"]');
    await caseHivernage.waitFor({ timeout: 15_000 });
    assert.equal(await caseArrosage.getAttribute("aria-checked"), "true", "la case dément le devis");
    assert.equal(await caseHivernage.getAttribute("aria-checked"), "false");
    await caseHivernage.click();
    await page.locator('[data-atlas="enregistrer-coordonnees"]').click();
    await page.waitForURL(`${BASE}/clients/${client.id}`, { timeout: 15_000 });
    const lu = (
      await pool.query(
        `SELECT arrosage_automatique, arrosage_repondu_le::text AS le, hivernage_par_nous FROM clients WHERE id = $1`,
        [client.id]
      )
    ).rows[0];
    assert.deepEqual(
      lu,
      { arrosage_automatique: true, le: jourDuPatron(), hivernage_par_nous: true },
      "la case de son hivernage cochée ne dit pas l'arrosage qu'elle suppose"
    );
    assert.equal((await goutteDansLaListe()).gouttes, enSaison ? 1 : 0);
  });

  // **On rend le planning comme on l'a trouvé** : le chantier accepté occupe un
  // jour que les autres suites cherchent libre (`CLAUDE.md` §5).
  await daterLeChantier(pool, chantier.id, null);
  await navigateur.close();
  await pool.end();
  if (echecs > 0) {
    console.error(`\n❌ ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ Le devis accepté dit l'arrosage, et la saison le propose.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
