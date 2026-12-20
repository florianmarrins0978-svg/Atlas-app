# La batterie commune des trois lots : les acomptes, la photo d'un devis, les petits défauts

Le 20 décembre 2026, sur la branche `claude/upbeat-allen-64a5tk`. Trois lots
réunis pour une seule batterie, à ta demande : celui de « Correction facture »
(les acomptes : `docs/lot-acompte-coche.md`, `docs/lot-solde-en-tuiles.md`,
`docs/lot-acomptes-notes.md`, `docs/lot-acquittee-brouillon.md`,
`docs/lot-acomptes-quatrieme-et-plafond.md`), celui de « *5* » (la photo d'un
devis : `docs/lot-photo-d-un-devis.md`) et le mien (les petits défauts et le
prix négatif : `docs/lot-petits-defauts.md`,
`docs/lot-prix-negatif-autres-ecrans.md`, `docs/lot-prix-negatif-devis.md`,
`docs/lot-exemples-pales.md`). Ce document dit ce que la rencontre a demandé,
ce que la revue a trouvé, ce qui a été trouvé en cherchant, et la batterie.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| prendre « Correction facture » | fait : `c2e2abede`, sa dernière poussée, est dans la branche ; la session a dit que rien d'autre n'était à prendre | `git log HEAD..origin/claude/tender-goodall-sskicv --oneline` : 0 commit |
| prendre « *5* » | fait : `3e8da6d7e` est dans la branche ; rien d'autre à prendre | `git log HEAD..origin/claude/awesome-keller-rn6vzc --oneline` : 0 commit |
| la migration 0237 prise deux fois | celle du total d'un achat devient 0240 ; celle des acomptes garde 0237 (jamais passée sur sa base) | `drizzle/0240_total_d_un_achat_jamais_negatif.sql` ; `scripts/test-numeros-migrations.ts` |
| les § pris deux fois | §729 et §730 des acomptes deviennent §734 et §735 ; §727 de la photo devient §736 ; remis dans l'ordre des numéros | `grep -n '^## §73' ARCHITECTURE.md` |
| l'acompte noté lisait son montant par `montantLu`, qui taisait le signe | il passe par `montantRecuAEcrire`, la règle de ses cinq autres portes | `src/server/repositories/paiements-facture.ts:951` ; `test-acomptes-notes-db` |
| « 1,50 € notés » et « Les 1,50 € en trop restent » s'écrivaient chacun à part | une seule écriture accordée (`sommeNotee`, `enTropARegler`) | `src/lib/rapprochement-bancaire.ts` ; `src/lib/virement-en-mots.ts` ; `test-virement-en-mots`, `test-rapprochement-bancaire` |
| l'année ou le mois d'un instant lu en temps universel | se lit chez toi (`moisDuPatron`), en base aussi (0241) : l'échéance de conservation d'une pièce du 1er janvier à 0 h 30 reculait d'un an | `src/lib/jour.ts` ; `drizzle/0241_echeance_au_jour_du_patron.sql` ; `test-conservation`, `test-fermeture-compte-db` |
| la revue indépendante : 10 trouvailles | 10 vraies, 10 corrigées | la section « La revue indépendante » |
| trouvé en cherchant le même défaut : 4 | 4 corrigés, chacun vu rouge puis vert | la section « Trouvé en corrigeant » |
| la batterie | **verte** : 742 suites base sur 742, 262 suites navigateur sur 262, la connexion derrière un proxy réussie | `npm run verifier:avant-livraison`, journal de la batterie (« ✅ Batterie complète au vert. », code 0) |

## Ce que la correction a supprimé

- `trimestreCourant` (`src/server/trimestre.ts`), sans appelant dans `src`, et
  son cas dans `scripts/test-factures.ts` : il était corrigé et testé au lieu
  d'être retiré.
- Trois copies de « l'année se tait si c'est celle d'aujourd'hui »
  (`src/lib/idees.ts`, `src/lib/ma-banque-en-mots.ts`,
  `src/app/termines/retours/ListeDesRetours.tsx`), remplacées par
  `anneeSiAutre`.
- Cinq lectures de l'année ou du mois par `jourIso(…).slice(0, 4)` ou
  `.slice(0, 7)`, remplacées par `moisDuPatron` ou `moisEnCours`.
- Deux copies de `joursEntre` (`pour-mon-comptable.ts`, `vehicules.ts`) et deux
  écarts écrits à la main (`echeanceProche`, `refusDeLAbsence`).
- `estJourReel` (`vehicules.ts`), `dateVraie` (`jours-d-ecole.ts`), le contrôle
  à la main de `attestation-lue.ts`, celui de `calendrier-ecole-lu.ts`, et
  `EST_UN_JOUR` (`absences-equipe.ts`) : une seule règle, `estUnJourValide`,
  déplacée du planning vers `src/lib/jour.ts`.
- Dans `test-agent-gestes`, le commentaire qui obligeait le cas des moyens de
  paiement à grouper ses deux propositions pour rester sous le plafond.

## Ce qui a été fait autrement, et pourquoi

- **Le compteur des numéros lit l'heure réelle, pas la date de la pièce.**
  J'avais d'abord fait suivre au numéro la date de la pièce. La passe des
  suites de la revue l'a fait tomber : une pièce datée de l'an dernier (seules
  les suites en posent) faisait repartir le compteur, et la suivante reprenait
  un numéro déjà pris (`test-franchise-plafond-db`, `test-mon-annee-db`, rouges
  sur « factures_entreprise_numero_uk »). Le compteur ne fait qu'avancer : il
  lit l'heure réelle, chez toi (`src/server/repositories/factures.ts`,
  `attribuerNumero`). Les suites fixent l'heure par le dernier paramètre.
- **Le limiteur de `test-agent-gestes`** : `TODO.md` proposait une entreprise
  par domaine de gestes. Un limiteur neuf par cas tient le même but (le budget
  ne dépend plus du nombre de cas) sans réécrire les trente-sept cas, par la
  porte que le limiteur réserve aux suites (`_forcerMagasinPourTests`).

## La demande

> Prend correction facture le *5 * avec toi et joue une batterie pour vous 3 n'oubliez rien ! Je veux une batterie

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot (les trois lots et la rencontre) | `git diff --name-only origin/main...HEAD \| wc -l` | 506 |
| migrations du lot | `git diff --name-only origin/main...HEAD -- drizzle \| grep -c '\.sql$'` | 5 (0237, 0238 et 0239 des acomptes, 0240 du total d'un achat, 0241 de l'échéance de conservation) |
| documents de lot touchés | `git diff --name-only origin/main...HEAD \| grep -cE '^docs/lot-[^/]+\.md$'` | 13 (ce document compris) |
| écrans atteints | `npm run niveau` | 94 |
| lectures UTC de l'année ou du mois dans `src`, relues une à une | `git grep -nE '\.getUTC(FullYear\|Month)\(\)' -- src \| wc -l` | 21 (aucune sur un instant : des jours posés à minuit ou à midi UTC, une période Stripe, un écart entre deux instants) |
| lectures de l'année ou du mois d'un instant hors de chez toi | `git grep -nE '(\b(maintenant\|aujourdHui\|instant\|depuis)\|new Date\(\))\.getUTC(FullYear\|Month)\(\)' -- src \| wc -l` | 0 |
| lectures à l'heure du serveur qui restent, chacune avec sa raison | `git grep -nE '\.get(FullYear\|Month)\(\)' -- src \| wc -l` | 4 (trois fichiers : `archive-zip.ts`, l'heure locale que le format ZIP demande ; `fiche-securite.ts` et `dossiers-arrosage.ts`, N ans ajoutés à un instant) |
| appels de `moisDuPatron` | `git grep -n 'moisDuPatron(' -- src \| grep -v '^src/lib/jour.ts' \| wc -l` | 13 |
| appels de `anneeSiAutre` | `git grep -n 'anneeSiAutre(' -- src \| grep -v '^src/lib/jour.ts' \| wc -l` | 3 |
| écritures de `jourLisible` (dont l'année se lit maintenant chez toi) | `git grep -n 'jourLisible(' -- src \| wc -l` | 43 |
| portes de `montantRecuAEcrire` | `git grep -n 'montantRecuAEcrire(' -- src/server \| wc -l` | 5 |
| appels de `joursEntre` | `git grep -n 'joursEntre(' -- src \| grep -v '^src/lib/jour.ts' \| wc -l` | 6 |
| appels de `estUnJourValide` | `git grep -n 'estUnJourValide(' -- src \| grep -v '^src/lib/jour.ts' \| wc -l` | 20 |
| contrôles « un jour qui existe » écrits à la main qui restent | `git grep -nE 'toISOString\(\)\.slice\(0, ?10\) === ' -- src \| wc -l` | 1 (`estUnJourValide` elle-même) |
| confirmations de `test-agent-gestes` | `grep -c 'await confirmer(' scripts/test-agent-gestes.ts` | 31 (au-dessus des 30 par minute du limiteur) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| l'année ou le mois d'un instant par `moisDuPatron` (conservation, période de TVA, crédits d'IA, franchise, services à la personne, Mon année, diagnostic, Mes données, l'exemple du numéro, Terminés) | `git grep -nE '\.getUTC(FullYear\|Month)\(\)' -- src` : 21, relues ; `git grep -nE 'jourIso\([^)]*\)\)?\.slice\(0, ?[47]\)' -- src` : 0 | `git grep -n 'moisDuPatron(' -- src` : 13 appels | `npx tsx scripts/test-jour-du-patron.ts`, `test-conservation`, `test-periode-tva`, `test-credits-ia`, `test-fermeture-compte-db` (rouges avant, verts après) ; la passe des 108 suites base qui importent les fichiers touchés (`passe-revue.sh`) : 106 vertes, les 2 rouges corrigés (la ligne suivante) |
| le numéro des factures, avoirs et devis lu chez toi, sur l'heure réelle | `git grep -nE '\.get(FullYear\|Month)\(\)' -- src` : 4, à l'heure du serveur avec leur raison | `git grep -nE 'attribuerNumero(Facture\|Devis)?\(' -- src` : 8 lignes, 3 définitions et 5 appels | `npx tsx scripts/test-numero-documents-db.ts` (le 1er janvier à 0 h 30 : rouge, puis vert) ; `test-franchise-plafond-db`, `test-mon-annee-db` (rouges sur la date de la pièce, verts sur l'heure réelle, rejoués deux fois) ; `test-avoirs-db` |
| la migration 0241 (`echeance_de_conservation` au fuseau de Paris) | `grep -n -i 'extract(year' drizzle/*.sql` : la seule en temps universel était celle de 0210, que 0241 remplace | `grep -rn 'echeance_de_conservation' drizzle/ src/` : 5 | `npx tsx scripts/test-fermeture-compte-db.ts` (la base dit 2038-12-31 pour le 31 décembre 23 h 30 UTC) ; pas vérifié : le fuseau des sessions de ta base (la ligne « ce qu'elle n'a pas pu vérifier ») |
| `anneeSiAutre` (l'année qui se tait) | `git grep -n 'getUTCFullYear' -- src/lib/jour.ts src/lib/idees.ts src/lib/ma-banque-en-mots.ts src/app/termines/retours` : 0 | `git grep -n 'jourLisible(' -- src` : 43 ; `anneeSiAutre(` : 3 | `npx tsx scripts/test-jours-sur-deux-lignes.ts` (rouge « 5 janvier 2027 », puis vert) ; `test-idees`, `test-ma-banque-en-mots` |
| la case « Noter un acompte » refuse « -50 » et reprend sa valeur (`useCaseQuiRefuse`, `champChiffreProps`) | `git grep -n 'onChange={(montant) => set' -- src/app` : 0 (la forme de la case d'avant) | `git grep -n 'useCaseQuiRefuse(' -- src` | `npm run test:e2e -- --seulement "test-acomptes-notes-e2e"` (rouge « '-50' !== '480' », puis vert) ; `npx tsx scripts/test-chiffre-dans-la-case.ts` |
| les jours perdus d'un changement de formule, au jour de chez toi (`joursEntre`) | `git grep -nE '86_?400_?000' -- src/lib` : relues ; quatre copies de l'écart fondues | `git grep -n 'joursEntre(' -- src` : 6 | `npx tsx scripts/test-changement-de-formule.ts` (rouge « 20 !== 19 », puis vert) ; `test-pour-mon-comptable`, `test-vehicules`, `test-absences-equipe` |
| `estUnJourValide` dans `jour.ts`, cinq copies retirées | `git grep -nE 'toISOString\(\)\.slice\(0, ?10\) === ' -- src` : 1 (elle-même) | `git grep -n 'estUnJourValide(' -- src` : 20 appels | `npx tsx scripts/test-vehicules.ts`, `test-attestation-lue`, `test-absences-equipe` (rouges sur « 2026-13-01 » : deux levaient, une absence passait pour trop longue ; verts après) ; `test-jours-d-ecole`, `test-calendrier-ecole-lu`, `test-planning-jour` ; la passe des suites qui importent ces fichiers (`passe-jours.sh`) |
| un limiteur neuf par cas dans `test-agent-gestes` | `git grep -n "_forcerMagasinPourTests" -- scripts` : les suites du seuil seules | `grep -c 'await confirmer(' scripts/test-agent-gestes.ts` : 31 | `npx tsx scripts/test-agent-gestes.ts` (rouge « Trop de tentatives » dans la passe, vert après) |
| `montantLu` remplacé par `montantRecuAEcrire` pour l'acompte noté | `git grep -n 'montantLu\b' -- src` : 0 | `git grep -n 'montantRecuAEcrire(' -- src/server` : 5 | `npx tsx scripts/test-acomptes-notes-db.ts`, `test-acompte-par-la-banque-db`, `test-banque-db` |
| `sommeNotee` et `enTropARegler` | `git grep -nE 'en trop restent\|\} notés' -- src` : relu, aucune écriture à la main | `git grep -nE 'sommeNotee\(\|enTropARegler\(' -- src` : 6 | `npx tsx scripts/test-virement-en-mots.ts` (28 sur 28), `test-rapprochement-bancaire` (18 sur 18), `test-accord` |
| `trimestreCourant` retiré | `git grep -n -w trimestreCourant` : 0 | aucun appelant dans `src` (`git grep -n -w trimestreCourant origin/main -- src`) | `npx tsx scripts/test-factures.ts` ; `npx tsx scripts/test-pas-de-code-mort.ts` |

## La revue indépendante

Faite par le skill `revue-des-oublis` sur les quatre commits de la rencontre
(`155d4bce5`, `e59270b5d`, `d602ef593`, `5aed41eeb`), avant les corrections
ci-dessous.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut que `moisDuPatron` : `git grep -nE '\b(maintenant\|aujourdHui\|instant\|depuis)\.get(UTC)?(FullYear\|Month)\(\)' -- src` | 1. le numéro des factures, avoirs et devis lit l'année et le mois à l'heure du processus (`factures.ts:167`, `:2547`, `devis.ts:58`) | corrigé : `moisDuPatron` dans `attribuerNumero`, `numeroSansLePrendre`, `attribuerNumeroDevis`, sur l'heure réelle (« Ce qui a été fait autrement ») ; `npx tsx scripts/test-numero-documents-db.ts`, rouge puis vert |
| la case de l'acompte noté : `grep -n 'useCaseQuiRefuse\|lireUnMontantTape' src/app/planning/AcomptesDuChantier.tsx` | 2. « -50 » reste affiché dans « Noter un acompte » et n'est refusé qu'au toucher d'une tuile | corrigé : `AcomptesDuChantier.tsx` emploie `useCaseQuiRefuse` (`champChiffreProps`) et éteint les tuiles ; `test-acomptes-notes-e2e`, cas « un montant négatif », rouge puis vert |
| le document du lot : `ls docs/batterie-commune-20-decembre.md`, `node scripts/verifier-memoire.mjs` | 3. le renvoi de `CHANGELOG.md:11` et `ARCHITECTURE.md` pointe dans le vide ; le nom ne répond pas à `MOTIF_DOCUMENT` | corrigé : ce document, `docs/lot-batterie-commune-20-decembre.md` ; les deux renvois changés (`grep -n 'batterie-commune-20' CHANGELOG.md ARCHITECTURE.md`) |
| `src/lib/jour.ts:66`, `:221` lus | 4. `jourLisible` et `joursSurDeuxLignes` lisent l'année d'aujourd'hui en temps universel | corrigé : `anneeSiAutre`, lue par `moisDuPatron` ; `test-jours-sur-deux-lignes`, rouge « 5 janvier 2027 » puis vert |
| la garde : `scripts/test-jour-du-patron.ts:200` lu | 5. la garde visait trois noms et les seules lectures UTC : elle comptait 0 quand 12 lignes lisaient hors de chez toi | corrigé : elle refuse `getUTCFullYear` ou `getUTCMonth` sur un instant et compte les lectures locales par fichier (`A_L_HEURE_DU_SERVEUR`) ; vue rouge sur l'état dégradé (`jour.ts:76`, `moteur.ts`), puis verte |
| les doublons : `git grep -nE 'jourIso\([^)]*\)\)?\.slice\(0, ?[47]\)' -- src` | 6. `moisEnCours` faisait déjà le calcul de `moisDuPatron`, et quatre copies à la main restaient | corrigé : `moisEnCours` passe par `moisDuPatron` ; la commande rend 0 |
| le code mort : `git grep -n -w trimestreCourant` | 7. `trimestreCourant`, sans appelant, corrigé et testé au lieu d'être retiré | corrigé : retiré avec son cas (`src/server/trimestre.ts`, `scripts/test-factures.ts`) |
| les pages : `grep -c 0237 docs/lot-petits-defauts.html` | 8. la page du lot des petits défauts disait encore 0237 | corrigé : page refaite (`node scripts/md-en-page.mjs docs/lot-petits-defauts.md`), la commande rend 0 |
| la mémoire : `grep -n -i acompte PROJECT_STATE.md`, `git grep -n 'montantRecuAEcrire(' -- src/server` | 9. `PROJECT_STATE.md` disait « sur sa branche » pour des lots réunis ici, sans entrée pour la rencontre ni pour les acomptes ; `HANDOVER.md` disait trois portes | corrigé : l'entrée de la batterie commune en tête de `PROJECT_STATE.md`, les cinq portes nommées dans `HANDOVER.md:26` |
| l'ordre : `grep -n '^## §73' ARCHITECTURE.md` | 10. §734 et §735 placés avant §732 et §733 | corrigé : remis après §733 ; `grep -n '^## §73' ARCHITECTURE.md` rend §730 à §736 dans l'ordre |
| ce qu'elle n'a pas pu vérifier | le fuseau du processus et celui des sessions de ta base ; l'état des branches distantes ; tsc, le lint et les suites ; l'écran du planning | tsc : `npx tsc --noEmit`, 0 erreur ; les suites : les passes et la batterie ci-dessous ; les branches : `git log HEAD..origin/claude/tender-goodall-sskicv` et `…awesome-keller-rn6vzc`, 0 commit ; l'écran : `test-acomptes-notes-e2e` et sa capture `acomptes-notes-negatif.png`, regardée. Le fuseau de ton espace et de ta base : pas vérifiable ICI (la ligne de « Ce qui reste ouvert ») |

## Trouvé en corrigeant

En cherchant le même défaut que la revue, quatre de plus, chacun vu rouge
puis vert :

1. **Le compteur des numéros sur la date de la pièce** (ma première correction
   de la trouvaille 1) : `test-franchise-plafond-db` et `test-mon-annee-db`
   rouges dans la passe ; corrigé, rejoué deux fois.
2. **Les jours perdus d'un changement de formule** comptés en temps universel :
   changé le 15 décembre à 0 h 30, 20 jours au lieu de 19
   (`src/lib/changement-de-formule.ts`, `joursPerdus`).
3. **Un treizième mois faisait lever deux lectures** d'une date (une date de
   véhicule tapée, une attestation lue), et une absence du treizième mois
   passait pour « trop longue » : une seule règle, `estUnJourValide`.
4. **`test-agent-gestes` au-dessus du limiteur** : un cas de mon lot et un cas
   de la photo, trente et une confirmations par minute pour trente permises.

## La batterie

`npm run verifier:avant-livraison`, sur ton « Je veux une batterie », jouée le
20 décembre de 18 h 03 à 19 h 24 (temps universel) sur `78a1f4f31`, le dossier
verrouillé du début à la fin. **Verte, du premier coup.**

| Étape | Résultat |
|---|---|
| types (`tsc`) | vert |
| lint | vert |
| atelier (base `atlas_test`) | vert |
| construction de l'appli | verte |
| mémoire du dépôt | verte (8 fichiers, 3 rappels) |
| fournisseurs d'IA | vert |
| suites base de données | **742 sur 742** |
| données de démonstration | vertes |
| suites navigateur | **262 sur 262** |
| connexion derrière un proxy, dans un vrai navigateur | réussie, et l'écran des chantiers s'affiche |

Ce qu'elle ne dit pas : la lecture d'une vraie photo par un vrai modèle (le
fournisseur d'essai ne lit pas d'image) et le fuseau de ta base (plus bas) ;
pas vérifiables ICI.

## Ce qui reste ouvert

- **Le fuseau de ton espace et de ta base** : pas vérifiable ICI. 0241 est juste
  si les sessions de ta base sont en temps universel ou à l'ouest de Paris (la
  fiche de ton espace le dira : `SHOW TimeZone`). Le code ne dépend plus du
  fuseau du processus.
- **Ce que les deux autres lots laissent ouvert**, inchangé : la vague 2 des
  acomptes (TVA de l'acompte, facture d'acompte) et leurs questions
  (`docs/lot-acomptes-quatrieme-et-plafond.md`) ; d'anciens IBAN déjà en base
  et la lecture d'une vraie photo (`docs/lot-photo-d-un-devis.md`).

## La mesure

- trouvé par la revue : 10 (10 vrais, 10 corrigés)
- trouvé en corrigeant : 4 (4 corrigés)
- trouvé par le patron après livraison : 0
