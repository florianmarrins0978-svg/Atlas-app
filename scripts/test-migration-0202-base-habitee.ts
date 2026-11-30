import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * LA MIGRATION 0202 SUR UNE BASE QUI A DÉJÀ VÉCU (`.claude/rules/migrations.md`).
 *
 * Elle reprend au journal chaque paiement déjà noté. `paiements_facture` est
 * sous FORCE RLS et `atlas_owner` n'a pas BYPASSRLS : une reprise sans
 * contexte ne verrait AUCUNE ligne, sans erreur (la panne du 13 septembre
 * 2026). Cette épreuve monte deux entreprises habitées, sous la même garde que
 * la vraie table, dans un schéma à part, et compte ce que la migration a repris.
 *
 * Elle vérifie ensuite ce que le journal promet : chaque geste y laisse une
 * ligne, la chaîne se recalcule à l'identique, une ligne ne se réécrit pas, et
 * l'application ne peut pas y écrire elle-même.
 *
 * **Rien de la base d'essai n'est touché** : tout vit dans un schéma jetable,
 * retiré à la fin. Seul le chemin de la fonction (`public`) est remplacé par
 * celui du schéma, sans quoi elle irait écrire dans la vraie table.
 */

const RACINE = path.join(__dirname, "..");
const FICHIER = path.join(RACINE, "drizzle", "0202_journal_des_paiements.sql");
const SCHEMA = `epreuve_0202_${process.pid}`;
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const FACTURE_A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const FACTURE_B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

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

// Les deux tables telles qu'elles sont avant 0202 : la garde de 0045 comprise.
const TABLES_AVANT = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY);
  CREATE TABLE "paiements_facture" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL,
    "facture_id" uuid NOT NULL,
    "date_paiement" date NOT NULL,
    "montant" numeric(12, 2) NOT NULL,
    "moyen" text,
    "note" text,
    "numero" text,
    "libelle" text,
    "solde" boolean NOT NULL DEFAULT false,
    "origine" text NOT NULL DEFAULT 'saisi',
    "created_at" timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE "paiements_facture" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "paiements_facture" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "paiements_facture_isolation" ON "paiements_facture"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
`;

type Ligne = {
  rang: string;
  geste: string;
  entreprise_id: string;
  paiement_id: string;
  facture_id: string;
  jour: string;
  montant: string;
  moyen: string | null;
  numero: string | null;
  libelle: string | null;
  solde: boolean;
  origine: string;
  quand: string;
  empreinte_precedente: string;
  empreinte: string;
};

/** La chaîne recalculée hors de la base, champ par champ, comme 0202 l'écrit. */
function chaineRecalculee(lignes: Ligne[]): string | null {
  let avant = "0".repeat(64);
  for (const l of lignes) {
    if (l.empreinte_precedente !== avant) return `rang ${l.rang} : ne suit pas la ligne d'avant`;
    const contenu = [
      avant, l.entreprise_id, l.rang, l.geste, l.paiement_id, l.facture_id, l.jour, l.montant,
      l.moyen ?? "", l.numero ?? "", l.libelle ?? "", l.solde ? "1" : "0", l.origine, l.quand,
    ].join("|");
    const attendue = createHash("sha256").update(contenu, "utf8").digest("hex");
    if (attendue !== l.empreinte) return `rang ${l.rang} : empreinte fausse`;
    avant = l.empreinte;
  }
  return null;
}

async function main() {
  const urlProprietaire = process.env.DATABASE_ADMIN_URL;
  const urlAppli = process.env.DATABASE_URL;
  if (!urlProprietaire || !urlAppli) {
    console.error("❌ Il faut DATABASE_ADMIN_URL (le propriétaire, sans BYPASSRLS) et DATABASE_URL (atlas_app).");
    process.exit(1);
  }
  const proprietaire = new Pool({ connectionString: urlProprietaire });
  const appli = new Pool({ connectionString: urlAppli });
  const client = await proprietaire.connect();

  try {
    const { rows: role } = await client.query(`SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user`);
    assert.equal(role[0].rolbypassrls, false, "le propriétaire traverse la RLS : cette épreuve ne prouverait rien");

    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    await client.query(`INSERT INTO "entreprises" VALUES ($1), ($2)`, [A, B]);
    for (const [ent, facture, montants] of [
      [A, FACTURE_A, ["500.00", "300.00", "120.40"]],
      [B, FACTURE_B, ["80.00", "1000.00"]],
    ] as const) {
      await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [ent]);
      for (const [i, m] of montants.entries()) {
        await client.query(
          `INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant", "moyen", "created_at")
           VALUES ($1, $2, DATE '2026-10-01' + $3::int, $4, 'especes', now() - interval '1 day' * (10 - $3::int))`,
          [ent, facture, i, m]
        );
      }
    }
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);

    const sql = readFileSync(FICHIER, "utf8").replaceAll("SET search_path = public, pg_temp", `SET search_path = "${SCHEMA}", pg_temp`);
    assert.ok(sql.includes(`"${SCHEMA}", pg_temp`), "le chemin de la fonction n'a pas été déplacé : elle écrirait dans la vraie table");

    console.log("=== 0202 sur une base qui a déjà vécu ===");

    await cas("elle s'applique, sans contexte, comme le fait le runner", async () => {
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`la migration refuse de s'appliquer : ${(e as Error).message}`);
      }
    });

    const lire = async (ent: string) => {
      await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [ent]);
      const { rows } = await client.query<Ligne>(
        `SELECT rang::text, geste, entreprise_id, paiement_id, facture_id, to_char(date_paiement, 'YYYY-MM-DD') AS jour,
                montant::text, moyen, numero, libelle, solde, origine,
                to_char(ecrit_le AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS quand,
                empreinte_precedente, empreinte
           FROM "journal_des_paiements" ORDER BY rang`
      );
      return rows;
    };

    await cas("chaque paiement déjà noté est REPRIS, entreprise par entreprise, dans l'ordre où il a été noté", async () => {
      const a = await lire(A);
      const b = await lire(B);
      assert.deepEqual(a.map((l) => [l.rang, l.geste, l.montant]), [["1", "repris", "500.00"], ["2", "repris", "300.00"], ["3", "repris", "120.40"]]);
      assert.deepEqual(b.map((l) => [l.rang, l.geste, l.montant]), [["1", "repris", "80.00"], ["2", "repris", "1000.00"]]);
    });

    await cas("la chaîne de chaque entreprise se recalcule à l'identique hors de la base", async () => {
      assert.equal(chaineRecalculee(await lire(A)), null);
      assert.equal(chaineRecalculee(await lire(B)), null);
    });

    await cas("noter, corriger, retirer : chaque geste laisse sa ligne ; une note seule n'en laisse pas", async () => {
      await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [A]);
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant", "moyen")
         VALUES ($1, $2, '2026-11-02', 500, 'cheque') RETURNING id`,
        [A, FACTURE_A]
      );
      const id = rows[0]!.id;
      await client.query(`UPDATE "paiements_facture" SET "montant" = 300 WHERE id = $1`, [id]);
      await client.query(`UPDATE "paiements_facture" SET "note" = 'rien qui compte' WHERE id = $1`, [id]);
      await client.query(`DELETE FROM "paiements_facture" WHERE id = $1`, [id]);
      const a = await lire(A);
      assert.deepEqual(
        a.slice(3).map((l) => [l.rang, l.geste, l.montant, l.paiement_id === id]),
        [["4", "ajoute", "500.00", true], ["5", "modifie", "300.00", true], ["6", "retire", "300.00", true]]
      );
      assert.equal(chaineRecalculee(a), null, "la chaîne s'est rompue après les gestes");
    });

    await cas("une retouche d'une ligne ancienne se VOIT : la chaîne recalculée la désigne", async () => {
      const a = await lire(A);
      a[1] = { ...a[1]!, montant: "30.00" };
      assert.match(chaineRecalculee(a) ?? "", /rang 2/);
    });

    await cas("une ligne écrite ne se réécrit pas, même par le propriétaire", async () => {
      await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [A]);
      // Premier verrou : aucune politique d'UPDATE, donc aucune ligne visible.
      const touche = await client.query(`UPDATE "journal_des_paiements" SET "montant" = 1 WHERE rang = 1`);
      assert.equal(touche.rowCount, 0, "le propriétaire a réécrit une ligne du journal");
      // Second verrou, si quelqu'un lève la garde : le déclencheur refuse.
      await client.query("BEGIN");
      try {
        await client.query(`ALTER TABLE "journal_des_paiements" NO FORCE ROW LEVEL SECURITY`);
        await assert.rejects(client.query(`UPDATE "journal_des_paiements" SET "montant" = 1 WHERE rang = 1`), /ne se modifie pas/);
      } finally {
        await client.query("ROLLBACK");
      }
    });

    await cas("chaque entreprise ne lit que SA chaîne", async () => {
      const b = await lire(B);
      assert.ok(b.every((l) => l.entreprise_id === B));
      assert.equal(b.length, 2);
    });

    await cas("l'application lit le journal, et ne peut ni y écrire, ni le corriger, ni l'effacer", async () => {
      await client.query(`GRANT USAGE ON SCHEMA "${SCHEMA}" TO atlas_app`);
      const c = await appli.connect();
      try {
        await c.query(`SET search_path TO "${SCHEMA}"`);
        await c.query(`SELECT set_config('app.entreprise_id', $1, false)`, [A]);
        const { rows } = await c.query(`SELECT count(*)::int AS n FROM "journal_des_paiements"`);
        assert.equal(rows[0].n, 6);
        await assert.rejects(
          c.query(
            `INSERT INTO "journal_des_paiements" (entreprise_id, rang, geste, paiement_id, facture_id, date_paiement, montant, solde, origine, ecrit_le, empreinte_precedente, empreinte)
             VALUES ($1, 99, 'ajoute', gen_random_uuid(), $2, '2026-01-01', 1, false, 'saisi', now(), 'x', 'y')`,
            [A, FACTURE_A]
          ),
          /permission denied/
        );
        await assert.rejects(c.query(`DELETE FROM "journal_des_paiements"`), /permission denied/);
        await assert.rejects(c.query(`UPDATE "journal_des_paiements" SET montant = 1`), /permission denied/);
        await assert.rejects(c.query(`SELECT "${SCHEMA}".journaliser_paiement('ajoute', NULL::"${SCHEMA}".paiements_facture)`), /permission denied/);
      } finally {
        c.release();
      }
    });

    // Ce que font des suites et le nettoyage d'un compte d'essai : effacer
    // l'entreprise, sans contexte, ce qui emporte ses paiements en cascade.
    // Le journal n'a rien à écrire pour une entreprise qui disparaît (il part
    // avec elle) ; il ne doit surtout pas faire échouer l'effacement.
    await cas("effacer une entreprise, sans contexte, emporte ses paiements et son journal sans erreur", async () => {
      await client.query(`ALTER TABLE "paiements_facture" ADD FOREIGN KEY ("entreprise_id") REFERENCES "entreprises"("id") ON DELETE CASCADE`);
      await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
      const r = await client.query(`DELETE FROM "entreprises" WHERE id = $1`, [B]);
      assert.equal(r.rowCount, 1);
      await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [B]);
      const { rows } = await client.query(`SELECT (SELECT count(*)::int FROM "journal_des_paiements") AS j, (SELECT count(*)::int FROM "paiements_facture") AS p`);
      assert.deepEqual(rows[0], { j: 0, p: 0 });
    });

    await cas("LA GARDE RLS EST INTACTE sur le journal et sur les paiements", async () => {
      const { rows } = await client.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
          WHERE relname IN ('journal_des_paiements', 'paiements_facture') AND relnamespace = $1::regnamespace`,
        [SCHEMA]
      );
      assert.equal(rows.length, 2);
      for (const r of rows) assert.ok(r.relrowsecurity && r.relforcerowsecurity, `${r.relname} a perdu sa garde`);
    });
  } finally {
    await client.query(`SET search_path TO public`).catch(() => {});
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`).catch(() => {
      console.error(`  (le schéma d'épreuve ${SCHEMA} n'a pas pu être retiré)`);
    });
    client.release();
    await proprietaire.end();
    await appli.end();
  }

  if (echecs > 0) {
    console.error(`\n${echecs} cas en échec.`);
    process.exit(1);
  }
  console.log("\nTous les cas passent.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
