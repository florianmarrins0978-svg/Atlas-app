import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * **LA MIGRATION 0237 GARDE-T-ELLE LES NOMS DES ACOMPTES DÉJÀ REÇUS ?**
 *
 * 0237 écrit sur chaque règlement l'acompte du devis qu'il EST
 * (`acompte_rang`). Les règlements déjà reçus n'en portaient pas : leur nom se
 * lisait sur leur PLACE dans la liste (`nomAcompte` jusqu'au 19 décembre 2026,
 * le i-ème règlement nommé d'après le i-ème acompte du devis). La reprise doit
 * leur donner le rang que cette place leur donnait, sans quoi « Acompte 30 % »
 * deviendrait « Acompte » sur un écran et sur un papier déjà partis.
 *
 * Sur une base vide, la reprise touche zéro ligne et la suite serait verte par
 * construction : celle-ci joue le VRAI fichier sur les tables reconstituées
 * telles que 0236 les laisse, sous FORCE RLS, peuplées dans deux entreprises,
 * puis relues sous leur contexte (`.claude/rules/migrations.md`).
 */

const RACINE = path.join(__dirname, "..");
const FICHIER = path.join(RACINE, "drizzle", "0237_acompte_coche.sql");
const SCHEMA = `epreuve_0237_${process.pid}`;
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

/**
 * Les colonnes que 0237 lit ou change, plus ce qui est obligatoire. Écrites à
 * la main, et non tirées du schéma TypeScript : celui-ci décrit l'état
 * d'APRÈS, et s'en servir éprouverait la migration contre son propre résultat.
 * `entreprises` n'est pas sous FORCE RLS (0037 y boucle de la même façon).
 */
const TABLES_EN_0236 = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY);
  CREATE TABLE "factures" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "devis_id" uuid
  );
  CREATE TABLE "acomptes_devis" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "devis_id" uuid NOT NULL,
    "rang" smallint NOT NULL,
    "taux_cumule" numeric(5,2) NOT NULL
  );
  CREATE TABLE "paiements_facture" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "facture_id" uuid NOT NULL REFERENCES "factures"("id"),
    "date_paiement" date NOT NULL,
    "solde" boolean NOT NULL DEFAULT false,
    "libelle" text,
    "created_at" timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE "reglements_retires" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id")
  );
  CREATE TABLE "virements_recus" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id"),
    "etat" text NOT NULL DEFAULT 'nouveau',
    "facture_id" uuid,
    "repondu_at" timestamptz,
    -- Celle de 0140, que 0237 élargit.
    CONSTRAINT "virements_recus_oui_a_une_facture" CHECK ("etat" <> 'confirme' OR "facture_id" IS NOT NULL)
  );
  ${["factures", "acomptes_devis", "paiements_facture", "reglements_retires", "virements_recus"].map(isolation).join("\n")}
`;

type Paiement = { date: string; solde?: boolean; libelle?: string | null; ecritA?: string; attendu: number | null; nom: string };
type Facture = { devis: number[] | null; paiements: Paiement[]; nom: string };

/**
 * Chaque facture dit ce que l'ancien écran montrait : `attendu` est le rang
 * de l'acompte dont il portait le nom, NULL s'il n'en portait aucun.
 */
const FACTURES: Facture[] = [
  {
    nom: "deux acomptes puis le solde",
    devis: [1, 2],
    paiements: [
      { nom: "le premier", date: "2026-09-02", attendu: 1 },
      { nom: "le second", date: "2026-09-14", attendu: 2 },
      { nom: "le solde", date: "2026-09-21", solde: true, attendu: null },
    ],
  },
  {
    nom: "un nom écrit à la main, puis un règlement sans acompte à sa place",
    devis: [1],
    paiements: [
      { nom: "les arrhes", date: "2026-09-01", libelle: "Arrhes", attendu: null },
      // Deuxième de la liste, et le devis n'a qu'un acompte : l'ancien écran
      // disait « Acompte » tout court.
      { nom: "le suivant", date: "2026-09-05", attendu: null },
    ],
  },
  {
    nom: "des acomptes aux rangs 1 et 3, et deux règlements du même jour",
    devis: [1, 3],
    paiements: [
      // Même date : l'instant d'écriture départage, comme `lireReglements`.
      { nom: "écrit en second", date: "2026-10-01", ecritA: "2026-10-01T10:00:00Z", attendu: 3 },
      { nom: "écrit en premier", date: "2026-10-01", ecritA: "2026-10-01T09:00:00Z", attendu: 1 },
    ],
  },
  {
    nom: "un libellé fait d'espaces compte pour rien",
    devis: [1],
    paiements: [{ nom: "le seul", date: "2026-09-02", libelle: "   ", attendu: 1 }],
  },
  {
    nom: "une facture née sans devis",
    devis: null,
    paiements: [{ nom: "le seul", date: "2026-09-02", attendu: null }],
  },
];

async function main() {
  const url = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ Ni DATABASE_ADMIN_URL ni DATABASE_URL : impossible de mesurer quoi que ce soit.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const notices: string[] = [];
  client.on("notice", (n) => notices.push(n.message ?? ""));
  const sousContexte = (entreprise: string) =>
    client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
  const sansContexte = () => client.query(`SELECT set_config('app.entreprise_id', '', false)`);

  /** Pour chaque entreprise : l'id de chaque paiement, avec ce qu'on attend. */
  const poses: { entreprise: string; id: string; attendu: number | null; nom: string }[] = [];
  const acomptesPoses: Record<string, string> = {};

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_EN_0236);

    for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
      await client.query(`INSERT INTO "entreprises" ("id") VALUES ($1)`, [entreprise]);
      // Posées comme l'application les pose : sous le contexte de l'entreprise.
      await sousContexte(entreprise);
      for (const f of FACTURES) {
        let devisId: string | null = null;
        if (f.devis) {
          const { rows } = await client.query<{ id: string }>(`SELECT gen_random_uuid() AS id`);
          devisId = rows[0].id;
          for (const rang of f.devis) {
            const { rows: a } = await client.query<{ id: string }>(
              `INSERT INTO "acomptes_devis" ("entreprise_id", "devis_id", "rang", "taux_cumule") VALUES ($1, $2, $3, $4) RETURNING "id"`,
              [entreprise, devisId, rang, String(rang * 25)]
            );
            acomptesPoses[`${entreprise}/${f.nom}/${rang}`] = a[0].id;
          }
        }
        const { rows: fr } = await client.query<{ id: string }>(
          `INSERT INTO "factures" ("entreprise_id", "devis_id") VALUES ($1, $2) RETURNING "id"`,
          [entreprise, devisId]
        );
        for (const p of f.paiements) {
          const { rows: pr } = await client.query<{ id: string }>(
            `INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "solde", "libelle", "created_at")
             VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, now())) RETURNING "id"`,
            [entreprise, fr[0].id, p.date, p.solde ?? false, p.libelle ?? null, p.ecritA ?? null]
          );
          poses.push({ entreprise, id: pr[0].id, attendu: p.attendu, nom: `${f.nom}, ${p.nom}` });
        }
      }
      await client.query(`INSERT INTO "reglements_retires" ("entreprise_id") VALUES ($1)`, [entreprise]);
      await client.query(`INSERT INTO "virements_recus" ("entreprise_id") VALUES ($1)`, [entreprise]);
    }
    // Rendu avant la migration : un script de migration n'en pose aucun.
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

    const rangs = async () => {
      const lu = new Map<string, number | null>();
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
        await sousContexte(entreprise);
        const { rows } = await client.query<{ id: string; acompte_rang: number | null }>(
          `SELECT "id", "acompte_rang" FROM "paiements_facture"`
        );
        for (const r of rows) lu.set(r.id, r.acompte_rang);
      }
      await sansContexte();
      return lu;
    };

    console.log("=== 0237 sur une base qui a déjà reçu des acomptes ===");

    await cas("elle s'applique sur deux entreprises sous FORCE RLS", appliquer);

    await cas("chaque règlement reçoit le rang dont il portait le nom, dans les DEUX entreprises", async () => {
      const lu = await rangs();
      assert.equal(lu.size, poses.length, "des règlements ont disparu pendant la migration");
      for (const p of poses) {
        assert.equal(lu.get(p.id), p.attendu, `${p.entreprise === ENTREPRISE ? "première" : "seconde"} entreprise, ${p.nom}`);
      }
    });

    await cas("elle dit combien de règlements elle a reliés, sans les compter deux fois", async () => {
      const attendus = poses.filter((p) => p.attendu !== null).length;
      assert.ok(attendus > 0, "la suite ne pose aucun règlement à relier : elle ne mesurerait rien");
      assert.ok(
        notices.some((n) => n === `Règlements reliés à leur acompte du devis : ${attendus}`),
        `aucun compte juste parmi : ${JSON.stringify(notices)}`
      );
    });

    await cas("les règlements retirés et les virements restent sans lien : rien ne les nommait", async () => {
      for (const entreprise of [ENTREPRISE, AUTRE_ENTREPRISE]) {
        await sousContexte(entreprise);
        const { rows: r } = await client.query(`SELECT "acompte_rang" FROM "reglements_retires"`);
        assert.deepEqual(r.map((x) => x.acompte_rang), [null]);
        const { rows: v } = await client.query(`SELECT "acompte_devis_id" FROM "virements_recus"`);
        assert.deepEqual(v.map((x) => x.acompte_devis_id), [null]);
      }
      await sansContexte();
    });

    const refuse = async (sql: string, params: unknown[], motif: RegExp) => {
      await client.query("BEGIN");
      let message = "";
      try {
        await client.query(sql, params);
      } catch (e) {
        message = (e as Error).message;
      }
      await client.query("ROLLBACK");
      assert.match(message, motif, message ? `refusé pour une autre raison : ${message}` : "accepté");
    };

    await cas("un même acompte ne se coche pas deux fois sur sa facture", async () => {
      await sousContexte(ENTREPRISE);
      const { rows } = await client.query<{ facture_id: string }>(
        `SELECT "facture_id" FROM "paiements_facture" WHERE "acompte_rang" = 2 LIMIT 1`
      );
      await refuse(
        `INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "acompte_rang") VALUES ($1, $2, '2026-12-01', 2)`,
        [ENTREPRISE, rows[0].facture_id],
        /paiements_facture_acompte_unique/
      );
    });

    await cas("un rang hors du devis (0 ou 4) est refusé", async () => {
      await sousContexte(ENTREPRISE);
      const { rows } = await client.query<{ facture_id: string }>(`SELECT "facture_id" FROM "paiements_facture" LIMIT 1`);
      for (const rang of [0, 4]) {
        await refuse(
          `INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "acompte_rang") VALUES ($1, $2, '2026-12-01', $3)`,
          [ENTREPRISE, rows[0].facture_id, rang],
          /paiements_facture_acompte_rang_connu/
        );
      }
    });

    const unAcompte = (entreprise: string) => acomptesPoses[`${entreprise}/${FACTURES[0].nom}/1`];

    await cas("un virement ne peut pas recevoir l'acompte d'une AUTRE entreprise", async () => {
      await sousContexte(ENTREPRISE);
      await refuse(
        `UPDATE "virements_recus" SET "acompte_devis_id" = $1`,
        [unAcompte(AUTRE_ENTREPRISE)],
        /virements_recus_acompte_devis_id_meme_entreprise/
      );
    });

    await cas("l'acompte effacé délie le virement, sans effacer le virement", async () => {
      await sousContexte(ENTREPRISE);
      await client.query("BEGIN");
      try {
        await client.query(`UPDATE "virements_recus" SET "acompte_devis_id" = $1`, [unAcompte(ENTREPRISE)]);
        await client.query(`DELETE FROM "acomptes_devis" WHERE "id" = $1`, [unAcompte(ENTREPRISE)]);
        const { rows } = await client.query(`SELECT "entreprise_id", "acompte_devis_id" FROM "virements_recus"`);
        assert.deepEqual(rows, [{ entreprise_id: ENTREPRISE, acompte_devis_id: null }]);
      } finally {
        await client.query("ROLLBACK");
      }
    });

    await cas("un « oui » à l'acompte d'un devis est admis sans facture ; un « oui » sur rien est refusé", async () => {
      await sousContexte(ENTREPRISE);
      await client.query("BEGIN");
      try {
        await client.query(`UPDATE "virements_recus" SET "etat" = 'confirme', "acompte_devis_id" = $1`, [unAcompte(ENTREPRISE)]);
      } finally {
        await client.query("ROLLBACK");
      }
      await refuse(`UPDATE "virements_recus" SET "etat" = 'confirme'`, [], /virements_recus_oui_a_une_facture/);
    });

    await cas("un acompte ne se reçoit qu'une fois par la banque", async () => {
      await sousContexte(ENTREPRISE);
      await client.query("BEGIN");
      try {
        await client.query(`UPDATE "virements_recus" SET "etat" = 'confirme', "acompte_devis_id" = $1`, [unAcompte(ENTREPRISE)]);
        await assert.rejects(
          client.query(`INSERT INTO "virements_recus" ("entreprise_id", "etat", "acompte_devis_id") VALUES ($1, 'confirme', $2)`, [
            ENTREPRISE,
            unAcompte(ENTREPRISE),
          ]),
          /virements_recus_acompte_unique/
        );
      } finally {
        await client.query("ROLLBACK");
      }
    });

    await cas("l'acompte effacé rend à la question le virement qui l'avait reçu sans facture", async () => {
      await sousContexte(ENTREPRISE);
      await client.query("BEGIN");
      try {
        await client.query(`UPDATE "virements_recus" SET "etat" = 'confirme', "acompte_devis_id" = $1, "repondu_at" = now()`, [unAcompte(ENTREPRISE)]);
        await client.query(`DELETE FROM "acomptes_devis" WHERE "id" = $1`, [unAcompte(ENTREPRISE)]);
        const { rows } = await client.query(`SELECT "etat", "acompte_devis_id", "repondu_at" FROM "virements_recus"`);
        assert.deepEqual(rows, [{ etat: "nouveau", acompte_devis_id: null, repondu_at: null }]);
      } finally {
        await client.query("ROLLBACK");
      }
    });

    await cas("rejouée, elle ne change rien et ne double ni contrôle ni index", async () => {
      const avant = await rangs();
      notices.length = 0;
      await appliquer();
      assert.deepEqual(await rangs(), avant);
      assert.ok(notices.includes("Règlements reliés à leur acompte du devis : 0"), JSON.stringify(notices));
      const { rows } = await client.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM pg_constraint WHERE connamespace = $1::regnamespace
            AND conname IN ('paiements_facture_acompte_rang_connu', 'acomptes_devis_id_entreprise_unique',
                            'virements_recus_acompte_devis_id_meme_entreprise', 'virements_recus_oui_a_une_facture')`,
        [SCHEMA]
      );
      assert.equal(rows[0].n, "4");
      const { rows: index } = await client.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM pg_indexes WHERE schemaname = $1
            AND indexname IN ('paiements_facture_acompte_unique', 'virements_recus_acompte_unique')`,
        [SCHEMA]
      );
      assert.equal(index[0].n, "2");
      const { rows: declencheurs } = await client.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
          WHERE c.relnamespace = $1::regnamespace AND t.tgname = 'acompte_efface_rend_son_virement'`,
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
      assert.equal(rows.length, 5);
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

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0237 sur une base habitée, ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
