import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

// ─────────────────────────────────────────────────────────────────────────────
// 0276 SUR UNE BASE QUI A DÉJÀ VÉCU (`CLAUDE.md`, invariant 6).
//
// La migration ajoute le taux d'un prix d'achat et pose ses bornes sur des
// lignes qui existent. Une base vide la rend verte par construction : celle-ci
// a des prix de deux entreprises, en place et retirés, sous FORCE RLS, et la
// migration passe sous le rôle qui migre chez lui (`atlas_owner`, sans
// BYPASSRLS). Aucune ligne ne reçoit de taux : il ne se devine pas.
//
// Elle se joue dans un schéma à elle, sans toucher à la table des autres suites.
// ─────────────────────────────────────────────────────────────────────────────

const FICHIER_0276 = path.join(__dirname, "..", "drizzle", "0276_la_tva_d_un_prix_d_achat.sql");
const SCHEMA = `epreuve_0276_${process.pid}`;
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

const TABLE_EN_0273 = `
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
    "remplace_id" uuid,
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
  const sql0276 = readFileSync(FICHIER_0276, "utf8");
  const dansSon = async <T>(entreprise: string, fn: () => Promise<T>): Promise<T> => {
    await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
    try {
      return await fn();
    } finally {
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    }
  };
  const lignes = (entreprise: string) =>
    dansSon(entreprise, async () => (await client.query<{ prix_ht: string; taux_tva: string | null }>(`SELECT "prix_ht", "taux_tva" FROM "prix_achat" ORDER BY "prix_ht"`)).rows);

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_EN_0273);
    const societe = "33333333-3333-3333-3333-333333333333";
    for (const e of [A, B]) {
      await dansSon(e, () =>
        client.query(
          `INSERT INTO "prix_achat" ("entreprise_id", "societe_id", "nom", "unite", "prix_ht", "source", "deleted_at") VALUES
            ($1, $2, 'Nordmann 150/175', 'pièce', 18.00, 'Lu sur le devis', NULL),
            ($1, $2, 'Bûches de chêne', 'stère', 2.50, 'Tapé', now()),
            ($1, $2, 'Photinia C10L', 'pièce', 24.00, 'Étiquette', NULL)`,
          [e, societe]
        )
      );
    }

    console.log("=== 0276 sur une base qui a déjà vécu ===");

    await cas("elle s'applique sous le rôle qui migre, garde chaque ligne et ne leur devine aucun taux", async () => {
      await client.query("BEGIN");
      try {
        await client.query(sql0276);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      }
      for (const e of [A, B]) {
        assert.deepEqual(await lignes(e), [
          { prix_ht: "2.50", taux_tva: null },
          { prix_ht: "18.00", taux_tva: null },
          { prix_ht: "24.00", taux_tva: null },
        ]);
      }
    });

    await cas("rejouée, elle ne change rien", async () => {
      await client.query(sql0276);
      const { rows } = await client.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_constraint WHERE conrelid = '"prix_achat"'::regclass AND conname = 'prix_achat_taux_tva_ck'`
      );
      assert.equal(rows[0].n, 1);
    });

    await cas("un taux se pose entre 0 et 100, pas au-delà", async () => {
      await dansSon(A, async () => {
        await client.query(`UPDATE "prix_achat" SET "taux_tva" = 5.50 WHERE "prix_ht" = 18.00`);
        await client.query(`UPDATE "prix_achat" SET "taux_tva" = 0 WHERE "prix_ht" = 24.00`);
        await assert.rejects(client.query(`UPDATE "prix_achat" SET "taux_tva" = 200 WHERE "prix_ht" = 2.50`), /prix_achat_taux_tva_ck/);
        assert.deepEqual(
          (await lignes(A)).map((l) => l.taux_tva),
          [null, "5.50", "0.00"]
        );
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

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0276 sur une base habitée : ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
