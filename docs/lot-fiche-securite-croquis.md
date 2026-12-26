# La fiche de sécurité vérifiée : le croquis ne bloque plus la fiche, le PDF reste ouvert, les doublons en moins

26 décembre 2026. Ta demande de vérifier la fiche de sécurité, avec des essais en base sur plusieurs chantiers et des croquis dans tous les sens.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Un arbre touché dans la marge au-dessus du dessin | **Panne trouvée, corrigée à la racine.** Sur un téléphone en hauteur, le dessin (400 sur 300) laisse une bande vide dessus et dessous. Le doigt y posait l'arbre à y = -62 : à moitié hors du dessin, invisible dans l'aperçu, et **toute la fiche refusait ensuite de s'enregistrer** (« Le croquis reçu n’a pas la bonne forme. »), même le fond choisi. Vu à l'écran avant la correction. Le doigt est désormais ramené au bord de la feuille, à l'appui comme au glisser | l'arrondi local du point du doigt, et le calcul du glisser en deux décalages (remplacés par un point d'arrivée, ramené dans la feuille) | `src/lib/croquis-securite.ts` (`pointDansLaFeuille`), `src/app/planning/fiche-de-securite/[chantierId]/Croquis.tsx` |
| Les repères d'avant restés hors de la feuille | **Corrigé** (trouvé par la revue) : un croquis enregistré avant ce jour a pu garder un repère dans la bande hors feuille ; rogné, il ne se voyait plus ni à l'aperçu ni au PDF, et le doigt ne le reprenait plus. Il revient au bord, à la lecture comme à l'écriture | les arrondis de chaque coordonnée dans la vérification du serveur : une seule fonction ramène et arrondit | `src/lib/croquis-securite.ts` (`croquisDansLaFeuille`), `src/server/repositories/fiches-securite.ts` (`lireContenu`) |
| Le croquis imprimé | **Corrigé** : ce qui dépasse du cadre (une zone de danger au bord déborde de 46 sur 400) se peignait sur la légende voisine ; le croquis est rogné à son cadre, comme à l'écran. Mesuré au pixel : 0 pixel rouge autour du cadre, 7 265 sans la correction | le rognage écrit à part pour la carte : la carte et le croquis passent par la même fonction | `src/server/pdf/fiche-securite-pdf.ts` (`rogneAuCadre`) |
| La fiche d'un chantier supprimé | **Panne trouvée, corrigée.** Ta liste promet « Gardée deux ans après la signature, même si le chantier est supprimé » : la fiche y restait, mais son PDF répondait « Aucune fiche pour ce chantier ». Il s'ouvre. Remplir, signer, enregistrer ne voient toujours pas un chantier supprimé | l'assemblage du PDF dans la route : il vit dans une fonction que la route et la suite base appellent, la route ne garde que ses contrôles d'accès | `src/server/repositories/fiches-securite.ts` (`memeSupprime`), `src/server/pdf/pdf-de-la-fiche-de-securite.ts`, la route `pdf/route.ts` |
| Le dessin du croquis, écrit deux fois | **Corrigé** (trouvé par la revue) : l'écran et le PDF dessinaient chacun les 13 repères avec leurs propres mesures, et ils avaient divergé : la maison barrée à l'écran ne l'était pas sur le papier ; une zone nommée d'espaces restait sans nom à l'écran et s'appelait « Zone 1 » sur le papier. Les mesures vivent une fois ; chacun garde ses couleurs. J'ai pris l'écran pour modèle : c'est ce que tu dessines. Vu sur l'éditeur, l'aperçu et le PDF | les mesures recopiées dans `Croquis.tsx` et dans le PDF (rayons, tirets, épaisseurs, tailles), le mot de zone calculé deux fois | `src/lib/croquis-securite.ts` (`FORME_DES_MARQUES`, `motDeLaZone`) |
| La note « Les numéros des arbres sont ceux des arbres dangereux » | **Corrigé** : l'écran la montrait seulement avec des arbres dangereux et des arbres au croquis ; le PDF l'imprimait sous toute légende, même sur une fiche qui répond « Non » | la condition recopiée dans l'écran | `src/lib/fiche-securite.ts` (`numerosDesArbresALire`) |
| Les autres doublons | **Retirés** : le numéro d'une zone de danger recalculé dans l'écran, la longueur de son mot (80) écrite en dur, la règle « une vraie case cochée » tenue deux fois (l'écran l'avait avec deux des trois réponses vides seulement), la légende calculée deux fois (écran et PDF) ; et le pré-remplissage d'une fiche neuve, qui décidait dans l'écran (trouvé par la revue) | `aDesRisques` et la fonction `n` du minimum légal, le calcul en ligne du numéro de zone, le `80`, le filtre de la légende du PDF, la fonction `preremplir` de l'écran | `src/lib/fiche-securite.ts` (`aUneVraieCase`, `preremplirLaFiche`), `src/lib/croquis-securite.ts` (`outilsDeLaLegende`), `FormulaireFicheDeSecurite.tsx` |
| Une tuile de carte illisible | **Corrigé** (trouvé par la revue) : elle laissait un trou muet dans la carte imprimée ; le crédit dit « Carte IGN incomplète », comme chaque photo illisible dit la sienne | rien : il n'y avait pas de signal à retirer, seulement une journalisation qui restait côté serveur | `src/server/pdf/fiche-securite-pdf.ts` |
| Les essais en base que tu as demandés | **Faits, et ils restent** : dix chantiers de deux entreprises, quatre tours écrits en même temps, des croquis tirés au hasard (la graine s'affiche, et se rejoue), les quatre coins, les traits de longueur nulle, la limite tirée à l'envers, les bornes, un croquis d'avant hors de la feuille, la signature, le chantier supprimé, le PDF de chaque fiche, la carte incomplète, et le rognage mesuré au pixel | | `scripts/test-fiche-securite-croquis-db.ts` |

La règle « une vraie case cochée » ne change rien à ce qui s'affiche : les familles où l'écran s'en servait (biologique, réseaux, environnement, noyade) n'ont pas « Pas besoin pour ce chantier », la seule réponse vide qui lui manquait.

## Ce qui a été fait autrement, ou gardé, et pourquoi

| | Pourquoi |
|---|---|
| La tolérance de 50 au-delà du bord, dans la vérification du serveur, est gardée | les croquis enregistrés avant ce jour ont pu garder un repère dans cette bande ; la serrer ferait refuser leur fiche entière à la prochaine écriture, la panne même que le lot retire. Acceptés, ils sont ramenés au bord : rien ne reste hors de la feuille |
| Le croquis d'une fiche **signée** est ramené lui aussi | il l'est à la lecture, donc à l'écran et au PDF : un repère d'avant dans la bande, jusqu'ici imprimé par-dessus le titre voisin, s'imprime au bord. Les gestes qui complètent une fiche signée (une lecture signée, un envoi) réécrivent ce croquis ramené, le même que celui qui s'affiche |
| La flèche « Fermer sans valider » est gardée | relu : l'éditeur écrit dans la fiche à chaque trait (`FormulaireFicheDeSecurite.tsx:978`), la flèche ferme sans la vérification de « Terminé » (`:980`) ; ce qui manque se voit ensuite sur la fiche (« Finir le croquis », `:781`). Un « Annuler » après « Tout effacer » est un geste à dessiner : il reste dans ce qui est ouvert |
| Le message « Le croquis reçu n’a pas la bonne forme. » reste tel quel | il ne peut plus venir de l'éditeur ; il ne répond plus qu'à un envoi trafiqué |
| Le PDF de la fiche signée ne se fige pas (date, adresse, nom) | c'est un choix de données, le tien : voir « Ce qui reste ouvert » |

## Les tests

| Suite | Résultat |
|---|---|
| `scripts/test-fiche-securite-croquis-db.ts` (neuve, base sous `atlas_app`) | 12 cas verts, sur neuf tirages différents ; rouge sur le code dégradé : sans `memeSupprime` (« la fiche d'un chantier supprimé ne s'imprime pas »), note sans condition (« imprimée sans arbre au croquis »), sans rognage (« 7265 pixels rouges hors du cadre »), lecture non ramenée (« relu, l'ancien croquis garde un repère hors de la feuille ») |
| `scripts/test-fiche-securite.ts` | 35 cas verts, dont quatre neufs (le doigt ramené, la vraie case, la légende, la note et le mot de zone, le pré-remplissage) |
| `scripts/test-fiche-securite-e2e.ts` | 20 cas verts, trois fois après la dernière modification ; deux gestes neufs : un arbre touché au-dessus du dessin et une ligne tirée sous lui arrivent au bord ; le chantier supprimé, sa fiche se touche dans la liste de Paysage, « Ouvrir le PDF » peint la feuille dans la visionneuse, « Enregistrer le PDF » répond. Rouge sur le code dégradé : « 334 !== 300 » (le doigt non ramené), « la visionneuse demande le PDF d'un chantier supprimé et reçoit 404 » |
| `scripts/test-travaux-a-faire-e2e.ts` (la seconde suite navigateur qui ouvre la fiche) | 13 cas verts, deux fois |
| `test-fiche-securite-db` 14, `test-fiche-signee-db` 5, `test-fiche-signee-pdf` 2, `test-fiches-securite-recherche` 9, `test-patron-sur-les-chantiers-db` 8, `test-appariement-chantiers`, `test-photos-debout-pdf` 13, `test-polices-documents` 98, `test-geometrie-croquis` 39, `test-lecture-croquis` 54 | verts |
| `npx tsc --noEmit` ; `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-chartes-lisibles`, `test-chiffre-dans-la-case`, `test-toujours-un-retour`, `test-nom-cause`, `test-aucune-fleche`, `garde-tirets`, `test-todo-sans-titre-menteur` | verts |

## Les écrans regardés

À 390 de large, serveur de l'atelier (`npm run voir`, et un parcours pour la fiche) : l'éditeur du croquis avec les 13 repères, l'aperçu de l'étape 3, l'étape 1 pré-remplie (le téléphone de l'entreprise, le client comme donneur d'ordre), la visionneuse sur la fiche d'un chantier supprimé, `/planning`, `/paysage/fiches-securite`, `/`, `/chantiers/nouveau`, `/clients`, `/chantiers/<id>/coordonnees`. `/chantiers` répond 404 : il n'a pas de page, sur `main` non plus (`git ls-tree origin/main --name-only src/app/chantiers/` : `[id]`, `loading.tsx`, `nouveau`) ; `npm run niveau` le compte pour son `loading.tsx`. Le PDF du croquis : rendu en image et regardé.

## La batterie

`npm run niveau` : niveau 3 (`npm run verifier:avant-livraison`), 7 écrans atteints. **Pas jouée** : elle attend ton « oui » (ta règle du 21 décembre 2026), et la poussée sur `main` après elle.

## La demande

> Je veux que tu ailles me vérifier la fiche de sécurité, voir si c'est possible de l'améliorer, vérifier qu'elle fonctionne correctement, qu'il n'y a pas de rustine, pas de doublon, et que tout est bien corrigé à la racine. Je veux que tu fasses des tests en base avec plusieurs chantiers, plusieurs croquis dans tous les sens, voir qu'il n'y ait aucun souci, aucune erreur.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 16 (dont ce document et sa page) |
| écrans atteints | `npm run niveau` | 7 |
| fichiers qui appellent `contexteDuChantier` | `grep -rlw contexteDuChantier src scripts` | 7 |
| fichiers qui appellent `composerFicheSecuritePdf` | `grep -rlw composerFicheSecuritePdf src scripts` | 4 |
| endroits où un doigt devient un point d'un dessin | `grep -rn "getScreenCTM" src --include=*.tsx` | 6 lignes dans 4 fichiers : 2 dans `Croquis.tsx` (le calcul, et le commentaire qui le nomme), 4 dans l'arrosage |
| outils du croquis, tous posés par la suite base | `grep -c ', genre: "' src/lib/croquis-securite.ts` | 13 |
| écrans et textes qui promettent la fiche après suppression du chantier | `grep -rn "même si le chantier est supprimé" src` | 4 (dont le commentaire de `memeSupprime`) |
| rognages dans les PDF | `grep -rn "clip()" src/server/pdf` | 3 lignes dans 2 fichiers (la fiche ; `svg-vers-pdf.ts`, deux fois) |
| ce qui lit le contenu d'une fiche, donc son croquis ramené | `grep -n "lireContenu(" src/server/repositories/fiches-securite.ts` | 5 appels (la fiche lue, « Modifier », compléter une fiche signée, attacher et détacher une photo) et sa définition |
| ce qui peint une marque du croquis | `grep -rln 'case "maison"' src` | 2 (l'écran, le PDF) : les deux lisent `FORME_DES_MARQUES` |
| ce qui lit les mesures partagées | `grep -rlw FORME_DES_MARQUES src scripts` | 4 (la règle, l'écran, le PDF, la suite base) |
| suites navigateur qui ouvrent la fiche | `grep -l "fiche-de-securite\|fiches-securite\|fiche de sécurité" scripts/*-e2e.ts` | 2 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le doigt ramené dans la feuille (`pointDansLaFeuille`) | `grep -rn "getScreenCTM" src --include=*.tsx` : 5 ; les 4 de l'arrosage lisent un plan en mètres, sans feuille bornée : pas le même modèle, **pas vérifié plus loin** (hors du périmètre, les règles de l'arrosage ont leur propre fichier) | `grep -rlw pointDansLaFeuille src` : `Croquis.tsx` seul | `test-fiche-securite-e2e.ts` (20 verts, rouge dégradé), `test-fiche-securite.ts`, `test-fiche-securite-croquis-db.ts` |
| le croquis et la carte rognés (`rogneAuCadre`) | `grep -rn "clip()" src/server/pdf` : 2 ; `svg-vers-pdf.ts` rogne déjà le sien | `grep -rlw composerFicheSecuritePdf src scripts` : 4 | `test-fiche-securite.ts` (la carte), `test-photos-debout-pdf.ts`, `test-fiche-securite-croquis-db.ts` (au pixel) |
| `contexteDuChantier(…, { memeSupprime })` | `grep -rn "même si le chantier est supprimé" src` : la seule promesse est celle de la fiche | `grep -rlw contexteDuChantier src scripts` : 7 ; la signature (`fiche-securite-actions.ts`) garde le défaut et refuse un chantier supprimé, voulu | `test-fiche-securite-db.ts`, `test-patron-sur-les-chantiers-db.ts`, `test-appariement-chantiers.ts`, `test-fiche-securite-croquis-db.ts`, l'e2e |
| l'assemblage du PDF sorti de la route (`pdfDeLaFicheDeSecurite`) | `grep -rn "export async function pdfDe" src` : les avoirs et les factures d'acompte font déjà ainsi | `grep -rlw pdfDeLaFicheDeSecurite src scripts` : la route et la suite base | `scripts/test-fiche-securite-e2e.ts` (« le PDF répond », « le chantier supprimé »), `scripts/test-fiche-securite-croquis-db.ts` (le PDF de chaque fiche) |
| `aUneVraieCase` | `grep -rn "REPONSES_VIDES" src` : `cocher` s'en sert pour décocher, autre question | `grep -rlw aUneVraieCase src` : l'écran et le minimum légal | `test-fiche-securite.ts`, l'e2e (le minimum légal se remplit) |
| `croquisDansLaFeuille`, dans `croquisRecu` et `lireContenu` | `grep -rn "Math.round(x\." src/lib/croquis-securite.ts` : plus rien, l'arrondi passe par la fonction | `grep -n "lireContenu(" src/server/repositories/fiches-securite.ts` : 5 appels, toute fiche lue ; `grep -rlw croquisRecu src scripts` : `contenuRecu` et deux suites. Coût mesuré : 1,8 ms pour le croquis le plus chargé (10 traits de 4 000 points, 290 repères) | `test-fiche-securite-croquis-db.ts` (rouge sans la lecture ramenée), `test-fiche-securite-db.ts`, `test-fiche-signee-db.ts`, l'e2e |
| `FORME_DES_MARQUES`, `motDeLaZone` | `grep -rln 'case "maison"' src` : 2, les deux corrigés | l'éditeur, l'aperçu (même composant), le PDF ; la légende garde ses symboles (`SymboleDOutil`), autre dessin à une autre échelle | `test-polices-documents.ts` (98), `test-fiche-securite-croquis-db.ts` (rognage au pixel, avec les mesures partagées), `test-fiche-securite.ts` (le mot de zone), l'e2e ; regardés : l'éditeur, l'aperçu, le PDF |
| `preremplirLaFiche` descendu dans `src/lib/` | `grep -rn "function preremplir" src` : une seule | `grep -rlw preremplirLaFiche src scripts` : l'écran et sa suite | `test-fiche-securite.ts`, l'e2e (la fiche neuve), l'étape 1 regardée |
| « Carte IGN incomplète » | `grep -rn "catch" src/server/pdf/fiche-securite-pdf.ts` : les photos illisibles le disent déjà sur la feuille | `grep -rlw composerFicheSecuritePdf src scripts` : 4 | `test-fiche-securite-croquis-db.ts` (tuile illisible, carte entière), `test-fiche-securite.ts` (la carte) |
| `numerosDesArbresALire`, `outilsDeLaLegende`, `numeroDeLaZone`, `LONGUEUR_MAX_D_UNE_ZONE` dans l'écran | `grep -rn 'x.t === "danger").length\|slice(0, 80)' src` : plus rien dans la fiche | `grep -rlw outilsDeLaLegende src` : `Croquis.tsx` et le PDF | `test-fiche-securite.ts`, `test-polices-documents.ts`, `test-fiche-securite-croquis-db.ts`, l'e2e |

## La revue indépendante

Un agent seul, en lecture, sans la conversation (skill `revue-des-oublis`). Neuf trouvailles ; huit corrigées, une écartée en partie.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut ailleurs : la bande hors feuille (`grep -n "dansLeCadre" src/lib/croquis-securite.ts`) | 1. Les repères d'avant restés dans la bande −50..0 : rognés à l'aperçu et au PDF, hors de portée du doigt, comptés dans les numéros | **corrigé** : `croquisDansLaFeuille` (`src/lib/croquis-securite.ts:127`), appelée par `croquisRecu` et par `lireContenu` (`src/server/repositories/fiches-securite.ts:55`) ; cas de la suite base refait, rouge sans la lecture ramenée |
| ce que la demande voulait, et les règles du lot (`CLAUDE.md` §3 et §5) | 2. `preremplir` renvoyé à un autre lot alors que ce n'est pas un choix à toi ; « Fermer sans valider » garde ce qui a été dessiné | **corrigé** pour le pré-remplissage : `preremplirLaFiche` (`src/lib/fiche-securite.ts:823`), avec son cas ; la ligne du `TODO.md` retirée. **Écarté** pour la flèche : l'éditeur écrit dans la fiche à chaque trait (`FormulaireFicheDeSecurite.tsx:978`), la flèche ne retire que la vérification (`:980`) ; l'« Annuler » de « Tout effacer » reste un geste à dessiner |
| un doublon de calcul entre l'écran et le PDF (`grep -rn 'case "maison"' src`) | 3. Le dessin du croquis écrit deux fois, déjà divergent (maison, mot de zone) ; la suite recopie `46 + 4` | **corrigé** : `FORME_DES_MARQUES` et `motDeLaZone` (`src/lib/croquis-securite.ts:149`, `:167`), lus par `Croquis.tsx` et le PDF ; la suite lit `FORME_DES_MARQUES.danger` ; éditeur, aperçu et PDF regardés |
| le geste par la porte d'entrée (`CLAUDE.md` §5 quater) | 4. Le cas « chantier supprimé » passait par SQL et la route, pas par la liste et la visionneuse | **corrigé** : le cas touche la fiche dans la liste de Paysage, « Ouvrir le PDF », attend la feuille peinte (`[data-atlas='page-pdf']`, `VisionneusePdf.tsx:286`) et l'absence de refus. La suppression elle-même reste en SQL : elle a ses suites (`supprimerChantierAction`), le cas éprouve ce que la fiche devient |
| les écrans atteints (`npm run niveau` : 7) | 5. Aucun écran dit regardé | **corrigé** : voir « Les écrans regardés » ; `/chantiers` n'a pas de page, sur `main` non plus |
| les nombres du document, recomptés par `git diff --name-only origin/main...HEAD`, `grep -rn "getScreenCTM" src --include=*.tsx`, `grep -rn "clip()" src/server/pdf` | 6. Fichiers « 17 » (rien de commité, la commande rendait 0), `getScreenCTM` « 5 », `clip()` « 2 » | **corrigé** : 16 avec la page du document (`git diff --name-only origin/main...HEAD \| wc -l`, après le commit), 6 lignes dans 4 fichiers, 3 lignes dans 2 fichiers (`svg-vers-pdf.ts:212`, `:277`, `fiche-securite-pdf.ts:327`) |
| la mémoire du dépôt (`grep -n "FICHE DE SÉCURITÉ" HANDOVER.md`) | 7. La carte de la fiche ignorait le PDF composé depuis la base et la suite neuve | **corrigé** : `HANDOVER.md`, « La fiche de sécurité » (le croquis, le PDF, les suites) ; `node scripts/verifier-memoire.mjs` vert |
| ce qu'un commentaire affirme, relu dans le code (`fiches-securite.ts:98-108` contre `grep -n "contexteDuChantier(" src/app/planning/fiche-securite-actions.ts`) | 8. Le commentaire de `memeSupprime` disait qu'enregistrer et rouvrir refusent un chantier supprimé : faux | **corrigé**, le commentaire (`src/server/repositories/fiches-securite.ts:98-108`) : `exigerChantierDansSaPortee` ne lit pas la suppression (`src/server/garde-action.ts:192-204`) ; seuls ouvrir, signer et finaliser appellent `contexteDuChantier` (`fiche-securite-actions.ts:98`, `:203`, `:301`). Pas de garde ajoutée : écrire une fiche déjà ouverte ne fait aucun tort, et la fiche se garde deux ans |
| un `catch` qui avale (`grep -n "catch" src/server/pdf/fiche-securite-pdf.ts`) | 9. Une tuile de carte illisible laissait un trou muet sur le papier | **corrigé** : « Carte IGN incomplète » (`src/server/pdf/fiche-securite-pdf.ts:452`), avec son cas en base |
| ce qu'elle n'a pas pu vérifier | combien de croquis de ta base ont un repère dans la bande ; le téléphone en largeur (marges à gauche et à droite : éprouvé seulement en unitaire) ; l'orientation EXIF des fonds ; les bornes des dessins de l'arrosage ; la visionneuse sur la fiche d'un chantier supprimé | la visionneuse est désormais éprouvée (trouvaille 4). Le reste est **pas vérifié** : ta base ne se lit pas d'ici ; un croquis de forme cassée (un trait à nombre impair de points), s'il en existe un d'avant la vérification du serveur, cassait déjà l'écran et le PDF ; la lecture ramenée ne lève pas d'erreur dessus (essayé : `[1,2,3]` devient `[1,2,3,null]`) |

## La mesure

- trouvé par la revue : 9
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

Écrit aussi dans `TODO.md`, « Fiche de sécurité : ce que la revue du 26 décembre 2026 laisse à trancher ».

| | Qui tranche | Ce que je recommande |
|---|---|---|
| Le PDF d'une fiche **signée** se refait avec le chantier d'aujourd'hui : déplacé au planning, renommé ou réadressé, il change la date, le nom ou l'adresse d'une fiche déjà signée | toi | figer à la signature ce que le PDF lit du chantier (en deux temps : une colonne écrite à la signature, puis lue) |
| Un fond de croquis remplacé reste sur la fiche et s'imprime sous « Photos du balisage » | toi | le retirer de la fiche quand le fond change : il n'avait été pris que pour le fond |
| « Arbre 3, numéro 3 sur le croquis » s'écrit même sans troisième arbre au croquis | toi | une autre phrase dans ce cas |
| Un repère posé tout au bord (là où le doigt arrive désormais quand il touche la marge) se voit à moitié dans l'aperçu et sur le PDF : un arbre au bord du haut montre la moitié de son numéro. Vu à l'écran, le 26 décembre 2026 | toi, sur une planche | le garder entier dans la feuille (un arbre arrive à 15 du bord, pas sur le bord) |
| « Tout effacer » vide le croquis sans retour | toi, sur une planche | un « Annuler » après « Tout effacer » |
| La maison est désormais barrée sur le PDF comme à l'écran (j'ai pris l'écran pour modèle) | toi | la garder ainsi ; si tu préfères le rectangle seul, il change aux deux endroits d'un coup |
| Le nombre de travailleurs d'une fiche neuve suit le nombre d'équipes du planning, puis celui des présents ; le PDF l'imprime « de l'entreprise » ; une personne du planning absente de l'équipe de la fiche n'est jamais appelée à signer | toi | dire ce que ce nombre compte |
