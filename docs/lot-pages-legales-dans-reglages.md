# Les deux pages légales se relisent depuis Réglages

28 décembre 2026. Branche `claude/friendly-wright-xn3y45`, lot posé sur `1be19d2`.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Les deux pages s'ouvrent depuis l'appli, une fois connecté | fait | `src/app/reglages/page.tsx:162`, sous « Se déconnecter », pour tous les rôles (le bloc n'est sous aucune condition de rôle) |
| « Retour » ramène à Réglages, pas à l'accueil | fait | `public/retour.js:42` ; joué : `test-retours-reglages-e2e.ts:135` |
| Entré par l'onglet « Réglages » de la barre du bas, comme lui | fait | joué : `test-retours-reglages-e2e.ts:150` |
| Même après un tour par le sommaire | fait | `public/retour.js:36` ; joué : `test-retours-reglages-e2e.ts:174` |
| Depuis la porte, avant la connexion, « Retour » ramène à la porte | gardé | il y revenait déjà, `./` étant renvoyé à la porte sans session (`src/middleware.ts:137`) ; joué : `test-retours-reglages-e2e.ts:68` |
| Ouverte seule (un signet, un lien reçu), « Retour » mène à l'appli | gardé | joué : `test-retours-reglages-e2e.ts:200` |
| Le haut des pages sous l'horloge de l'iPhone, dans l'appli installée | corrigé, pas vérifiable ICI | la règle de l'appli (`--atlas-haut`, `src/app/globals.css:155-170`) recopiée telle quelle, comparée à sa source par `scripts/test-haut-sous-le-flou.ts:104` ; hors iPhone, la tête reste à 30 px (mesurée) |
| Sans maquette | tenu | aucune planche dans le lot, à sa demande |

## Ce qui a été fait

Deux liens, « Conditions d’utilisation » et « Politique de confidentialité », les
mêmes mots que la porte (`src/app/bienvenue/page.tsx:100` et `:104`), en bas de
Réglages, sous « Se déconnecter ». Regardés à l'écran en 390 px, charte claire
« origine » et charte sombre « nuit » : 338 × 44 px chacun, aucun défilement en
largeur.

Leur « Retour » menait à `./`, l'accueil : venu de Réglages, il fallait rouvrir
l'onglet. Un script commun, `retour.js`, le fait revenir à l'écran quitté quand
une page du site est derrière, et laisse le lien à sa cible sinon. Une ancre du
sommaire remplace l'entrée d'historique au lieu d'en ajouter une : sans cela,
« Retour » remontait en haut de la même page (trouvé par la revue). Un clic avec
Ctrl ou Cmd suit le vrai lien.

Dans l'appli installée sur iPhone, ces pages ne chargent pas la feuille de
l'appli : leur tête prend désormais la même marge que les écrans (la marge de
l'heure, plus 32 points sous le flou d'iOS 26), recopiée et tenue par le
contrôle de cette règle.

Une fiche du mode d'emploi (`reglages-pages-legales`) dit où les retrouver, et
deux questions de l'assistant la visent (`scripts/_questions-mode-emploi.ts:312`) ;
la liste des réponses (`docs/assistant-questions-reponses.md`) est régénérée.

## Ta question : pourquoi les sessions font encore des rustines et des doublons

Ce que ce lot et le précédent montrent, sur pièces :

1. **Les gardes qui voient un doublon ne tournent que dans la batterie.** La
   capitale recopiée de mon lot A (`src/lib/reprise-du-registre.ts`, au lieu de
   `src/lib/capitale.ts`) et l'erreur de lint du lot 1
   (`FormulaireNouveauChantier.tsx`) ont été trouvées par la batterie de l'autre
   session, pas par moi. Dans ce lot encore, ma sélection de 214 suites « qui
   lisent les fichiers touchés » a manqué `test-une-seule-capitale`, et elle
   aurait manqué `test-assembler-site` (seconde revue). Chaque session choisit
   ses contrôles à la main, et ce choix laisse passer.
2. **Les gardes voient des noms de fonctions, pas des copies de contenu.** Le
   texte de l'éditeur recopié dans une page, une durée recopiée, une marge
   recopiée avec un autre chiffre (30 au lieu de 32, dans ce lot, trouvé par la
   seconde revue) : aucune garde ne les voyait avant qu'on en écrive une.
3. **La revue indépendante trouve, mais à la fin.** 38 trouvailles au lot
   précédent, 17 à celui-ci, dont deux pannes vraies (le sommaire, et le site
   cause.fr qui ne s'assemblait plus). Ce qu'elle trouve est déjà écrit.
4. **« Rien hors périmètre » tire contre « la racine ».** Devant un défaut voisin,
   une session penche vers moins de travail, et l'écarte avec une raison qui
   sonne juste. Je l'ai fait au lot précédent (la tête des conditions
   générales). Dans ce lot, j'ai fait l'inverse : j'ai étendu la correction au
   site de vente sans appliquer mon propre critère, et cassé l'assemblage du
   site ; c'est retiré.

Ce qui changerait les choses, à ta décision (je ne touche pas `CLAUDE.md` sans
toi) : une commande unique, permise sans ton oui, qui joue toutes les suites de
base (sans navigateur) et le lint, base montée ; et la règle qu'aucune session
ne dise « fini » sans elle. Ici, elle aurait vu les deux défauts de mon lot A le
jour même, et l'assemblage cassé avant la revue.

## Ce que la correction a supprimé

- Les quatre « Retour » à cible fixe des pages légales (`./`) : ils gardent leur
  adresse, mais ne servent plus qu'en repli.
- La marge propre aux deux pages (30 px plus la marge de l'heure, écrite par
  moi plus tôt dans ce lot), remplacée par la règle de l'appli.
- Le script ajouté puis retiré sur les deux pages de mentions du site de vente.
- La ligne de `TODO.md` « une fois connecté, aucun écran ne mène aux
  conditions générales… » et le point ouvert correspondant de
  `docs/lot-confidentialite-destinataires.md`, barré.

## Ce qui a été fait autrement, et pourquoi

| Ce qu'on aurait pu faire | Ce qui a été fait | Pourquoi |
|---|---|---|
| Une planche d'abord (`CLAUDE.md` §3 bis) | pas de planche | sa demande : « sans me faire de maquette » |
| Le journal de navigation de l'appli (`src/lib/journal-de-navigation.ts`) | l'historique de l'onglet | une page fixe ne charge ni React ni `FlecheRetour` ; recopier la lecture du journal en ferait un doublon. Les trois objections du dépôt à `history.back()` ne portent pas ici (`public/retour.js`, en tête) |
| Le `?de=` de `src/lib/retour-au-planning.ts` | écarté | le journal l'a remplacé dans l'appli (`journal-de-navigation.ts`) ; le remettre ici ferait revivre une couche retirée |
| La lecture des documents de `src/app/documents-legaux/formulaire.tsx` | écartée | elle lit la version acceptée en Markdown, sans le sommaire ni le bandeau de la page publiée, que la porte montre déjà ; deux lectures du même document se contrediraient |
| Charger la feuille de l'appli dans les pages | la règle du haut recopiée et comparée | `globals.css` est bâtie par Next, sans adresse fixe ; c'est la forme que le dépôt prend déjà pour ce qu'une page HTML ne peut pas importer (l'éditeur, `test-pages-legales-uniques.ts`) |
| `retour.js` sur les mentions du site de vente | retiré | leur « Retour au site » nomme sa destination, et y mène, comme « Retour au plan d'arrosage » (`appli/arrosage-tarifs.html`) et « Vos clients » (`appli/fiche-client.html:319`) ; sur cause.fr, l'assembleur ne copiait pas le script (`scripts/assembler-site.mjs:27`) |

## La demande

> Connecte les deux page sans me faire de maquette vérifie la fin pour être sûr que ça marche

Et sa question, juste avant, dans le même message :

> Pourquoi toute les session font encore des rustine et des doublons alor qu on la écrit dans les règles qu'elle lise avant chaque début

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git add -A -N . && git diff --name-only 1be19d2` | 21 |
| liens vers les deux pages, hors elles-mêmes | `git grep -n 'conditions-utilisation\.html\|confidentialite\.html' -- src appli public` | 14 lignes, dont 10 liens vivants : la porte ×2, Réglages ×2, `essais.html` ×2, et les 4 de la planche `appli/la-porte-en-plein-air.html` (lignes 354 ×2, 516, 517), oubliés ici et trouvés par la revue de la batterie commune : leurs deux « Retour » joués dans Chromium, 8 sur 8 revenus à la planche, 8 rouges sans `retour.js` (`docs/lot-batterie-commune-29-decembre.md`) |
| « Retour » à lien vers une autre page | `git grep -nE '<a class="retour" href="[^#"][^"]*"' -- appli public` | 12 : les 4 des pages légales et leurs 4 copies, 2 du site de vente, `arrosage-tarifs.html`, `fiche-client.html:319` |
| les autres `class="retour"` | `git grep -n 'class="retour"' -- appli public` | 156 au total, donc 144 hors ceux-là : des boutons et des chevrons de planches |
| appels à `history.back()` | `git grep -nE '^\s*history\.back\(\);' -- src public appli` | 3 : `retour.js` (deux copies) et `appli/glisser-pour-revenir.html:276` (une planche) ; 14 lignes en comptant les commentaires |
| pages qui chargent `retour.js` | `git grep -n 'src="retour.js"' -- appli public` | 4 : les deux pages, deux copies |
| suites de base | `npx tsx scripts/run-all-tests.ts --list` | 800 |
| suites de base jouées, une par une, base montée | les 800, filtrées par `grep -lE 'reglages/page\|public/\|appli/\|"src"\|mode-emploi\|retour\.js'` puis celles sans `DATABASE_URL\|withEntreprise\|server/db\|lancerNavigateur` | 525, dont `test-assembler-site` et `test-haut-sous-le-flou` (chiffres sous « La mesure des suites ») |
| cas joués de la suite des retours | `grep -n 'await cas(' scripts/test-retours-reglages-e2e.ts` | 8 appels, 14 cas |
| écrans regardés | `npm run voir -- /reglages --large`, `npm run voir -- /conditions-utilisation.html`, `npm run voir -- /confidentialite.html` | 3, code de sortie 0 chacun, images dans `/tmp/atlas-vu` |
| écrans atteints par la branche | `npm run niveau` | 95, niveau 3 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| deux liens dans `src/app/reglages/page.tsx` | `git grep -nE 'href="/[^"]*\.html"' -- src` : 4, la porte et Réglages | `npm run niveau` : `/reglages` | `npm run test:e2e -- --seulement "retours-reglages,test-reglages-e2e"` : 14 cas sur 14 et la suite des réglages verte ; `npm run voir -- /reglages --large` : les deux liens sous « Se déconnecter » |
| `retour.js`, chargé par les deux pages | `git grep -nE '<a class="retour" href="[^#"][^"]*"' -- appli public` : les 4 autres nomment leur destination | `git grep -n 'retour.js' -- appli public .github` : les deux pages et la publication | e2e : 7 cas rouges sans le script, 1 rouge sans le correctif des ancres ; `essais.html` servi par `python3 -m http.server` : 2 chemins sur 2 ; `node tests/essai-porte-plein-air.mjs` vert |
| le pied des pages : `class="retour"` | `grep -n "\.retour" public/conditions-utilisation.html public/confidentialite.html` : seulement `header .retour` | `grep -n 'class="retour"' public/*.html` : 4 liens | `npx tsx scripts/test-pages-legales-uniques.ts` vert ; `npm run voir -- /confidentialite.html` |
| la règle du haut recopiée dans les pages | `grep -n "safe-area-inset-top" src/app/globals.css` : la source, `--atlas-haut` | `grep -n "atlas-haut" public/*.html` : la tête des deux pages | `npx tsx scripts/test-haut-sous-le-flou.ts` vert, rouge sur une page à marge propre ; hors iPhone, tête mesurée à 30 px par `getComputedStyle` ; sur son iPhone : pas vérifié |
| le texte accepté | `texteDeLaPage` s'arrête à `</main>`, sinon à `<footer` (`scripts/generer-version-legale.ts:56`) | `grep -rn "texteDeLaPage" scripts src` : le générateur et le contrôle | `npx tsx scripts/test-pages-legales-uniques.ts` vert : le corps reste celui des versions 7 et 0.2 |
| le site cause.fr | `git grep -n 'mentions-legales-cause' -- scripts .github` : l'assembleur et son déploiement | `scripts/assembler-site.mjs:27` | `npx tsx scripts/test-assembler-site.ts` : rouge quand la page chargeait `../retour.js`, vert une fois retiré |
| la publication (`.github/workflows/pages.yml`) | la liste des fichiers liés d'aucun `href` (`pages.yml:292`) | `grep -n "retour.js" .github/workflows/pages.yml` : la vérification en ligne | YAML relu par `yaml.safe_load` ; la publication elle-même : pas vérifié, elle tourne sur `main` |
| fiche du mode d'emploi | `grep -n "lieu: true" src/lib/fiches-mode-emploi/reglages.ts` : les autres fiches de lieu | `grep -rln "FICHES_MODE_EMPLOI" src scripts` : l'assistant et `engendrer-questions-reponses.ts` | `npx tsx scripts/test-mode-emploi.ts` : 39 sur 39 ; `npx tsx scripts/engendrer-questions-reponses.ts` : 591 questions |
| tout le reste | `npx tsx scripts/run-all-tests.ts --list` : 800 suites de base | `npx tsx scripts/run-all-tests.ts --list` : les 525 retenues, jouées une par une, base montée | voir « La mesure des suites », plus bas ; `npx eslint` sur les fichiers touchés : 0 erreur ; `npx tsc --noEmit` : 0 |

### La mesure des suites

Avant la fusion avec `main`, base montée par `source scripts/monter-base-locale.sh`,
les 525 suites jouées une par une par `node node_modules/tsx/dist/cli.mjs scripts/<suite>` :
524 vertes, 1 rouge, `test-une-seule-capitale`, un défaut de mon lot A
(`src/lib/reprise-du-registre.ts`, commit `84e4547`), que l'autre session a
corrigé sur `main`.

Après la fusion (`032f3fc`), les mêmes 525 : **525 vertes**. La suite
navigateur `npm run test:e2e -- --seulement "retours-reglages,test-reglages-e2e"` :
14 cas sur 14, et la suite des réglages verte. Joués sans la base, 24 suites
rougissaient faute de variables d'environnement, et sont vertes avec. Les 275
autres suites de base (qui écrivent en base) et la batterie navigateur entière
ne sont pas jouées : elles attendent ton oui.

### La fusion avec `main`

Pendant ce lot, l'autre session a livré sur `main` le lot des conditions
(`93c2a1b`, `docs/lot-conditions-version-7.md`). Il corrigeait les mêmes
défauts que mon commit `1be19d2`, sous une autre forme. Elle me l'a signalé,
et c'est elle qui l'a vu, pas ma revue. Garder les deux formes aurait été un
doublon : une seule reste de chaque.

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `texteDeLaPage`, qui vivait dans mon générateur et dans `scripts/_texte-page-legale.ts` (`main`) : reste le fichier de `main`, avec ma lecture, qui commence au premier article des deux pages (`a1` ou `art1`) | `git grep -n "export function texteDeLaPage" -- scripts src` : 1 | `git grep -ln texteDeLaPage -- scripts src` : le générateur, le contrôle, le fichier lui-même | `npx tsx scripts/generer-version-legale.ts conditions-utilisation` : 19 articles, et 12 pour `confidentialite` ; `npx tsx scripts/test-scripts-entree-non-importes.ts` vert |
| la comparaison de la page à sa dernière version, deux fois : reste la mienne, pour les deux pages, numéro et date | `git grep -n "function versionsAnnoncees" -- scripts` : 0 | `grep -n "ecartsALaVersion" scripts/test-pages-legales-uniques.ts` : le contrôle seul | `npx tsx scripts/test-pages-legales-uniques.ts` vert ; ses épreuves « une autre version », « une autre date » rougissent |
| deux `function liensMorts` dans le même contrôle : reste la mienne, qui suit aussi les scripts et les ancres | `git grep -c "function liensMorts" -- scripts/test-pages-legales-uniques.ts` : 1 | `grep -n "liensMorts(" scripts/test-pages-legales-uniques.ts` : ses épreuves et les deux pages | `npx tsx scripts/test-pages-legales-uniques.ts` vert |
| l'épreuve qu'une retouche de la tête ou du pied ne change pas le texte, reprise de `main` | `grep -n "Retouche" scripts/test-pages-legales-uniques.ts` : la seule | `grep -n "texteDeLaPage(page" scripts/test-pages-legales-uniques.ts` : ses trois assertions | `npx tsx scripts/test-pages-legales-uniques.ts` vert |
| la lecture de `public/` par `test-nom-cause`, deux fois : reste ma liste, avec la garde de `main` contre une lecture vide | `grep -n "readdirSync(PUBLIC)" scripts/test-nom-cause.ts` : 1 | `grep -n "LUS" scripts/test-nom-cause.ts` : la boucle du contrôle | `npx tsx scripts/test-nom-cause.ts` : 331 263 lignes lues, vert |
| la date de la version 7 : reste « en vigueur le 15 janvier 2027 », la date que porte `versions.ts`, au lieu de « brouillon du 15 décembre 2026 » | `grep -n "brouillon du" appli/*.html public/*.html` : 0 | `grep -n 'enVigueurLe: "2027-01-15"' src/server/documents-legaux/versions.ts` : ligne 1956 | `npx tsx scripts/test-pages-legales-uniques.ts` vert ; `npm run test:e2e -- --seulement "retours-reglages,test-reglages-e2e"` : 14 cas sur 14 |

## La revue indépendante

Deux revues (`revue-des-oublis`) : la première sur le diff avant le document, la
seconde sur l'état final. Chaque trouvaille a été relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le sommaire : `public/confidentialite.html:141-152` lu, ancres `#a1` à `#a12` | une ancre ajoute une entrée d'historique : « Retour » remonte en haut de la même page | vrai. Corrigé à la racine, une ancre remplace l'entrée (`public/retour.js:36`) ; cas ajouté (`test-retours-reglages-e2e.ts:174`), rouge sans le correctif, vert avec |
| un doublon : `git grep -n "history.back\|PARAM_PROVENANCE\|onPeutReculerVers" -- src public` | `history.back()`, que `retour-au-planning.ts` et `journal-de-navigation.ts` écartent ; Ctrl-clic non respecté | en partie : le journal ne peut pas servir une page fixe sans le recopier (écrit en tête de `public/retour.js`) ; les trois objections de `src/lib/journal-de-navigation.ts:35-45` relues une à une, aucune ne porte ici. Ctrl-clic corrigé (`retour.js:30`) et joué (`test-retours-reglages-e2e.ts:187`) |
| la publication : `grep -n 'retour.js' .github/workflows/pages.yml` | `retour.js` absent de la liste des fichiers vérifiés en ligne | vrai. Ajouté (`pages.yml:292`) |
| le même défaut ailleurs : `git grep -n 'mentions-legales-cause' -- appli` | `vente/mentions-legales-cause.html` a un « Retour » à cible fixe | accepté d'abord, avec `vente/mentions-legales.html` ; retiré après la seconde revue (sa trouvaille 1) : leur libellé nomme sa destination (`appli/vente/mentions-legales.html:98`), le même critère qui laisse `arrosage-tarifs.html` |
| les appelants : `git grep -n 'conditions-utilisation\.html\|confidentialite\.html' -- src appli` | la porte, `essais.html` et la porte publiée changent aussi, aucun n'est joué | vrai. Joués : la porte (`test-retours-reglages-e2e.ts:68`), `essais.html` (2 chemins en statique), `appli/tests/essai-porte-plein-air.mjs` vert. Les autres rôles : le jeu de démo n'a qu'un compte (`src/server/db/seed.ts:342`) ; le bloc n'est sous aucune condition de rôle (`src/app/reglages/page.tsx:162`) |
| l'écran : `ls /tmp/atlas-vu` | aucune capture de `/reglages` | vrai pour la commande du dépôt : regardé d'abord par Playwright, puis par `npm run voir` (trois écrans, sortie 0, trouvaille 6 de la seconde revue) |
| le document : `node scripts/verifier-memoire.mjs` | le document de retour est absent | c'est celui-ci ; `manquesDuDocument` le relit (`scripts/_document-de-retour.mjs`) |
| la mémoire : `git grep -n 'aucun écran ne mène' -- docs` | le point ouvert du lot précédent est devenu faux | vrai. Barré dans `docs/lot-confidentialite-destinataires.md:233`, page régénérée par `node scripts/md-en-page.mjs` |
| le contrôle neuf : `grep -n "sait échouer" scripts/test-pages-legales-uniques.ts` | la présence de `retour.js` n'a pas d'épreuve « sait échouer » | vrai. `manquesDuRetour` a quatre épreuves (`scripts/test-pages-legales-uniques.ts:139`) |
| ce qu'elle n'a pas pu vérifier : `src/app/layout.tsx:37`, `scripts/_questions-mode-emploi.ts:453` | la barre d'état de l'iPhone ; une fiche qui volerait des questions ; les chiffres annoncés | barre d'état : voir la seconde revue, trouvaille 3. Fiche : `npx tsx scripts/test-mode-emploi.ts` 39 sur 39, chaque question de zone retrouve sa fiche. Chiffres : rejoués, ci-dessus |

### La seconde revue

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le site de vente : `scripts/assembler-site.mjs:27-99` lu | la page de cause.fr charge `../retour.js`, que l'assembleur ne copie pas : le site ne s'assemble plus | vrai, joué : `npx tsx scripts/test-assembler-site.ts` rendait « mentions-legales-cause.html renvoie vers ../retour.js, absent du site ». Script retiré des deux pages de vente (voir « fait autrement ») ; le test est vert |
| la porte d'entrée : `grep -n 'page.goto' scripts/test-retours-reglages-e2e.ts` | chaque cas entre dans Réglages par l'adresse, jamais par l'onglet de la barre du bas | vrai. Cas ajouté (`test-retours-reglages-e2e.ts:150`), qui part de l'accueil et touche l'onglet de `AtlasBottomNav.tsx` ; vert, et rouge sans le script |
| un doublon : `sed -n 150,175p src/app/globals.css` | les pages écrivaient leur propre marge du haut (30 px plus l'heure), l'appli a la sienne, mesurée, à 32 points | vrai. La règle de l'appli recopiée telle quelle, et `scripts/test-haut-sous-le-flou.ts:104` compare les pages à `globals.css`, avec son épreuve « sait échouer » |
| la liste engendrée : `grep -in "relire" docs/assistant-questions-reponses.md` | deux questions ajoutées, la liste non refaite | vrai. Refaite par `npx tsx scripts/engendrer-questions-reponses.ts` ; la réponse ne disait pas où (le geste nommait Réglages, l'endroit était donc omis) : le geste dit maintenant « En bas de Réglages » (`src/lib/fiches-mode-emploi/reglages.ts:108`) |
| les inventaires : chaque commande de « Les inventaires » rejouée, dont `git diff --name-only 1be19d2` | 18 fichiers pour 20, « 156 restants » pour 144, « 2 appels » ambigu, deux commandes de suites incomplètes | vrai. Recomptés sur l'état final : `git diff --name-only 1be19d2` rend 21, `git grep -nE '^\s*history\.back\(\);'` rend 3 appels ; chiffres corrigés dans la table |
| les écrans : `grep -n 'npm run voir'` dans ce document | aucun écran dit regardé avec sa commande | vrai. Joué : `npm run voir -- /reglages --large` et les deux pages, sortie 0 |
| les copies : `sed -n 8479,8486p TODO.md` | `retour.js` existe en deux exemplaires, que ni `TODO.md` ni l'en-tête du contrôle ne nomment ; son commentaire disait « un seul fichier » | vrai. Les trois corrigés (`TODO.md:8479`, `scripts/test-pages-legales-uniques.ts:14`, `public/retour.js`, en tête) |
| l'ordre des fiches : `src/lib/mode-emploi.ts:375-377` | la fiche était rangée avec l'arrivée, la visite de Réglages la récitait avant « Se déconnecter » | vrai. Déplacée entre « Se déconnecter » et « Version », l'ordre de l'écran : `grep -n 'id: "reglages-' src/lib/fiches-mode-emploi/reglages.ts` rend `reglages-se-deconnecter` (95), `reglages-pages-legales` (108), `reglages-version` (120) |
| ce qu'elle n'a pas pu vérifier : `layout.tsx:37`, `test-assembler-site.ts`, la publication | l'iPhone installé ; l'assembleur ; le retour par l'onglet ; la publication | assembleur et onglet : joués, ci-dessus. iPhone : pas vérifiable ICI. Publication : pas vérifié, elle tourne sur `main` |

## La mesure

- trouvé par la revue : 17 (9 à la première, 8 à la seconde)
- trouvé par le patron après livraison : 0
- trouvé par l'autre session : 1 (le doublon avec le lot des conditions, réuni à la fusion)

## Ce qui reste ouvert

| Point | Qui |
|---|---|
| le haut des deux pages dans l'appli installée sur ton iPhone : « Retour » doit être net, sous l'horloge | toi, en ouvrant Réglages puis une des deux pages |
| la commande unique des suites de base et du lint, et la règle de la jouer avant « fini » | toi : c'est un changement de `CLAUDE.md` |
| la batterie, puis `main` | ton oui |
