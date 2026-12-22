# Sans banque, quatre choix : codés (22 décembre 2026)

## La demande

Sur la planche `appli/soignee/sans-banque-quatre-choix.html`, ses réponses du
22 décembre 2026, mot pour mot :

> Chez ta comptable B
> Le reste je valide les proposer
> POur en double la B Mai's faut d'abord sélectionner le mode de paiement avant de pouvoir la valider ou non

Puis, pendant le lot : *« Pas de batterie ! »*

« Le reste », ce sont les deux sujets qui n'avaient qu'une proposition :
« Facture illisible » et « Sans facture ».

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| 1. Chez ta comptable, B | **Codé.** Sur son écran de vérification (par le lien et dans son espace), la colonne s'appelle « Paiement » dès qu'un achat entré par sa seule pièce y est, et la ligne dit « Ticket Point P, payé par carte », « Facture Cedeo, payée à la banque le 03/12 », « Ticket Leroy Merlin, paiement non dit ». Le même nom sur l'attestation qu'elle signe et dans son « En cours » (revue, points 1 et 7) | l'en-tête « Ligne de banque » écrit en dur dans l'écran : il suit la règle du PDF et de l'Excel (`colonneDuPaiement`), qui prend maintenant un oui ou un non au lieu des lignes du PDF | `src/lib/pour-mon-comptable.ts` (`nomChezLeComptable`), `src/app/comptable/[jeton]/lignes-a-verifier.ts`, `Verification.tsx`, `src/lib/dossier-du-comptable.ts` |
| 2. Facture illisible | **Codé.** Sur la fiche du fournisseur, « Reçue le 22/12/2026. Totaux non lus. », et dessous « Taper les totaux » : la feuille d'un achat s'ouvre réduite au total TTC, au taux et à la TVA. Enregistrée, la facture porte ses totaux et entre à Ma TVA comme une facture lue, avec une copie de son fichier | la nature d'achat écrite deux fois (le dépôt et la feuille) : une seule règle, `natureDeLaRubrique` | `src/lib/achat-tva.ts` (`totauxATaper`), `src/app/reglages/fournisseurs/actions.ts` (`taperLesTotauxAction`), `FournisseursPartenaires.tsx`, `src/app/termines/tva/FeuilleAchat.tsx` |
| 3. Sans facture | **Codé.** Au relevé, un virement sans pièce dit « Sans facture » ; une carte garde « Sans ticket ». L'état d'une période dit « 3 à justifier », plus « 3 sans ticket » (revue, point 3) | le calcul du genre d'une ligne, écrit dans la carte seulement : une seule règle, `genreDeLaLigne`, que la carte et le relevé lisent | `src/app/termines/comptable/a-regarder.ts`, `src/app/termines/comptable/[periode]/page.tsx` |
| 4. En double, B, le paiement d'abord | **Codé.** Dans Ma TVA, sous l'achat né d'une facture déposée : « En double ? Le même montant que l'achat du 3 décembre. », « La même » ou « Une autre ». Tant que « Payé par » n'est pas dit dessous, les deux sont grisés et la phrase ajoute « Dites d'abord comment elle a été payée. » ; le serveur refuse par la même règle. « La même » retire l'achat en photo ; « Une autre » garde les deux, et la question ne revient plus. Deux achats déjà tenus (dans un dossier arrêté, ou payés par une ligne) ne la font pas poser (revue, point 6) | l'effacement d'un achat écrit dans la fonction qui le retire : `retirerLAchat`, que la croix et « La même » emploient | `drizzle/0254_achat_en_double.sql`, `src/lib/achat-en-double.ts`, `src/server/repositories/achats-tva.ts` (`trancherLeDouble`), `src/app/termines/tva/EnDouble.tsx` |

### Fait autrement que la planche, et pourquoi

- **Une facture sans TVA ne se tape pas** (la planche disait « Le taux couvre
  aussi une facture sans TVA »). Une facture lue sans TVA n'entre pas d'office
  à Ma TVA : rien ne dit si elle est autoliquidée ou d'un fournisseur en
  franchise (`tvaDeLaFacture`). Tapée, elle suit la même règle, avec la phrase
  « Une facture sans TVA se note dans Ma TVA, où l'autoliquidation se choisit. »
- **L'achat en photo qu'un dossier arrêté a déjà écrit ne se retire plus**
  (la règle de la croix depuis le 15 décembre). « La même » retire alors la
  facture, dont la TVA n'a compté nulle part : sa TVA ne compte qu'une fois,
  ce que la planche promettait. Les deux déjà écrits : refusé, avec « Les deux
  sont déjà dans un dossier ou payés par la banque. Dites-le à votre
  comptable. »
- **La question se pose sous la facture**, pas « sur l'achat le plus récent » :
  dans son exemple, c'est le même (déposée le 22) ; si la photo arrive après,
  la question reste sous la facture, parce que c'est elle qui reste et dont il
  doit dire le paiement d'abord.
- **La place de la planche est gardée** : la question, puis « Payé par »
  dessous. Seul le texte change tant que le paiement n'est pas dit.
- **Le relevé du patron** garde « Ticket Point P » : sa preuve dit déjà
  « Payé par carte » sous la ligne. Le nom B vit chez sa comptable, sur ses
  trois lecteurs : son écran, l'attestation qu'elle signe, son « En cours ».
- **Le PDF et le FEC gardent `titreDeLEntree`** : leur colonne « Paiement »
  dit déjà le moyen, le nom B le répéterait sur la même ligne.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| ce qui titre la colonne du paiement | `grep -rn "colonneDuPaiement(" src --include=*.ts --include=*.tsx \| grep -v "export function"` | 3 : le PDF, l'Excel, l'écran de sa comptable |
| les écrans de sa comptable qui lisent les lignes à vérifier | `grep -rln "lignesAVerifier(" src` | 2 écrans (le lien, son espace) et le fichier de la règle |
| ce qui nomme un ticket entré seul chez elle | `grep -rn "nomChezLeComptable(" src --include=*.ts --include=*.tsx \| grep -v "export function"` | 3 : ses lignes à vérifier, l'attestation (`verification-comptable.ts:390`), son « En cours » (`acces-comptable.ts:246`) |
| ce qui nomme encore une entrée par `titreDeLEntree` | `grep -rn "titreDeLEntree(" src --include=*.ts --include=*.tsx \| grep -v "export function"` | 2 : le relevé du patron, la rangée banque de son « En cours » ; plus le PDF et le FEC par leurs lignes |
| les endroits qui montent la feuille d'un achat | `grep -rn "<FeuilleAchat" src` | 4, dans 3 fichiers (Ma TVA, la carte d'une ligne, la fiche du fournisseur) |
| ce qui dit « Sans ticket » | `grep -rn "Sans ticket" src --include=*.ts --include=*.tsx` | 2 : la preuve du relevé (maintenant selon le genre) et un commentaire |
| ce qui dit « N sans ticket » d'une période | `grep -rn 'sans ticket\`' src` | 0 : « N à justifier » (`etatDeLaPeriode`, `etatDeLaCaseDuDossier`) |
| ce qui efface un achat de Ma TVA | `grep -n "deletedAt: new Date()" src/server/repositories/achats-tva.ts` | 1 : `retirerLAchat` |
| la minuscule d'un mot repris en phrase | `grep -rln "enMinuscule(" src \| grep -v capitale.ts` | 8 fichiers ; plus aucune copie (`test-une-seule-capitale`, qui rougit sur une copie remise) |
| les tables qui portent une entreprise, et l'export | `npx tsx scripts/test-export-entreprise.ts` (« AUCUNE table portant une entreprise n'est oubliée ») | 1 table neuve, `achats_distincts`, ajoutée à l'export |
| les fichiers d'écran touchés | `git diff --name-only origin/main -- 'src/app/**/*.ts' 'src/app/**/*.tsx'` et `git status --short src/app` | 13 (dont `EnDouble.tsx`, neuf) : Ma TVA, la fiche fournisseur, le relevé du mois, « Pour mon comptable », sa carte sur Terminés, la carte d'une ligne (`a-regarder.ts`, lue aussi par Mes dossiers), la vérification de sa comptable (lien et espace) |
| les écrans que le diff atteint | `npm run niveau` | 87 écrans, niveau 3 (« l'argent : facturation, TVA ») |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| `colonneDuPaiement` prend un oui ou un non | `grep -rn '"Ligne de banque"' src` : plus aucun en-tête écrit en dur | `grep -rn "colonneDuPaiement(" src` : le PDF, l'Excel, l'écran de sa comptable | `test-dossier-trois-fichiers` (les trois fichiers), `test-verification-comptable-e2e`, `test-acces-comptable-e2e` |
| `nomChezLeComptable` chez elle | `grep -rn "titreDeLEntree(\|titreDeLaPiece(l)" src` : trouvé par la revue, l'attestation et son « En cours » gardaient l'ancien nom ; ils lisent la même règle | `grep -rn "nomChezLeComptable(" src` : ses lignes à vérifier, l'attestation, son « En cours » | `test-acces-comptable`, `test-acces-comptables-db`, `test-dossier-sans-banque-db` (l'attestation, chaque moyen), `test-attestation-comptable-db`, `test-attestation-comptable-e2e` |
| `etatDeLaPeriode` dit « à justifier » | `grep -rn 'sans ticket' src` : `etatDeLaCaseDuDossier` lisait la même règle | `grep -rn "etatDeLaPeriode(" src` : « Pour mon comptable », la carte de Terminés | `test-pour-mon-comptable`, `test-dossier-sans-banque-db`, `test-pour-mon-comptable-e2e` |
| `enMinuscule`, une seule règle | `git grep -n "charAt(0).toLowerCase\|charAt(0).toLocaleLowerCase" -- src` : sept copies, toutes remplacées ; le même calcul, une chaîne vide reste vide | `grep -rln "enMinuscule(" src` : 8 fichiers | `test-une-seule-capitale`, `test-avoir`, `test-motif-avoir-lisible`, `test-ecritures-correctives`, `test-fec-au-hasard`, `test-documents-en-regle`, `test-attestation-lue`, `test-virement-en-mots`, `test-arrosage-postes`, `test-pdf-du-plan-arrosage`, `test-dossier-comptable-pdf`, `test-zip-du-dossier`, `test-registre-entreprises`, `test-jour-du-patron`, `test-photos-debout-pdf` |
| `genreDeLaLigne` | `grep -rn "Sans ticket" src` : la preuve du relevé seule | `grep -rn "genreDeLaLigne(" src` : la carte d'une ligne et le relevé | `test-pour-mon-comptable-e2e` (« Sans facture » sous un virement, « Sans ticket » sous une carte) |
| `natureDeLaRubrique`, `totauxATaper`, `taperLesTotauxAction` | `grep -rn "natureDeLaRubrique(\|totauxATaper(" src` : le dépôt et la feuille tapée lisent la même nature ; `totauxATaper` ne lit plus que les totaux | `grep -rn "taperLesTotauxAction\|totauxATaper" src/app` : la fiche fournisseur | `test-sans-banque-la-suite-db`, `test-sans-banque-la-suite-e2e`, `test-fournisseurs-devis-e2e` |
| la feuille d'un achat en mode facture | `grep -rn "<FeuilleAchat" src` : les deux autres montages passent sans `facture` | `grep -rln "<FeuilleAchat" src` : Ma TVA, la carte d'une ligne, la fiche fournisseur | `test-autoliquidation-e2e`, `test-montants-tapes-e2e`, `test-sans-banque-la-suite-e2e` |
| `retirerLAchat`, `trancherLeDouble`, `achatsEnDouble`, migration 0254 | `grep -n "deletedAt: new Date()" src/server/repositories/achats-tva.ts` : un seul effacement ; la question et le refus lisent le même « tenu » (`estTenu`, `achatARetirer`) | `grep -rn "achatsEnDoubleDeLaPeriode\|trancherLeDouble" src` : Ma TVA | `test-sans-banque-la-suite-db` (sept essais « En double »), `test-sans-banque-la-suite-e2e`, `test-achat-hors-periode-e2e`, `test-export-entreprise` |

## La revue indépendante

Le skill `revue-des-oublis`, un agent qui ne voyait ni la conversation ni mes
conclusions : quatorze trouvailles. Chacune relue dans le code, puis corrigée
ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les appelants de l'attestation (`git grep -n "contenuDeLAttestation("`, `Attestation.tsx:90`, `verification-comptable.ts:390`) | 1. l'aperçu de l'attestation lisait le nom B, le PDF signé `titreDeLEntree` : deux noms pour la même ligne | **corrigé** : vrai, lu à `verification-comptable.ts:390` (`libelle: titreDeLEntree(l)`) ; il lit `nomChezLeComptable` ; le point « l'attestation, à toi de trancher » disparaît |
| `sed -n 58,61p src/lib/achat-tva.ts` et la suite (`test-sans-banque-la-suite-db.ts:440`, Terrassement Roux 800/800) | 2. `totauxATaper` disait « Totaux non lus » d'une facture lue sans TVA | **corrigé** : vrai, `achatDeLaFacture` rend `null` sans TVA (`achat-tva.ts:59`) ; `totauxATaper` ne lit plus que les deux totaux, l'action refuse « Ses totaux sont déjà connus. », un essai sur 800/800, et vu sur sa fiche (« 800,00 € TTC ») |
| `git grep -n "sans ticket" -- src` | 3. « 3 sans ticket » comptait aussi le virement qui attend sa facture | **corrigé** : vrai, `ligneAJustifier` compte toute ligne sans pièce ; « 3 à justifier » (`pour-mon-comptable.ts`, `etatDeLaPeriode`), vu sur Terminés et « Pour mon comptable » |
| `sed -n 426,434p "src/app/comptable/[jeton]/Verification.tsx"` | 4. sa vérification disait « le 12 juin à la banque » d'un ticket entré seul | **corrigé** : vrai, lu à `Verification.tsx:432` ; « à la banque » seulement pour une ligne de banque, vu dans son panneau (« 12 juin 2025, matériel ») |
| `grep -o 'data-phrase="B : Ma TVA[^"]*"' appli/soignee/sans-banque-quatre-choix.html` | 5. la question se pose sous la facture, pas sous l'achat le plus récent | **écarté** : la planche dit « l'achat le plus récent » ; dans son exemple c'est la facture (déposée le 22) ; ailleurs, c'est elle qui reste et dont il dit le paiement d'abord. Écrit dans « Fait autrement », lu `src/lib/achat-en-double.ts:8` |
| `sed -n 655,673p src/server/repositories/achats-tva.ts` | 6. les deux achats déjà tenus : la question restait pour toujours, toute réponse refusée | **corrigé** : vrai ; `achatsEnDouble` ne la pose plus (`estTenu`, la règle du refus), un essai (« Atelier Double Tenu »), le refus gardé |
| `sed -n 240,246p src/lib/acces-comptable.ts` | 7. son « En cours » nommait un ticket entré seul par `titreDeLaPiece` | **corrigé** : vrai ; `acces-comptable.ts:246` prend le nom B pour un ticket entré seul, la rangée banque garde le sien ; `test-acces-comptable` suit |
| `git grep -n 'charAt(0).toLocaleLowerCase' -- src` | 8. la minuscule d'un mot repris en phrase, recopiée, dont ma copie dans `nomChezLeComptable` | **corrigé** : `enMinuscule` dans `src/lib/capitale.ts`, et le même défaut ailleurs (`git grep -n "charAt(0).toLowerCase"`, sept copies) ; la garde de `enCapitale` refuse désormais une copie de la minuscule, vue rouge sur une copie remise dans `avoir.ts` |
| `a-regarder.ts:63` contre `categorieDeLaLigne` (`pour-mon-comptable.ts:270`) | 9. `genreDeLaLigne` ressemble à `categorieDeLaLigne` | **écarté** : le mot suit le bouton de la même carte (`carteDeLaLigne`, `a-regarder.ts`), raison de la planche ; sur une ligne sans pièce, `justification` est nulle et les deux se réduisent à `ressembleAUnVirement` |
| `scripts/garde-tirets.mjs` et la lecture de `achats-tva.ts` | 10. le commentaire de `supprimerAchatTva` était resté au-dessus de `retirerLAchat` | **corrigé** : remis au-dessus de sa fonction (`achats-tva.ts`, `supprimerAchatTva`) |
| les huit commandes des inventaires, rejouées (`git diff --name-only`, `grep -rn`) | 11. « écrans touchés » donnait 4, la commande 6 ; la ligne des tables sans nombre | **corrigé** : chaque liste refaite par sa commande (`git diff --name-only origin/main -- 'src/app/**'` : 13 fichiers), chaque ligne avec son nombre |
| `npm run voir` cherché dans le document | 12. rien ne disait que les écrans avaient été regardés | **corrigé** : « Les contrôles » dit lesquels et comment ; captures dans `/tmp/atlas-vu/quatre-choix` et `/tmp/atlas-vu/quatre-choix-revue` |
| `git grep -n "sans-banque-quatre-choix"`, `git grep -n colonneDuPaiement -- '*.md'` | 13. mémoire périmée : `docs/lot-sans-banque-la-suite.md` (« à choisir »), `appli/essais.html` (« Rien n'est codé »), `HANDOVER.md`, `ARCHITECTURE.md` | **corrigé**, et le même défaut à côté : la planche « Sans banque, la suite » disait aussi « Rien n'est codé » (`appli/essais.html`) |
| `ls docs/lot-quatre-choix-sans-banque.*`, `git grep -n "0254" -- ARCHITECTURE.md` | 14. la page du document et le paragraphe d'`ARCHITECTURE.md` manquaient | **corrigé** : `ARCHITECTURE.md` §759, et `node scripts/md-en-page.mjs docs/lot-quatre-choix-sans-banque.md` |
| ce qu'elle n'a pas pu vérifier | aucune suite jouée (c'est interdit à la revue) ; aucun écran ouvert, « Totaux non lus » sans TVA, « à la banque » et « N sans ticket » tirés du code | joué depuis : les suites de « Les contrôles » (`test-sans-banque-la-suite-db`, les dix suites navigateur), et les trois écrans regardés par la capture (`/tmp/atlas-vu/quatre-choix-revue`) |

## La mesure

- trouvé par la revue : 14 (12 corrigés, 2 écartés avec leur raison)
- trouvé par le patron après livraison : 1 (le 22 décembre 2026 : le même ticket scanné deux fois ne demande pas « En double ? » ; le lot ne comparait qu'un achat né d'une facture déposée, et n'avait pas cherché deux tickets ; `docs/lot-ticket-en-double-et-paye-par.md`)

## Les contrôles

Tous joués sur ce lot, après les corrections de la revue, base montée
(`source scripts/monter-base-locale.sh`), jamais deux à la fois.

- `npx tsc --noEmit` : propre. `npx eslint` sur les 38 fichiers TypeScript du lot : 0 erreur, 1 avertissement d'avant le lot (`<img>` dans `Verification.tsx`, déjà sur `main`).
- `npm run niveau` : **niveau 3** (« l'argent : facturation, TVA, devis ou
  règlements »), 48 fichiers, 87 écrans atteints ; exige
  `npm run verifier:avant-livraison`, la batterie entière : pas jouée pendant
  le lot, sur ta consigne « Pas de batterie ! » ; jouée le soir même avec deux autres
  lots, à ta demande, verte (`docs/lot-grand-ticket.md`, « La batterie commune »).
- **Un incident, de mon fait** : en écrivant cette section, une commande du
  texte, entre accents graves dans une écriture de fichier que le terminal a
  lue comme des commandes, a lancé `npm run verifier:avant-livraison` à
  10 h 31. Je l'ai arrêtée environ deux minutes plus tard : aucun verdict écrit
  (`.atlas-dernier-verdict.json` absent), aucun verrou laissé (`node
  scripts/verrou-batterie.mjs etat` : libre), aucun processus resté. Elle ne
  tournait que dans ce conteneur, sur ses bases d'essai : rien chez toi. Elle
  ne compte pas comme une batterie jouée.
- Les suites en base, toutes vertes : `test-sans-banque-la-suite-db` 36/36
  (sept essais « En double », dont la question qui ne se pose plus quand les
  deux sont tenus), `test-dossier-sans-banque-db` 35/35, `test-acces-comptable`
  33/33, `test-acces-comptables-db` 34/34, `test-attestation-comptable-db` 8/8,
  `test-attestation-comptable` 11/11, `test-dossier-trois-fichiers` 31/31,
  `test-dossiers-comptables-db` 39/39, `test-achats-par-la-piece` 19/19,
  `test-pour-mon-comptable` 65/65, `test-dossier-comptable-pdf` 28/28,
  `test-dossier-deux-mois-db` 16/16, `test-ecritures-correctives` 20/20,
  `test-virement-en-mots` 28/28, `test-zip-du-dossier` 9/9, et vertes :
  `test-export-entreprise`, `test-avoir`, `test-arrosage-postes`,
  `test-attestation-lue`, `test-documents-en-regle`, `test-fec-au-hasard`,
  `test-jour-du-patron`, `test-motif-avoir-lisible`, `test-pdf-du-plan-arrosage`,
  `test-photos-debout-pdf`, `test-registre-entreprises`.
- Les gardes du dépôt, vertes : `test-une-seule-capitale` (vue rouge sur une
  minuscule recopiée dans `avoir.ts`, puis le fichier rendu), `test-couches`,
  `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-pas-de-pansement`,
  `test-chartes-lisibles`, `test-numeros-migrations`, `test-nom-cause`,
  `test-aucune-fleche`, `test-chiffre-dans-la-case`, `test-aucun-tiret`, et
  les tirets des 49 fichiers du lot (`tiretsDuLot`, la règle du garde de
  `main`) : 0. `garde-tirets` et `garde-doublons`, que je croyais avoir joués,
  sont des crochets qui lisent leur entrée : lancés seuls, ils ne vérifient
  rien ; ils ne comptent pas ici.
- Les mutations, chacune rouge comme attendu puis le code rendu : sans la garde
  du paiement, 3 rouges ; sans le filtre des paires distinctes, 1 rouge ; en
  retirant toujours l'autre achat, 1 rouge (le dossier arrêté).
- Les suites navigateur du lot, **10 sur 10** (80 essais) :
  `test-sans-banque-la-suite-e2e` 14/14, `test-pour-mon-comptable-e2e` 15/15,
  `test-verification-comptable-e2e` 15/15, `test-acces-comptable-e2e` 16/16,
  `test-attestation-comptable-e2e` 7/7, `test-autoliquidation-e2e` 4/4, et
  vertes : `test-fournisseurs-devis-e2e`, `test-montants-tapes-e2e`,
  `test-achat-hors-periode-e2e`, `test-assistant-joint-le-devis-e2e`.
- **Après la fusion de `main`** (`6e9433ec5`, dont « une connexion sert une
  requête à la fois » ; aucun fichier de code en commun avec le lot,
  `comm -12` des deux diffs) : `npx tsc --noEmit` propre, et rejouées vertes
  `test-sans-banque-la-suite-db`, `test-dossier-sans-banque-db`,
  `test-acces-comptables-db`, `test-attestation-comptable-db`,
  `test-export-entreprise`, `test-numeros-migrations`, `test-couches`,
  `test-pas-de-doublon`, `test-pas-de-code-mort`.
- **Les écrans regardés**, par le serveur que montent les suites (une capture
  jetable, effacée avant le commit ; `npm run voir` sert le dossier de la
  session, sur une autre branche que ce lot) : Ma TVA, « En double ? » grisé
  puis libéré par « Payé par » ; la fiche de Pépinière des Coteaux, « Totaux
  non lus » et la feuille réduite ; celle de Terrassement Roux, « 800,00 € TTC »
  sans « Totaux non lus » ; le relevé, « Sans facture » sous le virement et
  « Sans ticket » sous la carte ; la carte de Terminés et « Pour mon
  comptable », « 2 à justifier » ; chez sa comptable, sur téléphone et sur
  ordinateur, « Paiement » en tête, « Ticket Point P, payé par carte », et son
  panneau « 12 juin 2025, matériel », sans « à la banque ».
- **Pas regardés** : le PDF de l'attestation signée (la suite en base vérifie
  les noms qu'il reçoit, `dossierASignerParJeton`) et son « En cours » dans son
  espace (la suite `test-acces-comptable` vérifie la rangée qu'il affiche).

## Ce qui reste ouvert

| | Qui le tranche |
|---|---|
| une facture dont l'achat est retiré par « La même » (photo déjà écrite par un dossier arrêté) redevient proposable à une ligne de banque du même montant, comme une facture dont il a retiré l'achat à la croix | rien à trancher aujourd'hui ; dit ici pour qu'on ne le découvre pas |
| la date d'une facture déposée est celle du dépôt, pas celle qu'elle imprime (déjà dans `TODO.md`) | inchangé |
| ~~la livraison~~ : seconde batterie commune verte le 22 décembre 2026 (764 base, 266 navigateur, la connexion ; `docs/lot-grand-ticket.md`, « La batterie commune ») | faite : sur `main` le 22 décembre 2026 |
