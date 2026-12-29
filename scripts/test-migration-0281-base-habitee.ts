import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

// ─────────────────────────────────────────────────────────────────────────────
// 0281 SUR UNE BASE QUI A DÉJÀ VÉCU (`CLAUDE.md`, invariant 6).
//
// La migration ajoute le TTC qu'il a donné (une étiquette) à une table qui a
// des lignes, et le code d'avant doit y tourner encore. Une base vide la rend
// verte par construction : celle-ci a des prix de deux entreprises, avec et sans taux,
// en place et retirés, sous FORCE RLS, et la migration passe sous le rôle qui
// migre chez lui (`atlas_owner`, sans BYPASSRLS). Aucune ligne ne reçoit de
// TTC : leurs prix ont été donnés hors taxes.
//
// Elle se joue dans un schéma à elle, sans toucher à la table des autres suites.
// ─────────────────────────────────────────────────────────────────────────────

const FICHIER_0281 = path.join(__dirname, "..", "drizzle", "0281_le_ttc_d_une_etiquette.sql");
const SCHEMA = `epreuve_0281_${process.pid}`;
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

const TABLE_EN_0276 = `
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
    "taux_tva" numeric(5, 2),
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
  const sql0281 = readFileSync(FICHIER_0281, "utf8");
  const dansSon = async <T>(entreprise: string, fn: () => Promise<T>): Promise<T> => {
    await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
    try {
      return await fn();
    } finally {
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    }
  };
  const lignes = (entreprise: string) =>
    dansSon(entreprise, async () =>
      (await client.query<{ prix_ht: string; taux_tva: string | null; prix_ttc: string | null }>(`SELECT "prix_ht", "taux_tva", "prix_ttc" FROM "prix_achat" ORDER BY "prix_ht"`)).rows
    );

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_EN_0276);
    const societe = "33333333-3333-3333-3333-333333333333";
    for (const e of [A, B]) {
      await dansSon(e, () =>
        client.query(
          `INSERT INTO "prix_achat" ("entreprise_id", "societe_id", "nom", "unite", "prix_ht", "taux_tva", "source", "deleted_at") VALUES
            ($1, $2, 'Nordmann 150/175', 'pièce', 18.00, 5.50, 'Lu sur le devis', NULL),
            ($1, $2, 'Bûches de chêne', 'stère', 2.50, NULL, 'Tapé', now()),
            ($1, $2, 'Photinia C10L', 'pièce', 24.00, 10.00, 'Étiquette', NULL)`,
          [e, societe]
        )
      );
    }

    console.log("=== 0281 sur une base qui a déjà vécu ===");

    await cas("elle s'applique sous le rôle qui migre, garde chaque ligne et ne leur donne aucun TTC", async () => {
      await client.query("BEGIN");
      try {
        await client.query(sql0281);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      }
      for (const e of [A, B]) {
        assert.deepEqual(await lignes(e), [
          { prix_ht: "2.50", taux_tva: null, prix_ttc: null },
          { prix_ht: "18.00", taux_tva: "5.50", prix_ttc: null },
          { prix_ht: "24.00", taux_tva: "10.00", prix_ttc: null },
        ]);
      }
    });

    await cas("rejouée, elle ne change rien", async () => {
      await client.query(sql0281);
      const { rows } = await client.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'prix_achat' AND column_name = 'prix_ttc'`
      );
      assert.equal(rows[0].n, 1);
    });

    await cas("le code d'avant y tourne encore : il change seulement le taux d'un prix gardé TTC, et un prix tapé s'ajoute", async () => {
      // Le geste du code d'avant ce lot, la cible d'un retour arrière
      // (`changerPrixAchat` : même montant, autre taux, `set({ tauxTva })`).
      // Une contrainte de cohérence le refuserait : elle est une contraction,
      // pour une migration à part (`drizzle/0281_le_ttc_d_une_etiquette.sql`).
      await dansSon(A, async () => {
        await client.query(`UPDATE "prix_achat" SET "prix_ht" = 9.55, "prix_ttc" = 10.50, "taux_tva" = 10 WHERE "prix_ht" = 18.00`);
        await client.query(`UPDATE "prix_achat" SET "taux_tva" = 20 WHERE "prix_ht" = 9.55`);
        await client.query(
          `INSERT INTO "prix_achat" ("entreprise_id", "societe_id", "nom", "unite", "prix_ht", "source") VALUES ($1, $2, 'Terreau 50 L', 'sac', 8.90, 'Tapé')`,
          [A, societe]
        );
        assert.deepEqual(
          (await lignes(A)).map((l) => [l.prix_ht, l.taux_tva, l.prix_ttc]),
          [["2.50", null, null], ["8.90", null, null], ["9.55", "20.00", "10.50"], ["24.00", "10.00", null]]
        );
      });
      assert.deepEqual((await lignes(B)).map((l) => l.prix_ttc), [null, null, null], "B n'a rien vu");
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

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0281 sur une base habitée : ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
