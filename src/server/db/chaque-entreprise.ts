import { sql } from "drizzle-orm";
import { db, type DbOrTx } from "./client";

/**
 * LES ENTREPRISES, UNE PAR UNE, POUR UNE TÂCHE PLANIFIÉE — impayés, fermetures,
 * préavis, notifications : le seul chemin par lequel le code parcourt toutes
 * les entreprises. **Et pour l'éditeur**, derrière `exigerEditeur` : ses
 * factures Cause de tous les abonnés (`lesFacturesCause`, 28 décembre 2026),
 * sans politique de plus sur les tables, chaque entreprise sous son contexte.
 *
 * **Le verrou de `entreprises`** (migrations 0271 et 0272, `ARCHITECTURE.md`
 * §779) ferme la table sans contexte : sous lui, une tâche qui la lirait directement
 * ne verrait aucun compte, sans une erreur. La liste vient donc, dès le premier
 * temps du verrou, de `identifiants_des_entreprises()`, qui ne rend que les
 * identifiants ; tout le reste d'une ligne se lit sous le contexte de son
 * entreprise.
 */
export async function identifiantsDesEntreprises(): Promise<string[]> {
  const { rows } = await db.execute<{ id: string }>(sql`SELECT id FROM identifiants_des_entreprises() AS id`);
  return rows.map((r) => r.id);
}

/**
 * Ce que `lire` rend pour chaque entreprise, lu sous SON contexte, posé
 * l'un après l'autre dans une seule transaction (le modèle de la migration
 * 0037). Une entreprise pour laquelle `lire` ne rend rien ne compte pas : c'est
 * le tri que la tâche écrivait dans son `where`.
 *
 * Le contexte ne se pose que depuis la liste, jamais depuis une entrée.
 */
export async function lireChaqueEntreprise<T>(lire: (tx: DbOrTx, entrepriseId: string) => Promise<T | undefined>): Promise<T[]> {
  const ids = await identifiantsDesEntreprises();
  return db.transaction(
    async (tx) => {
      const lues: T[] = [];
      for (const id of ids) {
        await tx.execute(sql`SELECT set_config('app.entreprise_id', ${id}, true)`);
        const lu = await lire(tx, id);
        if (lu !== undefined) lues.push(lu);
      }
      return lues;
    },
    { accessMode: "read only" }
  );
}

/**
 * Une transaction sous le contexte d'UNE entreprise, pour ce qui sonne sans
 * personne de connecté (planificateur, page publique, tournée). L'identifiant
 * vient toujours d'une ligne de la base (un envoi retrouvé par son jeton, la
 * liste des entreprises), jamais d'une valeur reçue. La seule version de ce
 * bloc côté serveur.
 */
export function sousLEntreprise<T>(entrepriseId: string, fn: (tx: DbOrTx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.entreprise_id', ${entrepriseId}, true)`);
    return fn(tx);
  });
}
