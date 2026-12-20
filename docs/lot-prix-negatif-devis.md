# Un prix négatif est refusé, et ne reste pas à l'écran

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

**Le 17 décembre 2026.** Chaque affirmation porte le fichier qui la fonde ou
la commande jouée.

**État : codé, suites du lot vertes contre une base montée (base et
navigateur), §4.** Niveau 3 (l'argent, `npm run niveau`) : la batterie
entière attend son « oui ».

## La demande

> « Un prix négatif doit être refusé et pas affiché. Donc corrige ce défaut. En appliquant les règles pas de rustine, corriger à la racine et vérification obligatoire à chaque fois. »

« Ce défaut » : celui que le lot de la facture avait relevé sur le devis
(`TODO.md`, « le même défaut sur le devis, hors du lot »). Sur l'écran du
devis, « -50 » tapé dans le prix d'une ligne était refusé par le serveur,
mais la case gardait « -50 », le total le comptait, et aucune phrase ne le
disait.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` (après le commit ; avant, `git status --porcelain`) | 26 : 10 de `src/` dont un neuf, 8 suites, 6 de mémoire du dépôt (dont `docs/doublons-et-rustines.md`), ce document et sa page |
| les gestes qui écrivent un nombre de ligne depuis un écran | `git grep -n "majLigneAction(\|majLigneDeFactureAction(\|modifierLignePrixAction(" -- src \| grep -v "export async"` | 10 : le devis (2, la case et « Reprendre ce prix »), ses retouches dictées (3), la facture (2), l'écran Prix (3) |
| les appelants du dépôt des lignes du devis | `git grep -n "modifierLignePrix(\|ajouterLignePrix(" -- src \| grep -v "repositories/lignes-prix.ts"` | 13 |
| les écritures d'une case de ligne lue en base, avant | `git grep -n "prixAEcrire(chiffreLisible(" origin/main -- src` | 6 (dont `commeALEcran` sur le devis et `enCases` sur la facture) |
| les mêmes, après | `grep -rn "prixAEcrire(chiffreLisible(\|commeALEcran\|enCases(" src` | 2, toutes deux dans `src/lib/cases-de-ligne.ts` (le calcul et son commentaire) |
| les lectures d'un montant dicté | `grep -rn "montantDicte(" src \| grep -v "export function"` | 5 : quatre dans les retouches, une dans la prestation dictée (`prixLu`) |
| les rédactions du refus d'un nombre de ligne | `grep -rn "lireLeNombreTape(" src \| grep -v "export function"` | 3 : le dépôt du devis, celui de la facture, et la ligne ouverte avant d'être en base (`ligne-ouverte-devis.ts`) |
| les écritures de la ligne ouverte qui lisent ce refus | `git grep -n "refusDeLaLigneOuverte(" -- src \| grep -v "export function"` | 2 : le devis et la facture |
| les cases où un prix ou un montant se tape, dans toute l'appli (le même défaut, hors des lignes) | `git grep -n 'inputMode="decimal"\|type="number"' -- src \| wc -l`, plus `git grep -ln "ChampChiffre" -- src \| grep -v ChampChiffre.tsx` | 41 cases et 9 écrans de `ChampChiffre`, relevées une à une : 8 écrans portent le même défaut hors des lignes (`TODO.md`, « LE MÊME PRIX NÉGATIF SUR D'AUTRES ÉCRANS ») |
| les écrans atteints | `npm run niveau` | 33 adresses |
| les suites base qui emploient le code touché | `grep -lE "repositories/lignes-prix\|devis-complet/actions\|majLigneDeFacture\|retouches-devis\|prestation-structuree\|prix/actions" scripts/test-*-db.ts` | 75 |
| les suites navigateur rejouées | `npm run test:e2e -- --seulement "<les 31 motifs>"`, qui annonce les suites qu'il retient | 32 (« test-lier-en-forfait » en retient deux) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| le refus d'un nombre de ligne du devis devient `NombreDeLigneRefuseError`, avec sa phrase et ce que la ligne garde (`lignes-prix.ts`) ; il était un refus de droit (`ActionRefuseeError`), sans phrase | `git grep -n "throw new ActionRefuseeError" -- src`: 0 hors de `garde-action.ts`, le dépôt du devis était le seul à s'en servir pour une valeur | `git grep -n "modifierLignePrix(\|ajouterLignePrix(" -- src \| grep -v "repositories/lignes-prix.ts"`: 13 appelants. Seul `majLigneAction` le rend en valeur ; les autres (dictée, assistant, main d'œuvre, prix d'achat) ne reçoivent que des nombres déjà lus ou calculés, et lèvent comme avant | `npx tsx scripts/test-nombres-de-ligne-db.ts` 10 sur 10 ; les 75 suites base (§4) |
| `majLigneAction` rend `{ ok: false, raison, enBase }` au lieu de lever, et `{ ok: true }` au lieu de la ligne | `git grep -n "void persisterLigne" -- src`: les appels du devis ne lisaient rien ; la facture lisait déjà son refus (lot précédent) | `git grep -n "majLigneAction(" -- src scripts \| grep -v "export async"`: l'écran (2), les retouches (2 depuis la revue), `test-roles-dans-l-entreprise-db` et `test-nombres-de-ligne-db`. Aucun ne lisait la ligne rendue ; les retouches avalaient le refus (revue, trouvaille 4) | `test-roles-dans-l-entreprise-db` dans les 75 ; `test-dicter-dans-le-devis-e2e` dans les suites navigateur |
| l'écran du devis lit la réponse, dit le refus sous la ligne et remet la case sur la base (`DevisCompletClient.tsx`, `persisterLigne`) | « Reprendre ce prix » (`reprendreRappel`) ne lit pas la réponse non plus : son prix vient des lignes déjà acceptées (`rappelDePrix`, `page.tsx:156`), donc jamais négatif. Laissé tel quel | `grep -n "persisterLigne(" "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"`: 6 lignes, la définition et 5 cases (description, montant de main d'œuvre, quantité, unité, prix) | `test-devis-a-la-main-e2e` **rouge** puis vert ; les suites navigateur du devis (§4) |
| la phrase du refus vit dans `lireLeNombreTape` (`montant-ecrivable.ts`), sortie du dépôt des factures | `grep -rn "ne se tape pas en négatif" src`: une seule rédaction | `grep -rn "lireLeNombreTape(" src`: les deux dépôts | `test-nombres-de-ligne-db` (les phrases) ; `test-travaux-supplementaires-db` et les 13 suites de l'écran des lignes de la facture |
| l'écriture des cases d'une ligne et leur remise sur la base vivent dans `src/lib/cases-de-ligne.ts` ; `commeALEcran` (devis), `enCases` (facture) et quatre copies du prix partent | `git grep -n "prixAEcrire(chiffreLisible(" origin/main -- src`: les 6 copies de l'inventaire, toutes remplacées | `grep -rn "ligneEnCases\|prixEnCase\|casesRemisesSurLaBase" src`: les deux écrans | `npx tsx scripts/test-case-du-prix.ts` (deux cas neufs) ; les suites navigateur du devis et de la facture |
| une retouche dictée qu'aucune ligne ne peut porter (« -50 », un nombre démesuré) n'est plus proposée (`montantDicte`, par `nombreDeLigneLu`) | le même défaut, par la voix : « … € → -50 € » s'écrivait parmi les retouches à cocher (`direRetouche`), et le dépôt le refusait ensuite | `grep -rn "montantDicte(" src`: les retouches et `prixLu`, qui refusait déjà le négatif par `montantLu` | `npx tsx scripts/test-retouches-devis.ts` (un cas neuf, rouge sur l'ancien code : `/^-?\d+/` laissait passer le signe) ; `test-prestation-structuree` 30 sur 30 ; `test-ajouts-dictes-db`, `test-prix-dicte-db` dans les 75 |
| l'écran Prix remet la case sur la ligne après un refus (`PrixClient.tsx`) ; elle gardait « -50 » sous la phrase | `git grep -n "majLigneAction(\|majLigneDeFactureAction(\|modifierLignePrixAction(" -- src`: le même défaut, sur le troisième écran où un montant de ligne se tape | `persisterMontant`, seul à lire `montantEcrivable` sur cet écran | `test-case-du-prix-e2e` **rouge** sans la correction (« la case garde le montant refusé »), vert avec |
| la ligne ouverte ne naît plus d'un chiffre refusé : `refusDeLaLigneOuverte` et `CASES_DE_LA_LIGNE_OUVERTE` (`ligne-ouverte-devis.ts`), lus par les deux écrans avant la création (revue, trouvaille 3) | `git grep -n "estLigneOuverte(ligne.id) && !ligneOuverteAEcrire" -- src`: le devis et la facture portaient le même défaut, tous deux corrigés | `git grep -n "ligneOuverteAEcrire\|CASES_DE_LA_LIGNE_OUVERTE" -- src`: les deux écrans (l'écriture, `seLie` du forfait) ; `seLie` n'est pas touché | `test-ligne-ouverte-devis-e2e` et `test-ligne-ouverte-facture-e2e` **rouges** (« 1 ligne(s) vide(s) en base »), puis verts ; `npx tsx scripts/test-ligne-ouverte-devis.ts` (un cas neuf), `npx tsx scripts/test-ligne-ouverte-facture.ts` |
| une retouche dictée refusée arrête les retouches (`appliquerRetouchesAction`, revue, trouvaille 4) | `git grep -n "majLigneAction(" -- src \| grep -v "export async"`: 4 appels ; l'écran du devis lit la réponse, « Reprendre ce prix » porte un prix déjà accepté (`rappelDePrix`), les deux des retouches ne la lisaient pas | `git grep -n "appliquerRetouchesAction(" -- src scripts`: l'écran du devis, `test-roles-dans-l-entreprise-db` | `npx tsx scripts/test-nombres-de-ligne-db.ts`, un essai neuf **rouge** (« Missing expected rejection ») puis 11 sur 11 ; `test-dicter-dans-le-devis-e2e` |
| la main d'œuvre posée sur la facture passe par `ligneEnCases` (revue, trouvaille 5) | `grep -rn "chiffreLisible(.*quantite)\|prixAEcrire(chiffreLisible(" src/app src/components`: plus rien | `ajouterMainDoeuvre` (`TravauxSupplementairesClient.tsx`), seul appelant | `test-feuille-main-oeuvre-e2e`, `test-devis-tva-et-main-d-oeuvre-e2e` dans les suites navigateur |

## 1. Ce qui se passait

| Écran | Ce qu'il tapait | Ce qu'il voyait |
|---|---|---|
| le devis | « -50 » dans le prix d'une ligne | la case gardait « -50 », le total le comptait, aucune phrase. La base, elle, gardait 1 250 € |
| la dictée du devis | « baisse à -50 » rendu « -50 » par le modèle | la retouche s'affichait à cocher, puis le dépôt la refusait |
| l'écran Prix | « -50 » dans le montant | la phrase « « -50 » n'est pas un montant. », mais la case gardait « -50 » |

La racine du devis : `modifierLignePrix` refusait en levant un refus de
**droit** (`ActionRefuseeError`, « Action indisponible »), que Next remplace
par un identifiant ; l'écran envoyait la ligne par `void persisterLigne` et ne
lisait aucune réponse.

## 2. La correction, à la racine

| Point | Verdict | Fichier | Ce que la correction a supprimé |
|---|---|---|---|
| le refus d'un nombre dit pourquoi, et ce que la ligne garde | fait | `src/server/repositories/lignes-prix.ts` (`NombreDeLigneRefuseError`) | le refus de droit `ActionRefuseeError` sur une valeur, et l'import de `garde-action` |
| une seule phrase pour le devis et la facture | fait | `src/lib/montant-ecrivable.ts` (`lireLeNombreTape`) | la table des trois phrases dans `majLigneDeFacture` (`factures.ts`) |
| l'action rend le refus en valeur | fait | `src/app/chantiers/[id]/devis-complet/actions.ts` | le renvoi de la ligne entière au navigateur, que personne ne lisait |
| l'écran dit le refus sous la ligne et remet la case | fait | `DevisCompletClient.tsx` (`persisterLigne`, `refusDuChiffre`) | `commeALEcran` et trois copies du prix |
| une seule écriture des cases, et de leur remise | fait | `src/lib/cases-de-ligne.ts` | `enCases` et la remise écrite à la main sur la facture, une copie du prix |
| la dictée ne propose plus un nombre refusé | fait | `src/lib/retouches-devis.ts` (`montantDicte`) | rien : la lecture garde sa forme (« 350.50 »), la règle de la ligne s'y ajoute sans être réécrite |
| l'écran Prix ne garde plus le montant refusé | fait | `src/app/chantiers/[id]/prix/PrixClient.tsx` | le choix du 4 septembre de garder la frappe : la phrase la cite désormais |
| un chiffre refusé ne fait pas naître la ligne ouverte (revue) | fait | `src/lib/ligne-ouverte-devis.ts` (`refusDeLaLigneOuverte`, `CASES_DE_LA_LIGNE_OUVERTE`), les deux écrans | les cases de naissance écrites deux fois (« 1 » et « » sur chaque écran) ; sur le devis, la remise écrite dans `persisterLigne` devient `direLeRefusDuChiffre`, sur la facture `remettreSurLaBase`, chacune pour ses deux refus |
| une retouche dictée refusée arrête les retouches (revue) | fait | `src/app/chantiers/[id]/devis-complet/actions.ts` (`appliquerRetouchesAction`) | les deux branches « prix » et « quantité » écrites à part, fondues en une |
| la main d'œuvre posée sur la facture (revue) | fait | `TravauxSupplementairesClient.tsx` (`ajouterMainDoeuvre`) | la moitié « quantité » recopiée de `ligneEnCases` |

## 3. Fait autrement, et pourquoi

- **Ce que l'écran efface d'avance revient avec le refus.** Taper un prix
  fait tomber l'ancien prix barré (une ligne reprise) et le fournisseur écrit
  sous la ligne, avant la réponse du serveur. Remettre la seule case aurait
  laissé ces deux mentions disparues de l'écran alors que la base les garde :
  le refus les rend aussi (`enBase`).
- **Seule la case envoyée revient.** Une autre case de la même ligne peut
  être en train de s'écrire ; la remettre effacerait ce qu'il tape. La même
  règle que la facture, désormais écrite une fois.
- **Les retouches dictées n'affichent pas le refus** : un nombre refusé n'est
  plus proposé du tout. Une requête forgée qui en enverrait un ne change rien
  en base, et l'écran se recale sur les lignes que l'action rend.
- **Pas de « Reprendre ce prix » touché** : son prix vient de lignes déjà
  acceptées.
- **La ligne ouverte se juge ici tant qu'elle n'est pas en base, et au dépôt
  ensuite.** Avant sa création, aucun dépôt ne peut refuser ni dire ce qu'elle
  garde : la phrase est celle du dépôt, lue avant de la créer. Une fois en
  base, le refus et la remise passent par le dépôt, comme pour toute ligne :
  remettre ses cases de naissance effacerait ce qu'elle porte déjà.
- **Le même prix négatif hors des lignes n'est pas dans ce lot.** Le relevé de
  toutes les cases de prix (inventaire) en trouve huit écrans, dont un achat de
  TVA qui s'enregistre à -50 € et deux cases qui effacent un montant déjà posé.
  Chacun demande sa phrase (« retirez plutôt la ligne avec sa croix » ne
  convient pas à un tarif ni à un achat) et ses suites : une tâche, un lot
  (`CLAUDE.md` §6). Inscrit dans `TODO.md`, avec chaque ligne relue.

## 4. Les chiffres

| Contrôle | Résultat |
|---|---|
| le rouge d'abord, au navigateur, sur le devis | `test-devis-a-la-main-e2e` : « Aucune phrase ne dit que le prix négatif est refusé. » |
| le rouge d'abord, au navigateur, sur l'écran Prix (correction retirée le temps d'une mesure) | `test-case-du-prix-e2e` : « la case garde le montant refusé » |
| le rouge d'abord, au navigateur, sur la ligne ouverte (revue, trouvaille 3) | `test-ligne-ouverte-devis-e2e` : « Un prix refusé a fait naître 1 ligne(s) vide(s) en base » ; `test-ligne-ouverte-facture-e2e` : « un prix refusé a fait naître 1 ligne(s) vide(s) en base » |
| le rouge d'abord, en base, sur les retouches (revue, trouvaille 4) | `test-nombres-de-ligne-db` : « Missing expected rejection » |
| suites pures | `test-ligne-ouverte-devis`, `test-ligne-ouverte-facture`, `test-case-du-prix`, `test-retouches-devis`, `test-chiffre-saisi`, `test-montant-ecrivable`, `test-preparation-devis`, `test-prestation-structuree`, `test-correspondance-prestation`, `test-mesures-prestation`, `test-son-cas-reel`, `test-forme-dictee`, `test-invites-unites`, `test-rediger-un-libelle`, `test-retouches-donnees-hors-consigne` : toutes vertes |
| gardes | `test-pas-de-doublon`, `test-couches`, `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-aucun-tiret`, `test-aucune-fleche`, `test-chiffre-dans-la-case`, `test-ecritures-declarees`, `test-nom-cause` : verts |
| suites base | 75/75 vertes après les corrections de la revue, contre PostgreSQL et Redis montés (`source scripts/monter-base-locale.sh`), dont `test-nombres-de-ligne-db` 11/11 |
| suites navigateur | 32/32 vertes après les corrections de la revue, sortie 0 (`npm run test:e2e -- --seulement` sur les 31 motifs des écrans touchés : devis, Prix, facture) |
| écrans regardés (« -50 » tapé, puis la case quittée, sur le serveur bâti) | devis : la case reprend 450, la phrase sous la ligne, montant 450,00 € ; ligne ouverte d'un devis vide : la case revient vide, la phrase sous la ligne, **0 ligne en base** ; facture : la case reprend 400, la phrase sous la liste des lignes (sa place du lot d'avant), total HT 960,00 € sans le -50 ; Prix : la case reprend 450,00, « « -50 » n'est pas un montant. » sous la ligne |
| `npx tsc --noEmit` | 0 |
| batterie entière | attend son « oui » |

## La revue indépendante

Le skill `revue-des-oublis`, un agent qui ne voyait ni la conversation ni les
conclusions : sa demande mot pour mot, le diff, les inventaires. Treize
trouvailles ; chacune relue dans le code avant d'être corrigée ou écartée.

| Ce qu'elle a cherché, et comment | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu |
|---|---|---|
| le même défaut ailleurs : `git grep -n 'inputMode="decimal"' -- src`, puis lecture des cases de prix | 1. Mes tarifs : « -50 » reste dans la case et la ligne repliée, la base refuse sans phrase | **vrai, inscrit au lot suivant** : `src/app/reglages/ReglagesClient.tsx:59` (`await modifierTarifAction(…)` sans lire la réponse), `src/server/repositories/tarifs.ts:15-18` (`chiffreCanonique` garde le signe), `drizzle/0001_securite_integrite.sql:10`. Hors des lignes, sa phrase est à écrire : `TODO.md` |
| la même lecture : `sed -n 93,116p src/app/reglages/prix/GrillesPrixClient.tsx` | 2. grille de prix : « -50 » efface le prix posé, à l'écran et en base | **vrai, inscrit au lot suivant** : `src/server/repositories/grille-prix.ts:100-104` (« ce qui ne se lit pas, zéro compris, efface la case »), `src/lib/import-tarifs.ts:88` (`lessThanOrEqualTo(0)` rend `null`). `TODO.md` |
| un chemin corrigé que rien ne joue : `src/lib/ligne-ouverte-devis.ts:101-102`, `DevisCompletClient.tsx:979` (avant la correction) | 3. « -50 » tapé en premier sur la ligne ouverte fait naître une ligne vide en base | **vrai, corrigé** : rouge au navigateur sur le devis ET la facture (`test-ligne-ouverte-devis-e2e`, `test-ligne-ouverte-facture-e2e` : « 1 ligne(s) vide(s) en base »). `src/lib/ligne-ouverte-devis.ts` (`refusDeLaLigneOuverte`) ; `DevisCompletClient.tsx:981-987`, `TravauxSupplementairesClient.tsx:536-543` |
| les appelants de l'action changée : `sed -n 600,612p "src/app/chantiers/[id]/devis-complet/actions.ts"` | 4. `appliquerRetouchesAction` avale le refus rendu en valeur | **vrai, corrigé** : rouge d'abord (`test-nombres-de-ligne-db`, « Missing expected rejection »), puis vert. `actions.ts:602-611` lève `NombreDeLigneRefuseError`, comme l'ajout |
| une copie restée : `grep -rn "chiffreLisible(.*quantite)" src/app src/components` | 5. la main d'œuvre posée sur la facture recopie `ligneEnCases` | **vrai, corrigé** : `TravauxSupplementairesClient.tsx:593-602` passe par `ligneEnCases` ; la commande ne rend plus rien |
| ce que la demande voulait : `sed -n 174,185p "src/app/chantiers/[id]/prix/PrixClient.tsx"` | 6. l'écran Prix remet la case pour tout refus, troisième décimale comprise, au-delà de la demande | **écarté** : le choix du 4 septembre était celui d'une session, sans un mot de lui (`git log -S"On garde ce qu'il a tapé"` ne rend qu'une fusion) ; chaque phrase de `montantEcrivable` cite ce qu'il a tapé (`src/lib/montant-ecrivable.ts:91-94`) ; le devis et la facture remettent la case pour tout refus. Écrit dans `TODO.md` pour qu'il le sache |
| « pas affiché » pendant la frappe : `DevisCompletClient.tsx:2082`, `src/lib/montant-de-ligne.ts:37` | 7. tant que la case n'est pas quittée, la colonne affiche « -50,00 € » | **écarté** : la colonne suit la case qu'il est en train de taper, comme pour tout chiffre ; le refus tombe en quittant la case, et rien ne reste (`test-devis-a-la-main-e2e`). Refuser à chaque frappe dirait la phrase au premier « - ». `montantDeLaLigne` sert 12 fichiers (`git grep -ln "montantDeLaLigne(" -- src`) : la toucher pour cela serait hors de la demande |
| les commandes des inventaires rejouées : `git diff --name-only origin/main...HEAD \| wc -l` | 8. le nombre de fichiers du lot ne se retrouve pas (rien n'était commité) | **vrai, corrigé** : la ligne dit la commande d'avant le commit (`git status --porcelain`) et le compte relu, 26 avec la page du document |
| `grep -n "persisterLigne(" ".../DevisCompletClient.tsx" \| wc -l` | 9. la commande rend 6, le document disait 5 | **vrai, corrigé** : « 6 lignes, la définition et 5 cases » ; la définition est `DevisCompletClient.tsx:972` |
| `npm run niveau` ; `grep -n "npm run voir" docs/lot-prix-negatif-devis.md` | 10. aucun écran n'est noté regardé | **vrai, corrigé** : §4, `npm run voir` sur les écrans touchés |
| `grep -n "le même refus muet" PROJECT_STATE.md` | 11. `PROJECT_STATE.md` disait encore le défaut ouvert | **vrai, corrigé** : `PROJECT_STATE.md:9` |
| `git grep -n "commeALEcran" -- '*.md'` ; `sed -n 42272,42280p ARCHITECTURE.md` | 12. deux renvois vers ce que le lot a retiré ou déplacé | **vrai, corrigé** : `ARCHITECTURE.md` (le paragraphe de `commeALEcran` renvoie à `ligneEnCases`, §726 dit où vit la phrase) |
| `sed -n 1399,1403p src/server/repositories/factures.ts` | 13. `docs/doublons-et-rustines.md:124` décrivait encore un négatif qui passe sur la facture | **vrai, corrigé** : `docs/doublons-et-rustines.md:124`, la ligne barrée, corrigée le 17 décembre |
| ce qu'elle n'a pas pu vérifier | les suites navigateur jouées ; le total pendant la frappe ; une course entre la description et un prix refusé ; le prix d'un passage de contrat, l'avoir, le paiement, le prix d'achat d'un fournisseur | **lu ou joué par la session** : les 32 suites navigateur, dont `test-prix-e2e`, `test-montant-ecrivable` et `test-chiffre-saisi` (§4). Le total se calcule comme la colonne, `montantDeLaLigne` sur l'état de l'écran (`DevisCompletClient.tsx:835`, `:2581`) : il compte « -50 » pendant la frappe, et plus rien après le refus (`test-devis-a-la-main-e2e`). La course, lue et pas jouée : chaque sortie de case envoie la ligne ENTIÈRE, bâtie sur l'état du moment (`DevisCompletClient.tsx:1005-1007`, `{ ...l, ...frais }`). Une description quittée avant la réponse au prix refusé repart avec « -50 », toute la ligne est refusée, et la description reste à l'écran sans être en base jusqu'à l'écriture suivante de la ligne. Ouvert dans `TODO.md` : la racine est d'envoyer la seule case quittée. Contrat, avoir, paiement, fournisseur : relevés un à un par la commande de l'inventaire, `TODO.md` (`ContratClient.tsx:290`, `src/app/reglages/fournisseurs/actions.ts:188`) |

## La mesure

| | |
|---|---|
| trouvé par la revue : 11 | 13 trouvailles : 11 vraies, dont 3 dans le code corrigées rouge d'abord (la ligne ouverte, les retouches, la copie de `ligneEnCases`), 6 dans la mémoire et les inventaires, 2 inscrites au lot suivant (Mes tarifs, la grille de prix) ; 2 écartées avec leur raison (la case de l'écran Prix pour tout refus, la colonne pendant la frappe) |
| trouvé par le patron après livraison : 0 | à remplir par la session qui corrigera un oubli qu'il signale sur ce lot |

## 5. Ce qui reste ouvert

| | Qui tranche |
|---|---|
| la phrase de l'écran Prix pour un négatif reste « « -50 » n'est pas un montant. » (`montantEcrivable`, la lecture des montants de l'assistant), quand le devis et la facture disent « ne se tape pas en négatif » | une session : unir la lecture de l'écran Prix à celle de la ligne changerait aussi le refus de la troisième décimale, qu'il n'a pas demandé |
| le même prix négatif hors des lignes : huit écrans, dont un achat de TVA à -50 € qui s'enregistre (`TODO.md`) | **lui** : un lot à part, que je propose de faire ensuite |
| une description quittée avant la réponse à un prix refusé (`TODO.md`, lu, pas joué) | une session : n'envoyer que la case quittée |
| la batterie entière | **lui** : son « oui » |
