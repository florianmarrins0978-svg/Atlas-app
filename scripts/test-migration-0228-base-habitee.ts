import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0228 MARQUE-T-ELLE LES DICTÉES D'UNE BASE QUI A DÉJÀ VÉCU ?**
 *
 * 0228 range sur chaque note vocale que sa dictée a déjà fait le devis
 * (`devis_prepare_le`), pour qu'un devis vidé par lui ne relance pas sa
 * dictée (sa panne du 9 décembre 2026). Les notes d'avant se rattrapent :
 * celles dont le chantier porte des lignes.
 *
 * **Le piège, celui du 13 septembre 2026** : `notes_vocales` et `lignes_prix`
 * vivent sous FORCE ROW LEVEL SECURITY, et `atlas_owner` n'a pas BYPASSRLS.
 * Sans précaution, le rattrapage ne voit AUCUNE ligne et se déclare réussi.
 * Cette suite joue le VRAI fichier sur les tables reconstituées, sous la RLS,
 * peuplées sous le contexte de DEUX entreprises puis relues sans lui : la
 * boucle doit poser le contexte de chacune. Elle a été vue rouge, la pose du
 * contexte retirée de la boucle. Modèle : `test-migration-0087-base-habitee.ts`,
 * et la suite de l'autre session pour sa 0226 du 9 décembre, jamais fusionnée.
 */

const RACINE = path.join(__dirname, "..");
const FICHIER = path.join(RACINE, "drizzle", "0228_la_dictee_deja_au_devis.sql");
const SCHEMA = `epreuve_0228_${process.pid}`;
const ENTREPRISE = "11111111-1111-1111-1111-111111111111";
const AUTRE_ENTREPRISE = "44444444-4444-4444-4444-444444444444";
const AVEC_LIGNES = "22222222-2222-2222-2222-222222222222";
const SANS_LIGNE = "33333333-3333-3333-3333-333333333333";
const CHEZ_L_AUTRE = "55555555-5555-5555-5555-555555555555";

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

/** Les tables telles que 0227 les laisse, réduites à ce que 0228 lit. */
const TABLES_EN_0227 = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY);
  CREATE TABLE "notes_vocales" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "chantier_id" uuid NOT NULL UNIQUE
  );
  CREATE TABLE "lignes_prix" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "chantier_id" uuid NOT NULL
  );
  ALTER TABLE "notes_vocales" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "notes_vocales" FORCE ROW LEVEL SECURITY;
  ALTER TABLE "lignes_prix" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "lignes_prix" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "notes_isolation" ON "notes_vocales"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
  CREATE POLICY "lignes_isolation" ON "lignes_prix"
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

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_EN_0227);
    await client.query(`INSERT INTO "entreprises" ("id") VALUES ($1), ($2)`, [ENTREPRISE, AUTRE_ENTREPRISE]);

    // Posées comme l'application les pose : sous le contexte de l'entreprise.
    await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [ENTREPRISE]);
    await client.query(
      `INSERT INTO "notes_vocales" ("entreprise_id", "chantier_id") VALUES ($1, $2), ($1, $3)`,
      [ENTREPRISE, AVEC_LIGNES, SANS_LIGNE]
    );
    await client.query(
      `INSERT INTO "lignes_prix" ("entreprise_id", "chantier_id") VALUES ($1, $2), ($1, $2)`,
      [ENTREPRISE, AVEC_LIGNES]
    );
    await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [AUTRE_ENTREPRISE]);
    await client.query(`INSERT INTO "notes_vocales" ("entreprise_id", "chantier_id") VALUES ($1, $2)`, [
      AUTRE_ENTREPRISE,
      CHEZ_L_AUTRE,
    ]);
    await client.query(`INSERT INTO "lignes_prix" ("entreprise_id", "chantier_id") VALUES ($1, $2)`, [
      AUTRE_ENTREPRISE,
      CHEZ_L_AUTRE,
    ]);
    // Rendu avant la migration : un script de migration n'en pose aucun.
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);

    console.log("=== 0228 sur une base qui a déjà vécu ===");

    await cas("elle s'applique", async () => {
      await client.query("BEGIN");
      try {
        await client.query(readFileSync(FICHIER, "utf8"));
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`la migration refuse de s'appliquer : ${(e as Error).message}`);
      }
    });

    const relire = async (entreprise = ENTREPRISE) => {
      await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
      const { rows } = await client.query<{ chantier_id: string; marquee: boolean }>(
        `SELECT "chantier_id", "devis_prepare_le" IS NOT NULL AS marquee FROM "notes_vocales"`
      );
      return new Map(rows.map((r) => [r.chantier_id, r.marquee]));
    };

    await cas("la dictée dont le devis a des lignes est MARQUÉE, malgré la RLS", async () => {
      const notes = await relire();
      assert.equal(notes.size, 2, "des notes ont disparu pendant la migration");
      assert.equal(notes.get(AVEC_LIGNES), true, "le rattrapage n'a rien vu : la RLS l'a rendu aveugle");
    });

    await cas("celle de l'AUTRE entreprise aussi : la boucle pose le contexte de chacune", async () => {
      const notes = await relire(AUTRE_ENTREPRISE);
      assert.equal(notes.get(CHEZ_L_AUTRE), true, "seule la première entreprise a été vue");
    });

    await cas("la dictée sans ligne reste à préparer", async () => {
      const notes = await relire();
      assert.equal(notes.get(SANS_LIGNE), false, "une dictée jamais devenue devis ne se préparera plus");
    });

    await cas("LA GARDE RLS N'A JAMAIS ÉTÉ LEVÉE sur les deux tables", async () => {
      const { rows } = await client.query<{ relname: string; relforcerowsecurity: boolean; relrowsecurity: boolean }>(
        `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
          WHERE relname IN ('notes_vocales', 'lignes_prix') AND relnamespace = $1::regnamespace`,
        [SCHEMA]
      );
      assert.equal(rows.length, 2);
      for (const r of rows) {
        assert.equal(r.relrowsecurity, true, `${r.relname} : la RLS a été désactivée`);
        assert.equal(r.relforcerowsecurity, true, `${r.relname} : FORCE a été levé`);
      }
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`).catch(() => {
      console.error(`  (le schéma d'épreuve ${SCHEMA} n'a pas pu être retiré)`);
    });
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0228 sur une base habitée — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
