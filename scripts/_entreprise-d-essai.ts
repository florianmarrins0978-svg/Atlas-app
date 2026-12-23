import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { documentsAAccepter, enregistrerAcceptations } from "../src/server/repositories/documents-legaux";
import type { Ctx } from "./_simulation-du-dossier";

/**
 * L'entreprise d'une suite navigateur s'efface en entier : le serveur d'essai traverse la
 * RLS, et la suite suivante lirait ses dossiers comme ceux du compte de
 * démonstration. Un devis envoyé et une facture émise ne se suppriment pas : le
 * verrou ne se lève que dans CETTE transaction (comme `echoirLaFacture`,
 * `test-avoir-et-non-payee-e2e.ts`), jamais dans le produit.
 */
async function effacer(entrepriseId: string, utilisateurId: string) {
  const client = await pool.connect();
  try {
    await client.query("RESET ROLE");
    await client.query("BEGIN");
    await client.query("SET LOCAL session_replication_role = replica");
    const { rows } = await client.query<{ t: string }>(
      `SELECT c.table_name AS t FROM information_schema.columns c JOIN information_schema.tables b USING (table_schema, table_name)
       WHERE c.table_schema = 'public' AND c.column_name = 'entreprise_id' AND b.table_type = 'BASE TABLE'`
    );
    assert.ok(rows.length > 0, "aucune table à vider : l'entreprise resterait");
    for (const { t } of rows) await client.query(`DELETE FROM "${t}" WHERE entreprise_id = $1`, [entrepriseId]);
    await client.query("SET LOCAL session_replication_role = origin");
    await client.query(`DELETE FROM entreprises WHERE id = $1`, [entrepriseId]);
    await client.query(`DELETE FROM users WHERE id = $1`, [utilisateurId]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Une suite navigateur dans une entreprise à elle, effacée à la fin, sans
 * toucher au compte de démonstration. Le rôle des suites navigateur traverse la
 * RLS : son montage se joue sous `atlas_app`, sinon le dossier qu'une autre
 * entreprise a arrêté fermerait les jours du sien.
 */
export async function dansUneEntrepriseDEssai(nom: string, derouler: (ctx: Ctx, marque: number) => Promise<void>): Promise<void> {
  pool.on("connect", (client) => void client.query("SET ROLE atlas_app"));
  const { rows: base } = await pool.query(`SELECT current_database() AS nom`);
  assert.match(base[0].nom, /^atlas_test/, "cette suite écrit une entreprise : elle refuse une autre base qu'une base d'essai");
  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom }, { email: `essai-${marque}@t.test` });
  try {
    const conditions = await documentsAAccepter(utilisateurId);
    if (conditions.length > 0) await enregistrerAcceptations(utilisateurId, conditions.map((d) => d.id), { adresseIp: "127.0.0.1", agentUtilisateur: "suite d'essai", formuleAcceptee: null });
    await derouler({ utilisateurId, entrepriseId: entreprise.id }, marque);
  } finally {
    await effacer(entreprise.id, utilisateurId);
    await pool.end();
  }
}
