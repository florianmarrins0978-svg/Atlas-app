# Lot : mise en ligne automatique de Cause sur Scaleway

Premier lot sur `main` le 4 décembre 2026 (niveau 2 au vert, 649/649). Second lot, **l'amorçage de la base** (§6 bis), sur la branche `claude/trusting-archimedes-r5nhwz`, en attente de ton « oui ». **Rien n'est déployé.** Le vrai déploiement n'est **pas vérifiable ICI** : il se jouera sur ton compte Scaleway.

## En bref

| | Verdict |
|---|---|
| 1. Dockerfile et `.dockerignore` | **fait, éprouvé ici** : l'image se construit, démarre, répond |
| 2. Le workflow, a à d | **fait** ; chaque décision est éprouvée contre une fausse API Scaleway, le migrateur contre une vraie base |
| 3. Où jouer les migrations | **tranché : un conteneur « migrateur » privé**, dans le réseau privé de la base (§3) |
| 4. Les secrets | la liste exacte est au §4. C'est toi qui les poses |
| 5. Le retour arrière | **un geste**, et un retour automatique si la vérification échoue (§5) |
| Préalable : le limiteur dans PostgreSQL (0214) | **rempli** : arrivé sur `main` ce soir, refusionné, et l'image démarre sans Redis |
| **Préalable trouvé en route** : amorcer la base Scaleway | **fait, éprouvé ici** : le migrateur l'amorce lui-même à chaque déploiement (§6 bis) |

## 1. L'image

| Point | Fondement |
|---|---|
| Trois étapes : dépendances, construction, image servie, plus une cible `migrateur` | `Dockerfile` |
| Image servie : 400 Mo compressés, sans dépendance de développement ni cache de construction | `npm prune --omit=dev`, `.next/cache` retiré |
| Utilisateur `node` (uid 1000), jamais root | vérifié par `id` dans les deux images |
| Aucun secret dans l'image, aucun certificat du poste | vérifié par `env` dans l'image |
| `.dockerignore` : `.env*`, `.git`, `node_modules`, `*.pem`, `cles-banque/`, `.storage` | `.dockerignore` |
| Démarrage réel : `live` 200, `ready` 200 sur une vraie base PostgreSQL 16, `/login` 200 | essai du 4 décembre |

**Fait autrement que demandé :**

1. **Pas de sortie `standalone`.** L'appli lit à l'exécution des fichiers par un chemin calculé (polices et profil de couleur des PDF, photos de `public/`, `drizzle/`) que le traçage de `standalone` ne voit pas. L'image aurait démarré, et la première facture en PDF serait tombée. Il fallait aussi toucher `next.config.ts`, que ton banc partage. L'image sert donc par `next start`, comme ton banc.
2. **La construction reçoit des valeurs factices**, les mêmes que la CI : `next build` instancie la configuration et la refuse sinon. Elles ne sortent pas de l'étape de construction.

**Corrigé noir sur blanc :** mon premier `.dockerignore` excluait `appli/`, `donnees/`, `maquettes/` « parce qu'ils ne s'exécutent pas ». La construction est tombée deux fois : des écrans importent des fichiers d'`appli/`, et `next build` vérifie les types de tout le dépôt. Une recherche dans le code ne l'avait pas vu, la construction si.

## 2. Le workflow

`.github/workflows/deployer-scaleway.yml`, à chaque poussée sur `main` (sauf `docs/` et `.md`), et à la main.

| Étape | Ce qui l'arrête |
|---|---|
| a. construire les deux images, étiquetées par le commit (12 caractères), et les pousser | une construction rouge |
| b. le migrateur passe sur l'image du commit, puis joue `npm run db:migrate` sous `atlas_owner` | toute réponse autre que 200 avec `ok: true` |
| c. **seulement si b est vert**, l'appli passe sur la nouvelle image ; on attend qu'elle soit prête **après** la demande | statut `error`, ou pas prête en 10 minutes |
| d. l'adresse publique : `live` 200, **`ready` 200**, et `/api/health/banc` annonce **ce** commit | l'un des trois, pendant 5 minutes |

**Pourquoi `ready` en plus de `live`** : à l'essai, sans clé Brevo, `live` répondait 200 et `/login` 500. `live` seul laisserait passer un déploiement cassé. `ready` lit la configuration et joint la base.

**Si une migration échoue** : rien n'est basculé, l'ancienne version continue de servir. **Si d échoue après la bascule** : l'image d'avant est remise d'elle-même, et le travail reste rouge pour que tu le voies.

**Deux poussées rapprochées se mettent en file**, sans s'annuler : couper un déploiement entre migration et bascule n'est jamais utile.

**Rien ne part tant que Scaleway n'est pas branché** : sans variable, le travail est sauté, sans rouge. Le branchement se fait en deux temps (§4) parce que la console demande une image existante pour créer un conteneur.

**Le dépôt est public, ses journaux aussi.** Aucune étape n'écrit une clé. Le migrateur ne renvoie ni journal ni erreur de la base, seulement un compte et le nom du fichier en échec : une erreur PostgreSQL peut citer l'adresse e-mail d'un client. Le détail reste dans les journaux Scaleway, que seul ton compte lit.

### Ce qui l'éprouve

| | Résultat |
|---|---|
| `scripts/test-deployer-scaleway.ts` : 20 cas, dont 11 qui doivent arrêter le déploiement | **20/20 vert** |
| ce contrôle sait-il rougir ? vérification de `ready` retirée exprès | **rouge**, sur le bon cas |
| l'image du migrateur sur une base neuve, sous `atlas_owner` | **221 migrations en 0,9 s**, toutes les tables à `atlas_owner` ; rejouée : 0 appliquée |
| l'outil vérifie la vraie image de l'appli | vert sur le bon commit, rouge sur un autre |
| **la chaîne entière, sur `main` refusionné** : base neuve, migrateur, puis appli sous `atlas_app` **sans `REDIS_URL`** | 222 migrations ; `live`, `ready`, `/login` à 200 ; bon commit vérifié |
| types, style, pansements, tirets, nom de Cause | verts |
| `actionlint` (contrôle des workflows) | **pas joué** : refusé sur ce poste. Relu à la main, et la relecture a trouvé deux défauts, corrigés |
| `npm run verifier:avant-fusion` (niveau 2, exigé avant `main`) | **649/649 vert**, puis poussé sur `main` ; le workflow y a conclu « ignoré », comme voulu |

## 3. Où jouer les migrations : un conteneur « migrateur » privé

La documentation de Scaleway (lue le 4 décembre 2026 dans leur dépôt public `scaleway/docs-content`) : *« Serverless Jobs does not currently support Scaleway VPC or Private Networks »*. Une tâche ne joindrait donc la base qu'en l'ouvrant sur Internet. Une liste d'adresses autorisées l'ouvrirait aussi, puisque les machines GitHub n'ont pas d'adresse fixe, et mettrait le mot de passe propriétaire dans GitHub.

| | Job Scaleway | Adresses autorisées | **Migrateur privé (retenu)** |
|---|---|---|---|
| La base a une adresse publique | oui | oui | **non** |
| Mot de passe `atlas_owner` | Scaleway | GitHub | **Scaleway seulement** |
| Ce qu'un attaquant peut viser | la base | la base | une adresse qui exige une clé Scaleway, et qui ne sait que jouer les migrations du dépôt |
| Coût | quasi nul | nul | quasi nul : quelques secondes par déploiement (confiance moyenne sur le tarif) |

Le migrateur (`scripts/serveur-migrations.mjs`) ne lit rien de la requête : il joue les migrations portées par son image, celles du commit qui va être servi. Il attend que la base réponde avant de jouer, parce que Scaleway prévient que le réseau privé peut refuser quelques secondes au démarrage. Deux appels qui se croisent : le second est refusé.

**Le jour où les Jobs rejoindront un réseau privé**, on pourra remplacer ce conteneur par une tâche.

## 4. Les secrets et variables, et où cliquer

**Mis à jour le 5 décembre 2026 : la pile part provisoirement à Amsterdam (`nl-ams`)**, Paris étant fermé aux bases gérées. La liste qui fait foi pour les régions, avec la nouvelle variable GitHub `SCW_REGION`, SCW-01 à SCW-26 et le retour à Paris, est `docs/scaleway-a-transmettre.md`. Ci-dessous, la version d'origine écrite pour Paris.

**Aucun ne va dans le dépôt.** Les menus Scaleway cités sont ceux de leur documentation au 4 décembre 2026 (confiance moyenne sur les intitulés exacts).

### Dans l'ordre

1. **Réseau privé.** Console Scaleway, menu **Network**, puis **Private Networks**, **Create**, région Paris. Nom : `cause-prive`.
2. **Base.** **Databases**, **PostgreSQL & MySQL**, ta base, onglet **Overview**, attacher `cause-prive`. Puis **retirer le point d'accès public** (« public endpoint ») : la base n'est plus joignable que par le réseau privé. Noter son **adresse privée**.
2 bis. **Les trois utilisateurs**, onglet **Users**, **Create user**, l'interrupteur « admin » **éteint** pour les trois, **la base encore vide** :

| Utilisateur | Permission sur la base |
|---|---|
| `atlas_owner` | **All** (il crée les tables) |
| `atlas_app` | **Read/Write** |
| `atlas_sauvegarde` | **Read** |

   Le migrateur vérifie ces cases à chaque déploiement et refuse en nommant celle qui manque. **Ensuite, ne plus jamais recliquer « Update permissions » sur `atlas_app`** : Scaleway redonnerait alors la lecture de toutes les tables, y compris celles que des migrations lui ferment exprès (les mots de passe des comptes).
3. **Registre.** **Containers**, puis **Container Registry**, **Create namespace**, nom `cause`, région Paris, **privé**. L'adresse est `rg.fr-par.scw.cloud/cause`.
4. **Clé de déploiement.** **IAM**, puis **Applications**, **Create application**, nom `cause-deploiement`. Lui donner une politique limitée au projet `cause-beta` avec trois droits : `ContainerRegistryFullAccess`, `ContainersFullAccess`, `ContainersPrivateAccess`. Puis **API keys**, **Generate API key**. La clé secrète ne s'affiche qu'une fois.
5. **GitHub, premier temps.** Dépôt, **Settings**, **Secrets and variables**, **Actions** :

| Onglet | Nom | Valeur |
|---|---|---|
| Secrets | `SCW_SECRET_KEY` | la clé secrète de l'étape 4 |
| Variables | `SCW_REGISTRE` | `rg.fr-par.scw.cloud/cause` |

   Puis onglet **Actions**, « Déployer sur Scaleway », **Run workflow** : les deux images se construisent et se poussent, rien d'autre.

6. **Les deux conteneurs.** **Serverless**, **Containers**, **Create namespace** `cause`, région Paris. Dedans, deux conteneurs, chacun depuis le registre, sur l'image que l'étape 5 vient de pousser :

| | `cause` (l'appli) | `cause-migrateur` |
|---|---|---|
| Image | `cause:<commit>` | `cause-migrateur:<commit>` |
| Port | 3000 | 8080 |
| Mémoire, processeur | 1024 Mo, 500 mvCPU | 512 Mo, 250 mvCPU |
| Instances | min 0, max 2 | min 0, max 1 |
| Confidentialité | **Public**, HTTPS seulement | **Private** |
| Délai d'une requête | par défaut | **15 minutes** (une migration longue) |
| Réseau privé | `cause-prive` | `cause-prive` |
| Vérification de santé | HTTP `/api/health/live` | HTTP `/sante` |

7. **Les valeurs de l'appli** (conteneur `cause`, onglet **Settings**). Scaleway le dit : *« Secrets on Serverless Containers are not linked with Secret Manager product yet »*. **Secret Manager** (menu **Security & Identity**) garde donc la copie de référence et ses versions (SCW‑17, SCW‑18) ; le conteneur en reçoit une copie, dans sa section **Secrets**.

| Secrets du conteneur (et dans Secret Manager) | |
|---|---|
| `DATABASE_URL` | `postgresql://atlas_app:<mot de passe>@<adresse privée>:5432/<base>`, rôle **atlas_app** |
| `AUTH_SECRET` | 32 caractères tirés au hasard, au moins |
| `CRON_SECRET` | 16 caractères au moins |
| `STORAGE_S3_ACCESS_KEY_ID`, `STORAGE_S3_SECRET_ACCESS_KEY` | la clé limitée au compartiment des fichiers |
| `BREVO_API_KEY` | ta clé Brevo |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | tes clés d'IA |
| `SENTRY_DSN` | facultatif |

| Variables simples du conteneur | |
|---|---|
| `ATLAS_DEPLOIEMENT` | `production` |
| `ATLAS_URL_PUBLIQUE` | l'adresse finale, par exemple `https://app.cause.fr` |
| `ATLAS_RP_ID` | le domaine seul, par exemple `app.cause.fr`. **À fixer avant le premier compte** : le changer efface les connexions Face ID |
| `AUTH_TRUST_HOST` | `true` (Scaleway termine le HTTPS devant l'appli) |
| `ATLAS_PROXY_SAUTS` | `1` (un seul relais devant l'appli ; confiance moyenne, à mesurer au premier déploiement) |
| `STORAGE_PROVIDER` | `s3` |
| `STORAGE_S3_BUCKET` | le nom du compartiment |
| `STORAGE_S3_REGION` | `fr-par` |
| `STORAGE_S3_ENDPOINT` | `https://s3.fr-par.scw.cloud` |
| `COURRIEL_EXPEDITEUR` | l'adresse d'envoi de cause.fr |

8. **La valeur du migrateur** (conteneur `cause-migrateur`, **Secrets**) : `DATABASE_URL` = `postgresql://atlas_owner:<mot de passe>@<adresse privée>:5432/<base>`, rôle **atlas_owner**. C'est le seul endroit où ce mot de passe existe, avec Secret Manager.
9. **GitHub, second temps.** **Variables** :

| Nom | Valeur |
|---|---|
| `SCW_CONTENEUR_APPLI` | l'identifiant du conteneur `cause` (page du conteneur, « Container ID ») |
| `SCW_CONTENEUR_MIGRATEUR` | l'identifiant de `cause-migrateur` |
| `SCW_URL_PUBLIQUE` | la même adresse que `ATLAS_URL_PUBLIQUE` |

   À partir de là, chaque poussée sur `main` déploie.

## 5. Le retour arrière

**Automatique** : si l'étape d échoue, l'image d'avant est remise, et le travail reste rouge.

**À la main, en un geste** : GitHub, onglet **Actions**, « Revenir en arrière sur Scaleway », **Run workflow**, et le commit à remettre (12 caractères ; il figure dans l'écran Réglages et dans le nom des images du registre). Le workflow refuse ce qui n'est pas un commit, vérifie que l'image existe, la fait servir, puis vérifie l'adresse publique.

**Il ne touche pas à la base** : aucune migration jouée, aucune défaite, rien de perdu. C'est sûr tant que le dépôt suit la règle « étendre, puis contracter plus tard » : une version d'avant tourne sur le schéma d'après. Revenir avant une migration qui **retire** une colonne ferait tomber des écrans, et la vérification finale le dirait.

## 6. Ce qui reste, et qui peut le trancher

| | Qui |
|---|---|
| **Ton « oui »** pour `npm run verifier:avant-fusion` (niveau 2), puis la poussée sur `main` : sans variable Scaleway, le workflow ne fait rien | toi |
| **Ton « oui »** pour `npm run verifier:avant-fusion` (niveau 2) du second lot, l'amorçage (§6 bis), puis `main` | toi |
| Les étapes 1 à 9 du §4, 2 bis compris | toi |
| Faire le ménage des vieilles images du registre (environ 400 Mo par commit ; quelques euros par mois si rien ne les efface) | plus tard |
| Le premier vrai déploiement : **pas vérifiable ICI** | ton compte Scaleway |

## 6 bis. Second lot : l'amorçage de la base

**Le problème.** En CI et sur ton espace, un script joué en administrateur (`scripts/bootstrap-postgres-ci.sql`) donne d'avance à `atlas_app` les droits sur chaque table future. Plusieurs migrations comptent dessus et ne donnent aucun droit. Chez Scaleway personne ne le jouerait : l'appli démarrerait, `ready` serait vert, et **plus de cent tables lui seraient fermées ou amputées** (mesuré par le test, sans l'amorçage).

**Ce qui est fait.** Le migrateur l'amorce lui-même, à chaque déploiement, avant et après les migrations (`scripts/_amorcer-base.mjs`). Rejoué, il ne change rien.

| Point | Verdict |
|---|---|
| droits par défaut de `atlas_owner` vers `atlas_app` | **posés** ; les droits obtenus sont ceux de la CI, **table par table, dans les deux sens** |
| SCW‑05 : `atlas_app` ne traverse pas la RLS | **vérifié à chaque déploiement** ; sinon refus, rien n'est basculé |
| SCW‑06 : le rôle `atlas_sauvegarde` | à créer par toi (§4, étape 2 bis) ; le migrateur refuse s'il traverse la RLS |
| SCW‑07 : la politique de lecture de la sauvegarde sur chaque table sous RLS | **posée après les migrations**, donc aussi sur la table créée le jour même |
| une case de la console oubliée | **refus qui nomme la case** à cocher |

**Ce qui a été corrigé avant livraison, noir sur blanc.** Ma première version :

1. rejouait à chaque déploiement « tous les droits sur toutes les tables » à `atlas_app`, ce qui aurait rouvert la table des comptes que la migration 0064 lui ferme. Retiré avant le premier essai ;
2. tentait de donner elle-même le droit de connexion. Or Scaleway l'interdit, et PostgreSQL ne lève alors qu'un avertissement. Le migrateur aurait répondu « posé », et l'appli ne se serait jamais connectée. Le test l'a montré rouge (« CONNECT à atlas_app » annoncé, rien de posé). Désormais il vérifie, et refuse en disant quoi cocher.

| Épreuve | Résultat |
|---|---|
| `scripts/test-amorcer-base-scaleway.ts`, base neuve « à la Scaleway » | **14/14** ; **rouge sans l'amorçage** (4 échecs, dont plus de cent tables aux droits faux) |
| l'image du migrateur rebâtie, sur une base neuve, deux fois | 222 migrations, puis 0, réponse 200 |
| `test-deployer-scaleway.ts`, pansements, tirets, style | verts |
| `npm run verifier:avant-fusion` (niveau 2) | **pas joué** : il attend ton « oui » |

**Confiance moyenne** sur un point que je ne peux pas éprouver ici : que la case « Read/Write » de Scaleway donne bien la connexion et l'usage du schéma. Si ce n'est pas le cas, le premier déploiement s'arrête sur un refus clair, sans rien basculer.

