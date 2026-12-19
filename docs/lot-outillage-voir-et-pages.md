# Lot outillage : `npm run voir` et la page d'un document (17 décembre 2026)

## La demande

> « Fait les corrections »

Sa réponse au récapitulatif du lot de la photo d'un devis, qui mettait trois défauts de côté sans les toucher. Deux sont de l'outillage et font ce lot ; le troisième (l'écran de l'allure qui disait encore « Émetteur ») est corrigé dans le lot de la photo, parce qu'il touche ses écrans (`docs/lot-photo-d-un-devis.md`).

Et sa règle du 17 décembre : corriger à la racine, rejouer ce que la correction peut casser, citer le code, dire « pas vérifié » de ce qui ne l'est pas.

## Le verdict

| | Verdict | Fichier |
|---|---|---|
| `npm run voir`, sur un serveur qui vient de démarrer, rendait la porte d'entrée à la place de l'écran demandé, avec un code 0 | **reproduit, corrigé** : la connexion est attendue jusqu'à ce qu'elle aboutisse ou que l'écran écrive son refus | `scripts/voir-un-ecran.mts` |
| Un autre écran que celui demandé (la porte, les documents à accepter, l'adresse à vérifier, tout renvoi) | **fait échouer la commande**, qui nomme les deux adresses ; aucune liste de murs à tenir | `scripts/voir-un-ecran.mts` |
| Les documents à accepter, que l'appli pose à chaque nouvelle version des conditions | **se franchissent** : la commande ne les voyait jamais (trouvé en corrigeant) | `scripts/voir-un-ecran.mts` |
| La page d'un document tournait sans fin sur une ligne en barres sans ligne de séparation sous elle | **reproduit, corrigé** : un tableau ne commence que sur sa séparation, un paragraphe prend toujours sa première ligne | `scripts/md-en-page.mjs` |
| Où commence un tableau : la page et le contrôle du document de retour le lisaient chacun à sa façon | **une seule définition**, partagée | `scripts/_tableau-markdown.mjs` |
| Six documents du dépôt ne se rendaient plus en page, dont `ARCHITECTURE.md`, `HANDOVER.md` et `TODO.md` ; six autres montraient une bouillie de barres à la place d'un tableau | **se rendent**, tableaux compris | `scripts/md-en-page.mjs` |
| `docs/lot-3-securite-rapport.html` montrait encore le premier rapport d'étape | **refaite**, et ses deux tableaux sans en-tête réparés à la source | `docs/lot-3-securite-rapport.md` |
| Le contrôle du niveau 2 tamponnait « mesuré » un fichier réécrit pendant qu'il tournait, et le garde-fou ouvrait `main` dessus (trouvé en corrigeant : il m'est arrivé pendant ce lot) | **corrigé** : l'arbre mesuré est celui d'avant les étapes, et un arbre qui a bougé ne dépose aucun verdict, comme la batterie | `scripts/verifier-avant-fusion.ts`, `scripts/verifier-ce-qui-a-bouge.ts` |

## La cause, mesurée

**`npm run voir`.** Le journal du serveur froid, et un essai qui chronomètre chaque étape :

| | |
|---|---|
| la page de connexion | servie en 7,6 s (compilation) |
| le clic sur « Se connecter » | 0,3 s plus tard, la connexion part en arrière-plan |
| la réponse de la connexion | 2,8 s (le serveur recompile pendant ce temps) |
| ce que la commande attendait | 0,8 s, puis l'écran demandé, encore sans cookie |
| ce que le serveur a fait | renvoyé à `/bienvenue` (`src/middleware.ts:137`) ; la commande a rendu la porte, code 0 |

La connexion elle-même marchait : l'essai chronométré se retrouve connecté au bout de 6 s. Le défaut était l'attente, une durée au lieu d'un fait. Relevé une première fois le 31 octobre dans `TODO.md` (« non reproduit à chaud »), jamais corrigé.

**Les documents à accepter.** Juste après la connexion, l'adresse vaut « / » ; l'appli ne renvoie à `/documents-legaux` qu'un instant plus tard. La boucle qui devait les franchir regardait l'adresse à ce moment-là, ne voyait rien, et l'écran demandé tombait sur le mur. Mesuré sur une base d'essai dont les acceptations du compte de démonstration ont été retirées.

**Le contrôle du niveau 2.** Il relevait l'empreinte de l'arbre à la fin (`empreinte: empreinteDesSources(RACINE)`, au dépôt du verdict). Pendant sa première mesure de ce lot, j'ai corrigé trois scripts : son verdict vert (729 sur 729) a été tamponné sur l'arbre corrigé, et le rattrapage n'a plus vu que les documents comme changés. La batterie relevait déjà la sienne avant ses étapes (`scripts/verifier-avant-livraison.ts:180`) et refusait un arbre qui avait bougé (`:265`). Les suites touchées par les trois scripts avaient été rejouées à la main ; c'est la règle qui manquait.

**`md-en-page.mjs`.** Une ligne qui commence par `|` sans `|---|` sous elle n'était ni un tableau (le tableau exigeait la séparation) ni un paragraphe (le paragraphe s'arrêtait sur toute ligne en `|`, y compris la première) : la boucle n'avançait plus. Un fichier de trois lignes suffit (`# T`, `Un texte.`, `| a | b |`).

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `npm run niveau` (« fichier(s) dans ce lot ») | 18 |
| écrans atteints | `npm run niveau` | 0 : outillage, niveau 2 |
| emplois de `voir-un-ecran.mts` hors documents | `git grep -n "voir-un-ecran" -- . ':!*.md' ':!*.html'` | 5 : `package.json:50`, `test-rappel-regarder-l-ecran.ts:93` et `:94`, un commentaire de `appli/scripts/numeros-du-comptable/figer.mts:6`, la nouvelle suite |
| emplois de `md-en-page.mjs` dans l'outillage | `git grep -n "md-en-page" -- scripts .github package.json .claude` | 8 lignes hors du script : sa suite, et un commentaire de `scripts/_tableau-markdown.mjs` |
| lecteurs de tableaux | `git grep -ln "_tableau-markdown" -- scripts` | 4 : la page, le contrôle du document de retour, la suite, et le module lui-même |
| documents `.md` rendus avant et après | `git ls-files '*.md'` | 490 : 478 identiques, 6 qui bloquaient et se rendent, 6 dont un tableau rendu en barres devient un tableau |
| documents de retour jugés avant et après par le contrôle | `ls docs/lot-*.md` | 122 : verdict identique pour les 122 |
| tableaux sans en-tête qui restent dans le dépôt | une ligne en barres sans séparation sous elle, relevée avec `debutDeTableau` sur les 490 documents | 15, dans 5 documents (voir « Ce qui reste ouvert ») |
| contrôles qui déposent un verdict | `git grep -l "ecrireDernierVerdict(" -- 'scripts/verifier-*.ts'` | 3 : la batterie relevait l'empreinte avant, les deux autres après |
| scripts qui se connectent puis attendent une durée | relevé par la revue, `git grep -l 'button\[type="submit"\]' -- scripts appli/scripts` puis lecture | 8 sur 324 : aucun ne conclut à tort comme `voir` le faisait |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la connexion de `voir` attend que l'adresse quitte `/login` ou que l'écran écrive son refus, et nomme la double vérification (`scripts/voir-un-ecran.mts:111` à `:126`) | les deux autres outils qui figent un écran attendent déjà l'adresse : `appli/scripts/numeros-du-comptable/figer.mts:43`, `scripts/planche-figee/figer.mjs:28` ; 8 scripts attendent une durée, aucun ne conclut à tort (revue, constat 13) | `git grep -n "voir-un-ecran" -- . ':!*.md' ':!*.html'` : 5 | `npx tsx scripts/test-voir-un-ecran-e2e.ts` : le refus rouge avant (code 0 sur la porte), vert après ; serveur froid (`rm -rf .next`) : l'écran demandé, code 0, deux fois |
| `voir` compare l'adresse demandée à l'adresse atteinte, et échoue en nommant les deux (`scripts/voir-un-ecran.mts:170`) ; tout échec dit aussi ce que le serveur a signalé (`echouer`, `:84`) | une autre commande qui photographie : les `capture-*.mts` mesurent pour la batterie, hors du lot (`.claude/rules/regarder-l-ecran.md`) | `git grep -n "voir-un-ecran" -- . ':!*.md' ':!*.html'` : les mêmes 5 | le cas `/login/code` rouge avant (la connexion photographiée sous son nom, code 0), vert après ; l'ancienne attente remise sur une copie, serveur froid : « a mené à /bienvenue », code 1 |
| les documents à accepter se franchissent sur le chemin de l'écran demandé (`scripts/voir-un-ecran.mts:150`) | `git grep -n "documents-legaux" -- scripts/voir-un-ecran.mts` : le seul franchissement du script | `git grep -n "voir-un-ecran" -- . ':!*.md' ':!*.html'` : les mêmes 5 | `npx tsx scripts/test-voir-un-ecran-e2e.ts` : le cas des acceptations retirées rouge avant (« a mené à /documents-legaux »), vert après ; les acceptations remises telles quelles en fin de cas, comptées avant et après sur la base d'essai : 2 et 2 |
| un tableau ne commence que sur une ligne en barres suivie d'une séparation, lue comme GitHub (`debutDeTableau`, `estUneSeparation`, `scripts/_tableau-markdown.mjs`) ; la page et le contrôle l'emploient tous deux | une autre définition : `git grep -n 'startsWith("\|")' -- scripts/md-en-page.mjs scripts/_document-de-retour.mjs` : 0 | `git grep -ln "_tableau-markdown" -- scripts` : 4 ; le contrôle sert `garde-fusion-main.mjs` | `npx tsx scripts/test-tableau-markdown.ts` : 4 cas rouges avant (2 pages bloquées, 2 séparations refusées), le contrôle qui comptait un inventaire sans séparation ; 11 sur 11 après. `npx tsx scripts/test-garde-fusion-main.ts` : 0 échec. Les 490 documents et les 122 documents de retour comparés avant et après |
| le contrôle du niveau 2 relève l'empreinte avant ses étapes, refuse un arbre qui a bougé (`phraseDuVerdictCaduc`), et tamponne l'arbre d'avant ; le rattrapage tamponne aussi l'arbre d'avant | `git grep -l "ecrireDernierVerdict(" -- 'scripts/verifier-*.ts'` : 3, tous lus ; la batterie le faisait déjà | `garde-fusion-main.mjs` lit ce verdict ; `npm run verifier:avant-fusion` et `verifier-ce-qui-a-bouge.ts` le déposent | `npx tsx scripts/test-batterie-solitaire.ts` : le nouveau cas rouge avant (« verifier-avant-fusion.ts ne relève pas l'empreinte avant de mesurer »), 13 sur 13 après ; `test-dernier-verdict`, `test-portee-batterie`, `test-garde-fusion-main` verts. Le refus lui-même n'a pas été provoqué en direct (il faudrait écrire pendant une mesure de vingt minutes) : **pas vérifié** autrement que par la lecture et la suite |
| deux tableaux sans en-tête de `docs/lot-3-securite-rapport.md` et un de `TODO.md` reçoivent leur en-tête | les 15 autres, relevés par `debutDeTableau` sur `git ls-files '*.md'` : 5 documents, laissés, voir « Ce qui reste ouvert » | `docs/lot-3-securite-rapport.html` | `node scripts/md-en-page.mjs docs/lot-3-securite-rapport.md` : aucune ligne en barres rendue en texte |

Et partout : `npx tsc --noEmit` à 0 erreur, `npx eslint --max-warnings 0` sur les 9 scripts du lot (`git diff --cached --name-only | grep '^scripts/'`) sans un avertissement, `test-batterie-solitaire`, `test-dernier-verdict`, `test-portee-batterie`, `test-couches`, `test-aucun-tiret`, `test-aucune-fleche`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-pas-de-doublon`, `test-nom-cause`, `test-rappel-regarder-l-ecran`, `test-todo-sans-titre-menteur` verts.

## Ce qui a été fait autrement

| | Pourquoi |
|---|---|
| Plus de liste des murs dans `voir` | la première correction en tenait une (`/login`, `/bienvenue`, `/documents-legaux`) ; la revue a montré qu'elle oubliait `/verifier-email` et tout autre renvoi. Comparer l'adresse demandée à l'adresse atteinte ne s'oublie pas |
| Le bouton franchi n'est plus que « Accepter » | « continuer » et « commencer » servaient à la porte, qu'un compte connecté ne voit pas ; sur `/login`, un bouton « Continuer avec… » aurait mené chez un fournisseur |
| Pas de fonction de connexion commune aux scripts | 80 `capture-*.mts` se connectent chacun à leur façon ; les réunir est un autre lot, et aucun n'a été vu rendre une porte. `git grep -n "export .*function .*[Cc]onnect" -- scripts` : aucune |
| Pas de paragraphe dans `ARCHITECTURE.md` | aucune décision de structure. La règle qui sert aux sessions suivantes est dans `.claude/rules/regarder-l-ecran.md` (un échec de `voir` n'est pas un constat) et `HANDOVER.md` |
| La suite rejoue un refus, un renvoi et un mur, pas un serveur froid | le lanceur des suites a déjà compilé `/login` quand elle passe. Le serveur froid a été rejoué à la main, avant et après |

## La revue indépendante

Une revue hostile, par un agent qui n'avait que le diff et la description du lot, sans mes conclusions. Treize constats.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| une régression de la page : les 490 `.md` suivis rendus par `HEAD` puis par le lot, et 24 entrées piégeuses (`\|`, `\|\|`, CRLF, un tableau en fin de fichier…) | 1. aucune : 484 identiques, 6 débloqués, 24 entrées piégeuses rendent la main | confirmé, puis remesuré après les corrections suivantes : `git ls-files '*.md'`, 478 identiques, 12 meilleurs |
| la page régénérée par le lot : `docs/lot-3-securite-rapport.html:192` lue | 2. `docs/lot-3-securite-rapport.html` montrait deux tableaux sans en-tête en bouillie de barres | **corrigé à la source** : `docs/lot-3-securite-rapport.md`, un en-tête à chacun ; la page refaite |
| des tableaux encore mal lus : `scripts/md-en-page.mjs:106` et `:217` lus, une séparation à espace finale essayée, `TODO.md:10487` | 3. une séparation avec une espace en fin, ou sans barres aux bouts, rendait une bouillie | **corrigé** : `estUneSeparation` (`scripts/_tableau-markdown.mjs`) ; 6 documents du dépôt montrent maintenant leur tableau |
| une seconde définition du tableau : `scripts/_document-de-retour.mjs:132` lu | 4. le contrôle du document de retour prenait toute première ligne en barres pour un en-tête | **corrigé** : `debutDeTableau` partagé ; les 122 documents de retour gardent leur verdict |
| le message d'un échec : les sorties de `scripts/voir-un-ecran.mts` lues, et le relevé des pannes | 5. les deux échecs ajoutés taisaient ce que le serveur avait signalé | **corrigé** : `echouer` (`scripts/voir-un-ecran.mts:84`) |
| le même défaut dans le même script : la boucle des murs de `scripts/voir-un-ecran.mts` lue | 6. la boucle des murs attendait 800 ms fixes | **vrai, et pire** : la boucle ne voyait jamais le mur (l'adresse vaut « / » juste après la connexion). Réécrite (`scripts/voir-un-ecran.mts:150`), cas rouge puis vert (`npx tsx scripts/test-voir-un-ecran-e2e.ts`) |
| un écran refusé à tort, ou un mur oublié : `src/server/garde-etapes-du-compte.ts:67` et `GardeEtapesDuCompte.tsx:20` lus | 7. `/verifier-email` et tout autre renvoi passaient en succès | **corrigé** : la liste est remplacée par la comparaison des deux adresses (`scripts/voir-un-ecran.mts:170`) |
| la double vérification : `src/app/login/actions.ts:177` lu | 8. `/login/code` attendait 60 s puis accusait la connexion | **corrigé** : la commande le nomme (`scripts/voir-un-ecran.mts:118`) |
| une promesse rejetée sans gestionnaire, un faux refus : `node_modules/next/dist/client/components/app-router-announcer.js:25` lu | 9. aucun : `Promise.race` gère ses deux branches ; l'annonceur de Next ne parle qu'après le changement d'adresse | rien à faire ; lu `node_modules/next/dist/client/components/app-router-announcer.js:25` |
| un mur qui passerait le filet : `src/lib/lancement-sans-cookie.ts:95` lu | 10. incertain : la page de relance sans cookie garde l'adresse un instant | **pas traité** : cette page ne vient que sans cookie (`src/lib/lancement-sans-cookie.ts:95`, lu), et `voir` vérifie désormais la connexion avant d'aller à l'écran (`scripts/voir-un-ecran.mts:111`) ; reste ouvert |
| la suite navigateur : un fichier `.ts` à part joué avec le tsx du dépôt, `scripts/run-e2e-tests.ts:63` lu | 11. aucun risque sur le dossier courant ni sur le limiteur | confirmé : `scripts/run-e2e-tests.ts:63` à `:75` lu (le limiteur vidé avant chaque suite) ; `npx tsx scripts/test-voir-un-ecran-e2e.ts` joué, 4 sur 4 |
| ce que la suite ne prouve pas : `scripts/test-voir-un-ecran-e2e.ts` lu | 12. la branche du mur jamais vue rouge ; le dossier temporaire jamais effacé ; `localhost:3000` par défaut | **corrigé** : un cas rouge puis vert pour le renvoi et pour le mur ; `rmSync` du dossier ; le défaut d'adresse écrit en tête (`scripts/test-voir-un-ecran-e2e.ts:22`). Le cas « connexion qui marche » passait déjà avant : c'est dit |
| le même défaut ailleurs : les connexions par mot de passe puis clic, relevées dans `scripts/` et `appli/scripts/` | 13. 8 scripts sur 324 attendent une durée ; aucun ne conclut à tort ; l'un finit en succès sans photo | **laissé**, hors du lot : `scripts/capture-documents-legaux.mts:58` lu (un avertissement, puis la fin sans erreur) ; relevé dans « Ce qui reste ouvert » et `TODO.md` |
| ce qu'elle n'a pas pu vérifier | `voir` et la suite navigateur pas joués (pas de serveur) ; le passage par une adresse intermédiaire après la connexion ; la double vérification du compte de démonstration ; les connexions faites par une fonction partagée | joués par la session : `npx tsx scripts/test-voir-un-ecran-e2e.ts` 4 sur 4 ; l'adresse intermédiaire existe (« / » puis `/documents-legaux`), c'est elle qui cachait le mur (constat 6) ; le compte de démonstration entre sans code (cas 2 vert) ; `git grep -n "export .*function .*[Cc]onnect" -- scripts` : aucune fonction partagée |

## Ce qui reste ouvert

| | Qui peut le trancher |
|---|---|
| 15 tableaux sans en-tête dans 5 documents (`ARCHITECTURE.md:25697`, `HANDOVER.md:4117` et `:7475`, `TODO.md` 5, `docs/lot-3-f1-f13-lecture.md` 4, `docs/lot-3-m11-rapport.md` 3) : rendus en texte, comme sur GitHub. Deux ne sont pas des tableaux (une case coupée sur deux lignes) | à réparer quand on touche ces documents |
| `scripts/capture-documents-legaux.mts:58` finit en succès quand il ne photographie rien | un lot à part, outillage |
| La page de relance sans cookie peut garder l'adresse demandée un instant (revue, constat 10) | pas vérifié ; plus atteignable par la connexion |

## La mesure

- contrôle du niveau 2 : `npm run verifier:avant-fusion`, rejoué sur l'arbre final sans y toucher, au vert : types, lint, mémoire du dépôt, 729 suites sur 729 (la première mesure, verte aussi, avait été tamponnée sur un arbre modifié pendant qu'elle tournait : c'est le défaut trouvé en corrigeant)
- après la fusion de `main` (les règles allégées, 30 fichiers dont `scripts/_document-de-retour.mjs`) : `npx tsx scripts/verifier-ce-qui-a-bouge.ts` au vert : types, lint, 728 suites base sur 728 (`main` a retiré `test-rappel-impeccable.ts`), `test-bourrage-porte-derobee-e2e.ts` 1 sur 1
- trouvé par la revue : 13 (9 vrais : 7 corrigés, 1 corrigé en partie, 1 laissé hors du lot ; 3 faux ; 1 incertain, laissé)
- trouvé en corrigeant : 3 (la boucle des murs ne voyait jamais le mur ; 15 tableaux sans en-tête dans le dépôt ; le contrôle du niveau 2 tamponnait un arbre modifié pendant sa mesure)
- trouvé par le patron après livraison : 0
