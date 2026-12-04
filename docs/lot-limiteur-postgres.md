# Le limiteur de débit dans PostgreSQL : verdict du lot

4 décembre 2026. Lot : remplacer Redis par un compteur dans PostgreSQL pour la bêta sur Scaleway.

## En bref

| | |
|---|---|
| **État** | codé et commité sur la branche de session, **pas sur `main`** |
| **Éprouvé ici** | la suite base `test-limite-postgres-db.ts` (18 cas), au vert, sous `atlas_app` |
| **Pas joué** | la batterie complète (niveau 3), qui attend ton « oui » |
| **Redis en production** | n'est plus exigé, et n'est plus utilisé même s'il est posé |

## Verdict point par point

| Point du plan | Verdict | Fichier |
|---|---|---|
| 1. Migration 0214, table `limites_debit` | fait, **avec deux ajouts** : table UNLOGGED et fillfactor 70 (voir plus bas) | `drizzle/0214_limites_de_debit.sql` |
| 1. Schéma et seed | fait, plus le ménage des suites base (`_test-db.ts`) | `schema.ts`, `seed.ts`, `scripts/_test-db.ts` |
| 2. Compteur en une requête atomique | fait | `src/server/rate-limit/postgres.ts` |
| 2. `rendre` sans descendre sous zéro ni rouvrir une fenêtre échue | fait | même fichier |
| 2. Purge appelée par la purge planifiée | fait, **par paquets de 5 000** | `src/app/api/cron/purge-fichiers/route.ts` |
| 3. « Redis si REDIS_URL, sinon PostgreSQL » en production | **fait autrement** : PostgreSQL toujours | `src/server/rate-limit/index.ts` |
| 4. `env.ts` n'exige plus Redis en production | fait | `src/server/env.ts`, `scripts/test-env.ts` |
| 4. « Banc déclaré : Redis reste EXIGÉ » | **ne tient plus**, retiré de la liste (raison ci-dessous) | `scripts/test-env.ts` |
| 5. Tests rouge puis vert | fait, et **le contrôle a dû être durci** (voir plus bas) | `scripts/test-limite-postgres-db.ts` |
| 6. Mémoire du dépôt | fait | `ARCHITECTURE.md` §636, `CHANGELOG.md`, `PROJECT_STATE.md`, `HANDOVER.md`, `TODO.md` |
| 6. Ligne SCW-19 | fait : Redis facultatif | `docs/lot-sauvegarde-cloture.md` |
| 6. `docs/hebergement-scaleway-estimation.md` | **pas fait** : ce fichier vit sur la branche d'une autre session | voir « Ce qui reste » |

## Ce qui a été fait autrement, et pourquoi

**PostgreSQL toujours en production, même avec REDIS_URL.** Ton espace tourne en production et a un Redis. Avec « Redis s'il est là », il aurait continué à compter dans Redis, et le compteur PostgreSQL serait arrivé sur Scaleway sans avoir jamais tourné chez toi. Maintenant ton espace éprouve exactement le chemin de Scaleway. Conséquence : le banc n'a plus besoin de Redis, d'où le test « Banc déclaré » qui ne l'exige plus.

**Une table UNLOGGED.** Ses écritures n'attendent pas le disque : c'est ce qui tient la charge. Le prix : si la base s'arrête brutalement, les compteurs repartent à zéro, ce qui rouvre une fenêtre de quelques minutes (exactement ce que faisait un redémarrage de Redis). Le compteur des mots de passe ratés n'est pas concerné : il vit dans une autre table, qui, elle, est écrite sur disque.

**L'empreinte sans mise en minuscules.** Le modèle (`tentatives_connexion`) met la clé en minuscules. Ici ce serait une faute : certaines clés portent le jeton d'un lien de devis, et deux jetons qui ne diffèrent que par la casse auraient partagé un compteur. Un test le prouve.

**Le lanceur des suites navigateur.** Il exigeait Redis pour remettre les compteurs à zéro entre deux suites. Il vide maintenant la table en base, et **s'arrête si ce ménage échoue** au lieu de laisser vingt suites accuser le formulaire de connexion (le piège du 14 août).

## Ce que la revue de mon propre travail a corrigé

**Mon premier test de charge ne prouvait rien.** Je l'ai confronté à une version volontairement fausse du compteur (lire puis écrire) : il est resté vert. Les 1 000 essais arrivaient sur une clé neuve, donc tous passaient par la création, qui est atomique. Corrigé : un premier essai crée la clé, puis 999 arrivent en même temps. La version fausse laisse alors passer 1 000 essais pour un seuil de 600, et le test rougit.

## La charge : ce qui est mesuré, et ce qui ne l'est pas

| | Mesuré sur le poste de l'agent |
|---|---|
| 1 000 essais simultanés sur une même clé | comptés sans perte, environ 7 000 par seconde |
| 5 000 clés différentes en même temps | 0,3 seconde, environ 15 000 par seconde |

**Ce que ça veut dire pour 1 000 ou 10 000 utilisateurs.** Jusqu'à quelques milliers d'utilisateurs simultanés, le limiteur tient dans la base (confiance moyenne). **Ce n'est pas mesuré sur Scaleway** : la plus petite base y est bien moins puissante que ce poste. La source la plus forte est la carte (chaque tuile compte un essai). À 10 000 utilisateurs simultanés, la base entière devra grossir de toute façon, pas seulement pour le limiteur. Si le limiteur devient alors le goulot, revenir à Redis est un petit lot : `redis.ts` est gardé et éprouvé.

Personne ne peut promettre « aucun problème » à 10 000 utilisateurs sans l'avoir mesuré à cette échelle. Ce qui est promis : le compteur ne perd aucun essai sous la charge, et la limite où il faudra changer est connue.

## Ce qui reste ouvert

| | Qui |
|---|---|
| **La batterie complète** (niveau 3) | toi : ton « oui » |
| `docs/hebergement-scaleway-estimation.md` : la ligne Redis devient « facultatif, le limiteur compte dans PostgreSQL (migration 0214) », et la ligne « Avec Redis géré : environ 35 € de plus » devient sans objet | la session de `claude/dazzling-johnson-hkxi8i`, ou à la fusion de sa branche |
| Mesurer le limiteur sur la base Scaleway | à la mise en place de la bêta |
| Retirer `REDIS_URL` des étapes navigateur de la batterie (sans effet désormais) | un lot d'outillage, après cette batterie |
| Retirer le service Redis de ton espace | sur ton accord, un autre lot |
| Le chiffre de 35 € par mois | repris de l'autre session, **non revérifié** sur les prix Scaleway |
