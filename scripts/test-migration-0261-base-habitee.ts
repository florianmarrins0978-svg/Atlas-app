import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0261 SUR UNE BASE QUI A DÉJÀ DES CHANTIERS.**
 *
 * Elle ajoute `travaux_en_plus` (sa règle du 26 décembre 2026 : un travail
 * ajouté va sur la fiche, jamais sur le devis) et pose une contrainte sur des
 * lignes qui existent. Une base vide la rendrait verte sans rien prouver
 * (`.claude/rules/migrations.md`) ; `chantiers` vit sous FORCE RLS, et le rôle
 * qui migre n'y voit aucune ligne sans contexte, quand Postgres vérifie la
 * contrainte sur toutes.
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0261_travaux_en_plus.sql");
const SCHEMA = `epreuve_0261_${process.pid}`;
const ENTREPRISES = ["11111111-1111-1111-1111-111111111111", "44444444-4444-4444-4444-444444444444"];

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

/** `chantiers` réduite à ce que 0260 touche, telle que 0126 la laisse : le schéma TypeScript décrit l'état d'APRÈS. */
const TABLE_AVANT = `
  CREATE TABLE "chantiers" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "nom" text NOT NULL,
    "travaux_a_la_main" text[] NOT NULL DEFAULT '{}'::text[]
  );
  ALTER TABLE "chantiers" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "chantiers" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "chantiers_isolation" ON "chantiers"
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
  const sous = (e: string) => client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [e]);
  const sansContexte = () => client.query(`SELECT set_config('app.entreprise_id', '', false)`);
  const migrer = () => client.query(readFileSync(FICHIER, "utf8"));
  const lire = async (requete: string) => (await client.query(requete)).rows;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_AVANT);
    for (const e of ENTREPRISES) {
      await sous(e);
      await client.query(
        `INSERT INTO "chantiers" ("entreprise_id", "nom", "travaux_a_la_main")
         VALUES ($1, 'Haie Mme Lenoir', '{}'), ($1, 'Tonte M. Faucher', ARRAY['Tonte', 'Ramassage'])`,
        [e]
      );
    }
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await sansContexte();
    assert.deepEqual(await lire(`SELECT * FROM "chantiers"`), [], "le propriétaire voit les chantiers sans contexte : la mesure ne prouverait rien");

    console.log("=== 0261 sur une base qui a déjà vécu ===");
    await cas("elle s'applique sans contexte d'entreprise", async () => {
      await migrer();
    });
    await cas("chaque chantier reçoit une liste vide, dans chaque entreprise, et sa liste à la main n'a pas bougé", async () => {
      for (const e of ENTREPRISES) {
        await sous(e);
        assert.deepEqual(await lire(`SELECT "nom", "travaux_a_la_main" AS main, "travaux_en_plus" AS plus FROM "chantiers" ORDER BY "nom"`), [
          { nom: "Haie Mme Lenoir", main: [], plus: [] },
          { nom: "Tonte M. Faucher", main: ["Tonte", "Ramassage"], plus: [] },
        ]);
      }
    });
    await cas("le code d'avant, qui ignore la colonne, écrit encore un chantier ; la rejouer ne change rien", async () => {
      await sous(ENTREPRISES[0]!);
      await client.query(`INSERT INTO "chantiers" ("entreprise_id", "nom") VALUES ($1, 'Arrosage M. Garnier')`, [ENTREPRISES[0]]);
      await client.query(`UPDATE "chantiers" SET "travaux_en_plus" = ARRAY['Broyage'] WHERE "nom" = 'Haie Mme Lenoir'`);
      await sansContexte();
      await migrer();
      await sous(ENTREPRISES[0]!);
      assert.deepEqual(await lire(`SELECT "nom", "travaux_en_plus" AS plus FROM "chantiers" ORDER BY "nom"`), [
        { nom: "Arrosage M. Garnier", plus: [] },
        { nom: "Haie Mme Lenoir", plus: ["Broyage"] },
        { nom: "Tonte M. Faucher", plus: [] },
      ]);
    });
    await cas("cent travaux en plus passent, le cent unième est refusé par la base", async () => {
      await sous(ENTREPRISES[1]!);
      const liste = (n: number) => Array.from({ length: n }, (_, i) => `Travail ${i + 1}`);
      await client.query(`UPDATE "chantiers" SET "travaux_en_plus" = $1 WHERE "nom" = 'Haie Mme Lenoir'`, [liste(100)]);
      await assert.rejects(
        client.query(`UPDATE "chantiers" SET "travaux_en_plus" = $1 WHERE "nom" = 'Haie Mme Lenoir'`, [liste(101)]),
        (e: { constraint?: string }) => e.constraint === "chantiers_travaux_en_plus_bornes"
      );
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0261 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
