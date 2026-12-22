# Chez votre comptable, tout un dossier arrêté en un .zip rangé

15 décembre 2026. Votre consigne : *« continue de faire ce qu'il reste à faire »*. Votre planche du 8 décembre (`appli/soignee/comptable-acces.html`) le prévoyait : *« le mois entier en un .zip, rangé dans les mêmes dossiers, avec l'Excel et le FEC à part »*.

## Ce qui change chez elle

Sous les trois fichiers d'un dossier arrêté (PDF, Excel, FEC), un bouton : **« Tout le dossier, rangé »**. Un appui, et elle reçoit « Eden Nature, novembre 2026.zip » :

| Dossier du .zip | Ce qu'il contient | Exemple de nom |
|---|---|---|
| **Ventes** | vos factures et vos avoirs du dossier, puis les factures faites hors de Cause | `facture-2026-0012.pdf`, `avoir-2026-0003.pdf`, `facture-hors-cause-2026-11-09-mme-roux.pdf` |
| **Achats et frais** | la photo de chaque ticket, chaque facture reçue | `ticket-2026-11-03-leroy-merlin.jpg`, `facture-recue-2026-11-05-point-p.pdf` |
| **Banque** | le dossier justifié, ligne à ligne | `Dossier justifié du 2026-11-01 au 2026-11-30.pdf` |
| **Pour votre logiciel** | l'Excel et le FEC à importer | `Dossier 2026-11.xlsx`, `133027037_import_FEC_2026-11.txt` |

Les noms sont ceux de votre planche. Deux tickets du même jour chez le même fournisseur deviennent `…-leroy-merlin.jpg` et `…-leroy-merlin-2.jpg` : aucun n'écrase l'autre.

## Chez vous

Sous « Votre comptable », le journal dit « Eden Nature, novembre 2026.zip », avec son nom et l'heure, comme pour un fichier seul.

## Ce qui la protège, et vous

| | Pourquoi |
|---|---|
| **Le .zip ne contient que SON dossier** | tout se lit sous l'isolation de votre entreprise. Le dossier d'un autre client, un dossier inventé, l'accès d'un autre comptable, une session inventée ou un accès retiré rendent « introuvable » |
| **Une pièce manquante se dit** | si un fichier ne se retrouve pas au stockage, le .zip part quand même et le fichier « A lire.txt » nomme ce qui manque. Rien n'est refait à la place de l'original |
| **Vous voyez tout ce qui part** | votre journal s'écrit avant la toute fin du .zip. S'il refuse (accès retiré pendant l'envoi), le .zip tombe avec lui et ne s'ouvre pas |

## Ce qui a été décidé sans vous, et pourquoi

| Décision | Ce qu'elle évite |
|---|---|
| **Un appui, sans la feuille d'aperçu de la planche.** La planche ouvrait une feuille qui montrait l'arbre avant « Télécharger » | relire chaque dossier à l'ouverture de la page, pour montrer ce qu'elle verra de toute façon en ouvrant le .zip ; et un appui de plus que les trois fichiers juste au-dessus |
| **« Tout le dossier, rangé »** au lieu de « Tout le mois, rangé » | un dossier arrêté couvre parfois quinze jours ; un dossier de quelques jours se nomme par ses dates (« …, du 2026-11-01 au 2026-11-15.zip ») |
| **Une facture faite hors de Cause va dans « Ventes »**, sous le nom `facture-hors-cause-…` | qu'une vente se retrouve parmi les achats, ou nulle part |
| **Les trois fichiers seuls et le .zip se nomment par une seule règle**, le mois entier aussi (celle du FEC) | un même fichier qui porterait deux noms selon le bouton |

## Corrigé en passant

Le nom d'un fichier coupé à quarante caractères pouvait finir sur un tiret (`…-mantoisien-.jpg`). La coupe se fait désormais avant d'ôter les tirets du bout. Cela touche aussi le nom de votre sauvegarde, dans le seul cas d'une entreprise au nom de plus de quarante caractères.

## Comment c'est éprouvé

| Suite | Ce qu'elle tient |
|---|---|
| `test-zip-du-dossier.ts` | le nom du .zip (mois entier ou jours, un « / » dans le nom), les noms des trois fichiers, le rangement et les noms de chaque pièce, la vente sans PDF dite absente, deux tickets homonymes, le tiret pendu (**rouge** sur l'ancienne coupe), le dossier d'avant le 24 novembre, le nom de la sauvegarde inchangé. 8 sur 8 |
| `test-acces-comptables-db.ts` | sous `atlas_app` : ce que le .zip du dossier de novembre emporte et ses clés ; rien par l'accès d'un autre client, d'un autre comptable, un dossier inventé, une session inventée, un accès retiré ; lire ce que le .zip emporte n'écrit rien au journal, c'est l'envoi qui l'écrit, et jamais chez un autre. 27 sur 27 |
| `test-acces-comptable-e2e.ts` | dans un vrai navigateur : elle touche « Tout le dossier, rangé », le .zip arrive sous son nom, `unzip` l'ouvre avec le PDF et le FEC à leur place et leurs octets exacts ; vous le lisez au journal ; après le retrait, le .zip ne s'ouvre plus. 13 sur 13 |

**L'écran, regardé** à la largeur d'un téléphone, sur un dossier d'octobre : le bouton sous les trois fichiers, et le .zip reçu ouvert. Deux tickets Leroy Merlin du même jour, dont un dont la photo manque au stockage : le premier est dans « Achats et frais », le second est nommé dans « A lire.txt » (`ticket-2026-10-03-leroy-merlin-2.jpg`).

**La batterie entière** : pas encore jouée. Votre consigne du 15 décembre (*« ne jouez qu'une seule batterie pour vous 3 »*) : la recherche part avec l'intégration d'une autre session, et ce lot attend la batterie suivante.

## Ce qui reste, et qui le tranche

| | Qui |
|---|---|
| **Un règlement retiré après l'arrêt du dossier qui l'a rangé** : une écriture d'annulation au dossier suivant (ma recommandation), ou un refus. Toujours en attente de votre choix (`docs/lot-dossier-arrete-fige.md`) | **vous** |
| « Nouveau depuis votre passage » | Cause, votre planche est déjà validée |
| Le dossier de clôture dans « À traiter » : Cause ne prépare pas encore de dossier de clôture, il n'y a donc rien à y ranger | Cause, quand la clôture existera |
