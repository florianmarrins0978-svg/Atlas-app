# Les petits défauts relevés, et le crayon sur « Remplir la facture »

Le 19 décembre 2026. `ARCHITECTURE.md` §731. Lot parti de `a0adb30ee`, sur la
branche `claude/upbeat-allen-64a5tk`, qui porte aussi le lot du prix négatif
(`docs/lot-prix-negatif-autres-ecrans.md`) : une seule batterie pour les deux,
à sa demande.

## Ce qui a été fait, point par point

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le crayon sur « Remplir la facture » | fait : la pastille porte le crayon, comme « Modifier la facture » | `src/app/chantiers/[id]/facture/FactureClient.tsx:1062` ; `test-petits-defauts-e2e`, cas 1 (le premier trait du crayon, lu dans le SVG) |
| 1. le contrat dit « 1 factures » | corrigé : « 1 facture » ; les phrases de facturation vivent dans `facturesDuContrat`, et l'accord d'un compte du contrat dans `compteDuContrat`, que le papier du contrat emploie aussi (il imprimait « 1 mensualités », trouvaille 3 de la revue) | `src/lib/contrats-entretien.ts:165`, `:176` ; `ContratClient.tsx:683`, `:690` ; `src/server/pdf/contrat-pdf.ts:74-75` ; `test-contrats-entretien`, `test-contrat-signe-pdf` cas C, `test-petits-defauts-e2e` cas 3 |
| 2. l'écran Prix refuse « -50 » par « n'est pas un montant » | corrigé : « Un montant ne se tape pas en négatif : retirez plutôt la ligne avec sa croix. », la phrase du devis et de la facture | `src/lib/montant-ecrivable.ts:69` (`montantEcrivable(saisi, ou)` lit par `lireLeNombreTape`, et compte les décimales tapées, `src/lib/chiffre-saisi.ts:48`) ; `test-case-du-prix`, `test-montant-ecrivable`, `test-case-du-prix-e2e`, `test-prix-negatif-partout-e2e` |
| 3. la base n'interdit pas un total d'achat négatif | corrigé : un déclencheur refuse l'écriture d'un total négatif (23514) ; un ancien achat négatif se complète et se retire encore | `drizzle/0237_total_d_un_achat_jamais_negatif.sql` ; `test-petits-defauts-db` (la 0237 jouée sur une table habitée, puis rejouée) |
| 4. un taux de ticket « 1000 » fait tomber l'enregistrement | corrigé : « « 1000 » est trop grand. », le bouton s'éteint, la case reprend son taux ; l'action refuse aussi | `src/lib/achat-tva.ts:94` (`tauxSaisi`), `src/lib/reduction-devis.ts:101` (`TAUX_TVA_MAXIMAL`) ; `src/app/termines/tva/actions.ts:70` ; `test-achat-tva`, `test-petits-defauts-db`, `test-petits-defauts-e2e` cas 4 |
| 5. « -5 » devient 5 dans la feuille de main d'œuvre | corrigé : pendant la frappe, « Écrivez une quantité au-dessus de zéro. » et le bouton éteint ; la case quittée reprend sa valeur et dit « Une quantité ne se tape pas en négatif. » (`useCaseQuiRefuse`, comme le jour par homme) ; « 1/2 » ne vaut plus 12. La carte de la dictée, qui partage la case (`SaQuantite`), fait de même, et son « Continuer » s'éteint au geste qui quitte la case sur un refus. Ce qu'une quantité peut valoir s'écrit une fois (`quantiteAdmise`), pour la case, le calcul et le serveur | `src/lib/feuille-main-oeuvre.ts:374` (`quantiteAdmise`), `lireLaQuantiteTapee`, `quantiteDuPartenaire:266` ; `src/server/chiffrage/main-oeuvre-choisie.ts:61` ; `FeuilleMainDoeuvre.tsx`, `MainOeuvreDeLaDictee.tsx`, `DevisDepuisDictee.tsx:633`, `PartenairesDeLaMainOeuvre.tsx` ; `test-feuille-main-oeuvre`, `test-main-oeuvre-partenaire-db`, `test-feuille-main-oeuvre-e2e`, `test-mo-dictee-partenaire-e2e` |
| 6. la description quittée juste après un prix refusé renvoie ce prix | corrigé : la sortie d'une case n'envoie qu'elle-même | `DevisCompletClient.tsx`, `persisterLigne` (l'envoi, et `reprendreRappel`) ; `test-petits-defauts-e2e` cas 6 (réseau ralenti d'une seconde et demie) |
| 7. la ligne vide déjà en base ne dit rien de « abc » | corrigé, sur le devis ET sur la facture : les deux questions de la ligne ouverte ne valent que tant qu'elle n'est pas née | `DevisCompletClient.tsx:968`, `TravauxSupplementairesClient.tsx:572` ; `test-petits-defauts-e2e` cas 2 et 7 |
| trouvé en lisant : « abc » ou « 12/03 » dans le prix d'une ligne enregistrée du devis s'écrivait 0 € sans un mot | corrigé : `normaliser` rend le texte tapé, le dépôt le lit et refuse en le disant | `src/app/chantiers/[id]/devis-complet/ChampsDuDevis.tsx:37` ; `test-petits-defauts-e2e` cas 5, `test-chiffre-saisi` |
| trouvé en lisant : sur la ligne ouverte déjà née, effacer la description ne s'écrivait plus (le PDF gardait l'ancienne) | corrigé, devis et facture, par la même garde que le point 7 | `test-petits-defauts-e2e` cas 2 et 7 (la description effacée relue en base) |
| trouvé après la revue, en complétant ce document : l'écran d'import d'un tableau disait aussi « Et 1 autres clients, 1 pièces. » (au-delà des trente clients montrés) et « Ces 1 pièces sont déjà dans Cause » (une ligne rangée deux fois) | corrigé, comme « 1 ligne lue » sur le même écran | `src/app/clients/importer/ImporterTableau.tsx:177`, `:200`, `:371` ; `test-importer-pieces-e2e`, deux cas neufs, vus rouges sur le serveur bâti avant (« Ces 1 pièces sont déjà dans Cause », « autres clients ») |

### Ce que la correction a supprimé

- L'envoi de la ligne ENTIÈRE à chaque sortie de case du devis
  (`libelle`, `quantite`, `prixUnitaire`, `unite` partaient toujours) ; et dans
  « Reprendre » un prix rappelé, la description et la quantité renvoyées avec
  lui.
- La lecture du chiffre dans `normaliser` (`String(nombreSaisi(valeur))`), et
  l'import de `nombreSaisi` de `ChampsDuDevis.tsx`.
- La garde `if (estLigneOuverte(ligne.id) && !ligneOuverteAEcrire(ligne)) return;`,
  valable même une fois la ligne née, sur le devis et sur la facture : elle est
  rentrée sous la condition « pas encore née ».
- La lecture du taux d'un ticket par `montantSaisi`, et sa borne, celle d'un
  montant (cinq appels de `FeuilleAchat.tsx`, un de l'action).
- La lecture stricte du texte de `montantEcrivable` (`chiffreCanonique` puis
  sa propre phrase « n'est pas un montant » pour un négatif).
- `const nombres` et les deux phrases écrites en ligne de `ContratClient.tsx`.
- La lecture à soi de `quantiteTapee` (garder les chiffres, coller le reste),
  et le `99999` écrit en dur au serveur (`main-oeuvre-choisie.ts`).
- Après la revue : les trois rédactions de ce qu'une quantité peut valoir
  (`Math.round(tapee * 100) / 100` et ses deux bornes dans
  `quantiteDuPartenaire`, `quantite > 0 && quantite <= QUANTITE_MAXIMALE` dans
  `ligneDuChoix`, le `toDecimalPlaces(2)` et son `> 0` dans
  `lireLaQuantiteTapee`), remplacées par `quantiteAdmise` ; la lecture d'un
  `number` de `montantEcrivable` et sa fonction `verifierNombre`, que plus
  aucun appelant n'empruntait, avec leurs cas de suite (`montantEcrivable(-50)`,
  l'objet, le tableau et le booléen) ; la fonction privée `factures(n)` du
  contrat, devenue `compteDuContrat` ; « mensualités » écrit en dur deux fois
  dans `contrat-pdf.ts` ; le `100` écrit en dur de `lire-ticket.ts`.

### Fait autrement que demandé, ou refusé

- **Le point 3 par un déclencheur, pas un CHECK.** Un CHECK, même
  `NOT VALID`, se revérifie à chaque `UPDATE` de la ligne : compléter les
  preuves d'un ancien repas négatif aurait échoué. Le déclencheur ne regarde
  que `total_ttc` à l'écriture. Les anciens achats négatifs restent : rien ne
  s'efface sans lui (`TODO.md`, sa décision ouverte).
- **Le point 2 change aussi ce que l'écran Prix accepte** : il lit désormais ce
  que la lecture commune lit partout ailleurs (« 1.234,56 », « +50 »,
  « 50 HT »). La troisième décimale garde son refus et sa phrase, comptée
  sur ce qui a été tapé : « 1.200 » reste refusé (trouvaille 2). Le chemin de
  l'assistant, qui passe un texte et non un nombre, dit « Un montant ne se tape
  pas en négatif. », sans croix (trouvaille 1).
- **La case des heures reprend sa valeur, en plus de ne plus lire 5.** Vue sur
  la photo de la feuille : « -5 » restait dans la case une fois quittée, sous
  la phrase. Sa règle « refusé et pas affiché » vaut pour toute case que rien
  en base ne tient (`HANDOVER.md`) : la case passe par `useCaseQuiRefuse`,
  dans la feuille comme dans la carte de la dictée, qui la partage. Pendant la
  frappe, le total de la carte reste celui de la dernière quantité lisible ;
  quittée sur un refus, la case reprend ce qu'elle portait quand le doigt s'y
  est posé, et le total la suit. Son bouton est sur l'écran qui la monte
  (`DevisDepuisDictee.tsx`) : l'écran passe son `useJusquAuGesteSuivant` à la
  case (`apresLeRefus`), et « Continuer » s'éteint au geste qui la quitte
  (trouvaille 4).
- **Refusé, hors périmètre** : relire un à un les pluriels écrits en ligne
  dans `src` (`git grep -nE '\$\{[^}]+\} [a-zà-ü]+s\b' -- src | wc -l` :
  174 lignes, la plupart accordées par une condition voisine). La revue en a
  trouvé deux qui écrivaient « 1 … s » dans un cas réel, corrigés : le papier
  du contrat et l'import d'un tableau d'une ligne. Cette recherche ne voyait
  pas les pluriels écrits en JSX ; celle-ci les voit, sur un compte de liste
  (`git grep -nE '[^$]\{[^{}]*\.length[^{}]*\} [a-zà-ü]+s\b' -- 'src/*.tsx'` :
  12 avant la correction, 11 après). Le même écran d'import en portait encore
  deux, corrigés (le tableau des points). Trois autres écrans écrivent encore
  « 1 …s » dans un cas réel, **laissés à sa décision**, hors de sa liste :
  `src/app/paysage/arrosage/DepuisUnDevis.tsx:175` (un devis d'une ligne :
  « 1 lignes lues, 1 reconnues »), `src/app/termines/comptable/apercu/ApercuDuDossier.tsx:180`
  (un fichier des écritures d'une ligne : « 1 lignes »),
  `src/app/paysage/arrosage/NourriceEclatee.tsx:90` (« pour 1 voies » ; qu'une
  seule voie y arrive : pas vérifié). Les trois `src/app/design/` sont des
  maquettes. Le reste des 174 : pas vérifié.
- **Écarté, à sa décision** : « du 1 au 5 mars » dans les absences
  (`libelleAbsence`, `TODO.md`, « Petit défaut vu en codant la C »). Il ne
  figurait pas dans la liste qui lui a été donnée, et sa racine est ailleurs :
  la date s'y écrit par `toLocaleDateString`, quand `src/lib/jour.ts` porte la
  table des mois et le « 1er ». Proposé dans la réponse.
- **Gardé, avec sa raison** : « 40 m » se lit 40 dans la case d'une quantité
  (trouvaille 8). Le cas est dans la suite depuis le 1er novembre 2026
  (`1aaab43b8`, « une quantité se tape avec une virgule ») : l'unité tapée
  derrière une quantité se retire, et « 1/2 » ou « -5 » ne s'en servent pas
  pour passer (le retrait ne touche que la fin, après le dernier chiffre).

### Ce qui reste ouvert, et qui le tranche

- Les achats négatifs déjà enregistrés : lui, depuis l'écran (`TODO.md`).
- Pendant la bascule, le code de `main` d'avant ce lot verrait un total négatif
  refusé par la base en erreur, au lieu de l'enregistrer : son espace applique
  la migration au même allumage que le code, la fenêtre est celle d'un
  redémarrage.

## La demande

> Mets le crayon aussi pour remplir la facture. Et fais-moi les petits défauts relevés. Tu me les fais maintenant. Tu me corriges tout ça. Pas de rustine, pas de doublon. Tu vérifies bien tout. C'est rien cassé ailleurs. Et une fois que tout ça, ça sera fait, on jouera une seule batterie pour l'ensemble.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `{ git diff --name-only a0adb30ee; git ls-files --others --exclude-standard; } \| sort -u \| wc -l` | 51, ce document et sa page compris |
| écrans atteints (toute la branche) | `npm run niveau` | 87 adresses |
| appels des lectures et règles touchées dans `src` | `git grep -nE "\b(lireLeNombreDeLigne\|lireLeNombreTape\|lireUnMontantAuCentime\|montantEcrivable\|decimalesTapees\|tauxTvaValide\|montantSaisi\|tauxSaisi\|quantiteTapee\|lireLaQuantiteTapee\|quantiteAdmise\|quantiteDuPartenaire\|refusDeLaLigneOuverte\|ligneOuverteAEcrire\|compteDuContrat\|useCaseQuiRefuse)\(" -- src \| grep -v "export function" \| wc -l` | 76, plus 2 de `facturesDuContrat.` |
| écritures de `achats_tva` | `git grep -nE "insert\(achatsTva\)\|update\(achatsTva\)" -- src` | 3 : la création, le retrait (`deleted_at`), la complétion d'un repas |
| écritures d'une ligne du devis depuis l'écran | `git grep -n "majLigneAction(" -- "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` | 2 : `persisterLigne` et `reprendreRappel` |
| appelants de `persisterLigne` sur le devis | `grep -c "persisterLigne(" "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` | 6 lignes, dont la définition : 5 appelants, chacun avec sa case (`frais`), aucun n'envoyait la ligne sans dire quelle case |
| suites base et unitaires qui importent un module touché | `grep -lE "lib/(montant-ecrivable\|reduction-devis\|achat-tva\|feuille-main-oeuvre\|contrats-entretien)\|termines/tva/actions\|devis-complet/(ChampsDuDevis\|actions)\|travaux-supplementaires\|repositories/(achats-tva\|lignes-prix\|factures\|contrats-entretien)\|chiffrage/main-oeuvre-choisie" scripts/*.ts \| grep -v -- "-e2e\." \| wc -l` (les modules du lot, et les dépôts qui lisent par eux ; `grep` et non `git grep`, qui ne voit pas la suite neuve du lot), puis, après la revue, `grep -lE "montant-ecrivable\|chiffre-saisi\|contrats-entretien\|feuille-main-oeuvre\|lire-ticket\|main-oeuvre-choisie\|contrat-pdf\|lignes-prix\|achat-tva\|informations/actions\|reduction-devis\|ajouter_ligne_prix" scripts/*.ts \| grep -v -- "-e2e" \| wc -l` | 138, puis 123 ; ensemble 152, dont 5 aides : 147 suites, toutes jouées, plus `test-ligne-ouverte-devis` et `test-ligne-ouverte-facture` (elles y passent par `ligne-ouverte-devis.ts`) : 149 |
| suites navigateur qui ouvrent un écran touché | `grep -lE 'devis-complet\|travaux-supplementaires\|/contrat\|termines/tva\|/prix\b\|/prix\?\|/prix`\|mo-quantite\|mo-partenaires\|Remplir la facture\|ajouter-travaux-supplementaires' scripts/*-e2e.ts \| wc -l` | 132 ; 45 rejouées à part (la liste ci-dessous), toutes dans la batterie |
| pluriels écrits en JSX sur un compte de liste | `git grep -nE '[^$]\{[^{}]*\.length[^{}]*\} [a-zà-ü]+s\b' -- 'src/*.tsx' \| wc -l` | 11 après la correction (12 avant) : 3 écrans réels laissés à sa décision, 3 maquettes, 5 qui n'écrivent jamais « 1 …s » : un accord déjà écrit (`ImportTarifs.tsx:198`), un mot qui n'est pas un pluriel (« devis », « sous », un style), deux adresses au moins par construction (`ImporterTableau.tsx:599`) |
| colonnes de taux en `numeric(5, 2)` | `git grep -nE "taux_tva.*numeric\(5, ?2\)" -- drizzle` | 8 ; les taux de ligne passent par `tauxTvaValide`, borné par la même constante |

Les 45 suites navigateur rejouées à part : le devis (`devis-a-la-main`,
`devis-complet`, `ligne-ouverte-devis`, `devis-ouvert-suit-la-base`,
`prix-du-devis-survit`, `ligne-perdue-par-chaque-porte`,
`saisie-ne-retire-pas-la-ligne`, `detail-sous-la-ligne`, `devis-qui-tarde`,
`lecons-prix`, `reduction-devis`, `devis-tva-et-main-d-oeuvre`,
`glisser-une-ligne`, `devis-facture-a-l-encre`, `montants-tapes`,
`calcul-prix`, `lier-en-forfait`, `devis-refus-a-chiffrer`,
`geste-muet-page-vieillie`, `dicter-dans-le-devis`, `tva-multiple`) ; la
facture (`ligne-ouverte-facture`, `corriger-la-facture`,
`ajouts-de-la-facture`, `facture-sans-devis`, `lier-en-forfait-facture`,
`glisser-ligne-facture`, `case-du-prix-pleine`, `facture-retour-apres-pdf`) ;
le contrat (`contrat-quitte`) ; le ticket (`coins-du-ticket`,
`tva-calculette`, `autoliquidation`, `tva-non-recuperable`,
`achat-hors-periode`, `tva-seule-garde-ses-lignes`, `tva-au-paiement`) ;
l'écran Prix (`prix`, `case-du-prix`) ; la main d'œuvre
(`feuille-main-oeuvre`, `mo-dictee-partenaire`, `main-oeuvre-sur-une-ligne`,
`main-oeuvre-barre`) ; le lot (`petits-defauts`, `prix-negatif-partout`).
Toutes avec le suffixe `-e2e`.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le crayon sur « Remplir la facture » (`FactureClient.tsx:1062`) | `git grep -n 'icone="plus"' -- src/app/chantiers` : 2, les « + » des travaux supplémentaires, qui ajoutent bien une ligne | `grep -l "Remplir la facture" scripts/*-e2e.ts` : 5 suites | `test-petits-defauts-e2e`, `test-ligne-ouverte-facture-e2e`, `test-ajouts-de-la-facture-e2e`, `test-facture-sans-devis-e2e`, `test-facture-retour-apres-pdf-e2e` |
| `facturesDuContrat`, et `compteDuContrat` pour l'écran et le papier (`contrats-entretien.ts:165`) | `git grep -nE '\$\{[^}]+\} factures' -- src` : 2 autres, `AlerteAncienIban.tsx:95` et `virement-en-mots.ts:69`, tous deux pour plusieurs factures seulement (le cas « plusieurs ») | `git grep -n "compteDuContrat(" -- src \| grep -v "export function" \| wc -l` : 6, les quatre phrases de l'écran et les deux du papier | `test-contrats-entretien`, `test-contrats-entretien-db`, `test-contrat-signe-pdf`, `test-papier-franchise`, `test-contrat-quitte-e2e`, `test-petits-defauts-e2e` |
| `montantEcrivable(saisi, ou)` lit par `lireLeNombreTape` et compte les décimales tapées (`montant-ecrivable.ts:69`) ; sa lecture d'un `number` retirée | `git grep -n "n'est pas un montant" -- src` : la phrase ne vit plus que dans des commentaires, dont celui de `PrixClient.tsx:185`, remis à jour | `git grep -n "montantEcrivable(" -- src \| grep -v "export function"` : 3, l'écran Prix (2, « sur une ligne ») et l'assistant (`informations/actions.ts:537`, « dans une case »), tous des textes | `test-case-du-prix`, `test-montant-ecrivable`, `test-remediation`, `test-ia-05-catalogue`, `test-ia-06-chiffrage`, `test-case-du-prix-e2e`, `test-prix-e2e`, `test-calcul-prix-e2e`, `test-prix-negatif-partout-e2e` |
| `chiffreCanonique` bâtie sur `nombreEcrit`, que `decimalesTapees` lit aussi (`chiffre-saisi.ts:48`) | une seule normalisation, partagée : aucune seconde lecture ; `git grep -nE "decimalPlaces\(\)" -- src` : 1, `main-oeuvre-dictee.ts:247`, sur un nombre déjà lu, pas un texte tapé | `git grep -n "chiffreCanonique(" -- src \| grep -v "export function" \| wc -l` : 11, sortie inchangée | `test-chiffre-saisi`, `test-montants-tapes-e2e`, et les 149 suites base de l'inventaire |
| le taux d'un ticket par `tauxSaisi`, borné à `TAUX_TVA_MAXIMAL` (`achat-tva.ts:94`, `reduction-devis.ts:101`) | `git grep -n "montantSaisi(" -- src \| grep -v "export function"` : 10, tous des montants (total, TVA) ; `git grep -nE "taux_tva.*numeric\(5, ?2\)" -- drizzle` : 8 colonnes, les taux de ligne bornés par `tauxTvaValide`, qui prend la même constante | `git grep -n "tauxSaisi(" -- src \| grep -v "export function"` : 6, la feuille d'achat (5) et l'action (1) | `test-achat-tva`, `test-achats-tva-repo`, `test-petits-defauts-db`, `test-reduction-devis`, `test-coins-du-ticket-e2e`, `test-tva-calculette-e2e`, `test-autoliquidation-e2e`, `test-tva-non-recuperable-e2e`, `test-achat-hors-periode-e2e` |
| `quantiteTapee` et `lireLaQuantiteTapee` par la lecture commune, bornées ; la case des heures sur `useCaseQuiRefuse` (`SaQuantite`) ; `quantiteAdmise` pour la case, le calcul et le serveur ; « Continuer » de la dictée éteint après un refus (`apresLeRefus`) | `git grep -nE 'replace\(/\[\^(0-9\|\\d)' -- src` : 11 ; restent des lecteurs à soi, hors de ce lot : `devis-du-plan.ts:55` (arrosage, cas 5 de `docs/doublons-et-rustines.md`), `vehicules.ts:180`, `document-vehicule-lu.ts:51` et `MonAnnee.tsx:632` (sa décision : « bénéfice faut pas y toucher ») ; les autres sont des téléphones ou des lectures du modèle | `git grep -n "quantiteTapee(\|lireLaQuantiteTapee\|quantiteAdmise\|SaQuantite\|QUANTITE_MAXIMALE" -- src` : la feuille, la carte de la dictée, et `ligneDuChoix` au serveur ; `git grep -n "useCaseQuiRefuse(" -- src \| grep -v "export function" \| wc -l` : 11 cases, dont une seule passe `apresLeRefus` | `test-feuille-main-oeuvre`, `test-main-oeuvre-partenaire-db`, `test-feuille-main-oeuvre-e2e`, `test-mo-dictee-partenaire-e2e`, `test-main-oeuvre-sur-une-ligne-e2e`, `test-main-oeuvre-barre-e2e`, `test-devis-depuis-dictee-e2e`, `test-questions-chiffrage-e2e`, `test-prix-negatif-partout-e2e` |
| une case du devis n'envoie qu'elle-même, telle que tapée (`persisterLigne`, `normaliser`) | `git grep -n "nombreSaisi(" -- src/app src/components` : 6, tous des calculs d'affichage (totaux, comparaison au prix d'achat), aucun n'écrit ; la facture envoyait déjà la seule case (`majLigneDeFactureAction(factureId, id, frais)`) | `grep -n "persisterLigne(" "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` : 5 appelants, chacun avec sa case | `test-chiffre-saisi` (adapté à la règle, vu rouge sur l'ancien `normaliser`), `test-devis-repo`, `test-nombres-de-ligne-db`, et les 21 suites navigateur du devis de la liste |
| les questions de la ligne ouverte ne valent que tant qu'elle n'est pas née (`DevisCompletClient.tsx:968`, `TravauxSupplementairesClient.tsx:572`) | `git grep -n "ligneOuverteAEcrire(\|refusDeLaLigneOuverte(" -- src/app` : les deux écrans, tous deux corrigés | `git grep -ln "ligne-ouverte-devis" -- src` : le devis, la facture et leur règle | `test-ligne-ouverte-devis`, `test-ligne-ouverte-facture`, `test-ligne-ouverte-devis-e2e`, `test-ligne-ouverte-facture-e2e`, `test-ligne-perdue-par-chaque-porte-e2e`, `test-petits-defauts-e2e` |
| la migration 0237 : un déclencheur sur `total_ttc` | `git grep -nE "total_ttc" -- drizzle/0036_achats_tva.sql` : la colonne sans contrainte, quand `tva_ticket` et `tva_deductible` en ont une | `git grep -nE "insert\(achatsTva\)\|update\(achatsTva\)" -- src` : 3 écritures ; aucun script n'y écrit un total négatif (`grep -rn "total_ttc" scripts \| grep -- "-[0-9]"`) | `test-petits-defauts-db` (8 cas, dont la 0237 sur un schéma habité puis rejouée), `test-achats-tva-repo`, `test-achat-retenu-db`, `test-achats-autoliquides-db` |
| la lecture IA d'un ticket borne le taux par `TAUX_TVA_MAXIMAL` (`lire-ticket.ts:186`) | `git grep -nE "<= ?100\b" -- src \| wc -l` : 1, `acomptes-devis.ts`, un pourcentage d'acompte | `git grep -ln "ai/services/lire-ticket" -- src` : 1, `termines/tva/actions.ts`, la lecture d'un ticket photographié | `test-lecture-ticket`, `test-coins-du-ticket-e2e` |
| les trois comptes de l'import d'un tableau accordés (`ImporterTableau.tsx:177`, `:200`, `:371`) | `git grep -nE "nombre\([^)]*\)\} [a-zà-ü]+s\b\|\$\{[^}]*\} [a-zà-ü]+s\b" -- src/app/clients/importer/` : le reste s'accorde déjà ; ailleurs, `git grep -nE '[^$]\{[^{}]*\.length[^{}]*\} [a-zà-ü]+s\b' -- 'src/*.tsx'` : trois écrans laissés à sa décision (ci-dessus) | `git grep -ln "ImporterTableau" -- src` : 4, l'écran qui le monte (`ImporterPieces.tsx`), lui-même, et deux renvois écrits (`fiches-mode-emploi/fonctionnement.ts:294`, `ligne-du-client.ts:34`) | `test-importer-pieces-e2e` (deux cas neufs, rouges puis verts) ; une ligne : vue à l'écran, ci-dessous |

## Les chiffres des contrôles

- **Rouge d'abord**, sur le code d'avant (`a0adb30ee`, un arbre de travail à
  part) : `test-petits-defauts-e2e` 7 rouges sur 7 ; `test-case-du-prix-e2e`
  rouge (aucune phrase « négatif ») ; `test-feuille-main-oeuvre-e2e` rouge
  (« 5 heures × 60 €, plus 35 % » au lieu de la phrase) ;
  `test-petits-defauts-db` 5 rouges (le taux 1000 lève une erreur numérique, le
  -50 passe) ; les quatre suites unitaires, un rouge chacune ;
  `test-chiffre-saisi`, adapté, rouge sur l'ancien `normaliser` (« 12/03 » lu 0).
- **Rouge d'abord, pour la revue** : `test-case-du-prix` 2 rouges (« 1.200 »
  accepté, la croix proposée à l'assistant) ; `test-contrat-signe-pdf` 1 rouge
  (« Facturation : 1 mensualités ») ; `test-feuille-main-oeuvre` 1 rouge
  (0,001 heure rendait 0) ; `test-main-oeuvre-partenaire-db` 1 rouge (la ligne
  `"quantite":"0"` acceptée) ; `test-mo-dictee-partenaire-e2e` 1 rouge, joué
  sur le serveur bâti avant la correction (« Continuer » allumé après le refus).
- **Vert après** : les 4 suites navigateur du lot (`4/4 suites réussies`) ;
  `test-petits-defauts-db` 8 sur 8 ; puis, toutes corrections de la revue
  faites, les 149 suites base et unitaires de l'inventaire : `verts=149
  rouges=0`.
- Les 45 suites navigateur rejouées à part, avant la revue : `45/45 suites
  réussies`. Les 22 rejouées après la revue (la dictée, la feuille, l'écran
  Prix, le contrat, l'import, le ticket, le devis) : `22/22 suites
  réussies`, dont « le geste qui quitte la case sur un refus » de
  `test-mo-dictee-partenaire-e2e`, vu rouge avant. Un premier passage était
  tombé 22 fois sur la connexion : lancé sans `AUTH_SECRET`
  (`ErreurConfiguration` dans le journal du serveur), une faute de lancement,
  rejoué avec l'environnement chargé.
- **Après la revue, l'écran d'import** : `test-importer-pieces-e2e`, deux cas
  neufs, joués sur le serveur bâti avant leur correction : 2 rouges (« Ces 1
  pièces sont déjà dans Cause », « autres clients ») ; après, rebâti : `1/1
  suites réussies`, ses 16 cas verts. Le second passage vert : la batterie.
- Les gardes, rejouées après la correction de l'écran d'import : `npx tsc
  --noEmit` vert, le lint vert (82 fichiers), `test-pas-de-doublon`,
  `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`,
  `test-aucun-tiret`, `test-chartes-lisibles`, `test-aucune-fleche`,
  `test-nom-cause` verts ;
  aucun tiret ni point médian entre deux mots, ni dans ce document ni dans
  ce que le lot ajoute à `src` (`re.compile(r"\w\s*[—–·]\s*\w")` sur le
  document et sur `git diff a0adb30ee -- src`, en Python : 0). `garde-tirets`
  ne le dit pas : c'est un déclencheur qui lit son entrée sur stdin, et il
  épargne `docs/` (`scripts/garde-tirets.mjs`). Le `{}` cité ici avant ne
  prouvait rien.
- La batterie entière (`npm run verifier:avant-livraison`) : à jouer, sur son
  « oui » de la demande.

## Les écrans regardés

Ouverts sur le serveur bâti (`next start`, base `atlas_test`), au format d'un
téléphone (390 × 844), et chaque image regardée.

| Écran et geste | Ce que l'image montre |
|---|---|
| la facture en brouillon | « Remplir la facture » porte le crayon |
| le contrat, « Après chaque passage » | « 1 facture de 45,00 € HT, le jour du compte rendu. » |
| le ticket, taux « 1000 » quitté | la case reprend 20, « « 1000 » est trop grand. », « Ajouter aux achats » éteint |
| l'écran Prix, « -50 » quitté | la case reprend 600,00, « Un montant ne se tape pas en négatif : retirez plutôt la ligne avec sa croix. » |
| l'écran Prix, « 1.200 » quitté | la case reprend 600,00, « « 1.200 » a plus de deux décimales : un euro n'en a que deux. » |
| le devis, « abc » dans le prix d'une ligne enregistrée | la case reprend 600, « « abc » n'est pas un prix. » sous la ligne |
| la feuille de main d'œuvre, partenaire à l'heure, « -5 » quitté | la case reprend 8, « Une quantité ne se tape pas en négatif. » à la place du calcul, 648,00 € HT, « Ajouter la main d'œuvre » éteint |
| la carte de la dictée, même geste | la case reprend 10, la même phrase à la place du calcul (là où la marge dit déjà son refus), 810 €, « Continuer sans répondre à tout » éteint |
| l'import d'un tableau d'une seule ligne | « 1 ligne lue », « 1 devis », « 0 facture » |
| l'import d'un tableau de trente et un clients, puis d'une ligne rangée deux fois | pas photographiés : le texte de l'écran lu par `test-importer-pieces-e2e`, « Et 1 autre client, 1 pièce. » et « Cette pièce est déjà dans Cause : rien de nouveau à ranger. » |

## La revue indépendante

Le skill `revue-des-oublis`, un second agent, en lecture seule, sur le lot
avant cette section. Quinze trouvailles, chacune relue dans le code ; treize
corrigées (cinq avec un test vu rouge d'abord), deux écartées avec leur
raison.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les appelants de `montantEcrivable` (`git grep -n "montantEcrivable(" -- src`) | 1. l'assistant passe un TEXTE (`informations/actions.ts:493`, `String(donnees.montant ?? "")`) : il recevait « retirez plutôt la ligne avec sa croix » ; la lecture d'un `number` et `verifierNombre` n'avaient plus d'appelant, et §731 disait le contraire | corrigé : `montantEcrivable(saisi, ou)` (`montant-ecrivable.ts:69`), l'assistant passe « dans une case » ; la lecture d'un `number` retirée avec ses cas. Rouge d'abord : `test-case-du-prix`, « le refus d'un montant hors d'une ligne ne parle pas de croix » |
| le même défaut ailleurs, ce que la lecture commune change (`git grep -n "chiffreCanonique" -- src/lib/montant-ecrivable.ts`) | 2. « 1.200 » et « 12,500 » s'écrivaient 1,20 € et 12,50 € (`chiffreCanonique` relit « 1.2 ») ; l'ancienne lecture les refusait | corrigé à la racine de la lecture : `decimalesTapees` (`chiffre-saisi.ts:48`), sur la même normalisation que `chiffreCanonique` (`nombreEcrit`). Rouge d'abord : `test-case-du-prix`, « « 1.200 » et « 12,500 » restent refusés » |
| l'accord, ailleurs (`grep -n "mensualités" src/server/pdf/contrat-pdf.ts`) | 3. le papier du contrat imprimait « 1 mensualités » (un mois, ou deux mensualités inégales) | corrigé : `compteDuContrat` (`contrats-entretien.ts:165`), écrit une fois pour l'écran et le papier (`contrat-pdf.ts:74-75`). Rouge d'abord : `test-contrat-signe-pdf` cas C |
| le bouton de l'écran qui monte la carte de la dictée (`git grep -ln "MainOeuvreDeLaDictee" -- src`) | 4. « Continuer vers le devis » (`DevisDepuisDictee.tsx`) ne lisait pas `vientDeRefuser` : touché avec « -5 » dans la case, il partait avec la quantité reprise | corrigé : l'écran passe son `useJusquAuGesteSuivant` à la case (`apresLeRefus`, `useCaseQuiRefuse.ts`) et l'éteint (`DevisDepuisDictee.tsx:633`). Rouge d'abord, joué au navigateur sur le serveur bâti avant : `test-mo-dictee-partenaire-e2e`, « le geste qui quitte la case sur un refus peut continuer vers le devis » |
| les suites des modules touchés (`git grep -l "main-oeuvre-choisie" -- scripts`) | 5. `test-main-oeuvre-partenaire-db` absente de l'inventaire | jouée, et un cas ajouté (trouvaille 7) : 10 réussis sur 10 ; l'inventaire porte désormais `chiffrage/main-oeuvre-choisie` |
| les bornes écrites en dur (`git grep -nE "<= ?100\b" -- src`) | 6. `lire-ticket.ts:184` bornait le taux par `100` | corrigé : `TAUX_TVA_MAXIMAL` (`lire-ticket.ts:186`) ; la valeur ne change pas, `test-lecture-ticket` vert |
| un doublon, le calcul compris (`git grep -n "QUANTITE_MAXIMALE" -- src`) | 7. « au-dessus de zéro, sous la borne, au centième » écrit trois fois : la case, le calcul de l'écran, le serveur | corrigé : `quantiteAdmise` (`feuille-main-oeuvre.ts:374`) ; deux des trois comparaient avant d'arrondir. Rouge d'abord : `test-feuille-main-oeuvre` (0,001 heure rendait 0) et `test-main-oeuvre-partenaire-db` (la ligne s'écrivait `"quantite":"0"`) |
| un pansement (`feuille-main-oeuvre.ts:377`) | 8. le retrait de l'unité dans `lireLaQuantiteTapee`, un cas à côté de la règle | écarté, avec sa raison : « 40 m » est dans la suite depuis le 1er novembre 2026 (`git log --all -S'40 m' -- scripts/test-feuille-main-oeuvre.ts` : `1aaab43b8`) ; le retrait ne touche que la fin, « -5 h » et « 1/2 » restent refusés |
| une liste sans sa commande (chaque commande de « Les inventaires » rejouée, dont `git diff --name-only a0adb30ee`) | 9. 37 fichiers au lieu de 36 (la page n'était pas encore écrite), 5 appelants quand la commande en compte 6 (la définition), 137 suites quand `git grep` ne voit pas la suite neuve | corrigé : les commandes et les nombres de « Les inventaires », `grep` au lieu de `git grep`, la définition dite |
| un écran touché non regardé (`git diff --name-only a0adb30ee -- src/app src/components`) | 10. « Les écrans regardés » était vide | corrigé : la section ci-dessus, neuf écrans ouverts sur `next start` (390 × 844) et chaque image regardée, la case des heures photographiée après son changement |
| la mémoire du dépôt (`git status --porcelain docs/`) | 11. `docs/doublons-et-rustines.html` pas régénérée | corrigé : `node scripts/md-en-page.mjs docs/doublons-et-rustines.md` |
| les commentaires des fichiers touchés (`git diff a0adb30ee -- src`, relu) | 12. périmés : `lignes-prix.ts:383`, `:408`, `:425` ; `DevisCompletClient.tsx:952`, `:983` ; la liste des cases de `useCaseQuiRefuse.ts` ; l'en-tête de la 0237 (« se retire et se remet » : `supprimerAchatTva` n'a pas d'inverse, `git grep -n "deletedAt: null" -- src/server/repositories/achats-tva.ts` : 0) | corrigé, chacun relu contre le code d'aujourd'hui : `lignes-prix.ts`, `DevisCompletClient.tsx`, `useCaseQuiRefuse.ts`, l'en-tête de `0237_total_d_un_achat_jamais_negatif.sql` |
| les renvois à une règle retirée (`git grep -n "amais de règle dupliquée" -- src`) | 13. `achat-tva.ts:144`, ouvert par ce lot, que `TODO.md` demandait de corriger au prochain lot qui l'ouvre | corrigé, et la ligne de `TODO.md` le dit ; les cinq autres restent pour les lots qui ouvriront leurs fichiers |
| l'accord, ailleurs (`ImporterTableau.tsx`, lu) | 14. l'import d'un tableau d'une ligne disait « 1 lignes lues » (`ImporterTableau.tsx:200`) | corrigé sur le modèle de la branche voisine, qui accordait déjà « document » ; le même écran en portait deux autres, trouvés après la revue et corrigés (le tableau des points) ; aucun outil d'accord commun n'existe dans `src/lib` (`acces-comptable.ts:240` en a un privé), en créer un : hors périmètre |
| sa demande, phrase par phrase (`grep -n "Petit défaut" TODO.md`) | 15. un relevé intitulé « Petit défaut » dans `TODO.md` (« du 1 au 5 mars », `libelleAbsence`) n'est pas traité | écarté, à sa décision : il n'était pas dans la liste qui lui a été donnée, et sa racine est la date (`jour.ts`), un autre sujet. Proposé dans la réponse |
| ce qu'elle n'a pas pu vérifier | `tsc`, les trouvailles 1 et 2 jouées, la trouvaille 4 au navigateur, la 0237 sur une base réelle, la page de ce document | la session : `npx tsc --noEmit` vert ; 1 et 2 jouées (`test-case-du-prix`, rouge puis vert) ; 4 jouée au navigateur (rouge puis vert) ; la 0237 jouée sur une table habitée (`test-petits-defauts-db`), sa base à lui : à son prochain allumage ; la page, écrite avant le commit |

## La mesure

- trouvé par la revue : 15 (13 corrigées, 2 écartées avec leur raison)
- trouvé par le patron après livraison : 0
- trouvé par la session après la revue, en complétant ce document : 5 (les
  deux de l'écran d'import corrigés, les trois autres écrans laissés à sa
  décision)
