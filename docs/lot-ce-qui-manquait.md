# Reprendre son devis, lot 3 : ce que le lot 2 laissait ouvert

*27 décembre 2026, branche `claude/pensive-noether-enq6ik`, avec les lots 1 et 2. Niveau 3 (la migration 0260 du lot 2) : la batterie (`npm run verifier:avant-livraison`) et `main` attendent son « oui ».*

## Le verdict

| Point ouvert au lot 2 | Verdict | Ce qui le fonde |
|---|---|---|
| sa photo, chaque partie lue encadrée et nommée (l'étape « Lu » de la planche) | **fait** | la consigne rend `cadres` dans `tableau`, `src/server/ai/services/lire-allure-devis.ts` ; `cadresDeLaLecture`, `nomDeLaPartieLue`, `src/lib/tableau-en-cases.ts` ; `cadresLus`, `src/lib/logo-de-la-photo.ts` ; `SaPageLue`, `src/components/atlas/reglages/SaPageLue.tsx` ; `scripts/eprouver-photo-du-devis.mts` (le banc, au doigt, photo et PDF) |
| chaque nom du côté où la page est libre, comme la planche | **fait** | le premier côté libre parmi haut, bas, gauche, droite, sur la photo, sans toucher un autre cadre ni un nom posé, à la vraie forme de sa page (une capture, une page couchée, un PDF qui n'est pas en A4) : `cadresLus`, `placeDuNomLu`, `pageRecue`, `joindreLaPage` ; `scripts/test-logo-de-la-photo.ts` |
| ce qu'il a lu, dit même sans cadre | **fait** | une partie dont la lecture n'a pas rendu le cadre, ou toutes quand son téléphone n'a pas peint sa page, se nomment dans « Repris » (« votre tableau (2 totaux) ») : `partiesDites`, `src/lib/tableau-en-cases.ts` ; `scripts/test-allure-photo-db.ts` |
| ses coordonnées au bas de chaque page du devis en cases | **fait** jusqu'à 545 caractères d'identité ; **ouvert** au delà | `poserLeBasDePage`, `porteSesCoordonnees`, `src/server/pdf/document-commun.ts` ; `scripts/test-tableau-en-cases-pdf.ts` ; en base, sur le vrai devis, un artisan et une société : `scripts/test-tableau-en-cases-db.ts` ; au delà de 545 caractères (une adresse de 370 lettres), une quatrième ligne à 5 points monte dans la place des textes posés : `TODO.md` |
| la consigne `tableau` jouée sur un vrai modèle | **pas vérifiable ICI** : OpenAI répond 429 (crédit épuisé) | `scripts/eprouver-tableau-de-la-photo.mts` vérifie aussi les cadres ; à jouer sur son espace |
| taper une référence à la main sur une ligne | **pas codé** : la planche d'abord (`CLAUDE.md` §3 bis), faite après ce lot, attend son choix | `appli/soignee/sa-reference-sur-la-ligne.html`, `docs/lot-planches-reference-et-facture.md` (sur `main`) |
| la facture en cases | **pas codé** : la planche, faite après ce lot, attend son choix | `appli/soignee/la-facture-en-cases.html` (sur `main`) |

## Ce que la correction a supprimé

- le bloc des coordonnées au pied de la dernière page : elles sont au bas de chaque page, `poserLeBasDePage` ;
- `ceQuiAEteLu` : chaque partie se nomme une fois, sur son cadre ou dans la parenthèse de « Repris », `partiesDites` et `nomDeLaPartieLue` ;
- `enMilliemes` et `unObjet`, locaux à `lire-allure-devis.ts`, et les deux copies de `objet` dans `src/lib` (`tableau-en-cases.ts`, `reglages-du-papier.ts`) : `cadreEnMilliemes` et `objet`, `src/lib/logo-de-la-photo.ts` ;
- le compte `deTrop` de `avecLesTextesDeLaPhoto` : la liste des textes refusés, pour ne pas encadrer une phrase que sa page pleine n'a pas prise ;
- la règle « dessus ou dessous » du nom (`nomDessus`, `HAUTEUR_DU_NOM`) : les quatre côtés de la planche ;
- `lignesMax` de `dansLaCase` : la règle de place se donne (`tient`), et ses coordonnées rapetissent jusqu'à tenir sous ses textes posés ;
- le plancher relevé sur ses conditions et le formulaire de rétractation, qui ne portent pas ses coordonnées ;
- le second encodage JPEG de sa photo, l'export de `pageEnJpeg`, puis `pageMontree` et `envoiEstLaPage` : la page montrée se prépare une fois avec sa taille (`montree`, `preparerLeDocument`, `src/components/atlas/photo-du-devis.ts`) ;
- la page A4 supposée des noms (`PAGE_MONTREE`, 346 pixels) : la vraie forme de sa page, jointe par le téléphone (`joindreLaPage`, `pageRecue`), dans la colonne du téléphone le plus étroit ;
- les cinq lectures « objet » écrites en ligne dans `lire-allure-devis.ts` (`(brut.logo ?? {}) as Record<…>` et leurs sœurs) : `objet` ;
- le chargement pdf.js de `texteDuPdf` : `pagesDuPdf` le porte, avec la place de chaque texte (`scripts/_simulation-du-dossier.ts`) ;
- dans `test-placer-mon-logo-e2e.ts`, la création du client et du devis de `faireUneFacture` : `envoyerUnDevisCourt`, qui sert aussi au départ de la suite ;
- `PhotoLue.tsx` et son repère `photo-lue`, déjà pris par l'assistant : `SaPageLue`, `sa-page-lue` ;
- le crème sur l'or de la pastille (2,9 de contraste) : `surPhoto.cadre` et `surPhoto.surCadre`, `src/lib/design-tokens.ts`.

## Ce qui a été fait autrement, et pourquoi

- **L'étape « Lu » se pose sous « Repris », dans « L'allure de mes devis »**, pas sur un écran à part comme la planche. Sa page lue vit dans la mémoire du téléphone (une adresse `blob:`) : un écran à part la perdrait au rechargement, ou demanderait de garder sa photo sur le serveur. **Le choix de la forme ne la suit pas d'aussi près que sur la planche** : entre sa page encadrée et « Forme Cause » ou « Un tableau en cases » passent le choix Devis ou Facture, l'aperçu collé et « La même chose pour la facture » (`AllureClient.tsx`, l'ordre du rendu ; l'écran entier du banc). Remonter le choix change la place d'un écran qu'il connaît : c'est à lui, dit plus bas.
- **Le nom d'un cadre s'écrit en encre sur l'or**, pas en crème comme la planche : le crème n'y a que 2,9 de contraste, sous le seuil de 4,5 du dépôt ; l'encre en a 5,6. Cadre et nom ne suivent pas la charte, comme tout ce qui se pose sur une photo (`surPhoto`) : sa page ne change pas de couleur.
- **Le numéro de page reste à droite sur ses conditions**, qui n'ont pas de coordonnées au milieu : un même document garde son folio au même endroit.
- **Ses coordonnées descendent à 5 points**, un de moins que le plus petit corps du papier (`TEXTE_TAILLE_MIN`, 6) : à 6 points, l'en-tête chargé d'une société (349 caractères mesurés : forme, capital, RCS, adresse longue, RM, TVA) prend trois lignes, qui montent à 52,2 points, dans la place des textes posés (50). Rien ne se coupe ; au delà de 360 caractères environ, elles passent sur trois lignes à 5 points. Au delà de 545 (deux fois et demie l'en-tête d'une SARL ordinaire, 224 ; une adresse de 370 lettres), une quatrième ligne monte de quelques points dans cette place : le corps du devis reste au-dessus (`test-tableau-en-cases-pdf.ts`), un texte posé tout en bas la toucherait. Le remède touche « Placer » et le PDF à la fois : ouvert, `TODO.md`. Le devis de son fournisseur écrit son pied vers 7,5 points.
- **L'écran de sa photo n'est joué que par le banc** (`scripts/eprouver-photo-du-devis.mts`), hors batterie : le fournisseur de développement ne lit pas d'image, et la version bâtie refuse un faux modèle (`HANDOVER.md:350`). Le banc joue le vrai écran, la vraie action et la vraie base, devant un faux modèle. Dans la batterie : la page montrée d'une photo et d'un PDF (`test-logo-pdf-au-navigateur.ts`), la page jointe et relue (`test-logo-de-la-photo.ts`), le service en base (`test-allure-photo-db.ts`).
- **Les autres tests « est un objet » du dépôt restent où ils sont** (32 lignes, quatre `estObjet` privés) : hors du lot, inscrits dans `docs/doublons-et-rustines.md`, « Textes et imports ».

## La demande

> Eh bien, fais ce que tu n'as pas fait.

Sa réponse à « Je lance la batterie complète puis je pousse les lots 1 et 2 sur `main` ? » : ce que le lot 2 laissait ouvert (`docs/lot-tableau-en-cases.md`, « Ce qui reste ouvert »), sans la batterie ni `main`. Et sa consigne toujours valable :

> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine / Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs / Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot 3 | `git diff --name-only HEAD` et `git ls-files --others --exclude-standard` (avant le commit) | 30 et 3 (le document et sa page compris) |
| écrans atteints par les trois lots | `npm run niveau` (112 fichiers contre `main`) | 96 |
| scripts qui importent un module touché | `git grep -l -E "(design-tokens\|logo-de-la-photo\|reglages-du-papier\|tableau-en-cases\|lire-allure-devis\|document-commun\|photo-du-devis\|reglages/documents/actions\|allure/AllureClient\|documents/pieces\|SaPageLue\|_simulation-du-dossier)\"" -- 'scripts/*.ts' 'scripts/*.mts' 'scripts/*.mjs'` | 64 |
| suites Node et base jouées | les 60 du premier jet, plus celles qu'il oubliait (`design-tokens`, `reglages-du-papier`, les importeurs de `_allures` par `git grep -l '_allures"' -- scripts`, les appelants de `texteDuPdf`) : leur liste ci-dessous | 77 |
| appelants de `texteDuPdf` | `git grep -l "texteDuPdf" -- scripts`, ceux qui importent `_simulation-du-dossier` | 12 |
| suites navigateur des écrans touchés | `npm run test:e2e -- --seulement "<motifs>"`, les 26 motifs ci-dessous | 36 suites |
| appels du composeur commun | `git grep -n 'composerDocument(' -- src` | 7 appels dans 6 fichiers, et sa définition |
| appels de `dansLaCase` | `grep -c 'dansLaCase(' src/server/pdf/document-commun.ts` | 10 (sa définition et 9 appels) |
| emplois du plancher | `grep -c 'plancher()' src/server/pdf/document-commun.ts` | 7 |
| lecteurs `objet` | `git grep -n 'export const objet' -- src` ; ses emplois dans le service, `git grep -n 'objet(' -- src/server/ai/services/lire-allure-devis.ts` | 1 ; 5 |
| tests « est un objet » écrits en ligne | `git grep -n -E 'typeof [a-zA-Z_.]+ === "object"' -- src` | 32 (inventaire, hors du lot) |

Les 77 suites Node et base : `test-abonnement-et-photo-soignes.ts`, `test-acomptes-pdf.ts`, `test-allure-de-la-facture-db.ts`, `test-allure-documents-db.ts`, `test-allure-documents.ts`, `test-allure-pdf.ts`, `test-allure-photo-db.ts`, `test-appel-fournisseurs-ia.ts`, `test-attestation-deposee.ts`, `test-aucun-tiret.ts`, `test-chartes-lisibles.ts`, `test-chartes.ts`, `test-choix-des-factures.ts`, `test-colonnes-du-devis-pdf.ts`, `test-conditions-sur-le-devis.ts`, `test-contrat-signe-pdf.ts`, `test-corriger-chez-la-comptable-db.ts`, `test-devis-lisible.ts`, `test-devis-non-modifiable.ts`, `test-devis-pdf-decennale-mediateur.ts`, `test-devis-pdf-mentions-legales.ts`, `test-devis-pdf.ts`, `test-devis-signe-pdf.ts`, `test-document-a-lire.ts`, `test-dossier-deux-mois-db.ts`, `test-dossier-du-client.ts`, `test-dossier-sans-banque-db.ts`, `test-dossier-simule-db.ts`, `test-dossiers-comptables-db.ts`, `test-facture-a-payer-db.ts`, `test-facture-atlas.ts`, `test-facture-d-acompte-db.ts`, `test-facture-pdf.ts`, `test-facture-reprend-le-devis-db.ts`, `test-facture-x.ts`, `test-fiche-chantier-pdf.ts`, `test-fiche-signee-pdf.ts`, `test-fichiers-autorisation-db.ts`, `test-fond-sur-quelles-pages-pdf.ts`, `test-grand-ticket-db.ts`, `test-identite-entreprise.ts`, `test-image-du-pdf.ts`, `test-lecture-allure-devis.ts`, `test-libelle-sans-limite-pdf.ts`, `test-logo-a-sa-place-pdf.ts`, `test-logo-de-la-photo-db.ts`, `test-logo-de-la-photo.ts`, `test-logo-depuis-un-pdf.ts`, `test-logo-pdf-au-navigateur.ts`, `test-mentions-legales.ts`, `test-mise-en-forme-pdf.ts`, `test-mise-en-page-devis.ts`, `test-papier-devis-facture.ts`, `test-papier-franchise.ts`, `test-patron-sur-les-chantiers-db.ts`, `test-pdf-un-seul-trait-avant-le-pied.ts`, `test-photo-entrante.ts`, `test-photos-debout-pdf.ts`, `test-placer-sur-le-vrai-devis-db.ts`, `test-places-du-papier-db.ts`, `test-places-du-papier.ts`, `test-planche-b-devis.ts`, `test-polices-documents.ts`, `test-polices-embarquees.ts`, `test-rangement-sauvegarde.ts`, `test-rapport-civilite-pdf.ts`, `test-rectifications-db.ts`, `test-reduction-pdf.ts`, `test-reglages-du-papier.ts`, `test-repartir-main-oeuvre.ts`, `test-services-a-la-personne-pdf.ts`, `test-supprimer-un-texte-db.ts`, `test-surligner-le-papier.ts`, `test-tableau-en-cases-db.ts`, `test-tableau-en-cases-pdf.ts`, `test-tableau-en-cases.ts`, `test-texte-pdf.ts`.

Les 26 motifs navigateur : `acompte-coche, acomptes-notes, anneau-vers-devis, avoir-et-non-payee, corriger-la-facture, devis-client, devis-facture-a-l-encre, devis-refus-a-chiffrer, facture-d-acompte, facture-sans-devis, fiche-client, glisser-ligne-facture, montants-tapes, placer-mon-logo, plafond-des-especes, prix-negatif-partout, tout-telecharger-client, tva-collectee-par-facture, allure-de-mes-devis, apercu-colle, votre-tableau, visionneuse-pdf, marche-arriere, papier-facture, fiche-chantier, planning`.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| les coordonnées au bas de chaque page, leur corps et le plancher par page (`document-commun.ts`) | `grep -c 'porteSesCoordonnees(' src/server/pdf/document-commun.ts` : 2, la pose et le plancher, une seule condition | `git grep -n 'composerDocument(' -- src` : 7 appels | les 77 suites, dont `test-tableau-en-cases-pdf`, `test-tableau-en-cases-db` (deux situations sur le vrai devis), `test-fiche-chantier-pdf`, `test-contrat-signe-pdf`, `test-facture-pdf`, `test-colonnes-du-devis-pdf`, `test-mise-en-forme-pdf` ; au navigateur `fiche-chantier`, `planning`, `papier-facture`, `devis-client` |
| `dansLaCase` prend sa règle de place (`tient`) | `grep -c 'dansLaCase(' src/server/pdf/document-commun.ts` : 10 ; les 8 autres appels gardent « une ligne » | `grep -n 'dansLaCase(' src/server/pdf/document-commun.ts` : les cases, les colonnes, la TVA, les totaux du devis en cases | `test-tableau-en-cases-pdf`, `test-colonnes-du-devis-pdf` ; `npx tsc --noEmit -p .` |
| chaque partie dite une fois (`partiesDites`) et la page jointe (`joindreLaPage`, `pageRecue`) | `git grep -n 'votre tableau' -- src` : le seul mot de « Repris » pour le tableau | `git grep -ln 'partiesDites\|pageRecue\|joindreLaPage' -- src` : l'action, l'écran, le service, deux règles | `test-allure-photo-db` (une partie sans cadre, une page non peinte), `test-logo-de-la-photo` (l'aller et retour du formulaire) ; le banc au doigt |
| la page montrée se prépare une fois avec sa taille (`montree`) | `git grep -n 'pageEnJpeg' -- src` : 3, tous dans `photo-du-devis.ts` | `git grep -ln 'preparerLeDocument' -- src scripts` : « L'allure de mes devis », `test-logo-pdf-au-navigateur.ts` | `test-logo-pdf-au-navigateur` (un PDF, une photo) ; le banc : une photo s'encode une fois, un PDF une fois. `allure-de-mes-devis` ne photographie pas : ce n'est pas lui qui le joue |
| les côtés du nom à la vraie forme de la page (`cadresLus`) | `grep -rn 'data-cote' src` : 2, l'écran seul | `git grep -ln 'cadresLus' -- src` : la lecture de la photo | `test-logo-de-la-photo` (une page couchée), `test-allure-photo-db`, le banc |
| la lecture des cadres et les lectures « objet » du service | `git grep -n -E 'typeof [a-zA-Z_.]+ === "object"' -- src/server/ai/services/lire-allure-devis.ts` : 0 | `git grep -ln 'lireReponseAllure\|lireAllureDevis' -- src scripts` | `test-lecture-allure-devis`, `test-allure-photo-db` ; le vrai modèle : pas vérifié (OpenAI répond 429) |
| `SaPageLue` et `surPhoto` | `grep -rn '"photo-lue"' src` : 1, l'assistant | `grep -rn 'surPhoto.cadre\|surPhoto.surCadre' src` : 3, `SaPageLue` seul ; la visionneuse et le viseur gardent leurs jetons | `test-chartes-lisibles`, `test-chartes`, `test-aucune-couleur-en-clair` ; le banc |
| `texteDuPdf` porté par `pagesDuPdf` (`scripts/_simulation-du-dossier.ts`) | `git grep -ln "getTextContent" -- scripts` : chaque suite qui mesure une place garde sa lecture, hors du lot | `git grep -l "texteDuPdf" -- scripts`, celles qui l'importent de `_simulation-du-dossier` : 12 | `npx tsx scripts/test-corriger-chez-la-comptable-db.ts`, `npx tsx scripts/test-dossier-deux-mois-db.ts`, `npx tsx scripts/test-dossier-sans-banque-db.ts`, `npx tsx scripts/test-dossier-simule-db.ts`, `npx tsx scripts/test-dossiers-comptables-db.ts`, `npx tsx scripts/test-facture-a-payer-db.ts`, `npx tsx scripts/test-facture-d-acompte-db.ts`, `npx tsx scripts/test-grand-ticket-db.ts`, `npx tsx scripts/test-rectifications-db.ts`, `npx tsx scripts/test-supprimer-un-texte-db.ts`, `npx tsx scripts/test-tableau-en-cases-db.ts`, et au navigateur `test-votre-tableau-e2e.ts`, dans les 36 |
| `placer-mon-logo` envoie son devis (`envoyerUnDevisCourt`) | `git grep -ln 'papierPourPlacerLeLogo\|papier-a-placer' -- scripts` : les suites qui se règlent sur le dernier devis envoyé | `test-placer-mon-logo-e2e.ts` seul | rouge derrière `papier-facture` avec l'ancienne suite, vert deux fois avec la nouvelle (la paire, puis les 36) |
| la mémoire (`ARCHITECTURE.md` §786, `HANDOVER.md`, `TODO.md`, `docs/lot-tableau-en-cases.md`, `docs/doublons-et-rustines.md`) | `git grep -n 'ceQuiAEteLu\|pageMontree' -- src scripts` : 0 | `node scripts/verifier-memoire.mjs` : les renvois de la mémoire du dépôt | `node scripts/verifier-memoire.mjs` : « cohérente, 8 fichiers vérifiés, 3 rappels » |

**Les écrans regardés** (serveur de l'atelier, compte de démonstration) : « Votre tableau » et « Placer », la page en cases ouverte au doigt, ses coordonnées centrées au bas et « Page 1 / 2 » à droite ; « L'allure de mes devis » après la photo, sa page encadrée et l'écran entier (captures du banc, photo et PDF).

**Les 93 autres écrans atteints ne sont pas regardés**, et pourquoi : `npm run niveau` les atteint par `design-tokens.ts` (deux jetons ajoutés à `surPhoto`, que seul `SaPageLue` lit : `grep -rn 'surPhoto.cadre\|surPhoto.surCadre' src`) et par `document-commun.ts`, qui ne dessine que des PDF : ceux-là sont joués par les suites PDF et par les 36 suites navigateur, la visionneuse et l'aperçu collé compris.

## Les chiffres des contrôles, sur le code livré

| Contrôle | Résultat |
|---|---|
| les 77 suites Node et base, une à une, base montée | 77 vertes, 0 rouge |
| les 36 suites navigateur des 26 motifs | « 36/36 suites réussies » |
| `papier-facture` puis `placer-mon-logo`, la paire qui rougissait | rouge avec l'ancienne suite, vert deux fois avec la nouvelle |
| `npx tsc --noEmit -p .` | 0 erreur |
| `scripts/garde-tirets.mjs`, `scripts/garde-doublons.mjs`, sur les 33 fichiers | rien de relevé |
| `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-couches` | « aucun doublon neuf », « aucun fichier mort », « aucun des 6 marqueurs », « aucune remontée nouvelle » |
| `test-chartes-lisibles`, `test-aucune-couleur-en-clair`, `test-aucune-fleche`, `test-nom-cause`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-chiffre-dans-la-case`, `test-todo-sans-titre-menteur` | tous verts (17 chartes, 21 écrans sans couleur en clair, 558 écrans avec leur retour) |
| `node scripts/verifier-memoire.mjs` | « cohérente, 8 fichiers vérifiés, 3 rappels » |
| le banc au doigt, `scripts/eprouver-photo-du-devis.mts` | 56 ✓, « 0 échec » ; l'écran entier regardé (`banc-lu-en-cases-entier.png`) |

## Chaque contrôle vu rouge

Chaque contrôle neuf, vu rouge sur son défaut remis, puis le fichier rendu (`cmp`) :

| Le défaut remis | La suite qui l'a vu |
|---|---|
| un nom toujours au-dessus | `test-logo-de-la-photo` |
| un nom posé hors de la photo | `test-logo-de-la-photo` |
| les autres cadres oubliés | `test-logo-de-la-photo` |
| les noms déjà posés oubliés | `test-logo-de-la-photo`, cas de la TVA étroite |
| un cadre pour une partie non lue | `test-lecture-allure-devis` |
| la facture encadre son tableau | `test-allure-photo-db` |
| le compte pris sur la forme de l'appli | `test-allure-photo-db` |
| les cadres d'une photo précédente gardés | le banc |
| le cadre sans sa marge | le banc |
| la page encodée deux fois | le banc (« 2 ») |
| le plancher relevé sur toutes les pages | `test-tableau-en-cases-pdf`, cas des annexes |
| ses coordonnées pas sous 6 points | `test-tableau-en-cases-pdf`, cas de l'en-tête chargé |
| le crème de la planche sur l'or | `test-chartes-lisibles` (8 échecs) |
| une partie encadrée sur une page que son téléphone ne montre pas | `test-allure-photo-db` |
| une partie sans cadre tue dans « Repris » | `test-allure-photo-db` |
| les noms posés sur une page A4 supposée | `test-logo-de-la-photo`, la page couchée |
| une page de largeur nulle acceptée | `test-logo-de-la-photo` |
| l'écran et l'action qui nomment le champ autrement | `test-logo-de-la-photo`, l'aller et retour (vert avant que le nom ne s'écrive une fois) |
| ses coordonnées pas sous 6 points, sur le vrai devis | `test-tableau-en-cases-db` (« montent à 52.2 points ») |
| le PDF montré à la place de sa page peinte | `test-logo-pdf-au-navigateur` |
| `placer-mon-logo` sans son devis, derrière `papier-facture` | la suite navigateur (« t 779.13, voulu 851.6 ») |

Une mutation reste verte, et c'est attendu : « deux lignes au plus » à la place de la hauteur rend le même corps pour tout en-tête qui tient (trois lignes à 5,5 points montent déjà à 50,45, au-dessus des 50 permis).

## La revue indépendante

Skill `revue-des-oublis`, sur le premier jet du lot, 14 trouvailles :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la demande, `git status --porcelain -- appli` et `TODO.md:68-69` | les planches de la référence et de la facture en cases ne sont pas faites | en lots à part, planche d'abord (`CLAUDE.md` §3 bis) : `TODO.md` |
| le document de retour, `git status --porcelain -- docs` | absent ; les 6 appelants de `composerDocument` sans suites dites | ce fichier ; les 60 suites des modules touchés, `git grep -n 'composerDocument(' -- src` |
| la mémoire, `git diff HEAD --stat -- CHANGELOG.md PROJECT_STATE.md` | ni CHANGELOG ni état du projet | `CHANGELOG.md` (27 décembre), `PROJECT_STATE.md` |
| les phrases encadrées, `lire-allure-devis.ts:629` | une phrase refusée par sa page pleine s'encadrait | `deTrop` rend la liste ; `test-allure-photo-db.ts`, cas « une phrase que sa page pleine refuse ne s'encadre pas » |
| ses coordonnées, `sed -n 1300,1316p src/server/pdf/document-commun.ts` | trois lignes à 6 points montaient au-dessus des textes posés | le corps se règle sur la hauteur (`tient`), 5 points au moins ; `test-tableau-en-cases-pdf.ts`, cas de l'en-tête chargé, rouge à 6 points |
| les repères, `git grep -n 'photo-lue' -- src scripts` | `photo-lue` déjà pris par l'assistant, `PhotoLue` déjà un type | `SaPageLue`, `sa-page-lue` |
| les doublons, `git grep -n 'typeof v === "object"' -- src` | `unObjet` copie `objet` | `cadresDeLaLecture` lit avec `objet` ; les deux copies de `src/lib` n'en font plus qu'une, `logo-de-la-photo.ts` |
| la planche, `grep -n 'data-cote' appli/soignee/reprendre-son-devis.html` | quatre côtés dans la planche, deux dans le code ; l'étape « Lu » sur un écran à part | les quatre côtés, `cadresLus` ; l'écran à part : fait autrement, dit plus haut |
| la consigne, `git diff HEAD -- src/server/ai/services/lire-allure-devis.ts` | retouchée avant d'être rejouée sur un vrai modèle | pas vérifiable ICI (429) ; `scripts/eprouver-tableau-de-la-photo.mts` vérifie les cadres, à jouer sur son espace |
| la batterie, `git grep -ln 'photo-lue' -- scripts` | l'écran n'est joué que par le banc | gardé, dit plus haut : `HANDOVER.md:350` met déjà le banc de la photo hors batterie ; le banc joue aussi un PDF et compte les encodages |
| le plancher, `sed -n 2886,2920p src/server/pdf/document-commun.ts` | relevé sur ses annexes ; numéro à droite d'un milieu vide | le plancher suit la page (`porteSesCoordonnees`), cas « ses annexes gardent le plancher de toujours », rouge sous mutation ; le numéro : gardé, dit plus haut |
| les renvois, `git grep -n 'ceQuiAEteLu'` | `docs/lot-tableau-en-cases.md` renvoyait à une fonction retirée | renvoyé à `nomDeLaPartieLue`, sa page refaite |
| les écrans, `npm run niveau` | aucun écran dit regardé | regardés : `npm run voir -- /reglages/documents/allure/tableau`, puis la page en cases ouverte au doigt sur « Votre tableau » et « Placer » ; la page encadrée sur les captures du banc |
| l'encodage, `sed -n 85,108p src/components/atlas/photo-du-devis.ts` | une photo s'encodait deux fois | `pageMontree` ; le banc compte un encodage |
| ce qu'elle n'a pas pu vérifier : la forme Cause au point près, les vraies coordonnées sur trois lignes, le vrai modèle, les écrans, les pastilles dans les sept chartes | rien, faute de pouvoir les jouer | les suites de la forme Cause vertes (`test-mise-en-forme-pdf`, `test-colonnes-du-devis-pdf`, `test-fiche-chantier-pdf`) ; trois en-têtes mesurés, une SARL chargée tient en deux lignes à 5 points ; le vrai modèle : pas vérifiable ICI ; les écrans regardés ; les pastilles : crème sur or à 2,9, corrigé, `test-chartes-lisibles` |

Ce que la session a trouvé en corrigeant, hors revue : deux noms qui se tombaient dessus (« Phrase » et « 2 totaux » sur le banc), le crème illisible sur l'or, le chemin d'un PDF joué nulle part, les deux `objet` de `src/lib`.

## La seconde revue indépendante

Skill `revue-des-oublis`, sur les corrections de la première, 12 trouvailles :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `lire-allure-devis.ts:614`, `AllureClient.tsx:220` | sans cadre rendu, ou sans page peinte, le compte de ce qu'il a lu disparaissait | chaque partie se nomme une fois, sur son cadre ou dans « Repris » : `partiesDites` ; `test-allure-photo-db.ts`, une partie sans cadre et une page non peinte |
| `git status --porcelain appli/` | les deux planches pas faites | faites après ce lot, en planches à part (`CLAUDE.md` §3 bis) : `appli/soignee/` |
| `grep -n -i 'coordonnées' docs/lot-tableau-en-cases.md` | le lot 2 disait encore ouverts deux points faits | barrés, renvoyés à ce document : `docs/lot-tableau-en-cases.md` |
| `git grep -n -E 'typeof … === "object"' -- src` | le calcul d'`objet` écrit en ligne dans le service, et ailleurs | le service lit par `objet` (5 emplois) ; le reste du dépôt, hors du lot : `docs/doublons-et-rustines.md` |
| `npm run niveau` et les inventaires | 96 écrans et non 89, 36 suites navigateur et non 31, deux modules oubliés de la liste des scripts | les inventaires refaits par leurs commandes ; les 17 suites oubliées jouées : `scripts/suites` du document, 77 |
| `npm run niveau` | 93 écrans atteints sans un mot | dit plus haut, avec la raison : `grep -rn 'surPhoto.cadre' src` |
| `scripts/test-allure-de-mes-devis-e2e.ts` | elle ne photographie pas : la ligne qui la disait jouer la page montrée était fausse ; un appelant de `preparerLeDocument` dans `scripts` oublié | la ligne corrigée ; `test-logo-pdf-au-navigateur.ts` éprouve la page montrée d'un PDF et d'une photo |
| `logo-de-la-photo.ts:468` | les côtés se choisissaient sur une page A4 de 346 pixels | la vraie forme, jointe par le téléphone, dans la colonne du téléphone le plus étroit : `pageRecue`, `joindreLaPage` ; la page couchée de `test-logo-de-la-photo.ts` |
| `document-commun.ts:1331` | au delà de trois lignes à 5 points, une quatrième monte dans la place des textes posés | mesuré à 545 caractères ; le corps reste au-dessus, cas de `test-tableau-en-cases-pdf.ts` ; le remède touche « Placer » et le PDF : `TODO.md` |
| `scripts/test-tableau-en-cases-db.ts` | ses coordonnées jamais éprouvées en base | le vrai devis de deux pages, un artisan et une société : `test-tableau-en-cases-db.ts`, rouge à 6 points |
| `SaPageLue.tsx:25` | « Votre devis » écrit aussi sur la photo d'une facture | le texte suit le document : `SaPageLue.tsx` ; le fichier de la page n'est vu de personne : `page-lue` |
| `appli/scripts/reprendre-son-devis/composer.mjs:378` | sur la planche, le choix de la forme suit sa page ; dans l'appli, il vient plus bas | dit dans « fait autrement » ; la place est à lui : `AllureClient.tsx` |
| ce qu'elle n'a pas pu vérifier : la réserve du numéro de page dans chaque police, le compte du lanceur, le vrai modèle, la largeur de la colonne | quatre points | le compte du lanceur : 36, lu dans `e2e-lot3c` ; la colonne : `--atlas-largeur` 28rem, `src/app/globals.css:286` ; la police du numéro : pas vérifié ; le vrai modèle : pas vérifiable ICI |

Ce que la session a trouvé en jouant ce lot, hors revue : `placer-mon-logo` se réglait sur le dernier devis d'une autre suite (`test-placer-mon-logo-e2e.ts`), et l'écran et l'action nommaient chacun le champ de la page (`joindreLaPage`).

## La mesure

- trouvé par la revue : 26 (14 à la première, 12 à la seconde)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- **La batterie et `main`** : niveau 3, `npm run verifier:avant-livraison` sur son « oui », avec les lots 1 et 2.
- **Sur son espace** : `npx tsx scripts/eprouver-tableau-de-la-photo.mts`, la consigne `tableau` et ses cadres par un vrai modèle (ici, OpenAI répond 429).
- **À lui, les deux planches** : la référence tapée sur une ligne (A, une case Réf. ; B, sous la ligne) et la facture en cases (A, le tableau du devis ; B, le sien). Avec la seconde, le mot « pareils » de « L'allure de mes devis » (`TODO.md`).
- **À lui** : remonter le choix de la forme juste sous sa page lue, comme la planche, ou le laisser à sa place d'aujourd'hui (une place d'écran : son choix).
- **Ses coordonnées au delà de 545 caractères** : une quatrième ligne monte dans la place des textes posés ; le remède touche « Placer » et le PDF (`TODO.md`).
- **La réserve du numéro de page dans chacune des polices** : pas vérifié.
