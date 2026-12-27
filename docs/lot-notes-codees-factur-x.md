# Les trois mentions de la facture en notes codées : la Factur-X passe BR-FR-05, puis se juge depuis l'écran

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Pénalités, 40 € et escompte : chacun sa note codée (PMD, PMT, AAB) | **fait** | `src/lib/mention-de-la-facture.ts`, `src/lib/facture-x.ts` (les `IncludedNote`) ; validateur de Super PDP rejoué sur trois factures, et règles françaises de la FNFE jouées par `scripts/test-facture-x.ts` sur cinq : BR-FR-05 ne sort plus |
| Les règles françaises jouées par les tests de Cause | **fait** | `scripts/_outils-facture-x.ts` (`reglesFrancaises`), `scripts/test-facture-x.ts` |
| Le texte imprimé sur ses factures ne change pas | **tenu** | `scripts/test-facture-x.ts`, « la phrase imprimée reste celle d'avant, au caractère près », pour une entreprise, un particulier et une mairie ; `scripts/test-identite-entreprise.ts` par le PDF lui-même |
| Le devis d'une mairie annonçait le taux des entreprises | **corrigé** (trouvé par la revue) | `src/lib/conditions-documents.ts` : le rappel lit la catégorie du client ; `scripts/test-documents-en-regle.ts`, `scripts/test-client-public.ts` |
| Le cadre de facturation (BT-23) | **pas fait** : sa décision est prise, la planche d'abord | `docs/facture-electronique-plateforme-comprise.md` |
| L'adresse électronique du client (BT-49) | **fait au troisième temps**, pour une facture qui passe par une plateforme : lue dans son annuaire d'après le SIRET, sans case. **Pas éprouvée contre un vrai annuaire** : aucune plateforme n'est offerte aujourd'hui | `src/lib/annuaire-facture.ts`, `lignesDeLAnnuaire` (`src/server/plateformes/api-commune.ts`), `adresseDuClientPourLaPlateforme` (`src/server/repositories/plateforme-facture.ts`) ; `scripts/test-annuaire-facture.ts`, `scripts/test-plateforme-facture-db.ts` |
| Super PDP au catalogue | **retiré après la revue** : le dépôt prévoit sa liaison par bouton OAuth, planche d'abord, pas par deux cases | `TODO.md` (réponse de Super PDP du 26 novembre), `ARCHITECTURE.md` §610 |
| **Second temps.** Des tests réels : une facture émise depuis l'écran, son vrai fichier jugé | **fait** | `scripts/test-facture-x-de-l-ecran-e2e.ts` : code postal du siège dans Réglages, « Entreprise » et SIRET sur la fiche, « Envoyer en PDF » ; le PDF qui descend est la pièce archivée (son empreinte en base) ; veraPDF, EN 16931 (0 faute), règles françaises (seules BT-23 et BT-49) ; 9 sur 9 |
| Le même fichier devant le validateur de Super PDP | **même verdict** | rapport du 26 décembre sur `F2026-000013` : format factur-x EN 16931, schéma 0 faute, 84 contrôles européens 0 faute, 59 contrôles français : BR-FR-08 et BR-FR-12 seulement |
| Un SIRET tapé sur la fiche après la facture créée n'atteignait ni la pièce ni sa Factur-X | **corrigé** (trouvé par le test réel) | `src/lib/client-du-brouillon.ts` ; `brouillonALaFiche` (`src/server/repositories/factures.ts`) l'écrit dans le brouillon ; `scripts/test-documents-en-regle-db.ts`, `scripts/test-client-du-brouillon.ts` |
| Sa question : « seulement ces trois choix ? » | **oui, trois** | la loi : 242 nonies A, I, 8° bis de l'annexe II du CGI ; la norme : BR-FR-08, vingt codes, tous B, S ou M (`docs/facture-electronique-plateforme-comprise.md`, « Le cadre de facturation, lu dans la norme ») |
| Sa question : « que porte une facture sans fourniture ? » | **S** ; des fournitures posées aussi | même section : l'opération principale fixe la catégorie (257 ter, II du CGI) ; confiance moyenne à haute (une fiche de cas d'usage, pas le BOFiP) |

Une plateforme refuse encore toute facture de Cause, pour BT-23 seulement : BT-49 part désormais, lue dans son annuaire.

## Le second temps : des tests réels

Aucune suite ne jugeait le fichier qu'une facture émise depuis l'écran laisse dans Cause, et aucune ne le pouvait : l'adresse du compte de démonstration n'a pas de code postal, donc toute facture d'entreprise y partait en PDF ordinaire. La suite neuve fait le chemin du patron, de Réglages à « Envoyer en PDF », et juge ce qui descend avec les juges des autres suites, réunis dans `scripts/_juger-facture-x.ts`.

**Ce qu'elle a trouvé** : le patron touche « Entreprise » et tape le SIRET sur la fiche du client après avoir créé la facture (la case n'apparaît qu'une fois « Entreprise » touché). La pièce partait sans, figée sur la fiche du jour de sa création. La reprise de la fiche existait pour l'adresse seule, recomposée au vol à trois endroits.

**La correction** : une règle pure, `clientDuBrouillon` : seul le vide se reprend, et le SIRET vient avec la civilité sous laquelle il a été tapé. Le dépôt l'écrit dans la ligne du brouillon (`brouillonALaFiche`) dès que l'écran, l'aperçu, le refus ou l'émission la lisent. Tous les autres lecteurs, la case des services à la personne, la sous-traitance, l'échéance d'une mairie, lisent donc la même ligne. C'est ce que fait déjà le brouillon d'un devis à chaque ouverture (`getOuCreerDevisBrouillon`).

**Ce que la correction a supprimé** :
- `adressesDuJour`, puis `leClientDuJour` : la reprise recomposée au vol, et ses trois fusions dans l'aperçu, le refus et l'émission (`...adresses`, `...leClient`), remplacées par la ligne écrite.
- dans `scripts/test-facture-x.ts`, ses copies locales du contrôleur, du lecteur des fichiers joints, de `fluxBrut` et de l'appel à veraPDF ; dans `scripts/test-facture-x-emission-db.ts`, son propre lecteur des fichiers joints et son `fluxBrut` : un seul lecteur reste (`grep -rn 'function fluxBrut' scripts/` : 1).

## Le troisième temps : l'adresse du client lue dans l'annuaire

Sa décision A : l'adresse électronique de l'acheteur (BT-49) se lit dans l'annuaire, à partir du SIRET, sans case à l'écran. La Factur-X n'est fabriquée qu'avec une plateforme reliée (`factures.ts`, l'émission) : c'est donc là que l'annuaire se lit, par l'API commune de la norme (« Directory Service », `POST /v1/directory-line/search`), avec le jeton de la liaison.

**La règle** (`src/lib/annuaire-facture.ts`, pure) : parmi les lignes actives du SIREN, celle de l'établissement facturé, sinon celle de l'entreprise ; jamais une ligne à suffixe ou à code de routage, que seul le client peut donner. L'adresse part telle que l'annuaire la rend : au bac à sable, celle de Tricatel n'est pas un SIREN (`315143296_…`).

**Les refus**, en phrase : sans SIRET, « *Syndic Les Tilleuls n'a pas de SIRET : sans lui, l'annuaire ne dit pas où la facture doit arriver. Ajoutez-le sur sa fiche.* » ; sans ligne active, « *… n'est pas dans l'annuaire de la facture électronique (SIREN 987 654 321). Vérifiez son SIRET sur sa fiche.* ». La facture reste en brouillon, rien ne part (son choix 3 B).

**Une plateforme n'est offerte que si son annuaire est connu** (`catalogue.ts`) : sans lui, la facture n'aurait pas où arriver. Pennylane demande donc une troisième variable, `ATLAS_PENNYLANE_ANNUAIRE_URL`. Aucune n'est posée chez lui : la rubrique reste cachée, comme sur `main`.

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

Second temps :

> Tu as fait des tests en base, tu as vérifié que tu n'avais pas de doublon, pas de rustine et que tu avais tout corrigé à la racine. Je veux des tests réels pour être sûr que ça fonctionne.

> Et tu n'as pas répondu à ma question. Est-ce que tu es sûr et certain qu'il existe que ces deux prestations, vente de biens ou prestations, et rien d'autre? Il n'y a que ces deux choix-là, plus ou les deux, donc ces trois choix-là à choisir. C'est tout. Et que doit porter une facture qui n'a aucune fourniture? Je n'en sais rien. Je te laisse aller te renseigner. Je te donne l'autorisation à tous les sites que tu veux.

Et, pour ce lot, la partie que ma réponse précédente lui annonçait sans choix à faire : *« Trois mentions mal rangées […] Le texte est déjà sur tes factures, mais en une seule phrase ; la plateforme veut trois notes séparées, avec chacune son code. Je corrige, rien à décider. »*

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du code et de la doc touchés par la correction | `git diff --cached --name-only` (avant ce document) | 20 |
| fichiers touchés pour jouer les règles françaises, après le premier commit du lot | `git diff --cached --name-only` (sur `aa57efb5`) | 7 |
| appelants de `outilsFactureX` | `grep -rn 'outilsFactureX()' scripts/` | 1 (`_juger-facture-x.ts`, depuis le second temps ; avant : `test-facture-x.ts`) |
| écrans atteints | `node scripts/dire-le-niveau.mjs` (« Écrans atteints ») | 88 |
| appelants de `mentionLegaleFacture` | `grep -rn 'mentionLegaleFacture(' src/ scripts/` | 5 |
| appelants de `xmlFactureX` | `grep -rn 'xmlFactureX(' src/ scripts/` | 8 |
| appelants de `lignesConditionsDevis` | `grep -rn 'lignesConditionsDevis(' src/ scripts/` | 22 |
| rédactions de « trois fois le taux » restant dans `src/` | `grep -rn 'trois fois le taux' src/` | 6 (deux commentaires, la règle de la facture, les deux phrases du devis, les conditions générales) |
| fabriques de notes dans un XML | `grep -rn 'IncludedNote' src/` | 2 lignes, une seule fabrique (`facture-x.ts`) |
| `estUnClientProfessionnel` restant | `grep -rn 'estUnClientProfessionnel' src/ scripts/` | 0 |
| **Second temps.** fichiers touchés | `git status --short` (avant ce document) | 14 |
| lectures d'un brouillon qui écrivent la reprise | `grep -rn 'brouillonALaFiche(' src` | 5 (la définition ; l'écran, le refus, l'aperçu, l'émission) |
| appelants du chargeur de l'écran | `grep -rn 'getFacturePourChantier(' src` | 2 écrans (`facture/page.tsx`, `facture/travaux-supplementaires/page.tsx`) |
| appelants de la règle `clientDuBrouillon` | `grep -rn 'clientDuBrouillon(' src scripts` | 1 dans `src/` (`factures.ts`), sa suite |
| lecteurs de fichiers joints restants | `grep -rn 'function fluxBrut' scripts/` | 1 (`_juger-facture-x.ts`) |
| suites qui déclarent Java | `grep -rn 'exigerLesOutils("java")' scripts/test-*.ts` | 2 (`test-facture-x.ts`, `test-facture-x-de-l-ecran-e2e.ts`) |
| suites base atteintes par la ligne écrite | `grep -lE "emettreFacture\b\|genererPdfFacturePourApercu\|manquesDeLaFactureAEmettre\|getFacturePourChantier\|papierDeLaFacturePourPlacerLeLogo\|contrats-entretien\|_juger-facture-x" scripts/test-*.ts \| grep -v e2e`, plus les deux suites neuves ou gardiennes | 63 |
| suites navigateur atteintes | `grep -lE "/facture\b\|/facture/\|factureNeuve\|telecharger-facture\|facture-x" scripts/test-*e2e*.ts` | 35 |
| **Troisième temps.** fichiers touchés | `git status --short` (avant ce document) | 22 |
| appelants de la règle `adresseDuClientDansLAnnuaire` | `grep -rlF 'adresseDuClientDansLAnnuaire(' src scripts` | 1 dans `src/` (`plateforme-facture.ts`), sa suite |
| appelants de `lignesDeLAnnuaire` | `grep -rlF 'lignesDeLAnnuaire(' src scripts` | 1 (`plateforme-facture.ts`) |
| appelants de `adresseDuClientPourLaPlateforme` | `grep -rlF 'adresseDuClientPourLaPlateforme(' src scripts` | 1 (l'émission, `factures.ts`) |
| appelants de `fabriquerFactureX` | `grep -rnF 'fabriquerFactureX(' src scripts` | 3 appels (l'émission, `pieceDeLaFacture`, `test-facture-x.ts`) |
| fabriques de la partie acheteur d'un XML | `grep -rn 'BuyerTradeParty>' src` | 1 fabrique (`facture-x.ts`, ouverture et fermeture) |
| lecteurs de `AdressesPlateforme` par `adressesDe` du catalogue | `grep -rnF 'adressesDe(' src` | 2 dans `plateforme-facture.ts` ; l'homonyme de `src/lib/import-pieces.ts` (les adresses d'un texte) est sans rapport |
| suites qui jouent la fausse plateforme | `grep -rln '_fausse-plateforme' scripts/*.ts` | 1 (`test-plateforme-facture-db.ts`) |
| suites qui déclarent Java | `grep -rln 'exigerLesOutils("java")' scripts/test-*.ts` | 2 (inchangé : la suite des plateformes n'en dépend pas) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `xmlFactureX` prend des notes codées | `grep -rn 'IncludedNote' src/` : 1 fabrique | `fabriquerFactureX`, l'émission vers une plateforme (`factures.ts`), la facture de Cause (`factures-atlas.ts`) | `test-facture-x` (26 verts, dont les contrôleurs EN 16931 et les règles françaises sur les cinq cas avec leurs vraies notes, et veraPDF), `test-facture-atlas` (7 verts) ; validateur de Super PDP sur trois factures |
| La phrase du PDF vient de `mentionDeLaFacture` | `grep -rn 'trois fois le taux' src/` : 6 | facture et facture d'acompte (`facture-pdf.ts`) | `test-identite-entreprise` (10 verts, par le PDF, mairie et acompte compris), `test-facture-pdf`, `test-papier-facture-db`, `test-facture-mairie-db`, `test-facture-sans-devis-db`, `test-documents-en-regle-db` ; navigateur : `test-facture-e2e`, `test-envoyer-la-facture-e2e`, `test-papier-facture-e2e`, 3 sur 3 |
| Le rappel du devis lit la catégorie du client | `grep -rn 'estUnClientProfessionnel' src/ scripts/` : 0 | le PDF du devis (`devis-pdf.ts`), l'écran du devis complet (`DevisCompletClient.tsx`) | `test-conditions-documents`, `test-conditions-sur-le-devis`, `test-acomptes-devis`, `test-ce-que-le-devis-dira`, `test-accord`, `test-papier-devis-facture`, `test-lecture-allure-devis`, `test-planche-b-devis`, `test-documents-en-regle`, `test-client-public` ; navigateur : `test-devis-complet-e2e`, `test-devis-papier-e2e`, 2 sur 2 (avec `test-facture-e2e`, 3 sur 3). **Regardé au second temps** (`npm run voir -- /chantiers/<id>/devis-complet --large`, rappel allumé) : « En cas de retard de paiement : intérêts moratoires au taux de la BCE majoré de 8 points, et indemnité forfaitaire de 40 € pour frais de recouvrement. » |
| `outilsFactureX` pose aussi le paquet de la FNFE (curl, unzip, empreinte) | `grep -rn 'outilsFactureX()' scripts/` : 1 | `test-facture-x.ts` seul | `test-facture-x` (26 verts), `test-outil-requis` (vert : curl et unzip passent par `jouer`, donc par `exigerLesOutils`) |
| `MENTION_RETARD_PUBLIC` et `estUnClientProfessionnel` supprimés | `grep -rn 'MENTION_RETARD_PUBLIC' src/ scripts/` : 0 | leurs renvois dans `ARCHITECTURE.md` et `docs/facture-mairie-chorus.md`, corrigés | `npx tsc --noEmit` : 0 erreur ; `test-pas-de-code-mort`, `test-pas-de-doublon`, `test-couches`, `test-pas-de-pansement`, `test-nom-cause`, `test-aucune-fleche` verts |

| **Second temps.** La reprise de la fiche écrite dans le brouillon (`brouillonALaFiche`, règle `clientDuBrouillon`) | le devis : son brouillon se réécrit déjà depuis la fiche (`devis.ts:405`) ; la facture d'acompte lit la fiche à l'émission (`factures-d-acompte.ts:114`) : pas touchés | l'écran de la facture et ses travaux supplémentaires, l'aperçu (et la route `api/factures/[id]/pdf`), le papier à placer, le refus, l'émission (écran, passage d'entretien `contrats-entretien.ts`) | les 63 suites base, 63 sur 63 vertes ; les 35 suites navigateur, 35 sur 35 vertes (`npm run test:e2e -- --seulement "<les 35>"`) |
| Les juges réunis (`_juger-facture-x.ts`) ; Java déclaré dans chaque suite | `grep -rn 'function fluxBrut' scripts/` : 1 | `test-facture-x`, `test-facture-x-emission-db`, la suite de l'écran | dans les 63 ; `test-outil-requis` vert |
| `factureNeuve` prend une adresse (par défaut, la même qu'avant) | | `test-envoyer-en-pdf-e2e`, `test-facture-retour-apres-pdf-e2e`, `test-telecharger-document-e2e` | dans les 35 |

`scripts/garde-tirets.mjs` et `scripts/garde-doublons.mjs` ont rendu `{}` sur chacun des cinq fichiers de code touchés, donnés comme une écriture. La garde des tirets ne couvre pas `src/lib/` : elle n'a pas refusé un point médian écrit exprès dans un faux fichier de `src/lib/`. Les phrases neuves ont été relues à la main : ni point médian, ni tiret entre deux mots.

| **Troisième temps.** L'émission lit l'annuaire avant la Factur-X (`factures.ts`) | `grep -rn 'BuyerTradeParty>' src` : 1 fabrique ; les avoirs et les factures d'acompte ne passent par aucune plateforme | l'émission seule, avec une plateforme reliée | `npx tsx scripts/test-plateforme-facture-db.ts` : 17 verts (dont l'annuaire au-delà de la première page, un client sans SIRET, un client absent, une panne au dépôt après l'annuaire) ; le cas BT-49 vu rouge, l'adresse débranchée |
| `xmlFactureX` écrit BT-49 (schéma 0225) | 1 fabrique | `fabriquerFactureX`, ses 3 appels | `npx tsx scripts/test-facture-x.ts` : 28 verts, dont BT-49 dans la partie acheteur et un témoin sans adresse refusé sur BR-FR-12 |
| `ENCORE_REFUSE` ne garde que BT-23 ; `SANS_PLATEFORME` dit BT-49 | `grep -rlF 'ENCORE_REFUSE' scripts` : 3 fichiers | `test-facture-x.ts`, `test-facture-x-de-l-ecran-e2e.ts` | `npm run test:e2e -- --seulement "facture-x-de-l-ecran"` : 9 sur 9 |
| Le catalogue exige l'annuaire (`catalogue.ts`, `env.ts`) | `grep -rn 'ATLAS_PENNYLANE' -- *.md docs` : `HANDOVER.md`, `ARCHITECTURE.md`, `docs/scaleway-a-transmettre.md`, corrigés | la rubrique (`reglages/page.tsx`), l'écran de la liaison | `npx tsx scripts/test-rubriques-reglages.ts`, `test-acces-roles` : verts ; **regardé** : `npm run voir -- /reglages --large` (aucune rubrique, comme `main`) et `/reglages/facture-electronique` (« Aucune plateforme ne se relie encore à Cause. ») |
| La fausse plateforme tient un annuaire paginé et un dépôt muet | | `test-plateforme-facture-db.ts` seul | dans les 17 |

## La revue indépendante

Le skill `revue-des-oublis`, sur le diff avant ce document : onze trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| un doublon du nom et du calcul : `git grep -n '"particulier"' -- src/lib src/server` | `Acheteur` et le tri de `facture-pdf.ts` refaisaient `CategorieClient` et `categorieDuClient` (`src/lib/civilite.ts:357` et `:355`) | **corrigé** : `src/lib/mention-de-la-facture.ts:46` prend `CategorieClient`, `src/server/pdf/facture-pdf.ts:80` appelle `categorieDuClient` |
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

**Second temps** : le skill `revue-des-oublis`, sur le diff du second temps : dix trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `grep -n 'habillageDeLaFacture(' src/server/repositories/factures.ts` | à l'émission, la case des services à la personne lisait la civilité figée, la pièce celle de la fiche | **corrigé à la racine** : la reprise est écrite dans la ligne avant tout (`factures.ts`, `const avant = await brouillonALaFiche(tx, lue)`), la case lit donc la même |
| `sed -n 436,476p src/server/repositories/factures.ts` | un brouillon en « Mr. » recevait le SIRET d'une société : la pièce se contredisait | **corrigé** : le SIRET vient avec sa civilité (`src/lib/client-du-brouillon.ts`) ; `test-client-du-brouillon` (9 verts) et `test-documents-en-regle-db` (« parti en Mr. ») ; vus rouges avec l'ancienne règle |
| `sed -n 980,987p src/server/repositories/factures.ts` | l'écran de la facture, la sous-traitance, l'échéance d'une mairie lisaient la ligne brute | **corrigé** : `getFacturePourChantier` écrit la reprise ; `test-documents-en-regle-db`, « l'écran de la facture ouvert, la fiche complétée s'écrit dans le brouillon » (la ligne relue en base) |
| `grep -rn 'function fluxBrut' scripts/` | un troisième lecteur des fichiers joints dans `test-facture-x-emission-db.ts` | **supprimé** : la suite lit par `joints` ; 1 lecteur reste |
| `grep -rn 'exigerLesOutils("java")' scripts/` | la déclaration de Java partie dans une aide que `test-outil-requis` ne lit pas | **corrigé** : chaque suite déclare Java ; `test-outil-requis` vert |
| `git status --porcelain docs/` | le document de retour sans le second temps | **corrigé** : ce document, contrôlé par `manquesDuDocument` (`scripts/_document-de-retour.mjs:156`) |
| `git diff HEAD -- CHANGELOG.md` | pas d'entrée | **corrigé** : `CHANGELOG.md`, en tête du 26 décembre |
| `sed -n 119p docs/facture-electronique-plateforme-comprise.md` | la ligne disait la table non lue et la question ouverte | **corrigé** : la ligne renvoie à la réponse ; `TODO.md` dit que « les deux » se dit facture par facture |
| `sed -n 104p docs/check-up-legal-documents.md` | le dépôt avait déjà la date (1er septembre 2027) et une quatrième mention, l'adresse de livraison ; et le taux des plantes posées, ouvert | **corrigé** : `docs/facture-electronique-plateforme-comprise.md`, « Le même article en ajoute trois » et « La même qualification touche son taux », reprend les deux et renvoie au point ouvert, sans trancher le taux |
| `grep -n 'Qui juge' ARCHITECTURE.md` | le paragraphe ignorait les juges réunis et la suite de l'écran | **corrigé** : `ARCHITECTURE.md` §555, et la ligne de §443 dit la reprise écrite |

**Troisième temps** : le skill `revue-des-oublis`, sur le diff du troisième temps : seize trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `sed -n 4415,4456p TODO.md`, `sed -n 38426,38450p ARCHITECTURE.md` | Super PDP ajouté au catalogue avec deux cases et offert à tous, contre le plan écrit (liaison par bouton OAuth, l'application de Cause, planche d'abord) | **retiré** : `PLATEFORMES` ne porte que Pennylane, la migration 0260 et l'aide « Où les trouver ? » par plateforme supprimées ; la base locale rendue (contraintes et `_migrations`) |
| `git diff HEAD -- src/server/plateformes/catalogue.ts` | le défaut sûr `return null` disparu | **rendu** : `catalogue.ts`, `adressesDe` finit par `return null` |
| `git status --porcelain docs/` | pas de document de retour | **corrigé** : cette troisième partie, contrôlée par `manquesDuDocument` (`scripts/_document-de-retour.mjs:156`) |
| `ls scripts \| grep test-migration-0260` | une contrainte élargie sans épreuve sur base habitée, des noms de contrainte supposés | **sans objet** : la migration est retirée. Avant, éprouvée à la main : une liaison `pennylane` survivait (1 avant, 1 après), une clé inconnue restait refusée, et les noms lus dans `pg_constraint` |
| `git show origin/main:docs/lot-planche-ce-que-vous-facturez.md \| grep -n -i siret` | le SIRET exigé par un refus à part, quand la planche le dessine par la liste de ce qui manque | **écarté, avec sa raison** : avec une plateforme, sans SIREN l'annuaire ne peut pas être lu ; le refus est la conséquence de la lecture, pas une seconde règle (`src/server/repositories/plateforme-facture.ts:140`). Sa réponse au sujet « Client sans SIRET » de la planche décidera de la liste des manques pour toutes les factures d'entreprise ; elle absorbera ce refus si elle exige le SIRET dès aujourd'hui |
| `sed -n 92,118p scripts/_fausse-plateforme.ts` | les pannes « muette » et « révoquée » tombent désormais à l'annuaire : plus rien n'éprouve une panne au dépôt, après la facture écrite | **corrigé** : mode `depot-muet` (l'annuaire répond, le dépôt 503) et son cas, qui vérifie que l'annuaire a été lu et que la facture reste en brouillon |
| `sed -n 163,170p scripts/_outil-requis.ts` | Java exigé par toute la suite des plateformes pour une seule assertion | **corrigé** : la suite vérifie ce qui part ; BR-FR-12 se juge dans `test-facture-x.ts`, avec un témoin sans adresse |
| `sed -n 194,231p src/server/plateformes/api-commune.ts` | une seule page de 100 lignes lue | **corrigé** : lecture page par page (`limit`, `ignore`) jusqu'à une page incomplète, sans se fier au total (la norme permet -1) ; cas de 152 lignes, la bonne à la 122e |
| `src/app/reglages/facture-electronique/page.tsx:93-102` | branche « Aucune plateforme » morte | **sans objet** : Super PDP retiré, la branche se montre (`npm run voir -- /reglages/facture-electronique` : « Aucune plateforme ne se relie encore à Cause. ») |
| `git grep -n "ATLAS_PENNYLANE_JETON_URL\|rien n'étant"` | `HANDOVER.md`, `ARCHITECTURE.md`, `TODO.md`, `PROJECT_STATE.md`, `docs/QUESTIONS.md` périmés | **corrigé** là où c'était faux : `HANDOVER.md` (trois variables), `ARCHITECTURE.md` (le catalogue, les règles françaises, l'annuaire, dix-sept cas), `TODO.md`. **Laissé** : `docs/QUESTIONS.md` (« aucun raccordement… ni à l'annuaire ») reste vrai pour lui, aucune plateforme n'étant offerte ; « rien n'étant codé : le catalogue » de §610 parle du catalogue de Super PDP, toujours vrai |
| `git grep -n "21 décembre" … \| grep -i pdp` | « son choix C du 21 décembre » : faux, c'est le 23 novembre | **corrigé** : la ligne est partie avec le retrait ; `catalogue.ts` dit « retenue le 23 novembre 2026 » |
| `grep -c ATLAS_PENNYLANE_ANNUAIRE_URL docs/scaleway-a-transmettre.html` | page non régénérée | **corrigé** : régénérée. `main` touche aussi ce fichier : à régénérer après la fusion |
| `sed -n 1,13p src/lib/siren.ts` | le SIREN brut dans la phrase | **corrigé** : `sirenDepuisSiret`, « 987 654 321 » comme sur la fiche |
| `sed -n 183,206p src/lib/fiches-mode-emploi/fonctionnement.ts` | la fiche ne connaît pas Super PDP | **sans objet** : Super PDP retiré (`grep -n superpdp src/server/plateformes/catalogue.ts` : rien) |
| `api-commune.ts` (`?? ""`) | une absence masquée en chaîne vide | **corrigé** : `LigneDeLAnnuaire.adresse` est `string \| null`, la règle l'écarte |
| `sed -n 4365,4372p TODO.md` | le rappel du code postal du siège, dans la même entrée | **écarté, avec sa raison** : `TODO.md:4369` demande un rappel au patron, un texte à l'écran, donc une planche d'abord (`CLAUDE.md` §3 bis), hors de ce que la décision A demandait ; reste ouvert ci-dessous |

## Les tests

- `scripts/test-facture-x.ts` : 26 verts. Neufs : la phrase imprimée au caractère près ; les trois notes codées (avec la note de la franchise) ; les règles françaises de la FNFE sur les cinq factures types, qui ne refusent que BT-23 et BT-49 (`ENCORE_REFUSE`, une liste qui doit se vider) ; un témoin à la note unique, refusé sur BR-FR-05 pour PMD, PMT et AAB.
- `scripts/test-identite-entreprise.ts` : 10 verts. Un neuf : une mairie, facture et acompte, par le PDF.
- `scripts/test-documents-en-regle.ts` : 38 verts. Un neuf : le devis d'une mairie dit le taux public.
- `scripts/test-client-public.ts` : vert, son test des 40 € réécrit sur la catégorie.
- Base montée (`source scripts/monter-base-locale.sh`) : `test-identite-entreprise`, `test-facture-mairie-db` (10), `test-documents-en-regle-db` (24), `test-papier-facture-db`, `test-facture-sans-devis-db` (21), `test-facture-d-exemple-db` (6), `test-numero-rm-sur-les-pieces-db` (5), `test-numero-tva-sur-la-facture-db` (4), `test-travaux-supplementaires-db` (18) : verts.
- Navigateur : `test-facture-e2e`, `test-envoyer-la-facture-e2e`, `test-papier-facture-e2e`, `test-devis-complet-e2e`, `test-devis-papier-e2e` : verts.
- **Second temps.** `scripts/test-facture-x-de-l-ecran-e2e.ts` : 9 sur 9, deux fois de suite, après avoir été rouge sur le SIRET absent du XML. `scripts/test-client-du-brouillon.ts` : 9 verts. `scripts/test-documents-en-regle-db.ts` : 28 verts, dont quatre neufs, vus rouges avant la correction. Les 63 suites base : 63 sur 63 vertes. Les 35 suites navigateur : 35 sur 35 vertes (`npm run test:e2e -- --seulement "<les 35>"`). `npx tsc --noEmit` : 0 erreur. Gardes : `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`, `test-nom-cause`, `test-aucune-fleche`, `test-todo-sans-titre-menteur`, `test-outil-requis` verts ; `garde-tirets` et `garde-doublons` : `{}` sur les douze fichiers.
- **L'écran de la facture après « Entreprise » posé sur la fiche** : **regardé** (`npm run voir -- /chantiers/<id>/facture --large`) sur un brouillon créé sans civilité, la fiche passée ensuite à « Entreprise » avec un SIRET : la ligne en base, vide avant l'ouverture, porte `entreprise` et le SIRET après ; l'écran offre « Sous-traitance, sans TVA », carte réservée aux entreprises, pour un client nommé « Jardins Tardifs ».

- **Troisième temps.** `scripts/test-annuaire-facture.ts` : 8 verts. `scripts/test-plateforme-facture-db.ts` : 17 verts (8 rouges avant l'adaptation, Pennylane n'étant plus offert sans annuaire ; le cas BT-49 rouge, l'adresse débranchée). `scripts/test-facture-x.ts` : 28 verts. `npm run test:e2e -- --seulement "facture-x-de-l-ecran"` : 9 sur 9. Base montée : `test-facture-x-emission-db`, `test-documents-en-regle-db`, `test-rubriques-reglages`, `test-acces-roles` verts ; gardes `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-nom-cause`, `test-garde-tirets`, `test-outil-requis` verts ; `npx tsc --noEmit` : 0 erreur. **Pas vérifié** : un vrai annuaire (aucune plateforme offerte ; le lot de la liaison Super PDP le jouera sur son bac à sable).

## La batterie

Pas jouée. Niveau 3 (`npm run verifier:avant-livraison`) : elle attend son « oui », et `main` aussi.

## La mesure

- trouvé par la revue : 37 (11 au premier temps, 10 au second, 16 au troisième)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| ~~Le cadre de facturation (BT-23) : la planche du réglage « prestations, ventes de biens, les deux », et chez qui répond « les deux », la question sur chaque facture (travaux par défaut)~~ | codé le 27 décembre 2026, sur ses choix de la planche : `docs/lot-ce-que-vous-facturez.md` |
| Les autres mentions neuves du même article, à émettre au 1er septembre 2027 : SIREN du client exigé, « Option pour le paiement de la taxe d'après les débits », adresse de livraison | la session, avec le lot du cadre de facturation ; lui sur la planche |
| Plantes fournies et plantées : 10 ou 20 % | son comptable (`docs/check-up-legal-documents.md`) |
| L'adresse du client (BT-49) devant un vrai annuaire : ce que rend celui de Super PDP pour Tricatel, et pour un SIREN inconnu (liste vide, ou 404) | le lot de la liaison Super PDP par bouton OAuth, planche d'abord, sur son bac à sable |
| Le rappel du code postal du siège (sans lui, la facture repart en PDF ordinaire, sans le dire) | lui, sur une planche |
| Les mots du rappel des pénalités sur le devis, pour une entreprise et un particulier | lui |
| La batterie et la poussée sur `main` | son « oui » |
