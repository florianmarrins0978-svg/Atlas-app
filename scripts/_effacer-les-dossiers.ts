import { pool } from "../src/server/db/client";

/**
 * Un dossier d'essai s'efface avec les corrections gardées sur lui. La base ne
 * les emporte pas d'elle-même (migration 0258), exprès : chez le patron, un
 * dossier arrêté ne s'efface pas, et la trace d'une correction non plus.
 *
 * `condition` porte sur `dossiers_comptables`, et borne à l'entreprise d'essai.
 */
export const effacerLesDossiers = (condition: string, valeurs: unknown[]) =>
  pool.query(
    `WITH partis AS (SELECT id FROM dossiers_comptables WHERE ${condition}),
          traces AS (DELETE FROM rectifications WHERE dossier_id IN (SELECT id FROM partis))
     DELETE FROM dossiers_comptables WHERE id IN (SELECT id FROM partis)`,
    valeurs
  );
