# Lot : mise en ligne automatique de Cause sur Scaleway

État au 4 décembre 2026, 21 h. **Lot en cours : partie 1 faite, partie 3 en attente de ta décision.** Rien n'est déployé, rien n'est sur `main`.

## 0. Le préalable n'est pas rempli

| | |
|---|---|
| Le lot « limiteur dans PostgreSQL » (migration 0214) | **pas sur `main`**. Il attend sur la branche `claude/modest-albattani-fw7sim` (commit `567fefe`, 4 décembre 20 h 13) |
| Conséquence | tant qu'il n'est pas fusionné, l'appli refuse de démarrer sans `REDIS_URL` (`src/server/env.ts:622`). Aucun premier déploiement ne doit partir avant lui |

## 1. Dockerfile et .dockerignore : FAIT, éprouvé ici

| Point | Verdict | Fondement |
|---|---|---|
| Trois étapes (dépendances, construction, image servie) | fait | `Dockerfile` |
| Image servie sans outil de développement ni cache de construction | fait, 400 Mo compressés | `npm prune --omit=dev`, `.next/cache` retiré |
| Utilisateur non root | fait : `node`, uid 1000 | vérifié par `id` dans l'image |
| Aucun secret dans l'image | vérifié : aucune variable de secret, aucun certificat du poste | `docker run … env` |
| `.dockerignore` exclut `.env*`, `.git`, `node_modules`, `*.pem`, `cles-banque/`, `.storage` | fait | `.dockerignore` |
| Le conteneur démarre | **oui** : `/api/health/live` 200, `/api/health/ready` 200 avec une vraie base PostgreSQL 16, `/login` 200 | essai du 4 décembre, port 3100 |
| Arrêt propre | oui, le signal arrive au serveur (`node` lancé directement, pas `npm start`) | `docker stop` en moins d'une seconde |

### Ce qui a été fait autrement que demandé, et pourquoi

1. **Pas de sortie `standalone`.** L'appli lit à l'exécution des fichiers par un chemin calculé : les polices et le profil de couleur des PDF, les photos de `public/` du plan d'arrosage, `drizzle/`. Le traçage de `standalone` ne les voit pas : l'image aurait démarré, et la première facture en PDF serait tombée chez un client. Il fallait aussi toucher `next.config.ts`, que ton banc partage. L'image sert donc par `next start`, comme ton banc.
2. **La construction reçoit des valeurs factices**, les mêmes que la CI (`.github/workflows/ci.yml`, « Build de production ») : `next build` instancie la configuration et refuse sinon. Elles ne quittent pas l'étape de construction.
3. **Le contexte de construction garde tout le code.** Mon premier jet excluait `appli/`, `donnees/`, `maquettes/` « parce qu'ils ne s'exécutent pas » : la construction est tombée deux fois (des écrans importent des fichiers d'`appli/`, et `next build` vérifie les types de tout le dépôt). Une recherche dans le code ne l'avait pas vu ; la construction, si.

### Un constat qui change l'étape d du déploiement

**`/api/health/live` répond 200 même quand la configuration est fausse.** Essai fait : sans clé Brevo, `live` répondait 200 et `/login` 500. Vérifier seulement `live` laisserait passer un déploiement cassé. Le déploiement vérifiera donc aussi `/api/health/ready`, qui lit la configuration et joint la base.

**La version servie se vérifie sans toucher au code** : l'image porte `ATLAS_VERSION` (format du banc : date, commit, branche), et `/api/health/banc`, déjà public, l'affiche. Essai : il a rendu `04/12/2026 18:04, 4eb561bd3, essai`.

## 3. Où jouer les migrations : ma proposition, à trancher AVANT d'écrire le workflow

### Ce que la doc officielle de Scaleway dit aujourd'hui

Lue dans leur dépôt public `scaleway/docs-content`, le 4 décembre 2026 :

| | |
|---|---|
| Serverless Jobs | *« does not currently support Scaleway VPC or Private Networks, though this feature is under development »* (FAQ des Jobs) |
| Serverless Containers | *« can be attached to a Private Network »* (FAQ des Containers) |
| Base gérée | peut n'avoir **aucune** adresse publique, seulement une adresse dans le réseau privé (FAQ des bases) |

**La voie « Serverless Job dans le réseau privé » n'existe donc pas encore.** Un Job ne joindrait la base que si celle-ci est ouverte sur Internet.

### Les voies, comparées

| | A. Job Scaleway | B. Adresses autorisées | **C. Conteneur « migrateur » privé** |
|---|---|---|---|
| Possible aujourd'hui | non sans adresse publique sur la base | oui | oui |
| La base a une adresse publique | oui | oui | **non** |
| Ce qu'un attaquant peut viser | la base | la base, pendant la fenêtre | une adresse qui exige un jeton Scaleway, et qui ne sait faire qu'une chose : appliquer les migrations du dépôt |
| Mot de passe `atlas_owner` | dans Scaleway | **dans GitHub** | dans Scaleway (Secret Manager) |
| Point faible | base exposée | la liste des machines GitHub couvre des milliers de plages partagées par tous les clients d'Azure ; l'ouvrir à la volée laisse une règle orpheline si le nettoyage échoue | une pièce de plus à tenir |
| Coût | quasi nul | nul | quasi nul : tourne quelques secondes par déploiement, dans la gratuité mensuelle (confiance moyenne) |

### Ma recommandation : C

Un second conteneur Serverless, `cause-migrations`, branché au réseau privé de la base, en mode **privé** (Scaleway refuse tout appel sans jeton), minimum 0, maximum 1. Il porte seul le mot de passe `atlas_owner`. Le workflow l'appelle avec un jeton ; il joue `npm run db:migrate`, exactement le geste d'aujourd'hui, et répond 200 ou une erreur. **Seulement sur 200, l'appli bascule.** La base n'a aucune adresse publique, et GitHub ne voit jamais le mot de passe propriétaire.

Son image sort du **même Dockerfile** (une étape « migrateur », étiquetée du même commit) : les migrations jouées sont exactement celles du code qui sera servi. **Aucune route n'est ajoutée à l'appli** : le conteneur public ne sait pas migrer, et `src/` n'est pas touché. Coût en code : un petit serveur dans `scripts/` (niveau 2, pas de batterie entière).

Confiance : 75 %. Ce qui la ferait changer : la durée maximale d'une requête vers un conteneur Scaleway (si une migration longue la dépasse, il faudra un appel en deux temps), et la disponibilité des conteneurs privés reliés à un réseau privé à fr-par. Je le vérifierai sur leur doc avant de coder. **Quand les Jobs sauront rejoindre un réseau privé, on y passera** : c'est la forme la plus propre.

## Ce qui reste

| | Qui |
|---|---|
| Choisir la voie des migrations (C recommandée) | toi |
| Fusionner le lot du limiteur (0214) | toi, après sa batterie |
| Workflow `deployer-scaleway.yml`, liste des secrets avec où cliquer, retour arrière | moi, une fois la voie choisie |
| Le vrai déploiement | **pas vérifiable ICI** : il se jouera sur ton compte Scaleway |
