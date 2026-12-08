import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * LA MIGRATION 0219 SUR UNE BASE QUI A DÉJÀ VÉCU.
 *
 * Elle remplace deux contraintes de `envois_devis` (un devis part sans date,
 * et se signe sans date, sa demande du 8 décembre 2026). Une contrainte posée
 * sur des données déjà là s'éprouve sur une base HABITÉE, sous FORCE RLS et
 * sous le rôle qui migre, sans BYPASSRLS (`.claude/rules/migrations.md`).
 *
 * Dans un schéma à part, la table réduite à ce que 0219 touche, avec les
 * contraintes de 0015 telles qu'elles sont, RLS forcée, deux entreprises :
 *
 *   F. avant elle, un envoi sans date accepté sans date est refusé (la suite
 *      sait échouer) ;
 *   A. elle s'applique, sur des envois acceptés, en attente, refusés ;
 *   B. aucune ligne ne bouge ;
 *   C. après elle, un envoi parti sans date s'accepte sans date ;
 *   D. un envoi qui proposait des dates ne s'accepte toujours pas sans date ;
 *   E. trois dates restent refusées.
 *
 *   npx tsx scripts/test-migration-0219-base-habitee.ts
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0219_devis_sans_date.sql");
const SCHEMA = `epreuve_0219_${process.pid}`;
const E1 = "11111111-1111-1111-1111-111111111111";
const E2 = "22222222-2222-2222-2222-222222222222";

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

/** `envois_devis` telle que 0015 la laisse, réduite à ce que 0219 touche, RLS forcée. */
const TABLE_EN_0015 = `
  CREATE TABLE "envois_devis" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "dates_proposees" date[] NOT NULL CHECK (array_length("dates_proposees", 1) BETWEEN 1 AND 2),
    "reponse" text,
    "date_retenue" date,
    CONSTRAINT "envois_devis_acceptation_a_une_date" CHECK (
      "reponse" IS DISTINCT FROM 'acceptee' OR "date_retenue" IS NOT NULL
    )
  );
  ALTER TABLE "envois_devis" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "envois_devis" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "envois_devis_isolation" ON "envois_devis"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
`;

async function main() {
  const url = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ Ni DATABASE_ADMIN_URL ni DATABASE_URL : impossible de mesurer quoi que ce soit.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();

  const dans = async (entreprise: string, requete: string, valeurs: unknown[] = []) => {
    await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
    try {
      return await client.query(requete, valeurs);
    } finally {
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    }
  };
  const envoi = (e: string, dates: string[], reponse: string | null = null, retenue: string | null = null) =>
    dans(
      e,
      `INSERT INTO "envois_devis" ("entreprise_id", "dates_proposees", "reponse", "date_retenue") VALUES ($1, $2::date[], $3, $4) RETURNING "id"`,
      [e, `{${dates.join(",")}}`, reponse, retenue]
    );
  const accepterSansDate = (e: string, id: string) =>
    dans(e, `UPDATE "envois_devis" SET "reponse" = 'acceptee', "date_retenue" = NULL WHERE "id" = $1`, [id]);
  const lignes = async (e: string) =>
    (await dans(e, `SELECT "dates_proposees"::text AS d, "reponse", "date_retenue"::text AS r FROM "envois_devis" ORDER BY 1, 2`)).rows;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_EN_0015);

    // Ce que les bases portent déjà : des envois d'une ou deux dates, acceptés
    // à leur date, en attente, refusés, dans deux entreprises.
    await envoi(E1, ["2026-12-10"], "acceptee", "2026-12-10");
    await envoi(E1, ["2026-12-14", "2026-12-21"]);
    await envoi(E2, ["2027-01-05"], "refusee");
    const avant = { e1: await lignes(E1), e2: await lignes(E2) };

    console.log("=== 0219 sur une base qui a déjà vécu ===");

    await cas("F. avant elle, un envoi sans date accepté sans date est refusé", async () => {
      const { rows } = await envoi(E2, []);
      await assert.rejects(() => accepterSansDate(E2, rows[0].id), /acceptation_a_une_date/);
      await dans(E2, `DELETE FROM "envois_devis" WHERE "id" = $1`, [rows[0].id]);
    });

    await cas("A. elle s'applique", async () => {
      await client.query("BEGIN");
      try {
        await client.query(readFileSync(FICHIER, "utf8"));
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`la migration refuse de s'appliquer : ${(e as Error).message}`);
      }
    });

    await cas("B. aucune ligne ne bouge", async () => {
      assert.deepEqual(await lignes(E1), avant.e1);
      assert.deepEqual(await lignes(E2), avant.e2);
      assert.equal(avant.e1.length + avant.e2.length, 3, "l'épreuve doit porter ses trois envois");
    });

    await cas("C. un envoi parti sans date s'accepte sans date", async () => {
      const { rows } = await envoi(E1, []);
      const r = await accepterSansDate(E1, rows[0].id);
      assert.equal(r.rowCount, 1, "l'accord n'a touché aucune ligne : la RLS de l'épreuve ne le voit pas");
    });

    await cas("D. un envoi qui proposait des dates ne s'accepte toujours pas sans date", async () => {
      const { rows } = await envoi(E1, ["2027-02-01"]);
      await assert.rejects(() => accepterSansDate(E1, rows[0].id), /acceptation_a_une_date/);
    });

    await cas("E. trois dates restent refusées", async () => {
      await assert.rejects(() => envoi(E1, ["2027-02-01", "2027-02-02", "2027-02-03"]), /dates_proposees_check/);
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`).catch(() => {
      console.error(`  (le schéma d'épreuve ${SCHEMA} n'a pas pu être retiré)`);
    });
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0219 sur une base habitée, ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
