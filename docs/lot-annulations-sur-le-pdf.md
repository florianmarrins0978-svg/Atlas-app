# Le PDF du dossier dit les règlements annulés (22 décembre 2026)

## La demande

> Ok pour la C

C, sur la planche `appli/soignee/annulations-sur-le-pdf.html` : « Les
annulations » au sommaire, et un tableau sous le registre des ventes, avec ce
que le client redoit. « Encaissé », laissé à sa réponse, est venu ensuite :

> 1 ok

1 : « Encaissé », en première page, baisse des règlements annulés. Son
« 2 ok », l'écran de la comptable, est une planche à part :
`docs/lot-planche-annulations-chez-la-comptable.md`.

## Le verdict

| Point | Verdict | Où |
|---|---|---|
| « Les annulations » au sommaire, avec sa page | **fait** | `composerDossierComptable`, `src/server/pdf/dossier-comptable-pdf.ts` |
| le tableau sous le registre des ventes | **fait** | `registre`, même fichier ; ce que dit chaque rangée : `src/lib/annulations-au-registre.ts` |
| l'aperçu avant l'arrêt le montre aussi | **fait** : c'est la même composition | `composerLeDossier`, `src/server/dossier-comptable.ts` |
| « Encaissé » baisse des annulations | **fait** | `encaisseDuDossier`, `src/lib/dossier-du-comptable.ts` |
| plus d'annulations que de règlements | **fait** : « -120,00 € », en rouge comme une sortie | `src/server/pdf/dossier-comptable-pdf.ts` |

## Ce que chaque rangée dit

- **Ce qui est annulé**, par son nom : « Acompte »,
  « Solde », ou ce que vous avez écrit ; puis son moyen, et le numéro du chèque.
- **Le dossier qui l'avait rangé** : « dossier de novembre » pour un mois plein,
  ses dates sinon.
- **Le compte** qui rend l'argent, avec votre numéro. Des espèces que la caisse
  n'avait plus : la part rendue de votre poche est dite, avec son compte.
- **Le reste dû** à la fin du dossier : remis ou payé autrement entre-temps, il
  baisse.

## Ce que la correction a supprimé

- La promesse fausse de la dernière phrase du registre : « Chaque facture se
  retrouve […] dans l'onglet Ventes de l'Excel ». L'onglet n'a que les ventes de
  la période. Elle dit maintenant « Chaque facture de la période », et ne
  s'écrit plus quand il n'y en a pas.
- Le tableau vide et son « Total 0,00 € », quand le dossier n'a aucune vente de
  la période.
- Dans le script de la planche, le dessin de C en dur et ses repères : C se
  compose désormais par le vrai code.

## Ce qui a été fait autrement, et pourquoi

- **Une annulation que le fichier FEC n'écrit pas ne se montre pas** : un
  règlement au moyen non dit, dont la ligne de banque était déjà au compte
  d'attente. Rien n'y bouge ; l'écrire ferait chercher au comptable une écriture
  qui n'existe pas.
- **Quand seule la ligne de banque était dans le dossier arrêté**, la rangée dit
  le jour du règlement (« du 20/11/2026 ») et le compte qui reprend la remise,
  comme le FEC.
- **« Acompte 30 % » s'écrit « Acompte »** : le montant est dans sa colonne, le
  taux demanderait de relire le devis pour rien.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de code du lot, planche de la comptable comprise | `git diff --name-only origin/main -- src scripts appli/scripts \| wc -l`, le lot commité | 17 |
| appels de `composerDossierComptable` | `git grep -n "composerDossierComptable(" -- src scripts appli \| grep -v "export async function" \| wc -l` | 8 |
| lecteurs de `facturesDuDossier` | `git grep -n "await facturesDuDossier(" -- src \| wc -l` | 1 |
| écrans qui montrent ce PDF | `git grep -ln "composerLeDossier(\\\|arreterLeDossier(" -- src/app \| wc -l` | 3 |
| écrans regardés | `npm run voir -- "/termines/comptable/apercu?au=2026-12-22"`, puis la page 2 du PDF une fois affichée | 1 |
| points d'entrée du rayon | `npm run niveau` | 81 |

Un seul écran change de contenu : l'aperçu, regardé au téléphone avec une
annulation posée dans la base d'essai. Les 31 autres du rayon n'ont pas été
rouverts un à un : le code qui les touche ne change aucun de leurs résultats.

Le rayon de 81 vient de `src/lib/dossier-du-comptable.ts`, qui ne reçoit qu'un
export de plus, et de `src/server/repositories/ecritures-correctives.ts`, une
lecture de plus : aucun de leurs résultats ne change.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `DonneesDossier.annulations`, obligatoire | `grep -n "corrections: annulations" src/server/dossier-comptable.ts` : le FEC, d'où l'Excel est tiré ; seul le PDF les taisait | les appels de l'inventaire : le dossier, deux suites, trois scripts de planche | `npx tsc --noEmit` ; `test-dossier-comptable-pdf.ts`, `test-photos-debout-pdf.ts` ; la planche recomposée |
| les factures annulées entrent dans `numerosPayes` | `git grep -n "numerosPayes" -- src` : le dossier que lit la comptable a le sien, et ne montre pas d'annulation | `registreDesVentes` et `reglementsDuDossier`, qui trient chacun par leurs jours : une facture sans rien dans le dossier n'y entre pas | navigateur `dossiers-comptables`, qui ouvre l'aperçu et arrête ; `test-dossiers-comptables-db.ts`, `test-dossier-simule-db.ts`, `test-dossier-sans-banque-db.ts`, `test-dossier-deux-mois-db.ts` |
| `moyenDuReglement`, sorti de `reglementEnMots` | `git grep -n "par chèque n°" -- src` : une seule écriture | `libelleDuReglement`, `libelleDeLAnnulation` : le FEC et le relevé | `test-dossier-trois-fichiers.ts`, `test-ecritures-correctives.ts`, `test-fec-au-hasard.ts` ; navigateur `pour-mon-comptable` |
| `resteALaFin`, exporté | `git grep -n "etatAu(" -- src` : le registre et lui | `annulationsAuRegistre` | `test-ecritures-correctives.ts` |
| le registre sans vente de la période | le même tableau pour un dossier qui n'a que des factures d'avant : il perd aussi son total à zéro | `composerDossierComptable` | `test-dossier-comptable-pdf.ts` |

### « Encaissé », après votre réponse

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `encaisseDuDossier` retire les annulations | `git grep -n "encaisseDuDossier(" -- src \| grep -v "export function"` : un seul lecteur, le PDF ; l'écran Mon année et l'assistant lisent leurs propres paiements, déjà sans le règlement retiré | `composerLeDossier` | `test-ecritures-correctives.ts` (égal à ce que le FEC porte au client), `test-dossiers-comptables-db.ts` (retiré : -120,00 € ; remis : 0,00 €), `test-fec-au-hasard.ts` |

Une remise de chèque reprise par une annulation n'en retire rien : le client
n'avait rien été crédité.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| Suites base du lot et ses voisines (`dossiers-comptables`, `dossier-sans-banque`, `dossier-deux-mois`, `dossier-simule`, `paiements-facture`, `pour-mon-comptable`, `acces-comptables`, `retour-comptable`) | 8 sur 8 ; 39 cas pour `test-dossiers-comptables-db.ts` |
| Suites sans base (`dossier-comptable-pdf`, `ecritures-correctives`, `dossier-trois-fichiers`, `fec-au-hasard`, `photos-debout-pdf`) | 5 sur 5 ; 31 et 24 cas pour les deux premières |
| Suites navigateur (`dossiers-comptables`, `pour-mon-comptable`, `tva-au-paiement`, `fin-d-exercice`, `acces-comptable`, `retour-comptable`, `verification-comptable`) | 7 sur 7 |
| L'essai sait échouer | le dossier privé de ses annulations : 1 rouge, « le PDF tait l'annulation que son FEC écrit » |
| « Encaissé », après la fusion de `main` | les 8 suites base et les sans base rejouées, vertes ; l'essai rougit sans la baisse : « 12000 !== 7000 ». Les suites navigateur, rejouées avec le lot suivant : `docs/lot-annulations-chez-la-comptable.md` |
| Doublons, sens des couches, code mort, pansements, flèches, nom | verts |
| `npx tsc --noEmit`, `npx eslint` sur les fichiers touchés | 0 erreur |
| La batterie entière (niveau 3) | **pas jouée** : elle attend votre accord |

## La revue indépendante

Le skill `revue-des-oublis`, un agent en lecture seule qui ne voyait pas la
conversation. Sept trouvailles, aucune sur les calculs, chacune relue.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la mémoire : `sed -n 78p appli/essais.html` | 1. la carte de la planche disait « codé » et « Rien n'est codé » | corrigé : la phrase de fin est retirée |
| `grep -n "@@" docs/lot-annulations-sur-le-pdf.md` | 2. des repères à remplir | corrigé : remplis |
| `git status --porcelain docs` | 3. les pages des trois documents pas réécrites | corrigé : `node scripts/md-en-page.mjs` sur les trois |
| `sed -n 158,176p src/lib/acomptes-facture.ts` | 4. « le nom que la facture imprimait » : faux pour « Acompte 30 % », écrit « Acompte » | corrigé : le commentaire et `ARCHITECTURE.md` §752 disent la différence |
| le même silence ailleurs : `sed -n 550,588p src/server/repositories/acces-comptables.ts` | 5. l'écran où la comptable ouvre le dossier ne dit pas les annulations | écarté du lot : un écran qui change se dessine d'abord (`CLAUDE.md` §3 bis) ; inscrit dans `TODO.md` |
| les écrans : `npm run niveau` | 6. aucun écran dit regardé | corrigé : l'aperçu ouvert et regardé, voir « Les inventaires » |
| `grep -n "apercu" scripts/test-dossiers-comptables-e2e.ts` | 7. la suite qui ouvre l'aperçu n'était pas citée | corrigé : jouée, verte, citée |
| ce qu'elle n'a pas pu vérifier | le rendu du PDF ; les suites ; une facture émise qui cesserait de l'être | lu : le rendu sur les images, avec un client au nom long et un texte sur deux lignes ; les suites sont dans « Les contrôles » ; `git grep -n 'delete(factures)' -- src` : 0, et `statut` n'a que « brouillon » et « emise », la seconde posée une fois (`src/server/repositories/factures.ts:2775`) |

La baisse d'« Encaissé » est venue après cette revue. Celle du lot suivant l'a
lue, sans rien y trouver (`docs/lot-annulations-chez-la-comptable.md`).

## La mesure

- trouvé par la revue : 7
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- L'écran de votre comptable : choisi et codé le même jour,
  `docs/lot-annulations-chez-la-comptable.md`.
- **Vous** : votre accord pour la batterie (niveau 3), puis `main`.
