import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

/**
 * LA MIGRATION 0205 SUR UN JOURNAL QUI A DÉJÀ VÉCU (`.claude/rules/migrations.md`).
 *
 * 0205 remplace encore la fonction qui écrit le journal : la clôture d'une
 * année porte désormais ce qu'elle a encaissé et le total depuis le premier
 * paiement. Le total se lit dans le JOURNAL (le dernier état de chaque
 * paiement, rien s'il est retiré), jamais dans la table vivante. Cette épreuve
 * le compte sur des paiements notés, corrigés et retirés AVANT 0205, sous
 * FORCE RLS, puis vérifie qu'une année se clôt avec ses deux totaux.
 *
 * **Rien de la base d'essai n'est touché** : schéma jetable, retiré à la fin.
 */

const RACINE = path.join(__dirname, "..");
const SCHEMA = `epreuve_0205_${process.pid}`;
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const FACTURE = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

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
    "facture_id" uuid NOT NULL, "date_paiement" date NOT NULL, "montant" numeric(12, 2) NOT NULL,
    "moyen" text, "note" text, "numero" text, "libelle" text,
    "solde" boolean NOT NULL DEFAULT false, "origine" text NOT NULL DEFAULT 'saisi',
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
  const contexte = (ent: string) => client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [ent]);
  const payer = async (ent: string, montant: number) =>
    (await client.query<{ id: string }>(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, '2026-10-01', $3) RETURNING id`, [ent, FACTURE, montant])).rows[0]!.id;

  try {
    const { rows: role } = await client.query(`SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user`);
    assert.equal(role[0].rolbypassrls, false, "le propriétaire traverse la RLS : cette épreuve ne prouverait rien");
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    await client.query(`INSERT INTO "entreprises" VALUES ($1), ($2)`, [A, B]);
    await client.query(migration("0202_journal_des_paiements.sql"));
    await client.query(migration("0204_journal_auteur_et_clotures.sql"));
    // Le journal vit avant 0205 : 500 noté puis corrigé à 300, 120 noté, 80 noté puis retiré.
    await contexte(A);
    const corrige = await payer(A, 500);
    await client.query(`UPDATE "paiements_facture" SET "montant" = 300 WHERE id = $1`, [corrige]);
    await payer(A, 120);
    await client.query(`DELETE FROM "paiements_facture" WHERE id = $1`, [await payer(A, 80)]);
    await contexte(B);
    await payer(B, 999);
    await contexte("");

    console.log("=== 0205 sur un journal qui a déjà vécu ===");

    await cas("elle s'applique sans contexte, comme le fait le runner", async () => {
      await client.query("BEGIN");
      try {
        await client.query(migration("0205_total_et_attestation_de_caisse.sql"));
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`la migration refuse de s'appliquer : ${(e as Error).message}`);
      }
    });

    await cas("le total relit le journal d'avant : 300 (le corrigé) + 120, le retiré ne compte pas", async () => {
      await contexte(A);
      const { rows } = await client.query(`SELECT total_du_journal()::text AS t`);
      assert.equal(rows[0].t, "420.00");
    });

    await cas("le total d'une entreprise ne voit rien de l'autre", async () => {
      await contexte(B);
      const { rows } = await client.query(`SELECT total_du_journal()::text AS t`);
      assert.equal(rows[0].t, "999.00");
    });

    await cas("l'année se clôt avec ce qu'elle a encaissé et le total depuis le premier paiement", async () => {
      await client.query("BEGIN");
      try {
        await client.query(`ALTER TABLE "journal_des_paiements" NO FORCE ROW LEVEL SECURITY`);
        await client.query(`ALTER TABLE "journal_des_paiements" DISABLE TRIGGER "journal_des_paiements_immuable"`);
        await client.query(`UPDATE "journal_des_paiements" SET "ecrit_le" = "ecrit_le" - interval '1 year' WHERE entreprise_id = $1`, [A]);
        await client.query(`ALTER TABLE "journal_des_paiements" ENABLE TRIGGER "journal_des_paiements_immuable"`);
        await client.query(`ALTER TABLE "journal_des_paiements" FORCE ROW LEVEL SECURITY`);
        await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [A]);
        await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, '2027-01-04', 50)`, [A, FACTURE]);
        const { rows } = await client.query(`SELECT lignes::int, total_annee::text, grand_total::text FROM clotures_du_journal`);
        assert.deepEqual(rows, [{ lignes: 5, total_annee: "420.00", grand_total: "420.00" }]);
        const { rows: t } = await client.query(`SELECT total_du_journal()::text AS t`);
        assert.equal(t[0].t, "470.00", "le paiement de l'année neuve s'ajoute au total");
      } finally {
        await client.query("ROLLBACK");
      }
    });

    // Son « corrige le trou » du 1er décembre 2026 : la clôture suit l'exercice
    // (BOI-TVA-DECLA-30-10-30), pas l'année civile.
    await cas("l'exercice d'un jour se nomme par l'année où il finit", async () => {
      const { rows } = await client.query(`SELECT
        exercice_du_jour('2026-06-30', 6::smallint) AS fin_juin,
        exercice_du_jour('2026-07-01', 6::smallint) AS juillet,
        exercice_du_jour('2026-12-31', 12::smallint) AS civile,
        exercice_du_jour('2027-01-01', 12::smallint) AS janvier`);
      assert.deepEqual(rows[0], { fin_juin: 2026, juillet: 2027, civile: 2026, janvier: 2027 });
    });

    await cas("l'exercice se clôt à SA fin, l'année civile ne bouge pas, et rien ne se clôt deux fois", async () => {
      await client.query("BEGIN");
      try {
        // Les lignes de A et de B reculent de deux mois ; A finit son exercice
        // le mois dernier, B suit l'année civile.
        await client.query(`ALTER TABLE "journal_des_paiements" NO FORCE ROW LEVEL SECURITY`);
        await client.query(`ALTER TABLE "journal_des_paiements" DISABLE TRIGGER "journal_des_paiements_immuable"`);
        await client.query(`UPDATE "journal_des_paiements" SET "ecrit_le" = now() - interval '2 months'`);
        await client.query(`ALTER TABLE "journal_des_paiements" ENABLE TRIGGER "journal_des_paiements_immuable"`);
        await client.query(`ALTER TABLE "journal_des_paiements" FORCE ROW LEVEL SECURITY`);
        await client.query(`UPDATE "entreprises" SET "mois_fin_exercice" = extract(month FROM (now() AT TIME ZONE 'Europe/Paris') - interval '1 month')::smallint WHERE id = $1`, [A]);
        const { rows: avant } = await client.query(`SELECT
          exercice_du_jour(((now() - interval '2 months') AT TIME ZONE 'Europe/Paris')::date, 12::smallint) <> exercice_du_jour((now() AT TIME ZONE 'Europe/Paris')::date, 12::smallint) AS civile_change`);
        assert.equal(avant[0].civile_change, false, "il y a deux mois tombe dans une autre année civile : ce cas ne prouverait rien sur B, à rejouer après le 1er mars");

        await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [A]);
        await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, CURRENT_DATE, 50)`, [A, FACTURE]);
        const { rows: a } = await client.query(`SELECT lignes::int, premier_rang::int, dernier_rang::int, total_annee::text FROM clotures_du_journal`);
        assert.deepEqual(a, [{ lignes: 5, premier_rang: 1, dernier_rang: 5, total_annee: "420.00" }], "l'exercice de A ne s'est pas clos à sa fin");

        // Le mois de fin revient à décembre : la clôture déjà écrite ne se
        // refait pas, et la ligne neuve reste ouverte.
        await client.query(`UPDATE "entreprises" SET "mois_fin_exercice" = 12 WHERE id = $1`, [A]);
        await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, CURRENT_DATE, 10)`, [A, FACTURE]);
        const { rows: n } = await client.query(`SELECT count(*)::int AS n FROM clotures_du_journal`);
        assert.equal(n[0].n, 1, "un changement de fin d'exercice a clos deux fois");

        await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [B]);
        await client.query(`INSERT INTO "paiements_facture" ("entreprise_id", "facture_id", "date_paiement", "montant") VALUES ($1, $2, CURRENT_DATE, 1)`, [B, FACTURE]);
        const { rows: b } = await client.query(`SELECT count(*)::int AS n FROM clotures_du_journal`);
        assert.equal(b[0].n, 0, "B suit l'année civile : rien ne devait se clore");
      } finally {
        await client.query("ROLLBACK");
      }
    });

    await cas("l'application signe, et ne corrige ni n'efface une signature", async () => {
      await client.query(`GRANT USAGE ON SCHEMA "${SCHEMA}" TO atlas_app`);
      const c = await appli.connect();
      try {
        await c.query(`SET search_path TO "${SCHEMA}"`);
        await c.query(`SELECT set_config('app.entreprise_id', $1, false)`, [A]);
        await c.query(`INSERT INTO "attestations_caisse" (entreprise_id, version, signe_par, nom_du_signataire) VALUES ($1, '2026.12', gen_random_uuid(), 'Florian Martins')`, [A]);
        await assert.rejects(c.query(`UPDATE "attestations_caisse" SET nom_du_signataire = 'X'`), /permission denied/);
        await assert.rejects(c.query(`DELETE FROM "attestations_caisse"`), /permission denied/);
        await assert.rejects(c.query(`INSERT INTO "attestations_caisse" (entreprise_id, version, signe_par, nom_du_signataire) VALUES ($1, '2026.12', gen_random_uuid(), 'Autre')`, [A]), /attestations_caisse_version_unique/);
        await assert.rejects(c.query(`INSERT INTO "attestations_caisse" (entreprise_id, version, signe_par, nom_du_signataire) VALUES ($1, '2026.12', gen_random_uuid(), 'Intrus')`, [B]), /row-level security/);
        const { rows } = await c.query(`SELECT total_du_journal()::text AS t`);
        assert.equal(rows[0].t, "420.00");
      } finally {
        c.release();
      }
    });
  } finally {
    await client.query(`SET search_path TO public`);
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await proprietaire.end();
    await appli.end();
  }
  console.log(echecs === 0 ? "\n✅ 0205 tient sur un journal habité." : `\n❌ 0205 — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
