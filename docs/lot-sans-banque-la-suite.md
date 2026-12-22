# Sans banque, la suite : tes cinq choix codés

21 décembre 2026. Tes cinq choix sur la planche « Sans banque, la suite »
(`appli/soignee/sans-banque-suite.html`), codés dans le lot « dossier sans
banque ». Niveau 3 (migrations 0247 à 0249, la TVA). La batterie du 21 décembre
au soir : 746 suites base sur 747, 262 suites navigateur sur 263. Ses deux
rouges sont corrigés (ci-dessous), et rejoués seuls, verts. Leur correction
touche les routes de fichiers : le garde-fou de `main` demande une seconde
batterie (`npx tsx scripts/verifier-ce-qui-a-bouge.ts` : « niveau 3 »).

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Payé par (A) | **Codé** : sous chaque ticket de Ma TVA qui ne dit pas comment il a été payé, les quatre boutons verts. Un appui, la question part, le dossier écrit le paiement. Jamais sous un ticket qu'une ligne de banque paie, ni sous un ticket d'un dossier arrêté, sauf rejeté (il revient alors « corrigé » à ta comptable) | le dessin de « Payé par » écrit dans la feuille de l'achat : un seul composant pour la feuille et pour le ticket (`PayePar.tsx`) | `src/app/termines/tva/PayeParDuTicket.tsx`, `src/server/repositories/achats-tva.ts` |
| Autre (ma proposition) | **Codé** : sans banque, un ticket entré seul se range d'un appui sur le relevé, comme une ligne de banque ; « Reprendre celle que dit la pièce » le rend au 471. Le FEC écrit le compte choisi | le drapeau `modifiable` qui interdisait de ranger un ticket seul | `drizzle/0247_categorie_d_un_ticket.sql`, `src/app/termines/comptable/[periode]/Releve.tsx` |
| Apport (B) | **Codé** : la ligne d'un achat en espèces plus gros que la caisse dit « dont un apport personnel de … », et l'apport a sa ligne à la page des apports. Sans banque, le PDF ne parle plus de banque | rien n'avait à partir : le PDF ne disait pas l'apport | `src/server/pdf/dossier-comptable-pdf.ts` |
| Fournisseur (B) | **Codé** : une facture déposée sur la fiche d'un fournisseur, ses deux totaux lus, entre aux achats à son dépôt : Ma TVA (« Facture », sa TVA comptée), le dossier de sa date (601 pour un fournisseur, « Autre » pour un partenaire), le relevé. Sa ligne de banque, si elle arrive, la paie sans la recompter | l'ancien chemin qui proposait de joindre la facture à sa ligne quand un achat l'a déjà prise : la ligne paie l'achat | `src/lib/achat-tva.ts`, `src/server/repositories/fournisseurs-partenaires.ts`, `drizzle/0248_facture_d_un_fournisseur.sql` |
| Rejeter (ma proposition) | **Codé** : dans Mes dossiers, un ticket seul rejeté se reprend en photo ou se corrige (sa feuille rouverte sur ce qu'il avait écrit, la raison du rejet au-dessus), et revient « corrigé ». Il ne se propose plus de se relier à lui-même | les gestes d'une ligne de banque sur la carte d'un ticket | `src/app/termines/comptable/CarteARegarder.tsx`, `src/server/repositories/achats-tva.ts` |
| Une facture sans TVA (trouvé en vérifiant) | **Corrigé** : HT égal au TTC, une facture est autoliquidée (sous-traitance du bâtiment) ou d'un fournisseur en franchise, et ses totaux ne disent pas lequel. Elle n'entre plus d'office aux achats (elle se note dans Ma TVA, où l'autoliquidation se choisit) ; payée par la banque, le dossier dit « TVA à lire sur la pièce » au lieu d'une TVA de zéro dite sûre. Même chose pour des totaux qui se contredisent (HT nul ou au-dessus du TTC) | la garde écrite à côté dans `achatDeLaFacture` : la règle `tvaDeLaFacture` la porte seule, pour les deux chemins | `src/lib/achat-tva.ts` |
| La forme d'un identifiant (trouvé par la revue) | **Fondu** : une seule règle, `estUnIdentifiant`, dans 26 fichiers. Une adresse au faux identifiant (`------…`) répond « introuvable » avant toute requête, au lieu d'une panne de la base | 24 copies : `const UUID` (×3), `FORMAT_UUID` (×3), `UUID_RE`, `IDENTIFIANT` (×4), `FORME_UUID`, et 13 motifs écrits dans la condition (`git diff 5b9a85925 -U0 -- src \| grep -E "^-.*/\^\[0-9a-f" \| grep -vc "^-const"`) | `src/lib/identifiant.ts` |
| Un PDF rangé qui ne s'ouvrait pas (trouvé par la batterie) | **Corrigé**, défaut de `main` depuis le 8 décembre : la règle du type d'un fichier ignorait le PDF. Une facture rangée parmi les tickets, ou la pièce PDF d'une ligne chez ta comptable, partait comme un fichier inconnu : « Ouvrir la facture » la faisait télécharger au lieu de l'afficher. La règle porte le PDF | la compensation écrite à côté dans la route des bilans (`b.nature === "pdf" ? "application/pdf" : …`) | `src/lib/type-de-fichier.ts` |
| Le mode d'emploi de l'assistant (trouvé par la batterie) | **Corrigé** : trois fiches citaient « Payé par » dans la feuille d'un achat et « Plusieurs tickets du même montant », que le lot a déplacé dans `PayePar` et changé en « pièces ». L'assistant aurait enseigné un geste dont le texte n'était plus là | rien : une fiche qui suit son écran | `src/lib/fiches-mode-emploi/facture.ts`, `comptable.ts` |

## La demande

> « Payé par la À
> Autre je choisis ce que tu as proposer
> Apport la B
> Fournisseur la B
> Rejeter je choisis ce que tu as proposé »

> « On jouera une seule batterie à la fin »

## Les inventaires

« La suite » se mesure depuis `ee9057bfe` (la fusion de `main` qui la précède) ; le lot entier, depuis `origin/main`. Chaque nombre est la sortie de sa commande, le 21 décembre au soir, au commit de ce document.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de code de la suite (src, scripts, drizzle, appli) | `git diff --name-only ee9057bfe..HEAD -- src scripts drizzle appli \| wc -l` | 75 : 51 pour les cinq choix et la revue, 24 pour la fonte des identifiants |
| migrations de la suite | `git diff --name-only ee9057bfe..HEAD -- drizzle/` | 3 (0247, 0248, 0249) |
| écrans atteints par le lot entier | `npm run niveau` (la ligne « Écrans atteints ») | 87 |
| modules touchés hors écrans | `git diff --name-only ee9057bfe..HEAD -- src \| grep -v "\.tsx$\|/page\.ts\|route\.ts"` | 33 : 19, puis 14 de la fonte |
| suites qui lisent un de ces modules (hors schéma) | `m=$(git diff --name-only ee9057bfe..HEAD -- src \| grep -v "\.tsx$\|/page\.ts\|route\.ts\|db/schema" \| sed -E "s#^src/##; s#\.ts$##" \| paste -sd"\|"); grep -lE "src/($m)(\.ts)?\"" scripts/test-*.ts` | 222 (195 base) depuis la fonte, que `chantiers.ts` fait lire partout ; avant elle, 46 (44 base, 2 navigateur), dont cinq de plus qu'avant la revue, qui lisent `export-entreprise` |
| suites navigateur des écrans touchés | `ls scripts/test-*-e2e.ts \| xargs grep -l "termines/comptable\|/comptable/\|termines/tva\|reglages/fournisseurs"` | 30 |
| appelants de `motDuTicket` | `git grep -n "\bmotDuTicket(" -- src \| grep -v "function motDuTicket"` | 7 |
| appelants de `motDesPieces` (né de la revue) | `git grep -n "\bmotDesPieces(" -- src \| grep -v "function motDesPieces"` | 1 (la carte du Check up) |
| appelants de `tvaDeLaFacture` | `git grep -n "\btvaDeLaFacture(" -- src \| grep -v "function tvaDeLaFacture"` | 2 (`montantsDeLaLigne`, `achatDeLaFacture`) |
| soustractions TTC moins HT d'une facture écrites ailleurs | `git grep -n -E 'totalTtc\)? ?- ?(Number\()?[a-zA-Z.]*totalHt\|ttc - [a-zA-Z.]*ht\b\|total_ttc - total_ht' -- src` | 1, la règle elle-même |
| appelants de `achatDeLaFacture` | `git grep -n "\bachatDeLaFacture(" -- src \| grep -v "function achatDeLaFacture"` | 2 (le dépôt, la pose des totaux) |
| appelants de `poserTotauxDuDevisRecu` | `git grep -n "\bposerTotauxDuDevisRecu(" -- src \| grep -v "function poserTotauxDuDevisRecu"` | 1 (le dépôt) |
| lecteurs de `facturesRecuesLibres` | `git grep -n "\bfacturesRecuesLibres(" -- src \| grep -v "function facturesRecuesLibres"` | 3 |
| lecteurs de `payeParADemander` | `git grep -n "\bpayeParADemander(" -- src \| grep -v "function payeParADemander"` | 2 (la liste de Ma TVA, le geste) |
| lecteurs de `colonneDuPaiement` et `libelleAvecLApport` (nés de la revue) | `git grep -n "\bcolonneDuPaiement(" -- src \| grep -v "function colonneDuPaiement"` ; `git grep -n "\blibelleAvecLApport(" -- src \| grep -v "function libelleAvecLApport"` | 2 chacun : le PDF et l'Excel |
| appelants de `estUnIdentifiant` (né de la revue) | `git grep -n "\bestUnIdentifiant(" -- src \| grep -v "function estUnIdentifiant"` | 47, dans 26 fichiers : les actions de Ma TVA et de Pour mon comptable, et les 24 fichiers qui la recopiaient |
| copies restantes de la forme d'un identifiant | `git grep -nE '\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}\|\[0-9a-f-\]\{36\}' -- src ':!src/lib/identifiant.ts'` | 4 lignes dans 4 fichiers (29 dans 28 avant la fonte) : chacune extrait un identifiant d'un texte plus long (adresse, nom de clé, repère de ligne), un autre calcul |
| fichiers qui recopiaient la forme d'un identifiant, fondus | `git diff --name-only 5b9a85925..HEAD -- src \| grep -v identifiant.ts` | 24 |
| suites qui importent un de ces 24 fichiers | `for f in $(git diff --name-only 5b9a85925..HEAD -- src \| grep -v identifiant.ts); do m=${f#src/}; m=${m%.ts}; m=${m%.tsx}; grep -lE "[\"'](@/\|\.\./src/\|\./src/)?${m//[/\\[}[\"']" scripts/*.ts scripts/*.mts; done \| sort -u \| wc -l` | 203 (`chantiers.ts` est lu partout) : 27 jouées à la main, le reste dans la batterie |
| appelants de `rangerPhotoSeuleAction` (né de la revue) | `git grep -n "\brangerPhotoSeuleAction(" -- src \| grep -v "function rangerPhotoSeuleAction"` | 1 (la carte d'un ticket rejeté) |
| actions de Ma TVA que le contrôle des rôles garde | `grep -c "^export async function" src/app/termines/tva/actions.ts` | 14, relevées dans le fichier (la liste écrite à la main en gardait 7) |
| écritures qui pourraient retirer une facture déposée ou sa fiche | `git grep -nE "(update\|delete)\((devisRecus\|societesAchat)\)" -- src` | 3 : la marge et le contact d'une fiche, les totaux d'une facture. Aucune ne pose `deletedAt` : aucun geste ne retire une facture déposée. La commande de la première version (`grep -i delete`) rendait 12 lignes, toutes des lectures qui filtrent `deletedAt` ; elle concluait juste, sans le mesurer |

## Les écrans regardés

Le 21 décembre au soir, au commit `55e55432e`, sur un compte d'essai « Atelier Démo » créé pour l'occasion dans la base d'essai locale (deux dossiers : novembre arrêté avec un ticket rejeté, décembre avec quatre factures de fournisseurs, deux tickets, cinq virements), serveur lancé par la commande que tu as permise, puis arrêté. Le compte et ses scripts n'entrent pas dans le dépôt.

| Écran | Ce qu'il montre |
|---|---|
| `/termines/comptable`, après Check up | « 3 lignes vues, 1 reliée. 2 attendent votre réponse. » ; la carte d'une ligne de 96 € : « Plusieurs pièces du même montant. Laquelle ? », « Chaux Démo, Facture du 8 décembre », « Droguerie Démo, Ticket du 9 décembre », « Aucune des deux » ; celle de 150 € : « Plusieurs factures du même montant. Laquelle ? » |
| « Joindre la facture » sur un virement de 480 € | « Ou une facture déjà rangée : Bois Démo, Planches, 480,00 € », avec les autres factures entrées aux achats et non payées : le point 1 de la revue, vu |
| `/termines/comptable/2026-12` | « Facture Graviers Démo, Matériaux et plants, 601, Paiement non dit » ; la ligne qui paie le ticket de la station : « À classer, 471, Ticket du 3 décembre, relié par Cause » |
| `/termines/comptable/dossiers` | « Rejetée par votre comptable, Loueur Démo, 60,00 €, 10 novembre, « Quel chantier ? » », « Prendre le ticket en photo », « Corriger le ticket » |
| `/termines/tva?annee=2026&t=12` | trois factures « 21 décembre. Facture. », chacune avec « Payé par » ; le ticket de la station (payé par sa ligne) sans ; TVA déductible 541,52 € |
| `/reglages/fournisseurs` | les trois fiches ; « 0 devis reçu » sous une fiche qui porte une facture (le compteur ne compte que les devis, `reglages/fournisseurs/page.tsx:33`, d'avant le lot) |
| `/comptable/<jeton>`, chez elle | le dossier de novembre, « 1 sur 2 lignes vérifiées, 1 rejetée » ; **la colonne s'appelle « Ligne de banque » et porte « Ticket Loueur Démo », et rien ne dit comment il a été payé** (ce que le PDF et l'Excel disent) |

Pas regardés : la feuille rouverte d'un ticket rejeté et la feuille des catégories (la suite navigateur les ouvre et les remplit) ; la prise de photo (pas d'appareil ici) ; `/termines/tva/deductible`, `/termines/comptable/apercu` et la vérification d'une facture chez elle (aucune facture dans son dossier d'essai) ; `/reglages/donnees` (l'export se lit par `test-export-entreprise`) ; l'Excel et le PDF (lus par `test-dossier-trois-fichiers` et `test-dossier-comptable-pdf`). Les autres écrans que `npm run niveau` dit atteints (87 pour le lot entier) le sont par des modules partagés : leurs 30 suites navigateur se jouent dans la batterie.

## Les sabotages

Chacun rouge sur le bon test, le fichier rendu ensuite.

| | Ce qui était faussé | Fichier | Rouge |
|---|---|---|---|
| S1 | « Payé par » jamais demandé | `src/lib/achats-par-la-piece.ts` | `test-sans-banque-la-suite-db`, 5 |
| S2 | la catégorie choisie d'un ticket seul non lue | `src/server/repositories/pour-mon-comptable.ts` | 3 |
| S3 | la photo jointe à un ticket rejeté sans sa date de retouche (il ne revient pas « corrigé ») | `src/server/repositories/achats-tva.ts` | 1 |
| S4 | le PDF sans l'apport | `src/server/pdf/dossier-comptable-pdf.ts` | `test-dossier-comptable-pdf`, 1 |
| S5 | aucun achat né de la facture déposée | `src/server/repositories/fournisseurs-partenaires.ts` | la suite s'arrête : « ne mesure rien » |
| S6 | la ligne de banque jointe à la facture ne paie pas son achat | `src/server/repositories/pour-mon-comptable.ts` | 1 |
| S7 | la facture encore proposée à sa ligne | `src/server/repositories/pour-mon-comptable.ts` | 1 |
| S8 | le mot toujours « Ticket » | `src/lib/achat-tva.ts` | 2 |
| S9 | la nature toujours « Autre » | `src/lib/achat-tva.ts` | 2 |
| S10 | une facture sans TVA entrée aux achats (le défaut, avant sa correction) | `src/lib/achat-tva.ts` | `test-sans-banque-la-suite-db`, 1 |
| S11 | une ligne payée sur une facture sans TVA, TVA zéro dite sûre (le défaut, avant sa correction) | `src/lib/achat-tva.ts` | `test-dossier-trois-fichiers`, 1 |
| S12 | une facture entrée aux achats retirée des factures offertes (l'ancienne règle, revue point 1) | `src/server/repositories/pour-mon-comptable.ts` | `test-sans-banque-la-suite-db`, 3 |
| S13 | la catégorie du ticket non copiée sur la ligne qui le paie (revue point 2) | `src/server/repositories/pour-mon-comptable.ts` | `test-sans-banque-la-suite-db`, 1 |
| S14 | le jour d'une pièce reçue pris à l'horloge de la base (revue point 5, avant 0249) | `drizzle/0249_jour_d_une_piece_recue.sql` | `test-jour-d-une-piece-recue-db`, 2 sur 2, l'horloge de la session décalée exprès |
| S15 | l'Excel sans « Paiement » ni l'apport (revue point 8, avant sa correction) | `src/lib/excel-du-dossier.ts` | `test-dossier-trois-fichiers`, 1 |
| S16 | la garde retirée d'une action que l'ancienne liste oubliait (`direLePaiementAction`) | `src/app/termines/tva/actions.ts` | `test-roles-capacites-db`, 2 |
| S17 | `estUnIdentifiant` accepte tout texte non vide | `src/lib/identifiant.ts` | 5 suites sur 7 : `test-logging` 1, `test-places-du-papier` 2, `test-fiche-securite` 2, `test-retour-intervention` 1, `test-credits-ia` 1 ; `test-acces-comptables-db` et `test-double-verification-db` restent vertes (aucun de leurs cas ne passe un identifiant mal formé) |
| S18 | la règle du type d'un fichier sans le PDF (son état d'avant, le cas écrit d'abord) | `src/lib/type-de-fichier.ts` | `test-type-de-fichier` 1, et dans la batterie `test-sans-banque-la-suite-e2e` 1 (« application/octet-stream ») |

Le premier sabotage de la photo (S3) visait `rendreCorrige` et restait vert : pour un ticket seul, « corrigé » se lit à sa date de retouche, `rendreCorrige` ne touche qu'une ligne de banque. Le contrôle était juste, le sabotage mal placé ; refait sur la date, rouge. Le contrôle « sans lecture » de la photo (revue point 7) comptait d'abord les appels d'une méthode qui n'existe pas (`lireImages`) : il ne pouvait pas rougir. Corrigé sur `lireImage`, il compte 0 lecture pour la photo seule, 1 pour le ticket scanné.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| le PDF dans `typeDepuisCle` | `git grep -n '"application/pdf" :' -- src` : 0 après la correction ; la seule compensation (bilans) est partie. Les autres `application/pdf` écrits dans `src/app` servent un PDF que le serveur compose, pas un fichier rangé | `git grep -n "typeDepuisCle(" -- src \| grep -v "function typeDepuisCle"` : 9 routes ; un PDF qu'elles servent s'ouvre au lieu de se télécharger, une photo ou une dictée ne change pas | `test-type-de-fichier`, `test-ticket-en-pdf`, `test-logo-depuis-un-pdf`, `test-photos-acceptees`, `test-signature-audio`, `test-remise-de-fichier`, `test-fichiers-autorisation-db`, `test-dossiers-comptables-db` : 8 en code 0 ; les 11 suites navigateur qui ouvrent un fichier rangé (`ls scripts/test-*-e2e.ts \| xargs grep -lE "/piece/\|ticket/\|bilans/\|api/fichiers\|Ouvrir la facture\|pièce s'ouvre"`) : 11 sur 11, puis `test-sans-banque-la-suite-e2e` une seconde fois, vert |
| les fiches du mode d'emploi | `npx tsx scripts/test-mode-emploi.ts` lit chaque preuve dans son fichier : 0 preuve morte après la correction | l'assistant, qui les enseigne : `git grep -n "fiches-mode-emploi" -- src \| grep import` | `test-mode-emploi` 39, deux fois |
| Payé par sous un ticket (A) | `git grep -n -E '<PayePar\b' -- src` : les deux composants du même nom ont maintenant deux noms (`PayeParDeroulant` pour le règlement d'un client, d'avant le lot) | `payeParADemander` : 2 ; `poserMoyenDuPaiement` : 1 | `test-sans-banque-la-suite-db` 27, `test-achats-par-la-piece` 19, `test-dossier-sans-banque-db` 35 ; Ma TVA regardé ; la suite navigateur l'appuie |
| La catégorie d'un ticket seul (0247), copiée sur sa ligne | la ligne et le ticket lus par la même règle (`categorieDeLaLigneComptable`) ; la copie se fait dans `relierTicket`, seul à relier | `poserCategorieAction` : 1, `relierTicket` : le Check up et les trois gestes de jonction | `test-sans-banque-la-suite-db`, `test-pour-mon-comptable-db` 26, `test-pour-mon-comptable` 65 ; le relevé regardé |
| L'apport et la colonne, au PDF et à l'Excel | `git grep -n 'dont un apport personnel\|"Ligne de banque"' -- src` : 4, la règle (3) et l'écran de ta comptable (`Verification.tsx:292`, à dessiner, ci-dessous) ; la phrase et le nom écrits à la main dans le PDF sont partis | `colonneDuPaiement`, `libelleAvecLApport` : 2 chacun | `test-dossier-comptable-pdf` 28, `test-dossier-trois-fichiers` 31, `test-dossier-sans-banque-db` 35 (qui lisait encore « Ligne de banque » : adaptée à la règle) |
| La facture d'un fournisseur (0248), offerte tant qu'elle n'est pas payée | les 7 lecteurs de `motDuTicket` ; l'export de l'entreprise rangeait sa photo sous « ticket-tva » (corrigé, `test-export-entreprise` 12) | `achatDeLaFacture` : 2, `poserTotauxDuDevisRecu` : 1, `facturesRecuesLibres` : 3 | `test-sans-banque-la-suite-db`, `test-fournisseurs-partenaires-rls` 16, `test-devis-prix-achat-db` 8, `test-acces-comptable` 24, `test-pieces-de-l-assistant` 9, `test-ticket-en-pdf` ; les cinq suites qui lisent l'export ; Ma TVA, le relevé et la jonction regardés |
| Le ticket rejeté repris ou corrigé, la photo seule | l'ancienne photo d'un achat partait sans être purgée : `joindrePhotoAchat` la met dans la file ; la garde de facturation glissée dans un chemin privé : remise dans chaque action | `rangerPhotoSeuleAction` : 1, `joindrePhotoAchatAction` : 1 | `test-sans-banque-la-suite-db`, `test-verification-comptable-db` 13, `test-retour-comptable-db` 7, `test-roles-capacites-db`, `test-ecritures-declarees`, `test-photo-entrante`, `test-document-a-lire` ; Mes dossiers regardé |
| Le jour d'une pièce reçue (0249) | les colonnes de jour qui ont une valeur par défaut : `grep -n 'date("' src/server/db/schema.ts \| grep -i default` rend 3 lignes, un tableau vide et les deux de ce lot, au jour de Paris. `git grep -n -i current_date -- drizzle` rend 3 lignes : les deux défauts de 0132 que 0249 remplace, et une comparaison dans le déclencheur de l'archive à dix ans (0210), d'avant le lot, où un jour d'écart à minuit ne change rien | `ajouterDevisRecu`, `ajouterPrixAchat` | `test-jour-d-une-piece-recue-db` 2, `test-devis-prix-achat-db` 8 |
| Une facture sans TVA, « à lire sur la pièce » | `git grep -n -E 'totalTtc\)? ?- ?(Number\()?[a-zA-Z.]*totalHt\|ttc - [a-zA-Z.]*ht\b\|total_ttc - total_ht' -- src` : 1, la règle | `tvaDeLaFacture` : 2 | `test-dossier-trois-fichiers` 31, `test-fec-au-hasard`, `test-sans-banque-la-suite-db` |
| `estUnIdentifiant`, puis la fonte de ses 24 copies | `git grep -nE '\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}\|\[0-9a-f-\]\{36\}' -- src ':!src/lib/identifiant.ts'` : 29 lignes avant, 4 après, qui extraient un identifiant d'un texte plus long. La forme « trente six signes » laissait passer `------…` jusqu'à la base, qui levait ; elle répond maintenant « introuvable » avant la requête | `git grep -n "\bestUnIdentifiant(" -- src \| grep -v "function estUnIdentifiant"` : 47 dans 26 fichiers ; les suites qui importent l'un d'eux : 203 (inventaire) | 27 suites à la main, 27 en code 0 (`test-logging` 11, `test-acces-comptables-db` 26, `test-double-verification-db` 18, `test-pour-mon-comptable-db` 26, `test-dossiers-comptables-db` 23, `test-facture-jeton-rls` 6, `test-roles-capacites-db`, `test-fichiers-autorisation-db`…) ; S17 ; `npx tsc --noEmit` 0 ; le reste dans la batterie |

Joué en base montée, avant la fonte des identifiants : **les 44 suites base qui lisent un module touché, 44 en code 0** (dont `test-sans-banque-la-suite-db` 27, `test-dossier-sans-banque-db` 35, `test-dossier-trois-fichiers` 31, `test-dossier-comptable-pdf` 28, `test-pour-mon-comptable` 65, `test-fec-au-hasard` 1500 dossiers sans écart, `test-jour-d-une-piece-recue-db` 2, `test-export-entreprise` 12), plus `test-ecritures-declarees` et `test-roles-capacites-db`. Au premier passage après la revue, trois étaient rouges (`test-dossier-sans-banque-db`, `test-ecritures-declarees`, `test-roles-capacites-db`), tous trois nés des corrections de la revue : corrigés, rejoués verts. `npx tsc --noEmit` : 0. Les gardes (`test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `test-actions-serveur-sans-export-de-type`, `test-chiffre-dans-la-case`, `test-todo-sans-titre-menteur`, `verifier-memoire`) : toutes en code 0. Les 30 suites navigateur des écrans touchés, dont `test-sans-banque-la-suite-e2e` : dans la batterie.

Après la fonte : 27 suites choisies parmi les 195 suites base qui lisent un fichier touché (celles qui passent un identifiant mal formé, et les deux du lot), 27 en code 0 ; les autres sont dans la batterie, qui les joue toutes.

Pour monter une base neuve, la base d'essai locale a été effacée et remontée (`DROP DATABASE atlas_test`, une base jetable du conteneur, aucune de tes données) : une autre branche y avait laissé une table (`ecritures_correctives`, migration 0237 de `claude/charming-cori-10kc7n`) qui faisait rougir `test-export-entreprise`. Les 254 migrations y passent.

## Ce qui a été fait autrement, ou refusé

- **Le dépôt de la facture et sa lecture par l'IA ne se jouent pas dans le navigateur** : la batterie coupe les clés, et sans lecture aucun total, donc aucun achat. La suite base passe par le vrai dépôt (`deposerDevisRecuAction`) avec une lecture scriptée ; la suite navigateur pose la facture par la même fonction que le dépôt appelle, et regarde ce que tu vois.
- **La date de la facture est celle de son dépôt** : la lecture ne lit pas la date imprimée (`DevisLu`, `src/lib/devis-fournisseur-lu.ts:41`). Déposée le jour où elle arrive, c'est la même ; déposée des semaines après, elle entre au dossier du dépôt.
- **Ses deux totaux, ou rien** : avec un seul total lu, ou sans TVA, la facture reste sur la fiche, comme avant, et se joint à sa ligne. Aucun écran ne tape ses totaux à la main.
- **Les factures déposées avant le lot n'entrent pas** : certaines sont déjà payées et écrites par leur ligne de banque ; les faire entrer les compterait deux fois.
- **Un fournisseur va au 601, un partenaire à « Autre »** (le 471, que ta comptable range, et que tu changes d'un appui) : ce que la planche montrait.
- **La facture d'un tableur ne fait pas d'achat** : un tableur n'est pas une pièce qui se montre à ta comptable.
- **Le fichier de la facture est copié parmi les tickets** : partagé, l'effacement de l'un purgerait le fichier de l'autre, et la route d'une pièce ne sert que le dossier des tickets.
- **L'icône de la facture au relevé est l'appareil photo des tickets**, là où la planche dessinait une facture : la ligne est rangée comme un ticket. À changer si tu y tiens.
- **Une facture corrigée après un rejet** change l'achat, pas les totaux gardés sur la fiche : l'achat est la pièce du dossier.
- **Une facture jointe à une ligne d'un autre montant** demande ton accord (comme pour un ticket), puis le FEC l'écrit au montant payé, TVA au prorata : la règle du dossier depuis l'origine (`montantsDeLaLigne`). Ma TVA, elle, garde la TVA de la pièce. L'écart (2,08 € sur 1 250 €) est d'avant le lot et touche tout ticket payé d'un autre montant : à ta comptable de dire laquelle fait foi.
- **Les deux « Payé par » ne se fondent pas** : la liste du règlement d'un client et les boutons d'un achat sont deux dessins que tu as choisis ; ils portent deux noms.
- **Les copies de la forme d'un identifiant** devaient attendre une vague à part ; la règle de la maison (pas de batterie tant que le même défaut reste ailleurs) les a fait fondre dans ce lot : 24 fichiers appellent `estUnIdentifiant`. Restent 4 motifs qui extraient un identifiant d'une adresse ou d'un nom de fichier (`AssistantSidebar.tsx:32`, `sauts-de-page.ts:20`, `visionneuse-pdf.ts:46`, `enable-banking.ts:32`) : un autre calcul. Le schéma de l'outil de l'assistant `lire-dossier-client.ts:22` (`z.string().uuid()`) décrit l'argument au modèle : laissé.

## La revue indépendante

Le skill `revue-des-oublis`, un agent qui ne voyait ni la conversation ni mes conclusions, sur le diff de la suite (`ee9057bfe..HEAD`). Douze trouvailles ; chacune relue dans le code avant d'être corrigée ou écartée. Son rapport entier n'entre pas dans le dépôt ; ce qu'elle a lu pour chacune est dans la première colonne.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| 1. les cartes d'une sortie face à une facture entrée aux achats : `pour-mon-comptable.ts:521-525`, `git grep -n "carteDeLaLigne(" -- src` | une facture entrée aux achats ne se proposait plus à aucune ligne : payée à plus de cinq jours ou d'un autre montant (un escompte), elle restait à justifier pour toujours | corrigé : `facturesRecuesLibres` l'offre tant qu'aucune ligne ne paie son achat et qu'il n'est pas payé en espèces, et la ligne qui la prend paie l'achat (`relierTicket`). `npx tsx scripts/test-sans-banque-la-suite-db.ts` : 2 rouges avant, 27 verts après ; S12 ; vu à l'écran (« Joindre la facture ») |
| 2. « Reprendre celle que dit la pièce » sur une ligne : `pour-mon-comptable.ts:292`, `:762`, `sed -n 164,176p scripts/test-sans-banque-la-suite-db.ts` | la ligne lisait la catégorie au ticket, pas chez elle : la reprendre ne la rendait pas | corrigé : `relierTicket` copie la catégorie du ticket sur la ligne qui n'en a pas, la lecture ne repasse plus par le ticket ; le test de la station étendu, rouge puis vert ; S13 |
| 3. le compte d'une facture de partenaire : `categories-comptables.ts:99`, `dossier-du-comptable.ts:113`, `git grep -n '"autre"' -- src/lib/achat-tva.ts src/lib/categories-comptables.ts` | déduite dans Ma TVA, écrite TTC au 471 sans TVA | écarté, d'avant le lot : relu `categories-comptables.ts:99` (`aClasser`, `tva: null`), tout ticket « Autre » s'écrit ainsi. À toi ou à ta comptable, dans `TODO.md` |
| 4. une facture sans ses deux totaux : `fournisseurs/actions.ts:301-308`, `git grep -n "poserTotauxDuDevisRecu(" -- src` | elle n'entre nulle part, et aucun geste ne les tape | à toi : un geste neuf se dessine d'abord ; relu `git grep -n "poserTotauxDuDevisRecu(" -- src` : 1 appel, le dépôt. Dans `TODO.md` |
| 5. le jour d'une pièce reçue : `schema.ts:4810`, `git grep -n -i "timezone" -- src/server/db drizzle/*.sql` | `recu_le` et `releve_le` prenaient le jour du serveur (UTC) | corrigé : `drizzle/0249_jour_d_une_piece_recue.sql`, le jour de Paris. `npx tsx scripts/test-jour-d-une-piece-recue-db.ts` : 0 sur 2 avant, 2 sur 2 après ; S14 |
| 6. le mot « ticket » : `[periode]/page.tsx:67`, `CarteARegarder.tsx:505`, `git grep -n '"ticket-tva"' -- src` | « ticket » dit d'une facture : la carte du Check up, le relevé, l'export | corrigé : `motDesPieces` (`src/lib/achat-tva.ts`), le mot du relevé, la clé de l'export ; `test-achat-tva`, `test-export-entreprise` 12 ; vu : « Plusieurs pièces du même montant. Laquelle ? » |
| 7. la photo reprise : `achats-tva.ts:540`, `git grep -n "insert(fichiersAPurger)" -- src/server/repositories` | l'ancienne photo restait au stockage ; la photo d'un ticket déjà saisi passait par une lecture d'IA jetée | corrigé : l'ancienne part dans `fichiers_a_purger` (`joindrePhotoAchat`) ; `rangerPhotoSeuleAction` range sans lire. `test-sans-banque-la-suite-db` : 0 lecture pour la photo seule, 1 pour le scan |
| 8. l'Excel et le PDF : `excel-du-dossier.ts:92`, `grep -n '"Ligne de banque"\|"Paiement"' src/lib/excel-du-dossier.ts src/server/pdf/dossier-comptable-pdf.ts` | l'Excel ne disait ni « Paiement » ni l'apport, que le PDF dit | corrigé : `colonneDuPaiement`, `libelleAvecLApport` lues par les deux. `test-dossier-trois-fichiers` 30 sur 31 avant, 31 après ; S15 ; `test-dossier-comptable-pdf` 28 |
| 9. la mémoire : `git diff --stat ee9057bfe..HEAD -- '*.md'`, `git grep -n -E '\b(achatFige\|ticketFige)\b'` | rien d'écrit pour la suite, et trois renvois vers des noms disparus | corrigé : `ARCHITECTURE.md` §748 et les trois renvois (`git grep -n -E '\b(achatFige\|ticketFige)\b' -- ARCHITECTURE.md` : 0), `HANDOVER.md`, `TODO.md`, `CHANGELOG.md` ; `node scripts/verifier-memoire.mjs` vert |
| 10. les écrans : `npm run niveau \| grep "Écrans atteints"` | 3 écrans regardés sur 87, sans raison pour les autres | fait : sept écrans ouverts au commit `55e55432e` par `npm run voir` et un parcours Playwright du compte d'essai, les autres dits (section « Les écrans regardés ») ; un oubli trouvé chez ta comptable (ci-dessous) |
| 11. la ligne « moyens d'effacer » : `git grep -n 'devisRecus' -- src \| grep -i 'delete' \| wc -l` | la commande rendait 12 lignes, le document écrivait 0 | corrigé : la commande vise les écritures, `git grep -nE "(update\|delete)\((devisRecus\|societesAchat)\)" -- src` : 3, aucune n'efface |
| 12. les doublons : `git grep -n "function PayePar\|UN_IDENTIFIANT\|const UUID" -- src` | deux composants `PayePar` ; une troisième forme du contrôle d'identifiant | corrigé : `estUnIdentifiant` (`src/lib/identifiant.ts`), puis ses 24 copies fondues ; `PayeParDeroulant` ; `docs/doublons-et-rustines.md` (« Sécurité ») fermé ; `npx tsx scripts/test-pas-de-doublon.ts` vert |
| après la revue, la session : ses corrections rejouées, `npx tsx scripts/test-roles-capacites-db.ts`, `test-ecritures-declarees.ts`, `test-dossier-sans-banque-db.ts` | trois rouges nés des corrections : la garde de facturation glissée dans un chemin privé, une action neuve qui ne disait pas pourquoi elle ne déclare rien, une suite qui lisait l'ancien nom de colonne ; et la liste des actions gardées de Ma TVA, écrite à la main, qui en oubliait sept | corrigé : la garde dans chaque action (`src/app/termines/tva/actions.ts`), la raison écrite, la suite lit la règle ; la liste se relève dans le fichier (`test-roles-capacites-db.ts`), S16. Les trois rejouées vertes |
| après la revue, la session : les écrans, `/comptable/<jeton>` | chez ta comptable, la colonne s'appelle « Ligne de banque » au-dessus d'un ticket sans banque, et son paiement n'y paraît pas | à toi : ce qu'elle voit change, une planche d'abord (`Verification.tsx:292`) |
| ce qu'elle n'a pas pu vérifier | le fuseau de la base en production ; le rendu des écrans et des suites navigateur ; un balayage des fichiers orphelins hors de la file ; la vérification d'une facture chez sa comptable (`Verification.tsx:748-772`) ; le décompte de la lecture d'IA d'une photo seule | le fuseau : 0249 écrit le jour de Paris en toutes lettres (`AT TIME ZONE 'Europe/Paris'`), quel que soit le réglage de la base, et la suite le joue sous deux fuseaux extrêmes (`test-jour-d-une-piece-recue-db.ts`). Les écrans : regardés ; les suites navigateur : dans la batterie. Les orphelins : `retention.ts` pas lu, la correction passe par la file comme les autres effacements. La facture chez elle : pas regardée, jointe à la question de sa colonne. La lecture d'IA : sans objet, `rangerPhotoSeuleAction` ne lit plus |

## La mesure

- trouvé par la revue : 12
- trouvé par la batterie : 2 (le mode d'emploi, venu du lot ; le PDF, venu de `main`)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| quoi | qui |
|---|---|
| chez ta comptable, la colonne « Ligne de banque » d'un ticket sans banque, et son paiement qui n'y paraît pas (`Verification.tsx:292`) | toi : je te propose « Paiement » en tête, et « Payé par carte » sous le nom du ticket, comme au PDF ; ~~une planche d'abord~~ dessinée le 22 décembre, à choisir (`appli/soignee/sans-banque-quatre-choix.html`) |
| une facture aux totaux non lus, ou sans TVA : aucun geste pour les taper (revue point 4) | toi : ~~une planche d'abord~~ dessinée le 22 décembre, à choisir (même planche) |
| une facture de partenaire, comme tout ticket « Autre », déduite dans Ma TVA et écrite TTC au 471 sans TVA (revue point 3) | toi ou ta comptable : la question 11, rédigée le 22 décembre (`appli/soignee/questions-au-comptable.html`) |
| une facture payée d'un autre montant : le FEC prend la TVA au prorata du payé, Ma TVA celle de la pièce | ta comptable : laquelle fait foi ; la question 10, rédigée le 22 décembre (même document) |
| au relevé, « Sans ticket » sous un virement qui attend une facture (`[periode]/page.tsx:135`, d'avant le lot) | toi : « Sans facture » sous un virement, si tu veux ; dessiné le 22 décembre, à choisir (même planche) |
| la même facture déposée sur la fiche ET photographiée dans Ma TVA compte deux fois : rien ne repère un achat en double, ni avant ni après ce lot | toi : un avertissement au dépôt (« déjà dans Ma TVA ? ») se dessine d'abord ; dessiné le 22 décembre, à choisir (même planche) |
| la date imprimée de la facture, plutôt que celle du dépôt | toi : il faut la faire lire par l'IA |
| ~~les numéros de migration~~ tranché à la fusion de `main` (`b660f6804`), qui a reçu `0243_sens_des_pieces_verifie` et `0244_heures_des_rappels` : `npx tsx scripts/test-numeros-migrations.ts` refuse deux numéros neufs pareils et dit de renommer celle qui n'est pas sur `main`. `0244_moyen_d_un_achat` devient `0250_moyen_d_un_achat` (le numéro libre au-dessus de `main` et des branches actives) ; 0245 à 0249 ne lisent rien de sa colonne (`grep -ln moyen drizzle/024[5-9]*.sql` : 0), l'ordre reste juste ; sa suite devient `test-migration-0245-0246-0250-base-habitee`. Mes paragraphes d'`ARCHITECTURE.md` deviennent §747 et §748 (`main` porte §743 et §746, les branches actives §742, §744, §745) | fait |
| la seconde batterie, puis `main` | toi : ton « oui » ; la première a été jouée sur ton « oui » d'une seule batterie à la fin |
