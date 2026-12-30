import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert";
import { Pool } from "pg";
import { ADRESSE } from "./_adresse";
import { jourOuvre, phraseDesJoursDEcole } from "../src/lib/jours-d-ecole";
import { lendemain } from "../src/lib/jour";
import { jourIso } from "../src/lib/jour";
import { entrepriseDeDemonstration, poserEffectif } from "./_effectif-e2e";
import { MOIS_A_L_ECRAN } from "./_calendrier-e2e";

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
 *   un jour d'école ;
 * - sa fiche, par son geste du 25 décembre 2026 (`appli/soignee/ecole-du-au.html`,
 *   « A, plusieurs d'un coup ») : « Ajouter une période », deux paires de jours
 *   touchées sur le même mois, « Ajouter les 2 périodes », « Valider », et les
 *   deux périodes sont en base.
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

/** Quatre jours ouvrés d'un mois à venir (dans `dans` mois) : deux périodes à toucher. */
function quatreJoursDansDeuxMois(dans = 2): { mois: string; jours: [string, string, string, string] } {
  const [a, m] = jourIso(new Date()).split("-").map(Number);
  const rang = a * 12 + (m - 1) + dans;
  const mois = `${Math.floor(rang / 12)}-${String((rang % 12) + 1).padStart(2, "0")}`;
  const ouvres: string[] = [];
  for (let j = `${mois}-01`; j.startsWith(mois); j = lendemain(j)) if (jourOuvre(j)) ouvres.push(j);
  assert.ok(ouvres.length >= 12, `trop peu de jours ouvrés en ${mois}`);
  return { mois, jours: [ouvres[1], ouvres[4], ouvres[8], ouvres[10]] };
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
  const entrepriseId = await entrepriseDeDemonstration(pool);
  const { lundi, vendredi, partage } = semaineAVenir();
  const absencesPosees: string[] = [];
  // Ce que « Valider » réécrit : ses jours d'école à venir sont retirés
  // (`deleted_at`) puis réécrits, sous d'autres identifiants. On rend la base
  // telle qu'elle était : ce qui n'y était pas s'efface, ce qui vivait revit.
  const deja = await pool.query(`SELECT id, deleted_at IS NULL AS vivante FROM absences_equipe WHERE entreprise_id = $1 AND nature = 'ecole'`, [
    entrepriseId,
  ]);
  const absencesDAvant: string[] = deja.rows.map((r) => r.id);
  const vivantesDAvant: string[] = deja.rows.filter((r) => r.vivante).map((r) => r.id);

  const browser = await lancerNavigateur();
  const rendreEffectif = await poserEffectif(pool, entrepriseId, { salaries: 2 });
  try {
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

    // **Dans le mois QUI EST À L'ÉCRAN** (`_calendrier-e2e.ts`) : ses deux
    // voisins sont montés hors du cadre, et Playwright les dit visibles. Le
    // jour partagé tombe le mois suivant fin décembre : la boucle ne tournait
    // pas la page, et le clic partait dans le cadre (batterie du 22 décembre 2026).
    const caseDuJour = page.locator(`${MOIS_A_L_ECRAN} [data-jour="${partage}"]`);
    await cas("Planning : la case du jour partagé porte les deux apprentis", async () => {
      await page.goto(`${BASE}${PLANNING}`, { waitUntil: "networkidle" });
      await page.waitForSelector(`${MOIS_A_L_ECRAN} [data-jour]`, { timeout: 30_000 });
      for (let i = 0; i < 2 && !(await caseDuJour.count()); i++) {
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

    await cas("sa fiche : deux périodes touchées sur le même mois, posées d'un coup", async () => {
      const { mois, jours } = quatreJoursDansDeuxMois();
      await page.goto(`${BASE}${EQUIPE}`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="ecole-de-1"]').click();
      await page.locator('[data-atlas="jours-d-ecole"]').waitFor({ timeout: 10000 });
      const lignesAvant = await page.locator('[data-atlas="periode-ecole"]').count();
      await page.locator('[data-atlas="ajouter-periode-ecole"]').click();
      const lot = page.locator('[data-atlas="lot-de-periodes"]');
      await lot.waitFor();
      for (let i = 0; i < 3 && !(await lot.locator(`[data-jour-ecole="${mois}-01"]`).count()); i++) {
        await lot.locator('[data-atlas="mois-ecole-apres"]').click();
      }
      for (const j of jours) await lot.locator(`[data-jour-ecole="${j}"]`).click();
      // Le mois reste ouvert entre les touchers : c'est sa demande.
      assert.equal(await lot.locator(`[data-jour-ecole="${jours[0]}"]`).getAttribute("data-peinture"), "bout");
      const bouton = page.locator('[data-atlas="ajouter-les-periodes"]');
      assert.equal((await bouton.innerText()).trim(), "Ajouter les 2 périodes");
      await bouton.click();
      await lot.waitFor({ state: "detached" });
      assert.equal(await page.locator('[data-atlas="periode-ecole"]').count(), lignesAvant + 2, "les deux lignes ne sont pas posées");
      await page.locator('[data-atlas="valider-fiche-apprenti"]').click();
      await page.locator('[data-atlas="jours-d-ecole"]').waitFor({ state: "detached", timeout: 15000 });
      const r = await pool.query(
        `SELECT premier_jour::text AS du, dernier_jour::text AS au FROM absences_equipe a JOIN equipes e ON e.id = a.equipe_id
          WHERE a.entreprise_id = $1 AND e.rang = 1 AND a.nature = 'ecole' AND a.premier_jour >= $2::date ORDER BY 1`,
        [entrepriseId, `${mois}-01`]
      );
      assert.deepEqual(r.rows, [
        { du: jours[0], au: jours[1] },
        { du: jours[2], au: jours[3] },
      ]);
    });

    // La revue du 25 décembre 2026 : touchées, puis « Valider » au lieu
    // d'« Ajouter », les périodes partaient sans un mot.
    await cas("sa fiche : « Valider » avec le mois encore ouvert garde ce qu'il a touché", async () => {
      const { mois, jours } = quatreJoursDansDeuxMois(3);
      await page.goto(`${BASE}${EQUIPE}`, { waitUntil: "networkidle" });
      await page.locator('[data-atlas="ecole-de-1"]').click();
      await page.locator('[data-atlas="jours-d-ecole"]').waitFor({ timeout: 10000 });
      await page.locator('[data-atlas="ajouter-periode-ecole"]').click();
      const lot = page.locator('[data-atlas="lot-de-periodes"]');
      await lot.waitFor();
      for (let i = 0; i < 4 && !(await lot.locator(`[data-jour-ecole="${mois}-01"]`).count()); i++) {
        await lot.locator('[data-atlas="mois-ecole-apres"]').click();
      }
      await lot.locator(`[data-jour-ecole="${jours[0]}"]`).click();
      await lot.locator(`[data-jour-ecole="${jours[1]}"]`).click();
      await page.locator('[data-atlas="valider-fiche-apprenti"]').click();
      await page.locator('[data-atlas="jours-d-ecole"]').waitFor({ state: "detached", timeout: 15000 });
      const r = await pool.query(
        `SELECT premier_jour::text AS du, dernier_jour::text AS au FROM absences_equipe a JOIN equipes e ON e.id = a.equipe_id
          WHERE a.entreprise_id = $1 AND e.rang = 1 AND a.nature = 'ecole' AND a.deleted_at IS NULL AND a.premier_jour >= $2::date ORDER BY 1`,
        [entrepriseId, `${mois}-01`]
      );
      assert.deepEqual(r.rows, [{ du: jours[0], au: jours[1] }]);
    });
  } finally {
    await browser.close();
    await pool.query(`DELETE FROM absences_equipe WHERE id = ANY($1::uuid[])`, [absencesPosees]);
    await pool.query(`DELETE FROM absences_equipe WHERE entreprise_id = $1 AND nature = 'ecole' AND NOT (id = ANY($2::uuid[]))`, [
      entrepriseId,
      absencesDAvant,
    ]);
    await pool.query(`UPDATE absences_equipe SET deleted_at = NULL WHERE id = ANY($1::uuid[]) AND deleted_at IS NOT NULL`, [vivantesDAvant]);
    await rendreEffectif();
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
