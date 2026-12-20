import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0239 SUR UNE BASE QUI A DÉJÀ DES ÉCHÉANCIERS.**
 *
 * 0239 remplace la contrainte du rang de 0088 (1 à 3) par une autre (au-delà
 * de 3, son mot) et en pose une sur le mot : deux contraintes posées sur des
 * lignes déjà là. Sur une base vide, tout serait vert par construction :
 * celle-ci joue le VRAI fichier sur les tables reconstituées telles que 0088
 * les laisse, sous FORCE RLS, son déclencheur des devis partis compris,
 * peuplées dans deux entreprises (`.claude/rules/migrations.md`). Le
 * propriétaire n'a pas `BYPASSRLS` : la validation d'une contrainte, elle,
 * lit toutes les lignes, et les deux entreprises sont relues après.
 */

const RACINE = path.join(__dirname, "..");
const FICHIER = path.join(RACINE, "drizzle", "0239_moment_ecrit_d_un_acompte.sql");
const SCHEMA = `epreuve_0239_${process.pid}`;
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

const SOUS_RLS = ["devis", "acomptes_devis"];

/**
 * `acomptes_devis` et son déclencheur tels que 0088 les crée, mot pour mot ;
 * `devis` réduit à ce que le déclencheur lit. Écrites à la main : le schéma
 * TypeScript décrit l'état d'APRÈS.
 */
const TABLES_EN_0238 = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY);
  CREATE TABLE "devis" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "statut" text NOT NULL
  );
  CREATE TABLE "acomptes_devis" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
    "devis_id" uuid NOT NULL REFERENCES "devis"("id") ON DELETE CASCADE,
    "rang" smallint NOT NULL,
    "taux_cumule" numeric(5, 2) NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "acomptes_devis_rang_connu" CHECK ("rang" BETWEEN 1 AND 3),
    CONSTRAINT "acomptes_devis_taux_borne" CHECK ("taux_cumule" >= 0 AND "taux_cumule" <= 100)
  );
  CREATE UNIQUE INDEX "acomptes_devis_unique" ON "acomptes_devis" ("devis_id", "rang");
  CREATE FUNCTION "refuser_acompte_sur_devis_envoye"() RETURNS trigger AS $$
  DECLARE
    statut_du_devis text;
  BEGIN
    SELECT "statut" INTO statut_du_devis FROM "devis"
      WHERE "id" = COALESCE(NEW."devis_id", OLD."devis_id");
    IF statut_du_devis = 'envoye' THEN
      RAISE EXCEPTION 'Les acomptes d''un devis envoyé ne se modifient plus (devis %).',
        COALESCE(NEW."devis_id", OLD."devis_id");
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;
  CREATE TRIGGER "acomptes_devis_immuables"
    BEFORE INSERT OR UPDATE OR DELETE ON "acomptes_devis"
    FOR EACH ROW EXECUTE FUNCTION "refuser_acompte_sur_devis_envoye"();
  ${SOUS_RLS.map(isolation).join("\n")}
`;

type Pose = { brouillon: string; parti: string };

async function main() {
  const url = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ Ni DATABASE_ADMIN_URL ni DATABASE_URL : impossible de mesurer quoi que ce soit.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const sousContexte = (entreprise: string) => client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
  const sansContexte = () => client.query(`SELECT set_config('app.entreprise_id', '', false)`);
  const un = async (sql: string, params: unknown[]) => (await client.query<{ id: string }>(sql, params)).rows[0].id;
  const poses = new Map<string, Pose>();

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_EN_0238);

    // Chaque entreprise : un devis en préparation à trois acomptes, un devis
    // parti à deux (posés avant son départ, comme l'appli le fait).
    for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
      await client.query(`INSERT INTO "entreprises" ("id") VALUES ($1)`, [entreprise]);
      await sousContexte(entreprise);
      const brouillon = await un(`INSERT INTO "devis" ("entreprise_id", "statut") VALUES ($1, 'brouillon') RETURNING "id"`, [entreprise]);
      const parti = await un(`INSERT INTO "devis" ("entreprise_id", "statut") VALUES ($1, 'brouillon') RETURNING "id"`, [entreprise]);
      for (const [devis, taux] of [
        [brouillon, ["30", "50", "75"]],
        [parti, ["40", "60"]],
      ] as const) {
        for (const [i, t] of taux.entries()) {
          await client.query(`INSERT INTO "acomptes_devis" ("entreprise_id", "devis_id", "rang", "taux_cumule") VALUES ($1, $2, $3, $4)`, [
            entreprise,
            devis,
            i + 1,
            t,
          ]);
        }
      }
      await client.query(`UPDATE "devis" SET "statut" = 'envoye' WHERE "id" = $1`, [parti]);
      poses.set(entreprise, { brouillon, parti });
    }
    await sansContexte();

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

    /** Les échéanciers des deux entreprises, relus sous leur contexte. */
    const photo = async () => {
      const lu: Record<string, unknown> = {};
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
        await sousContexte(entreprise);
        lu[entreprise] = (
          await client.query(`SELECT "devis_id", "rang", "taux_cumule" FROM "acomptes_devis" ORDER BY "devis_id", "rang"`)
        ).rows;
      }
      await sansContexte();
      return lu;
    };

    /** Rejoué dans une transaction annulée : chaque cas part de la même base. */
    const essayer = async (entreprise: string, jouer: () => Promise<void>) => {
      await sousContexte(entreprise);
      await client.query("BEGIN");
      try {
        await jouer();
      } finally {
        await client.query("ROLLBACK");
        await sansContexte();
      }
    };
    /** Une écriture refusée par la base : elle lève, et l'on dit pourquoi. */
    const refusee = async (sql: string, params: unknown[], motif: RegExp) => {
      await client.query("SAVEPOINT essai");
      try {
        await client.query(sql, params);
        throw new Error(`acceptée : ${JSON.stringify(params)}`);
      } catch (e) {
        if ((e as Error).message.startsWith("acceptée")) throw e;
        assert.match((e as Error).message, motif);
      } finally {
        await client.query("ROLLBACK TO SAVEPOINT essai");
      }
    };
    const QUATRIEME = `INSERT INTO "acomptes_devis" ("entreprise_id", "devis_id", "rang", "taux_cumule", "moment") VALUES ($1, $2, $3, $4, $5)`;

    const avant = await photo();

    await cas("la base porte cinq acomptes par entreprise avant 0239", async () => {
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) assert.equal((avant[entreprise] as unknown[]).length, 5);
    });

    await cas("0239 s'applique sur la base habitée, et se rejoue sans rien casser", async () => {
      await appliquer();
      await appliquer();
    });

    await cas("aucun acompte en place n'a bougé, dans aucune des deux entreprises", async () => {
      assert.deepEqual(await photo(), avant);
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
        await sousContexte(entreprise);
        const { rows } = await client.query(`SELECT count(*)::int AS n FROM "acomptes_devis" WHERE "moment" IS NOT NULL`);
        assert.equal(rows[0].n, 0, "un mot est apparu sur un acompte en place");
      }
      await sansContexte();
    });

    await cas("un quatrième se pose avec son mot, et se refuse sans", async () => {
      const { brouillon } = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        await refusee(QUATRIEME, [ENTREPRISE, brouillon, 4, "90", null], /acomptes_devis_rang_connu/);
        await client.query(QUATRIEME, [ENTREPRISE, brouillon, 4, "90", "à la pose des fenêtres"]);
        await client.query(QUATRIEME, [ENTREPRISE, brouillon, 5, "95", "au carrelage"]);
        const { rows } = await client.query(`SELECT "rang", "moment" FROM "acomptes_devis" WHERE "devis_id" = $1 AND "rang" > 3 ORDER BY "rang"`, [brouillon]);
        assert.deepEqual(rows, [
          { rang: 4, moment: "à la pose des fenêtres" },
          { rang: 5, moment: "au carrelage" },
        ]);
      });
    });

    await cas("son mot : ni vide, ni bordé d'espaces, 60 signes au plus ; un rang 0 reste refusé", async () => {
      const { brouillon } = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        for (const mot of ["", " à la pose", "x".repeat(61)]) {
          await refusee(QUATRIEME, [ENTREPRISE, brouillon, 4, "90", mot], /acomptes_devis_moment_ecrit/);
        }
        await client.query(QUATRIEME, [ENTREPRISE, brouillon, 4, "90", "x".repeat(60)]);
        await refusee(QUATRIEME, [ENTREPRISE, brouillon, 0, "10", null], /acomptes_devis_rang_connu/);
      });
    });

    await cas("un acompte gardé en remontant garde son mot, même au rang 3", async () => {
      const { brouillon } = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        await client.query(`DELETE FROM "acomptes_devis" WHERE "devis_id" = $1 AND "rang" = 3`, [brouillon]);
        await client.query(QUATRIEME, [ENTREPRISE, brouillon, 3, "90", "à la pose des fenêtres"]);
      });
    });

    await cas("l'échéancier d'un devis parti ne se complète toujours pas", async () => {
      const { parti } = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        await refusee(QUATRIEME, [ENTREPRISE, parti, 3, "80", null], /devis envoyé ne se modifient plus/);
      });
    });

    await cas("LA GARDE RLS N'A JAMAIS ÉTÉ LEVÉE", async () => {
      const { rows } = await client.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
          WHERE relkind = 'r' AND relnamespace = $1::regnamespace AND relname <> 'entreprises'`,
        [SCHEMA]
      );
      assert.equal(rows.length, SOUS_RLS.length);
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

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0239 sur une base habitée, ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
