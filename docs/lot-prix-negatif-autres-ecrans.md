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

Les huit écrans sont ceux de `TODO.md`, « LE MÊME PRIX NÉGATIF SUR D'AUTRES
ÉCRANS (17 décembre 2026) », relevés par la revue du lot du devis. Ses règles
s'y appliquent : pas de doublon, pas de rustine, la racine, et chaque
modification vérifiée ailleurs, contre une base montée.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git status --porcelain \| wc -l` avant le commit, la page de ce document générée (le crayon est déjà commité à part, `9e987cbbd`) | 40 : 25 de `src/`, aucun neuf ; 6 suites, dont 2 neuves (`test-prix-negatif-partout-db`, `test-prix-negatif-partout-e2e`) ; 5 de mémoire du dépôt ; `docs/doublons-et-rustines.md` et sa page ; ce document et sa page |
| les écrans du relevé (le même défaut) | `git grep -n 'inputMode="decimal"\|type="number"' -- src \| wc -l`, plus `git grep -ln "ChampChiffre" -- src \| grep -v ChampChiffre.tsx` (le relevé du lot du devis) | 41 cases et 9 écrans de `ChampChiffre`, dont 8 écrans portaient le défaut (`TODO.md`) |
| les lectures d'un nombre tapé qui disent le refus | `grep -rn "lireLeNombreTape(\|lireUnMontantTape(\|lireUnMontantAuCentime(" src \| grep -v "export function"` | 17 : 6 de `lireLeNombreTape` (les deux dépôts des lignes, la ligne ouverte, le tarif, la répartition de la main d'œuvre, `lireUnMontantAuCentime` lui-même) ; 3 de `lireUnMontantAuCentime` (le contrat, le ticket, `lireUnMontantTape`) ; 8 de `lireUnMontantTape` (grille de prix à l'écran et au dépôt, main d'œuvre de la facture, feuille de main d'œuvre, paiement, prix d'achat d'un fournisseur, facture hors de Cause, `montantLu`) |
| les appelants de la forme muette `montantLu` | `grep -rn "montantLu(" src \| grep -v "export function" \| wc -l` | 21, dont `montantMainDoeuvreValide`, qui avait sa propre lecture ; la feuille de main d'œuvre en est sortie (revue, trouvaille 1) |
| les appelants de `montantSaisi` | `grep -rn "montantSaisi(" src \| grep -v "export function" \| wc -l` | 13, tous des champs de ticket depuis que la facture hors de Cause passe par `lireUnMontantTape` |
| les appelants de `refusDuTicket` | `grep -rn "refusDuTicket(" src \| grep -v "export function"` | 2 : la feuille d'achat et son action |
| les appelants de `poserPrixGrille` | `grep -rn "poserPrixGrille(" src \| grep -v "export async function"` | 4 : l'action de l'écran Prix, et trois dans `src/server/services/apprendre-grille.ts` (le prix appris d'un devis), qui ignorent la réponse |
| les appelants de `prixDuPassage` | `grep -rn "prixDuPassage(" src \| grep -v "export function"` | 3 : `relireContrat` et deux dans `ContratClient.tsx` |
| ceux qui lisent le refus d'un tarif | `grep -rn "PrixDeTarifRefuseError" src` | 3 lecteurs : `modifierTarifAction` (Mes tarifs), et deux gestes de l'assistant (`creer_tarif`, `modifier_tarif`) ; les autres écrivains d'un tarif (import, prix appris) ne passent que des prix déjà lus positifs |
| les écrans atteints | `npm run niveau` (sur toute la branche : le devis, le crayon et ce lot, 65 fichiers) | 87 adresses ; niveau 3, l'argent |
| les suites base qui emploient le code touché | `git diff --name-only -- src \| sed -E 's#^src/##; s#\.tsx?$#"#' > motifs.txt` puis `git grep --untracked -lF -f motifs.txt -- 'scripts/test-*.ts' \| grep -v -- "-e2e\."` (le chemin de chaque module touché, tel qu'un import l'écrit) | 126 |
| les suites navigateur rejouées | l'union de trois tirages : `suitesDesRoutes` sur les écrans atteints (`scripts/_suites-ciblees.mjs`, 126) ; les mêmes écrans avec leurs segments dynamiques (`/chantiers/[id]/…` lu comme `/chantiers/${…}/…`, que `suitesDesRoutes` ne reconnaît pas) ; `git grep -l -e "<chemin touché>" -- 'scripts/*-e2e.ts'`. Puis `npm run test:e2e -- --seulement "test-<motif>-e2e.,…"` | 171 sur 260 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `lireLeNombreTape` prend où vit la case (`"sur une ligne"` ou `"dans une case"`) : hors d'une ligne, la phrase ne parle plus de croix (`src/lib/montant-ecrivable.ts:169`) | `grep -rn "ne se tape pas en négatif" src` : une seule rédaction, dans cette fonction | les 8 appelants de l'inventaire ; les trois des lignes passent `"sur une ligne"` et gardent leur phrase mot pour mot | `test-nombres-de-ligne-db` (les phrases des lignes) dans les suites base ; `test-prix-negatif-partout-db` (les deux phrases) |
| `lireUnMontantTape` dit le refus d'un montant tapé ; `montantLu` en devient la forme muette, et `PLAFOND_D_UN_MONTANT` part (`src/lib/import-tarifs.ts:69`, `:86`) | `montantMainDoeuvreValide` avait sa propre lecture (une expression régulière qui gardait le signe), ramenée à `montantLu` | les 22 appels de `montantLu` (import des tarifs, pièces importées, fournisseurs, main d'œuvre) : un négatif y rendait déjà `null`, il le rend toujours. Seul écart : un montant entre 99 999 999,99 et 99 999 999,995 se refuse au lieu de s'arrondir sous le plafond | `test-import-tarifs` (pure), `test-import-tarifs-e2e` ; les suites base des pièces importées dans les 122 |
| un champ de ticket négatif se refuse avec son nom (`refusDuTicket`, `src/lib/achat-tva.ts:120`), à l'écran et dans l'action | le taux et la TVA du ticket portaient le même défaut que le total : les trois sont lus. Chaque nombre d'un ticket passe par la même lecture : `grep -rn "montantSaisi(" src \| grep -v "export function"`, 13 | `FeuilleAchat.tsx:219` (le bouton s'éteint, la phrase dans l'alerte existante), `src/app/termines/tva/actions.ts:62` (une requête forgée) ; `montantSaisi` garde ses 13 appels de ticket | `test-achat-tva` (pure) ; `test-prix-negatif-partout-db` (« LE PIRE ») **rouge** puis vert ; les 17 suites navigateur de la TVA |
| la main d'œuvre de la facture : « -50 » ne l'efface plus, le refus rend ce que la base garde (`majMainDoeuvreDeFacture`, `factures.ts:1725`) | le même effacement dans la grille de prix (corrigé ci-dessous). Les écrans qui lisent encore un montant sans dire le refus : `grep -rln "montantLu(" src/app src/components`, 3 (le paiement de la facture, qui dit le sien, l'import des tarifs, les fournisseurs) | `grep -rn "majMainDoeuvreDeFacture(" src \| grep -v "export async function"` : 1, `majMainDoeuvreFactureAction` ; l'écran remet la case sur la valeur rendue (`TravauxSupplementairesClient.tsx`) | `test-prix-negatif-partout-db` et `-e2e` **rouges** puis verts ; les suites de la facture et de la main d'œuvre (`main-oeuvre-*`, `feuille-main-oeuvre`) |
| la grille de prix : un refus n'efface plus, et rend le prix gardé ; vider la case efface toujours (`poserPrixGrille`, `grille-prix.ts:83`) | le prix appris d'un devis (`apprendre-grille.ts`) appelle le même dépôt : ses montants viennent de lignes déjà refusées en négatif, et il ignore la réponse | l'action de l'écran Prix ; `GrillesPrixClient.tsx` dit le refus sous le libellé et reprend le prix | `test-devis-grilles` et `test-cases-reglables-db` (deux attentes changées, ci-dessous) ; `test-grille-prix-e2e`, `test-cases-reglables-e2e` |
| Mes tarifs : le dépôt refuse un tarif négatif par `PrixDeTarifRefuseError`, l'action le rend en valeur avec le prix gardé (`tarifs.ts:13`, `src/app/reglages/actions.ts`) | les gestes de l'assistant écrivent aussi un tarif : ils levaient une erreur sans phrase ; l'erreur muette du dépôt est partie (`grep -rn "Prix de tarif illisible" src`, 0) | `grep -rn "creerTarif(\|modifierTarif(\|creerTarifAppris(\|corrigerTarifAppris(" src \| grep -v "export async function"` : 8, tous par `prixLu` ; les lecteurs du refus : `modifierTarifAction` et les gestes `creer_tarif`, `modifier_tarif` (`informations/actions.ts:828`, `:851`) | `test-agent-gestes` **rouge** (« Cette modification n'a pas pu être appliquée. ») puis 36 sur 36 ; `test-prix-negatif-partout-e2e` ; `test-unite-tarif-e2e`, `test-catalogue-mes-mots-e2e` |
| le contrat d'entretien : le prix d'un passage passe par `prixDuPassage` ; un refus remet le dernier prix lisible (`contrats-entretien.ts:288`, `ContratClient.tsx`) | `relireContrat` avait sa propre phrase, « ne se lit pas », retirée | `relireContrat` (l'écriture du contrat) et l'écran | `test-contrats-entretien` (pure) ; `test-prix-negatif-partout-e2e` (ce qu'il touche ensuite s'enregistre) ; `test-contrat-quitte-e2e`, `test-fiche-entretien-e2e` |
| le paiement en attente dit le refus sous la case (`EnAttenteDePaiement.tsx`) | le bouton grisé sans phrase, le même défaut que la feuille d'achat. Les cases qui lisent un montant à l'écran : `grep -rn "lireUnMontantTape(\|lireUnMontantAuCentime(" src/app src/components`, 5, chacune avec sa phrase | `grep -rn "import EnAttenteDePaiement" src` : 1, l'écran Ma TVA (`termines/tva/page.tsx:24`) | `test-prix-negatif-partout-e2e` ; `test-plafond-des-especes-e2e`, `test-tva-au-paiement-e2e` |
| la répartition de la main d'œuvre lit par `lireLeNombreTape` (`RepartirLaMainOeuvre.tsx:195`) : le signe ne tombe plus, et « 12,5 » ne vaut plus 125 € mais 13 €, la barre se réglant à l'euro (`ecrireUnMontant`, `main-oeuvre-dictee.ts:332`, et le pavé numérique de la case, `RepartirLaMainOeuvre.tsx:446`) | l'ancienne lecture retirait tout ce qui n'était pas chiffre : `grep -rn 'replace(/\[^0-9\]/g' src`, 0 depuis | `git grep -ln "RepartirLaMainOeuvre" -- src` : la feuille de main d'œuvre, `MainOeuvreDeLaDictee.tsx`, `DevisDepuisDictee.tsx` | `test-prix-negatif-partout-e2e` **rouge** puis vert ; `test-mo-dictee-partenaire-e2e` |
| le prix d'achat d'un fournisseur et la facture hors de Cause disent « négatif » (`fournisseurs/actions.ts:188`, `comptable/actions.ts:268`) | les deux demandaient « Tapez… » à qui venait de taper ; « Tapez… » ne reste que pour une case vide : `grep -rn '"Tapez ' src/app` | `grep -rn "ajouterPrixAction\|joindreFactureHorsAtlasAction" src --include=*.tsx` : la fiche d'un fournisseur (`FournisseursPartenaires.tsx:1084`) et la pièce du comptable | `test-prix-negatif-partout-db` ; `test-fournisseurs-devis-e2e`, les suites comptables |
| un montant lu au centime, une seule fois : `lireUnMontantAuCentime` (`montant-ecrivable.ts:202`) ; `lireUnMontantTape`, le ticket (`achat-tva.ts:105`) et le contrat (`contrats-entretien.ts:292`) l'appellent (revue, trouvaille 7) | les trois recopiaient la même lecture puis le même arrondi au centime. Les autres lecteurs directs (`grep -rn "lireLeNombreTape(" src \| grep -v "export function"`, 6) n'arrondissent pas eux-mêmes : les lignes et le tarif gardent ce qui est tapé, la répartition se règle à l'euro | ses 3 appelants ; à travers eux les 8 de `lireUnMontantTape`, les 21 de `montantLu`, les 2 de `refusDuTicket`, les 3 de `prixDuPassage` | `test-montant-ecrivable`, `test-import-tarifs`, `test-achat-tva`, `test-contrats-entretien`, `test-chiffre-saisi` ; les 126 suites base ; les 171 navigateur |
| la phrase de refus attend que la case soit quittée : la feuille d'achat (`FeuilleAchat.tsx:107`, `:465`) et le paiement (`EnAttenteDePaiement.tsx:522`, `:600`) ; le bouton, lui, suit la frappe (revue) | pendant la frappe de « 12 500 », « « 12 5 » n'est pas un montant. » s'affichait (`chiffreCanonique("12 5")` rend `null`) ; les cases de ce lot qui parlent en direct : `grep -rn "lireUnMontantTape(\|lireUnMontantAuCentime(" src/app src/components`. Les autres disent le refus à la sortie de case ou à l'envoi | `grep -rn "import.*FeuilleAchat\|import EnAttenteDePaiement" src` : Ma TVA (`AchatsTva.tsx:7`, `page.tsx:24`) et la carte du comptable (`CarteARegarder.tsx:12`) | `test-prix-negatif-partout-e2e` **rouge** (« une phrase de refus s'affiche pendant la frappe de « 12 500 » ») puis vert |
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
| suites navigateur | À REMPLIR |
| suites base | À REMPLIR |
| suites pures et gardes | `test-pas-de-doublon` (la dette passe de 56/55 à 53/52), `test-pas-de-pansement`, `test-couches`, `test-pas-de-code-mort`, `test-aucun-tiret`, `test-aucune-fleche`, `test-chiffre-dans-la-case`, `test-todo-sans-titre-menteur`, `test-chiffre-saisi`, `test-montant-ecrivable`, `test-achat-tva`, `test-contrats-entretien`, `test-planche-b-devis`, `test-ligne-ouverte-devis`, `test-ligne-ouverte-facture`, `test-import-tarifs`, `test-nom-cause`, `test-ecritures-declarees` : toutes vertes |
| deux attentes changées, et pourquoi | `test-devis-grilles` : « gratuit » et « -50 » effaçaient la case, ils la gardent (« 300.00 ») ; `test-cases-reglables-db` : « 1e3 » rendait rien, il rend sa phrase et le prix gardé. Vider la case l'efface toujours |
| écrans regardés | À REMPLIR |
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

## La mesure

| | |
|---|---|
| trouvé par la revue : 11 | 8 retenues (1, 3, 7, 9 et 11 corrigées dans le code ou la mémoire ; 4, 5 et 6 dans ce document), 3 écartées avec leur raison (2, 8, 10). Hors des 11 : une phrase qui clignotait pendant la frappe, que la revue soupçonnait sans pouvoir la jouer, confirmée et corrigée |
| trouvé par le patron après livraison : 0 | à remplir par la session qui corrigera un oubli qu'il signale sur ce lot |

## 5. Ce qui reste ouvert

| | Qui tranche |
|---|---|
| les achats négatifs déjà enregistrés restent au relevé : le lot empêche les nouveaux, rien ne s'efface sans lui. Les voir en lecture seule : `SELECT date_achat, fournisseur, total_ttc FROM achats_tva WHERE total_ttc < 0 AND deleted_at IS NULL;` | **lui** : les retirer depuis l'écran, s'il en a |
| `total_ttc` d'un achat n'a pas de contrainte en base (`drizzle/0036_achats_tva.sql:79`) : une migration sur une base habitée, en deux temps (`TODO.md`) | une session, **après sa décision** sur les anciens |
| un taux de ticket « 1000 » déborde de sa colonne `numeric(5,2)` et fait tomber l'enregistrement ; antérieur au lot (`TODO.md`) | une session : la règle des taux (cas 5 de `docs/doublons-et-rustines.md`) |
| les quantités ne sont pas couvertes : `quantiteTapee` fait tomber le signe (`feuille-main-oeuvre.ts:362`), parmi les quatorze lecteurs d'une quantité (A26) | une session : la vague suivante des doublons |
| « Remplir la facture » garde son « + » ; le crayon n'est que sur « Modifier la facture » | **lui** |
| la batterie entière, pour le devis, le crayon et ce lot | **lui** : son « oui » |
