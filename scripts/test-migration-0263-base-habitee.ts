import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { enTeteDuRetour } from "../src/lib/passage-entretien";

/**
 * **LA MIGRATION 0263 SUR UNE BASE QUI A DÉJÀ DES RETOURS PARTIS.**
 *
 * Elle fige l'en-tête de chaque retour d'intervention envoyé avant elle sur ce
 * qu'il montre ce jour-là (sa réponse du 27 décembre 2026, « Ok pour le
 * retour »). Elle écrit sous FORCE RLS, sans contexte : une base vide la
 * rendrait verte sans rien prouver (`.claude/rules/migrations.md`).
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0263_retour_garde_son_en_tete.sql");
const SCHEMA = `epreuve_0263_${process.pid}`;
const ENTREPRISES = [
  { id: "11111111-1111-1111-1111-111111111111", nom: "Jardins Rialland", adresse: "3 rue des Saules, Rezé", siret: "12345678200010" },
  { id: "44444444-4444-4444-4444-444444444444", nom: "Bocage Services", adresse: null, siret: null },
];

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

/** Les tables réduites à ce que la migration lit et touche, écrites à la main : le schéma TypeScript décrit l'état d'APRÈS. */
const cloisonnee = (nom: string, colonnes: string) => `
  CREATE TABLE "${nom}" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "entreprise_id" uuid NOT NULL, ${colonnes});
  ALTER TABLE "${nom}" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "${nom}" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "${nom}_isolation" ON "${nom}"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);`;
const TABLES_AVANT = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY, "nom" text NOT NULL, "adresse" text, "siret" text, "telephone" text, "email" text);
  ${cloisonnee("clients", '"nom" text NOT NULL, "adresse" text, "telephone" text')}
  ${cloisonnee("passages_entretien", '"client_id" uuid, "jour" date NOT NULL, "client_nom" text, "envoye_le" timestamptz')}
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
  const poser = async (requete: string, valeurs: unknown[]) => (await client.query(requete, valeurs)).rows[0]?.id as string;
  const EN_TETE = `"jour"::text AS jour, "entreprise_nom", "entreprise_adresse", "entreprise_siret", "entreprise_telephone", "entreprise_email", "client_adresse", "client_telephone"`;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    for (const e of ENTREPRISES) {
      await sous(e.id);
      await client.query(`INSERT INTO "entreprises" VALUES ($1, $2, $3, $4, '0240000001', NULL)`, [e.id, e.nom, e.adresse, e.siret]);
      const garnier = await poser(`INSERT INTO "clients" ("entreprise_id", "nom", "adresse", "telephone") VALUES ($1, 'Mme Garnier', '8 impasse du Moulin, Vertou', '0600000002') RETURNING id`, [e.id]);
      const passage = (jour: string, clientId: string | null, envoye: boolean) =>
        client.query(`INSERT INTO "passages_entretien" ("entreprise_id", "client_id", "jour", "client_nom", "envoye_le") VALUES ($1, $2, $3, $4, $5)`, [e.id, clientId, jour, clientId ? "Mme Garnier" : null, envoye ? new Date("2026-12-02T16:00:00Z") : null]);
      await passage("2026-12-02", garnier, true);
      // Son client a disparu depuis (`ON DELETE SET NULL`) : rien ne s'invente.
      await passage("2026-12-03", null, true);
      // Un brouillon n'est pas parti : il n'a rien à figer.
      await passage("2026-12-04", garnier, false);
    }
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await sansContexte();
    assert.deepEqual(await lire(`SELECT * FROM "passages_entretien"`), [], "le propriétaire voit les passages sans contexte : la mesure ne prouverait rien");

    console.log("=== 0263 sur une base qui a déjà des retours partis ===");
    await cas("elle s'applique sans contexte d'entreprise", async () => {
      await migrer();
    });
    await cas("chaque retour parti fige l'en-tête qu'il montre, dans chaque entreprise ; un brouillon ne fige rien", async () => {
      for (const e of ENTREPRISES) {
        await sous(e.id);
        const lignes = await lire(`SELECT ${EN_TETE} FROM "passages_entretien" ORDER BY "jour"`);
        const entreprise = { entreprise_nom: e.nom, entreprise_adresse: e.adresse, entreprise_siret: e.siret, entreprise_telephone: "0240000001", entreprise_email: null };
        assert.deepEqual(lignes, [
          { jour: "2026-12-02", ...entreprise, client_adresse: "8 impasse du Moulin, Vertou", client_telephone: "0600000002" },
          { jour: "2026-12-03", ...entreprise, client_adresse: null, client_telephone: null },
          { jour: "2026-12-04", entreprise_nom: null, entreprise_adresse: null, entreprise_siret: null, entreprise_telephone: null, entreprise_email: null, client_adresse: null, client_telephone: null },
        ]);
        // Le code les lit comme figés, et non sur l'entreprise du jour.
        const l = lignes[0];
        const lu = enTeteDuRetour(
          { entrepriseNom: l.entreprise_nom, entrepriseAdresse: l.entreprise_adresse, entrepriseSiret: l.entreprise_siret, entrepriseTelephone: l.entreprise_telephone, entrepriseEmail: l.entreprise_email, clientAdresse: l.client_adresse, clientTelephone: l.client_telephone },
          { entrepriseNom: "l'entreprise du jour", entrepriseAdresse: null, entrepriseSiret: null, entrepriseTelephone: null, entrepriseEmail: null }
        );
        assert.equal(lu.entrepriseNom, e.nom, `${e.nom} : le code ne lit pas l'en-tête figé`);
      }
    });
    await cas("rejouée, elle ne refige pas un retour déjà figé sur une entreprise changée depuis", async () => {
      const e = ENTREPRISES[0]!;
      await sous(e.id);
      await client.query(`UPDATE "entreprises" SET "nom" = 'Jardins Rialland-Leroy', "adresse" = '1 place du Marché, Clisson' WHERE "id" = $1`, [e.id]);
      await client.query(`UPDATE "clients" SET "adresse" = '12 rue Neuve, Nantes'`);
      await sansContexte();
      await migrer();
      await sous(e.id);
      assert.deepEqual(await lire(`SELECT "entreprise_nom", "entreprise_adresse", "client_adresse" FROM "passages_entretien" WHERE "jour" = '2026-12-02'`), [
        { entreprise_nom: "Jardins Rialland", entreprise_adresse: "3 rue des Saules, Rezé", client_adresse: "8 impasse du Moulin, Vertou" },
      ]);
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0263 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
