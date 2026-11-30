import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool, type PoolClient } from "pg";

/**
 * LA MIGRATION 0204 SUR UN JOURNAL QUI A DÉJÀ VÉCU (`.claude/rules/migrations.md`).
 *
 * 0204 remplace la fonction qui écrit le journal des paiements, ajoute l'auteur
 * au contenu chaîné et une fonction qui le recalcule. Le danger est silencieux :
 * une forme qui dériverait d'une virgule rendrait fausse TOUTE chaîne écrite
 * sous 0202, sans que rien ne casse le jour de la migration. Elle prouve donc,
 * sur des lignes réelles et sous FORCE RLS, qu'elle les recalcule à l'identique,
 * et refuse de passer sinon.
 *
 * Puis ce que 0204 promet : l'auteur noté et chaîné, une retouche désignée par
 * le contrôle, l'année close au premier paiement de la suivante, et rien que
 * l'application puisse écrire elle-même.
 *
 * **Rien de la base d'essai n'est touché** : schéma jetable, retiré à la fin.
 */

const RACINE = path.join(__dirname, "..");
const SCHEMA = `epreuve_0204_${process.pid}`;
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const FACTURE_A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const FACTURE_B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const AUTEUR = "cccccccc-cccc-cccc-cccc-cccccccccccc";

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

const TABLES_AVANT = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY);
  CREATE TABLE "paiements_facture" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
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

const migration = (n: string) =>
  readFileSync(path.join(RACINE, "drizzle", n), "utf8").replaceAll("SET search_path = public, pg_temp", `SET search_path = "${SCHEMA}", pg_temp`);

type Ligne = { rang: string; empreinte: string; empreinte_precedente: string; contenu: string[]; ecrit_par: string | null };

async function lire(c: PoolClient, ent: string, avant0204 = false): Promise<Ligne[]> {
  await c.query(`SELECT set_config('app.entreprise_id', $1, false)`, [ent]);
  const { rows } = await c.query(
    `SELECT rang::text, empreinte, empreinte_precedente, ${avant0204 ? "NULL::uuid AS ecrit_par" : "ecrit_par"},
            ARRAY[entreprise_id::text, rang::text, geste, paiement_id::text, facture_id::text, to_char(date_paiement, 'YYYY-MM-DD'),
                  montant::text, COALESCE(moyen, ''), COALESCE(numero, ''), COALESCE(libelle, ''), CASE WHEN solde THEN '1' ELSE '0' END,
                  origine, to_char(ecrit_le AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')] AS contenu
       FROM "journal_des_paiements" ORDER BY rang`
  );
  return rows as Ligne[];
}

/** La chaîne recalculée hors de la base : la forme de 0202, l'auteur en dernier quand il est là. */
function chaineRecalculee(lignes: Ligne[]): string | null {
  let avant = "0".repeat(64);
  for (const l of lignes) {
    if (l.empreinte_precedente !== avant) return `rang ${l.rang} : ne suit pas la ligne d'avant`;
    const contenu = [avant, ...l.contenu, ...(l.ecrit_par ? [l.ecrit_par] : [])].join("|");
    if (createHash("sha256").update(contenu, "utf8").digest("hex") !== l.empreinte) return `rang ${l.rang} : empreinte fausse`;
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
  const notes: string[] = [];
  client.on("notice", (n) => notes.push(n.message ?? ""));

  try {
    const { rows: role } = await client.query(`SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user`);
    assert.equal(role[0].rolbypassrls, false, "le propriétaire traverse la RLS : cette épreuve ne prouverait rien");

    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    await client.query(`INSERT INTO "entreprises" VALUES ($1), ($2)`, [A, B]);
    await client.query(migration("0202_journal_des_paiements.sql"));
    // Le journal vit sous 0202 : des paiements notés, corrigés, retirés.
    for (const [ent, facture] of [[A, FACTURE_A], [B, FACTURE_B]] as const) {
      await client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [ent]);
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant", "moyen", "libelle")
         VALUES ($1, $2, '2026-10-01', 500, 'cheque', 'Acompte | « été »') RETURNING id`,
        [ent, facture]
      );
      await client.query(`UPDATE "paiements_facture" SET "montant" = 300 WHERE id = $1`, [rows[0]!.id]);
      await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, '2026-10-02', 120.40)`, [ent, facture]);
      await client.query(`DELETE FROM "paiements_facture" WHERE id = $1`, [rows[0]!.id]);
    }
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);
    const avantA = await lire(client, A, true);
    await client.query(`SELECT set_config('app.entreprise_id', '', false)`);

    console.log("=== 0204 sur un journal qui a déjà vécu ===");

    await cas("elle s'applique sans contexte, et RELIT chaque ligne déjà écrite (8 sur 2 entreprises)", async () => {
      await client.query("BEGIN");
      try {
        await client.query(migration("0204_journal_auteur_et_clotures.sql"));
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`la migration refuse de s'appliquer : ${(e as Error).message}`);
      }
      // Sans le contexte par entreprise, la relecture compterait zéro ligne et
      // se déclarerait juste : c'est ce compte qui prouve qu'elle a lu.
      assert.ok(notes.some((n) => /Journal relu : 8 ligne\(s\) dans 2 entreprise\(s\)/.test(n)), `la relecture n'a pas vu les lignes : ${notes.join(" / ")}`);
    });

    await cas("les lignes de 0202 sont intactes, et le contrôle de la base les dit justes", async () => {
      const apres = await lire(client, A);
      assert.deepEqual(apres.map((l) => l.empreinte), avantA.map((l) => l.empreinte));
      assert.equal(chaineRecalculee(apres), null);
      const { rows } = await client.query(`SELECT lignes::int, rompu_au, raison FROM controler_journal_des_paiements()`);
      assert.deepEqual(rows[0], { lignes: 4, rompu_au: null, raison: null });
    });

    await cas("un paiement noté par quelqu'un porte son auteur, et l'auteur entre dans l'empreinte", async () => {
      await client.query(`SELECT set_config('app.entreprise_id', $1, false), set_config('app.auteur_id', $2, false)`, [A, AUTEUR]);
      await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, '2026-11-03', 75)`, [A, FACTURE_A]);
      await client.query(`SELECT set_config('app.auteur_id', '', false)`);
      const a = await lire(client, A);
      assert.equal(a.at(-1)!.ecrit_par, AUTEUR);
      assert.equal(chaineRecalculee(a), null, "l'empreinte ne porte pas l'auteur comme la règle le dit");
      const sansAuteur = a.map((l, i) => (i === a.length - 1 ? { ...l, ecrit_par: null } : l));
      assert.match(chaineRecalculee(sansAuteur) ?? "", /rang 5/, "effacer l'auteur ne se verrait pas");
    });

    await cas("une ligne retouchée en douce est désignée par le contrôle, avec son rang", async () => {
      await client.query("BEGIN");
      try {
        await client.query(`ALTER TABLE "journal_des_paiements" NO FORCE ROW LEVEL SECURITY`);
        await client.query(`ALTER TABLE "journal_des_paiements" DISABLE TRIGGER "journal_des_paiements_immuable"`);
        await client.query(`UPDATE "journal_des_paiements" SET "montant" = 30 WHERE entreprise_id = $1 AND rang = 2`, [A]);
        await client.query(`ALTER TABLE "journal_des_paiements" FORCE ROW LEVEL SECURITY`);
        await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [A]);
        const { rows } = await client.query(`SELECT lignes::int, rompu_au::int, raison FROM controler_journal_des_paiements()`);
        assert.deepEqual(rows[0], { lignes: 2, rompu_au: 2, raison: "ligne modifiée" });
      } finally {
        await client.query("ROLLBACK");
      }
    });

    await cas("le premier paiement d'une année nouvelle clôt l'année d'avant, chaînée à la clôture précédente", async () => {
      await client.query("BEGIN");
      try {
        // Les lignes de B vieillissent d'un an : leur année est close au paiement suivant.
        await client.query(`ALTER TABLE "journal_des_paiements" NO FORCE ROW LEVEL SECURITY`);
        await client.query(`ALTER TABLE "journal_des_paiements" DISABLE TRIGGER "journal_des_paiements_immuable"`);
        await client.query(`UPDATE "journal_des_paiements" SET "ecrit_le" = "ecrit_le" - interval '1 year' WHERE entreprise_id = $1`, [B]);
        await client.query(`ALTER TABLE "journal_des_paiements" FORCE ROW LEVEL SECURITY`);
        await client.query(`ALTER TABLE "journal_des_paiements" ENABLE TRIGGER "journal_des_paiements_immuable"`);
        await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [B]);
        await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, '2027-01-04', 40)`, [B, FACTURE_B]);
        await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, '2027-01-05', 41)`, [B, FACTURE_B]);
        const { rows } = await client.query(
          `SELECT annee, lignes::int, premier_rang::int, dernier_rang::int, derniere_empreinte = (SELECT empreinte FROM journal_des_paiements WHERE rang = 4) AS suit, empreinte_precedente FROM clotures_du_journal`
        );
        const annee = new Date().getFullYear() - 1;
        assert.deepEqual(rows, [{ annee, lignes: 4, premier_rang: 1, dernier_rang: 4, suit: true, empreinte_precedente: "0".repeat(64) }], "une seule clôture, et une seule fois");
        await assert.rejects(client.query(`ALTER TABLE "clotures_du_journal" NO FORCE ROW LEVEL SECURITY; UPDATE "clotures_du_journal" SET lignes = 1`), /ne se modifie pas/);
      } finally {
        await client.query("ROLLBACK");
      }
    });

    await cas("l'application lit ses clôtures et son contrôle, et n'écrit ni l'un ni l'autre", async () => {
      await client.query(`GRANT USAGE ON SCHEMA "${SCHEMA}" TO atlas_app`);
      const c = await appli.connect();
      try {
        await c.query(`SET search_path TO "${SCHEMA}"`);
        await c.query(`SELECT set_config('app.entreprise_id', $1, false)`, [B]);
        const { rows } = await c.query(`SELECT lignes::int, rompu_au FROM controler_journal_des_paiements()`);
        assert.deepEqual(rows[0], { lignes: 4, rompu_au: null }, "le contrôle de B voit autre chose que sa chaîne");
        await c.query(`SELECT count(*) FROM "clotures_du_journal"`);
        await assert.rejects(
          c.query(`INSERT INTO "clotures_du_journal" (entreprise_id, annee, lignes, premier_rang, dernier_rang, derniere_empreinte, close_le, empreinte_precedente, empreinte) VALUES ($1, 2020, 1, 1, 1, 'x', now(), 'x', 'y')`, [B]),
          /permission denied/
        );
      } finally {
        c.release();
      }
    });

    await cas("LA GARDE RLS EST INTACTE sur le journal et ses clôtures", async () => {
      const { rows } = await client.query(
        `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = $1 AND relname IN ('journal_des_paiements', 'clotures_du_journal') ORDER BY relname`,
        [SCHEMA]
      );
      assert.deepEqual(rows.map((r) => [r.relname, r.relrowsecurity, r.relforcerowsecurity]), [["clotures_du_journal", true, true], ["journal_des_paiements", true, true]]);
    });
  } finally {
    await client.query(`SET search_path TO public`);
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await proprietaire.end();
    await appli.end();
  }
  console.log(echecs === 0 ? "\n✅ 0204 tient sur un journal habité." : `\n❌ 0204 — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
