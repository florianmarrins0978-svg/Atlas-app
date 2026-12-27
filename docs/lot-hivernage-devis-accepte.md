# Le devis accepté qui dit « arrosage automatique », et la porte de l'hivernage

*26 décembre 2026. Lot de code sur `claude/laughing-gauss-tl77wv`, niveau 3 (migration 0269) : sa batterie et `main` attendent son « oui ». La porte plus visible est une planche, publiée à part (`docs/lot-planche-porte-de-l-hivernage.md`).*

## Le verdict

| Ce qu'il a demandé | Verdict | Ce qui le fonde |
|---|---|---|
| une porte plus simple, plus visible, pour ajouter l'hivernage | **dessinée, pas codée** (`CLAUDE.md` §3 bis) : deux portes sur le vrai écran figé, A (un quatrième geste « Hivernage » à côté de « Dernier devis », « Nouveau devis », « Contrat d’entretien ») et B (une ligne « Ajouter son hivernage » sous son téléphone). À lui de choisir | `appli/soignee/porte-de-l-hivernage.html`, 23 gestes joués, aucun muet |
| un devis accepté qui parle d'arrosage automatique enregistre que le client en a un | **fait**, par la lecture du devis accepté, ses lignes et son titre ; rien ne se recopie sur le client | `src/lib/hivernage.ts:145` (`sonArrosage`), `src/server/repositories/hivernage.ts:67` (`lireLesPiecesQuiParlent`) |
| et l'application le propose d'elle-même, en temps et en heure | **fait, sur deux écrans** : du 1er novembre à la fin février, la goutte paraît à côté de son nom dans Vos clients, et sa fiche demande « Vous faites son hivernage ? » (en toute saison) puis montre « Arrosage à hiverner ». **Pas sur l'accueil** : à lui de dire s'il le veut | `src/lib/hivernage.ts:168` (`aHiverner`), `src/lib/hivernage.ts:257` |
| des tests qui le vérifient | **faits**, de sa porte d'entrée : le client signe sur son lien, puis sa fiche, ses coordonnées et Vos clients sont lus à l'écran | `scripts/test-hivernage-devis-accepte-e2e.ts` (9 cas), `scripts/test-hivernage-db.ts` (16), `scripts/test-hivernage.ts`, `scripts/test-migration-0269-base-habitee.ts` (6) |
| pas de rustine, pas de doublon, la racine | **une seule règle du texte, une seule règle de l'arrosage, une seule lecture des pièces** ; la revue a trouvé onze oublis, tous traités plus bas | `scripts/test-pas-de-doublon.ts`, `scripts/test-pas-de-pansement.ts` : verts |

**Ce qui change pour lui, à lui dire (sa règle du 6 novembre bouge)** : jusqu'ici la goutte ne venait qu'avec ses deux « Oui ». Désormais, en saison, elle vient aussi pour un client dont l'arrosage est su et dont l'hivernage n'a jamais été demandé ; « Non » à « Vous faites son hivernage ? » la retire. La ligne « N arrosages à hiverner » de Vos clients les compte donc aussi.

## Ce que la correction a supprimé

| Supprimé | Pourquoi |
|---|---|
| `parleDArrosage` (`src/lib/hivernage.ts`), qui ne savait dire que « le mot y est » | remplacé par `ceQueDitLeTexte`, deux degrés : « arrosage automatique » nomme le réseau, « arrosage » seul pose la question |
| la goutte calculée sur les seules colonnes du client, dans Vos clients (`aHiverner(client, …)`) | elle aurait contredit la fiche dès qu'un devis parle |
| les lectures propres de `etatHivernageDuClient` | la fiche et Vos clients lisent les mêmes morceaux (`SES_REPONSES`, `lireLesPiecesQuiParlent`) |
| le renvoi de la case « Arrosage automatique » à chaque enregistrement des coordonnées, et le `CASE` qui datait la réponse seulement si elle changeait | la case se coche d'elle-même pour un devis accepté : renvoyée telle quelle, corriger un téléphone l'écrivait comme sa réponse (trouvaille 1 de la revue) |
| une facture « arrosage automatique » qui répondait à sa place, écrite en cours de lot puis retirée | sa « B » du 6 novembre : une facture pose la question (trouvaille 5) |

## Ce qui a été fait autrement, ou refusé

- **Rien ne se recopie sur le client à l'acceptation.** L'acceptation s'écrit par quatre chemins (le lien et ses branches, le papier) et se défait (`defaireLAcceptation`) ; une copie aurait demandé un crochet par chemin, un retrait à la défaite, et n'aurait rien dit des devis déjà acceptés. Le devis accepté EST la mémoire.
- **« Turbines », « électrovannes » ne sont pas lus.** Ce serait deviner : un devis qui pose un réseau sans écrire « arrosage automatique » garde la question, comme avant.
- **Ses réponses d'avant reçoivent un plafond** (le jour où 0269 passe), jamais un jour supposé : vrai comme borne, puisque son espace l'applique avant de servir le code qui date.
- **Vos clients ne lit que les devis acceptés** (`PIECES_QUI_REPONDENT`) : la première version lisait pour elle toutes les lignes de factures, ses contrats et ses hivernages posés, sept allers vers la base sur l'écran dont il a dit la lenteur le 24 décembre. Un aller de plus, à la place.
- **La porte n'est pas codée** : elle se dessine d'abord (`CLAUDE.md` §3 bis).

## La demande

> Je trouve que la manière d'ajouter un hivernage à un client est un peu compliquée. Il faut savoir qu'il faut cliquer sur modifier les coordonnées pour ensuite ajouter le contrat d'hivernage. Est-ce qu'on peut pas faire une porte plus simple, plus visible? Et je veux également que tu me fasses des tests pour vérifier que lorsque je rédige un devis avec un arrosage automatique et que ce devis est accepté, qu'automatiquement tu enregistres que c'est un client qui a un arrosage automatique et donc potentiellement un hivernage, et que l'application me le propose d'elle-même en temps et en heure. Je veux que tu vérifies également qu'il n'y a pas de rustine, pas de doublon et que tout est corrigé à la racine.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot de code (la planche à part) | `git diff --name-only db0851c5b` et `git ls-files --others --exclude-standard`, sans `appli/` | 22, ce document et sa page compris |
| écrans atteints | `npm run niveau` | 88 (le schéma) ; niveau 3 |
| écrans directement touchés | `git diff --name-only db0851c5b -- src/app` | 3 : `/clients/[id]/coordonnees` (trois fichiers) ; `/clients` et `/clients/[id]` par leurs lecteurs |
| ce qui lit la règle de l'arrosage | `git grep -n -E "sonArrosage\(\|aHiverner\(\|ceQueLaFicheDit\(" -- src` | 3 hors de `src/lib/hivernage.ts` : `coordonnees/page.tsx:55`, `clients/[id]/page.tsx:175`, `fiche-client.ts:905` ; plus un homonyme sans rapport, `src/lib/urssaf/branchement.ts:165`, déjà sur `main` |
| ce qui lit les pièces | `git grep -n -E "lireLesPiecesQuiParlent\(\|lireLesEtatsHivernage\(" -- src` | 2 : la fiche (`hivernage.ts`) et Vos clients (`fiche-client.ts:696`) |
| ce qui écrit `arrosage_automatique` | `git grep -n "saReponseSurLArrosage(" -- src` | 2 : `clients.ts:356`, `hivernage.ts` (`repondreSurLArrosage`) | *(Le lot de la porte, le même jour, l'a remplacée par `ceQueSesReponsesEcrivent` : `git grep -n "ceQueSesReponsesEcrivent(" -- src`, `docs/lot-porte-de-l-hivernage.md`.)*
| appelants de `mettreAJourClient` | `git grep -n "mettreAJourClient(" -- src` | 7 ; un seul passe l'arrosage (`git grep -n "arrosageAutomatique" -- src/app src/components`, hors coordonnées du client : 0) |
| chemins qui écrivent une acceptation | `git grep -n -E 'reponse: "acceptee"' -- src/server` | 4 : `envois-devis.ts:1291,1316,1402`, `pose-a-sa-place.ts:109` ; la lecture les prend tous par `envois_devis.reponse` |
| suites navigateur qui ouvrent ces écrans | `git grep -l -E "BASE\}/clients" -- 'scripts/*-e2e.ts'` | 20, plus 7 qui y passent autrement (dont la neuve) : 27 jouées |
| numéros de migration | `git ls-tree --name-only origin/main drizzle/`, et les 30 branches les plus récentes | 0259 en tête de `main`, aucune 026x ailleurs |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la règle du texte et de l'arrosage (`ceQueDitLeTexte`, `sonArrosage`, `PIECES_QUI_REPONDENT`) | `git grep -n -E "parleDArrosage\|ILIKE.*arrosage" -- src` : 0 ; dans `scripts/`, `rappel-arrosage.mjs:54` a son propre `parleDArrosage`, le rappel de ses règles d'arrosage, sans rapport | `git grep -n -E "sonArrosage\(\|aHiverner\(\|ceQueLaFicheDit\(" -- src` : 3 écrans | `npx tsx scripts/test-hivernage.ts` vert ; deux mutations (la liste sans pièce, la facture qui répond) font rougir les bons cas de `test-hivernage-db.ts` |
| la lecture des pièces, scindée (`SES_REPONSES`, `lireLesPiecesQuiParlent`) | `git grep -n "arrosageAutomatique: clients" -- src` : la seule déclaration, `hivernage.ts:45` | `git grep -n "lireLesPiecesQuiParlent(" -- src` : la fiche et Vos clients | `npx tsx scripts/test-hivernage-db.ts` : 16 sur 16, sous `atlas_app` ; la mutation du `"acceptee"` faisait rougir 5 cas sur 7 de la suite navigateur |
| la migration 0269 (la colonne, et le plafond de ses réponses d'avant) | `grep -rn "FORCE ROW LEVEL SECURITY" drizzle/` : `clients` l'a, d'où la boucle par entreprise | `git grep -n "arrosageReponduLe" -- src` : 5 lignes, le schéma, la règle (`src/lib/hivernage.ts`), sa lecture et son écriture (`hivernage.ts`) | `npx tsx scripts/test-migration-0269-base-habitee.ts` : 6 sur 6, rouge sur le fichier d'avant (« M. Faucher : null ») |
| les coordonnées n'envoient qu'une case touchée | `git grep -n "=== depart\." -- 'src/app/clients/[id]/coordonnees'` : les deux cases ; l'autre formulaire qui écrit le client (`chantiers/[id]/coordonnees`) ne porte pas l'arrosage | `git grep -n "mettreAJourClient(" -- src` : 7 | `npm run test:e2e -- --seulement "hivernage-devis-accepte,modifier-client,coordonnees-depuis-accueil"` : verts ; l'ancien envoi remis fait rougir « corriger son téléphone… » (« true !== null ») |
| la colonne au schéma (`schema.ts`) | `npx tsx scripts/etat-de-la-base.ts` à jouer sur son espace : pas vérifié ici | `npm run niveau` : 88 écrans | `npx tsc --noEmit` à 0 ; la batterie (niveau 3) attend son « oui » |
| le mode d'emploi (`paysage.ts`) | `git grep -n "de novembre à février" -- src/lib/fiches-mode-emploi` : la phrase fausse de la revue, corrigée | `npx tsx scripts/test-mode-emploi.ts` | `npx tsx scripts/test-mode-emploi.ts` : 39 sur 39 |
| la suite navigateur neuve | `git grep -n "h1\", { hasText" -- scripts/test-hivernage-devis-accepte-e2e.ts` : 0, la fiche se vise par le lien de ses coordonnées (§5 bis) | `git grep -l "test-hivernage-devis-accepte" -- scripts package.json` : 0, personne ne l'appelle ; le moteur des suites la prend par son nom en `-e2e.ts` (`scripts/run-e2e-tests.ts`) | `npm run test:e2e -- --seulement "hivernage-devis-accepte"` : 9 sur 9, deux fois |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-ecritures-declarees`, `test-chartes-lisibles` (17), `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour` (555 écrans), `test-todo-sans-titre-menteur` : verts.

**Les 27 suites navigateur des écrans touchés**, jouées sur le code final (`npm run test:e2e -- --seulement "…"`, la liste ci-dessus) : 26 vertes, 207 contrôles ; la 27e, `test-fiche-client-e2e`, rouge sur un seul cas, le rouge préexistant ci-dessous. Rejouée seule : verte une fois, rouge une fois.

**Un rouge préexistant, vu en route** : `test-fiche-client-e2e`, « un nom de la liste ouvre sa fiche », rougit une fois sur deux ou trois, **et sur `main` propre aussi** (`04efa5e`, 1 sur 3, le même message). Diagnostic : à l'instant où l'écran d'attente part, le `<main>` du cadre est vide, et la fiche arrive deux secondes plus tard. Inscrit dans `TODO.md`, à trancher dans son propre lot.

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le diff avant ce document. Onze trouvailles, toutes relues dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la demande phrase par phrase, et les appelants (`git grep -n -E 'mettreAJourClient\('`) | 1. les coordonnées renvoient la case cochée par le devis : corriger un téléphone écrit « oui » daté, et une acceptation défaite ne le retire plus | **vraie, et c'était mon choix d'avant** : corrigé à la racine, une case n'est envoyée que touchée (`SesCoordonnees.tsx:91`), le `CASE` retiré ; cas neuf dans la suite navigateur, rouge sur l'ancien envoi |
| `sed -n 142,145p scripts/test-hivernage.ts` | 2. un « Non » d'avant 0269, sans jour, cache à jamais un devis accepté plus tard | **vraie** : 0269 donne aux réponses d'avant le jour où elle passe, un plafond vrai (`drizzle/0269_arrosage_repondu_le.sql`) ; `test-migration-0269-base-habitee.ts`, rouge sur l'ancien fichier |
| `grep -n 'titre: text("titre")' src/server/db/schema.ts` | 3. le titre du devis n'est pas lu | **vraie** : lu avec ses lignes, en un aller (`hivernage.ts:67`) ; cas « le titre d'un devis accepté parle aussi », la liste comprise |
| `git grep -n -i -c 'hivern' -- src/app/page.tsx` | 4. l'accueil ne propose rien : la proposition vit dans Vos clients et sur la fiche | **vraie, et c'est son choix** (un écran) : dit plus haut et dans `TODO.md`, rien de codé |
| `git diff --cached -- scripts/test-hivernage-db.ts` | 5. une facture « arrosage automatique » répondait à sa place, et le libellé d'un test avait été changé pour le cacher | **vraie** : retiré, sa « B » rétablie (`PIECES_QUI_REPONDENT`, `src/lib/hivernage.ts:90`), le libellé d'origine remis, un cas neuf la tient |
| `sed -n 240,243p src/lib/hivernage.ts` | 6. le mode d'emploi situait la seconde question en saison seulement | **vraie** : corrigé (`paysage.ts`), `test-mode-emploi.ts` 39 sur 39 |
| `git grep -n 'parleDArrosage' -- '*.md'` | 7. `ARCHITECTURE.md` §561 cite une fonction retirée et deux règles changées ; pas de paragraphe neuf | **vraie** : §561 annoté, §771 écrit (§776 après trois fusions de `main`, qui a pris le §771, le §772, puis les §773 à §775) ; `git grep -n 'parleDArrosage' -- ARCHITECTURE.md` ne rend plus rien |
| `git status --porcelain` | 8. ni CHANGELOG, ni TODO, ni HANDOVER, ni document de retour | **vraie** : écrits (`HANDOVER.md`, le piège des trois états) |
| `git grep -n -E 'sonArrosage\|aHiverner\(' -- src/app/planning` | 9. un commentaire disait que le planning lit la règle | **vraie** : la liste des lecteurs vient d'une commande, écrite dans le commentaire (`src/lib/hivernage.ts:135`) |
| `grep -n 'eq(piecesImportees.statut, "rangee")' src/server/repositories/hivernage.ts` | 10. `docs/lot-supprimer-une-piece-importee.md:101` vise une ligne qui a bougé | **vraie** : renvoi porté à `src/server/repositories/hivernage.ts:119`, la ligne que rend la même commande après la scission, page régénérée |
| `sed -n 153,159p src/lib/hivernage.ts` | 11. la planche promettait une goutte qu'un seul « Oui » ne donne pas | **vraie** : le « Oui » de la porte note les deux faits, dit dans `composer.mjs` et dans sa phrase (« Noté : son arrosage automatique et son hivernage. ») |
| ce qu'elle n'a pas pu vérifier | les trois écrans et la planche ; les suites ; le poids de `lireLesEtatsHivernage` sur Vos clients ; combien de « Non » sans jour chez lui | écrans vus (`npm run voir` sur une fiche au devis accepté, et `/clients`), planche parcourue (23 gestes, aucun muet) ; suites jouées, chiffres plus haut ; **le poids était un vrai défaut** : sept allers de plus sur Vos clients, ramenés à un (`fiche-client.ts:696`) ; le nombre de « Non » se lit chez lui : `SELECT count(*) FROM clients WHERE arrosage_automatique = false` |

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui |
|---|---|
| la batterie (niveau 3, `npm run verifier:avant-livraison`), puis `main` | lui, son « oui » |
| la porte : A, B, ou rien | lui, sur la planche |
| la goutte pour un hivernage jamais demandé (sa règle du 6 novembre bouge) | lui, à confirmer |
| une facture « arrosage automatique » vaut-elle le devis accepté ? Une ligne à changer (`PIECES_QUI_REPONDENT`) | lui |
| un rappel sur l'accueil au 1er novembre | lui ; il se dessine d'abord |
| le rouge intermittent de `test-fiche-client-e2e`, préexistant | une session, son propre lot (`TODO.md`) |
| enregistrer ses coordonnées range à part la civilité d'un nom qui la portait (« M. Faucher » du jeu de démo devient « Faucher » au titre) : voulu ou non, pas vérifié | une session, à lire avant d'y toucher |
