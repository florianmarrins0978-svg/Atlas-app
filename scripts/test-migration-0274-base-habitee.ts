import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0274 S'APPLIQUE-T-ELLE SUR UNE BASE QUI A DÉJÀ DES FACTURES
 * D'ACOMPTE ?**
 *
 * Son « La A » du 28 décembre 2026 : la facture d'acompte se fait sans devis,
 * et nomme alors les travaux. 0274 rend `devis_numero` facultatif, ajoute
 * `travaux`, et pose une contrainte qui veut l'un des deux. Une base vide la
 * passe par construction (`.claude/rules/migrations.md`) ; celle du patron a
 * des pièces émises depuis 0256, et la table est **immuable**
 * (`trg_facture_d_acompte_immuable`) et sous **FORCE RLS** : la migration ne
 * doit réécrire aucune ligne, et la contrainte doit tenir celles qui existent,
 * que le rôle qui migre ne voit pas.
 *
 * Comme `test-migration-0087-base-habitee.ts` : la table reconstituée dans
 * l'état où 0271 la laisse (les colonnes que 0274 touche, plus ce qui est
 * obligatoire), dans un schéma à part, puis le VRAI fichier 0274.
 */

const RACINE = path.join(__dirname, "..");
const FICHIER_0274 = path.join(RACINE, "drizzle", "0274_facture_d_acompte_sans_devis.sql");
const SCHEMA = `epreuve_0274_${process.pid}`;
const ENTREPRISE = "11111111-1111-1111-1111-111111111111";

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

/**
 * `factures_d_acompte` telle que 0271 la laisse : `devis_numero` NOT NULL
 * (0256), le déclencheur qui refuse toute modification, la RLS forcée.
 * Reconstituée ici et non lue du schéma TypeScript, qui décrit l'état d'après.
 */
const TABLE_EN_0271 = `
  CREATE TABLE "factures_d_acompte" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "numero" text NOT NULL,
    "devis_numero" text NOT NULL,
    "client_nom" text,
    "total_ttc" numeric(12, 2) NOT NULL CHECK ("total_ttc" > 0)
  );
  CREATE FUNCTION empecher_modification_facture_d_acompte() RETURNS trigger AS $$
  BEGIN
    RAISE EXCEPTION 'Une facture d''acompte est immuable : elle ne se modifie ni ne se supprime (id=%)', OLD.id;
  END;
  $$ LANGUAGE plpgsql;
  CREATE TRIGGER trg_facture_d_acompte_immuable
    BEFORE UPDATE OR DELETE ON "factures_d_acompte"
    FOR EACH ROW EXECUTE FUNCTION empecher_modification_facture_d_acompte();
  ALTER TABLE "factures_d_acompte" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "factures_d_acompte" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "factures_d_acompte_isolation" ON "factures_d_acompte"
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
  const sousSonEntreprise = () => client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [ENTREPRISE]);
  const sansContexte = () => client.query(`SELECT set_config('app.entreprise_id', '', false)`);

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_EN_0271);

    // Deux pièces émises, posées comme l'application les pose : sous le
    // contexte de leur entreprise. Le contexte est rendu avant la migration,
    // qui n'en pose aucun.
    await sousSonEntreprise();
    await client.query(
      `INSERT INTO "factures_d_acompte" ("entreprise_id", "numero", "devis_numero", "client_nom", "total_ttc") VALUES
        ($1, 'F2026-000001', '2026-000004', 'SARL Bâtir Ouest', 360.00),
        ($1, 'F2026-000002', '2026-000007', 'Mairie de Vitré', 1200.00)`,
      [ENTREPRISE]
    );
    await sansContexte();

    const sql0274 = readFileSync(FICHIER_0274, "utf8");

    console.log("=== 0274 sur une base qui a des factures d'acompte ===");

    await cas("elle s'applique, sans toucher une pièce immuable", async () => {
      // Une réécriture des lignes lèverait le déclencheur : c'est ici qu'elle
      // se verrait.
      await client.query("BEGIN");
      try {
        await client.query(sql0274);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`la migration refuse de s'appliquer : ${(e as Error).message}`);
      }
    });

    await cas("rejouée, elle ne change rien et ne lève rien", async () => {
      await client.query(sql0274);
    });

    await cas("les deux pièces sont là, avec leur devis, et sans travaux", async () => {
      await sousSonEntreprise();
      const { rows } = await client.query<{ numero: string; devis_numero: string | null; travaux: string | null }>(
        `SELECT "numero", "devis_numero", "travaux" FROM "factures_d_acompte" ORDER BY "numero"`
      );
      assert.deepEqual(rows, [
        { numero: "F2026-000001", devis_numero: "2026-000004", travaux: null },
        { numero: "F2026-000002", devis_numero: "2026-000007", travaux: null },
      ]);
    });

    await cas("une facture d'acompte sans devis entre, si elle nomme ses travaux", async () => {
      await sousSonEntreprise();
      await client.query(
        `INSERT INTO "factures_d_acompte" ("entreprise_id", "numero", "devis_numero", "travaux", "client_nom", "total_ttc")
         VALUES ($1, 'F2026-000003', NULL, 'Chez Mme Garnier', 'Mme Garnier', 700.00)`,
        [ENTREPRISE]
      );
    });

    await cas("ni devis ni travaux : refusée, la pièce ne dirait pas ce qu'elle acompte", async () => {
      await sousSonEntreprise();
      await assert.rejects(
        client.query(
          `INSERT INTO "factures_d_acompte" ("entreprise_id", "numero", "devis_numero", "travaux", "total_ttc")
           VALUES ($1, 'F2026-000004', NULL, NULL, 50.00)`,
          [ENTREPRISE]
        ),
        /factures_d_acompte_devis_ou_travaux_ck/,
        "une pièce qui ne nomme rien entre : la contrainte ne protège plus rien"
      );
    });

    await cas("la table reste immuable et sous FORCE RLS", async () => {
      await sousSonEntreprise();
      await assert.rejects(
        client.query(`UPDATE "factures_d_acompte" SET "travaux" = 'autre' WHERE "numero" = 'F2026-000001'`),
        /immuable/,
        "une pièce émise se réécrit"
      );
      const { rows } = await client.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        `SELECT relrowsecurity, relforcerowsecurity FROM pg_class
          WHERE relname = 'factures_d_acompte' AND relnamespace = $1::regnamespace`,
        [SCHEMA]
      );
      assert.equal(rows[0].relrowsecurity, true, "la RLS a été désactivée");
      assert.equal(rows[0].relforcerowsecurity, true, "FORCE a été levé");
    });
  } finally {
    await sansContexte().catch(() => undefined);
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`).catch(() => {
      console.error(`  (le schéma d'épreuve ${SCHEMA} n'a pas pu être retiré)`);
    });
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0274 sur une base habitée — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
