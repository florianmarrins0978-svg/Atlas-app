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
| Les branches des quatre sessions, et ce qu'elles ont que `main` n'a pas | `git rev-list --count origin/main..origin/claude/<branche>` | 1 : 0 ; 5 : 6 ; 6 : 1 (la ligne de `TODO.md`) ; 8 : 0 |
| Les fichiers en conflit | `git diff --name-only --diff-filter=U`, aux deux fusions | 6 avec `main`, 3 avec la session 5 |
| Les appelants de `allureDesDocuments` | `git grep -n "allureDesDocuments(" -- src` | 6, dont la facture d'acompte, la seule sans document |
| Ce qui lit le reste dû d'une annulation | `git grep -n "\.reste\b" -- src/lib/annulations-au-registre.ts src/server/pdf/dossier-comptable-pdf.ts src/app/comptable/[jeton]/lignes-a-verifier.ts src/lib/acces-comptable.ts` | 5 lignes dans 3 fichiers, toutes traitées |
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

Le skill `revue-des-oublis`, sur la fusion entière (`origin/main...HEAD`) :
voir la section ci-dessous une fois la revue rendue.

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## La batterie

Pas encore jouée.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| La batterie (`npm run verifier:avant-livraison`), puis `main` | cette session, sur son « joue une batterie » |
| Question 14 : la pièce de l'acompte au FEC, et les factures d'acompte dans la liste des factures du dossier | sa comptable |
