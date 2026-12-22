import pg from "pg";

/**
 * Les requêtes que `pg` envoie pendant `fn` (le protocole, pas drizzle).
 *
 * L'espion se pose sur `pg.Client.prototype.query` le temps de `fn` : la file
 * de chaque connexion lit l'envoi à chaque requête (`une-requete-a-la-fois.ts`),
 * il voit donc aussi les connexions nées avant lui.
 */
export async function compterLesAllers(fn: () => Promise<unknown>): Promise<string[]> {
  const vues: string[] = [];
  const query = pg.Client.prototype.query;
  pg.Client.prototype.query = function (this: pg.Client, ...args: unknown[]) {
    const premier = args[0] as string | { text?: string };
    vues.push(typeof premier === "string" ? premier : (premier?.text ?? "?"));
    return (query as (...a: unknown[]) => unknown).apply(this, args);
  } as typeof query;
  try {
    await fn();
  } finally {
    pg.Client.prototype.query = query;
  }
  return vues;
}
