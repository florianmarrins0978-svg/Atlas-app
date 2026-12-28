import assert from "node:assert/strict";
import { devices } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { jourDuPatron } from "./_jour-e2e";
import { ADRESSE } from "./_adresse";
import * as clientsRepo from "../src/server/repositories/clients";
import { debutDeLaSaison } from "../src/lib/hivernage";

// ═════════════════════════════════════════════════════════════════════════════
// LA PORTE DE SON HIVERNAGE, SOUS SON TÉLÉPHONE — sa demande du 26 décembre
// 2026, « la B » (`appli/soignee/porte-de-l-hivernage.html`), par la porte
// d'entrée (`CLAUDE.md` §5 quater).
//
// *« Il faut savoir qu'il faut cliquer sur modifier les coordonnées pour
// ensuite ajouter le contrat d'hivernage. Est-ce qu'on peut pas faire une
// porte plus simple, plus visible? »*
//
// Il ouvre la fiche d'un client dont rien ne dit l'arrosage, touche la ligne
// sous son téléphone, répond, puis regarde Vos clients. Ce que la réponse
// écrit se lit en base, à chaque geste. Les règles de fond (l'autre
// entreprise, l'acceptation défaite, ses coordonnées) sont tenues sous la RLS
// par `test-hivernage-db.ts`.
//
// **La saison n'a pas d'horloge à figer côté serveur** : la carte de la saison
// et la goutte se vérifient à la règle du jour où la suite tourne.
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
  console.log("=== La porte de son hivernage, sous son téléphone ===\n");

  const [moi] = (
    await pool.query(
      `SELECT m.utilisateur_id, m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id
        WHERE u.email = 'demo@atlas.local' AND m.role = 'proprietaire' LIMIT 1`
    )
  ).rows;
  if (!moi) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const ctx = { utilisateurId: moi.utilisateur_id as string, entrepriseId: moi.entreprise_id as string };

  const client = await clientsRepo.creerClient(ctx, { nom: `Mme Lucas ${Date.now()}`, telephone: "06 11 22 33 46" });
  const sansRien = await clientsRepo.creerClient(ctx, { nom: `M. Sans Numéro ${Date.now()}` });
  const enBase = async (id = client.id) =>
    (
      await pool.query(
        `SELECT arrosage_automatique, arrosage_repondu_le::text AS le, hivernage_par_nous FROM clients WHERE id = $1`,
        [id]
      )
    ).rows[0] as { arrosage_automatique: boolean | null; le: string | null; hivernage_par_nous: boolean | null };

  const navigateur = await lancerNavigateur();
  const patron = await navigateur.newContext({ ...ECRAN });
  const page = await patron.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  const porte = page.locator('[data-atlas="porte-hivernage"]');
  const question = page.locator('[data-atlas="question-hivernage"]');
  const fiche = async (id = client.id) => {
    await page.goto(`${BASE}/clients/${id}`, { waitUntil: "networkidle" });
    await page.locator(`a[href="/clients/${id}/coordonnees"]`).waitFor({ timeout: 15_000 });
  };
  const goutteDansLaListe = async () => {
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    // Sa LIGNE, celle qui porte son nom : venant de sa fiche, la flèche
    // « Retour » de la liste vise la même adresse.
    const ligne = page.locator(`a[href="/clients/${client.id}"]`).filter({ has: page.locator('[data-atlas="nom-client"]') });
    await ligne.waitFor({ timeout: 15_000 });
    return ligne.locator('[data-atlas="goutte-hivernage"]').count();
  };
  const enSaison = debutDeLaSaison(jourDuPatron()) !== null;
  console.log(`  · aujourd'hui ${jourDuPatron()}, ${enSaison ? "en saison" : "hors saison"}`);

  await cas("sa fiche porte « Ajouter son hivernage » juste sous son téléphone, sans aucune carte", async () => {
    await fiche();
    await porte.waitFor({ timeout: 10_000 });
    assert.equal((await porte.innerText()).trim(), "Ajouter son hivernage");
    assert.equal(await porte.getAttribute("aria-expanded"), "false");
    // Sous son téléphone, dans sa plage : à l'œil, la ligne qui suit le
    // numéro, au même bord ; dans la page, hors du paragraphe de ses
    // coordonnées, qui se lit comme tel (`test-fiche-client-e2e`).
    const place = await page.evaluate(() => {
      const tel = document.querySelector('[data-atlas="appeler-le-client"]');
      const ligne = document.querySelector('[data-atlas="porte-hivernage"]');
      if (!tel || !ligne) return null;
      const t = tel.getBoundingClientRect();
      const l = ligne.getBoundingClientRect();
      return {
        ecart: Math.round(l.top - t.bottom),
        bord: Math.round(l.left - t.left),
        dansLaPlage: !!ligne.closest("header"),
        dansSesCoordonnees: !!tel.closest("p")?.contains(ligne),
      };
    });
    assert.ok(place, "ni son téléphone ni sa ligne sur sa fiche");
    assert.ok(Math.abs(place!.ecart) <= 2 && Math.abs(place!.bord) <= 1, `la ligne n'est pas juste sous son téléphone : ${JSON.stringify(place)}`);
    assert.ok(place!.dansLaPlage, "la ligne n'est pas dans sa plage");
    assert.equal(place!.dansSesCoordonnees, false, "la ligne est entrée dans le paragraphe de ses coordonnées");
    assert.equal(await question.count(), 0, "sa fiche pose déjà la question : la porte ne servirait à rien");
  });

  await cas("la toucher ouvre la question, la retoucher la referme, sans rien écrire", async () => {
    await porte.click();
    await question.waitFor({ timeout: 10_000 });
    assert.equal(await porte.getAttribute("aria-expanded"), "true");
    const texte = await question.innerText();
    assert.match(texte, /^Arrosage automatique\s/, `elle prétend savoir son arrosage : ${JSON.stringify(texte)}`);
    assert.match(texte, /Vous faites son hivernage \?/);
    await porte.click();
    await question.waitFor({ state: "detached", timeout: 10_000 });
    assert.deepEqual(await enBase(), { arrosage_automatique: null, le: null, hivernage_par_nous: null });
  });

  await cas("« Oui » note l'arrosage et l'hivernage ; la ligne dit « Vous faites son hivernage » ; la saison suit", async () => {
    await porte.click();
    await question.locator('[data-atlas="repondre-oui"]').click();
    await question.waitFor({ state: "detached", timeout: 10_000 });
    assert.deepEqual(await enBase(), { arrosage_automatique: true, le: jourDuPatron(), hivernage_par_nous: true });
    await page.getByText("Vous faites son hivernage", { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal((await porte.innerText()).trim(), "Vous faites son hivernage");
    assert.equal(await page.locator('[data-atlas="arrosage-a-hiverner"]').count(), enSaison ? 1 : 0);
  });

  await cas(enSaison ? "Vos clients le propose : la goutte à côté de son nom" : "hors saison, Vos clients ne porte pas de goutte", async () => {
    assert.equal(await goutteDansLaListe(), enSaison ? 1 : 0);
  });

  await cas("par la même ligne, « Non » le retire : l'arrosage reste, la ligne repropose, la goutte part", async () => {
    await fiche();
    await porte.click();
    await question.waitFor({ timeout: 10_000 });
    assert.match(await question.innerText(), /^Il a un arrosage automatique\./);
    await question.locator('[data-atlas="repondre-non"]').click();
    await question.waitFor({ state: "detached", timeout: 10_000 });
    const lu = await enBase();
    assert.equal(lu.hivernage_par_nous, false);
    assert.equal(lu.arrosage_automatique, true, "« Non » à l'hivernage a effacé son arrosage");
    await page.getByText("Ajouter son hivernage", { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="arrosage-a-hiverner"]').count(), 0);
    assert.equal(await goutteDansLaListe(), 0);
  });

  await cas("un client sans téléphone ni adresse a sa ligne aussi", async () => {
    await fiche(sansRien.id);
    await porte.waitFor({ timeout: 10_000 });
    assert.equal((await porte.innerText()).trim(), "Ajouter son hivernage");
  });

  await cas("« Non » quand rien ne dit son arrosage : rien n'est noté, comme sur sa planche", async () => {
    const avant = (await pool.query(`SELECT updated_at FROM clients WHERE id = $1`, [sansRien.id])).rows[0].updated_at;
    await porte.click();
    await question.waitFor({ timeout: 10_000 });
    await question.locator('[data-atlas="repondre-non"]').click();
    await question.waitFor({ state: "detached", timeout: 10_000 });
    assert.deepEqual(await enBase(sansRien.id), { arrosage_automatique: null, le: null, hivernage_par_nous: null });
    const apres = (await pool.query(`SELECT updated_at FROM clients WHERE id = $1`, [sansRien.id])).rows[0].updated_at;
    assert.deepEqual(apres, avant, "rien n'est noté, mais le client a été réécrit");
    assert.equal((await porte.innerText()).trim(), "Ajouter son hivernage");
    assert.equal(await porte.getAttribute("aria-expanded"), "false");
  });

  // **Toujours un retour** (sa règle du 24 décembre 2026) : la ligne ouvre et
  // ferme sur place, elle n'ajoute aucune page à remonter.
  await cas("ouvrir et fermer la question n'ajoute rien à l'historique : « Retour » ramène à Vos clients", async () => {
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    await page.locator(`a[href="/clients/${client.id}"]`).filter({ has: page.locator('[data-atlas="nom-client"]') }).click();
    await page.waitForURL(`${BASE}/clients/${client.id}`, { timeout: 15_000 });
    await porte.waitFor({ timeout: 10_000 });
    await porte.click();
    await question.waitFor({ timeout: 10_000 });
    await porte.click();
    await question.waitFor({ state: "detached", timeout: 10_000 });
    await page.goBack();
    await page.waitForURL(`${BASE}/clients`, { timeout: 15_000 });
  });

  await navigateur.close();
  await pool.end();
  if (echecs > 0) {
    console.error(`\n❌ ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ Sa porte est sous son téléphone, et sa réponse s'écrit.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
