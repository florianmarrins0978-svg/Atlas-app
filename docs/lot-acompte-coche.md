# L'acompte du devis arrive décoché sur la facture, se coche d'un doigt, et la banque le coche

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

> **Remplacé en partie le 20 décembre 2026** (`docs/lot-acomptes-notes.md`) : le « oui » de la banque avant la facture n'attend plus sur le virement (`acompte_devis_id`, `porterLesAcomptesRecus`, retirés de la migration 0237 qui n'était jamais passée) ; il note l'acompte sur son chantier. Ce document dit ce qui avait été fait le 19 décembre.

*19 décembre 2026. Branche `lot/acompte-decoche`, partie de `origin/main` `796d98c5b`. Niveau 3 : **pas sur `main`**, il attend ton « oui » à la batterie.*

## Le verdict

| Ce que tu as demandé | Verdict | Ce qui le fonde |
|---|---|---|
| l'acompte décoché par défaut | **fait** : chaque acompte du devis arrive décoché, sous son nom et son moment (« à la signature »), et ne retire rien au net | `acomptesACocher`, `src/lib/acomptes-facture.ts` ; `ReglementsRecus.tsx` |
| facilement recochable | **fait**, la feuille A de ta planche : le rond ouvre quatre tuiles (chèque, virement, espèces, carte), la tuile coche ; le rond plein décoche. Un refus reste dans la feuille, avec ses mots | `ReglementsRecus.tsx`, `cocherAcompteDans` (`paiements-facture.ts`) |
| « Règlement reçu » proposait l'acompte comme reçu (ta capture) | **corrigé** : il propose ce qui reste, les acomptes décochés mis à part | `montantDuReglementRecu` |
| un virement reçu que l'appli capte, accepté, et l'acompte se remet seul | **fait**, pour chaque acompte d'un devis parti : la carte de l'accueil demande « C'est l'acompte 30 % du devis n° … ? » ; « Oui » le coche, avant que la facture existe comme après | `acomptesAttendus`, `confirmerAcompte`, `porterLesAcomptesRecus` (`banque.ts`) ; `proposerPourLeVirement` (`rapprochement-bancaire.ts`) |
| s'il a été payé autrement | **à moitié** : coché à la main sur la facture, oui ; un chèque reçu à la signature ne peut se noter qu'une fois la facture née (« Fin de chantier »). Le noter dès le devis demande une colonne neuve : à toi de dire | point 2 de « Ce qui reste ouvert » |
| pas de batterie | **tenu** : aucune batterie jouée. Le lot reste donc sur sa branche : le niveau 3 l'exige avant `main` | `npm run niveau` |
| pas de doublon, pas de rustine | **tenu** : un seul chemin pour cocher, un seul pour retirer un règlement, une seule règle du reste à payer ; gardes vertes | « Les inventaires », « Les tests » |
| vérifier chaque étape, rien de cassé ailleurs | **fait** : 52 suites base, 28 suites navigateur des écrans touchés, gardes, compilation ; chaque correction vue rouge avant d'être verte | « Ce que chaque modification peut casser ailleurs » |

## La demande

> Ensuite il faudrais que l'acompte soit décocher par défaut ! mais facilement recochable, si il a été payer ou si un virement a été reçu que lappli capte que c'est sur ce devis une fois que l'utilisateur la accepter il ce remet automatiquement

> Fait qlqc de plus jolie pour choisir le mode de règlement

> Très bien code ça pas de batterie, pas de doublon, pas de rustine vérifie chaque étape que rien n ai cassé ailleurs

Tu as approuvé la planche sans choisir entre A (la feuille du bas) et B (la rangée sous la ligne). J'ai pris **A** : elle réutilise la feuille de toutes les autres (`BottomSheet`), B en aurait demandé une nouvelle. Le moyen se demande à chaque coche, sans virement d'office.

## Ce que la correction a supprimé

| Supprimé | Pourquoi |
|---|---|
| l'acompte posé comme reçu par « Règlement reçu » (`ReglementsRecus.tsx` sur `main`) | la cause de ta capture |
| le nom de l'acompte déduit de la place du règlement dans la liste (`nomAcompte(reglements, i, …)`) | retirer le premier renommait le second ; le rang est désormais écrit (`paiements_facture.acompte_rang`) |
| `montantAcompteDuDevis` et une seconde lecture du devis pour le PDF | une seule lecture : `lirePromesseDuDevis` |
| le `delete` propre à `retirerReglementRecu`, et celui de « Facture acquittée » éteinte | un seul retrait, `retirerPaiementDans`, qui rend le virement à sa question |
| la remise à zéro du virement écrite dans `defaireReponse` | une seule écriture : `virementRedevientQuestion` |
| le champ `factureId` des choix d'une question (`ChoixDeFacture`) | un choix est une facture ou un acompte : `ChoixDuVirement`, `id` |
| la façon propre à « Ma banque » de composer ce qu'un virement peut payer | `ciblesARapprocher`, la même que l'accueil |
| deux calculs recopiés : « l'acompte tient-il dans le reste » et « le règlement attend-il sa ligne de banque » | `depasseLeReste` (la règle du refus), et `sansRemise` lu en base |
| le verrou que j'avais posé sur « Fin de chantier » | inutile : la facture qui naît prend déjà la ligne du chantier par sa clé étrangère ; le test le prouve sans lui |

## Ce qui a été fait autrement, ou refusé, et pourquoi

- **La banque choisit l'acompte devant le virement.** Les acomptes d'un devis portent tous son numéro. Parmi eux, celui dont le virement a le montant, sinon le premier dans l'ordre du devis (`unAcompteParDevis`). Ma première version ne regardait que le premier : le virement du deuxième, quand le premier était payé par chèque, était refusé. La revue l'a trouvé.
- **La facture passe avant l'acompte** : ce que la banque reconnaissait avant ce lot, elle le reconnaît toujours.
- **Un virement plus grand que l'acompte n'en note que l'acompte** ; le surplus reste à régler avec le client, et la carte le dit (la règle des factures, `montantANoter`).
- **Un acompte coché à la main attend encore sa ligne de banque** : le virement s'y relie s'il a le même montant, sans noter un second règlement. Un montant différent est refusé avec ses mots.
- **Un règlement retiré d'un brouillon part sans trace**, et son virement redevient une question. Sur une facture partie, rien ne change : le retrait garde sa trace.
- **Pour le comptable**, un acompte reçu avant sa facture reste « à justifier » jusqu'à la naissance de la facture, ce qui est vrai : sa pièce est cette facture. Les gestes y répondaient « paie déjà une facture », ce qui était faux ; ils disent maintenant « Ce virement est l'acompte d'un devis : sa facture le justifiera. »
- **Les rangs déjà là** : la migration remplit `acompte_rang` des règlements existants par l'ordre ancien, celui que le papier imprimait.
- **L'empreinte de l'exemplaire acquitté** compte maintenant le rang. Conséquence : les liens acquittés déjà préparés se refont une fois, à leur prochaine demande, avec le même contenu.
- **Pas touché, hors de ta demande** : la règle « le devis qui fait foi » est recopiée dans cinq fichiers hors de `devis.ts` ; noté dans `TODO.md`.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 41 (le code, les tests, la migration, ce document, sa page et la mémoire du dépôt) |
| écrans atteints | `npm run niveau` | 87 ; niveau 3, « l'argent » |
| suites base jouées | `grep -lE "terminerChantier\|lireDevisQuiFaitFoi\|devisQuiFaitFoi\|questionsEnAttente\|confirmerVirement\|defaireReponse\|retirerReglementRecu\|retirerPaiement\|cocherAcompte\|reglementsRecus\|virementsRecus\|virements_recus\|acomptes_devis\|effacerClient\|effacerLeResteDesComptesFermes\|basculerAcquittee\|ligneRecue\|ligneDeposable\|poserMotif\|poserFactureHorsAtlas\|relierLaRemise\|empreinteDesReglements\|jetonAcquitteVivant\|preparerAcquitte\|confirmerEntree\|deposerPiece" scripts/test-*-db.ts`, plus `grep -liE "acquitt\|empreinte_reglements\|ligneRecue\|confirmerEntreeAction\|pour-mon-comptable\|termines/comptable" scripts/test-*-db.ts` | 49 + 3 = 52 |
| suites navigateur jouées | `grep -lE "carte-virement\|oui-virement\|non-virement\|virement-repondu\|reglages/banque\|termines/tva\|reglements-recus\|rond-acompte\|poser-reglement\|reglement-recu\|net-a-payer\|virements_recus" scripts/test-*-e2e.ts` (19) + `test-corriger-la-facture-e2e` + `grep -lE "termines/comptable\|confirmerEntree\|deposer-piece\|motif-virement\|pour-mon-comptable" scripts/test-*-e2e.ts` (8) | 28 |
| suites navigateur oubliées par l'inventaire ci-dessus | `git grep -ln "/facture\`\|/facture\"\|/facture/travaux-supplementaires\|terminerChantier\|creerFactureSansDevis" -- 'scripts/test-*-e2e.ts'` : 21 suites ouvrent la facture, dont 11 hors des 28 ; trouvé par l'inventaire du lot suivant, jouées avec lui (`docs/lot-solde-en-tuiles.md`) | 11 |
| chemins qui suppriment un règlement | `git grep -n "delete(paiementsFacture)" -- src` | 1 (2 avant la revue) |
| lecteurs de `virements_recus` | `git grep -ln "virementsRecus" -- src` | 5 |
| copies de la règle « le devis qui fait foi » hors du lot | `git grep -n "selectDistinctOn(\[devis.chantierId\]\|desc(devis.numeroVersion)" -- src` | 16 lignes, dont 5 copies laissées (`TODO.md`) |
| migrations au-dessus de 0236, sur `main` et les branches | `git ls-tree --name-only <branche> drizzle/` sur les 12 branches les plus récentes | 0 : 0237 est libre |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le nom de l'acompte vient de son rang (`acompte_rang`, migration 0237) | `git grep -n "nomAcompte(" -- src` : 6, tous au rang | `facture-pdf.ts`, `ReglementsRecus.tsx`, `FactureClient.tsx` | `test-facture-pdf`, `test-papier-devis-facture`, `test-papier-facture-db`, `test-acompte-coche-db` (12 cas), `test-migration-0237-base-habitee` (13 cas) : verts |
| les acomptes décochés et la feuille du moyen | `git grep -n "acomptesACocher(" -- src` : 3 | `git grep -ln "<ReglementsRecus" -- src` : la facture, « Modifier la facture » | `test-acompte-coche-e2e` (7 cas), `test-papier-facture-e2e`, `test-facture-e2e`, `test-corriger-la-facture-e2e` |
| « Règlement reçu » sans l'acompte | `git grep -n "montantDuReglementRecu(" -- src` : 2 | `ReglementsRecus.tsx` | `test-acompte-coche-e2e`, `test-papier-devis-facture` |
| un seul chemin pour cocher (`cocherAcompteDans`) | `git grep -n "cocherAcompteDans(" -- src` : 4 | `git grep -n "cocherAcompteDans(" -- src` : le rond, le « oui » de la banque, la facture qui naît | `test-acompte-coche-db`, `test-acompte-par-la-banque-db` (17 cas) |
| un seul retrait (`retirerPaiementDans`), sans trace sur un brouillon | `git grep -n "delete(paiementsFacture)" -- src` : 1 | `git grep -n "retirerPaiementDans(" -- src` : 5 (le rond, Ma TVA, « Annuler », « Facture acquittée » éteinte) | `test-paiements-facture-db` (21), `test-facture-acquittee-db`, `test-acompte-par-la-banque-db`, `test-tva-au-paiement-e2e` |
| le virement redevient une question | `git grep -n "etat: \"nouveau\"" -- src` : 5, l'écriture complète vit dans `virementRedevientQuestion` | `git grep -n "virementRedevientQuestion(" -- src` : 4 | `test-banque-db` (14), `test-acompte-par-la-banque-db` |
| la banque reconnaît les acomptes (`proposerPourLeVirement`, `unAcompteParDevis`) | `git grep -n "proposerFacture(\|proposerPourLeVirement(" -- src` : 5 | `questionsDesVirements`, `confirmerVirementAction`, Ma banque, Ma TVA | `test-virement-en-mots` (17), `test-rapprochement-bancaire` (17), `test-tva-virement-de-la-banque-e2e`, `test-acompte-coche-e2e` |
| le type des choix (`ChoixDuVirement`) | `git grep -n "ChoixDeFacture\|choix\[0\]?*\.factureId" -- src scripts` : 0 | `git grep -n "<ReponseVirement" -- src` : 5 | `test-mode-emploi` (39), `test-banque-db`, les suites navigateur de la banque |
| « le devis qui fait foi » en une requête (`lireLesDevisQuiFontFoi`) | 5 copies laissées hors du lot (`TODO.md`) | `git grep -n "lireDevisQuiFaitFoi(\|lireLesDevisQuiFontFoi(" -- src` : 7 | `test-facture-suit-le-devis` (9), `test-facture-reprend-le-devis-db`, `test-planning-vers-facture-e2e` |
| ce que la banque attend (`acomptesAttendus`, `ciblesARapprocher`) | `git grep -n "acomptesAttendus(\|ciblesARapprocher(" -- src` : 6 | `git grep -n "ciblesARapprocher(" -- src` : l'accueil, Ma banque, Ma TVA, l'action du « oui » | `test-acompte-par-la-banque-db`, `test-banque-db`, `test-fermeture-compte-db` (28) |
| le « oui » d'un acompte (`confirmerAcompte`), le chantier verrouillé | `git grep -n "confirmerAcompte(" -- src` : 2 | `reponses-virements.ts` | `test-acompte-par-la-banque-db` : le rendez-vous des deux verrous, vu rouge sans le sien |
| la facture qui naît coche les acomptes reçus | `git grep -n "porterLesAcomptesRecus(" -- src` : 2, sa définition et son seul appel | `git grep -n "terminerChantier(" -- src` : 4, « Fin de chantier » et le planning | `test-acompte-par-la-banque-db`, `test-planning-vers-facture-e2e`, `test-facture-suit-le-devis` |
| la contrainte relâchée, l'index unique, le déclencheur (0237) | `grep -rn "virements_recus_oui_a_une_facture" drizzle/` : 0140 et 0237 seulement | `git grep -ln "virementsRecus" -- src` : 5 lecteurs, et l'effacement d'un compte, d'un client | `test-fermeture-compte-db` (rouge sans le déclencheur : « violates check constraint »), `test-migration-0237-base-habitee`, `npm run db:migrate` : 0 appliquée, 244 à jour |
| les refus du comptable (`refusDuVirementConfirme`) | `git grep -n "paie déjà une facture" -- src` : 1, dans la règle | `git grep -n "refusDuVirementConfirme(\|ligneRecue(\|ligneDeposable(" -- src` : 7 | `test-pour-mon-comptable-db` (26), `test-pour-mon-comptable` (62), les 8 suites navigateur du comptable |
| l'empreinte de l'exemplaire acquitté | `git grep -n "empreinteDesReglements(" -- src` : 4 | `envois-factures.ts`, `FactureClient.tsx` | `test-papier-devis-facture`, `test-facture-acquittee-db` |
| la fiche d'aide du retrait | `git grep -n "Seulement là où l'on remplit" -- src` : 0 | `git grep -n "facture-reglement-retirer" -- src scripts` : le mode d'emploi | `test-mode-emploi` (39) |

Et partout : `npx tsc --noEmit` à 0 ; ESLint à 0 sur les fichiers du lot ; `test-pas-de-doublon` (« Aucun doublon neuf »), `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-chartes-lisibles` (17), `test-aucune-fleche`, `test-chiffre-dans-la-case` (6), `test-nom-cause`, `test-une-seule-recherche`, `test-todo-sans-titre-menteur`, `garde-tirets`, `garde-doublons` : verts.

## Les tests

Chaque correction a été vue rouge avant d'être verte, en retirant ce qui la tient :

| Ce qu'on retire | Ce qui rougit |
|---|---|
| la facture lue avant l'acompte | `test-virement-en-mots` : 1 |
| le choix de l'acompte par son montant | `test-virement-en-mots` : 1 ; `test-acompte-par-la-banque-db` : 3 |
| la facture qui coche en naissant | `test-acompte-par-la-banque-db` : 1 |
| le virement rendu à sa question au retrait | `test-acompte-par-la-banque-db` : 3 |
| la facture relue par le « oui » | `test-acompte-par-la-banque-db` : 6 |
| le chantier verrouillé par le « oui » | `test-acompte-par-la-banque-db` : 1 |
| le déclencheur de 0237 | `test-acompte-par-la-banque-db` : 1 ; `test-fermeture-compte-db` : l'effacement refusé |
| le refus juste du comptable | `test-acompte-par-la-banque-db` : 1 |
| « Facture acquittée » éteinte par le retrait unique | `test-acompte-par-la-banque-db` : 1, avant la correction |
| le rang dans l'empreinte | `test-papier-devis-facture` : 1, avant la correction |
| le verrou de « Fin de chantier » | **rien** : la clé étrangère suffit, le verrou est parti |

Deux suites navigateur étaient rouges au premier passage, par leur propre faute : l'une attendait un repère déjà présent sur la page d'avant, l'autre cherchait la carte par sa question, qui disparaît après « Oui ». Elles visent maintenant un repère propre à la feuille et la ligne de la banque.

Les 28 suites navigateur : **28/28** (`npm run test:e2e -- --seulement …`, code 0). Les deux rougies au premier passage, rejouées deux fois de plus : 2/2, puis `test-acompte-coche-e2e` seule, 1/1 (7 cas).

La capture du refus, regardée, montrait la tuile « Virement » encore verte, son dessin déjà ocre : prise au milieu du retour de 200 ms. Le dessin suit maintenant la tuile (`transition-colors`), la capture se prend animations figées, et le cas vérifie que la tuile refusée redevient vide (`aria-pressed`). Sans `setMoyenTouche(null)` après le refus : `test-acompte-coche-e2e` rouge (« la tuile refusée reste pleine »).

## La revue indépendante

Jouée une fois, sur le lot entier (`.claude/skills/revue-des-oublis`), avant ce document. Onze trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ta demande contre le diff (`git diff 796d98c5b --stat -- 'src/app/chantiers/[id]/devis-complet'`) | « s'il a été payé » tenu à moitié : un chèque à la signature ne se note qu'à la naissance de la facture | vrai, lu dans `paiements-facture.ts` (`cocherAcompteDans` exige `factureEnBrouillon`) : **écarté du lot**, c'est une colonne neuve sur le devis que ma planche mettait déjà « après ton choix » ; c'est la question 2 de « Ce qui reste ouvert » |
| `sed -n 240,268p src/lib/acomptes-facture.ts` | la banque n'attendait que le premier acompte : le virement du deuxième était refusé | vrai, lu dans `acomptes-facture.ts` (`.sort(…)[0]`) : **corrigé**, tous les acomptes attendus, le choix devant le virement (`unAcompteParDevis`) ; trois cas neufs, rouges sans lui |
| `git grep -n 'factureConfirmee' -- src` | chez le comptable, l'acompte reçu avant sa facture est « à justifier » et chaque geste répond « paie déjà une facture » | vrai, lu dans `pour-mon-comptable.ts` (`factureConfirmee` ne regardait que `etat`) : **corrigé**, une seule règle des mots (`refusDuVirementConfirme`) pour les cinq refus ; la ligne reste à justifier, ce qui est vrai |
| `git grep -n 'delete(paiementsFacture)' -- src` | « Facture acquittée » éteinte effaçait le solde à part, son virement restait confirmé sur rien | vrai, lu dans `paiements-facture.ts` (`basculerAcquittee`, le `delete` direct) : **corrigé**, il passe par `retirerPaiementDans` ; test rouge puis vert |
| `sed -n 185,200p src/lib/acomptes-facture.ts` et `sansRemise` (`banque.ts`) | deux calculs recopiés | vrai, lus aux deux endroits : **corrigés**, `depasseLeReste` sert au refus et au rond ; « attend sa ligne » se lit en base par `sansRemise` |
| `sed -n 137,161p 'src/app/chantiers/[id]/facture/ReglementsRecus.tsx'` | la feuille se fermait sur un refus, contre son commentaire ; elle pouvait s'ouvrir sur le refus d'avant | vrai, lu dans `ReglementsRecus.tsx` (`setEnChoix(null)` sans condition) : **corrigé**, la feuille garde le refus, s'ouvre propre, et le refus ne s'écrit qu'une fois ; cas navigateur neuf |
| `git grep -n 'empreinteDesReglements' -- src` | le rang change le nom imprimé sans changer l'empreinte | vrai, lu dans `acomptes-facture.ts` (l'empreinte sans `acompteRang`) : **corrigé**, test rouge puis vert |
| `sed -n 502,556p src/server/repositories/banque.ts` | une facture née entre la carte et le « oui » laissait l'acompte confirmé sans être coché | vrai, lu dans `banque.ts` (`acompte.factureId` venu de l'écran) : **corrigé**, le « oui » verrouille le chantier et relit sa facture ; deux cas neufs, dont le rendez-vous des verrous |
| `git diff 796d98c5b --stat -- '*.md'` | `TODO.md`, `CHANGELOG.md`, trois passages d'`ARCHITECTURE.md` et un commentaire de `banque.ts` périmés | vrai, relus aux lignes citées : **corrigés**, et `ARCHITECTURE.md` §734 |
| `npm run niveau` | le niveau 3 exige la batterie, que tu as refusée | vrai, relu par `npm run niveau` (« Niveau requis : 3 », « Contrôles exigés : npm run verifier:avant-livraison ») : **dit ici et dans ma réponse** ; le lot reste sur sa branche |
| `grep -n 'acompteRang !== null && !emise' 'src/app/chantiers/[id]/facture/ReglementsRecus.tsx'` | la fiche d'aide disait le retrait possible seulement là où l'on remplit, alors que le rond plein décoche aussi sur la facture | vrai, lu dans `src/lib/fiches-mode-emploi/facture.ts` (« Seulement là où l'on remplit ») : **corrigé**, la fiche dit où vit chaque geste ; `test-mode-emploi` 39/39 |
| ce qu'elle n'a pas pu vérifier | les suites jouées, les gardes, l'ordre de l'effacement d'un compte, l'écran | joués par la session : 52 suites base, une par une, toutes à 0, les gardes, `test-fermeture-compte-db` (28 cas) ; l'écran regardé par les captures des suites navigateur (la carte, la feuille, le refus, la facture cochée) |

## La mesure

- trouvé par la revue : 11 (11 vraies : 10 corrigées, 1 écartée du lot et posée en question)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui tranche |
|---|---|
| 1. la batterie : `npm run verifier:avant-livraison`, puis la poussée sur `main` | **toi** : ton « oui » |
| 2. un chèque d'acompte reçu à la signature : le noter dès le devis (une colonne neuve, en deux temps), ou à la naissance de la facture comme aujourd'hui | **toi** |
| 3. « Facture acquittée » après l'envoi demande encore le moyen par des pastilles : des tuiles comme la feuille A ? | **toi** |
| 4. pour le comptable, un acompte reçu avant sa facture reste « à justifier » jusqu'à la fin du chantier : faut-il une facture d'acompte ? | **toi**, avec ton comptable |
| 5. la règle « le devis qui fait foi » recopiée dans cinq fichiers | une session, sur ta demande (`TODO.md`) |
