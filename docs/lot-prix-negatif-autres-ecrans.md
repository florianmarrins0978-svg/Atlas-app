# Un prix négatif est refusé sur les huit autres écrans

**Le 17 décembre 2026.** Chaque affirmation porte le fichier qui la fonde ou
la commande jouée.

**État : codé, suites du lot vertes contre une base montée (base et
navigateur), §4.** Niveau 3 (l'argent, `npm run niveau`) : la batterie
entière attend son « oui ». Ce lot part sur la même branche que celui du
devis (`docs/lot-prix-negatif-devis.md`) et que le crayon de « Modifier la
facture » : un même sujet, une seule batterie (`CLAUDE.md` §6, la vague).

## La demande

> « Corrige ça : Huit autres écrans acceptent encore un prix négatif. Le pire : un achat de TVA s'enregistre à -50 €. Je les ai notés dans TODO.md pour un prochain lot. »

Et la règle qu'il a posée juste avant, sur le devis, que ce lot tient sur
chaque écran :

> « Un prix négatif doit être refusé et pas affiché. Donc corrige ce défaut. En appliquant les règles pas de rustine, corriger à la racine et vérification obligatoire à chaque fois. »

Les huit écrans sont ceux de `TODO.md`, « LE MÊME PRIX NÉGATIF SUR D'AUTRES
ÉCRANS (17 décembre 2026) », relevés par la revue du lot du devis. Ses règles
s'y appliquent : pas de doublon, pas de rustine, la racine, et chaque
modification vérifiée ailleurs, contre une base montée.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `{ git diff --name-only 9e987cbbd; git ls-files --others --exclude-standard; } \| sort -u \| wc -l`, la page de ce document générée (depuis le crayon, commité à part, `9e987cbbd`) | 43 : 28 de `src/`, dont 1 neuf (`src/components/atlas/useCaseQuiRefuse.ts`, la case qui reprend sa valeur, ajoutée après les écrans regardés ; la fiche d'un fournisseur et la carte du comptable l'ont prise après la seconde revue) ; 6 suites, dont 2 neuves (`test-prix-negatif-partout-db`, `test-prix-negatif-partout-e2e`) ; 5 de mémoire du dépôt ; `docs/doublons-et-rustines.md` et sa page ; ce document et sa page |
| les écrans du relevé (le même défaut) | `git grep -n 'inputMode="decimal"\|type="number"' -- src \| wc -l`, plus `git grep -ln "ChampChiffre" -- src \| grep -v ChampChiffre.tsx` (le relevé du lot du devis) | 41 cases et 9 écrans de `ChampChiffre`, dont 8 écrans portaient le défaut (`TODO.md`) |
| les lectures d'un nombre tapé qui disent le refus | `grep -rn "lireLeNombreTape(\|lireUnMontantTape(\|lireUnMontantAuCentime(" src \| grep -v "export function"` | 17 : 6 de `lireLeNombreTape` (les deux dépôts des lignes, la ligne ouverte, le tarif, la répartition de la main d'œuvre, `lireUnMontantAuCentime` lui-même) ; 3 de `lireUnMontantAuCentime` (le contrat, le ticket, `lireUnMontantTape`) ; 8 de `lireUnMontantTape` (grille de prix à l'écran et au dépôt, main d'œuvre de la facture, feuille de main d'œuvre, paiement, prix d'achat d'un fournisseur, facture hors de Cause, `montantLu`) |
| les appelants de la forme muette `montantLu` | `grep -rn "montantLu(" src \| grep -v "export function" \| wc -l` | 21, dont `montantMainDoeuvreValide`, qui avait sa propre lecture ; la feuille de main d'œuvre en est sortie (revue, trouvaille 1) |
| les appelants de `montantSaisi` | `grep -rn "montantSaisi(" src \| grep -v "export function" \| wc -l` | 13, tous des champs de ticket depuis que la facture hors de Cause passe par `lireUnMontantTape` |
| les appelants de `refusDuTicket` | `grep -rn "refusDuTicket(" src \| grep -v "export function"` | 2 : la feuille d'achat et son action |
| les cases qui reprennent leur valeur sur un refus, sans base derrière elles | `grep -rn "useCaseQuiRefuse(" src \| grep -v "export function"` | 7 : le total, le taux et la TVA d'un ticket (`FeuilleAchat.tsx`), le montant reçu (`EnAttenteDePaiement.tsx`), le jour par homme (`FeuilleMainDoeuvre.tsx`), le prix d'achat d'un fournisseur (`FournisseursPartenaires.tsx`), le total d'une facture hors de Cause (`CarteARegarder.tsx`) |
| les cases de chiffre relues pour « refusé mais encore affiché » | `git grep -n 'inputMode="decimal"\|type="number"' -- src` puis la case relue autour de sa ligne | 41 lignes. Un montant sans base : 5 cases corrigées ici (7 avec le taux et la TVA), 2 laissées à sa décision, hors des neuf écrans (paiement de la facture, avoir : `TODO.md`, avec la raison). Un prix en base, repris du serveur : Prix, grille, Mes tarifs (par `ChampChiffre`), main d'œuvre de la facture, contrat. Pas un prix : arrosage, mesures, zones (km), jours travaillés, quantité d'un partenaire, pourcentage de reprise, taux. Pas vérifié : la réponse à une question de la dictée (`DevisDepuisDictee.tsx:605`) |
| les appelants de `poserPrixGrille` | `grep -rn "poserPrixGrille(" src \| grep -v "export async function"` | 4 : l'action de l'écran Prix, et trois dans `src/server/services/apprendre-grille.ts` (le prix appris d'un devis), qui ignorent la réponse |
| les appelants de `prixDuPassage` | `grep -rn "prixDuPassage(" src \| grep -v "export function"` | 3 : `relireContrat` et deux dans `ContratClient.tsx` |
| ceux qui lisent le refus d'un tarif | `grep -rn "PrixDeTarifRefuseError" src` | 3 lecteurs : `modifierTarifAction` (Mes tarifs), et deux gestes de l'assistant (`creer_tarif`, `modifier_tarif`) ; les autres écrivains d'un tarif (import, prix appris) ne passent que des prix déjà lus positifs |
| les écrans atteints | `npm run niveau` (sur toute la branche : le devis, le crayon et ce lot) | 87 adresses et 70 fichiers, relus à la fin ; niveau 3, l'argent |
| les suites base qui emploient le code touché | `git diff --name-only 9e987cbbd -- src \| sed -E 's#^src/##; s#\.tsx?$#"#' > motifs.txt` (depuis le commit du crayon, la base du lot : sans elle, la commande ne voit plus ce qui est commité) puis `git grep --untracked -lF -f motifs.txt -- 'scripts/test-*.ts' \| grep -v -- "-e2e\."` (le chemin de chaque module touché, tel qu'un import l'écrit) | 126 |
| les suites navigateur rejouées | l'union de trois tirages : `suitesDesRoutes` sur les écrans atteints (`scripts/_suites-ciblees.mjs`, 126) ; les mêmes écrans avec leurs segments dynamiques (`/chantiers/[id]/…` lu comme `/chantiers/${…}/…`, que `suitesDesRoutes` ne reconnaît pas) ; `git grep -l -e "<chemin touché>" -- 'scripts/*-e2e.ts'`. Puis `npm run test:e2e -- --seulement "test-<motif>-e2e.,…"` | 171 sur 260 |
| les suites navigateur rejouées après la case qui reprend sa valeur | `git grep --untracked -l -e "/termines/tva" -e "/termines/comptable" -e "travaux-supplementaires" -e "poser-main-doeuvre" -e "feuille-mo" -e "mo-tarif" -e "mo-valider" -e "mo-calcul" -e "main-oeuvre-sur" -e "pastille-main" -- 'scripts/*-e2e.ts'`, plus `test-calcul-prix-e2e` (40), et `git grep --untracked -l -e "/reglages/fournisseurs" -e "article-prix" -e "partie-prix" -e "total-facture-hors-atlas" -e "fichier-facture-hors-atlas" -- 'scripts/*-e2e.ts'` (3, dont `test-prix-negatif-partout-e2e`, déjà parmi les 40) | 42 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `lireLeNombreTape` prend où vit la case (`"sur une ligne"` ou `"dans une case"`) : hors d'une ligne, la phrase ne parle plus de croix (`src/lib/montant-ecrivable.ts:169`) | `grep -rn "ne se tape pas en négatif" src` : une seule rédaction, dans cette fonction | les 8 appelants de l'inventaire ; les trois des lignes passent `"sur une ligne"` et gardent leur phrase mot pour mot | `test-nombres-de-ligne-db` (les phrases des lignes) dans les suites base ; `test-prix-negatif-partout-db` (les deux phrases) |
| `lireUnMontantTape` dit le refus d'un montant tapé ; `montantLu` en devient la forme muette, et `PLAFOND_D_UN_MONTANT` part (`src/lib/import-tarifs.ts:69`, `:86`) | `montantMainDoeuvreValide` avait sa propre lecture (une expression régulière qui gardait le signe), ramenée à `montantLu` | les 21 appels de `montantLu` (import des tarifs, pièces importées, fournisseurs, main d'œuvre) : un négatif y rendait déjà `null`, il le rend toujours. Seul écart : un montant entre 99 999 999,99 et 99 999 999,995 se refuse au lieu de s'arrondir sous le plafond | `test-import-tarifs` (pure), `test-import-tarifs-e2e` ; les suites base des pièces importées dans les 122 |
| un champ de ticket négatif se refuse avec son nom (`refusDuTicket`, `src/lib/achat-tva.ts:120`), à l'écran et dans l'action | le taux et la TVA du ticket portaient le même défaut que le total : les trois sont lus. Chaque nombre d'un ticket passe par la même lecture : `grep -rn "montantSaisi(" src \| grep -v "export function"`, 13 | `FeuilleAchat.tsx:219` (le bouton s'éteint, la phrase dans l'alerte existante), `src/app/termines/tva/actions.ts:62` (une requête forgée) ; `montantSaisi` garde ses 13 appels de ticket | `test-achat-tva` (pure) ; `test-prix-negatif-partout-db` (« LE PIRE ») **rouge** puis vert ; les 17 suites navigateur de la TVA |
| la main d'œuvre de la facture : « -50 » ne l'efface plus, le refus rend ce que la base garde (`majMainDoeuvreDeFacture`, `factures.ts:1725`) | le même effacement dans la grille de prix (corrigé ci-dessous). Les écrans qui lisent encore un montant sans dire le refus : `grep -rln "montantLu(" src/app src/components`, 3 (le paiement de la facture, qui dit le sien, l'import des tarifs, les fournisseurs) | `grep -rn "majMainDoeuvreDeFacture(" src \| grep -v "export async function"` : 1, `majMainDoeuvreFactureAction` ; l'écran remet la case sur la valeur rendue (`TravauxSupplementairesClient.tsx`) | `test-prix-negatif-partout-db` et `-e2e` **rouges** puis verts ; les suites de la facture et de la main d'œuvre (`main-oeuvre-*`, `feuille-main-oeuvre`) |
| la grille de prix : un refus n'efface plus, et rend le prix gardé ; vider la case efface toujours (`poserPrixGrille`, `grille-prix.ts:83`) | le prix appris d'un devis (`apprendre-grille.ts`) appelle le même dépôt : ses montants viennent de lignes déjà refusées en négatif, et il ignore la réponse | l'action de l'écran Prix ; `GrillesPrixClient.tsx` dit le refus sous le libellé et reprend le prix | `test-devis-grilles` et `test-cases-reglables-db` (deux attentes changées, ci-dessous) ; `test-grille-prix-e2e`, `test-cases-reglables-e2e` |
| Mes tarifs : le dépôt refuse un tarif négatif par `PrixDeTarifRefuseError`, l'action le rend en valeur avec le prix gardé (`tarifs.ts:13`, `src/app/reglages/actions.ts`) | les gestes de l'assistant écrivent aussi un tarif : ils levaient une erreur sans phrase ; l'erreur muette du dépôt est partie (`grep -rn "Prix de tarif illisible" src`, 0) | `grep -rn "creerTarif(\|modifierTarif(\|creerTarifAppris(\|corrigerTarifAppris(" src \| grep -v "export async function"` : 8, tous par `prixLu` ; les lecteurs du refus : `modifierTarifAction` et les gestes `creer_tarif`, `modifier_tarif` (`informations/actions.ts:828`, `:851`) | `test-agent-gestes` **rouge** (« Cette modification n'a pas pu être appliquée. ») puis 36 sur 36 ; `test-prix-negatif-partout-e2e` ; `test-unite-tarif-e2e`, `test-catalogue-mes-mots-e2e` |
| le contrat d'entretien : le prix d'un passage passe par `prixDuPassage` ; un refus remet le dernier prix lisible (`contrats-entretien.ts:288`, `ContratClient.tsx`) | `relireContrat` avait sa propre phrase, « ne se lit pas », retirée | `relireContrat` (l'écriture du contrat) et l'écran | `test-contrats-entretien` (pure) ; `test-prix-negatif-partout-e2e` (ce qu'il touche ensuite s'enregistre) ; `test-contrat-quitte-e2e`, `test-fiche-entretien-e2e` |
| le paiement en attente dit le refus sous la case (`EnAttenteDePaiement.tsx`) | le bouton grisé sans phrase, le même défaut que la feuille d'achat. Les cases qui lisent un montant à l'écran : `grep -rn "lireUnMontantTape(\|lireUnMontantAuCentime(" src/app src/components`, 5, chacune avec sa phrase | `grep -rn "import EnAttenteDePaiement" src` : 1, l'écran Ma TVA (`termines/tva/page.tsx:24`) | `test-prix-negatif-partout-e2e` ; `test-plafond-des-especes-e2e`, `test-tva-au-paiement-e2e` |
| la répartition de la main d'œuvre lit par `lireLeNombreTape` (`RepartirLaMainOeuvre.tsx:195`) : le signe ne tombe plus, et « 12,5 » ne vaut plus 125 € mais 13 €, la barre se réglant à l'euro (`ecrireUnMontant`, `main-oeuvre-dictee.ts:332`, et le pavé numérique de la case, `RepartirLaMainOeuvre.tsx:446`) | l'ancienne lecture retirait tout ce qui n'était pas chiffre : `grep -rn 'replace(/\[^0-9\]/g' src`, 0 depuis | `git grep -ln "RepartirLaMainOeuvre" -- src` : la feuille de main d'œuvre, `MainOeuvreDeLaDictee.tsx`, `DevisDepuisDictee.tsx` | `test-prix-negatif-partout-e2e` **rouge** puis vert ; `test-mo-dictee-partenaire-e2e` |
| le prix d'achat d'un fournisseur et la facture hors de Cause disent « négatif » (`fournisseurs/actions.ts:188`, `comptable/actions.ts:268`) | les deux demandaient « Tapez… » à qui venait de taper ; « Tapez… » ne reste que pour une case vide : `grep -rn '"Tapez ' src/app` | `grep -rn "ajouterPrixAction\|joindreFactureHorsAtlasAction" src --include=*.tsx` : la fiche d'un fournisseur (`FournisseursPartenaires.tsx:1084`) et la pièce du comptable | `test-prix-negatif-partout-db` ; `test-fournisseurs-devis-e2e`, les suites comptables |
| un montant lu au centime, une seule fois : `lireUnMontantAuCentime` (`montant-ecrivable.ts:202`) ; `lireUnMontantTape`, le ticket (`achat-tva.ts:105`) et le contrat (`contrats-entretien.ts:292`) l'appellent (revue, trouvaille 7) | les trois recopiaient la même lecture puis le même arrondi au centime. Les autres lecteurs directs (`grep -rn "lireLeNombreTape(" src \| grep -v "export function"`, 6) n'arrondissent pas eux-mêmes : les lignes et le tarif gardent ce qui est tapé, la répartition se règle à l'euro | ses 3 appelants ; à travers eux les 8 de `lireUnMontantTape`, les 21 de `montantLu`, les 2 de `refusDuTicket`, les 3 de `prixDuPassage` | `test-montant-ecrivable`, `test-import-tarifs`, `test-achat-tva`, `test-contrats-entretien`, `test-chiffre-saisi` ; les 126 suites base ; les 171 navigateur |
| la phrase de refus attend que la case soit quittée : la feuille d'achat et le paiement, aujourd'hui par `useCaseQuiRefuse` (ligne suivante) ; le bouton, lui, suit la frappe (revue) | pendant la frappe de « 12 500 », « « 12 5 » n'est pas un montant. » s'affichait (`chiffreCanonique("12 5")` rend `null`) ; les cases de ce lot qui parlent en direct : `grep -rn "lireUnMontantTape(\|lireUnMontantAuCentime(" src/app src/components`. Les autres disent le refus à la sortie de case ou à l'envoi | `grep -rn "import.*FeuilleAchat\|import EnAttenteDePaiement" src` : Ma TVA (`AchatsTva.tsx:7`, `page.tsx:24`) et la carte du comptable (`CarteARegarder.tsx:12`) | `test-prix-negatif-partout-e2e` **rouge** (« une phrase de refus s'affiche pendant la frappe de « 12 500 » ») puis vert |
| la case quittée sur un refus reprend sa valeur : `useCaseQuiRefuse` (`src/components/atlas/useCaseQuiRefuse.ts`), et `lireLeChampDuTicket` lit un nombre du ticket avec la phrase de `refusDuTicket` (`achat-tva.ts`). Trouvé en regardant les écrans : « -50 » restait écrit au-dessus de sa phrase | `git grep -n 'inputMode="decimal"\|type="number"' -- src`, 41 lignes relues (inventaire) : 2 cases hors des neuf écrans gardent encore un refus affiché, inscrites dans `TODO.md` (le paiement de la facture, l'avoir) | `grep -rn "useCaseQuiRefuse(\|lireLeChampDuTicket(" src \| grep -v "export function"` : 7 cases et `refusDuTicket` ; les écrans qui les montent : `git grep -ln "FeuilleAchat\|EnAttenteDePaiement\|FeuilleMainDoeuvre\|FournisseursPartenaires\|CarteARegarder" -- src` (Ma TVA, la carte du comptable, le devis complet, les travaux supplémentaires, Réglages fournisseurs) | `test-prix-negatif-partout-e2e` **rouge** (« la case garde « -50 » », 3 sur 8), puis **rouge** sur la seconde revue (3 sur 10, puis 1 sur 10 : la TVA reprise ne suivait plus le total), puis vert ; les 42 suites navigateur des écrans qui montent ces cases ; `test-achat-tva`, `test-ticket-en-pdf`, `test-prix-negatif-partout-db` |
| la feuille de main d'œuvre : un jour par homme négatif se dit sous la case, le bouton s'éteint (`FeuilleMainDoeuvre.tsx:159`, `:205`) ; il passait « à chiffrer » sans un mot (revue, trouvaille 1) | le serveur ramenait déjà un négatif à rien (`prixPositif`, `feuille-main-oeuvre.ts:93`) : c'est l'écran qui se taisait | le composant, monté sur le devis complet et la facture (`git grep -ln "FeuilleMainDoeuvre" -- src`) | `test-prix-negatif-partout-e2e` **rouge** (la phrase attendue, absente) puis vert ; `test-feuille-main-oeuvre-e2e`, `test-montants-tapes-e2e` |
| le crayon de « Modifier la facture » (commit `9e987cbbd`, `FactureClient.tsx:1063`) | `grep -rn 'icone="plus"' src/app/chantiers` : les deux « + » des travaux supplémentaires ajoutent ; « Remplir la facture » garde le sien | `grep -rln "FactureClient" src/app` : l'écran de la facture | `test-facture-e2e`, `test-corriger-la-facture-e2e`, `test-ajouts-de-la-facture-e2e`, `test-facture-sans-devis-e2e`, dans les 171 |

## 1. Ce qui se passait

| Écran | « -50 » tapé | Ce qui en restait |
|---|---|---|
| Achats de TVA, « Total payé » | l'achat s'enregistrait | **-50,00 € au relevé de TVA** |
| main d'œuvre de la facture | effaçait le montant enregistré | rien, sans un mot |
| grille de prix (Réglages, Prix) | effaçait le prix posé, à l'écran et en base | rien, sans un mot |
| répartir la main d'œuvre | le signe tombait | 50 € |
| Mes tarifs | la base refusait sans phrase | « -50 » dans la case et la ligne repliée |
| contrat d'entretien | une phrase, mais « -50 » restait | plus rien ne s'enregistrait ensuite |
| paiement en attente | bouton grisé | aucune phrase |
| prix d'achat d'un fournisseur ; facture hors de Cause | refusés | « Tapez son prix », « Tapez le total » |

La racine commune : chaque case lisait le nombre à sa façon, et les lectures
partagées rendaient `null` pour un négatif comme pour une case vide. Chaque
écran en concluait autre chose : effacer, se taire, ou garder le signe.

## 2. La correction, à la racine

| Point | Verdict | Fichier | Ce que la correction a supprimé |
|---|---|---|---|
| une seule phrase de refus, sur une ligne ou dans une case | fait | `src/lib/montant-ecrivable.ts` (`lireLeNombreTape`, `ou`) | rien : la fonction prend la case où elle vit, les phrases des lignes restent mot pour mot |
| un montant tapé dit son refus | fait | `src/lib/import-tarifs.ts` (`lireUnMontantTape`, `montantLu` en devient la forme muette) | `PLAFOND_D_UN_MONTANT` et son contrôle, recopie du plafond d'une ligne ; la lecture propre de `montantLu` |
| l'achat de TVA | fait | `src/lib/achat-tva.ts` (`refusDuTicket`), `FeuilleAchat.tsx`, `termines/tva/actions.ts` | la lecture du ticket par `chiffreCanonique`, remplacée par la règle de toute case |
| la main d'œuvre « dont » de la facture | fait | `src/lib/main-doeuvre-devis.ts`, `factures.ts`, `facture/actions.ts`, `TravauxSupplementairesClient.tsx` | l'expression régulière de `montantMainDoeuvreValide`, seconde lecture d'un montant |
| la grille de prix | fait | `grille-prix.ts`, `reglages/prix/actions.ts`, `GrillesPrixClient.tsx` | l'effacement d'une case sur un refus |
| Mes tarifs, et l'assistant | fait | `tarifs.ts` (`PrixDeTarifRefuseError`), `reglages/actions.ts`, `ReglagesClient.tsx`, `informations/actions.ts` | l'erreur sans phrase « Prix de tarif illisible », et la lecture par `chiffreCanonique` |
| le contrat d'entretien | fait | `contrats-entretien.ts` (`prixDuPassage`), `ContratClient.tsx` | la phrase « ne se lit pas » et la lecture de `relireContrat` |
| le paiement en attente | fait | `EnAttenteDePaiement.tsx` | rien : la phrase s'ajoute à la lecture qui existait |
| répartir la main d'œuvre | fait | `RepartirLaMainOeuvre.tsx` | `replace(/[^0-9]/g, "")`, qui faisait tomber le signe et la virgule |
| fournisseur, facture hors de Cause | fait | `fournisseurs/actions.ts`, `comptable/actions.ts` | l'import de `montantSaisi` dans la facture hors de Cause, une lecture de ticket pour un total |
| un montant lu au centime, une seule fois (revue) | fait | `src/lib/montant-ecrivable.ts` (`lireUnMontantAuCentime`) | les trois copies de la lecture et de l'arrondi, dans `lireUnMontantTape`, le ticket et le contrat ; l'import de `Decimal` devenu inutile dans `achat-tva.ts` |
| la phrase attend la sortie de case (revue) | fait | `FeuilleAchat.tsx`, `EnAttenteDePaiement.tsx` | rien : la phrase s'y montrait à chaque touche, elle attend que la case soit quittée |
| la case reprend sa valeur, « -50 » ne reste pas affiché (écrans regardés, puis la seconde revue) | fait | `src/components/atlas/useCaseQuiRefuse.ts` (neuf), `achat-tva.ts` (`lireLeChampDuTicket`), `FeuilleAchat.tsx`, `EnAttenteDePaiement.tsx`, `FeuilleMainDoeuvre.tsx`, `FournisseursPartenaires.tsx`, `CarteARegarder.tsx` | les trois états « case quittée » (`nombresQuittes`, `caseQuittee`, `tarifQuitte`), leurs `onBlur`, et les sept `onChange` devenus le `poser` de chaque case ; la liste des trois noms du ticket écrite dans `refusDuTicket`, devenue la table `QUOI_DU_TICKET` ; la phrase propre à chaque case du ticket (`refusDesCases`), devenue la place unique de l'écran |
| la feuille de main d'œuvre (revue) | fait | `src/components/atlas/FeuilleMainDoeuvre.tsx` | l'appel à `montantLu`, qui rendait le refus muet ; la ligne partait « à chiffrer » |

## 3. Fait autrement, et pourquoi

- **Chaque écran dit le refus avec ses mots, par la même lecture.** « Un
  total ne se tape pas en négatif. », « Un prix ne se tape pas en
  négatif. », « Le prix de « Tonte » ne se tape pas en négatif. ». La phrase
  des lignes (« retirez plutôt la ligne avec sa croix ») ne convenait pas
  hors d'une ligne : seule la fin change, la règle reste une.
- **Le contrat remet le dernier prix LISIBLE tapé, pas le prix enregistré.**
  Son enregistrement automatique se déclenche sur le texte tapé : remettre
  le prix réécrit (« 45,00 » au lieu de « 45 ») relançait une écriture dont
  le succès effaçait la phrase. Trouvé au navigateur.
- **Un taux ou une TVA négatifs se refusent aussi sur le ticket.** Il n'avait
  parlé que du total ; une TVA négative fausse la TVA à payer du mois comme
  un total négatif.
- **La phrase attend la sortie de case, le bouton suit la frappe.** Pendant
  qu'il tape « 12 500 », la case porte un instant « 12 5 », qui n'est pas
  un montant : la phrase s'affichait puis s'effaçait. C'est la règle du lot
  du devis (la phrase à la sortie de la case). Un nombre lu sur une photo
  compte comme déjà quitté.
- **Refusé et pas affiché, même sans base derrière la case.** Les photos ont
  montré « -50 » encore écrit dans le total d'un ticket, le montant reçu et
  le jour par homme, sous la phrase qui le refusait. Ces cases n'ont rien en
  base qui les remette : elles reprennent ce qu'elles portaient quand le doigt
  s'y est posé (`useCaseQuiRefuse`), comme la ligne ouverte du devis revient
  vide. Le geste entier de l'écran est rejoué, pour que la TVA suive le total
  repris. Le mécanisme du devis (`direLeRefusDuChiffre`) n'a pas été repris :
  il remet une ligne de plusieurs cases d'après la base, une autre question.
- **Une seule phrase par écran, la dernière dite.** Chaque case du ticket
  gardait d'abord sa phrase : un total refusé, puis une TVA refusée, et c'est
  la phrase du total qui restait. La case dit sa phrase par la place unique
  de l'écran (`dire`), celle où vivait déjà le refus du serveur.
- **Ce que la frappe a changé à côté revient aussi.** Taper dans la TVA la
  marque « écrite » : refusée puis reprise, elle restait marquée, et un total
  changé ensuite ne la recalculait plus (`FeuilleAchat.tsx:154`). Un total
  refusé pouvait aussi décocher la pièce d'un repas (`:152`). `garder` rend
  les deux.
- **Le fournisseur et la facture hors de Cause sont corrigés dans ce lot.**
  Ils sont dans les neuf écrans : les laisser à sa décision contredisait sa
  règle (seconde revue, trouvaille 1). Chacun a son cas rouge.
- **Deux cases hors des neuf écrans gardent encore un refus affiché.** Le
  paiement de la facture et l'avoir refusaient déjà « -50 » avant le lot,
  avec leur phrase, mais le laissent dans la case. L'avoir mêle dans un même
  refus le montant et le choix de la ligne (`AvoirClient.tsx:65`) : il faut
  les séparer avant d'y poser la case, sans quoi « Touchez la ligne… » ferait
  reprendre le montant. `TODO.md` les porte avec leurs lignes et leur remède.
- **La feuille de main d'œuvre est un neuvième écran.** Il n'était pas dans
  le relevé de `TODO.md` ; la revue l'a trouvé. Le serveur ne l'enregistrait
  pas négatif (`prixPositif`, `feuille-main-oeuvre.ts:93`), mais la ligne
  partait « à chiffrer » sans dire pourquoi.
- **Le prix appris d'un devis n'est pas touché.** Il appelle le même dépôt de
  la grille (`apprendre-grille.ts:187`, `:201`, `:228`), et n'apprend pas
  une ligne à 0 ou moins (`apprendre-grille.ts:130`). Il ignore la réponse :
  un prix appris qui dépasse ce qu'une case tient ne l'efface plus (l'ancien
  plafond rendait `null`, donc l'effacement), il ne l'écrit pas.

## 4. Les chiffres

| Contrôle | Résultat |
|---|---|
| le rouge d'abord, en base | `test-prix-negatif-partout-db` : 12 échecs sur 13 sans la correction (l'achat à -50 € enregistré, la main d'œuvre et la grille effacées, le tarif sans phrase) ; 13 sur 13 avec |
| le rouge d'abord, au navigateur | `test-prix-negatif-partout-e2e` : 7 échecs sur 7 sans la correction. Six attendaient la phrase du refus, absente (« Un total ne se tape pas en négatif. », « Un prix ne se tape pas en négatif. »…) ; le septième, le paiement, tombait sur une faute de la suite (la colonne `numero`, qui se nomme `numero_commercial`), corrigée ensuite. Ce rouge prouve l'absence de phrase ; l'effacement et l'achat enregistré sont prouvés par le rouge en base |
| le rouge d'abord, l'assistant | `test-agent-gestes` : « Cette modification n'a pas pu être appliquée. » sur le tarif négatif, 35 sur 36 ; 36 sur 36 avec |
| le rouge d'abord, les retouches de la revue | `test-prix-negatif-partout-e2e` contre l'état d'avant la revue (les trois écrans remis tels quels) : 3 échecs sur 8. L'achat et le paiement : « une phrase de refus s'affiche pendant la frappe de « 12 500 » » ; la feuille de main d'œuvre : la phrase « Un prix ne se tape pas en négatif. » absente. Les 5 autres cas verts |
| le rouge d'abord, la case qui garde « -50 » (écrans regardés) | `test-prix-negatif-partout-e2e` contre le code d'avant `useCaseQuiRefuse` : 3 échecs sur 8, « la case garde « -50 » » sur l'achat, le paiement et la feuille de main d'œuvre ; les 5 autres verts |
| le rouge d'abord, la seconde revue | `test-prix-negatif-partout-e2e`, 10 cas, contre la première forme de `useCaseQuiRefuse` : 3 échecs sur 10. L'achat : « Une TVA ne se tape pas en négatif. » jamais affichée (la phrase du total la cachait) ; le fournisseur et la facture hors de Cause : leur phrase absente, la case gardait « -50 ». Puis, la phrase unique posée et sans `garder` : 1 échec sur 10, « la TVA reprise ne suit plus le total » (`'20,00' !== '40,00'`) |
| suites navigateur | avant la case qui reprend sa valeur, les 171 : 169 vertes. `test-dossiers-comptables-e2e` tombait sur l'heure (verte deux fois rejouée seule) ; `test-message-sans-autre-date-e2e` est rouge sur `main` aussi (son expression « 1er », ligne 171, `TODO.md`). Après la case et la seconde revue : les 42 des écrans qui la montent, **42 sur 42** (`npm run test:e2e -- --seulement "<les 42>"`) |
| suites base | les 126 de l'inventaire, jouées une à une contre la base montée (`npx tsx scripts/<la suite>.ts`), après la case qui reprend sa valeur et la seconde revue : **126 sur 126** |
| suites pures et gardes | `test-pas-de-doublon` (la dette passe de 56/55 à 53/52), `test-pas-de-pansement`, `test-couches`, `test-pas-de-code-mort`, `test-aucun-tiret`, `test-aucune-fleche`, `test-chiffre-dans-la-case`, `test-todo-sans-titre-menteur`, `test-chiffre-saisi`, `test-montant-ecrivable`, `test-achat-tva`, `test-contrats-entretien`, `test-planche-b-devis`, `test-ligne-ouverte-devis`, `test-ligne-ouverte-facture`, `test-import-tarifs`, `test-nom-cause`, `test-ecritures-declarees` : toutes vertes |
| deux attentes changées, et pourquoi | `test-devis-grilles` : « gratuit » et « -50 » effaçaient la case, ils la gardent (« 300.00 ») ; `test-cases-reglables-db` : « 1e3 » rendait rien, il rend sa phrase et le prix gardé. Vider la case l'efface toujours |
| écrans regardés | au fil de `test-prix-negatif-partout-e2e`, sur le serveur bâti, une capture après chaque phrase : d'abord les huit écrans et le crayon ; puis, après la case qui reprend sa valeur, les cinq écrans qu'elle touche. Le total payé revenu à 120 sous « Un total ne se tape pas en négatif. », la TVA revenue à 20,00 puis passée à 40,00 avec le total à 240, le taux revenu à 20, le montant reçu revenu à 120, le jour par homme revenu à 280 (la phrase à la place du calcul, le total 280,00 € dessous), le prix d'achat d'un fournisseur et le total d'une facture hors de Cause revenus vides, leur phrase dessous, « Joindre » éteint |
| `npx tsc --noEmit` | 0 |
| batterie entière | attend son « oui » |

## La revue indépendante

**Ce qu'elle a cherché, et comment.** Le skill `revue-des-oublis`, en
lecture seule, sans la conversation : sa demande mot pour mot, le diff, les
inventaires ci-dessus. Il a cherché le même défaut sur les écrans absents
du relevé, les appelants des fonctions touchées, les phrases montrées en
cours de frappe, les copies d'un même calcul, les gardes qui ne vivent que
dans une action, les commentaires et la mémoire du dépôt contredits par le
code, et les listes sans leur commande.

**Ce qu'elle a trouvé, et ce qui en a été fait.** Chaque trouvaille a été
relue dans le code avant d'être retenue ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| un écran absent du relevé qui lit un prix en silence : les appelants de `montantLu` | 1. la feuille de main d'œuvre : un jour par homme à « -50 » part « à chiffrer » sans un mot | **corrigé**, rouge d'abord (§4). Lu : `FeuilleMainDoeuvre.tsx` lisait par `montantLu`, qui rend `null` pour un négatif comme pour une case vide ; le serveur le ramène à rien (`feuille-main-oeuvre.ts:93`). Désormais la phrase sous la case et le bouton éteint (`FeuilleMainDoeuvre.tsx:159`, `:205`) |
| le même signe perdu sur une quantité : `feuille-main-oeuvre.ts` | 2. `quantiteTapee` fait tomber le signe d'une quantité | **écarté de ce lot** : sa demande parle de prix, et les quatorze lecteurs d'une quantité forment le cas 5 (A26) de `docs/doublons-et-rustines.md:98`, la vague suivante. Lu : `feuille-main-oeuvre.ts:362`, 2 appelants (`grep -rn "quantiteTapee(" src`). `HANDOVER.md` et `ARCHITECTURE.md` §728 disent que les quantités ne sont pas couvertes |
| la mémoire du dépôt contre le code : `ARCHITECTURE.md`, `HANDOVER.md` | 3. la mémoire disait `montantLu` réservé à l'import | **corrigé** dans les deux et dans le commentaire de `import-tarifs.ts`. Lu : `grep -rn "montantLu(" src`, 21 appels, dont le paiement de la facture, qui dit son refus lui-même |
| les écrans regardés : `npm run voir`, ou une capture | 4. aucun écran regardé | **fait** : huit écrans photographiés au fil de `test-prix-negatif-partout-e2e`, une capture après chaque phrase (§4, « écrans regardés ») |
| le compte des fichiers : `git status --porcelain` | 5. 39 fichiers annoncés, 38 trouvés | **fait** : la page de ce document n'existait pas encore ; recompté par `git status --porcelain \| wc -l` une fois la page générée (inventaire) |
| les listes et leurs commandes : `git grep -lE` | 6. les listes de 122 et 54 suites n'avaient pas de commande rejouable | **corrigé** : `git grep` sans `--untracked` manquait les suites neuves. 126 suites base et 171 navigateur, avec leurs commandes (inventaire) |
| les copies d'un même calcul : `grep -rn "toDecimalPlaces(2)" src/lib` | 7. trois copies de la lecture, puis de l'arrondi au centime | **corrigé** : `lireUnMontantAuCentime` (`montant-ecrivable.ts:202`) ; `lireUnMontantTape` (`import-tarifs.ts:101`), le ticket (`achat-tva.ts:105`) et le contrat (`contrats-entretien.ts:292`) l'appellent |
| une garde qui ne vit que dans une action : `termines/tva/actions.ts` | 8. l'achat n'est refusé que dans l'action, pas dans le dépôt | **écarté pour le dépôt** : un seul écrivain (`grep -rn "creerAchatTva(" src`, `termines/tva/actions.ts:164`), et chaque nombre y passe par `montantSaisi` (`achat-tva.ts:83`), qui ne peut plus rendre un négatif. La contrainte en base sur `total_ttc` (comme `tva_ticket`, `drizzle/0129_nature_des_achats.sql:29`, et `tva_deductible`, `drizzle/0036_achats_tva.sql:86`) va dans `TODO.md` : une migration sur une base habitée, après sa décision sur les anciens achats négatifs |
| les commentaires contre le code : `achat-tva.ts` | 9. le commentaire promettait une borne de colonne | **corrigé** (`achat-tva.ts:96`) ; un taux « 1000 » qui déborde de son `numeric(5, 2)` (`drizzle/0036_achats_tva.sql:80`) va dans `TODO.md`, antérieur au lot |
| ce que devient « 12,5 » : `RepartirLaMainOeuvre.tsx` | 10. la répartition : « 12,5 » devient 13 € | **écarté comme défaut** : la barre se règle à l'euro (`ecrireUnMontant`, `main-oeuvre-dictee.ts:332`) et la case ouvre un pavé numérique (`RepartirLaMainOeuvre.tsx:446`). Ce document le dit au lieu de laisser croire à 12,50 € |
| les commentaires contre le code : `tarifs.ts` | 11. `tarifs.ts` parlait de « cinq chemins » | **corrigé** : quatre portes, toutes par `prixLu` (`grep -rn "creerTarif(\|modifierTarif(\|creerTarifAppris(\|corrigerTarifAppris(" src`) : l'écran (`reglages/actions.ts:133`, `:150`), l'import (`:269`, `:279`), l'assistant (`informations/actions.ts:825`, `:849`), ce qu'un devis apprend (`tarifs.ts:105`, `:120`) |
| ce qu'elle n'a pas pu vérifier : `npx tsc --noEmit` | non joué par la revue | joué par la session : `npx tsc --noEmit`, 0 |
| ce qu'elle n'a pas pu vérifier : une phrase qui clignote pendant la frappe | soupçon, sans navigateur | joué : `chiffreCanonique("12 5")` rend `null`, la phrase s'affichait. **Corrigé** (la sortie de case), tenu par `test-prix-negatif-partout-e2e`, rouge puis vert |
| ce qu'elle n'a pas pu vérifier : Mes tarifs, la ligne repliée avant la réponse du serveur | soupçon : le refus serait invisible | **écarté**. Lu dans `ReglagesClient.tsx` : le refus remet le prix gardé (`:69`) et pose la phrase (`:70`), qui ne part qu'au prochain prix accepté (`:64`). Rouverte, la ligne montre le prix remis et la phrase qui l'explique |

**La seconde revue, le 18 décembre 2026.** Le même skill, sur ce qui a
changé depuis le commit `606de8146` : la case qui reprend sa valeur. Il a
rejoué les commandes des inventaires, relu les 41 cases de chiffre, les
appelants du hook et les écrans qui le montent, la mémoire du dépôt, et sa
demande phrase par phrase. Dix trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa demande phrase par phrase, et le même défaut ailleurs : `git grep -n 'inputMode="decimal"\|type="number"' -- src` | 1. quatre cases gardaient « -50 » sous leur phrase, renvoyées à « sa décision », dont deux dans les neuf écrans (le prix d'achat d'un fournisseur, le total d'une facture hors de Cause) | **corrigé** pour les deux du lot, rouge d'abord (§4) : `FournisseursPartenaires.tsx:730`, `CarteARegarder.tsx:92`, la phrase dans la place de l'écran (`refus-fiche`, l'alerte de la carte). **Laissé à sa décision** pour le paiement de la facture et l'avoir, hors des neuf écrans et qui refusaient déjà « -50 » : l'avoir mêle le montant et la ligne dans un même refus (`AvoirClient.tsx:65`), à séparer d'abord (`TODO.md:54`) |
| ce que la reprise laisse derrière elle : `useCaseQuiRefuse.ts`, `FeuilleAchat.tsx` | 2. une TVA tapée puis refusée reprend son texte, mais reste « écrite » : le total suivant ne la recalcule plus ; un total refusé peut décocher la pièce d'un repas | **corrigé**, rouge d'abord (`'20,00' !== '40,00'`, §4) : `garder` (`FeuilleAchat.tsx:229`) rend `tvaEcrite` et la coche. Lu : `if (tvaEcrite) return;` (`FeuilleAchat.tsx:154`), `setJustificatif(false)` (`:152`) |
| les appelants du hook joués : `grep -n 'getByLabel("Taux"\|getByLabel("TVA du ticket")' scripts/test-prix-negatif-partout-e2e.ts` | 3. le taux, la TVA et un retour à une valeur non vide jamais joués | **corrigé** : la suite tape « -50 » sur un total à 120 (il revient, la TVA reste 20,00), « -5 » dans la TVA, « -20 » dans le taux. Ce cas a trouvé une faute de plus : la phrase du total cachait celle de la TVA (chaque case gardait la sienne), d'où une seule phrase par écran (`dire`) |
| un écran touché non regardé : `grep -c "npm run voir"` dans ce document | 4. aucun écran regardé après le hook | **fait** : les cinq écrans photographiés après le refus, par une copie de `scripts/test-prix-negatif-partout-e2e.ts` qui prend une capture après chaque phrase (§4, « écrans regardés ») |
| un doublon : `git grep -n "onBlur" -- 'src/app/clients/[id]/contrat/ContratClient.tsx'` | 5. le contrat garde sa propre reprise dans un `onBlur` | **écarté**, la raison écrite sur la ligne (`ContratClient.tsx:439`) : ce contrat s'enregistre pendant la frappe, et la valeur à reprendre est le dernier prix lisible que la base garde, pas celle qu'avait la case en y entrant. Le hook reprendrait un texte que la base n'a jamais eu |
| la demande dans ce document : `sed -n 12,20p` | 6. sa règle « refusé et pas affiché » manquait à « La demande » | **corrigé** : citée sous la première (`docs/lot-prix-negatif-autres-ecrans.md:19`) |
| les commandes des inventaires rejouées : `git diff --name-only -- src`, `npm run niveau`, `grep -rn "montantLu(" src \| grep -v "export function" \| wc -l` | 7. trois nombres faux : la commande des suites base rendait 2 (elle ne voyait plus ce qui est commité), 65 fichiers au lieu de 67, 22 appels de `montantLu` au lieu de 21 | **corrigé** : la commande part du commit du crayon (`git diff --name-only 9e987cbbd -- src`), les deux nombres sont recomptés (§4 et inventaire) |
| la feuille de main d'œuvre au refus : `FeuilleMainDoeuvre.tsx` | 8. la phrase occupe la ligne du calcul jusqu'à la touche suivante | **écarté** : la phrase dit pourquoi la case est revenue, et part à la première touche ; le total (`mo-total`) reste affiché. Lu : `FeuilleMainDoeuvre.tsx:165` (`dire`) et la ligne `mo-calcul` (`:323`) |
| un signe qui tombe ailleurs : `git grep -n 'replace(/\[^\\d\]/g' -- src` | 9. « Bénéfice » de Mon année fait tomber le signe (`MonAnnee.tsx:632`) | **inscrit** dans `TODO.md`, antérieur au lot et hors des prix. Sa réponse du 18 décembre : *« bénéfice faut pas y toucher »* ; la case reste telle quelle (`TODO.md:55`) |
| le code mort : `git grep -n "ChampDuTicket\b" -- src scripts` | 10. `ChampDuTicket` exporté, que rien n'importe | **corrigé** : le type reste dans `achat-tva.ts:112`, sans `export` |
| ce qu'elle n'a pas pu vérifier : les suites annoncées | non rejouées par la revue | jouées par la session : `test-prix-negatif-partout-e2e` rouge puis vert, et les 42 suites des écrans touchés (§4) |
| ce qu'elle n'a pas pu vérifier : une case retirée de l'écran alors qu'elle a le doigt (le taux et la TVA quand l'autoliquidation s'allume, le jour par homme quand un partenaire est choisi) | sans navigateur | **pas vérifié**, au toucher d'un iPhone surtout. Ce qu'il en coûterait, lu dans le code : le texte refusé reparaîtrait au retour de la case, le bouton éteint par la règle de la frappe (`refusDuTicket`, `FeuilleAchat.tsx`), sans phrase. Rien ne s'enregistre faux : l'action du ticket rejoue la même règle (`termines/tva/actions.ts:62`), et la feuille de main d'œuvre ramène un jour négatif à rien côté serveur (`prixPositif`, `feuille-main-oeuvre.ts:93`) |
| ce qu'elle n'a pas pu vérifier : une case qui s'ouvre sur une valeur refusée | sans base | **lu** : le ticket lu sur photo ne rend que des nombres positifs (`positif`, `lire-ticket.ts:164`) ; le jour par homme vient des tarifs ou d'une ligne de prix, que la base tient positifs (`tarifs_prix_non_negatif` et `lignes_prix_montant_non_negatif`, `drizzle/0001_securite_integrite.sql:10`, `:13`) |
| ce qu'elle n'a pas pu vérifier : le rendu des trouvailles 2 et 8 | sans serveur | **regardé** : les photos du §4, prises par une copie de `scripts/test-prix-negatif-partout-e2e.ts` : la TVA revenue à 20,00 puis 40,00 avec le total, et la feuille qui montre la phrase au-dessus de 280,00 € HT |

## La mesure

| | |
|---|---|
| trouvé par la revue : 21 | la première revue, 11 : 8 retenues (1, 3, 7, 9 et 11 corrigées dans le code ou la mémoire ; 4, 5 et 6 dans ce document), 3 écartées avec leur raison (2, 8, 10). La seconde, 10 : 8 retenues (1, 2, 3, 6, 7 et 10 corrigées ; 4 faite ; 9 inscrite dans `TODO.md`), 2 écartées avec leur raison (5, 8). Hors des 21 : une phrase qui clignotait pendant la frappe, que la première revue soupçonnait sans pouvoir la jouer ; « -50 » encore affiché dans trois cases, trouvé par la session en regardant ses photos ; la phrase du total qui cachait celle de la TVA, trouvée par le cas neuf de la trouvaille 3 |
| trouvé par le patron après livraison : 0 | à remplir par la session qui corrigera un oubli qu'il signale sur ce lot |

## 5. Ce qui reste ouvert

| | Qui tranche |
|---|---|
| les achats négatifs déjà enregistrés restent au relevé : le lot empêche les nouveaux, rien ne s'efface sans lui. Les voir en lecture seule : `SELECT date_achat, fournisseur, total_ttc FROM achats_tva WHERE total_ttc < 0 AND deleted_at IS NULL;` | **lui** : les retirer depuis l'écran, s'il en a |
| `total_ttc` d'un achat n'a pas de contrainte en base (`drizzle/0036_achats_tva.sql:79`) : une migration sur une base habitée, en deux temps (`TODO.md`) | une session, **après sa décision** sur les anciens |
| un taux de ticket « 1000 » déborde de sa colonne `numeric(5,2)` et fait tomber l'enregistrement ; antérieur au lot (`TODO.md`) | une session : la règle des taux (cas 5 de `docs/doublons-et-rustines.md`) |
| les quantités ne sont pas couvertes : `quantiteTapee` fait tomber le signe (`feuille-main-oeuvre.ts:362`), parmi les quatorze lecteurs d'une quantité (A26) | une session : la vague suivante des doublons |
| deux cases hors des neuf écrans gardent « -50 » affiché sous leur refus : le paiement de la facture, l'avoir (`TODO.md`, avec leurs lignes) | **lui** : les corriger de la même façon |
| ~~« Bénéfice » de Mon année fait tomber le signe d'un nombre tapé (`MonAnnee.tsx:632`)~~ | **tranché** le 18 décembre : *« bénéfice faut pas y toucher »* |
| « Remplir la facture » garde son « + » ; le crayon n'est que sur « Modifier la facture » | **lui** |
| la batterie entière, pour le devis, le crayon et ce lot | **lui** : son « oui » |
