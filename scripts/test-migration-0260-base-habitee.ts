import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0260 SUR UNE BASE QUI A DÉJÀ DES DEVIS ENVOYÉS.**
 *
 * Elle n'écrit aucune ligne : trois colonnes NULL et leurs contraintes. Ce qui
 * se prouve ici, c'est ce qu'elle dit d'elle : posée sans contexte, sous FORCE
 * RLS, sur des lignes d'un devis envoyé que leur déclencheur protège, elle ne
 * réveille pas ce déclencheur, ne touche à rien de ce qui existe, laisse le
 * devis envoyé immuable, et ses contraintes tiennent sur les lignes d'après.
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0260_le_tableau_en_cases.sql");
const SCHEMA = `epreuve_0260_${process.pid}`;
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
// Le déclencheur de 0001 (repris par 0209) réduit à sa règle : les lignes d'un
// devis envoyé ne bougent plus.
const TABLES_AVANT = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY, "nom" text NOT NULL);
  ${cloisonnee("devis", `"statut" text NOT NULL`)}
  ${cloisonnee("lignes_devis", `"devis_id" uuid NOT NULL, "designation" text NOT NULL`)}
  ${cloisonnee("lignes_prix", `"designation" text NOT NULL`)}
  CREATE FUNCTION "empecher_modification_lignes_devis_envoye"() RETURNS trigger AS $$
  DECLARE v_statut text;
  BEGIN
    SELECT statut INTO v_statut FROM devis WHERE id = COALESCE(NEW.devis_id, OLD.devis_id);
    IF v_statut = 'envoye' THEN
      RAISE EXCEPTION 'Impossible de modifier les lignes d''un devis envoyé';
    END IF;
    RETURN COALESCE(NEW, OLD);
  END;
  $$ LANGUAGE plpgsql;
`;
const DECLENCHEUR = `
  CREATE TRIGGER "trg_lignes_devis_immuable" BEFORE INSERT OR UPDATE OR DELETE ON "lignes_devis"
    FOR EACH ROW EXECUTE FUNCTION "empecher_modification_lignes_devis_envoye"();`;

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
  const envoye = (e: string) => `${e.slice(0, 35)}1`;
  const brouillon = (e: string) => `${e.slice(0, 35)}2`;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    for (const e of ENTREPRISES) {
      await sous(e);
      await client.query(`INSERT INTO "entreprises" VALUES ($1, 'Jardins')`, [e]);
      await client.query(`INSERT INTO "devis" ("id", "entreprise_id", "statut") VALUES ($2, $1, 'envoye'), ($3, $1, 'brouillon')`, [e, envoye(e), brouillon(e)]);
      await client.query(`INSERT INTO "lignes_devis" ("entreprise_id", "devis_id", "designation") VALUES ($1, $2, 'Taille de haie'), ($1, $3, 'Évacuation des déchets')`, [
        e,
        envoye(e),
        brouillon(e),
      ]);
      await client.query(`INSERT INTO "lignes_prix" ("entreprise_id", "designation") VALUES ($1, 'Tuyau PE 25')`, [e]);
    }
    // Posé après les lignes : le devis envoyé l'est pour de bon quand la migration passe.
    await client.query(DECLENCHEUR);
    await sous(ENTREPRISES[0]!);
    await assert.rejects(
      client.query(`UPDATE "lignes_devis" SET "designation" = 'Autre' WHERE "devis_id" = $1`, [envoye(ENTREPRISES[0]!)]),
      /devis envoyé/,
      "le déclencheur d'essai ne protège rien : la mesure ne prouverait rien"
    );
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await sansContexte();
    assert.deepEqual(await lire(`SELECT * FROM "lignes_devis"`), [], "le propriétaire voit les lignes sans contexte : la mesure ne prouverait rien");

    console.log("=== 0260 sur une base qui a déjà vécu ===");
    await cas("elle s'applique sans contexte d'entreprise, sur les lignes d'un devis envoyé, et se rejoue", async () => {
      await migrer();
      await migrer();
    });
    await cas("ce qui existait est resté : la forme Cause, aucune référence, les mêmes lignes, dans chaque entreprise", async () => {
      for (const e of ENTREPRISES) {
        await sous(e);
        assert.deepEqual(await lire(`SELECT "doc_forme" FROM "entreprises" WHERE "id" = $1`, [e]), [{ doc_forme: null }]);
        assert.deepEqual(await lire(`SELECT "designation", "reference" FROM "lignes_devis" ORDER BY "designation"`), [
          { designation: "Taille de haie", reference: null },
          { designation: "Évacuation des déchets", reference: null },
        ]);
        assert.deepEqual(await lire(`SELECT "designation", "reference" FROM "lignes_prix"`), [{ designation: "Tuyau PE 25", reference: null }]);
      }
    });
    await cas("le devis envoyé reste immuable, sa référence comprise", async () => {
      await sous(ENTREPRISES[1]!);
      await assert.rejects(client.query(`UPDATE "lignes_devis" SET "reference" = 'FAI2020' WHERE "devis_id" = $1`, [envoye(ENTREPRISES[1]!)]), /devis envoyé/);
    });
    await cas("une référence tient sur une case : 80 caractères passent, 81 sont refusés, sur les deux tables", async () => {
      await sous(ENTREPRISES[0]!);
      await client.query(`UPDATE "lignes_devis" SET "reference" = repeat('R', 80) WHERE "devis_id" = $1`, [brouillon(ENTREPRISES[0]!)]);
      await client.query(`UPDATE "lignes_prix" SET "reference" = 'TPE25'`);
      await assert.rejects(
        client.query(`UPDATE "lignes_devis" SET "reference" = repeat('R', 81) WHERE "devis_id" = $1`, [brouillon(ENTREPRISES[0]!)]),
        (e: { constraint?: string }) => e.constraint === "lignes_devis_reference_longueur"
      );
      await assert.rejects(client.query(`UPDATE "lignes_prix" SET "reference" = repeat('R', 81)`), (e: { constraint?: string }) => e.constraint === "lignes_prix_reference_longueur");
    });
    await cas("la forme est un objet ou rien : une liste est refusée", async () => {
      await sous(ENTREPRISES[0]!);
      await client.query(`UPDATE "entreprises" SET "doc_forme" = '{"lignes": {}}'::jsonb WHERE "id" = $1`, [ENTREPRISES[0]]);
      await assert.rejects(
        client.query(`UPDATE "entreprises" SET "doc_forme" = '[1]'::jsonb WHERE "id" = $1`, [ENTREPRISES[0]]),
        (e: { constraint?: string }) => e.constraint === "entreprises_doc_forme_ck"
      );
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0260 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
