import assert from "node:assert/strict";
import { lancerNavigateur } from "./e2e-browser";
import { Pool } from "pg";
import { ADRESSE } from "./_adresse";
import { factureNeuve } from "./_facture-neuve-e2e";
import { JOUR_DU_SIRET_DU_CLIENT } from "../src/lib/mentions-manquantes";
import { jourIso } from "../src/lib/jour";

/**
 * LA FICHE D'UNE SOCIÉTÉ OU D'UNE COLLECTIVITÉ SANS PASTILLE, sa réponse du
 * 27 décembre 2026 : *« Ok pour la A »* (`appli/soignee/societe-sans-pastille.html`).
 *
 * « SARL Les Tilleuls » ou « Collège Jules Verne », nommés sans pastille,
 * s'ouvrent sur « Entreprise » ou « Public », leurs cases ouvertes ;
 * « Enregistrer » écrit la pastille ; « Mr » la remplace et cache les cases.
 * Un particulier reste sans pastille.
 *
 * Et la fiche ramène d'où il vient : la facture dont « Compléter » réclame le
 * SIRET du client l'y envoie (`porteDuManque`), et « Enregistrer » l'y repose.
 * Le lien lui-même n'apparaît qu'au 1er septembre 2027
 * (`JOUR_DU_SIRET_DU_CLIENT`) : son cas se joue dès ce jour-là, et avant,
 * la date avancée en local (`docs/lot-ce-que-vous-facturez.md`, cinquième temps).
 */

const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

let echecs = 0;
async function cas(nom: string, f: () => Promise<void>) {
  try {
    await f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function main() {
  console.log("=== La fiche d'une société sans pastille s'ouvre sur la sienne ===\n");

  const { rows: ctxRows } = await pool.query(
    `SELECT me.entreprise_id AS e
       FROM membres_entreprise me
      ORDER BY me.role = 'proprietaire' DESC
      LIMIT 1`
  );
  assert.ok(ctxRows[0], "pas d'entreprise de démonstration : rien à éprouver");
  const entrepriseId = ctxRows[0].e as string;
  const marque = Date.now();

  async function clientSansPastille(nom: string): Promise<{ clientId: string; chantierId: string }> {
    const { rows: c } = await pool.query(
      `INSERT INTO clients (entreprise_id, nom, civilite, adresse) VALUES ($1, $2, NULL, '1 rue des Tilleuls, 44000 Nantes') RETURNING id`,
      [entrepriseId, nom]
    );
    const { rows: ch } = await pool.query(
      `INSERT INTO chantiers (entreprise_id, client_id, nom, adresse_chantier) VALUES ($1, $2, $3, '1 rue des Tilleuls, 44000 Nantes') RETURNING id`,
      [entrepriseId, c[0].id, `Chez ${nom}`]
    );
    return { clientId: c[0].id as string, chantierId: ch[0].id as string };
  }
  const sarl = await clientSansPastille(`SARL Les Tilleuls ${marque}`);
  const college = await clientSansPastille(`Collège Jules Verne ${marque}`);
  const particulier = await clientSansPastille(`Jean Morel ${marque}`);
  const platanes = await clientSansPastille(`SARL Les Platanes ${marque}`);
  const lefort = await clientSansPastille(`M. Lefort ${marque}`);
  const lire = async (id: string) =>
    (await pool.query<{ civilite: string | null; siret: string | null }>(`SELECT civilite, siret FROM clients WHERE id = $1`, [id])).rows[0];

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
  if (page.url().includes("documents-legaux")) {
    await page.getByRole("button", { name: /Continuer|accepte/i }).first().click();
    await page.waitForURL((u) => !u.pathname.includes("documents-legaux"), { timeout: 30_000 });
  }
  assert.ok(!page.url().includes("/login"), "la connexion a échoué : rien de ce qui suit n'a de sens");

  const pastille = (cle: string) => page.locator(`[data-atlas="civilite-${cle}"]`);
  const siret = page.locator('[data-atlas="siret-client"]');

  await cas("depuis sa fiche, « SARL Les Tilleuls » s'ouvre sur Entreprise, son SIRET et son n° TVA ouverts", async () => {
    await page.goto(`${BASE}/clients/${sarl.clientId}`, { waitUntil: "domcontentloaded" });
    await page.locator('[data-atlas="modifier-le-client"]').click();
    await page.waitForURL(new RegExp(`/clients/${sarl.clientId}/coordonnees`), { timeout: 20_000 });
    await pastille("entreprise").waitFor({ timeout: 20_000 });
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true");
    assert.equal(await pastille("mr").getAttribute("aria-pressed"), "false");
    await siret.waitFor({ timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="case-etranger"]').count(), 1, "« À l'étranger » manque à une entreprise");
  });

  await cas("« Enregistrer » écrit Entreprise et son SIRET, et le repose sur sa fiche", async () => {
    await siret.fill("987 654 321 00014");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await page.waitForURL(new RegExp(`/clients/${sarl.clientId}$`), { timeout: 30_000 });
    const l = await lire(sarl.clientId);
    assert.equal(l?.civilite, "entreprise");
    assert.equal(l?.siret?.replace(/\s/g, ""), "98765432100014", `la base garde « ${l?.siret} »`);
  });

  await cas("« Collège Jules Verne » s'ouvre sur Public, son SIRET et son code service ouverts ; « Mr » les cache", async () => {
    await page.goto(`${BASE}/clients/${college.clientId}/coordonnees`, { waitUntil: "domcontentloaded" });
    await pastille("public").waitFor({ timeout: 20_000 });
    assert.equal(await pastille("public").getAttribute("aria-pressed"), "true");
    await siret.waitFor({ timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="code-service-client"]').count(), 1, "le code service manque à un collège");
    await pastille("mr").click();
    await siret.waitFor({ state: "detached", timeout: 10_000 });
    assert.equal(await page.locator('[data-atlas="code-service-client"]').count(), 0, "le code service reste sous Mr");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await page.waitForURL((u) => !u.pathname.endsWith("/coordonnees"), { timeout: 30_000 });
    assert.equal((await lire(college.clientId))?.civilite, "mr", "« Mr » touché ne s'est pas écrit");
  });

  await cas("un particulier s'ouvre sans pastille, sans SIRET", async () => {
    await page.goto(`${BASE}/clients/${particulier.clientId}/coordonnees`, { waitUntil: "domcontentloaded" });
    await pastille("mr").waitFor({ timeout: 20_000 });
    for (const cle of ["mr", "mme", "entreprise", "public"]) {
      assert.equal(await pastille(cle).getAttribute("aria-pressed"), "false", `« ${cle} » s'allume pour Jean Morel`);
    }
    assert.equal(await siret.count(), 0, "la case SIRET s'ouvre pour un particulier");
  });

  // La troisième porte du même formulaire : les coordonnées d'un chantier
  // (revue du septième temps, trouvaille 1). Elle ouvre le client comme sa
  // fiche et « Nouveau devis », et l'ouvrir n'écrit rien.
  await cas("les coordonnées de son chantier ouvrent « SARL Les Platanes » sur Entreprise, sans rien écrire", async () => {
    await page.goto(`${BASE}/chantiers/${platanes.chantierId}/coordonnees`, { waitUntil: "networkidle" });
    await pastille("entreprise").waitFor({ timeout: 20_000 });
    assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true", "« Entreprise » n'est pas allumée");
    assert.equal((await lire(platanes.clientId))?.civilite, null, "l'ouvrir a écrit la pastille");
  });

  await cas("les coordonnées de son chantier ouvrent « M. Lefort » sur Mr, et la case garde le nom seul", async () => {
    await page.goto(`${BASE}/chantiers/${lefort.chantierId}/coordonnees`, { waitUntil: "networkidle" });
    await pastille("mr").waitFor({ timeout: 20_000 });
    assert.equal(await pastille("mr").getAttribute("aria-pressed"), "true", "« Mr » n'est pas allumée");
    assert.equal(await page.inputValue('input[placeholder="Bernard"]'), `Lefort ${marque}`, "la case du nom garde la civilité");
  });

  await cas("venu de la facture, « Enregistrer » l'y repose", async () => {
    await page.goto(`${BASE}/clients/${sarl.clientId}`, { waitUntil: "domcontentloaded" });
    await page.goto(`${BASE}/chantiers/${sarl.chantierId}/facture`, { waitUntil: "domcontentloaded" });
    await page.goto(`${BASE}/clients/${sarl.clientId}/coordonnees`, { waitUntil: "domcontentloaded" });
    await siret.waitFor({ timeout: 20_000 });
    await siret.fill("987 654 321 00022");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await page.waitForURL(new RegExp(`/chantiers/${sarl.chantierId}/facture$`), { timeout: 30_000 });
    assert.equal((await lire(sarl.clientId))?.siret?.replace(/\s/g, ""), "98765432100022");
    // Il y est revenu : la flèche de la facture mène où elle menait avant, sa
    // fiche, et non au formulaire qu'il vient de valider.
    const fleche = page.locator('a[aria-label^="Retour"]').first();
    await fleche.waitFor({ timeout: 20_000 });
    assert.equal(await fleche.getAttribute("href"), `/clients/${sarl.clientId}`, "la flèche de la facture ne mène pas à sa fiche");
  });

  // **La porte d'entrée** : la facture d'une SARL créée sans pastille ni SIRET,
  // « Envoyer la facture », « Compléter » le SIRET du client.
  if (jourIso(new Date()) < JOUR_DU_SIRET_DU_CLIENT) {
    console.log(`  · « Compléter » le SIRET du client : sa facture ne le réclame qu'à partir du ${JOUR_DU_SIRET_DU_CLIENT}, ce cas se joue ce jour-là`);
  } else {
    await cas("« Compléter » le SIRET du client ouvre sa fiche sur Entreprise, et « Enregistrer » ramène à la facture", async () => {
      const nom = `SARL Les Platanes ${marque}`;
      const chantierId = await factureNeuve(page, nom, { adresse: "4 rue des Platanes, 44000 Nantes" });
      // **Une fiche d'avant le 29 décembre 2026** : tapée « SARL », elle naît
      // désormais sur « Entreprise » (`pastilleVue`). Celles qui n'ont pas de
      // pastille sont plus anciennes ; la base la retire pour la refaire.
      const { rows } = await pool.query<{ id: string; civilite: string | null }>(
        `UPDATE clients SET civilite = NULL
          WHERE id = (SELECT client_id FROM chantiers WHERE id = $1)
          RETURNING id, civilite`,
        [chantierId]
      );
      assert.equal(rows[0]?.civilite, null, "la fiche d'avant n'a pas pu être refaite");
      await page.locator('[data-atlas="envoyer-la-facture"]').click();
      const completer = page.locator('[data-atlas="completer-client-siret"]');
      await completer.waitFor({ timeout: 30_000 });
      assert.equal(await completer.getAttribute("href"), `/clients/${rows[0].id}/coordonnees`);
      await completer.click();
      await page.waitForURL(new RegExp(`/clients/${rows[0].id}/coordonnees$`), { timeout: 30_000 });
      await pastille("entreprise").waitFor({ timeout: 20_000 });
      assert.equal(await pastille("entreprise").getAttribute("aria-pressed"), "true");
      await siret.fill("987 654 321 00014");
      await page.getByRole("button", { name: "Enregistrer" }).click();
      await page.waitForURL(new RegExp(`/chantiers/${chantierId}/facture$`), { timeout: 30_000 });
      const l = await lire(rows[0].id);
      assert.equal(l?.civilite, "entreprise");
      assert.equal(l?.siret?.replace(/\s/g, ""), "98765432100014", `la base garde « ${l?.siret} »`);
    });
  }

  await navigateur.close();
  await pool.query(`DELETE FROM chantiers WHERE id = ANY($1)`, [[sarl.chantierId, college.chantierId, particulier.chantierId]]);
  await pool.query(`DELETE FROM clients WHERE id = ANY($1)`, [[sarl.clientId, college.clientId, particulier.clientId]]);
  await pool.end();

  if (echecs > 0) {
    console.error(`\n${echecs} contrôle(s) en échec.`);
    process.exit(1);
  }
  console.log("\nLa fiche d'une société sans pastille s'ouvre sur la sienne.");
}

main().catch((e) => {
  console.error("❌", e);
  process.exit(1);
});
