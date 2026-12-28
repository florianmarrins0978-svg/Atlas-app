import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

// ─────────────────────────────────────────────────────────────────────────────
// 0262 SUR UNE BASE QUI A DÉJÀ VÉCU (`CLAUDE.md`, invariant 6).
//
// La migration pose une unicité (id, entreprise_id) sur des lignes qui
// existent, puis une clé double de `prix_achat` vers lui-même. Une base vide
// la rend verte par construction : celle-ci a des prix de deux entreprises,
// en place et retirés, sous FORCE RLS, et la migration passe sous le rôle qui
// migre chez lui (`atlas_owner`, sans BYPASSRLS).
//
// Elle se joue dans un schéma à elle : la table de 0132 telle qu'elle est
// avant 0262, sans toucher à celle des autres suites.
// ─────────────────────────────────────────────────────────────────────────────

const FICHIER_0262 = path.join(__dirname, "..", "drizzle", "0262_un_devis_retire_emporte_ses_prix.sql");
const SCHEMA = `epreuve_0262_${process.pid}`;
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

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

const TABLE_EN_0261 = `
  CREATE TABLE "prix_achat" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "societe_id" uuid NOT NULL,
    "nom" text NOT NULL,
    "unite" text NOT NULL,
    "prix_ht" numeric(12, 2) NOT NULL,
    "source" text NOT NULL,
    "devis_recu_id" uuid,
    "prix_avant" numeric(12, 2),
    "deleted_at" timestamptz
  );
  ALTER TABLE "prix_achat" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "prix_achat" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "prix_achat_isolation" ON "prix_achat"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
`;

async function main() {
  const url = process.env.DATABASE_ADMIN_URL;
  if (!url) {
    console.error("❌ DATABASE_ADMIN_URL manque : la migration se mesure sous le rôle qui migre chez lui, jamais sous postgres.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const sql0262 = readFileSync(FICHIER_0262, "utf8");
  const dansSon = async <T>(entreprise: string, fn: () => Promise<T>): Promise<T> => {
    await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
    try {
      return await fn();
    } finally {
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    }
  };
  const compter = (entreprise: string) =>
    dansSon(entreprise, async () => (await client.query<{ n: string }>(`SELECT count(*)::text AS n FROM "prix_achat"`)).rows[0].n);

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_EN_0261);
    const societe = "33333333-3333-3333-3333-333333333333";
    for (const e of [A, B]) {
      await dansSon(e, () =>
        client.query(
          `INSERT INTO "prix_achat" ("entreprise_id", "societe_id", "nom", "unite", "prix_ht", "source", "prix_avant", "deleted_at") VALUES
            ($1, $2, 'Photinia C10L', 'pièce', 12.00, 'Lu sur le devis', NULL, now()),
            ($1, $2, 'Photinia C10L', 'pièce', 14.00, 'Lu sur le devis', 12.00, NULL),
            ($1, $2, 'Terreau 70 L', 'sac', 9.40, 'Tapé', NULL, NULL)`,
          [e, societe]
        )
      );
    }

    console.log("=== 0262 sur une base qui a déjà vécu ===");

    await cas("elle s'applique sous le rôle qui migre, et ne touche à aucune ligne", async () => {
      await client.query("BEGIN");
      try {
        await client.query(sql0262);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      }
      assert.equal(await compter(A), "3");
      assert.equal(await compter(B), "3");
      const vides = await dansSon(A, async () => (await client.query(`SELECT count(*)::int AS n FROM "prix_achat" WHERE "remplace_id" IS NOT NULL`)).rows[0].n);
      assert.equal(vides, 0, "un remplacement d'avant 0262 a reçu une trace devinée");
    });

    await cas("rejouée, elle ne change rien", async () => {
      await client.query(sql0262);
      const { rows } = await client.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_constraint WHERE conrelid = '"prix_achat"'::regclass AND conname IN ('prix_achat_id_entreprise_uk', 'prix_achat_remplace_fk')`
      );
      assert.equal(rows[0].n, 2);
    });

    await cas("un prix ne remplace pas un prix d'une autre entreprise, même écrit à la main", async () => {
      const deB = await dansSon(B, async () => (await client.query<{ id: string }>(`SELECT "id" FROM "prix_achat" LIMIT 1`)).rows[0].id);
      await assert.rejects(
        dansSon(A, () => client.query(`UPDATE "prix_achat" SET "remplace_id" = $1 WHERE "nom" = 'Terreau 70 L'`, [deB])),
        /prix_achat_remplace_fk/
      );
    });

    await cas("le prix remplacé effacé, seule la trace se vide : l'entreprise reste", async () => {
      await dansSon(A, async () => {
        const { rows } = await client.query<{ id: string }>(`SELECT "id" FROM "prix_achat" WHERE "deleted_at" IS NOT NULL`);
        await client.query(`UPDATE "prix_achat" SET "remplace_id" = $1 WHERE "prix_ht" = 14.00`, [rows[0].id]);
        await client.query(`DELETE FROM "prix_achat" WHERE "id" = $1`, [rows[0].id]);
        const apres = await client.query<{ remplace_id: string | null; entreprise_id: string }>(
          `SELECT "remplace_id", "entreprise_id" FROM "prix_achat" WHERE "prix_ht" = 14.00`
        );
        assert.equal(apres.rows[0].remplace_id, null);
        assert.equal(apres.rows[0].entreprise_id, A);
      });
    });

    await cas("la RLS et FORCE sont intactes", async () => {
      const { rows } = await client.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        `SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = 'prix_achat' AND relnamespace = $1::regnamespace`,
        [SCHEMA]
      );
      assert.deepEqual(rows[0], { relrowsecurity: true, relforcerowsecurity: true });
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0262 sur une base habitée : ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
