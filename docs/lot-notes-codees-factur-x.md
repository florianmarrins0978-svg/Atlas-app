# Les trois mentions de la facture en notes codées : la Factur-X passe BR-FR-05

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Pénalités, 40 € et escompte : chacun sa note codée (PMD, PMT, AAB) | **fait** | `src/lib/mention-de-la-facture.ts`, `src/lib/facture-x.ts` (les `IncludedNote`) ; validateur de Super PDP rejoué sur trois factures, et règles françaises de la FNFE jouées par `scripts/test-facture-x.ts` sur cinq : BR-FR-05 ne sort plus |
| Les règles françaises jouées par les tests de Cause | **fait** | `scripts/_outils-facture-x.ts` (`reglesFrancaises`), `scripts/test-facture-x.ts` |
| Le texte imprimé sur ses factures ne change pas | **tenu** | `scripts/test-facture-x.ts`, « la phrase imprimée reste celle d'avant, au caractère près », pour une entreprise, un particulier et une mairie ; `scripts/test-identite-entreprise.ts` par le PDF lui-même |
| Le devis d'une mairie annonçait le taux des entreprises | **corrigé** (trouvé par la revue) | `src/lib/conditions-documents.ts` : le rappel lit la catégorie du client ; `scripts/test-documents-en-regle.ts`, `scripts/test-client-public.ts` |
| Le cadre de facturation (BT-23) | **pas fait** : sa décision est prise, la planche d'abord | `docs/facture-electronique-plateforme-comprise.md` |
| L'adresse électronique du client (BT-49) | **pas fait** : sa décision A (l'annuaire, sans case) demande l'annuaire du bac à sable | même document |

Une plateforme refuse encore toute facture de Cause, pour BT-23 et BT-49 seulement.

## Ce qui se passait

Le validateur public de Super PDP (`POST https://api.superpdp.tech/v1.beta/validation_reports`) a jugé une facture fictive fabriquée par `xmlFactureX` : 64 règles européennes vertes, 5 règles françaises rouges. Trois venaient d'une seule cause. La mention du bas de la facture partait en une note sans code, alors que la règle BR-FR-05 veut les pénalités (PMD), l'indemnité de 40 € (PMT) et l'escompte (AAB) chacun dans sa note, avec son code.

## La correction

- **Une seule source, deux formes.** `mentionDeLaFacture` (`src/lib/mention-de-la-facture.ts`) compose, avec les mêmes morceaux, la phrase du papier et les notes codées. La phrase reste celle d'avant au caractère près : une facture émise est archivée, mais son exemplaire acquitté se refait plus tard sur ce texte.
- `mentionLegaleFacture` (`src/server/pdf/facture-pdf.ts`) ne fait plus que trier le client et appeler la règle. Elle rend la phrase au PDF (facture et facture d'acompte), et les notes à `fabriquerFactureX`.
- Le tri du client passe par `categorieDuClient` (`src/lib/civilite.ts`), qui existait déjà.
- La sous-traitance et la franchise ajoutent leur mention de TVA en note sans code. Le validateur l'accepte.

**Ce que la correction a supprimé** :
- `MENTION_RETARD_PUBLIC` (`src/lib/facture-publique.ts`) : la phrase d'une mairie se compose maintenant de `PENALITE_PUBLIQUE`.
- `estUnClientProfessionnel` (`src/lib/civilite.ts`) : ses deux appelants lisent la catégorie. Son test garde son intention dans `scripts/test-client-public.ts` (les 40 € d'une mairie ne disparaissent pas).
- La note unique sans code de la Factur-X.
- Le commentaire de `facture-x.ts` qui disait les règles françaises « pas publiques ici ».

## Ce qui a été fait autrement, et pourquoi

- **Le texte imprimé n'a pas été réécrit en trois phrases.** Trois phrases indépendantes auraient répété « En cas de retard de paiement » sur le papier, ou changé l'exemplaire acquitté d'une facture déjà émise. Les notes codées ont donc leurs propres phrases, composées des mêmes morceaux.
- **Le rappel du devis garde ses mots pour une entreprise et un particulier** (« pénalités au taux de… » contre « une pénalité au taux de… est exigible » sur la facture). Les aligner changerait le devis de tous les artisans : c'est à lui de le décider (`TODO.md`). Seul le taux d'une mairie est aligné, parce qu'il était faux.

## La demande

> Le choix, c'est seulement des prestations ou des ventes de biens. Ou les deux. Il n'y a pas d'autre choix possible.

> Descision 2 ok pour la À

Et, pour ce lot, la partie que ma réponse précédente lui annonçait sans choix à faire : *« Trois mentions mal rangées […] Le texte est déjà sur tes factures, mais en une seule phrase ; la plateforme veut trois notes séparées, avec chacune son code. Je corrige, rien à décider. »*

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du code et de la doc touchés par la correction | `git diff --cached --name-only` (avant ce document) | 20 |
| fichiers touchés pour jouer les règles françaises, après le premier commit du lot | `git diff --cached --name-only` (sur `aa57efb5`) | 7 |
| appelants de `outilsFactureX` | `grep -rn 'outilsFactureX()' scripts/` | 1 (`test-facture-x.ts`) |
| écrans atteints | `node scripts/dire-le-niveau.mjs` (« Écrans atteints ») | 88 |
| appelants de `mentionLegaleFacture` | `grep -rn 'mentionLegaleFacture(' src/ scripts/` | 5 |
| appelants de `xmlFactureX` | `grep -rn 'xmlFactureX(' src/ scripts/` | 8 |
| appelants de `lignesConditionsDevis` | `grep -rn 'lignesConditionsDevis(' src/ scripts/` | 22 |
| rédactions de « trois fois le taux » restant dans `src/` | `grep -rn 'trois fois le taux' src/` | 6 (deux commentaires, la règle de la facture, les deux phrases du devis, les conditions générales) |
| fabriques de notes dans un XML | `grep -rn 'IncludedNote' src/` | 2 lignes, une seule fabrique (`facture-x.ts`) |
| `estUnClientProfessionnel` restant | `grep -rn 'estUnClientProfessionnel' src/ scripts/` | 0 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `xmlFactureX` prend des notes codées | `grep -rn 'IncludedNote' src/` : 1 fabrique | `fabriquerFactureX`, l'émission vers une plateforme (`factures.ts`), la facture de Cause (`factures-atlas.ts`) | `test-facture-x` (26 verts, dont les contrôleurs EN 16931 et les règles françaises sur les cinq cas avec leurs vraies notes, et veraPDF), `test-facture-atlas` (7 verts) ; validateur de Super PDP sur trois factures |
| La phrase du PDF vient de `mentionDeLaFacture` | `grep -rn 'trois fois le taux' src/` : 6 | facture et facture d'acompte (`facture-pdf.ts`) | `test-identite-entreprise` (10 verts, par le PDF, mairie et acompte compris), `test-facture-pdf`, `test-papier-facture-db`, `test-facture-mairie-db`, `test-facture-sans-devis-db`, `test-documents-en-regle-db` ; navigateur : `test-facture-e2e`, `test-envoyer-la-facture-e2e`, `test-papier-facture-e2e`, 3 sur 3 |
| Le rappel du devis lit la catégorie du client | `grep -rn 'estUnClientProfessionnel' src/ scripts/` : 0 | le PDF du devis (`devis-pdf.ts`), l'écran du devis complet (`DevisCompletClient.tsx`) | `test-conditions-documents`, `test-conditions-sur-le-devis`, `test-acomptes-devis`, `test-ce-que-le-devis-dira`, `test-accord`, `test-papier-devis-facture`, `test-lecture-allure-devis`, `test-planche-b-devis`, `test-documents-en-regle`, `test-client-public` ; navigateur : `test-devis-complet-e2e`, `test-devis-papier-e2e`, 2 sur 2 (avec `test-facture-e2e`, 3 sur 3). **L'écran du devis d'une mairie n'a pas été regardé** (`npm run voir`) |
| `outilsFactureX` pose aussi le paquet de la FNFE (curl, unzip, empreinte) | `grep -rn 'outilsFactureX()' scripts/` : 1 | `test-facture-x.ts` seul | `test-facture-x` (26 verts), `test-outil-requis` (vert : curl et unzip passent par `jouer`, donc par `exigerLesOutils`) |
| `MENTION_RETARD_PUBLIC` et `estUnClientProfessionnel` supprimés | `grep -rn 'MENTION_RETARD_PUBLIC' src/ scripts/` : 0 | leurs renvois dans `ARCHITECTURE.md` et `docs/facture-mairie-chorus.md`, corrigés | `npx tsc --noEmit` : 0 erreur ; `test-pas-de-code-mort`, `test-pas-de-doublon`, `test-couches`, `test-pas-de-pansement`, `test-nom-cause`, `test-aucune-fleche` verts |

`scripts/garde-tirets.mjs` et `scripts/garde-doublons.mjs` ont rendu `{}` sur chacun des cinq fichiers de code touchés, donnés comme une écriture. La garde des tirets ne couvre pas `src/lib/` : elle n'a pas refusé un point médian écrit exprès dans un faux fichier de `src/lib/`. Les phrases neuves ont été relues à la main : ni point médian, ni tiret entre deux mots.

## La revue indépendante

Le skill `revue-des-oublis`, sur le diff avant ce document : onze trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| un doublon du nom et du calcul : `git grep -n '"particulier"' -- src/lib src/server` | `Acheteur` et le tri de `facture-pdf.ts` refaisaient `CategorieClient` et `categorieDuClient` (`src/lib/civilite.ts:353` et `:355`) | **corrigé** : `src/lib/mention-de-la-facture.ts:46` prend `CategorieClient`, `src/server/pdf/facture-pdf.ts:80` appelle `categorieDuClient` |
| la demande, phrase par phrase : `grep -n -i 'fnfe\|BR-FR' scripts/_outils-facture-x.ts` (rien), `sed -n 9,15p scripts/test-facture-x.ts` | les règles françaises ne sont prouvées que par un comptage de chaînes | **corrigé** : validateur de Super PDP rejoué après la correction, `curl -X POST -F file=@<cas>.xml https://api.superpdp.tech/v1.beta/validation_reports` sur trois cas, seules BR-FR-08 et BR-FR-12 sortent. Puis fnfe-mpe.org ouvert à cette session (sur son accord), et le paquet officiel posé par `scripts/_outils-facture-x.ts` (`reglesFrancaises`, empreinte SHA-256 fixée) : `npx tsx scripts/test-facture-x.ts` joue les règles françaises sur les cinq factures types, 26 verts, avec un témoin à note unique qui tombe sur BR-FR-05 |
| la note sans code : `grep -n 'autoliquidation\|regimeTva\|xmlFactureX(' scripts/test-facture-x.ts` | les cas sous-traitance et franchise partaient sans leur mention de TVA | **corrigé** : `scripts/test-facture-x.ts:70` (`notesDe`) donne à chaque cas ses vraies notes, `:244` regarde la note de la franchise ; `npx tsx scripts/test-facture-x.ts` : 26 verts |
| le document de retour : `git status --porcelain --untracked-files=all \| grep 'docs/lot-'` | absent | **corrigé** : ce document, contrôlé par `manquesDuDocument` (`scripts/_document-de-retour.mjs:156`) |
| le CHANGELOG : `git diff --cached --stat \| grep CHANGELOG` | pas d'entrée pour la correction | **corrigé** : `CHANGELOG.md:9`, en tête de « 2026-12-26 » |
| `TODO.md` et la page de la décision : `sed -n 4466,4475p TODO.md` | les trois notes encore « à couper », BT-23 et BT-49 encore « à lui » | **corrigé** : `TODO.md:4473` barre les notes et cite ses deux décisions ; le tableau de `docs/facture-electronique-plateforme-comprise.md` dit « corrigé le 26 décembre » |
| les commentaires devenus faux : `sed -n 29,36p src/lib/facture-x.ts`, `sed -n 36991p ARCHITECTURE.md` | « pas publiques ici » dans `facture-x.ts`, `ARCHITECTURE.md` §555 et `TODO.md` | **corrigé** : `src/lib/facture-x.ts:30`, `ARCHITECTURE.md:36991`, `TODO.md:4367` |
| le même fait écrit ailleurs : `git grep -n "trois fois le taux" -- src`, `sed -n 231,236p src/server/pdf/devis-pdf.ts` | le rappel du devis a ses propres mots, et donnait à une mairie le taux des entreprises | **corrigé pour la mairie** : `src/lib/conditions-documents.ts:268` ; `npx tsx scripts/test-documents-en-regle.ts` : 38 verts. **À lui pour les mots** d'une entreprise et d'un particulier, `TODO.md` |
| un appelant sans suite : `grep -ln 'pénalit\|40 €\|escompte' scripts/*acompte*` (rien) | la facture d'acompte, et un test qui ne passe pas par le PDF | **corrigé** : `scripts/test-identite-entreprise.ts:179` compose la facture et la facture d'acompte d'une mairie et lit leur pied ; base montée : 10 verts |
| des renvois périmés : `git grep -n 'facture-pdf.ts' -- ARCHITECTURE.md HANDOVER.md \| grep -i mention` | `ARCHITECTURE.md` (deux endroits), `HANDOVER.md`, la réserve sur R2192-31 restée dans `facture-publique.ts` | **corrigé** : `ARCHITECTURE.md:6706` et `:7301`, `HANDOVER.md:8010` renvoient à `mention-de-la-facture.ts` ; la réserve est sur `PENALITE_PUBLIQUE`, `src/lib/mention-de-la-facture.ts:35` |
| les écrans : `npm run niveau` | aucun écran dit regardé | **dit** : aucun écran regardé (`npm run voir` non joué). Le texte imprimé ne change pas (`scripts/test-facture-x.ts`, « au caractère près ») ; seul change le rappel du devis d'une mairie, éprouvé par `test-documents-en-regle` et `test-devis-complet-e2e`, pas à l'écran |
| ce qu'elle n'a pas pu vérifier | les règles françaises sur le nouveau XML ; une note sans code ; `test-facture-x` après la correction ; `tsc` | **joué** : validateur de Super PDP sur trois factures (assujettie, franchise, sous-traitance), BR-FR-05 absente, la note sans code passe ; mêmes verdicts par les règles de la FNFE en local ; `npx tsx scripts/test-facture-x.ts` : 26 verts ; `npx tsc --noEmit` : 0 erreur |

## Les tests

- `scripts/test-facture-x.ts` : 26 verts. Neufs : la phrase imprimée au caractère près ; les trois notes codées (avec la note de la franchise) ; les règles françaises de la FNFE sur les cinq factures types, qui ne refusent que BT-23 et BT-49 (`ENCORE_REFUSE`, une liste qui doit se vider) ; un témoin à la note unique, refusé sur BR-FR-05 pour PMD, PMT et AAB.
- `scripts/test-identite-entreprise.ts` : 10 verts. Un neuf : une mairie, facture et acompte, par le PDF.
- `scripts/test-documents-en-regle.ts` : 38 verts. Un neuf : le devis d'une mairie dit le taux public.
- `scripts/test-client-public.ts` : vert, son test des 40 € réécrit sur la catégorie.
- Base montée (`source scripts/monter-base-locale.sh`) : `test-identite-entreprise`, `test-facture-mairie-db` (10), `test-documents-en-regle-db` (24), `test-papier-facture-db`, `test-facture-sans-devis-db` (21), `test-facture-d-exemple-db` (6), `test-numero-rm-sur-les-pieces-db` (5), `test-numero-tva-sur-la-facture-db` (4), `test-travaux-supplementaires-db` (18) : verts.
- Navigateur : `test-facture-e2e`, `test-envoyer-la-facture-e2e`, `test-papier-facture-e2e`, `test-devis-complet-e2e`, `test-devis-papier-e2e` : verts.

## La batterie

Pas jouée. Niveau 3 (`npm run verifier:avant-livraison`) : elle attend son « oui », et `main` aussi.

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| Le cadre de facturation (BT-23) : la planche du réglage « prestations, ventes de biens, les deux » ; d'où vient le chiffre du code ; ce que porte une facture sans fourniture chez un artisan qui répond « les deux » | lui, sur la planche |
| L'adresse du client (BT-49) depuis l'annuaire : la route de l'annuaire au bac à sable de Super PDP | la session, avec ses identifiants du bac à sable |
| Les mots du rappel des pénalités sur le devis, pour une entreprise et un particulier | lui |
| La batterie et la poussée sur `main` | son « oui » |
