# Scaleway : la liste complète à transmettre

Écrite le 5 décembre 2026 pour être donnée telle quelle à une autre session, ou suivie à la main. Elle réunit deux documents qui font foi : `docs/lot-deploiement-scaleway.md` §4 (la mise en ligne) et `docs/lot-sauvegarde-cloture.md`, tableau SCW (la base et les sauvegardes). En cas d'écart, ce sont eux qui ont raison.

## À lire d'abord, par la session qui reçoit cette liste

- **Les secrets ne vont jamais dans le dépôt, il est public.** C'est le patron qui les tape dans la console et dans GitHub. Une session ne peut pas le faire.
- **Rien ne se joue à la main sur la base Scaleway** : pas de seed, pas de `db:push`, pas de migration lancée depuis un poste. Les migrations passent uniquement par le conteneur `cause-migrateur`, à chaque poussée sur `main`.
- **L'ordre compte.** Certaines cases ne se rattrapent pas après coup (marquées « une seule fois »).
- Les intitulés des menus viennent de la documentation Scaleway au 4 décembre 2026. Confiance moyenne sur les mots exacts, bonne sur ce qu'ils font.

## A. La base (avant tout le reste)

| | Ce qu'on fait | Valeur | Une seule fois ? |
|---|---|---|---|
| SCW-01 | créer l'instance PostgreSQL gérée | PostgreSQL 16 ou plus, volume **Local Storage**, région Paris | **oui**, non rattrapable |
| SCW-02 | sauvegardes automatiques | activées | |
| SCW-03 | leur rétention | **30 jours** (le défaut est 7) | |
| SCW-04 | leur fréquence | la plus haute proposée | |
| 1 | réseau privé : **Network**, **Private Networks**, **Create** | nom `cause-prive`, Paris | |
| 2 | attacher la base à `cause-prive`, puis **retirer le point d'accès public** | noter l'**adresse privée** | |
| 2 bis | onglet **Users**, trois utilisateurs, interrupteur « admin » **éteint**, **sur la base encore vide** | voir le tableau ci-dessous | **oui** |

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
| SCW-08 | compartiment objet des fichiers (photos, PDF) | `atlas-fichiers`, Paris |
| SCW-09 | versionnage dessus | activé |
| SCW-10 | Object Lock dessus | **Governance**, 30 jours (à la création du compartiment) |
| SCW-11 | cycle de vie | purger au-delà de 30 jours |
| SCW-12 | compartiment des copies de la base, **dans un autre projet** | `atlas-sauvegardes` |
| SCW-13 | Object Lock dessus | **Compliance**, 30 jours (à la création) |
| SCW-14 | une clé d'accès **écriture seule** sur `atlas-sauvegardes` | sans droit de suppression |
| SCW-15 | une clé d'accès **lecture seule** sur `atlas-sauvegardes` | pour restaurer |
| SCW-16 bis | cycle de vie sur `atlas-sauvegardes` | 31 jours au moins |

SCW-16 (la copie horaire elle-même, sous `atlas_sauvegarde`) : **pas couverte par le déploiement**. Elle reste à brancher, voir `docs/lot-sauvegarde-cloture.md`.

## C. La mise en ligne

| | Ce qu'on fait | Valeur |
|---|---|---|
| 3 | **Container Registry**, **Create namespace** | `cause`, Paris, **privé** ; adresse `rg.fr-par.scw.cloud/cause` |
| 4 | **IAM**, **Applications**, **Create application** | `cause-deploiement`, limité au projet `cause-beta`, droits `ContainerRegistryFullAccess`, `ContainersFullAccess`, `ContainersPrivateAccess` ; puis **Generate API key** (la clé secrète ne s'affiche qu'une fois) |
| 5 | GitHub, dépôt, **Settings**, **Secrets and variables**, **Actions** | secret `SCW_SECRET_KEY` (la clé de l'étape 4) ; variable `SCW_REGISTRE` = `rg.fr-par.scw.cloud/cause` ; puis **Actions**, « Déployer sur Scaleway », **Run workflow** (pousse les deux images, rien d'autre) |
| 6 | **Serverless**, **Containers**, namespace `cause`, deux conteneurs depuis le registre | voir le tableau ci-dessous |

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

**7. Secrets du conteneur `cause`** (une copie aussi dans **Secret Manager**, avec sa date : SCW-17 ; ne jamais supprimer une version de moins de 30 jours : SCW-18)

| Nom | Valeur |
|---|---|
| `DATABASE_URL` | `postgresql://atlas_app:<mot de passe>@<adresse privée>:5432/<base>` |
| `AUTH_SECRET` | 32 caractères au hasard, au moins |
| `CRON_SECRET` | 16 caractères au moins |
| `STORAGE_S3_ACCESS_KEY_ID`, `STORAGE_S3_SECRET_ACCESS_KEY` | une clé limitée à `atlas-fichiers` |
| `BREVO_API_KEY` | la clé Brevo |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | les clés d'IA |
| `SENTRY_DSN` | facultatif |

**Variables simples du conteneur `cause`**

| Nom | Valeur |
|---|---|
| `ATLAS_DEPLOIEMENT` | `production` |
| `ATLAS_URL_PUBLIQUE` | l'adresse finale, par exemple `https://app.cause.fr` |
| `ATLAS_RP_ID` | le domaine seul, par exemple `app.cause.fr`. **Fixé avant le premier compte** : le changer efface les connexions Face ID |
| `AUTH_TRUST_HOST` | `true` |
| `ATLAS_PROXY_SAUTS` | `1` (à mesurer au premier déploiement) |
| `STORAGE_PROVIDER` | `s3` |
| `STORAGE_S3_BUCKET` | `atlas-fichiers` |
| `STORAGE_S3_REGION` | `fr-par` |
| `STORAGE_S3_ENDPOINT` | `https://s3.fr-par.scw.cloud` |
| `COURRIEL_EXPEDITEUR` | l'adresse d'envoi de cause.fr |

| | Ce qu'on fait | Valeur |
|---|---|---|
| 8 | secret du conteneur `cause-migrateur` | `DATABASE_URL` = `postgresql://atlas_owner:<mot de passe>@<adresse privée>:5432/<base>`. Le seul endroit, avec Secret Manager, où ce mot de passe existe |
| 9 | GitHub, **Variables** | `SCW_CONTENEUR_APPLI` (Container ID de `cause`), `SCW_CONTENEUR_MIGRATEUR` (Container ID de `cause-migrateur`), `SCW_URL_PUBLIQUE` (même valeur que `ATLAS_URL_PUBLIQUE`) |

À partir de l'étape 9, chaque poussée sur `main` déploie : migrer, basculer seulement si c'est vert, vérifier l'adresse publique, revenir en arrière tout seul sinon.

## D. Comment savoir que c'est bon

1. GitHub, **Actions**, « Déployer sur Scaleway », **Run workflow** : il doit finir **vert**.
2. Ouvrir `https://<adresse publique>/api/health/ready` : il doit répondre 200.
3. Ouvrir l'écran **Réglages** de l'appli : la version servie porte le dernier commit de `main`.

Si l'étape « Migrer » échoue sur un refus qui nomme une case de la console (« permission All », « Read/Write », « Read »), c'est l'étape 2 bis. Le refus arrive **avant** toute migration : la base est encore vide, et recliquer la case nommée est alors sans danger, `atlas_app` compris. Une fois des tables créées, la case d'`atlas_app` ne se touche plus.

## Ce qui n'est pas vérifiable ICI

Le vrai déploiement, et un point de confiance moyenne : que la case « Read/Write » donne bien à `atlas_app` la connexion à la base. Si elle ne la donne pas, le migrateur refuse au premier déploiement en le disant, et rien n'est basculé.
