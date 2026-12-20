# Lot : « Facture acquittée » après l'envoi, sur la même feuille à tuiles

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

19 décembre 2026, branche `lot/acompte-decoche` (sur le lot de l'acompte, `docs/lot-acompte-coche.md`). Niveau 3 : il attend ton « oui » à la batterie avec lui, rien n'est sur `main`.

## Le verdict, point par point

| Ce que tu as dit | Verdict | Où |
|---|---|---|
| « 1 non » (la batterie) | **pas lancée** ; le lot reste sur sa branche | `TODO.md` |
| « 3 oui même tuile » | **fait** : « Facture acquittée » sur une facture partie ouvre la feuille de l'acompte, « Solde » et le net, quatre tuiles ; les pastilles sont retirées | `ReglementsRecus.tsx` |
| « 4 non » (une facture d'acompte pour le comptable) | **noté**, rien à faire | `TODO.md` |
| « un chèque reçu au premier jour des travaux, comment l'utilisateur le note ? » | **répondu** ci-dessous, lu dans le code et regardé à l'écran | « Ta question » |

## La demande

Mot pour mot, ta réponse du 19 décembre 2026 :

> 1 non
> 3 oui même tuile
> 4 non
> D'ailleurs un chèque reçu au premier jour des travaux comment l'utilisateur le note dans lappli ?

La question 3 était : « « Facture acquittée » après l'envoi demande encore le moyen avec des petits boutons : on met les mêmes tuiles ? »

## Ta question : le chèque reçu au premier jour des travaux

**Aujourd'hui, pendant les travaux, il ne se note nulle part.** Regardé à l'écran sur un chantier au devis parti, sans facture :

- la facture n'existe pas encore : l'écran « Facture » demande « Le chantier est réalisé ? » et « Créer la facture » ;
- « Créer la facture » termine le chantier (`factures.ts:788`, `termineAt`) : à ne pas faire le premier jour ;
- le devis parti n'a aucun geste « reçu » : regardé, et `git grep -n -i "reçu\|encaiss" -- "src/app/chantiers/[id]/devis-complet"` ne rend que des commentaires ;
- Ma TVA, « En attente de paiement », ne liste que les factures parties (`EnAttenteDePaiement.tsx`).

Deux chemins le rattrapent :

1. **Banque reliée** : la remise du chèque arrive comme toute entrée (`virementsDesMouvements`, `releve-bancaire.ts:111`). Si son montant est celui de l'acompte, la carte demande « C'est l'acompte 30 % du devis n° … ? », et « Oui » le garde jusqu'à la facture, qui naît avec l'acompte coché. **Défaut lu** : il est écrit « virement » (`banque.ts:559`, `:600`), même pour un chèque. Lu, pas joué avec un libellé de remise.
2. **Sans banque** : à la fin du chantier, la facture arrive avec l'acompte décoché ; le rond, puis « Chèque ».

Entre les deux, Cause ne garde pas trace du chèque. D'où la question 2, toujours ouverte.

## Ce que la correction a supprimé

- les quatre pastilles sous l'interrupteur (`data-atlas="moyen-du-solde"`) et l'état `choixDuMoyen` qui les montrait ;
- la table locale du dessin de chaque moyen dans `ReglementsRecus.tsx`, et celle du ruban « Comment » de « Il m'a payé » (`PaiementClient.tsx`, le crayon pour le chèque, l'euro pour les espèces) : une seule reste, `ICONE_DU_MOYEN` (`IconeTrait.tsx`) ;
- les repères `feuille-moyen-acompte` et `moyen-acompte`, faux depuis que la feuille note aussi le solde : `feuille-du-moyen` et `tuile-moyen`.

## Ce qui a été fait autrement, ou refusé

- **La feuille prend ce qu'elle note** (`ANoter` : un nom, un montant, l'action), plutôt qu'une seconde feuille pour le solde : une seule coquille, un seul refus dans la feuille, une seule tuile touchée qui se remplit.
- **« Solde » vient de `nomAcompte`**, la fonction qui écrit déjà « Solde » sur la ligne et le papier : pas de mot recopié.
- **Avant l'envoi, l'interrupteur n'a pas changé** : il pose le solde en « virement » sans demander (`paiements-facture.ts:857`), et le PDF l'imprime dans « Montants versés ». Ta question visait « après l'envoi » : je te la pose plutôt que de changer un geste que tu fais avant chaque envoi.
- **Le dessin du chèque et des espèces change sur « Il m'a payé »** (le chèque et le billet de ta planche du 19 décembre, au lieu du crayon et de l'euro) : c'était deux dessins pour le même moyen. L'ordre du ruban, celui de ta planche du 2 novembre, ne bouge pas.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only HEAD~1 HEAD` | 13 |
| restes des pastilles | `git grep -n "moyen-du-solde\|choixDuMoyen" -- src scripts` | 0 |
| anciens repères de la feuille | `git grep -n 'feuille-moyen-acompte\|"moyen-acompte"' -- src scripts` | 0 |
| écrans qui montent le bloc | `git grep -n "<ReglementsRecus" -- src` | 2 écrans (la facture, « Modifier la facture ») et 2 preuves de fiche |
| appels de l'action du solde | `git grep -n "basculerAcquitteeAction(" -- src` | 2 appels, tous deux dans l'interrupteur |
| lecteurs de la table des dessins | `git grep -n "ICONE_DU_MOYEN" -- src` | 2 écrans (la feuille, « Il m'a payé ») |
| tables du dessin d'un moyen | `git grep -n 'icone: "crayon"\|cheque: "cheque"' -- src` | 1 |
| suites qui ouvrent la facture | `git grep -ln "/facture\`\|/facture\"\|/facture/travaux-supplementaires\|terminerChantier\|creerFactureSansDevis" -- 'scripts/test-*-e2e.ts'` | 21, dont 11 absentes des 28 du lot de l'acompte |
| suites jouées | `sort -u motifs-28.txt motifs-facture.txt` : les 28 du lot de l'acompte (`docs/lot-acompte-coche.md`, leur commande) et les 21 de la ligne d'au-dessus, sans doublon | 39 |
| suites de « Il m'a payé » | `git grep -ln "facture/paiement\|Il m'a payé\|Il m’a payé" -- 'scripts/test-*-e2e.ts'` | 6 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| l'interrupteur ouvre la feuille sur une facture partie | `git grep -n "MOYENS_PROPOSES.map" -- src` : la feuille, le déroulant d'une ligne, Ma TVA ; plus aucune rangée de pastilles | `git grep -n "basculerAcquitteeAction(" -- src` : 2 appels, l'interrupteur | `test-acompte-coche-e2e`, cas neuf : la feuille, « Solde, 1 200,00 €, reçu aujourd'hui », l'interrupteur allumé pendant le choix, « Annuler » ne note rien, « Chèque » note 1 200 € en chèque, le net à zéro, le tampon, « Envoyer la facture acquittée », puis éteint : le solde part ; rouge si l'interrupteur n'ouvre pas la feuille |
| la feuille prend ce qu'elle note (`ANoter`) | `git grep -n "BottomSheet" -- "src/app/chantiers/[id]/facture"` : une seule feuille du moyen | `git grep -n "choisir(" -- "src/app/chantiers/[id]/facture/ReglementsRecus.tsx"` : le rond des acomptes, l'interrupteur, « Annuler », le fond | `test-acompte-coche-e2e` (8 cas), `test-papier-facture-e2e`, les 39 suites |
| « Modifier la facture » (brouillon, pas d'`emise`) | `git grep -n "emise=" -- src` : la facture seule le passe | `git grep -n "<ReglementsRecus" -- src` : `TravauxSupplementairesClient.tsx:1361` | `test-acompte-coche-e2e` (« Règlement reçu » là où il remplit), les 39 suites |
| une seule table des dessins (`ICONE_DU_MOYEN`) | `git grep -n 'icone: "crayon"\|cheque: "cheque"' -- src` : 1 | `git grep -n "ICONE_DU_MOYEN" -- src` : la feuille, « Il m'a payé » | les 6 suites de « Il m'a payé » et celles de l'acompte : 8/8 ; l'écran regardé (`npm run voir -- /chantiers/<id>/facture/paiement`) |
| la fiche d'aide « Facture acquittée » | `git grep -n "moyen-du-solde" -- src scripts` : 0 | `git grep -n "basculerAcquitteeAction(factureId, true, m)" -- src` : la preuve de la fiche et le code | `test-mode-emploi` : 39 réussis |
| les repères renommés | `git grep -n 'feuille-moyen-acompte\|"moyen-acompte"' -- src scripts` : 0 | `git grep -ln "feuille-du-moyen\|tuile-moyen" -- scripts` : `test-acompte-coche-e2e`, `test-papier-facture-e2e` | `test-acompte-coche-e2e` et `test-papier-facture-e2e` : verts, 8/8 |

Et partout : `npx tsc --noEmit` à 0 ; ESLint à 0 sur les fichiers du lot ; `test-pas-de-doublon` (« Aucun doublon neuf »), `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-chartes-lisibles` (17), `test-aucune-fleche`, `test-chiffre-dans-la-case` (6), `test-nom-cause`, `test-une-seule-recherche`, `test-todo-sans-titre-menteur`, `garde-tirets`, `garde-doublons` : verts. Aucune fonction du serveur n'a changé : les suites base n'ont pas été rejouées pour ce lot.

## Les chiffres

- les 39 suites navigateur qui ouvrent la facture : **39/39** (`npm run test:e2e -- --seulement …`, code 0), sur le code d'avant la table unique des dessins ;
- après elle et la vérification de l'envoi acquitté, les 8 suites touchées (« Il m'a payé », l'acompte, le papier de la facture) : **8/8** ;
- avant la revue, le cas neuf et le papier de la facture (`test-acompte-coche-e2e`, `test-papier-facture-e2e`) : 2/2 ;
- le cas neuf sait échouer : l'interrupteur qui n'ouvre plus la feuille le rend rouge, lui seul (7 verts, 1 rouge) ;
- regardé : la feuille du solde, la facture acquittée au chèque, « Il m'a payé », l'écran « Facture » d'un chantier en cours, le devis parti.

La base de l'atelier s'est arrêtée une fois (le conteneur a redémarré) : la première mutation n'a rien mesuré, la base a été remontée (`scripts/monter-base-locale.sh`) et la mutation rejouée.

## La revue indépendante

Jouée une fois sur le diff (`.claude/skills/revue-des-oublis`), avant ce document. Sept trouvailles, relues dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `sed -n 11p TODO.md` | `TODO.md` posait encore les questions 1, 3 et 4 | vrai, relu à `TODO.md:11` : **corrigé**, ses réponses notées (`TODO.md:10`), la question 2 reformulée, celle du brouillon ajoutée |
| `git diff HEAD --stat -- '*.md'` et `grep -c 'await cas(' scripts/test-acompte-coche-e2e.ts` | pas de document de retour ; « 7 cas » dans celui de l'acompte, la suite en a 8 | vrai, `git diff HEAD --stat -- '*.md'` rendait vide et `grep -c 'await cas(' scripts/test-acompte-coche-e2e.ts` rend 8 : **corrigé**, ce document ; les 7 cas sont ceux du lot de l'acompte à son commit, et la ligne de ses suites oubliées y est ajoutée |
| `git diff HEAD --stat -- CHANGELOG.md ARCHITECTURE.md` | le journal et l'architecture muets sur le solde | vrai, `git diff HEAD --stat -- CHANGELOG.md ARCHITECTURE.md` rendait vide : **corrigé**, une entrée du jour et la fin du §734 |
| `git grep -n 'moyen: "virement"' -- src/server/repositories/paiements-facture.ts` | avant l'envoi, le solde part en « virement » d'office | vrai, lu à `paiements-facture.ts:857`, et « Montants versés » imprimé par `acomptes-facture.ts:312` ; déjà sur `main` : **posé à toi** (ouvert, 3) |
| `git grep -n 'ICONE_DU_MOYEN\|icone: "crayon"' -- src` | deux tables du dessin d'un moyen, qui divergent | vrai, lu dans `PaiementClient.tsx:28-33` (crayon, euro) et `ReglementsRecus.tsx` (chèque, billet) : **corrigé**, une seule table, « Il m'a payé » regardé |
| `git grep -n 'Envoyer la facture acquittée' -- scripts` | « Envoyer la facture acquittée » éprouvé par aucune suite | vrai, `git grep -n 'Envoyer la facture acquittée' -- scripts` rendait 0 : **corrigé**, le cas neuf attend le bouton et son départ une fois éteint ; 8/8 |
| `sed -n 120,121p 'src/app/chantiers/[id]/facture/ReglementsRecus.tsx'` et `exigibilite-tva.ts:134-136` | avec un avoir, le solde noté laisse l'interrupteur éteint et sans tampon | vrai à la lecture : `estAcquittee(totalTtc, reglements)` sans les avoirs, identique sur `main` (`git show origin/main:…ReglementsRecus.tsx`, lignes 111 et 112) ; non joué : **noté** dans `TODO.md:13`, hors du lot |
| ce qu'elle n'a pas pu vérifier | les suites, `tsc`, ESLint, `test-mode-emploi`, les captures du cas neuf, le cas de l'avoir | joués par la session : 39/39 puis 8/8, `tsc` et ESLint à 0, `test-mode-emploi` 39 ; les captures regardées (la feuille du solde, la facture acquittée au chèque, « Il m'a payé ») ; le cas de l'avoir : **pas vérifié** |

## La mesure

- trouvé par la revue : 7 (7 vraies : 5 corrigées, 1 posée à toi, 1 notée hors du lot)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui tranche |
|---|---|
| 1. la batterie, puis `main`, pour les deux lots de la branche | **toi** : ton « oui » |
| 2. noter un chèque reçu pendant les travaux : un geste « reçu » sur le devis signé, avec les mêmes tuiles ? | **toi** |
| 3. avant l'envoi, « Facture acquittée » écrit « virement » sans demander, et le PDF l'imprime : les tuiles là aussi ? | **toi** |
| 4. une remise de chèque reconnue par la banque est notée « virement » | une session, sur ta demande (`TODO.md`) |
| 5. avec un avoir, le solde noté laisse l'interrupteur éteint et sans tampon | une session, sur ta demande (`TODO.md`) |
