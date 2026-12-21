/* =======================================================================
   UNE PAGE QUI REVIENT EN PANNE PASSAGÈRE SE ROUVRE (21 décembre 2026, sa
   réponse « Oui tente la »).

   Contre le site en ligne, GitHub Pages rend parfois un 503 sur UNE adresse,
   qui répond 200 l'instant d'après. L'étape « Vérifier que chaque écran est
   servi » de `pages.yml` le reprend par `curl --retry 3`. La batterie en ligne
   (`e2e.js`) ouvre ses pages dans Chromium, qui ne redemande rien : deux de
   ses rouges en ont la forme, sans aucune erreur de code (le 6 décembre, la
   barre de navigation absente de devis-vocal ; le 21 novembre, une image de
   vente/outils non chargée).

   **Ce qui se reprend : l'ouverture d'une page (`page.goto`).** Si la page,
   ou une ressource du site arrivée pendant son ouverture (`nav.js`, que la
   page attend avant d'être prête), répond une erreur passagère (408, 429,
   500, 502, 503, 504, les mêmes que curl), la page se rouvre, jusqu'à trois
   fois, trois secondes d'écart. Un 404 ne se reprend pas.

   **Ce qui ne se reprend pas, et pourquoi.** Une image arrivée APRÈS
   l'ouverture : la guetter voudrait attendre la page entière à chaque
   ouverture, et changer ce que la batterie mesure. Et rien ne passe par une
   route Playwright : essayée le 21 décembre, une route coupe le cache du
   navigateur et fait passer chaque requête par Node, et un test de film a
   rougi (263 sur 264, contre 264 sur 264 sans elle). Ici, on ne fait
   qu'écouter les réponses : le réseau reste celui du navigateur.

   Tenu par `scripts/test-pages-servies-reprise.ts`.
   ======================================================================= */
const PASSAGERES = [408, 429, 500, 502, 503, 504];
const REPRISES = 3;
const ECART_MS = 3000;

/** `page.goto` qui rouvre la page tant que le site a répondu une erreur passagère pendant l'ouverture. */
function reprendreLOuverture(page, base) {
  const ouvrir = page.goto.bind(page);
  page.goto = async (adresse, options) => {
    const enPanne = [];
    const noter = (reponse) => {
      if (reponse.url().startsWith(base + '/') && PASSAGERES.includes(reponse.status())) {
        enPanne.push(`${reponse.status()} ${reponse.url().slice(base.length + 1)}`);
      }
    };
    // Une page d'erreur sans corps, Chromium refuse de l'afficher et l'ouverture
    // lève (`ERR_HTTP_RESPONSE_CODE_FAILURE`). L'erreur n'est gardée que si le
    // site a répondu une panne passagère, pour la reprendre ; toute autre
    // remonte telle quelle, sur-le-champ.
    const essayer = async () => {
      enPanne.length = 0;
      try {
        return { reponse: await ouvrir(adresse, options) };
      } catch (erreur) {
        if (!enPanne.length) throw erreur;
        return { erreur };
      }
    };
    page.on('response', noter);
    try {
      let essai = await essayer();
      for (let reprise = 1; reprise <= REPRISES && enPanne.length; reprise++) {
        console.log(`  reprise ${reprise} de l'ouverture : ${enPanne.join(', ')}`);
        await page.waitForTimeout(ECART_MS);
        essai = await essayer();
      }
      if (essai.erreur) throw essai.erreur;
      return essai.reponse;
    } finally {
      page.off('response', noter);
    }
  };
}

/**
 * Posé une fois sur le navigateur : chaque contexte qu'il ouvre, et chaque page
 * de ce contexte, reprend son ouverture. Aucun test ne peut l'oublier.
 */
function reprendreDansChaqueContexte(navigateur, base) {
  const ouvrirUnContexte = navigateur.newContext.bind(navigateur);
  navigateur.newContext = async (options) => {
    const contexte = await ouvrirUnContexte(options);
    contexte.on('page', (page) => reprendreLOuverture(page, base));
    return contexte;
  };
}

module.exports = { reprendreDansChaqueContexte, PASSAGERES, REPRISES };
