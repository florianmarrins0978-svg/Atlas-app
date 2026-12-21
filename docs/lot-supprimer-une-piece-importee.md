# Une pièce importée par erreur se supprime seule (21 décembre 2026)

Sur sa branche, avec les lots qui attendent la même batterie. Pas de batterie jouée : il l'a dit (*« Pas de batterie »*).

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Une facture ou un devis importés par erreur | **« Supprimer cette facture » ou « Supprimer ce devis »** sur la feuille de la pièce, puis la feuille de confirmation ; la fiche se redessine sans elle | rien de l'appli : c'est un geste neuf | `src/app/clients/[id]/PieceDuDossier.tsx` |
| « le même bouton supprimer qui existe déjà dans les clients » | **Un seul composant** pour « Supprimer ce client » et pour la pièce | le dessin recopié dans `SupprimerCeClient.tsx` (le bouton, sa croix) | `src/components/atlas/BoutonSupprimer.tsx` |
| La confirmation | **La feuille de « Supprimer ce client »**, avec la phrase de la pièce : « Elle part de sa fiche et ne compte plus dans Mon année. C’est définitif. » ; sans case de sauvegarde | rien | `src/components/atlas/FeuilleSuppressionClients.tsx` (`phrase`) |
| Qui la voit, et sur quoi | **Règle pure** : le patron seul, une pièce importée seule ; ce que Cause a émis reste | rien | `src/lib/documents-du-client.ts` (`suppressionDeLaPiece`) |
| En base | **Seule une pièce rangée part**, son fichier par la file de purge, son empreinte avec elle : la même pièce se réimporte | rien | `src/server/repositories/pieces-importees.ts` (`supprimerPieceImportee`) |
| L'action | **Le patron revérifié** (`patronQuiImporte`), un refus rendu en phrase, une panne journalisée avant la phrase | rien | `src/app/clients/importer/actions.ts` (`supprimerPieceImporteeAction`) |
| Le mode d'emploi | **Une fiche du geste**, que sa question mot pour mot retrouve | rien | `src/lib/fiches-mode-emploi/paysage.ts`, `scripts/_questions-mode-emploi.ts` |

## Ce qui est livré

- **Regardé à l'écran le 21 décembre**, sur un serveur de développement et un PDF importé au nom d'une autre entreprise : la feuille de la facture porte « Supprimer cette facture » en rouge, sous Ouvrir et Partager, au-dessus d'« Annuler » ; la feuille qui confirme dit « Suppression définitive », « Facture n° FX… », la phrase, « Supprimer », « Annuler » ; après, la fiche dit « Aucune facture émise », et « Supprimer ce client » est inchangé en bas. Le « 1 Issue » du mode développement est la politique de sécurité qui refuse `eval` à React, présent dès l'accueil, sans rapport.
- **La ligne d'un tableau** (sans PDF) a le même bouton, avant « Fermer ».
- **La feuille des gestes se ferme quand celle qui confirme s'ouvre** : deux feuilles l'une sur l'autre cacheraient ce qui part.
- **Sa question « On peut la changer en modifiant le nom au moment de l'import ? »** : non, vérifié dans le code. À l'import, seul un nom illisible se tape (`src/app/clients/importer/ImporterTableau.tsx`, `data-atlas="nom-ligne"`) ; un nom lu par l'IA ne se modifie pas. Le chemin pour une pièce rangée chez le mauvais client : la supprimer, puis la réimporter depuis la fiche du bon client (« Importer devis / facture » range tout chez lui). Une fiche créée à tort par la pièce part avec « Supprimer ce client ».

## Ce qui a été fait autrement, et pourquoi

- **Pas de planche** : il l'a dit (*« Pas besoin de planche »*), et le geste est le dessin existant.
- **La feuille garde son nom** (`FeuilleSuppressionClients`) : la renommer touchait trois écrans et le mode d'emploi pour un mot ; son en-tête dit qu'une pièce passe aussi par elle.
- **« ne compte plus dans Mon année » plutôt que « part de Mon année »** : une facture importée dont le HT n'est pas encore lu n'y compte pas (vu au premier passage de la suite base, rouge) ; la phrase reste vraie dans les deux cas.
- **Le libellé dit la nature** (« cette facture », « ce devis ») plutôt que « cette pièce » : c'est le mot de sa question. La fiche ne montre d'une pièce importée que ses devis et ses factures (`src/server/repositories/fiche-client.ts:300-301`), il n'y a pas de troisième cas.
- **Une pièce encore à ranger ne se supprime pas ici** : elle n'est sur aucune fiche, et son envoi la tient (« Annuler », l'import).

## La demande

*« Oui, mais moi j'ai une question. Si jamais il importe une facture qui n'est pas la facture de son entreprise, il s'est trompé, il peut pas la supprimer. »*

Puis : *« Pas besoin de planche met le même bouton supprimer qui existe déjà dans les clients / On peux la changer en modifiant le nom au moment de l'import ? »*

Puis : *« Pas de batterie »*

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de ce lot | `git status --short \| wc -l` | 21, dont 10 dans `src/` (un neuf, `BoutonSupprimer.tsx`) |
| emplois des noms neufs dans `src/` | `git grep -n -e supprimerPieceImportee -e suppressionDeLaPiece -e BoutonSupprimer -- src` | 20 lignes dans 7 fichiers |
| feuilles de suppression montées | `git grep -n '<FeuilleSuppressionClients' -- src` | 3 : la liste, la fiche, la pièce |
| copies du bouton rouge à croix | `git grep -n 'M6.5 6.5l11 11' -- src` | 3, aucune n'est ce bouton : le rond « Revenir à tous les clients » de `ListeClients.tsx:405`, et deux tables d'icônes (`IconeTrait.tsx:13`, `reglages/Picto.tsx:66`) d'avant le lot |
| lecteurs de `pieces_importees`, qui perdent la ligne | `git grep -ln 'piecesImportees' -- src/server \| grep -v schema` | 7 : la fiche, Mon année, le plafond de la franchise, l'hivernage, l'export, la suppression du client, le dépôt |
| suppressions de pièces importées | `git grep -n 'delete(piecesImportees)' -- src` | 3 : le client, l'annulation d'un tableau, la pièce seule |
| tables qui pointent une pièce importée | `git grep -n 'references(() => piecesImportees' -- src` | 0 : rien ne retient la ligne |
| suites navigateur qui ouvrent la feuille d'une pièce ou une feuille de suppression | `grep -ln -e supprimer-client -e confirmer-suppression -e sauvegarde-ailleurs -e piece-ouvrir -e piece-du-tableau -e piece-enregistrer scripts/*e2e*.ts` | 8, toutes jouées, et `test-retour-fiche-client-e2e.ts` que le motif `fiche-client-e2e` a pris avec elles : 9 suites vertes |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `BoutonSupprimer` sort de `SupprimerCeClient` | `git grep -n 'M6.5 6.5l11 11' -- src` : aucune autre copie de ce bouton | `git grep -n 'BoutonSupprimer' -- src` : `SupprimerCeClient.tsx` et `PieceDuDossier.tsx` ; `git grep -n '<SupprimerCeClient' -- src` : `page.tsx:362`, le bas de chaque fiche | `test-fiche-client-e2e.ts`, `test-facture-client-supprime-e2e.ts`, `test-importer-pieces-e2e.ts` (deux suppressions de client) : verts ; le bas de fiche regardé |
| `phrase` sur `FeuilleSuppressionClients` | `git grep -n '<FeuilleSuppressionClients' -- src` : les deux autres ne la passent pas, leur phrase est celle d'avant | `ListeClients.tsx:723`, `SupprimerCeClient.tsx:86` | `test-fiche-client-e2e.ts` (la prévention présente, absente pour un client vide), `test-boutons-pleins.ts` : verts |
| `PieceDuDossier` prend `patron`, `RegistresDuDossier` le passe | `git grep -n '<PieceDuDossier\|<RegistresDuDossier' -- src` : un seul montage chacun | `git grep -n '<PieceDuDossier\|<RegistresDuDossier' -- src` : `RegistresDuDossier.tsx:216` et `page.tsx:337`, la fiche d'un client, toutes ses pièces | `test-enregistrer-piece-e2e.ts`, `test-envoi-whatsapp-e2e.ts`, `test-envoyer-en-pdf-e2e.ts`, `test-retour-fiche-client-e2e.ts`, `test-retrait-ne-revient-pas-e2e.ts`, `test-supprimer-du-planning-e2e.ts` : verts ; `npx tsc --noEmit` à 0 |
| `supprimerPieceImportee` | `git grep -n 'delete(piecesImportees)' -- src` : celle du client met aussi les clés en file (`donnees-client.ts:652-664`) | `git grep -n 'supprimerPieceImportee(' -- src` : l'action seule (`importer/actions.ts:131`) ; la ligne partie, les 7 lecteurs de la table ne la voient plus | `test-pieces-importees-db.ts` sous `atlas_app` : 28 cas verts ; la fiche et Mon année relus après |
| `suppressionDeLaPiece` (fin de `documents-du-client.ts`) | `git grep -n 'pieces-importees/' -- src/lib` : `natureDeLaPiece` lit le genre de la même adresse, rien d'autre ne décide d'une suppression de pièce | `PieceDuDossier.tsx` seul | `test-documents-du-client.ts`, `test-dossier-du-client.ts`, `test-recherche-piece.ts` : verts |
| la fiche du mode d'emploi | `npx tsx scripts/test-mode-emploi.ts` : « comment supprimer une facture » doit garder l'avoir parmi les trois premières | `git grep -n 'FICHES_MODE_EMPLOI' -- src/lib/mode-emploi.ts` : la recherche du mode d'emploi, que l'assistant lit | `npx tsx scripts/test-mode-emploi.ts` : rouge au premier essai (la fiche neuve prenait « comment on fait une facture » et « comment supprimer une facture ») ; mots-clés resserrés, 39 cas verts |

Et partout : `npx tsc --noEmit` à 0, ESLint sans rien sur les 14 fichiers touchés, `test-pas-de-doublon.ts`, `test-pas-de-pansement.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts`, `test-nom-cause.ts`, `test-aucun-tiret.ts`, `test-aucune-fleche.ts`, `test-chartes-lisibles.ts`, `test-boutons-arrondis.ts`, `test-chiffre-dans-la-case.ts`, `test-une-seule-recherche.ts`, `test-todo-sans-titre-menteur.ts` verts.

**Rouges d'abord, chacun vu** : `test-documents-du-client.ts` sans la condition du patron, puis sans celle de la pièce importée ; `test-pieces-importees-db.ts` sans le filtre `rangee`, sans la file de purge, et avec la file pour une pièce sans fichier ; `test-importer-pieces-e2e.ts` sans `declarerLEcriture` (la fiche ne se redessinait pas). Chaque fichier remis à l'identique (`cmp`).

## La revue indépendante

À remplir après la revue.

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| La batterie des lots de la branche | lui, son feu vert |
| Une adresse ou un téléphone qu'une pièce supprimée avait écrits dans une case vide de sa fiche restent (`casesCompletees` est tenu par client, pas par pièce) | lui : les retirer demande de savoir quelle pièce les a écrits, une colonne de plus |
| Mon année et le plafond de la franchise comptent une facture importée encore à ranger comme une rangée (`src/server/repositories/mon-annee.ts:117`, `src/server/repositories/franchise-plafond.ts:54` ne lisent pas le statut ; `src/server/repositories/hivernage.ts:66` le lit) ; constat d'avant ce lot | lui : une facture lue mais pas rangée est-elle déjà dans son année ? |
| Changer à l'import un nom lu par l'IA | lui, si le chemin « supprimer, puis réimporter depuis la bonne fiche » ne lui suffit pas : un geste neuf, à dessiner |
