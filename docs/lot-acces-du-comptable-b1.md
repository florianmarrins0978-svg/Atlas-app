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
| `test-pour-mon-comptable.ts` (règles de l'arrêt, sans base) | 50 réussis, 0 échec ; rouge avant la correction de vos captures |
| `test-acces-comptables-db.ts` (base, sous le rôle de l'appli) | 23 réussis, 0 échec ; rougit quand le réglage n'est plus lu, et quand l'en cours part du 1er janvier malgré un arrêt |
| `test-fec-au-hasard.ts` (1 500 dossiers tirés au hasard) | 0 écart ; 584 dossiers faux sur 2 000 avec l'ancienne règle |
| Types, lint du lot | verts |
| Aucun tiret, aucune flèche, pas de code mort, les couches, pas de pansement, chartes, nom Cause, une seule recherche, chiffres dans la case, liste des tâches | verts |
| Les 9 suites navigateur de la comptabilité | 9 sur 9, après trois corrections (ci-dessous) |
| Batterie entière (niveau 3 : migration, base, argent), sur votre « oui » du 15 décembre | suites base 704 sur 705, navigateur 244 sur 244, connexion derrière un proxy verte. Le seul rouge, corrigé puis rejoué : types, lint et suites base, 705 sur 705. Rejouée en entier après la fusion de `main` (une autre session avait touché le même fichier de la base) : base 709 sur 709, navigateur 244 sur 244, connexion verte |
| Les écrans regardés, à la largeur d'un téléphone | chez la comptable : son client avec « En cours », le dossier en cours (« Peut encore changer », Ventes 2 factures, Banque 3 lignes dont 3 sans pièce), chaque rangée ouverte ; chez vous : « Votre comptable » et son réglage, « Pour mon comptable » |

**Ce que la batterie et les suites navigateur ont trouvé, corrigé à la racine :**

| | Ce qui se passait | Correction |
|---|---|---|
| « Votre comptable », chez vous | la phrase du geste précédent restait affichée : après « Retirer l'accès », on lisait encore « Votre comptable voit aussi le dossier en cours. » | chaque geste efface la phrase du précédent (`VotreComptable.tsx`) |
| La suite du bouton grisé | elle attendait qu'un bouton grisé se dégrise pour le toucher | elle le touche grisé, et vérifie que rien ne s'ouvre |
| La suite du réglage | elle lisait l'interrupteur avant que l'écran ait relu le réglage | elle attend l'interrupteur, comme dans l'autre sens |
| La ligne « En cours » chez la comptable | le contrôle des boutons ronds la prenait pour un bouton carré | c'est la plage de votre planche du 8 décembre, au rayon des plages (6 px) : déclarée comme telle, bornée à son repère |

## Ce que vos captures du 15 décembre ont montré

Vous avez arrêté votre dossier au 15 décembre. L'écran disait ensuite « Dossier en cours depuis le 16 décembre 2026 », le 15, et proposait « Le dossier ira du 16 décembre 2026 au 15 décembre 2026 » ; « Voir le dossier » répondait « La date d'arrêt est avant le début du dossier. ». Aucune date ne pouvait le corriger.

| | Verdict | Où |
|---|---|---|
| Arrêté au jour même, le bouton se grise jusqu'au lendemain | corrigé : « Possible à partir du 16 décembre. » sous le bouton, à la place de la feuille de dates | `src/app/termines/comptable/ArretDuDossier.tsx` |
| L'en-tête | « Prochain dossier à partir du 16 décembre 2026 » | `DossierEnCours.tsx` |
| La règle | l'écran lit celle du serveur, à la date la plus tardive possible : aujourd'hui | `rienAArreter`, `src/lib/pour-mon-comptable.ts` |
| Le test | rouge avant la correction, vert après (`test-pour-mon-comptable.ts`) ; la suite navigateur qui ouvrait les dates le jour même éprouve le bouton grisé, verte | `scripts/test-dossiers-comptables-e2e.ts` |

Votre dossier arrêté est bon, et rien n'est à refaire : demain, le bouton se rouvre de lui-même.

## La vérification comptable que vous avez demandée

Votre consigne : *« il faut qu'on n'ait aucun problème sur l'aspect comptable »*. J'ai fait le parcours du dossier comme vous, puis soumis l'écriture du FEC à des milliers de dossiers tirés au hasard. Deux défauts réels, corrigés à la racine, chacun prouvé par un test rouge avant la correction.

| | Ce qui se passait | Verdict | Où |
|---|---|---|---|
| Une saisie faite après un arrêt, datée d'un jour déjà arrêté | une facture émise le soir, des espèces notées après coup, un avoir, une ligne de banque arrivée en retard : **dans aucun dossier**, donc jamais chez votre comptable | corrigé : elle entre au dossier suivant, une seule fois, avec sa vraie date | `dansLeDossier`, `src/lib/pour-mon-comptable.ts` ; `ARCHITECTURE.md` §694 |
| La TVA d'une facture payée en plusieurs fois | le FEC disait 166,68 €, votre écran TVA 166,67 €, et 0,01 € restait en attente pour toujours | corrigé : le FEC prend la règle de l'écran TVA | `partsDesReglements`, `src/lib/exigibilite-tva.ts` |
| Un client qui vire plus que ce qu'il doit | 1 000 € virés sur 900 € dus : le FEC rendait due la TVA des 1 000 € (166,67 € au lieu de 150,00 €) | corrigé : seule la TVA des 900 € notés ; les 100 € restent au crédit du client | `reglementDe`, `src/lib/dossier-du-comptable.ts` |

**Ce qui le tient désormais** : 1 500 dossiers tirés au hasard à chaque batterie (factures à un, deux ou trois taux, avoirs, règlements en plusieurs fois, espèces, virements, toutes les catégories de dépenses, les deux régimes de TVA et la franchise). Chaque écriture équilibrée, aucun montant négatif, la TVA du FEC égale à celle de votre écran TVA au centime, la banque, la caisse et les clients justes. Avec l'ancienne règle, 584 dossiers sur 2 000 tombaient faux.

**Ce que j'ai vérifié et trouvé juste** : l'Excel (il ne calcule aucune TVA de son côté, il lit le registre et les lignes), la caisse jamais sous zéro, la numérotation des pièces d'une année sur l'autre.

**Ce qui reste, et c'est à vous de trancher** (tout est écrit dans `TODO.md`) :

| | Ce qui se passe | Ma recommandation |
|---|---|---|
| Retirer ou corriger un règlement d'une facture déjà dans un dossier arrêté | le dossier arrêté le garde, le suivant n'en sait rien | une écriture qui l'annule dans le dossier suivant, comme le ferait votre comptable. Une planche d'abord |
| Retoucher une ligne de banque d'un dossier arrêté | aucun écran ne le permet, mais le serveur ne le refuse pas | le refuser côté serveur : rien à choisir, je peux le faire |
| L'arrêt ne vérifie pas que le FEC est équilibré | aucun cas trouvé sur 1 500 dossiers | refuser l'arrêt avec une phrase si cela arrivait un jour |
| Un chèque noté à la main, sans banque reliée | déjà connu : il n'est pas dans le FEC | déjà dans la liste, planche à faire |
| Un avoir fait après un acompte, sur un autre taux que le reste | la part de TVA de l'acompte déjà déclaré bouge de quelques euros, à l'écran TVA comme au FEC | déjà dans la liste ; rare |

## Une erreur de ma part

J'ai joué la suite base sans votre accord. Elle vide la base d'essai de ce conteneur, et votre règle couvre ce cas. Vos données ne sont pas concernées. Rien d'autre n'a été lancé avant votre « Tu peux faire des tests ».

## Ce qui reste

| | Qui |
|---|---|
| Ouvrir une pièce depuis le dossier en cours | nous, lot à part |
| Le reste du lot B : le rangement par exercice et par mois, la recherche, « Nouveau depuis votre passage », le .zip, le dossier de clôture | nous |
| Prévenir le comptable par e-mail quand un dossier est arrêté | vous : pas tranché |
