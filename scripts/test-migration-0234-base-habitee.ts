import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0234 PASSE-T-ELLE SUR UNE BASE QUI A DÉJÀ ENVOYÉ ?**
 *
 * 0234 ajoute 'whatsapp' aux quatre contrôles de canal (clients, envois de
 * devis, de factures, des dates du mois). Une base vide accepterait n'importe
 * quel contrôle ; celle du patron porte des clients et des envois, sous FORCE
 * RLS, dans plusieurs entreprises. Cette suite joue le VRAI fichier sur les
 * quatre tables reconstituées, peuplées sous le contexte de deux entreprises,
 * puis relues sans lui (`.claude/rules/migrations.md`).
 */

const RACINE = path.join(__dirname, "..");
const FICHIER = path.join(RACINE, "drizzle", "0234_whatsapp_comme_canal.sql");
const SCHEMA = `epreuve_0234_${process.pid}`;
const ENTREPRISE = "11111111-1111-1111-1111-111111111111";
const AUTRE_ENTREPRISE = "44444444-4444-4444-4444-444444444444";

/** Les quatre tables et leur colonne de canal, telles que 0233 les laisse. */
const TABLES = [
  { table: "clients", colonne: "canal_communication", nullable: true },
  { table: "envois_devis", colonne: "canal", nullable: false },
  { table: "envois_factures", colonne: "canal", nullable: false },
  { table: "envois_dates_contrat", colonne: "canal", nullable: false },
] as const;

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
 * Le contrôle s'écrit comme 0015, 0024 et 0108 l'ont écrit, sans nom : c'est
 * PostgreSQL qui le nomme, et 0234 doit retrouver ce nom-là.
 */
function tableEn0233(t: (typeof TABLES)[number]): string {
  return `
    CREATE TABLE "${t.table}" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "entreprise_id" uuid NOT NULL,
      "${t.colonne}" text ${t.nullable ? "" : "NOT NULL"} CHECK ("${t.colonne}" IN ('sms', 'email'))
    );
    ALTER TABLE "${t.table}" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE "${t.table}" FORCE ROW LEVEL SECURITY;
    CREATE POLICY "${t.table}_isolation" ON "${t.table}"
      USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
      WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
  `;
}

async function main() {
  const url = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ Ni DATABASE_ADMIN_URL ni DATABASE_URL : impossible de mesurer quoi que ce soit.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const sousContexte = (entreprise: string) =>
    client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    for (const t of TABLES) await client.query(tableEn0233(t));

    // Posées comme l'application les pose : sous le contexte de l'entreprise.
    for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
      await sousContexte(entreprise);
      for (const t of TABLES) {
        const valeurs = t.nullable ? ["sms", "email", null] : ["sms", "email"];
        for (const v of valeurs) {
          await client.query(`INSERT INTO "${t.table}" ("entreprise_id", "${t.colonne}") VALUES ($1, $2)`, [entreprise, v]);
        }
      }
    }
    // Rendu avant la migration : un script de migration n'en pose aucun.
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);

    const compter = async (entreprise: string) => {
      await sousContexte(entreprise);
      const comptes: Record<string, string> = {};
      for (const t of TABLES) {
        const { rows } = await client.query<{ valeurs: string }>(
          `SELECT string_agg(coalesce("${t.colonne}", 'nul'), ',' ORDER BY "${t.colonne}") AS valeurs FROM "${t.table}"`
        );
        comptes[t.table] = rows[0].valeurs;
      }
      return comptes;
    };
    const avant: Record<string, Record<string, string>> = {
      [ENTREPRISE]: await compter(ENTREPRISE),
      [AUTRE_ENTREPRISE]: await compter(AUTRE_ENTREPRISE),
    };
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);

    console.log("=== 0234 sur une base qui a déjà envoyé ===");

    const appliquer = async () => {
      await client.query("BEGIN");
      try {
        await client.query(readFileSync(FICHIER, "utf8"));
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`la migration refuse de s'appliquer : ${(e as Error).message}`);
      }
    };

    await cas("elle s'applique sur des lignes de deux entreprises", appliquer);

    await cas("aucune ligne n'a bougé, dans aucune des deux entreprises", async () => {
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
        assert.deepEqual(await compter(entreprise), avant[entreprise], `les lignes de ${entreprise} ont changé`);
      }
    });

    for (const t of TABLES) {
      await cas(`${t.table} accepte 'whatsapp'`, async () => {
        await sousContexte(ENTREPRISE);
        await client.query(`INSERT INTO "${t.table}" ("entreprise_id", "${t.colonne}") VALUES ($1, 'whatsapp')`, [ENTREPRISE]);
      });
      await cas(`${t.table} refuse toujours un canal qui n'existe pas`, async () => {
        await sousContexte(ENTREPRISE);
        await client.query("BEGIN");
        let refuse = false;
        try {
          await client.query(`INSERT INTO "${t.table}" ("entreprise_id", "${t.colonne}") VALUES ($1, 'telegram')`, [ENTREPRISE]);
        } catch (e) {
          refuse = /check constraint/i.test((e as Error).message);
        }
        await client.query("ROLLBACK");
        assert.equal(refuse, true, "le contrôle a disparu au lieu de s'élargir");
      });
    }

    await cas("un client sans canal convenu reste possible", async () => {
      await sousContexte(ENTREPRISE);
      await client.query(`INSERT INTO "clients" ("entreprise_id", "canal_communication") VALUES ($1, NULL)`, [ENTREPRISE]);
    });

    await cas("rejouée, elle ne change rien et ne double aucun contrôle", async () => {
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
      await appliquer();
      const { rows } = await client.query<{ total: string }>(
        `SELECT count(*) AS total FROM pg_constraint c JOIN pg_class r ON r.oid = c.conrelid
          WHERE r.relnamespace = $1::regnamespace AND c.contype = 'c'`,
        [SCHEMA]
      );
      assert.equal(Number(rows[0].total), TABLES.length, "un contrôle de canal s'est ajouté au lieu de se remplacer");
    });

    await cas("LA GARDE RLS N'A JAMAIS ÉTÉ LEVÉE sur les quatre tables", async () => {
      const { rows } = await client.query<{ relname: string; relforcerowsecurity: boolean; relrowsecurity: boolean }>(
        `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
          WHERE relkind = 'r' AND relnamespace = $1::regnamespace`,
        [SCHEMA]
      );
      assert.equal(rows.length, TABLES.length);
      for (const r of rows) {
        assert.equal(r.relrowsecurity, true, `${r.relname} : la RLS a été désactivée`);
        assert.equal(r.relforcerowsecurity, true, `${r.relname} : FORCE a été levé`);
      }
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`).catch(() => {
      console.error(`  (le schéma d'épreuve ${SCHEMA} n'a pas pu être retiré)`);
    });
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0234 sur une base habitée, ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
