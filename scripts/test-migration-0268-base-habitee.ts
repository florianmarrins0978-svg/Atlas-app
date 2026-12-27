import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0268 SUR UNE BASE QUI A DÉJÀ DES FACTURES ÉMISES.**
 *
 * Elle pose « proportion » sur chaque entreprise et chaque facture déjà là :
 * avant elle, Cause n'a jamais partagé un règlement autrement. C'est un DEFAULT
 * qui l'écrit, sur `factures` qui vit sous FORCE RLS et dont une ligne émise
 * refuse toute écriture (`trg_facture_immuable`) ; et elle pose une contrainte
 * sur des lignes existantes. Une base vide la rendrait verte sans rien prouver
 * (`.claude/rules/migrations.md`).
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0268_methode_des_taux.sql");
const SCHEMA = `epreuve_0268_${process.pid}`;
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

/**
 * Les deux tables réduites à ce que la migration touche, écrites à la main : le
 * schéma TypeScript décrit l'état d'APRÈS. Le trigger est celui de 0209 : une
 * facture émise refuse toute écriture, sauf le compte signalé.
 */
const TABLES_AVANT = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY, "nom" text NOT NULL, "tva_exigibilite" text NOT NULL DEFAULT 'encaissements');
  CREATE TABLE "factures" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "statut" text NOT NULL,
    "total_ttc" numeric(12, 2) NOT NULL,
    "iban_signale" text
  );
  ALTER TABLE "factures" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "factures" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "factures_isolation" ON "factures"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
  CREATE FUNCTION "empecher_modification_facture_emise"() RETURNS trigger AS $$
  BEGIN
    IF OLD.statut = 'emise' AND (to_jsonb(NEW) - 'iban_signale') IS DISTINCT FROM (to_jsonb(OLD) - 'iban_signale') THEN
      RAISE EXCEPTION 'Une facture émise est immuable (id=%)', OLD.id;
    END IF;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;
  CREATE TRIGGER "trg_facture_immuable" BEFORE UPDATE ON "factures"
    FOR EACH ROW EXECUTE FUNCTION "empecher_modification_facture_emise"();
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
    await client.query(TABLES_AVANT);
    for (const e of ENTREPRISES) {
      await sous(e);
      await client.query(`INSERT INTO "entreprises" ("id", "nom") VALUES ($1, 'Jardins')`, [e]);
      await client.query(`INSERT INTO "factures" ("entreprise_id", "statut", "total_ttc") VALUES ($1, 'emise', 1710.00), ($1, 'emise', 1440.00), ($1, 'brouillon', 500.00)`, [e]);
    }
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await sansContexte();
    assert.deepEqual(await lire(`SELECT * FROM "factures"`), [], "le propriétaire voit les factures sans contexte : la mesure ne prouverait rien");

    console.log("=== 0268 sur une base qui a déjà vécu ===");
    await cas("elle s'applique sans contexte d'entreprise, factures émises comprises", async () => {
      await migrer();
    });
    await cas("chaque entreprise et chaque facture, dans chaque entreprise, partage à proportion comme avant", async () => {
      assert.deepEqual(await lire(`SELECT "methode_des_taux" AS m, count(*)::int AS n FROM "entreprises" GROUP BY 1`), [{ m: "proportion", n: 2 }]);
      for (const e of ENTREPRISES) {
        await sous(e);
        assert.deepEqual(await lire(`SELECT "statut", "total_ttc"::text AS ttc, "methode_des_taux" AS m FROM "factures" ORDER BY "total_ttc" DESC`), [
          { statut: "emise", ttc: "1710.00", m: "proportion" },
          { statut: "emise", ttc: "1440.00", m: "proportion" },
          { statut: "brouillon", ttc: "500.00", m: "proportion" },
        ]);
      }
    });
    await cas("une facture émise reste immuable : sa méthode ne se réécrit pas", async () => {
      await sous(ENTREPRISES[0]!);
      await assert.rejects(client.query(`UPDATE "factures" SET "methode_des_taux" = 'taux_haut' WHERE "statut" = 'emise'`), /immuable/);
    });
    await cas("un brouillon reçoit la méthode du réglage en partant, et rien d'inconnu n'entre", async () => {
      await sous(ENTREPRISES[0]!);
      await client.query(`UPDATE "factures" SET "methode_des_taux" = 'taux_haut', "statut" = 'emise' WHERE "statut" = 'brouillon'`);
      assert.deepEqual(await lire(`SELECT "methode_des_taux" AS m FROM "factures" WHERE "total_ttc" = 500`), [{ m: "taux_haut" }]);
      await assert.rejects(
        client.query(`INSERT INTO "factures" ("entreprise_id", "statut", "total_ttc", "methode_des_taux") VALUES ($1, 'brouillon', 1, 'moyenne')`, [ENTREPRISES[0]]),
        (e: { constraint?: string }) => e.constraint === "factures_methode_des_taux_connue"
      );
      await assert.rejects(
        client.query(`UPDATE "entreprises" SET "methode_des_taux" = 'moyenne' WHERE "id" = $1`, [ENTREPRISES[0]]),
        (e: { constraint?: string }) => e.constraint === "entreprises_methode_des_taux_connue"
      );
    });
    await cas("la rejouer ne réécrit rien : le choix fait après elle reste", async () => {
      await client.query(`UPDATE "entreprises" SET "methode_des_taux" = 'taux_haut' WHERE "id" = $1`, [ENTREPRISES[1]]);
      await sansContexte();
      await migrer();
      assert.deepEqual(await lire(`SELECT "id"::text, "methode_des_taux" AS m FROM "entreprises" ORDER BY "id"`), [
        { id: ENTREPRISES[0], m: "proportion" },
        { id: ENTREPRISES[1], m: "taux_haut" },
      ]);
      await sous(ENTREPRISES[0]!);
      assert.deepEqual(await lire(`SELECT "methode_des_taux" AS m FROM "factures" ORDER BY "total_ttc" DESC`), [{ m: "proportion" }, { m: "proportion" }, { m: "taux_haut" }]);
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0268 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
