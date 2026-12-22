# La même chose pour la facture : codé

22 décembre 2026. Niveau 3 (`npm run niveau`). Sur `claude/pensive-allen-yv7gm8`. Seconde batterie commune verte le 22 décembre 2026 (764 base, 266 navigateur, la connexion ; `docs/lot-grand-ticket.md`, « La batterie commune »), sur `main`.

## La demande

> « Je viens de changer l'allure de mon devis en prenant celui que j'avais en photo. Et si j'ai envie qu'ils reprennent par exemple la même chose pour la facture, il faudrait rajouter un bouton pour dire qu'en gros, ce que je veux pour le devis, et ben, je veux la même chose pour la facture. Et du coup, après, on peut pareil régler tout ce qu'on peut régler pour le devis. On peut également le régler pour la facture. Donc si on veut déplacer les logos, les fonds de forme, voilà, la même chose. Et ensuite, on valide les deux comme ça. »

> « 2 fait ce que tu conseil / Code pas de batterie »

Le conseil du point 2 : les mentions restent communes, seule l'allure est séparée, photographier la facture ne touche plus aux mentions.

## Point par point

| Point | Verdict | Où |
|---|---|---|
| le bouton | fait : « La même chose pour la facture » ; depuis la facture, « La même chose que le devis » | `src/app/reglages/documents/allure/AllureClient.tsx:493` |
| régler la facture à part | fait : onglets « Devis » et « Facture », tout s'y règle | `src/app/reglages/documents/allure/AllureClient.tsx:448` |
| déplacer logos et fond sur la facture | fait, sur sa vraie facture ; sans facture, l'écran le dit | `src/server/repositories/papier-a-placer.ts:51` |
| valider les deux | fait : rien ne change sur les documents avant « Valider » | `src/lib/reglages-du-papier.ts:143` |
| la photo de la facture | fait : elle ne touche ni au devis, ni aux mentions | `src/server/ai/services/lire-allure-devis.ts:418` |

**Au déploiement, rien ne bouge** : tant que rien n'est validé, la facture garde l'allure du devis, comme aujourd'hui.

## Ce qui est supprimé

- « Enregistré au fur et à mesure » sur les deux écrans, et l'écriture directe dans les réglages de l'entreprise à chaque geste.
- `src/server/repositories/logos-documents.ts`, remplacé par des règles pures et une seule écriture.
- `allureSeuleDesDocuments`, que plus personne n'appelait.
- `appli/scripts/devis-et-facture/`, les sources de la planche : elles s'accrochaient aux écrans d'avant. La page publiée reste.

## Fait autrement, et pourquoi

- **Les mentions d'une photo du devis s'écrivent tout de suite**, sans « Valider », comme avant ce lot : elles vivent dans « Ce qui s'imprime », qui a son propre bouton.
- **Le contrat d'entretien suit le devis**, l'avoir suit la facture.
- **Le titre « L'allure de mes devis » n'a pas changé** : il n'a pas été demandé.
- **Un réglage laissé sans « Valider »** se signale « À valider » dans « Devis & factures ».

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de `src/` qui touchent à l'allure | `grep -rlE "docPlaces\|docAccent\|docFond\b\|docTypographie\|logosDocuments\|alluresDocuments\|allureDesDocuments\|allures-documents\|reglages-du-papier" src` | 23 |
| endroits qui prennent l'habillage d'un document, chacun nomme le sien | `grep -rn "allureDesDocuments(" src` | 5 appels et la fonction |
| écrans qui portent la barre du bas | `git grep -n "<BarreEnregistrer" -- src` | 6 |
| suites base et PDF des appelants | `grep -lE "repositories/(factures\|avoirs\|devis\|contrats-entretien\|entreprises\|export-entreprise\|fermeture-compte)" scripts/test-*.ts`, réduites aux noms du sujet, plus `test-acces-roles` | 78 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| l'allure par document | un appel qui ne dirait pas lequel : `grep -rn "allureDesDocuments(" src`, aucun, le paramètre est obligatoire | `grep -rn "allureDesDocuments(" src` : devis, factures, avoirs, contrats | `npx tsx scripts/test-allure-de-la-facture-db.ts`, `test-facture-reprend-le-devis-db`, et les 78 suites des appelants : 78 vertes |
| les images rangées dans `allures_documents` | qui liste les fichiers : `grep -rln "logos_documents\|logosDocuments" src` : le droit de lire, l'export, la fermeture, la sauvegarde | `git grep -n imagesDesAllures -- src` : la route des fichiers et la fermeture | `npx tsx scripts/test-fichiers-autorisation-db.ts`, `test-fermeture-compte-db`, `test-objets-stockes` : verts |
| « Valider » avant d'imprimer | les suites qui lisent la base après un geste : `grep -ln "doc_accent\|doc_places\|doc_typographie" scripts/*.ts scripts/*.mts` | `git grep -n "validerLesAllures" -- src` : l'action seule | `npm run test:e2e -- --seulement allure-de-mes-devis,placer-mon-logo` : vertes |
| la barre du bas et `src/app/globals.css:190` | les autres écrans qui la portent : `git grep -n "<BarreEnregistrer" -- src` | `git grep -n "barre-enregistrer" -- src` : la barre et cette règle | `npm run test:e2e -- --seulement barre-enregistrer,message-au-client-e2e,compte-connexion-e2e` : vertes |
| la photo | une autre lecture de photo qui écrirait des mentions : `git grep -n "reprendreAllureLue" -- src` : l'action seule | `git grep -n "reprendreAllureLue" -- src` | `npx tsx scripts/eprouver-photo-du-devis.mts` : 0 échec, photo du devis puis de la facture, au doigt |
| le mode d'emploi | les fiches qui promettaient l'enregistrement automatique : `git grep -n "au fur et à mesure" -- src/lib/fiches-mode-emploi` | `git grep -ln "fiches-mode-emploi" -- src` | `npx tsx scripts/test-mode-emploi.ts` : vert |

## Les contrôles

- Base et PDF : 78 suites sur 78. Navigateur, hors batterie : 14 sur 14, puis, après les corrections de la revue, 6 sur 7 : `test-placer-mon-logo-e2e` rouge sur son cas neuf (le compte d'essai n'avait aucune facture), corrigé et rejoué seul, vert.
- Types et contrôle de style : sans erreur.
- **Les contrôles neufs savent rougir** : quatre sabotages (la première validation oublie la facture, une image partagée s'efface, la facture prend l'allure du devis, le verrou retiré), quatre rouges. Le dernier passait inaperçu : son contrôle a été durci.
- **Un vrai défaut trouvé au navigateur** : sur un petit téléphone, l'aperçu, les onglets et « Valider » ne laissaient que soixante pixels de réglages. Il en reste toujours deux cents (`test-apercu-colle-e2e`).
- Écrans regardés : l'allure (devis et facture), « Placer mon logo » sur une facture et sans facture, « Devis & factures ».
- **Pas vérifié** : ton iPhone ; la lecture d'une vraie photo par le vrai modèle (ici, un faux modèle répond).

## La revue indépendante

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut ailleurs : `git grep -nE "logos_documents\|logosDocuments"` | l'épreuve de la photo lisait la base sans « Valider » | corrigée, et la photo de la facture ajoutée : `npx tsx scripts/eprouver-photo-du-devis.mts`, 0 échec |
| la liste des fichiers stockés : `git grep -n "allures_documents" -- src/lib` | les images de la facture manquaient au contrôle de sauvegarde | ajoutées : `src/lib/objets-stockes.ts:95`, tenu par `npx tsx scripts/test-objets-stockes.ts` (vu rouge) |
| sa demande contre `src/server/ai/services/lire-allure-devis.ts:420` | les mentions d'une photo du devis n'attendent pas « Valider » | gardé, dit plus haut ; le commentaire qui promettait l'inverse est corrigé dans `src/app/reglages/documents/allure/AllureClient.tsx` |
| le résumé de « Devis & factures », en lisant `src/app/reglages/documents/page.tsx` | un réglage oublié sans « Valider » n'y paraissait pas | corrigé : `src/app/reglages/documents/page.tsx:108` |
| les gestes jamais joués : `git grep -nE "document=facture" -- scripts` | déplacer le logo et le fond sur la facture | joués au doigt : `scripts/test-placer-mon-logo-e2e.ts`, « sur la facture » |
| les écrans de la barre : `git grep -n "<BarreEnregistrer" -- src` | quatre autres écrans touchés par la règle de défilement | ouverts, et `test-barre-enregistrer-e2e` vert |
| la mémoire : `node scripts/verifier-memoire.mjs`, `git diff --name-only -- '*.md'` | six oublis : `HANDOVER.md`, `ARCHITECTURE.md`, `TODO.md`, les questions de l'assistant, ce document, les sources de la planche | tous corrigés : `node scripts/verifier-memoire.mjs` vert |
| ce qu'elle n'a pas pu vérifier | les suites, la migration, le rendu des écrans, l'accord sur les mentions | joués et regardés ici : `npx tsx scripts/test-allure-de-la-facture-db.ts`, captures ouvertes, et « Les contrôles » ; l'accord : sa réponse « fait ce que tu conseil » vaut pour les mentions communes, le moment où elles s'écrivent lui est dit |

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Quoi | Qui |
|---|---|
| ~~la batterie, puis `main`~~ | faits le 22 décembre 2026. La première batterie avait deux rouges venus de ce lot : sa suite de l'allure laissait la base en Merriweather, et celle du logo supposait un compte sans facture ; corrigés |
| abandonner un réglage pas validé : aucun bouton, il faut le défaire à la main | toi, s'il te manque |
