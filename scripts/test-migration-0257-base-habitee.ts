import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0257 SUR UNE BASE QUI A DÉJÀ DES ACHATS.**
 *
 * Elle pose quatre colonnes et deux contraintes sur `achats_tva`. Sur une base
 * vide, tout est vert par construction : celle-ci joue le VRAI fichier sur une
 * table peuplée de ce qu'elle porte chez lui (payé, sans paiement dit, sans
 * total, autoliquidé, retiré), dans deux entreprises, sous FORCE RLS
 * (`.claude/rules/migrations.md`). Le propriétaire n'a pas `BYPASSRLS` : il ne
 * voit aucune ligne, mais Postgres valide une contrainte sur toutes.
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0257_facture_pas_encore_payee.sql");
const SCHEMA = `epreuve_0257_${process.pid}`;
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

/** La table réduite à ce que la migration touche, écrite à la main : le schéma TypeScript décrit l'état d'APRÈS. */
const TABLE_AVANT = `
  CREATE TABLE "achats_tva" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "date_achat" date NOT NULL,
    "fournisseur" text NOT NULL,
    "total_ttc" numeric(10,2),
    "moyen_paiement" text,
    "autoliquidation" boolean NOT NULL DEFAULT false,
    "deleted_at" timestamptz
  );
  ALTER TABLE "achats_tva" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "achats_tva" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "achats_tva_isolation" ON "achats_tva"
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
  const migrer = () => client.query(readFileSync(FICHIER, "utf8"));
  const AVANT = `SELECT "date_achat"::text, "fournisseur", "total_ttc", "moyen_paiement", "autoliquidation", "deleted_at" IS NOT NULL AS retire FROM "achats_tva" ORDER BY "fournisseur"`;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_AVANT);
    const avant: unknown[] = [];
    for (const e of ENTREPRISES) {
      await sous(e);
      await client.query(
        `INSERT INTO "achats_tva" ("entreprise_id", "date_achat", "fournisseur", "total_ttc", "moyen_paiement", "autoliquidation", "deleted_at") VALUES
          ($1, '2026-11-10', 'Payé', 84, 'carte', false, NULL),
          ($1, '2026-11-11', 'Muet', 60, NULL, false, NULL),
          ($1, '2026-11-12', 'Sans total', NULL, NULL, false, NULL),
          ($1, '2026-11-13', 'Sous-traitant', 500, 'virement', true, NULL),
          ($1, '2026-11-14', 'Retiré', 10, NULL, false, now())`,
        [e]
      );
      avant.push((await client.query(AVANT)).rows);
    }
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);

    console.log("=== 0257 sur une base qui a déjà vécu ===");
    await cas("elle s'applique sans contexte d'entreprise, et se rejoue sans rien casser", async () => {
      await migrer();
      await migrer();
    });
    await cas("aucun achat d'avant n'a changé, et aucun ne se dit « à payer »", async () => {
      for (const [i, e] of ENTREPRISES.entries()) {
        await sous(e);
        assert.deepEqual((await client.query(AVANT)).rows, avant[i]);
        const { rows } = await client.query(`SELECT count(*)::int AS n, count(*) FILTER (WHERE NOT "a_payer" AND "paye_le" IS NULL AND "paye_note_le" IS NULL AND "paye_corrige_le" IS NULL)::int AS neufs FROM "achats_tva"`);
        assert.deepEqual(rows, [{ n: 5, neufs: 5 }]);
      }
    });
    await cas("le code d'avant insère encore, sans nommer les colonnes neuves", async () => {
      await client.query(`INSERT INTO "achats_tva" ("entreprise_id", "date_achat", "fournisseur", "total_ttc", "moyen_paiement") VALUES ($1, '2026-12-01', 'Ancien code', 12, 'especes')`, [ENTREPRISES[1]]);
    });
    await cas("à payer, puis payée : la base prend les deux", async () => {
      await client.query(`UPDATE "achats_tva" SET "a_payer" = true WHERE "fournisseur" = 'Muet'`);
      const r = await client.query(`UPDATE "achats_tva" SET "a_payer" = false, "moyen_paiement" = 'virement', "paye_le" = '2027-01-15', "paye_note_le" = now() WHERE "fournisseur" = 'Muet'`);
      assert.equal(r.rowCount, 1, "rien n'a été touché : le cas ne mesure rien");
    });
    await cas("elle refuse ce qui se contredit", async () => {
      const refuse = async (champs: string, ou: string, contrainte: string) =>
        assert.rejects(client.query(`UPDATE "achats_tva" SET ${champs} WHERE "fournisseur" = $1`, [ou]), (e: { constraint?: string }) => e.constraint === contrainte, `${ou} : ${champs}`);
      await refuse(`"a_payer" = true`, "Payé", "achats_tva_a_payer_ck");
      await refuse(`"a_payer" = true`, "Sans total", "achats_tva_a_payer_ck");
      await refuse(`"a_payer" = true, "moyen_paiement" = NULL`, "Sous-traitant", "achats_tva_a_payer_ck");
      await refuse(`"paye_le" = '2026-12-01'`, "Payé", "achats_tva_paye_apres_ck");
      await refuse(`"paye_le" = '2026-11-09', "paye_note_le" = now()`, "Payé", "achats_tva_paye_apres_ck");
      await refuse(`"paye_corrige_le" = now()`, "Payé", "achats_tva_paye_apres_ck");
      await refuse(`"moyen_paiement" = NULL`, "Muet", "achats_tva_paye_apres_ck");
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0257 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
