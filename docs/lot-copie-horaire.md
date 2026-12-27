# La copie horaire de la base, et son alerte

*26 décembre 2026. SCW-16 et SCW-21 de `docs/scaleway-a-transmettre.md`. Niveau 2 (l'outillage, aucun écran).*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Une copie de la base toutes les heures, dans le réseau privé | **codée et éprouvée ici**, pas encore branchée chez Scaleway | `scripts/serveur-sauvegarde.mjs`, cible `sauvegarde` du `Dockerfile` ; `scripts/test-copie-horaire-db.ts`, 19 sur 19 |
| Une copie amputée par la RLS n'est pas déposée | **tenu**, et un faux vert fermé par la revue | `scripts/_compter-lignes-sauvegarde.sh` : un contrôle des droits refusé par la base refuse la copie ; les cas « une copie amputée » et « le contrôle des droits refusé » de `test-copie-horaire-db.ts` |
| Une ligne écrite pendant la copie ne la fait plus jeter | **tenu, au banc aussi** | l'instantané partagé, `scripts/_copier-base.sh:44` et `:78` ; le cas « le compte a bien lu l'instantané » |
| Une alerte quand la copie ne se fait plus, ou quand les copies ne s'effacent plus | **codée et éprouvée ici**, à allumer | `.github/workflows/guetter-sauvegarde.yml`, `scripts/guetter-sauvegarde.mjs` ; `scripts/test-guetter-sauvegarde.ts`, 11 sur 11 |
| La place prise chez Scaleway | **petite, mesurée sur la base d'essai** | une base de 17,8 Mo donne une copie de 96 Ko (`test-copie-horaire-db.ts`) ; le guetteur écrit chaque heure le nombre de copies et leur poids |
| L'appli ralentie | **non, mesuré** | la copie tourne dans son propre conteneur et ne fait que lire la base : 0,47 s par copie sur la base d'essai (`duree_ms`, rendu à chaque copie), 5,8 s avant que la revue ne fasse regrouper les comptes |
| Le déploiement pousse l'image de la copie | **codé**, joué au premier `main` après ce lot | travail `sauvegarde` de `.github/workflows/deployer-scaleway.yml`, qui n'attend que la construction |

**Un point corrigé par rapport à ce que je t'avais dit** : j'avais proposé de garder les copies horaires 48 heures. C'est impossible. Le 5 décembre, tu as verrouillé `cause-sauvegardes` en Conformité pour 30 jours (SCW-13) : personne, ni toi, ni Scaleway, ni un pirate, ne peut effacer une copie avant 30 jours. Chaque copie restera donc 30 jours, soit environ 720 copies. À la taille de la base d'essai (96 Ko la copie), moins de 100 Mo en tout, quelques centimes par mois. C'est une estimation : ta base a d'autres lignes que celle d'essai, et elle grandira ; le guetteur dira le poids réel dès les premières copies. Je recommande de garder ce verrou : c'est lui qui protège les copies d'un effacement volontaire.

## Ce qui se passait

Les seules copies de la production étaient les instantanés de Scaleway, un par jour, gardés 30 jours (relus par l'API le 26 décembre : 21 instantanés prêts). Ils vivent dans le même compte que la base : une clé volée ou une erreur de console les emporte avec elle, et une journée de travail peut se perdre entre deux. SCW-16 (une copie logique par heure, dans un compartiment à part, verrouillé) et SCW-21 (une alerte) étaient notés « à coder ».

La base n'a pas d'adresse publique : la copie doit tourner dans le réseau privé `cause-prive`. Les Jobs de Scaleway n'y entrent pas ; le migrateur avait déjà ouvert ce chemin, avec un conteneur privé appelé par HTTP.

## La correction

- **Un troisième conteneur, `cause-sauvegarde`**, bâti sur le modèle du migrateur. Le déclencheur horaire de Scaleway l'appelle (`POST /sauvegarder`). Il copie sous `atlas_sauvegarde` (sans superutilisateur, la RLS traversée par la politique `sauvegarde_lit_tout`), compresse, et dépose dans `cause-sauvegardes` sous `horaire/atlas-AAAA-MM-JJ-HHmmssZ.sql.gz`. Sa réponse ne porte que des comptes, la durée de lecture ou le nom de l'étape qui a échoué, jamais une ligne de la base.
- **Le banc et la production partagent un seul contrôle**, `scripts/_copier-base.sh`. Il prend la copie, puis applique ses refus : fichier vide, fichier sans données, fichier amputé par la RLS, entre autres. Un fichier refusé est effacé.
- **La copie et le compte lisent le même instantané** (`pg_export_snapshot`, `pg_dump --snapshot`, `SET TRANSACTION SNAPSHOT`). Avant, le compte relisait la base après la copie : en production, une ligne enregistrée au mauvais moment aurait fait jeter une copie saine.
- **Ne pas savoir n'est jamais concorder.** Une question à la base qui échoue (le contrôle des droits, le compte) refuse la copie et dit pourquoi dans le journal ; un bloc du fichier que le motif ne lit pas aussi ; l'ordre de tri est fixé pour que `join` n'aligne jamais deux tables de travers.
- **Les comptes en une seule session.** Le fichier porte un bloc pour chacune des 149 tables, vides comprises : une connexion par table faisait 149 connexions par copie.
- **Le guetteur regarde le résultat, pas le programme.** Toutes les heures, GitHub lit la liste du compartiment avec une clé en lecture seule. Si la dernière copie manque, a plus de trois heures ou ne se lit pas, ou si la plus vieille a plus de 32 jours (la règle d'effacement manque), il ouvre la fiche « La copie horaire de la base ne se fait plus ». GitHub t'envoie alors un e-mail. La fiche se ferme seule quand tout revient dans l'ordre.
- **Les deux clés neuves expirent le même jour que les autres** (4 décembre 2027), et le rappel de clé existant les nomme.

## Ce que la correction a supprimé

- Le bloc de copie et de contrôle de `scripts/sauvegarder-banc.sh`, déplacé dans `_copier-base.sh` : il n'en reste qu'un appel.
- `attendreLaBase` de `scripts/serveur-migrations.mjs`, déplacé dans `scripts/_attendre-base.mjs` pour servir aux deux serveurs.
- La fonction `github()` et la recherche de fiche de `scripts/rappel-cle-scaleway.mjs`, déplacées dans `scripts/_fiche-github.mjs`.
- `choisirFiche` de `scripts/rapporter-espace.mjs`, remplacée par celle de `_fiche-github.mjs`, qui écarte en plus une pull request du même titre (l'API `/issues` les mélange aux fiches).
- La branche « compter sans instantané » de `_compter-lignes-sauvegarde.sh`, que seule la suite employait.
- Les deux chemins fixes de `/tmp` du compte, que deux copies sur la même machine s'écrasaient.
- Le `2>/dev/null` qui changeait une question refusée en « aucune table aveugle ».
- Les 148 connexions de trop par copie.
- Le fichier laissé sur le disque quand la copie était trop petite (`_copier-base.sh:91`), et la table sautée sans bruit quand son compte échouait.

## Ce qui a été fait autrement, et pourquoi

| Ce qui était écrit ou dit | Ce qui est fait | Pourquoi |
|---|---|---|
| garder les copies horaires 48 heures (ma proposition) | 30 jours | le verrou Conformité de `cause-sauvegardes` l'interdit ; voir le verdict |
| SCW-16 : `atlas-AAAAMMJJ-HHmm.sql.gz` | `horaire/atlas-AAAA-MM-JJ-HHmmssZ.sql.gz` | le dossier `horaire/` porte la règle d'expiration et la liste du guetteur ; l'heure UTC évite deux copies du même nom au changement d'heure |
| SCW-21 : une alerte vers une adresse lue | une fiche GitHub, donc un e-mail au propriétaire du dépôt | le conteneur ne connaît pas Brevo, et une copie qui ne démarre plus ne peut rien envoyer ; c'est le chemin du rappel de clé (`rappel-cle-scaleway.yml`) |
| un Job Scaleway | un conteneur privé | les Jobs n'entrent pas dans un réseau privé (`TODO.md`, ligne du migrateur) |
| le double regard de `rapporter-espace.mjs` avant de créer une fiche (la liste de GitHub retarde de quelques secondes) | pas repris dans `_fiche-github.mjs` | le retard ne gêne que deux publications à quelques secondes d'écart ; le guetteur passe une fois par heure, et `concurrency` l'empêche de se doubler |
| couper la limite d'une heure des transactions inactives dans la session de l'instantané (soupçon de la revue) | gardée | Scaleway la règle à une heure (`idle_in_transaction_session_timeout` = 3 600 000 ms, lu par l'API sur la liste des réglages, et non changé sur la base) ; la copie dure moins d'une seconde, et cette heure protège la base d'un instantané oublié |

## La demande

*« Les fopie toute les heures ne vont pas me bouffer toute la memoir disponible chez scaleway ? Ou rendre lappli plus lente ? »*

Puis, après ma réponse : *« Ok, je te fais confiance, donc vas-y, go. »*

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git status --porcelain \| wc -l` | 69, dont 43 pages régénérées, ce document et sa page |
| scripts qui lancent `pg_dump` pour une copie | `grep -n "pg_dump " scripts/*.sh` (les autres lignes ne font que le nommer) | 1 : `_copier-base.sh:78` |
| définitions de l'attente de la base | `grep -ln "function attendreLaBase" scripts/*.mjs` | 1 : `_attendre-base.mjs`, appelée par les deux serveurs |
| définitions de « retrouver la fiche par son titre » | `grep -n "title === titre" scripts/*.mjs` | 1 : `_fiche-github.mjs` (la ligne de `eprouver-publication-fiche.mjs:145` compte les doublons, elle ne choisit pas) |
| scripts qui parlent à l'API des fiches de GitHub | `grep -ln "api.github.com/repos" scripts/*.mjs` | 3 : `_fiche-github.mjs`, `rapporter-espace.mjs` (lit aussi l'ancienne fiche, et passe par `gh` en second recours), `eprouver-publication-fiche.mjs` (son épreuve) |
| refus écrits par la copie | `grep -c "❌" scripts/_copier-base.sh scripts/_compter-lignes-sauvegarde.sh` | 10 (4 et 6), chacun avec son étape dans `resumerLaCopie` (tenu par `test-copie-horaire-db.ts`) |
| étapes que le serveur rend lui-même | `grep -o 'etape: "[^"]*"' scripts/serveur-sauvegarde.mjs \| sort -u` | 5 : réglages, base injoignable, dépôt, copie déjà en cours, imprévue |
| connexions à la base pour compter une copie | `grep -c "^COPY .* FROM stdin;$" <la copie>` avant ; une seule session depuis | 149 avant, 1 après |
| workflows qui ne tirent qu'une partie du dépôt | `grep -ln "sparse-checkout" .github/workflows/*.yml` | 1 : `guetter-sauvegarde.yml`, qui tire `guetter-sauvegarde.mjs` et `_fiche-github.mjs`, et rien d'autre n'est importé |
| pages des documents | `ls docs/*.md \| wc -l`, dont celles qui ont une page | 368 documents, 333 pages |
| pages que la correction du code change | pour chaque document : `node <md-en-page de origin/main>` et `node scripts/md-en-page.mjs`, puis `cmp` | 43, dont 2 en retard sur leur document (`lot-sans-banque-la-suite`, `prompt-lecture-jpeg`) |
| pages au code défiguré | `grep -l '<code>[^<]*<em>' docs/*.html \| wc -l` | 40 avant, 0 après |
| tables remplies dans la base d'essai | `npx tsx scripts/test-copie-horaire-db.ts` | 23 tables, 386 lignes, toutes retrouvées dans la copie |
| ses gestes de branchement | `sed -n '/^## D bis/,/^## E\./p' docs/scaleway-a-transmettre.md \| grep -c '^\| [0-9]'` | 9 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| le bloc de copie sorti de `sauvegarder-banc.sh` | `grep -n "pg_dump " scripts/*.sh` : plus aucune autre copie | `grep -rl "sauvegarder-banc" package.json scripts` : `package.json` (`sauvegarder:banc`), `eprouver-restauration.ts:85`, qui ne le nomme que dans un message | `bash scripts/sauvegarder-banc.sh` sur une base remplie : « 386 ligne(s) copiée(s) » ; sur une base vidée : refus, code 1, aucun fichier laissé |
| le compte : instantané, une session, refus de toute question échouée, tri fixé | `grep -n "2>/dev/null" scripts/_compter-lignes-sauvegarde.sh scripts/_copier-base.sh` : plus aucune question à la base dont l'erreur se jette ; restent les trois de la fermeture de la session de l'instantané (`_copier-base.sh:36-38`), une fois la conclusion rendue | `grep -rl "_compter-lignes-sauvegarde" scripts Dockerfile` : `_copier-base.sh`, `test-copie-horaire-db.ts`, `test-image-complete.ts`, `Dockerfile` | `npx tsx scripts/test-copie-horaire-db.ts`, 19 sur 19 ; le contrôle des droits refusé, vu rouge avec l'ancien silence remis ; un instantané refusé, joué à la main : refus et message de PostgreSQL |
| `attendreLaBase` déménagée | `grep -ln "function attendreLaBase" scripts/*.mjs` : une seule | `grep -rl "_attendre-base" scripts Dockerfile` : les deux serveurs, et le `Dockerfile` qui la copie dans les deux images | `npx tsx scripts/test-amorcer-base-scaleway.ts` (le vrai migrateur, sur une base à la Scaleway), 14 sur 14 ; `test-image-complete.ts`, vert |
| la nouvelle cible `sauvegarde` du `Dockerfile` | `test-image-complete.ts` lit chaque cible | les cibles `execution` et `migrateur` ne changent que par la ligne `COPY` du migrateur | `npx tsx scripts/test-image-complete.ts`, vert. La construction s'arrête si `pg_dump` passe sous 17 ou si un outil des contrôles manque (`grep -ohE` des commandes des deux scripts : 13 outils) ; la boucle jouée ici passe, et rend 1 sur un outil absent. La construction Docker elle-même : **pas vérifié** ici (le client Docker est là, aucun démon ne tourne : `docker info` refuse), jouée au premier `main` |
| le travail `sauvegarde` du déploiement, qui n'attend que la construction | `grep -n "needs:" .github/workflows/deployer-scaleway.yml` : seul `deployer` attend la construction et le migrateur | `deployer-scaleway.mjs basculer`, déjà employé pour l'appli (`deployer-scaleway.yml:131`) | `npx tsx scripts/test-deployer-scaleway.ts`, 24 sur 24 (il éprouve `basculer`, pas le YAML) ; le fichier se lit comme YAML, `needs: construire`. Le passage sur GitHub : **pas vérifié**, joué au premier `main` |
| `_fiche-github.mjs`, et `choisirFiche` en une seule définition | `grep -n "title === titre" scripts/*.mjs` : une seule | `rappel-cle-scaleway.mjs`, `guetter-sauvegarde.mjs`, `rapporter-espace.mjs` (lancé par `.devcontainer/demarrer.sh:207`, `:528`, `:533` et `veiller.sh:184` sur ton espace), `eprouver-publication-fiche.mjs`, `test-rapport-espace.ts` | `npx tsx scripts/test-rapport-espace.ts`, vert, avec le cas neuf de la pull request, vu rouge sans l'exclusion ; `node scripts/rapporter-espace.mjs` lancé comme processus, sans jeton et avec un faux `gh` : il charge le module, ne publie rien, rend 0 ; `test-rappel-cle-scaleway.ts`, vert |
| le guetteur, et le rappel des deux clés neuves | aucun autre guetteur de copie ; `grep -n "cause-sauvegarde" scripts/rappel-cle-scaleway.mjs` : le rappel les nomme | `guetter-sauvegarde.yml`, éteint tant que `SAUVEGARDE_S3_BUCKET` n'est pas posée ; `rappel-cle-scaleway.yml` | `npx tsx scripts/test-guetter-sauvegarde.ts`, 11 sur 11, le cas des 32 jours vu rouge sans sa règle ; la ligne de commande jouée sur une liste fraîche, vide et illisible ; `test-rappel-cle-scaleway.ts`, vert |
| le code mis à l'abri dans `md-en-page.mjs` | `grep -l '<code>[^<]*<em>' docs/*.html` : 40 pages défigurées, toutes régénérées | `grep -rl "md-en-page" scripts/test-*.ts` : `test-tableau-markdown.ts` ; toutes les pages des documents | `npx tsx scripts/test-tableau-markdown.ts`, vert, deux cas neufs dont l'horaire vu rouge d'abord ; 333 pages comparées ancien et nouveau générateur, 43 changées ; les liens internes de la page Scaleway, 0 sans ancre |
| la suite de la copie sous mot de passe, comme sur GitHub | `grep -n "atlas_sauvegarde" scripts/test-amorcer-base-scaleway.ts` : la suite voisine ne s'y connecte jamais | les essais de GitHub (`.github/workflows/ci.yml`, `npm test`, authentification par mot de passe) | `test-copie-horaire-db.ts` rejoué avec un mot de passe exigé pour ce seul rôle : rouge avant, 19 sur 19 après ; rôle déjà là : son mot de passe rendu à l'identique ; l'authentification locale remise ensuite |

Et partout : `npx tsc --noEmit` à 0 ; `test-pas-de-pansement.ts`, `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts`, `test-garde-fusion-main.ts`, `test-todo-sans-titre-menteur.ts` verts ; `garde-doublons.mjs` et `garde-tirets.mjs` sans remarque ; `verifier-memoire.mjs` cohérent.

## Les tests

| Test | Ce qu'il tient | Vu rouge d'abord |
|---|---|---|
| `test-copie-horaire-db.ts` (neuf) | le vrai serveur, appelé comme le déclencheur, sur une base migrée par le vrai migrateur et remplie par le jeu de démonstration ; la copie déposée égale la base table par table ; le compte lit l'instantané ; une copie amputée, un contrôle des droits refusé, un dépôt refusé, deux appels croisés, une base injoignable, un réglage oublié : rien n'est déposé, l'étape est nommée ; chaque refus du script a son étape | oui : l'ancien silence du contrôle des droits laisse déposer la copie ; une étape retirée fait rougir le cas des refus ; sans mot de passe, la suite rougit comme elle aurait rougi sur GitHub ; le premier passage a rougi sur l'adresse du dépôt (le paramètre `x-id` du client S3) |
| `test-guetter-sauvegarde.ts` (neuf) | trois heures de retard, aucune copie, une liste illisible, un fichier minuscule ou mal nommé, une date illisible, une copie de plus de 32 jours : alerte ; la plus récente compte ; le poids total se dit | oui pour les 32 jours ; pour le reste, la règle est neuve, et ses cas d'alerte et de silence se contredisent, si bien qu'un verdict figé rougit |
| `test-rapport-espace.ts` | une pull request du même titre n'est pas la fiche | oui, rouge sans l'exclusion |
| `test-tableau-markdown.ts` | un astérisque dans du code reste un astérisque ; italique, gras et liens restent autour du code | oui, l'horaire `20 * * * *` |
| `test-image-complete.ts` | l'image de la copie porte ce que son `CMD` importe et ce qu'il lance par `bash` | non : la cible est neuve |

## Ce qui n'a pas pu être vérifié ici

- **Chez Scaleway** :
  - qu'un déclencheur CRON atteigne un conteneur privé sans jeton (la documentation le dit, confiance moyenne) ;
  - les noms exacts des droits Object Storage dans la console ;
  - que le compartiment verrouillé accepte l'empreinte CRC32 du client. L'appli dépose déjà ses fichiers avec le même client dans `cause-fichiers`, verrouillé lui aussi (`src/server/storage/s3-storage.ts:17`).

  Le premier branchement le dira : les journaux du conteneur, puis le guetteur, qui alerte en trois heures si rien n'arrive.
- **La construction Docker** de la cible `sauvegarde` : aucun démon Docker ici. Elle se joue au premier `main`, qui rougit seul si elle échoue, sans retenir la mise en ligne de l'appli.
- **Sur ton PC** : le désalignement de `join` dans une langue française ne se reproduit pas ici, où seules les langues `C` sont installées (`locale -a`). Le tri est fixé quelle que soit la langue.

## La revue indépendante

Jouée une fois, sur le lot entier, une fois la demande, les inventaires et « ce que chaque modification peut casser ailleurs » écrits. Dix trouvailles et six points qu'elle n'a pas pu vérifier. Chaque trouvaille a été relue dans le code avant d'être corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les appelants du travail `sauvegarde` (`sed -n 88,161p .github/workflows/deployer-scaleway.yml`) | `needs: [construire, deployer]` : si le déploiement de l'appli saute, l'image de la copie n'est jamais poussée, contre l'en-tête du workflow | vrai en partie : aujourd'hui le déploiement de l'appli tourne (`gh api repos/…/actions/runs/52006014752/jobs` : `deployer: success`). Le lien était inutile : corrigé, `needs: construire`, en-tête et commentaire réécrits |
| le générateur des pages (`grep -n "<code>[^<]*<em>" docs/*.html`) | l'horaire `20 * * * *` du geste 6 affiché « 20 » et des blancs ; `scripts/md-en-page.mjs:70` met en italique jusque dans le code ; le même défaut ailleurs | vrai, et sur 40 pages : corrigé à la racine (le code mis à l'abri avant toute mise en forme), test rouge puis vert dans `test-tableau-markdown.ts`, 43 pages régénérées, `grep -l '<code>[^<]*<em>' docs/*.html` rend 0 |
| sa demande, la place (`sed -n 45,66p scripts/guetter-sauvegarde.mjs`) | rien ne vérifie que la règle d'effacement est posée ; la croissance n'est dite nulle part | vrai : corrigé, alerte au-delà de 32 jours (`GARDE_MAX_JOURS`), poids total écrit chaque heure, cas vu rouge sans la règle |
| sa demande, la lenteur (`grep -n "Date.now\|durée" scripts/test-copie-horaire-db.ts`) | une affirmation sans mesure ; une connexion par table | vrai, et pire qu'annoncé : 5,8 s par copie au banc, dont 0,2 s de `pg_dump`, mesurés par `date +%s%N` autour de `bash scripts/_copier-base.sh`. Corrigé : comptes en une session (0,4 s), `duree_ms` rendu à chaque copie et vérifié par la suite ; le commentaire faux sur les tables vides réécrit |
| le rappel de clé (`grep -n "cause-sauvegarde" scripts/rappel-cle-scaleway.mjs`) | les deux clés neuves sans date d'expiration ni rappel | vrai : corrigé, étape 6 du rappel et date du 4 décembre 2027 dans les gestes 1 et 2 ; `test-rappel-cle-scaleway.ts` vert |
| le même défaut que le compte silencieux (`sed -n 60,91p scripts/_compter-lignes-sauvegarde.sh`) | la requête des tables aveugles jette son erreur : un refus se lit « aucune table aveugle », le faux vert du 27 août ; l'erreur d'un compte est jetée aussi | vrai, le plus grave du lot : corrigé par `demander()`, qui refuse et garde le message de PostgreSQL pour le journal ; cas neuf par la porte d'entrée (un faux `psql` refuse `pg_policies`), vu rouge avec l'ancien `\|\| true` remis |
| le code que sa suite seule tient en vie (`grep -rn "_compter-lignes-sauvegarde.sh\"" scripts`) | la branche sans instantané ne sert qu'à la suite | vrai, lu dans `scripts/_copier-base.sh:148`, le seul appelant, qui passe toujours l'instantané : branche retirée, l'instantané devient obligatoire ; la preuve de la suite passe par la base vivante, qui a une ligne de plus que la copie acceptée |
| la mémoire (`grep -n "partie D)" .github/workflows/guetter-sauvegarde.yml`, `grep -c "❌" scripts/_copier-base.sh scripts/_compter-lignes-sauvegarde.sh`) | « partie D » au lieu de D bis ; « trois refus » sans commande | vrai : corrigé dans le workflow et dans `ARCHITECTURE.md` §771, qui cite la commande et dit dix ; le titre de la partie D (« n'est pas encore codé ») ne mentait plus qu'à moitié, il est réécrit |
| les appelants de `rapporter-espace.mjs` (`git grep -n "rapporter-espace" -- .devcontainer package.json`) | `demarrer.sh` et `package.json` oubliés dans le tableau ; le script jamais lancé comme processus | vrai : ajoutés ; `node scripts/rapporter-espace.mjs` lancé sans jeton et avec un faux `gh` qui refuse tout : module chargé, rien publié, code 0 |
| un troisième client S3 (`grep -rln "new S3Client" scripts src`) | `serveur-sauvegarde.mjs:116` refait le client de `s3-storage.ts` sans dire pourquoi | écarté, raison écrite dans le code (`scripts/serveur-sauvegarde.mjs`, au-dessus de `forcePathStyle`) : `src/server/storage/s3-storage.ts:17` est en TypeScript, que l'image de la copie ne fait pas tourner, et lit les variables d'un autre compartiment, avec une clé qui efface |
| ce qu'elle n'a pas pu vérifier | les variables GitHub ; les chiffres des suites ; `pg_dump` et `aws` sur GitHub ; le déclencheur vers un conteneur privé, le `/tmp` du conteneur, `idle_in_transaction_session_timeout`, les noms des droits ; ce que la clé de lecture voit ; 48 heures contre 30 jours, et la proposition d'ajouter sa question à `docs/QUESTIONS.md` | les variables : le passage du déploiement le montre (ci-dessus). Les suites : toutes rejouées, chiffres ci-dessus. GitHub : les essais lancent déjà `psql` (`.github/workflows/ci.yml:103`) mais sous mot de passe, ce que la suite ne savait pas faire : corrigé (voir le tableau). `idle_in_transaction_session_timeout` : une heure, lue par l'API, gardée (voir « fait autrement »). Le `/tmp` : la copie au banc pèse 745 727 octets avant compression, pour 512 Mo. La clé de lecture : elle ne lit ni les journaux ni le compartiment (`docs/A-FAIRE.md` §20), la fiche du guetteur le disait à tort, corrigé. Le déclencheur et les droits : pas vérifiable ICI, voir plus haut. 30 jours et `QUESTIONS.md` : dits dans le message de fin |

Trouvé en corrigeant, par la session elle-même : le motif du compte ne lisait pas un nom de table chiffré (`grep '^COPY public' <copie> \| grep -vc '^COPY public\.[a-z_]* '` : 0 aujourd'hui, mais une telle table sortait de la comparaison sans un mot), corrigé, avec un refus si un bloc n'est pas lu ; l'ordre de tri non fixé, corrigé par `LC_ALL=C`.

## La mesure

- trouvé par la revue : 9 (dix trouvailles, une écartée avec sa raison)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- **Toi** : tes neuf gestes de branchement, que je te guiderai un par un (`docs/scaleway-a-transmettre.md`, partie D bis). Rien ne copie avant.
- **Toi** : ton go pour le contrôle du niveau 2 (`npm run verifier:avant-fusion`), puis pour `main`.
- **Plus tard, à coder** : la restauration d'essai d'une copie horaire (SCW-22 : `eprouver-restauration.ts` lit un `.sql`, il faudra lui apprendre le `.sql.gz`) ; la copie hors de Scaleway (SCW-24 à 26, fournisseur à choisir).
