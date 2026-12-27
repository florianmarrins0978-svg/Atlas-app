// Attendre que la base réponde, pour les petits serveurs de Cause qui tournent
// dans le réseau privé de Scaleway (le migrateur, la copie horaire).
//
// Juste après le démarrage d'une instance, le réseau privé peut refuser
// quelques secondes : la doc de Scaleway le dit (« transient connection
// errors ») et recommande de réessayer. On attend donc que la base réponde
// avant de jouer quoi que ce soit, plutôt que d'échouer sur un hoquet du
// réseau.

import pg from "pg";

/** @returns {Promise<{ ok: true, essais: number } | { ok: false, code: string }>} */
export async function attendreLaBase(url, { essais = 10, pauseMs = 3000 } = {}) {
  let derniere = null;
  for (let essai = 1; essai <= essais; essai++) {
    const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
    try {
      await client.connect();
      await client.query("SELECT 1");
      await client.end();
      return { ok: true, essais: essai };
    } catch (err) {
      derniere = err;
      await client.end().catch((e) => console.error(`Fermeture du client : ${e?.message}`));
      console.error(`Base injoignable (essai ${essai}/${essais}) : ${err?.code ?? err?.message}`);
      if (essai < essais) await new Promise((r) => setTimeout(r, pauseMs));
    }
  }
  return { ok: false, code: derniere?.code ?? "inconnu" };
}
