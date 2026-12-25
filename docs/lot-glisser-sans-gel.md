# La ligne glissée ne gèle plus, et la page ne saute plus sous le doigt

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « elle freeze et reste bloquée sur la dernière ligne » | **corrigé à la racine** | `src/components/atlas/useGlisserLesLignes.ts`, `auToucher` : la suite du toucher s'écoute sur l'élément où il a commencé |
| « c'est pas fluide » | **corrigé** pour la part mesurée : la page sautait d'une hauteur de ligne au passage d'une TVA (Chrome, Android). Le reste du geste était déjà à moins de 67 ms par image, processeur ralenti quatre fois | `lever` : `racine.style.overflowAnchor = "none"` le temps du geste |
| le même défaut sur la facture | **corrigé** du même coup : c'est le même crochet | `TravauxSupplementairesClient.tsx` appelle `useGlisserLesLignes` deux fois |

## Ce qui se passait

**Le gel.** Le navigateur adresse tout un toucher à l'élément où le doigt s'est
posé. Le crochet écoutait la suite (mouvements, lâcher) sur le tableau, par
remontée. Passée dans l'autre TVA, la ligne change de bloc : React la recrée,
et l'ancien élément quitte la page. Détaché, ce qu'il reçoit ne remonte plus.
Mesuré sur ton écran d'iPhone (Chromium, touchers rejoués) : 33 mouvements sur
167 arrivaient au tableau, le lâcher jamais. La ligne restait en l'air au bout
du devis, le défilement automatique continuait seul (`scrollY` de 2091 à 2347
sans bouger le doigt), rien ne s'écrivait, et `commencer` refusait ensuite tout
appui puisque le geste n'était jamais fini : plus aucune ligne ne se soulevait
avant de recharger la page.

**Le saut.** Chrome ancre le défilement : quand le contenu bouge au-dessus de
ce qu'on regarde, il décale la page pour compenser. Au passage d'une TVA à
l'autre, il remontait la page de 239 px (une ligne) sous le doigt, et la ligne
se posait une place plus haut que là où il la tenait. Safari n'ancre pas
(`useAncrageDuGeste.ts` le dit déjà) : sur ton iPhone, c'est le gel que tu
voyais.

**Ce qui n'était pas en cause, mesuré avant de toucher quoi que ce soit.** Sur
l'appli construite comme en production, processeur ralenti quatre fois, une
seule image dépasse 34 ms pendant le geste (67 ms, au passage de TVA). Les
trous de 130 à 200 ms vus d'abord venaient du mode développement (`jsxDEV`),
absent chez toi. Aucune « optimisation » n'a donc été ajoutée.

## La correction

- `auToucher` pose `touchmove`, `touchend` et `touchcancel` sur l'élément
  touché, et `quitterLeDoigt` les retire au lâcher, à l'interruption et au
  démontage. Ce que la correction a supprimé : les trois écouteurs du tableau
  (`racine.addEventListener("touchmove" | "touchend" | "touchcancel")`) et
  leurs retraits, qui compensaient en n'entendant que les touchers encore
  attachés.
- `lever` coupe l'ancrage sur le tableau, `redescendre` le rend une fois la
  ligne posée, et le démontage aussi. Rien n'est supprimé pour celle-ci : il n'y
  avait rien qui compensait le saut, la ligne se posait simplement au mauvais
  endroit.

## Ce qui a été fait autrement, et pourquoi

- **Pas d'écouteurs sur `document`** : un élément détaché ne remonte pas
  jusqu'à lui non plus. Seul l'élément touché reçoit tout.
- **Pas de garde-fou « si le lâcher ne vient pas, tout remettre au bout de N
  secondes »** : ce serait un pansement par-dessus la cause, qui est réparée.
- **L'ancrage coupé sur le tableau, pas sur la page entière** : le reste de la
  page ne bouge pas pendant le geste, et rien d'autre n'a à changer de
  comportement.

## La demande

> Quand je clique sur une ligne pour la déplacer, c'est pas fluide et souvent ça bug elle freeze et reste bloquer sur la dernière ligne
> Pas de rustine pas de doublon corrige tout à la racine et rien de casser ailleurs

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 8 : le crochet, les deux suites navigateur, `ARCHITECTURE.md`, `HANDOVER.md`, `CHANGELOG.md`, ce document et sa page |
| écrans atteints | `npm run niveau` | 1 (/chantiers), niveau 3 |
| appels du crochet | `grep -rn "= useGlisserLesLignes(" src/` | 3, dans 2 écrans (devis, facture) |
| écrans qui posent `data-glisser-ligne` | `grep -rln "data-glisser-ligne" src/app/` | 2, les mêmes |
| suites du geste | `grep -rln "useGlisserLesLignes\|glisser-une-ligne\|glisser-ligne-facture" scripts/` | 4 : `test-glisser-une-ligne.ts`, `test-glisser-ligne-facture-db.ts`, `test-glisser-une-ligne-e2e.ts`, `test-glisser-ligne-facture-e2e.ts` |
| écouteurs de toucher posés à la main | `grep -rn 'addEventListener("touch\(move\|end\|cancel\)"' src/` | 9 lignes, 3 fichiers : `GesteRetour.tsx`, `ZoomDuDocument.tsx`, ce crochet |
| gestes au doigt par les props de React | `grep -rln "onTouchMove\|onTouchEnd" src/` | 1 : `VisionneusePhoto.tsx` |
| `overflowAnchor` dans `src/` | `grep -rn "overflowAnchor" src/` | 3, toutes dans ce crochet |
| écrans regardés | `npm run voir` | 0 : le lot ne change rien de ce qu'un écran montre au repos, et `voir` ne joue pas un geste. L'état pendant le geste (la carte en l'air, l'ordre, le défilement) est lu dans la page par les deux suites. À l'œil : pas vérifiable ICI |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la suite du toucher écoutée sur l'élément touché | `grep -rn 'addEventListener("touch\(move\|end\|cancel\)"' src/` : `GesteRetour.tsx:138` écoute sur `document`, `ZoomDuDocument.tsx:211` sur son cadre ; `grep -rln "onTouchMove\|onTouchEnd" src/` : `VisionneusePhoto.tsx`. Aucun des trois ne recrée l'élément touché pendant son geste (le retour translate la page, le zoom change `zoom`, la visionneuse ne change de photo qu'au lâcher) : la cause n'y existe pas | `grep -rn "= useGlisserLesLignes(" src/` : 3 appels, `DevisCompletClient.tsx:893`, `TravauxSupplementairesClient.tsx:766` et `:767` | `npm run test:e2e -- --seulement "glisser-une-ligne-e2e,glisser-ligne-facture-e2e"` : 2 suites sur 2, 19 cas ; le cas neuf de chaque suite rouge sur l'ancien crochet (« la ligne reste en l'air ») |
| l'ancrage coupé pendant le geste | `grep -rln "data-glisser-ligne" src/app/` : seuls le devis et la facture réordonnent sous le doigt, tous deux par ce crochet | `grep -rn "= useGlisserLesLignes(" src/` : les mêmes 3 appels | `test-glisser-une-ligne-e2e.ts` : le cas neuf rouge sans la ligne (« la page a sauté sous la ligne tenue »), vert avec ; le cas « LA B » vérifie toujours que la page reste où il regarde après le lâcher |
| la souris, inchangée | `grep -n "document.addEventListener(\"mouse" src/components/atlas/useGlisserLesLignes.ts` : elle s'écoute déjà sur la page entière, d'où le défaut invisible aux cas à la souris | `grep -ln "page.mouse" scripts/test-glisser-*-e2e.ts` : les deux suites | `npm run test:e2e -- --seulement "glisser-une-ligne-e2e,glisser-ligne-facture-e2e"` : leurs cas à la souris, verts |
| les règles de la place (`placer`, `poserLaLigneGlissee`) | non touchées : `git diff origin/main -- src/lib/` vide | `test-glisser-une-ligne.ts`, `test-glisser-ligne-facture-db.ts` | `npx tsx scripts/test-glisser-une-ligne.ts` : vert ; `npx tsx scripts/test-glisser-ligne-facture-db.ts` sous `atlas_app` : 0 échec |

Et partout : `npx tsc --noEmit` à 0 ; `test-pas-de-pansement.ts`, `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts`, `test-chartes-lisibles.ts` verts.

## La revue indépendante

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la mémoire du dépôt : `git grep -n "useGlisserLesLignes" -- '*.md'`, `ARCHITECTURE.md` §652 lu | le paragraphe du geste ne disait pas la nouvelle règle | corrigé : un paragraphe ajouté à §652, sous « Le doigt passe par `touch*` » (`grep -n "La suite du toucher" ARCHITECTURE.md`) |
| la liste « Avant d'y toucher » du crochet, `HANDOVER.md` : `sed -n 164,171p HANDOVER.md` | rien n'y empêchait de remettre les écouteurs sur le conteneur | corrigé : une ligne ajoutée, qui nomme les deux suites rouges dans ce cas (`grep -n "jamais sur le conteneur" HANDOVER.md`) |
| `grep -n "defilement" scripts/test-glisser-ligne-facture-e2e.ts` | le cas neuf de la facture ne mesurait pas le saut de la page | corrigé en partie : la mesure est remise, sur un trajet raccourci (le premier touchait le bord bas, où le geste fait défiler exprès). Jouée sans la ligne de l'ancrage (`npx tsx scripts/test-glisser-ligne-facture-e2e.ts`), elle reste verte : sur cette facture, ce trajet ne fait pas sauter la page. Le saut n'est vu rouge que sur le devis |
| les 8 commandes des inventaires, rejouées (`git diff --name-only origin/main \| wc -l`) | « fichiers du lot » disait 7, la commande en rendait 4 (rien n'était commité) | corrigé : la commande vise le commit (`git diff --name-only origin/main...HEAD`), et le nombre se relit après lui |
| `npm run niveau` puis `grep -n "npm run voir" docs/lot-glisser-sans-gel.md` | aucun écran dit regardé, ni « pas vérifiable » | corrigé : la ligne « écrans regardés » des inventaires, avec sa raison ; `git diff origin/main -- src/app/` est vide, aucun écran ne change au repos |
| sa demande phrase par phrase contre `useGlisserLesLignes.ts:296` | « pas fluide » n'est relié à aucune cause sur iPhone, où l'ancrage ne change rien | écarté, avec sa mesure (le profil et les images comptées par une sonde sur `next start`, retirée depuis) : sur l'appli construite, processeur ralenti quatre fois, le geste ne perd qu'une image de 67 ms (passage de TVA) ; ce qui se voyait comme « pas fluide » sur iPhone est, selon toute vraisemblance, le gel lui-même (la ligne ne suit plus, la page défile seule). C'est une hypothèse, confiance moyenne, que seul un vrai iPhone tranche (« Ce qui reste ouvert ») |
| `useGlisserLesLignes.ts:309` et `:411` : une ligne restée levée refuse tout geste | faire achever la ligne restée levée par le doigt suivant | écarté : ce serait un cas à côté de la règle, pour un lâcher perdu dont la cause est réparée. Le lâcher arrive désormais à l'élément touché, détaché ou non (vu dans la sonde : 178 mouvements reçus sur 178, `connectee: false`) |
| ce qu'elle n'a pas pu vérifier | Safari ; l'ancrage posé sur le tableau plutôt que sur la page ; le coût d'un rendu à chaque place | Safari : pas vérifiable ICI, ouvert. L'ancrage : la hauteur du tableau ne change pas pendant le geste (`categoriesPendantLeGlisse` garde les bandes, `src/lib/glisser-une-ligne.ts:33`), et la suite du devis le voit tenir. Le coût : mesuré, profil du navigateur sur l'appli construite (`next build`, puis `next start`), une image au plus au-dessus de 34 ms |

## La mesure

- trouvé par la revue : 7 (5 corrigés, dont un en partie ; 2 écartés avec leur raison)
- trouvé par le patron après livraison : 0

## La batterie commune des trois lots

Sa demande : *« Prend la session cumul avec toi et sélection de date et joue une seule batterie pour vous 3 »*. Réunis : ce lot, la main d'œuvre additionnée (`origin/claude/sleepy-clarke-jaj23k`) et les jours d'école (`origin/claude/brave-ptolemy-9q2ml1`).

| Batterie | Résultat | Les rouges, et ce qui en a été fait |
|---|---|---|
| 1 | base 778/778, navigateur 270/272 | `test-ligne-planning-e2e` attendait « 1 janvier » où l'écran écrit « 1ᵉʳ janvier » (`quantieme`, `src/lib/jour.ts`), puis prenait le 1ᵉʳ janvier, férié et sans chantier, pour mesurer un chantier : rouge sur `main` aussi (`npx tsx scripts/verifier-rouge-prealable.ts`), corrigé dans le contrôle. Le cas neuf du devis, au doigt : rouge par le défilement voulu du geste, pas par l'ancrage |
| 2 | une base arrêtée par un redémarrage de la machine : rien de mesuré ; relancée, base 778/778, navigateur 271/272 | le même cas du devis |
| 3 | une base arrêtée par un redémarrage : rien de mesuré ; relancée, base 778/778, navigateur 271/272 | le même cas du devis |
| 4 | base 778/778, navigateur 271/272 | le même cas : plus de saut compté, mais la ligne posée au-dessus de « Charmilles » : le doigt partait dans la bande du haut, et la page remontait dès la ligne soulevée |

**Ce qu'avait ce cas.** Sur l'écran de l'iPhone, une ligne du devis fait près de 470 px sur l'appli construite (435 en mode développement) ; glissée sous sa voisine, le doigt parcourt plus que les 484 px hors des bandes où le crochet fait défiler exprès (`BORD_PX`). Le contrôle comparait le défilement avant et après : il prenait ce défilement voulu pour un saut. Deux essais écartés : garder le doigt hors des bandes (le trajet ne tient pas dans l'écran), un écran plus haut (à 900 px, Chrome n'ancre plus : le cas passait vert sans la correction, il ne voyait plus rien). Retenu : la règle elle-même, la page ne bouge que par le défilement du geste. `scripts/_saut-sous-le-doigt-e2e.ts` compte ce que le crochet fait défiler (`scrollBy`) ; ce qui reste est un saut. Les cas « dans l'autre TVA » du devis et de la facture le mesurent.

**Après la quatrième, mesuré au lieu de deviné.** Une sonde a relevé, pas à pas, le défilement et l'ordre des lignes, avec et sans la correction : le saut ne se produit que quand le haut de la ligne tenue dépasse au-dessus de l'écran (à 5 px au-dessus, la page sautait de 239 px ; à 0 px, rien). Chrome s'ancre alors sur la ligne même qu'on tient, et elle est recréée dans l'autre TVA. Sur son iPhone, où une ligne fait près de 470 px, c'est le cas ordinaire. Le cas du devis tient donc la ligne par « Prix unitaire HT », posé juste sous la bande du haut (`BORD_PX`, exporté du crochet pour ne pas recopier le chiffre), et refuse de conclure si le haut de la ligne ne dépasse pas, ou si le doigt sortirait de l'écran. Joué : `npm run test:e2e -- --seulement "glisser-une-ligne-e2e,glisser-ligne-facture-e2e"`, 2 sur 2, trois fois ; sans la ligne de l'ancrage, rouge, « la page a sauté sous la ligne tenue », −239 px.

**Ce que la correction a supprimé** : les retouches de trajet des batteries 1 et 2 (le doigt centré, la garde des bandes, l'export de `BORD_PX`), remises comme sur ce lot avant la batterie (`git diff 971971723 -- src/` vide).

**Joué.** `npm run test:e2e -- --seulement "glisser-une-ligne-e2e,glisser-ligne-facture-e2e"` : 2 suites sur 2, deux fois ; sans la ligne de l'ancrage, `glisser-une-ligne-e2e` : 0 sur 1, « la page a sauté sous la ligne tenue ». `test-ligne-planning-e2e` : 6 cas sur 6, deux fois. `npx tsc --noEmit` à 0 ; `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts` verts.

## Ce qui reste ouvert

| | Qui |
|---|---|
| le geste sur un vrai iPhone : ici, Chromium rejoue les touchers comme Safari les reçoit, mais Safari lui-même n'a pas tourné. Pas vérifiable ICI | toi, sur ton espace, une fois sur `main` : glisser une ligne d'une TVA à l'autre, puis en soulever une autre |
| la batterie de livraison (niveau 3), puis `main` | ton « oui » (donné pour la cinquième) |
