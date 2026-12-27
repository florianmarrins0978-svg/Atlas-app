import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { ceQueDitLaFiche } from "../src/lib/fiche-securite";

/**
 * **LA MIGRATION 0266 SUR UNE BASE QUI A DÉJÀ DES FICHES SIGNÉES.**
 *
 * Elle arrête chaque fiche signée avant elle sur ce qu'elle imprime ce jour-là
 * du chantier (sa règle du 26 décembre 2026 : *« une fiche qui est signée,
 * arrêtée, on ne peut pas modifier les informations »*). Elle écrit sous FORCE
 * RLS, sans contexte : une base vide la rendrait verte sans rien prouver
 * (`.claude/rules/migrations.md`).
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0266_fiche_signee_arretee.sql");
const SCHEMA = `epreuve_0266_${process.pid}`;
const ENTREPRISES = [
  { id: "11111111-1111-1111-1111-111111111111", nom: "Jardins Rialland" },
  { id: "44444444-4444-4444-4444-444444444444", nom: "Bocage Services" },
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
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY, "nom" text NOT NULL);
  ${cloisonnee("clients", '"nom" text NOT NULL')}
  ${cloisonnee("chantiers", '"nom" text NOT NULL, "client_id" uuid, "adresse_chantier" text, "date_planifiee" date, "deleted_at" timestamptz')}
  ${cloisonnee("devis", '"chantier_id" uuid NOT NULL, "numero_commercial" text NOT NULL, "numero_version" integer NOT NULL')}
  ${cloisonnee("fiches_securite", '"chantier_id" uuid NOT NULL UNIQUE, "contenu" jsonb NOT NULL, "signee_le" timestamptz')}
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

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    for (const e of ENTREPRISES) {
      await sous(e.id);
      await client.query(`INSERT INTO "entreprises" VALUES ($1, $2)`, [e.id, e.nom]);
      const pagnol = await poser(`INSERT INTO "clients" ("entreprise_id", "nom") VALUES ($1, 'Mme Pagnol') RETURNING id`, [e.id]);
      const vide = await poser(`INSERT INTO "clients" ("entreprise_id", "nom") VALUES ($1, '') RETURNING id`, [e.id]);
      const chantier = (nom: string, clientId: string | null, adresse: string | null, jour: string | null, supprime: boolean) =>
        poser(`INSERT INTO "chantiers" ("entreprise_id", "nom", "client_id", "adresse_chantier", "date_planifiee", "deleted_at") VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`, [e.id, nom, clientId, adresse, jour, supprime ? new Date() : null]);
      const haie = await chantier("Taille de haie", pagnol, "2 route de Vertou, Vertou", "2026-12-02", false);
      const elagage = await chantier("Élagage", null, null, null, false);
      const abattage = await chantier("Abattage", vide, "Le Bourg", "2026-11-20", true);
      const encours = await chantier("Tonte", pagnol, "Clisson", "2027-01-08", false);
      await client.query(`INSERT INTO "devis" ("entreprise_id", "chantier_id", "numero_commercial", "numero_version") VALUES ($1, $2, '2026-000041', 1), ($1, $2, '2026-000042', 2)`, [e.id, haie]);
      const fiche = (chantierId: string, signee: boolean) =>
        client.query(`INSERT INTO "fiches_securite" ("entreprise_id", "chantier_id", "contenu", "signee_le") VALUES ($1, $2, '{"gps":"47.1, -1.5"}', $3)`, [e.id, chantierId, signee ? new Date("2026-12-02T06:45:00Z") : null]);
      await fiche(haie, true);
      await fiche(elagage, true);
      await fiche(abattage, true);
      await fiche(encours, false);
    }
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await sansContexte();
    assert.deepEqual(await lire(`SELECT * FROM "fiches_securite"`), [], "le propriétaire voit les fiches sans contexte : la mesure ne prouverait rien");

    console.log("=== 0266 sur une base qui a déjà des fiches signées ===");
    const avantLaMigration = new Date();
    await cas("elle s'applique sans contexte d'entreprise", async () => {
      await migrer();
    });
    await cas("chaque fiche signée est arrêtée sur son chantier, dans chaque entreprise ; une fiche en cours ne l'est pas", async () => {
      for (const e of ENTREPRISES) {
        await sous(e.id);
        const lues = (await lire(`SELECT c."nom" AS chantier, f."chantier_signe" AS arrete, f."signee_le" AS signee FROM "fiches_securite" f JOIN "chantiers" c ON c.id = f.chantier_id`)).sort((a, b) => a.chantier.localeCompare(b.chantier, "fr"));
        // Arrêtées le jour de la migration, pas celui de la signature ; et la règle
        // du code les tient pour l'arrêt de leur signature.
        for (const l of lues.filter((x) => x.arrete)) {
          const le = new Date(l.arrete.arreteLe);
          assert.ok(le >= new Date(avantLaMigration.getTime() - 1000) && le <= new Date(Date.now() + 1000), `${l.chantier} : arrêtée le ${l.arrete.arreteLe}, pas le jour de la migration`);
          assert.equal(ceQueDitLaFiche({ signeeLe: l.signee, chantierSigne: l.arrete }, { chantierNom: "le chantier du jour" }).chantierNom, l.chantier, `${l.chantier} : le code ne lit pas son arrêt`);
        }
        const lignes = lues.map(({ chantier, arrete }) => ({ chantier, arrete: arrete ? (({ arreteLe: _, ...reste }) => reste)(arrete) : null }));
        assert.deepEqual(lignes, [
          { chantier: "Abattage", arrete: { chantierNom: "Abattage", numeroDevis: null, adresse: "Le Bourg", datePlanifiee: "2026-11-20", entrepriseNom: e.nom, clientNom: null } },
          { chantier: "Élagage", arrete: { chantierNom: "Élagage", numeroDevis: null, adresse: null, datePlanifiee: null, entrepriseNom: e.nom, clientNom: null } },
          { chantier: "Taille de haie", arrete: { chantierNom: "Taille de haie", numeroDevis: "2026-000042", adresse: "2 route de Vertou, Vertou", datePlanifiee: "2026-12-02", entrepriseNom: e.nom, clientNom: "Mme Pagnol" } },
          { chantier: "Tonte", arrete: null },
        ]);
        // Leur carte du jour de la signature n'a été écrite nulle part : aucune
        // n'est inventée, la première impression la fera (`laCarteDeLaFicheSignee`).
        assert.deepEqual(await lire(`SELECT count(*)::int AS n FROM "fiches_securite" WHERE "carte_signee" IS NOT NULL`), [{ n: 0 }], "la migration a posé une carte");
      }
    });
    await cas("rejouée, elle ne réarrête pas une fiche déjà arrêtée sur un chantier changé depuis", async () => {
      const e = ENTREPRISES[0]!;
      await sous(e.id);
      await client.query(`UPDATE "chantiers" SET "nom" = 'Taille de haie (bis)', "date_planifiee" = '2027-02-01' WHERE "nom" = 'Taille de haie'`);
      await sansContexte();
      await migrer();
      await sous(e.id);
      assert.deepEqual(await lire(`SELECT f."chantier_signe"->>'chantierNom' AS nom, f."chantier_signe"->>'datePlanifiee' AS jour FROM "fiches_securite" f JOIN "chantiers" c ON c.id = f.chantier_id WHERE c."nom" = 'Taille de haie (bis)'`), [
        { nom: "Taille de haie", jour: "2026-12-02" },
      ]);
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0266 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
