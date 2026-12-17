# Aucun oubli : le document de retour contrôlé à la poussée, et une revue indépendante avant « fini »

17 décembre 2026. Ta question sur les oublis, et ce qui la tient désormais sans la mémoire d'une session.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Les listes faites de mémoire | **Contrôlé à la poussée sur `main`** : dans le document du lot, chaque liste porte la commande qui l'a tirée du code, et son nombre | rien n'avait à partir : aucune règle ne le demandait | `scripts/_document-de-retour.mjs` |
| Ce qui emploie ce qu'on a touché | **Contrôlé à la poussée** : par modification, le même défaut ailleurs et qui l'emploie, chacun avec sa commande, et ce qui y a été joué | le paragraphe « ce qui ne la tient PAS encore » de la première règle, qui le disait non tenu | `scripts/_document-de-retour.mjs`, `CLAUDE.md` |
| Ton « t'es sûr ? » | **Une revue indépendante avant « fini »** : un second agent, qui ne voit ni la conversation ni les conclusions, cherche ce qui a été oublié | rien n'existait | `.claude/skills/revue-des-oublis/SKILL.md` |
| La mesure | **Contrôlée** : « trouvé par la revue » et « trouvé par le patron après livraison », avec leur nombre | | `scripts/_document-de-retour.mjs` |
| Le rappel du dossier ChatGPT | **Retiré** : il était muet depuis sa création (la documentation de Claude Code le confirme), et regardait une convention que plus personne ne suit | `scripts/rappel-dossier-chatgpt.mjs`, son branchement à la fin de tour, et le contrôle d'index de `verifier-memoire.mjs` | `.claude/settings.json` |
| Le garde de `main`, sans ses dépendances | **Corrigé à la racine** : il plantait et laissait passer la poussée sans rien contrôler ; il ferme désormais la porte | l'import des tirets en tête du garde, qui chargeait la bibliothèque TypeScript avant même de savoir si la commande était une poussée | `scripts/garde-fusion-main.mjs`, `scripts/_tirets.mjs` |
| L'invariant 11 | **Retiré** : c'était une seconde version de la première règle | l'invariant 11 du §0 ; ses renvois pointent la première règle | `CLAUDE.md`, `scripts/rappel-racine.mjs`, `scripts/_doublons.mjs` |

## Ce qui se passait

Les trois causes du prompt sont exactes : des listes de mémoire (8 PDF, puis 24, le code en sortait davantage), la vérification de ce qu'on a corrigé et pas de ce qui l'emploie, et ta question qui trouvait les oublis. Rien dans le dépôt ne demandait une liste avec sa commande, ni une relecture qui ne vienne pas de la session elle-même.

**Le rappel du dossier ChatGPT ne t'a jamais servi.** Il sortait avec le code 0 et écrivait sur la sortie d'erreur. La documentation de Claude Code est nette : *« Claude never sees stderr from a hook that exits 0 »*. Il n'a donc jamais rien dit à une session. Et il regardait `docs/pour-chatgpt/NN-*.md` (19 dossiers), une convention remplacée par les 117 `docs/lot-*.md`.

**Le garde de `main` laissait passer une poussée dans un conteneur neuf.** Trouvé au début de ce lot : ce conteneur n'avait pas `node_modules`. Le garde importait la règle des tirets, qui charge TypeScript, avant de lire la commande. Sans dépendances, il plantait avec le code 1, que Claude Code traite comme « laisser faire ». Toute poussée sur `main` passait alors sans niveau, sans verdict, sans rien.

## Ce que dit la documentation de Claude Code

Lue le 17 décembre 2026.

| | Source |
|---|---|
| un crochet qui sort avec 0 : sa sortie d'erreur n'arrive jamais à la session | code.claude.com/docs/en/hooks |
| le code 2 bloque, et sa sortie d'erreur devient la raison ; avant un outil, la session la lit comme motif du refus | code.claude.com/docs/en/hooks |
| tout autre code non nul est une erreur qui ne bloque pas : le geste passe | code.claude.com/docs/en/hooks |
| un crochet de fin de tour qui bloque fait continuer la session ; `stop_hook_active` garde contre la boucle | code.claude.com/docs/en/hooks |
| un skill `context: fork` part dans un nouveau sous-agent, qui ne voit pas la conversation ; `agent` choisit lequel, `background: false` attend son rapport | code.claude.com/docs/en/skills |
| l'agent Explore n'a ni Edit ni Write, mais il a Bash : ce n'est pas une lecture seule garantie par ses outils | code.claude.com/docs/en/sub-agents |
| un skill ajouté en cours de session se lit sans redémarrer | code.claude.com/docs/en/skills |

Constaté en l'employant : `$ARGUMENTS` arrive bien au skill forké (le faux lot plus bas a reçu son dossier).

## La correction

| | |
|---|---|
| le contrôle, au moment de la livraison | `garde-fusion-main.mjs`, après le niveau : un lot de niveau 2 ou 3 sans document `docs/lot-<nom>.md` complet ne part pas sur `main`. Le refus montre le gabarit à remplir |
| sa règle, à part et sans dépendance | `scripts/_document-de-retour.mjs` : les cinq sections, ce que chacune doit porter, le gabarit, et le message du refus |
| la revue | `.claude/skills/revue-des-oublis/SKILL.md`, la seule place où vit sa consigne : sept questions, lecture seule, chaque trouvaille avec son fichier, sa ligne, ce qui a été oublié, et comment le vérifier |
| un garde qui ne sait pas juger ferme | les tirets se chargent à la demande, et une panne du garde rend le code 2 avec « npm ci » |
| la première règle | `CLAUDE.md` : la revue devient son point 5 ; le moment de la livraison et ce qu'aucun contrôle ne tient y sont écrits ; §2 bis porte les cinq sections |
| les renvois | `rappel-racine.mjs` rappelle, avec la racine, ce qu'il faut vérifier ailleurs et la revue ; `_doublons.mjs` renvoie à la première règle |

**Ce que le contrôle voit, et ce qu'il ne voit pas.** Il lit la forme : les sections, une commande et un nombre sur chaque liste, une revue qui dit ce qu'elle a cherché (« rien trouvé » sans ce qui a été cherché est refusé), les deux lignes de la mesure. Il ne juge pas la qualité : une commande peut être la mauvaise, une liste incomplète, une demande mal recopiée. C'est la revue, puis la mesure, qui le disent.

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| **un skill, pas un agent de projet** | `context: fork` donne exactement le second agent demandé, sans la conversation. Un skill s'appelle par son nom et reçoit le dossier du lot ; le dépôt en a déjà un sur ce modèle (`atlas-code-health`). Un agent de `.claude/agents/` aurait demandé une seconde place pour dire comment l'appeler |
| **la lecture seule tient à la consigne** | Explore n'a ni Edit ni Write, mais il garde Bash. La consigne liste ce qu'il peut lancer (lire, chercher, git en lecture, `npm run niveau`, `verifier-memoire`) et lui interdit toute suite |
| **le rappel ChatGPT retiré, pas réaligné** | muet, il n'avertissait personne ; le rendre audible demandait le code 2 à la fin d'un tour, donc bloquer une fin de tour, ce que tu as exclu. Le contrôle utile vit maintenant à la poussée |
| **le contrôle à la poussée, jamais à la fin d'un tour** | une session s'arrête pour poser une question ; elle n'a pas à écrire un document à moitié |
| **seul le document du lot** | le garde ne lit que les `docs/lot-*.md` du diff, jamais les 117 anciens. Un ancien document touché seul ne suffit pas (il n'a pas les sections) ; avec le sien, oui |
| **un lot poussé en plusieurs fois** | le lot se compte depuis la base commune avec `main` (`cheminsDuLot`). Une seconde poussée de code ne porte plus le document déjà sur `main` : elle le retouche pour dire ce qu'elle apporte, ou en écrit un |
| **les documents seuls** | niveau 1 : le contrôle se tait |

## La demande

*« J'ai l'impression qu'à chaque fois, il y a beaucoup d'oublis. Comment on peut faire pour être sûr que lorsque je demande une correction puis une vérification, qu'il n'y ait aucun oubli ? »*

Et dans le prompt du 17 décembre (`docs/prompt-aucun-oubli.md`) : *« Fais que cela ne dépende plus de la mémoire d'une session, ni de moi qui demande « t'es sûr ? ». Applique toi-même la première règle à ce lot : rien en double de ce qui existe déjà. »*

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 20 |
| documents de retour déjà là, que le contrôle ne lit pas | `git ls-tree --name-only origin/main docs/ \| grep -c "^docs/lot-.*\.md$"` | 117 |
| dossiers de l'ancienne convention ChatGPT | `ls docs/pour-chatgpt/[0-9][0-9]-*.md \| wc -l` | 19 |
| crochets branchés après le lot | `grep -o 'scripts/[a-z-]*\.mjs' .claude/settings.json \| sort -u \| wc -l` | 12 (13 avant) |
| gardes qui importent un module du dépôt | `grep -l 'from "\./' scripts/garde-*.mjs` | 4 : batterie, doublons, fusion-main, tirets |
| points d'entrée et écrans atteints | `npm run niveau` | aucun écran ; niveau 2, l'outillage |
| ce qui emploie chaque fichier touché | `git grep -l "<fichier>" -- scripts .claude .github package.json` | voir la section suivante |
| scripts qui nomment `docs/lot-` (un contrôle en double ?) | `git grep -l "docs/lot-" -- scripts` | 6, un seul contrôle : `_document-de-retour.mjs` ; les autres citent un document |
| copies d'`aplatir` dans les rappels | `grep -ln "function aplatir" scripts/*.mjs` | 3 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| le garde de `main` qui plantait sans dépendances | `grep -l 'from "\./' scripts/garde-*.mjs` : `garde-tirets` et `garde-doublons` plantent aussi sans TypeScript, mais ils ne servent qu'à l'écriture et la poussée relit les tirets ; `garde-batterie` n'importe que `verrou-batterie.mjs`, sans dépendance | `git grep -l "garde-fusion-main" -- scripts .claude .github package.json` : `settings.json`, `.claude/rules/testing.md`, `_dernier-verdict.ts`, `_empreinte-des-sources.mjs`, `_tirets.mjs`, `_document-de-retour.mjs`, `test-garde-fusion-main.ts` | `test-garde-fusion-main.ts` : 0 échec, dont un cas neuf sans dépendances (code 2, « npm ci »), rouge sur l'ancien garde (code 1) |
| `tiretsDuLot` déménagé dans `_tirets.mjs` | `git grep -n "tiretsDuLot" -- scripts` : une seule définition | `git grep -l "_tirets" -- scripts .claude` : `_doublons.mjs`, `garde-fusion-main.mjs`, `garde-tirets.mjs`, `test-aucun-tiret.ts`, `test-garde-fusion-main.ts` | `test-aucun-tiret.ts`, `test-garde-tirets.ts`, `test-garde-fusion-main.ts` : 0 échec |
| le contrôle du document de retour | `git grep -l "docs/lot-" -- scripts` : aucun autre contrôle | `git grep -l "_document-de-retour" -- scripts .claude` : `garde-fusion-main.mjs`, `test-garde-fusion-main.ts` | 7 cas de la règle et 6 sur un vrai dossier détaché sur `origin/main` : rouges d'abord (3 sur l'ancien garde), puis verts ; un faux lot de bout en bout (plus bas) |
| le rappel ChatGPT retiré | `for f in $(grep -o 'scripts/[a-z-]*\.mjs' .claude/settings.json \| sort -u); do grep -c "console.error\|process.stderr" $f; done` : les autres crochets parlent en JSON ; leur sortie d'erreur ne sert qu'à une entrée illisible | `git grep -l "rappel-dossier-chatgpt" -- scripts .claude .github package.json` : plus rien | `node scripts/verifier-memoire.mjs`, et `.claude/settings.json` relu comme JSON |
| l'index de `verifier-memoire.mjs` retiré | `git grep -n "pour-chatgpt" -- scripts` : plus aucun contrôle | `git grep -l "verifier-memoire" -- scripts .claude package.json` : `package.json`, `test-numeros-migrations.ts`, le skill de la revue | `test-numeros-migrations.ts` : 0 échec ; `verifier-memoire.mjs` vert |
| `rappel-racine.mjs` renvoyé à la première règle | `git grep -n "invariant 11" -- scripts CLAUDE.md HANDOVER.md TODO.md` : `_doublons.mjs` (corrigé), `HANDOVER.md` et `TODO.md` (corrigés) ; le reste est l'histoire, dans `CHANGELOG.md` et les anciens documents | `git grep -l "rappel-racine" -- scripts .claude` : `settings.json`, `test-rappel-racine.ts` | `test-rappel-racine.ts` : rouge d'abord (2 cas), puis 0 échec ; les quatre autres rappels : 0 échec |
| le renvoi de `_doublons.mjs` | `git grep -n "CE_QU_ON_FAIT" -- scripts` | `git grep -l "_doublons" -- scripts .claude` : `garde-doublons.mjs`, `test-garde-doublons.ts`, `test-pas-de-doublon.ts` | `test-garde-doublons.ts`, `test-pas-de-doublon.ts` : 0 échec, dette inchangée |
| `CLAUDE.md` | `node scripts/verifier-memoire.mjs` : chaque chemin cité existe | lu par chaque session ; `test-rappel-racine.ts` y exige le titre de la première règle | `verifier-memoire.mjs` vert ; `test-rappel-racine.ts` vert |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés.

## Le parcours entier, sur un faux lot

Un dossier détaché sur `origin/main`, une vraie petite correction (l'apostrophe ’ dans un rappel), et un document sans revue ni mesure.

| Étape | Résultat |
|---|---|
| la poussée sur `main` | **refusée**, code 2 : il manque la revue et la mesure, gabarit montré |
| `/revue-des-oublis <le dossier>` | **huit oublis trouvés**, dont deux vrais nombres faux dans le document, le même défaut dans un second rappel, trois copies de la même fonction, et aucun test rouge |
| le document complété | la poussée **acceptée**, code 0 |

La revue a trouvé dans ce faux lot ce que ta question trouvait d'habitude. Le dossier a été retiré.

## La revue indépendante

À remplir après la revue de ce lot.

## Les tests

| Test | Ce qu'il tient | Vu rouge d'abord |
|---|---|---|
| `test-garde-fusion-main.ts`, 7 cas neufs de la règle | le titre exact de chaque section, une liste sans commande ou sans nombre, une revue vague, la mesure, le gabarit refusé tel quel | la règle est neuve |
| `test-garde-fusion-main.ts`, 6 cas sur un dossier détaché | du code sans document refusé (avec plus de 50 anciens documents dans l'arbre), un document incomplet refusé, un complet accepté, un ancien document seul refusé, un ancien avec le sien accepté, des documents seuls acceptés sans verdict | oui, 3 sur l'ancien garde |
| `test-garde-fusion-main.ts`, sans dépendances | le garde ferme la porte, code 2, et dit « npm ci » | oui, code 1 sur l'ancien garde |
| `test-garde-fusion-main.ts`, une seule consigne | la consigne de la revue vit dans le seul skill, forké, et nomme les cinq sections | |
| `test-rappel-racine.ts` | le rappel renvoie à la première règle, à `npm run niveau`, à la revue et au document | oui, 2 cas |

## La mesure

| | |
|---|---|
| trouvé par la revue : 0 | à remplir après la revue |
| trouvé par le patron après livraison : 0 | |

## Ce qui reste ouvert

| | Qui |
|---|---|
| l'apostrophe ’ de ton téléphone : `rappel-panne` ne reconnaît pas « je n’arrive pas », `rappel-racine` pas « n’apparait pas » ; et `aplatir` vit en trois copies, que `test-pas-de-doublon` ne voit pas (il ne lit que `src/`) | un lot à part, inscrit dans `TODO.md` |
| le garde lit l'arbre, pas le commit : un document écrit mais non commité compte, et ne partirait pas. C'est la même limite que pour le code, que le niveau mesure aussi dans l'arbre | inscrit dans `TODO.md` |
| la mesure sur trois lots : si « trouvé par le patron après livraison » ne tombe pas à zéro, la parade ne marche pas, et on te le dit. `grep -H "trouvé par le patron après livraison" docs/lot-*.md` | chaque session qui livre |
| « le dernier dossier ChatGPT ajouté le 9 décembre » : pas vérifiable ici, l'historique de ce conteneur commence le 12 décembre | personne : sans effet, le rappel est retiré |
