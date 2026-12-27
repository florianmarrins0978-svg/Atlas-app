# Supprimer un texte, avec « Remettre » jusqu'à « Valider »

27 décembre 2026. Sa planche `appli/soignee/supprimer-un-texte.html`, choisie le jour même, codée sur la branche du lot 1 (`claude/pensive-noether-enq6ik`), pas sur `main` : la batterie attend son go.

## Le verdict

| | Verdict | Fichier |
|---|---|---|
| « Supprimer le texte » sous le texte choisi, allumé ou éteint | **Codé** : sous ses outils quand il est allumé, seul quand il est éteint (avant, un texte éteint choisi n'ouvrait rien) | `src/app/reglages/documents/allure/placer/PlacerClient.tsx` |
| Supprimé, il quitte la page et ses six places | **Codé** : il passe de `textes` à `supprimes`, que ni le PDF, ni les écrans, ni la mesure ne lisent | `src/lib/places-du-papier.ts` (`supprimerUnTexte`, `TexteSupprime`) |
| Sa ligne reste barrée avec « Remettre » jusqu'à « Valider », même l'écran quitté | **Codé** : `supprimes` se garde dans le brouillon, avec le rang de sa ligne ; « Remettre » le rend tel qu'il était, à sa place | `remettreUnTexte`, `lignesDesTextes` |
| « Valider » l'ôte pour de bon, sur le devis, la facture reprise et les factures émises ensuite | **Codé**, depuis L'allure comme depuis l'écran de placement | `sansLesSupprimes` dans `valides` (`src/lib/reglages-du-papier.ts`) |
| Retirer un logo, relire une photo, « Remettre le logo comme aujourd'hui » | **Corrigés en chemin** : les deux premiers perdaient ou doublaient un supprimé | `apresLeRetrait`, `avecLesTextesDeLaPhoto` |
| L'assistant | **À jour** : « Supprimer le texte » et « Remettre » dans sa fiche, et la question « supprimer une phrase de mon devis » | `src/lib/fiches-mode-emploi/entreprise.ts` |

## Ce que la correction a supprimé

| Ce qui est parti | Pourquoi |
|---|---|
| la liste des clés gardées à la main dans `apresLeRetrait` (`fond`, `textes`) | nommer ce qui reste perdait les supprimés ; il ôte désormais les logos et garde le reste |
| le filtre des textes éteints sans mot de `placesAEcrire` | il refaisait la règle de `supprimerUnTexte` sans décaler les supprimés d'en dessous ; il passe par elle |
| le refus de « Remettre » recalculé par l'écran (`textes.length < TEXTES_AU_PLUS`) | l'écran demande à `remettreUnTexte`, qui seul décide |
| le plafond de six supprimés | il faisait perdre « Remettre » au plus ancien sans un mot, contre sa règle du 24 décembre |
| `TODO.md` : « un texte se retire mais ne se supprime pas » | fait |
| « Rien n'est codé » sur la planche dans `appli/essais.html` | codée |

## Ce qui a été fait autrement, et pourquoi

| Point | Ce qui a été fait | Pourquoi |
|---|---|---|
| où vit un supprimé | hors de `textes`, dans `PlacesDuPapier.supprimes` | chaque lecteur de `textes` (PDF, écrans, mesure, facture figée) aurait dû l'écarter ; hors de la liste, aucun n'a à le savoir |
| un texte sans aucun mot | il part sans ligne barrée | il n'a rien à rendre ; c'est la règle qu'appliquait déjà `placesAEcrire` aux textes éteints vides |
| six textes posés et un supprimé qui attend | sa ligne reste barrée, sans « Remettre », jusqu'à ce qu'une place se libère | comme « Ajouter un texte », qui disparaît à six ; la planche ne dessinait pas ce cas (voir « Ce qui reste ouvert ») |
| aucune question de confirmation | comme la planche | « Remettre » est le retour |

## La demande

> Écoute, sur la planche, ça fonctionne pas, mais le but c'est que ça fonctionne une fois codé. Donc oui, ça me va. Et puis ensuite, tu peux coder tout ce qu'on a vu. Et Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine / Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs / Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `{ git diff --name-only HEAD; git ls-files --others --exclude-standard; } \| wc -l` | 21, plus ce document et sa page |
| lecteurs des supprimés dans `src/` | `git grep -l -E "sansLesSupprimes\|TexteSupprime\|supprimerUnTexte\|remettreUnTexte\|lignesDesTextes\|places\??\.supprimes\|\.supprimes\b" -- src` | 4 : `places-du-papier.ts`, `reglages-du-papier.ts`, `logo-de-la-photo.ts`, `PlacerClient.tsx` |
| fonctions qui rendent des places | `git grep -n -E "PlacesDuPapier( \| null)? (=>\|\{)\|\): PlacesDuPapier" -- src \| wc -l` | 9, chacune lue : seule `apresLeRetrait` nommait ce qui reste |
| chemins qui valident | `git grep -n "valides)" -- src` | 1 : `validerLesAllures` (`src/server/repositories/allures-documents.ts:241`) |
| écrivains du papier validé ou figé | `git grep -n -E "docPlaces: \|doc_places =" -- src/server` | 2 : `allures-documents.ts:198` (le validé), `factures.ts:2814` (la facture émise, lue sur le validé par `habillageDeLaFacture`) |
| lecteurs de `lirePlaces` hors des règles | `git grep -n "lirePlaces(" -- src/app src/server \| wc -l` | 3 : le devis complet, l'avoir, la facture : tous sur le validé ou le figé |
| suites qui appellent le code touché | `grep -rlE 'places-du-papier\|logo-de-la-photo\|reglages-du-papier\|allures-documents\|placer-mon-logo\|PlacerClient\|fiches-mode-emploi' scripts --include=*.ts --include=*.mts --include=*.mjs \| grep -v "^scripts/_" \| sort -u` | 19 : 17 suites, 1 suite navigateur, 1 banc au doigt (`eprouver-photo-du-devis.mts`) |
| écrans atteints | `npm run niveau` (toute la branche, lot 1 compris) | 88 |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "placer-mon-logo,allure-de-mes-devis,apercu-colle,devis-facture-a-l-encre"` | 4 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `supprimes` relu par `lirePlaces` | les 9 fonctions qui rendent des places, lues : `apresLeRetrait` les perdait, corrigé | `git grep -n "lirePlaces(" -- src \| wc -l` : 8 | `test-places-du-papier` 101 cas ; `test-places-du-papier-db`, `test-allure-de-la-facture-db` verts ; `test-supprimer-un-texte-db` 11 sur 11 |
| « Valider » jette les supprimés (`valides`) | `git grep -n -E "docPlaces: \|doc_places =" -- src/server` : 2 écrivains, tous deux en aval de `valides` | `validerLesAllures`, l'action et les deux écrans | `test-reglages-du-papier` vert ; en base : le devis, la facture reprise, la facture émise ; navigateur : « Valider » depuis L'allure et depuis l'écran de placement |
| `placesAEcrire` : le texte éteint vide passe par `supprimerUnTexte`, la page du jour sans les supprimés | `grep -n "valeur.trim()" src/lib/places-du-papier.ts` : 3, `supprimerUnTexte` (`:493`), `placesAEcrire` qui choisit les textes éteints vides et passe par elle (`:661`), le texte posé du PDF (`:1157`) | `git grep -n "placesAEcrire(" -- src/app` : 1, `PlacerClient.tsx:567` | cas purs « éteint sans mot » et « page du jour » ; `placer-mon-logo` 39 sur 39 |
| `apresLeRetrait` ôte les logos | `git grep -n -E "PlacesDuPapier( \| null)? (=>\|\{)\|\): PlacesDuPapier" -- src` : 9, lues une à une | `git grep -n "apresLeRetrait(" -- src` : `sansCeLogo` (`reglages-du-papier.ts`), appelé par `retirerLogoAction` | cas pur ; en base « son logo retiré » ; `allure-de-mes-devis` vert |
| `avecLesTextesDeLaPhoto` connaît les supprimés | sa seule comparaison (`normaliserEnMots`) | `lire-allure-devis.ts:538` | `test-logo-de-la-photo` 32 ; `test-allure-photo-db` 0 échec ; vrai modèle : **pas vérifié** (429 ici), sans effet attendu : la consigne n'a pas changé |
| l'écran : bouton, lignes barrées, « Remettre », « Valider » | `git grep -n 'textes.length < TEXTES_AU_PLUS\|textes.length >= TEXTES_AU_PLUS' -- src` : le seul reste est « Ajouter un texte » | `git grep -ln "PlacerClient" -- src` : 2, l'écran et sa page | `placer-mon-logo` 39 sur 39 ; écran regardé (ci-dessous) |
| les fiches du mode d'emploi | `git grep -n -i 'gardez ou la retirez' -- src` : 0 | `git grep -ln "fiches-mode-emploi" -- src` : 2, la fiche et `mode-emploi.ts` (l'assistant) | `test-mode-emploi` 39 sur 39 |

**Les écrans regardés** (serveur de l'atelier, compte de démonstration, trois textes inventés) : texte allumé choisi, ses outils puis « Supprimer le texte » en rouge brique ; texte éteint choisi, « Supprimer le texte » seul ; deux supprimés, chacun barré dans sa police à son rang, avec « Remettre » ; la capture de la suite navigateur, la ligne barrée sous « Jardins et terrasses ». Conformes à la planche.

**Les écrans pas regardés** : les 86 autres que `npm run niveau` atteint par les règles pures. Aucun ne lit les supprimés (l'inventaire des lecteurs : 4 fichiers, dont un seul écran).

## La revue indépendante

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| « Valider » sur l'écran de placement (`PlacerClient.tsx:578-588`) | les lignes barrées restaient, et le geste suivant les renvoyait | **corrigé** : l'écran reprend `r.reglages[document].places?.supprimes` ; cas navigateur « Valider sur cet écran » puis un geste : rouge sans la correction (`locator.waitFor` dépassé) |
| les heures des captures (`ls -la --time-style=full-iso -t /tmp/captures-atlas/`) | la dernière passe aurait échoué avant sa capture | **écartée** : cette passe était la mutation voulue, puis le fichier restauré (`cmp`) ; la suite a été rejouée sur l'état final : 39 sur 39 |
| le rang relu (`places-du-papier.ts:470`) | le rang 6, « après les six », était rejeté : le supprimé tombait à l'écriture | **corrigé** : 0 à `TEXTES_AU_PLUS` ; cas pur, rouge avec `<` |
| le plafond de six supprimés (`places-du-papier.ts:487`) | le plus ancien perdait « Remettre » sans un mot | **corrigé** : aucun plafond (`lireSupprimes`, `src/lib/places-du-papier.ts:468`, et `supprimerUnTexte`, `:489`, sans `.slice`) ; cas pur huit supprimés, écrits et relus |
| l'ordre à rang égal (`places-du-papier.ts:484`, `:513`) | supprimer B puis A rendait B au-dessus de A ; le test figeait le défaut | **corrigé** : le supprimé se range entre ceux d'au-dessus et d'en dessous (`src/lib/places-du-papier.ts:489`), et « Remettre » laisse sous lui ceux d'en dessous (`:507`) ; le cas fautif réécrit, rouge sur chacune des deux règles |
| la page du jour (`places-du-papier.ts:654`, `reglages-du-papier.ts:125`) | validé, un logo à sa place du jour s'écrivait `{ tete }` au lieu de `null` | **corrigé à la racine** : la page du jour se décide sans les supprimés (`src/lib/places-du-papier.ts:671`) ; cas pur, rouge quand ils comptent |
| « Remettre » sur l'écran (`PlacerClient.tsx:1304`) | le refus recalculé par l'écran | **corrigé** : l'écran demande à `remettreUnTexte` ; l'état sans « Remettre » à six textes : **à lui** (ci-dessous) |
| les chemins voisins en base (`grep -n -E 'sansCeLogo\|retirerLogo\|lireAllure\|remettre' scripts/test-supprimer-un-texte-db.ts`) | aucun | **ajoutés** : logo retiré et « comme aujourd'hui » en base, photo relue dans `test-allure-photo-db`, « comme aujourd'hui » dans le navigateur ; les deux premiers rouges sur l'ancien code |
| le document de retour (`node scripts/verifier-memoire.mjs`) | absent | écrit : ce fichier, relu par `manquesDuDocument` |
| la planche dans `appli/essais.html:78` | « Rien n'est codé » | « Choisie et codée le 27 décembre » (`appli/essais.html:78`) |
| le mode d'emploi (`src/lib/fiches-mode-emploi/entreprise.ts:391`) | ni « Supprimer le texte » ni « Remettre » | fiche, mots clés et preuves à jour, question ajoutée ; `test-mode-emploi` 39 sur 39 |
| `HANDOVER.md`, `PROJECT_STATE.md`, `docs/lot-planche-supprimer-un-texte.md` | non tenus | à jour ; l'invariant « un supprimé ne quitte jamais le brouillon » dans `HANDOVER.md` et `ARCHITECTURE.md` §773 |
| ce qu'elle n'a pas pu vérifier | les suites, les gardes ; « la page ne remonte pas » quand les outils se replient | les suites et les gardes jouées ci-dessous ; le défilement, **pas vérifié** : l'écran n'appelle aucun défilement au toucher (`grep -n 'scrollIntoView\|scrollTo' src/app/reglages/documents/allure/placer/PlacerClient.tsx` : celui d'« Arquer » seul) |

**Trouvé par la session avant la revue** : retirer un logo perdait les supprimés (`apresLeRetrait`) ; une seconde photo reposait une phrase supprimée ; la ligne « Ajouter un texte » perdait son filet quand seules des lignes barrées la précédaient ; le message d'un cas pur disait l'inverse de ce qu'il vérifiait. Les quatre corrigés, les deux premiers rouges sur l'ancien code.

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0

Douze trouvailles : onze corrigées, une écartée (la passe navigateur, qui était une mutation voulue).

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsc --noEmit -p .` | propre |
| suites du lot | `test-places-du-papier` 101 cas ; `test-reglages-du-papier` vert ; `test-logo-de-la-photo` 32 ; `test-supprimer-un-texte-db` 11 sur 11 ; `test-allure-photo-db` 0 échec |
| suites des appelants | 17 sur 17, sur l'état final (la liste tirée par la commande des inventaires) |
| suites navigateur | 4 sur 4, 85 cas, sur l'état final ; `placer-mon-logo` 39 sur 39 |
| état dégradé | chaque règle retirée tour à tour : « Valider » qui garde, la base qui ne relit pas, l'ordre à la suppression, l'ordre au retour, le rang d'après les six, la page du jour, le retrait d'un logo, la photo, l'envoi des supprimés par l'écran, « Valider » sur l'écran : chacune rougit son cas |
| gardes | code mort, doublons, couches, nom Cause, tirets, pansement, chartes, flèches, retour, une recherche, chiffre dans la case, polices, `TODO.md`, mode d'emploi : verts ; `garde-tirets` et `garde-doublons` sur chaque fichier : rien ; `verifier-memoire` cohérente |
| batterie | **pas jouée** : « Pas de batterie » (sa réponse du 27 décembre 2026) |

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| la batterie `npm run verifier:avant-livraison`, puis `main` (ce lot et le lot 1) | lui, par son go |
| six textes posés : la ligne barrée attend sans « Remettre » ; un mot pour le dire, ou rien comme « Ajouter un texte » | lui |
| lot 2 : le tableau en cases | la session, ensuite |
