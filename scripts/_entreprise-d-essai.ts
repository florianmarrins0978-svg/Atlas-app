import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";

/**
 * L'entreprise d'une suite navigateur s'efface en entier : le serveur d'essai
 * traverse la RLS, et la suite suivante lirait ses dossiers comme ceux du
 * compte de démonstration. Un devis envoyé et une facture émise ne se
 * suppriment pas : le verrou ne se lève que dans CETTE transaction (comme
 * `echoirLaFacture`, `test-avoir-et-non-payee-e2e.ts`), jamais dans le produit.
 */
export async function effacerLEntrepriseDEssai(entrepriseId: string, utilisateurId: string) {
  const client = await pool.connect();
  try {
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
