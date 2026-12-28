# Reprendre son devis, lot 2 : le tableau en cases

*27 décembre 2026, branche `claude/pensive-noether-enq6ik`, avec le lot 1. Niveau 3 (la migration 0277) : la batterie (`npm run verifier:avant-livraison`) et `main` attendent son go ; sa réponse du jour : « Pas de batterie ».*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| deux choix après la photo : la forme Cause avec son logo et sa phrase, ou un tableau en cases | **fait** | les cartes « Forme Cause » et « Un tableau en cases », `src/app/reglages/documents/allure/AllureClient.tsx` ; `test-votre-tableau-e2e.ts`, premier cas |
| la photo comprend que son devis est un tableau, et dit ce qu'elle a lu | **fait** ; **pas vérifiable ICI** sur un vrai modèle (OpenAI répond 429, crédit épuisé) | `tableau` dans la consigne, `tableauDeLaLecture` et `formeLue`, `src/lib/tableau-en-cases.ts` ; « votre tableau (2 cases, 4 colonnes, 2 totaux) » (`ceQuiAEteLu`, remplacée au lot suivant : le compte passe sur les cadres de sa photo, `nomDeLaPartieLue`, `docs/lot-ce-qui-manquait.md`) ; `test-allure-photo-db.ts` ; `scripts/eprouver-tableau-de-la-photo.mts`, à jouer sur son espace |
| un tableau prêt dans l'appli, et ses colonnes à lui quand la photo les lit | **fait** | `formeDeLAppli`, `formeLue`, `src/lib/tableau-en-cases.ts` ; `test-tableau-en-cases.ts` |
| les intitulés des colonnes et des cases se réécrivent, sur la page ou dans la bande | **fait** | la feuille de « Votre tableau », `src/app/reglages/documents/allure/tableau/TableauClient.tsx` ; le doigt sur la page, `partieSousLeDoigt` et `colonneSousLeDoigt` ; cas navigateur « un intitulé touché SUR LA PAGE » |
| les colonnes se retirent, s'ajoutent, changent de donnée ; ce qu'un devis doit porter ne se retire pas | **fait** | `retirerLaColonne`, `ajouterUneColonne`, `montrerLaDonnee` ; cas navigateur « ce qu'un devis doit porter ne se retire pas » |
| les lignes et les colonnes s'agrandissent ou rapetissent au doigt | **fait** | `tirerLeTrait`, `changerLaHauteur` ; cas navigateur « un trait tiré au doigt » |
| la case TVA par taux, gardée et supprimable | **fait** | `basculerLaTva` ; cas navigateur « la case TVA se retire et se remet » |
| la référence d'un article sur sa ligne | **fait** depuis le prix fournisseur ; **pas fait** à la main, dit plus bas | `lignes_devis.reference` (migration 0277), `ceQueLAchatLaisse`, `src/lib/prix-achat.ts` ; `test-tableau-en-cases-db.ts` |
| le papier du devis en cases, signé compris, sans rien couper dans une case | **fait** | `pageEnCases`, `src/server/pdf/devis-pdf.ts` ; la page, `src/server/pdf/document-commun.ts` ; `test-tableau-en-cases-pdf.ts` (19 cas) |
| ce qui est réglé attend « Valider », et tout se défait jusque-là (sa règle du 24 décembre) | **fait** | brouillon dans `allures_documents`, `formeQuittee` et `avecLaForme`, `src/lib/reglages-du-papier.ts` ; cas navigateur « Garder la forme Cause se défait, même après avoir rechargé » |
| en franchise de TVA, ni colonne ni case de TVA | **fait** | `situationOrdinaire`, `tableauImprime` ; `test-allure-photo-db.ts` et cas navigateur « en franchise de TVA » |
| la bande montre une rangée d'exemple, et nomme des cases ou des colonnes, comme la planche | **fait** | `exemple` dans la trace du PDF, `exempleDeLaColonne` ; `MOT_DE_LA_PARTIE`, `TableauClient.tsx` ; cas navigateur « sous chaque intitulé de la bande » |
| l'étape « Lu » de la planche, son devis donné avec chaque partie encadrée | **pas fait**, dit plus bas ; **fait au lot suivant** | `SaPageLue`, `docs/lot-ce-qui-manquait.md` |
| la facture en cases | **pas fait** : la planche ne la dessine pas | la photo de sa facture ne prend pas de tableau et l'écran le dit, `lire-allure-devis.ts` |

## Ce que la correction a supprimé

- l'état `tableauQuitte` de `AllureClient.tsx` : le tableau quitté vit dans le brouillon (`formeQuittee`), et il survit au rechargement ;
- trois peintures de la première page d'un PDF (Placer, la photo du devis, le logo en PDF) : `peindreLaPremierePage`, `src/components/atlas/premiere-page.ts` ;
- le `catch` du logo en PDF qui disait « Ce PDF ne s'ouvre pas » pour toute erreur, peinture comprise : seul `PdfQuiNeSOuvrePas` y mène ;
- la règle de la forme quittée écrite deux fois (l'action, la photo) : `avecLaForme` ;
- le régime de TVA recalculé à la main trois fois (`situationOrdinaire(sansTva({ autoliquidation: false, … }))`) : `situationOrdinaire(regimeTva)` ;
- `SITUATION_ORDINAIRE`, que `src/` n'employait plus ;
- le second type `Alignement` (`tableau-en-cases.ts`) et la correspondance CSS écrite dans deux écrans : `Alignement` et `ALIGNEMENT_CSS`, `src/lib/places-du-papier.ts` ;
- la copie du type de la trace dans `TableauClient.tsx` et dans la suite navigateur : `TraceDocument["parties"]` ;
- la somme des largeurs écrite à la main : `largeurDesColonnes` ;
- dans le PDF de la facture, la même réponse « sans TVA » écrite trois fois : `sansTvaDue`, comme le devis ;
- le défaut de `formeDeLAppli()` (une situation supposée) : la situation est exigée ;
- l'image `<img>` de la page et son `eslint-disable` : la page se montre dans une toile ;
- `overflowWrap: anywhere` de la miniature, qui coupait « Unité » : la taille s'ajuste à la colonne.

## Ce qui a été fait autrement, et pourquoi

- **Ce que la photo a lu se compte sur SON devis** (« 2 cases, 4 colonnes, 2 totaux »), sans la validité ni le prix unitaire que l'appli ajoute ensuite : c'est ce que l'étape « Lu » de la planche compte.
- **L'étape « Lu » tient en une ligne**, pas en un devis encadré : encadrer chaque partie demande que la photo rende sa place, une consigne de plus, qu'on ne retouche pas sans la rejouer sur un vrai modèle (§757), et `phrases` comme `tableau` attendent encore la leur. À faire après cette relecture, sur son espace. Encadrée au lot suivant (`docs/lot-ce-qui-manquait.md`).
- **Le devis signé suit la forme du jour**, comme son logo et ses couleurs l'ont toujours fait (`composerLeDevisSigne`) : figer la forme seule ferait deux règles.
- **La référence ne se tape pas à la main** : le document de la planche l'annonçait (`docs/lot-planche-reprendre-son-devis.md`), mais la planche validée ne l'a pas dessinée, et l'écran des lignes ne change pas sans planche (`CLAUDE.md` §3 bis).
- **« Garder la forme Cause » sur un tableau jamais validé laisse « Valider le devis »** : le brouillon garde de quoi revenir, et « Valider » reste le seul geste qui l'oublie, comme un texte supprimé (§785).
- **Le rang de « Prix total HT »** : un total de ligne, pas un prix unitaire ; et ce qui parle d'un autre que le devis (« N° client », « N° TVA », « Réf. commande ») ne se range dans aucune case.

## La demande

> Écoute, sur la planche, ça fonctionne pas, mais le but c'est que ça fonctionne une fois codé. Donc oui, ça me va. Et puis ensuite, tu peux coder tout ce qu'on a vu. Et Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine / Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs / Corrige à chaque problème et revérifie que ça fonctionne

Ce qu'il avait vu, dans ses mots du 26 et du 27 décembre 2026 :

> Soit il reprend seulement les logos, la phrase, et on garde la forme que l'application propose comme devis. Soit, si c'est en mode tableau, on lui propose un tableau avec les lignes et les colonnes qu'il peut déplacer à la main

> il faut pouvoir aussi changer les intitulés. Donc désignation, prix, machin, etc. Pas les lignes […] mais seulement les intitulés des colonnes et des lignes.

> C'est bien par contre si la réf il y a un numéro comment on fait ?

> Garde aussi le tableau case tva par taux et si l'utilisateur veux le supprimer faut qu'il puisse le faire

> Faut pouvoir les supprimer les colonne si on veux ensuite oui tu peux coder ça

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot 2 | `git diff --name-only ee50d07` (le lot 1 et la suppression d'un texte fusionnés avant) | 59 |
| fichiers de la branche, contre `main` | `git diff --name-only $(git merge-base origin/main HEAD)` | 80 |
| écrans atteints | `npm run niveau` | 89 |
| suites base et Node des fichiers touchés, première vague | `grep -lE "reglages-du-papier\|allures-documents\|tableau-en-cases\|lire-allure-devis\|devis-pdf\|_allures\|repositories/devis\"\|premiere-page\|logo-pret\|photo-du-devis\|fiches-mode-emploi" scripts/test-*.ts scripts/test-*.mts \| grep -v -- "-e2e\."` | 130 |
| les mêmes, après la seconde revue | la liste précédente, plus `grep -lE "facture-pdf\|document-commun\|premiere-page\|logo-pret\|VisionneusePdf\|visionneuse\|places-du-papier\"\|OutilsDuTexte\|tableau-en-cases\|reglages-du-papier" scripts/test-*.ts scripts/test-*.mts \| grep -v -- "-e2e\."`, sans doublon | 152 |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "<motifs>"`, les 23 motifs ci-dessous | 28 suites |
| ouvertures de pdf.js | `git grep -n "getDocument(" -- src` | 4 (la visionneuse, la première page, deux à la lecture d'une pièce), toutes sans évaluation |
| calculs « sans TVA » écrits à la main | `git grep -n "autoliquidation \|\| enFranchise\|autoliquidation \|\| franchise" -- src` | 3 : le devis et la facture, une fois chacun (`sansTvaDue`) ; l'écran de la facture (hors lot) |
| types `Alignement` | `git grep -n "export type Alignement" -- src` | 1 |

Les 23 motifs navigateur : `acompte-coche, acomptes-notes, anneau-vers-devis, avoir-et-non-payee, corriger-la-facture, devis-client, devis-facture-a-l-encre, devis-refus-a-chiffrer, facture-d-acompte, facture-sans-devis, fiche-client, glisser-ligne-facture, montants-tapes, placer-mon-logo, plafond-des-especes, prix-negatif-partout, tout-telecharger-client, tva-collectee-par-facture, allure-de-mes-devis, apercu-colle, votre-tableau, visionneuse-pdf, marche-arriere`.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la forme en cases (`tableau-en-cases.ts`, migration 0277) | `git grep -n "export type Alignement" -- src` : 1 après correction | `git grep -ln "tableau-en-cases" -- src` : la lecture, le PDF, trois écrans, la miniature | `test-tableau-en-cases` 20 cas ; `test-tableau-en-cases-db` ; `test-migration-0277-base-habitee` 5 cas ; les suites de « Les contrôles » |
| la page du devis en cases (`document-commun.ts`, `devis-pdf.ts`) | `grep -c "cadreEnCases(ctx" src/server/pdf/document-commun.ts` : 2 appels, tous deux avec leur première rangée | `git grep -ln "composerDevisPdf" -- scripts` : 30 suites | les 152 suites ; la forme Cause reste au point près (`test-colonnes-du-devis-pdf`, `test-fiche-chantier-pdf`, `test-mise-en-forme-pdf`, `test-tous-les-pdf`) |
| la réponse « sans TVA » de la facture (`facture-pdf.ts`) | `git grep -n "autoliquidation \|\| enFranchise" -- src` : 0 après correction | `git grep -ln "composerFacturePdf" -- scripts` : 17 suites | les suites de la facture dans les 152 (`test-facture-pdf`, `test-facture-x`, `test-papier-franchise`) |
| le brouillon de la forme (`reglages-du-papier.ts`, `actions.ts`) | `git grep -n "formeQuittee" -- src` : écrite par `avecLaForme` et `aImprimer` seuls | `git grep -ln "reglages-du-papier" -- src` : les écrans de l'allure, Placer, les actions, la photo | `test-reglages-du-papier`, `test-allure-de-la-facture-db`, `test-allure-photo-db` ; suite navigateur `votre-tableau` 17 sur 17 |
| la lecture de la photo (`lire-allure-devis.ts`) | `git grep -n "formeQuittee: null\|formeQuittee:" -- src` : `avecLaForme` et `aImprimer` seuls | `git grep -ln "lireAllureDevis\|reprendreAllureLue" -- src` : l'action de la photo et le service | `test-lecture-allure-devis`, `test-allure-photo-db` ; le vrai modèle : **pas vérifié** (429) |
| la peinture d'un PDF (`premiere-page.ts`, `logo-pret.ts`, `photo-du-devis.ts`, Placer) | `git grep -n "getDocument(" -- src` : 4, sans évaluation | `git grep -ln "logoPret(" -- src` : l'allure, Placer, l'identité (services à la personne) | `test-logo-pdf-au-navigateur` 12 cas, dont la peinture ratée ; `placer-mon-logo` au navigateur ; l'écran de l'identité : **pas regardé**, son geste passe par la même fonction |
| la visionneuse (`VisionneusePdf.tsx`, une option) | `git grep -n "getDocument(" -- src` : 4, toutes sans évaluation | `git grep -ln "VisionneusePdf" -- src` : l'écran des documents | `test-visionneuse-pdf`, au navigateur `visionneuse-pdf` et `marche-arriere` |
| `ALIGNEMENT_CSS` dans les outils du texte (`OutilsDuTexte.tsx`) | `git grep -n 'gauche: "left"' -- src` : 1, la règle | `git grep -ln "OutilsDuTexte" -- src` : « Placer mon logo » | `placer-mon-logo` au navigateur |
| la miniature (`pieces.tsx`) | la seule `Feuille` | `git grep -ln "TableauEnMiniature\|<Feuille" -- src` : `pieces.tsx` et « L'allure de mes devis » | `allure-de-mes-devis`, `apercu-colle`, et le cas « sans couper un mot » |
| la fiche du mode d'emploi | `npx tsx scripts/test-mode-emploi.ts` : chaque preuve relue dans sa source | `git grep -ln "fiches-mode-emploi" -- src` : le mode d'emploi de l'assistant | `npx tsx scripts/test-mode-emploi.ts` : 39 sur 39 ; `npx tsx scripts/engendrer-questions-reponses.ts` : 593 questions |

**Les écrans regardés** (serveur de l'atelier, compte de démonstration, `npm run voir`) : « Votre tableau », « Placer » ouvert depuis lui, « L'allure de mes devis » avec la miniature en cases ; la miniature à 2x, aucun mot coupé. Après la seconde revue, la bande, les mots « case » et « colonne » et la phrase d'après « Valider » sont joués par la suite navigateur, pas regardés en image.

## La revue indépendante

Première revue (skill `revue-des-oublis`, après le premier jet), 17 trouvailles :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les rôles, `scripts/test-acces-roles.ts` | « Votre tableau » ouvert au commercial | fermé ; l'adresse ajoutée à la liste fermée, `scripts/test-acces-roles.ts` ; suite verte |
| « pareils », `AllureClient.tsx` et `reglagesPareils` | « La même chose pour la facture » jamais « pareille » avec un tableau | `factureCommeLeDevis`, `src/lib/reglages-du-papier.ts` ; cas pur et cas navigateur « La même chose pour la facture » |
| le texte « Repris », `lire-allure-devis.ts` | le compte écrit à la main | `ceQuiAEteLu`, `src/lib/tableau-en-cases.ts` (devenue `nomDeLaPartieLue` au lot suivant) |
| la franchise, `formeLue` et `formeDeLAppli` | une colonne de TVA dans un tableau de franchise | `situationOrdinaire` dans la lecture et les écrans ; `test-allure-photo-db.ts`, cas « en franchise » |
| les règles des intitulés, `REGLES` dans `tableau-en-cases.ts` | « Prix total HT » pris pour un prix unitaire, « N° client » pour le numéro | l'ordre des règles, `D_UN_AUTRE` ; `scripts/test-tableau-en-cases.ts`, cas des intitulés |
| le devis signé, `composerLeDevisSigne` (`src/server/repositories/devis.ts`) | il suit la forme posée après l'envoi | gardé, comme le logo et les couleurs : commentaire de `composerLeDevisSigne` ; §786 « Écarté » |
| le toucher, `TableauClient.tsx` | la page ne répondait pas au doigt | `partieSousLeDoigt`, `colonneSousLeDoigt` ; cas navigateur « un intitulé touché SUR LA PAGE » |
| la référence, `appli/soignee/reprendre-son-devis.html` | aucune saisie à la main | écartée : `appli/scripts/reprendre-son-devis/planche.js:348-351` (« le travail n'en a pas, sa case reste vide ») |
| le brouillon de la photo, `lire-allure-devis.ts` | `forme ?? r.forme` implicite | écrit, puis remplacé par `avecLaForme`, `src/lib/reglages-du-papier.ts` |
| le tableau quitté, `AllureClient.tsx` (`tableauQuitte`) | perdu au rechargement | `formeQuittee` dans le brouillon ; cas navigateur après `page.reload` |
| le mode d'emploi, `src/lib/fiches-mode-emploi/reglages.ts` | « Votre tableau » sans fiche | `reglages-allure-tableau` ; `npx tsx scripts/test-mode-emploi.ts` |
| la mémoire, `git diff -- CHANGELOG.md TODO.md` | rien d'écrit pour le lot | `CHANGELOG.md`, `TODO.md`, `PROJECT_STATE.md`, `ARCHITECTURE.md` §786 |
| la migration, `drizzle/0277_le_tableau_en_cases.sql` (0260 à sa livraison, renumérotée à la batterie commune du 28 décembre) | pas éprouvée sur une base habitée | `scripts/test-migration-0277-base-habitee.ts`, 5 cas, rouge quand la contrainte passe à 61 (81 à sa livraison, la borne d'alors) |
| les doublons, `git grep -n "reduce((s, c) => s + c.largeur" -- src` | largeurs, bords, franchise, trois peintres de PDF | `largeurDesColonnes`, `bordsDesColonnes`, `enFranchise` une fois, `peindreLaPremierePage` ; `npx tsx scripts/test-pas-de-doublon.ts` |
| le retour de Placer, `src/app/reglages/documents/allure/placer/page.tsx` | sa flèche ramenait à « L'allure » | `?depuis=tableau`, `placer/page.tsx` ; cas navigateur « Placer le logo et les phrases » |
| les écrans, `npm run voir` | pas regardés | regardés : `npm run voir -- /reglages/documents/allure/tableau`, `/placer?depuis=tableau`, `/reglages/documents/allure` |
| Placer depuis le tableau, `scripts/test-votre-tableau-e2e.ts` | pas éprouvé | cas navigateur : `ensemble` vrai, la flèche, une page neuve |

Seconde revue (même skill, sur les corrections), 15 trouvailles et une de « ce qu'elle n'a pas pu vérifier » :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le document de retour, `ls docs/lot-tableau-en-cases.md`, `node scripts/verifier-memoire.mjs` | absent, quatre renvois morts | ce fichier ; sa forme relue par `manquesDuDocument` (`scripts/_document-de-retour.mjs`) |
| ce que la photo compte, `sed -n 105,131p appli/scripts/reprendre-son-devis/composer.mjs` | la forme de l'appli, pas son devis | `ceQuiAEteLu(lu)`, `src/lib/tableau-en-cases.ts` (devenue `nomDeLaPartieLue` au lot suivant) ; cas pur rouge quand il compte `formeLue` (« 4 cases » au lieu de 3) |
| pdf.js ailleurs, `git grep -n 'getDocument(' -- src` | la visionneuse évaluait ; « quatre copies » sans commande | `isEvalSupported: false`, `src/app/documents/pdf/VisionneusePdf.tsx` ; §786 corrigé : `git grep -n "getDocument(" 903e260 -- src` (3) |
| les mots de la planche, `appli/scripts/reprendre-son-devis/planche.js:388` et `composer.mjs:182` | « La colonne » partout ; rien après « Valider » | `MOT_DE_LA_PARTIE` et `tableau-valide`, `TableauClient.tsx` ; cas navigateur, rouges sous mutation |
| ce qui lui était renvoyé, `sed -n 106,115p docs/lot-planche-reprendre-son-devis.md`, `planche.js:476` | la rangée d'exemple et la référence tapée | la rangée codée (`exemple` de la trace, `exempleDeLaColonne`) ; la référence écartée : `planche.js:348-351`, sa raison corrigée dans `TODO.md` |
| la mémoire, `sed -n 45167,45171p ARCHITECTURE.md` | §786 et `TODO.md` se contredisaient sur le devis signé | une seule réponse : il suit la forme du jour, `composerLeDevisSigne` ; la ligne de `TODO.md` retirée |
| la forme quittée, `git grep -n 'formeQuittee' -- src` | écrite deux fois, hors de `src/lib` | `avecLaForme`, `src/lib/reglages-du-papier.ts` ; `scripts/test-tableau-en-cases-db.ts` l'emploie |
| le régime de TVA, `git grep -n 'situationOrdinaire(sansTva' -- src` | trois copies | `situationOrdinaire(regimeTva)`, `src/lib/tableau-en-cases.ts` |
| le `catch` du logo, `git show HEAD:src/components/atlas/logo-pret.ts` | toute erreur dite « ne s'ouvre pas » | `PdfQuiNeSOuvrePas`, `src/components/atlas/premiere-page.ts` ; cas navigateur de la peinture ratée, rouge quand le `catch` reprend tout |
| « Valider » sans changement, `sed -n 458,471p scripts/test-reglages-du-papier.ts` | un brouillon qui ne garde que le tableau quitté | gardé, comme un texte supprimé (§785) ; épinglé : `documentsAValider(quitte)` dans `scripts/test-reglages-du-papier.ts` |
| le code mort, `git grep -n 'SITUATION_ORDINAIRE' -- src` | la constante, sans lecteur | supprimée ; `npx tsx scripts/test-pas-de-code-mort.ts` |
| les appelants, `git grep -n 'logoPret(' -- src` | pas écrits joués | « Ce que chaque modification peut casser ailleurs » ; les 152 suites de « Les inventaires », `npx tsx scripts/<suite>.ts` une à une |
| la somme des largeurs, `git grep -n 'reduce((s, c) => s + c.largeur' -- src` | écrite à la main | `largeurDesColonnes({ colonnes: ramenees })`, `src/lib/tableau-en-cases.ts` |
| le type de la trace, `sed -n 413,421p src/server/pdf/document-commun.ts` | copié dans l'écran et la suite | `NonNullable<TraceDocument["parties"]>[number]`, `TableauClient.tsx` et `scripts/test-votre-tableau-e2e.ts` |
| la facture, `git grep -n 'autoliquidation \|\| enFranchise' -- src` | « sans TVA » trois fois | `sansTvaDue`, `src/server/pdf/facture-pdf.ts` |
| ce qu'elle n'a pas pu vérifier | « N° TVA » seul | joué : `rangerLIntitule("cases", "N° TVA")` rendait `numero` (la normalisation garde « ° ») ; `D_UN_AUTRE` corrigé, quatre graphies dans `scripts/test-tableau-en-cases.ts` |

## La mesure

- trouvé par la revue : 33
- trouvé par le patron après livraison : 0

## Les contrôles

- Base montée (`source scripts/monter-base-locale.sh`) ; les suites base une à une, jamais deux à la fois.
- Première vague : 130 suites sur 130 vertes.
- Seconde vague, après les corrections : 152 suites sur 152 vertes, une à une (`npx tsx scripts/<suite>.ts`, la liste de « Les inventaires »).
- Suite navigateur `votre-tableau` contre le serveur de l'atelier : 17 sur 17.
- Suites navigateur par le banc (`npm run test:e2e -- --seulement "<les 23 motifs>"`, base de l'atelier rensemencée) : « 28/28 suites réussies. », dont `votre-tableau`, `placer-mon-logo`, `allure-de-mes-devis`, `apercu-colle`, `visionneuse-pdf` et `marche-arriere`.
- Mutations, chacune vue rouge par son propre contrôle puis le code remis : `D_UN_AUTRE` retiré ; l'ancien ordre des règles ; « N° TVA » (l'ancienne règle) ; `aImprimer` qui garde la forme quittée ; `factureCommeLeDevis` sans la reprise ; la page de la photo sur fond transparent ; la contrainte de la migration à 81 ; le toucher de la page retiré ; `formeDeLAppli()` sans situation ; le retour de Placer forcé ; l'action qui oublie la forme quittée ; l'ancienne règle « pareils » ; la photo lue hors de son régime ; la miniature qui coupe les mots ; le compte sur la forme de l'appli ; `avecLaForme` qui perd le tableau au second « Garder la forme Cause » ; l'exemple de la trace faux ; la bande sans exemple ; tout appelé « colonne » ; la phrase d'après « Valider » cachée ; le `catch` du logo qui reprend tout.
- `npx tsc --noEmit -p .` : vert. `npx eslint` sur les fichiers de `src/` touchés : 0 erreur, les 10 avertissements `<img>` de `PlacerClient.tsx`, déjà là.
- Règles : `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-couches`, `test-aucune-fleche`, `test-nom-cause`, `test-une-seule-recherche`, `test-chiffre-dans-la-case`, `test-mode-emploi` (39), `test-todo-sans-titre-menteur` : verts. `garde-tirets` et `garde-doublons` sur chaque fichier changé : rien.
- La consigne `tableau` sur un vrai modèle : **pas vérifiable ICI** (OpenAI : 429, `credit_balance_exhausted`) ; `npx tsx scripts/eprouver-tableau-de-la-photo.mts` sur son espace (trois devis inventés).

## Ce qui reste ouvert

- **À lui** : la batterie (`npm run verifier:avant-livraison`), puis `main`.
- **À lui, sur son espace** : `npx tsx scripts/eprouver-tableau-de-la-photo.mts` et `npx tsx scripts/eprouver-phrases-de-la-photo.mts`.
- ~~**À lui** : ses coordonnées au pied de la dernière page du devis en cases seulement.~~ Au bas de chaque page depuis le lot suivant (`poserLeBasDePage`, `docs/lot-ce-qui-manquait.md`).
- **À dessiner d'abord** : la référence tapée à la main sur une ligne ; la facture en cases.
- ~~**Après la relecture des consignes** : l'étape « Lu », son devis donné avec chaque partie encadrée.~~ Faite au lot suivant (`SaPageLue`, `docs/lot-ce-qui-manquait.md`).
