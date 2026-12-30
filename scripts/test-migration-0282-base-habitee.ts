import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { numeroTvaFrancais } from "../src/lib/autoliquidation";

// ─────────────────────────────────────────────────────────────────────────────
// 0282 SUR UNE BASE QUI A DÉJÀ VÉCU (`CLAUDE.md`, invariants 6 et 7).
//
// Réglages écrivait « FRNaN384 560 942 » dans le n° TVA d'une entreprise
// (`drizzle/0282_tva_tiree_sans_nan.sql`). La migration le recalcule de ses
// propres chiffres, sous FORCE RLS et sous le rôle qui migre chez lui
// (`atlas_owner`, sans BYPASSRLS), qui lit la liste sans contexte mais n'écrit
// qu'avec. Une base vide la rendrait verte par construction : celle-ci a cinq
// entreprises, deux numéros à réparer, un illisible, un juste, un vide.
//
// Elle se joue dans un schéma à elle, sans toucher à la table des autres suites.
// ─────────────────────────────────────────────────────────────────────────────

const FICHIER_0282 = path.join(__dirname, "..", "drizzle", "0282_tva_tiree_sans_nan.sql");
const SCHEMA = `epreuve_0282_${process.pid}`;
const NAN = "11111111-1111-1111-1111-111111111111";
const NAN_BIS = "22222222-2222-2222-2222-222222222222";
const ILLISIBLE = "33333333-3333-3333-3333-333333333333";
const JUSTE = "44444444-4444-4444-4444-444444444444";
const VIDE = "55555555-5555-5555-5555-555555555555";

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

// La table et ses deux politiques telles que 0272 les pose : chacune ne voit
// et n'écrit que sa ligne, et `atlas_owner` lit toute la liste.
const TABLE_EN_0281 = `
  CREATE TABLE "entreprises" (
    "id" uuid PRIMARY KEY,
    "nom" text NOT NULL,
    "numero_tva" text,
    "updated_at" timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE "entreprises" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "entreprises" FORCE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON "entreprises"
    USING (id = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK (id = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
  CREATE POLICY entreprises_lecture_du_proprietaire ON "entreprises"
    FOR SELECT TO atlas_owner
    USING (true);
`;

async function main() {
  const url = process.env.DATABASE_ADMIN_URL;
  if (!url) {
    console.error("❌ DATABASE_ADMIN_URL manque : la migration se mesure sous le rôle qui migre chez lui, jamais sous postgres.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const sql0282 = readFileSync(FICHIER_0282, "utf8");
  const dansSon = async <T>(entreprise: string, fn: () => Promise<T>): Promise<T> => {
    await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
    try {
      return await fn();
    } finally {
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    }
  };
  const numeros = async () =>
    Object.fromEntries(
      (await client.query<{ id: string; numero_tva: string | null }>(`SELECT id, numero_tva FROM "entreprises" ORDER BY id`)).rows.map((l) => [
        l.id,
        l.numero_tva,
      ])
    );

  try {
    const { rows: role } = await client.query<{ current_user: string; rolbypassrls: boolean }>(
      `SELECT current_user, rolbypassrls FROM pg_roles WHERE rolname = current_user`
    );
    assert.equal(role[0].rolbypassrls, false, `le rôle ${role[0].current_user} traverse la RLS : l'épreuve ne prouverait rien`);

    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_EN_0281);
    for (const [id, numero] of [
      [NAN, "FRNaN384 560 942"],
      [NAN_BIS, "FRNaN542 051 180"],
      [ILLISIBLE, "FRNaN12 3"],
      [JUSTE, "FR49384560942"],
      [VIDE, null],
    ] as const) {
      await dansSon(id, () => client.query(`INSERT INTO "entreprises" (id, nom, numero_tva) VALUES ($1, 'Atelier', $2)`, [id, numero]));
    }

    console.log("=== 0282 sur une base qui a déjà vécu ===");

    await cas("sans contexte, le rôle qui migre lit la liste, mais n'y écrit pas", async () => {
      assert.equal(Object.keys(await numeros()).length, 5);
      const r = await client.query(`UPDATE "entreprises" SET nom = nom`);
      assert.equal(r.rowCount, 0, "la RLS laisse écrire sans contexte : la boucle ne prouverait rien");
    });

    await cas("elle recalcule chaque « FRNaN » de ses chiffres, vide l'illisible, et laisse le reste", async () => {
      await client.query("BEGIN");
      try {
        await client.query(sql0282);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      }
      assert.deepEqual(await numeros(), {
        [NAN]: "FR49384560942",
        [NAN_BIS]: "FR59542051180",
        [ILLISIBLE]: null,
        [JUSTE]: "FR49384560942",
        [VIDE]: null,
      });
    });

    await cas("la clé est celle du code (`numeroTvaFrancais`)", async () => {
      const lus = await numeros();
      assert.equal(lus[NAN], numeroTvaFrancais("384560942"));
      assert.equal(lus[NAN_BIS], numeroTvaFrancais("542051180"));
    });

    await cas("rejouée, elle ne change rien", async () => {
      const avant = await numeros();
      await client.query(sql0282);
      assert.deepEqual(await numeros(), avant);
    });

    await cas("la RLS et FORCE sont intactes, et le contexte rendu vide", async () => {
      const { rows } = await client.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        `SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = 'entreprises' AND relnamespace = $1::regnamespace`,
        [SCHEMA]
      );
      assert.deepEqual(rows[0], { relrowsecurity: true, relforcerowsecurity: true });
      const { rows: ctx } = await client.query<{ v: string | null }>(`SELECT current_setting('app.entreprise_id', true) AS v`);
      assert.ok(!ctx[0].v, `le contexte reste posé : ${ctx[0].v}`);
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0282 sur une base habitée : ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
