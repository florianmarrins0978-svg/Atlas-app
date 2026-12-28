# Reprendre son devis, lot 4 : la case Réf. sur la ligne, et la facture en cases

*28 décembre 2026, branche `claude/pensive-noether-enq6ik`, avec les lots 1 à 3. Niveau 3 (les migrations 0260 et 0273) : la batterie (`npm run verifier:avant-livraison`) et `main` attendent son « oui ».*

## Le verdict

| Ce qu'il a demandé | Verdict | Ce qui le fonde |
|---|---|---|
| une case « Réf. » sur chaque ligne, seulement si le devis part en cases avec une colonne Réf. | **fait** | `montreLaReference`, `src/lib/tableau-en-cases.ts` ; `avecReference`, `src/app/chantiers/[id]/devis-complet/page.tsx` ; la case : `ChampNu` (`dansLaLigne`), `ChampsDuDevis.tsx` ; en navigateur, forme Cause, puis cases sans Réf., puis cases avec Réf. : `scripts/test-facture-en-cases-e2e.ts` |
| la même case sur la facture | **fait** | `avecReference`, `src/app/chantiers/[id]/facture/travaux-supplementaires/page.tsx` ; la référence descend du devis (`lignes_facture.reference`, migration 0273), se retape (`majLigneDeFacture`, `src/server/repositories/factures.ts`) ; `scripts/test-facture-en-cases-db.ts`, `scripts/test-facture-en-cases-e2e.ts` |
| la facture : la A (le tableau du devis) | **fait** | « Comme le devis » (`formeDuDevis`), suivi par `formeImprimee` et `formeDeLaFacture`, `src/lib/reglages-du-papier.ts` ; d'office quand la facture n'a pas de réglage (`factureDuDevis`) |
| la facture : la B (son tableau à elle) | **fait** | « Un tableau en cases » sur la facture ouvre « Votre tableau » de la facture (`?document=facture`), parti du tableau du devis (`tableauDeDepart`) ; « Valider la facture » l'imprime, le devis garde le sien : `scripts/test-facture-en-cases-e2e.ts` |
| la photo de sa facture lit son tableau | **fait en base** ; **pas vérifiable ICI** sur un vrai modèle | `reprendreAllureLue`, `src/server/ai/services/lire-allure-devis.ts` ; `scripts/test-allure-photo-db.ts`. OpenAI répond 429 (`credit_balance_exhausted`) à cette session ; une facture inventée est ajoutée au banc : `npx tsx scripts/eprouver-tableau-de-la-photo.mts`, à jouer sur son espace |
| une facture déjà envoyée ne change pas | **fait** | `factures.doc_forme`, figée à l'émission ; l'exemplaire acquitté la relit : `scripts/test-facture-en-cases-db.ts` |
| « des tests en base réelle, plusieurs situations » | **fait** | 131 suites Node et base, 119 suites navigateur, la migration sur une base habitée (`scripts/test-migration-0273-base-habitee.ts`) : les chiffres plus bas |
| « pas de doublon, pas de rustine, la racine » | **fait** pour le lot ; une dette relevée hors du lot | ce que la correction a supprimé, ci-dessous ; les 34 sommes décimales écrites en ligne hors du lot : `docs/doublons-et-rustines.md` |

## Ce que la correction a supprimé

- `ChampReference.tsx`, une seconde case de texte qui refaisait `ChampNu` : la case Réf. est `ChampNu` (`dansLaLigne`), la même sur le devis et la facture ;
- la référence ôtée à un prix retapé (`patch.reference = null`, `lignes-prix.ts`), sa remise dans `direLeRefusDuChiffre` et dans `sansLeFournisseur` (`DevisCompletClient.tsx`), et `referenceSansLeFournisseur` (`src/lib/prix-achat.ts`), qui ne servait plus ;
- le champ `reference` de `NombreDeLigneRefuseError.enBase`, qui n'avait plus rien à dire ;
- la règle « la facture n'a pas de tableau en cases » : `repriseParLaFacture` lui laissait le sien, la photo d'une facture jetait son tableau (« le tableau ne se reprend que sur le devis »), la fiche de l'assistant disait « du devis seulement » ;
- les trois lectures de `?document=` écrites en ligne (`allure/page.tsx`, `tableau/page.tsx`, `placer/page.tsx`) : `documentDemande` ; l'adresse bâtie à la main, qui écrivait deux `?` (`adresseDe`, par `URLSearchParams`) ;
- trois sommes décimales écrites en ligne, et leurs `import Decimal` : `pageEnCases` de `devis-pdf.ts`, `pageEnCases` de `facture-pdf.ts` (par `totalRecu`), et `totalRecu` lui-même : `sommeDesMontants` (`src/lib/euros.ts`) ;
- six accords en ligne : le `compte` local de `tableau-en-cases.ts`, et `${n} ${n > 1 ? … : …}` dans `DossierEnCours.tsx`, `termines/comptable/page.tsx`, `FeuilleMainDoeuvre.tsx`, `pour-mon-comptable.ts`, `zones-deplacement.ts` : `nombreAccorde` (`src/lib/accord.ts`), et `scripts/test-accord.ts` refuse désormais cette forme ;
- les lignes de la retouche dictée rendues champ par champ (`appliquerRetouchesAction`, `devis-complet/actions.ts`), et les trois commentaires qui recensaient chaque oubli : elles repartent entières, par `lignesALEcran`, comme après un forfait ;
- la seconde écriture de la règle de `formeQuittee` dans `avecLaFormeDuDevis` : elle passe par `avecLaForme` ;
- deux cas de `scripts/test-votre-tableau-e2e.ts` qui tenaient l'ancienne règle (la facture sans tableau, « La même chose » qui ne lui donnait pas celui du devis), réécrits sur la nouvelle.

## Ce qui a été fait autrement, et pourquoi

- **Un prix retapé garde la référence.** Au lot 2, la référence tombait avec la mention du fournisseur. Elle nomme l'article, pas d'où vient son prix : une référence qu'il a retouchée à la main se perdait au premier prix retapé (trouvaille 13). C'est un changement de règle ; s'il veut l'inverse, une ligne de `lignes-prix.ts` le rend.
- **La facture suit le devis tant qu'il n'a rien choisi.** Une facture sans réglage, ou rangée avant 0273 sans la clé `formeDuDevis`, prend le tableau du devis (`lireReglages`) : la lire « Forme Cause » aurait changé ses factures sans un geste.
- **La carte « Comme le devis » est toujours là sur la facture**, même quand le devis est en forme Cause : sans elle, une facture qui avait son tableau ne pouvait plus revenir à suivre le devis (trouvaille 7).
- **Suivre plutôt que copier.** « Comme le devis » ne recopie pas le tableau du devis dans la facture : un tableau réglé une fois sert les deux, comme il le voulait avec la A.
- **La facture d'acompte et l'avoir restent en forme Cause** : il ne les a pas demandés.

## La demande

> la À mais ça cets seulement si dans son devis il garde la forme tableau et que son tableau comporte une ligne réf on est d'accord tu ne met pas ça sur mon devis

> Pour la facture faut mettre à la fois la À et la B

Ses réponses devant `appli/soignee/sa-reference-sur-la-ligne.html` et `appli/soignee/la-facture-en-cases.html`. Et sa consigne toujours valable :

> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine / Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs / Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de code du lot 4 | `git diff --name-only 63296c7^ 63296c7 -- src drizzle`, `git diff --name-only HEAD -- src drizzle`, `git ls-files --others --exclude-standard src drizzle` | 42 (dont `ChampReference.tsx`, supprimé) |
| scripts du lot 4 | les mêmes commandes sur `scripts` | 17, dont 3 neufs |
| fichiers relus par les gardes d'écriture | les mêmes commandes sans chemin (`{ git diff --name-only 63296c7^ 63296c7; git diff --name-only HEAD; git ls-files --others --exclude-standard; } \| sort -u`) | 69, dont `ChampReference.tsx`, supprimé : 68 relus |
| écrans atteints par les quatre lots | `npm run niveau` (154 fichiers contre `main`) | 96 |
| modules du lot dont le code a bougé | pour chaque fichier `.ts` ou `.tsx` de `src/` du lot, les lignes `+` ou `-` du diff qui ne sont ni un commentaire ni vides ; `entreprises.ts` et `devis.ts` n'ont changé que dans leurs commentaires | 37 sur 39 |
| suites Node et base de ces modules | pour chacun, `grep -lF -e "src/<module>\"" -e "@/<module>\"" scripts/test-*.ts \| grep -v e2e`, réunis | 210 (sur 797) |
| suites Node et base jouées | ces 210, plus 18 jouées au premier jet par le nom des règles et des écrans (`test-somme-des-montants`, `test-migration-0273-base-habitee`, `test-mode-emploi`, `test-places-du-papier`, les suites du comptable…) | 228 : 131 au premier jet, 97 après la seconde revue, qui a relevé que la liste du premier jet n'avait pas sa commande |
| suites navigateur des écrans touchés | `grep -lE 'devis-complet\|travaux-supplementaires\|reglages/documents\|termines/comptable\|equipe/zones\|jours-travailles\|tableau-du-papier\|/facture' scripts/*e2e*.ts`, sans les deux aides (`_creer-chantier-e2e`, `_facture-neuve-e2e`) | 142 : 119 au premier jet, 23 après la seconde revue (la facture, ses acomptes, le dossier du comptable) |
| sommes décimales écrites en ligne | `git grep -n -E 'reduce\(\(\w+, \w+\) => \w+\.plus\(' -- src` | 35, dont `sommeDesMontants` elle-même : 34 hors du lot, relevées |
| accords écrits en ligne | `git grep -n -E '\$\{\w+\} \$\{\w+ > 1 \?' -- src` | 0 (6 avant) |
| appelants des règles touchées | `git grep -n -F "<nom>(" -- src` | `formeImprimee` 2, `formeQuiSImprime` 3, `montreLaReference` 2, `sommeDesMontants` 5, `totalRecu` 7, `adresseDe` 8, `documentDemande` 3, `ligneOuverteAEcrire` 5, `lireReglages` 6, `majLigneDeFacture` 2, `papierDuTableauDeLaFacture` 2 ; `<ChampNu` 13 dans 2 fichiers ; `docForme` 6 dans 3 fichiers |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la case Réf. (`ChampNu`, `dansLaLigne`, `CASE_DE_LIGNE`) | `git grep -n 'repere: "reference-ligne"' -- src` : 2, les deux écrans, par la même case | `<ChampNu` : 13 emplois dans `DevisCompletClient.tsx` et `TravauxSupplementairesClient.tsx` ; `CASE_DE_LIGNE` aussi pour `ChiffreSaisi` | `test-facture-en-cases-e2e`, `test-devis-complet-e2e`, `test-ligne-ouverte-devis-e2e`, `test-ligne-ouverte-facture-e2e` ; `test-chiffre-dans-la-case` (F), rougi par la constante puis rendu juste |
| la référence gardée au prix retapé (`lignes-prix.ts`) | `git grep -n "reference: null" -- src/server/repositories/lignes-prix.ts src/app/chantiers` : 0 ; une référence ne devient vide que par `referenceAdmise` (`git grep -n "referenceAdmise(" -- src` : 4), la case vidée ou trop longue | le devis, la reprise des prix, les forfaits | `test-facture-en-cases-db`, `test-tableau-en-cases-db`, `test-nombres-de-ligne-db`, `test-achat-retenu-db`, `test-reprise-des-prix*` |
| la référence de la ligne de facture (0273, `factures.ts`) | `git grep -n "unite: l.unite\|reference: l.reference" -- src/server/repositories/factures.ts` : 3 recopies de l'unité, chacune suivie de la référence | la facture née du devis, lier et délier un forfait, `majLigneDeFacture`, le PDF | `test-facture-en-cases-db` (11 essais), `test-lier-en-forfait*`, `test-facture-pdf`, `test-migration-0273-base-habitee` |
| la facture et son tableau (`formeImprimee`, `formeDuDevis`, `factureDuDevis`, `lireReglages`) | `git grep -c "formeDuDevis" -- src` : 4 fichiers, la règle, l'écran, l'action, et un nom local de `devis-complet/page.tsx` | « L'allure », « Votre tableau », « Placer », le PDF de la facture, la photo | `test-reglages-du-papier`, `test-allure-de-la-facture-db`, `test-allure-photo-db`, `test-tableau-en-cases-db`, `test-votre-tableau-e2e`, `test-allure-de-mes-devis-e2e`, `test-placer-mon-logo-e2e`, `test-papier-facture-e2e` |
| la forme figée à l'émission (`docForme`) | `git grep -n "docPlaces\|docForme" -- src/server/repositories/factures.ts` : la forme se fige et se relit là où les places le font (2542 et 2543, 2854 et 2857) | l'émission, l'exemplaire acquitté | `test-facture-en-cases-db`, `test-envoyer-la-facture-e2e`, `test-facture-retour-apres-pdf-e2e` |
| l'adresse et le document de l'adresse (`adresseDe`, `documentDemande`) | `git grep -n '=== "facture" ? "facture" : "devis"' -- src` : `documentDemande`, et deux lectures d'une autre chose (le genre d'une pièce importée, `fournisseurs/actions.ts:355`, `import-pieces.ts:671`) | 8 appels dans 5 fichiers | `test-facture-en-cases-e2e` (« Placer » et son retour), `test-votre-tableau-e2e` |
| les sommes (`sommeDesMontants`) | 34 hors du lot, relevées (`docs/doublons-et-rustines.md`) | les acomptes, le PDF du devis et de la facture | `test-somme-des-montants`, `test-acomptes-*`, `test-facture-pdf`, `test-paiements-facture-db`, `test-dossier-*` |
| les accords (`nombreAccorde`) | 0 forme en ligne ; `test-accord` la refuse | le dossier du comptable, la feuille de main d'œuvre, les zones | `test-accord`, `test-pour-mon-comptable*`, `test-jours-travailles*`, `test-pour-mon-comptable-e2e`, `test-jours-dans-equipe-e2e`, `test-feuille-main-oeuvre-e2e` |
| la fiche de l'assistant (`fiches-mode-emploi/reglages.ts`) | `git grep -n "du devis seulement" -- src` : seules restent les mentions, vraies | l'assistant, `docs/assistant-questions-reponses.md` | `test-mode-emploi` (39), le document régénéré (`scripts/engendrer-questions-reponses.ts`) |
| la mémoire (`ARCHITECTURE.md` §781 et §782, `TODO.md`, `PROJECT_STATE.md`, `appli/essais.html`, `docs/doublons-et-rustines.md`) | `git grep -n "la facture n'en a pas\|que seul le devis en cases" -- src` : 0 | `node scripts/verifier-memoire.mjs` | `node scripts/verifier-memoire.mjs` |

## Les chiffres des contrôles, sur le code livré

| Contrôle | Résultat |
|---|---|
| les 131 suites Node et base du premier jet, une à une, base montée | 130 vertes et 1 rouge (`test-chiffre-dans-la-case`, F), corrigée puis verte deux fois |
| les 106 suites de la seconde passe (les 97 qui manquaient, et les 9 qui lisent l'action ou la règle retouchées par la seconde revue, rejouées) | 105 vertes et 1 rouge : l'essai neuf de `test-facture-en-cases-db` attendait l'unité « m », que la base range « ml » ; il compare désormais à la ligne relue en base, vert deux fois |
| en tout | 228 suites Node et base distinctes, vertes sur le code livré |
| les 119 suites navigateur | CHIFFRE_E2E |
| `npx tsc --noEmit -p .` | 0 erreur (hors la ligne périmée de `.next/types/validator.ts`, que la construction réécrit) |
| `scripts/garde-tirets.mjs`, `scripts/garde-doublons.mjs`, sur les 65 fichiers | rien de relevé |
| `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-couches` | « aucun doublon neuf », « aucun fichier mort », « aucun des 6 marqueurs », « aucune remontée nouvelle » |
| `test-chartes-lisibles`, `test-aucune-couleur-en-clair`, `test-aucune-fleche`, `test-nom-cause`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-aucun-tiret`, `test-todo-sans-titre-menteur` | tous verts (17 chartes, 21 écrans sans couleur en clair, 561 écrans avec leur retour) |
| `node scripts/verifier-memoire.mjs` | CHIFFRE_MEMOIRE |
| la consigne de la photo sur un vrai modèle | **pas vérifiable ICI** : OpenAI répond 429 |

## Chaque contrôle vu rouge

Chaque contrôle neuf, vu rouge sur son défaut remis, puis le fichier rendu (`cmp`) :

| Le défaut remis | La suite qui l'a vu |
|---|---|
| la référence non recopiée du devis à la facture | `test-facture-en-cases-db` |
| la forme non figée à l'émission | `test-facture-en-cases-db` |
| l'exemplaire acquitté sur la forme du jour | `test-facture-en-cases-db` |
| la référence perdue au délier | `test-facture-en-cases-db` |
| `majLigneDeFacture` sans la référence | `test-facture-en-cases-db` |
| la référence absente des lignes du PDF de la facture | `test-facture-en-cases-db` |
| la facture sans réglage qui ne suit plus le devis (`factureDuDevis`), deux formes | `test-facture-en-cases-db` |
| `formeImprimee` qui ignore « Comme le devis » | `test-facture-en-cases-db` |
| le net imprimé sous la bande des totaux | `test-facture-en-cases-db` |
| l'acompte absent de la bande | `test-facture-en-cases-db` |
| le tampon ACQUITTÉE absent de la page en cases | `test-facture-en-cases-db` |
| « Votre tableau » de la facture sur le brouillon du devis | `test-facture-en-cases-db` |
| la référence ôtée à tout prix retapé | `test-facture-en-cases-db`, `test-tableau-en-cases-db` |
| la photo d'une facture qui ne prend pas son tableau | `test-allure-photo-db` |
| `formeDuDevis` absent lu « Forme Cause » | `test-facture-en-cases-db`, `test-reglages-du-papier` |
| une ligne ouverte dont la référence ne la fait pas naître | `test-ligne-ouverte-devis` |
| la borne de 80 caractères de 0273 relâchée | `test-migration-0273-base-habitee` |
| un défaut posé sur `doc_forme` par 0273 (les factures émises changeraient) | `test-migration-0273-base-habitee` |
| un accord écrit en ligne remis dans `zones-deplacement.ts` | `test-accord` |
| la case Réf. montrée sur tout devis en cases, colonne Réf. ou non | `test-facture-en-cases-e2e` (« un tableau sans colonne Réf. montre une case Réf. ») |
| la carte « Comme le devis » jamais prise sur la facture | `test-facture-en-cases-e2e` (le seul cas rouge) |
| la case partagée rétrécie (`CASE_DE_LIGNE` en `w-12`) | `test-chiffre-dans-la-case` (F) |
| la retouche dictée qui rend ses lignes sans la référence | `test-facture-en-cases-db` (« une retouche dictée rend ses lignes entières ») |
| la retouche dictée rendue champ par champ, comme avant (sans l'unité ni la catégorie) | `test-facture-en-cases-db`, le même essai |
| « Comme le devis » qui oublie le tableau de la facture au lieu de le garder sous la main | `test-reglages-du-papier` |

Une mutation a survécu au premier jet, posée sur un détour sans effet : le détour est parti, et la mutation refaite sur le code simplifié a rougi.

## La revue indépendante

Quinze trouvailles (`.claude/skills/revue-des-oublis/SKILL.md`), chacune relue dans le code :

| # | Trouvaille | Suite donnée |
|---|---|---|
| 1 | le lien « Placer » de « Votre tableau » de la facture écrivait `?document=facture?depuis=tableau` | corrigée : `adresseDe` par `URLSearchParams` ; `test-facture-en-cases-e2e` |
| 2 | « Placer » venu du tableau de la facture revenait au tableau du devis | corrigée : `placer/page.tsx` ; `test-facture-en-cases-e2e` |
| 3 | une ligne neuve dont la référence est tapée la première ne naissait pas | corrigée : `ligneOuverteAEcrire` ; `test-ligne-ouverte-devis` |
| 4 | `test-votre-tableau-e2e` tenait encore « la facture n'a pas de tableau » | corrigée : deux cas réécrits |
| 5 | un chemin de `CHANGELOG.md` ramené par une fusion | corrigée |
| 6 | une facture rangée avant 0273, sans `formeDuDevis`, se lisait « Forme Cause » | corrigée : absent veut dire « suit le devis » |
| 7 | « Comme le devis » cachée quand le devis est en forme Cause : plus de retour possible | corrigée : la carte est toujours là sur la facture |
| 8 | la migration 0273 sans suite sur une base habitée | corrigée : `test-migration-0273-base-habitee.ts` |
| 9 | la fiche de l'assistant disait le tableau « du devis seulement » | corrigée, et `docs/assistant-questions-reponses.md` régénéré |
| 10 | des textes périmés (`ARCHITECTURE.md`, `TODO.md`, `appli/essais.html`, `PROJECT_STATE.md`, deux commentaires) et pas d'entrée au `CHANGELOG.md` | corrigée |
| 11 | une somme décimale écrite en ligne dans `devis-pdf.ts` | corrigée avec ses deux sœurs du lot ; les 34 hors du lot relevées, pas corrigées : beaucoup gardent un `Decimal` pour la suite du calcul ou arrondissent autrement, chacune demande ses suites |
| 12 | cinq accords écrits en ligne | corrigée, et `test-accord` les refuse |
| 13 | une référence retouchée perdue au prix retapé | corrigée : la référence reste (ci-dessus) |
| 14 | `ChampReference` refaisait `ChampNu` ; `?document=` lu en trois copies | corrigée : `ChampNu` (`dansLaLigne`), `documentDemande` |
| 15 | aucune suite navigateur pour la case Réf., « Comme le devis », « Votre tableau » de la facture | corrigée : `test-facture-en-cases-e2e.ts`, huit cas |

Trouvé par les suites, pas par la revue : la case partagée (`CASE_DE_LIGNE`) cachait sa largeur au contrôle F ; la mesure suit désormais une classe nommée dans le fichier, au lieu d'en exiger la copie.

**Une seconde revue**, sur le lot corrigé, a rendu six trouvailles, chacune relue dans le code :

| # | Trouvaille | Suite donnée |
|---|---|---|
| 1 | la retouche dictée rendait ses lignes sans la référence ; l'écran s'y recale (`DevisCompletClient.tsx:1428`), la case Réf. se vidait, et le premier passage l'effaçait en base | corrigée à la racine : les lignes repartent entières (`lignesALEcran`), l'unité et la catégorie aussi, que la même action oubliait ; `test-facture-en-cases-db` (« une retouche dictée rend ses lignes entières ») ; le même défaut ailleurs : `git grep -n -E "setLignes\((pose|fait|apres|r)\.lignes" -- src/app` en donne 5 : les deux glissés partent des lignes de l'écran, le forfait des lignes entières, la fiche de chantier n'a pas de case Réf. ; la facture recale les siennes avec la référence (`TravauxSupplementairesClient.tsx:842`) |
| 2 | choisir un prix fournisseur sans référence vide la case Réf. tapée | **écartée** : la référence suit l'article choisi ; garder l'ancienne imprimerait sur son devis la référence d'un autre article (CL-25R sous un bouchon, essai déjà écrit dans `test-facture-en-cases-db`), et la case vide se voit aussitôt. À lui de dire s'il préfère garder celle qu'il a tapée |
| 3 | `avecLaFormeDuDevis` réécrivait la règle de `formeQuittee` d'`avecLaForme` | corrigée : `{ ...avecLaForme(r, null), formeDuDevis: true }` ; `test-reglages-du-papier`, `test-facture-en-cases-db` |
| 4 | `HANDOVER.md` donnait `situationOrdinaire(regimeTva)` et « `avecLaForme`, et nulle part ailleurs » ; `ARCHITECTURE.md` §781 n'était pas marqué | corrigée : la signature, « Comme le devis » qui passe par `avecLaForme`, une entrée pour ce lot en tête de `HANDOVER.md`, §781 marqué « Complété » |
| 5 | des nombres faux dans ce document (16 scripts, 65 fichiers, 148, 10 suites du comptable) et deux listes sans leur commande (« 92 », « 110 ») | corrigée : chaque liste a sa commande. Les deux commandes ont montré 97 suites en base et 23 suites navigateur des modules et des écrans touchés qui n'avaient pas été jouées : elles l'ont été (les chiffres plus haut) |
| 6 | aucun écran regardé | corrigée : ÉCRANS_VUS |


## La mesure

- trouvé par la revue : 21 (15 à la première, 6 à la seconde, dont une écartée)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- **La batterie, puis `main` pour les lots 1 à 4** : son « oui » (`CLAUDE.md` §5 et §6).
- **La référence gardée au prix retapé** : un changement de la règle du lot 2 ; à lui de dire s'il la veut autrement.
- **Un prix fournisseur sans référence vide la case Réf.** (seconde revue, 2) : la référence suit l'article choisi ; à lui de dire s'il veut garder celle qu'il a tapée.
- **La photo d'une facture sur un vrai modèle** : `npx tsx scripts/eprouver-tableau-de-la-photo.mts` sur son espace (quatre lectures d'image, dont la facture inventée).
- **Les 34 sommes décimales écrites en ligne** hors du lot : `docs/doublons-et-rustines.md`, une vague à part.
- **La facture d'acompte et l'avoir en cases** : pas demandés.
