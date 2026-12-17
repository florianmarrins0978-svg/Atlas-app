# La photo d'un devis ne pose plus l'identité d'une autre entreprise

17 décembre 2026. Troisième lot de `docs/lot-corrections-a-la-racine.md`.

## La demande

> « Oui corrige à la racine, Et s'il y a d'autres problèmes, corrige-les. N'attends pas que je te demande de les corriger. »

Puis, pendant le lot :

> « Une nouvelle règle est en vigueur , chaque correction doit être jouer dans une base et testé avant d'être valider, aucun rustine accepter, tout doit être corriger à la racine ! Chaque correction doit être contrôler pour vérifier que rien n'a été casser ailleurs ! Tout doit être vérifier et jamais inventer !! »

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
| L'accent illisible, le papier crème | **pas touchés** : ils changent ce qu'il voit, donc une planche d'abord | `TODO.md` |
| Les trois imports morts du PDF | **retirés** | `document-commun.ts` |
| La batterie | **attend ton « oui »** (niveau 3 : le devis) | |

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 30 |
| écrans atteints | `npm run niveau` | 90 ; celui de la photo : `/reglages/documents/allure` ; celui des pastilles : `/reglages/documents/conditions` |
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
| lecteurs d'IA qui écrivent dans l'entreprise | `git grep -ln "mettreAJourEntreprise" -- src/server/ai` | 1 : la photo de l'allure |
| suites base rejouées | `git grep -lE "declarerLEcriture\|normaliserConditions\|moyensPaiement\|…\|regler_documents" -- 'scripts/test-*.ts'` (19 motifs) : 123 ; plus les 49 du premier tour ; plus 11 gardes ; sans les `-e2e` | 141, toutes vertes, base montée ici, sous `atlas_app` ; puis 24 rejouées sur le code final (`git grep -lE "modalites-paiement\|conditions-documents\|lire-allure-devis\|informations/actions\|recherche-client" -- 'scripts/test-*.ts'`) : 24 vertes |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "…"` (16 motifs : les 11 du premier tour, plus le compte, l'import des pièces, l'assistant, la fiche d'informations) | 16, « 16/16 suites réussies » |
| le geste à l'écran | `npx tsx scripts/eprouver-photo-du-devis.mts` | 11 constats, « ✅ 0 échec » (quatre photos, la base relue après chacune) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `moyenAccepteLu` range un texte dans l'un de ses trois choix, ou dans aucun (`src/lib/modalites-paiement.ts:100`) ; un autre moyen (carte, prélèvement…) dans le texte donne aucun, pour ne pas lui retirer en silence ce qu'il accepte | une autre lecture d'un texte de moyens : `git grep -nE "virement" -- 'src/lib/*.ts' 'src/server/*.ts'` : aucune | `git grep -n "moyenAccepteLu(" -- src scripts` : 6 | `npx tsx scripts/test-modalites-paiement.ts` : rouge avant (la fonction n'existait pas), 0 échec après, 14 textes et les 3 valeurs |
| `normaliserConditions` n'écrit pas un moyen de paiement hors des trois choix ; `null` et `""` passent tels quels (`src/lib/conditions-documents.ts:188`) | une porte qui écrirait les moyens sans elle : `git grep -n "moyensPaiement:" -- src/server/repositories` : la création du compte, déjà fermée (`creation-compte.ts:167`), et les copies figées sur un devis ou une facture | `git grep -n "normaliserConditions(" -- src` : sa définition et `mettreAJourEntreprise` ; `git grep -lE "(lib/\|\./\|\.\./)conditions-documents\"" -- src` : 15 | `npx tsx scripts/test-conditions-documents.ts` : 1 rouge avant, 0 après ; l'ancien cas « `"   "` reste allumé » passe toujours. Une valeur libre d'AVANT reste en base et s'affiche en pastille de plus (`ConditionsClient.tsx:197`) : pas vérifié à l'écran sur une telle valeur |
| l'assistant refuse un moyen hors des trois choix, en les nommant, au lieu d'annoncer « appliqué » (`src/app/chantiers/[id]/informations/actions.ts:948`) ; sa consigne nomme les trois valeurs, tirées de la liste (`assistant-service.ts:151`) | un autre geste de l'assistant qui écrit un réglage : `git grep -n "mettreAJourEntreprise" -- 'src/app/chantiers/[id]/informations/actions.ts'` : un seul appel, celui-ci (`:966`) | `git grep -n "regler_documents" -- src` : la liste des gestes, la consigne, l'action | `npx tsx scripts/test-agent-gestes.ts` : 1 rouge avant, 36 sur 36 après ; et rouge de nouveau, la correction retirée (fichiers remis à `HEAD`, puis restaurés et comparés par `cmp`) |
| la photo range les moyens lus, et dit quand elle ne peut pas (`src/server/ai/services/lire-allure-devis.ts:207`) ; le bas de page refuse les coordonnées d'une entreprise (`:111` à `:138`) et la franchise (`:215`) | un autre lecteur qui écrit dans ses réglages : `git grep -ln "mettreAJourEntreprise" -- src/server/ai` : 1, celui-ci. L'attestation décennale range ce qu'elle a lu à part (`src/server/repositories/entreprises.ts:415`) ; le calendrier de l'école est rendu à l'écran sans écriture (`src/app/reglages/actions.ts:900`) | `git grep -n "lireReponseAllure(" -- src scripts` : 11 ; `git grep -n "reprendreAllureLue(" -- src scripts` : 3 | `npx tsx scripts/test-lecture-allure-devis.ts` : 4 rouges avant, 0 après ; `npx tsx scripts/test-allure-photo-db.ts` sous `atlas_app` : 3 rouges sur 6 sans la correction, 6 sur 6 avec ; le geste : 11 sur 11, « ✅ 0 échec » |
| la liste des voies (`VOIES`, `import-pieces.ts:150`) et les formes de société (`FORMES_DE_SOCIETE`, `civilite.ts:346`) exportées, reprises au lieu d'une copie | `git grep -lnE "boulevard" -- src` : une seconde liste des voies, `EST_UNE_VOIE` de `commune-adresse.ts`, préexistante (voir « Ce qui reste ouvert ») | `git grep -nw "VOIES" -- src/lib/import-pieces.ts src/server` : l'import (3 lignes), la photo ; `git grep -nw "FORMES_DE_SOCIETE" -- src` : la civilité, la photo | seul le mot `export` change : `npx tsx scripts/test-import-pieces.ts`, `npx tsx scripts/test-civilite.ts`, `npx tsx scripts/test-rapport-civilite-pdf.ts` dans les 141, verts ; `npx tsc --noEmit` : 0 erreur |
| `citeLaFranchise` reconnaît la franchise (`src/lib/franchise-tva.ts:43`), confrontée aux deux phrases que Cause imprime ; l'import des pièces l'emploie au lieu de « 293 B » seul (`src/lib/import-pieces.ts:689`) | `git grep -nE "293" -- 'src/*.ts' 'src/*.tsx'` : aucune autre détection | `git grep -lE "(lib/\|\./\|\.\./)import-pieces\"" -- src` : 10, dont l'écran `/clients/importer` | `npx tsx scripts/test-mention-franchise.ts` et `npx tsx scripts/test-import-pieces.ts` : rouges avant (un cas de 2027), verts après ; `test-importer-pieces-e2e` : vert, dans les 16 |
| `normaliserPourRecherche` reprise pour retirer les accents, au lieu d'une quarantième copie (`modalites-paiement.ts:103`) | `git grep -c 'normalize("NFD")' -- 'src/lib/*.ts' 'src/lib/**/*.ts'` : 39 fichiers, déjà relevés (`docs/doublons-et-rustines.md`, « Textes et imports ») | `git grep -lE "(lib/\|\./\|\.\./)recherche-client\"" -- src` : 15 | `recherche-client.ts` n'est pas touchée ; les 24 suites rejouées sur le code final, vertes |
| l'écriture des réglages de la photo sort de l'action dans `reprendreAllureLue` (`lire-allure-devis.ts:282`) ; `declarerLEcriture` reste dans l'action (`src/app/reglages/documents/actions.ts:666`) | une copie du corps déplacé : `git grep -n "aDesConditions" -- src` : 2 lignes, toutes deux dans `reprendreAllureLue` | `git grep -n "reprendreAllureLue(" -- src scripts` : 3 | `npx tsx scripts/test-ecritures-declarees.ts` : 2 rouges quand l'appel était dans le service (trouvé par la revue), tous les cas passent après ; `npx tsx scripts/test-allure-photo-db.ts` : 6 sur 6 |
| `TELEPHONE` et `EMAIL` exportés de `src/lib/coordonnees-dictees.ts:63` et `:66` | `git grep -nE "const TELEPHONE" -- src` : 2, celle-ci et `import-pieces.ts:204`, préexistante | `git grep -l 'coordonnees-dictees' -- src scripts` : 6 | `npx tsx scripts/test-coordonnees-dictees.ts` : vert. L'écran `/chantiers/nouveau` : pas vérifié à l'écran ; seul le mot `export` change |
| trois imports morts retirés de `src/server/pdf/document-commun.ts` | `npx eslint src` : 0 import inutilisé restant | `git grep -l 'pdf/document-commun' -- src scripts` : 19 ; 112 points d'entrée | `npx tsc --noEmit` : 0 erreur ; les suites PDF (`ls scripts/test-*pdf*.ts`) dans les 141 : vertes ; `test-visionneuse-pdf-e2e`, `test-envoyer-en-pdf-e2e` : verts, dans les 16 |

Et partout : `npx tsc --noEmit` à 0 erreur, `npx eslint --max-warnings 0` sur les 19 fichiers de code du lot sans un avertissement, `npx tsx scripts/test-couches.ts`, `npx tsx scripts/test-pas-de-pansement.ts`, `npx tsx scripts/test-pas-de-code-mort.ts`, `npx tsx scripts/test-pas-de-doublon.ts`, `npx tsx scripts/test-aucun-tiret.ts` verts, `npm run verifier:memoire` « cohérente ».

## Ce qui a été fait autrement

| | Pourquoi |
|---|---|
| les moyens de paiement ne sont plus « filtrés » : ils sont **rangés** dans l'un de tes trois choix | ta décision du 18 septembre (trois choix, jamais un champ libre) n'était tenue que par les pastilles. Filtrer l'IBAN laissait passer « Chèque à l'ordre de Les Jardins du Val ». Ranger ferme la porte entière, pour toutes les portes |
| la règle vit dans `normaliserConditions`, pas dans la photo | c'est là que tout s'écrit. Une porte ajoutée demain la suit sans qu'on y pense |
| `estUneEntreprise` n'est pas reprise pour le bas de page | elle est faite pour un NOM : sa liste porte « sa », « ei », « entreprise », et « à bientôt pour sa réalisation » serait tombé. Seules les formes juridiques, en capitales, sont reprises |
| `communeDeLAdresse` n'est pas reprise pour le code postal | faite pour un champ d'adresse, elle rend le dernier morceau après une virgule : « Merci, à bientôt » y aurait une commune |
| le geste joué sur le serveur de développement | la version bâtie refuse, à raison, un modèle détourné vers une adresse d'essai (`src/server/env.ts:673`) |
| le cas de l'assistant groupe ses deux propositions en une confirmation | la suite est au plafond du limiteur (30 par minute) ; une de plus faisait rougir un test voisin. Préexistant, inscrit dans `TODO.md` |

## La revue indépendante

Un second agent a relu le lot avec la méthode `revue-des-oublis` (`.claude/skills/revue-des-oublis/SKILL.md`), sans mes conclusions. Quatorze trouvailles.

| Cherché | Trouvé | Ce que la session en a fait |
|---|---|---|
| les gardes qui lisent le code source, `npx tsx scripts/test-ecritures-declarees.ts` | F1 : `declarerLEcriture` déplacé dans un fichier qui n'est pas une action, 2 cas en échec | **vrai, corrigé** : l'appel revient dans l'action (`src/app/reglages/documents/actions.ts:666`) ; la suite passe. Leçon : choisir les suites aussi par ce qu'elles LISENT, pas seulement par ce qu'elles importent |
| sa décision du 18 septembre, `src/lib/modalites-paiement.ts:40` à `:80` | F2 : les moyens de paiement écrits en texte libre, contre ses trois choix | **vrai, corrigé** : `moyenAccepteLu` (`modalites-paiement.ts:100`), la porte dans `normaliserConditions` (`conditions-documents.ts:188`) |
| un nom d'entreprise au bas de page, `src/server/ai/services/lire-allure-devis.ts:111` | F3 : « Les Jardins du Val vous remercient » passe encore | **en partie** : une forme de société en capitales est refusée (`lire-allure-devis.ts:137`). Un nom nu ne se reconnaît pas : **question à toi**, voir « Ce qui reste ouvert » |
| les autres portes qui écrivent les moyens, `git grep -n "moyensPaiement" -- src/app` | F4 : l'assistant (`regler_documents`) écrit les moyens sans règle | **vrai, corrigé** : un refus qui nomme les trois choix (`informations/actions.ts:948`), la consigne (`assistant-service.ts:151`). Le bas de page de l'assistant n'est pas touché : ce sont tes mots dictés, que tu confirmes |
| ce que d'anciennes photos ont déjà écrit, `src/app/reglages/documents/conditions/ConditionsClient.tsx:197` | F5 : un IBAN ou une adresse d'un autre déjà en base | **vrai, pas corrigé par une migration** : rien ne distingue ton IBAN de celui d'un autre. Inscrit dans `TODO.md` ; à regarder sur ton écran des conditions |
| le geste, `ls scripts/eprouver-*.mts` | F6 : le geste joué une fois n'était pas rejouable | **vrai, corrigé** : `scripts/eprouver-photo-du-devis.mts`. Pas dans la batterie : le fournisseur d'essai ne lit pas d'image (`src/server/ai/providers/llm/fabrique.ts:69`) |
| les copies, `docs/doublons-et-rustines/inventaire-B.md:48` lu | F7 : `nombre` recopié dans trois lecteurs, et une seconde règle du téléphone dans `import-pieces.ts:204` | **écarté pour `nombre`** : déjà inventorié (A24), il part avec la vague des doublons. **Le téléphone** : préexistant, ajouté à l'inventaire (`docs/doublons-et-rustines.md`, « Textes et imports ») |
| le reste du banc, `docs/essais-photo-reprend-le-logo.md` §5 | F8 : l'accent illisible, le papier crème | **hors lot** : ils changent ce que tu vois, donc une planche d'abord (`TODO.md`). Je te la propose |
| les règles déjà dans le dépôt, `git grep -lnE "boulevard" -- src` | F9 : listes recopiées (voies, sociétés, franchise) | **corrigé** : `VOIES`, `FORMES_DE_SOCIETE`, `citeLaFranchise` repris. `estUneEntreprise` et `communeDeLAdresse` écartés, raisons au code (`lire-allure-devis.ts:131` et `:135`) |
| `node -e` sur le motif des voies, « 12 av. Foch » | F10 : « av. » ne se reconnaissait pas (`\b` après un point) | **vrai, corrigé** : un regard en avant (`lire-allure-devis.ts:127`). « allée » marchait déjà, contrairement à ce que la revue disait |
| le décompte, `git grep -nE '\b(TELEPHONE\|EMAIL)\b' -- src` | F11 : le document disait 9 lignes, la commande en rend 12 | **vrai, corrigé** dans « Les inventaires », sur ce que rend `git grep -nE '\b(TELEPHONE\|EMAIL)\b' -- src` : 12 lignes |
| les écrans, `npm run voir -- /reglages/documents/conditions` | F12 : les écrans touchés n'avaient pas été regardés | **vrai, corrigé** : regardés après les quatre photos de `npx tsx scripts/eprouver-photo-du-devis.mts`, avec `npm run voir -- /reglages/documents/conditions --large` et `npm run voir -- /reglages/documents/allure --large`. L'allure dit « le bas de page n’est pas repris (il portait les coordonnées d’une entreprise) » ; les conditions cochent « Virement et chèque », l'aperçu dit « Moyens de paiement acceptés : virement, chèque. » et le bas de page reste « Merci de votre confiance » |
| la mémoire, `git grep -n "reprendreAllurePhotoAction" -- HANDOVER.md TODO.md` | F13 : `HANDOVER.md` disait « l'action fusionne », des renvois de ligne décalés, l'entrée sous la mauvaise date, deux commentaires qui disaient « cette action » | **vrai, corrigé** : `HANDOVER.md`, `TODO.md`, `docs/doublons-et-rustines/inventaire-B.md:48` et `:85`, `CHANGELOG.md` sous le 17, les commentaires (`lire-allure-devis.ts:302`, `:320`) |
| le banc, `appli/scripts/photo-reprend-le-logo/banc/lire.py:15` | F14 : le banc lit la consigne dans le code, la consigne a changé | **écarté** : `lire.py:15` la relit à chaque passage, et `lire.py:23` range le cache sous cette consigne ; un nouveau passage mesure la neuve, jamais les vieilles réponses |
| ce qu'elle n'a pas pu vérifier | la lecture d'une VRAIE photo par un vrai modèle ; les valeurs déjà écrites sur ta base ; une vraie pièce de 2027 | pas vérifiable ICI : sans clé, le fournisseur d'essai ne lit pas d'image (`src/server/ai/providers/llm/fabrique.ts:69`), et ta base n'est pas sur ce poste. À jouer sur ton espace : photographier ton devis sur « L'allure de mes devis » |

## Ce qui reste ouvert

| | Qui peut le trancher |
|---|---|
| **Un nom d'entreprise nu au bas de page** (« Les Jardins du Val vous remercient ») passe encore : aucune règle ne reconnaît un nom. Faut-il que la photo cesse de reprendre le bas de page ? | toi |
| **Les valeurs déjà écrites par d'anciennes photos** (un IBAN ou une adresse d'un autre) restent en base. À regarder sur ton écran des conditions | toi, sur ton espace |
| L'accent illisible et le papier crème lus sur une photo | une planche d'abord, sur ton choix |
| **Préexistant** : deux règles du téléphone (`import-pieces.ts:204`, plus stricte) et deux listes des voies (`commune-adresse.ts`). Inscrits à l'inventaire des doublons | la vague des doublons |
| **Préexistant** : `test-agent-gestes` est au plafond du limiteur, un cas de plus fait rougir un voisin | un lot à part, `TODO.md` |
| **Préexistant** : `npm run voir`, juste après le démarrage du serveur, a rendu la porte d'entrée à la place de l'écran demandé, avec un code 0 | un lot à part, `TODO.md` |
| La lecture d'une VRAIE photo par un vrai modèle | pas vérifiable ICI ; à jouer sur ton espace |

## La batterie

Pas jouée : elle attend ton « oui ».

## La mesure

- trouvé par la revue : 14 (13 vrais : 9 corrigés, 4 laissés ouverts avec leur raison, F3, F5, F7, F8 ; 1 écarté, F14)
- trouvé en corrigeant : 3 (la franchise de 2027 dans l'import des pièces ; le plafond du limiteur dans `test-agent-gestes` ; `npm run voir` qui photographie la porte d'entrée sans le dire quand le serveur vient de démarrer, laissé ouvert dans `TODO.md` : c'est un autre sujet)
- trouvé par le patron après livraison : 0
