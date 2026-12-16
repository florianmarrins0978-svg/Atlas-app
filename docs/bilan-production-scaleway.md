# Bilan de la production Scaleway (16 décembre 2026)

**Sa demande :** *« depuis qu'on a déplacé l'application sur l'hébergeur
Scaleway, on a plein de problèmes qu'on n'avait pas avant. Au niveau du devis,
des factures, du planning. Là, j'ai essayé de scanner un ticket de gasoil, ça ne
fonctionne plus. Fais un check-up complet, refais des tests de tout, corrige
chaque bug et revérifie. »*

`ARCHITECTURE.md` §708. Aucune migration.

---

## Ce qui a été regardé, et comment

Cette session n'a pas accès à `app.cause.fr` en tant qu'utilisateur, ni aux
journaux de Scaleway (`api.scaleway.com` est refusé par le mandataire). Une
**copie de la production** a donc été montée ici : l'application construite en
mode production, le stockage S3 sur un émulateur avec verrou d'objet (comme le
compartiment `cause-fichiers`), sans Redis, une base aux 243 migrations.

| Point | Verdict | Comment |
|---|---|---|
| `app.cause.fr` répond | oui | `/api/health/ready` : base et stockage « ok » ; version servie, le dernier `main` |
| La connexion derrière Scaleway | oui | `/api/health/diagnostic` : l'origine et l'hôte coïncident |
| Les écrans (devis, factures, planning, Terminés, TVA, Réglages…) | 35 ouverts, tous en 200 | sur la copie de la production |
| Le rangement d'une photo dans le compartiment S3 | oui, aller et retour | le chemin de l'application, pas un script à part |
| Le scan d'un ticket | va jusqu'à l'appel à l'IA, photo rangée | **c'est l'IA qui refuse, pas Scaleway** (ci-dessous) |
| Le PDF du devis de démonstration | 500 sur la copie, « Attestation décennale illisible » | pas un défaut : le jeu de démonstration range ses fichiers sur le disque, la copie les cherche dans S3. Son compte de production est né sur Scaleway, ses fichiers y sont |
| Une page restée ouverte pendant une mise à jour | déjà traitée | « Cause a été mis à jour. Rechargez la page. » |
| La CI de `main` | **rouge à chaque poussée depuis le matin** | corrigé (ci-dessous) |
| Les déploiements Scaleway | verts depuis la correction du 16 décembre | `ARCHITECTURE.md` §706 |

## Ce qui a été corrigé

| Défaut | Ce qu'il voyait | Correction | Où |
|---|---|---|---|
| Un compte Anthropic sans crédit | « Erreur du fournisseur (400). » | « Le crédit Anthropic est épuisé : il se recharge sur le compte Anthropic. » | `refus-fournisseur.ts` |
| Un compte OpenAI sans crédit | « Quota OpenAI dépassé. », comme une limite d'une minute | « Le crédit OpenAI est épuisé : il se recharge sur le compte OpenAI. » | idem |
| Un refus du fournisseur | compté au plafond IA de l'artisan, à chaque nouvel essai | n'est plus compté ; un délai dépassé, si (la réponse a pu être facturée) | `compteur.ts` |
| `test-personne-db` | CI rouge à chaque poussée sur `main` | l'adresse du super-utilisateur vient d'`ATLAS_BASE_SUPER`, comme les autres suites | `scripts/test-personne-db.ts` |

La phrase vaut pour le scan d'un ticket, la dictée, l'assistant, les
coordonnées dictées et les retouches du devis. Le journal garde le statut, le
type et le code du refus, jamais son contenu (il peut reprendre le nom d'un
client).

Rouges d'abord : `test-appel-fournisseurs-ia.ts` (trois cas rouges),
`test-credits-ia-db.ts` (neuf refus comptés 0,06 € avant la correction).

## Ce qui n'a pas pu être vérifié ici

| Point | Pourquoi | Ce qui le dira |
|---|---|---|
| **Pourquoi SON ticket de gasoil ne passe pas** | pas d'accès à ses journaux ni à ses clés | le message à l'écran, une fois ce lot en ligne : crédit, plafond, clé ou panne |
| Le crédit de ses comptes Anthropic et OpenAI | la clé OpenAI de **cette session** est vide (« no credits remaining ») ; rien ne dit que c'est le même compte que la production | ses consoles Anthropic et OpenAI |
| Les autres « bugs à droite, à gauche » | aucun ne s'est montré sur la copie ; sans journaux, rien à lire de chez lui | une capture de chaque message, ou la clé de lecture Scaleway (`docs/A-FAIRE.md` §20) |

**Corrigé noir sur blanc pendant le bilan :** j'ai d'abord cru que la
production n'avait plus de crédit OpenAI. C'est la clé de l'agent qui est vide
(473 lectures du banc « photo reprend le logo », le même jour) ; celle de la
production n'est pas lisible d'ici.

## Ce qui attend sa décision ou son geste

| Ordre | Quoi | Qui |
|---|---|---|
| 1 | **Son essai gratuit sur `app.cause.fr` finit vers le 21 décembre**, et rien ne permet de s'abonner (pas de paiement branché sur Scaleway) : son entreprise passera en lecture seule | lui décide |
| 2 | **Son plafond IA en production : 5 € par mois.** Sur son banc, une variable l'en sortait ; elle n'existe pas sur Scaleway, et elle attend un identifiant qu'il ne peut lire nulle part | lui décide |
| 3 | Vérifier le crédit de ses comptes Anthropic et OpenAI | lui |
| 4 | `ATLAS_EDITEUR_EMAIL` : l'adresse de son compte, dans les variables du conteneur `cause` (ouvre Idées reçues et Vocabulaire) | lui, sur Scaleway |
| 5 | Les rappels et la purge des fichiers ne partent jamais : rien n'appelle les tâches planifiées sur Scaleway | à coder, sur son accord |
| 6 | Les clés des notifications (VAPID) | lui, déjà transmises |

Pour 1 et 2, la proposition : reconnaître **son** entreprise par l'adresse de
son compte, comme l'éditeur de Cause. Elle n'aurait ni essai qui finit, ni
plafond IA. Rien n'est codé sans son « oui ».

## La batterie

Niveau 3 (rayon de 175 points d'entrée, et le devis). Résultat : voir la
dernière section, écrite à la fin de la mesure.
