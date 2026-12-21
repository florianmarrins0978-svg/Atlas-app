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
| La batterie en ligne qui suit l'étape, de nouveau atteinte | **pas corrigée** : elle ne reprend pas un 503 non plus. Essayé, puis retiré : la reprise par le navigateur fait rougir un test de film (263 sur 264, contre 264 sur 264 sur `main`). Ouvert dans `TODO.md` | `appli/tests/e2e.js` |

## La demande

Ma question du 21 décembre 2026 : *« La vérification en ligne de `pages.yml`
(une page au hasard qui répond 503) : « oui » ou « non » à la correction ? »*,
puis, à sa question *« mon oui ou non sur quoi ? »*, l'explication : redemander
chaque page jusqu'à trois fois avant de la dire cassée, une page vraiment
absente restant rouge. Sa réponse :

> 2 ok pas de batterie

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only $(git merge-base HEAD origin/main) HEAD \| wc -l` | 8 : `pages.yml`, la suite, ce document et sa page, `CHANGELOG.md`, `TODO.md`, `docs/lot-scan-automatique.md` et sa page |
| rouges de la batterie en ligne sur `main` | pour chaque publication rouge de `pages.yml` (`gh api ".../workflows/pages.yml/runs?branch=main&per_page=100&page=N"`, trois pages), l'étape tombée (`gh api .../runs/<id>/jobs`) | 46 publications rouges : 17 sur cette étape, 16 au déploiement, 7 sur la batterie en ligne, 6 sur les tests d'avant ; des 7, deux ont la forme d'un 503 (6 décembre, 21 novembre) |
| lignes qui nomment `curl` dans `pages.yml` | `grep -n "curl" .github/workflows/pages.yml \| wc -l` | 6 : deux vers le serveur local des tests (`:66`, `:69`), l'attente du site (`:220`, déjà 40 essais), le commentaire neuf (`:297`), chaque page (`:303`) et la racine (`:316`), les deux reprises |
| appels de `curl` des autres flux | `grep -n "curl" .github/workflows/*.yml \| grep -v pages.yml` | 2 : `ci.yml:273` (serveur local, dans une boucle d'attente), `deployer-site.yml:114` (30 essais) |
| pages liées depuis `essais.html`, que l'étape demande | `grep -o 'href="[^"#:]*\.\(html\|js\)"' appli/essais.html \| sed 's/href="//; s/"$//' \| sort -u \| wc -l` | 510, plus 12 nommées dans l'étape |
| publications de `main` tombées sur cette étape depuis le 19 décembre | `gh api "repos/florianmarrins0978-svg/Atlas-app/actions/workflows/pages.yml/runs?branch=main&per_page=12" --jq '.workflow_runs[] \| "\(.head_sha[0:8]) \(.conclusion)"'` | 6 rouges (`607df237`, `08418bba`, `822828d7`, `4f0c947d`, `56a2ddff`, `93e002aa`), 3 vertes entre elles, 2 annulées |
| la page tombée, lue dans le journal | `gh api repos/florianmarrins0978-svg/Atlas-app/actions/jobs/<job>/logs \| grep "Écran manquant"` | 6 : `ecran-anthracnose-platane.png` (`93e002aa`), `arrosage-a-trancher.html` (`56a2ddff`), chaque fois 503, 7 à 30 pages après le début de la boucle ; les quatre précédentes relevées le 20 décembre (`allure-de-mes-devis.html`, `devis-fournisseur-pour-vous-seul.html`, `accueil-codes-couleur.html`, `le-bouton-moins-lourd.html`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `--retry 3 --retry-delay 3` sur chaque page (`pages.yml:303`) | `grep -n "curl" .github/workflows/*.yml` : la racine (`:316`) avait le même essai unique, reprise aussi ; les autres appels sont déjà dans une boucle d'attente. Et la batterie en ligne (`grep -c "\.goto(" appli/tests/e2e.js` : 26, sans reprise), trouvée par la revue : essayée, retirée, ouverte | `grep -n "name: Vérifier que chaque écran est servi" .github/workflows/pages.yml` : 1, l'étape seule ; la batterie en ligne attend sa réussite (l'ordre des étapes) | `npx tsx scripts/test-pages-servies-reprise.ts` : 6 sur 6 ; rouge sur le 503 passager avant la correction. Chez GitHub : **pas vérifié** (après la poussée sur `main`) |
| `\|\| true` après le `curl` de chaque page : une connexion coupée rend « 000 » et la page est nommée | `grep -n 'true)' .github/workflows/*.yml` : `deployer-site.yml:114` fait déjà de même, et la ligne de ce lot | `grep -n 'code=\$(curl' .github/workflows/pages.yml` : 1, l'étape seule | cas 6 de la suite ; rouge sans `\|\| true` (fichier rendu, `cmp`) |
| `fiche-maladie.css` et `fiche-maladie.js` dans la liste de l'étape | `grep -rl "fiche-maladie" appli/*.html \| wc -l` : 4 fiches qui les chargent, aucune liée par `essais.html` | `grep -n "fiche-maladie" .github/workflows/pages.yml` : la liste de l'étape et son commentaire | premier cas de la suite : les deux fichiers sont dans `appli/` |
| La même reprise sur la racine (`pages.yml:316`) | `grep -n "curl" .github/workflows/pages.yml` : la seule autre adresse publique demandée une fois, l'attente du site (`:220`) bouclant déjà 40 fois | `grep -n "racine=" .github/workflows/pages.yml` : 1, l'étape « Vérifier que la racine mène à l'appli » | la suite, cas 5 ; rouge quand la reprise est retirée (fichier rendu, `cmp`) |
| La suite neuve lit `pages.yml` par le nom de ses étapes, et déclare `bash` et `curl` | `grep -rln "Vérifier que chaque écran est servi" scripts` : 1, la suite | `scripts/run-all-tests.ts`, qui découvre tout `test-*.ts` ; `test-outil-requis.ts`, qui exige qu'un outil déclaré soit appelé (trouvé par la revue : il rougissait) | jouée seule, 6 sur 6 ; `npx tsx scripts/test-outil-requis.ts` : vert ; sur un poste sans `bash` ni `curl`, elle se dit « non mesurable », jamais verte |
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
- **La batterie en ligne n'est pas reprise**, alors que la revue y a trouvé
  le même défaut. Essayé : une route Playwright qui redemande chaque requête
  du site, posée sur chaque contexte. Jouée en local contre `appli/` servi par
  `python3 -m http.server` (le premier job de `pages.yml`) : 263 sur 264, le
  film « la fiche monte moins de 0,3 s après l'appui » rouge ; la même
  batterie sur `main`, sans la route : 264 sur 264. Une route coupe le cache
  HTTP du navigateur et fait passer chaque requête par Node : elle change ce
  que la batterie mesure. Retirée ; le point est ouvert dans `TODO.md`.

## La revue indépendante

Jouée une fois (le skill `revue-des-oublis`, sur le dossier du lot), le lot
commité, la demande et les inventaires écrits. Sept trouvailles, relues dans
le code : cinq corrigées, une essayée puis laissée ouverte avec ses mesures,
une écartée avec sa raison.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les suites qui lisent tout `scripts/` (`git grep -ln 'readdirSync(' -- 'scripts/test-*.ts'`) | 1. `test-outil-requis.ts:134-150` rougit : « curl » déclaré, jamais nommé ailleurs dans la suite | vrai (`npx tsx scripts/test-outil-requis.ts` : 1 échec) : la suite vérifie désormais que l'étape appelle `curl`, la raison même de l'exiger ; vert |
| `git grep -n -i 'réessai\|sans reprise\|503\|Re-run failed'` sur les `.md` | 2. `TODO.md` (le tableau du scan, « Vu en livrant », la section du 22 septembre) et `docs/lot-scan-automatique.md:207` restent ouverts | vrai, lu à `TODO.md:44`, `:3470-3485`, `:8087-8108` et `docs/lot-scan-automatique.md:207` : les quatre entrées barrées avec leur date, la consigne « Re-run failed jobs » limitée à la batterie en ligne ; pages refaites |
| `sed -n '8184,8197p' TODO.md` | 3. `fiche-maladie.css` et `fiche-maladie.js`, rattachés par `TODO.md` à « un contrôle de niveau 2 » sur `pages.yml`, non faits | vrai : ajoutés à la liste (`pages.yml:288`) ; ce sont les fichiers communs de quatre fiches, liés d'aucun `href` d'`essais.html`. Fait dans ce lot parce que la mémoire l'y attachait ; le premier cas de la suite les exige |
| `grep -c '\.goto(' appli/tests/e2e.js` | 4. la batterie en ligne ouvre 26 pages sans reprise : le même défaut, l'étape suivante | vrai, et appuyé par le journal : deux de ses sept rouges ont la forme d'un 503. Essayé, puis retiré (263 sur 264 contre 264 sur 264, ci-dessus) ; ouvert dans `TODO.md`, à lui de dire s'il vaut un lot |
| six commandes du document rejouées, dont `grep -n "curl" .github/workflows/pages.yml \| wc -l` | 5. trois nombres du document ne sont pas ceux de leur commande | vrai, rejoué : `grep -n "curl" .github/workflows/pages.yml \| wc -l` rend 6, `grep -rn "\.github/workflows/pages.yml" scripts/test-*.ts \| wc -l` rend 4, `grep -rln "pages.yml" scripts/test-*.ts \| wc -l` rend 5 ; corrigés |
| `sed -n '233,236p;295,297p' .github/workflows/pages.yml` | 6. une connexion coupée arrête l'étape par `set -e`, sans nommer la page | vrai : `\|\| true`, comme `deployer-site.yml:114` ; cas 6 de la suite, rouge sans |
| ce qu'elle n'a pas pu vérifier | les deux inventaires tirés de `gh api` (non permis en revue), les résultats de la suite, la liste des codes que curl reprend, la batterie en ligne chez GitHub, la page du document | rejoués par la session : la suite (6 sur 6, et ses deux rouges), `test-outil-requis` ; les codes de curl : relus dans `curl --manual` (curl 8.5.0, celui de ce poste), « a timeout, an FTP 4xx response code or an HTTP 408, 429, 500, 502, 503 or 504 response code » ; la batterie en ligne chez GitHub : **pas vérifiée** ; la page refaite par `md-en-page.mjs` |
| `git grep -ln 'createServer' -- scripts` | 7. le serveur local de la suite est une troisième copie de celui de `test-scene-3d-au-repos.ts` et `rendre-nourrice-eclatee.mts` | écarté : la suite compte les demandes et injecte des pannes, ce que les deux autres ne font pas, et elle ne sert aucune page à un navigateur ; la raison est écrite au-dessus de `fauxSite` |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsx scripts/test-pages-servies-reprise.ts`, avant la correction | 1 rouge : « un 503 passager fait rougir l'étape », `Écran manquant ou en erreur : nav.js` |
| la même, après les corrections de la revue | 6 sur 6 |
| la même, sans `\|\| true` | 1 rouge, le cas 6 : « la page n'est pas nommée » ; fichier rendu (`cmp`) |
| `npx tsx scripts/test-outil-requis.ts` | rouge avant, vert après |
| la batterie de l'appli publiée en local (`python3 -m http.server`, `node tests/e2e.js`), avec la reprise par le navigateur, puis sur `main` | 263 sur 264, puis 264 sur 264 : la reprise par le navigateur retirée |
| la même, la reprise retirée de la racine | 1 rouge, le cas 5 ; fichier rendu à l'identique (`cmp`) |
| gardes : `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `test-nom-cause`, `test-aucune-fleche`, `garde-doublons.mjs`, `npx tsc --noEmit` | tous verts |
| `npm run verifier:avant-fusion` (niveau 2) | **pas joué** : il joue toutes les suites du dépôt, et tu as dit « pas de batterie » |

## La mesure

- trouvé par la revue : 7
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Quoi | Qui |
|---|---|
| Le contrôle de niveau 2 (`verifier:avant-fusion`, les suites du dépôt), sans lequel le garde-fou refuse `main` | lui : « oui » ou « non » |
| Voir la vérification verte chez GitHub à la publication suivante | la session, une fois sur `main` |
| La batterie en ligne sans reprise d'un 503 : une reprise qui ne change pas ce qu'elle mesure reste à trouver | lui : en faire un lot ou non |
