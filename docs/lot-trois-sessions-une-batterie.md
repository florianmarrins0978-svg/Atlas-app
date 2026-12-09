# Trois sessions, huit lots, une seule batterie (9 décembre 2026)

Son ordre : *« Prends la session 5 et 6 avec toi et fusionne-les et joue une
seule batterie pour vous trois. »*

## Ce qui a été réuni

Sur `claude/magical-cerf-2e30xe` :

| Session | Lots | Paragraphes |
|---|---|---|
| celle-ci | le devis sans date, l'accord avant le délai, les notifications sur le téléphone | §669, §670, §671 |
| 6 (`epic-turing-mocctu`) | les PDF (devis, logo, ticket), le logo à sa place et plusieurs logos | §672, §673, §674 |
| 5 (`nifty-clarke-fq1w8z`) | « Ajouter » dans la carte, Poser et la durée, le jour touché à l'envoi | §675, §676, §677 |

Les paragraphes d'`ARCHITECTURE.md` ont été renumérotés après ceux de `main`
(§661 à §668), et les renvois corrigés dans les seules lignes de chaque lot.

**Le seul vrai point de fusion** : la session 5 remplace les gestes
« planifier » et « reposer » par `poserLesMoitiesAction`. Cette action prend
désormais la décision de l'accord, et une seule fonction de l'écran
(`poserDesMoities`, `PlanningClient.tsx`) ouvre la feuille « Commencer le
jeudi 10 ? » pour la carte, le tiroir et le morceau posé au doigt.

## La batterie

| Étape | Résultat |
|---|---|
| Types, lint, construction, mémoire du dépôt | vertes |
| Suites base de données | 689 sur 692 |
| Suites navigateur | 234 sur 237 |
| Connexion derrière un proxy | verte |

Les suites que les sessions 5 et 6 n'avaient jamais jouées sont vertes,
sauf les trois du tableau suivant. `test-bloquer-sans-devis-e2e`, rouge connu
que la session 5 attendait de voir partir, est vert.

## Les six rouges : aucun dans l'application

| Suite | Verdict | Ce qui a été corrigé |
|---|---|---|
| `test-acces-roles` | le contrôle avait raison de parler | deux adresses neuves de la session 6 (`/reglages/documents/allure/placer`, `/termines/tva/ticket/xxxx/pdf`) héritent bien de la fermeture du commercial. Elles sont inscrites dans la liste attendue, avec leur raison |
| `test-acces-routes-gardees` | idem | la tournée des notifications (`cron/notifications`) n'a pas de garde de rôle parce qu'aucun compte ne l'appelle : elle est gardée par le secret du planificateur. Inscrite dans les exemptions, avec sa raison |
| `test-export-entreprise` | idem, et c'est une décision | l'abonnement d'un appareil (son adresse de réception et ses clés) et le registre de ce qui a déjà sonné restent **hors de Mes données**. Le choix de ce qui sonne vit sur l'entreprise et part avec elle |
| `test-poser-une-date-e2e` (session 5) | contrôle faux | il créait un chantier sans durée, et sa planche du 8 décembre dit qu'un tel chantier arrive sans case cochée. Le chantier d'essai reçoit une journée, comme un devis qui la dit |
| `test-placer-mon-logo-e2e` (session 6) | contrôle faux | il ouvrait l'écran du logo au sortir du devis ; la flèche y ramène, comme elle le doit (`FlecheRetour`). Il passe maintenant par son chemin : L'allure, puis « Placer sur la page » |
| `test-coins-du-ticket-e2e` (session 6) | contrôle faux | il cherchait « Facture en PDF » dans un titre peint en capitales, et la page rend « FACTURE EN PDF ». Il lit sans tenir compte de la casse |

Les trois suites base, rejouées après correction : vertes.

## La seconde batterie, sur son « oui »

Base rallumée d'abord : PostgreSQL s'était arrêté pendant la pause du poste,
et l'étape « Atelier » l'a dit dès la première minute. `main` refusionné
(trois planches de l'apprentie).

| Étape | Résultat |
|---|---|
| Types, lint, atelier, construction, mémoire, fournisseurs d'IA | vertes |
| Suites base de données | **692 sur 692** |
| Suites navigateur | 235 sur 237 |
| Connexion derrière un proxy | verte |

| Suite | Verdict | Ce qui a été corrigé |
|---|---|---|
| `test-placer-mon-logo-e2e` | **un vrai défaut de l'application**, que le chemin corrigé a fait voir | sur L'allure, « Placer sur la page », un geste, puis la flèche : elle recule, et Next rendait L'allure telle qu'il l'avait gardée, le logo à son ancienne place ou caché, jusqu'au prochain rechargement. `placerLogoAction` déclare désormais L'allure à relire (`revalidatePath`) |
| `test-poser-une-date-e2e` | contrôle faux | son troisième cas retirait le chantier en effaçant sa date seule, sans ses créneaux : `deplanifierChantier` ne laisse jamais cet état, et la pose jour par jour répondait « Tout est déjà posé ». Il retire maintenant comme le produit |

**Ce que j'avais dit et qui était faux** : au premier tour, j'ai écrit que le
rouge de « Placer mon logo » venait du seul contrôle. Le contrôle ouvrait bien
l'écran par le mauvais chemin, mais une fois remis sur le sien, il a montré un
défaut de l'écran.

## Ce qui reste ouvert

| | Qui |
|---|---|
| **Une troisième batterie entière.** La correction de `placerLogoAction` touche l'application (niveau 3). D'abord les deux suites seules, puis la batterie | lui, par son « oui » |
| Après elle : refusionner `main`, puis pousser sur `main` si le garde-fou est d'accord | la session, sans lui redemander (sa permission du 21 octobre) |
| Les écrans touchés, regardés : Réglages Notifications, planning (la feuille de l'accord), page du client, accueil, Placer mon logo | la session, après la batterie |
| La réception d'une notification sur un vrai iPhone | **pas vérifiable ICI**, sur son espace |
