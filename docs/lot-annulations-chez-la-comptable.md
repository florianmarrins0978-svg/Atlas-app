# Les règlements annulés, sur les écrans de ta comptable (22 décembre 2026)

## La demande

> Ok pour À les 2

A pour les deux écrans, sur la planche
`appli/soignee/annulations-chez-la-comptable.html` : dans le dossier arrêté,
« Les annulations » sous les lignes, à lire ; dans le dossier en cours, sous les
factures de « Ventes ».

## Le verdict

| Point | Verdict | Où |
|---|---|---|
| dossier arrêté : « Les annulations » sous les lignes, rien à valider | **fait**, par son espace et par le lien que tu lui envoies | `src/app/comptable/[jeton]/Verification.tsx` |
| dossier en cours : sous les factures, « 1 facture, 1 annulation. » | **fait** | `rangsDuDossierEnCours`, `situationDeLaRangee`, `src/lib/acces-comptable.ts` |
| la facture s'ouvre depuis l'annulation | **fait**, par les trois portes | `pieceDuDossierAuCabinet`, `factureAnnuleeParJeton` |
| la recherche sur l'exercice la trouve | **fait**, par son montant, le nom du client ou le numéro de la facture | `rangsCherches` |

## Ce que chaque rangée dit

Le jour du retrait, le client, ce qui est annulé et son moyen, le dossier qui
l'avait rangé, ce que le client doit encore à la fin de CE dossier, et le
montant. Ce sont les mots du PDF : une seule règle les écrit.

## Ce que la correction a supprimé

Aucune compensation n'existait : les deux écrans se taisaient, simplement. Les
classes d'une rangée, écrites en dur dans `Verification.tsx`, sont devenues
communes aux lignes et aux annulations, au lieu d'être recopiées. La règle qui
composait le texte du PDF s'est coupée en deux, sans copie.

## Ce qui a été fait autrement, et pourquoi

- **Le compte ne se lit pas à l'écran**, ni la part d'espèces rendue de ta
  poche : ces écrans ne donnent le compte d'aucune ligne. Le PDF, l'Excel et le
  FEC les portent.
- **Un dossier de plusieurs mois montre toutes ses annulations sous chaque
  mois** : un mois sans ligne n'a pas d'onglet, son annulation serait cachée.
- **Par le lien, seule la facture annulée s'ouvre** : jamais une autre facture.
- **« Tout le dossier, rangé » (.zip) ne porte pas cette facture** : elle est
  dans le .zip du dossier où elle a été émise.
- **« Nouveau depuis votre passage » ne compte pas une annulation** : la phrase
  compte des pièces ajoutées, une annulation n'en est pas une.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| écrans de la comptable qui listent un dossier | `git grep -lE "lignesAVerifier\(\|rangsDuDossierEnCours\(" -- "src/app/**/page.tsx" \| wc -l` | 3 |
| lecteurs de `piecesDeLExercice` | `git grep -n "await piecesDeLExercice(" -- src \| wc -l` : la recherche, sur la page du client | 1 |
| écrans regardés, sur des images prises pendant la suite puis retirées d'elle | `git grep -n "page.goto\|verifier(p" -- scripts/test-annulations-chez-la-comptable-e2e.ts` : l'en cours et ses ventes, la recherche, l'arrêté par son espace et par le lien ; les images de l'en cours montrent « Ventes », pas ses trois rangées | 4 |
| lecteurs de `rangsDuDossierEnCours` | `git grep -n "rangsDuDossierEnCours(" -- src \| grep -v "export function" \| wc -l` | 3 |
| lecteurs de `dossierDuCabinet` | `git grep -n "dossierDuCabinet(" -- src \| grep -v "async function" \| wc -l` | 5 |
| lecteurs de `clesDesVentes` | `git grep -n "clesDesVentes(" -- src \| grep -v "async function" \| wc -l` | 3 |
| points d'entrée du rayon | `npm run niveau` | 81 |

Le rayon de 81 vient de `ecritures-correctives.ts` et de
`dossier-du-comptable.ts` : une lecture coupée en deux, sans changer son
résultat. Changent de contenu les trois écrans de l'inventaire, et la recherche.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `annulationsAuRegistre` coupée : `dite` écrit la rangée, le PDF y ajoute les comptes | `git grep -n "nomDuDossierArrete(" -- src` : un seul appel | `composerLeDossier` | `test-ecritures-correctives.ts`, `test-dossier-comptable-pdf.ts`, `test-dossiers-comptables-db.ts` |
| `dossierDuCabinet` rend les annulations | le lien et l'espace, qui ne passent pas par lui : faits aussi | l'écran en cours, la pièce ouverte, la recherche, le .zip, les nouveautés | `test-acces-comptables-db.ts` ; navigateur `acces-comptable` |
| `situationDeLaRangee` compte trois sortes | une rangée de seuls avoirs disait « 0 facture, 1 avoir. » : elle dit « 1 avoir. » | l'écran en cours | `test-acces-comptable.ts` |
| la route de la pièce accepte `facture-<numéro>` | `git grep -n "pieceParJeton(" -- src` : une seule route | le lien | la suite base, sous `atlas_app` : une autre facture, un autre dossier, un faux jeton n'ouvrent rien ; navigateur `verification-comptable` |
| les cases d'une rangée partagées dans `Verification.tsx` | aucun autre tableau ne les recopiait | les lignes à vérifier | navigateur `verification-comptable`, `retour-comptable` |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| Suite base neuve, sous `atlas_app` : `test-annulations-chez-la-comptable-db.ts` | 5 sur 5 ; rouge quand on retire le reste dû figé, rouge quand le lien ouvre n'importe quelle facture |
| Suites base voisines (`acces-comptables`, `verification-comptable`, `retour-comptable`, `dossiers-comptables`, `dossier-simule`, `dossier-deux-mois`, `dossier-sans-banque`, `paiements-facture`, `pour-mon-comptable`, `attestation-comptable`) | 10 sur 10 ; les quatre qui lisent le code repris après la revue, rejouées après elle |
| Suites navigateur (`annulations-chez-la-comptable`, `acces-comptable`, `verification-comptable`, `retour-comptable`, `attestation-comptable`, `dossiers-comptables`, `pour-mon-comptable`) | 7 sur 7, après la revue |
| Suites navigateur du PDF du même jour, rejouées sur « Encaissé » (`tva-au-paiement`, `fin-d-exercice`) | 2 sur 2 |
| Un rouge trouvé en chemin | la suite neuve laissait son entreprise dans la base d'essai, et deux suites lisaient ses dossiers : elle l'efface désormais ; les sept rejouées dans le même ordre, vertes |
| Doublons, couches, code mort, pansements, flèches, nom, chartes, boutons, capitale, recherche, tableaux | verts |
| `npx tsc --noEmit`, `npx eslint` sur les fichiers touchés | 0 erreur |
| La batterie entière (niveau 3) | **pas jouée** : elle attend votre accord |

## La revue indépendante

Le skill `revue-des-oublis`, un agent en lecture seule qui ne voyait pas la
conversation. Il a lu aussi « Encaissé ». Sept trouvailles, aucune sur les
calculs, chacune relue.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les écrans : `git grep -n "piecesDeLExercice(" -- src` | 1. la recherche de la page du client change aussi, et n'a pas été regardée | corrigé : regardée, et jouée par la suite navigateur |
| `grep -n "numeroDuRang" src/lib/acces-comptable.ts` | 2. le numéro de la facture ne trouve pas son annulation | corrigé : `numeroCherche` ; essai « 2026-0030 » et « 0030 » |
| `git grep -n "RONDS_SOUS_LE_PANNEAU" -- src` | 3. entre 1024 et 1280 px, une pièce ouverte, la colonne « Vérification » restait pour l'annulation | corrigé ; l'essai rougit sans la correction : 16 px au lieu de 0 |
| `grep -n "screenshot" scripts/test-annulations-chez-la-comptable-e2e.ts` | 4. « écrans regardés » sans commande | corrigé : la ligne dit d'où viennent les images |
| `ls docs/lot-annulations-chez-la-comptable.html` | 5. une page manque, deux redemandent un choix déjà fait | corrigé : `node scripts/md-en-page.mjs` sur les trois |
| `sed -n 1,10p appli/scripts/annulations-chez-la-comptable/figer.mts` | 6. le script de la planche ne dit pas que les écrans ont changé | corrigé : son en-tête le dit |
| `grep -n "ajoutees" src/server/repositories/acces-comptables.ts` | 7. « Nouveau depuis votre passage » tait une annulation | écarté, la raison est dans « Ce qui a été fait autrement » |
| ce qu'elle n'a pas pu vérifier | les suites ; l'effet visible de la 3 ; un numéro au caractère spécial par le lien ; les images | les suites sont dans « Les contrôles » ; la 3 est mesurée ; `adresseDeLaPiece` encode désormais, comme `RangsDuCabinet.tsx:30` ; les images ont été regardées pendant le travail |

## La mesure

- trouvé par la revue : 7
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- **Vous** : votre accord pour la batterie (niveau 3), puis `main`, avec le PDF
  du même jour (`docs/lot-annulations-sur-le-pdf.md`).
