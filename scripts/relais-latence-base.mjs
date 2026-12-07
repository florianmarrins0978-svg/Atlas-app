/*
  UNE BASE « LOINTAINE » ICI : un relais qui retarde chaque paquet.

  Ici, la base est à côté du serveur, et un aller vers elle ne coûte rien. En
  ligne, chaque aller traverse le réseau privé de Scaleway jusqu'à la base
  gérée. Mesurer un écran sans ce trajet, c'est ne pas voir ce qui le ralentit
  (`scripts/mesurer-changement-d-ecran.mts`, 7 décembre 2026 : un onglet passe
  de 80 à 400 ms quand chaque aller coûte deux millisecondes).

      DELAI=0.5 PORT=5433 node scripts/relais-latence-base.mjs
      DATABASE_URL=postgresql://atlas_app:…@127.0.0.1:5433/atlas_test next start

  **Le délai réel est d'au moins une milliseconde par sens** : `setTimeout`
  arrondit tout délai plus court à une milliseconde. `DELAI=0.5` donne donc
  environ deux millisecondes par aller-retour, et c'est ce chiffre qui se dit
  avec la mesure. Le vrai trajet d'en ligne n'est pas mesurable d'ici.
*/
import net from "node:net";

const DELAI = Number(process.env.DELAI ?? 0.5);
const PORT = Number(process.env.PORT ?? 5433);
const CIBLE = Number(process.env.PORT_BASE ?? 5432);

net
  .createServer((client) => {
    const base = net.connect(CIBLE, "127.0.0.1");
    // Le même délai pour tous les paquets d'un sens : les minuteurs de même
    // durée partent dans l'ordre où on les pose, l'ordre des octets tient.
    const relayer = (de, vers) => de.on("data", (morceau) => setTimeout(() => vers.write(morceau), DELAI));
    relayer(client, base);
    relayer(base, client);
    const fermer = () => {
      client.destroy();
      base.destroy();
    };
    for (const bout of [client, base]) {
      bout.on("error", fermer);
      bout.on("close", fermer);
    }
  })
  .listen(PORT, "127.0.0.1", () => console.log(`Relais prêt : ${PORT} vers ${CIBLE}, ${DELAI} ms par paquet.`));
