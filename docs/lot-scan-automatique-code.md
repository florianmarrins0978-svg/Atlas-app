# Le scan automatique, codé (21 décembre 2026)

## Le verdict

**Codé, éprouvé, sur `main` le 22 décembre 2026 (`675311206`), par la batterie unique des sessions, verte.**
Le lot est de niveau 3, parce qu'il touche l'écran Ma TVA (`npm run niveau`). La
batterie entière est donc exigée avant la poussée (`CLAUDE.md` §5).

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Scanner un ticket » propose « Scan automatique » ou « Photo ou fichier » | fait, joué | `PriseDuTicket.tsx` (la feuille `feuille-choix-du-scan`), `test-coins-du-ticket-e2e`, `test-scan-automatique-e2e` |
| Le viseur trouve le ticket et se déclenche seul | fait, joué avec une fausse caméra | `ViseurDuTicket.tsx`, `src/lib/viseur-du-ticket.ts`, `test-scan-automatique-e2e` (1) |
| Une photo floue ne part jamais seule | fait, joué | `priseJetee`, `test-scan-automatique-e2e` (2), `test-viseur-du-ticket` |
| Appuyer sur le déclencheur pendant un essai automatique : la pression n'est plus perdue | trouvé après la revue, corrigé, joué rouge puis vert | le cas « ticket flou » rougissait deux fois sur trois dans la suite entière, au hasard des cadences : le viseur occupé ignorait la main. La règle `priseGardee` (`src/lib/viseur-du-ticket.ts`) : la prise en cours devient celle de la main (`ViseurDuTicket.tsx`, `aLaMain`). `test-viseur-du-ticket` (7) ; `test-scan-automatique-e2e` (2) appuie exprès pendant un essai |
| Une lecture de photo qui lève ne fige rien | fait, joué | le bouton se libère (`finally` de `lire`, `PriseDuTicket.tsx`), le viseur reprend sa recherche, l'erreur n'est pas avalée : `test-scan-automatique-e2e` (3) |
| Sûr de lui, le téléphone ouvre quand même « Le ticket gardé » : on valide et ça part | fait, joué | `montrer` dans `PriseDuTicket.tsx` ; `test-coins-du-ticket-e2e` (3), `test-photo-du-check-up-e2e` |
| « Si le scan l'a pris correctement il ne doit pas se dégrader » | tenu, et mesuré | le ticket montré est celui qu'il a trouvé, redressé à pleine finesse ; les coins ne s'ouvrent que sur « Reprendre les coins ». Les suites mesurent les proportions du ticket montré et du ticket rangé (2,37, celles du ticket seul) |
| Caméra refusée ou absente | fait, joué | le viseur le dit et propose « Photo ou fichier » ; `test-scan-automatique-e2e` (3) |
| La même prise sur la carte du Check up | fait, joué, et regardé | `CarteARegarder.tsx` ; `test-photo-du-check-up-e2e` (« Photo ou fichier ») et `test-scan-automatique-e2e` (4, le scan jusqu'à la ligne justifiée) ; l'écran ouvert, la carte puis le choix |
| L'assistant enseigne le nouveau geste | fait | trois fiches du mode d'emploi (`facture.ts:603`, `comptable.ts:52` et `:472`), prouvées contre `PriseDuTicket.tsx` par `test-mode-emploi` |
| La facture faite hors de Cause, jointe à un virement : montrée aussi quand le téléphone est sûr (ton « 1 oui ») | fait, joué, et regardé | `usePriseDuTicket(deposer, "facture")` dans `CarteARegarder.tsx` ; les mots de la facture (`MOTS`, `PriseDuTicket.tsx`) ; `test-scan-automatique-e2e` (5) ; l'écran ouvert : la carte d'un virement reçu, « La facture gardée », ses coins |
| La planche montre l'appli | fait, rejouée | elle monte le vrai crochet (`appli/scripts/ticket-scan-automatique/planche.tsx`) ; `jouer.mts` : 23 constats sur trois appareils |
| Son iPhone | **pas vérifié** | aucune vraie caméra ici. Inconnus : l'image que donne sa caméra, et la caméra depuis l'icône de l'écran d'accueil |

## La demande

Sa réponse du 21 décembre 2026 aux trois prémisses corrigées, et à la question
restée ouverte sur la planche :

> 1ok
> 2 ok mais si le scan la pris correctement il faut pas qu'il ce dégrade
> volontairement pour que lon corrige au doigt
> 3 ok
>
> Quand le tel est sur de lui je veux qu'il ouvre quand même et si ça va à
> l'utilisateur il valide et ça part

Puis, à la question de la revue (la facture faite hors de Cause, jointe à un
virement : la montrer aussi quand le téléphone est sûr ?) :

> 1 oui
> 2 mon oui ou non sur quoi ?

Avant, le 21 décembre : *« Alors ouais, il faut que quand je clique sur le scan,
on me propose les choses comme avant et en plus scan automatique. Comme ça je
choisis par exemple hop, scan automatique, ça scanne. Et ensuite il faut aussi
comme avant pouvoir régler les pointes pour ne prendre que le ticket et pouvoir
supprimer par exemple mon doigt. »* Et sa règle, pendant le lot du 20 : *« je
ne veux pas de rustine, pas de doublon et vérification en base réel à la fin »*.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot, document et sa page compris | `git diff --name-only $(git merge-base HEAD origin/main) HEAD \| wc -l` | 37 (35 avant la facture faite hors de Cause, comptés par `git status --short \| wc -l` avant le premier commit) |
| écrans atteints | `npm run niveau` | 3 : `/termines/tva`, `/termines/comptable`, `/termines/comptable/dossiers` ; et le relevé `/termines/comptable/[periode]`, que `niveau` range sous `/termines/comptable` (`Releve.tsx:193` monte la carte) |
| fiches de l'assistant qui décrivent la prise du ticket | `grep -rln "Scanner un ticket\|Photographier le ticket" src/lib/fiches-mode-emploi` | 2 fichiers, 3 fiches |
| contrôles qui lisent le champ de fichier d'un écran | `grep -rln "ACCEPT_PHOTOS_OU_PDF" scripts` | 2 : `test-photos-acceptees`, `test-document-a-lire` |
| scripts qui emploient les deux aides touchées (`_photo-de-ticket.ts`, `planche-figee/figer.mjs`) | `grep -rln "_photo-de-ticket\|planche-figee/figer.mjs" scripts appli/scripts` | 63, dont 59 planches qui appellent `lancer()` sans argument (inchangé pour elles : `grep -rn "\blancer([^)]" appli/scripts scripts` ne rend que `jouer.mts` et la fonction homonyme de `test-deployer-scaleway.ts`) |
| fichiers qui emploient la prise du ticket | `grep -rln "usePriseDuTicket" src` | 3 : la prise, Ma TVA, la carte du Check up (deux prises : le ticket et la facture) |
| ce qui vise le champ de la facture faite hors de Cause | `grep -rln "fichier-facture-hors-atlas" src scripts appli/scripts` | 2 : la prise (`MOTS`), `test-prix-negatif-partout-e2e` |
| ce qui lit l'avis sur la photo | `grep -rln "avisSurLaPhoto\|AvisSurLaPhoto" src scripts appli/scripts` | 5 : la règle, son test, la prise, `nettoyer-photo.ts`, un commentaire du viseur |
| ce qui appelait les deux fonctions supprimées | `grep -rn "photoRedresseeOuEntiere\|nettoyerTicket" src scripts appli/scripts \| wc -l` | 0 |
| suites navigateur des écrans atteints | `grep -l "termines/tva\|termines/comptable" scripts/*-e2e.ts` | 27 |
| suites qui donnent une photo fabriquée à l'appli | `grep -rln "photoDeTicket\|filmDuTicket" scripts appli/scripts \| grep -v _photo` | 5 : les coins, le Check up, les prix négatifs, le scan, et le rejeu de la planche |
| suites sans navigateur du chemin du ticket | `ls scripts \| grep -E -i "ticket\|achat\|cle-de-stockage\|stockage\|viseur" \| grep -E "^test-" \| grep -v e2e` | 13 |
| fichiers qui appellent `redresser(` | `grep -rln "redresser(" src scripts appli/scripts` | 6, dont 3 en Python du banc du logo, sans lien (une autre fonction du même nom) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| La prise change de forme : `usePriseDuTicket(envoyer)` rend `ouvrir`, `lit`, `feuille` ; le champ de fichier caché vit dans la prise | `grep -rn "objectif.current?.click()" src` : 0 | `grep -rln "usePriseDuTicket" src` : 3 ; les contrôles qui lisaient le champ dans Ma TVA (`test-photos-acceptees.ts:178`, `test-document-a-lire.ts:147`) et les fiches de l'assistant | `npm run test:e2e -- --seulement "test-scan-automatique,test-coins-du-ticket,test-photo-du-check-up,test-achat-hors-periode"` : 4 sur 4, 19 contrôles ; les 23 autres suites des écrans atteints (chiffre plus bas) ; `test-mode-emploi`, `test-photos-acceptees`, `test-document-a-lire` : verts |
| Sûr de lui, le téléphone montre « Le ticket gardé » au lieu d'envoyer | `grep -rln "photoDeTicket\|filmDuTicket" scripts appli/scripts \| grep -v _photo` : 5 donnent une photo ou un film à l'appli | les quatre qui passent par la prise : `test-coins-du-ticket-e2e`, `test-photo-du-check-up-e2e`, `test-scan-automatique-e2e`, `jouer.mts` (la cinquième, `test-prix-negatif-partout-e2e`, passe par la facture faite hors de Cause, qui passe désormais par la prise : elle touche « Continuer ») | les cinq, verts ; contre-épreuve : le retour à l'envoi direct fait rougir `test-coins-du-ticket-e2e` (3) et `test-scan-automatique-e2e` (1) |
| L'aiguillage sort du crochet : `aiguillerLaPhoto` (`nettoyer-photo.ts:128`) ; `lirePhotoDuTicket` n'est plus exporté (`:60`) | `grep -rn "lirePhotoDuTicket(" src` : 3, la fonction, l'aiguillage et `photoRedresseeOuEntiere` | `grep -rln "aiguillerLaPhoto" src` : la prise et le viseur | `test-coins-du-ticket-e2e` (le doute, le flou, le net, le PDF) ; `npx tsx appli/scripts/ticket-scan-automatique/jouer.mts` : 23 constats |
| `redresser` mesure la largeur par `largeurSurSesCoins` ; `DETECTION` exporté | `grep -c "Math.hypot" src/lib/redresser-ticket.ts` : 2, l'enveloppe et `ecartEntre` | `grep -rln "redresser(" src scripts appli/scripts` : 6, dont 3 hors sujet (Python) | `npx tsx scripts/test-redresser-ticket.ts` : 10 sur 10 ; les 13 suites sans navigateur du ticket (chiffre plus bas) |
| Le viseur, neuf (`ViseurDuTicket.tsx`, `viseur-du-ticket.ts`) | `grep -rln "getUserMedia" src` : 4 autres, tous le micro de la dictée, aucune caméra | la prise, et la planche (`planche.tsx`) | `npx tsx scripts/test-viseur-du-ticket.ts` : 6 sur 6, et rouge sur deux règles cassées exprès ; `test-scan-automatique-e2e` : 4 sur 4, et rouge sur le viseur cassé exprès |
| Le champ `photo-du-ticket-entree` quitte la carte du Check up pour la prise | `grep -rn "photo-du-ticket-entree" src scripts` : 1, dans la prise | `grep -rln "photographier-ticket" scripts` : 3, `test-photo-du-check-up-e2e` (qui passe désormais par le bouton), `test-scan-automatique-e2e` (4) et `test-pour-mon-comptable-e2e` (qui compte le bouton) | `npm run test:e2e -- --seulement "test-photo-du-check-up,test-scan-automatique"` : 4 sur 4 et 4 sur 4 ; `test-pour-mon-comptable-e2e` parmi les 23 autres, vert |
| La liste du garde des couleurs s'allonge de la prise et du viseur | `grep -n "ViseurDuTicket\|PriseDuTicket" scripts/test-aucune-couleur-en-clair.ts` : 2 | `grep -rln "test-aucune-couleur-en-clair" scripts package.json` : aucun fichier ; le garde est une suite que `scripts/run-all-tests.ts` découvre comme tout `test-*.ts` | `npx tsx scripts/test-aucune-couleur-en-clair.ts` : 21 écrans, vert ; rouge sur une couleur écrite en clair dans le viseur |
| La planche monte le vrai crochet (`planche.tsx`, assemblé avec React par `composer.mjs`) ; `figer.mjs` ne fige plus que Ma TVA et la feuille de style | `ls appli/scripts/ticket-scan-automatique` : `composer.mjs`, `figer.mjs`, `jouer.mts`, `planche.tsx` ; plus aucune copie du viseur ni des feuilles | `grep -rln "ticket-scan-automatique" appli scripts --include=*.html --include=*.mjs --include=*.mts --include=*.ts` : 6, son lien dans `appli/essais.html`, ses trois scripts, et deux suites qui la citent en commentaire | `npx tsx appli/scripts/ticket-scan-automatique/jouer.mts` : 23 constats sur 23, deux fois ; rouge quand l'exemple filmé est retiré exprès |
| La fausse caméra mise en commun (`filmDuTicket`, `optionsDeLaFausseCamera`, `_photo-de-ticket.ts`) ; `lancer(args = [])` (`planche-figee/figer.mjs`) | `grep -rn "use-file-for-fake-video-capture" scripts appli/scripts` : 2, l'aide et un commentaire de la suite | `test-scan-automatique-e2e`, `jouer.mts` ; `lancer` : 59 planches, sans argument | `test-scan-automatique-e2e` 4 sur 4, `jouer.mts` 23 sur 23 ; les planches : `test-planche-figee-barre`, vert ; leur `lancer()` reste le même appel |
| La facture faite hors de Cause passe par la prise (`usePriseDuTicket(deposer, "facture")`, `choisir`) ; son champ et sa `ref` partent de la carte | `grep -rn "\.current?.click()" src/app/termines` : 2, le bilan du comptable (`MesDossiers.tsx:260` et `:264`, « Photographier les pages », « Choisir le PDF reçu ») ; laissé hors de la prise : plusieurs pages à la fois, que la prise ne sait pas prendre, et hors de ta demande | la carte (`Releve.tsx:193`, `MesDossiers.tsx:443`, `DossierEnCours.tsx:288`) ; `test-prix-negatif-partout-e2e` (deux cas) ; la fiche `comptable-entree-client`, dont le geste ne change pas | `npm run test:e2e -- --seulement "test-scan-automatique,test-coins-du-ticket,test-photo-du-check-up,test-achat-hors-periode,test-prix-negatif-partout,test-pour-mon-comptable"` : 6 sur 6, 56 contrôles ; `test-mode-emploi` vert |
| L'avis sur la photo devient une valeur (`"floue"`, `"loin"`) ; la feuille en fait les mots du papier | `grep -rn "startsWith(\"Photo floue\")\|Le ticket est petit dans la photo" src scripts` : 0 | `grep -rln "avisSurLaPhoto\|AvisSurLaPhoto" src scripts appli/scripts` : 5 | `npx tsx scripts/test-redresser-ticket.ts` : 10 sur 10 ; `test-coins-du-ticket-e2e` (le flou) et `test-scan-automatique-e2e` (2, « Photo floue ») verts ; les phrases du ticket restent mot pour mot |
| Trois fiches de l'assistant | `grep -rn "prenez la photo ou choisissez-la" src/lib/fiches-mode-emploi` : 1, la photo d'un chantier (`planning.ts:587`), sans lien avec le ticket | l'assistant (`test-mode-emploi` les prouve contre leurs fichiers) | `npx tsx scripts/test-mode-emploi.ts` : vert |
| La pression de la main pendant un essai automatique (`priseGardee`, `aLaMain`) | `grep -rn "occupe) return\|if (occupe" src/components` : 2, toutes deux dans le viseur : la recherche, qui doit se taire pendant une prise (`ViseurDuTicket.tsx:105`), et le déclic, corrigé (`:159`) | `grep -rln "ViseurDuTicket\|priseGardee" src scripts appli/scripts` : 5, le viseur, sa règle, la prise, `test-viseur-du-ticket`, `test-aucune-couleur-en-clair` (qui lit le fichier) ; et par la prise, la planche (`planche.tsx`, recomposée) et `test-scan-automatique-e2e` | `test-viseur-du-ticket` 7 sur 7, `test-scan-automatique-e2e` 6 sur 6 deux fois, `jouer.mts` « Tout répond », `test-aucune-couleur-en-clair` vert |

## Ce que la correction a supprimé

- La décision « une prise automatique ne rend que du sûr », écrite dans
  l'écran (`automatique && photo.e !== "sure"`, `ViseurDuTicket.tsx`) : elle
  est la règle `priseGardee` de `src/lib/viseur-du-ticket.ts`, où la main
  gagne aussi la prise déjà en cours.
- L'aiguillage d'une photo enfermé dans `prendre` (`PriseDuTicket.tsx`), et sa
  promesse résolue à la main (`resoudre`) : il est `aiguillerLaPhoto`, une fois,
  pour la photo choisie et pour le viseur.
- L'envoi silencieux d'une photo sûre (le `return` direct de `prendre`), par sa
  décision du 21 décembre.
- Les deux champs de fichier cachés et leur `ref` `objectif`, dans Ma TVA et
  dans la carte du Check up : la prise les tient seule.
- La `dist` locale de `redresser` : la largeur du ticket a une seule mesure,
  `largeurSurSesCoins`, que le viseur juge aussi.
- Toute la copie de la prise dans la planche : `feuilles.js`, `viseur.js` et
  les trois feuilles figées (les coins, le ticket gardé, la photo floue). La
  planche monte le vrai crochet, React compris : la revue a montré que la
  boucle de la caméra y était réécrite à l'identique de `ViseurDuTicket.tsx`.
- Le `setTimeout` d'attente du viseur (la vidéo sans taille, la prise en
  cours) : la recherche repart à l'événement `loadeddata`
  (`ViseurDuTicket.tsx:108`) et à la fin de la prise (`:184`).
- L'export de `lirePhotoDuTicket`, que plus rien n'employait hors de son
  fichier.
- Le calcul `Math.hypot` écrit à la main dans l'enveloppe de `redresser` :
  `ecartEntre` (`redresser-ticket.ts:277`).
- Les films de la fausse caméra laissés dans `/tmp` : un dossier temporaire,
  supprimé à la fin (`test-scan-automatique-e2e.ts:92-96`).
- Pour la facture faite hors de Cause : son champ de fichier caché et sa `ref`
  (`fichierHorsAtlas`, `CarteARegarder.tsx`), `photoRedresseeOuEntiere`
  (`nettoyer-photo.ts`), et `nettoyerTicket` (`redresser-ticket.ts`), qui
  n'avait plus d'autre appelant.
- La lecture d'un avis au texte de sa phrase (`startsWith("Photo floue")`, les
  deux `replace` et `enCapitale` dans `PriseDuTicket.tsx`) : l'avis est une
  valeur, la feuille dit les mots.

## Ce qui a été fait autrement, et pourquoi

- **La carte du Check up a le choix aussi.** Elle partage la prise de Ma TVA ;
  lui laisser l'ancienne prise aurait demandé une seconde prise.
- **Le viseur se referme quand le téléphone est mis de côté**, au lieu de
  rallumer la caméra au retour : sur iPhone, la caméra coupée en arrière plan
  laisse un viseur noir. Rouvrir coûte un appui.
- **« Plus près » mesure comme une photo** : le plus long des bords du haut et
  du bas (`largeurSurSesCoins`), là où la planche prenait le plus court. Le
  viseur ne se déclenche donc que sur ce que la photo acceptera.
- **Pas de lampe, pas de rafale** : non demandées.
- **La facture faite hors de Cause** (ton « 1 oui ») prend la même prise,
  mais ses boutons ouvrent le menu du téléphone directement (`choisir`), sans
  la feuille « Scan automatique » : la question portait sur la montrer quand le
  téléphone est sûr, pas sur un scan des factures. Le viseur est réglé sur un
  ticket ; l'étendre à la facture se demande.

## La revue indépendante

Jouée une fois (le skill `revue-des-oublis`), le lot écrit, la demande, les
inventaires et « ce que chaque modification peut casser ailleurs » rédigés.
Dix-sept trouvailles, toutes relues dans le code : quinze corrigées, une
écartée avec sa raison, une posée à lui puis faite sur sa réponse.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les contrôles qui lisent les fichiers touchés (`grep -rln "AchatsTva.tsx\|CarteARegarder.tsx\|PriseDuTicket.tsx" scripts src/lib/fiches-mode-emploi`) | 1. trois fiches de l'assistant prouvent `accept={ACCEPT_PHOTOS_OU_PDF}` dans `AchatsTva.tsx`, qui ne l'a plus, et enseignent l'ancien geste | vrai (`grep -c "accept={ACCEPT_PHOTOS_OU_PDF}" src/app/termines/tva/AchatsTva.tsx` : 0) : les trois gestes réécrits (« Scan automatique » ou « Photo ou fichier », « Le ticket gardé »), prouvés contre `PriseDuTicket.tsx` (`facture.ts:603`, `comptable.ts:52`, `:472`) ; `test-mode-emploi` vert. Pas rejoué rouge avant la correction : sa règle (`code.includes(preuve)`) le dit |
| `grep -n "AchatsTva.tsx" scripts/test-photos-acceptees.ts` | 2. `test-photos-acceptees` cherche l'attribut dans Ma TVA | vrai : la liste vise la prise (`test-photos-acceptees.ts:178`) ; vert |
| `grep -n "ACCEPT_PHOTOS_OU_PDF" src/app/termines/comptable/CarteARegarder.tsx` (9 et 574) | 3. `test-document-a-lire` : rouge pour Ma TVA, vert pour le relevé grâce au champ de la facture faite hors de Cause, pas au ticket | vrai : une entrée pour la prise (`test-document-a-lire.ts:147`), et les deux écrans doivent monter `usePriseDuTicket(` et appeler `rangerTicketAction(`. Vert ; rouge quand la carte ne monte plus la prise (essai fait, fichier rendu à l'identique, `cmp`) |
| la mémoire du dépôt (`git grep -n "prendre(fichier)" -- ARCHITECTURE.md`) | 4. le §621 et `HANDOVER.md` décrivent `prendre(fichier)` et « sûr de lui : rien » | vrai : « Révisé le 21 décembre 2026 (§744) » posé au §621 (`ARCHITECTURE.md:38873`) ; la ligne de `HANDOVER.md` renvoie au §744 ; une section neuve en tête de `HANDOVER.md` |
| le même calcul ailleurs (`grep -n "0.45\|0.92\|120 -\|CADENCE_MS" appli/scripts/ticket-scan-automatique/viseur.js src/components/atlas/ViseurDuTicket.tsx`) | 5. la boucle de la caméra réécrite dans la planche, et la feuille du choix faite à la main | vrai : corrigé à la racine, la planche monte le vrai crochet (`planche.tsx`) ; `feuilles.js`, `viseur.js` et les feuilles figées supprimés |
| `grep -n "Math.hypot" src/lib/redresser-ticket.ts` | 6. l'enveloppe calcule encore l'écart à la main, à côté de `ecartEntre` | vrai : `redresser-ticket.ts:277` emploie `ecartEntre` ; `test-redresser-ticket` 10 sur 10 |
| `grep -n "colors.or" src/components/atlas/ViseurDuTicket.tsx` | 7. la mémoire dit « sur l'image, `surPhoto` », le contour et l'anneau prennent `colors.or` | vrai : le code reste (les coins posés au doigt prennent déjà `colors.or` sur la photo, `PriseDuTicket.tsx:353`) ; la mémoire corrigée (`ARCHITECTURE.md` §744, `test-aucune-couleur-en-clair.ts:73`), avec ce qui n'est pas mesuré |
| `git status --short \| wc -l` (21) | 8. « 22 fichiers » quand la commande en rend 21 | vrai : `git status --short \| wc -l` rejoué à la fin du lot, page comprise : 35 |
| `grep -n "voir" docs/lot-scan-automatique-code.md` ; `git grep -n "CarteARegarder" -- src \| grep import` | 9. aucun écran atteint dit regardé, et le relevé `[periode]` non nommé | vrai : `/termines/comptable` ouvert sur le serveur de développement, la carte puis le choix ; le relevé nommé dans les inventaires. Puis regardés aussi : `/termines/comptable/2026-12` (la ligne « CB SANS PIECE E2E », « Photographier le ticket », le choix) et `/termines/comptable/dossiers` (la ligne refusée « CB LA POSTE RETOUR », le même choix) |
| `grep -ln "scan-automatique\"" scripts/*-e2e.ts` | 10. le scan lancé depuis la carte n'est joué nulle part | vrai : `test-scan-automatique-e2e.ts:170`, le scan depuis une ligne du relevé jusqu'à la ligne justifiée et son ticket nettoyé ; vert |
| les exports de `nettoyer-photo.ts` | 11. `lirePhotoDuTicket` exporté sans plus aucun emploi dehors | vrai : n'est plus exporté (`nettoyer-photo.ts:60`) ; `tsc` 0 |
| `git grep -n "photoRedresseeOuEntiere" -- src` | 12. la facture faite hors de Cause part encore sans rien montrer quand le téléphone est sûr | posée à lui, puis faite sur son « 1 oui » : la facture passe par la prise, « La facture gardée » (`CarteARegarder.tsx`, `MOTS` de `PriseDuTicket.tsx`) ; `test-scan-automatique-e2e` (5) vert, et rouge quand la feuille de la facture dit « Le ticket gardé » (essai fait, fichier rendu, `cmp`) |
| `grep -rln "ticket-scan-automatique.html" scripts appli/scripts` | 13. « 26 contrôles » de la planche sans commande | vrai : `appli/scripts/ticket-scan-automatique/jouer.mts`, 23 constats, rejouable |
| `sed -n 200,212p docs/lot-scan-automatique.md` | 14. le document de la planche dit encore « à trancher » et « à coder » | vrai, lu dans `docs/lot-scan-automatique.md:205` et `:208` : les deux lignes barrées, avec leur date ; page refaite |
| `grep -n "scan automatique" PROJECT_STATE.md` | 15. pas d'entrée pour ce lot, et la ligne du 29 novembre ignore le viseur | vrai : entrée en tête (`PROJECT_STATE.md:3`) ; la ligne du 29 dit « Revu le 21 décembre 2026 (§744) » |
| les pansements (`setTimeout`) dans `ViseurDuTicket.tsx:99-123` | 16. une attente par minuterie de la vidéo et de la fin de la prise | vrai : supprimée ; `loadeddata` (`:108`), et la prise relance la recherche (`:184`) ; une prise qui lève ne bloque plus rien (`finally`, `:178` ; et `PriseDuTicket.tsx:79`). Rejoué : `test-scan-automatique-e2e` 4 sur 4 |
| `grep -n "rmSync\|unlink" scripts/test-scan-automatique-e2e.ts` | 17. les films de la fausse caméra restent dans `/tmp` | vrai : `mkdtempSync` puis `rmSync` dans un `finally` (`:92-96`) ; `ls /tmp \| grep -c scan-automatique-` : 0 après la suite |
| ce qu'elle n'a pas pu vérifier | que les trois contrôles rougissent vraiment ; les gardes des doublons ; `colors.or` sur une photo dans les sept chartes ; refus ou absence de caméra sous Chromium sans écran ; une exception d'`aiguillerLaPhoto` ; son iPhone | joués rouges : `test-mode-emploi` (« Scan automatique » renommé exprès), `test-photos-acceptees` (`accept="image/*"` exprès), `test-document-a-lire` (ligne 3) ; fichiers rendus (`cmp`). Refus et absence séparés par `jouer.mts` : sans appareil, `NotFoundError`, appareil sans permission, le refus. L'exception : jouée (`test-scan-automatique-e2e` (3)), rouge sur trois défauts posés exprès (le bouton laissé sur « Envoi… », l'erreur avalée, le viseur qui ne reprend pas). Les chartes : `or` ne bouge pas d'une charte à l'autre (`chartes.ts:57`, `:330`) ; le viseur photographié dans les huit proposées (`button[data-charte]` de `/reglages/apparence` : 8), contour et anneau identiques et visibles. Pas vérifié : son iPhone |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsc --noEmit` | 0 erreur |
| `npx tsx scripts/test-viseur-du-ticket.ts` | 6 sur 6 ; rouge sur un seuil de mouvement cassé (2) et sur une largeur cassée (1), puis rendu |
| `npm run test:e2e -- --seulement "test-scan-automatique,test-coins-du-ticket,test-photo-du-check-up,test-achat-hors-periode"`, après les dernières retouches | 4 suites sur 4, 19 contrôles |
| le même, viseur et prise cassés exprès (prises floues gardées, envoi direct d'une prise sûre) | rouges : le net des coins, les tests 1 et 2 du scan ; fichiers rendus à l'identique (`cmp`) |
| les 23 autres suites navigateur des écrans atteints (`grep -l "termines/tva\|termines/comptable" scripts/*-e2e.ts`, moins les 4) | 23 sur 23, 132 contrôles, 0 rouge. Jouées avant les dernières retouches du viseur et de la planche, qu'elles n'empruntent pas ; la batterie les rejouera |
| les 13 suites sans navigateur du chemin du ticket, base montée | 13 sur 13 |
| gardes : `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucune-couleur-en-clair` (21 écrans), `test-chartes-lisibles`, `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-une-seule-recherche`, `test-chiffre-dans-la-case`, `test-redresser-ticket`, `test-mode-emploi`, `test-photos-acceptees`, `test-document-a-lire`, `test-planche-figee-barre`, `test-todo-sans-titre-menteur`, `test-planche-b-devis` | tous verts |
| après la facture faite hors de Cause : `npm run test:e2e -- --seulement "test-scan-automatique,test-coins-du-ticket,test-photo-du-check-up,test-achat-hors-periode,test-prix-negatif-partout,test-pour-mon-comptable"` | 6 suites sur 6, 56 contrôles (5, 5, 4, 6, 22, 14) |
| le même, la feuille de la facture qui dit « Le ticket gardé » | rouge : « la feuille ne dit pas « La facture gardée » » ; fichier rendu à l'identique (`cmp`) |
| après la facture : les 13 suites sans navigateur du ticket et les 16 gardes ci-dessus, `garde-doublons.mjs`, `garde-tirets.mjs`, `test-aucun-tiret` | 29 sur 29 ; les trois autres, verts |
| `npx tsx appli/scripts/ticket-scan-automatique/jouer.mts` | 23 sur 23, deux fois ; rouge sans l'exemple filmé ; 23 sur 23 encore, la planche recomposée sur la prise de la facture |
| écrans regardés | Ma TVA : le choix, le viseur (contour doré, anneau, « Ne bougez plus »), le ticket gardé, les coins ; le Check up : la carte, puis le choix ; la planche sur trois appareils. La carte d'un virement reçu : « Une facture faite hors de Cause », puis « La facture gardée » et ses coins. Puis le relevé d'un mois et Mes dossiers, et le viseur dans les huit chartes, Nuit et Sylve comprises |
| après la pression perdue : `npx tsx scripts/test-viseur-du-ticket.ts` | 7 sur 7 |
| `npx tsx scripts/test-scan-automatique-e2e.ts`, le viseur d'avant la correction | rouge : le cas 2 attend « Photo floue » trente secondes ; fichier rendu (`cmp`) |
| le même, corrigé | 6 sur 6, deux fois |
| le cas 3 (une lecture qui lève), trois défauts posés exprès un à un | rouge à chaque fois, au bon endroit ; fichiers rendus (`cmp`) |
| la planche recomposée (`figer.mjs`, `composer.mjs`) sur le viseur corrigé, puis `jouer.mts` | « Tout répond » ; la règle `priseGardee` est dans le script de la planche |
| le viseur dans les huit chartes proposées | regardé : contour et anneau dorés, identiques |
| gardes après la correction : `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-aucune-couleur-en-clair`, `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-scripts-entree-non-importes`, `garde-doublons.mjs`, `garde-tirets.mjs`, `npx tsc --noEmit` | tous verts |
| `npm run verifier:avant-livraison` (niveau 3), les deux lots réunis | lancée le 21 décembre sur ton message, arrêtée à ta demande (« Stop la ») après les suites sans navigateur : deux rouges, tous deux de ce lot, et corrigés. Le lint : `AchatsTva.tsx` appelait la prise avant de déclarer `envoyer` (`react-hooks/immutability`) ; l'appel passe après. La mémoire du dépôt : `ARCHITECTURE.md` §744 citait `demo-outils/construire.ts` sans son dossier ; le chemin entier, et dans `composer.mjs` aussi |
| après ces deux corrections : `npm run lint`, `node scripts/verifier-memoire.mjs` | 0 erreur (81 alertes, aucune bloquante), code 0 ; « Mémoire du dépôt cohérente » |
| les mêmes : `npm run test:e2e -- --seulement "test-scan-automatique,test-coins-du-ticket,test-achat-hors-periode,test-photo-du-check-up,test-pour-mon-comptable,test-prix-negatif-partout"` | 6 suites sur 6 |
| les mêmes : `test-photos-acceptees`, `test-document-a-lire`, `test-mode-emploi`, `test-aucune-couleur-en-clair`, `npx tsc --noEmit` | tous verts |
| la batterie entière | la batterie unique des sessions, rejouée verte après ses quatre rouges corrigés : 759 suites base sur 759, 266 suites navigateur sur 266 (`PROJECT_STATE.md`, en tête ; `docs/lot-reglement-retire-apres-l-arret.md`, « La batterie unique ») |

## La mesure

- trouvé par la revue : 17
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Quoi | Qui |
|---|---|
| ~~La batterie (niveau 3), puis `main`~~ | faites le 22 décembre : la batterie unique des sessions, rejouée verte après ses quatre rouges corrigés : 759 suites base sur 759, 266 suites navigateur sur 266 (`PROJECT_STATE.md`, en tête ; `docs/lot-reglement-retire-apres-l-arret.md`, « La batterie unique ») ; sur `main` à `675311206` |
| L'essayer sur son iPhone, depuis l'icône de l'écran d'accueil | lui, une fois livré |
| ~~La vérification en ligne de `pages.yml` (une page au hasard qui répond 503)~~ | tranché le 21 décembre (« 2 ok ») : corrigé dans un lot à part, `docs/lot-pages-reprise.md` |
| ~~La facture faite hors de Cause, jointe à un virement : la montrer aussi quand le téléphone est sûr ?~~ | tranché par lui le 21 décembre (« 1 oui ») : fait |
