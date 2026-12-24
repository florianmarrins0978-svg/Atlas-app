# L'écran répond au doigt, et la base n'est plus interrogée pour rien

**24 décembre 2026.**

## Le verdict

| Point | Verdict | Où |
|---|---|---|
| L'écran d'avant restait figé sous ton doigt (fiche client, Ma TVA, Mon comptable, et les autres dossiers qui portent plusieurs écrans) | **corrigé à la racine** : l'attente qui se montre est celle du dossier le plus profond que les deux écrans partagent ; il en manquait 30. Écran figé : de 198 à 281 ms à environ 40 ms, mesuré ici | 30 `loading.tsx`, `scripts/test-chaque-ecran-a-son-attente.ts` |
| Chaque lecture d'un écran revérifiait ton adhésion | **corrigé à la racine** : vérifiée une fois par rendu. Sur Ma TVA, 46 vérifications sont tombées à 6 | `src/server/db/with-entreprise.ts` (`adhesionDuRendu`) |
| La fiche client enchaînait ses lectures, chacune dans sa transaction | **corrigé** : une seule transaction (`lireLEcran`). De 87 à 66 allers vers la base, serveur de 218 à 174 ms | `src/app/clients/[id]/page.tsx` |
| La fiche client attendait l'Urssaf, jusqu'à 4 s, tant qu'un client est en attente | **corrigé** : la relève part après la réponse (`after()`) | `src/app/clients/[id]/page.tsx` |
| L'écran du devis attendait ses lignes l'une après l'autre (deux transactions par ligne), puis cinq lectures indépendantes en file | **corrigé** : ensemble. Serveur de 264 à 288 ms à 169 à 191 ms sur un devis de 4 lignes, allers de 137 à 114 | `src/app/chantiers/[id]/devis-complet/page.tsx` |
| Ma TVA et Mon comptable attendaient en file des lectures indépendantes avant leur grande lecture groupée | **corrigé** : ensemble | `src/app/termines/tva/page.tsx`, `src/app/termines/comptable/page.tsx` |
| Terminés et la facture attendent l'Urssaf | **laissé, délibéré** : une facture versée doit sortir de l'attente de paiement avant d'être comptée, et rien ne part pour une entreprise non déclarée (`src/app/termines/page.tsx:69-73`, `src/app/chantiers/[id]/facture/page.tsx:60-66`) | |
| La lecture des PDF importés à l'ouverture de la fiche | **laissée** : chaque PDF n'est lu qu'une fois, puis marqué. Ce n'est pas un coût qui revient, et tu avais demandé que l'objet se voie dès l'ouverture | `src/server/import/traiter-pieces.ts:88` |
| Les préchargements : chacun réveille le serveur et relit ta session (environ 6 allers chacun) | **reste ouvert**. Mesuré sur le parcours : 78 avant, 70 après ; le lot ne les a pas augmentés | `TODO.md` |
| « Changer de catégorie chantier planning » : passer d'un onglet à l'autre (ta précision) | **mesuré** : l'écran répondait déjà au doigt (50 à 60 ms) ; serveur de 10 à 20 % plus court. Le reste vient du réveil de l'instance et du demi-processeur | `docs/lot-ecrans-sans-ceremonie.md`, « La mesure avant et après » |
| Garder une instance allumée, un processeur entier | **ton choix** : *« on verra plus tard »* | `docs/scaleway-a-transmettre.md` |

**Ce que la correction a supprimé** : la requête d'adhésion écrite dans `transactionDeLEntreprise` (déplacée dans `lireLAdhesion`, lue une fois par rendu) ; l'attente de l'Urssaf dans le rendu de la fiche ; la chaîne de onze transactions de la fiche ; la boucle en file du devis et ses cinq lectures en file ; les attentes en file de Ma TVA et de Mon comptable ; la compensation de `test-fiche-client-e2e` qui attendait « Chargement… » après un `waitForURL`, dans un `catch` qui avalait (remplacée par une seule règle dans `lancerNavigateur`) ; le second outil de mesure (fusionné dans `scripts/mesurer-changement-d-ecran.mts`, qui prend désormais un parcours). Les 30 `loading.tsx` n'enlèvent rien : ils ajoutent ce que Next exige par dossier, et chacun reprend l'écran d'attente de la racine au lieu d'en écrire un de plus.

## La demande

*« Non je parlais de passer de chantier à planning outils ect. Fusionne avec la session téléchargement du dossier et joue qu'une batterie et change le nom du tableure du fournisseur comme l'autre session le demande en télécharger si on le télécharge sinon met le nom qu'il faut en fonction de ce qu'on fait »* (24 décembre 2026, après la livraison sur la branche) : fusion de `claude/vigilant-clarke-i213tj` faite ; le tableur d'un fournisseur dit « Télécharger » (`src/app/reglages/fournisseurs/FournisseursPartenaires.tsx`), tenu par `test-marche-arriere-e2e` par son identifiant ; les autres boutons qui rangent un fichier disaient déjà leur geste (« Ouvrir le PDF » ouvre, « Enregistrer le PDF » et « Tout le dossier, rangé » rangent, « Voir » d'un papier de véhicule ouvre la visionneuse : relevé par `grep` des enfants de `BoutonTelechargerDocument`, 21 boutons).

*« Comment fait les applications comme pennilan pour ne pas être lente ? »*

Puis : *« Les écran vos client et quand je clique sur un client, Ouvrir un devis via les client ( bcp d'écran sont lent ici, même les retours) Changer de catégorie chantier planning très lent Ma tva mon comptable hyper lent, Réglage casi toutes les catégorie Je penses qu'il y a un problème de fond Pask chez les autres application c'est fluide et rapide »*

Puis : *« Pas de doublon pas de rustine tout corriger à la racine »*

Puis : *« Oui code, et on verra plus tard pour le processeur en plus et instances »*

## Ce qui se passait

Trois racines, mesurées :

1. **L'écran ne bougeait pas.** Next ne montre un écran d'attente que si le dossier où l'on navigue en a un. Passer de `/termines` à `/termines/tva` ne change que ce qui est sous `termines/` ; l'attente de la racine est au-dessus et ne se montre pas. Ton doigt touchait, et rien ne changeait pendant toute la réponse du serveur. Les onglets du bas, eux, avaient la leur : 40 ms.
2. **La cérémonie.** Chaque lecture ouvre une transaction : début, choix de l'entreprise, ton adhésion, fin. Sur Ma TVA, sur deux chargements, environ 65 % des allers vers la base n'étaient que cela.
3. **En ligne, un aller coûte environ 4 ms**, le double de la simulation d'ici. Mesuré sur `app.cause.fr`, 20 essais : `/api/health/ready` (une requête à la base) en 20,5 ms médians côté serveur, `/api/health/live` (aucune) en 16,5 ms (`x-envoy-upstream-service-time`).

Ce qui n'est pas en cause : les retours (`router.back()`, zéro requête au serveur), le mode développement (l'espace en ligne sert `next start`).

## La correction

- **Un écran d'attente dans chaque dossier qui porte un écran et des écrans plus profonds.** Chacun reprend celui de la racine (`export { default } from "@/app/loading"`). Le contrôle tire ces dossiers du code : un écran neuf ajouté sous un dossier sans attente le fait rougir.
- **L'adhésion lue une fois par rendu**, par la mémoire de React (`cache()`). Elle ne vit que pendant un rendu : une action serveur, une route ou un script relisent à chaque transaction, comme avant. Seule la ligne est gardée ; la fermeture du compte, la lecture seule et les options se recalculent à chaque transaction, à son heure. Une lecture qui échoue n'est pas partagée : celle qui attendait relit dans sa transaction.
- **La fiche client dans une transaction**, et l'Urssaf après la réponse.

## Ce qui a été fait autrement, et pourquoi

- **Pas de cache de pages sur le téléphone** (`staleTimes`), comme Pennylane. Une seule des 84 actions de l'appli prévient qu'une donnée a changé (`git grep -n "revalidatePath(" -- src` : 1) : tu verrais d'anciens chiffres après une modification.
- **Pas une transaction par écran partout.** Le 7 décembre, regrouper Chantiers l'a rendu plus lent : ses lectures partent ensemble sur plusieurs connexions (`docs/lot-ecrans-plus-rapides.md`). La fiche client, elle, enchaînait ses lectures.
- **Les préchargements ne sont pas traités ici.** Les réduire demande de décider d'où vient la couleur de ta charte à chaque requête (`generateViewport`, `src/app/layout.tsx`). C'est un lot à part, avec ses chiffres dans `TODO.md`.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git status --short \| wc -l` | 55 |
| dossiers qui contiennent au moins deux écrans sans attente | `for d in $(find src/app -type d); do [ $(find "$d" -name page.tsx \| wc -l) -ge 2 ] && [ ! -f "$d/loading.tsx" ] && echo $d; done \| wc -l` | 30 avant (24 qui portent un écran et des écrans plus profonds, 6 sans écran à eux : `chantiers`, `comptable`, `contrat`, `design`, `documents`, `factures`), 0 après |
| fichiers qui appellent `withEntreprise` (touchés par la mémoire de l'adhésion) | `git grep -l "withEntreprise(" -- src \| wc -l` | 92 |
| écrans atteints | `npm run niveau` | 86, niveau 3 |
| écrans qui lisent dans `lireLEcran` | `git grep -l "lireLEcran" -- src/app` | 2 : `termines/page.tsx`, `clients/[id]/page.tsx` |
| écrans qui attendent l'Urssaf dans leur rendu | `git grep -n "await releverLesDemandes\|await relireLInscription" -- src/app` | 2, délibérés : Terminés et la facture (la fiche ne l'attend plus) |
| appels lancés par `after()` dans un écran (ils réutilisent la mémoire du rendu) | `git grep -n "after(() =>" -- src/app` | lus un à un : `lireLaBanque` (Ma TVA, Mon comptable), `relireLInscription` (la fiche), `chercherLesHt` (Mon année), l'accueil |
| actions serveur qui préviennent d'un changement | `git grep -n "revalidatePath(" -- src \| wc -l` | 1 |
| préchargements sur le parcours | `TOURS=2 npx tsx scripts/mesurer-changement-d-ecran.mts scripts/parcours-lenteur-24-decembre.json` (colonne « préchargements ») | 78 sur `main`, 70 sur la branche |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| l'adhésion gardée pendant un rendu | `git grep -n "membresEntreprise.utilisateurId, utilisateurId" -- src/server/db` : une seule vérification, dans `lireLAdhesion` | `git grep -l "withEntreprise(" -- src \| wc -l` : 92 fichiers, et `lireLEcran` | `test-adhesion-du-rendu-db.ts` (neuf : rouge sur une mémoire écrite à la main qui survit hors rendu ; sous `tsx`, `cache()` ne garde rien, donc il ne voit pas React dans Next : celui-là, c'est `test-essai-e2e`), `test-lecture-d-ecran-db.ts` 20/20, `test-essai-lecture-seule-db.ts` 37/37, `test-isolation-contexte-vide-db.ts` 4/4, `test-acces-roles-db.ts` 16/16, `test-actions-gardees-db.ts` 16/16, `test-acces-comptables-db.ts` 34/34, `test-fermeture-compte-db.ts` 30/30, `test-salarie-planning-lecture-seule-db.ts` 23/23, `test-une-requete-a-la-fois-db.ts` 10/10 |
| la fiche client dans une transaction | `git grep -n "await releverLesDemandes\|await relireLInscription" -- src/app` : Terminés et la facture l'attendent encore, délibérément (une facture versée sort de l'attente avant d'être comptée) | `src/app/clients/[id]/page.tsx` seul | `test-fiche-client-db.ts` 21/21 ; suites navigateur `test-fiche-client-e2e`, `test-fiche-client-d-aplomb-e2e`, `test-fiche-client-gardee-au-retour-e2e`, `test-fiche-client-un-seul-visage-e2e`, `test-micro-fiche-client-degage-e2e`, `test-retour-fiche-client-e2e` vertes |
| l'Urssaf après la réponse | `git grep -n "DELAI_A_L_OUVERTURE_MS" -- src` : son commentaire dit ses deux usages : attendu par Terminés et la facture, après la réponse sur la fiche | `src/server/repositories/avance-immediate.ts` | `test-avance-immediate-db.ts` 16/16, `test-avance-immediate-faux-serveur.ts`, `test-urssaf-avance-immediate.ts` : 0 échec |
| 30 écrans d'attente | `npx tsx scripts/test-chaque-ecran-a-son-attente.ts` : rouge avant (24 dossiers, puis 6 de plus une fois la règle élargie par la revue), vert après ; le contrôle rougit sur un dossier d'essai | les écrans de ces 30 dossiers ; un dossier avec attente est désormais préchargé (Next 16, `node_modules/next/dist/docs/01-app/02-guides/prefetching.md`) | 15 suites navigateur sur 15 : `test-garde-des-pages-e2e`, `test-page-figee-au-retour-e2e`, `test-onglets-termines-e2e`, `test-retours-reglages-e2e`, `test-pour-mon-comptable-e2e`, `test-tva-au-paiement-e2e`, `test-periodicite-tva-e2e`, `test-planning-e2e`, `test-session-perimee-e2e` et les six de la fiche client |
| les lectures ensemble sur le devis, Ma TVA, Mon comptable | `grep -n "= await " src/app/**/page.tsx` relu écran par écran : Vos clients et Réglages n'ont plus de lecture indépendante en file | ces trois écrans | voir plus bas |
| `waitForURL` attend aussi le départ de l'écran d'attente | `grep -c "waitForURL(" scripts/*.ts` : 684 appels dans 336 fichiers, tous par `lancerNavigateur` (267 suites l'importent) ; une seule compensation de ce genre après un `waitForURL`, supprimée | toutes les suites navigateur | les deux rouges et 7 autres : 9 sur 9 ; puis les 28 du lot rejouées (voir plus bas) |

Et partout : `npx tsc --noEmit` à 0 ; `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `garde-doublons` verts.

## La revue indépendante

Le skill `revue-des-oublis`, sur le lot avant ses corrections : 13 trouvailles, chacune relue dans le code.

| # | Trouvaille | Verdict | Ce qui a été fait |
|---|---|---|---|
| 1 | L'écran du devis attendait ses lignes l'une après l'autre (`leconsComparables` dans une boucle, deux transactions par ligne), puis cinq lectures indépendantes en file | **juste** | lues ensemble (`src/app/chantiers/[id]/devis-complet/page.tsx`) ; mesuré plus bas |
| 2 | « Changer de catégorie chantier planning » n'est ni touché ni mesuré | **juste** | tu as précisé : les onglets. Les cinq sont mesurés, Outils compris |
| 3 | Vos clients, Ma TVA, Mon comptable, Réglages sans `lireLEcran` | **écartée pour `lireLEcran`** : en décembre, Chantiers s'est montré plus lent groupé (`docs/lot-ecrans-plus-rapides.md`), et la mémoire de l'adhésion donne déjà l'essentiel sans figer les lectures en file. Les lectures indépendantes encore en file de Ma TVA et de Mon comptable sont **lues ensemble** ; Vos clients (une lecture) et Réglages (déjà groupé) n'en avaient pas |
| 4 | Terminés et la facture attendent encore l'Urssaf dans leur rendu ; l'inventaire disait le contraire | **juste** | l'attente est délibérée et le reste (une facture versée sort de l'attente avant d'être comptée, `src/app/termines/page.tsx:69-73`) ; l'inventaire est corrigé |
| 5 | Le commentaire de `DELAI_A_L_OUVERTURE_MS` ne valait que pour la fiche | **juste** | il dit ses deux usages (`src/server/repositories/avance-immediate.ts`) |
| 6 | « `after()` relit à chaque transaction » est faux : Next dit qu'un `after()` lancé par un rendu réutilise la mémoire du rendu | **juste** | relu dans `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/after.md` et dans React (`resolveRequest`). Sûreté : la ligne lue a quelques secondes, la décision (fermeture, lecture seule) se recalcule à l'heure de la transaction. Commentaire de `with-entreprise.ts` et `ARCHITECTURE.md` §768 corrigés |
| 7 | `test-adhesion-du-rendu-db` ne voit pas React dans Next (sous `tsx`, `cache()` ne garde rien) | **juste** | dit dans la suite, dans §768 et ici ; la porte d'entrée, c'est `test-essai-e2e` (un essai fini refuse d'écrire, dans le vrai serveur), vert |
| 8 | Le contrôle des attentes ignorait les dossiers sans écran à eux (`chantiers`, `comptable`, `contrat`, `design`, `documents`, `factures`) | **juste** | la règle dit désormais « au moins deux écrans dans le dossier » ; 6 attentes de plus ; l'essai du contrôle porte ce cas |
| 9 | Nombre de fichiers faux | **juste** | 55 désormais, par sa commande |
| 10 | 25 attentes annoncées, 24 posées | **juste** | 30 désormais, partout (CHANGELOG, TODO, ARCHITECTURE, ici) |
| 11 | Les préchargements sans commande, et les attentes neuves peuvent en ajouter | **juste** | l'outil les compte ; 78 sur `main`, 70 sur la branche : pas d'augmentation |
| 12 | Aucun écran regardé | **juste** | voir « Les écrans regardés » |
| 13 | Huit suites navigateur des écrans touchés pas jouées | **juste** | jouées : deux rouges (`test-dossiers-arrosage-e2e`, `test-acces-comptable-e2e`), voir ci-dessous |

**Les deux rouges, et leur racine.** Les suites lisaient l'écran juste après `waitForURL`. Avant le lot, l'adresse ne changeait qu'avec l'écran rempli ; avec une attente dans le dossier, elle change au toucher, et la suite comptait sur l'écran d'attente (« le dossier enregistré n'est pas dans « Mes dossiers » »). Le défaut était connu depuis le 25 août et compensé à la main dans `test-fiche-client-e2e` (une attente de « Chargement… » avalée par un `catch`). Corrigé une fois, pour toutes les suites : `lancerNavigateur` (`scripts/e2e-browser.ts`) fait attendre, après l'adresse, le départ de l'écran d'attente (`data-atlas="ecran-d-attente"`, que portent désormais les huit `loading.tsx` écrits à la main, et que `test-chaque-ecran-a-son-attente` exige : rouge si on l'ôte de `planning/loading.tsx`, vert sinon). La compensation qui suivait un `waitForURL` dans `test-fiche-client-e2e` est supprimée. Ensuite : 9 suites sur 9 vertes, dont les deux rouges.

## Les écrans regardés

`npm run voir` sur la version bâtie de la branche, code 0 pour chacun : `/clients`, une fiche client (M. Bernard : coordonnées, Devis, Factures, Fiches), `/termines/tva` (Décembre 2026, collectée, déductible, à payer), `/termines/comptable` (dossier en cours, banque, « Arrêter mon dossier ici »), un devis parti (`/chantiers/<id>/devis-complet` : bandeau « parti chez votre client », en-tête, numéro), `/reglages`. Rien de manquant ni de déplacé.

## Les suites jouées après les corrections

- 9 sur 9 : `test-dossiers-arrosage-e2e`, `test-acces-comptable-e2e` (les deux rouges), `test-fiche-client-e2e`, `test-pour-mon-comptable-e2e`, `test-tva-au-paiement-e2e`, `test-periodicite-tva-e2e`, `test-devis-complet-e2e`, `test-onglets-termines-e2e` et leurs voisines.
- 32 sur 32, avec le lanceur neuf : les suites du lot et celles dont un `waitForURL` lisait l'écran juste après (`importer-pieces`, `nouveau-compte`, `placer-mon-logo`, `dossiers-comptables`, `verification-comptable`, `tva-calculette`, `modifier-client`, `contrat-quitte`, `facture-d-acompte`…).
- `npx tsc --noEmit` à 0 ; `test-chaque-ecran-a-son-attente`, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucune-fleche`, `test-nom-cause`, `test-chartes-lisibles`, `garde-doublons`, `garde-tirets` verts.
- **La batterie entière**, sur ton go du 24 décembre (*« joue qu'une batterie »*), après la fusion avec la session du dossier client : `npm run verifier:avant-livraison`, niveau 3, **au vert** ; 272 suites navigateur sur 272, la connexion derrière un proxy réussie (« Batterie complète au vert »).

## La mesure avant et après

Version bâtie de `main` (dossier à part) puis de la branche fusionnée avec la session du dossier client, même base de démonstration, relais à environ 2 ms par aller (`scripts/relais-latence-base.mjs`), deux tours, moyenne : `TOURS=2 npx tsx scripts/mesurer-changement-d-ecran.mts scripts/parcours-lenteur-24-decembre.json`. « Écran figé » : du toucher au changement d'adresse, lu à chaque image.

| Écran | Écran figé avant | après | Serveur avant | après | Allers avant | après | Préchargements avant | après |
|---|---|---|---|---|---|---|---|---|
| Vos clients | 74 ms | 66 ms | 105 ms | 90 ms | 40 | 42 | 4 | 4 |
| une fiche client | 297 ms | 52 ms | 242 ms | 160 ms | 87 | 69 | 3 | 3 |
| onglet Planning | 51 ms | 54 ms | 120 ms | 94 ms | 82 | 70 | 2 | 2 |
| onglet Outils | 58 ms | 50 ms | 78 ms | 62 ms | 33 | 38 | 8 | 8 |
| onglet Planning (retour) | 58 ms | 46 ms | 114 ms | 96 ms | 78 | 66 | 0 | 0 |
| onglet Chantiers | 57 ms | 50 ms | 122 ms | 106 ms | 131 | 110 | 0 | 0 |
| onglet Terminés | 68 ms | 62 ms | 231 ms | 204 ms | 77 | 75 | 7 | 7 |
| Ma TVA | 205 ms | 54 ms | 150 ms | 130 ms | 166 | 149 | 12 | 10 |
| Mon comptable | 270 ms | 52 ms | 232 ms | 168 ms | 111 | 100 | 6 | 6 |
| onglet Réglages | 56 ms | 52 ms | 118 ms | 125 ms | 33 | 37 | 12 | 14 |
| Réglages identite | 54 ms | 50 ms | 174 ms | 150 ms | 62 | 55 | 3 | 3 |
| Réglages abonnement | 58 ms | 53 ms | 168 ms | 122 ms | 36 | 31 | 4 | 4 |
| Réglages documents | 52 ms | 42 ms | 94 ms | 86 ms | 43 | 41 | 10 | 10 |
| Réglages equipe | 50 ms | 48 ms | 91 ms | 88 ms | 61 | 52 | 2 | 2 |
| Réglages mon-annee | 60 ms | 46 ms | 128 ms | 112 ms | 38 | 35 | 0 | 0 |
| Réglages donnees | 62 ms | 65 ms | 126 ms | 108 ms | 32 | 30 | 8 | 8 |
| Réglages comptes | 59 ms | 47 ms | 78 ms | 62 ms | 22 | 20 | 0 | 0 |
| Réglages agenda | 64 ms | 61 ms | 90 ms | 92 ms | 22 | 20 | 4 | 4 |
| Réglages apparence | 68 ms | 59 ms | 75 ms | 66 ms | 12 | 12 | 4 | 4 |
| Réglages vehicules | 55 ms | 48 ms | 72 ms | 62 ms | 17 | 16 | 0 | 0 |
| Réglages tarifs | 61 ms | 74 ms | 80 ms | 64 ms | 25 | 24 | 4 | 4 |
| **le parcours entier** | | | | | **1208** | **1092** | **93** | **93** |

**Les onglets** (ta précision : *« passer de chantier à planning outils ect »*) répondaient déjà au doigt, en 50 à 60 ms : un onglet est un dossier de premier rang, et l'attente de la racine l'enveloppe. Leur temps serveur baisse de 10 à 20 % (Planning 120 → 94 ms, Chantiers 122 → 106, Terminés 231 → 204, Outils 78 → 62). Ce que tu sens en ligne sur un onglet vient donc d'ailleurs : le réveil d'une instance arrêtée (5 à 10 s), le demi-processeur, les préchargements. Je le dis avec une confiance moyenne : c'est mesuré ici, pas sur ton téléphone.

**Un piège de mesure, trouvé et corrigé.** Un premier passage donnait 840 ms à chaque toucher après la fusion. C'était l'outil : son `waitForURL` attendait aussi le départ de l'attente (`scripts/e2e-browser.ts`), et Playwright ne regarde un élément qu'à intervalles croissants (jusqu'à 500 ms). L'outil lit désormais l'adresse à chaque image, et le lanceur des suites regarde l'attente à chaque image lui aussi.

**Ouvrir un devis** (depuis l'écran Informations du chantier, devis de 4 lignes, quatre tours, `scripts/mesurer-changement-d-ecran.mts` avec ce seul geste) : écran figé de 373 ms au premier toucher à 270 ms (puis environ 45 ms les deux fois), serveur de 264 à 288 ms à 169 à 191 ms, allers de 137 à 114. Le gain grandit avec le nombre de lignes : chacune coûtait deux transactions attendues en file.

**Ce que ces chiffres ne disent pas** : le temps serveur bouge peu ici, sauf sur la fiche client, parce qu'un aller n'y coûte que 2 ms et que les lectures partent ensemble. En ligne, un aller coûte environ 4 ms sur un demi-processeur : les allers en moins y comptent davantage, mais ce n'est **pas démontré en ligne**. Le gain que tu sentiras d'abord, c'est l'écran qui répond au doigt.

## La mesure

| | |
|---|---|
| trouvé par la revue : 13 | toutes relues ; 12 corrigées, 1 écartée en partie avec sa raison (n° 3) ; plus 2 suites rouges trouvées en jouant ce que la revue demandait, corrigées à la racine |
| trouvé par le patron après livraison : 0 | |

## Ce qui reste ouvert

| | Qui |
|---|---|
| les préchargements : jusqu'à 11 par écran, 70 sur le parcours, environ 6 allers chacun, sur un demi-processeur | un lot à part (`TODO.md`) |
| Chantiers : 110 allers, ses lectures partent ensemble | `TODO.md`, avec le précédent du 7 décembre |
| une instance toujours allumée (5 à 10 s au réveil), un processeur entier | toi : *« on verra plus tard »* |
| ~~la batterie (niveau 3) et `main`~~ | faites le 24 décembre 2026, sur ton go |
