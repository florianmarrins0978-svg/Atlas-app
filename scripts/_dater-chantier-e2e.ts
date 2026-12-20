/**
 * LE JOUR D'UN CHANTIER, QUAND UNE SUITE LE CHANGE EN BASE.
 *
 * **Pourquoi ce fichier existe.** Trouvé le 20 décembre 2026 :
 * `test-fiche-securite-e2e` prend le dernier chantier créé et le met à
 * aujourd'hui par sa seule `date_planifiee`. Or un chantier posé porte ses
 * demi-journées (`creneaux_chantier`, écrites par `ecrireLesCreneaux`), et elles
 * passent devant la date (`creneauxPoses`) : jouée derrière
 * `test-equipes-par-jour-e2e`, qui lui laissait « Huit jours » posé deux mois
 * plus loin, la suite attendait vingt secondes une ligne qui restait là-bas.
 * Deux autres suites (`travaux-a-faire`, `travaux-a-la-main`) déplaçaient de la
 * même façon un chantier qu'elles n'avaient pas créé, et six autres effaçaient
 * déjà les créneaux avec la date, chacune à sa main.
 *
 * Le jour d'un chantier tient donc en deux écritures qui ne vont jamais l'une
 * sans l'autre : ses créneaux posés s'effacent, et la date dit seule où il est.
 * Il occupe alors son bloc à partir de ce jour, le repli de `creneauxPoses`.
 * Ses équipes datées (`equipes_du_chantier`) restent où elles sont : l'appli
 * les fait suivre (`ecrireLesCreneaux`), une suite qui en dépend les pose.
 *
 * Un chantier neuf, jamais posé, n'a aucun créneau : une suite qui le crée et
 * le date dans la même requête que son décor n'a pas besoin d'ici.
 *
 * **Et la forme du bloc, quand la suite en dépend.** Un chantier pris à une
 * autre suite garde sa durée : derrière `test-equipes-par-jour-e2e`, « Huit
 * jours » arrivait bien à aujourd'hui, et la fiche du jour portait ses six
 * jours, six fiches de sécurité où la suite en attendait une. Une suite qui
 * attend un chantier d'une journée le dit (`pose`).
 */
import type { Pool } from "pg";

/** Le départ et la longueur du bloc, quand la suite en dépend. */
export type Pose = { moment: "matin" | "apres_midi"; demiJournees: number };

/**
 * Met le chantier à ce jour, ou le rend à « Sans date » (`null`), comme
 * `deplanifierDansLaTransaction` : son moment de départ reste, il ne dit plus
 * rien sans date. Avec `pose`, son départ et sa durée sont écrits aussi.
 * Lève une erreur si le chantier n'existe pas : un décor qui ne s'écrit pas ne
 * doit pas laisser la suite mesurer autre chose.
 */
export async function daterLeChantier(
  pool: Pool,
  chantierId: string,
  jour: string | null,
  pose?: Pose
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`DELETE FROM creneaux_chantier WHERE chantier_id = $1`, [chantierId]);
    const r = pose
      ? await client.query(
          `UPDATE chantiers SET date_planifiee = $2, creneau_debut = $3, duree_demi_journees = $4 WHERE id = $1`,
          [chantierId, jour, pose.moment, pose.demiJournees]
        )
      : await client.query(`UPDATE chantiers SET date_planifiee = $2 WHERE id = $1`, [chantierId, jour]);
    if (r.rowCount !== 1) throw new Error(`le chantier ${chantierId} n'a pas pu être daté (${r.rowCount} ligne)`);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
