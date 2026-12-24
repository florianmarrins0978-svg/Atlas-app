# Tout télécharger : le .zip ne remplace plus l'appli, et chaque fichier a son retour

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Tout télécharger » sur la fiche d'un client | corrigé : le fichier passe par la page et la feuille de partage, jamais par un lien | `src/app/clients/[id]/page.tsx`, `src/components/atlas/BoutonTelechargerDocument.tsx` |
| « Télécharger mes données » (Réglages, Fermer mon compte, refus des conditions) | même défaut, corrigé de la même façon | `src/app/reglages/donnees/BoutonTelecharger.tsx` |
| les codes de secours de la double vérification | même famille : un fichier remis au navigateur sans feuille de partage, par une copie du lien local qui le retirait avant lecture ; corrigé | `src/app/reglages/connexion/SectionDoubleVerification.tsx` |
| « Voir » un papier de véhicule (liste et fiche), « Ouvrir la facture » d'une ligne du relevé | corrigé : la visionneuse, avec la flèche de l'appli | `src/lib/visionneuse-pdf.ts` (`visionneuseDuPapierDuVehicule`), `src/components/atlas/PieceEnFeuille.tsx`, `src/app/termines/comptable/piece/[ligne]/pdf/route.ts` |
| « Ouvrir » un bilan en photo | corrigé : la photo en grand dans la page (`VisionneusePhoto`), la croix la referme | `src/app/termines/comptable/dossiers/MesDossiers.tsx` |
| la visionneuse, fermée au salarié | **trouvé par la suite neuve** : il ouvrait l'assurance de son camion par un `_blank` qui passait à côté ; envoyé à la visionneuse, il était refusé, sans flèche. Corrigé à la racine, dans la liste de son rôle | `src/lib/acces-roles.ts` (`OUVERT_AU_SALARIE`) |
| « Voir » le tableur d'un fournisseur | corrigé : il se range par la feuille de partage | `src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` |
| sur son iPhone, appli installée | pas vérifiable ICI : aucun WebKit dans le conteneur ; à essayer chez lui | |

## Ce qui se passait

Sa capture du 24 décembre 2026 : l'archive « Juju, 24 décembre 2026.zip » ouverte en plein écran, « Ouvrir dans… » et « Plus… », aucun bouton pour revenir.

`public/manifest.json:7` dit `"display": "standalone"` : l'appli installée n'a pas de barre de navigateur. « Tout télécharger » était un `<a href="/api/clients/<id>/dossier" download>`. Un lien vers un fichier NAVIGUE : iOS montre le fichier à la place de l'écran, et sans barre, il n'y a plus de retour. Seule issue : fermer l'appli.

Le dépôt avait déjà la réponse, `BoutonTelechargerDocument` (12 septembre 2026) : la page récupère le fichier puis le remet à la feuille de partage (« Enregistrer dans Fichiers »), ou à un lien local. Le .zip de la comptable y passait déjà (`src/app/comptable/clients/[acces]/page.tsx:146`). La fiche du client et « Télécharger mes données » étaient les deux derniers liens nus.

## La correction

- Le chemin du bouton (récupérer, nommer par l'en-tête du serveur, partager, sinon lien local, sinon dire l'échec) sort du composant en une fonction exportée, `remettreLeFichier`, que le composant appelle. Une seule copie.
- La fiche du client monte `BoutonTelechargerDocument` à la place du lien. Même place, même mot, même dessin.
- « Télécharger mes données » garde sa vérification d'identité, puis appelle `remettreLeFichier` au lieu de cliquer un lien. Un échec s'écrit sous le bouton ; dans la barre fixe pour l'allure pleine, sans quoi il tomberait sous la barre du bas.

**Ce que la correction a supprimé** : les deux liens `download` (il n'en reste aucun dans `src/`), la ref et le faux clic sur l'ancre de `BoutonTelecharger`, le code de récupération écrit dans le composant (devenu `remettreLeFichier`), et deux copies de la remise : celle de `transmettre-le-pdf.ts` (feuille de partage et lien local) et celle des codes de secours (lien local).

## Ce qui a été fait autrement, et pourquoi

- `src/components/atlas/transmettre-le-pdf.ts` recopiait la feuille de partage et le lien local (trouvaille 1 de la revue). Il passe maintenant par les mêmes `partager` et `enregistrerParLienLocal`. `partager` rend trois issues (`remis`, `annule`, `impossible`) : le bouton tient une annulation pour faite, `transmettreLePdf` non, et la fiche ne se marque pas « transmise ». **Un changement de conduite, dit ici** : un partage refusé par iOS (geste refroidi) faisait lever `transmettreLePdf`, l'écran disait une erreur ; il range maintenant le PDF par le lien local, comme le bouton.
- **D'abord écartés, puis corrigés sur sa règle** : *« Il faut pouvoir faire marche arrière à chaque fois »* (24 décembre 2026, après le premier rendu). La session avait laissé quatre liens `target="_blank"`, avec la raison qui suit ; elle ne tenait pas : la visionneuse n'avait pas à être élargie, le dépôt avait déjà la voie. Le ticket et le papier d'un véhicule ont chacun leur route voisine `…/pdf` (`export { GET } from "../route"`), faite pour l'assistant ; la pièce d'une ligne du relevé en reçoit une, sur le même modèle. La visionneuse peint une photo comme un PDF : un papier de véhicule s'y ouvre sans que l'écran sache lequel il est. Le bilan en photo garde sa route (`…/photo` : une adresse qui ment sur sa nature répond 404, et c'est voulu) et s'ouvre dans `VisionneusePhoto`. Et un cinquième, que la première recherche avait manqué : le tableur d'un fournisseur (`FournisseursPartenaires.tsx`), qui se range.
- La raison écrite d'abord, gardée pour le chemin (trouvaille 3) : « Ouvrir la facture » de `PieceEnFeuille.tsx:26`, les documents d'un véhicule (`ListeVehicules.tsx:109`, `FicheVehicule.tsx:230`), la photo d'un bilan (`MesDossiers.tsx:252`). Ils ouvrent le fichier dans Safari, sans la flèche de l'appli : le défaut du 11 septembre (« pas de touche retour », `HANDOVER.md`), dont la réponse est la visionneuse. Ce n'est pas le piège de sa capture (le .zip qui prend la place de l'appli), et la correction touche une garde de sécurité : la visionneuse peint un PDF comme une photo (`VisionneusePdf.tsx:249`), mais n'accepte qu'une adresse de ce site finie par `/pdf` (`fichierAccepteParLaVisionneuse`, `src/lib/visionneuse-pdf.ts`), et ces quatre liens visent `/document/<nature>`, `/photo`, `/piece/<id>` et `/ticket/<id>`. Élargir cette porte, ou renommer quatre routes, se fait dans un lot à lui, avec sa revue.
- **Ce qui reste en `_blank`, et pourquoi** (`git grep -n 'target="_blank"' -- src` : 8) : les pages de la comptable (`Verification.tsx:427`, `:886`, `RangsDuCabinet.tsx:30`), ouvertes par son lien dans un navigateur ordinaire, où l'onglet se ferme ; la visionneuse demande une session de l'appli, qu'elle n'a pas. Et les liens vers un autre site ou une autre appli (Plans et Waze, `clients/[id]/page.tsx:228`, `FeuilleChantier.tsx:423` ; Légifrance, la MSA et l'INRS, `FormulaireFicheDeSecurite.tsx:841`, `:1202`, `:1299`) : iOS les ouvre dans leur appli et affiche « Cause » en haut à gauche pour revenir.

## La demande

*« Quand je télécharge le dossier mes client je peux plus sortir sans fermer lappli »*, avec sa capture, puis *« Pas de rustine pas de doublon »*.

Puis, après le premier rendu : *« Il faut pouvoir faire marche arrière à chaque fois »*.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| liens `download` dans les écrans, avant le lot | `git grep -n "download=" 3c657ef -- src` | 3 (fiche client ; deux dans `BoutonTelecharger.tsx`) |
| liens `download` dans les écrans, après | `grep -rn "download=" src --include=*.tsx \| wc -l` | 0 |
| liens qui naviguent vers un fichier dans la même fenêtre, après | `grep -rnE "href=\{?[\`\"'][^\`\"']*(/api/\|/pdf\|\.pdf\|/zip\|/fichier\|/export)" src --include=*.tsx` | 1, `DevisCompletClient.tsx:1581`, vers l'écran `/chantiers/<id>/export` (une page, pas un fichier) |
| écrans qui montent `BoutonTelechargerDocument` | `grep -rln "BoutonTelechargerDocument" src --include=*.tsx \| grep -v components` | 20, dont la fiche client et la fiche d'un fournisseur (18 au premier tour) |
| copies du lien local (`createObjectURL` puis `download`) | `git grep -nE "createObjectURL" -- src` | 5 lignes : `BoutonTelechargerDocument.tsx` (la seule remise restante) ; les autres sont des aperçus d'image ou de PDF dans la page (`creer-un-compte`, `VisionneusePdf`, `ArrosageClient`, `AllureClient`) ; `SectionDoubleVerification.tsx` en était une, retirée |
| appelants de `transmettreLePdf` | `git grep -n "transmettreLePdf(" -- src` | 5 : `ListeDesFiches`, `FicheDeSecurite`, `FormulaireFicheDeSecurite`, `EnvoyerLAttestation`, `JoursTravailles` |
| qui monte `BoutonTelecharger` | `grep -rn "import BoutonTelecharger " src` | 3 : Réglages, Fermer mon compte, `FeuilleRefus` |
| écrans atteints | `npm run niveau` | 88 (`npm run niveau \| grep 'Écrans atteints' \| tr ',' '\n' \| wc -l`) ; niveau 3, rayon de 25 points d'entrée (43 et 23 au premier tour) |
| liens `target="_blank"` vers un fichier du site, après | `git grep -n 'target="_blank"' -- src` | 8 lignes, aucune vers un fichier de l'appli du patron (le détail plus haut) ; 13 avant |
| liens nus vers un fichier (un `download`, un `_blank` vers une adresse écrite du site, un `<a>` ou `<Link>` vers une adresse écrite qui sert un fichier), hors des pages de la comptable | `npx tsx scripts/test-toujours-un-retour.ts` | 0 ; 7 sur `3c657ef` (`git archive 3c657ef src`, la même commande sur ce dossier) |
| fichiers du lot | `git diff --name-only 3c657ef HEAD \| wc -l`, une fois commité | 30, ce document et sa page compris |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| `remettreLeFichier` sorti de `BoutonTelechargerDocument` | `grep -rn "download=" src --include=*.tsx` : 0 | `grep -rln "BoutonTelechargerDocument" src` : 18 fichiers | `test-telecharger-document-e2e.ts` 4 sur 4, `test-devis-client-e2e.ts` 17 sur 17, `test-facture-au-client-e2e.ts` vert, `test-envoyer-en-pdf-e2e.ts` 7 sur 7 ; `test-fiche-securite-e2e.ts` rouge, rejoué sur `3c657ef` (plus bas) |
| fiche client : le bouton à la place du lien | `grep -rn "download=" src --include=*.tsx` : 0 ; `npx tsx scripts/test-toujours-un-retour.ts` : 0 | `grep -rln "tout-telecharger" scripts` : `scripts/test-tout-telecharger-client-e2e.ts` | `npx tsx scripts/test-tout-telecharger-client-e2e.ts` (par `npm run test:e2e -- --seulement`) vert : un BOUTON, l'adresse de la page inchangée après l'appui, le .zip nommé « M. Dossier …, 24 décembre 2026.zip », ouvert par `unzip` |
| « Télécharger mes données » | `grep -rn "download=" src --include=*.tsx` : 0 | `grep -rn "import BoutonTelecharger " src` : 3 écrans | `npx tsx scripts/test-mes-donnees-e2e.ts` (par `npm run test:e2e -- --seulement`) vert : un BOUTON, rien ne part sans l'identité, puis 829 220 octets, nom `cause-…-AAAA-MM-JJ.zip`, archive conforme |
| `transmettreLePdf` sur `partager` et `enregistrerParLienLocal` | `git grep -nE "canShare\|createObjectURL" -- src` : `BoutonTelechargerDocument.tsx` seul | `git grep -n "transmettreLePdf(" -- src` : 5 appelants | `test-fiche-securite-e2e.ts` et `test-jours-dans-equipe-e2e.ts` verts (passage 3) ; l'attestation fiscale : pas vérifié en la jouant |
| les codes de secours sur `partager` et `enregistrerParLienLocal` | `git grep -nE "createObjectURL" -- src` | `SectionDoubleVerification.tsx`, son bouton « télécharger » | `test-double-verification-e2e.ts` vert (passage 4) ; `test-nom-cause.ts` vert |
| les commentaires et `HANDOVER.md` qui parlaient du lien | `git grep -n -iE "attribut .?download" -- src` : seul `nom-sauvegarde.ts`, qui raconte le 7 août | `grep -n "remettreLeFichier\|BoutonTelecharger" HANDOVER.md` : les passages lus par chaque session | `node scripts/verifier-memoire.mjs` vert |
| les quatre liens et le tableur | `git grep -n 'target="_blank"' -- src` | `PieceEnFeuille` (2 relevés), `ListeVehicules`, `FicheVehicule`, `MesDossiers`, `FournisseursPartenaires` ; `pieceDuVehicule` de l'assistant passe par `visionneuseDuPapierDuVehicule` | `test-marche-arriere-e2e.ts` (neuf : un papier de véhicule s'ouvre et la flèche ramène, depuis la liste et la fiche ; le tableur se range sans quitter l'écran), `test-dossiers-comptables-e2e.ts` (un cas neuf : le bilan en photo), `test-sans-banque-la-suite-e2e.ts`, `test-tva-virement-de-la-banque-e2e.ts` (adaptées : elles lisent le fichier que la visionneuse demande), `test-assistant-joint-les-pieces-db.ts`, `test-visionneuse-pdf.ts` ; résultats plus bas |
| sa règle, écrite dans `CLAUDE.md` §3 et tenue par `scripts/test-toujours-un-retour.ts` (neuf) | le contrôle lit les balises `<a>` de `src/` ; un `_blank` vers une adresse CALCULÉE lui échappe (`href={fichier}`), la relecture le garde | `npm test` le prend seul (`run-all-tests.ts` : tout `test-*.ts` hors `-e2e`) | vu rouge sur `3c657ef` (7 liens nommés), vert sur le lot ; ses six cas de la règle, dont trois qu'il doit laisser passer (Plans, Légifrance, un appel) |
| les deux suites adaptées (elles lisaient l'attribut `download` du lien disparu, `CLAUDE.md` §5 bis) | `grep -rn 'getAttribute("download")' scripts` : 1, `capture-facture.mts:106`, une capture qui lit un lien de facture déjà devenu bouton le 12 septembre ; hors de ce lot, notée dans `TODO.md` | `git diff --name-only 3c657ef -- scripts` : elles-mêmes | `npx tsx scripts/test-tout-telecharger-client-e2e.ts` et `npx tsx scripts/test-mes-donnees-e2e.ts`, par `npm run test:e2e -- --seulement "tout-telecharger-client,mes-donnees"` : vertes |

Et `npx tsc --noEmit` : 0 erreur.

## La revue indépendante

Jouée une fois, la demande, les inventaires et « ce que chaque modification peut casser ailleurs » écrits. Chaque trouvaille relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| un doublon de la remise (`git grep -nE "canShare\|createObjectURL" -- src`) | `transmettre-le-pdf.ts` refait la feuille de partage et le lien local | vrai, lu dans `src/components/atlas/transmettre-le-pdf.ts:22-41` (son `navigator.share`, son `createElement("a")`) : corrigé, il appelle `partager` et `enregistrerParLienLocal` |
| ce que disent les commentaires (`git grep -n "transmettreLePdf(" -- src`) | « le seul chemin par lequel un fichier quitte l'appli » : faux, `transmettreLePdf` en était un second | vrai, lu dans `BoutonTelechargerDocument.tsx:127` : réécrit ; et la trouvaille 1 le rend vrai pour la remise |
| le même défaut ailleurs (`git grep -nE "target=\"_blank\"" -- src`, croisé avec les routes qui servent un fichier) | quatre liens `_blank` vers un PDF ou une photo | vrai, lu dans `PieceEnFeuille.tsx:26`, `ListeVehicules.tsx:109`, `FicheVehicule.tsx:230`, `MesDossiers.tsx:252` ; écarté de ce lot, avec sa raison plus haut, et inscrit dans `TODO.md` |
| la mémoire du dépôt (`grep -n "download\|LIEN\|lien" src/app/reglages/donnees/page.tsx`) | deux commentaires parlaient encore du lien et de son `download` | vrai, lu dans `src/app/reglages/donnees/page.tsx:53-56` et `:150-159` : réécrits |
| la même (`sed -n 33,38p src/app/reglages/donnees/BoutonTelecharger.tsx`) | « Le même lien, la même preuve » | vrai, lu dans `src/app/reglages/donnees/BoutonTelecharger.tsx:37` : « Le même geste » |
| la même (`sed -n 1,18p src/lib/nom-sauvegarde.ts`) | « le lien le redit dans son attribut `download` » | vrai, lu dans `src/lib/nom-sauvegarde.ts:7` et `:11` : réécrit |
| la même (`sed -n 2764,2765p HANDOVER.md`) | « CE QUI RESTE UN LIEN, à dessein : Télécharger mes données » | vrai, lu dans `HANDOVER.md:2764` : réécrit |
| les commandes des inventaires, rejouées (`git diff --name-only 3c657ef \| wc -l`) | « fichiers du lot » : 8 écrit, 7 rendus, ce document n'étant pas encore suivi | vrai, `git diff --name-only 3c657ef \| wc -l` rendait 7 : le nombre est refait sur le commit, plus bas |
| les écrans regardés (`npm run niveau`) | aucun écran ouvert par `npm run voir`, et `FeuilleRefus`, `FermerClient` joués par aucune suite | vrai : la fiche client, Réglages, Fermer mon compte ouverts (« Les écrans » plus bas) ; `FeuilleRefus` rendu par la même composante, dans la même barre (`FeuilleRefus.tsx:80`, `:91`) |
| ce qu'elle n'a pas pu vérifier | le repli par lien local dans l'appli installée (le .zip pourrait-il s'y ouvrir de même ?) ; la place du message d'erreur ; le message quand la preuve expire entre deux appuis | le premier : pas vérifiable ICI, aucun WebKit ; il se joue sur son iPhone, et il est dans « Ce qui reste ouvert ». Le deuxième : regardé (« Les écrans »). Le troisième : lu dans `src/app/api/mes-donnees/route.ts` et `src/lib/remise-de-fichier.ts` (`messageDeTelechargementRate(404)`, « Ce document n'est plus disponible ») ; pas vérifié en le jouant |

## La revue indépendante, second tour

Jouée sur le diff entier, après « marche arrière ». Dix trouvailles, chacune relue dans le code.

| # | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| 1 | le contrôle neuf ne voit pas un lien vers un fichier dans la même fenêtre, ni un `<Link>` | vrai, lu dans `scripts/test-toujours-un-retour.ts` (son motif `<a[\s>]`) : il lit maintenant `<a>` et `<Link>`, et refuse une adresse écrite en `/api/…`, `/pdf`, `/photo`, `/zip` ; quatre cas de plus dans son essai, dont deux qu'il doit laisser passer (la visionneuse, un écran) ; 0 sur le lot, 7 sur `3c657ef` |
| 2, 3, 4 | trois nombres d'inventaire faux : écrans atteints, `BoutonTelechargerDocument`, fichiers du lot (commande sur `HEAD` quand le lot était à l'index) | vrais, commandes rejouées : 88, 20, 30 ; corrigés |
| 5 | aucun écran du second tour regardé | à moitié : la fiche d'un véhicule regardée en image (« Les écrans ») ; les autres sont vides dans cette base, et leurs gestes sont joués par les suites 5 à 8 ; pas regardés en image, dit tel |
| 6 | un papier de véhicule en photo envoyé à la visionneuse, jamais joué | vrai, lu dans `VisionneusePdf.tsx:249` (elle peint une image) et `test-marche-arriere-e2e.ts` (le PDF seul) : un cas neuf, la carte grise en photo, peinte et refermée par la flèche ; vert (passage 8) |
| 7 | la page HTML pas refaite | vrai : refaite avec ce document |
| 8 | `HANDOVER.md` énumère ce qu'un salarié atteint, sans la visionneuse | vrai, lu à `HANDOVER.md:6245`, et la liste avait déjà trois chemins de retard : elle renvoie à `OUVERT_AU_SALARIE` au lieu de la recopier |
| 9 | le tableur dit « Voir » alors qu'il se range | vrai ; écarté : changer le mot est une demande d'affichage, la sienne (`CLAUDE.md` §3). Dans « Ce qui reste ouvert » |
| 10 | la même adresse de visionneuse d'une facture reçue écrite deux fois (`PieceEnFeuille.tsx`, `pieces-de-l-assistant.ts:196`) | vrai : une fonction, `visionneuseDeLaFactureRecue` (`src/lib/visionneuse-pdf.ts`), appelée par les deux ; la copie de l'assistant supprimée |

## Les écrans

La fiche d'un véhicule avec son assurance (un camion posé pour l'occasion, retiré après) : « Voir » à sa place, du même dessin. La liste des véhicules et Mes dossiers, vides dans cette base : leurs gestes ont été joués par les suites 5 et 6, pas regardés en image.

Ouverts par `npm run voir`, code 0 : la fiche d'un client qui a des pièces (« Tout télécharger » à droite de « Modifier ses coordonnées », comme avant), Réglages, Mes données (le bouton plein dans sa barre), Fermer mon compte (le bouton creux plus bas, lu dans le texte de l'écran). **Ce que le premier regard a trouvé** : un `<button>` centre son texte, le lien ne le faisait pas ; replié sur deux lignes, « Tout télécharger » se centrait. Rendu à gauche (`text-left`), revu aligné sur son voisin. La pastille « 1 Issue » est l'avertissement de développement sur `eval` (CSP), présent aussi sur `/reglages` : hors du lot.

## Les tests

Contre la base montée (`source scripts/monter-base-locale.sh`) :

| Passage | Suites | Résultat |
|---|---|---|
| 1 | `--seulement "tout-telecharger-client,mes-donnees,telecharger-document,devis-client,facture-au-client,envoyer-en-pdf,fiche-securite"` | 6 sur 7 ; `test-fiche-securite-e2e.ts` 17 cas rouges, dès son formulaire (`enregistrer-la-fiche` introuvable), avant tout téléchargement |
| témoin | `fiche-securite`, sur `3c657ef` sans le lot, dans un dossier à part | vert |
| 2 | `fiche-securite` seule, sur le lot | vert : le rouge venait des suites jouées avant elle dans le même passage |
| 3, après les corrections de la revue | `--seulement "fiche-securite,jours-dans-equipe,tout-telecharger-client,mes-donnees,telecharger-document,attestation-caisse,garder-ses-factures,fermer-compte,documents-legaux,refus"` | 9 sur 9, la fiche de sécurité verte une deuxième fois |
| 4, après la double vérification et l'alignement | `--seulement "double-verification,tout-telecharger-client"` | 2 sur 2 |
| 5, marche arrière | `--seulement "marche-arriere,dossiers-comptables,sans-banque-la-suite,tva-virement-de-la-banque,corriger-chez-la-comptable,fournisseurs-devis,assistant-joint-le-devis,vehicule-date-reinitialisee"` | 7 sur 8 ; `test-marche-arriere-e2e.ts` rouge : la visionneuse refusée au salarié (le défaut ci-dessus, vrai) |
| 6, après `acces-roles.ts` | `--seulement "marche-arriere,acces-salarie,salarie-planning-lecture-seule"` | 3 sur 3 |
| 8, après la revue | `--seulement "marche-arriere,sans-banque-la-suite,tva-virement-de-la-banque,corriger-chez-la-comptable"` | 4 sur 4, la carte grise en photo comprise |

Les suites base : `test-acces-roles.ts` (deux listes attendues complétées, la visionneuse du salarié et `/termines/comptable/piece/xxxx/pdf` fermé au commercial comme sa route sœur ; vert, vert aussi sur `3c657ef`), `test-roles-capacites-db.ts`, `test-actions-gardees-db.ts`, `test-salarie-planning-lecture-seule-db.ts`, `test-dossier-du-client.ts`, `test-assistant-explique-l-appli.ts`, `test-abonnements.ts`, `test-assistant-joint-les-pieces-db.ts`, `test-visionneuse-pdf.ts` : verts.

Et `npx tsc --noEmit` 0 erreur, ESLint 0 sur les neuf fichiers de code, `test-pas-de-doublon.ts`, `test-couches.ts`, `test-pas-de-pansement.ts`, `test-pas-de-code-mort.ts`, `test-nom-cause.ts` verts.

`FeuilleRefus` et Fermer mon compte : aucune suite ne touche leur bouton ; pas vérifié en le jouant.

## La mesure

| | |
|---|---|
| trouvé par la revue : 19 | premier tour, 9 : 8 corrigées, 1 écartée puis corrigée sur sa règle (les liens `_blank`) ; second tour, 10 : 9 corrigées, 1 écartée (le mot « Voir », à lui). Et la session a trouvé seule les codes de secours (premier tour) et la visionneuse fermée au salarié (second tour, par sa suite neuve) |
| trouvé par le patron après livraison : 0 | le lot n'est pas livré ; sa règle « marche arrière à chaque fois » a fait entrer au lot les quatre liens que la session avait écartés |

## Ce qui reste ouvert

| | Qui |
|---|---|
| l'essai sur son iPhone, appli installée : fiche d'un client, « Tout télécharger », la feuille de partage s'ouvre et l'appli reste là. Si iOS refuse la feuille (récupération trop longue), le repli est un lien local `blob:` : s'il rouvre l'archive en plein écran, la racine est ce repli, et c'est la suite à corriger | lui |
| une sauvegarde très lourde (des centaines de photos) passe maintenant par la mémoire de la page avant de descendre : pas mesuré sur un téléphone | lui, au premier essai ; à reprendre si elle échoue |
| ~~le tableur d'un fournisseur dit « Voir » et se range dans Fichiers : garder le mot, ou « Télécharger »~~ | tranché par lui le 24 décembre 2026 : « Télécharger » (`docs/lot-ecrans-sans-ceremonie.md`) |
| la batterie (niveau 3) et `main` | son go |
