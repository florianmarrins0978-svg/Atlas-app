import { createHash } from "node:crypto";
import { inArray, lte, sql } from "drizzle-orm";
import { db, pool } from "../db/client";
import { limitesDebit } from "../db/schema";
import type { MagasinLimite, ResultatLimite } from "./types";

/**
 * Le limiteur de PRODUCTION : un compteur par clé, dans PostgreSQL (migration
 * 0214, le 4 décembre 2026). Même contrat que `redis.ts` et `memoire.ts`.
 *
 * **Pourquoi PostgreSQL plutôt que Redis.** Redis ne servait qu'à cela, et la
 * base est déjà là, partagée entre toutes les instances. Un service de moins,
 * c'est une panne possible de moins et environ 35 € par mois de moins sur
 * Scaleway. Le compteur en mémoire reste refusé : chaque instance aurait le
 * sien, et il repart à zéro à chaque démarrage.
 *
 * **Pas de `withEntreprise` ici, et ce n'est pas un oubli** : la plupart des
 * seuils se comptent avant de savoir qui est en face. Même raisonnement que
 * `repositories/tentatives-connexion.ts`.
 */

/**
 * L'empreinte d'une clé. SANS mise en minuscules, à la différence de
 * `tentatives-connexion.ts` : certaines clés portent un jeton de lien public,
 * sensible à la casse, et deux jetons distincts ne doivent jamais partager un
 * compteur.
 */
export function empreinteDeCle(cle: string): string {
  return createHash("sha256").update(cle).digest("hex");
}

/**
 * **UNE SEULE requête, et c'est ce qui rend le compteur juste sous la charge.**
 *
 * Lire, puis écrire, laisserait passer deux essais simultanés sur la même
 * valeur. Ici, PostgreSQL pose un verrou sur la ligne le temps de la mise à
 * jour : mille essais simultanés sur une clé font mille incréments, dans
 * l'ordre. Le verrou ne dure que l'instruction (aucune transaction ouverte
 * autour), donc rien ne peut le garder longtemps.
 *
 * - fenêtre expirée : le compte repart à 1 avec une nouvelle échéance ;
 * - fenêtre en cours : compte + 1, l'échéance reste celle du premier essai.
 *
 * Le compte est plafonné à `max + 1` : au delà, il ne dit rien de plus (le
 * refus est acquis), et un martèlement ne peut pas faire déborder l'entier.
 *
 * Les heures viennent de la BASE (`now()`), jamais de l'instance : deux
 * conteneurs dont les horloges divergent compteraient sinon deux fenêtres
 * différentes pour la même clé.
 */
const INCREMENTER = `
  INSERT INTO limites_debit AS l (empreinte, compte, expire_a)
  VALUES ($1, 1, now() + make_interval(secs => $2::double precision / 1000))
  ON CONFLICT (empreinte) DO UPDATE SET
    compte = CASE WHEN l.expire_a <= now() THEN 1
                  ELSE LEAST(l.compte + 1, $3::integer + 1) END,
    expire_a = CASE WHEN l.expire_a <= now() THEN EXCLUDED.expire_a
                    ELSE l.expire_a END
  RETURNING compte,
            GREATEST(1, CEIL(EXTRACT(EPOCH FROM (expire_a - now())) * 1000))::bigint AS reste_ms
`;

/**
 * Une fenêtre expirée ne se rouvre jamais : rendre un jeton sur une ligne
 * échue la ferait repartir d'un compte que plus aucune fenêtre ne bornerait.
 * Et le compte ne descend jamais sous zéro (la base le refuserait de toute
 * façon : contrainte `limites_debit_compte_positif`).
 */
const RENDRE = `
  UPDATE limites_debit SET compte = GREATEST(compte - 1, 0)
  WHERE empreinte = $1 AND expire_a > now()
`;

export class MagasinLimitePostgres implements MagasinLimite {
  async verifierEtIncrementer(cle: string, max: number, fenetreMs: number): Promise<ResultatLimite> {
    const { rows } = await pool.query<{ compte: number; reste_ms: string }>(INCREMENTER, [
      empreinteDeCle(cle),
      fenetreMs,
      max,
    ]);
    const [ligne] = rows;
    if (!ligne) throw new Error("Le limiteur n'a rendu aucune ligne : la table limites_debit répond mal.");
    if (ligne.compte > max) return { autorise: false, retryAfterMs: Number(ligne.reste_ms) };
    return { autorise: true };
  }

  async rendre(cle: string): Promise<void> {
    await pool.query(RENDRE, [empreinteDeCle(cle)]);
  }
}

/** Par paquets : une purge massive ne doit pas tenir des milliers de verrous d'un coup. */
const PAQUET_DE_PURGE = 5000;

/**
 * Les compteurs échus ne servent plus à rien. Rien de la sécurité n'en dépend
 * (l'échéance est relue à chaque essai) ; la purge empêche seulement la table
 * de grossir d'une ligne par porte frappée. Appelée par la purge planifiée.
 */
export async function purgerLimitesEchues(): Promise<number> {
  let total = 0;
  for (;;) {
    const echues = db
      .select({ empreinte: limitesDebit.empreinte })
      .from(limitesDebit)
      .where(lte(limitesDebit.expireA, sql`now()`))
      .limit(PAQUET_DE_PURGE);
    const resultat = await db.delete(limitesDebit).where(inArray(limitesDebit.empreinte, echues));
    const n = resultat.rowCount ?? 0;
    total += n;
    if (n < PAQUET_DE_PURGE) return total;
  }
}
