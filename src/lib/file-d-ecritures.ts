/**
 * ─── DEUX ÉCRITURES DE LA MÊME DONNÉE NE PARTENT PAS ENSEMBLE ──────────────
 *
 * **Le défaut, mesuré le 11 septembre 2026.** Sur le devis, effacer le prix
 * accordé au client puis le reposer aussitôt laissait la base à `null` : le
 * champ quitté lançait son écriture (« aucune remise »), le bouton lançait la
 * sienne (« 5 % ») dans la foulée, et **rien ne garantissait leur ordre
 * d'arrivée**. Une fois sur trois, la seconde était doublée par la première.
 *
 * Ce n'est pas un défaut de contrôle : c'est un geste que le patron peut faire,
 * et dont le résultat dépendait du réseau.
 *
 * **Ce que la file fait, et rien de plus :** elle retient l'écriture en cours
 * et fait attendre la suivante. Les appels partent donc dans l'ordre où le
 * doigt les a déclenchés — celui qui a le dernier mot est le dernier geste.
 *
 * **Ce qu'elle ne fait PAS, délibérément :** ni annuler, ni regrouper, ni
 * rejouer. Une écriture qui échoue ne bloque pas les suivantes, et son refus
 * revient intact à l'appelant — c'est à lui de le montrer au patron.
 *
 * **Pure, et hors de React** : la règle s'éprouve sans monter un écran
 * (`scripts/test-ecritures-a-la-suite.ts`). Le hook qui la tient pour un
 * composant n'est qu'un support (`useEcrituresALaSuite`).
 */
export function fileDEcritures(): <T>(ecrire: () => Promise<T>) => Promise<T> {
  let derniere: Promise<unknown> = Promise.resolve();

  return function aLaSuite<T>(ecrire: () => Promise<T>): Promise<T> {
    // Le refus de l'écriture d'avant ne concerne pas celle-ci : on attend
    // qu'elle soit finie, pas qu'elle ait réussi.
    const envoi = derniere.catch(() => {}).then(ecrire);
    derniere = envoi;
    return envoi;
  };
}

/**
 * ─── SEULE LA RÉPONSE DU DERNIER GESTE TOUCHE L'ÉCRAN ──────────────────────
 *
 * **Le défaut, vu le 21 décembre 2026** sur « Heures des rappels » : douze
 * touches rapides sur « Finir une heure plus tard » devaient mener de 20 h à
 * 8 h, l'écran montrait 0 h. Next envoie les actions une à une, dans l'ordre
 * des gestes (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md`),
 * si bien que la base suit. L'écran, lui, recevait chaque réponse et reposait
 * la valeur de SON geste, déjà dépassée par les touches suivantes ; la touche
 * d'après partait de cette valeur, et des pas se perdaient. Le délai d'un
 * rappel avait le même défaut, et les deux compteurs de Réglages, Équipe
 * (`VosEquipes`, `VosSalaries`) aussi : douze « Une équipe de plus » menaient
 * à 5 au lieu de 13 (`scripts/test-compteurs-de-l-equipe-e2e.ts`).
 *
 * **Seuls les gestes qui peuvent s'empiler en ont besoin** : un pas à pas qui
 * reste touchable pendant l'écriture. Un interrupteur grisé tant que son
 * écriture est en route (le choix de ce qui sonne, `SurCeTelephone.tsx`) n'a
 * jamais deux réponses en attente.
 *
 * **Chaque écriture prend un numéro** ; sa réponse ne s'affiche que si aucune
 * écriture n'est partie depuis : la dernière réponse à l'écran est celle du
 * dernier geste, comme en base. Un refus du dernier geste remet la dernière
 * valeur que le serveur a acceptée, la seule qui soit vraie en base.
 */
type IssueDEcriture<T> = { ok: true; valeur: T } | { ok: false };

export function suiviDesEcritures<T>(initiale: T): {
  depart: () => number;
  reponse: (numero: number, issue: IssueDEcriture<T>) => { montrer: T } | null;
} {
  let dernier = 0;
  let acceptee = initiale;
  return {
    depart: () => ++dernier,
    reponse(numero, issue) {
      if (issue.ok) acceptee = issue.valeur;
      // Un geste parti depuis aura sa réponse : celle-ci ne touche pas l'écran.
      if (numero !== dernier) return null;
      return { montrer: issue.ok ? issue.valeur : acceptee };
    },
  };
}
