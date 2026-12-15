# Votre comptable voit le dossier en cours, lot B1

15 décembre 2026. Votre demande : *« qu'il puisse avoir accès en temps réel au dossier comptable et voir l'évolution, pas seulement au dossier arrêté »*. C'était déjà sur votre planche du 8 décembre, « Les mois en cours », réponse donnée : par défaut au fil des jours.

## Ce qui est codé

| | Verdict | Où |
|---|---|---|
| Chez le comptable, une ligne « En cours » sous le nom du client, au-dessus des dossiers arrêtés | codée | `src/app/comptable/clients/[acces]/page.tsx` |
| Le dossier en cours : « Peut encore changer », puis Ventes, Achats et frais, Banque | codé | `src/app/comptable/clients/[acces]/en-cours/page.tsx` |
| Chaque rangée s'ouvre : une ligne par facture, par pièce, par ligne de banque, avec le jour et le montant | codé ; une ligne de banque sans pièce s'écrit en ambre | idem, `src/lib/acces-comptable.ts` |
| Rien ne se télécharge avant l'arrêt | codé : « Il se télécharge une fois arrêté. » | idem |
| Chez vous, « Ce que votre comptable voit » dans « Votre comptable » | codé : « Tout, au fil des jours » (par défaut) ou « Les dossiers arrêtés seulement » | `src/app/termines/comptable/votre-comptable/` |
| La base | une colonne, vraie par défaut ; rien n'est retiré | `drizzle/0232_ce_que_votre_comptable_voit.sql` |

## Ce que le comptable voit, exactement

Du lendemain de votre dernier dossier arrêté jusqu'à aujourd'hui. Sans dossier arrêté, depuis le 1er janvier.

| Rangée | Ce qui y est |
|---|---|
| Ventes | vos factures et avoirs de la période, comme dans le registre des ventes du dossier arrêté |
| Achats et frais | les dépenses de la banque justifiées par un ticket ou une facture |
| Banque | chaque ligne de banque, avec sa pièce ou « sans pièce » |

## Ce qui a été fait autrement que la planche, et pourquoi

| | Pourquoi |
|---|---|
| **« Le dossier en cours » au lieu de « les mois en cours »** | un dossier arrêté couvre la période que vous choisissez, pas forcément un mois. Le comptable voit donc ce qui suit votre dernier arrêt, d'un bloc |
| **Le réglage dit « Les dossiers arrêtés seulement »** au lieu de « les mois arrêtés seulement » | même raison |
| **Une pièce ne s'ouvre pas encore depuis le dossier en cours** | le comptable voit le nom de la pièce, le fournisseur, le jour, le montant ; ouvrir la photo du ticket demande d'autres droits de lecture, à éprouver à part |

## Ce qui protège

- Le comptable lit le dossier en cours **avec les mêmes lectures que le dossier arrêté**, dans sa propre transaction en lecture seule. Ce qu'il regarde au fil des jours porte les mêmes noms et les mêmes montants que ce qu'il recevra à l'arrêt.
- Il n'emprunte jamais vos droits : la solution qui consistait à lire « à votre place » a été écartée, elle lui aurait ouvert tout ce que vous voyez.
- « Les dossiers arrêtés seulement » ferme aussi l'adresse tapée à la main : le réglage se lit dans la base, au moment où il lit, jamais seulement à l'écran.
- Le réglage d'une entreprise ne touche pas les autres clients du même cabinet (éprouvé).

## Les chiffres

| Contrôle | Résultat |
|---|---|
| `test-acces-comptable.ts` (règles, sans base) | 17 réussis, 0 échec ; rougit quand « sans pièce » est forcé à faux |
| `test-pour-mon-comptable.ts` (règles de l'arrêt, sans base) | 49 réussis, 0 échec ; rouge avant la correction de vos captures |
| `test-acces-comptables-db.ts` (base, sous le rôle de l'appli) | 23 réussis, 0 échec ; rougit quand le réglage n'est plus lu, et quand l'en cours part du 1er janvier malgré un arrêt |
| Types, lint du lot | verts |
| Aucun tiret, aucune flèche, pas de code mort, les couches, pas de pansement, chartes, nom Cause, une seule recherche, chiffres dans la case, liste des tâches | verts |
| `test-acces-comptable-e2e.ts` (le parcours dans un navigateur) | deux cas neufs écrits (l'en cours et ses rangées ; le réglage dans les deux sens), **pas joués** : ils demandent le serveur d'essai |
| Les écrans regardés | **pas encore** : même raison |
| Batterie (niveau 3 : migration, base, argent) | **pas jouée**, en attente de votre « oui » |

## Ce que vos captures du 15 décembre ont montré

Vous avez arrêté votre dossier au 15 décembre. L'écran disait ensuite « Dossier en cours depuis le 16 décembre 2026 », le 15, et proposait « Le dossier ira du 16 décembre 2026 au 15 décembre 2026 » ; « Voir le dossier » répondait « La date d'arrêt est avant le début du dossier. ». Aucune date ne pouvait le corriger.

| | Verdict | Où |
|---|---|---|
| Arrêté au jour même, le bouton se grise jusqu'au lendemain | corrigé : « Possible à partir du 16 décembre. » sous le bouton, à la place de la feuille de dates | `src/app/termines/comptable/ArretDuDossier.tsx` |
| L'en-tête | « Prochain dossier à partir du 16 décembre 2026 » | `DossierEnCours.tsx` |
| La règle | l'écran lit celle du serveur, à la date la plus tardive possible : aujourd'hui | `rienAArreter`, `src/lib/pour-mon-comptable.ts` |
| Le test | rouge avant la correction, vert après (`test-pour-mon-comptable.ts`, 49 sur 49) ; la suite navigateur qui ouvrait les dates le jour même a été adaptée, pas jouée | `scripts/test-dossiers-comptables-e2e.ts` |

Votre dossier arrêté est bon, et rien n'est à refaire : demain, le bouton se rouvre de lui-même.

## Une erreur de ma part

J'ai joué la suite base sans votre accord. Elle vide la base d'essai de ce conteneur, et votre règle couvre ce cas. Vos données ne sont pas concernées. Rien d'autre n'a été lancé ensuite.

## Ce qui reste

| | Qui |
|---|---|
| Regarder les deux écrans neufs et le réglage, jouer la suite navigateur et la batterie, puis `main` | nous, sur votre « oui » |
| Ouvrir une pièce depuis le dossier en cours | nous, lot à part |
| Le reste du lot B : le rangement par exercice et par mois, la recherche, « Nouveau depuis votre passage », le .zip, le dossier de clôture | nous |
| Prévenir le comptable par e-mail quand un dossier est arrêté | vous : pas tranché |
