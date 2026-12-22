# Le même ticket deux fois, et un ticket sans son paiement (22 décembre 2026)

## La demande

Ses deux messages du 22 décembre 2026, mot pour mot :

> J'ai ajouter deux fois le même ticket de caisse pour le carburant à 10 euros
> il a pas trouver que c'était un doublon, comme il le fait avec les facture c'est normal ?
> Et l'orque jajoute un ticket si je sélections pas le mode de paiement il valide quand même donc j'ai un ticket sans mode de paiement valider dans mon dossier comptable que je ne peux pas modifier, D'ailleurs, on va vérifier ailleurs si c'est pas possible de rentrer des tickets ou des factures sans préciser le mode de paiement. Si le mode de paiement n'est pas précisé, il ne faut pas pouvoir le valider et qu'il s'ajoute au document comptable. Sinon, il manque le justificatif.

> Regarde dans mon dossier, il y a 2 fois le même ticket qui a été ajouté. Que j'ai scanné 2 fois le même ticket, il s'en est pas aperçu. Et il y en a un où je n'ai pas sélectionné le mode de paiement et il est quand même passé.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| 1. « C'est normal ? » | **Non : un trou.** « En double ? », livré le matin même, ne se posait que sous une facture déposée. Deux tickets ne se comparaient jamais | la règle propre aux factures : une seule comparaison pour tout achat, `sontEnDouble` | `src/lib/achat-en-double.ts` |
| 2. Le même ticket deux fois | **Codé.** Même montant, même jour, et la même enseigne ou la même nature (ou une des deux dates non lue, donc posée au jour du scan, et la même enseigne) : « En double ? Le même montant que l'achat du 22 décembre. », « Le même » ou « Un autre ». Dans Ma TVA, et sous « À justifier » de son dossier. « Le même » retire le dernier saisi ; celui qui reste prend le paiement et la photo qui lui manquaient | l'effacement décidé dans l'écran d'après la seule facture | `src/server/repositories/achats-tva.ts` (`trancherLeDouble`), `src/app/termines/tva/EnDouble.tsx` |
| 3. « Payé par » obligatoire | **Codé.** Sans lui, « Ajouter aux achats » est éteint et la feuille dit « Dites comment il a été payé. » ; le serveur refuse par la même phrase, à l'ajout comme à la correction. Une seule exception : un ticket ajouté depuis une ligne de banque, que la ligne paie | le moyen vide accepté à l'enregistrement | `src/lib/achat-tva.ts` (`PAIEMENT_A_DIRE`), `src/app/termines/tva/actions.ts`, `FeuilleAchat.tsx` |
| 4. Ses tickets déjà entrés | **Codé.** Ses deux tickets à 10 € et celui sans paiement passent sous « À justifier » de « Pour mon comptable ». Un appui les règle. En attendant, ils ne sont dans aucun des trois fichiers et le dossier ne s'arrête pas | la condition « sans banque, rien n'attend » | `src/server/repositories/pour-mon-comptable.ts` (`attente`), `src/app/termines/comptable/CarteARegarder.tsx` |
| 5. « Vérifier ailleurs », les achats | **Vérifié et corrigé.** Un achat naît par deux portes : la feuille (fermée au point 3), et la facture d'un fournisseur déposée sur sa fiche, qui entre seule : elle attend maintenant son « Payé par » comme un ticket muet | rien de plus : la même règle la couvre | `achats-tva.ts` (`entrerLaFactureAuxAchats`), `pour-mon-comptable.ts` |
| 6. « Vérifier ailleurs », les règlements de ses clients | **Trois trous, corrigés.** Une ligne de banque dont le libellé ne dit pas le moyen (« ACOMPTE VIDAL », « REF 2026… ») notait un règlement sans lui depuis « Pour mon comptable » : la carte ouvre les quatre tuiles. Et cinq gestes du serveur croyaient l'écran sur parole : ils refusent. Et « Règlement reçu », sur la facture en cours, posait « Chèque » d'office : il ouvre les tuiles | le moyen laissé vide par `moyenDuVirement`, le « ou rien » que le dépôt écrivait, le « Chèque » posé d'office | `src/server/repositories/banque.ts`, `src/server/repositories/paiements-facture.ts`, `src/app/termines/comptable/actions.ts`, `src/app/chantiers/[id]/facture/ReglementsRecus.tsx` |

### Fait autrement, et pourquoi

- **Rien ne se retire seul.** Deux pleins de 10 € le même jour, dans deux
  véhicules, existent : l'appli demande, il répond.
- **Deux noms ne suffisent pas à les croire différents.** Le même ticket se lit
  parfois « TOTAL » puis « TotalEnergies » : la même nature le même jour suffit.
  Conséquence : deux péages du même montant le même jour posent aussi la
  question ; « Un autre » la ferme pour toujours.
- **Un ticket muet déjà écrit dans un dossier ARRÊTÉ ne demande plus rien** :
  ce dossier est parti chez sa comptable, le relire doit rendre le même PDF.
  Si elle le rejette, il se corrige depuis « Mes dossiers », et le paiement y
  est exigé.
- **« Taper les totaux » d'une facture illisible ne demande pas le paiement**
  sur le moment. Une facture de fournisseur se paie souvent des semaines après :
  l'exiger là empêcherait de la ranger. Elle attend son « Payé par » comme les
  autres, hors des trois fichiers.
- **Deux moyens restent proposés d'avance**, allumés sous ses yeux et changés
  d'un appui, selon ses planches : « Virement » dans Terminés
  (`EnAttenteDePaiement.tsx:123`) et « Chèque » sur « J'ai reçu le paiement »
  (`PaiementClient.tsx:57`).

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| ce qui écrit un achat en base | `grep -rn "insert(achatsTva)" src --include=*.ts` | 1 (`insererAchat`) |
| les portes par où un achat entre | `grep -rnE "(creerAchatTva\|entrerLaFactureAuxAchats)\(" src --include=*.ts \| grep -v "export async function"` | 2 : `ajouterAchatAction` (Ma TVA et la carte d'une ligne), la facture d'un fournisseur (`fournisseurs-partenaires.ts:200`) |
| ce qui fait entrer une facture de fournisseur | `grep -rn "poserTotauxDuDevisRecu(" src --include=*.ts \| grep -v "export async function"` | 2 : le dépôt lu, « Taper les totaux » |
| ce qui écrit un règlement de client | `grep -rn "insert(paiementsFacture)" src --include=*.ts` | 5, tous dans `paiements-facture.ts` : noter, remettre, le brouillon, le chantier, « Facture acquittée » |
| les gestes de l'appli qui notent ou corrigent un règlement | `grep -rnE "(noterPaiement\|soldera\|poserReglementRecu\|majReglementRecu\|cocherAcompte\|basculerAcquittee\|noterAcompteDuChantier\|corrigerAcompteDuChantier\|confirmerVirement\|confirmerAcompte\|confirmerLaLigneRecue\|recuLePaiement)\(ctx" src/app --include=*.ts` | 12 : tous refusent un moyen vide ou inconnu, dans le dépôt, jamais dans l'écran seul |
| où ce refus s'écrit | `grep -rnE "(refusDuMoyenTouche\|lireLeMoyenTouche)\(" src --include=*.ts \| grep -v "export function"` | 9 : sept portes de `paiements-facture.ts`, la ligne de banque (`banque.ts:296`), et la règle elle-même (`acomptes-facture.ts:55`) |
| les écrans qui préparent un moyen avant qu'il le touche | `grep -rnE '(\?\? "virement"\|\("cheque"\)\|moyen: "[a-z]+")' src/app --include=*.tsx` | 2, montrés allumés avant l'appui (« Fait autrement ») ; un troisième, « Règlement reçu », écrivait « Chèque » sans le montrer d'abord : corrigé |
| ce qui décide qu'une ligne attend | `grep -rnE "ligneAJustifier[()]" src --include=*.ts --include=*.tsx \| grep -v "export function"` | 8 : son écran (deux fois), le relevé du mois (deux fois), le point du dossier, le Check up, les trois fichiers, l'« En cours » de sa comptable |
| ce qui compare deux achats | `grep -rnE "(achatsEnDouble\|questionsDesTickets)\(" src --include=*.ts \| grep -v "export "` | 3 : Ma TVA et le dossier, par la même fonction |
| les écrans qui posent les deux questions | `grep -rn "<EnDouble\\|<PayeParDuTicket" src` | 4 : Ma TVA et la carte du dossier, une fois chacune |
| les montages de la feuille d'un achat | `grep -rn "<FeuilleAchat" src` | 4 : Ma TVA, la carte d'une ligne (deux fois), la fiche fournisseur |
| les fichiers d'écran touchés | `git diff --name-only origin/main -- src/app` | 15 |
| les écrans que le diff atteint | `npm run niveau` | 87 écrans, niveau 3 (« l'argent : facturation, TVA, devis ou règlements ») |
| les suites navigateur qui pressent « Ajouter aux achats » | `grep -rln 'ajouter-aux-achats\|Ajouter aux achats\|has-text("Ajouter")' scripts --include=*e2e.ts` | 11 : neuf mises à la règle (une trouvée par son rouge, `test-roles-facturation-e2e`), `test-sans-banque-la-suite-e2e` qui l'éprouve, `test-photo-du-check-up-e2e` inchangée (depuis une ligne) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `sontEnDouble`, `achatsEnDouble`, `questionDeDouble` | `grep -rnE "(achatsEnDouble\|questionsDesTickets)\(" src` : une seule comparaison, lue par Ma TVA et par le dossier | Ma TVA (`page.tsx`), le dossier (`attentesDesTickets`), `trancherLeDouble` | `test-sans-banque-la-suite-db` (49 essais, dont son cas exact), `test-sans-banque-la-suite-e2e` (18, dont sa plainte par la feuille puis depuis son dossier) |
| « Payé par » exigé à l'ajout et à la correction | `grep -rnE "(creerAchatTva\|entrerLaFactureAuxAchats)\(" src` : deux portes, vues ci-dessus | `grep -rn "<FeuilleAchat" src/app` : 4 montages (Ma TVA deux fois, la fiche d'un fournisseur, une ligne du dossier) | `test-petits-defauts-db`, `test-prix-negatif-partout-db`, et neuf suites navigateur : `autoliquidation`, `montants-tapes`, `achat-hors-periode`, `tva-non-recuperable`, `petits-defauts`, `coins-du-ticket`, `scan-automatique`, `prix-negatif-partout`, `roles-facturation` ; `photo-du-check-up` (depuis une ligne : rien n'est exigé) |
| l'`attente` d'un ticket, « à justifier » | `grep -rnE "ligneAJustifier[()]" src` : la même règle partout, 8 usages | `grep -rnE "(releveDesJours\|lireLeDossier\|pointDuDossier\|etatDuDossier)\(" src` : l'écran du dossier, le relevé du mois, l'arrêt, le PDF, l'Excel, le FEC, l'« En cours » de sa comptable, la case de Terminés | `test-dossier-sans-banque-db`, `test-dossiers-comptables-db`, `test-dossier-simule-db`, `test-dossier-deux-mois-db`, `test-dossier-comptable-pdf`, `test-dossier-trois-fichiers`, `test-fec-au-hasard`, `test-acces-comptables-db`, `test-verification-comptable-db`, `test-pour-mon-comptable-db`, `test-grand-ticket-db` ; au navigateur `pour-mon-comptable`, `dossiers-comptables`, `verification-comptable`, `acces-comptable`, `attestation-comptable`, `retour-comptable` |
| un dossier déjà arrêté | un achat qu'il a écrit n'attend rien (`paiementADire`, `ouLAchatEstEcrit`) | `grep -rnE "(paiementADire\|ouLAchatEstEcrit)\(" src` : la relecture d'un dossier, « Mes dossiers », sa vérification | `test-dossier-sans-banque-db` (un ticket redevenu muet après l'arrêt), `test-verification-comptable-db`, `test-retour-comptable-e2e` |
| `moyenDuVirement` rend un refus, plus un vide | `grep -n "moyenDuVirement(" src/server/repositories/banque.ts` : ses deux appelants refusent | `grep -rnE "(confirmerVirement\|confirmerAcompte\|confirmerLaLigneRecue)\(" src` : l'accueil (« Oui »), Ma TVA, « Pour mon comptable » | `test-banque-db`, `test-acompte-par-la-banque-db`, `test-rapprochement-bancaire`, `test-virement-en-mots`, `test-tva-virement-de-la-banque-e2e` (un essai neuf : la carte ouvre les tuiles) |
| le refus d'un moyen absent, dans le dépôt | les douze gestes listés plus haut ; les fonctions internes ne prennent plus de moyen absent, `npx tsc` tient leurs appelants (la banque, l'avance immédiate) | `grep -rnE "(noterPaiementDans\|cocherAcompteDans\|noterSurLeChantier)\(" src` : la facture, Ma TVA, le chantier, la banque | `test-paiements-facture-db`, `test-facture-acquittee-db`, `test-acomptes-notes-db`, `test-acompte-coche-db`, `test-reglement-panne-de-base`, `test-avance-immediate-db`, `test-tva-par-taux-db`, `test-avoirs-db`, `test-rappels-db`, `test-journal-des-paiements-db` ; au navigateur `papier-facture`, `facture`, `acompte-coche`, `acomptes-notes`, `planning-vers-facture`, `tva-au-paiement`, `avoir-et-non-payee`, `plafond-des-especes` |
| le relevé et ce qui attend hors des sommes (`horsCompte`) | `grep -rln "releveDesJours(\|releveDuDossier(" src` : 4 fichiers, dont l'assistant (`lire-releve.ts`) | l'écran du dossier, le relevé du mois, la case de Terminés, l'assistant : ses totaux restent ceux de l'écran, lu dans `lire-releve.ts` | `test-pour-mon-comptable`, `test-pour-mon-comptable-db`, `test-assistant-releve-db` |
| les phrases du PDF et de l'arrêt (« à justifier ») | `grep -rn "attendent leur justificatif" src` : 0 | `grep -rn "à justifier avant cette date" src` : 1, l'arrêt ; le PDF, l'aperçu, le mode d'emploi lus un par un | `test-dossier-comptable-pdf`, `test-mode-emploi` |

## La revue indépendante

Un second agent, sans la conversation ni les conclusions de la session. Quinze
trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| 1. ce que dit l'écran quand un ticket attend (`actions.ts`, `checkUpAction`) | Le Check up pouvait dire « Tout est justifié. » devant un ticket qui attend | **Corrigé.** `actions.ts` ne comptait que les lignes de banque ; il lit le point du dossier (`pointDuDossier`), et la phrase est une règle éprouvée (`bilanDuCheckUp`) |
| 2. les totaux de Ma TVA (`totalTvaDeductible`, `achats-tva.ts`) | Ma TVA compte la TVA des deux tickets avant sa réponse | **Écarté.** Lu : `totalTvaDeductible` (`achats-tva.ts`). La question se lit sous le ticket, sur ce même écran, et « Le même » fait baisser le total dans l'instant (`test-sans-banque-la-suite-db`). Écrit dans `TODO.md` |
| 3. un doublon qui passerait encore (`sontEnDouble`, `achat-en-double.ts`) | Un doublon dont une photo n'a pas donné la date passait | **Corrigé.** Sans date lue, la feuille pose celle du jour (`FeuilleAchat.tsx`) : même enseigne, même total, scannés le même jour, dont un daté de ce jour, la question se pose. Vu rouge avant la correction. Deux dates lues et différentes ne se signalent pas : une pile de péages serait questionnée ticket par ticket |
| 4. les règlements de clients déjà en base (`cleDuMoyen`, `releveDesJours`) | Un règlement de client noté sans son moyen avant ce lot entre encore au dossier | **Écarté.** Lu : `cleDuMoyen` l'écrit au 471, « moyen non dit ». L'exclure effacerait la TVA qu'il rend due. Il se retire et se note à nouveau depuis Terminés (`EnAttenteDePaiement.tsx:405`). Aucun nouveau ne peut naître |
| 5. les portes d'une facture de fournisseur (`FeuilleAchat.tsx`, « Taper les totaux ») | « Taper les totaux » n'exige pas « Payé par » | **Écarté**, raison dans « Fait autrement ». Le commentaire de `FeuilleAchat.tsx` le dit maintenant |
| 6. la racine, et les copies (`grep refusDuMoyenTouche src`) | Le refus du moyen recopié dans cinq actions, le dépôt écrivant encore un vide | **Corrigé à la racine.** Le refus est dans le dépôt, les cinq copies sont retirées, `estUnMoyenDePaiement` aussi (plus d'appelant) |
| 7. ce qu'il ne peut toujours pas corriger (`supprimerAchatAction`, ses appelants) | Un « Payé par » touché par erreur ne se change plus | **Écarté : son choix.** Aucun écran ne corrige un achat ordinaire ; il faut une planche. Dans `TODO.md` |
| 8. les boutons joués par aucune suite (`CarteARegarder.tsx`) | « Le ranger sans le joindre » : aucune suite, et la carte disait « il rejoint sa ligne » | **Corrigé**, « Ticket rangé sans sa ligne. », et un essai dans `test-photo-du-check-up-e2e` |
| 9. le mode d'emploi de l'assistant (`src/lib/fiches-mode-emploi/`) | Mode d'emploi en retard | **Corrigé** : deux fiches complétées, deux ajoutées (« J'ai scanné deux fois le même ticket », « Un ticket sans dire comment il a été payé »), jouées par `test-mode-emploi` |
| 10. les phrases restées de l'ancienne règle (`refusDuDossierCompose`) | « encore un justificatif », faux pour un ticket qui attend son paiement | **Corrigé** : « 2 lignes à justifier avant cette date. », jouée par `test-dossiers-comptables-db` |
| 11. les écrans regardés (ce document et `npm run voir`) | Les écrans regardés n'étaient pas dits | **Fait** : écrans ouverts au navigateur (`/termines/tva`, `/termines/comptable`, `/termines`, la facture en cours), listés dans « Les contrôles » |
| 12. les inventaires, recomptés (`grep ligneAJustifier src`) | L'inventaire de `ligneAJustifier` en oubliait un | **Corrigé** : recompté, `grep -rnE "ligneAJustifier[()]" src` : 8, le point du dossier compris |
| 13. un moyen qu'il n'a pas touché (`grep moyen src/app`) | Des moyens proposés d'avance | **Un corrigé, deux gardés.** « Règlement reçu » écrivait « Chèque » dès l'appui (`ReglementsRecus.tsx`) : il ouvre les tuiles. Les deux autres se voient avant l'appui et viennent de ses planches |
| 14. la mémoire du dépôt (`grep « deux tickets » ARCHITECTURE.md`) | `ARCHITECTURE.md` énonçait l'ancienne règle à deux endroits | **Corrigé**, renvois au §760 (`ARCHITECTURE.md:44615` et l'autre passage) |
| 15. les scripts des planches (`appli/scripts/*/figer.mjs`) | Deux scripts de planche pressaient « Ajouter » sans « Payé par » | **Corrigé** : `appli/scripts/cases-de-la-declaration/figer.mjs`, `appli/scripts/autoliquidation/figer.mjs`. Relus, pas rejoués : ils refigeraient des planches déjà choisies |
| ce qu'elle n'a pas pu vérifier | un règlement sans moyen sur la facture en cours ; une ligne de banque muette abandonnée devant les tuiles ; ses vraies données | **Le premier, corrigé** : il s'affichait « Chèque » (le navigateur montre la première ligne d'une liste quand rien ne correspond), il dit « À dire », joué par `test-papier-facture-e2e`. **Le deuxième, lu** (`virementDeLaLigne`, `banque.ts`) : sa question reste sur l'accueil, comme avant le geste. **Ses données** : pas vérifiable ICI, elles sont dans son espace ; son cas exact est rejoué |

## La mesure

- trouvé par la revue : 15 (11 corrigées, dont une en partie ; 4 écartées avec leur raison)
- trouvé par le patron après livraison : 0

## Les contrôles

- **Suites base et règles pures** : les 23 suites qui notent un paiement, relient
  un ticket ou comparent deux achats, tirées du code
  (`grep -lE "noterPaiement|soldera|appliquerCheckUp|achatsEnDouble" scripts/test-*.ts`),
  toutes vertes, plus `test-achats-tva-repo`, `test-acces-comptables-db`,
  `test-verification-comptable-db`, `test-avance-immediate-db`,
  `test-assistant-releve-db`, `test-mode-emploi`.
- **Vu rouge avant la correction** : le doublon, le ticket muet et le règlement
  sans moyen, joués sur le `main` d'où le lot part ; la date non lue, jouée
  avant sa règle.
- **Suites navigateur** : 33 suites, toutes rejouées et vertes sur le code
  final. Des rouges en chemin, tous dans les essais : deux suites qui pressaient
  « Ajouter » sans dire le paiement, mises à la règle ; deux essais neufs mal
  posés (une date hors du dossier, une écriture sans son entreprise) ; un
  lancement parti sans ses clés d'essai, rejoué en entier.
- `npx tsc --noEmit` propre ; `eslint` sans erreur, un avertissement d'avant le
  lot (`_noteAuChantier`) ; les gardes du dépôt vertes ; `npm run niveau` : 3.
- **Écrans regardés**, sur un téléphone de 390 px, avec ses trois tickets :
  Terminés (« 2 à justifier »), Ma TVA et ses deux questions, la feuille d'un
  achat (bouton éteint, « Dites comment il a été payé. »), « Pour mon
  comptable » (ses deux cartes, l'arrêt éteint), le relevé du mois (« Paiement
  non dit »), la carte d'une ligne de banque qui ouvre les tuiles, la feuille de
  « Règlement reçu », un règlement d'avant (« À dire »).
- **Joués par une suite, pas regardés** : la feuille d'une facture sur la fiche
  d'un fournisseur, l'« En cours » vu par sa comptable.
- **Pas joué** : la batterie entière (`npm run verifier:avant-livraison`), elle
  attend son go. La lecture d'un vrai ticket par l'IA : pas vérifiable ICI.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| La batterie, puis `main`. Rien n'est chez lui avant | lui, son go |
| Une facture de fournisseur **pas encore payée** : elle attend « Payé par » et retient l'arrêt du dossier, faute de réponse juste. Proposé : une réponse « Pas encore payée », la dette au fournisseur restant ouverte (une planche, puis une migration) | lui |
| Aucun écran ne corrige ni n'efface un achat ordinaire : un montant mal lu et validé reste, un « Payé par » touché de travers aussi | lui, sur planche |
| Deux factures identiques déposées à deux jours différents, un même ticket lu sous deux dates, et la TVA d'un doublon comptée jusqu'à sa réponse | limites écrites dans `TODO.md` |
