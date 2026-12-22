import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LES MIGRATIONS 0245, 0246 ET 0250 SUR UNE BASE QUI A DÉJÀ DES ACHATS ET DES VERDICTS.**
 *
 * 0250 pose une contrainte sur le moyen de paiement de `achats_tva`, 0246 une
 * clé étrangère et une unicité sur `verdicts_comptable`, et relâche le NOT NULL
 * de `mouvement_id` : des contraintes posées sur des lignes déjà là. Sur une
 * base vide, tout est vert par construction. Celle-ci joue les VRAIS fichiers,
 * dans l'ordre où sa base les applique (le nom du fichier), sur les tables
 * reconstituées telles que 0145 et 0143 les laissent, sous FORCE RLS, peuplées
 * dans deux entreprises (`.claude/rules/migrations.md`). Le propriétaire n'a
 * pas `BYPASSRLS` : il ne voit aucune ligne, mais Postgres valide une
 * contrainte sur toutes ; les deux entreprises sont relues après.
 */

const RACINE = path.join(__dirname, "..");
const FICHIERS = [
  "0245_achats_par_la_piece.sql",
  "0246_verdict_sur_un_ticket.sql",
  "0250_moyen_d_un_achat.sql",
].map((f) => path.join(RACINE, "drizzle", f));
const SCHEMA = `epreuve_0245_0250_${process.pid}`;
const ENTREPRISE = "11111111-1111-1111-1111-111111111111";
const AUTRE_ENTREPRISE = "44444444-4444-4444-4444-444444444444";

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

const isolation = (table: string) => `
  ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "${table}_isolation" ON "${table}"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
`;

const SOUS_RLS = ["achats_tva", "mouvements_bancaires", "dossiers_comptables", "verdicts_comptable"];

/**
 * Les tables réduites à ce que les trois migrations touchent ou que leurs clés
 * visent ; `verdicts_comptable` telle que 0145 la crée, ses contraintes mot
 * pour mot. Écrites à la main : le schéma TypeScript décrit l'état d'APRÈS.
 */
const TABLES_EN_0243 = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY);
  CREATE TABLE "achats_tva" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
    "fournisseur" text NOT NULL,
    CONSTRAINT "achats_tva_id_entreprise_uk" UNIQUE ("id", "entreprise_id")
  );
  CREATE TABLE "mouvements_bancaires" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
    CONSTRAINT "mouvements_bancaires_id_entreprise_uk" UNIQUE ("id", "entreprise_id")
  );
  CREATE TABLE "dossiers_comptables" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
    CONSTRAINT "dossiers_comptables_id_entreprise_uk" UNIQUE ("id", "entreprise_id")
  );
  CREATE TABLE "verdicts_comptable" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
    "dossier_id" uuid NOT NULL,
    "mouvement_id" uuid NOT NULL,
    "verdict" text NOT NULL CHECK ("verdict" IN ('valide', 'rejete')),
    "note" text CHECK ("note" IS NULL OR length("note") <= 1000),
    "avait_valide" boolean NOT NULL DEFAULT false,
    "ligne_justifiee_le" timestamptz,
    "pose_le" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "verdicts_comptable_dossier_fk" FOREIGN KEY ("dossier_id", "entreprise_id")
      REFERENCES "dossiers_comptables"("id", "entreprise_id") ON DELETE CASCADE,
    CONSTRAINT "verdicts_comptable_mouvement_fk" FOREIGN KEY ("mouvement_id", "entreprise_id")
      REFERENCES "mouvements_bancaires"("id", "entreprise_id") ON DELETE CASCADE,
    CONSTRAINT "verdicts_comptable_ligne_uk" UNIQUE ("dossier_id", "mouvement_id")
  );
  ${SOUS_RLS.map(isolation).join("\n")}
`;

const ids = (prefixe: string) => ({
  achat1: `${prefixe}0000001-0000-0000-0000-000000000001`,
  achat2: `${prefixe}0000001-0000-0000-0000-000000000002`,
  ligne1: `${prefixe}0000002-0000-0000-0000-000000000001`,
  ligne2: `${prefixe}0000002-0000-0000-0000-000000000002`,
  dossier: `${prefixe}0000003-0000-0000-0000-000000000001`,
});
const CHEZ_LUI = ids("a");
const CHEZ_L_AUTRE = ids("b");

async function main() {
  const url = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ Ni DATABASE_ADMIN_URL ni DATABASE_URL : impossible de mesurer quoi que ce soit.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const sous = (entreprise: string) => client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
  const sansContexte = () => client.query(`SELECT set_config('app.entreprise_id', '', false)`);
  const jouerLesTrois = async () => {
    for (const f of FICHIERS) await client.query(readFileSync(f, "utf8"));
  };

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_EN_0243);
    await client.query(`INSERT INTO "entreprises" ("id") VALUES ($1), ($2)`, [ENTREPRISE, AUTRE_ENTREPRISE]);
    for (const [entreprise, n] of [[ENTREPRISE, CHEZ_LUI], [AUTRE_ENTREPRISE, CHEZ_L_AUTRE]] as const) {
      // Une entreprise habitée, posée comme l'application la pose, sous son contexte :
      // deux tickets, deux lignes, un dossier rangé, deux verdicts dans ce dossier.
      await sous(entreprise);
      await client.query(`INSERT INTO "achats_tva" ("id", "entreprise_id", "fournisseur") VALUES ($2, $1, 'Leroy Merlin'), ($3, $1, 'Cedeo')`, [entreprise, n.achat1, n.achat2]);
      await client.query(`INSERT INTO "mouvements_bancaires" ("id", "entreprise_id") VALUES ($2, $1), ($3, $1)`, [entreprise, n.ligne1, n.ligne2]);
      await client.query(`INSERT INTO "dossiers_comptables" ("id", "entreprise_id") VALUES ($2, $1)`, [entreprise, n.dossier]);
      await client.query(
        `INSERT INTO "verdicts_comptable" ("entreprise_id", "dossier_id", "mouvement_id", "verdict", "note")
         VALUES ($1, $2, $3, 'valide', NULL), ($1, $2, $4, 'rejete', 'Photo illisible')`,
        [entreprise, n.dossier, n.ligne1, n.ligne2],
      );
    }
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await sansContexte();

    console.log("=== 0245, 0246 et 0250 sur une base qui a déjà vécu ===");

    await cas("les trois s'appliquent, sans contexte d'entreprise, sur des achats et des verdicts déjà là", async () => {
      await client.query("BEGIN");
      try {
        await jouerLesTrois();
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`une migration refuse de s'appliquer, et les suivantes resteront derrière elle : ${(e as Error).message}`);
      }
    });

    await cas("rien n'a disparu, dans aucune des deux entreprises", async () => {
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
        await sous(entreprise);
        const { rows } = await client.query<{ achats: number; verdicts: number; dossiers: number }>(
          `SELECT (SELECT count(*) FROM "achats_tva")::int AS achats,
                  (SELECT count(*) FROM "verdicts_comptable")::int AS verdicts,
                  (SELECT count(*) FROM "dossiers_comptables")::int AS dossiers`,
        );
        assert.deepEqual(rows[0], { achats: 2, verdicts: 2, dossiers: 1 }, `des lignes manquent chez ${entreprise}`);
      }
    });

    await cas("aucune valeur plausible posée : un achat d'avant n'a pas de moyen, un dossier d'avant garde sa règle", async () => {
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
        await sous(entreprise);
        const achats = await client.query(`SELECT "moyen_paiement" FROM "achats_tva" WHERE "moyen_paiement" IS NOT NULL`);
        assert.equal(achats.rows.length, 0, "un moyen de paiement a été INVENTÉ pour un achat d'avant");
        const dossiers = await client.query(`SELECT "achats_par_la_piece" FROM "dossiers_comptables" WHERE "achats_par_la_piece" IS NOT NULL`);
        assert.equal(dossiers.rows.length, 0, "un dossier rangé sous l'ancienne règle passe pour rangé sous la nouvelle");
      }
    });

    await cas("un verdict d'avant vise toujours sa ligne, et aucun ticket", async () => {
      for (const [entreprise, n] of [[ENTREPRISE, CHEZ_LUI], [AUTRE_ENTREPRISE, CHEZ_L_AUTRE]] as const) {
        await sous(entreprise);
        const { rows } = await client.query<{ mouvement_id: string; achat_id: string | null; note: string | null }>(
          `SELECT "mouvement_id", "achat_id", "note" FROM "verdicts_comptable" ORDER BY "verdict" DESC`,
        );
        assert.deepEqual(rows, [
          { mouvement_id: n.ligne1, achat_id: null, note: null },
          { mouvement_id: n.ligne2, achat_id: null, note: "Photo illisible" },
        ]);
      }
    });

    await cas("les quatre contraintes sont en place, dans le schéma de leur table", async () => {
      const { rows } = await client.query<{ conname: string }>(
        `SELECT conname FROM pg_constraint WHERE connamespace = $1::regnamespace
          AND conname IN ('achats_tva_moyen_paiement_connu', 'verdicts_comptable_achat_fk',
                          'verdicts_comptable_une_entree', 'verdicts_comptable_achat_uk')
          ORDER BY conname`,
        [SCHEMA],
      );
      assert.deepEqual(rows.map((r) => r.conname), [
        "achats_tva_moyen_paiement_connu",
        "verdicts_comptable_achat_fk",
        "verdicts_comptable_achat_uk",
        "verdicts_comptable_une_entree",
      ]);
    });

    await cas("un verdict sur un ticket entre ; un second sur le même ticket du même dossier est refusé", async () => {
      await sous(ENTREPRISE);
      await client.query(
        `INSERT INTO "verdicts_comptable" ("entreprise_id", "dossier_id", "achat_id", "verdict") VALUES ($1, $2, $3, 'valide')`,
        [ENTREPRISE, CHEZ_LUI.dossier, CHEZ_LUI.achat1],
      );
      await assert.rejects(
        client.query(
          `INSERT INTO "verdicts_comptable" ("entreprise_id", "dossier_id", "achat_id", "verdict") VALUES ($1, $2, $3, 'rejete')`,
          [ENTREPRISE, CHEZ_LUI.dossier, CHEZ_LUI.achat1],
        ),
        /verdicts_comptable_achat_uk/,
      );
    });

    await cas("un verdict vise une entrée, une seule : ni aucune, ni les deux", async () => {
      await sous(ENTREPRISE);
      await assert.rejects(
        client.query(`INSERT INTO "verdicts_comptable" ("entreprise_id", "dossier_id", "verdict") VALUES ($1, $2, 'valide')`, [ENTREPRISE, CHEZ_LUI.dossier]),
        /verdicts_comptable_une_entree/,
      );
      await assert.rejects(
        client.query(
          `INSERT INTO "verdicts_comptable" ("entreprise_id", "dossier_id", "mouvement_id", "achat_id", "verdict") VALUES ($1, $2, $3, $4, 'valide')`,
          [ENTREPRISE, CHEZ_LUI.dossier, CHEZ_LUI.ligne1, CHEZ_LUI.achat2],
        ),
        /verdicts_comptable_une_entree/,
      );
    });

    await cas("le ticket d'une autre entreprise est refusé par la clé double", async () => {
      await sous(ENTREPRISE);
      await assert.rejects(
        client.query(
          `INSERT INTO "verdicts_comptable" ("entreprise_id", "dossier_id", "achat_id", "verdict") VALUES ($1, $2, $3, 'valide')`,
          [ENTREPRISE, CHEZ_LUI.dossier, CHEZ_L_AUTRE.achat2],
        ),
        /verdicts_comptable_achat_fk/,
      );
    });

    await cas("un moyen de paiement inconnu est refusé, les quatre connus entrent", async () => {
      await sous(ENTREPRISE);
      await assert.rejects(
        client.query(`UPDATE "achats_tva" SET "moyen_paiement" = 'bitcoin' WHERE "id" = $1`, [CHEZ_LUI.achat1]),
        /achats_tva_moyen_paiement_connu/,
      );
      for (const moyen of ["cheque", "virement", "especes", "carte"]) {
        const r = await client.query(`UPDATE "achats_tva" SET "moyen_paiement" = $2 WHERE "id" = $1`, [CHEZ_LUI.achat1, moyen]);
        assert.equal(r.rowCount, 1, `« ${moyen} » n'a pas été posé`);
      }
    });

    await cas("elles se rejouent sans erreur ni effet sur une base qui les a déjà", async () => {
      await sansContexte();
      await client.query("BEGIN");
      try {
        await jouerLesTrois();
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`un second passage échoue : ${(e as Error).message}`);
      }
      const { rows } = await client.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_constraint WHERE connamespace = $1::regnamespace AND conname LIKE 'verdicts_comptable_achat%'`,
        [SCHEMA],
      );
      assert.equal(rows[0].n, 2, "une contrainte a été posée deux fois");
    });

    await cas("la garde RLS est intacte sur les quatre tables", async () => {
      const { rows } = await client.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
          WHERE relnamespace = $1::regnamespace AND relname = ANY($2) ORDER BY relname`,
        [SCHEMA, SOUS_RLS],
      );
      assert.equal(rows.length, SOUS_RLS.length);
      for (const r of rows) assert.ok(r.relrowsecurity && r.relforcerowsecurity, `${r.relname} n'est plus sous FORCE RLS`);
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`).catch((e: Error) => {
      console.error(`  (le schéma d'épreuve ${SCHEMA} n'a pas pu être retiré : ${e.message})`);
    });
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0245, 0246 et 0250 sur une base habitée : ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
