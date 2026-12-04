# Hébergement Scaleway (projet cause-beta, fr-par) : récap pour la session de déploiement

Établi le 4 décembre 2026, à partir du code. Les prix Scaleway n'ont pas pu être relus en ligne depuis la session : à vérifier sur la page officielle des tarifs.

## Ce que le code exige (vérifié)

| Ressource | Obligatoire | Fondement |
|---|---|---|
| Conteneur Next.js 16 | oui | `package.json` |
| PostgreSQL GÉRÉ (Managed Database) | oui | 106 `FORCE ROW LEVEL SECURITY` dans `drizzle/`, rôles `atlas_owner` (sans BYPASSRLS) et `atlas_app`, extension `pgcrypto` |
| Redis | oui EN L'ÉTAT : l'appli refuse de démarrer sans `REDIS_URL` en production | `src/server/env.ts:622`, `src/server/rate-limit/index.ts` |
| S3 | oui (stockage local refusé en production) | `env.ts:602`, variables `STORAGE_S3_*` |
| Brevo | oui en pratique (envois, codes de connexion) | `src/server/courriel/brevo.ts`, `BREVO_API_KEY` + `COURRIEL_EXPEDITEUR` |
| CRON_SECRET | oui, 16 caractères minimum | `env.ts:613`, route `src/app/api/cron/purge-fichiers` |
| Sentry | facultatif | `SENTRY_DSN` |

Points clés :

1. **Redis ne sert qu'à la limitation des tentatives.** Seuls `src/server/rate-limit/` y touchent.
2. **Serverless SQL est jugé insuffisant** (confiance 70 %) : l'appli a besoin de rôles PostgreSQL propres et de la RLS. À confirmer dans la doc Scaleway (`CREATE ROLE … NOBYPASSRLS` permis ou non).
3. **Conteneur** : 1 Go / 0,5 vCPU au minimum, 2 Go / 1 vCPU conseillés (fichiers jusqu'à 15 Mo lus en mémoire, `src/server/upload-limits.ts` ; génération de PDF).
4. **Volume** : base de moins de 200 Mo pour 10 utilisateurs la première année ; S3 environ 50 à 100 Mo par utilisateur actif et par mois (hypothèse, à mesurer sur la base Eden Nature) ; 20 à 40 e‑mails par utilisateur et par mois.
5. **Coût oublié : l'IA** (Anthropic, OpenAI). Environ 1 à 5 € par utilisateur actif et par mois, confiance faible.

## Estimation mensuelle, hors TVA (sans Redis géré)

| | A : 10 utilisateurs | B : 100 | C : 500 |
|---|---|---|---|
| Conteneur | 0 à 3 € (scale à 0) | ~30 € | 60 à 80 € |
| PostgreSQL | ~12,5 € (DB‑DEV‑S, 10 Go) | 25 à 30 € | 80 à 150 € (haute disponibilité) |
| S3 et registre | < 0,2 € | ~1 € | 3 à 5 € |
| Brevo | 0 € | 0 € | 20 à 25 € |
| Sentry | 0 € | 0 € | 0 à 26 € |
| **Total** | **13 à 16 €** | **60 à 65 €** | **165 à 290 €** |
| IA (hors Scaleway) | 10 à 50 € | 100 à 500 € | 500 à 2 500 € |

Avec Redis géré : environ 35 € de plus par mois dans chaque colonne.

## Décision recommandée pour la bêta

Remplacer Redis par un **compteur dans PostgreSQL**, sans aucune perte de sécurité. Il prend la forme d'un `MagasinLimitePostgres` qui suit le même contrat que `rate-limit/memoire.ts` et `rate-limit/redis.ts`, avec une migration pour sa table. L'exigence `REDIS_URL` se retire de `env.ts`.
**Lot de niveau 3** (sécurité et migration) : il exige la batterie complète, avec le « oui » explicite du patron. **Pas codé à ce jour.**

Le compteur en mémoire est **refusé** : il repart à zéro à chaque redémarrage et n'est pas partagé entre instances, donc il ouvre la porte aux essais de mots de passe.

## Ordre de création dans la console

1. Managed Database PostgreSQL 16, DB‑DEV‑S, 10 Go, sauvegardes automatiques, sans haute disponibilité. Utilisateurs `atlas_owner` et `atlas_app`, ce dernier sans droit d'administrateur.
2. Object Storage : compartiment privé, Standard, fr-par.
3. Clé d'API IAM limitée à ce compartiment.
4. Container Registry : espace de noms privé.
5. Serverless Container : 1 Go / 0,5 vCPU, minimum 0, maximum 2, port 3000, variables en secret.
6. Déclencheur CRON quotidien vers `/api/cron/purge-fichiers` avec `CRON_SECRET`.
7. Pas de Redis, une fois le lot « compteur dans PostgreSQL » sur `main`. D'ici là, le déploiement ne démarre pas sans Redis.

Aucun secret n'est demandé au patron dans le fil : il les saisit lui‑même dans la console.

## À NE PAS OUBLIER : la sauvegarde (déjà tranchée, voir `docs/lot-sauvegarde-cloture.md` §11)

**Une copie toutes les HEURES, pas toutes les 30 minutes.** Scaleway n'offre pas de restauration au point dans le temps (PITR) pour PostgreSQL : sa sauvegarde automatique est quotidienne. La copie logique horaire ramène la perte maximale (RPO) à 1 heure ; sans elle, ce serait 24 heures.

La liste complète SCW‑01 à SCW‑26 fait foi : 24 points obligatoires avant le premier client. L'essentiel :

| | Quoi |
|---|---|
| SCW‑01 | PostgreSQL géré, PG 16+, volume **Local Storage** (décision 1 bis, non modifiable après création) |
| SCW‑02/03 | sauvegarde automatique activée, rétention **30 jours** (défaut 7) |
| SCW‑05/06/07 | rôles `atlas_owner`, `atlas_app` (NOBYPASSRLS), `atlas_sauvegarde` (sans superutilisateur) + politique `sauvegarde_lit_tout` sur chaque table sous RLS |
| SCW‑08 à 11 | compartiment des fichiers : versionnage, Object Lock Governance 30 j, purge > 30 j |
| SCW‑12/13 | compartiment des `.sql.gz` dans un **autre projet Scaleway**, Object Lock Compliance 30 j |
| SCW‑14/15 | une clé écriture seule, une clé lecture seule séparée |
| **SCW‑16** | **copie `pg_dump` horaire** avec `ATLAS_SAUVEGARDE_RLS=1`, nommée `atlas-YYYYMMDD-HHmm.sql.gz`, cycle de vie ≥ 31 j |
| SCW‑17/18 | `AUTH_SECRET` dans Secret Manager, aucune version de moins de 30 j supprimée |
| SCW‑21/22 | alerte d'échec de sauvegarde + restauration d'essai complète avant le 1er client, puis tous les 3 mois |
| SCW‑24 à 26 | copie quotidienne **hors de Scaleway** (base et fichiers), plus une copie mensuelle gardée 12 mois (décision 2) |

Coût ajouté, estimé (confiance moyenne) : la tâche horaire tourne sur un conteneur ou un Serverless Job pour quelques centimes, le compartiment des copies coûte moins de 1 € en bêta, et le second fournisseur quelques euros. Il faut compter **environ 2 à 5 € de plus par mois** en scénario A.

Attention : SCW‑19 inscrit Redis comme obligatoire. C'est exact tant que le lot « compteur dans PostgreSQL » n'est pas fusionné.
