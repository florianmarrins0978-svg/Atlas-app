# La photo d'un devis ne pose plus l'identité d'une autre entreprise

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

17 décembre 2026. Troisième lot de `docs/lot-corrections-a-la-racine.md`.

## La demande

> « Oui corrige à la racine, Et s'il y a d'autres problèmes, corrige-les. N'attends pas que je te demande de les corriger. »

Puis, pendant le lot :

> « Une nouvelle règle est en vigueur , chaque correction doit être jouer dans une base et testé avant d'être valider, aucun rustine accepter, tout doit être corriger à la racine ! Chaque correction doit être contrôler pour vérifier que rien n'a été casser ailleurs ! Tout doit être vérifier et jamais inventer !! »

Et, devant la question de la planche pour l'accent et le papier :

> « Montre moi des exemple que je comprenne bien, Photo pas besoin de planche »

Puis, après le récapitulatif qui mettait trois défauts de côté :

> « Fait les corrections »

Puis, sur la question du bas de page :

> « La 1 avec la possibilité de tout modifier ou supprimer »

La photo continue donc de reprendre le bas de page. Tout ce qu'elle pose se modifie ou s'éteint déjà dans ses réglages, sans code de plus : chaque mention a son interrupteur et sa valeur sur « Ce qui s'imprime » (`src/app/reglages/documents/conditions/ConditionsClient.tsx:233` pour le bas de page, éteint il vaut `null`), regardé avec `npm run voir -- /reglages/documents/conditions` ; les couleurs et la police sur « L'allure de mes devis ».

Les exemples étaient pour cette question. « Photo pas besoin de planche » est lu comme : corriger le papier et l'accent sans planche. S'il voulait dire « laisse tomber », la correction se retire d'un commit.

Le défaut corrigé vient de `TODO.md` (16 décembre 2026), relevé par le banc de la photo sur 25 vrais documents (`docs/essais-photo-reprend-le-logo.md` §5) : 8 bas de page portaient le SIRET, l'adresse ou le RCS du document photographié, 5 lignes de paiement un IBAN, et la photo les écrivait dans ses réglages.

## Le verdict

| | Verdict | Fichier |
|---|---|---|
| Un IBAN lu sur la photo | **n'entre plus nulle part** : seul le virement se range dans ses moyens de paiement | `lire-allure-devis.ts`, `modalites-paiement.ts` |
| Des moyens de paiement hors de ses trois choix (« Carte bancaire », « Espèces » seules) | **ne s'écrivent plus**, ni par la photo, ni par l'assistant, ni par une porte future ; l'écran et l'assistant le disent | `conditions-documents.ts` |
| Le SIRET, l'adresse, le RCS, une forme de société d'un autre au bas de page | **ne s'écrivent plus**, et l'écran le dit | `lire-allure-devis.ts` |
| La mention de franchise lue sur la photo (293 B, ou celle du CIBS) | **ne s'écrit plus** : elle suit son réglage de TVA | `franchise-tva.ts` |
| « Page 1 », « Signature » pris pour un bas de page | **tombent sans bruit** | `lire-allure-devis.ts` |
| Trouvé en chemin : une pièce importée en franchise, datée de 2027 | **son HT n'aurait plus été lu** : la lecture ne cherchait que « 293 B ». Corrigé | `import-pieces.ts` |
| Le papier blanc d'une photo, lu crème ou gris | **ne repeint plus ton fond** : la photo ne pose qu'un fond sombre, tu gardes le tien | `allure-documents.ts` (`fondClair`), `lire-allure-devis.ts` |
| Un accent trop pâle pour écrire « CLIENT », « LIEU DES TRAVAUX », la remise et le tampon | **se fonce jusqu'à se lire** (s'éclaircit sur un fond sombre), sa teinte gardée, et l'écran le dit ; aucune des paires que l'écran te propose ne bouge | `allure-documents.ts` (`accentLisible`) |
| Trouvé par la seconde revue : l'encre de tes documents sur un fond vif ou moyen (vert vif, gris moyen) | **prend la plus lisible des deux** : l'ancienne règle posait l'encre claire sur un vert vif (contraste 1,2). Aucune teinte proposée ne change d'encre | `allure-documents.ts` (`fondClair`) |
| Trouvé par la seconde revue : un accent blanc lu sur du blanc ; une couleur de planning noire sur une apparence sombre | **se corrigent** : la règle des chartes s'arrêtait au premier pas. Les huit chartes ne changent pas d'un caractère | `chartes.ts` (`detacher`) |
| « Repris : vos couleurs » quand seul l'accent était pris | **dit ce qui a été pris** : « votre couleur d’accent », « votre fond de page », ou « vos couleurs » | `lire-allure-devis.ts` |
| Les trois imports morts du PDF | **retirés** | `document-commun.ts` |
| Sur ton « Fait les corrections » : l'écran de l'allure promettait « Émetteur » en couleur d'accent, que le devis n'imprime plus depuis le 25 août | **dit « Client » et « Lieu des travaux »**, aux mêmes places | `AllureClient.tsx`, `pieces.tsx` |
| La batterie | **verte**, jouée le 20 décembre avec les acomptes et les petits défauts : 742 suites base, 262 suites navigateur | `docs/lot-batterie-commune-20-decembre.md` |

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `npm run niveau` (« fichier(s) dans ce lot »), recompté après le dernier commit | 35 |
| écrans atteints | `npm run niveau` | 87 ; celui de la photo : `/reglages/documents/allure` ; celui des pastilles : `/reglages/documents/conditions` |
| points d'entrée atteints | `npm run niveau` | 175, par `src/lib/civilite.ts` (un mot `export` ajouté) ; 112 par `document-commun.ts` |
| écritures des moyens de paiement en base | `git grep -n "moyensPaiement:" -- src/server/repositories`, puis `src/server/repositories/entreprises.ts:323` lu | 6 : `mettreAJourEntreprise`, par `normaliserConditions` (la photo, l'assistant, les pastilles) ; la création du compte, déjà fermée par `estUnMoyenAccepte` (`creation-compte.ts:167`) ; 4 copies de la valeur de l'entreprise sur un devis ou une facture (`devis.ts:297`, `:744`, `factures.ts:2135`, `:2162`) |
| lectures d'un texte de moyens de paiement | `git grep -nE "virement" -- 'src/lib/*.ts' 'src/server/*.ts'`, puis lecture | 1 : `modalites-paiement.ts:106` ; les autres lignes sont des libellés ou la banque |
| emplois de `moyenAccepteLu` | `git grep -n "moyenAccepteLu(" -- src scripts` | 6 : sa définition, `normaliserConditions`, l'assistant, la photo, 2 dans sa suite |
| emplois de `citeLaFranchise` | `git grep -n "citeLaFranchise(" -- src scripts` | 8 : sa définition, l'import des pièces, la photo, 5 dans `test-mention-franchise` |
| détections de la franchise hors de `franchise-tva.ts` | `git grep -nE "293" -- 'src/*.ts' 'src/*.tsx'`, puis lecture | 0 : les autres lignes sont des textes d'aide et la phrase elle-même |
| fichiers qui importent `modalites-paiement` | `git grep -lE "(lib/\|\./\|\.\./)modalites-paiement\"" -- src` | 15 |
| fichiers qui importent `conditions-documents` | `git grep -lE "(lib/\|\./\|\.\./)conditions-documents\"" -- src` | 15 |
| fichiers qui importent `import-pieces` | `git grep -lE "(lib/\|\./\|\.\./)import-pieces\"" -- src` | 10 |
| fichiers qui importent `franchise-tva` | `git grep -lE "(lib/\|\./\|\.\./)franchise-tva\"" -- src` | 22 |
| fichiers qui importent `civilite` | `git grep -lE "(lib/\|\./\|\.\./)civilite\"" -- src` | 72 |
| emplois de `TELEPHONE` et `EMAIL` | `git grep -nE '\b(TELEPHONE\|EMAIL)\b' -- src` | 12 lignes : 6 dans `coordonnees-dictees.ts`, 3 dans `lire-allure-devis.ts`, 3 dans `import-pieces.ts`, qui a sa propre règle (voir « Ce qui reste ouvert ») |
| listes des mots d'une voie | `git grep -lnE "boulevard" -- src`, puis lecture | 3 : `VOIES` (`import-pieces.ts:150`, reprise ici), `EST_UNE_VOIE` (`commune-adresse.ts`), une table d'abréviations (`import-tableau.ts:491`, autre contrat) |
| copies de `normalize("NFD")` dans `src/lib` | `git grep -c 'normalize("NFD")' -- 'src/lib/*.ts' 'src/lib/**/*.ts'` | 39 fichiers, comme avant le lot : la photo reprend `normaliserPourRecherche` |
| appels de `detacher` | `git grep -n "detacher(" -- src` | 13 lignes : sa définition, 9 dans `chartes.ts`, `couleurs-planning.ts:122`, `jours-d-ecole.ts:228`, `accentLisible` |
| lecteurs de l'encre et du « clair » | `git grep -n "fondClair(\|encreSurFond(" -- src` | 7 lignes : l'aperçu de l'écran (`pieces.tsx:300`), le PDF (`document-commun.ts:178`), la photo (`lire-allure-devis.ts:211`), et 4 dans `allure-documents.ts` lui-même |
| fichiers qui importent `chartes` | `git grep -lE "(lib/\|\./\|\.\./)chartes\"" -- src` | 22 |
| lecteurs d'IA qui écrivent dans l'entreprise | `git grep -ln "mettreAJourEntreprise" -- src/server/ai` | 1 : la photo de l'allure |
| suites base rejouées | `git grep -lE "declarerLEcriture\|normaliserConditions\|moyensPaiement\|…\|regler_documents" -- 'scripts/test-*.ts'` (19 motifs) : 123 ; plus les 49 du premier tour ; plus 11 gardes ; sans les `-e2e` | 141, toutes vertes, base montée ici, sous `atlas_app` ; puis 24 rejouées sur le code final (`git grep -lE "modalites-paiement\|conditions-documents\|lire-allure-devis\|informations/actions\|recherche-client" -- 'scripts/test-*.ts'`) : 24 vertes ; puis, après la correction du papier et de l'accent, toutes celles qui atteignent les fichiers touchés, de proche en proche par les imports (`src/lib/chartes.ts`, `src/lib/allure-documents.ts`, `src/server/ai/services/lire-allure-devis.ts`), sans les `-e2e` : 277, toutes vertes, base montée ici |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "…"` (16 motifs : les 11 du premier tour, plus le compte, l'import des pièces, l'assistant, la fiche d'informations) | 16, « 16/16 suites réussies » ; puis, sur le code final, les 29 motifs des suites navigateur qui atteignent `chartes.ts`, `allure-documents.ts` et `lire-allure-devis.ts` : 30 retenues (« fiche-client-e2e » attrape aussi `test-retour-fiche-client-e2e`), « 30/30 suites réussies » |
| le geste à l'écran | `npx tsx scripts/eprouver-photo-du-devis.mts` | 11 constats, « ✅ 0 échec » (quatre photos, la base relue après chacune) ; puis, sur le code final, 14 constats sur cinq photos, « ✅ 0 échec », l'écran disant « Repris : votre couleur d’accent » ; et l'écran de l'allure regardé (`npm run voir -- /reglages/documents/allure --large`) : l'accent ajusté s'y peint, ton fond reste le tien |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `moyenAccepteLu` range un texte dans l'un de ses trois choix, ou dans aucun (`src/lib/modalites-paiement.ts:100`) ; un autre moyen (carte, prélèvement…) dans le texte donne aucun, pour ne pas lui retirer en silence ce qu'il accepte | une autre lecture d'un texte de moyens : `git grep -nE "virement" -- 'src/lib/*.ts' 'src/server/*.ts'` : aucune | `git grep -n "moyenAccepteLu(" -- src scripts` : 6 | `npx tsx scripts/test-modalites-paiement.ts` : rouge avant (la fonction n'existait pas), 0 échec après, 14 textes et les 3 valeurs |
| `normaliserConditions` n'écrit pas un moyen de paiement hors des trois choix ; `null` et `""` passent tels quels (`src/lib/conditions-documents.ts:188`) | une porte qui écrirait les moyens sans elle : `git grep -n "moyensPaiement:" -- src/server/repositories` : la création du compte, déjà fermée (`creation-compte.ts:167`), et les copies figées sur un devis ou une facture | `git grep -n "normaliserConditions(" -- src` : sa définition et `mettreAJourEntreprise` ; `git grep -lE "(lib/\|\./\|\.\./)conditions-documents\"" -- src` : 15 | `npx tsx scripts/test-conditions-documents.ts` : 1 rouge avant, 0 après ; l'ancien cas « `"   "` reste allumé » passe toujours. Une valeur libre d'AVANT reste en base et s'affiche en pastille de plus (`ConditionsClient.tsx:197`) : pas vérifié à l'écran sur une telle valeur |
| l'assistant refuse un moyen hors des trois choix, en les nommant, au lieu d'annoncer « appliqué » (`src/app/chantiers/[id]/informations/actions.ts:948`) ; sa consigne nomme les trois valeurs, tirées de la liste (`assistant-service.ts:151`) | un autre geste de l'assistant qui écrit un réglage : `git grep -n "mettreAJourEntreprise" -- 'src/app/chantiers/[id]/informations/actions.ts'` : un seul appel, celui-ci (`:966`) | `git grep -n "regler_documents" -- src` : la liste des gestes, la consigne, l'action | `npx tsx scripts/test-agent-gestes.ts` : 1 rouge avant, 36 sur 36 après ; et rouge de nouveau, la correction retirée (fichiers remis à `HEAD`, puis restaurés et comparés par `cmp`) |
| la photo range les moyens lus, et dit quand elle ne peut pas (`src/server/ai/services/lire-allure-devis.ts:231`) ; le bas de page refuse les coordonnées d'une entreprise (`:125` à `:152`) et la franchise (`:239`) | un autre lecteur qui écrit dans ses réglages : `git grep -ln "mettreAJourEntreprise" -- src/server/ai` : 1, celui-ci. L'attestation décennale range ce qu'elle a lu à part (`src/server/repositories/entreprises.ts:415`) ; le calendrier de l'école est rendu à l'écran sans écriture (`src/app/reglages/actions.ts:900`) | `git grep -n "lireReponseAllure(" -- src scripts` : 13 ; `git grep -n "reprendreAllureLue(" -- src scripts` : 3 | `npx tsx scripts/test-lecture-allure-devis.ts` : 4 rouges avant, 0 après ; `npx tsx scripts/test-allure-photo-db.ts` sous `atlas_app` : 3 rouges sur 6 sans la correction, 6 sur 6 avec (12 sur 12 sur le code final) ; le geste : 14 constats sur 5 photos, « ✅ 0 échec » |
| la liste des voies (`VOIES`, `import-pieces.ts:150`) et les formes de société (`FORMES_DE_SOCIETE`, `civilite.ts:346`) exportées, reprises au lieu d'une copie | `git grep -lnE "boulevard" -- src` : une seconde liste des voies, `EST_UNE_VOIE` de `commune-adresse.ts`, préexistante (voir « Ce qui reste ouvert ») | `git grep -nw "VOIES" -- src/lib/import-pieces.ts src/server` : l'import (3 lignes), la photo ; `git grep -nw "FORMES_DE_SOCIETE" -- src` : la civilité, la photo | seul le mot `export` change : `npx tsx scripts/test-import-pieces.ts`, `npx tsx scripts/test-civilite.ts`, `npx tsx scripts/test-rapport-civilite-pdf.ts` dans les 141, verts ; `npx tsc --noEmit` : 0 erreur |
| `citeLaFranchise` reconnaît la franchise (`src/lib/franchise-tva.ts:43`), confrontée aux deux phrases que Cause imprime ; l'import des pièces l'emploie au lieu de « 293 B » seul (`src/lib/import-pieces.ts:689`) | `git grep -nE "293" -- 'src/*.ts' 'src/*.tsx'` : aucune autre détection | `git grep -lE "(lib/\|\./\|\.\./)import-pieces\"" -- src` : 10, dont l'écran `/clients/importer` | `npx tsx scripts/test-mention-franchise.ts` et `npx tsx scripts/test-import-pieces.ts` : rouges avant (un cas de 2027), verts après ; `test-importer-pieces-e2e` : vert, dans les 16 |
| `normaliserPourRecherche` reprise pour retirer les accents, au lieu d'une quarantième copie (`modalites-paiement.ts:103`) | `git grep -c 'normalize("NFD")' -- 'src/lib/*.ts' 'src/lib/**/*.ts'` : 39 fichiers, déjà relevés (`docs/doublons-et-rustines.md`, « Textes et imports ») | `git grep -lE "(lib/\|\./\|\.\./)recherche-client\"" -- src` : 15 | `recherche-client.ts` n'est pas touchée ; les 24 suites rejouées sur le code final, vertes |
| l'écriture des réglages de la photo sort de l'action dans `reprendreAllureLue` (`lire-allure-devis.ts:306`) ; `declarerLEcriture` reste dans l'action (`src/app/reglages/documents/actions.ts:666`) | une copie du corps déplacé : `git grep -n "aDesConditions" -- src` : 2 lignes, toutes deux dans `reprendreAllureLue` | `git grep -n "reprendreAllureLue(" -- src scripts` : 3 | `npx tsx scripts/test-ecritures-declarees.ts` : 2 rouges quand l'appel était dans le service (trouvé par la revue), tous les cas passent après ; `npx tsx scripts/test-allure-photo-db.ts` : 6 sur 6, puis 12 sur 12 sur le code final |
| `TELEPHONE` et `EMAIL` exportés de `src/lib/coordonnees-dictees.ts:63` et `:66` | `git grep -nE "const TELEPHONE" -- src` : 2, celle-ci et `import-pieces.ts:204`, préexistante | `git grep -l 'coordonnees-dictees' -- src scripts` : 6 | `npx tsx scripts/test-coordonnees-dictees.ts` : vert. L'écran `/chantiers/nouveau` : pas vérifié à l'écran ; seul le mot `export` change |
| trois imports morts retirés de `src/server/pdf/document-commun.ts` | `npx eslint src` : 0 import inutilisé restant | `git grep -l 'pdf/document-commun' -- src scripts` : 19 ; 112 points d'entrée | `npx tsc --noEmit` : 0 erreur ; les suites PDF (`ls scripts/test-*pdf*.ts`) dans les 141 : vertes ; `test-visionneuse-pdf-e2e`, `test-envoyer-en-pdf-e2e` : verts, dans les 16 |
| `fondClair` (`src/lib/allure-documents.ts:352`) sort d'`encreSurFond` (`:338`), puis se mesure au contraste des chartes : le fond où l'encre sombre se lit mieux que la claire. L'ancienne luminosité pesée à part (0,299, 0,587, 0,114, seuil 150) est retirée | une autre façon de dire « clair » pour un document : `git grep -n "0.587" -- src` : une, `redresser-ticket.ts:516`, qui pèse les pixels d'une photo de ticket, autre contrat | `git grep -n "fondClair(\|encreSurFond(" -- src` : l'aperçu (`pieces.tsx:300`), le PDF (`document-commun.ts:178`), la photo (`lire-allure-devis.ts:211`) | `npx tsx scripts/test-allure-documents.ts` : rouge avant sur `#00ee00` (encre claire, 1,43 contre 11,61), vert après. Mesuré sur 5 832 fonds : 1 652 changent d'encre, tous pour une plus lisible, le pire passe de 1,24 à 4,08 ; aucune des teintes proposées ni des fonds de charte ne change. `npx tsx scripts/test-allure-pdf.ts`, `npx tsx scripts/test-fond-sur-quelles-pages-pdf.ts` : verts |
| `accentLisible` (`src/lib/allure-documents.ts:374`) et son seuil `CONTRASTE_ACCENT_MINIMAL` (`:214`), calculé sur les paires que l'écran propose | une autre correction d'accent : `git grep -n "accentLisible(" -- src` : la photo seule ; le nuancier n'y passe pas, c'est sa décision | `git grep -n "accentLisible(" -- src scripts` : 7 lignes | `npx tsx scripts/test-allure-documents.ts` : 3 rouges avant, puis la grille de 11 fonds sur 12 accents, rouge avant (`#ffffff` sur `#ffffff`), vert après ; aucune paire proposée ne bouge |
| `detacher` ne lit plus sa borne que du côté où il va (`src/lib/chartes.ts:268`) | la même boucle ailleurs : `git grep -n "i \* 0.005" -- src` : 1, la sienne | `git grep -n "detacher(" -- src` : 13 lignes ; `git grep -lE "(lib/\|\./\|\.\./)chartes\"" -- src` : 22 fichiers | l'ancienne et la nouvelle comparées sur 131 072 appels (4 096 couleurs, les 8 chartes, deux seuils, deux sens) : 16 changent, tous du noir ou du blanc purs ; les 8 chartes rendent les mêmes variables au caractère près. `npx tsx scripts/test-chartes-lisibles.ts` : 17 sur 17 |
| la photo ne pose qu'un fond sombre (`lire-allure-devis.ts:211`), l'accent se mesure à l'écriture contre le fond qui s'imprimera (`:324`), les réserves deviennent une liste (`:69`, composée à `:382`), et « Repris » dit ce qui a été pris (`:364`) | `git grep -n "\.reserve\b" -- src/app/reglages/documents` : l'écran (`AllureClient.tsx:149` et `:262`), qui lit la phrase composée ; son type ne change pas (`actions.ts:643`) | `git grep -n "reprendreAllureLue(" -- src scripts` : 3 | `npx tsx scripts/test-lecture-allure-devis.ts` : 10 rouges avant, 0 après ; `npx tsx scripts/test-allure-photo-db.ts` : 2 rouges sur 9, puis 1 sur 12 (le libellé), 12 sur 12 après ; le geste : 14 constats, « ✅ 0 échec » |
| l'écran de l'allure ne promet plus « Émetteur » : l'aide de l'accent dit « Les intitulés « Client » et « Lieu des travaux », et la remise quand il y en a une. » (`src/app/reglages/documents/allure/AllureClient.tsx:549`), l'aperçu « CLIENT et LIEU DES TRAVAUX » (`src/app/reglages/documents/pieces.tsx:431`), aux mêmes places ; deux commentaires suivent (`document-commun.ts:102`, `eprouver-photo-du-devis.mts:175`) | un autre texte qui promet « Émetteur » : `git grep -n -i "émetteur" -- 'src/*.tsx' 'src/*.ts'` : 4 lignes, trois commentaires du devis et « vos documents n'ont pas d'émetteur » (`IdentiteClient.tsx:359`), qui parle du nom de l'entreprise, juste | `git grep -n "CLIENT et LIEU\|Lieu des travaux »" -- src` : 3 lignes, l'aide et l'aperçu ; l'écran `/reglages/documents/allure` | les 9 suites navigateur qui ouvrent `/reglages/documents` (`npm run test:e2e -- --seulement "…"`) : « 9/9 suites réussies » ; l'écran regardé avec `npm run voir -- /reglages/documents/allure --large` : les deux phrases à leur place |

Et partout : `npx tsc --noEmit` à 0 erreur, `npx eslint --max-warnings 0` sur les 19 fichiers de code du lot sans un avertissement, `npx tsx scripts/test-couches.ts`, `npx tsx scripts/test-pas-de-pansement.ts`, `npx tsx scripts/test-pas-de-code-mort.ts`, `npx tsx scripts/test-pas-de-doublon.ts`, `npx tsx scripts/test-aucun-tiret.ts` verts, `npm run verifier:memoire` « cohérente ».

## Ce qui a été fait autrement

| | Pourquoi |
|---|---|
| les moyens de paiement ne sont plus « filtrés » : ils sont **rangés** dans l'un de tes trois choix | ta décision du 18 septembre (trois choix, jamais un champ libre) n'était tenue que par les pastilles. Filtrer l'IBAN laissait passer « Chèque à l'ordre de Les Jardins du Val ». Ranger ferme la porte entière, pour toutes les portes |
| la règle vit dans `normaliserConditions`, pas dans la photo | c'est là que tout s'écrit. Une porte ajoutée demain la suit sans qu'on y pense |
| `estUneEntreprise` n'est pas reprise pour le bas de page | elle est faite pour un NOM : sa liste porte « sa », « ei », « entreprise », et « à bientôt pour sa réalisation » serait tombé. Seules les formes juridiques, en capitales, sont reprises |
| `communeDeLAdresse` n'est pas reprise pour le code postal | faite pour un champ d'adresse, elle rend le dernier morceau après une virgule : « Merci, à bientôt » y aurait une commune |
| le geste joué sur le serveur de développement | la version bâtie refuse, à raison, un modèle détourné vers une adresse d'essai (`src/server/env.ts:673`) |
| le papier n'est pas blanchi avant la lecture, comme le banc le proposait | il faut d'abord trouver la feuille, ce qui échoue sur une table claire (`docs/essais-photo-reprend-le-logo.md`, étape 3), et cela changerait la lecture de tout le reste. La photo ne pose qu'un fond sombre : un fond clair n'est simplement pas repris |
| un fond clair teinté exprès (une page rose pâle) n'est pas repris non plus | sur une photo, une feuille rose pâle et une feuille blanche sous une lampe chaude ont la même couleur. Les reconnaître à leur couleur demanderait un seuil inventé. Une seule des 26 pages essayées en portait un ; tu le choisis au nuancier, alors que l'erreur inverse repeindrait tous tes devis |
| l'encre et le sens de l'accent se mesurent au contraste des chartes, pas par une luminosité pesée à part | la même mesure que le seuil : deux façons de dire « clair » donnaient l'encre claire sur un vert vif, et un accent qui s'éclaircissait sans jamais pouvoir se lire |
| l'accent n'est pas foncé jusqu'aux 3 pour 1 de la norme | ton doré sur ton papier est à 2,9 : il aurait été foncé. Le seuil est le plus faible contraste que l'écran te propose déjà (le doré sur le gris clair, 2,5), calculé, pas choisi (`CONTRASTE_ACCENT_MINIMAL`) |
| l'accent se mesure à l'écriture, pas à la lecture | seule l'écriture connaît le fond qui s'imprimera (le tien, puisque le papier ne se reprend pas). La lecture rend donc ses réserves en liste, et la phrase de l'écran se compose là (`reserves`) |
| le cas de l'assistant groupe ses deux propositions en une confirmation | la suite est au plafond du limiteur (30 par minute) ; une de plus faisait rougir un test voisin. Préexistant, inscrit dans `TODO.md` |

## La revue indépendante

Un second agent a relu le lot avec la méthode `revue-des-oublis` (`.claude/skills/revue-des-oublis/SKILL.md`), sans mes conclusions. Quatorze trouvailles.

| Cherché | Trouvé | Ce que la session en a fait |
|---|---|---|
| les gardes qui lisent le code source, `npx tsx scripts/test-ecritures-declarees.ts` | F1 : `declarerLEcriture` déplacé dans un fichier qui n'est pas une action, 2 cas en échec | **vrai, corrigé** : l'appel revient dans l'action (`src/app/reglages/documents/actions.ts:666`) ; la suite passe. Leçon : choisir les suites aussi par ce qu'elles LISENT, pas seulement par ce qu'elles importent |
| sa décision du 18 septembre, `src/lib/modalites-paiement.ts:40` à `:80` | F2 : les moyens de paiement écrits en texte libre, contre ses trois choix | **vrai, corrigé** : `moyenAccepteLu` (`modalites-paiement.ts:100`), la porte dans `normaliserConditions` (`conditions-documents.ts:188`) |
| un nom d'entreprise au bas de page, `src/server/ai/services/lire-allure-devis.ts:125` | F3 : « Les Jardins du Val vous remercient » passe encore | **en partie** : une forme de société en capitales est refusée (`lire-allure-devis.ts:151`). Un nom nu ne se reconnaît pas : **question à toi**, voir « Ce qui reste ouvert » |
| les autres portes qui écrivent les moyens, `git grep -n "moyensPaiement" -- src/app` | F4 : l'assistant (`regler_documents`) écrit les moyens sans règle | **vrai, corrigé** : un refus qui nomme les trois choix (`informations/actions.ts:948`), la consigne (`assistant-service.ts:151`). Le bas de page de l'assistant n'est pas touché : ce sont tes mots dictés, que tu confirmes |
| ce que d'anciennes photos ont déjà écrit, `src/app/reglages/documents/conditions/ConditionsClient.tsx:197` | F5 : un IBAN ou une adresse d'un autre déjà en base | **vrai, pas corrigé par une migration** : rien ne distingue ton IBAN de celui d'un autre. Inscrit dans `TODO.md` ; à regarder sur ton écran des conditions |
| le geste, `ls scripts/eprouver-*.mts` | F6 : le geste joué une fois n'était pas rejouable | **vrai, corrigé** : `scripts/eprouver-photo-du-devis.mts`. Pas dans la batterie : le fournisseur d'essai ne lit pas d'image (`src/server/ai/providers/llm/fabrique.ts:69`) |
| les copies, `docs/doublons-et-rustines/inventaire-B.md:48` lu | F7 : `nombre` recopié dans trois lecteurs, et une seconde règle du téléphone dans `import-pieces.ts:204` | **écarté pour `nombre`** : déjà inventorié (A24), il part avec la vague des doublons. **Le téléphone** : préexistant, ajouté à l'inventaire (`docs/doublons-et-rustines.md`, « Textes et imports ») |
| le reste du banc, `docs/essais-photo-reprend-le-logo.md` §5 | F8 : l'accent illisible, le papier crème | **vrai, corrigé** sur ta réponse « Photo pas besoin de planche » : `fondClair` et `accentLisible` (`src/lib/allure-documents.ts:352` et `:374`), mesurés à l'écriture (`reprendreAllureLue`). La seconde revue, ci-dessous, a trouvé onze défauts dans cette correction |
| les règles déjà dans le dépôt, `git grep -lnE "boulevard" -- src` | F9 : listes recopiées (voies, sociétés, franchise) | **corrigé** : `VOIES`, `FORMES_DE_SOCIETE`, `citeLaFranchise` repris. `estUneEntreprise` et `communeDeLAdresse` écartés, raisons au code (`lire-allure-devis.ts:145` et `:149`) |
| `node -e` sur le motif des voies, « 12 av. Foch » | F10 : « av. » ne se reconnaissait pas (`\b` après un point) | **vrai, corrigé** : un regard en avant (`lire-allure-devis.ts:142`). « allée » marchait déjà, contrairement à ce que la revue disait |
| le décompte, `git grep -nE '\b(TELEPHONE\|EMAIL)\b' -- src` | F11 : le document disait 9 lignes, la commande en rend 12 | **vrai, corrigé** dans « Les inventaires », sur ce que rend `git grep -nE '\b(TELEPHONE\|EMAIL)\b' -- src` : 12 lignes |
| les écrans, `npm run voir -- /reglages/documents/conditions` | F12 : les écrans touchés n'avaient pas été regardés | **vrai, corrigé** : regardés après les quatre photos de `npx tsx scripts/eprouver-photo-du-devis.mts`, avec `npm run voir -- /reglages/documents/conditions --large` et `npm run voir -- /reglages/documents/allure --large`. L'allure dit « le bas de page n’est pas repris (il portait les coordonnées d’une entreprise) » ; les conditions cochent « Virement et chèque », l'aperçu dit « Moyens de paiement acceptés : virement, chèque. » et le bas de page reste « Merci de votre confiance » |
| la mémoire, `git grep -n "reprendreAllurePhotoAction" -- HANDOVER.md TODO.md` | F13 : `HANDOVER.md` disait « l'action fusionne », des renvois de ligne décalés, l'entrée sous la mauvaise date, deux commentaires qui disaient « cette action » | **vrai, corrigé** : `HANDOVER.md`, `TODO.md`, `docs/doublons-et-rustines/inventaire-B.md:48` et `:85`, `CHANGELOG.md` sous le 17, les commentaires (`lire-allure-devis.ts:333`, `:351`) |
| le banc, `appli/scripts/photo-reprend-le-logo/banc/lire.py:15` | F14 : le banc lit la consigne dans le code, la consigne a changé | **écarté** : `lire.py:15` la relit à chaque passage, et `lire.py:23` range le cache sous cette consigne ; un nouveau passage mesure la neuve, jamais les vieilles réponses |
| ce qu'elle n'a pas pu vérifier | la lecture d'une VRAIE photo par un vrai modèle ; les valeurs déjà écrites sur ta base ; une vraie pièce de 2027 | pas vérifiable ICI : sans clé, le fournisseur d'essai ne lit pas d'image (`src/server/ai/providers/llm/fabrique.ts:69`), et ta base n'est pas sur ce poste. À jouer sur ton espace : photographier ton devis sur « L'allure de mes devis » |

### La seconde revue, sur la correction du papier et de l'accent

Un autre agent a relu ce que la correction ajoutait, sans mes conclusions. Onze trouvailles, toutes vraies.

| Cherché | Trouvé | Ce que la session en a fait |
|---|---|---|
| la demande, `docs/lot-photo-d-un-devis.md` | S1 : ta phrase n'était citée qu'en partie | **corrigé** : citée en entier, dans « La demande », recopiée de ton message tel que `git grep -n "Photo pas besoin" -- docs/lot-photo-d-un-devis.md` le montre |
| `detacher`, `src/lib/chartes.ts:268` | S2 : une couleur déjà au bout (blanc qu'on fonce, noir qu'on éclaircit) sortait telle quelle, sans un mot : un accent blanc restait blanc sur du blanc | **corrigé** : la borne ne se lit que du côté où l'on va. Rouge d'abord (`npx tsx scripts/test-allure-documents.ts`, « tout accent se lit sur tout fond »), vert après ; 16 appels sur 131 072 changent, les 8 chartes sont identiques |
| le sens de la correction, `src/lib/allure-documents.ts:352` | S3 : le sens venait d'une luminosité pesée à part, le seuil du contraste des chartes ; sur un vert vif, l'accent s'éclaircissait sans jamais pouvoir se lire, et l'encre de tes documents y était claire (1,2) | **corrigé à la racine** : `fondClair` se mesure au contraste des chartes, pour l'encre comme pour l'accent. Rouge d'abord sur `#00ee00`, vert après (`npx tsx scripts/test-allure-documents.ts`) |
| le papier, `src/server/ai/services/lire-allure-devis.ts:202` | S4 : un fond clair teinté exprès (une page rose pâle) n'est pas repris, sans un mot, et deux commentaires le disaient mal | **décision gardée et dite** : sur une photo, le rose pâle et le crème d'une lampe se recouvrent ; une seule page sur 26 en portait. Les commentaires réécrits (`lire-allure-devis.ts:202`, `allure-documents.ts:342`) ; « Ce qui a été fait autrement » le dit |
| les essais, `scripts/test-allure-photo-db.ts` | S5 : aucun essai sur un fond sombre ni sur une photo sans couleur, et une ligne qui recopiait la formule du seuil | **corrigé** : trois essais en base (un fond sombre lu, ton fond sombre avec un accent sombre, une photo sans couleur qui ne touche pas à ta paire) ; ils sont passés du premier coup, ils couvrent ce qui marchait déjà. La ligne recopiée remplacée par un essai de comportement (`npx tsx scripts/test-allure-documents.ts`) |
| les phrases, `CHANGELOG.md` | S6 : « tes quatre teintes ne bougent jamais », faux sur un fond sombre choisi à la main | **corrigé** : « aucune paire que l'écran propose ne bouge », ce que `npx tsx scripts/test-allure-documents.ts` vérifie |
| ce que l'accent écrit, `git grep -n "titrePartie" -- src/server/pdf` | S7 : « ÉMETTEUR » n'est plus imprimé depuis le 25 août ; l'accent écrit « CLIENT », « LIEU DES TRAVAUX », la remise, le tampon | **corrigé** dans le code (`allure-documents.ts:360`), `ARCHITECTURE.md` §736, `CHANGELOG.md` et ce document |
| la page, `docs/lot-photo-d-un-devis.html` | S8 : la page consultable n'était pas refaite | **corrigé** : `node scripts/md-en-page.mjs docs/lot-photo-d-un-devis.md` |
| les inventaires, `npm run niveau` | S9 : les lignes de la correction manquaient, et des comptes étaient périmés | **corrigé** : les comptes relus par leur commande (`npm run niveau`, `git grep -n "detacher(" -- src`), quatre lignes ajoutées au tableau des modifications |
| les renvois, `docs/doublons-et-rustines/inventaire-B.md:48` | S10 : les numéros de ligne de `lire-allure-devis.ts` décalés de 14 à 24 | **corrigé** ici et dans `docs/doublons-et-rustines/inventaire-B.md:48` et `:85` |
| l'écran, `src/server/ai/services/lire-allure-devis.ts:364` | S11 : « Repris : vos couleurs » quand seul l'accent était pris | **corrigé** : « votre couleur d’accent », « votre fond de page » ou « vos couleurs ». Rouge d'abord (`npx tsx scripts/test-allure-photo-db.ts`), vert après |

## Ce qui reste ouvert

| | Qui peut le trancher |
|---|---|
| **Un nom d'entreprise nu au bas de page** (« Les Jardins du Val vous remercient ») passe encore : aucune règle ne reconnaît un nom. **Tranché le 18 décembre** : la photo le reprend, il le modifie ou l'efface sur « Ce qui s'imprime » | tranché |
| **Les valeurs déjà écrites par d'anciennes photos** (un IBAN ou une adresse d'un autre) restent en base. À regarder sur ton écran des conditions | toi, sur ton espace |
| **Préexistant** : deux règles du téléphone (`import-pieces.ts:204`, plus stricte) et deux listes des voies (`commune-adresse.ts`). Inscrits à l'inventaire des doublons | la vague des doublons |
| **Préexistant** : `test-agent-gestes` est au plafond du limiteur, un cas de plus fait rougir un voisin | un lot à part, `TODO.md` |
| La lecture d'une VRAIE photo par un vrai modèle | pas vérifiable ICI ; à jouer sur ton espace |
| Deux planches recopient l'ancienne règle de l'encre (`appli/soignee/reglages-documents.html:1028`, `appli/allure-mieux-rangee.html:239`). Elles ne diffèrent de l'appli que sur un fond moyen ; ce sont des maquettes, pas l'appli | à refaire seulement si on y revient |

## La batterie

Jouée le 20 décembre, sur ton « Je veux une batterie », avec les acomptes et
les petits défauts : verte, 742 suites base sur 742 et 262 suites navigateur
sur 262. Le détail : `docs/lot-batterie-commune-20-decembre.md`.

## La mesure

- trouvé par la revue : 14 (13 vrais : 10 corrigés, 3 laissés ouverts avec leur raison, F3, F5, F7 ; 1 écarté, F14)
- trouvé par la seconde revue, sur la correction du papier et de l'accent : 11 (11 vrais : 10 corrigés, 1 décision gardée et dite, S4)
- trouvé en corrigeant : 5 (la franchise de 2027 dans l'import des pièces ; le plafond du limiteur dans `test-agent-gestes` ; `npm run voir` qui photographie la porte d'entrée sans le dire quand le serveur vient de démarrer ; l'écran de l'allure qui dit encore « Émetteur » ; la page d'un document qui tourne sans fin sur une ligne de tableau sans en-tête. « Émetteur » corrigé dans ce lot, sur ton « Fait les corrections » ; la page sans fin et `npm run voir` corrigés dans le lot de l'outillage, `docs/lot-outillage-voir-et-pages.md` ; le plafond du limiteur reste ouvert dans `TODO.md`)
- trouvé par le patron après livraison : 0
