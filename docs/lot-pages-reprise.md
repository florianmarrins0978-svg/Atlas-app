# La vérification du site des planches reprend une page momentanément indisponible (21 décembre 2026)

## Le verdict

**Corrigé et éprouvé ici. Pas encore sur `main`** : le lot est de niveau 2
(`npm run niveau` : « l'outillage »), son contrôle `npm run verifier:avant-fusion`
joue toutes les suites du dépôt, et tu as dit « pas de batterie ».

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| L'étape « Vérifier que chaque écran est servi » ne tombe plus sur un 503 passager | corrigé, éprouvé | `.github/workflows/pages.yml:303` (`curl --retry 3 --retry-delay 3`) ; `scripts/test-pages-servies-reprise.ts`, rouge avant la correction |
| Une connexion qui tombe nomme la page (trouvé par la revue) | corrigé, éprouvé | `pages.yml:303` (`\|\| true`) : `set -e` arrêtait l'étape avant le nom ; cas 6 de la suite, rouge sans |
| `fiche-maladie.css` et `fiche-maladie.js` vérifiés en ligne (trouvé par la revue : `TODO.md` les rattachait à ce lot) | fait, éprouvé | `pages.yml:288` ; le premier cas de la suite exige que tout ce que l'étape demande existe dans `appli/` |
| Une page absente (404) reste rouge, du premier coup | tenu, éprouvé | curl ne reprend que délai, 408, 429, 500, 502, 503, 504 ; le cas 404 de la suite compte une seule demande |
| Une page en panne durable reste rouge, et nommée | tenu, éprouvé | le cas « toujours 503 » de la suite |
| La racine (« Vérifier que la racine mène à l'appli ») | même reprise, éprouvée | `pages.yml:316` ; rouge quand la reprise lui est retirée |
| La batterie en ligne qui suit l'étape, de nouveau atteinte (trouvé par la revue) | **corrigée pour l'ouverture d'une page**, sur ton « oui tente la » : une page que le site sert en panne passagère (408, 429, 500, 502, 503, 504), elle ou un fichier du site reçu pendant son ouverture, se rouvre jusqu'à trois fois, trois secondes entre deux. **Pas couvert** : une image qui arrive après l'ouverture, et une page ouverte par un clic (3 endroits). Des deux rouges de cette forme, celui du 6 décembre (la barre de `devis-vocal`) est couvert, celui du 21 novembre (une image de `vente/outils`, ouverte par un clic) ne l'est pas | `appli/tests/reprendre-les-pannes.js` ; `appli/tests/e2e.js:60` ; cas 7 de la suite, rouge sans la reprise |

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

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only $(git merge-base HEAD origin/main) HEAD \| wc -l` | 10 : `pages.yml`, la suite, `appli/tests/e2e.js` et `appli/tests/reprendre-les-pannes.js`, ce document et sa page, `CHANGELOG.md`, `TODO.md`, `docs/lot-scan-automatique.md` et sa page |
| rouges de la batterie en ligne sur `main` | pour chaque publication rouge de `pages.yml` (`gh api ".../workflows/pages.yml/runs?branch=main&per_page=100&page=N"`, trois pages), l'étape tombée (`gh api .../runs/<id>/jobs`) | 46 publications rouges : 17 sur cette étape, 16 au déploiement, 7 sur la batterie en ligne, 6 sur les tests d'avant ; des 7, deux ont la forme d'un 503 (6 décembre, 21 novembre) |
| lignes qui nomment `curl` dans `pages.yml` | `grep -n "curl" .github/workflows/pages.yml \| wc -l` | 6 : deux vers le serveur local des tests (`:66`, `:69`), l'attente du site (`:220`, déjà 40 essais), le commentaire neuf (`:297`), chaque page (`:303`) et la racine (`:316`), les deux reprises |
| appels de `curl` des autres flux | `grep -n "curl" .github/workflows/*.yml \| grep -v pages.yml` | 2 : `ci.yml:273` (serveur local, dans une boucle d'attente), `deployer-site.yml:114` (30 essais) |
| ouvertures de page de la batterie en ligne, toutes reprises | `grep -c "\.goto(" appli/tests/e2e.js` ; leur attente : `grep -n "goto(" appli/tests/e2e.js \| grep -o "waitUntil: *'[a-z]*'" \| sort \| uniq -c` | 26 : 21 rendent la main au `DOMContentLoaded` (les scripts et les styles de la page sont reçus, pas forcément ses images), 5 au `networkidle` |
| contextes de la batterie, chacun reçoit la reprise | `grep -c "newContext(" appli/tests/e2e.js` | 17 |
| pages ouvertes par un clic, hors de la reprise | `grep -n "waitForNavigation\\|waitForURL" appli/tests/e2e.js` | 3 : `:174`, `:191`, `:764` (la page de `vente/outils` dont une image manquait le 21 novembre) |
| tests de l'appli joués contre le site en ligne | `grep -n "npm run test\\|node tests/" .github/workflows/*.yml` | 1 : `pages.yml:328`, `npm run test:e2e` ; les sept autres (`pages.yml:86`) ne se jouent que contre le serveur local du premier job |
| pages liées depuis `essais.html`, que l'étape demande | `grep -o 'href="[^"#:]*\.\(html\|js\)"' appli/essais.html \| sed 's/href="//; s/"$//' \| sort -u \| wc -l` | 510, plus 12 nommées dans l'étape |
| publications de `main` tombées sur cette étape depuis le 19 décembre | `gh api "repos/florianmarrins0978-svg/Atlas-app/actions/workflows/pages.yml/runs?branch=main&per_page=12" --jq '.workflow_runs[] \| "\(.head_sha[0:8]) \(.conclusion)"'` | 6 rouges (`607df237`, `08418bba`, `822828d7`, `4f0c947d`, `56a2ddff`, `93e002aa`), 3 vertes entre elles, 2 annulées |
| la page tombée, lue dans le journal | `gh api repos/florianmarrins0978-svg/Atlas-app/actions/jobs/<job>/logs \| grep "Écran manquant"` | 6 : `ecran-anthracnose-platane.png` (`93e002aa`), `arrosage-a-trancher.html` (`56a2ddff`), chaque fois 503, 7 à 30 pages après le début de la boucle ; les quatre précédentes relevées le 20 décembre (`allure-de-mes-devis.html`, `devis-fournisseur-pour-vous-seul.html`, `accueil-codes-couleur.html`, `le-bouton-moins-lourd.html`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `--retry 3 --retry-delay 3` sur chaque page (`pages.yml:303`) | `grep -n "curl" .github/workflows/*.yml` : la racine (`:316`) avait le même essai unique, reprise aussi ; les autres appels sont déjà dans une boucle d'attente. Et la batterie en ligne (`grep -c "\.goto(" appli/tests/e2e.js` : 26, sans reprise), trouvée par la revue : reprise à l'ouverture de chaque page (ligne suivante) | `grep -n "name: Vérifier que chaque écran est servi" .github/workflows/pages.yml` : 1, l'étape seule ; la batterie en ligne attend sa réussite (l'ordre des étapes) | `npx tsx scripts/test-pages-servies-reprise.ts` : 7 sur 7 ; rouge sur le 503 passager avant la correction. Chez GitHub : **pas vérifié** (après la poussée sur `main`) |
| `\|\| true` après le `curl` de chaque page : une connexion coupée rend « 000 » et la page est nommée | `grep -n 'true)' .github/workflows/*.yml` : `deployer-site.yml:114` fait déjà de même, et la ligne de ce lot | `grep -n 'code=\$(curl' .github/workflows/pages.yml` : 1, l'étape seule | cas 6 de la suite ; rouge sans `\|\| true` (fichier rendu, `cmp`) |
| `fiche-maladie.css` et `fiche-maladie.js` dans la liste de l'étape | `grep -rl "fiche-maladie" appli/*.html \| wc -l` : 4 fiches qui les chargent, aucune liée par `essais.html` | `grep -n "fiche-maladie" .github/workflows/pages.yml` : la liste de l'étape et son commentaire | premier cas de la suite : les deux fichiers sont dans `appli/` |
| La même reprise sur la racine (`pages.yml:316`) | `grep -n "curl" .github/workflows/pages.yml` : la seule autre adresse publique demandée une fois, l'attente du site (`:220`) bouclant déjà 40 fois | `grep -n "racine=" .github/workflows/pages.yml` : 1, l'étape « Vérifier que la racine mène à l'appli » | la suite, cas 5 ; rouge quand la reprise est retirée (fichier rendu, `cmp`) |
| `reprendreDansChaqueContexte(browser, B)` dans `e2e.js:60` : chaque contexte ouvert ensuite rouvre ses pages servies en panne passagère ; rien n'est routé, la reprise ne fait qu'écouter les réponses (une route coupait le cache et faisait rougir un film) | `grep -n "npm run test\\|node tests/" .github/workflows/*.yml` : la seule autre suite jouée en ligne n'existe pas, les sept autres tests de l'appli ne voient que le serveur local | `grep -rn "reprendre-les-pannes" appli scripts .github` : `e2e.js:13` et la suite neuve ; les deux tests qui posent leur propre route (`e2e.js:706`, `:738`) gardent la leur, la reprise n'en pose pas | `node tests/e2e.js` contre `appli/` servi en local : 264 sur 264, deux fois (264 sur 264 sur `main`) ; cas 7 de la suite : 503 une fois sur `nav.js` (sans corps), sur la page (avec et sans corps), 503 durable (rouge, 4 demandes), 404 (rouge, 1 demande) ; contre le site en ligne chez GitHub : **pas vérifié** (après la poussée sur `main`) |
| `page.goto` remplacé dans chaque page de la batterie | `grep -n "\.status()\\|on('response'\\|waitForResponse" appli/tests/e2e.js` : aucun test ne lit le code d'une réponse ni n'écoute les réponses, aucun n'attend d'erreur d'une ouverture | les 26 `goto` de `e2e.js` ; aucun autre fichier ne passe par `reprendreDansChaqueContexte` | la même batterie, 264 sur 264 deux fois ; une erreur d'ouverture sans panne passagère remonte telle quelle (cas 404 sans corps : `ERR_HTTP_RESPONSE_CODE_FAILURE`, une demande) |
| La suite neuve lit `pages.yml` par le nom de ses étapes, et déclare `bash` et `curl` | `grep -rln "Vérifier que chaque écran est servi" scripts` : 1, la suite | `scripts/run-all-tests.ts`, qui découvre tout `test-*.ts` ; `test-outil-requis.ts`, qui exige qu'un outil déclaré soit appelé (trouvé par la revue : il rougissait) | jouée seule, 7 sur 7 ; `npx tsx scripts/test-outil-requis.ts` : vert ; sur un poste sans `bash` ni `curl`, elle se dit « non mesurable », jamais verte |
| `pages.yml` relu par d'autres contrôles | `grep -rln "pages.yml" scripts/test-*.ts \| wc -l` : 5, dont trois qui le citent en commentaire (`test-aucun-tiret`, `test-pages-legales-uniques`, `test-recherche-adresse`) | `grep -rn "\.github/workflows/pages.yml" scripts/test-*.ts \| wc -l` : 4 lignes dans 3 fichiers, `test-pas-de-code-mort.ts:44` (il y cherche les scripts appelés), la suite neuve (deux lignes), un commentaire de `test-pages-legales-uniques.ts:10` | `npx tsx scripts/test-pas-de-code-mort.ts` : vert |

## Ce que la correction a supprimé

Rien, et c'est voulu : l'étape n'avait pas de pansement à retirer, elle
manquait d'une reprise que le protocole prévoit (un 503 dit « réessayez »,
RFC 9110 §15.6.4). Aucune liste d'exceptions ni de pages tolérées n'a été
ajoutée.

## Ce qui a été fait autrement, et pourquoi

- **Trois reprises de trois secondes**, la proposition qu'il a acceptée. Le
  503 relevé répondait 200 juste après ; au pire, une page en panne durable
  coûte neuf secondes de plus avant le rouge.
- **La racine reprise aussi** : la même question à la même adresse, l'étape
  suivante de la même vérification.
- **La batterie en ligne : une première reprise retirée, une seconde
  gardée.** La première, une route Playwright qui redemande chaque requête
  du site, posée sur chaque contexte. Jouée en local contre `appli/` servi par
  `python3 -m http.server` (le premier job de `pages.yml`) : 263 sur 264, le
  film « la fiche monte moins de 0,3 s après l'appui » rouge (son contexte,
  `e2e.js:946`, ne posait aucune route) ; la même batterie sur `main` : 264
  sur 264. Cause probable : une route coupe le cache HTTP du navigateur et
  fait passer chaque requête par Node. Retirée.
  La seconde, sur ton « oui tente la » : la batterie rouvre elle-même une
  page qui revient en panne passagère, en écoutant les réponses, sans route.
  Elle reprend aussi un fichier du site reçu pendant l'ouverture (la barre
  du 6 décembre venait de `nav.js`), plus que ce que je t'avais annoncé.
  Elle ne reprend pas une image qui arrive après l'ouverture, ni une page
  ouverte par un clic : les suivre voudrait rejouer le geste du test, plus
  seulement l'ouverture.
- **Une page d'erreur vide.** Chromium refuse d'ouvrir une réponse 503 sans
  corps (`ERR_HTTP_RESPONSE_CODE_FAILURE`) : la reprise garde l'erreur et
  rouvre, seulement si une panne passagère a été vue ; toute autre erreur
  remonte telle quelle.

## La revue indépendante

Jouée une fois (le skill `revue-des-oublis`, sur le dossier du lot), le lot
commité, la demande et les inventaires écrits. Sept trouvailles, relues dans
le code : cinq corrigées, une corrigée en partie après une première tentative
retirée (la quatrième), une écartée avec sa raison.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les suites qui lisent tout `scripts/` (`git grep -ln 'readdirSync(' -- 'scripts/test-*.ts'`) | 1. `test-outil-requis.ts:134-150` rougit : « curl » déclaré, jamais nommé ailleurs dans la suite | vrai (`npx tsx scripts/test-outil-requis.ts` : 1 échec) : la suite vérifie désormais que l'étape appelle `curl`, la raison même de l'exiger ; vert |
| `git grep -n -i 'réessai\|sans reprise\|503\|Re-run failed'` sur les `.md` | 2. `TODO.md` (le tableau du scan, « Vu en livrant », la section du 22 septembre) et `docs/lot-scan-automatique.md:207` restent ouverts | vrai, lu à `TODO.md:44`, `:3470-3485`, `:8087-8108` et `docs/lot-scan-automatique.md:207` : les quatre entrées barrées avec leur date, la consigne « Re-run failed jobs » limitée à la batterie en ligne ; pages refaites |
| `sed -n '8184,8197p' TODO.md` | 3. `fiche-maladie.css` et `fiche-maladie.js`, rattachés par `TODO.md` à « un contrôle de niveau 2 » sur `pages.yml`, non faits | vrai : ajoutés à la liste (`pages.yml:288`) ; ce sont les fichiers communs de quatre fiches, liés d'aucun `href` d'`essais.html`. Fait dans ce lot parce que la mémoire l'y attachait ; le premier cas de la suite les exige |
| `grep -c '\.goto(' appli/tests/e2e.js` | 4. la batterie en ligne ouvre 26 pages sans reprise : le même défaut, l'étape suivante | vrai, et appuyé par le journal : deux de ses sept rouges ont la forme d'un 503. Une route essayée, puis retirée (263 sur 264 contre 264 sur 264, ci-dessus) ; puis, sur son « oui tente la », chaque page rouverte en écoutant les réponses (`appli/tests/reprendre-les-pannes.js`) : 264 sur 264 deux fois, cas 7 de la suite. Reste hors reprise une image arrivée après l'ouverture et une page ouverte par un clic, dit dans `TODO.md` |
| six commandes du document rejouées, dont `grep -n "curl" .github/workflows/pages.yml \| wc -l` | 5. trois nombres du document ne sont pas ceux de leur commande | vrai, rejoué : `grep -n "curl" .github/workflows/pages.yml \| wc -l` rend 6, `grep -rn "\.github/workflows/pages.yml" scripts/test-*.ts \| wc -l` rend 4, `grep -rln "pages.yml" scripts/test-*.ts \| wc -l` rend 5 ; corrigés |
| `sed -n '233,236p;295,297p' .github/workflows/pages.yml` | 6. une connexion coupée arrête l'étape par `set -e`, sans nommer la page | vrai : `\|\| true`, comme `deployer-site.yml:114` ; cas 6 de la suite, rouge sans |
| ce qu'elle n'a pas pu vérifier | les deux inventaires tirés de `gh api` (non permis en revue), les résultats de la suite, la liste des codes que curl reprend, la batterie en ligne chez GitHub, la page du document | rejoués par la session : la suite (6 sur 6, et ses deux rouges), `test-outil-requis` ; les codes de curl : relus dans `curl --manual` (curl 8.5.0, celui de ce poste), « a timeout, an FTP 4xx response code or an HTTP 408, 429, 500, 502, 503 or 504 response code » ; la batterie en ligne chez GitHub : **pas vérifiée** ; la page refaite par `md-en-page.mjs` |
| `git grep -ln 'createServer' -- scripts` | 7. le serveur local de la suite est une troisième copie de celui de `test-scene-3d-au-repos.ts` et `rendre-nourrice-eclatee.mts` | écarté : la suite compte les demandes et injecte des pannes, ce que les deux autres ne font pas, et elle ne sert aucune page à un navigateur ; la raison est écrite au-dessus de `fauxSite` |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsx scripts/test-pages-servies-reprise.ts`, avant la correction | 1 rouge : « un 503 passager fait rougir l'étape », `Écran manquant ou en erreur : nav.js` |
| la même, après les corrections de la revue | 6 sur 6 ; puis 7 sur 7 avec le cas du navigateur |
| la même, `REPRISES = 0` dans `reprendre-les-pannes.js` | 1 rouge, le cas 7 : « nav.js en 503 une fois : la barre a 0 liens au lieu de 5 » ; fichier rendu (`cmp`) |
| la même, sans `\|\| true` | 1 rouge, le cas 6 : « la page n'est pas nommée » ; fichier rendu (`cmp`) |
| `npx tsx scripts/test-outil-requis.ts` | rouge avant, vert après |
| la batterie de l'appli publiée en local (`python3 -m http.server`, `node tests/e2e.js`), avec la route, puis sur `main` | 263 sur 264, puis 264 sur 264 : la route retirée |
| la même, avec la reprise qui rouvre la page | 264 sur 264, deux fois |
| la même, la reprise retirée de la racine | 1 rouge, le cas 5 ; fichier rendu à l'identique (`cmp`) |
| gardes : `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `test-nom-cause`, `test-aucune-fleche`, `test-outil-requis`, `test-todo-sans-titre-menteur`, `test-scripts-entree-non-importes`, `garde-doublons.mjs`, `npx tsc --noEmit` | tous verts, rejoués avec la seconde reprise |
| `npm run verifier:avant-fusion` (niveau 2) | **pas joué** : il joue toutes les suites du dépôt, et tu as dit « pas de batterie » |

## La mesure

- trouvé par la revue : 7
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Quoi | Qui |
|---|---|
| Le contrôle de niveau 2 (`verifier:avant-fusion`, les suites du dépôt), sans lequel le garde-fou refuse `main` | lui : « oui » ou « non » |
| Voir la vérification verte chez GitHub à la publication suivante | la session, une fois sur `main` |
| Voir la batterie en ligne reprendre un vrai 503 chez GitHub : il n'arrive qu'au hasard | la session, en lisant les journaux des publications suivantes (« reprise 1 de l'ouverture ») |
| Une image arrivée après l'ouverture, une page ouverte par un clic (3 endroits) : sans reprise | lui, s'il veut un lot de plus ; sinon un rouge de cette forme se lit dans le journal avant de se rejouer |
