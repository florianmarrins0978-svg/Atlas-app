import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { tauxRendus, type TauxAvantAutoliquidation } from "../src/lib/autoliquidation";

/**
 * **LA MIGRATION 0215 VOIT-ELLE LES PIÈCES D'UNE BASE QUI A DÉJÀ VÉCU ?**
 *
 * 0215 remet sans TVA les factures et les contrats en préparation des
 * entreprises déjà en franchise (`drizzle/0215_franchise_sans_tva.sql`). Trois
 * tables sous FORCE ROW LEVEL SECURITY, et `atlas_owner` n'a pas BYPASSRLS :
 * sans contexte, ses UPDATE passeraient dans le vide sans un mot, et la
 * migration se dirait réussie (la panne du 13 septembre 2026,
 * `.claude/rules/migrations.md`). Seule une base HABITÉE, aux lignes posées
 * sous leur contexte comme chez lui, peut le montrer.
 *
 * Le modèle est `test-migration-0087-base-habitee.ts` : le VRAI fichier, joué
 * sur les tables reconstituées dans l'état où 0214 les laisse (les seules
 * colonnes que 0215 lit ou écrit), RLS comprise, dans un schéma d'épreuve
 * retiré à la fin.
 *
 * **Et les taux gardés doivent se RENDRE** : relus par `tauxRendus`, la règle
 * même que le code applique en sortant de la franchise. Une forme écrite en
 * SQL qui différerait de celle du code rendrait 20 % là où il avait mis 10 %.
 */

const RACINE = path.join(__dirname, "..");
const FICHIER = path.join(RACINE, "drizzle", "0215_franchise_sans_tva.sql");
const SCHEMA = `epreuve_0215_${process.pid}`;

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

const ISOLATION = (table: string) => `
  ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "${table}_isolation" ON "${table}"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
`;

const TABLES_EN_0214 = `
  CREATE TABLE "entreprises" (
    "id" uuid PRIMARY KEY,
    "regime_tva" text NOT NULL
  );
  CREATE TABLE "factures" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "statut" text NOT NULL,
    "autoliquidation" boolean NOT NULL DEFAULT false,
    "taux_tva" numeric(5, 2) NOT NULL,
    "taux_avant_autoliquidation" jsonb
  );
  CREATE TABLE "lignes_facture" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "facture_id" uuid NOT NULL,
    "taux_tva" numeric(5, 2)
  );
  CREATE TABLE "contrats_entretien" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "statut" text NOT NULL,
    "taux_tva" numeric(5, 2) NOT NULL
  );
  -- Sans la RLS, cette suite mentirait : c'est elle qui rend les lignes
  -- invisibles au rôle qui migre.
  ${ISOLATION("factures")}
  ${ISOLATION("lignes_facture")}
  ${ISOLATION("contrats_entretien")}
`;

const FRANCHISE = "11111111-1111-1111-1111-111111111111";
const ASSUJETTIE = "22222222-2222-2222-2222-222222222222";

async function main() {
  const url = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ Ni DATABASE_ADMIN_URL ni DATABASE_URL : impossible de mesurer quoi que ce soit.");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const dansLeContexte = (entrepriseId: string) =>
    client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entrepriseId]);
  const un = async <T>(requete: string, valeurs: unknown[] = []) =>
    (await client.query(requete, valeurs)).rows[0] as T;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_EN_0214);
    await client.query(`INSERT INTO "entreprises" VALUES ($1, 'franchise'), ($2, 'assujettie')`, [FRANCHISE, ASSUJETTIE]);

    // ─── LA BASE HABITÉE, posée comme l'application la pose ────────────────
    await dansLeContexte(FRANCHISE);
    const aRemettre = await un<{ id: string }>(
      `INSERT INTO "factures" ("entreprise_id", "statut", "taux_tva") VALUES ($1, 'brouillon', 20) RETURNING id`,
      [FRANCHISE]
    );
    const l20 = await un<{ id: string }>(
      `INSERT INTO "lignes_facture" ("entreprise_id", "facture_id", "taux_tva") VALUES ($1, $2, 20) RETURNING id`,
      [FRANCHISE, aRemettre.id]
    );
    const l10 = await un<{ id: string }>(
      `INSERT INTO "lignes_facture" ("entreprise_id", "facture_id", "taux_tva") VALUES ($1, $2, 10) RETURNING id`,
      [FRANCHISE, aRemettre.id]
    );
    const lSuit = await un<{ id: string }>(
      `INSERT INTO "lignes_facture" ("entreprise_id", "facture_id", "taux_tva") VALUES ($1, $2, NULL) RETURNING id`,
      [FRANCHISE, aRemettre.id]
    );
    // Une facture à zéro dont UNE ligne porte encore 10 % : elle aussi.
    const ligneSeule = await un<{ id: string }>(
      `INSERT INTO "factures" ("entreprise_id", "statut", "taux_tva") VALUES ($1, 'brouillon', 0) RETURNING id`,
      [FRANCHISE]
    );
    await client.query(
      `INSERT INTO "lignes_facture" ("entreprise_id", "facture_id", "taux_tva") VALUES ($1, $2, 10)`,
      [FRANCHISE, ligneSeule.id]
    );
    const dejaSans = await un<{ id: string }>(
      `INSERT INTO "factures" ("entreprise_id", "statut", "taux_tva") VALUES ($1, 'brouillon', 0) RETURNING id`,
      [FRANCHISE]
    );
    const emise = await un<{ id: string }>(
      `INSERT INTO "factures" ("entreprise_id", "statut", "taux_tva") VALUES ($1, 'emise', 20) RETURNING id`,
      [FRANCHISE]
    );
    const sousTraitance = await un<{ id: string }>(
      `INSERT INTO "factures" ("entreprise_id", "statut", "autoliquidation", "taux_tva", "taux_avant_autoliquidation")
       VALUES ($1, 'brouillon', true, 0, '{"facture":"10.00","lignes":{}}') RETURNING id`,
      [FRANCHISE]
    );
    const contratBrouillon = await un<{ id: string }>(
      `INSERT INTO "contrats_entretien" ("entreprise_id", "statut", "taux_tva") VALUES ($1, 'brouillon', 20) RETURNING id`,
      [FRANCHISE]
    );
    const contratParti = await un<{ id: string }>(
      `INSERT INTO "contrats_entretien" ("entreprise_id", "statut", "taux_tva") VALUES ($1, 'accepte', 20) RETURNING id`,
      [FRANCHISE]
    );
    await dansLeContexte(ASSUJETTIE);
    const voisine = await un<{ id: string }>(
      `INSERT INTO "factures" ("entreprise_id", "statut", "taux_tva") VALUES ($1, 'brouillon', 20) RETURNING id`,
      [ASSUJETTIE]
    );
    const contratVoisin = await un<{ id: string }>(
      `INSERT INTO "contrats_entretien" ("entreprise_id", "statut", "taux_tva") VALUES ($1, 'brouillon', 20) RETURNING id`,
      [ASSUJETTIE]
    );
    // Le contexte est RENDU : un script de migration n'en pose aucun.
    await dansLeContexte("");

    console.log("=== 0215 sur une base qui a déjà vécu ===");

    await cas("elle s'applique", async () => {
      await client.query("BEGIN");
      try {
        await client.query(readFileSync(FICHIER, "utf8"));
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`la migration refuse de s'appliquer : ${(e as Error).message}`);
      }
    });

    const facture = async (entrepriseId: string, id: string) => {
      await dansLeContexte(entrepriseId);
      return un<{ taux_tva: string; taux_avant_autoliquidation: TauxAvantAutoliquidation | null }>(
        `SELECT taux_tva::text, taux_avant_autoliquidation FROM "factures" WHERE id = $1`,
        [id]
      );
    };
    const lignes = async (entrepriseId: string, factureId: string) => {
      await dansLeContexte(entrepriseId);
      return (
        await client.query<{ id: string; taux_tva: string | null }>(
          `SELECT id, taux_tva::text FROM "lignes_facture" WHERE facture_id = $1`,
          [factureId]
        )
      ).rows;
    };
    const contrat = async (entrepriseId: string, id: string) => {
      await dansLeContexte(entrepriseId);
      return un<{ taux_tva: string }>(`SELECT taux_tva::text FROM "contrats_entretien" WHERE id = $1`, [id]);
    };

    await cas("la facture en préparation d'une entreprise en franchise est remise sans TVA", async () => {
      // **C'est ICI qu'elle rougit si la RLS lui cache les lignes** : sans
      // contexte, la facture resterait à 20 %, sans une erreur.
      assert.equal((await facture(FRANCHISE, aRemettre.id)).taux_tva, "0.00", "la migration n'a pas vu la facture");
      for (const l of await lignes(FRANCHISE, aRemettre.id)) assert.equal(l.taux_tva, "0.00", "une ligne porte encore sa TVA");
    });

    await cas("une facture à zéro dont une ligne portait 10 % est remise aussi", async () => {
      for (const l of await lignes(FRANCHISE, ligneSeule.id)) assert.equal(l.taux_tva, "0.00");
    });

    await cas("ses taux d'avant sont gardés, et la règle du code les rend tels quels", async () => {
      const f = await facture(FRANCHISE, aRemettre.id);
      assert.ok(f.taux_avant_autoliquidation, "les taux d'avant n'ont pas été gardés");
      const rendus = tauxRendus(
        { tauxTva: f.taux_tva, lignes: await lignes(FRANCHISE, aRemettre.id).then((ls) => ls.map((l) => ({ id: l.id, tauxTva: l.taux_tva }))) },
        f.taux_avant_autoliquidation,
        "5.50"
      );
      assert.equal(rendus.tauxTva, "20.00");
      const par = new Map(rendus.lignes.map((l) => [l.id, l.tauxTva]));
      assert.equal(par.get(l20.id), "20.00");
      assert.equal(par.get(l10.id), "10.00", "la ligne à 10 % ne redeviendrait pas à 10 %");
      assert.equal(par.get(lSuit.id), null, "la ligne qui suivait la facture ne la suivrait plus");
    });

    await cas("une facture déjà sans TVA n'est pas touchée", async () => {
      const f = await facture(FRANCHISE, dejaSans.id);
      assert.equal(f.taux_avant_autoliquidation, null);
    });

    await cas("une facture émise, et une facture en sous-traitance, ne bougent pas", async () => {
      assert.equal((await facture(FRANCHISE, emise.id)).taux_tva, "20.00", "une facture PARTIE a été réécrite");
      const s = await facture(FRANCHISE, sousTraitance.id);
      assert.deepEqual(s.taux_avant_autoliquidation, { facture: "10.00", lignes: {} }, "les taux gardés de la sous-traitance ont été écrasés");
    });

    await cas("le contrat en préparation passe à zéro, le contrat parti ne bouge pas", async () => {
      assert.equal((await contrat(FRANCHISE, contratBrouillon.id)).taux_tva, "0.00");
      assert.equal((await contrat(FRANCHISE, contratParti.id)).taux_tva, "20.00");
    });

    await cas("une entreprise assujettie n'est pas touchée", async () => {
      assert.equal((await facture(ASSUJETTIE, voisine.id)).taux_tva, "20.00");
      assert.equal((await contrat(ASSUJETTIE, contratVoisin.id)).taux_tva, "20.00");
    });

    await cas("rien n'a été effacé", async () => {
      await dansLeContexte(FRANCHISE);
      assert.equal((await un<{ n: string }>(`SELECT count(*)::text AS n FROM "factures"`)).n, "5");
      assert.equal((await un<{ n: string }>(`SELECT count(*)::text AS n FROM "lignes_facture"`)).n, "4");
    });

    await cas("la RLS est toujours forcée sur les trois tables", async () => {
      const { rows } = await client.query<{ relname: string; force: boolean }>(
        `SELECT relname, relforcerowsecurity AS force FROM pg_class
          WHERE relnamespace = $1::regnamespace AND relname IN ('factures', 'lignes_facture', 'contrats_entretien')`,
        [SCHEMA]
      );
      assert.equal(rows.length, 3);
      for (const r of rows) assert.equal(r.force, true, `FORCE a été levé sur ${r.relname}`);
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`).catch(() => {
      console.error(`  (le schéma d'épreuve ${SCHEMA} n'a pas pu être retiré)`);
    });
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0215 sur une base habitée — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
