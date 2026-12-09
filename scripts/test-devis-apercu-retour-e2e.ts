import assert from "node:assert/strict";
import { Client } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

// APERÇU PUIS RETOUR : LE DEVIS REVIENT TEL QU'IL L'A LAISSÉ.
//
// **Sa panne du 9 décembre 2026 :** *« j'ai écrit un devis par la dictée, j'ai
// supprimé des cases, j'en ai écrit des nouvelles et lorsque j'ai cliqué sur
// aperçu puis retour ça m'a remis mes anciennes lignes et supprimé mes
// nouvelles »*. Puis, l'ayant refait : *« ça a re supprimé »*.
//
// Le geste rejoué est le sien, dans son ordre : retoucher une ligne, en retirer
// une autre (le tiroir « Annuler » encore ouvert), toucher « Aperçu du PDF »,
// puis la flèche de la visionneuse. Ce qui est mesuré : la base ET l'écran
// d'arrivée. Une base juste sous un écran périmé est la panne même : il
// retouche alors la copie, et la perd au retour suivant.

const BASE = ADRESSE;
const RETOUCHE = `Taille de la haie retouchée ${Date.now()}`;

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

async function attendre<T>(lire: () => Promise<T>, bon: (v: T) => boolean, ms = 10_000): Promise<T> {
  const fin = Date.now() + ms;
  let v = await lire();
  while (!bon(v) && Date.now() < fin) {
    await new Promise((r) => setTimeout(r, 300));
    v = await lire();
  }
  return v;
}

async function main() {
  console.log("=== Aperçu puis retour : le devis revient tel qu'il l'a laissé ===\n");

  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  // Un devis brouillon de deux lignes, posé ici : le jeu de démonstration n'en
  // porte aucun (son seul devis est parti). Un chantier sans devis ni dictée :
  // l'écran crée le brouillon en s'ouvrant, et aucune préparation ne s'en mêle.
  const { rows } = await db.query(
    `SELECT c.id FROM chantiers c
      WHERE c.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM devis d WHERE d.chantier_id = c.id)
        AND NOT EXISTS (SELECT 1 FROM notes_vocales n WHERE n.chantier_id = c.id)
      ORDER BY c.created_at LIMIT 1`
  );
  assert.ok(rows[0], "aucun chantier sans devis : la base n'est pas amorcée");
  const chantier = rows[0].id as string;
  await db.query(`DELETE FROM lignes_prix WHERE chantier_id = $1`, [chantier]);
  for (const [ordre, libelle] of ["Taille de la haie de charmille", "Évacuation des déchets verts"].entries()) {
    await db.query(
      `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, montant, quantite, prix_unitaire, ordre)
       SELECT entreprise_id, id, $2, 100, 1, 100, $3 FROM chantiers WHERE id = $1`,
      [chantier, libelle, ordre]
    );
  }
  const lignes = async () =>
    (await db.query(`SELECT id, libelle FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre, created_at`, [chantier]))
      .rows as { id: string; libelle: string }[];
  const avant = await lignes();
  const aRetirer = avant[1];

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
  // Il arrive sur son devis depuis le chantier : l'écran d'avant existe dans
  // l'historique, comme chez lui.
  await page.goto(`${BASE}/chantiers/${chantier}`, { waitUntil: "networkidle" });
  await page.goto(`${BASE}/chantiers/${chantier}/devis-complet`, { waitUntil: "networkidle" });
  await page.waitForSelector("text=Total TTC", { timeout: 60_000 });

  // Retoucher la première ligne : elle s'écrit en quittant le champ.
  const description = page.locator('[aria-label="Description 1"]');
  await description.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(RETOUCHE);
  await page.locator("text=Total TTC").first().click();
  await attendre(lignes, (l) => l.some((x) => x.libelle === RETOUCHE));

  // Retirer la deuxième, et partir aussitôt : le tiroir est encore ouvert.
  await page.locator(`[data-atlas="croix-ligne"]`).nth(1).click();
  await page.locator('[data-atlas="apercu-pdf"]').click();
  await page.waitForURL((u) => u.pathname.startsWith("/documents/pdf"), { timeout: 30_000 });
  await page.waitForLoadState("networkidle");

  await cas("LA BASE PORTE SES RETOUCHES (la retouche écrite, la ligne retirée)", async () => {
    const apres = await attendre(lignes, (l) => !l.some((x) => x.id === aRetirer.id));
    assert.ok(apres.some((x) => x.libelle === RETOUCHE), `la retouche n'est pas en base : ${JSON.stringify(apres)}`);
    assert.ok(!apres.some((x) => x.id === aRetirer.id), "la ligne retirée est encore en base");
  });

  await page.locator('a[aria-label="Retour"]').click();
  await page.waitForURL((u) => u.pathname.endsWith("/devis-complet"), { timeout: 30_000 });
  await page.waitForSelector("text=Total TTC", { timeout: 60_000 });
  await page.waitForLoadState("networkidle");

  await cas("AU RETOUR, L'ÉCRAN MONTRE LA RETOUCHE, PAS L'ANCIENNE LIGNE", async () => {
    const lu = (await page.locator('[aria-label="Description 1"]').textContent())?.trim();
    assert.equal(lu, RETOUCHE, `l'écran rendu au retour est l'ancien : « ${lu} »`);
  });

  await cas("AU RETOUR, LA LIGNE RETIRÉE NE REVIENT PAS", async () => {
    const nombre = await page.locator('[data-atlas="croix-ligne"]').count();
    const enBase = (await lignes()).length;
    assert.equal(nombre, enBase, `${nombre} ligne(s) à l'écran pour ${enBase} en base`);
  });

  await navigateur.close();
  await db.end();
  console.log(
    echecs === 0
      ? "\n✅ Aperçu puis retour — 0 échec(s)."
      : `\n❌ Aperçu puis retour — ${echecs} échec(s).`
  );
  process.exit(echecs === 0 ? 0 : 1);
}

main();
