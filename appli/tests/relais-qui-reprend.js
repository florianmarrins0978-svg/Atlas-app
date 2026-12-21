/* =======================================================================
   LE RELAIS QUI REDEMANDE UN FICHIER EN PANNE PASSAGÈRE
   -----------------------------------------------------------------------
   La batterie (`e2e.js`) est rejouée contre le site public par la dernière
   étape de `pages.yml`. GitHub Pages y rend de temps en temps un 503 qui
   répond 200 l'instant d'après (relevé depuis le 19 décembre 2026, environ
   une demande sur huit cents), et Chromium ne redemande rien : un test
   rougissait sans défaut. L'étape d'avant reprend ces erreurs par
   `curl --retry 3 --retry-delay 3` ; le navigateur reçoit ici la même
   reprise, en passant par un relais local.

   Pourquoi un relais, et pas autre chose (21 décembre 2026) :
     · une route Playwright (`context.route` et `route.fetch`) coupe le cache
       du navigateur et lit chaque réponse en entier dans Node : un film
       mesuré à 0,3 s rougissait (263 sur 264 contre 264) ;
     · rouvrir la page qui revient en erreur ne couvrait que l'ouverture :
       299 des 565 demandes d'une batterie ; les images, les films et les
       scripts demandés pendant les tests restaient sans reprise.
   Le relais ne touche ni au cache (le navigateur garde le sien, les
   en-têtes passent) ni aux temps (le corps passe au fil de l'eau), et il
   voit chaque demande, à tout moment du test.

   Ce qui se redemande : 408, 429, 500, 502, 503, 504 et une connexion qui
   tombe, les mêmes que curl. Trois fois, trois secondes entre deux. Un 404
   passe du premier coup, une panne durable passe après la dernière reprise :
   le test rougit comme avant, et le journal dit chaque reprise.
   ======================================================================= */
const http = require('http');
const { Readable, pipeline } = require('stream');
const { setTimeout: attendre } = require('timers/promises');

const PASSAGERES = [408, 429, 500, 502, 503, 504];
const REPRISES = 3;
const ECART_MS = 3000;
// Propres à une connexion, ils ne se transmettent pas (RFC 9110 §7.6.1).
const DE_LA_CONNEXION = ['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'te', 'trailer', 'upgrade'];

function lireLeCorps(demande) {
  return new Promise((ok, ko) => {
    const morceaux = [];
    demande.on('data', (m) => morceaux.push(m));
    demande.on('end', () => ok(Buffer.concat(morceaux)));
    demande.on('error', ko);
  });
}

/**
 * Ouvre le relais devant `base` (l'adresse du site, chemin compris) et rend
 * l'adresse locale à donner au navigateur, au même chemin : un lien écrit
 * depuis la racine du site (`/Atlas-app/…`) y mène aussi.
 */
async function ouvrirLeRelais(base, { ecartMs = ECART_MS } = {}) {
  const site = new URL(base);
  const compte = { demandes: 0, reprises: 0 };
  let local;

  const serveur = http.createServer(async (demande, reponse) => {
    compte.demandes++;
    const rejouable = demande.method === 'GET' || demande.method === 'HEAD';
    const corps = rejouable ? undefined : await lireLeCorps(demande);
    const entetes = {};
    for (const [nom, valeur] of Object.entries(demande.headers)) {
      // `fetch` pose son propre accept-encoding et décode ce qu'il reçoit.
      if (nom !== 'host' && nom !== 'accept-encoding' && !DE_LA_CONNEXION.includes(nom)) entetes[nom] = valeur;
    }
    // Le navigateur qui abandonne une demande (un film qu'on fait défiler)
    // abandonne aussi celle du relais.
    const abandon = new AbortController();
    reponse.on('close', () => { if (!reponse.writableFinished) abandon.abort(); });

    let recue = null;
    for (let essai = 0; ; essai++) {
      let panne;
      try {
        recue = await fetch(site.origin + demande.url, { method: demande.method, headers: entetes, body: corps, redirect: 'manual', signal: abandon.signal });
        if (!PASSAGERES.includes(recue.status)) break;
        panne = String(recue.status);
      } catch (erreur) {
        if (abandon.signal.aborted) return;
        recue = null;
        panne = erreur.cause?.code || erreur.message;
      }
      if (!rejouable || essai === REPRISES) break;
      compte.reprises++;
      console.log(`  relais : ${panne} sur ${demande.url}, reprise ${essai + 1}`);
      await recue?.body?.cancel();
      await attendre(ecartMs);
    }
    // Une connexion qui tombe encore à la dernière reprise tombe aussi pour
    // le navigateur : le test la voit telle quelle.
    if (!recue) { reponse.destroy(); return; }

    const decode = recue.headers.has('content-encoding');
    const rendues = {};
    for (const [nom, valeur] of recue.headers) {
      if (DE_LA_CONNEXION.includes(nom)) continue;
      // Le corps arrive décodé par `fetch` : son encodage et sa longueur
      // d'origine ne le décrivent plus.
      if (decode && (nom === 'content-encoding' || nom === 'content-length')) continue;
      rendues[nom] = nom === 'location' ? valeur.replace(site.origin, local) : valeur;
    }
    reponse.writeHead(recue.status, rendues);
    if (!recue.body || demande.method === 'HEAD') { reponse.end(); return; }
    pipeline(Readable.fromWeb(recue.body), reponse, (erreur) => {
      // Abandonnée par le navigateur : rien à dire. Coupée par le site en
      // plein corps : le navigateur reçoit un corps tronqué, le journal le dit.
      if (erreur && !abandon.signal.aborted) console.log(`  relais : ${erreur.message} sur ${demande.url}, corps coupé`);
    });
  });

  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  local = `http://127.0.0.1:${serveur.address().port}`;
  return {
    adresse: local + site.pathname.replace(/\/$/, ''),
    compte,
    fermer() {
      // Chromium garde ses connexions ouvertes : sans les couper, `close` attend.
      serveur.closeAllConnections();
      return new Promise((ok) => serveur.close(ok));
    },
  };
}

module.exports = { ouvrirLeRelais, PASSAGERES, REPRISES };
