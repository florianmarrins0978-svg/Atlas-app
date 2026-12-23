import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0259 SUR UNE BASE QUI A DÉJÀ DES DOSSIERS ARRÊTÉS.**
 *
 * Elle tient pour SORTI chaque dossier arrêté avant elle : sa comptable en a
 * peut-être déjà les fichiers, et le refaire lui en donnerait une seconde
 * version. C'est un DEFAULT qui l'écrit, sous FORCE RLS et sans contexte : une
 * base vide la rendrait verte sans rien prouver (`.claude/rules/migrations.md`).
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0259_corrections_de_la_comptable.sql");
const SCHEMA = `epreuve_0259_${process.pid}`;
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

/** Les tables réduites à ce que la migration touche, écrites à la main : le schéma TypeScript décrit l'état d'APRÈS. */
const cloisonnee = (nom: string, colonnes: string) => `
  CREATE TABLE "${nom}" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "entreprise_id" uuid NOT NULL, ${colonnes}, UNIQUE ("id", "entreprise_id"));
  ALTER TABLE "${nom}" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "${nom}" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "${nom}_isolation" ON "${nom}"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);`;
const TABLES_AVANT = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY, "nom" text NOT NULL);
  ${cloisonnee("dossiers_comptables", '"du" date NOT NULL, "fichier_cle" text NOT NULL')}
  ${cloisonnee("mouvements_bancaires", '"libelle" text NOT NULL, "categorie_comptable" text')}
  ${cloisonnee("achats_tva", '"fournisseur" text NOT NULL, "categorie_comptable" text')}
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
  const lire = async (requete: string) => (await client.query(requete)).rows;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    for (const e of ENTREPRISES) {
      await sous(e);
      await client.query(`INSERT INTO "entreprises" VALUES ($1, 'Jardins')`, [e]);
      await client.query(`INSERT INTO "dossiers_comptables" ("entreprise_id", "du", "fichier_cle") VALUES ($1, '2026-10-01', 'octobre.pdf'), ($1, '2026-11-01', 'novembre.pdf')`, [e]);
      await client.query(`INSERT INTO "mouvements_bancaires" ("entreprise_id", "libelle", "categorie_comptable") VALUES ($1, 'CB PONT', 'materiaux')`, [e]);
      await client.query(`INSERT INTO "achats_tva" ("entreprise_id", "fournisseur", "categorie_comptable") VALUES ($1, 'Pont', 'entretien'), ($1, 'Cedeo', NULL)`, [e]);
    }
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    assert.deepEqual(await lire(`SELECT * FROM "dossiers_comptables"`), [], "le propriétaire voit les dossiers sans contexte : la mesure ne prouverait rien");

    console.log("=== 0259 sur une base qui a déjà vécu ===");
    await cas("elle s'applique sans contexte d'entreprise", async () => {
      await migrer();
    });
    await cas("chaque dossier arrêté avant elle est tenu pour sorti, dans chaque entreprise, et ses fichiers n'ont pas bougé", async () => {
      for (const e of ENTREPRISES) {
        await sous(e);
        assert.deepEqual(await lire(`SELECT "du"::text, "fichier_cle", "sorti_le" IS NOT NULL AS sorti FROM "dossiers_comptables" ORDER BY "du"`), [
          { du: "2026-10-01", fichier_cle: "octobre.pdf", sorti: true },
          { du: "2026-11-01", fichier_cle: "novembre.pdf", sorti: true },
        ]);
      }
    });
    await cas("une catégorie déjà posée l'a été par le patron : aucune ne passe pour retenue", async () => {
      for (const e of ENTREPRISES) {
        await sous(e);
        assert.deepEqual(await lire(`SELECT "categorie_comptable" AS c, "categorie_retenue" AS r FROM "achats_tva" UNION ALL SELECT "categorie_comptable", "categorie_retenue" FROM "mouvements_bancaires" ORDER BY c`), [
          { c: "entretien", r: false },
          { c: "materiaux", r: false },
          { c: null, r: false },
        ]);
      }
    });
    await cas("un dossier arrêté après elle, par le code d'avant comme par celui d'après, naît chez lui ; la rejouer ne le fait pas sortir", async () => {
      await sous(ENTREPRISES[0]!);
      await client.query(`INSERT INTO "dossiers_comptables" ("entreprise_id", "du", "fichier_cle") VALUES ($1, '2026-12-01', 'decembre.pdf')`, [ENTREPRISES[0]]);
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
      await migrer();
      await sous(ENTREPRISES[0]!);
      assert.deepEqual(await lire(`SELECT "du"::text, "sorti_le" IS NOT NULL AS sorti FROM "dossiers_comptables" ORDER BY "du"`), [
        { du: "2026-10-01", sorti: true },
        { du: "2026-11-01", sorti: true },
        { du: "2026-12-01", sorti: false },
      ]);
    });
    await cas("une ligne ne retient qu'une catégorie, deux lignes peuvent retenir le même nom", async () => {
      const retenir = (ligne: string) => client.query(`INSERT INTO "categories_retenues" ("entreprise_id", "cle", "fournisseur", "categorie", "retenue_par", "ligne_id") VALUES ($1, 'pont', 'Pont', 'entretien', 'elle', $2)`, [ENTREPRISES[0], ligne]);
      await retenir(ENTREPRISES[0]!);
      await retenir(ENTREPRISES[1]!);
      await assert.rejects(retenir(ENTREPRISES[1]!), (e: { constraint?: string }) => e.constraint === "categories_retenues_ligne_uk");
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0259 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
