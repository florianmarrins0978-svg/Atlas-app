# Les trois mentions de la facture en notes codées : la Factur-X passe BR-FR-05, puis se juge depuis l'écran

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Pénalités, 40 € et escompte : chacun sa note codée (PMD, PMT, AAB) | **fait** | `src/lib/mention-de-la-facture.ts`, `src/lib/facture-x.ts` (les `IncludedNote`) ; validateur de Super PDP rejoué sur trois factures, et règles françaises de la FNFE jouées par `scripts/test-facture-x.ts` sur cinq : BR-FR-05 ne sort plus |
| Les règles françaises jouées par les tests de Cause | **fait** | `scripts/_outils-facture-x.ts` (`reglesFrancaises`), `scripts/test-facture-x.ts` |
| Le texte imprimé sur ses factures ne change pas | **tenu** | `scripts/test-facture-x.ts`, « la phrase imprimée reste celle d'avant, au caractère près », pour une entreprise, un particulier et une mairie ; `scripts/test-identite-entreprise.ts` par le PDF lui-même |
| Le devis d'une mairie annonçait le taux des entreprises | **corrigé** (trouvé par la revue) | `src/lib/conditions-documents.ts` : le rappel lit la catégorie du client ; `scripts/test-documents-en-regle.ts`, `scripts/test-client-public.ts` |
| Le cadre de facturation (BT-23) | **pas fait** : sa décision est prise, la planche d'abord | `docs/facture-electronique-plateforme-comprise.md` |
| L'adresse électronique du client (BT-49) | **pas fait** : sa décision A (l'annuaire, sans case) demande l'annuaire du bac à sable | même document |
| **Second temps.** Des tests réels : une facture émise depuis l'écran, son vrai fichier jugé | **fait** | `scripts/test-facture-x-de-l-ecran-e2e.ts` : code postal du siège dans Réglages, « Entreprise » et SIRET sur la fiche, « Envoyer en PDF » ; le PDF qui descend est la pièce archivée (son empreinte en base) ; veraPDF, EN 16931 (0 faute), règles françaises (seules BT-23 et BT-49) ; 9 sur 9 |
| Le même fichier devant le validateur de Super PDP | **même verdict** | rapport du 26 décembre sur `F2026-000013` : format factur-x EN 16931, schéma 0 faute, 84 contrôles européens 0 faute, 59 contrôles français : BR-FR-08 et BR-FR-12 seulement |
| Un SIRET tapé sur la fiche après la facture créée n'atteignait ni la pièce ni sa Factur-X | **corrigé** (trouvé par le test réel) | `src/lib/client-du-brouillon.ts` ; `brouillonALaFiche` (`src/server/repositories/factures.ts`) l'écrit dans le brouillon ; `scripts/test-documents-en-regle-db.ts`, `scripts/test-client-du-brouillon.ts` |
| Sa question : « seulement ces trois choix ? » | **oui, trois** | la loi : 242 nonies A, I, 8° bis de l'annexe II du CGI ; la norme : BR-FR-08, vingt codes, tous B, S ou M (`docs/facture-electronique-plateforme-comprise.md`, « Le cadre de facturation, lu dans la norme ») |
| Sa question : « que porte une facture sans fourniture ? » | **S** ; des fournitures posées aussi | même section : l'opération principale fixe la catégorie (257 ter, II du CGI) ; confiance moyenne à haute (une fiche de cas d'usage, pas le BOFiP) |

Une plateforme refuse encore toute facture de Cause, pour BT-23 et BT-49 seulement.

## Le second temps : des tests réels

Aucune suite ne jugeait le fichier qu'une facture émise depuis l'écran laisse dans Cause, et aucune ne le pouvait : l'adresse du compte de démonstration n'a pas de code postal, donc toute facture d'entreprise y partait en PDF ordinaire. La suite neuve fait le chemin du patron, de Réglages à « Envoyer en PDF », et juge ce qui descend avec les juges des autres suites, réunis dans `scripts/_juger-facture-x.ts`.

**Ce qu'elle a trouvé** : le patron touche « Entreprise » et tape le SIRET sur la fiche du client après avoir créé la facture (la case n'apparaît qu'une fois « Entreprise » touché). La pièce partait sans, figée sur la fiche du jour de sa création. La reprise de la fiche existait pour l'adresse seule, recomposée au vol à trois endroits.

**La correction** : une règle pure, `clientDuBrouillon` : seul le vide se reprend, et le SIRET vient avec la civilité sous laquelle il a été tapé. Le dépôt l'écrit dans la ligne du brouillon (`brouillonALaFiche`) dès que l'écran, l'aperçu, le refus ou l'émission la lisent. Tous les autres lecteurs, la case des services à la personne, la sous-traitance, l'échéance d'une mairie, lisent donc la même ligne. C'est ce que fait déjà le brouillon d'un devis à chaque ouverture (`getOuCreerDevisBrouillon`).

**Ce que la correction a supprimé** :
- `adressesDuJour`, puis `leClientDuJour` : la reprise recomposée au vol, et ses trois fusions dans l'aperçu, le refus et l'émission (`...adresses`, `...leClient`), remplacées par la ligne écrite.
- dans `scripts/test-facture-x.ts`, ses copies locales du contrôleur, du lecteur des fichiers joints, de `fluxBrut` et de l'appel à veraPDF ; dans `scripts/test-facture-x-emission-db.ts`, son propre lecteur des fichiers joints et son `fluxBrut` : un seul lecteur reste (`grep -rn 'function fluxBrut' scripts/` : 1).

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

## Les tests

- `scripts/test-facture-x.ts` : 26 verts. Neufs : la phrase imprimée au caractère près ; les trois notes codées (avec la note de la franchise) ; les règles françaises de la FNFE sur les cinq factures types, qui ne refusent que BT-23 et BT-49 (`ENCORE_REFUSE`, une liste qui doit se vider) ; un témoin à la note unique, refusé sur BR-FR-05 pour PMD, PMT et AAB.
- `scripts/test-identite-entreprise.ts` : 10 verts. Un neuf : une mairie, facture et acompte, par le PDF.
- `scripts/test-documents-en-regle.ts` : 38 verts. Un neuf : le devis d'une mairie dit le taux public.
- `scripts/test-client-public.ts` : vert, son test des 40 € réécrit sur la catégorie.
- Base montée (`source scripts/monter-base-locale.sh`) : `test-identite-entreprise`, `test-facture-mairie-db` (10), `test-documents-en-regle-db` (24), `test-papier-facture-db`, `test-facture-sans-devis-db` (21), `test-facture-d-exemple-db` (6), `test-numero-rm-sur-les-pieces-db` (5), `test-numero-tva-sur-la-facture-db` (4), `test-travaux-supplementaires-db` (18) : verts.
- Navigateur : `test-facture-e2e`, `test-envoyer-la-facture-e2e`, `test-papier-facture-e2e`, `test-devis-complet-e2e`, `test-devis-papier-e2e` : verts.
- **Second temps.** `scripts/test-facture-x-de-l-ecran-e2e.ts` : 9 sur 9, deux fois de suite, après avoir été rouge sur le SIRET absent du XML. `scripts/test-client-du-brouillon.ts` : 9 verts. `scripts/test-documents-en-regle-db.ts` : 28 verts, dont quatre neufs, vus rouges avant la correction. Les 63 suites base : 63 sur 63 vertes. Les 35 suites navigateur : 35 sur 35 vertes (`npm run test:e2e -- --seulement "<les 35>"`). `npx tsc --noEmit` : 0 erreur. Gardes : `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`, `test-nom-cause`, `test-aucune-fleche`, `test-todo-sans-titre-menteur`, `test-outil-requis` verts ; `garde-tirets` et `garde-doublons` : `{}` sur les douze fichiers.
- **L'écran de la facture après « Entreprise » posé sur la fiche** : **regardé** (`npm run voir -- /chantiers/<id>/facture --large`) sur un brouillon créé sans civilité, la fiche passée ensuite à « Entreprise » avec un SIRET : la ligne en base, vide avant l'ouverture, porte `entreprise` et le SIRET après ; l'écran offre « Sous-traitance, sans TVA », carte réservée aux entreprises, pour un client nommé « Jardins Tardifs ».

## La batterie

Pas jouée. Niveau 3 (`npm run verifier:avant-livraison`) : elle attend son « oui », et `main` aussi.

## La mesure

- trouvé par la revue : 21 (11 au premier temps, 10 au second)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| Le cadre de facturation (BT-23) : la planche du réglage « prestations, ventes de biens, les deux », et chez qui répond « les deux », la question sur chaque facture (travaux par défaut) | lui, sur la planche |
| Les autres mentions neuves du même article, à émettre au 1er septembre 2027 : SIREN du client exigé, « Option pour le paiement de la taxe d'après les débits », adresse de livraison | la session, avec le lot du cadre de facturation ; lui sur la planche |
| Plantes fournies et plantées : 10 ou 20 % | son comptable (`docs/check-up-legal-documents.md`) |
| L'adresse du client (BT-49) depuis l'annuaire : la route de l'annuaire au bac à sable de Super PDP | la session, avec ses identifiants du bac à sable |
| Les mots du rappel des pénalités sur le devis, pour une entreprise et un particulier | lui |
| La batterie et la poussée sur `main` | son « oui » |
