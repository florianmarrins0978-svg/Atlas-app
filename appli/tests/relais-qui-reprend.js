/* =======================================================================
   REDEMANDER UN FICHIER DU SITE EN PANNE PASSAGÈRE
   -----------------------------------------------------------------------
   GitHub Pages rend de temps en temps un 503 qui répond 200 l'instant
   d'après : depuis le 19 décembre 2026, six publications de `main` sur neuf
   sont tombées sur une page en 503 à l'étape « Vérifier que chaque écran est
   servi » (`docs/lot-pages-reprise.md`). Cette étape reprend ces erreurs par
   `curl --retry 3 --retry-delay 3`. Ce qui interroge le site autrement que
   par curl reçoit ici la même reprise :
     · `demanderEnReprenant`, pour un script qui demande une adresse
       (`scripts/comparer-modeles.mjs`) ;
     · `ouvrirLeRelais`, pour un navigateur : un relais local par lequel il
       passe (`e2e.js`, rejouée contre le site public par `pages.yml` ;
       `scripts/relever-palette.mjs`).

   Pourquoi un relais pour le navigateur (21 décembre 2026) :
     · une route Playwright (`context.route` et `route.fetch`) coupe le cache
       du navigateur et lit chaque réponse en entier dans Node : un film
       mesuré à 0,3 s rougissait (263 sur 264 contre 264) ;
     · rouvrir la page qui revient en erreur ne couvrait que l'ouverture :
       299 des 565 demandes d'une batterie ; les images, les films et les
       scripts demandés pendant les tests restaient sans reprise.
   Le relais ne touche ni au cache (les en-têtes passent) ni aux temps (le
   corps passe au fil de l'eau), et il voit chaque demande.

   Ce qui se redemande : 408, 429, 500, 502, 503, 504 et une connexion qui
   tombe, les mêmes que curl. Trois fois, une seconde entre deux : moins que
   les trois de curl, parce qu'un test attend la réponse, et que le 503 de
   GitHub a toujours répondu 200 dès la demande suivante dans ses journaux.
   Un 404 passe du premier coup, une panne durable passe après la dernière
   reprise : ce qui le lit rougit comme avant, et le journal dit chaque
   reprise.
   ======================================================================= */
const http = require('http');
const { Readable, pipeline } = require('stream');
const { setTimeout: attendre } = require('timers/promises');

const PASSAGERES = [408, 429, 500, 502, 503, 504];
const REPRISES = 3;
const ECART_MS = 1000;
// Propres à une connexion, ils ne se transmettent pas (RFC 9110 §7.6.1).
const DE_LA_CONNEXION = ['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'te', 'trailer', 'upgrade'];

/**
 * `fetch`, redemandé tant que le site répond une panne passagère ou que la
 * connexion tombe. Rend la dernière réponse ; lève la dernière erreur quand la
 * connexion tombe encore à la dernière reprise, ou quand la demande est
 * abandonnée (`options.signal`).
 */
async function demanderEnReprenant(adresse, options = {}, { ecartMs = ECART_MS, quandIlReprend = () => {} } = {}) {
  for (let essai = 0; ; essai++) {
    let panne;
    try {
      const recue = await fetch(adresse, options);
      if (!PASSAGERES.includes(recue.status) || essai === REPRISES) return recue;
      panne = String(recue.status);
      await recue.body?.cancel();
    } catch (erreur) {
      if (options.signal?.aborted || essai === REPRISES) throw erreur;
      panne = erreur.cause?.code || erreur.message;
    }
    quandIlReprend();
    console.log(`  reprise ${essai + 1} : ${panne} sur ${adresse}`);
    await attendre(ecartMs);
  }
}

/**
 * Ouvre le relais devant `base` (l'adresse du site, chemin compris) et rend
 * l'adresse locale à donner au navigateur, au même chemin : un lien écrit
 * depuis la racine du site (`/Atlas-app/…`) y mène aussi. Le site est
 * statique : aucune demande n'y porte de corps, le relais n'en transmet pas.
 */
async function ouvrirLeRelais(base, { ecartMs = ECART_MS } = {}) {
  const site = new URL(base);
  const compte = { demandes: 0, reprises: 0 };
  let local;

  const serveur = http.createServer(async (demande, reponse) => {
    compte.demandes++;
    const entetes = {};
    for (const [nom, valeur] of Object.entries(demande.headers)) {
      // `fetch` pose son propre accept-encoding et décode ce qu'il reçoit.
      if (nom !== 'host' && nom !== 'accept-encoding' && !DE_LA_CONNEXION.includes(nom)) entetes[nom] = valeur;
    }
    // Le navigateur qui abandonne une demande (un film qu'on fait défiler)
    // abandonne aussi celle du relais.
    const abandon = new AbortController();
    reponse.on('close', () => { if (!reponse.writableFinished) abandon.abort(); });

    let recue;
    try {
      recue = await demanderEnReprenant(site.origin + demande.url, { method: demande.method, headers: entetes, redirect: 'manual', signal: abandon.signal }, { ecartMs, quandIlReprend: () => compte.reprises++ });
    } catch {
      // Abandonnée par le navigateur, ou coupée encore à la dernière reprise :
      // la connexion tombe aussi pour le navigateur, qui le voit tel quel.
      reponse.destroy();
      return;
    }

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

module.exports = { ouvrirLeRelais, demanderEnReprenant };
