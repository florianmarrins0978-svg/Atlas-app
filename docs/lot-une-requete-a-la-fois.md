# Une requête à la fois sur une connexion à la base

Le 21 décembre 2026, sur la branche `claude/hopeful-lovelace-852ypw`, partie
de `main` (`b660f6804`). L'avertissement de `pg` vu au chargement de l'import,
pendant le lot « corriger un import » (`docs/lot-corriger-un-import.md`), mis
de côté avec ton « 3 ok ».

**22 décembre 2026 : sur `main`.** Sur ta demande (*« Fusionne avec le lot 2
et joue une batterie pour vous deux, n'oublie rien »*), fusionné avec `main`
dans la branche de la session 3, `claude/modest-pascal-0zyb06`. Le lot de la
session 3 (la photo reprend le logo) y était déjà, par la batterie commune des
sessions 2, 3 et 8 : la batterie de ce jour mesure donc les deux ensemble.
Deux choses faites à la fusion : ce lot et `main` avaient pris le même §747,
celui de ce lot devient **§755** (ses six renvois relus un à un) ; et quatorze
pages de `docs/` arrivées sur `main` après ce lot portaient encore le
« ↑ Sommaire » sans cible, chacune remise exactement comme le générateur
corrigé la produit (liens morts restants : 0).

## Sommaire

1. [Le verdict](#le-verdict)
2. [Ce que la correction a supprimé](#ce-que-la-correction-a-supprimé)
3. [Ce qui a été fait autrement, et pourquoi](#ce-qui-a-été-fait-autrement-et-pourquoi)
4. [La demande](#la-demande)
5. [Les inventaires](#les-inventaires)
6. [Ce que chaque modification peut casser ailleurs](#ce-que-chaque-modification-peut-casser-ailleurs)
7. [La revue indépendante](#la-revue-indépendante)
8. [Ce qui reste ouvert](#ce-qui-reste-ouvert)
9. [La mesure](#la-mesure)

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| d'où part l'avertissement | **une transaction n'a qu'une connexion, et seize dépôts y lancent plusieurs lectures ensemble** ; `lireLEcran` y fait aussi passer celles de tout un écran. `pg` les mettait en file lui-même, et prévient que sa version 9 ne le fera plus | une sonde posée sur `pg.Client.prototype.query`, sur le chemin connexion, accueil, import : la lecture des règlements que `lireFacturesAvecPaiements` lance avec celle des factures (`src/server/repositories/paiements-facture.ts:178`) |
| corrigé | **à la naissance de chaque connexion** : le pool pose sur elle une file qui n'envoie une requête qu'une fois la précédente rendue, réussie ou non, dans l'ordre des appels | `src/server/db/une-requete-a-la-fois.ts` ; `src/server/db/client.ts` (`pool.on("connect", uneRequeteALaFois)`) |
| plus lent ? | non : `pg` attendait déjà la réponse avant d'envoyer la suivante. La file ne change que qui attend | `node_modules/pg/lib/client.js:368` (`_handleReadyForQuery` libère la connexion avant de rendre la réponse) |
| le même défaut ailleurs | **trouvé par la sonde** dans un autre pool, celui de `scripts/importer-fiches-phyto.ts` (cinq lectures ensemble pour relire une fiche) : il pose la même file | `scripts/importer-fiches-phyto.ts:164` ; la sonde sur `test-assistant-lit-equipes-rappels-diagnostics-db`, qui le lance |
| un défaut que ma première version créait | **trouvé en jouant les suites ailleurs** : la file prenait la méthode d'envoi une fois pour toutes, à la naissance de la connexion ; ce qui se pose plus tard sur `pg` ne voyait plus rien. `test-personne-db`, qui compte ses allers ainsi, est tombé à 0 sur 4. Corrigé : l'envoi se lit au moment d'envoyer, et la suite de la file tient ce cas | `src/server/db/une-requete-a-la-fois.ts` (`Reflect.apply(Object.getPrototypeOf(client).query, …)`) ; `scripts/test-une-requete-a-la-fois-db.ts` |
| un second défaut de ma version, trouvé par la revue | **une requête lancée sans être attendue échouait en silence** : la file observait la promesse rendue à l'appelant, et Node ne signalait plus son rejet. Corrigé : la file observe sa propre promesse, l'appelant reçoit la sienne, que personne d'autre n'observe, comme avec `pg` seul | `src/server/db/une-requete-a-la-fois.ts` (`envoi`, `reponse`) ; le cas « un échec non attendu reste signalé », vu rouge avant (« rejets signalés : 0 ») |
| la suite qui tient la règle | `test-une-requete-a-la-fois-db` : dix cas sous `atlas_app`. **Rouge avant la correction** (cinq échecs, dont l'avertissement de `pg` mot pour mot) ; rouge quand la file oublie d'avancer après une erreur, quand elle oublie un rappel (la suite reste suspendue), quand elle fige l'envoi, quand elle avale un échec non attendu, et quand `client.ts` ne la pose plus (le cas qui exige la file sur chaque pool de `src/`) | `npx tsx scripts/test-une-requete-a-la-fois-db.ts` : « ✅ 0 échec(s) », deux fois |
| trouvé en chemin : les pages des documents | en vérifiant les ancres de cette page, **291 pages de `docs/` et `appli/` portaient sous chaque titre un « ↑ Sommaire » qui ne menait nulle part** (elles n'ont pas de sommaire). Corrigé dans le générateur : le retour n'est posé que si la page a un sommaire. 274 pages régénérées (la nouvelle ne diffère de l'ancienne que par ces liens) ; sur les 17 autres, dont la source a changé depuis, seuls ces liens sont retirés | `scripts/md-en-page.mjs` (`aUnSommaire`) ; `npx tsx scripts/test-tableau-markdown.ts`, vu rouge avant (« un « ↑ Sommaire » vise une ancre que la page n'a pas ») ; liens morts restants sur les pages du dépôt : 0 |
| la batterie | **verte, le 22 décembre 2026**, jouée une seule fois pour ce lot et celui de la photo : 760 suites base sur 760, 266 navigateur sur 266, la connexion derrière un proxy | `npm run verifier:avant-livraison` ; `npm run niveau` : « l'accès à la base : schéma, client, isolation » |

## Ce que la correction a supprimé

| | Ce qui est parti | Où |
|---|---|---|
| trois commentaires de compensation | « L'une après l'autre : une transaction n'a qu'une connexion, et `pg` refusera… » : trois dépôts avaient été remis en série un par un, pour ce même avertissement. Le refus qu'ils invoquaient n'arrivera plus. Leur code reste : en série, il n'est pas plus lent, et le remettre en parallèle serait une retouche hors du lot | `src/server/repositories/banque.ts`, `dossier-client.ts`, `fournisseurs-partenaires.ts` |
| l'embranchement mort de `surveillerLesErreurs` | il savait rendre une connexion qui n'avait pas sa propre méthode de requête (`delete`) ; elles l'ont toutes désormais, la file | `src/server/db/with-entreprise.ts:321` |
| ce qui n'est pas parti, et pourquoi | les seize `Promise.all` des dépôts : ils disent « ces lectures ne dépendent pas l'une de l'autre », ce qui reste vrai. Les remettre en série un par un serait la correction chez l'appelant, celle qui revenait | (le verdict) |

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| **la file à la connexion, pas dans les dépôts** | trois sessions avaient déjà corrigé ce défaut dépôt par dépôt, et il était revenu dans seize autres. C'est la forme d'une correction chez l'appelant : elle ne tient que tant que personne n'écrit le suivant. `pg` propose les deux (« async/await or an external async flow control mechanism ») ; la file est le second, posé une fois |
| **une file à nous plutôt que celle de `pg`** | c'est celle de `pg` qui disparaît en version 9 ; tant qu'elle existe, elle ne sert plus (la file n'envoie jamais sur une connexion occupée, la suite le mesure) |
| **un module à part** (`une-requete-a-la-fois.ts`) | l'import des fiches phyto a son propre pool, ouvert sous le rôle propriétaire (`scripts/importer-fiches-phyto.ts:153`) ; le fondre dans celui de l'application serait hors du lot. Une seule fonction sert les deux pools, sans copie |
| **l'espion de `test-personne-db` mis en commun** | la suite neuve en avait besoin aussi ; plutôt qu'une seconde copie, il vit dans `scripts/_compter-les-allers.ts`, que les deux importent (trouvé par la revue) |

## La demande

> Corrige le

(sa réponse du 21 décembre 2026 à « Il reste aussi l'avertissement technique
trouvé au chargement de l'import, que tu as accepté de traiter (« 3 ok »). Je le
corrigerai dans un lot à part. »)

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| les fichiers de `src/server` qui lancent plusieurs requêtes ensemble sur une transaction | `git grep -n -A4 "Promise.all(" -- 'src/server/**/*.ts' \| grep -E "\btx\b\|\(tx\|, tx" \| sed -E 's/[-:][0-9]+[-:].*//' \| sort -u \| wc -l` | 16 fichiers |
| les écrans et gardes qui font partager une transaction (`lireLEcran`) | `git grep -ln "lireLEcran(" -- src \| grep -v with-entreprise.ts` | 2 (`src/server/garde-page.ts`, `src/app/termines/page.tsx`) |
| le code hors suites qui ouvre son propre pool ou client | `git grep -ln "new Pool(\|new pg.Pool(\|new pg.Client(\|new Client(" -- src scripts appli \| grep -v "^scripts/test-" \| wc -l` | 62 |
| parmi eux, ceux qui lancent plusieurs requêtes ensemble sur une connexion | `git grep -n -A6 "Promise.all(" -- scripts appli 'drizzle/*.ts' \| grep -v "scripts/test-" \| grep -E "client\.query\|\btx\.\|pool\.query\|\.query\(" \| sed -E 's/-[0-9]+-.*//' \| sort -u` | 1 (`scripts/importer-fiches-phyto.ts`) |
| ceux qui lancent cet outil | `git grep -ln "importer-fiches-phyto" -- scripts src appli package.json` | 7 : l'outil, le module neuf (son commentaire), `capture-inrae.mts` (un message d'erreur), et quatre suites qui le lancent : `test-assistant-lit-equipes-rappels-diagnostics-db`, `test-diagnostic-base`, `test-diagnostic-ecrans-e2e`, `test-diagnostic-quatre-issues-e2e` |
| les appels à la forme à rappel dans `src/` | `git grep -nE "pool\.query[(<]" -- src` | 3 (`src/app/api/health/ready/route.ts:21`, `src/server/rate-limit/postgres.ts:76` et `:88`) |
| les requêtes « soumises » dans `src/` (curseur, flux) | `git grep -n "pg-cursor\|QueryStream\|pg-copy\|\.submit(" -- src \| wc -l` | 0 |
| les fichiers qui posent un espion sur `pg.Client.prototype.query` | `git grep -ln "pg.Client.prototype.query =" -- scripts` | 2 (`scripts/_compter-les-allers.ts`, `scripts/test-une-requete-a-la-fois-db.ts`) |
| les commentaires de compensation sur `main` | `git show origin/main:src/server/repositories/banque.ts origin/main:src/server/repositories/dossier-client.ts origin/main:src/server/repositories/fournisseurs-partenaires.ts \| grep -c "L'une après l'autre : une transaction n'a qu'une connexion"` | 3 |
| les fichiers de `src/` qui chargent la connexion | `git grep -ln "db/client\"\|from \"\./client\"" -- src \| wc -l` | 72 |
| les suites base | `ls scripts/test-*-db.ts \| wc -l`, plus `scripts/test-seed-conserve-identifiants.ts` et `scripts/test-diagnostic-base.ts`, qui passent aussi par la base | 162 + 2 = 164 |
| les écrans atteints | `npm run niveau` | 87 |

## Ce que chaque modification peut casser ailleurs

| Modification | Où ailleurs le même défaut | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| la file posée sur chaque connexion du pool (`client.ts`, `une-requete-a-la-fois.ts`) | `git grep -ln "new Pool(\|new pg.Pool(\|new pg.Client(\|new Client(" -- src scripts appli \| grep -v "^scripts/test-"` (62), puis la sonde sur toutes les suites base : un seul autre pool lance des requêtes ensemble, celui des fiches phyto | toute l'application : `git grep -ln "db/client\"\|from \"\./client\"" -- src` (72 fichiers) ; `npm run niveau` : 87 écrans | `npx tsx scripts/test-une-requete-a-la-fois-db.ts` ; les 164 suites base sous la sonde (plus bas) ; `npm run test:e2e -- --seulement` (plus bas) ; `npx tsc --noEmit` : 0 |
| l'envoi lu au moment d'envoyer | `git grep -ln "pg.Client.prototype.query =" -- scripts` : 2 | `test-personne-db` (ses allers, par `scripts/_compter-les-allers.ts`) | `npx tsx scripts/test-personne-db.ts` : vert, deux fois ; le cas « un espion posé après la naissance de la connexion », rouge sur l'envoi figé |
| la forme à rappel | `git grep -nE "pool\.query[(<]" -- src` : 3 | la limite de débit (`src/server/rate-limit/postgres.ts:76`, `:88`), donc chaque connexion ; la santé (`src/app/api/health/ready/route.ts:21`) | le cas « forme à rappel » ; `npx tsx scripts/test-health.ts` contre le serveur ; `npm run test:e2e -- --seulement "connexion-limite"` |
| `surveillerLesErreurs` rend toujours la propre méthode | `git grep -n "hasOwnProperty.*query\|delete.*\.query" -- src \| wc -l` : 0 | `lireLEcran` : `git grep -ln "lireLEcran(" -- src` (`garde-page.ts`, `termines/page.tsx`) | `npx tsx scripts/test-lecture-d-ecran-db.ts` : vert ; `npm run test:e2e -- --seulement "onglets-termines"` |
| trois commentaires retirés | `git grep -n "L'une après l'autre : une transaction" -- src \| wc -l` : 0 | le code des trois dépôts, inchangé ; leurs suites : `grep -lE "repositories/(banque\|dossier-client\|fournisseurs-partenaires)\"" scripts/test-*-db.ts` | `npx tsc --noEmit` : 0 ; ces suites, toutes dans les 164 |
| la même file sur le pool des fiches phyto | `git grep -n -A6 "Promise.all(" -- scripts appli 'drizzle/*.ts' \| grep -v "scripts/test-"` : ce seul outil | `git grep -ln "importer-fiches-phyto" -- scripts` : quatre suites le lancent | `test-assistant-lit-equipes-rappels-diagnostics-db` et `test-diagnostic-base` dans les 164, sous la sonde : 0 requête sur une connexion occupée (16 avant) ; `npm run test:e2e -- --seulement "diagnostic-ecrans,diagnostic-quatre-issues"` |
| l'espion mis en commun (`scripts/_compter-les-allers.ts`) | `git grep -ln "compterLesAllers" -- scripts` | `test-personne-db`, `test-une-requete-a-la-fois-db` | `npx tsx scripts/test-personne-db.ts` et `npx tsx scripts/test-une-requete-a-la-fois-db.ts` : vert, et toutes deux dans les 164 |
| le retour au sommaire du générateur (`scripts/md-en-page.mjs`) | `for f in $(git ls-files '*.html'); do n=$(grep -c 'href="#sommaire"' "$f"); i=$(grep -c 'id="sommaire"' "$f"); [ "$n" -gt 0 ] && [ "$i" -eq 0 ] && echo "$f"; done \| wc -l` : 291 avant, 0 après | chaque page de document : `git grep -ln "md-en-page" -- scripts` ; `scripts/fusionner-maquettes.mjs` pose son propre retour, qui a sa cible (`:1005`) | `npx tsx scripts/test-tableau-markdown.ts` : vert ; `git diff --numstat -- '*.html'` : rien d'ajouté, hors des deux pages de ce lot |
| les gardes du dépôt | `npx tsx scripts/test-pas-de-doublon.ts`, `npx tsx scripts/test-pas-de-pansement.ts`, `npx tsx scripts/test-pas-de-code-mort.ts`, `npx tsx scripts/test-couches.ts`, `npx tsx scripts/test-aucun-tiret.ts`, `npx tsx scripts/test-nom-cause.ts` | tout le dépôt : `git ls-files src scripts \| wc -l` | les six : code 0 ; `node scripts/garde-doublons.mjs` : 0 ; `npx eslint` sur les fichiers touchés : 0 |

**Les suites base, avec la sonde** : les 162 `scripts/test-*-db.ts`, plus
`test-seed-conserve-identifiants` et `test-diagnostic-base`, chacune sous la
sonde posée sur `pg.Client.prototype.query` : **164 sur 164 vertes** ; 521
processus sondés ; **0 requête envoyée sur une connexion occupée** (la même
sonde en voyait 16, toutes de l'outil des fiches phyto, avant que son pool pose
la file). La première passe, sur 152 suites, avait fait tomber
`test-personne-db` (le défaut de l'envoi figé, plus haut).

**Les suites navigateur** : `DATABASE_URL=postgresql://postgres@localhost:5432/atlas_test
npm run test:e2e -- --seulement "importer-pieces,accueil-se-relit-tout-seul,onglets-termines,connexion-limite,avoir-et-non-payee,tva-virement-de-la-banque,fournisseurs-devis,dossiers-comptables,diagnostic-ecrans,diagnostic-quatre-issues,test-health"`,
contre la version bâtie (`next start`) : **11 sur 11 vertes**. Elles traversent
l'import (`/clients/importer`), l'accueil (la lecture où l'avertissement
naissait), Terminés (`lireLEcran`), la limite de débit (la forme à rappel), la
santé, la banque, les fournisseurs, les dossiers du comptable et les deux
suites qui lancent l'outil des fiches phyto. **Le journal de ce serveur** :
`grep -c "already executing" /tmp/atlas-serveur-e2e.log` : 0, sur 80 lignes, où
la sortie d'erreur est écrite (`scripts/run-e2e-tests.ts`, `stdio`). Ce
contrôle-là n'a pas été vu rouge ici (il faudrait rebâtir sans la file) ; celui
qui l'a été est le cas « aucun avertissement de `pg` » de la suite neuve.

## La revue indépendante

Faite par un second agent (`.claude/skills/revue-des-oublis/SKILL.md`), qui
n'a vu que le diff, le dépôt et la demande. Douze trouvailles, chacune relue
dans le code.

| Cherché, et comment | Trouvé | Ce que la session en a fait |
|---|---|---|
| l'écran où l'avertissement est apparu, rejoué ? (`git grep -ln "clients/importer" -- scripts`) | non : ni l'écran ouvert, ni le journal du serveur relu, ni `test-importer-pieces-e2e` joué | **corrigé** : `npm run test:e2e -- --seulement "importer-pieces"` (plus haut), et le journal de son serveur relu : `grep -c "already executing" /tmp/atlas-serveur-e2e.log` : 0 (plus haut) |
| les chiffres du document (`grep -n "CHIFFRE" docs/lot-une-requete-a-la-fois.md`) | des chiffres laissés à remplir | **corrigé** : remplis par les mesures ; `grep -n "^\*\*Les suites" docs/lot-une-requete-a-la-fois.md` : les deux lignes, avec leurs chiffres |
| les commandes des inventaires (`grep -c "…" docs/lot-une-requete-a-la-fois.md`) | des commandes abrégées, qu'on ne peut pas rejouer | **corrigé** : chaque commande écrite entière, et rejouée pour son nombre (`docs/lot-une-requete-a-la-fois.md`, « Les inventaires ») |
| les nombres, recomptés (`git grep -ln "db/client\"" -- src`, `git grep -ln "lireLEcran" -- src`, `git grep -n "pool\.query" -- src`) | 70 au lieu de 72, 3 au lieu de 2, 4 au lieu de 3 : mes motifs et mes nombres ne se répondaient pas | **corrigé** : 72 compte aussi `from "./client"` (le module de `db/`) ; `lireLEcran(` écarte le commentaire du module neuf (2) ; `pool\.query[(<]` écarte un commentaire (3). Chaque nombre suit maintenant sa commande |
| les suites base hors de ma liste (`ls scripts/test-*-db.ts`, comparé aux 152) | six suites base atteignent `client.ts` sans être dans les 152, dont `test-prix-poses-db` et `test-photo-des-personnes-db` | **corrigé** : toutes les suites base jouées sous la sonde, `ls scripts/test-*-db.ts` (162) plus deux : 164 sur 164 vertes |
| les appelants de l'outil des fiches phyto (`git grep -ln "importer-fiches-phyto" -- scripts`) | `test-diagnostic-base`, deux suites navigateur, `capture-inrae.mts` | **corrigé** : `test-diagnostic-base` dans les 164 ; les deux suites navigateur jouées ; `capture-inrae.mts` ne le lance pas (un message d'erreur, `scripts/capture-inrae.mts:57`) |
| la santé et l'amorçage (`scripts/test-health.ts`, `scripts/test-seed-conserve-identifiants.ts`) | la santé appelle `pool.query`, l'amorçage ouvre la base : ni l'une ni l'autre jouée | **corrigé** : `test-seed-conserve-identifiants` dans les 164 ; `npx tsx scripts/test-health.ts` contre le serveur (plus haut) |
| un espion en double (`grep -n "function compterLesAllers" scripts/*.ts`) | la suite neuve recopiait celui de `test-personne-db` | **corrigé** : `scripts/_compter-les-allers.ts`, importé par les deux |
| le commentaire du témoin de la suite neuve (`scripts/test-une-requete-a-la-fois-db.ts`) | il décrivait la première version de la file | **corrigé** : réécrit sur ce que la file fait (`scripts/test-une-requete-a-la-fois-db.ts:35`) |
| la mémoire du dépôt (`HANDOVER.md`, `ARCHITECTURE.md` §755) et un garde contre l'oubli | rien ne disait à la session suivante qu'un pool neuf doit poser la file, et rien ne la rattrapait | **corrigé** : `HANDOVER.md` en tête, §755 complété ; un cas de la suite exige la file sur chaque `new Pool(` de `src/`, vu rouge quand `client.ts` ne la pose plus |
| les 87 écrans du niveau (`npm run niveau`) | aucun marqué regardé | **écarté, avec sa raison** : le lot ne change rien de ce qu'un écran affiche (`git diff --stat b660f6804 -- src/app src/components` : aucun fichier) ; les écrans que traversent les suites navigateur jouées sont éprouvés, les autres le seront par la batterie, à ton « oui » |
| un échec non attendu (`src/server/db/une-requete-a-la-fois.ts`, la promesse rendue) | la file observait la promesse de l'appelant : une requête lancée sans `await` qui échouait ne déclenchait plus `unhandledRejection` | **corrigé** : la file observe sa propre promesse (`src/server/db/une-requete-a-la-fois.ts:37`, `:38`), l'appelant reçoit la sienne (`:42`) ; le cas « un échec non attendu reste signalé », vu rouge avant (« rejets signalés : 0 »), vert après |
| ce qu'elle n'a pas pu vérifier | d'où venait l'avertissement sur ta machine ; si un rechargement à chaud de `next dev` garde l'ancien pool (`globalThis.__atlasPgPool`) ; l'instrumentation de `pg` par Sentry | **pas vérifiable ICI** pour ta machine : ton espace sert une version bâtie (`.devcontainer/demarrer.sh:98`, « Le banc sert une version BÂTIE »), qui ne recharge pas à chaud ; la sonde a trouvé ici la même cause sur le même chemin. Sentry ne s'allume qu'avec `SENTRY_DSN` (`sentry.server.config.ts:10`) et ne nomme aucune intégration ; s'il enveloppe `pg`, c'est sur le prototype, que la file relit à chaque envoi : le cas de l'espion posé après la naissance de la connexion tient ce chemin. Avec `SENTRY_DSN` posé, pas vérifiable ICI |

## Ce qui reste ouvert

| | Qui |
|---|---|
| ~~la batterie entière, puis la poussée sur `main`~~ | **faites le 22 décembre 2026** (plus haut) |
| sur ton espace, le journal du serveur ne doit plus jamais dire « already executing a query » | toi, en ouvrant l'import une fois le lot sur `main` ; pas vérifiable ICI sur ta machine |

## La mesure

trouvé par la revue : 12

trouvé par le patron après livraison : 0
