import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";

/**
 * LE MONTAGE D'UNE SUITE, SOUS LE CONTEXTE DE SON ENTREPRISE.
 *
 * Sous le verrou de `entreprises` (`ARCHITECTURE.md` §776), la table est sous
 * FORCE RLS comme le reste : sous `atlas_app`, un `SELECT` ou un `UPDATE` sur
 * elle sans contexte touche zéro ligne, sans erreur, et une création sans
 * contexte est refusée. Une suite
 * qui monte son cas en SQL (une date de fermeture, un réglage, une entreprise
 * brute) passe donc par ici, et la RLS reste entière : le contexte est celui de
 * l'entreprise qu'elle vient de créer, jamais un passe-droit.
 */
export async function sousSonContexte<T>(base: Pool, entrepriseId: string, faire: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await base.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.entreprise_id', $1, true)", [entrepriseId]);
    const r = await faire(c);
    await c.query("COMMIT");
    return r;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

/**
 * Une entreprise en SQL, sans ses membres ni son compteur : ce que les suites
 * ajoutent elles-mêmes. Elle naît sous son propre contexte, comme dans
 * l'appli (`poserLEntrepriseNeuve`), et rend son identifiant.
 */
export async function insererEntrepriseBrute(base: Pool, colonnes: Record<string, unknown>): Promise<string> {
  const id = randomUUID();
  const noms = Object.keys(colonnes);
  await sousSonContexte(base, id, (c) =>
    c.query(
      `INSERT INTO entreprises (id, ${noms.join(", ")}) VALUES ($1, ${noms.map((_, i) => `$${i + 2}`).join(", ")})`,
      [id, ...noms.map((n) => colonnes[n])]
    )
  );
  return id;
}
