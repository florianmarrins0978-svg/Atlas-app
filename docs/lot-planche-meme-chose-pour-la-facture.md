# Planche : la même chose pour la facture

22 décembre 2026. Niveau 1 (`npm run niveau` : rien qui s'exécute). Rien dans `src/`.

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

**Fait autrement que d'habitude** : les vrais composants `AllureClient` et `PlacerClient` tournent dans l'enveloppe du vrai écran figé, leurs actions tenues en mémoire (`actions.ts`), au lieu d'un dessin retouché. `composer.mjs` s'arrête si un point d'accroche a bougé dans `src/`. **Ce que la planche ne fait pas** : lire une photo (elle le dit), et, sur « Placer », récrire la page dans une autre police que celle de la photo ou celle d'origine.

## Ce que le code devra toucher

Tiré de `grep -rnE "docPlaces|docAccent|docFond\b|docTypographie|sesLogos|logosDocuments" src`, à refaire au codage :

- `schema.ts` et une migration qui étend : l'allure, les places, le logo et le fond de la facture. Vides, la facture porte l'allure commune d'aujourd'hui ; au premier réglage du devis seul, elle garde ce qu'elle portait, comme sur la planche.
- `entreprises.ts`, `logos-documents.ts`, `lire-allure-devis.ts`, `reglages/documents/actions.ts` : dire de quel document on parle.
- `factures.ts` : l'émission, la page du client et la facture d'exemple prennent l'allure de la facture. Une facture déjà émise ne change pas. L'avoir suit la facture (`avoirs.ts:138`, déjà ainsi).
- `api/fichiers/[...key]/route.ts` (le droit de lire l'image) et `export-entreprise.ts`.
- Un même fichier d'image servira aux deux : l'effacer au « Changer » de l'un ne doit pas l'enlever à l'autre.

## Les contrôles

- `node appli/scripts/devis-et-facture/parcourir.mjs` : 33 vérifications, toutes vertes. Le parcours entier sur téléphone, chaque réglage de la facture, et le devis identique à la fin.
- `npx tsc --noEmit` : aucune erreur.
- Batterie : pas jouée, aucun code de l'appli ne change. Son iPhone : pas vérifié ici.

## Ce qui reste ouvert

La planche : à lui de dire si elle lui va. Le code ensuite, niveau 3.
