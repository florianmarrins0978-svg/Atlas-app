import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { sourceDeLaFactureLue, sourceDuDevisLu } from "../src/lib/devis-fournisseur-lu";

// ─────────────────────────────────────────────────────────────────────────────
// 0275 SUR UNE BASE QUI A DÉJÀ VÉCU (`CLAUDE.md`, invariants 6 et 7).
//
// La migration réécrit la source des prix déjà écrits. Une base vide la rend
// verte par construction : celle-ci a des prix de deux entreprises, en place et
// retirés, sous FORCE RLS, et la migration passe sous le rôle qui migre chez
// lui (`atlas_owner`, sans BYPASSRLS). Chaque phrase réécrite est comparée à ce
// qu'écrit aujourd'hui `sourceDuDevisLu` ou `sourceDeLaFactureLue` pour le même
// document : la migration et la règle du code disent la même chose.
//
// Elle se joue dans un schéma à elle : la table telle qu'elle est après 0273,
// sans toucher à celle des autres suites.
// ─────────────────────────────────────────────────────────────────────────────

const FICHIER_0275 = path.join(__dirname, "..", "drizzle", "0275_une_date_dite_une_fois.sql");
const SCHEMA = `epreuve_0275_${process.pid}`;
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const SOCIETE = "33333333-3333-3333-3333-333333333333";
const DEVIS = "44444444-4444-4444-4444-444444444444";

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

const TABLE_EN_0273 = `
  CREATE TABLE "prix_achat" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "societe_id" uuid NOT NULL,
    "nom" text NOT NULL,
    "reference" text,
    "unite" text NOT NULL,
    "prix_ht" numeric(12, 2) NOT NULL,
    "releve_le" date NOT NULL,
    "source" text NOT NULL,
    "devis_recu_id" uuid,
    "prix_avant" numeric(12, 2),
    "remplace_id" uuid,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "deleted_at" timestamptz
  );
  ALTER TABLE "prix_achat" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "prix_achat" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "prix_achat_isolation" ON "prix_achat"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
`;

// Les phrases telles que le code d'avant les écrivait : la date du document
// toujours dite, même quand son nom la portait.
const avant = (genre: "devis" | "facture", nom: string, jour: string) =>
  `Lu sur ${genre === "devis" ? "le devis" : "la facture"} « ${nom} » du ${jour}`;

type Ligne = { nom: string; source: string; retire?: boolean; attendu: string };

// [nom du prix, source d'avant, ce qu'elle doit devenir]
const lignes = (): Ligne[] => [
  // Le nom porte la date : elle part.
  { nom: "Lavande C2L", source: avant("devis", "Devis du 27/12/2026", "27/12/2026"), attendu: sourceDuDevisLu("Devis du 27/12/2026", "2026-12-27") },
  { nom: "Terreau 50 L", source: avant("facture", "Facture du 03/11/2026", "03/11/2026"), attendu: sourceDeLaFactureLue("Facture du 03/11/2026", "2026-11-03") },
  // Retiré : rendu par « Annuler », il doit dire la phrase d'aujourd'hui.
  { nom: "Buis C5L", source: avant("devis", "Devis du 12/11/2026", "12/11/2026"), retire: true, attendu: sourceDuDevisLu("Devis du 12/11/2026", "2026-11-12") },
  // Un nom qu'il a donné, qui porte la date et des guillemets.
  { nom: "Albizia", source: avant("devis", "Haie « Durand » 27/12/2026", "27/12/2026"), attendu: sourceDuDevisLu("Haie « Durand » 27/12/2026", "2026-12-27") },
  // Une autre date dans le nom : la date reçue se dit, rien ne change.
  { nom: "Photinia C10L", source: avant("facture", "Facture du 20/11/2026", "18/11/2026"), attendu: avant("facture", "Facture du 20/11/2026", "18/11/2026") },
  { nom: "Laurier C5L", source: avant("devis", "Devis du 26/12/2026", "27/12/2026"), attendu: sourceDuDevisLu("Devis du 26/12/2026", "2026-12-27") },
  // Un nom sans date : rien ne change.
  { nom: "Gravier", source: avant("devis", "Haie Durand", "12/10/2026"), attendu: sourceDuDevisLu("Haie Durand", "2026-10-12") },
  // D'autres sources : aucune n'a cette forme.
  { nom: "Sable 0/4", source: "Tapé le 27/12/2026", attendu: "Tapé le 27/12/2026" },
  { nom: "Lavande vraie", source: "Augmenté de 10 % le 27/12/2026", attendu: "Augmenté de 10 % le 27/12/2026" },
  { nom: "Rosier", source: "Lu sur le devis", attendu: "Lu sur le devis" },
  { nom: "Olivier", source: "Lu sur le devis « Devis du 27/12/2026 » du 27/12/2026, corrigé", attendu: "Lu sur le devis « Devis du 27/12/2026 » du 27/12/2026, corrigé" },
];

const DEVRAIENT_CHANGER = lignes().filter((l) => l.source !== l.attendu).length;

async function main() {
  const url = process.env.DATABASE_ADMIN_URL;
  if (!url) {
    console.error("❌ DATABASE_ADMIN_URL manque : la migration se mesure sous le rôle qui migre chez lui, jamais sous postgres.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const sql0275 = readFileSync(FICHIER_0275, "utf8");
  const notes: string[] = [];
  client.on("notice", (n) => notes.push(n.message ?? ""));
  const dansSon = async <T>(entreprise: string, fn: () => Promise<T>): Promise<T> => {
    await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [entreprise]);
    try {
      return await fn();
    } finally {
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    }
  };
  type Rangee = { nom: string; source: string; prix_ht: string; releve_le: string; devis_recu_id: string | null; prix_avant: string | null; retire: boolean };
  const lire = (entreprise: string) =>
    dansSon(entreprise, async () =>
      (
        await client.query<Rangee>(
          `SELECT "nom", "source", "prix_ht"::text, "releve_le"::text, "devis_recu_id"::text, "prix_avant"::text, "deleted_at" IS NOT NULL AS retire FROM "prix_achat" ORDER BY "nom"`
        )
      ).rows
    );
  const appliquer = async (sql: string) => {
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    }
  };

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLE_EN_0273);
    for (const e of [A, B]) {
      await dansSon(e, async () => {
        for (const l of lignes()) {
          await client.query(
            `INSERT INTO "prix_achat" ("entreprise_id", "societe_id", "nom", "unite", "prix_ht", "releve_le", "source", "devis_recu_id", "prix_avant", "deleted_at")
             VALUES ($1, $2, $3, 'pièce', 12.50, '2026-12-27', $4, $5, 9.90, ${l.retire ? "now()" : "NULL"})`,
            [e, SOCIETE, l.nom, l.source, DEVIS]
          );
        }
      });
    }
    const avantA = await lire(A);
    const avantB = await lire(B);

    console.log("=== 0275 sur une base qui a déjà vécu ===");

    await cas("le contrôle sait échouer : sans NO FORCE, la même réécriture ne voit aucune ligne", async () => {
      const sansLeLevier = sql0275.replace(/^ALTER TABLE "prix_achat" (NO )?FORCE ROW LEVEL SECURITY;$/gm, "");
      assert.notEqual(sansLeLevier, sql0275, "le levier de la RLS n'a pas été trouvé dans la migration");
      notes.length = 0;
      await client.query("BEGIN");
      try {
        await client.query(sansLeLevier);
      } finally {
        await client.query("ROLLBACK");
      }
      assert.deepEqual(notes, ["Sources dont la date redite part : 0"]);
      assert.deepEqual(await lire(A), avantA);
    });

    await cas(`elle s'applique sous le rôle qui migre, et compte ce qu'elle réécrit (${DEVRAIENT_CHANGER} par entreprise)`, async () => {
      notes.length = 0;
      await appliquer(sql0275);
      assert.deepEqual(notes, [`Sources dont la date redite part : ${DEVRAIENT_CHANGER * 2}`]);
    });

    await cas("chaque phrase devient celle que le code écrit aujourd'hui, dans les deux entreprises", async () => {
      const attendu = lignes()
        .map((l) => [l.nom, l.attendu] as const)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      for (const e of [A, B]) {
        assert.deepEqual(
          (await lire(e)).map((r) => [r.nom, r.source]),
          attendu.map(([n, s]) => [n, s])
        );
      }
    });

    await cas("rien d'autre ne bouge : montant, jour, devis, prix barré, retrait", async () => {
      const sansSource = (rs: Rangee[]) => rs.map((r) => ({ ...r, source: null }));
      assert.deepEqual(sansSource(await lire(A)), sansSource(avantA));
      assert.deepEqual(sansSource(await lire(B)), sansSource(avantB));
    });

    await cas("rejouée, elle ne trouve plus rien", async () => {
      const apres = await lire(A);
      notes.length = 0;
      await appliquer(sql0275);
      assert.deepEqual(notes, ["Sources dont la date redite part : 0"]);
      assert.deepEqual(await lire(A), apres);
    });

    await cas("la RLS et FORCE sont rendues", async () => {
      const { rows } = await client.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        `SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = 'prix_achat' AND relnamespace = $1::regnamespace`,
        [SCHEMA]
      );
      assert.deepEqual(rows[0], { relrowsecurity: true, relforcerowsecurity: true });
      const sansContexte = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM "prix_achat"`);
      assert.equal(sansContexte.rows[0].n, 0, "sans contexte, le propriétaire voit des prix : FORCE n'est pas revenue");
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} 0275 sur une base habitée : ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main();
