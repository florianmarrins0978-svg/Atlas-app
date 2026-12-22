# Une batterie pour les sessions 1, 5, 6, 8 et la 2 : les acomptes et les annulations réunis

22 décembre 2026, au soir. Les lots des sessions 1, 5, 6 et 8 et celui des
acomptes, mesurés ensemble sur `main`.

## La demande

*« Prend avec toi la 5, 8,1, et la 6 joue une batterie pour vous 4 et n'oublie rien je ne veux pas rejouer de batterie Pask une session n'a pas tout coder ou a oublier de corriger qlqc »*

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Session 1 (mise en page devis et facture, `claude/pensive-allen-yv7gm8`) | **Déjà sur `main`** : la batterie commune de 21 h l'y a mise ; sa branche n'a aucun commit que `main` n'a pas | rien : rien à reprendre | `git merge-base --is-ancestor origin/claude/pensive-allen-yv7gm8 origin/main` |
| Session 6 (quatre choix sans banque, `claude/charming-cori-10kc7n`) | **Déjà sur `main`**, sauf son dernier commit : une ligne de `TODO.md` qui disait le lot « en attente », que `main` dit déjà livré. **Écarté** : il aurait remis une ligne fausse | rien | `TODO.md` de `main`, ligne « quatre-choix-sans-banque » |
| Session 8 (heures des rappels, `claude/zen-johnson-74d5i5`) | **Déjà sur `main`** (migration 0244, `de2b16ad7`) | rien | `drizzle/0244_heures_des_rappels.sql` |
| Session 5 (les annulations sur le PDF et chez la comptable, `claude/fervent-feynman-km6qo1`) | **Fusionnée** avec les acomptes | voir la ligne suivante | |
| Un acompte qu'aucune facture n'a repris, annulé après l'arrêt | **Défaut trouvé à la fusion, corrigé à la racine** : il s'annule sous son devis (0255), et le registre du lot 5 lui cherchait une facture. Le PDF du dossier et les deux écrans de la comptable tombaient sur « La facture … manque au dossier ». Une annulation dit désormais si sa pièce est son devis (`surSonDevis`), lu dans la base par la facture qu'elle lie, pas par le numéro, qu'un devis peut partager avec une facture : ni reste dû, ni facture à ouvrir | le « Reste dû » et la pastille « Facture » d'une annulation sous son devis | `src/lib/annulations-au-registre.ts`, `src/server/repositories/ecritures-correctives.ts`, `src/lib/acces-comptable.ts`, `src/app/comptable/[jeton]/lignes-a-verifier.ts`, `src/app/comptable/[jeton]/Verification.tsx`, `src/server/pdf/dossier-comptable-pdf.ts` |
| La facture d'acompte, sur l'allure de la facture | **Corrigé à la fusion avec `main`** : `main` a donné à la facture sa propre allure (0253) ; la facture d'acompte prenait l'allure d'avant | l'appel sans document, qui ne compilait plus | `src/server/repositories/factures-d-acompte.ts` |
| ARCHITECTURE | Les paragraphes des acomptes deviennent §760 à §762, après ceux de `main` ; leurs renvois suivent | les anciens numéros §756 à §758 des acomptes | `ARCHITECTURE.md`, `HANDOVER.md`, `docs/lot-acomptes-tva.md`, `docs/lot-acompte-justifie-la-ligne.md` |
| Le libellé d'un moyen de paiement | **Une seule règle** : `moyenDuReglement` (lot 5) sert « Règlement » et « Acompte » | le `switch` en double de `reglementEnMots` | `src/lib/fec-import.ts` |

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| Les branches des quatre sessions, et ce qu'elles ont que `main` n'a pas | `for b in pensive-allen-yv7gm8 fervent-feynman-km6qo1 charming-cori-10kc7n zen-johnson-74d5i5; do git rev-list --count origin/main..origin/claude/$b; done` | 1 : 0 ; 5 : 6 ; 6 : 1 (la ligne de `TODO.md`) ; 8 : 0 |
| Les fichiers en conflit | `git diff --name-only --diff-filter=U`, aux deux fusions | 6 avec `main`, 3 avec la session 5 |
| Les appelants de `allureDesDocuments` | `git grep -n "allureDesDocuments(" -- src` | 6, dont la facture d'acompte, la seule sans document |
| Ce qui lit le reste dû d'une annulation | `git grep -n -E "(a\|n)\.reste\b" -- src/lib/annulations-au-registre.ts src/server/pdf/dossier-comptable-pdf.ts 'src/app/comptable/[jeton]/lignes-a-verifier.ts' src/lib/acces-comptable.ts src/server/repositories/verification-comptable.ts` | 6 lignes dans 4 fichiers, toutes traitées (la commande d'abord écrite en sortait 9, dont 4 lisaient le reste des ventes : revue, trouvaille 8) |
| Ce qui lit les annulations (`lireLesCorrections`) | `git grep -n "lireLesCorrections\|correctionsDeLEntreprise" -- src` | 14 lignes, dont `reponsesALArret` (`pour-mon-comptable.ts`), qui reconnaissait l'acompte par `acompteHt` (revue, trouvaille 3) |
| Les écrans que le niveau rend | `npm run niveau` | 7 écrans ; regardés : le lien de la comptable (`npm run voir -- /comptable/<jeton> --large`) et le PDF du dossier (`pdftotext`), sur un acompte annulé sous son devis ; les autres, par les suites navigateur de la batterie |
| Ce qui emploie les deux types d'annulation | `git grep -n "AnnulationDuDossier\|AnnulationAuRegistre" -- src` | 13 lignes hors leur fichier |
| Ce qui construit une `Correction` | `git grep -ln "acompteHt:" -- src scripts appli` | 7 fichiers, chacun porte `surSonDevis` ou le lit de la base |
| Le libellé d'un moyen | `git grep -n "reglementEnMots(\|moyenDuReglement(" -- src` | 6 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui a été joué |
|---|---|---|---|
| `surSonDevis` | toute annulation qui ne nomme pas une facture : seule l'écriture d'un acompte non repris le fait (`annulerApresLArretDans`, `paiements-facture.ts`) | le registre du PDF, l'espace et le lien de la comptable, `encaisseDuDossier` (qui ne lit que le montant) | `test-ecritures-correctives.ts` (cas neuf, et un devis qui partage le numéro d'une facture), `test-tva-d-un-acompte-db.ts` (sous `atlas_app` : l'annulation se lit sous son devis et le dossier se compose), `test-annulations-chez-la-comptable-db.ts` (le lien), `test-acces-comptable.ts` (le cabinet) |
| `reste: number \| null`, `ouvre: string \| null` | le PDF, `annulationsALire`, `rangsDuDossierEnCours` | `Verification.tsx`, `RangsDuCabinet.tsx` (qui lisait déjà `null`), sortis par `git grep -n "AnnulationALire\|RangDuCabinet" -- src/app` | `npx tsx scripts/test-acces-comptable.ts`, `npx tsx scripts/test-annulations-chez-la-comptable-db.ts` ; les écrans : `test-annulations-chez-la-comptable-e2e.ts`, dans la batterie |
| La facture d'acompte sur l'allure de la facture | les six appelants d'`allureDesDocuments` : chacun nomme son document | `faireLaFactureDAcompte` | `test-facture-d-acompte-db.ts`, `test-fermeture-compte-db.ts` |
| Les renvois d'ARCHITECTURE | `grep -n "§75[678]"` dans les fichiers du lot | la documentation, sortie par `git diff $(git merge-base HEAD origin/main) HEAD \| grep -E "^\+.*§75[678]"` | relu ligne à ligne, et `node scripts/md-en-page.mjs` sur les deux documents ; aucune suite n'y renvoie : pas vérifié par une suite |

## La revue indépendante

Le skill `revue-des-oublis`, sur la fusion entière (`origin/main...HEAD`).

| Cherché | Trouvé | Ce que la session en a fait |
|---|---|---|
| La facture reconnue par son numéro : `git grep -nE "=== c\.facture\|=== a\.facture" -- src` | 1. `src/lib/annulations-au-registre.ts:115` remettait sur une facture de même numéro l'acompte retiré depuis, sous son devis | **Corrigé** (`!c.surSonDevis`, même ligne) ; `npx tsx scripts/test-ecritures-correctives.ts`, saboté rouge |
| Les lecteurs des annulations : `git grep -n "lireLesCorrections" -- src` | 3. `src/server/repositories/pour-mon-comptable.ts:363` reconnaissait l'acompte par `acompteHt`, vide pour une remise reprise, puis cherchait une facture au numéro du devis | **Corrigé** : `surSonDevis` (même ligne) ; le commentaire de la clé étrangère, faux depuis 0255, réécrit (`pour-mon-comptable.ts:383`) |
| La porte du lien : `sed -n 173,185p src/server/repositories/verification-comptable.ts` | 4. `verification-comptable.ts:181` ouvrait la facture qui porterait le numéro d'un devis annulé | **Corrigé** : seule une annulation qui a sa facture l'ouvre (`verification-comptable.ts:183`). Le cas sans homonyme est joué (`test-annulations-chez-la-comptable-db.ts`) ; **pas vérifié par une suite** avec un devis et une facture de même numéro : les formats des deux suites se règlent |
| Les noms : `git grep -n "nomsDesReglements\|lireLesNomsDesReglements" -- src`, `sed -n 540,552p src/server/repositories/paiements-facture.ts` | 2. Noté sur le chantier ou sur un brouillon, l'acompte retiré ne laisse aucune trace : le PDF et les écrans disaient « Règlement par chèque », le FEC « Annulation de l'acompte » | **Corrigé** : sous son devis, c'est un acompte, au registre (`annulations-au-registre.ts:93`) comme au FEC (`fec-import.ts:459`), un seul critère ; montage neuf `acompteSousSonDevisAnnule` ; `npx tsx scripts/test-annulations-chez-la-comptable-db.ts` 7 sur 7, saboté rouge deux fois |
| Ce que le FEC nomme : `git grep -n -i "facturesDAcompte" -- src/server/dossier-comptable.ts src/lib/zip-du-dossier.ts` | 5. La pièce d'un acompte au FEC est sa facture d'acompte, absente du registre, du .zip et des écrans | **Laissé ouvert, et dit** : la seconde moitié de la question 14 posée à sa comptable (`appli/soignee/questions-au-comptable.html`, q14) ; l'ajouter au registre compterait deux fois la vente (`registreDesVentes`, `dossier-du-comptable.ts:526`) |
| La mémoire : `git grep -n "surSonDevis" -- '*.md'` | 6. La règle de la fusion n'était écrite nulle part | **Écrite** : `ARCHITECTURE.md` §763 |
| Les écrans : `npm run niveau` comparé à `grep "voir --"` dans ce document | 7. Aucun écran regardé | **Regardés** : `npm run voir -- /comptable/<jeton> --large` (« Acompte par chèque », ni reste dû ni « Facture ») et `pdftotext` du PDF du dossier (même ligne, « Reste dû » vide) |
| Les listes : chaque commande des inventaires rejouée, `git grep -n "\.reste\b" -- … \| wc -l` | 8. « Ce qui lit le reste dû » rendait 9 lignes pour 5 ; la ligne des branches écrivait `<branche>` | **Corrigées** : les deux commandes réécrites dans « Les inventaires », rejouées (`git grep … \| wc -l` : 6) |
| ce qu'elle n'a pas pu vérifier : `src/server/repositories/pour-mon-comptable.ts:363` | si le cas de la trouvaille 3 arrive en vrai (un acompte sans facture, sa ligne de banque rangée, retiré) | lu : `src/server/repositories/paiements-facture.ts:585-597`, qui écrit `acompteHt` vide pour une remise reprise ; la correction ne dépend plus d'`acompteHt` ; pas joué par une suite |
| ce qu'elle n'a pas pu vérifier : `src/lib/exigibilite-tva.ts` | Ma TVA après le retrait d'un acompte annulé sous son devis | joué : `npx tsx scripts/test-tva-d-un-acompte-db.ts` (le dossier suivant rend au 44571 la TVA de l'acompte annulé) ; Ma TVA du mois du retrait : pas vérifié |


## La mesure

- trouvé par la revue : 8
- trouvé par le patron après livraison : 0

## La batterie

Jouée le 22 décembre 2026 de 22 h 03 à 23 h 34 (UTC), `npm run verifier:avant-livraison` : **267 suites navigateur sur 268, et 768 suites du dépôt sur 768**. Un rouge :
`test-annulations-chez-la-comptable-e2e.ts`, « en cours : la rangée compte l'annulation », qui lisait « 2 factures, 1 annulation » pour « 1 facture ».

- **La cause, lue en base et reproduite.** Le serveur des suites navigateur traverse la RLS (`scripts/verifier-avant-fusion.ts:134`), et `lireFacturesAvecPaiements` (`src/server/repositories/paiements-facture.ts:191-192`) s'en remet à elle pour l'entreprise. La facture en trop était `F2026-000003` de l'Atelier Démo, émise le jour même par une suite des acomptes (`psql … WHERE date_emission >= current_date - 29`). Seule, la suite passe (trois fois) ; jouée derrière `acompte-coche, acomptes-devis, acomptes-notes, acomptes-remise-main-doeuvre, ajouts-de-la-facture`, elle rougit de la même façon. Sous `atlas_app`, chez elle, la vente d'une autre entreprise n'entre pas : c'est ce que prouve `test-annulations-chez-la-comptable-db.ts`, vert dans la batterie.
- **La correction**, dans la suite et non dans le produit : le compte de la rangée se vérifie sur les rangs que la page montre (autant de « Facture n° » que la ligne en annonce, celle de M. Petit présente, celle de Mme Durand absente). Ce qu'elle a supprimé : le compte en dur « 1 facture », qui supposait une base sans autre vente du mois.
- **Rejouée** : la même séquence de six suites, 6 sur 6, la facture de démonstration toujours en base ; saboté (l'annulation comptée parmi les factures, `src/lib/acces-comptable.ts:361`), rouge ; rétabli.
- **Le même défaut ailleurs** : `grep -n "rangees\|en-cours" scripts/*-e2e.ts` ; les autres comptes de la page en cours sont sur le compte de démonstration, ou acceptent un nombre (`test-acces-comptable-e2e.ts:354`).

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| `main` : le rouge rejoué par `npx tsx scripts/verifier-ce-qui-a-bouge.ts`, puis la poussée | cette session, sur son « joue une batterie » |
| Question 14 : la pièce de l'acompte au FEC, et les factures d'acompte dans la liste des factures du dossier | sa comptable |
