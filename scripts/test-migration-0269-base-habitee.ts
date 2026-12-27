import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { jourIso } from "../src/lib/jour";

/**
 * **LA MIGRATION 0269 SUR UNE BASE QUI A DÉJÀ VÉCU** (`.claude/rules/migrations.md`,
 * invariants 6 et 7).
 *
 * Elle date les réponses sur l'arrosage données avant elle, d'un plafond : le
 * jour où elle passe. Sur une base vide, elle est verte par construction ; chez
 * lui, `clients` vit sous FORCE RLS, et le propriétaire n'y voit aucune ligne
 * sans contexte. On joue donc le VRAI fichier sur `clients` reconstituée telle
 * que 0259 la laisse (les seules colonnes qu'elle lit), sous RLS forcée, avec
 * deux entreprises, un « oui », un « non » et un « jamais demandé ».
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0269_arrosage_repondu_le.sql");
const SCHEMA = `epreuve_0269_${process.pid}`;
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

const TABLES_EN_0259 = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY);
  CREATE TABLE "clients" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "nom" text NOT NULL,
    "arrosage_automatique" boolean,
    "updated_at" timestamptz NOT NULL DEFAULT '2026-11-20T10:00:00Z'
  );
  ALTER TABLE "clients" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "clients" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "clients_isolation" ON "clients"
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
    const r = await client.query(requete, valeurs);
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    return r;
  };
  const poser = (e: string, nom: string, arrosage: boolean | null) =>
    dans(e, `INSERT INTO "clients" ("entreprise_id", "nom", "arrosage_automatique") VALUES ($1, $2, $3)`, [e, nom, arrosage]);
  const lire = async (e: string, nom: string) =>
    (
      await dans(e, `SELECT to_char("arrosage_repondu_le", 'YYYY-MM-DD') AS jour, "updated_at" FROM "clients" WHERE "nom" = $1`, [nom])
    ).rows[0];

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_EN_0259);
    await client.query(`INSERT INTO "entreprises" ("id") VALUES ($1), ($2)`, [E1, E2]);
    await poser(E1, "M. Faucher", false);
    await poser(E1, "Mme Costa", true);
    await poser(E1, "M. Bernard", null);
    await poser(E2, "Mme Aubry", false);

    console.log("=== 0269 sur une base qui a déjà vécu ===");

    await cas("E. sans la boucle par entreprise, la même écriture ne toucherait rien", async () => {
      const r = await client.query(`UPDATE "clients" SET "nom" = "nom" WHERE "arrosage_automatique" IS NOT NULL`);
      assert.equal(r.rowCount, 0, `${r.rowCount} ligne(s) vue(s) sans contexte : la RLS de l'épreuve ne mord pas, elle ne prouve rien`);
    });

    // Le plafond se lit avant et après : la migration pourrait passer minuit.
    const avant = jourIso(new Date());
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
    const apres = jourIso(new Date());

    await cas("B. chaque réponse d'avant, oui ou non, reçoit le jour de la migration, dans chaque entreprise", async () => {
      for (const [e, nom] of [
        [E1, "M. Faucher"],
        [E1, "Mme Costa"],
        [E2, "Mme Aubry"],
      ] as const) {
        const { jour } = await lire(e, nom);
        assert.ok(jour === avant || jour === apres, `${nom} : ${jour}, attendu ${avant}`);
      }
    });

    await cas("C. « jamais demandé » reste sans jour", async () => {
      assert.equal((await lire(E1, "M. Bernard")).jour, null);
    });

    await cas("D. ce n'est pas une modification du client : sa date de mise à jour ne bouge pas", async () => {
      assert.equal((await lire(E1, "M. Faucher")).updated_at.toISOString(), "2026-11-20T10:00:00.000Z");
    });

    await cas("F. rejouée, elle ne change rien (un jour déjà posé reste)", async () => {
      await dans(E1, `UPDATE "clients" SET "arrosage_repondu_le" = '2026-12-20' WHERE "nom" = 'Mme Costa'`);
      await client.query(readFileSync(FICHIER, "utf8"));
      assert.equal((await lire(E1, "Mme Costa")).jour, "2026-12-20");
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`).catch(() => {
      console.error(`  (le schéma d'épreuve ${SCHEMA} n'a pas pu être retiré)`);
    });
    client.release();
    await pool.end();
  }

  if (echecs > 0) {
    console.error(`\n❌ ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ 0269 date les réponses d'avant d'un plafond vrai, dans chaque entreprise.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
