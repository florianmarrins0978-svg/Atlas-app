# La vérification du site des planches reprend une page momentanément indisponible (21 décembre 2026)

## Le verdict

**Corrigé et éprouvé ici. Pas encore sur `main`** : le lot est de niveau 2
(`npm run niveau` : « l'outillage »), son contrôle `npm run verifier:avant-fusion`
joue toutes les suites du dépôt, et tu as dit « pas de batterie ».

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| L'étape « Vérifier que chaque écran est servi » ne tombe plus sur un 503 passager | corrigé, éprouvé | `.github/workflows/pages.yml:295` (`curl --retry 3 --retry-delay 3`) ; `scripts/test-pages-servies-reprise.ts`, rouge avant la correction |
| Une page absente (404) reste rouge, du premier coup | tenu, éprouvé | curl ne reprend que délai, 408, 429, 500, 502, 503, 504 ; le cas 404 de la suite compte une seule demande |
| Une page en panne durable reste rouge, et nommée | tenu, éprouvé | le cas « toujours 503 » de la suite |
| La racine (« Vérifier que la racine mène à l'appli ») | même reprise, éprouvée | `pages.yml:308` ; rouge quand la reprise lui est retirée |
| La batterie en ligne qui suit l'étape | **pas vérifié ici** | elle ne tourne que chez GitHub, après une publication sur `main` |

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
| fichiers du lot | `git diff --name-only $(git merge-base HEAD origin/main) HEAD \| wc -l` | 5 : `pages.yml`, la suite, ce document et sa page, `CHANGELOG.md` |
| appels de `curl` dans `pages.yml` | `grep -n "curl" .github/workflows/pages.yml` | 5 : deux vers le serveur local des tests (`:66`, `:69`), l'attente du site (`:220`, déjà 40 essais), chaque page (`:295`) et la racine (`:308`), les deux repris |
| appels de `curl` des autres flux | `grep -n "curl" .github/workflows/*.yml \| grep -v pages.yml` | 2 : `ci.yml:273` (serveur local, dans une boucle d'attente), `deployer-site.yml:114` (30 essais) |
| pages liées depuis `essais.html`, que l'étape demande | `grep -o 'href="[^"#:]*\.\(html\|js\)"' appli/essais.html \| sed 's/href="//; s/"$//' \| sort -u \| wc -l` | 510, plus 12 nommées dans l'étape |
| publications de `main` tombées sur cette étape depuis le 19 décembre | `gh api "repos/florianmarrins0978-svg/Atlas-app/actions/workflows/pages.yml/runs?branch=main&per_page=12" --jq '.workflow_runs[] \| "\(.head_sha[0:8]) \(.conclusion)"'` | 6 rouges (`607df237`, `08418bba`, `822828d7`, `4f0c947d`, `56a2ddff`, `93e002aa`), 3 vertes entre elles, 2 annulées |
| la page tombée, lue dans le journal | `gh api repos/florianmarrins0978-svg/Atlas-app/actions/jobs/<job>/logs \| grep "Écran manquant"` | 6 : `ecran-anthracnose-platane.png` (`93e002aa`), `arrosage-a-trancher.html` (`56a2ddff`), chaque fois 503, 7 à 30 pages après le début de la boucle ; les quatre précédentes relevées le 20 décembre (`allure-de-mes-devis.html`, `devis-fournisseur-pour-vous-seul.html`, `accueil-codes-couleur.html`, `le-bouton-moins-lourd.html`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `--retry 3 --retry-delay 3` sur chaque page (`pages.yml:295`) | `grep -n "curl" .github/workflows/*.yml` : la racine (`:308`) avait le même essai unique, reprise aussi ; les autres appels sont déjà dans une boucle d'attente | l'étape seule ; la batterie en ligne attend sa réussite (`needs`, puis l'ordre des étapes) | `npx tsx scripts/test-pages-servies-reprise.ts` : 5 sur 5 ; rouge sur le 503 passager avant la correction. Chez GitHub : **pas vérifié** (après la poussée sur `main`) |
| La même reprise sur la racine (`pages.yml:308`) | `grep -n "curl" .github/workflows/pages.yml` : la seule autre adresse publique demandée une fois, l'attente du site (`:220`) bouclant déjà 40 fois | `grep -n "racine=" .github/workflows/pages.yml` : 1, l'étape « Vérifier que la racine mène à l'appli » | la suite, cas 5 ; rouge quand la reprise est retirée (fichier rendu, `cmp`) |
| La suite neuve lit `pages.yml` par le nom de ses étapes | `grep -rln "Vérifier que chaque écran est servi" scripts` : 1, la suite | `scripts/run-all-tests.ts`, qui découvre tout `test-*.ts` | jouée seule ; sur un poste sans `bash` ni `curl`, elle se dit « non mesurable » (`exigerLesOutils`), jamais verte |
| `pages.yml` relu par d'autres contrôles | `grep -rln "pages.yml" scripts/test-*.ts` : ceux qui le citent en commentaire, et `test-pas-de-code-mort.ts:44`, qui y cherche les scripts appelés | `grep -rn "\.github/workflows/pages.yml" scripts/test-*.ts` : 3, `test-pas-de-code-mort.ts:44` (il y cherche les scripts appelés), la suite neuve, et un commentaire de `test-pages-legales-uniques.ts:10` | `npx tsx scripts/test-pas-de-code-mort.ts` : vert |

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

## La revue indépendante

À remplir.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsx scripts/test-pages-servies-reprise.ts`, avant la correction | 1 rouge : « un 503 passager fait rougir l'étape », `Écran manquant ou en erreur : nav.js` |
| la même, après | 5 sur 5 |
| la même, la reprise retirée de la racine | 1 rouge, le cas 5 ; fichier rendu à l'identique (`cmp`) |
| gardes : `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `test-nom-cause`, `test-aucune-fleche`, `garde-doublons.mjs`, `npx tsc --noEmit` | tous verts |
| `npm run verifier:avant-fusion` (niveau 2) | **pas joué** : il joue toutes les suites du dépôt, et tu as dit « pas de batterie » |

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Quoi | Qui |
|---|---|
| Le contrôle de niveau 2 (`verifier:avant-fusion`, les suites du dépôt), sans lequel le garde-fou refuse `main` | lui : « oui » ou « non » |
| Voir la vérification verte chez GitHub à la publication suivante | la session, une fois sur `main` |
