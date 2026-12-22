# La vérification du site des planches reprend une page momentanément indisponible (21 décembre 2026)

## Le verdict

**Corrigé, éprouvé, sur `main` le 22 décembre 2026 (`675311206`)**, réuni avec
le scan automatique, par la batterie unique des sessions, verte. Chez GitHub, la
publication suivante est verte de bout en bout, et la batterie en ligne, sautée
depuis le 19 décembre, rejoue : 264 sur 264.

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| L'étape « Vérifier que chaque écran est servi » ne tombe plus sur un 503 passager | corrigé, éprouvé | `.github/workflows/pages.yml:303` (`curl --retry 3 --retry-delay 3`) ; `scripts/test-pages-servies-reprise.ts`, rouge avant la correction |
| Une connexion qui tombe nomme la page (trouvé par la revue) | corrigé, éprouvé | `pages.yml:303` (`\|\| true`) : `set -e` arrêtait l'étape avant le nom ; cas 6 de la suite, rouge sans |
| `fiche-maladie.css` et `fiche-maladie.js` vérifiés en ligne (trouvé par la revue : `TODO.md` les rattachait à ce lot) | fait, éprouvé | `pages.yml:288` ; le premier cas de la suite exige que tout ce que l'étape demande existe dans `appli/` |
| Une page absente (404) reste rouge, du premier coup | tenu, éprouvé | curl ne reprend que délai, 408, 429, 500, 502, 503, 504 ; le cas 404 de la suite compte une seule demande |
| Une page en panne durable reste rouge, et nommée | tenu, éprouvé | le cas « toujours 503 » de la suite |
| La racine (« Vérifier que la racine mène à l'appli ») | même reprise, éprouvée | `pages.yml:316` ; rouge quand la reprise lui est retirée |
| Ta règle : corriger tout ce qui touche le lot sans te demander, puis la batterie, puis `main` | écrite | `CLAUDE.md` §5, à côté de celle du 19 décembre, et dans la mémoire de Claude Code |
| La batterie en ligne qui suit l'étape, de nouveau atteinte (trouvé par la revue) | corrigée, éprouvée, et jouée contre le vrai site : le navigateur passe par un relais local qui redemande chaque fichier du site en panne passagère (408, 429, 500, 502, 503, 504, connexion coupée), trois fois, une seconde entre deux, à l'ouverture comme en plein test ; un 404 et une panne durable passent tels quels. Contre un faux site où chacun des 147 fichiers répond 503 à sa première demande : 264 sur 264 ; la batterie de `main` y tombe dès sa première page | `appli/tests/relais-qui-reprend.js` ; `appli/tests/e2e.js:60` ; cas 7 et 8 de la suite, rouges sans la reprise et sans la réécriture des redirections |

## La demande

Ma question du 21 décembre 2026 : *« La vérification en ligne de `pages.yml`
(une page au hasard qui répond 503) : « oui » ou « non » à la correction ? »*,
puis, à sa question *« mon oui ou non sur quoi ? »*, l'explication : redemander
chaque page jusqu'à trois fois avant de la dire cassée, une page vraiment
absente restant rouge. Sa réponse :

> 2 ok pas de batterie

Puis, à ma réponse « oui » à sa question *« t'es en train de me dire qu'il y
a un problème que t'as pas réglé ? »* (la batterie en ligne) et à ma
proposition : *« Le test redemande lui-même une page qui revient en erreur,
sans toucher au reste. Elle couvrirait les pages, mais pas une image ou un
script manquant à l'intérieur d'une page »* :

> Oui tente la

Puis, quand je lui ai dit ce qui restait sans reprise et demandé s'il en
voulait un lot :

> Est-ce que tu peux à chaque fois corriger tous les problèmes sans revenir me voir et me demander ça tu veux que je corrige, ça tu veux que je corrige? En fait, corrige tous les problèmes qui sont liés à ce lot pour qu'ensuite on puisse le pousser sur main et jouer la batterie. Que si on va pas jouer la batterie, pousser sur main, ensuite on recorrige les problèmes liés à ce lot. Hop, ensuite on joue la batterie, on pousse sur main. Ah, il y a encore un problème et on recommence. Non, on fait tous les problèmes qui sont liés à ce lot. Ensuite, on joue la batterie et on pousse tout sur main.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only $(git merge-base HEAD origin/main) HEAD \| wc -l` | 14 : `pages.yml`, la suite, `appli/tests/e2e.js`, `appli/tests/relais-qui-reprend.js` et le README des tests, `scripts/comparer-modeles.mjs` et `scripts/relever-palette.mjs`, `CLAUDE.md`, ce document et sa page, `CHANGELOG.md`, `TODO.md`, `docs/lot-scan-automatique.md` et sa page |
| rouges de la batterie en ligne sur `main` | pour chaque publication rouge de `pages.yml` (`gh api ".../workflows/pages.yml/runs?branch=main&per_page=100&page=N"`, trois pages), l'étape tombée (`gh api .../runs/<id>/jobs`) | 46 publications rouges : 17 sur cette étape, 16 au déploiement, 7 sur la batterie en ligne, 6 sur les tests d'avant ; des 7, deux ont la forme d'un 503 (6 décembre, 21 novembre) |
| lignes qui nomment `curl` dans `pages.yml` | `grep -n "curl" .github/workflows/pages.yml \| wc -l` | 6 : deux vers le serveur local des tests (`:66`, `:69`), l'attente du site (`:220`, déjà 40 essais), le commentaire neuf (`:297`), chaque page (`:303`) et la racine (`:316`), les deux reprises |
| appels de `curl` des autres flux | `grep -n "curl" .github/workflows/*.yml \| grep -v pages.yml` | 2 : `ci.yml:273` (serveur local, dans une boucle d'attente), `deployer-site.yml:114` (30 essais) |
| demandes de la batterie au site, pendant et après l'ouverture des pages | la batterie jouée contre `appli/` servi en local, avec un compteur posé sur la reprise à l'ouverture (copie jetable dans le bloc-notes de la session, `page.on('response')`) | 565 : 299 pendant une ouverture, 266 après (95 images, 68 films, 78 scripts, 15 polices, 6 pages ouvertes par un clic, 2 `fetch`, 2 feuilles de style) : la reprise à l'ouverture en laissait près de la moitié |
| demandes qui passent par le relais | la dernière ligne de `node tests/e2e.js` (« relais : N demandes au site ») | 547 en local, 544 contre le vrai site : toutes, `B` étant l'adresse du relais |
| adresses du site dans la batterie | `grep -c '\${B}' appli/tests/e2e.js` | 26, toutes sur le relais |
| tests de la batterie qui posent leur propre route | `grep -n "route((url)" appli/tests/e2e.js` | 2 : `:708`, `:740` ; ils visent un chemin, que le relais garde tel quel |
| batteries des flux de GitHub | `grep -n "npm run test\\|node tests/" .github/workflows/*.yml` | 2 : `ci.yml:239`, la batterie de l'appli Next, à la racine du dépôt et contre son propre serveur ; `pages.yml:328`, celle d'`appli/` contre le site en ligne, la seule tournée vers GitHub Pages ; les sept autres tests d'`appli/` (`pages.yml:86`) ne se jouent que contre le serveur local du premier job |
| ce qui interroge GitHub Pages en dehors de curl | `git grep -n "github\\.io" -- scripts .github appli/tests` | 2 scripts : `scripts/comparer-modeles.mjs` (un `fetch` par modèle) et `scripts/relever-palette.mjs` (un navigateur sur quatre pages), joués par `.github/workflows/relever-palette.yml` ; trouvés par la seconde revue, repris par la même règle |
| l'épreuve dure : chaque fichier du site en 503 à sa première demande | un faux site jetable (bloc-notes de la session) qui sert `appli/`, plages comprises, et rend 503 sans corps à la première demande de chaque chemin ; la batterie à travers le relais, puis celle de `main` sans relais | 147 fichiers en panne, 146 reprises : 264 sur 264 ; sans relais, la batterie de `main` tombe à sa première page (`ERR_HTTP_RESPONSE_CODE_FAILURE` sur `app.html`) |
| pages liées depuis `essais.html`, que l'étape demande | `grep -o 'href="[^"#:]*\.\(html\|js\)"' appli/essais.html \| sed 's/href="//; s/"$//' \| sort -u \| wc -l` ; la boucle : `sed -n '/for f in index.html/,/LIES; do/p' .github/workflows/pages.yml` | 511 liées, plus 14 nommées dans la boucle (12 avant ce lot), dont 3 aussi liées |
| publications de `main` tombées sur cette étape depuis le 19 décembre | `gh api "repos/florianmarrins0978-svg/Atlas-app/actions/workflows/pages.yml/runs?branch=main&per_page=12" --jq '.workflow_runs[] \| "\(.head_sha[0:8]) \(.conclusion)"'` | 6 rouges (`607df237`, `08418bba`, `822828d7`, `4f0c947d`, `56a2ddff`, `93e002aa`), 3 vertes entre elles, 2 annulées |
| la page tombée, lue dans le journal | `gh api repos/florianmarrins0978-svg/Atlas-app/actions/jobs/<job>/logs \| grep "Écran manquant"` | 6 : `ecran-anthracnose-platane.png` (`93e002aa`), `arrosage-a-trancher.html` (`56a2ddff`), chaque fois 503, 7 à 30 pages après le début de la boucle ; les quatre précédentes relevées le 20 décembre (`allure-de-mes-devis.html`, `devis-fournisseur-pour-vous-seul.html`, `accueil-codes-couleur.html`, `le-bouton-moins-lourd.html`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `--retry 3 --retry-delay 3` sur chaque page (`pages.yml:303`) | `grep -n "curl" .github/workflows/*.yml` : la racine (`:316`) avait le même essai unique, reprise aussi ; les autres appels sont déjà dans une boucle d'attente. Et la batterie en ligne (`grep -c "\.goto(" appli/tests/e2e.js` : 26, sans reprise), trouvée par la revue : le relais (ligne suivante) | `grep -n "name: Vérifier que chaque écran est servi" .github/workflows/pages.yml` : 1, l'étape seule ; la batterie en ligne attend sa réussite (l'ordre des étapes) | `npx tsx scripts/test-pages-servies-reprise.ts` : 8 sur 8 ; rouge sur le 503 passager avant la correction. Chez GitHub : **pas vérifié** (après la poussée sur `main`) |
| `\|\| true` après le `curl` de chaque page : une connexion coupée rend « 000 » et la page est nommée | `grep -n 'true)' .github/workflows/*.yml` : `deployer-site.yml:114` fait déjà de même, et la ligne de ce lot | `grep -n 'code=\$(curl' .github/workflows/pages.yml` : 1, l'étape seule | cas 6 de la suite ; rouge sans `\|\| true` (fichier rendu, `cmp`) |
| `fiche-maladie.css` et `fiche-maladie.js` dans la liste de l'étape | `grep -rl "fiche-maladie" appli/*.html \| wc -l` : 4 fiches qui les chargent, toutes liées par `essais.html` ; les deux fichiers communs, eux, ne le sont pas (`grep -c fiche-maladie appli/essais.html` : 0) | `grep -n "fiche-maladie" .github/workflows/pages.yml` : la liste de l'étape et son commentaire | premier cas de la suite : les deux fichiers sont dans `appli/` |
| La même reprise sur la racine (`pages.yml:316`) | `grep -n "curl" .github/workflows/pages.yml` : la seule autre adresse publique demandée une fois, l'attente du site (`:220`) bouclant déjà 40 fois | `grep -n "racine=" .github/workflows/pages.yml` : 1, l'étape « Vérifier que la racine mène à l'appli » | la suite, cas 5 ; rouge quand la reprise est retirée (fichier rendu, `cmp`) |
| `B`, l'adresse que la batterie ouvre, devient celle du relais (`e2e.js:60`), devant `BASE_URL` | `grep -rn "chromium.launch\\|lancerNavigateur" appli/tests` : les sept autres tests de l'appli ne voient que le serveur local, sans 503 | les 26 adresses `${B}` ; le premier job de `pages.yml` joue aussi `e2e.js`, contre `python3 -m http.server` : il passe aussi par le relais. Ce qui change pour la page : `http://127.0.0.1:<port>/Atlas-app` au lieu de `https://…github.io/Atlas-app`, le même chemin ; 127.0.0.1 reste un contexte sûr (presse-papiers, partage, service) | `node tests/e2e.js` à travers le relais : 264 sur 264 contre `appli/` servi en local (264 sur 264 sur `main`), et 264 sur 264 contre le vrai site, 544 demandes, 0 reprise ce jour-là |
| Le relais redemande (par `demanderEnReprenant`), réécrit les redirections, transmet les en-têtes sauf ceux de la connexion, et rend le corps décodé par `fetch` sans son encodage ni sa longueur d'origine | `curl --retry` dans `pages.yml` (les mêmes codes, les mêmes trois reprises ; une seconde d'écart au lieu de trois, un test attendant la réponse) ; aucun autre relais dans `appli/tests` (`grep -rln "createServer" appli/tests` : 1, lui) | `grep -rn "relais-qui-reprend" appli scripts .github` : `e2e.js:13`, la suite, `comparer-modeles.mjs`, `relever-palette.mjs` | cas 7 : 503 et connexion coupée sur `nav.js` à l'ouverture, 503 sur la page avec et sans corps, `nav.js` en 503 en plein test, panne durable (4 demandes), 404 (1 demande), le tout servi compressé comme GitHub ; cas 8 : la redirection d'un dossier reste sur le relais ; rouge sans le retrait de l'encodage (cas 7 et 8), sans les reprises (cas 7 et 9), sans la réécriture (cas 8) |
| `scripts/comparer-modeles.mjs` et `scripts/relever-palette.mjs` passent par la même reprise (trouvés par la seconde revue) | `git grep -n "github\\.io" -- scripts .github appli/tests` : ces deux-là, plus les adresses écrites en commentaire | `.github/workflows/relever-palette.yml:63` et `:71`, à la main et à chaque poussée de ces fichiers | cas 9 de `npx tsx scripts/test-pages-servies-reprise.ts` (la reprise d'un `fetch`, et la connexion toujours coupée qui lève) ; joués ici contre le vrai site : `comparer-modeles.mjs` lit ses six modèles (code 0), `relever-palette.mjs` ses quatre pages par le relais (code 0, une copie jetable qui lui donne le navigateur de ce poste) |
| Le faux site de la suite renvoie un dossier sans barre finale vers lui-même, comme GitHub Pages | `grep -rln "writeHead(301" scripts/test-*.ts` : 1, cette suite ; aucun autre faux site ne redirige | les cas 1 à 6 (l'étape suit les redirections, `curl -sL`) | `npx tsx scripts/test-pages-servies-reprise.ts` : 8 sur 8 |
| La suite neuve lit `pages.yml` par le nom de ses étapes, et déclare `bash` et `curl` | `grep -rln "Vérifier que chaque écran est servi" scripts` : 1, la suite | `scripts/run-all-tests.ts`, qui découvre tout `test-*.ts` ; `test-outil-requis.ts`, qui exige qu'un outil déclaré soit appelé (trouvé par la revue : il rougissait) | jouée seule, 8 sur 8 ; `npx tsx scripts/test-outil-requis.ts` : vert ; sur un poste sans `bash` ni `curl`, elle se dit « non mesurable », jamais verte |
| `pages.yml` relu par d'autres contrôles | `grep -rln "pages.yml" scripts/test-*.ts \| wc -l` : 5, dont trois qui le citent en commentaire (`test-aucun-tiret`, `test-pages-legales-uniques`, `test-recherche-adresse`) | `grep -rn "\.github/workflows/pages.yml" scripts/test-*.ts \| wc -l` : 4 lignes dans 3 fichiers, `test-pas-de-code-mort.ts:44` (il y cherche les scripts appelés), la suite neuve (deux lignes), un commentaire de `test-pages-legales-uniques.ts:10` | `npx tsx scripts/test-pas-de-code-mort.ts` : vert |

## Ce que la correction a supprimé

Sur `main`, rien, et c'est voulu : l'étape n'avait pas de pansement à
retirer, elle manquait d'une reprise que le protocole prévoit (un 503 dit
« réessayez », RFC 9110 §15.6.4). Aucune liste d'exceptions ni de pages
tolérées n'a été ajoutée.

Dans le lot, avant `main` : la reprise à l'ouverture
(`appli/tests/reprendre-les-pannes.js`), son câblage dans `e2e.js`, et la
ligne `eslint-disable` qui la chargeait dans la suite, remplacés par le
relais ; les exports `PASSAGERES` et `REPRISES`, sans emploi, et la branche
qui lisait un corps de demande, sans appelant (la seconde revue) ; le README
des tests disait encore « PASS: 52 » (264 aujourd'hui), devenu « PASS: N ».

## Ce qui a été fait autrement, et pourquoi

- **Trois reprises de trois secondes**, la proposition qu'il a acceptée. Le
  503 relevé répondait 200 juste après ; au pire, une page en panne durable
  coûte neuf secondes de plus avant le rouge.
- **La racine reprise aussi** : la même question à la même adresse, l'étape
  suivante de la même vérification.
- **La batterie en ligne : deux reprises essayées et retirées, puis le
  relais.** La première, une route Playwright qui redemande chaque requête
  du site, posée sur chaque contexte. Jouée en local contre `appli/` servi par
  `python3 -m http.server` (le premier job de `pages.yml`) : 263 sur 264, le
  film « la fiche monte moins de 0,3 s après l'appui » rouge (son contexte
  ne posait aucune route) ; la même batterie sur `main` : 264 sur 264. Cause
  probable : une route coupe le cache HTTP du navigateur et lit chaque
  réponse en entier dans Node. Retirée.
  La deuxième, sur ton « oui tente la » : rouvrir une page qui revient en
  panne passagère pendant son ouverture. 264 sur 264, mais comptée : elle ne
  voyait que 299 des 565 demandes ; les images, les films et les scripts
  demandés en plein test restaient sans reprise, et c'était la forme du rouge
  du 21 novembre. Retirée, sur ta règle : « corrige tous les problèmes qui
  sont liés à ce lot ».
  Le relais : un petit serveur local par lequel passe le navigateur, qui
  redemande comme curl. Il ne touche pas au cache (les en-têtes passent) ni
  aux temps (le corps passe au fil de l'eau), et voit chaque demande.
- **Une seconde entre deux reprises, au lieu des trois de curl** : un test
  attend la réponse, et dans les journaux le 503 de GitHub a toujours répondu
  200 dès la demande suivante. L'épreuve dure le confirme : 146 fichiers
  retardés chacun d'une seconde, et la batterie passe entière.
- **La reprise mise en commun** (`demanderEnReprenant`), plutôt que recopiée
  dans `scripts/comparer-modeles.mjs` : le relais et ce script appellent la
  même fonction.
- **La redirection d'un dossier** (`/vente` vers `/vente/`) : GitHub Pages
  répond par une adresse entière, qui menait le navigateur hors du relais ;
  le relais la réécrit vers lui. Le faux site de la suite fait de même pour
  l'éprouver.
- **Le corps compressé** : `fetch` décode ce que GitHub envoie en gzip ; le
  relais rend le corps décodé sans `content-encoding` ni `content-length`,
  qui ne le décrivent plus.

## La revue indépendante

Jouée une fois (le skill `revue-des-oublis`, sur le dossier du lot), le lot
commité, la demande et les inventaires écrits. Sept trouvailles, relues dans
le code : six corrigées (la quatrième après deux tentatives retirées), une
écartée avec sa raison.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les suites qui lisent tout `scripts/` (`git grep -ln 'readdirSync(' -- 'scripts/test-*.ts'`) | 1. `test-outil-requis.ts:134-150` rougit : « curl » déclaré, jamais nommé ailleurs dans la suite | vrai (`npx tsx scripts/test-outil-requis.ts` : 1 échec) : la suite vérifie désormais que l'étape appelle `curl`, la raison même de l'exiger ; vert |
| `git grep -n -i 'réessai\|sans reprise\|503\|Re-run failed'` sur les `.md` | 2. `TODO.md` (le tableau du scan, « Vu en livrant », la section du 22 septembre) et `docs/lot-scan-automatique.md:207` restent ouverts | vrai, lu à `TODO.md:44`, `:3470-3485`, `:8087-8108` et `docs/lot-scan-automatique.md:207` : les quatre entrées barrées avec leur date, la consigne « Re-run failed jobs » limitée à la batterie en ligne ; pages refaites |
| `sed -n '8184,8197p' TODO.md` | 3. `fiche-maladie.css` et `fiche-maladie.js`, rattachés par `TODO.md` à « un contrôle de niveau 2 » sur `pages.yml`, non faits | vrai : ajoutés à la liste (`pages.yml:288`) ; ce sont les fichiers communs de quatre fiches, liés d'aucun `href` d'`essais.html`. Fait dans ce lot parce que la mémoire l'y attachait ; le premier cas de la suite les exige |
| `grep -c '\.goto(' appli/tests/e2e.js` | 4. la batterie en ligne ouvre 26 pages sans reprise : le même défaut, l'étape suivante | vrai, et appuyé par le journal : deux de ses sept rouges ont la forme d'un 503. Une route essayée, puis retirée (263 sur 264) ; une page rouverte à l'ouverture, retirée (299 demandes sur 565 couvertes) ; puis le relais (`appli/tests/relais-qui-reprend.js`) : 264 sur 264 en local et contre le vrai site, cas 7 et 8 de la suite |
| six commandes du document rejouées, dont `grep -n "curl" .github/workflows/pages.yml \| wc -l` | 5. trois nombres du document ne sont pas ceux de leur commande | vrai, rejoué : `grep -n "curl" .github/workflows/pages.yml \| wc -l` rend 6, `grep -rn "\.github/workflows/pages.yml" scripts/test-*.ts \| wc -l` rend 4, `grep -rln "pages.yml" scripts/test-*.ts \| wc -l` rend 5 ; corrigés |
| `sed -n '233,236p;295,297p' .github/workflows/pages.yml` | 6. une connexion coupée arrête l'étape par `set -e`, sans nommer la page | vrai : `\|\| true`, comme `deployer-site.yml:114` ; cas 6 de la suite, rouge sans |
| ce qu'elle n'a pas pu vérifier | les deux inventaires tirés de `gh api` (non permis en revue), les résultats de la suite, la liste des codes que curl reprend, la batterie en ligne chez GitHub, la page du document | rejoués par la session : la suite (6 sur 6, et ses deux rouges), `test-outil-requis` ; les codes de curl : relus dans `curl --manual` (curl 8.5.0, celui de ce poste), « a timeout, an FTP 4xx response code or an HTTP 408, 429, 500, 502, 503 or 504 response code » ; la batterie en ligne chez GitHub : **pas vérifiée** ; la page refaite par `md-en-page.mjs` |
| `git grep -ln 'createServer' -- scripts` | 7. le serveur local de la suite est une troisième copie de celui de `test-scene-3d-au-repos.ts` et `rendre-nourrice-eclatee.mts` | écarté : la suite compte les demandes et injecte des pannes, ce que les deux autres ne font pas, et elle ne sert aucune page à un navigateur ; la raison est écrite au-dessus de `fauxSite` |

**La seconde revue**, sur le même dossier, une fois le relais commité, ta
règle écrite et le document à jour. Onze trouvailles, relues dans le code :
toutes corrigées, sur ta règle (« corrige tous les problèmes qui sont liés à
ce lot »).

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les diffs de `TODO.md` | 1. sous les titres barrés, le corps disait encore « Il faut les nommer », « Ce n'est pas fait », « réessayer deux fois, avec une seconde », et une remise git qui n'existe pas | vrai (`git stash list` : 0) : les deux corps réécrits, l'ancien texte barré avec sa raison |
| `git grep -n "github\.io" -- .github scripts appli/tests` | 2. `scripts/comparer-modeles.mjs` et `scripts/relever-palette.mjs` demandent GitHub Pages une seule fois, et lisent un 503 comme « absent » | vrai : la reprise sort du relais en une fonction, `demanderEnReprenant`, que le relais et `comparer-modeles.mjs` emploient ; `relever-palette.mjs` ouvre un relais par site ; cas 9 ; les deux joués contre le vrai site, code 0 |
| `git grep -n "PASSAGERES\|REPRISES\b"` | 3. `PASSAGERES` et `REPRISES` exportés sans emploi | vrai : retirés des exports (`relais-qui-reprend.js:132`) |
| `grep -n "gzip\|zlib" scripts/test-pages-servies-reprise.ts` | 4. le corps compressé, le seul chemin que prend GitHub, n'était joué par aucune suite | vrai : le faux site sert compressé quand on le lui demande, comme GitHub ; sans le retrait de l'encodage, les cas 7 et 8 rougissent (fichier rendu, `cmp`) |
| `grep -n "npm run test\\|node tests/" .github/workflows/*.yml` | 5. « 1 » quand elle rend 2 lignes (`ci.yml:239`) | vrai, rejoué : 2 lignes, `ci.yml:239` et `pages.yml:328` ; la ligne d'inventaire dit les deux, et pourquoi seule `pages.yml:328` vise GitHub Pages |
| `grep -o 'href="[^"#:]*\.\(html\|js\)"' appli/essais.html \| sed 's/href="//; s/"$//' \| sort -u \| wc -l` | 6. 511 et non 510 ; la boucle nomme 14 fichiers, dont 3 aussi liés | vrai, rejoué : 511 ; la boucle relue par `sed -n '/for f in index.html/,/LIES; do/p' .github/workflows/pages.yml`, 14 noms ; corrigé |
| `grep -o 'href="fiche-[a-z-]*\.html"' appli/essais.html` | 7. les quatre fiches sont liées par `essais.html` ; ce sont les deux fichiers communs qui ne le sont pas | vrai, rejoué : les quatre fiches sortent de la commande, et `grep -c fiche-maladie appli/essais.html` rend 0 ; la phrase corrigée |
| `grep -rn "huit cents"` | 8. « une demande sur huit cents » sans commande | vrai : remplacé par le fait relevé, six publications sur neuf tombées sur un 503, que l'inventaire tire de `gh api` |
| `sed -n 11p CHANGELOG.md \| grep -c CLAUDE` | 9. l'entrée du `CHANGELOG.md` ne disait pas la règle écrite dans `CLAUDE.md` §5 | vrai, la commande rendait 0 : la règle dite à la fin de l'entrée (`CHANGELOG.md:11`), la commande rend 1 |
| `git grep -lE "method: *['\"](POST\|PUT\|DELETE\|PATCH)" -- appli` | 10. la branche des demandes avec un corps n'a aucun appelant | vrai, la commande ne rend rien : `lireLeCorps` et la branche retirés ; le site est statique, le relais transmet la méthode seule (`relais-qui-reprend.js`, en-tête d'`ouvrirLeRelais`) |
| `grep -n 'await cas("' scripts/test-pages-servies-reprise.ts` contre l'en-tête du fichier | 11. l'en-tête numérotait six cas, le document en citait huit | vrai : l'en-tête (`test-pages-servies-reprise.ts:27-47`) dit les neuf cas, dans l'ordre où la commande les rend |
| ce qu'elle n'a pas pu vérifier | `tsc` ; une reprise d'une seconde ou plus face aux attentes courtes de la batterie ; les chiffres tirés d'exécutions ; la page du document ; la batterie vue en `http://127.0.0.1` au lieu de HTTPS ; GitHub après la poussée | `npx tsc --noEmit` : 0 erreur. Les attentes courtes : l'épreuve dure, chaque fichier en 503 à sa première demande, 146 reprises, 264 sur 264. Les chiffres : rejoués par la session, commandes dans les inventaires. La page refaite par `md-en-page.mjs`. HTTPS : l'étape d'avant demande chaque page en HTTPS, et aucune ressource `http://` n'est dans `appli` ; la batterie, elle, ne l'éprouve plus. GitHub : **pas vérifié** avant la poussée |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsx scripts/test-pages-servies-reprise.ts`, avant la correction | 1 rouge : « un 503 passager fait rougir l'étape », `Écran manquant ou en erreur : nav.js` |
| la même, après les corrections de la revue | 6 sur 6 ; puis 8 sur 8 avec les cas du relais ; 9 sur 9 après la seconde revue |
| la même, sans `\|\| true` | 1 rouge, le cas 6 : « la page n'est pas nommée » ; fichier rendu (`cmp`) |
| la même, `REPRISES = 0` dans `relais-qui-reprend.js` | rouges, le cas 7 (« nav.js en 503 une fois : la barre a 0 liens au lieu de 5 ») et, après la seconde revue, le cas 9 (« nav.js en 503 une fois rend 503 ») ; fichier rendu (`cmp`) |
| la même, le relais sans le retrait de `content-encoding` et `content-length` | 2 rouges, les cas 7 et 8 (le corps compressé) ; fichier rendu (`cmp`) |
| la même, le relais sans la réécriture de `location` | 1 rouge, le cas 8 : « la redirection mène hors du relais : http://127.0.0.1:45591/vente/ » ; fichier rendu (`cmp`) |
| `npx tsx scripts/test-outil-requis.ts` | rouge avant, vert après |
| la batterie de l'appli publiée en local (`python3 -m http.server`, `node tests/e2e.js`), avec la route, puis sur `main` | 263 sur 264, puis 264 sur 264 : la route retirée |
| la même, avec la page rouverte à l'ouverture | 264 sur 264, deux fois ; 299 demandes couvertes sur 565 |
| la même, à travers le relais | 264 sur 264 ; « relais : 547 demandes au site, 0 reprises » |
| la batterie contre le vrai site (`BASE_URL=https://florianmarrins0978-svg.github.io/Atlas-app`), à travers le relais | 264 sur 264 ; « relais : 544 demandes au site, 0 reprises » |
| la batterie à travers le relais (une seconde d'écart) contre un faux site où chaque fichier répond 503, sans corps, à sa première demande | 264 sur 264 ; « relais : 518 demandes au site, 146 reprises » ; le faux site : 147 pannes (une prise par un `curl` de contrôle) |
| la batterie de `main`, sans relais, contre le même faux site | rouge dès la première page : `page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at …/app.html` |
| `scripts/comparer-modeles.mjs` contre le vrai site, `SITE=https://florianmarrins0978-svg.github.io/Arborea-` | code 0, six modèles lus, six écarts rapportés comme avant |
| `scripts/relever-palette.mjs` contre le vrai site, par une copie jetable qui lui donne le navigateur de ce poste | code 0, quatre pages relevées, leurs adresses d'origine dans le rapport |
| `test-pages-servies-reprise.ts`, la reprise retirée de la racine | 1 rouge, le cas 5 ; fichier rendu à l'identique (`cmp`) |
| gardes : `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `test-nom-cause`, `test-aucune-fleche`, `test-outil-requis`, `test-todo-sans-titre-menteur`, `test-scripts-entree-non-importes`, `garde-doublons.mjs`, `npx tsc --noEmit` | tous verts, rejoués avec le relais |
| `npm run verifier:avant-livraison` (niveau 3, qui couvre le niveau 2), réuni avec le scan | lancée le 21 décembre sur ton message, arrêtée à ta demande (« Stop la ») après les suites sans navigateur : aucun rouge de ce lot (les deux rouges vus sont du scan, corrigés : `docs/lot-scan-automatique-code.md`)  ; puis la batterie unique des sessions, rejouée verte après ses quatre rouges corrigés : 759 suites base sur 759, 266 suites navigateur sur 266 (`PROJECT_STATE.md`, en tête ; `docs/lot-reglement-retire-apres-l-arret.md`, « La batterie unique ») |
| chez GitHub, une fois sur `main` | publication `pages.yml` de `675311206` (exécution 50948376347) : verte, chaque étape ; « Vérifier que chaque écran est servi » passe, et « Batterie de tests contre le site en ligne », sautée depuis le 19 décembre, joue : `PASS: 264 FAIL: 0`, « relais : 548 demandes au site, 0 reprises » (journal du job) ; `relever-palette.yml` (exécution 50948375881), vert |

## La mesure

- trouvé par la revue : 18 (7 à la première, 11 à la seconde)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Quoi | Qui |
|---|---|
| ~~La batterie, puis `main`~~ | faites le 22 décembre : la batterie unique, verte ; sur `main` à `675311206` |
| ~~Voir la vérification et la batterie en ligne vertes chez GitHub à la publication suivante~~ | vu le 22 décembre : vertes, 264 sur 264 (« Les contrôles ») |
| Une reprise du relais dans un vrai journal, le jour où GitHub rend un 503 | personne : rien à faire. Cette publication n'en a pas eu (0 reprise) ; la reprise elle-même est éprouvée contre le faux site (cas 7 et 8 de `test-pages-servies-reprise`) |
