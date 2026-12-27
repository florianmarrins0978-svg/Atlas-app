# Scaleway : la liste complète à transmettre

Réécrite le 5 décembre 2026. **Paris est fermé aux bases gérées** (stock bas, ticket Scaleway #1643695, sans date) : toute la pile part **provisoirement à Amsterdam, `nl-ams`**. Elle réunit `docs/lot-deploiement-scaleway.md` §4 (la mise en ligne) et `docs/lot-sauvegarde-cloture.md` §11 (SCW-01 à SCW-26). En cas d'écart, ce sont eux qui font foi.

**Corrigé noir sur blanc** : la version du 4 décembre s'arrêtait à SCW-18. Il manquait SCW-19 à SCW-26, dont la copie hors de Scaleway (SCW-24 à 26), l'alerte d'échec de sauvegarde (SCW-21) et la restauration d'essai (SCW-22). Ils sont ajoutés ci-dessous (partie D).

## À lire d'abord, par la session qui reçoit cette liste

- **Les secrets ne vont jamais dans le dépôt, il est public.** C'est le patron qui les tape dans la console et dans GitHub. Une session ne peut pas le faire.
- **Rien ne se joue à la main sur la base Scaleway** : pas de seed, pas de `db:push`, pas de migration lancée depuis un poste. Les migrations passent uniquement par le conteneur `cause-migrateur`, à chaque poussée sur `main`.
- **Tout dans la même région, `nl-ams`** : base, réseau privé, registre, compartiments, conteneurs, Secret Manager. Un conteneur ne rejoint qu'un réseau privé de sa région.
- **L'ordre compte.** Certaines cases ne se rattrapent pas après coup (marquées « une seule fois »).
- **Une session lit Scaleway elle-même depuis le 26 décembre 2026** : l'application IAM `LECTURE CLAUDE`, policy limitée au projet `Cause-beta`, droits `RelationalDatabasesReadOnly` et `ContainersReadOnly`, clé d'un an. Elle n'est dans aucune variable : le mandataire de l'environnement l'ajoute (en-tête `X-Auth-Token`) à chaque requête vers `api.scaleway.com`. Essai : `curl -s https://api.scaleway.com/rdb/v1/regions/nl-ams/instances`. Elle ne lit ni le stockage objet (fichiers des clients) ni Cockpit (journaux) : un 403 hors de ces deux droits est attendu.
- Les intitulés des menus viennent de la documentation Scaleway au 4 décembre 2026. Confiance moyenne sur les mots exacts, bonne sur ce qu'ils font.

## Le volume de la base : Block Storage, finalement (5 décembre 2026)

**Corrigé noir sur blanc.** La liste disait Local Storage, parce que sous Block Storage les copies **automatiques** de Scaleway sont des instantanés, qu'on ne télécharge pas. C'est vrai (onglet Paramètres, « Configuration des snapshots » : automatisé, tous les jours). Mais l'argument ne pèse plus : la copie horaire SCW-16, obligatoire avant le premier client quel que soit le volume, se télécharge toujours ; et l'onglet **Sauvegardes** sait faire à la demande des exportations logiques complètes (photos du patron, 5 décembre 2026).

Restent pour Block Storage, et Scaleway le marque « recommandé » : le disque **s'agrandit** sans changer de base, et les données sont **copiées sur plusieurs disques**, alors qu'un SSD local ne survit à la panne de son disque que par la dernière sauvegarde. Le prix (environ 1 € par mois pour 10 Go) ne pèse pas.

**Donc : on garde la base créée en Block Storage 5K, 10 Go. Ne pas la supprimer.** La copie horaire (SCW-16) reste obligatoire avant le premier client, comme pour tout volume.

## A. La base (avant tout le reste)

| | Ce qu'on fait | Valeur | Une seule fois ? |
|---|---|---|---|
| SCW-01 | l'instance PostgreSQL gérée | **faite** : `Cause-beta-db`, PostgreSQL 17, DB-DEV-S, **Block Storage 5K 10 Go**, chiffrée, Amsterdam | |
| SCW-02 | sauvegardes automatiques | activées. **Vérifié le 26 décembre 2026** sur sa photo : onglet snapshot, **21** instantanés pour une base créée 21 jours plus tôt, un par jour, aucun encore effacé ; le dernier du jour même à 16 h 57 (sa réponse). **Relu par l'API le même soir** : `backup_schedule` 24 h, 30 jours, actif ; 21 instantanés `ready`, chacun expire 30 jours après sa création Onglet Sauvegardes : 0, aucune exportation logique | |
| SCW-03 | leur rétention | **30 jours** (le défaut est 7). **Fait** : sa réponse du 26 décembre 2026, « 30 jours ». Selon la documentation de Scaleway (lue par recherche, pages fermées à la lecture automatique), un instantané survit à la suppression de la base mais reste dans sa région : il ne protège ni d'un compte perdu ni d'un compte piraté (SCW-24) | |
| SCW-04 | leur fréquence | la plus haute proposée | |
| 1 | réseau privé : **Network**, **Private Networks**, **Create** | **fait le 5 décembre 2026** : `Cause-prive` dans le VPC `Cause-VPC`, Amsterdam, 172.16.12.0/22 | |
| 2 | attacher la base à `cause-prive`, puis **retirer le point d'accès public** | attachée le 5 décembre 2026 : adresse privée **172.16.12.2:5432**, base logique **`rdb`**. point d'accès public **retiré** le même jour | |
| 2 bis | onglet **Users**, trois utilisateurs, interrupteur « admin » **éteint**, **sur la base encore vide** | **fait le 5 décembre 2026**, vérifié sur photo : les trois sur « Non », permissions sur `rdb` | **oui** |

| Utilisateur | Permission | Pourquoi |
|---|---|---|
| `atlas_owner` | **All** | il crée les tables (migrations) |
| `atlas_app` | **Read/Write** | l'appli ; ne doit jamais traverser la RLS (SCW-05) |
| `atlas_sauvegarde` | **Read** | la copie horaire (SCW-06) |

**Ensuite, ne plus jamais cliquer « Update permissions » sur `atlas_app`.** Scaleway lui rouvrirait toutes les tables, y compris celle des mots de passe. Rien dans le code ne le détecte.

SCW-07 (la lecture de la sauvegarde sur chaque table) : **rien à faire**, le migrateur la pose à chaque déploiement.

## B. Les fichiers et les copies de la base

| | Ce qu'on fait | Valeur |
|---|---|---|
| SCW-08 | compartiment objet des fichiers (photos, PDF) | **fait le 5 décembre 2026** : `cause-fichiers`, **`nl-ams`**, privé, chiffré SSE-ONE. Essai gratuit jusqu'au 5 mars 2027 |
| SCW-09 | versionnage dessus | **fait** |
| SCW-10 | Object Lock dessus | **fait** : Gouvernance, 30 jours |
| SCW-11 | cycle de vie | **fait** : règle `purge-anciennes-versions`, versions non courantes supprimées après 31 jours, envois multiparties incomplets après 7 jours. **Jamais** d'expiration de la version actuelle |
| SCW-12 | compartiment des copies de la base, **dans un autre projet** | **fait le 5 décembre 2026** : `cause-sauvegardes`, **`nl-ams`**, projet `Cause-sauvegardes`, privé, SSE-ONE |
| SCW-13 | Object Lock dessus | **fait** : Conformité (Compliance), 30 jours |
| SCW-14 | une clé d'accès **écriture seule** sur `cause-sauvegardes` | sans droit de suppression. La copie horaire est codée (26 décembre 2026) : application `cause-sauvegarde-ecriture`, partie D bis |
| SCW-15 | une clé d'accès **lecture seule** sur `cause-sauvegardes` | pour le guetteur et pour restaurer : application `cause-sauvegarde-lecture`, partie D bis |
| SCW-16 bis | cycle de vie sur `cause-sauvegardes` | **fait le 5 décembre 2026** : règle `purge-anciennes-versions`, 31 jours et 7 jours, comme `cause-fichiers`. **À compléter avec la copie horaire** (partie D bis) : chaque copie a un nom neuf, et sans règle d'expiration elle serait gardée pour toujours |

SCW-16 (la copie horaire elle-même) : voir la partie D, et ses gestes de branchement en D bis.

## C. La mise en ligne

| | Ce qu'on fait | Valeur |
|---|---|---|
| 3 | **Container Registry**, **Create namespace** | **fait le 5 décembre 2026** : `cause`, **`nl-ams`**, **privé**, projet `Cause-beta` ; adresse **`rg.nl-ams.scw.cloud/cause`** |
| 4 | **IAM**, **Applications**, **Create application** | **fait le 5 décembre 2026** (sauf la clé) : application `cause-deploiement`, policy `cause-deploiement-droits`, limitée au projet `Cause-beta`, droits `ContainerRegistryFullAccess`, `ContainersFullAccess`, `ContainersPrivateAccess` ; puis **Generate API key** (la clé secrète ne s'affiche qu'une fois). **Expiration : 4 décembre 2027**, l'organisation borne les clés à un an |
| 5 | GitHub, dépôt, **Settings**, **Secrets and variables**, **Actions** | **secret et trois variables posés le 5 décembre 2026**, vérifiés sur photo. secret `SCW_SECRET_KEY` (la clé de l'étape 4) ; variables **`SCW_REGISTRE` = `rg.nl-ams.scw.cloud/cause`** et **`SCW_REGION` = `nl-ams`**, **`SCW_CLE_EXPIRE_LE` = `2027-12-04`** (la date d'expiration de la clé : un rappel automatique ouvre une fiche GitHub trente jours avant) ; puis **Actions**, « Déployer sur Scaleway », **Run workflow** (pousse les deux images, rien d'autre) |
| 6 | **Serverless**, **Containers**, namespace `cause` en **`nl-ams`**, deux conteneurs depuis le registre | namespace fait le 5 décembre 2026. **`cause-migrateur` créé le 5 décembre 2026**, vérifié sur photo : image `cause-migrateur:fbc02907bb52`, réglages du tableau ci-dessous, HTTPS seulement, endpoint privé désactivé, sonde de démarrage non cochée. **`cause` créé le 5 décembre 2026**, statut Prêt vérifié sur photo : ID `22bb42e5-75a5-49fe-9f32-cccf3409e112`, image `cause:fbc02907bb52`, port 3000, public, HTTPS seulement, réseau privé `Cause-prive`, sonde HTTP `/api/health/live`, 10 variables et 8 secrets. **Premier déploiement réussi le 5 décembre 2026** (commit f93f67a0a5ac) : 222 migrations appliquées, l'appli répond sur https://app.cause.fr (live 200, ready 200). Les deux `DATABASE_URL` ont dû être retapées : l'une portait une empreinte `$argon2id…` à la place de l'adresse |

`SCW_REGION` est **nouvelle** (5 décembre) : la région était écrite en dur à Paris dans les workflows. Sans elle, le déploiement s'arrête et la nomme.

| | `cause` (l'appli) | `cause-migrateur` |
|---|---|---|
| Image | `cause:<commit>` | `cause-migrateur:<commit>` |
| Port | 3000 | 8080 |
| Mémoire, processeur | 1024 Mo, 500 mvCPU | 512 Mo, 250 mvCPU |
| Instances | min 0, max 2 | min 0, max 1 |
| Confidentialité | **Public**, HTTPS seulement | **Private** |
| Délai d'une requête | par défaut | **15 minutes** |
| Réseau privé | `cause-prive` | `cause-prive` |
| Vérification de santé | `/api/health/live` | `/sante` |

**7. Secrets du conteneur `cause`** (une copie aussi dans **Secret Manager**, région `nl-ams`, avec sa date : SCW-17 ; ne jamais supprimer une version de moins de 30 jours : SCW-18). **Cette copie n'a jamais été faite** : le 16 décembre 2026, sa capture de Secret Manager `nl-ams` le montrait vide, et la console ne rend pas la valeur d'un secret de conteneur une fois posé. Un secret perdu se remplace donc, il ne se relit pas

| Nom | Valeur |
|---|---|
| `DATABASE_URL` | `postgresql://atlas_app:<mot de passe>@<adresse privée>:5432/<base>` |
| `AUTH_SECRET` | 32 caractères au hasard, au moins |
| `CRON_SECRET` | 16 caractères au moins |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | la paire des notifications sur le téléphone, tirée **une seule fois** par `node scripts/cles-notifications.mjs` et gardée (à garder hors du dépôt : la copie dans Secret Manager n'existe pas, voir l'en-tête de cette étape). Sans elle, Réglages, Notifications dit « Pas encore en service sur Cause. ». **Ne jamais la changer** : une paire neuve rend muets les téléphones déjà abonnés. Absente de cette liste jusqu'au 16 décembre 2026, d'où sa capture de ce jour-là. **Posée le 16 décembre 2026**, l'essai reçu sur son iPhone |
| `STORAGE_S3_ACCESS_KEY_ID`, `STORAGE_S3_SECRET_ACCESS_KEY` | la clé de l'application IAM **`cause-fichiers`** (créée le 5 décembre 2026, policy `cause-fichiers-droits` : `ObjectStorageObjectsRead`, `Write`, `Delete`, projet `Cause-beta` seul, donc jamais `cause-sauvegardes`). Clé à générer au moment de remplir ce secret, projet préféré Object Storage `Cause-beta`, **expiration 4 décembre 2027** comme celle du déploiement : le même rappel couvre les deux |
| `BREVO_API_KEY` | clé Brevo **`cause-production`** créée le 5 décembre 2026 : accès restreint, **seulement Emails transactionnels sur Tous** (l'appli n'appelle que `POST /v3/smtp/email`, vérifié), expire le 5 décembre 2027 ou après 90 jours sans servir ; couverte par le même rappel |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | les clés d'IA. Anthropic : clé `cause-production` dans la console Claude. OpenAI : clé de compte de service `cause-production`, projet Default, sans expiration (son choix du 5 décembre 2026), plafond de dépenses à poser à 20 $ et alerte à 15 $ (menu Alerts) |
| `SENTRY_DSN` | facultatif |
| `ATLAS_PAIEMENT_CLE` | la clé secrète Stripe. **Posée le 21 décembre 2026 avec une clé de TEST (`sk_test_…`)** : son essai était fini et l'écran Abonnement disait « Le paiement n'est pas encore branché » (le bouton ne s'allume qu'avec elle, `src/server/paiement/stripe.ts:67`). Abonnement Entreprise pris le soir même avec Apple Pay, dans l'environnement de test de Stripe, sans rien débiter. **Avant d'ouvrir les ventes, la remplacer par la clé `sk_live_…`** : avec une clé de test, n'importe qui s'abonne gratuitement avec la carte 4242, et un abonnement de test n'existe plus pour la clé réelle |
| `ATLAS_PAIEMENT_SECRET_CROCHET` | le secret du webhook Stripe (`whsec_…`). **Posé le 21 décembre 2026, en TEST** : destination « cause production », avis `customer.subscription.updated` reçu en 200 à 22:55 UTC. Dans Stripe, Développeurs, Webhooks : une destination `https://app.cause.fr/api/paiement`, événements `invoice.paid` et `customer.subscription.created`, `.updated`, `.deleted` (`src/app/api/paiement/route.ts`). Sans lui, l'appli ne sait rien des mois suivants : ni renouvellement, ni impayé, ni résiliation faite chez Stripe, ni la facture de Cause. À refaire avec la clé `sk_live_` : un secret de test ne signe pas les événements réels |

**Relevé du conteneur `cause` le 21 décembre 2026, sur ses captures de la console** (les noms seulement). Secrets, 11, puis 12 avec `ATLAS_PAIEMENT_SECRET_CROCHET` le soir même : `ANTHROPIC_API_KEY`, `ATLAS_PAIEMENT_CLE`, `AUTH_SECRET`, `BREVO_API_KEY`, `CRON_SECRET`, `DATABASE_URL`, `OPENAI_API_KEY`, `STORAGE_S3_ACCESS_KEY_ID`, `STORAGE_S3_SECRET_ACCESS_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`. Variables, 10 : celles du tableau ci-dessous, toutes présentes ; le soir même il a ajouté `ATLAS_EDITEUR_EMAIL` et quatre `ATLAS_VENDEUR_…` (sans `ATLAS_VENDEUR_TVA`). Ce que le code lit et que la production n'a pas :

| Absent | Ce qui est éteint | Quand le poser |
|---|---|---|
| `ATLAS_VENDEUR_TVA` (les quatre autres posés le 21 décembre 2026) | la facture d'abonnement de Cause | **`ATLAS_VENDEUR_TVA` reste vide tant que Cause n'a pas de numéro de TVA actif** (sa réponse du 21 décembre 2026) : la facture de Cause ne part pas, et en franchise sa TVA à 20 % codée en dur serait fausse (`TODO.md`) |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_APPLE_ID`, `AUTH_APPLE_SECRET` | entrer avec Google ou Apple : les boutons se dessinent toujours (`src/lib/fournisseurs-connexion.ts`), et répondent « pas encore branché » | s'il veut ces boutons (`docs/entrer-avec-google.md`) |
| `ATLAS_GOOGLE_CLIENT_ID`, `ATLAS_GOOGLE_CLIENT_SECRET`, `ATLAS_GOOGLE_REDIRECTION` | la liaison avec l'agenda Google (`src/server/agenda/google.ts`) | s'il veut la proposer |
| `ATLAS_PENNYLANE_FLUX_URL`, `ATLAS_PENNYLANE_JETON_URL`, `ATLAS_PENNYLANE_ANNUAIRE_URL` | Pennylane n'est pas proposé (`src/server/plateformes/catalogue.ts`) | s'il veut le proposer |
| `SENTRY_DSN` | le relevé automatique des erreurs | facultatif |
| `REDIS_URL` | rien d'éteint : la limite des essais de mot de passe se tient en mémoire, par instance (`src/server/env.ts`, plus exigée depuis le 4 décembre 2026) | facultatif |

**Enregistrer les paramètres d'un conteneur, jamais pendant un déploiement.** Le formulaire de la console renvoie l'image qu'il a lue en s'ouvrant : le 16 décembre 2026, ses deux secrets enregistrés quarante secondes après la bascule de `baea1db` ont remis l'image d'avant, et le déploiement a échoué à sa vérification. Rien de perdu, mais regarder d'abord que « Déployer sur Scaleway » ne tourne pas (GitHub, Actions).

**Variables simples du conteneur `cause`**

| Nom | Valeur |
|---|---|
| `ATLAS_DEPLOIEMENT` | `production` |
| `ATLAS_URL_PUBLIQUE` | **ton domaine**, par exemple `https://app.cause.fr`, jamais l'adresse fournie par Scaleway (voir partie E) |
| `ATLAS_RP_ID` | le domaine seul, par exemple `app.cause.fr`. **Fixé avant le premier compte** : le changer efface les connexions Face ID (SCW-23) |
| `AUTH_TRUST_HOST` | `true` |
| `ATLAS_PROXY_SAUTS` | `1` (à mesurer au premier déploiement, SCW-23) |
| `STORAGE_PROVIDER` | `s3` |
| `STORAGE_S3_BUCKET` | `cause-fichiers` |
| `STORAGE_S3_REGION` | **`nl-ams`** |
| `STORAGE_S3_ENDPOINT` | **`https://s3.nl-ams.scw.cloud`** |
| `COURRIEL_EXPEDITEUR` | l'adresse d'envoi de cause.fr |
| `ATLAS_VENDEUR_NOM`, `ATLAS_VENDEUR_ADRESSE`, `ATLAS_VENDEUR_SIRET`, `ATLAS_VENDEUR_TVA`, `ATLAS_VENDEUR_EMAIL` | l'identité de Cause sur la facture d'abonnement qu'elle émet à chaque paiement reçu : les coordonnées de l'éditeur (`EDITEUR`, `src/lib/attestation-caisse.ts`). **Pas encore posées.** Il en manque une : aucune facture ne part (`src/server/repositories/factures-atlas.ts`) ; la facture que l'artisan voit alors est celle de Stripe. Inutiles tant que `ATLAS_PAIEMENT_SECRET_CROCHET` manque : c'est le webhook qui fait naître la facture |

| | Ce qu'on fait | Valeur |
|---|---|---|
| 8 | secret du conteneur `cause-migrateur` | **posé le 5 décembre 2026**. `DATABASE_URL` = `postgresql://atlas_owner:<mot de passe>@<adresse privée>:5432/<base>`. Le seul endroit, avec Secret Manager, où ce mot de passe existe |
| 9 | GitHub, **Variables** | **`SCW_CONTENEUR_MIGRATEUR` posée le 5 décembre 2026** (`d5d78747-408e-40ae-a801-eef253a0828d`). Restent : `SCW_CONTENEUR_APPLI` (`22bb42e5-75a5-49fe-9f32-cccf3409e112`), `SCW_URL_PUBLIQUE` (même valeur que `ATLAS_URL_PUBLIQUE`) |
| 9 bis | brancher ton domaine sur le conteneur `cause` | onglet du conteneur, domaine personnalisé, puis l'enregistrement DNS que Scaleway indique |
| 10 | **le réveil des rappels** : un déclencheur CRON sur le conteneur `cause` | onglet **Triggers**, **Create trigger**, type **CRON**. Nom `rappels` ; horaire `0 * * * *` ; méthode `POST` ; chemin `/api/cron/notifications` ; un en-tête `x-cron-secret` dont la valeur est celle de `CRON_SECRET`. **`CRON_SECRET` remplacé le 16 décembre 2026 vers 21 h 47** par une valeur neuve, transmise hors du dépôt, l'ancienne étant illisible ; vérifié d'ici : 200 avec elle, 401 avec une autre. **Déclencheur `rappels` créé par lui le 16 décembre 2026 à 21 h 58** (sa capture : CRON, `0 * * * *`, point vert). Au collage de la valeur, Edge a proposé d'enregistrer ce « mot de passe » pour la console : refuser, sinon il remplace le vrai. Son premier effet visible attend l'heure de début des rappels (8 h par défaut, réglable dans Réglages, Notifications), rien ne sonnant hors de leurs heures ; un rappel ne sonne que si son interrupteur téléphone est allumé dans Réglages, Notifications ; arguments `{}`. Sans lui, les réponses de client sonnent sur le téléphone, les rappels jamais |

**Le déclencheur de l'étape 10, vérifié le 16 décembre 2026.** La documentation de Scaleway (page « How to add a trigger to a container », validée le 27 octobre 2025) donne au déclencheur CRON d'un conteneur une méthode, un chemin et des en-têtes : il n'appelle donc pas seulement la racine, et aucune ligne de code n'est à écrire. Ce jour-là, `app.cause.fr/api/cron/notifications` appelé sans le secret rendait 401, donc `CRON_SECRET` est bien posé. Créer un déclencheur ne passe pas par le formulaire des paramètres du conteneur ; l'onglet Paramètres, lui, ne s'enregistre toujours pas pendant un déploiement. La purge (`/api/cron/purge-fichiers`, une fois par jour) se brancherait du même geste ; elle efface les fichiers arrivés au bout de leur durée de conservation, c'est donc sa décision, et elle n'est pas posée.

À partir de l'étape 9, chaque poussée sur `main` déploie : migrer, basculer seulement si c'est vert, vérifier l'adresse publique, revenir en arrière tout seul sinon.

## D. Ce qui reste avant le premier client

| | Quoi | État |
|---|---|---|
| SCW-16 | la **copie horaire** de la base vers `cause-sauvegardes`, sous `atlas_sauvegarde`, nom daté `horaire/atlas-AAAA-MM-JJ-HHmmssZ.sql.gz` (UTC) | **codée le 26 décembre 2026** (`scripts/serveur-sauvegarde.mjs`, `ARCHITECTURE.md` §771) ; **à brancher** : partie D bis |
| SCW-21 | une alerte quand une sauvegarde échoue, vers une adresse lue | **codée le 26 décembre 2026** : le guetteur (`guetter-sauvegarde.yml`) ouvre une fiche GitHub, donc un e-mail au propriétaire du dépôt, quand la dernière copie a plus de trois heures ; **à brancher** : partie D bis |
| SCW-22 | une restauration d'essai complète | avant le premier client, puis tous les 3 mois |
| SCW-24 | une copie par jour **hors de Scaleway**, gardée 30 jours, verrouillée | second fournisseur européen (candidat OVHcloud), **à choisir et à coder** |
| SCW-25 | une copie quotidienne du compartiment des fichiers chez ce même fournisseur | à coder |
| SCW-26 | une copie par mois gardée 12 mois, chez ce fournisseur | à coder |
| SCW-19, SCW-20 | Redis | **rien à faire** : facultatif depuis la migration 0214, et jamais sauvegardé |

## D bis. Brancher la copie horaire (ses gestes, dans cet ordre)

Codée et éprouvée le 26 décembre 2026 ; rien ne copie tant que ces gestes ne sont pas faits. La place prise : une base de 17,8 Mo donne une copie compressée de 96 Ko (mesuré par `scripts/test-copie-horaire-db.ts`) ; la base de production pesait 20 Mo le 26 décembre, soit environ 744 copies de l'ordre de 100 Ko gardées 30 jours. **La garde est de 30 jours, pas de 48 heures** : le verrou Conformité de `cause-sauvegardes` (SCW-13) interdit à quiconque d'effacer une copie avant 30 jours.

Les noms des droits Object Storage ci-dessous ne sont pas relevés sur la console (ses pages d'aide refusent la lecture automatique) : les confirmer sur la liste à l'écran, comme pour la clé « Lecture Claude ».

| | Où | Quoi |
|---|---|---|
| 1 | IAM, Applications | `cause-sauvegarde-ecriture` : policy sur le projet **Cause-sauvegardes**, droit `ObjectStorageObjectsWrite` **seul** (ni lecture, ni suppression). Clé API « Object Storage », projet préféré Cause-sauvegardes, **expiration le 4 décembre 2027**, comme celle du déploiement : le même rappel la couvre |
| 2 | IAM, Applications | `cause-sauvegarde-lecture` : policy sur le projet **Cause-sauvegardes**, droits `ObjectStorageObjectsRead` et `ObjectStorageBucketsRead`. Clé API « Object Storage », projet préféré Cause-sauvegardes, **expiration le 4 décembre 2027**, même raison |
| 3 | base `Cause-beta-db`, onglet Utilisateurs | le mot de passe de `atlas_sauvegarde` : le reprendre, ou le changer s'il n'est noté nulle part (aucun conteneur ne s'en sert encore) |
| 4 | Object Storage, `cause-sauvegardes`, cycle de vie | règle `purge-anciennes-versions` : versions non courantes supprimées après **1 jour** ; règle neuve `expirer-copies-horaires`, préfixe `horaire/`, versions actuelles expirées après **30 jours** |
| 5 | Serverless Containers, namespace `cause` | conteneur `cause-sauvegarde` depuis l'image `cause-sauvegarde:<commit>` du registre (poussée à chaque `main` après ce lot), port **8080**, **privé**, réseau privé `cause-prive`, min 0, max 1, 512 Mo, 250 mCPU, délai 900 s. Variables : `SAUVEGARDE_S3_ENDPOINT` = `https://s3.nl-ams.scw.cloud`, `SAUVEGARDE_S3_REGION` = `nl-ams`, `SAUVEGARDE_S3_BUCKET` = `cause-sauvegardes`. Secrets : `DATABASE_URL` = `postgresql://atlas_sauvegarde:<mot de passe>@172.16.12.2:5432/rdb`, `SAUVEGARDE_S3_ACCESS_KEY_ID` et `SAUVEGARDE_S3_SECRET_ACCESS_KEY` (la clé de l'étape 1) |
| 6 | le conteneur, onglet Triggers | déclencheur CRON `copie-horaire` : horaire `20 * * * *`, fuseau Europe/Paris, méthode `POST`, chemin `/sauvegarder` |
| 7 | GitHub, Variables | `SCW_CONTENEUR_SAUVEGARDE` = l'identifiant du conteneur : chaque `main` lui donne alors l'image du commit |
| 8 | GitHub, Secrets | `SAUVEGARDE_LECTURE_CLE_ACCES` et `SAUVEGARDE_LECTURE_CLE_SECRETE` (la clé de l'étape 2) |
| 9 | GitHub, Variables, **en dernier** | `SAUVEGARDE_S3_BUCKET` = `cause-sauvegardes` : le guetteur s'allume, une fois la première copie arrivée |

**C'est bon quand** les journaux du conteneur disent « Copie déposée … base lue en N ms » à 20 de chaque heure (au banc, une base de 17,8 Mo se lit en moins d'une demi-seconde), et que le guetteur, lancé à la main (Actions, « Guetter la copie horaire de la base », Run workflow), est vert. Le déclencheur d'un conteneur privé passe sans jeton selon la documentation de Scaleway (confiance moyenne) ; s'il ne passe pas, le guetteur le dira en trois heures.

## E. Comment savoir que c'est bon

1. GitHub, **Actions**, « Déployer sur Scaleway », **Run workflow** : il doit finir **vert**.
2. Ouvrir `https://<ton domaine>/api/health/ready` : il doit répondre 200.
3. Ouvrir l'écran **Réglages** de l'appli : la version servie porte le dernier commit de `main`.

Si l'étape « Migrer » échoue sur un refus qui nomme une case de la console (« All », « Read/Write », « Read »), c'est l'étape 2 bis. Le refus arrive **avant** toute migration : la base est encore vide, et recliquer la case nommée est alors sans danger, `atlas_app` compris. Une fois des tables créées, la case d'`atlas_app` ne se touche plus.

## F. Le retour à Paris, plus tard : ce qui change

**Le plus simple, de loin : si Paris rouvre avant le premier client**, on recrée tout à Paris sur une base vide, et l'on change les variables. Rien à transférer.

**Après les premiers clients**, c'est un déménagement :

| | Ce qui change | Ce qu'il faut |
|---|---|---|
| Tout ce qui est régional | réseau privé, base, registre, compartiments, conteneurs, Secret Manager : **rien ne passe d'une région à l'autre**, tout se recrée en `fr-par` | dérouler A, B, C à Paris |
| Variables GitHub | `SCW_REGION` = `fr-par`, `SCW_REGISTRE` = `rg.fr-par.scw.cloud/cause`, les deux Container ID | le workflow rebâtit les images tout seul |
| Variables de l'appli | `STORAGE_S3_REGION` = `fr-par`, `STORAGE_S3_ENDPOINT` = `https://s3.fr-par.scw.cloud`, l'adresse privée dans les deux `DATABASE_URL` | |
| **Les secrets** | **reprendre les mêmes valeurs**, `AUTH_SECRET` d'abord | un `AUTH_SECRET` neuf déconnecte tout le monde et rend les agendas illisibles en silence (SCW-17) |
| **Le domaine** | **inchangé** si `ATLAS_URL_PUBLIQUE` et `ATLAS_RP_ID` sont ton domaine dès aujourd'hui : on rebranche le DNS, et Face ID survit | si `ATLAS_RP_ID` était l'adresse de Scaleway à Amsterdam, chaque compte perdrait son Face ID au déménagement. **C'est la seule décision d'aujourd'hui qui coûte cher demain** |
| La base | Scaleway ne déplace pas une base d'une région à l'autre (confiance moyenne) : copie complète puis restauration, **écritures arrêtées** pendant ce temps | se fait avec les outils de SCW-16 et SCW-22, donc **après** eux ; procédure à éprouver d'abord sur une copie |
| Les fichiers | copier le contenu de `cause-fichiers` vers le compartiment de Paris | la base ne range que les **clés** des fichiers, jamais leur adresse : rien à réécrire en base (vérifié dans le code) |
| Les copies d'Amsterdam | verrouillées 30 jours en Compliance : **ineffaçables** pendant ce temps | environ un mois de stockage payé deux fois ; c'est aussi un filet si le déménagement rate |

**Le droit.** Amsterdam est dans l'Union européenne, chez la même société (Scaleway SAS). Rien dans les conditions ni dans les mentions légales ne promet un hébergement en France (vérifié le 5 décembre 2026). L'annexe des sous-traitants du contrat de traitement des données n'est pas encore écrite (`docs/RGPD.md` §3) : quand elle le sera, elle donnera la région réelle.

## G. Réponses au point d'étape du 5 décembre 2026

| Question ou constat | Réponse |
|---|---|
| Liste complète en `nl-ams` | ce document, parties A à F |
| Local Storage imposé ? | **non, et l'on garde Block Storage** : voir « Le volume de la base » en tête |
| Le retour à Paris | partie F |
| Les noms `atlas_*` | **ils restent tels quels.** 85 migrations et l'amorçage du migrateur nomment `atlas_app` ; les renommer casserait sans rien montrer (`ARCHITECTURE.md` §581). Ce sont des noms internes, aucun client ne les voit |
| PostgreSQL 17 | gardé avec la base. Les 222 migrations sont éprouvées en 16 ; en 17 ce n'est **pas vérifiable ICI** : le premier déploiement le dira, et un échec de migration ne bascule rien |
| L'utilisateur `cause_admin` | il reste, pour la console seulement. **Son mot de passe ne va dans aucun conteneur** : l'appli prend `atlas_app`, le migrateur `atlas_owner` |
| « Snapshots automatisés » | sous Block Storage il y a aussi des **sauvegardes logiques** (onglet Sauvegardes). Le réglage automatique est dans l'onglet **Paramètres**, « Configuration des snapshots » : trouvé à 7 jours, tous les jours ; rétention passée à **30 jours** (SCW-03, vérifié le 26 décembre 2026) |
| Textes légaux | « dans l'Union européenne », jamais « en France », tant que la pile est à Amsterdam. Les textes actuels ne disent pas « en France » (vérifié) |

## H. Le site, sur cause.fr (5 décembre 2026)

Le site n'est pas l'appli : des pages et des images, aucune base. Il a son conteneur à lui, `cause-site`, et son déploiement à lui (`.github/workflows/deployer-site.yml`, l'image assemblée par `scripts/assembler-site.mjs`). Les planches ne partent jamais sur cause.fr : c'est pourquoi le site n'est pas l'adresse GitHub des planches.

| | Ce qu'on fait | Valeur |
|---|---|---|
| H1 | GitHub, **Actions**, « Déployer le site sur Scaleway », **Run workflow** | construit et pousse `cause-site:<commit>` dans le registre `cause`, rien d'autre |
| H2 | **Serverless**, **Containers**, namespace `cause`, **Create container** | nom `cause-site` ; image `cause-site:<le commit le plus récent>` ; **port 8080** ; 128 Mo, 100 mvCPU ; instances **min 0**, max 1 (premier affichage plus lent après un long silence, coût quasi nul) ; **Public**, HTTPS seulement ; **aucun** réseau privé, aucune variable, aucun secret ; vérification de santé HTTP `/` |
| H3 | onglet du conteneur, **domaine personnalisé** : `www.cause.fr` | puis chez OVH, zone DNS de cause.fr : un **CNAME** `www` vers l'adresse que Scaleway indique. Ne toucher ni aux MX, ni au SPF, ni aux lignes Brevo |
| H4 | OVH, cause.fr : une **redirection** de `cause.fr` vers `https://www.cause.fr` | un domaine nu ne prend pas de CNAME. **Non vérifié** : qu'OVH redirige aussi en HTTPS (sinon `https://cause.fr` ne répond pas, et seul `www.cause.fr` marche) |
| H5 | GitHub, **Variables** | `SCW_CONTENEUR_SITE` = l'ID du conteneur `cause-site` ; `SCW_URL_SITE` = `https://www.cause.fr`. Ensuite, chaque page du site modifiée sur `main` se remet en ligne seule |

**Comment savoir que c'est bon** : `https://www.cause.fr` ouvre le site ; « Essayer 15 jours gratuits », une formule, puis « Créer mon compte » ouvre `https://app.cause.fr/creer-un-compte`.

## Ce qui n'est pas vérifiable ICI

Le vrai déploiement. Et deux points de confiance moyenne : que la case « Read/Write » donne bien à `atlas_app` la connexion à la base (sinon le migrateur refuse au premier déploiement, sans rien basculer) ; et que Scaleway n'offre pas de transfert de base entre régions.
