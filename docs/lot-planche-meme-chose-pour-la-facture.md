# Planche : la même chose pour la facture

22 décembre 2026. Niveau 2 (`npm run niveau`, lot commité : les scripts de la planche passent par `tsc`). Rien dans `src/`.

## La demande

> « Je viens de changer l'allure de mon devis en prenant celui que j'avais en photo. Et si j'ai envie qu'ils reprennent par exemple la même chose pour la facture, il faudrait rajouter un bouton pour dire qu'en gros, ce que je veux pour le devis, et ben, je veux la même chose pour la facture. Et du coup, après, on peut pareil régler tout ce qu'on peut régler pour le devis. On peut également le régler pour la facture. Donc si on veut déplacer les logos, les fonds de forme, voilà, la même chose. Et ensuite, on valide les deux comme ça. »

## Ce que l'appli fait aujourd'hui

**Une seule allure sert les deux documents.** Le logo, les couleurs, la police et les places vivent dans un seul jeu de colonnes (`src/server/db/schema.ts:287` à `295`, la table `logos_documents` à la ligne 889). La facture prend celle du jour à son émission et la garde (`src/server/repositories/factures.ts:2781`).

- Sa facture a donc **déjà** pris l'allure qu'il vient de poser sur son devis. L'écran le dit dans sa première phrase, mais l'aperçu ne montre que « DEVIS ».
- « Photographier ma facture » **change aussi le devis** : l'action ne reçoit que la photo, pas le document (`AllureClient.tsx`, `reprendrePhoto`).
- Régler la facture à part est impossible. C'est ce que la planche ajoute.

## Ce que la planche propose

| Point | Verdict | Où |
|---|---|---|
| choisir le document réglé | « Devis » et « Facture » au-dessus de l'aperçu, le rail de « Placer mon logo » repris | `planche.tsx`, `Onglets` |
| le bouton demandé | « La même chose pour la facture » sous l'aperçu ; il recopie le devis et montre la facture. Depuis la facture : « La même chose que le devis ». Pareils, il laisse place à une ligne qui le dit | `MemeChose` |
| tout régler pour la facture | logo, logos en plus, fond de page, place, taille, angle, texte, police, couleurs, la facture seule | les vrais composants |
| valider les deux | la barre d'enregistrement de l'appli : « Valider les deux », ou le nom du seul qui a changé | `Barre` |

**Décidé sans lui, et à lui dire** : valider remplace « Enregistré au fur et à mesure » sur cet écran. Tant qu'il n'a pas validé, ses documents gardent l'allure d'avant.

**Ce qui est supprimé** : rien, la planche est neuve. Au code, partiront la ligne « Enregistré au fur et à mesure » de ces deux écrans et l'enregistrement à chaque geste.

**Fait autrement que d'habitude** : les vrais composants `AllureClient` et `PlacerClient` tournent dans l'enveloppe du vrai écran figé, leurs actions tenues en mémoire (`actions.ts`), au lieu d'un dessin retouché. `composer.mjs` s'arrête si un point d'accroche a bougé dans `src/`. **Ce que la planche ne fait pas** : lire une photo (elle le dit).

## Ce que le code devra toucher

Les fichiers de l'inventaire ci-dessous, à relire au codage :

- `schema.ts` et une migration qui étend : l'allure, les places, le logo et le fond de la facture. Vides, la facture porte l'allure commune d'aujourd'hui ; au premier réglage du devis seul, elle garde ce qu'elle portait, comme sur la planche.
- `entreprises.ts`, `logos-documents.ts`, `lire-allure-devis.ts`, `reglages/documents/actions.ts` : dire de quel document on parle.
- `factures.ts` : l'émission, la page du client et la facture d'exemple prennent l'allure de la facture. Une facture déjà émise ne change pas. L'avoir suit la facture (`avoirs.ts:138`, déjà ainsi).
- `api/fichiers/[...key]/route.ts` (le droit de lire l'image) et `export-entreprise.ts`.
- **Les mentions** (validité, acompte, bas de page) que la photo reprend sont celles de l'entreprise, communes aux deux documents (`lire-allure-devis.ts:421`). Une photo de la facture les changera donc aussi pour le devis, sauf s'il en veut deux jeux.
- Le contrat d'entretien (`contrats-entretien.ts:452`) prend l'allure commune : il suivra celle du devis, sauf avis contraire.
- Le titre « L'allure de mes devis » reste, sur la planche, au-dessus de l'onglet « Facture ».
- Un même fichier d'image servira aux deux : l'effacer au « Changer » de l'un ne doit pas l'enlever à l'autre.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main` | 14 |
| fichiers de `src/` qui lisent ou écrivent l'allure, les places ou les logos | `grep -rlE "docPlaces\|docAccent\|docFond\b\|docTypographie\|sesLogos\|logosDocuments\|allureDesDocuments" src` | 18 |
| pages du papier rendues | `npx tsx appli/scripts/devis-et-facture/rendre.mts` (chaque police de `TYPOGRAPHIES`, deux documents) | 36 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `appli/scripts/devis-et-facture/`, neuf | aucun défaut corrigé dans `src/` : `git diff --name-only origin/main -- src` : 0 | `git grep -l "appli/scripts/devis-et-facture"` : le dossier et ce document seuls | `npm run verifier:avant-fusion` : 760 suites sur 760 ; `node appli/scripts/devis-et-facture/parcourir.mjs` : 44 sur 44 |
| `appli/essais.html`, un lien de plus | une page liée absente : `git ls-files appli/soignee/la-meme-chose-pour-la-facture.html` : 1, elle y est | `git grep -l "essais.html" -- .github scripts` : `pages.yml`, qui vérifie chaque lien, et cinq scripts | `npx tsx scripts/test-assembler-site.ts`, `npx tsx scripts/test-pages-servies-reprise.ts` |

## Les contrôles

- `node appli/scripts/devis-et-facture/parcourir.mjs` : 44 vérifications, toutes vertes. Le parcours entier sur téléphone, chaque réglage de la facture, et le devis identique à la fin.
- `npm run verifier:avant-fusion` : exigé par le garde-fou, qui refuse la poussée sans son vert.
- Batterie : pas jouée, aucun code de l'appli ne change. Son iPhone : pas vérifié ici.

## La revue indépendante

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les textes qui supposent une seule allure : « devis » et « facture » cherchés par `grep` dans `PlacerClient.tsx`, `pieces.tsx`, `page.tsx`, lecture de `AllureClient.tsx` | « Elle habille votre devis et votre facture » contredisait les onglets ; la page de la facture s'annonçait « votre devis » | corrigés : `appli/scripts/devis-et-facture/composer.mjs:31` et `composer.mjs:39` |
| « régler tout ce qu'on peut régler », en lisant `planche.tsx`, `rendre.mts` et `actions.ts` | sur « Placer », la page gardait la police et l'accent de la photo | corrigé : chaque police est rendue (`rendre.mts:42`), l'encre et l'accent suivent (`planche.tsx:152`), contrôlé par `parcourir.mjs` |
| ce que la photo écrit, en lisant `src/server/ai/services/lire-allure-devis.ts:421` | la planche promettait de ne pas toucher au devis, or les mentions sont communes | la phrase ne parle plus que de l'allure (`actions.ts:106`) ; la question est écrite dans « Ce que le code devra toucher » |
| les boutons jamais touchés : `parcourir.mjs` lu contre les repères `data-atlas` des deux écrans | huit gestes, dont « La même chose que le devis » depuis la facture | tous touchés ; **ce dernier cachait un vrai défaut**, l'écran ne se redessinait pas : corrigé (`planche.tsx:126`), tenu par `parcourir.mjs:46` |
| le code mort : `grep -n PastilleAjout appli/scripts/devis-et-facture/planche.tsx` | un import jamais employé | retiré : `grep -c PastilleAjout appli/scripts/devis-et-facture/planche.tsx` rend 0 |
| refaire la planche : `git ls-files` et l'usage écrit dans `composer.mjs` | l'origine des deux logos n'était pas dite | écrite (`composer.mjs:10`) |
| les sections du document : `grep -n '^## ' docs/lot-planche-meme-chose-pour-la-facture.md` | les inventaires absents | ajoutés : `grep -c "^## Les inventaires" docs/lot-planche-meme-chose-pour-la-facture.md` rend 1 |
| ce qu'elle n'a pas pu vérifier | la page composée, le parcours, les types ; l'adresse publiée | les trois premiers joués par la session (`parcourir.mjs`, `npx tsc --noEmit`) ; l'adresse après la poussée |

## La mesure

- trouvé par la revue : 9
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

Rien : codée le même jour (`docs/lot-la-meme-chose-pour-la-facture.md`). Ses sources, `appli/scripts/devis-et-facture/`, sont parties avec le code : elles s'accrochaient aux deux écrans tels qu'ils étaient avant, et ne se rejouent plus. Elles restent dans git ; la page publiée reste.
