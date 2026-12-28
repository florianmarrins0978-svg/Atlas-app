# Reprendre son devis, lot 4 : la case Réf. sur la ligne, et la facture en cases

*28 décembre 2026, branche `claude/pensive-noether-enq6ik`, avec les lots 1 à 3. Niveau 3 (les migrations 0277 et 0278) : la batterie (`npm run verifier:avant-livraison`) et `main` attendent son « oui ».*

## Le verdict

| Ce qu'il a demandé | Verdict | Ce qui le fonde |
|---|---|---|
| une case « Réf. » sur chaque ligne, seulement si le devis part en cases avec une colonne Réf. | **fait** | `montreLaReference`, `src/lib/tableau-en-cases.ts` ; `avecReference`, `src/app/chantiers/[id]/devis-complet/page.tsx` ; la case : `ChampNu` (`dansLaLigne`), `ChampsDuDevis.tsx` ; en navigateur, forme Cause, puis cases sans Réf., puis cases avec Réf. : `scripts/test-facture-en-cases-e2e.ts` |
| la même case sur la facture | **fait** | `avecReference`, `src/app/chantiers/[id]/facture/travaux-supplementaires/page.tsx` ; la référence descend du devis (`lignes_facture.reference`, migration 0278), se retape (`majLigneDeFacture`, `src/server/repositories/factures.ts`) ; `scripts/test-facture-en-cases-db.ts`, `scripts/test-facture-en-cases-e2e.ts` |
| la facture : la A (le tableau du devis) | **fait** | « Comme le devis » (`formeDuDevis`), suivi par `formeImprimee` et `formeDeLaFacture`, `src/lib/reglages-du-papier.ts` ; d'office quand la facture n'a pas de réglage (`factureDuDevis`) |
| la facture : la B (son tableau à elle) | **fait** | « Un tableau en cases » sur la facture ouvre « Votre tableau » de la facture (`?document=facture`), parti du tableau du devis (`tableauDeDepart`) ; « Valider la facture » l'imprime, le devis garde le sien : `scripts/test-facture-en-cases-e2e.ts` |
| la photo de sa facture lit son tableau | **fait en base** ; **pas vérifiable ICI** sur un vrai modèle | `reprendreAllureLue`, `src/server/ai/services/lire-allure-devis.ts` ; `scripts/test-allure-photo-db.ts`. OpenAI répond 429 (`credit_balance_exhausted`) à cette session ; une facture inventée est ajoutée au banc : `npx tsx scripts/eprouver-tableau-de-la-photo.mts`, à jouer sur son espace |
| une facture déjà envoyée ne change pas | **fait** | `factures.doc_forme`, figée à l'émission ; l'exemplaire acquitté la relit : `scripts/test-facture-en-cases-db.ts` |
| « des tests en base réelle, plusieurs situations » | **fait** | 228 suites Node et base, 142 suites navigateur, la migration sur une base habitée (`scripts/test-migration-0278-base-habitee.ts`) : les chiffres plus bas |
| « pas de doublon, pas de rustine, la racine » | **fait** pour le lot ; une dette relevée hors du lot | ce que la correction a supprimé, ci-dessous ; les 34 sommes décimales écrites en ligne hors du lot : `docs/doublons-et-rustines.md` |

## Ce que la correction a supprimé

- `ChampReference.tsx`, une seconde case de texte qui refaisait `ChampNu` : la case Réf. est `ChampNu` (`dansLaLigne`), la même sur le devis et la facture ;
- la référence ôtée à un prix retapé (`patch.reference = null`, `lignes-prix.ts`), sa remise dans `direLeRefusDuChiffre` et dans `sansLeFournisseur` (`DevisCompletClient.tsx`), et `referenceSansLeFournisseur` (`src/lib/prix-achat.ts`), qui ne servait plus ;
- le champ `reference` de `NombreDeLigneRefuseError.enBase`, qui n'avait plus rien à dire ;
- la règle « la facture n'a pas de tableau en cases » : `repriseParLaFacture` lui laissait le sien, la photo d'une facture jetait son tableau (« le tableau ne se reprend que sur le devis »), la fiche de l'assistant disait « du devis seulement » ;
- les trois lectures de `?document=` écrites en ligne (`allure/page.tsx`, `tableau/page.tsx`, `placer/page.tsx`) : `documentDemande` ; l'adresse bâtie à la main, qui écrivait deux `?` (`adresseDe`, par `URLSearchParams`) ;
- trois sommes décimales écrites en ligne, et leurs `import Decimal` : `pageEnCases` de `devis-pdf.ts`, `pageEnCases` de `facture-pdf.ts` (par `totalRecu`), et `totalRecu` lui-même : `sommeDesMontants` (`src/lib/euros.ts`) ;
- six accords en ligne : le `compte` local de `tableau-en-cases.ts`, et `${n} ${n > 1 ? … : …}` dans `DossierEnCours.tsx`, `termines/comptable/page.tsx`, `FeuilleMainDoeuvre.tsx`, `pour-mon-comptable.ts`, `zones-deplacement.ts` : `nombreAccorde` (`src/lib/accord.ts`), et `scripts/test-accord.ts` refuse désormais cette forme ;
- les lignes de la retouche dictée rendues champ par champ (`appliquerRetouchesAction`, `src/app/chantiers/[id]/devis-complet/actions.ts`), et les trois commentaires qui recensaient chaque oubli : elles repartent entières, par `lignesALEcran`, comme après un forfait ;
- la seconde écriture de la règle de `formeQuittee` dans `avecLaFormeDuDevis` : elle passe par `avecLaForme` ;
- deux cas de `scripts/test-votre-tableau-e2e.ts` qui tenaient l'ancienne règle (la facture sans tableau, « La même chose » qui ne lui donnait pas celui du devis), réécrits sur la nouvelle.

## Ce qui a été fait autrement, et pourquoi

- **Un prix retapé garde la référence.** Au lot 2, la référence tombait avec la mention du fournisseur. Elle nomme l'article, pas d'où vient son prix : une référence qu'il a retouchée à la main se perdait au premier prix retapé (trouvaille 13). C'est un changement de règle ; s'il veut l'inverse, une ligne de `lignes-prix.ts` le rend.
- **La facture suit le devis tant qu'il n'a rien choisi.** Une facture sans réglage, ou rangée avant 0278 sans la clé `formeDuDevis`, prend le tableau du devis (`lireReglages`) : la lire « Forme Cause » aurait changé ses factures sans un geste.
- **La carte « Comme le devis » est toujours là sur la facture**, même quand le devis est en forme Cause : sans elle, une facture qui avait son tableau ne pouvait plus revenir à suivre le devis (trouvaille 7).
- **Suivre plutôt que copier.** « Comme le devis » ne recopie pas le tableau du devis dans la facture : un tableau réglé une fois sert les deux, comme il le voulait avec la A.
- **La facture d'acompte et l'avoir restent en forme Cause** : il ne les a pas demandés.

## La demande

> la À mais ça cets seulement si dans son devis il garde la forme tableau et que son tableau comporte une ligne réf on est d'accord tu ne met pas ça sur mon devis

> Pour la facture faut mettre à la fois la À et la B

Ses réponses devant `appli/soignee/sa-reference-sur-la-ligne.html` et `appli/soignee/la-facture-en-cases.html`. Et sa consigne toujours valable :

> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine / Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs / Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

Tirés à sa livraison (`74d3e03`), sur le diff du lot contre le `main` d'alors :
depuis la batterie commune du 28 décembre (`docs/lot-batterie-commune-28-decembre.md`),
qui y a fondu `main` et les lots des sessions 7 et 8, les mêmes commandes rendent
d'autres nombres.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de code du lot 4 | les fichiers des commits du lot, sans ceux que la fusion de `main` (`3138a67`) a apportés : `{ git show --format= --name-only 63296c7 -- src drizzle; git log --format= --name-only 3138a67..HEAD -- src drizzle; } \| sort -u` | 42 (dont `ChampReference.tsx`, supprimé) |
| scripts du lot 4 | les mêmes commandes sur `scripts` | 17, dont 3 neufs |
| fichiers relus par les gardes d'écriture | la même commande sans chemin (`{ git show --format= --name-only 63296c7; git log --format= --name-only 3138a67..HEAD; } \| sort -u`), plus la page de ce document | 70, dont `ChampReference.tsx`, supprimé : 69 relus |
| écrans atteints par les quatre lots | `npm run niveau` (154 fichiers contre `main`) | 96 |
| modules du lot dont le code a bougé | pour chaque fichier `.ts` ou `.tsx` de `src/` du lot, les lignes `+` ou `-` du diff qui ne sont ni un commentaire ni vides ; `entreprises.ts` et `devis.ts` n'ont changé que dans leurs commentaires | 37 sur 39 |
| suites Node et base de ces modules | pour chacun, `grep -lF -e "src/<module>\"" -e "@/<module>\"" scripts/test-*.ts \| grep -v e2e`, réunis | 210 (sur 797) |
| suites Node et base jouées | ces 210, plus 18 jouées au premier jet par le nom des règles et des écrans (`test-somme-des-montants`, `test-migration-0278-base-habitee`, `test-mode-emploi`, `test-places-du-papier`, les suites du comptable…) | 228 : 131 au premier jet, 97 après la seconde revue, qui a relevé que la liste du premier jet n'avait pas sa commande |
| suites navigateur des écrans touchés | `grep -lE 'devis-complet\|travaux-supplementaires\|reglages/documents\|termines/comptable\|equipe/zones\|jours-travailles\|tableau-du-papier\|/facture' scripts/*e2e*.ts`, sans les deux aides (`_creer-chantier-e2e`, `_facture-neuve-e2e`) | 142 : 119 au premier jet, 23 après la seconde revue (la facture, ses acomptes, le dossier du comptable) |
| sommes décimales écrites en ligne | `git grep -n -E 'reduce\(\(\w+, \w+\) => \w+\.plus\(' -- src` | 35, dont `sommeDesMontants` elle-même : 34 hors du lot, relevées |
| accords écrits en ligne | `git grep -n -E '\$\{\w+\} \$\{\w+ > 1 \?' -- src` | 0 (6 avant) |
| appelants des règles touchées | `git grep -n -F "<nom>(" -- src` | 48 : `formeImprimee` 2, `formeQuiSImprime` 3, `montreLaReference` 2, `sommeDesMontants` 5, `totalRecu` 7, `adresseDe` 8, `documentDemande` 3, `ligneOuverteAEcrire` 5, `lireReglages` 6, `majLigneDeFacture` 2, `papierDuTableauDeLaFacture` 2, `lignesALEcran` 3 ; `<ChampNu` 13 dans 2 fichiers ; `docForme` 6 dans 3 fichiers |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la case Réf. (`ChampNu`, `dansLaLigne`, `CASE_DE_LIGNE`) | `git grep -n 'repere: "reference-ligne"' -- src` : 2, les deux écrans, par la même case | `<ChampNu` : 13 emplois dans `DevisCompletClient.tsx` et `TravauxSupplementairesClient.tsx` ; `CASE_DE_LIGNE` aussi pour `ChiffreSaisi` | `test-facture-en-cases-e2e`, `test-devis-complet-e2e`, `test-ligne-ouverte-devis-e2e`, `test-ligne-ouverte-facture-e2e` ; `test-chiffre-dans-la-case` (F), rougi par la constante puis rendu juste |
| la référence gardée au prix retapé (`lignes-prix.ts`) | `git grep -n "reference: null" -- src/server/repositories/lignes-prix.ts src/app/chantiers` : 0 ; une référence ne devient vide que par `referenceAdmise` (`git grep -n "referenceAdmise(" -- src` : 4), fondue depuis dans `referenceDuPrix`, la règle de `main` (`git grep -n "referenceDuPrix(" -- src` : 8), la case vidée ou trop longue | `git grep -n -F "modifierLignePrix(" -- src` : 4 ; le devis, la reprise des prix, les forfaits | `test-facture-en-cases-db`, `test-tableau-en-cases-db`, `test-nombres-de-ligne-db`, `test-achat-retenu-db`, `test-reprise-des-prix*` |
| la référence de la ligne de facture (0278, `factures.ts`) | `git grep -n "unite: l.unite\|reference: l.reference" -- src/server/repositories/factures.ts` : 3 recopies de l'unité, chacune suivie de la référence | la facture née du devis, lier et délier un forfait, `majLigneDeFacture`, le PDF | `test-facture-en-cases-db` (11 essais), `test-lier-en-forfait*`, `test-facture-pdf`, `test-migration-0278-base-habitee` |
| la facture et son tableau (`formeImprimee`, `formeDuDevis`, `factureDuDevis`, `lireReglages`) | `git grep -c "formeDuDevis" -- src` : 4 fichiers, la règle, l'écran, l'action, et un nom local de `devis-complet/page.tsx` | `git grep -n -E 'formeImprimee\(\|lireReglages\(' -- src` : 8 ; « L'allure », « Votre tableau », « Placer », le PDF de la facture, la photo | `test-reglages-du-papier`, `test-allure-de-la-facture-db`, `test-allure-photo-db`, `test-tableau-en-cases-db`, `test-votre-tableau-e2e`, `test-allure-de-mes-devis-e2e`, `test-placer-mon-logo-e2e`, `test-papier-facture-e2e` |
| la forme figée à l'émission (`docForme`) | `git grep -n "docPlaces\|docForme" -- src/server/repositories/factures.ts` : la forme se fige et se relit là où les places le font (2542 et 2543, 2854 et 2857) | `git grep -n docForme -- src` : 6 dans 3 fichiers ; l'émission, l'exemplaire acquitté | `test-facture-en-cases-db`, `test-envoyer-la-facture-e2e`, `test-facture-retour-apres-pdf-e2e` |
| l'adresse et le document de l'adresse (`adresseDe`, `documentDemande`) | `git grep -n '=== "facture" ? "facture" : "devis"' -- src` : `documentDemande`, et deux lectures d'une autre chose (le genre d'une pièce importée, `fournisseurs/actions.ts:355`, `import-pieces.ts:671`) | `git grep -n -E 'adresseDe\(\|documentDemande\(' -- src` : 11 | `test-facture-en-cases-e2e` (« Placer » et son retour), `test-votre-tableau-e2e` |
| les sommes (`sommeDesMontants`) | 34 hors du lot, relevées (`docs/doublons-et-rustines.md`) | `git grep -n -F "sommeDesMontants(" -- src` : 5 ; les acomptes, le PDF du devis et de la facture | `test-somme-des-montants`, `test-acomptes-*`, `test-facture-pdf`, `test-paiements-facture-db`, `test-dossier-*` |
| les accords (`nombreAccorde`) | 0 forme en ligne ; `test-accord` la refuse | `git grep -n -F "nombreAccorde(" -- src` : 61 ; le dossier du comptable, la feuille de main d'œuvre, les zones | `test-accord`, `test-pour-mon-comptable*`, `test-jours-travailles*`, `test-pour-mon-comptable-e2e`, `test-jours-dans-equipe-e2e`, `test-feuille-main-oeuvre-e2e` |
| la fiche de l'assistant (`fiches-mode-emploi/reglages.ts`) | `git grep -n "du devis seulement" -- src` : seules restent les mentions, vraies | l'assistant, `docs/assistant-questions-reponses.md` | `test-mode-emploi` (39), le document régénéré (`scripts/engendrer-questions-reponses.ts`) |
| la mémoire (`ARCHITECTURE.md` §786 et §787, `TODO.md`, `PROJECT_STATE.md`, `appli/essais.html`, `docs/doublons-et-rustines.md`) | `git grep -n "la facture n'en a pas\|que seul le devis en cases" -- src` : 0 | `node scripts/verifier-memoire.mjs` | `node scripts/verifier-memoire.mjs` |

## Les chiffres des contrôles, sur le code livré

| Contrôle | Résultat |
|---|---|
| les 131 suites Node et base du premier jet, une à une, base montée | 130 vertes et 1 rouge (`test-chiffre-dans-la-case`, F), corrigée puis verte deux fois |
| les 106 suites de la seconde passe (les 97 qui manquaient, et les 9 qui lisent l'action ou la règle retouchées par la seconde revue, rejouées) | 105 vertes et 1 rouge : l'essai neuf de `test-facture-en-cases-db` attendait l'unité « m », que la base range « ml » ; il compare désormais à la ligne relue en base, vert deux fois |
| en tout | 228 suites Node et base distinctes, vertes sur le code livré |
| les 119 suites navigateur du premier jet, sous le décor de la batterie (sans clés d'IA) | 118 vertes et 1 rouge : `test-facture-en-cases-e2e` cherchait la référence de son chantier sur la page de « Votre tableau », qui montre la dernière facture émise (`saFactureDeReglage`) ; il vise désormais la colonne Réf. |
| les 26 suites de la seconde passe, construites sur le code corrigé : les 23 qui manquaient, et `test-facture-en-cases-e2e`, `test-votre-tableau-e2e`, `test-lier-en-forfait-e2e` (l'action du forfait partage désormais `lignesALEcran`) | 26 sur 26 ; `test-facture-en-cases-e2e` rejouée seule ensuite, verte : deux fois verte depuis sa correction |
| en tout | 142 suites navigateur distinctes, vertes sur le code livré |
| `npx tsc --noEmit -p .` | 0 erreur (hors la ligne périmée de `.next/types/validator.ts`, que la construction réécrit) |
| `scripts/garde-tirets.mjs`, `scripts/garde-doublons.mjs`, sur les 69 fichiers | rien de relevé |
| `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-couches` | « aucun doublon neuf », « aucun fichier mort », « aucun des 6 marqueurs », « aucune remontée nouvelle » |
| `test-chartes-lisibles`, `test-aucune-couleur-en-clair`, `test-aucune-fleche`, `test-nom-cause`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-aucun-tiret`, `test-todo-sans-titre-menteur` | tous verts (17 chartes, 21 écrans sans couleur en clair, 561 écrans avec leur retour) |
| `node scripts/verifier-memoire.mjs` | « Mémoire du dépôt cohérente (8 fichiers vérifiés, 3 rappel(s) armé(s)) », après avoir écrit en entier deux chemins abrégés qu'il refusait |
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
| la borne de longueur de 0278 relâchée | `test-migration-0278-base-habitee` |
| un défaut posé sur `doc_forme` par 0278 (les factures émises changeraient) | `test-migration-0278-base-habitee` |
| un accord écrit en ligne remis dans `zones-deplacement.ts` | `test-accord` |
| la case Réf. montrée sur tout devis en cases, colonne Réf. ou non | `test-facture-en-cases-e2e` (« un tableau sans colonne Réf. montre une case Réf. ») |
| la carte « Comme le devis » jamais prise sur la facture | `test-facture-en-cases-e2e` (le seul cas rouge) |
| la case partagée rétrécie (`CASE_DE_LIGNE` en `w-12`) | `test-chiffre-dans-la-case` (F) |
| la retouche dictée qui rend ses lignes sans la référence | `test-facture-en-cases-db` (« une retouche dictée rend ses lignes entières ») |
| la retouche dictée rendue champ par champ, comme avant (sans l'unité ni la catégorie) | `test-facture-en-cases-db`, le même essai |
| « Comme le devis » qui oublie le tableau de la facture au lieu de le garder sous la main | `test-reglages-du-papier` |

Une mutation a survécu au premier jet, posée sur un détour sans effet : le détour est parti, et la mutation refaite sur le code simplifié a rougi.

## La revue indépendante

Jouée deux fois (`.claude/skills/revue-des-oublis/SKILL.md`), chaque fois sur la demande, les inventaires et « ce que chaque modification peut casser ailleurs » écrits. Chaque trouvaille a été relue dans le code avant d'être corrigée ou écartée.

**La première revue**, sur le premier jet : quinze trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le lien « Placer » de « Votre tableau », lu dans `src/app/reglages/documents/allure/tableau/TableauClient.tsx` | il écrivait `?document=facture?depuis=tableau` : deux `?` | corrigée : l'adresse se bâtit par `URLSearchParams` (`src/lib/reglages-du-papier.ts:395`, `adresseDe`) ; `test-facture-en-cases-e2e` |
| le retour de « Placer », lu dans `src/app/reglages/documents/allure/placer/page.tsx` | venu du tableau de la facture, il ramenait au tableau du devis | corrigée : `placer/page.tsx:45` garde le document de l'adresse ; `test-facture-en-cases-e2e` |
| la naissance de la ligne ouverte, lue dans `src/lib/ligne-ouverte-devis.ts` | une ligne neuve dont la référence est tapée la première ne naissait pas | corrigée : `ligne-ouverte-devis.ts:136` ; `test-ligne-ouverte-devis` |
| les suites navigateur de « Votre tableau », `grep -n "facture" scripts/test-votre-tableau-e2e.ts` | deux cas tenaient encore « la facture n'a pas de tableau » | corrigée : réécrits sur la nouvelle règle (`test-votre-tableau-e2e.ts:331`) ; 16 sur 16 |
| les chemins de la mémoire, `node scripts/verifier-memoire.mjs` | un chemin de `CHANGELOG.md` ramené par la fusion de `main` | corrigée : relu dans `CHANGELOG.md:9` et suivantes ; `verifier-memoire` cohérent |
| la lecture d'un réglage rangé avant 0278, dans `src/lib/reglages-du-papier.ts` (`lireReglages`) | sans la clé `formeDuDevis`, une facture se lisait « Forme Cause » | corrigée : absent veut dire « suit le devis » (`reglages-du-papier.ts:126`) ; `test-reglages-du-papier`, `test-facture-en-cases-db` |
| les cartes du tableau, lues dans `src/app/reglages/documents/allure/AllureClient.tsx` | « Comme le devis » cachée quand le devis est en forme Cause : plus de retour possible | corrigée : la carte est toujours là sur la facture (`AllureClient.tsx:144`, `:566`) ; `test-facture-en-cases-e2e` |
| les suites des migrations, `ls scripts/test-migration-*-base-habitee.ts` | la migration 0278 n'avait pas la sienne | corrigée : `scripts/test-migration-0278-base-habitee.ts`, 5 cas, vue rouge sur deux défauts remis |
| la fiche de l'assistant, `grep -n "du devis seulement" src/lib/fiches-mode-emploi/reglages.ts` | elle disait le tableau « du devis seulement » | corrigée : `fiches-mode-emploi/reglages.ts:529` et `:548` ; `docs/assistant-questions-reponses.md` régénéré ; `test-mode-emploi` (39) |
| les textes qui décrivent la facture, `git grep -n "la facture n'en a pas"` dans `ARCHITECTURE.md`, `TODO.md`, `appli/essais.html`, `PROJECT_STATE.md` | des textes périmés, deux commentaires, et pas d'entrée au `CHANGELOG.md` | corrigée : `CHANGELOG.md:11`, `ARCHITECTURE.md` §786 et §787 ; la même commande rend 0 |
| les sommes décimales du lot, `git grep -n -E 'reduce\(\(\w+, \w+\) => \w+\.plus\(' -- src` | une somme écrite en ligne dans `devis-pdf.ts` | corrigée avec ses deux sœurs du lot : `devis-pdf.ts:387`, `acomptes-facture.ts:337` ; les 34 hors du lot relevées dans `docs/doublons-et-rustines.md`, pas corrigées : beaucoup gardent un `Decimal` pour la suite du calcul ou arrondissent autrement |
| les accords écrits en ligne, `git grep -n -E '\$\{\w+\} \$\{\w+ > 1 \?' -- src` | cinq copies | corrigée : `nombreAccorde` (par exemple `zones-deplacement.ts:102`) ; `test-accord` les refuse, vu rouge sur une copie remise |
| ce qu'un prix retapé fait de la référence, lu dans `src/server/repositories/lignes-prix.ts` | une référence retouchée à la main se perdait au premier prix retapé | corrigée : la référence reste (`lignes-prix.ts:440`) ; `test-facture-en-cases-db`, `test-tableau-en-cases-db` |
| les doublons de la case et de la lecture de l'adresse, `node scripts/garde-doublons.mjs` et `git grep -n 'document === "facture"' -- src/app` | `ChampReference` refaisait `ChampNu` ; `?document=` lu en trois copies | corrigée : `ChampNu` (`dansLaLigne`, `ChampsDuDevis.tsx:137`), `documentDemande` (`reglages-du-papier.ts:400`) |
| les suites navigateur du lot, `ls scripts/*e2e*.ts` contre les écrans touchés | aucune suite pour la case Réf., « Comme le devis », « Votre tableau » de la facture | corrigée : `scripts/test-facture-en-cases-e2e.ts`, huit cas, vue rouge sur deux défauts remis |
| ce qu'elle n'a pas pu vérifier | la lecture de la photo d'une facture sur un vrai modèle | **pas vérifiable ICI** : OpenAI répond 429 (`credit_balance_exhausted`) à cette session ; la facture inventée est ajoutée à `scripts/eprouver-tableau-de-la-photo.mts`, à jouer sur son espace |

Trouvé par les suites, pas par la revue : la case partagée (`CASE_DE_LIGNE`) cachait sa largeur au contrôle F ; la mesure suit désormais une classe nommée dans le fichier (`scripts/test-chiffre-dans-la-case.ts`, `avecSesClassesNommees`).

**La seconde revue**, sur le lot corrigé : six trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les actions dont l'écran se recale sur ce qu'elles rendent, lues dans `src/app/chantiers/[id]/devis-complet/actions.ts` et `DevisCompletClient.tsx:1428` | la retouche dictée rendait ses lignes champ par champ, sans la référence : la case Réf. se vidait, et le premier passage l'effaçait en base | corrigée à la racine : les lignes repartent entières, par `lignesALEcran` (`actions.ts:470`, `:672`), l'unité et la catégorie aussi, que la même action oubliait (`recalerSurLaBase` garde la valeur de l'écran quand la base n'a pas bougé : le rafraîchissement ne réparait rien) ; `test-facture-en-cases-db`, vu rouge sur la référence ôtée et sur l'ancien retour champ par champ. Le même défaut ailleurs : `git grep -n -E "setLignes\((pose\|fait\|apres\|r)\.lignes" -- src/app` en donne 5 : les deux glissés partent des lignes de l'écran, le forfait des lignes entières, la fiche de chantier n'a pas de case Réf. ; la facture recale les siennes avec la référence (`TravauxSupplementairesClient.tsx:842`) |
| le choix d'un prix fournisseur, `src/server/repositories/lignes-prix.ts:457` et `src/lib/prix-achat.ts:156` | un article sans référence vide la case Réf. tapée | **écartée** : la référence suit l'article choisi ; garder l'ancienne imprimerait sur son devis celle d'un autre article (CL-25R sous un bouchon, `test-facture-en-cases-db.ts:167`), et la case vide se voit aussitôt. **Sa réponse, le 28 décembre 2026** : *« non elle ce vide c bien »* |
| les règles de la forme, lues dans `src/lib/reglages-du-papier.ts` | `avecLaFormeDuDevis` réécrivait la règle de `formeQuittee` d'`avecLaForme` | corrigée : `{ ...avecLaForme(r, null), formeDuDevis: true }` (`reglages-du-papier.ts:186`) ; `test-reglages-du-papier`, vu rouge sur un `formeQuittee` oublié |
| la mémoire du dépôt, la tête de `HANDOVER.md` et `ARCHITECTURE.md` §786 | `situationOrdinaire(regimeTva)` sans son document, « `avecLaForme`, et nulle part ailleurs » sans « Comme le devis », §786 non marqué | corrigée : la signature, « Comme le devis » par `avecLaForme`, une entrée de ce lot en tête de `HANDOVER.md`, §786 marqué « Complété » ; `node scripts/verifier-memoire.mjs` cohérent |
| les nombres de ce document, rejoués par leurs commandes (`git diff --name-only`, `npm run niveau`, `grep -l "termines/comptable" scripts/*e2e*.ts`) | 16 scripts, 65 fichiers, 148, 10 suites du comptable : faux ; « 92 » et « 110 » sans commande | corrigée : chaque liste a sa commande, rejouée (`git log --format= --name-only 3138a67..HEAD` : 17 scripts, 69 fichiers ; `npm run niveau` : 154 ; les listes de suites tirées des imports et des écrans). Elles ont montré 97 suites en base et 23 suites navigateur pas jouées : jouées depuis, toutes vertes (« Les chiffres des contrôles ») |
| les écrans touchés, contre `.claude/rules/regarder-l-ecran.md` | aucun écran regardé | corrigée : six regardés par `npm run voir` et une capture à attente longue, ci-dessous |
| ce qu'elle n'a pas pu vérifier | la retouche dictée de bout en bout, avec un vrai modèle de transcription | **pas vérifiable ICI** : la batterie coupe les clés (`SANS_CLES_IA`) et OpenAI répond 429 ; tenu par l'action, en base (`test-facture-en-cases-db`) |

## Les écrans regardés

Sur l'entreprise de démo, après les suites :

| Écran | Ce qui s'y voit |
|---|---|
| le devis, forme Cause | pas de case Réf. : sa condition (« tu ne mets pas ça sur mon devis ») |
| le devis brouillon, en cases avec une colonne Réf. | une ligne « Réf. » sous chaque désignation : « HAI40 » sur la ligne référencée, « Aucune » en grisé sur l'autre |
| la facture qui suit ce devis (`travaux-supplementaires`) | « Réf. HAI41 » sur sa ligne |
| « L'allure », onglet Facture | « Comme le devis » prise d'office, « Le devis et la facture sont pareils », la miniature avec Échéance, Date des travaux, la colonne Réf. et « Net à payer », dont la case grandit sur deux lignes comme « Total TTC » |
| « Votre tableau » de la facture | la vraie page de la facture en cases : la colonne Réf. (« HAI41 »), l'échéance, « Net à payer » ; puis « Un tableau en cases » et « Placer le logo et les phrases » |
| « Placer » de la facture, venu du tableau | la même page de facture, à placer |

Le badge « 1 Issue » du serveur de développement est l'avertissement de React sur `eval` sous la politique de sécurité, propre au mode développement.

## La mesure

- trouvé par la revue : 21 (15 à la première, 6 à la seconde, dont une écartée)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- **La batterie, puis `main` pour les lots 1 à 4** : son « oui » (`CLAUDE.md` §5 et §6).
- **La référence gardée au prix retapé** : un changement de la règle du lot 2 ; à lui de dire s'il la veut autrement.
- **La photo d'une facture sur un vrai modèle** : `npx tsx scripts/eprouver-tableau-de-la-photo.mts` sur son espace (quatre lectures d'image, dont la facture inventée).
- **Les 34 sommes décimales écrites en ligne** hors du lot : `docs/doublons-et-rustines.md`, une vague à part.
- **La facture d'acompte et l'avoir en cases** : pas demandés.
