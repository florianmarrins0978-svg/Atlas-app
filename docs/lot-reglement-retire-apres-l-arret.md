# Un règlement retiré après l'arrêt s'annule au dossier suivant

21 décembre 2026. Votre décision du 15 décembre : *« Oui, on suit ta recommandation »*. Le choix était entre refuser le retrait d'un règlement qu'un dossier arrêté a déjà rangé, ou l'annuler au dossier suivant : c'est l'annulation. Codé une première fois le 15, retiré le 20 parce que `main` avait changé la façon dont un règlement entre au dossier, **refait le 21 sur ce socle**, dans le même lot que le dossier sans banque, pour une seule batterie.

## Le verdict

| Point | Verdict | Où |
|---|---|---|
| retirer un règlement rangé (la croix de Ma TVA, « Annuler » un « oui », « acquittée » décochée) | **fait** : une annulation part au dossier suivant, datée du retrait, et le dossier arrêté ne bouge pas | `src/lib/ecritures-correctives.ts`, `retirerPaiementDans` |
| le remettre | **fait** : il ne rentre au dossier en cours que si l'arrêté ne le porte plus | `rentreAuDossierEnCours`, `remettrePaiement` |
| redonner sa ligne de banque à la bonne facture | **fait** : l'argent attend au compte 471, la bonne facture l'en sort | `refusDuOuiApresLArret`, `ligneDuReglement` |
| relire un dossier arrêté après ces gestes | **fait** : il se relit tel qu'il a été arrêté | `reponsesALArret` |
| montrer les annulations sur le PDF du dossier | **pas fait**, votre choix : le fichier pour son logiciel et l'Excel les portent ; le PDF a sa planche depuis le 22 décembre | `docs/lot-planche-annulations-sur-le-pdf.md` |

## Ce qui change pour vous

Rien à l'écran. Vous retirez un règlement comme avant. Ce qui change, c'est ce que reçoit votre comptable :

| Vous retirez | Le dossier arrêté | Le dossier suivant, au jour du retrait |
|---|---|---|
| **des espèces** | ne bouge pas | la caisse les rend, le client les redoit ; ce que la caisse n'a plus pour les rendre est un apport |
| **un chèque, une carte, un virement notés** | ne bouge pas | le compte du moyen les rend (5112, 5115, 512), le client les redoit |
| **un règlement que sa ligne de banque arrêtée apportait** | ne bouge pas | l'argent arrivé attend au 471 ; le client redoit |
| **puis vous redonnez cette ligne à la bonne facture** | ne bouge pas | l'argent sort du 471 pour le bon client |

Aux encaissements, la TVA que le règlement rendait due repasse en attente ; aux débits ou en franchise, rien ne bouge.

## Ce que la correction a supprimé

- le premier mécanisme du 15 décembre (retiré de la branche le 20, commit 42ab46e14) : une correction par virement seulement, à côté de la règle de `main` ;
- le refus du « oui » qui se décidait sur « la ligne se retouche-t-elle ? » : il se décide désormais sur « l'argent attend-il au 471 ? » ;
- deux copies du calcul « facture et avoirs, pour la TVA » dans `paiements-facture.ts` (`pourLaTva`) ;
- deux copies de « la ligne attend-elle ? » dans `src/server` (`ligneDuReglement`, dans `src/lib`) ;
- la lecture « ce règlement est-il rangé ? » écrite dans `refusDuReglementRangeSurLaLigne` seulement (`reglementRange`, lue aussi par « Annuler »).

## Ce qui a été fait autrement, ou refusé, et pourquoi

| Décision | Pourquoi |
|---|---|
| un règlement relié à une ligne arrêtée **après** son arrêt entre par le 471, pas par la banque | l'arrêté a déjà écrit l'argent de la ligne ; par la banque, il compterait deux fois. Votre comptable le reclasse en voyant la ligne « corrigée » |
| « Annuler » un « oui » qui a relié une ligne arrêtée à un règlement noté depuis : **permis** jusqu'à l'arrêt suivant | l'arrêté ne porte pas ce lien ; une fois le dossier suivant arrêté, il le porte, et le refus revient |
| « Annuler » un lien qu'un dossier arrêté porte : **refusé** | la croix de Ma TVA reste le chemin, et son annulation met l'argent en attente |
| « non » sur une ligne revenue à sa question : **permis** | l'argent reste au 471, que votre comptable solde ; « Annuler » rouvre la question |
| un retrait d'avant ce lot, remis : son virement resté « confirmé » lui est relié, le plus ancien du même montant s'il y en a plusieurs | ils se valent pour la facture, et chaque remise en relie un : aucun ne paie deux fois |
| retiré après l'arrêt avant ce lot, sans annulation, puis remis : il garde sa première saisie | l'arrêté le porte encore ; le faire rentrer le compterait deux fois |

## La demande

> « Oui, on suit ta recommandation et j'ai pas compris la construction ratée du 4 décembre. Qu'est-ce que c'est? » (sa réponse du 15 décembre 2026 à la question de `docs/lot-dossier-arrete-fige.md`, ligne 45 : « Un règlement retiré après l'arrêt du dossier qui l'a rangé [...] Deux voies : une écriture d'annulation au dossier suivant, datée du jour du retrait ; ou un refus qui dit pourquoi. Ma recommandation : l'annulation. Le refus vous empêcherait de corriger un « oui » donné à la mauvaise facture »)

> « Je veux qu'une batterie je veux pas qu'à la fin elle me dise qu'il reste encore qlqc à corriger ou un lot à coder et à jouer » (21 décembre 2026), puis, à la question de porter ici les lots de la comptable et de refaire celui-ci : « Les intégrer (Recommandé) ».

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de code du lot | `git diff --name-only 391f379ce -- src drizzle scripts` | 22 |
| suites qui importent ce que le lot touche | `grep -lE "repositories/(paiements-facture\|banque\|dossiers-comptables\|pour-mon-comptable\|export-entreprise\|ventes-du-dossier\|ecritures-correctives)\"\|server/dossier-comptable\"\|lib/(fec-import\|dossier-du-comptable\|ecritures-correctives)\"" scripts/*.ts` | 58, dont 51 suites base (toutes jouées) |
| portes qui posent un « oui » | `git grep -n 'etat: "confirme"' -- src/server` | 4 |
| portes qui retirent un règlement | `git grep -n "retirerPaiementDans(\|retirerPaiement(" -- src` | 7 appels |
| portes qui remettent un règlement | `git grep -n "remettrePaiement(" -- src` | 1 |
| lecteurs de la règle pure | `git grep -ln "entreeDuReglement\|ligneDuReglement\|rentreAuDossierEnCours\|annulationDuReglement\|ligneEnAttente" -- src` | 5 |
| lecteurs de la table neuve | `git grep -ln "ecrituresCorrectives\|ecritures_correctives" -- src` | 3 |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "<les 21>"` (liste dans « La mesure ») | 21 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| migration 0252 : `ecritures_correctives`, `reglements_retires.virement_id`, le déclencheur qui rend toujours son virement | `git grep -n "reglement_parti_rend_son_virement" -- drizzle` : 0238 et 0252, la seconde remplace la fonction | `git grep -ln "ecrituresCorrectives\|ecritures_correctives" -- src` : 3 | `test-migration-0238-base-habitee`, `test-numeros-migrations`, `test-export-entreprise`, `test-dossiers-comptables-db` |
| `retirerPaiementDans` écrit l'annulation | `git grep -n "delete(paiementsFacture)" -- src` : 1, une seule porte | `git grep -n "retirerPaiementDans(\|retirerPaiement(" -- src` : 7 | `test-paiements-facture-db`, `test-acomptes-notes-db`, `test-facture-acquittee-db`, `test-dossiers-comptables-db` ; navigateur : `tva-au-paiement` (la croix après l'arrêt), `retrait-differe`, `retrait-ne-revient-pas`, `retirer-sans-casser-le-lien` |
| `remettrePaiement` : `rentreAuDossierEnCours`, `virementQuiApportait` | `git grep -n "isNull(virementsRecus.paiementId)" -- src/server` : le seul relien par facture et montant | `git grep -n "remettrePaiement(" -- src` : 1 action | `test-dossiers-comptables-db` (trois essais), `test-paiements-facture-db` ; navigateur : `tva-au-paiement` (« Remettre ») |
| `refusDuOuiApresLArret` sur les portes du « oui » | `git grep -n 'etat: "confirme"' -- src/server` : 4, chacune lue | `git grep -n "confirmerVirementAction\|confirmerLaLigneRecue\|relierLaRemise\|confirmerAcompte" -- src/app` | `test-banque-db`, `test-acompte-par-la-banque-db`, `test-mouvements-bancaires-db` ; navigateur : `tva-virement-de-la-banque`, `rapprochement-client`, `acompte-coche` |
| `defaireReponse` : `lienPorteParUnArrete` | `git grep -n "rattache" -- src/server/repositories/banque.ts` | `git grep -n "defaireVirementAction" -- src` : l'accueil (`ReponseVirement.tsx`) | `test-dossiers-comptables-db` (le lien défait, puis refusé après l'arrêt suivant) ; navigateur : `tva-virement-de-la-banque` |
| le dossier composé : `entreeDuReglement`, `ligneDuReglement`, les corrections au FEC | `git grep -n "cleDuMoyen(" -- src` : les deux constructeurs | `git grep -ln "composerLeDossier\|lireLeDossier" -- src` | `test-dossier-trois-fichiers`, `test-fec-au-hasard`, `test-dossier-sans-banque-db`, `test-dossier-deux-mois-db` ; navigateur : `dossiers-comptables`, `pour-mon-comptable`, `fin-d-exercice` |
| la relecture d'un arrêté : `reponsesALArret` | `git grep -n "parCle.get" -- src/server` : 1 | `git grep -n "completer(" -- src/server/repositories/pour-mon-comptable.ts` | `test-pour-mon-comptable-db`, `test-acces-comptables-db`, `test-verification-comptable-db` ; navigateur : `acces-comptable`, `verification-comptable`, `retour-comptable` |
| `pourLaTva` remplace trois copies | `grep -n "avoirs:" src/server/repositories/paiements-facture.ts` | `git grep -n "pourLaTva(" -- src` : 3 | `test-paiements-facture-db`, `test-avoirs-db`, `test-tva-par-taux-db` ; navigateur : `tva-au-paiement`, `avoir-et-non-payee` |

## La revue indépendante

Faite par le skill `revue-des-oublis` sur le commit a595a8d0b, sans la conversation. Quatorze trouvailles ; chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce que la demande voulait : `sed -n 45p docs/lot-dossier-arrete-fige.md`, `src/server/repositories/banque.ts` (`defaireReponse`) | 1. « Annuler » un « oui » relié sur une ligne arrêtée est refusé, alors que la recommandation promettait de corriger un « oui » donné à la mauvaise facture | **écarté pour le lien que l'arrêté porte** : la croix de Ma TVA le retire et son annulation met l'argent en attente, puis la ligne reçoit sa bonne réponse (essai « un virement donné à la mauvaise facture » de `test-dossiers-comptables-db.ts`). **Corrigé pour un lien posé depuis** (trouvé en relisant ce point) : « Annuler » était refusé juste après le « oui », `lienPorteParUnArrete` |
| les écrans atteints : `sed -n 236,260p src/server/repositories/pour-mon-comptable.ts` | 2. relu après un retrait, un dossier arrêté montrait sa ligne « à justifier » | **corrigé, essai rouge d'abord** : `reponsesALArret` lit la facture de la première annulation du virement |
| le même défaut dans les données d'avant : `sed -n 55,62p drizzle/0140_banque_reliee.sql`, `drizzle/0238_acomptes_notes_au_chantier.sql` | 3. « Remettre » un retrait d'avant 0252 ne reliait pas son virement resté « confirmé » : la banque comptait deux fois | **corrigé, essai rouge d'abord** : `virementQuiApportait` ; le cas de plusieurs virements du même montant aussi (trouvé en relisant), essai rouge d'abord |
| le critère demandé : `sed -n 60p HANDOVER.md`, `src/server/repositories/banque.ts` (`refusDuOuiApresLArret`) | 4. un « oui » sur une ligne arrêtée puis rejetée entrait par la banque, que l'arrêté avait déjà écrite | **corrigé, essai rouge d'abord** : relié après l'arrêt, il entre par le 471 (`relieeApresLArret`, `src/lib/ecritures-correctives.ts`) |
| les portes : `sed -n 462,471p src/server/repositories/banque.ts` (`ecarterVirement`) | 5. un « non » passe sur une ligne revenue à sa question, l'argent restant au 471 | **écarté** : le 471 est le compte d'attente qu'elle solde, et « Annuler » rouvre la question (`defaireReponse`, branche « non ») ; éprouvé par l'essai « un « non » sur une ligne revenue » |
| les appelants : `git show a595a8d0b -- scripts/ \| grep -c 'confirmerAcompte\|basculerAcquittee\|ecarterVirement'` | 6. ni `basculerAcquittee`, ni `ecarterVirement`, ni `confirmerAcompte` joués après un arrêt | **corrigé** pour les deux premiers (deux essais dans `test-dossiers-comptables-db.ts`) ; `confirmerAcompte` passe par le même `refusDuOuiApresLArret` (`git grep -n "refusDuOuiApresLArret(tx" -- src/server`), joué sans arrêt par `test-acompte-par-la-banque-db` |
| la mémoire : `node scripts/verifier-memoire.mjs` | 7. ce document manquait, cité par `CHANGELOG.md` et `TODO.md` | **corrigé** : ce document, `docs/lot-reglement-retire-apres-l-arret.md` ; `node scripts/verifier-memoire.mjs` relu après lui |
| la mémoire : `sed -n 60p HANDOVER.md` | 8. `HANDOVER.md` disait encore « reste à le refaire » | **corrigé** : la ligne dit le lot refait et où (`HANDOVER.md`, tableau des lots de la comptable) |
| les renvois : `sed -n 40560p ARCHITECTURE.md` | 9. le renvoi d'`estFigee` visait l'ancien fichier | **corrigé** : `dossiers-comptables.ts`, `git grep -n "export async function estFigee"` |
| les doublons : `git grep -n "ligneEnAttente(" -- src/server` | 10. « la ligne attend-elle ? » écrite deux fois dans `src/server` | **corrigé** : `ligneDuReglement` dans `src/lib/ecritures-correctives.ts`, lue par `dossier-comptable.ts` et `paiements-facture.ts` |
| les doublons et rustines : `grep -n "const pourTva: FacturePourTva" src/server/repositories/paiements-facture.ts` | 11. troisième copie de « facture et avoirs », et deux `?? "0.00"` qui masquaient une absence | **corrigé** : `pourLaTva` (3 appels) ; l'absence du règlement lève, seule une facture ramenée à zéro par un avoir rend « 0.00 » (`tvaDueDuReglement`) |
| une liste sans sa commande : `git grep -n 'etat: "confirme"' -- src/server` | 12. le commentaire disait quatre portes sans la commande, et en oubliait une (« Remettre ») | **corrigé** : le commentaire de `refusDuOuiApresLArret` porte la commande et nomme les quatre |
| les écrans : `git show --stat a595a8d0b \| grep -c e2e` | 13. aucune suite navigateur ne partait de sa porte | **corrigé** : `test-tva-au-paiement-e2e.ts`, « LA CROIX APRÈS L'ARRÊT », la croix touchée sous un dossier arrêté ; les 21 suites des écrans touchés jouées |
| une limite non inscrite : `git grep -n "ne liste pas les annulations" -- TODO.md` | 14. le PDF du dossier ne montre pas les annulations, et ce n'était écrit nulle part comme son choix | **écarté, son choix** : un changement visible se dessine d'abord ; inscrit dans `TODO.md` |
| ce qu'elle n'a pas pu vérifier | la TVA de Ma TVA et celle du FEC ; la TVA recalculée au retrait ; l'heure de la règle sur sa machine ; les virements « confirmé » sans règlement de sa base ; les espèces ; « C'est cette facture » sur une ligne arrêtée | lu : Ma TVA baisse le mois d'origine et le montre barré, son choix du 26 septembre (`paiements-facture.ts`, `reglementsRetiresDeLaPeriode`) ; le FEC est le grand livre, daté du retrait. « C'est cette facture » : une ligne déjà justifiée est refusée avant l'insertion (`banque.ts`, `virementDeLaLigne`). La TVA au retrait suit la règle de Ma TVA et du FEC, avec sa réserve connue (`src/lib/exigibilite-tva.ts`, `partsDesReglements`) : un avoir d'un autre taux entre l'arrêt et le retrait, **pas vérifié**, inscrit dans `TODO.md`. Sa base et l'heure servie : **pas vérifiable ICI**, ce sont sa machine et sa fiche |

## Les essais

| Suite | Ce qu'elle tient | Résultat |
|---|---|---|
| `test-dossiers-comptables-db.ts` | de bout en bout, sous le rôle de l'application : chaque moyen retiré après l'arrêt, la remise arrêtée reprise, le virement redonné à la bonne facture, la relecture d'un arrêté, la ligne rejetée, les retraits d'avant 0252 (un, puis deux du même montant), « acquittée » décochée, le « non », le lien défait puis refusé après l'arrêt suivant | 39 sur 39 |
| `test-ecritures-correctives.ts` | sans base : chaque règle, dont `ligneDuReglement` et `rentreAuDossierEnCours` | 20 sur 20 |
| mutations | chaque garde neuve retirée fait rougir l'essai qu'elle protège : M4, M7 à M12 | 7 sur 7 |
| suites voisines | les 51 suites base, les migrations habitées, les gardes du dépôt | 61 sur 61 |

## La batterie unique

Jouée le 21 décembre au soir sur tout le lot réuni (dossier sans banque, lots de la comptable, ce règlement retiré, scan, dictée, `main` du soir) : 756 suites base sur 759, 265 suites navigateur sur 266. Les quatre rouges, chacun lu dans le code puis corrigé avant de la rejouer :

| rouge | la cause | la correction | vérifié |
|---|---|---|---|
| `test-boutons-arrondis.ts` | « Vérifier ligne à ligne », chez sa comptable, à coins carrés (`rounded-[18px]`), du lot de la comptable du 15 décembre ; « Tout le dossier, rangé », juste au-dessus, de même forme, que le contrôle ne voit pas (il passe par `BoutonTelechargerDocument`) | les deux en capsule (`src/app/comptable/clients/[acces]/page.tsx`) ; les tuiles PDF, FEC et Excel restent des tuiles | vert ; l'écran regardé : deux capsules sous les tuiles |
| `test-jour-d-une-piece-recue-db.ts` | l'heure de Paris relue par `Number` sur « 01 h » : NaN, donc toujours Kiritimati, au même jour que Paris chaque matin ; la suite refusait alors de conclure. Défaut de ce lot | le fuseau d'un autre jour choisi par `jourIso`, sans heure | rouge à 1 h, vert à 2 h 21 ; le choix tient sur 35 040 instants de 2026 |
| `test-outil-requis.ts` | la suite des clés (session 4) déclare `bash`, qu'elle lance par `_cles-de-l-espace.ts` ; le contrôle ne lisait que la suite | le contrôle lit aussi les aides `./_…` que la suite importe | vert ; une fausse déclaration de `gh` le rend rouge, nommée |
| `test-apprentie-ecole-e2e.ts` | venu de `main` : le jour d'école partagé tombe en janvier fin décembre ; la suite le cherchait dans toute la page, le trouvait dans le mois d'après hors de l'écran, ne tournait pas la page, et le clic partait dans le cadre. La parade existait (`MOIS_A_L_ECRAN`, `_calendrier-e2e.ts`) | la case cherchée dans le mois à l'écran | vert ; les quatre autres suites qui visent `[data-jour]` sans portée relues : un jour du mois affiché, ou le calendrier du client, qui n'a qu'un mois |

## La mesure

- trouvé par la revue : 14 (11 corrigés, 3 écartés avec leur raison ; 2 défauts de plus trouvés en les relisant, corrigés)
- trouvé par le patron après livraison : 0

Les suites navigateur jouées : `tva-au-paiement`, `acces-comptable`, `tva-virement-de-la-banque`, `retrait-differe`, `retrait-ne-revient-pas`, `retirer-sans-casser-le-lien`, `rapprochement-client`, `acompte-coche`, `acomptes-notes`, `dossiers-comptables`, `pour-mon-comptable`, `verification-comptable`, `attestation-comptable`, `retour-comptable`, `sans-banque-la-suite`, `fin-d-exercice`, `photo-du-check-up`, `numeros-du-comptable`, `plafond-des-especes`, `avoir-et-non-payee`, `saisie-ne-retire-pas-la-ligne`.

## Ce qui reste ouvert, et qui le tranche

| | Qui |
|---|---|
| le PDF du dossier montre-t-il les annulations ? la planche est faite (22 décembre 2026) : `appli/soignee/annulations-sur-le-pdf.html`, `docs/lot-planche-annulations-sur-le-pdf.md` | **vous** : A, B ou C |
| la réserve connue de la TVA aux encaissements (un avoir d'un autre taux émis après un acompte déplace ses parts par taux) touche aussi la TVA d'une annulation | Cause, avec cette réserve (`TODO.md`) |
| un retrait d'avant ce lot, fait avant l'arrêt puis remis : il entre par le 471, que votre comptable reclasse | rien à faire : elle le voit |
