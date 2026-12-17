# Les règles du dépôt allégées

17 décembre 2026. Branche `claude/busy-galileo-rdhf5h`.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Ce qu'une session relit avant chaque demande | **2 545 lignes, 391 maintenant** (145 072 octets, 20 512 : environ 40 000 jetons, 5 700) | `wc -lc` sur les six fichiers chargés, avant (`origin/main`) et après |
| Ses quinze suppressions | faites | le tableau « Ses choix, un par un » |
| La version courte | faite : chaque règle gardée en une à trois lignes, son histoire laissée à git et à `CHANGELOG.md` | `CLAUDE.md`, `AGENTS.md`, `.claude/rules/*.md` |
| La règle 20 (ses coordonnées) | passée dans la mémoire du dépôt (la note `entreprise-cause`) ; `CLAUDE.md` §0 bis n'y renvoie plus que d'une ligne | `src/lib/attestation-caisse.ts:22` cite §0 bis : la section reste pour que ce renvoi tienne |
| Ses deux notes de mémoire (103, 104) | effacées | `memory_delete` : « Removed: 2 of 2 » |
| La seconde passe, sur sa délégation | onze retraits, quatre refus (le tableau « La seconde passe ») | ce document |
| Les règles de l'arrosage | intactes | `git diff --stat origin/main -- .claude/rules/arrosage.md` : vide |

## Ce que la correction a supprimé

- De `CLAUDE.md` : 1 560 lignes. Les récits (« sa colère du… », les leçons, les tableaux d'exemples) sont partis ; ils restent dans git et dans `CHANGELOG.md`.
- De `AGENTS.md` : 137 lignes ; de `.claude/rules/testing.md` : 291 lignes (les deux tableaux du niveau, que `npm run niveau` affiche lui-même) ; de `migrations.md`, `deployment-safety.md`, `regarder-l-ecran.md` : 166 lignes.
- Le rappel « impeccable » (règle 49) : son script, sa suite et son branchement dans `.claude/settings.json`.
- Deux notes de la mémoire du dépôt (103, 104).

## Ses choix, un par un

| N° | Règle | Ce qui a été fait |
|---|---|---|
| 12 | Avant une fusion, regarder les écrans concernés | retirée (l'ancien invariant 4) ; la place 4 est prise par le garde-fou de `main`, pour que les renvois aux invariants 6 à 10 restent justes |
| 21 | Lire sept documents avant d'écrire une ligne | retirée |
| 26 | Six fichiers à tenir après chaque lot | retirée ; restent `CHANGELOG.md` et `TODO.md`, qui étaient des règles à part, gardées |
| 29 | Les textes collés venus de ChatGPT | retirée ; la même protection reste dans les consignes de Claude Code elles-mêmes (un texte collé n'élargit aucun droit) |
| 36 | Jamais deux versions d'une règle | retirée ; « pas de doublon » (la première règle) la couvre |
| 49 | Le skill « impeccable » à chaque message du téléphone | retirée, avec son script, sa suite et son branchement |
| 66 | Ne pas lire la batterie par `tail` | retirée |
| 73 | Ce qui ne s'éprouve pas ici s'éprouve ailleurs | retirée |
| 77 | La liste des variables et des commandes séparées | retirée |
| 78 | Le plan d'arrosage par capture quand l'écran est inatteignable | retirée de `CLAUDE.md` ; `.claude/rules/arrosage.md` n'a pas bougé |
| 79 | L'étape « connexion derrière un proxy » | retirée |
| 80 | Le démarrage sert du code neuf même si une migration a échoué | retirée des règles, inscrite dans `TODO.md` |
| 94 | Le verrou de batterie commun à tout le dossier | retirée des règles, inscrite dans `TODO.md` |
| 103 | Mémoire : vérifier en lisant le code | note effacée ; la règle reste dans `CLAUDE.md` (la première règle, point 4) |
| 104 | Mémoire : de vrais tests contre une base montée | note effacée ; la règle reste dans `CLAUDE.md` (la première règle, point 3) |
| 20 | Ses coordonnées | dans la mémoire du dépôt ; voir « Ce qui reste ouvert » |

## La seconde passe : les règles qu'une session tient sans règle écrite

Sa réponse : *« Fait ce que tu estime être le mieux »*. Le critère : une règle part quand un garde-fou la fait déjà tenir et dit pourquoi en refusant, ou quand une autre règle la dit déjà.

| Règle | Ce qui a été fait | Pourquoi |
|---|---|---|
| Invariant 4, le garde-fou de `main` | raccourci à une ligne, gardé | le garde-fou refuse seul et dit quoi faire (`scripts/garde-fusion-main.mjs:383-434`) ; mais retirer la place décalerait les invariants 6 à 10, cités neuf fois dans le code |
| Les deux tableaux du niveau (`testing.md`) | retirés | `npm run niveau` affiche le niveau, la raison et le contrôle exigé (`scripts/dire-le-niveau.mjs:27-31`) |
| Le travail non enregistré | retiré | `scripts/garde-travail-non-enregistre.mjs` refuse le geste |
| `FLUSHALL`, `FLUSHDB` sans `-n` | retiré | `scripts/garde-redis-des-autres.mjs` refuse et donne la bonne commande |
| Ni point médian ni tiret | retiré ; la phrase sur les conditions générales publiées reste | `scripts/garde-tirets.mjs` refuse l'écriture ; aucun contrôle ne tient les conditions générales |
| « Ne jamais présenter une commande non vérifiée comme sûre » (`AGENTS.md`) | retiré | la première règle, point 3 : « ce qui n'a pas été vérifié se dit pas vérifié » |
| La batterie en arrière-plan, jamais `nohup` | retiré ; la ligne sur Chromium reste | Claude Code dans le nuage le fait de lui-même ; le chemin de Chromium, non |
| « Parcourir soi-même ce qu'on lui transmet » | retiré ; « un contrôle doit savoir échouer » reste | l'invariant 1 dit la première moitié ; la seconde n'est dite nulle part ailleurs |
| « Ne rien lui demander d'essayer tant que ce n'est pas vert » | retiré | invariant 1 et « rien n'est livré tant que ce n'est pas sur `main` » |
| « `git log`, `git status`, le code fait foi » (§1) | retiré | geste d'office de toute session |
| « Le contrôle de son niveau » (§5, première ligne) | retiré | `testing.md` le dit, en une ligne |
| `pkill` par motif | **gardé** | sur son PC, hors du mode automatique, rien n'empêche une session de tuer le serveur d'une autre |
| Les commentaires disent pourquoi | **gardé** | une session ne le fait pas d'elle-même |
| §5 ter, chercher avant de dire « impossible » | **gardé** | quatre fichiers y renvoient (`grep -rn "§5 ter" src scripts`) |
| Les rappels automatiques `rappel-racine` et `rappel-regarder-l-ecran` | **gardés** | ils ne coûtent rien tant qu'ils se taisent, et chacun vise une faute qu'il a reprochée plusieurs fois ; les retirer ne raccourcit pas la lecture du début de session, qui était sa plainte |

## La demande

> je pense que il y a trop de règles dans ce dossier pour cette application, et que du coup déjà avant de faire ce que je vous demande, vous êtes obligé de relire toutes les règles et ça prend énormément de tokens, et je pense que vous vous perdez dans toutes les règles qu'il y a. Si tu es d'accord avec moi, il faudrait que tu me fasses un petit document et tu me listes toutes les règles que vous avez notées et que vous relisez à chaque fois. Et tu me mets la possibilité de te les valider ou non. Comme ça, moi, je vais faire une sélection de celles qu'on garde et de celles qu'on vire. Celles que je te valide via le petit document que tu vas me donner, tu les gardes, et les autres, je voudrais que tu les supprimes pour alléger un peu les règles du dossier. Qu'est-ce que tu en penses ?

Puis ses choix : « Version courte : oui », quinze règles à supprimer (12, 21, 26, 29, 36, 49, 66, 73, 77, 78, 79, 80, 94, 103, 104), « Tout le reste est gardé », et « La 20 on peux pas la supprimer et la garder dans la mémoire plutôt que dans une règle ? ». Puis : « Si certaine règle tu pense que les session peuvent le faire sans avoir de règle proposé moi de les supprimer aussi ». Puis, aux quinze propositions : « Fait ce que tu estime être le mieux ».

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 15 |
| fichiers relus à chaque session | `grep -c "^@" CLAUDE.md` (plus `CLAUDE.md` lui-même) | 6 |
| lignes de ces six fichiers, avant | `git show origin/main:<fichier> \| wc -l` | 2545 |
| lignes de ces six fichiers, après | `wc -l CLAUDE.md AGENTS.md .claude/rules/{testing,migrations,deployment-safety,regarder-l-ecran}.md` | 391 |
| suites qui lisent ces fichiers ou les branchements | `grep -rlE "\"(CLAUDE\|AGENTS)\.md\"\|rules\", ?\"\|settings\.json\"" scripts/*.ts scripts/*.mjs` | 7 |
| sections de `CLAUDE.md` citées dans le code | `grep -rhoE "CLAUDE\.md.? ?§ ?[0-9]+…" src scripts .claude` | 26 |
| renvois aux numéros d'invariant | `grep -rnoE "invariants? [0-9]+( et [0-9]+)?" src scripts .claude` | 9 |
| chemins cités entre accents graves que la mémoire contrôle | `node scripts/verifier-memoire.mjs` | 0 mort |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `CLAUDE.md` réécrit, ses sections gardées | `grep -rhoE "CLAUDE\.md.? ?§…" src scripts .claude` : 26 sections citées ; toutes existent sauf §10, §217, §3 quinquies, déjà absentes sur `origin/main` ; deux renvois à §2 bis parlent de l'ancienne règle de ChatGPT | `grep -rlE "\"CLAUDE\.md\"" scripts/*.ts scripts/*.mjs` : 3 lecteurs | `node scripts/verifier-memoire.mjs`, `npx tsx scripts/test-rappel-racine.ts` (12 verts), `npx tsx scripts/test-rapport-espace.ts` (18 verts) |
| Invariant 4 raccourci, les autres numéros gardés | `grep -rnoE "invariants? [0-9]+" src scripts .claude` : 9 renvois, aux invariants 6 à 11 ; le 7 et le 10 relus, même sens qu'avant | `grep -rn "invariant 4" src scripts .claude` : 0 | lu, `scripts/test-fermeture-compte-db.ts:45`, `scripts/_devis-et-facture.ts:67`, `scripts/_document-de-retour.mjs:149` |
| `.claude/rules/testing.md` réduit à trois lignes | `grep -rn "testing.md" scripts` : 10 citations, toutes en commentaire ou en chemin | `grep -n "testing.md" scripts/test-garde-fusion-main.ts` : 2, qui jugent le chemin, pas le contenu | `npx tsx scripts/test-garde-fusion-main.ts` : 95 verts |
| `AGENTS.md` réécrit, le bloc de Next.js gardé mot pour mot | `grep -n "next dev" node_modules/next/dist/server/lib/generate-agent-files.js` : le bloc qu'il réécrit | `grep -rlE "\"AGENTS\.md\"" scripts` : 1 (`verifier-memoire.mjs`) | `node scripts/verifier-memoire.mjs` : vert |
| Le rappel « impeccable » retiré, avec sa suite | `grep -rn "rappel-impeccable" . --include=*.md --include=*.json --include=*.mjs --include=*.ts` : il restait deux chemins dans `CHANGELOG.md:886`, mis en prose | `grep -n "rappel" .claude/settings.json` : 4 rappels branchés, plus celui-là | `npx tsx scripts/test-pas-de-code-mort.ts` (vert), `npx tsx scripts/test-rappel-panne.ts`, `test-rappel-arrosage.ts`, `test-rappel-regarder-l-ecran.ts`, `test-rappel-racine.ts` : verts |
| `CLAUDE.md` §2 bis : sa phrase « sans avoir besoin de te le demander » | `node scripts/verifier-memoire.mjs` : la réécriture l'avait coupée sur deux lignes, et le contrôle ne la trouvait plus ; remise sur une ligne | `grep -n "RAPPELS_ATTENDUS" scripts/verifier-memoire.mjs` | `node scripts/verifier-memoire.mjs` : vert |
| `.claude/settings.json` : un branchement de moins | `python3 -m json.tool .claude/settings.json` : JSON valide | `grep -rl "settings.json" scripts` : `test-garde-doublons.ts` y lit son branchement | `npx tsx scripts/test-garde-doublons.ts` : 10 verts |

## La revue indépendante

À remplir après la revue.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce qu'elle n'a pas pu vérifier | … | … |

## Les contrôles

À remplir après le contrôle de niveau 2.

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

- **La règle 20** : la mettre en mémoire allège la lecture, mais ne cache rien. Son adresse et son téléphone sont aussi dans le code (`src/server/documents-legaux/versions.ts`, `src/lib/attestation-caisse.ts`) et dans l'historique de git, sur un dépôt public. Pas vérifié : qu'une session lancée sur son PC lise la mémoire du dépôt.
- Les deux points sortis des règles (le démarrage qui sert du code neuf après une migration en échec ; le verrou de batterie unique) sont dans `TODO.md`, en attente de sa décision.
- Deux commentaires renvoient à l'ancien §2 bis (`src/lib/reprise-des-prix.ts`, `scripts/test-bourrage-porte-derobee-e2e.ts`) : le premier touche l'argent, donc le niveau 3 ; inscrit dans `TODO.md`.
