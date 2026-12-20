/**
 * L'EFFECTIF QU'UNE SUITE POSE, ET QU'ELLE REND.
 *
 * **Pourquoi ce fichier existe.** Trouvé le 20 décembre 2026 : la démonstration
 * compte zéro salarié, et dix suites en posaient deux. Cinq ne rendaient rien,
 * deux rendaient le nombre d'équipes à la place de celui des salariés, trois
 * rendaient juste, chacune à sa façon. Dans la batterie, presque toutes les
 * suites tournaient donc avec des salariés qu'aucune n'avait posés, et
 * `test-poignee-ferme-e2e` n'était verte que par là : jouée seule, elle
 * rougissait. Une suite qui modifie l'état commun sans le rendre fait rougir la
 * suivante, qui accuse alors son propre écran ; ou pire, la fait passer.
 *
 * Une seule façon de poser l'effectif, donc, et elle rend les deux compteurs
 * tels qu'elle les a trouvés, avec les salariés eux-mêmes.
 */
import type { Pool } from "pg";

/** L'effectif à poser : les deux compteurs de l'entreprise. */
export type Effectif = { equipes?: number; salaries?: number };

/**
 * Une ligne de salarié telle qu'elle est en base, toutes colonnes. **Toutes, et
 * sans liste à déclarer** : une suite qui nomme un salarié le dit, mais l'appli
 * en crée aussi en silence (noter une absence pose la ligne du salarié,
 * `absences-equipe.ts`). Une liste tenue par chaque suite en oubliait.
 */
type Ligne = Record<string, unknown> & { id: string };

/** Ce que la base remplit seule : rendre une ligne ne les réécrit pas. */
const COLONNES_DE_LA_BASE = new Set(["id", "entreprise_id", "created_at"]);

/**
 * La connexion de la suite elle-même : la moitié ouvre la sienne, l'autre prend
 * celle de l'application. En ouvrir une de plus ici la laisserait ouverte après
 * le `pool.end()` de la suite, qui attendrait alors cinq minutes pour finir.
 */
type Base = Pick<Pool, "query">;

/** L'entreprise du compte de démonstration, celle où les suites se connectent. */
export async function entrepriseDeDemonstration(pool: Base): Promise<string> {
  const { rows } = await pool.query<{ entreprise_id: string }>(
    `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  if (!rows[0]) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  return rows[0].entreprise_id;
}

/**
 * Pose l'effectif de l'entreprise et rend la fonction qui remet celui d'avant :
 * les compteurs, et chaque salarié tel qu'il était ; ceux qui sont nés pendant
 * la suite repartent, et avec eux ce qui les cite (leurs jours sur un chantier,
 * leurs absences : `ON DELETE CASCADE`).
 *
 * Refuse de continuer si l'entreprise n'a pas été touchée : un décor qui ne
 * prend pas laisse la suite conclure sur un écran qui n'a rien montré
 * (`CLAUDE.md` §5, un contrôle qui mesure zéro ne mesure rien).
 */
export async function poserEffectif(
  pool: Base,
  entrepriseId: string,
  effectif: Effectif
): Promise<() => Promise<void>> {
  const { rows } = await pool.query<{ nombre_equipes: number; nombre_salaries: number }>(
    `SELECT nombre_equipes, nombre_salaries FROM entreprises WHERE id = $1`,
    [entrepriseId]
  );
  if (rows.length !== 1) throw new Error(`poserEffectif : l'entreprise ${entrepriseId} est introuvable`);
  const avant = rows[0];
  const lignesAvant = (await pool.query<Ligne>(`SELECT * FROM equipes WHERE entreprise_id = $1`, [entrepriseId])).rows;
  await ecrireEffectif(pool, entrepriseId, {
    equipes: effectif.equipes ?? avant.nombre_equipes,
    salaries: effectif.salaries ?? avant.nombre_salaries,
  });
  return async () => {
    await ecrireEffectif(pool, entrepriseId, { equipes: avant.nombre_equipes, salaries: avant.nombre_salaries });
    // Les anciennes d'abord : un chef nommé pendant la suite se retire, puis
    // les nouvelles partent.
    for (const ligne of lignesAvant) {
      const colonnes = Object.keys(ligne).filter((c) => !COLONNES_DE_LA_BASE.has(c));
      await pool.query(
        `UPDATE equipes SET ${colonnes.map((c, i) => `"${c}" = $${i + 2}`).join(", ")} WHERE id = $1`,
        [ligne.id, ...colonnes.map((c) => ligne[c])]
      );
    }
    await pool.query(`DELETE FROM equipes WHERE entreprise_id = $1 AND NOT (id = ANY($2::uuid[]))`, [
      entrepriseId,
      lignesAvant.map((l) => l.id),
    ]);
  };
}

async function ecrireEffectif(
  pool: Base,
  entrepriseId: string,
  effectif: { equipes: number; salaries: number }
): Promise<void> {
  const ecrit = await pool.query(`UPDATE entreprises SET nombre_equipes = $2, nombre_salaries = $3 WHERE id = $1`, [
    entrepriseId,
    effectif.equipes,
    effectif.salaries,
  ]);
  if (ecrit.rowCount !== 1) throw new Error(`l'effectif de ${entrepriseId} n'a pas été écrit : la RLS l'a caché ?`);
}
