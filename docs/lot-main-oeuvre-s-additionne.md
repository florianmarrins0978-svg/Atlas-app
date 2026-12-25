# Toute la main d'œuvre s'additionne, sur une seule ligne

*25 décembre 2026. Branche `claude/sleepy-clarke-jaj23k`. Niveau 3 (`npm run niveau` : l'argent, devis et facture ; `src/lib/feuille-main-oeuvre.ts` touche 182 points d'entrée). La batterie `verifier:avant-livraison` attend ton oui.*

## Le verdict

| Point | Verdict | Fichier |
|---|---|---|
| « je rajoute une main d'œuvre, ça ne les additionne pas » | **Corrigé à la racine.** La feuille rouverte CHANGEAIT ta ligne (planche du 18 novembre) alors que le bouton disait « Ajouter ». Ce qu'elle ajoute s'additionne maintenant à ta ligne Main d'œuvre de la TVA, relue en base dans la même écriture. | `src/server/repositories/lignes-prix.ts` (`ajouterALaLigneDeMainDoeuvre`) |
| ton équipe puis tes partenaires, additionnés avant « Ajouter » | **Fait.** Ton équipe reste à l'écran quand tu prends un partenaire ; tu peux en prendre plusieurs ; chacun a ses gars, sa durée (1 journée ½ comprise) ou sa quantité, sa marge, et sa croix. Le cadré au-dessus du bouton dit chaque morceau, « Déjà sur votre ligne », et le total. | `src/components/atlas/FeuilleMainDoeuvre.tsx` |
| tout sur une seule ligne Main d'œuvre | **Fait.** Une seule règle, pour l'écran et le serveur : que des jours, la ligne garde des jour/homme au prix moyen s'il rend la somme au centime ; sinon (ou dès qu'une heure s'y mêle), 1 forfait au total exact. | `src/lib/feuille-main-oeuvre.ts` (`mainDoeuvreAdditionnee`) |
| pas de doublon | une seule fonction d'addition, lue par la feuille, le devis, la facture et « Répartir » ; `test-pas-de-doublon` : aucun doublon neuf | |
| rien de cassé ailleurs | 13 suites navigateur sur 13 vertes, 5 suites base sous `atlas_app` vertes, les suites pures et les gardes vertes, types et ESLint à 0 ; le devis et l'écran Prix regardés | plus bas |

**Ce que la correction a supprimé** : le remplacement de ta ligne et tout ce qui le tenait. Sept fonctions (`equipeDeSaLigne`, `equipeDeSesParts`, `partDeSonEquipe`, `sansLaPartDeSonEquipe`, `poserLaLigneDeSonEquipe`, `sesPartsDansLesTravaux`, `estLaLigneDeSonEquipe`, plus `ecrireSansSaPart` et le type `TravailSansSaPart`), l'unité que l'écran Prix passait à `ligneDejaAuDetail` pour rien, la seconde copie de « ligne posée en morceau », les paramètres `remplace` et `sesTravaux` des deux actions, « Changer la main d’œuvre », « Repris de votre ligne », « Repris de vos travaux ». Le code retire presque autant qu'il ajoute : 1 164 lignes ôtées pour 1 201, document de retour et notes comprises.

## Ce qui a été fait autrement, et pourquoi

| Point | Ce qui a été fait | Pourquoi |
|---|---|---|
| la feuille ne se rouvre plus sur ta ligne | elle repart de ta dictée, et montre « Déjà sur votre ligne » dans le calcul | rouverte sur ta ligne puis ajoutée, elle la compterait deux fois. Pour corriger la ligne elle-même : ses cases sur le devis, ou sa croix |
| « 1 forfait » quand le prix moyen ne tombe pas juste | 3 jour/homme à 400 € + 1,5 jour à 333,33 € = 1 700 € ; 1 700 / 4,5 = 377,78, qui ferait 1 700,01 € | le client paierait un centime que personne n'a vu. Ton cas du dessin (2 000 € + 800 € + 1 620 € sur 10 jours) reste en jour/homme, à 442 € |
| une main d'œuvre « à chiffrer » ne s'additionne pas | la feuille le dit en rouge, le bouton s'éteint ; seule, elle passe à chiffrer comme avant | son zéro se lirait gratuit, et rien ne permet d'inventer son prix |
| « Répartis sur les travaux » ajoute aussi | les parts s'ajoutent à celles des travaux ; ta ligne reste | la même règle partout : ajouter additionne. Avant, ta part sortait des travaux puis rentrait |
| rejouer la dictée | ne pose jamais une seconde ligne de main d'œuvre à côté de la tienne, même passée au forfait ou renommée, même pour un partenaire dicté ; ce qui manque s'ajoute par la feuille | sinon la même main d'œuvre compterait deux fois (`src/lib/proposition-au-detail.ts`) |
| la facture | monte la même feuille : son équipe et ses partenaires s'additionnent sur la ligne posée | ses lignes ne gardent pas le drapeau main d'œuvre : rien à quoi s'ajouter d'une fois sur l'autre |
| pas de planche avant le code | codé directement | ta demande décrivait le geste en entier, et ses règles : additionner, une seule ligne. La capture de la feuille est dans ce document |

## La demande

*« Si j'ajoute une main d'œuvre, je quitte puis je rajoute une main d'œuvre ça ne les additionne pas, il faut !*

*Et je dois pouvoir cliquer sur la mains d'œuvre 2 jour 1 homme, puis passer sur mes partenaire, sélectionner leur prix ajouter par exemple 2 gars 1 journée ou 1,5 journée et que tout s'additionne avant de cliquer sur ajouter*
*Ensuite que tout soit additionner sur une seule ligne main d'œuvre.*

*Pas de rustine pas de doublon tout corriger à la racine, rien de casser ailleurs »*

Avec sa capture : un devis portant deux lignes « Main d’œuvre » en jour/homme (3 à 400 €, 1 à 400 €).

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --cached --name-only HEAD \| wc -l` | 28 |
| lignes ajoutées et ôtées | `git diff --cached --stat HEAD \| tail -1` | 1 201 ajoutées, 1 164 ôtées |
| renvois restants aux fonctions supprimées | `git grep -cE "equipeDeSaLigne\|equipeDeSesParts\|partDeSonEquipe\|sansLaPartDeSonEquipe\|poserLaLigneDeSonEquipe\|sesPartsDansLesTravaux\|ecrireSansSaPart\|TravailSansSaPart\|estLaLigneDeSonEquipe" -- src scripts \| wc -l` | 0 |
| ceux qui emploient la règle d'addition | `git grep -l "mainDoeuvreAdditionnee" -- src scripts` | 11 fichiers : la feuille, les deux actions, le dépôt, la préparation du devis, la fiche du mode d'emploi, trois suites, et deux commentaires |
| ceux qui emploient `ligneDejaAuDetail` | `git grep -l "ligneDejaAuDetail" -- src scripts` | 6 : `PrixClient.tsx`, `PropositionPrixSection.tsx`, `appliquer-proposition.ts`, la règle, deux suites |
| ceux qui lisent la ligne posée en morceau | `git grep -l "morceauDeSaLigne" -- src scripts` | 4 : la règle, la feuille, le dépôt, `test-feuille-main-oeuvre.ts` |
| ceux qui montent la feuille | `git grep -lE "FeuilleMainDoeuvre\b" -- src scripts` | 7 : le devis, les travaux en plus de la facture, deux fiches du mode d'emploi, un commentaire, la feuille, `test-chiffre-dans-la-case` |
| ceux qui emploient `PartenairePris` | `git grep -l "PartenairePris" -- src` | 3 : la feuille, la carte de la dictée (inchangée : sa croix dit toujours « Revenir à mon équipe »), le composant |
| suites navigateur jouées | les 7 qui ouvrent la feuille (`grep -ln 'feuille-mo\|mo-valider' scripts/*e2e*.ts`), 4 qui emploient `scripts/_main-oeuvre-e2e.ts` ou la dictée du partenaire, et 2 de l'écran Prix (`test-devis-doublon-e2e`, `test-calcul-prix-e2e`) | 13, 13 vertes |
| écrans atteints | `npm run niveau \| grep "Écrans atteints" \| tr ',' '\n' \| wc -l` | 88 routes : la règle pure est importée partout. Changés pour de vrai : le devis, l'écran Prix, les travaux en plus de la facture. Regardés (`npm run voir`) : le devis et l'écran Prix, la feuille par la capture de sa suite ; les travaux en plus de la facture : joués par leur suite, pas regardés |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| `mainDoeuvreAdditionnee`, la règle | `git grep -n "reduce((s, m) => s.plus(montantDeLaLigne" -- src` : une seule addition de morceaux | `git grep -l "mainDoeuvreAdditionnee" -- src scripts` : 11 fichiers | `test-feuille-main-oeuvre.ts` : 5 cas neufs, 0 échec |
| `ajouterALaLigneDeMainDoeuvre` à la place du remplacement | `git grep -n "reecrireLigne(" -- src/server/repositories/lignes-prix.ts` : le seul autre appelant est `modifierLignePrix`, inchangé | `poserLaMainDoeuvreDeLaFeuille`, l'action du devis | `test-main-oeuvre-s-additionne-db.ts` (sous `atlas_app`) : 10 réussis |
| `poserLesPartsDeMainDoeuvre` additive | `git grep -n "partsAppliquees(" -- src` : le dépôt seul | l'action du devis, `test-reprise-du-devis-db.ts` | `test-reprise-du-devis-db.ts` : 12 réussis ; `test-main-oeuvre-s-additionne-db.ts` : « répartir deux fois 400 € additionne » |
| les actions reçoivent une liste de choix | `git grep -n "ligneDuChoix(" -- src` : `lignesDesChoix` seul l'appelle désormais dans les actions | `git grep -l "lignesDesChoix" -- src` : 3, les actions du devis et de la facture, `main-oeuvre-choisie.ts` | `test-ajouts-de-la-facture-db.ts` : 0 échec ; `test-ajouts-de-la-facture-e2e.ts` : 0 échec |
| la feuille : équipe et partenaires côte à côte | `git grep -n "useCaseQuiRefuse" -- src/components/atlas/FeuilleMainDoeuvre.tsx` : le prix du jour et chaque quantité partagent une phrase et un bouton éteint (`useJusquAuGesteSuivant`) | `git grep -l "FeuilleMainDoeuvre\b" -- src/app` : 2, le devis et les travaux en plus de la facture | `test-feuille-main-oeuvre-e2e.ts` (réécrite, 13 cas), `test-devis-tva-et-main-d-oeuvre-e2e.ts` (adaptée, 21 cas), `test-prix-negatif-partout-e2e.ts`, `test-montants-tapes-e2e.ts`, `test-planche-b-devis-e2e.ts`, `test-main-oeuvre-barre-e2e.ts`, `test-main-oeuvre-sur-une-ligne-e2e.ts`, `test-acomptes-remise-main-doeuvre-e2e.ts` : 0 échec |
| `PartenairePris` reçoit le nom de sa croix | `git grep -n "Revenir à mon équipe" -- src` : la valeur par défaut, pour la dictée | `git grep -l "PartenairePris" -- src` : 3, la carte de la dictée (`MainOeuvreDeLaDictee.tsx`), la feuille, le composant | `test-mo-dictee-partenaire-e2e.ts` : 0 échec |
| `ligneDejaAuDetail` : toute ligne visée de main d'œuvre retrouve la sienne, quelle que soit l'unité | `git grep -n "estLaLigneDeSonEquipe" -- src scripts` : 0, la fonction est partie | l'écran Prix, `appliquer-proposition.ts` | `test-proposition-au-detail.ts` : deux cas, vus rouges sur l'ancien code puis verts ; `test-main-oeuvre-dictee-db.ts` : 28 réussis, dont le partenaire dicté après sa ligne renommée, vu rouge sous l'ancienne garde ; `test-devis-doublon-e2e`, `test-calcul-prix-e2e` : verts ; l'écran Prix regardé |
| `morceauDeSaLigne`, une seule lecture de la ligne posée | `git grep -n "aChiffrer ? null" -- src` : la règle seule | `git grep -l "morceauDeSaLigne" -- src` : 3, la règle, la feuille, le dépôt | `test-feuille-main-oeuvre.ts` : un cas neuf ; `test-main-oeuvre-s-additionne-db.ts` : 10 réussis |
| un groupe nommé par bloc de la feuille ; l'aide de test vise le bloc de son équipe | `git grep -n 'data-atlas="mo-duree"' -- scripts` | `scripts/_main-oeuvre-e2e.ts` et ses 7 suites | les 4 qui l'emploient et sont dans le lot (`main-oeuvre-barre`, `main-oeuvre-sur-une-ligne`, `planche-b-devis`, `mo-dictee-partenaire`) plus `acomptes-remise-main-doeuvre`, `ligne-perdue-par-chaque-porte`, `prix-negatif-partout` : verts |
| la fiche du mode d'emploi | `git grep -n "Changer la main" -- src` : plus rien | `git grep -l "fiches-mode-emploi/devis" -- src` : `src/lib/mode-emploi.ts`, l'assistant | `test-mode-emploi.ts` : 39 réussis |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-pas-de-doublon`, `test-chartes-lisibles`, `test-chiffre-dans-la-case`, `test-aucune-fleche`, `test-nom-cause`, `test-montant-de-ligne`, `test-tarif-main-oeuvre`, `test-repartir-main-oeuvre` (24), `test-mode-emploi` (39), `garde-tirets`, `garde-doublons` : verts. Les suites base sous `atlas_app` : `test-main-oeuvre-s-additionne-db` 10/0, `test-reprise-du-devis-db` 12/0, `test-ajouts-de-la-facture-db` 0 échec, `test-main-oeuvre-partenaire-db` 10/0, `test-main-oeuvre-dictee-db` 28/0.

## La revue indépendante

`revue-des-oublis`, sur le diff entier. Neuf trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut ailleurs : qui pose encore une main d'œuvre à côté de la sienne (`grep -rn "mainDoeuvre: true" src/server/chiffrage`) | un partenaire dicté (`proposition-prix.ts:972`, sa ligne garde l'unité du partenaire) passait la garde de `ligneDejaAuDetail`, réservée au jour d'homme, et `appliquer-proposition.ts:135` posait une seconde ligne | **corrigé**, lu `src/lib/proposition-au-detail.ts:50` : toute ligne visée de main d'œuvre retrouve la sienne, `estLaLigneDeSonEquipe` supprimée ; `npx tsx scripts/test-main-oeuvre-dictee-db.ts` : le cas neuf rouge sous l'ancienne garde, 28/0 après |
| sa capture : un devis à deux lignes (`DevisCompletClient.tsx`, `saLigneDeMainOeuvre`) | un devis d'avant à deux lignes de main d'œuvre n'est pas regroupé | **à toi**, lu `src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx` (la première ligne de la TVA) : les fondre toucherait tes devis existants ; ce qui s'ajoute va sur la première, la seconde se retire d'une croix. Question posée dans `TODO.md` |
| la mémoire du dépôt (`grep -n "poserLaLigneDeSonEquipe" HANDOVER.md PROJECT_STATE.md`) | `HANDOVER.md` et `PROJECT_STATE.md` décrivent encore le remplacement | **corrigé**, lu `HANDOVER.md` (sections du 20 novembre) : une section neuve en tête, les anciennes marquées « Remplacé le 25 décembre 2026 » |
| le document de retour (`git status --short docs/`) | il n'était pas indexé | **corrigé** : `git add docs/lot-main-oeuvre-s-additionne.md`, commité avec le code |
| les écrans (`npm run niveau`, `.claude/rules/regarder-l-ecran.md`) | « écrans atteints » faux, aucun écran regardé | **corrigé** : l'inventaire dit 88 routes ; `npm run voir -- /chantiers/<id>/devis-complet` et `npm run voir -- /chantiers/<id>/prix` regardés ; la feuille par la capture de `test-feuille-main-oeuvre-e2e.ts` ; les travaux en plus de la facture : pas regardés, joués par `test-ajouts-de-la-facture-e2e.ts` |
| les appelants de `ligneDejaAuDetail` (`git grep -l "ligneDejaAuDetail" -- src`) | l'écran Prix (`PropositionPrixSection.tsx:97`), touché, ni joué ni regardé | **corrigé** : `npm run test:e2e -- --seulement "devis-doublon,calcul-prix"` verts ; l'écran regardé. Son « 1 Issue » : l'avertissement `eval()` du mode développement de React, lu dans la console, le même sur le devis |
| les repères de la feuille (`grep -n 'repere=' src/components/atlas/FeuilleMainDoeuvre.tsx`) | deux compteurs « Hommes », « Durée » de mêmes noms quand équipe et partenaire sont ouverts ; `scripts/_main-oeuvre-e2e.ts:40` cherche `mo-duree` sans portée | **corrigé**, lu `src/components/atlas/RangDeLaFeuille.tsx:55` (le nom fait l'étiquette) : chaque bloc est un groupe nommé (« Votre équipe », la société) ; l'aide de test vise `mo-equipe` ; ses suites vertes |
| les doublons du lot (`grep -n "aChiffrer ? null" src`) | deux copies de « ligne posée en morceau », écran et serveur, divergentes sur les hommes | **corrigé** : `morceauDeSaLigne` dans `src/lib/feuille-main-oeuvre.ts:100`, un cas dans `test-feuille-main-oeuvre.ts` |
| les commentaires (`grep -n "§596" scripts/test-feuille-main-oeuvre-e2e.ts`) | un commentaire cite encore « Répartie, sa main d'œuvre n'a plus de ligne » | **corrigé** dans `scripts/test-feuille-main-oeuvre-e2e.ts` : il renvoie à §769 |
| ce qu'elle n'a pas pu vérifier | le rendu d'une ligne « 1 forfait » ; une ligne à chiffrer qui bloque tout ajout ; les usages de `_main-oeuvre-e2e.ts` | joués : `test-devis-tva-et-main-d-oeuvre-e2e.ts` (forfait 2 967 € puis 4 367 €), `test-main-oeuvre-s-additionne-db.ts` (à chiffrer refusé sans écriture), `grep -ln "_main-oeuvre-e2e" scripts` : 7 suites, toutes jouées vertes. Le PDF d'une ligne au forfait : pas vérifié |

## La mesure

| Ligne | Nombre |
|---|---|
| trouvé par la revue : 9 | 8 corrigés, 1 à toi (les vieux devis à deux lignes) |
| trouvé par le patron après livraison : 0 | |

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| la batterie `verifier:avant-livraison` (niveau 3), puis `main` | toi : ton oui |
| un vieux devis qui porte déjà deux lignes de main d'œuvre (ta capture) : ce qui s'ajoute va sur la première ; la seconde reste, à retirer d'une croix. Faut-il que « Ajouter » fonde aussi les autres lignes de main d'œuvre de la même TVA ? | toi |
| « 1,5 jours » s'écrit au pluriel dans le calcul (règle d'avant, `enUnite`) | pas touché : hors de ta demande |
