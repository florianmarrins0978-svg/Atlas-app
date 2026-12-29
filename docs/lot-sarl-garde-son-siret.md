# La SARL reprise garde son SIRET

28 décembre 2026. Branche `claude/friendly-wright-xn3y45`. Niveau 3 (`npm run niveau` : rayon de 22 points d'entrée, `src/server/repositories/clients.ts`). **Pas sur `main`** : la batterie attend ton oui.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| tu retapes le nom de ta SARL : le SIRET et le n° TVA reviennent dans leurs cases | corrigé | `src/server/repositories/clients.ts:58-60` (la reconnaissance lit les trois numéros), `src/lib/coordonnees-dictees.ts:450-452` (la pose les remplit, cases vides seulement) |
| depuis sa fiche, « Nouveau chantier » les montre aussi | corrigé | `src/app/chantiers/nouveau/page.tsx:73-75` |
| le code service d'une mairie (Public) revient de même | corrigé | même règle, `src/lib/coordonnees-dictees.ts:452` |
| un SIRET tapé APRÈS la photo ou la note va sur sa fiche | corrigé | `src/app/chantiers/[id]/coordonnees/actions.ts:124-134` |
| « Facturer » sur un devis qui attend garde ce que tu as tapé, et la facture recopie le SIRET | corrigé | `src/app/chantiers/nouveau/FormulaireNouveauChantier.tsx:794-795`, avant `terminerChantierAction` (`src/server/repositories/factures.ts:613` recopie `client.siret` en naissant) |
| un SIRET tapé seul puis la flèche retour : gardé | corrigé | `src/lib/saisie-fiche-client.ts:55-57` |
| « Ce n'est pas lui » retire les numéros qu'Atlas a posés, garde ceux que tu as retouchés | corrigé | `FormulaireNouveauChantier.tsx:329` (`retouche`, appelée par chaque case ; `parLui` jusqu'à la batterie) et `ceNestPasLui` |
| un SIRET différent de celui de sa fiche ne le remplace pas | inchangé, voulu : la fiche ne se complète que dans le vide (`completerLaFiche`, `clients.ts:296-298`) ; on corrige depuis « Ses coordonnées » | |

## Ce qui se passait

Deux défauts, l'un d'affichage, l'autre de mémoire.

1. **L'écran ne reposait que le téléphone, l'e-mail, l'adresse et le canal.** La reconnaissance (`clientsQuOnPeutReconnaitre`) ne lisait pas les numéros, et `champsARemplir` ne les connaissait pas. Ta fiche les gardait ; l'écran ne te les rendait jamais.
2. **Les numéros n'allaient sur la fiche que par une seule porte**, la création du chantier depuis l'écran (`creerChantierAction`). Un chantier déjà créé par la photo ou la note passait par `reprendreChantierAction`, qui les ignorait ; « Facturer » sur un devis en attente ne gardait rien ; la flèche retour ne les comptait pas comme une saisie.

## La correction

- Une seule écriture, `completerSaFicheDeLaSaisie` (`clients.ts:322`), appelée par les trois portes : la création, la reprise après photo ou note, « Facturer ». Elle lit les numéros comme l'écran les signale (`siretLu`, `numeroTvaLu`, `referenceChorusLue`) et seulement dans les cases que la civilité ouvre (`casesDuClient`).
- La reconnaissance et la liste de propositions rendent les trois numéros ; la pose les remplit si la case est vide (« FR » seul compte pour vide).
- La reconnaissance ne repart que sur le nom, le téléphone et l'e-mail (`useEffectEvent`, `FormulaireNouveauChantier.tsx:434`) : une case que tu vides ne revient pas toute seule.

**Ce que la correction a supprimé** : dans `src/app/chantiers/nouveau/actions.ts`, le bloc qui écrivait les numéros en ligne et l'appel direct à `completerLaFiche` dans la branche du client connu, remplacés par l'écriture unique ; cinq imports devenus inutiles (`casesDuClient` en valeur, `referenceChorusLue`, `siretLu`, `numeroTvaLu`, `completerLaFiche`).

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| **la fiche se complète, elle ne s'écrase pas** | la règle existante (`completerLaFiche`) : un SIRET tapé de travers sur un chantier n'efface pas le bon. Changer la fiche reste le rôle de « Ses coordonnées » |
| **la question de la reconnaissance ne dépend plus des cases** | la revue l'a montré : dépendre de toutes les cases relançait la question à chaque pause dans le SIRET et reposait une case que tu venais de vider |
| **rien sur le registre des entreprises** | c'est ta première question, en planche (`docs/lot-planche-siret-remplit-la-fiche-client.md`), qui attend ton choix A ou B |

## La demande

*« D'ailleurs quand je Repprend mon client sarl et que j'ai déjà écrit son siret il me le réécrit pas il faut le garder en mémoire »*

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only HEAD` | 12 de code et de suites ; 16 avec ce document, sa page, `CHANGELOG.md` et `TODO.md` |
| écrans atteints | `npm run niveau` | 14 |
| appelants de `champsARemplir` | `git grep -l "\bchampsARemplir\b" -- src scripts` | 4 : sa définition, l'écran, `test-coordonnees-dictees.ts`, `test-attente-longue.ts` |
| appelants de `completerLaFiche` | `git grep -l "\bcompleterLaFiche\b" -- src scripts` | 3 : `clients.ts`, `test-rapprochement-client-db.ts`, `test-facture-sans-devis-e2e.ts` |
| portes qui écrivent la saisie sur la fiche | `git grep -l "\bcompleterSaFicheDeLaSaisie\b" -- src` | 3 : `clients.ts`, `chantiers/nouveau/actions.ts`, `chantiers/[id]/coordonnees/actions.ts` |
| lecteurs de `clientsQuOnPeutReconnaitre` | `git grep -l "\bclientsQuOnPeutReconnaitre\b" -- src scripts` | 5 : `clients.ts`, l'import de tableau, l'import de pièces, et leurs deux suites base |
| lecteurs de `ClientReconnu` | `git grep -l "\bClientReconnu\b" -- src scripts` | 2 : `clients.ts`, l'écran |
| lecteurs de `SaisieFicheClient` | `git grep -l "saisie-fiche-client" -- src scripts` | 2 : l'écran, `test-saisie-fiche-client.ts` |
| pièces qui recopient le SIRET du client | `git grep -n "clientSiret: client" -- src/server` | 3 : `devis.ts:365`, `factures-d-acompte.ts:115`, `factures.ts:613` |
| suites navigateur des écrans touchés, jouées | `npm run test:e2e -- --seulement "<21 suites>"` | 21 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la reconnaissance lit les trois numéros (`clients.ts:58-60`, `:145-147`) | `git grep -n "clientsQuOnPeutReconnaitre" -- src` : l'import de tableau et de pièces lisent les mêmes lignes, et n'emploient que les champs qu'ils nomment | `git grep -l "\bclientsQuOnPeutReconnaitre\b" -- src scripts` : 5 | `test-import-tableau-db.ts`, `test-pieces-importees-db.ts`, `test-rapprochement-client-db.ts` : verts ; `test-client-reconnu-e2e.ts` |
| `champsARemplir` pose les numéros | `git grep -n "champsARemplir" -- src` : une seule pose, partagée par la reconnaissance, la liste et la dictée | `git grep -l "\bchampsARemplir\b" -- src scripts` : 4 | `test-coordonnees-dictees.ts` (60 ✓, 5 cas neufs), `test-attente-longue.ts` : verts |
| l'écriture unique `completerSaFicheDeLaSaisie` | `git grep -n "completerLaFiche(" -- src` : deux appelants, `trouverOuCreerClient` (`clients.ts:220`) et elle (`:349`) ; plus aucune écriture des numéros à part | `git grep -l "\bcompleterSaFicheDeLaSaisie\b" -- src` : 3 | `test-nouveau-chantier-action.ts`, `test-facture-sans-devis-db.ts`, `test-rapprochement-client-db.ts` : verts |
| `reprendreChantierAction` écrit les numéros | `git grep -n "export async function reprendreChantierAction" -- src` : celle des chantiers ; celle de `clients/[id]/coordonnees` n'est qu'un commentaire qui la nomme | `git grep -l "reprendreChantierAction" -- src` : l'écran de création | `test-client-reconnu-e2e.ts` (le SIRET tapé après la photo) |
| `garderSurSaFicheAction` (neuve) | `git grep -n "declarerLEcriture" -- src/app/chantiers/nouveau/actions.ts` : elle déclare son écriture comme les autres actions | `git grep -l "\bgarderSurSaFicheAction\b" -- src` : 2 | `test-ecritures-declarees.ts` : rouge d'abord (écriture non déclarée), puis vert ; `test-facture-sans-devis-e2e.ts` |
| la flèche compte les numéros (`saisie-fiche-client.ts:55-57`) | `git grep -n "saisieAEnregistrer" -- src` : un seul écran | `git grep -l "saisie-fiche-client" -- src scripts` : 2 | `test-saisie-fiche-client.ts` (4 cas neufs) ; `test-client-reconnu-e2e.ts` (la flèche) |
| `?client=` passe les numéros (`page.tsx:73-75`) | `git grep -n "depuisClient" -- src/app/chantiers/nouveau/page.tsx` : une seule construction | `git grep -l "ClientDeDepart" -- src` : l'écran | `test-client-reconnu-e2e.ts`, `test-repartir-du-client-e2e.ts` |
| la question ne repart que sur nom, téléphone, e-mail (`useEffectEvent`) | `git grep -n "useEffectEvent" -- src` : déjà employé dans `DescriptionMiseEnForme.tsx` | `git grep -n "poserCeQuAtlasSait" -- src` : la reconnaissance et la liste | `test-client-reconnu-e2e.ts` (« une case qu'il vide reste vide ») : rouge sur les anciennes dépendances, vert |
| `parLui` sur chaque case | `grep -n "onChange={set" src/app/chantiers/nouveau/FormulaireNouveauChantier.tsx` : 2 restent nues, le nom et l'adresse du client, qu'Atlas ne pose pas (`poserCeQuAtlasSait`, `:401-411`, pose sept cases, toutes sous `parLui`) | `git grep -n "parLui" -- src` : l'écran seul | `test-client-reconnu-e2e.ts` (« Ce n'est pas lui » garde le SIRET retouché) : rouge sans `parLui`, vert |
| le devis déjà en brouillon | `git grep -n "clientSiret: client" -- src/server` : `getOuCreerDevisBrouillon` remet l'identité du client à chaque ouverture d'un brouillon (`devis.ts:403-412`) ; rien à corriger | `npm run niveau` : 14 écrans | pas vérifié par une suite à part : lu dans le code |

Et partout : `npx tsc --noEmit` (le résultat dans « La mesure »), `test-pas-de-pansement.ts`, `test-pas-de-doublon.ts`, `test-couches.ts`, `test-pas-de-code-mort.ts`, `test-chartes-lisibles.ts`, `test-toujours-un-retour.ts`, `test-nom-cause.ts` : verts.

## La revue indépendante

Jouée une fois (skill `revue-des-oublis`), sur le lot avant ses corrections. Chaque trouvaille relue dans le code avant d'être corrigée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les autres portes qui enregistrent la fiche (lu : `src/app/chantiers/[id]/coordonnees/actions.ts`) | un SIRET tapé après la photo ou la note passe par `reprendreChantierAction`, qui l'ignore | vrai, lu dans `src/app/chantiers/[id]/coordonnees/actions.ts` (aucun numéro dans `ReprendreChantierInput`) : l'écriture unique y est appelée (`:124-134`) ; le cas e2e était rouge avant |
| le geste « Facturer » sur un devis en attente (lu : `FormulaireNouveauChantier.tsx`, branche `vers === "facture"`) | il part sans rien garder de la saisie | vrai, lu dans `FormulaireNouveauChantier.tsx` (la branche `aFacturer.type === "un"` n'enregistrait rien) : `garderSurSaFicheAction` avant `terminerChantierAction` (`:794-795`), pour que `factures.ts:613` recopie le SIRET ; `test-facture-sans-devis-e2e.ts` rouge avant |
| la flèche retour (lu : `src/lib/saisie-fiche-client.ts`) | un SIRET tapé seul n'est pas une saisie : la flèche le jette | vrai, lu dans `src/lib/saisie-fiche-client.ts` (aucun numéro comparé) : comparés (`:55-57`), 4 cas neufs |
| les dépendances de la reconnaissance (lu : `FormulaireNouveauChantier.tsx`, l'effet de la reconnaissance) | ajouter les numéros aux dépendances relance la question à chaque frappe et repose une case vidée | vrai, lu dans l'effet (`[nomClient, telephone, email, …, siret, numeroTva, codeService]`) : `useEffectEvent` (`:434`), dépendances `[nomClient, telephone, email, depart, refuse]` (`:459`) ; rouge vu par mutation |
| « Ce n'est pas lui » (lu : `ceNestPasLui`) | il efface aussi un numéro posé par Atlas puis retouché par toi | vrai, lu dans `ceNestPasLui` (vide tout ce qui est dans `posesParAtlas`) : `parLui` retire la case de `posesParAtlas` dès que tu la touches (`:323-328`) ; rouge vu par mutation |
| la mémoire du dépôt (`git diff --name-only HEAD -- CHANGELOG.md docs/`) | ni `CHANGELOG.md` ni document de retour | vrai, la commande ne rendait rien : ce document, sa page, l'entrée du jour de `CHANGELOG.md` |
| la couverture des suites (`grep -n "cas(" scripts/test-client-reconnu-e2e.ts`) | rien pour Public, la feuille de l'accueil, « Facturer », la liste de propositions | vrai, lu dans `scripts/test-client-reconnu-e2e.ts` (aucun cas SIRET) : cas neufs pour la mairie (code service), la feuille de l'accueil, « Facturer » (`test-facture-sans-devis-e2e.ts`), et la liste de propositions (`son nom commencé la propose`) |
| ce qu'elle n'a pas pu vérifier | si ta vraie SARL a bien un SIRET sur sa fiche en base | pas vérifiable ICI : ta base est sur ton espace, et `clients.ts:296` ne complète que le vide, donc rien ne l'a effacé. Si elle n'en a pas (tapé après une photo, avant ce correctif), retape-le une fois : il restera |

## La mesure

- trouvé par la revue : 7
- trouvé par le patron après livraison : 0

| Contrôle | Résultat |
|---|---|
| reproduit d'abord | sur l'ancien code : 5 cas de `test-client-reconnu-e2e.ts` et 1 de `test-facture-sans-devis-e2e.ts` rouges |
| mutations | anciennes dépendances de l'effet, `parLui` retiré, `setSiret("")` retiré de `ceNestPasLui` : chacun fait rougir son cas |
| suites unitaires | `test-coordonnees-dictees.ts` 60 ✓, `test-saisie-fiche-client.ts`, `test-attente-longue.ts` : verts |
| suites base (base montée) | `test-nouveau-chantier-action.ts`, `test-facture-sans-devis-db.ts`, `test-rapprochement-client-db.ts`, `test-rapprochement-client.ts`, `test-ecritures-declarees.ts`, `test-import-tableau-db.ts`, `test-pieces-importees-db.ts` : verts |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "<21 suites>"` : 20 sur 21. Le rouge, `test-fiche-client-e2e` « un nom de la liste ouvre sa fiche », est préexistant (`TODO.md`, « vu en passant ») : rejoué seul, rouge ; rejoué deux fois sur la base sans le lot (`git stash push -- src scripts`), rouge puis vert, même message (la fiche pas encore là quand la suite lit l'écran). Il n'ouvre aucun écran de ce lot |
| types | `npx tsc --noEmit` : code 0, après les dernières retouches |
| batterie (`npm run verifier:avant-livraison`), sur ton oui du 28 décembre 2026, les trois lots ensemble | première : lint rouge, 8 erreurs `react-hooks/refs` sur `FormulaireNouveauChantier.tsx:327`. `parLui` fabriquait au rendu le gestionnaire qui touche `posesParAtlas` ; il est remplacé par `retouche(champ)`, appelée dans chaque gestionnaire (8 cases). `npm run lint` : 0 erreur ; `test-client-reconnu-e2e`, `test-registre-sous-le-siret-e2e`, `test-choix-civilite-e2e`, `test-forme-juridique-e2e`, `test-modifier-client-e2e` : 5 sur 5 |

## Ce qui reste ouvert

| | Qui |
|---|---|
| la batterie entière, puis `main` | toi : ton go |
| ta SARL réelle : si son SIRET n'est pas sur sa fiche, le retaper une fois | toi, sur ton espace |
| la planche du registre des entreprises (A ou B ; la mairie tapée sous Entreprise qui passe sur Public) | toi |
