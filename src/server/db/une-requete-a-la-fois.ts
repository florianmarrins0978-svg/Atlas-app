import type { PoolClient } from "pg";

// ═══════════════════════════════════════════════════════════════════════════
// UNE REQUÊTE À LA FOIS SUR UNE CONNEXION — 21 décembre 2026.
//
// Le journal de son espace, au chargement de l'import : *« Calling
// client.query() when the client is already executing a query is deprecated
// and will be removed in pg@9.0 »*. Une transaction n'a qu'une connexion, et
// seize dépôts y lancent leurs lectures ensemble (`Promise.all`) ;
// `lireLEcran` y fait passer celles de tout un écran. `pg` les mettait en file
// lui-même ; sa version 9 ne le fera plus.
//
// La file se pose donc à la naissance de chaque connexion, par qui ouvre un
// pool (`client.ts` pour l'application, `importer-fiches-phyto.ts` pour le
// sien), et pas chez les appelants : trois dépôts avaient été remis « l'une
// après l'autre » un par un, et le défaut revenait dans le suivant. Une
// connexion ne sert qu'une requête à la fois quoi qu'on lui envoie ; elle les
// sert dans l'ordre des appels, comme `pg` le faisait, et une requête en échec
// ne retient pas la suivante (son erreur arrive à son appelant, pas à la
// file). Rien n'est plus lent : `pg` attendait déjà la réponse avant d'envoyer
// la suivante.
//
// Deux formes passent : la promesse (drizzle) et le rappel (`pool.query`).
// Une requête « soumise » (curseur, flux) n'est employée nulle part dans
// `src/` ; elle recevrait ici une promesse, et l'échec se verrait au premier
// essai. `ARCHITECTURE.md` §747, `scripts/test-une-requete-a-la-fois-db.ts`.
// ═══════════════════════════════════════════════════════════════════════════
export function uneRequeteALaFois(client: PoolClient): void {
  // L'envoi se lit au moment d'envoyer, pas à la naissance de la connexion :
  // la file ne fait qu'ordonner, et ce qui se pose plus tard sur `pg` (une
  // mesure, un espion de suite) voit chaque requête comme avant.
  const envoyer = (...args: unknown[]): Promise<unknown> =>
    Reflect.apply(Object.getPrototypeOf(client).query, client, args) as Promise<unknown>;
  let precedente: Promise<unknown> = Promise.resolve();
  const enFile = (...args: unknown[]): Promise<unknown> | undefined => {
    const rappel = typeof args.at(-1) === "function" ? (args.pop() as (err: unknown, res?: unknown) => void) : null;
    const envoi = precedente.then(() => envoyer(...args));
    precedente = envoi.then(laSuivante, laSuivante);
    // L'appelant reçoit sa propre promesse, que la file n'observe pas : une
    // requête en échec que personne n'attend se signale encore
    // (`unhandledRejection`), comme avec `pg`.
    const reponse = envoi.then(telleQuelle);
    if (!rappel) return reponse;
    reponse.then(
      (res) => rappel(null, res),
      (err) => rappel(err)
    );
    return undefined;
  };
  client.query = enFile as unknown as PoolClient["query"];
}

/** La file n'attend que la fin de la requête d'avant, réussie ou non. */
function laSuivante(): void {}

function telleQuelle<T>(resultat: T): T {
  return resultat;
}
