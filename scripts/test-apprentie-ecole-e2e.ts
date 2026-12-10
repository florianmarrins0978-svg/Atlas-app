import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert";
import { Pool } from "pg";
import { ADRESSE } from "./_adresse";
import { jourOuvre, phraseDesJoursDEcole } from "../src/lib/jours-d-ecole";

/**
 * L'APPRENTIE, PAR SES DEUX ÉCRANS — sa planche du 9 décembre 2026
 * (`appli/soignee/apprentie-ecole.html`), codée sur son « Code ça pas de
 * batterie ».
 *
 * **Pourquoi cette suite existe.** Le lot était vert sans qu'aucune suite
 * navigateur n'ouvre un apprenti. C'est en REGARDANT le planning, le
 * 10 décembre 2026, qu'on a vu la fiche du jour dire « Absent Léa, journée »
 * avec sa croix, juste sous la pastille « Léa à l'école » : ses jours d'école
 * sont des absences, et la liste des absents les prenait pour des congés. La
 * planche n'en montrait aucune ; ses jours d'école se règlent dans sa fiche.
 *
 * Ce qu'elle tient, sans jamais lire un libellé seul :
 *
 * - Équipe : l'interrupteur allumé, et la phrase de ses jours (celle de la
 *   règle, `phraseDesJoursDEcole`) ;
 * - Planning : la case peinte aux deux apprentis le jour qu'ils partagent ;
 * - la fiche du jour : une pastille par apprenti, et AUCUNE ligne d'absent pour
 *   un jour d'école.
 *
 * L'entreprise de démonstration est rendue telle qu'elle était.
 */

const BASE = ADRESSE;
// En clair : c'est ainsi que le calcul du niveau sait quelles suites ouvrent ces écrans.
const EQUIPE = "/reglages/equipe";
const PLANNING = "/planning";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

function jourIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Une semaine d'école entièrement à venir : le lundi qui suit d'au moins sept jours. */
function semaineAVenir(): { lundi: string; vendredi: string; partage: string } {
  const d = new Date(`${jourIso(new Date())}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  const lundi = jourIso(d);
  const jours = Array.from({ length: 5 }, (_, i) => {
    const j = new Date(d);
    j.setUTCDate(j.getUTCDate() + i);
    return jourIso(j);
  });
  // Le jour partagé : le premier jour ouvré après le lundi (un férié ne se peint pas).
  const partage = jours.slice(1).find((j) => jourOuvre(j));
  assert.ok(partage, "aucun jour ouvré dans la semaine choisie");
  return { lundi, vendredi: jours[4], partage };
}

async function main() {
  const { rows } = await pool.query(
    `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  const entrepriseId = rows[0]?.entreprise_id as string | undefined;
  assert.ok(entrepriseId, "le compte de démonstration est absent : la base n'est pas amorcée");

  const avant = await pool.query(`SELECT nombre_salaries FROM entreprises WHERE id = $1`, [entrepriseId]);
  const equipesAvant = await pool.query(
    `SELECT rang, nom, en_apprentissage, couleur_ecole FROM equipes WHERE entreprise_id = $1 AND rang IN (1, 2)`,
    [entrepriseId]
  );
  const { lundi, vendredi, partage } = semaineAVenir();
  const absencesPosees: string[] = [];

  await pool.query(`UPDATE entreprises SET nombre_salaries = 2 WHERE id = $1`, [entrepriseId]);
  for (const [rang, nom, couleur] of [
    [1, "Léa", "#e1cdf0"],
    [2, "Jean", "#f1e3b5"],
  ] as const) {
    await pool.query(
      `INSERT INTO equipes (entreprise_id, rang, nom, en_apprentissage, couleur_ecole) VALUES ($1, $2, $3, true, $4)
       ON CONFLICT (entreprise_id, rang) DO UPDATE SET nom = EXCLUDED.nom, en_apprentissage = true, couleur_ecole = EXCLUDED.couleur_ecole`,
      [entrepriseId, rang, nom, couleur]
    );
  }
  // Léa toute la semaine ; Jean le seul jour partagé.
  for (const [rang, du, au] of [
    [1, lundi, vendredi],
    [2, partage, partage],
  ] as const) {
    const r = await pool.query(
      `INSERT INTO absences_equipe (entreprise_id, equipe_id, premier_jour, dernier_jour, nature)
       SELECT $1, id, $3::date, $4::date, 'ecole' FROM equipes WHERE entreprise_id = $1 AND rang = $2
       RETURNING id`,
      [entrepriseId, rang, du, au]
    );
    absencesPosees.push(r.rows[0].id);
  }

  const browser = await lancerNavigateur();
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 10000 });

    console.log("=== L'apprentie, dans Équipe et au planning ===");

    await cas("Équipe : l'interrupteur est allumé et ses jours se disent", async () => {
      await page.goto(`${BASE}${EQUIPE}`, { waitUntil: "networkidle" });
      const bascule = page.locator('[data-atlas="bascule-apprenti-1"]');
      await bascule.waitFor({ timeout: 15000 });
      assert.equal(await bascule.getAttribute("aria-checked"), "true", "l'interrupteur de Léa est éteint");
      const attendue = phraseDesJoursDEcole([{ premierJour: lundi, dernierJour: vendredi }], jourIso(new Date()));
      assert.ok(attendue, "la règle ne rend aucune phrase pour une semaine à venir");
      const ligne = (await page.locator('[data-atlas="ecole-de-1"]').innerText()).replace(/\s+/g, " ").trim();
      assert.ok(ligne.includes(attendue), `sa ligne dit « ${ligne} », la règle « ${attendue} »`);
    });

    const caseDuJour = page.locator(`[data-jour="${partage}"]`).first();
    await cas("Planning : la case du jour partagé porte les deux apprentis", async () => {
      await page.goto(`${BASE}${PLANNING}`, { waitUntil: "networkidle" });
      for (let i = 0; i < 2 && !(await caseDuJour.isVisible().catch(() => false)); i++) {
        await page.getByRole("button", { name: "Mois suivant" }).first().click();
        await page.waitForTimeout(400);
      }
      await caseDuJour.waitFor({ timeout: 10000 });
      assert.equal(await caseDuJour.getAttribute("data-ecole"), "1 2");
    });

    await cas("la fiche du jour : une pastille par apprenti, et aucun « absent » pour l'école", async () => {
      await caseDuJour.click();
      const pastilles = page.locator('[data-atlas="pastille-ecole"]');
      await pastilles.first().waitFor({ timeout: 10000 });
      const rangs = await pastilles.evaluateAll((els) => els.map((e) => e.getAttribute("data-rang")));
      assert.deepEqual([...new Set(rangs)].sort(), ["1", "2"]);
      // Le défaut du 10 décembre 2026 : « Absent Léa, journée » et sa croix,
      // sous sa propre pastille.
      assert.equal(
        await page.locator('[data-atlas="absence-posee"]').count(),
        0,
        "un jour d'école est listé parmi les absents du jour"
      );
    });
  } finally {
    await browser.close();
    await pool.query(`DELETE FROM absences_equipe WHERE id = ANY($1::uuid[])`, [absencesPosees]);
    await pool.query(`UPDATE entreprises SET nombre_salaries = $2 WHERE id = $1`, [entrepriseId, avant.rows[0].nombre_salaries]);
    await pool.query(`DELETE FROM equipes WHERE entreprise_id = $1 AND rang IN (1, 2) AND NOT (rang = ANY($2::int[]))`, [
      entrepriseId,
      equipesAvant.rows.map((r) => r.rang),
    ]);
    for (const r of equipesAvant.rows) {
      await pool.query(
        `UPDATE equipes SET nom = $3, en_apprentissage = $4, couleur_ecole = $5 WHERE entreprise_id = $1 AND rang = $2`,
        [entrepriseId, r.rang, r.nom, r.en_apprentissage, r.couleur_ecole]
      );
    }
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} L'apprentie par ses deux écrans — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (err) => {
  console.error("❌", err);
  await pool.end().catch(() => {});
  process.exit(1);
});
