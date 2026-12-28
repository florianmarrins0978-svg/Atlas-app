import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0273 SUR UNE BASE QUI A DÉJÀ DES FACTURES ÉMISES.**
 *
 * Elle n'écrit aucune ligne : deux colonnes NULL et leurs contraintes, posées
 * sur des factures et des lignes qui existent (`.claude/rules/migrations.md`).
 * Ce qui se prouve ici, c'est ce que son en-tête dit d'elle : posée sans
 * contexte, sous FORCE RLS, sur une facture émise que ses déclencheurs
 * protègent, elle ne les réveille pas, ne touche à rien de ce qui existe,
 * laisse la facture émise immuable, et ses contraintes tiennent sur ce qui
 * s'écrit après. Modèle : `test-migration-0260-base-habitee.ts`.
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0273_la_facture_en_cases.sql");
const SCHEMA = `epreuve_0273_${process.pid}`;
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
  CREATE TABLE "${nom}" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "entreprise_id" uuid NOT NULL, ${colonnes});
  ALTER TABLE "${nom}" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "${nom}" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "${nom}_isolation" ON "${nom}"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);`;
// Les déclencheurs de 0018 réduits à leur règle : une facture émise et ses
// lignes ne bougent plus.
const TABLES_AVANT = `
  ${cloisonnee("factures", `"statut" text NOT NULL`)}
  ${cloisonnee("lignes_facture", `"facture_id" uuid NOT NULL, "designation" text NOT NULL`)}
  CREATE FUNCTION "empecher_modification_facture_emise"() RETURNS trigger AS $$
  BEGIN
    IF OLD.statut = 'emise' THEN
      RAISE EXCEPTION 'Une facture émise est immuable (id=%)', OLD.id;
    END IF;
    RETURN COALESCE(NEW, OLD);
  END;
  $$ LANGUAGE plpgsql;
  CREATE FUNCTION "empecher_modification_lignes_facture_emise"() RETURNS trigger AS $$
  DECLARE v_statut text;
  BEGIN
    SELECT statut INTO v_statut FROM factures WHERE id = COALESCE(NEW.facture_id, OLD.facture_id);
    IF v_statut = 'emise' THEN
      RAISE EXCEPTION 'Impossible de modifier les lignes d''une facture émise';
    END IF;
    RETURN COALESCE(NEW, OLD);
  END;
  $$ LANGUAGE plpgsql;
`;
const DECLENCHEURS = `
  CREATE TRIGGER "trg_facture_immuable" BEFORE UPDATE OR DELETE ON "factures"
    FOR EACH ROW EXECUTE FUNCTION "empecher_modification_facture_emise"();
  CREATE TRIGGER "trg_lignes_facture_immuable" BEFORE INSERT OR UPDATE OR DELETE ON "lignes_facture"
    FOR EACH ROW EXECUTE FUNCTION "empecher_modification_lignes_facture_emise"();`;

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
  const lire = async (requete: string, valeurs: unknown[] = []) => (await client.query(requete, valeurs)).rows;
  const emise = (e: string) => `${e.slice(0, 35)}1`;
  const brouillon = (e: string) => `${e.slice(0, 35)}2`;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    for (const e of ENTREPRISES) {
      await sous(e);
      await client.query(`INSERT INTO "factures" ("id", "entreprise_id", "statut") VALUES ($2, $1, 'emise'), ($3, $1, 'brouillon')`, [e, emise(e), brouillon(e)]);
      await client.query(`INSERT INTO "lignes_facture" ("entreprise_id", "facture_id", "designation") VALUES ($1, $2, 'Taille de haie'), ($1, $3, 'Évacuation des déchets')`, [
        e,
        emise(e),
        brouillon(e),
      ]);
    }
    // Posés après les lignes : la facture émise l'est pour de bon quand la migration passe.
    await client.query(DECLENCHEURS);
    await sous(ENTREPRISES[0]!);
    await assert.rejects(
      client.query(`UPDATE "lignes_facture" SET "designation" = 'Autre' WHERE "facture_id" = $1`, [emise(ENTREPRISES[0]!)]),
      /facture émise/,
      "le déclencheur d'essai ne protège rien : la mesure ne prouverait rien"
    );
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await sansContexte();
    assert.deepEqual(await lire(`SELECT * FROM "lignes_facture"`), [], "le propriétaire voit les lignes sans contexte : la mesure ne prouverait rien");

    console.log("=== 0273 sur une base qui a déjà vécu ===");
    await cas("elle s'applique sans contexte d'entreprise, sur une facture émise et ses lignes, et se rejoue", async () => {
      await migrer();
      await migrer();
    });
    await cas("ce qui existait est resté : la forme Cause, aucune référence, les mêmes lignes, dans chaque entreprise", async () => {
      for (const e of ENTREPRISES) {
        await sous(e);
        assert.deepEqual(await lire(`SELECT "statut", "doc_forme" FROM "factures" ORDER BY "statut"`), [
          { statut: "brouillon", doc_forme: null },
          { statut: "emise", doc_forme: null },
        ]);
        assert.deepEqual(await lire(`SELECT "designation", "reference" FROM "lignes_facture" ORDER BY "designation"`), [
          { designation: "Taille de haie", reference: null },
          { designation: "Évacuation des déchets", reference: null },
        ]);
      }
    });
    await cas("la facture émise reste immuable, sa forme et ses références comprises", async () => {
      await sous(ENTREPRISES[1]!);
      await assert.rejects(client.query(`UPDATE "factures" SET "doc_forme" = '{}'::jsonb WHERE "id" = $1`, [emise(ENTREPRISES[1]!)]), /immuable/);
      await assert.rejects(client.query(`UPDATE "lignes_facture" SET "reference" = 'HAI40' WHERE "facture_id" = $1`, [emise(ENTREPRISES[1]!)]), /facture émise/);
    });
    await cas("une référence tient sur une case : 80 caractères passent, 81 sont refusés", async () => {
      await sous(ENTREPRISES[0]!);
      await client.query(`UPDATE "lignes_facture" SET "reference" = repeat('R', 80) WHERE "facture_id" = $1`, [brouillon(ENTREPRISES[0]!)]);
      await assert.rejects(
        client.query(`UPDATE "lignes_facture" SET "reference" = repeat('R', 81) WHERE "facture_id" = $1`, [brouillon(ENTREPRISES[0]!)]),
        (e: { constraint?: string }) => e.constraint === "lignes_facture_reference_longueur"
      );
    });
    await cas("la forme figée est un objet ou rien : une liste est refusée", async () => {
      await sous(ENTREPRISES[0]!);
      await client.query(`UPDATE "factures" SET "doc_forme" = '{"lignes": {}}'::jsonb WHERE "id" = $1`, [brouillon(ENTREPRISES[0]!)]);
      await assert.rejects(
        client.query(`UPDATE "factures" SET "doc_forme" = '[1]'::jsonb WHERE "id" = $1`, [brouillon(ENTREPRISES[0]!)]),
        (e: { constraint?: string }) => e.constraint === "factures_doc_forme_ck"
      );
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0273 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
