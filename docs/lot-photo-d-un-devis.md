# La photo d'un devis ne pose plus l'identité d'une autre entreprise

17 décembre 2026. Troisième lot de `docs/lot-corrections-a-la-racine.md`.

## La demande

> « Oui corrige à la racine, Et s'il y a d'autres problèmes, corrige-les. N'attends pas que je te demande de les corriger. »

Puis, pendant le lot :

> « Une nouvelle règle est en vigueur , chaque correction doit être jouer dans une base et testé avant d'être valider, aucun rustine accepter, tout doit être corriger à la racine ! Chaque correction doit être contrôler pour vérifier que rien n'a été casser ailleurs ! Tout doit être vérifier et jamais inventer !! »

Le défaut corrigé vient de `TODO.md` (16 décembre 2026), relevé par le banc de la photo sur 25 vrais documents (`docs/essais-photo-reprend-le-logo.md` §5).

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 11 |
| écrans atteints | `npm run niveau` | 55, tous par `src/server/pdf/document-commun.ts` (trois imports retirés). L'écran de la photo : `/reglages/documents/allure` |
| points d'entrée atteints | `npm run niveau` | 112, par `document-commun.ts` |
| appels de `reprendreAllureLue` | `git grep -n "reprendreAllureLue(" -- src scripts` | 3 : sa définition, l'action de l'écran, la suite en base |
| appels de `lireAllureDevis` | `git grep -n "lireAllureDevis(" -- src scripts` | 3 : sa définition, l'action de l'écran, la suite en base |
| appels de `lireReponseAllure` | `git grep -n "lireReponseAllure(" -- src scripts` | 11 : sa définition, `lireAllureDevis`, 9 dans la suite pure |
| fichiers qui importent `coordonnees-dictees` | `git grep -l 'coordonnees-dictees' -- src scripts` | 6 |
| emplois de `TELEPHONE` et `EMAIL` | `git grep -nE '\b(TELEPHONE\|EMAIL)\b' -- src` | 9 lignes : 6 dans `coordonnees-dictees.ts`, 3 dans `lire-allure-devis.ts` ; et `src/lib/import-pieces.ts` a son propre `TELEPHONE` (voir « Ce qui reste ouvert ») |
| fichiers qui importent `document-commun` | `git grep -l 'pdf/document-commun' -- src scripts` | 19, dont 7 dans `src/` |
| lecteurs d'IA qui écrivent dans l'entreprise | `git grep -ln "mettreAJourEntreprise" -- src/server/ai` | 1 : la photo de l'allure |
| imports inutilisés restant dans `src/` | `npx eslint src` (règle `no-unused-vars`) | 0 import ; 1 paramètre, `_contexte` de `src/server/ai/providers/llm/dev.ts:30`, voulu par son interface |
| suites base rejouées | `git grep -lE 'coordonnees-dictees\|pdf/document-commun\|lire-allure-devis\|reglages/documents/actions' -- 'scripts/test-*.ts'`, plus `ls scripts/test-*pdf*.ts scripts/test-*allure*.ts`, plus les quatre gardes (`test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`), sans les `-e2e` : 44 ; plus 5 nommées (`test-aucun-tiret`, `test-mentions-legales`, `test-places-du-papier`, `test-polices-documents`, `test-polices-embarquees`) | 49, toutes vertes, base montée ici, sous `atlas_app` |
| suites navigateur des écrans touchés | `git grep -lE "reglages/documents" -- 'scripts/test-*-e2e.ts'` : 9 ; plus 2 qui ouvrent un PDF du document commun (`test-visionneuse-pdf-e2e`, `test-envoyer-en-pdf-e2e`) | 11, toutes vertes (`npm run test:e2e -- --seulement "…"` : « 11/11 suites réussies ») |
| le geste à l'écran | un script joué une fois (le serveur de développement, un faux modèle, le doigt sur « Photographier mon devis ») | 3 photos, 9 vérifications, toutes vraies |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `lireReponseAllure` refuse un numéro de compte dans les moyens de paiement, des coordonnées d'entreprise ou la mention 293 B au bas de page, et le dit en réserve (`src/server/ai/services/lire-allure-devis.ts:97` à `:135`, `:195` à `:210`) ; la consigne du modèle le demande aussi (`:69`) | d'autres lectures d'un document écrites dans SES réglages : `git grep -ln "mettreAJourEntreprise" -- src/server/ai` : 1, celle-ci. Parmi les 7 autres lecteurs (`ls src/server/ai/services/lire-*.ts`), deux ont une action qui écrit dans l'entreprise : l'attestation décennale range ce qu'elle a LU à part (`attestationDecennaleLue`, `src/server/repositories/entreprises.ts:415`) et le compare à l'assureur qu'il a saisi, sans le remplacer (`src/app/reglages/identite/attestation-actions.ts:80` à `:83`) ; le calendrier de l'école est rendu à l'écran, sans écriture (`src/app/reglages/actions.ts:900`) | `git grep -n "lireReponseAllure(" -- src scripts` : 11 ; `npm run niveau` : l'écran `/reglages/documents/allure` | `npx tsx scripts/test-lecture-allure-devis.ts` : 4 cas rouges avant, 0 échec après, 18 cas ; `npx tsx scripts/test-allure-photo-db.ts` : 5 sur 5 ; le geste à l'écran, 9 sur 9 ; `test-allure-de-mes-devis-e2e` vert |
| l'écriture des réglages sort de l'action dans `reprendreAllureLue` (`src/server/ai/services/lire-allure-devis.ts:266`), corps déplacé tel quel ; l'action l'appelle (`src/app/reglages/documents/actions.ts:665`) | une copie du corps déplacé restée ailleurs : `git grep -n "aDesConditions" -- src` : 2 lignes, toutes deux dans `reprendreAllureLue`. Les imports que l'action gardait servent encore à ses autres actions (`src/app/reglages/documents/actions.ts:76` à `:78`), et `npx eslint` n'en signale aucun | `git grep -n "reprendreAllureLue(" -- src scripts` : 3 | `npx tsx scripts/test-allure-photo-db.ts` sous `atlas_app` : 3 rouges sur 5 sans le correctif, 5 sur 5 avec, une entreprise voisine inchangée ; le geste à l'écran : « Repris : vos couleurs, vos mentions » et la base relue ; `npx tsc --noEmit` : 0 erreur |
| `TELEPHONE` et `EMAIL` exportés de `src/lib/coordonnees-dictees.ts:63` et `:66`, repris au lieu d'une copie | une autre règle du téléphone : `git grep -nE "const TELEPHONE" -- src` : 2, celle-ci et `src/lib/import-pieces.ts:204`, préexistante (voir « Ce qui reste ouvert ») | `git grep -l 'coordonnees-dictees' -- src scripts` : 6 ; écrans `/chantiers/nouveau` (la dictée), `/reglages/documents/allure` | `npx tsx scripts/test-coordonnees-dictees.ts`, `npx tsx scripts/test-attente-longue.ts` : verts. L'écran `/chantiers/nouveau` : pas vérifié à l'écran ; seul le mot `export` change, la règle est la même |
| trois imports morts retirés de `src/server/pdf/document-commun.ts` (`lignesParBloc`, `tauxLisible`, `totauxAvecReduction`) | `npx eslint src` : 0 import inutilisé restant | `git grep -l 'pdf/document-commun' -- src scripts` : 19 ; `npm run niveau` : 112 points d'entrée, 55 écrans | `npx tsc --noEmit` : 0 erreur ; toutes les suites PDF (`ls scripts/test-*pdf*.ts`) dans les 49 : vertes ; `test-visionneuse-pdf-e2e`, `test-envoyer-en-pdf-e2e` : vertes. Les 53 autres écrans : pas vérifié à l'écran, joués par la batterie sur ton « oui » |

Et partout : `npx tsc --noEmit` à 0 erreur, `npx tsx scripts/test-couches.ts` « Aucune remontée nouvelle », `npx tsx scripts/test-aucun-tiret.ts` vert, aucune ligne de pansement ajoutée (`git diff origin/main...HEAD -- src scripts \| grep -cE "^\+.*(pansement assumé\|@ts-ignore\|@ts-expect-error\|eslint-disable\|as any\|!important)"` : 0).

## Le verdict

| | Verdict | Fichier |
|---|---|---|
| Un IBAN lu sur la photo | **ne s'écrit plus** dans ses moyens de paiement, et l'écran le dit | `lire-allure-devis.ts` |
| Le SIRET, l'adresse, le RCS d'un autre au bas de page | **ne s'écrivent plus**, et l'écran le dit | `lire-allure-devis.ts` |
| La mention 293 B lue sur la photo | **ne s'écrit plus** : elle suit son réglage de TVA | `lire-allure-devis.ts` |
| « Page 1 », « Signature » pris pour un bas de page | **tombent sans bruit** | `lire-allure-devis.ts` |
| L'accent illisible, le papier crème | **pas touchés** : ils changent ce qu'il voit, donc une planche d'abord | `TODO.md` |
| Les trois imports morts du PDF | **retirés** | `document-commun.ts` |
| Joué dans une vraie base | **oui** : 5 cas sous `atlas_app`, 49 suites base, 11 suites d'écran, le geste une fois | voir « Les inventaires » |
| La batterie | **attend ton « oui »** (niveau 3 : le devis) | |

## Ce qui a été fait autrement

| | Pourquoi |
|---|---|
| la moitié de l'action qui écrit en base a été sortie dans `reprendreAllureLue` | sans session, rien ne pouvait jouer l'action contre une base. Ta règle exige la base : la suite appelle exactement ce que l'écran appelle, sans recopie |
| le téléphone et l'e-mail ne sont pas réécrits | la première version les recopiait de la dictée : un doublon. Ils sont exportés de là et repris |
| le geste joué sur le serveur de développement | la version bâtie refuse, à raison, un modèle détourné vers une adresse d'essai (`src/server/env.ts:673`) |

## La revue indépendante

À faire.

## Ce qui reste ouvert

| | Qui peut le trancher |
|---|---|
| **Préexistant** : `src/lib/import-pieces.ts:204` reconnaît le téléphone par sa propre règle, plus stricte (ni `0033`, ni espaces libres), avec des groupes pour le réécrire. Les unir change ce que l'import de ses anciennes pièces accepte | un lot à part, sur ton accord |
| L'accent illisible et le papier crème lus sur une photo | une planche d'abord, sur ton choix |
| La lecture d'une VRAIE photo par un vrai modèle | pas vérifiable ICI (aucune clé) ; à jouer sur ton espace |

## La batterie

Pas jouée : elle attend ton « oui ».

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0
