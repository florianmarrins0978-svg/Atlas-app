import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0238 SUR UNE BASE QUI A DÉJÀ DES VIREMENTS « OUI ».**
 *
 * 0238 pose deux contraintes sur des lignes déjà là (un règlement sur une
 * facture OU un chantier ; un « oui » sur une facture OU un règlement), et un
 * déclencheur qui rend son virement à la question quand un règlement part
 * sans trace. Sur une base vide, tout serait vert par construction : celle-ci
 * joue le VRAI fichier sur les tables reconstituées telles que 0237 les
 * laisse, sous FORCE RLS, peuplées dans deux entreprises
 * (`.claude/rules/migrations.md`).
 *
 * Le déclencheur écrit sous la RLS de celui qui efface : il ne voit que les
 * virements de l'entreprise du contexte. Chaque effacement se joue donc sous
 * contexte, comme l'application et la fermeture d'un compte le font, et
 * l'autre entreprise est relue pour vérifier qu'elle n'a pas bougé.
 */

const RACINE = path.join(__dirname, "..");
const FICHIER = path.join(RACINE, "drizzle", "0238_acomptes_notes_au_chantier.sql");
const SCHEMA = `epreuve_0238_${process.pid}`;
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

const SOUS_RLS = ["chantiers", "factures", "paiements_facture", "virements_recus", "journal_des_paiements"];

/**
 * Les colonnes que 0238 lit ou change, plus ce qui est obligatoire, avec les
 * clés réelles : `paiements_facture.facture_id` en cascade (0045, 0158),
 * `virements_recus.paiement_id` remis à NULL (0140, 0158), la contrainte de
 * 0140. Écrites à la main : le schéma TypeScript décrit l'état d'APRÈS.
 */
const TABLES_EN_0237 = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY);
  CREATE TABLE "chantiers" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    CONSTRAINT "chantiers_id_entreprise_unique" UNIQUE ("id", "entreprise_id")
  );
  CREATE TABLE "factures" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "statut" text NOT NULL
  );
  CREATE TABLE "paiements_facture" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "facture_id" uuid NOT NULL REFERENCES "factures"("id") ON DELETE CASCADE,
    "date_paiement" date NOT NULL DEFAULT '2026-12-01',
    "acompte_rang" smallint
  );
  CREATE TABLE "virements_recus" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "etat" text NOT NULL DEFAULT 'nouveau',
    "facture_id" uuid,
    "paiement_id" uuid REFERENCES "paiements_facture"("id") ON DELETE SET NULL,
    "rattache" boolean NOT NULL DEFAULT false,
    "repondu_at" timestamptz,
    CONSTRAINT "virements_recus_oui_a_une_facture" CHECK ("etat" <> 'confirme' OR "facture_id" IS NOT NULL)
  );
  CREATE TABLE "journal_des_paiements" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "facture_id" uuid NOT NULL
  );
  ${SOUS_RLS.map(isolation).join("\n")}
`;

/** Ce que chaque entreprise porte avant 0238 : une facture en brouillon, une émise, chacune payée par un « oui ». */
type Pose = { brouillon: string; emise: string; reglementBrouillon: string; reglementEmise: string; virementBrouillon: string; virementEmise: string; chantier: string };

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
    await client.query(TABLES_EN_0237);

    for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
      await client.query(`INSERT INTO "entreprises" ("id") VALUES ($1)`, [entreprise]);
      await sousContexte(entreprise);
      const chantier = await un(`INSERT INTO "chantiers" ("entreprise_id") VALUES ($1) RETURNING "id"`, [entreprise]);
      const brouillon = await un(`INSERT INTO "factures" ("entreprise_id", "statut") VALUES ($1, 'brouillon') RETURNING "id"`, [entreprise]);
      const emise = await un(`INSERT INTO "factures" ("entreprise_id", "statut") VALUES ($1, 'emise') RETURNING "id"`, [entreprise]);
      const reglementBrouillon = await un(
        `INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "acompte_rang") VALUES ($1, $2, 1) RETURNING "id"`,
        [entreprise, brouillon]
      );
      const reglementEmise = await un(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id") VALUES ($1, $2) RETURNING "id"`, [entreprise, emise]);
      const oui = `INSERT INTO "virements_recus" ("entreprise_id", "etat", "facture_id", "paiement_id", "rattache", "repondu_at")
                   VALUES ($1, 'confirme', $2, $3, true, now()) RETURNING "id"`;
      const virementBrouillon = await un(oui, [entreprise, brouillon, reglementBrouillon]);
      const virementEmise = await un(oui, [entreprise, emise, reglementEmise]);
      await client.query(`INSERT INTO "virements_recus" ("entreprise_id") VALUES ($1)`, [entreprise]);
      await client.query(`INSERT INTO "journal_des_paiements" ("entreprise_id", "facture_id") VALUES ($1, $2)`, [entreprise, emise]);
      poses.set(entreprise, { brouillon, emise, reglementBrouillon, reglementEmise, virementBrouillon, virementEmise, chantier });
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

    /** Tout ce que les deux entreprises portent, relu sous leur contexte. */
    const photo = async () => {
      const lu: Record<string, unknown> = {};
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
        await sousContexte(entreprise);
        for (const table of ["paiements_facture", "virements_recus", "journal_des_paiements"]) {
          lu[`${entreprise}/${table}`] = (await client.query(`SELECT * FROM "${table}" ORDER BY "id"`)).rows;
        }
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
    const virement = async (id: string) =>
      (
        await client.query(`SELECT "etat", "facture_id", "paiement_id", "rattache", "repondu_at" FROM "virements_recus" WHERE "id" = $1`, [id])
      ).rows[0];
    const RENDU = { etat: "nouveau", facture_id: null, paiement_id: null, rattache: false, repondu_at: null };

    console.log("=== 0238 sur une base qui a déjà des « oui » de la banque ===");

    const avant = await photo();
    const lignesAvant = Object.values(avant).reduce((n: number, l) => n + (l as unknown[]).length, 0);
    await cas("elle s'applique sur deux entreprises sous FORCE RLS", appliquer);

    await cas("aucune ligne déjà là ne change, dans les DEUX entreprises", async () => {
      assert.ok(lignesAvant >= 12, `la suite ne pose que ${lignesAvant} lignes : elle ne mesurerait rien`);
      assert.deepEqual(
        Object.fromEntries(Object.entries(await photo()).map(([k, v]) => [k, (v as Record<string, unknown>[]).map((r) => ({ ...r, chantier_id: undefined }))])),
        Object.fromEntries(Object.entries(avant).map(([k, v]) => [k, (v as Record<string, unknown>[]).map((r) => ({ ...r, chantier_id: undefined }))]))
      );
    });

    const refuse = async (entreprise: string, sql: string, params: unknown[], motif: RegExp) => {
      let message = "";
      await essayer(entreprise, async () => {
        try {
          await client.query(sql, params);
        } catch (e) {
          message = (e as Error).message;
        }
      });
      assert.match(message, motif, message ? `refusé pour une autre raison : ${message}` : "accepté");
    };

    await cas("un acompte noté sur son chantier, sans facture, s'écrit ; un règlement sur rien est refusé", async () => {
      const p = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "chantier_id") VALUES ($1, $2)`, [ENTREPRISE, p.chantier]);
      });
      await refuse(ENTREPRISE, `INSERT INTO "paiements_facture" ("entreprise_id") VALUES ($1)`, [ENTREPRISE], /paiements_facture_sur_une_facture_ou_un_chantier/);
      await refuse(
        ENTREPRISE,
        `INSERT INTO "paiements_facture" ("entreprise_id", "chantier_id") VALUES ($1, $2)`,
        [ENTREPRISE, poses.get(AUTRE_ENTREPRISE)!.chantier],
        /paiements_facture_chantier_meme_entreprise/
      );
    });

    await cas("un « oui » sur un règlement noté, sans facture, s'écrit ; un « oui » sur rien est refusé", async () => {
      const p = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        const note = await un(`INSERT INTO "paiements_facture" ("entreprise_id", "chantier_id") VALUES ($1, $2) RETURNING "id"`, [ENTREPRISE, p.chantier]);
        await client.query(`INSERT INTO "virements_recus" ("entreprise_id", "etat", "paiement_id") VALUES ($1, 'confirme', $2)`, [ENTREPRISE, note]);
      });
      await refuse(ENTREPRISE, `INSERT INTO "virements_recus" ("entreprise_id", "etat") VALUES ($1, 'confirme')`, [ENTREPRISE], /virements_recus_oui_a_une_facture/);
    });

    await cas("l'acompte noté retiré rend son virement à la question, et l'autre entreprise ne bouge pas", async () => {
      const p = poses.get(ENTREPRISE)!;
      const autre = await photo();
      await essayer(ENTREPRISE, async () => {
        const note = await un(`INSERT INTO "paiements_facture" ("entreprise_id", "chantier_id") VALUES ($1, $2) RETURNING "id"`, [ENTREPRISE, p.chantier]);
        const v = await un(
          `INSERT INTO "virements_recus" ("entreprise_id", "etat", "paiement_id", "rattache", "repondu_at") VALUES ($1, 'confirme', $2, true, now()) RETURNING "id"`,
          [ENTREPRISE, note]
        );
        await client.query(`DELETE FROM "paiements_facture" WHERE "id" = $1`, [note]);
        assert.deepEqual(await virement(v), RENDU);
      });
      const apres = await photo();
      assert.deepEqual(apres[`${AUTRE_ENTREPRISE}/virements_recus`], autre[`${AUTRE_ENTREPRISE}/virements_recus`]);
    });

    await cas("le règlement d'un brouillon retiré rend son virement à la question", async () => {
      const p = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        await client.query(`DELETE FROM "paiements_facture" WHERE "id" = $1`, [p.reglementBrouillon]);
        assert.deepEqual(await virement(p.virementBrouillon), RENDU);
      });
    });

    await cas("le règlement d'une facture émise retiré : son virement reste celui de la facture", async () => {
      const p = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        await client.query(`DELETE FROM "paiements_facture" WHERE "id" = $1`, [p.reglementEmise]);
        const v = await virement(p.virementEmise);
        assert.equal(v.etat, "confirme");
        assert.equal(v.facture_id, p.emise);
        assert.equal(v.paiement_id, null);
      });
    });

    await cas("le brouillon effacé emporte ses règlements, et son virement redevient une question", async () => {
      const p = poses.get(ENTREPRISE)!;
      await essayer(ENTREPRISE, async () => {
        await client.query(`DELETE FROM "factures" WHERE "id" = $1`, [p.brouillon]);
        assert.deepEqual(await virement(p.virementBrouillon), RENDU);
      });
    });

    await cas("l'effacement d'un compte passe, règlements avant virements (et sans le déclencheur, il serait refusé)", async () => {
      const p = poses.get(ENTREPRISE)!;
      const purger = async () => {
        await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "chantier_id") VALUES ($1, $2)`, [ENTREPRISE, p.chantier]);
        await client.query(
          `INSERT INTO "virements_recus" ("entreprise_id", "etat", "paiement_id")
           SELECT $1, 'confirme', "id" FROM "paiements_facture" WHERE "chantier_id" IS NOT NULL`,
          [ENTREPRISE]
        );
        await client.query(`DELETE FROM "paiements_facture"`);
        await client.query(`DELETE FROM "virements_recus"`);
      };
      await essayer(ENTREPRISE, purger);
      // Le contrôle sait échouer : le même effacement, sans le déclencheur.
      let message = "";
      await essayer(ENTREPRISE, async () => {
        await client.query(`DROP TRIGGER "reglement_parti_rend_son_virement" ON "paiements_facture"`);
        try {
          await purger();
        } catch (e) {
          message = (e as Error).message;
        }
      });
      assert.match(message, /virements_recus_oui_a_une_facture/, message || "accepté sans le déclencheur : ce cas ne mesure rien");
    });

    await cas("rejouée, elle ne change rien et ne double ni contrôle ni déclencheur", async () => {
      const avantRejeu = await photo();
      await appliquer();
      assert.deepEqual(await photo(), avantRejeu);
      const { rows } = await client.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM pg_constraint WHERE connamespace = $1::regnamespace
            AND conname IN ('paiements_facture_chantier_meme_entreprise', 'paiements_facture_sur_une_facture_ou_un_chantier',
                            'virements_recus_oui_a_une_facture')`,
        [SCHEMA]
      );
      assert.equal(rows[0].n, "3");
      const { rows: declencheurs } = await client.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
          WHERE c.relnamespace = $1::regnamespace AND t.tgname = 'reglement_parti_rend_son_virement'`,
        [SCHEMA]
      );
      assert.equal(declencheurs[0].n, "1");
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

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0238 sur une base habitée, ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
