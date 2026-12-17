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
| L'annonce « fusion ouverte avec N rouges » | **Trouvé par la revue, corrigé** : muette comme le rappel ChatGPT, elle part désormais dans le champ que la session lit | le texte brut écrit sur la sortie standard | `scripts/garde-fusion-main.mjs` |
| Les pages des documents, avec une barre dans une commande | **Trouvé par la revue, corrigé à la racine** : la page et le contrôle coupaient un tableau chacun à leur façon ; trois pages déjà publiées étaient cassées | les deux façons de couper une ligne, remplacées par une seule | `scripts/_tableau-markdown.mjs` |
| De vrais tests, contre une base montée (ta règle, demandée pendant le lot) | **Inscrite** dans la première règle, point 3 : suites base et suites navigateur des écrans touchés, contre PostgreSQL et Redis montés, sans te demander ; la batterie entière garde ton oui. Le rappel de chaque correction le dit | la phrase du §5 qui mettait sous ton oui « tout ce qui vide la base », suites du lot comprises, et celle du prompt de la vague 2 qui demandait ton oui pour les suites navigateur | `CLAUDE.md`, `scripts/rappel-racine.mjs` |
| Vérifier en lisant le code (ta règle, demandée après la livraison) | **Inscrite et contrôlée** : la première règle, point 4, la dit pour la session, la revue et tout agent délégué ; le rappel de chaque correction aussi. La revue fonde chaque trouvaille sur la ligne lue, dit comment elle a cherché, et met à part ce qu'elle n'a pas pu lire, que la session lit ou joue elle-même. À la poussée sont refusées : une trouvaille tranchée sans rien de lu (« corrigé » seul), « tout est vert » sans la suite qui l'a dit, une recherche sans sa commande, et une revue sans sa ligne « ce qu'elle n'a pas pu vérifier » | la phrase de la revue « une trouvaille dont tu doutes se dit avec son doute », qui laissait une déduction passer pour une trouvaille ; la liste des mots vagues (`VAGUE`), que l'exigence de la commande remplace ; la formule « non vérifié », troisième façon de dire « pas vérifié » | `CLAUDE.md`, `.claude/skills/revue-des-oublis/SKILL.md`, `scripts/_document-de-retour.mjs`, `scripts/rappel-racine.mjs` |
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
| le texte brut de sa sortie standard n'arrive au modèle que pour l'envoi d'un message, l'ouverture d'une session et quelques autres ; avant un outil, il ne va qu'au journal de débogage | code.claude.com/docs/en/hooks |
| avant un outil, `additionalContext` est le champ qui informe le modèle ; `permissionDecision: "allow"` sauterait la demande de permission, et ne s'emploie donc pas pour informer | code.claude.com/docs/en/hooks |
| le code 2 bloque, et sa sortie d'erreur devient la raison ; tout autre code non nul ne bloque pas : le geste passe | code.claude.com/docs/en/hooks |
| un crochet de fin de tour qui bloque fait continuer la session ; `stop_hook_active` garde contre la boucle | code.claude.com/docs/en/hooks |
| un skill `context: fork` part dans un nouveau sous-agent, qui ne voit pas la conversation ; `agent` choisit lequel, `background: false` attend son rapport | code.claude.com/docs/en/skills |
| l'agent Explore n'a ni Edit ni Write, mais il a Bash : ce n'est pas une lecture seule garantie par ses outils | code.claude.com/docs/en/sub-agents |
| un skill ajouté en cours de session se lit sans redémarrer | code.claude.com/docs/en/skills |

Constaté en l'employant : `$ARGUMENTS` arrive bien au skill forké (le faux lot et ce lot ont reçu leur dossier). **Pas vérifié en pratique** : que `additionalContext` arrive au modèle quand le crochet ne pose aucune décision. La documentation donne le champ pour cet événement sans le lier à une décision ; aucune poussée de ce lot n'avait de rouge à annoncer.

## La correction

| | |
|---|---|
| le contrôle, au moment de la livraison | `garde-fusion-main.mjs`, après le niveau : un lot de niveau 2 ou 3 sans document `docs/lot-<nom>.md` complet ne part pas sur `main`. Le refus montre le gabarit à remplir |
| sa règle, à part et sans dépendance | `scripts/_document-de-retour.mjs` : les cinq sections, ce que chacune doit porter, le gabarit, et le message du refus |
| la revue | `.claude/skills/revue-des-oublis/SKILL.md`, la seule place où vit sa consigne : sept questions, lecture seule, chaque trouvaille avec son fichier, sa ligne, ce qui a été oublié, et comment le vérifier |
| un garde qui ne sait pas juger ferme | les tirets se chargent à la demande, et une panne du garde rend le code 2 avec « npm ci » |
| ce qu'il tolère, dit à la session | l'annonce d'un rouge déjà rouge sur `main` part en `additionalContext`, sans décision : la poussée suit le circuit habituel des permissions |
| une ligne de tableau, une seule façon de la couper | `casesDuTableau` (`scripts/_tableau-markdown.mjs`), employée par la page et par le contrôle ; `\|` reste dans sa case et s'affiche comme une barre |
| la première règle | `CLAUDE.md` : la revue devient son point 5 ; le moment de la livraison et ce qu'aucun contrôle ne tient y sont écrits ; §2 bis porte les cinq sections, sans plus se contredire sur le nom, le contenu et le modèle du document |
| les renvois | `rappel-racine.mjs` rappelle ce qu'il faut vérifier ailleurs, le document AVANT la revue, et de compter l'oubli d'un lot déjà livré ; `_doublons.mjs` renvoie à la première règle ; `testing.md`, l'en-tête du garde et les deux prompts en attente disent le contrôle du document |

**Ce que le contrôle voit, et ce qu'il ne voit pas.** Il lit la forme : les sections, une commande et un nombre sur chaque liste, une revue qui dit ce qu'elle a cherché (« rien trouvé » sans ce qui a été cherché est refusé), les deux lignes de la mesure. Il ne juge pas la qualité : une commande peut être la mauvaise, une liste incomplète, une demande mal recopiée. Il ne prouve pas non plus que la revue a tourné. C'est la revue, puis la mesure, qui le disent.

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

Et pendant le lot : *« Je veux également que lorsque tu fais des tests, que tu fasses de vrais tests, que tu montes une base et que tu me fasses de vrais tests, et que cette règle soit inscrite. »* Puis *« Oui »* pour que les suites navigateur des écrans touchés se jouent aussi sans te demander.

Et après la livraison : *« Et je veux qu'à chaque fois, il vérifie en lisant le code et pas en inventant ou en déduisant. »*

Et dans le prompt du 17 décembre (`docs/prompt-aucun-oubli.md`) : *« Fais que cela ne dépende plus de la mémoire d'une session, ni de moi qui demande « t'es sûr ? ». Applique toi-même la première règle à ce lot : rien en double de ce qui existe déjà. »*

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers de la première poussée | `git diff --name-only aaec935 102d39b` | 31 |
| fichiers de la seconde poussée (ta règle « en lisant le code ») | `git diff --name-only 102d39b` | 12 |
| documents de retour déjà là avant le lot, que le contrôle ne lit pas | `git ls-tree --name-only aaec935 docs/ \| grep -c "^docs/lot-.*\.md$"` | 117 |
| dossiers de l'ancienne convention ChatGPT | `ls docs/pour-chatgpt/[0-9][0-9]-*.md \| wc -l` | 19 |
| crochets branchés après le lot | `grep -o 'scripts/[a-z-]*\.mjs' .claude/settings.json \| sort -u \| wc -l` | 12 (13 avant) |
| crochets qui écrivent du texte brut sur la sortie standard | `grep -ln "console\.log(" $(grep -o 'scripts/[a-z-]*\.mjs' .claude/settings.json \| sort -u)` | 0 après le lot (1 avant : `garde-fusion-main`) |
| gardes qui importent un module du dépôt | `grep -l 'from "\./' scripts/garde-*.mjs` | 4 : batterie, doublons, fusion-main, tirets |
| points d'entrée et écrans atteints | `npm run niveau` | 0 écran ; niveau 2, l'outillage |
| ce qui emploie chaque fichier touché | `git grep -l "<fichier>" -- scripts .claude .github package.json` | 7 au plus (`garde-fusion-main`), 0 pour le rappel retiré ; le détail dans la section suivante |
| scripts qui nomment `docs/lot-` (un contrôle en double ?) | `git grep -l "docs/lot-" -- scripts` | 7 (6 écrit à la première poussée : `garde-fusion-main.mjs` oublié), un seul contrôle : `_document-de-retour.mjs`, que le garde appelle ; les autres citent un document |
| documents qui portent une barre échappée dans un tableau | `grep -l '\\\|' docs/*.md` | 5, dont ce document ; 3 autres avaient une page, cassée, régénérée (`doublons-et-rustines`, `lot-whatsapp`, `page-blanche-au-demarrage`) |
| prompts en attente qui décrivent un document de retour | `grep -ln "document de retour\\|lot-.*\.md" docs/prompt-*.md` | 4, dont 2 en attente, repris : `prompt-vague-suivante-doublons`, `prompt-lecture-jpeg` (les deux autres ont servi) |
| copies d'`aplatir` dans les rappels | `grep -ln "function aplatir" scripts/*.mjs` | 3 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| le garde de `main` qui plantait sans dépendances | `grep -l 'from "\./' scripts/garde-*.mjs` : `garde-tirets` et `garde-doublons` plantent aussi sans TypeScript, mais ils ne servent qu'à l'écriture et la poussée relit les tirets ; `garde-batterie` n'importe que `verrou-batterie.mjs`, sans dépendance | `git grep -l "garde-fusion-main" -- scripts .claude .github package.json` : `settings.json`, `.claude/rules/testing.md`, `_dernier-verdict.ts`, `_empreinte-des-sources.mjs`, `_tirets.mjs`, `_document-de-retour.mjs`, `test-garde-fusion-main.ts` | `test-garde-fusion-main.ts` : 0 échec, dont un cas neuf sans dépendances (code 2, « npm ci »), rouge sur l'ancien garde (code 1) |
| l'annonce du garde, passée en `additionalContext` | `grep -ln "console\.log(" $(grep -o 'scripts/[a-z-]*\.mjs' .claude/settings.json \| sort -u)` : plus aucun crochet n'écrit de texte brut ; le délégué (`-C`) renvoie la sortie du garde visé telle quelle, donc le même JSON | `git grep -n "Fusion ouverte" -- scripts` : le garde et sa suite | `test-garde-fusion-main.ts` : le cas « OUVRE la fusion, en le disant » exige désormais le JSON ; rouge d'abord (« n'est pas du JSON »), puis vert |
| la porte « appelé directement » retirée du garde | `git grep -n "APPELE_DIRECTEMENT" -- scripts` : plus rien | `git grep -n 'from "./garde-fusion-main' -- scripts` : personne ne l'importe | `test-garde-fusion-main.ts` : 0 échec ; `node --check` |
| `tiretsDuLot` déménagé dans `_tirets.mjs` | `git grep -n "tiretsDuLot" -- scripts` : une seule définition | `git grep -l "_tirets" -- scripts .claude` : `_doublons.mjs`, `garde-fusion-main.mjs`, `garde-tirets.mjs`, `test-aucun-tiret.ts`, `test-garde-fusion-main.ts` | `test-aucun-tiret.ts`, `test-garde-tirets.ts`, `test-garde-fusion-main.ts` : 0 échec |
| le contrôle du document de retour | `git grep -l "docs/lot-" -- scripts` : aucun autre contrôle | `git grep -l "_document-de-retour" -- scripts .claude` : `garde-fusion-main.mjs`, `test-garde-fusion-main.ts` | 7 cas de la règle et 6 sur un vrai dossier détaché sur `origin/main` : rouges d'abord (3 sur l'ancien garde), puis verts ; un faux lot de bout en bout (plus bas) |
| une seule façon de couper un tableau (`casesDuTableau`) | `git grep -n "function cases\b\\|slice(1, -1).split" -- scripts` : 0, plus aucune coupe à part ; `grep -l '\\\|' docs/*.md` : 3 pages cassées, régénérées, et leur diff ne touche que ces lignes | `git grep -l "_tableau-markdown\\|md-en-page" -- scripts .github package.json .claude` : `_document-de-retour.mjs`, `md-en-page.mjs` | `test-tableau-markdown.ts` (neuf) : rouge d'abord (4 cases au lieu de 3, et la page qui coupe seule), puis vert ; `test-garde-fusion-main.ts` : 0 échec |
| le rappel ChatGPT retiré | `for f in $(grep -o 'scripts/[a-z-]*\.mjs' .claude/settings.json \| sort -u); do grep -c "console.error\\|process.stderr" $f; done` : les autres crochets parlent en JSON ; leur sortie d'erreur ne sert qu'à une entrée illisible | `git grep -l "rappel-dossier-chatgpt" -- scripts .claude .github package.json` : plus rien | `node scripts/verifier-memoire.mjs`, et `.claude/settings.json` relu comme JSON |
| l'index de `verifier-memoire.mjs` retiré | `git grep -n "pour-chatgpt" -- scripts` : plus aucun contrôle | `git grep -l "verifier-memoire" -- scripts .claude package.json` : `package.json`, `test-numeros-migrations.ts`, le skill de la revue | `test-numeros-migrations.ts` : 0 échec ; `verifier-memoire.mjs` vert |
| `rappel-racine.mjs` : la première règle, de vrais tests contre une base montée, le document avant la revue, la mesure | `git grep -n "invariant 11" -- scripts CLAUDE.md HANDOVER.md TODO.md PROJECT_STATE.md` : `_doublons.mjs`, `HANDOVER.md`, `TODO.md`, `PROJECT_STATE.md` corrigés ; le reste est l'histoire, dans `CHANGELOG.md` et les anciens documents | `git grep -l "rappel-racine" -- scripts .claude` : `settings.json`, `test-rappel-racine.ts` | `test-rappel-racine.ts` : rouge d'abord (2 cas, puis 1 pour l'ordre et la mesure, puis 1 pour la base montée), puis 0 échec ; les quatre autres rappels : 0 échec ; le rappel joué pour de vrai sur « corrige le bouton, il ne marche pas » |
| le renvoi de `_doublons.mjs` | `git grep -n "CE_QU_ON_FAIT" -- scripts` | `git grep -l "_doublons" -- scripts .claude` : `garde-doublons.mjs`, `test-garde-doublons.ts`, `test-pas-de-doublon.ts` | `test-garde-doublons.ts`, `test-pas-de-doublon.ts` : 0 échec, dette inchangée |
| le dossier détaché du test, posé dans un cas | `git grep -n "worktree\", \"add" -- scripts/test-garde-fusion-main.ts` : l'autre (ligne de la session `-C`) était déjà dans un cas | la suite elle-même, jouée par `npm test` | `test-garde-fusion-main.ts` : 0 échec, et `git worktree list` n'en garde aucun |
| le contrôle : une décision de la revue sans rien de lu, « ce qui y a été joué » sans la suite, une recherche sans sa commande, la ligne de ce que la revue n'a pas pu vérifier | `git grep -n "UNE_COMMANDE" -- scripts` : la même exigence (des accents graves) que pour les listes, une seule expression ; la règle d'aujourd'hui jouée sur le document d'avant, `git show 102d39b:docs/lot-aucun-oubli.md` : 8 décisions sans rien de lu (l'ancienne règle n'en voyait que 7, « rien ne… » lui échappait), 6 recherches sans commande, réécrites | `git grep -l "manquesDuDocument\|retourDuLot\|LIGNE_NON_VERIFIE" -- scripts .claude` : `garde-fusion-main.mjs`, `test-garde-fusion-main.ts` | `test-garde-fusion-main.ts` : cinq cas neufs, rouges d'abord (deux, puis quatre), puis 0 échec ; `manquesDuDocument` sur ce document : `[]` |
| la consigne de la revue : lire, citer, et ce qui n'a pas été lu à part | `git grep -n "avec son doute" -- scripts .claude CLAUDE.md docs/prompt-*.md` : plus que la suite qui le refuse (`test-garde-fusion-main.ts:1222`) ; la consigne vit dans le seul skill | `git grep -l "revue-des-oublis" -- scripts .claude CLAUDE.md HANDOVER.md` : `CLAUDE.md`, `HANDOVER.md`, `_document-de-retour.mjs`, `rappel-racine.mjs` et sa suite, `test-garde-fusion-main.ts` | `test-garde-fusion-main.ts` : le cas de la consigne exige la colonne de la ligne lue, la section à part et la ligne que la règle exige, rouge d'abord (deux fois) ; `test-rappel-racine.ts` |
| le rappel de chaque correction : vérifier en lisant le code | `grep -n -i "lisant\|fichier:ligne" scripts/rappel-*.mjs` : le seul rappel qui dit la première règle est `rappel-racine.mjs` | `git grep -l "rappel-racine" -- scripts .claude` : `settings.json`, `test-rappel-racine.ts` | `test-rappel-racine.ts` : un cas neuf, rouge d'abord, puis 0 échec ; le rappel joué pour de vrai sur « corrige le bouton du planning, il ne marche pas » |
| `CLAUDE.md` : la règle de lecture, une seule formule d'aveu, la ligne de la revue | `grep -n "non vérifié" CLAUDE.md` : plus que « une commande non vérifiée » (§3 bis), qui dit autre chose ; `grep -n "pas vérifi" CLAUDE.md .claude/rules/*.md` : « pas vérifié » et « pas vérifiable ICI », que le contrôle accepte tous deux | lu par chaque session ; `test-rappel-racine.ts` exige le titre de la première règle | `node scripts/verifier-memoire.mjs` vert ; `test-rappel-racine.ts` vert |
| `CLAUDE.md`, `testing.md`, les prompts en attente, ta règle des vrais tests | `node scripts/verifier-memoire.mjs` : chaque chemin cité existe ; `grep -n "docs/<nom\\|rien d'autre :\\|est le modèle" CLAUDE.md` : plus de contradiction ; `grep -rn "navigateur.*oui\\|vide la base" CLAUDE.md .claude/rules docs/prompt-*.md` : la phrase du §5 et le point 4 du prompt de la vague 2, qui mettaient les suites du lot sous ton oui, réécrits ; les autres lignes trouvées parlent d'autre chose (ne rien jouer pendant une batterie, les gestes qui effacent tes données, le prompt de la vague 1, qui a servi) | lu par chaque session ; `test-rappel-racine.ts` exige le titre de la première règle | `verifier-memoire.mjs` vert ; `test-rappel-racine.ts` vert |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés, `test-pas-de-pansement.ts` à 0.

## Le parcours entier, sur un faux lot

Un dossier détaché sur `origin/main`, une vraie petite correction (l'apostrophe ’ dans un rappel), et un document sans revue ni mesure.

| Étape | Résultat |
|---|---|
| la poussée sur `main` | **refusée**, code 2 : il manque la revue et la mesure, gabarit montré |
| `/revue-des-oublis <le dossier>` | **huit oublis trouvés**, dont deux vrais nombres faux dans le document, le même défaut dans un second rappel, trois copies de la même fonction, et aucun test rouge |
| le document complété | la poussée **acceptée**, code 0 |

La revue a trouvé dans ce faux lot ce que ta question trouvait d'habitude. Le dossier a été retiré.

## La revue indépendante

Jouée deux fois, chaque fois une fois la demande, les inventaires et « ce que chaque modification peut casser ailleurs » écrits. Chaque trouvaille a été relue dans le code avant d'être corrigée ou écartée.

**La première revue**, sur le lot livré. Ce qu'elle a cherché porte la commande de son propre rapport.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les prompts en attente, contre le nom que le garde lit (`grep -n "docs/.*\.md" docs/prompt-*.md`) | le prompt de la vague 2 fait écrire `docs/vague-<n>-<domaine>.md` : la vague aurait été refusée ; sa colonne « ce qui a été rejoué » doublait la section « ailleurs » ; sa page disait encore « invariant 11 » | vrai, lu dans `docs/prompt-vague-suivante-doublons.md:62` (« `docs/vague-<n>-<domaine>.md` ») contre `scripts/_document-de-retour.mjs` (`MOTIF_DOCUMENT = /^docs\/lot-[^/]+\.md$/`) : `docs/lot-vague-<n>-<domaine>.md`, les cinq sections, la colonne remplacée par la section, la page régénérée |
| les commandes des inventaires, rejouées (`git diff --name-only origin/main...HEAD \| wc -l`, et `manquesDuDocument` sur ce document) | deux cases « Nombre » sans chiffre, que mon propre contrôle refusait ; « 20 fichiers » quand la commande en rendait 21 | vrai, lu par `manquesDuDocument` joué sur ce document (deux manques « n'a pas son nombre ») et `git diff --name-only origin/main...HEAD \| wc -l` (21) : corrigé, et le compte refait à la fin du lot |
| la façon de couper un tableau (`grep -n split scripts/md-en-page.mjs`) | la page coupait sur chaque barre, le contrôle respectait `\|` : la règle écrite dans `CLAUDE.md` cassait la page du document | vrai, lu dans `scripts/md-en-page.mjs:128` (`l.slice(1, -1).split("\|")`) et `docs/lot-whatsapp.html` (une case `"sms" \` coupée en deux) ; mon `cases()` disait faux (« comme les coupe le rendu »). Corrigé à la racine : une seule fonction, rouge d'abord ; trois pages déjà publiées réparées |
| la sortie de chaque crochet branché (`grep -n "console.log\\|process.stdout.write" scripts/garde-fusion-main.mjs`) | l'annonce « fusion ouverte avec N rouges » partait en texte brut avec le code 0 : muette, le défaut même du rappel retiré, que ma recherche manquait (je ne cherchais que la sortie d'erreur) | vrai, lu dans `scripts/garde-fusion-main.mjs:337` (`console.log(` puis `process.exit(0)`) et dans la documentation (code.claude.com/docs/en/hooks : le texte brut d'avant un outil ne va qu'au journal) : passée en `additionalContext`, rouge d'abord |
| l'ordre que donnent le rappel et `HANDOVER.md` | le rappel disait la revue PUIS le document ; la revue lit pourtant le document | vrai, lu par `sed -n 120,130p scripts/rappel-racine.mjs` (« le skill `revue-des-oublis`, puis le document de retour ») contre la ligne que ce lot venait d'écrire dans `HANDOVER.md` (« écrire ces trois sections AVANT de la lancer ») : le rappel dit le document d'abord, et sa suite le tient |
| ce qui fait tenir la mesure sans mémoire (`grep -n "patron après livraison" scripts/*.mjs`) | rien ne rappelait de compter un oubli signalé sur un lot livré, au moment où il le signale | vrai, `grep -n "patron après livraison" scripts/*.mjs` ne rendait rien : le rappel de la racine, qui part à ce moment-là, le dit ; sa suite le tient |
| les contradictions de `CLAUDE.md` §2 bis | trois : le nom (`docs/<nom-du-lot>.md` contre `docs/lot-<nom>.md`), « et rien d'autre » contre « en plus », deux modèles | vrai, lu par `sed -n 498,565p CLAUDE.md` (« `docs/<nom-du-lot>.md` », « et rien d'autre », deux modèles : `lot-2-securite-verdict.md` et `lot-aucun-oubli.md`, et un second « noir sur blanc ») et `grep -n "5. \*\*Ce qui a été dit" CLAUDE.md` (le premier, ligne 494) : un nom, un contenu, un modèle, et les deux « noir sur blanc » fondus en un |
| les descriptions du garde (`grep -n "document" .claude/rules/testing.md`, `sed -n 16,30p scripts/garde-fusion-main.mjs`) | ni `testing.md` ni l'en-tête du garde ne disaient le contrôle du document | vrai, lu dans `.claude/rules/testing.md:57-59` et `scripts/garde-fusion-main.mjs:16-30` (quatre points, aucun document) : les deux le disent |
| le code mort (`grep -n "^export"` et les importeurs du garde) | la porte « appelé directement » n'existait que pour un export parti avec ce lot | vrai, `grep -n "^export" scripts/garde-fusion-main.mjs` et `git grep -n 'from "./garde-fusion-main'` ne rendaient rien : la porte `APPELE_DIRECTEMENT` retirée |
| la mise en page de `CLAUDE.md` | la ligne vide qui suivait l'invariant 11 partie avec lui : le paragraphe suivant se collait au point 10 | vrai, lu dans `CLAUDE.md:124-125` (« **Ce qui ne dépend pas de la bonne volonté** » collé au point 10) : la ligne vide remise |
| les renvois à l'invariant 11 (`git grep -n "invariant 11" -- PROJECT_STATE.md TODO.md`) | `PROJECT_STATE.md` y renvoyait encore | vrai, `git grep -n "invariant 11" -- PROJECT_STATE.md` rendait la ligne 21 : corrigé comme `TODO.md` |
| le prompt de la lecture du JPEG, en attente (`sed -n 64p docs/prompt-lecture-jpeg.md`) | il décrivait le document sans les cinq sections | vrai, lu dans `docs/prompt-lecture-jpeg.md:64` (« un verdict par point, ce que la correction a supprimé, les chiffres exacts de la batterie », sans les sections) : le prompt les dit |
| la suite en intégration continue (`grep -n "pull_request\\|fetch-depth" .github/workflows/ci.yml`) | le dossier détaché sur `origin/main` se posait hors d'un cas : sans `origin/main`, toute la suite plantait sans dire pourquoi | vrai, lu dans `scripts/test-garde-fusion-main.ts:1197` (`worktree add` avant le `try`, hors d'un `cas`) et `.github/workflows/ci.yml:6` (`pull_request`) : il se pose dans un cas, et un échec dit quoi faire. Pas vu rouge : il faudrait retirer `origin/main` du dépôt |
| ce qui tourne hors du `try` du garde | lire la commande et le dossier visé peut lever, et rendrait 1 | écarté, lu dans `scripts/_niveau-de-risque.mjs:380-412` (`poussseVersMain` et `dossierDeLaCommande` : des expressions régulières sur `String(commande)`) et `scripts/garde-fusion-main.mjs:74-80` (`git()` rend `null` au lieu de lever) : rien n'y lève ; et les imports du garde ne demandent aucune dépendance (le cas « sans dépendances » le prouve) |

**La seconde revue**, sur ta règle « en lisant le code ». Sa consigne avait déjà la colonne de la ligne lue et la liste à part de ce qu'elle n'a pas pu vérifier. Les lignes citées sont celles de la version qu'elle a relue, avant correction.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| l'aveu que le dépôt dicte (`grep -n "non vérifié\\|pas vérifié\\|vérifiable ICI" CLAUDE.md .claude/rules/regarder-l-ecran.md`) | le contrôle n'acceptait que « pas vérifié » ; ma règle écrivait « non vérifié », et l'invariant 10 dicte « pas vérifiable ICI » : une session qui suivait la règle était refusée | vrai, lu dans `scripts/_document-de-retour.mjs:184` (`/^pas v[ée]rifi[ée]/i`, que « vérifiable » ne passe pas) et `CLAUDE.md:60` (« non vérifié ») : une seule formule, « pas vérifié » (point 3), et le contrôle accepte aussi « pas vérifiable ICI » ; rouge d'abord |
| « rien » dans la règle (`git grep -n "rien" -- scripts/_document-de-retour.mjs`) | « rien ne rappelait… » passait pour « rien trouvé » : sa décision échappait au contrôle ; huit décisions sans rien de lu, pas sept | vrai, lu dans `scripts/_document-de-retour.mjs:197` (`/^rien\b/i`), et compté avec la règle corrigée sur `git show 102d39b:docs/lot-aucun-oubli.md` : 8. « rien » ne vaut plus que seul ou suivi d'une ponctuation ; rouge d'abord ; « sept » corrigé dans `CHANGELOG.md` et `ARCHITECTURE.md` |
| ce qui reprend la première règle (`grep -n -i "lisant\\|déduis\\|fichier:ligne" scripts/rappel-racine.mjs scripts/test-rappel-racine.ts`) | le rappel qui part à chaque correction ne portait pas la règle : « à chaque fois » ne tenait que par la prose | vrai, lu dans `scripts/rappel-racine.mjs:124-136` (« Et rien d'oublié », sans un mot de la lecture) : le rappel la dit, `test-rappel-racine.ts` l'exige, rouge d'abord |
| où va ce que la revue n'a pas pu vérifier (`git grep -n -i "pas pu vérifier" -- CLAUDE.md HANDOVER.md scripts`) | nulle part : un soupçon sorti des trouvailles disparaissait sans bruit | vrai, la commande ne rendait que la suite du garde : la ligne « ce qu'elle n'a pas pu vérifier » de la revue, exigée à la poussée (`LIGNE_NON_VERIFIE`), que la session tranche en lisant ou en jouant ; la consigne, `CLAUDE.md` et `HANDOVER.md` le disent ; rouge d'abord |
| les commandes des inventaires, rejouées (`git ls-tree --name-only origin/main docs/ \| grep -c "^docs/lot-.*\.md$"`, `git grep -l "docs/lot-" -- scripts`) | « sept » ne sortait pas de sa commande ; 117 était devenu 118 (ce document) ; 6 était 7 dès la première poussée ; les 31 fichiers ne se retrouvaient plus depuis `origin/main` ; cet ajout n'était inventorié nulle part | vrai, rejouées : 118, 7, 0. Les commandes partent du commit d'avant le lot (`aaec935`) et de la première poussée (`102d39b`), le compte de huit sort de la règle, et cet ajout a sa ligne |
| ce que §2 bis dit de « ce qui y a été joué » (`git diff HEAD -- CLAUDE.md`) | on n'apprenait qu'au refus que la colonne nomme la suite | vrai, lu dans `CLAUDE.md:562` (« et ce qui y a été joué », sans plus) : §2 bis et l'en-tête du gabarit le disent |
| un doublon de la règle de lecture (`grep -n "Chercher avant d'affirmer\\|On REGARDE l'écran\\|non vérifié" CLAUDE.md`) | la règle écrite sans renvoi vers l'invariant 10 et le §5 ter, avec une troisième formule d'aveu | vrai en partie, lu dans `CLAUDE.md:143-148` (l'invariant 10 : un écran, on l'ouvre) et `CLAUDE.md:1514` (§5 ter : chercher avant de dire impossible) : deux cas de la même exigence, pas une seconde version. La règle renvoie à l'invariant 10 et prend la formule du point 3 |
| la colonne de ce qu'elle a cherché (`sed -n 194,196p scripts/_document-de-retour.mjs`) | une recherche sans sa commande passait, quand la consigne l'exige | vrai, lu dans `scripts/_document-de-retour.mjs:195` (`VAGUE(r[0])` : un mot vague refusé, une phrase sans commande acceptée) : le contrôle exige la commande ou le fichier lu, et `VAGUE` est supprimé ; six recherches de la première revue reprennent la commande de son propre rapport, relu dans la transcription |
| ce qu'elle n'a pas pu vérifier | les suites (sa consigne lui interdit de les jouer) ; `manquesDuDocument` sur ce document ; les rouges d'abord de `CHANGELOG.md` | joué : `npx tsx scripts/test-garde-fusion-main.ts` et `test-rappel-racine.ts`, 0 échec ; `manquesDuDocument` : `[]` ; les rouges, vus avant chaque correction (cinq cas de la règle, un du rappel) |

## Les tests

| Test | Ce qu'il tient | Vu rouge d'abord |
|---|---|---|
| `test-garde-fusion-main.ts`, 7 cas neufs de la règle | le titre exact de chaque section, une liste sans commande ou sans nombre, une revue vague, la mesure, le gabarit refusé tel quel | la règle est neuve |
| `test-garde-fusion-main.ts`, 6 cas sur un dossier détaché | du code sans document refusé (avec plus de 50 anciens documents dans l'arbre), un document incomplet refusé, un complet accepté, un ancien document seul refusé, un ancien avec le sien accepté, des documents seuls acceptés sans verdict | oui, 3 sur l'ancien garde |
| `test-garde-fusion-main.ts`, sans dépendances | le garde ferme la porte, code 2, et dit « npm ci » | oui, code 1 sur l'ancien garde |
| `test-garde-fusion-main.ts`, l'annonce d'un rouge toléré | elle part en `additionalContext`, sans décision | oui, « n'est pas du JSON » |
| `test-garde-fusion-main.ts`, une seule consigne | la consigne de la revue vit dans le seul skill, forké, nomme les cinq sections, exige la ligne lue, et envoie ce qui n'a pas pu l'être dans la ligne que la règle exige | oui, deux fois |
| `test-garde-fusion-main.ts`, ce qui a été lu | une trouvaille « corrigé » ou « écarté » sans ligne ni commande est refusée, « rien ne… » compris ; « ce qui y a été joué » nomme la suite, ou dit « pas vérifié » ou « pas vérifiable ICI » ; une recherche dit sa commande ; la ligne « ce qu'elle n'a pas pu vérifier » est exigée, et tranchée | oui, 2 cas, puis 4 |
| `test-rappel-racine.ts`, la lecture | le rappel dit de vérifier en lisant le code, de citer `fichier:ligne`, et « pas vérifié » | oui |
| `test-tableau-markdown.ts` (neuf) | une barre échappée reste dans sa case de la page, et la page comme le contrôle coupent par `casesDuTableau` | oui, 2 cas sur 4 |
| `test-rappel-racine.ts` | le rappel renvoie à la première règle, à `npm run niveau`, à la base montée et aux suites navigateur, au document AVANT la revue, et à la ligne de la mesure | oui, 2 cas, puis 1, puis 1 |

## La batterie

Niveau 2 (l'outillage, aucun écran) : `npm run verifier:avant-fusion`, sur ton oui, contre PostgreSQL et Redis montés dans ce conteneur (`source scripts/monter-base-locale.sh`).

| Étape | Résultat |
|---|---|
| Types, lint, mémoire du dépôt | verts |
| Suites du dépôt | 727 sur 727 |
| Suites navigateur | aucune : le lot n'atteint aucun écran |

Puis ta règle des vrais tests, inscrite dans le rappel : ce qui a bougé depuis ce verdict, rejoué seul sur la même base (`npx tsx scripts/verifier-ce-qui-a-bouge.ts`) : types et lint verts, 727 suites base sur 727.

Puis la seconde poussée, ta règle « en lisant le code », rejouée de même sur la base montée (`npx tsx scripts/verifier-ce-qui-a-bouge.ts`) : types, lint et atelier verts, 727 suites base sur 727, « la fusion est ouverte au niveau 2 ».

## La mesure

| | |
|---|---|
| trouvé par la revue : 21 | 22 trouvailles en deux revues : 14 à la première (13 vraies et corrigées, 1 écartée), 8 à la seconde (vraies et corrigées, dont une en partie) |
| trouvé par le patron après livraison : 0 | |

## Ce qui reste ouvert

| | Qui |
|---|---|
| l'apostrophe ’ de ton téléphone : `rappel-panne` ne reconnaît pas « je n’arrive pas », `rappel-racine` pas « n’apparait pas » ; et `aplatir` vit en trois copies, que `test-pas-de-doublon` ne voit pas (il ne lit que `src/`) | un lot à part, inscrit dans `TODO.md` |
| le garde lit l'arbre, pas le commit : un document écrit mais non commité compte, et ne partirait pas. C'est la même limite que pour le code, que le niveau mesure aussi dans l'arbre | inscrit dans `TODO.md` |
| `additionalContext` sans décision, avant un outil : le champ est documenté, son arrivée au modèle sans décision ne l'est pas. À regarder la première fois qu'une poussée annonce un rouge toléré | la session qui la verra |
| la mesure sur trois lots : si « trouvé par le patron après livraison » ne tombe pas à zéro, la parade ne marche pas, et on te le dit. `grep -H "trouvé par le patron après livraison" docs/lot-*.md` | chaque session qui livre |
| « le dernier dossier ChatGPT ajouté le 9 décembre » : pas vérifiable ici, l'historique de ce conteneur commence le 12 décembre | personne : sans effet, le rappel est retiré |
