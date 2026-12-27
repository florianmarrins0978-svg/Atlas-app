# La fiche signée garde sa carte ; le retour d'intervention et le contrat d'entretien envoyés gardent leur en-tête

*27 décembre 2026. Branche `claude/sweet-lovelace-9xujbo`, après la fiche de sécurité arrêtée (`docs/lot-fiche-securite-croquis.md`). Pas sur `main` : tu as refusé la batterie.*

## La demande

Les deux points que la revue de la fiche de sécurité te laissait (« Ce qui reste ouvert », `docs/lot-fiche-securite-croquis.md`) : la carte IGN d'une fiche signée refaite à chaque impression ; le retour d'intervention envoyé qui relit ton entreprise du jour. Ta réponse :

> Oui il faut garde au moment de la signature
> Ok pour le retour

Puis, quand je t'ai prévenu de la batterie :

> Non pas de batterie

## Les inventaires

Le lot part du dernier commit poussé, `f6e81178c`.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `(git diff --name-only f6e81178c; git ls-files --others --exclude-standard) \| sort -u` | 40 avec ce document, plus sa page et celle du lot d'avant (dont le renommage de la 0261 en 0262 et de son essai) |
| écrans atteints | `npm run niveau` (mesuré sur toute la branche depuis `main`) | 88 : le schéma de la base est touché |
| ce qui fait la carte imprimée | `grep -rlw carteDuPointImprimee src scripts appli` | 3 : son fichier, la signature (`fiche-securite-actions.ts`), la route du PDF |
| ce qui imprime la carte d'une fiche signée | `grep -rlw laCarteDeLaFicheSignee src scripts appli` | 5 : le PDF composé depuis la base, la signature, un commentaire du fichier de la carte, deux suites |
| ce qui lit et écrit une fiche sans sa carte | `grep -c COLONNES_DE_LA_FICHE src/server/repositories/fiches-securite.ts` ; `grep -c "\.select()\|\.returning()" src/server/repositories/fiches-securite.ts` | 13 emplois ; 0 lecture ni écriture qui ramène toutes les colonnes |
| ce qui lit l'arrêt d'une signature | `grep -rnw arretDeLaSignature src` | 8 lignes : la règle et son emploi pour le chantier (`src/lib/fiche-securite.ts`), deux emplois pour la carte (`pdf-de-la-fiche-de-securite.ts`), un import, trois commentaires |
| ce qui signe une fiche | `grep -rlw signerLaFiche src scripts appli` | 7 : le dépôt, l'action, un commentaire de la règle, trois suites, la visite guidée (qui ne fait pas la carte : la première impression la fera) |
| ce qui lit un retour envoyé | `grep -rlw lireRapportParJeton src scripts appli` | 12 : le dépôt, le dossier du client (deux fichiers), la route des fichiers (un commentaire), les deux pages, trois suites, le bouchon de la démo et son paquet bâti |
| ce qui reçoit un retour envoyé | `grep -rlw RapportPublic src scripts appli` | 6 : le dépôt, l'écran (`RapportEntretien.tsx`), le PDF, trois suites |
| ce qui compose le PDF du retour | `grep -rlw "composerRapportEntretienPdf\|genererPdfRapportEntretien" src scripts` | 6 : le PDF, la route du dossier, quatre suites |
| ce qui envoie un retour | `grep -rlw figerPassage src scripts appli` | 12 |
| ce qui lit un contrat envoyé | `grep -rlw "lireContratParJeton\|pdfDuContratParJeton\|pdfDuContratPourLePatron" src scripts appli` | 5 : le dépôt, la page du client, ses deux routes PDF (client et patron), la suite base |
| papiers recomposés avec l'émetteur du jour | `grep -rn "identiteDeLEmetteur(\|emetteurDuJour(" src \| grep -v "export "` | 11 lignes : 7 dans les factures (à l'émission, pour un brouillon, pour l'exemple des Réglages, et la fonction qui lit l'émetteur), 2 dans la facture d'acompte (à l'émission ; le repli d'une pièce d'avant la 0265), 1 dans le retour (à l'envoi), 1 dans le contrat (à l'envoi et pour son brouillon) |
| lectures de l'émetteur du jour | `grep -rlw emetteurDuJour src` | 4 fichiers : la facture, la facture d'acompte, le retour, le contrat (une seule lecture, `emetteurDuJour`, depuis la revue) |
| documents qui relisent le nom de l'entreprise du jour | `git grep -n -e 'entrepriseNom: entreprises.nom' -- src/server/repositories` | 3 : le repli du retour (code d'avant la 0263), la page du choix des dates d'un contrat, le message d'une idée (ni envoyés une fois pour toutes ni signés) |
| pages publiques par jeton | `ls -d src/app/*/\[jeton\] src/app/*/*/\[jeton\]` | 8 : comptable (un accès, pas un document), contrat (figé par ce lot), choix des dates (un échange en cours), devis et facture (figés à l'émission), entretien et son document (figés par ce lot), facture d'acompte (figée par ce lot) |
| ce qui fait ou lit une facture d'acompte par son lien | `grep -rlw "factureDAcompteParJeton\|faireLaFactureDAcompte" src scripts appli` | 9 : le dépôt, deux actions, la page du client, cinq suites |
| ce qui efface un client | `grep -rlw "effacerClientDans\|effacerClient" src scripts appli` | 17 |
| ce qui date le contrat | `grep -rlw jourDuContrat src scripts` | 4 : la règle, le PDF (dépôt), la page du client, sa suite |
| documents composés par le moteur commun | `grep -rln "composerDocument(" src` | 7 fichiers : devis, facture, avoir (figés à l'émission), contrat (figé par ce lot), retour (figé par ce lot), fiche chantier (papier interne, refait à la demande), le moteur |
| suites navigateur qui ouvrent ces écrans | `grep -l "fiche-de-securite\|fiches-securite\|/entretien/\|/contrat/" scripts/*-e2e.ts \| wc -l` ; `ls scripts \| grep "acompte.*-e2e"` | 5 : `contrat-quitte`, `fiche-chantier`, `fiche-securite`, `pages-publiques-sans-navigation`, `travaux-a-faire` ; et pour la facture d'acompte, `facture-d-acompte` et `factures-d-acompte-chez-la-comptable` |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la carte imprimée devient UNE image assemblée (`composerLaCarte`, `CarteImprimee`) | `grep -rn "tuiles" src/server/pdf` : 2 lignes, deux imports du fichier de la carte ; plus aucun PDF ne pose des tuiles une à une | `grep -rlw CarteImprimee src scripts` : 4 | `npx tsx scripts/test-fiche-securite.ts` (35), `npx tsx scripts/test-fiche-securite-croquis-db.ts` (16, dont la tuile illisible et l'absente) ; la page 1 d'un PDF rendue et regardée |
| `fiches_securite.carte_signee` (0262), gardée par `laCarteDeLaFicheSignee` | `grep -rnw arretDeLaSignature src` : la carte et le chantier passent par la même règle | `grep -rlw laCarteDeLaFicheSignee src scripts` : 4 ; `grep -rlw signerLaFiche src scripts appli` : 7 | `npx tsx scripts/test-fiche-securite-croquis-db.ts` (l'IGN changé ou muet, la RLS, « Modifier », la fiche d'avant, deux impressions à la fois, le code d'avant), `npx tsx scripts/test-migration-0262-base-habitee.ts` (3), l'e2e de la fiche (21). Les vraies tuiles de l'IGN, une fois `data.geopf.fr` ouvert au réseau de la session : `carteDuPointImprimee` sur Nantes, Paris et Lyon rend trois cartes entières de 640 × 250 (0,4 à 1,4 s), celle de Nantes regardée |
| `arretDeLaSignature`, sortie de `ceQueDitLaFiche` | `grep -rn "arreteLe).getTime()" src` : une seule comparaison d'âge | `grep -rlw ceQueDitLaFiche src` : 5 | `npx tsx scripts/test-fiche-securite-croquis-db.ts`, `npx tsx scripts/test-fiches-securite-recherche.ts` (10), `npx tsx scripts/test-assistant-joint-les-pieces-db.ts` (14) |
| l'en-tête du retour figé à l'envoi (0263, `enTeteDuRetour`, `figerPassage`) | `git grep -n -e 'entrepriseNom: entreprises.nom' -- src/server/repositories` : 3, voir les inventaires ; le contrat d'entretien, trouvé par `grep -rn "identiteDeLEmetteur(" src`, corrigé dans ce lot | `grep -rlw lireRapportParJeton src scripts appli` : 12 ; `grep -rlw figerPassage src scripts appli` : 12 | `npx tsx scripts/test-passage-entretien.ts` (27), `npx tsx scripts/test-migration-0263-base-habitee.ts` (3), `npx tsx scripts/test-dossier-client-db.ts` (3), `npx tsx scripts/test-fiche-signee-db.ts` (5), e2e `fiche-chantier` (14, dont « Envoyer fige le rapport »), `fiche-client`, `tout-telecharger-client`, `pages-publiques-sans-navigation` ; les deux pages et le PDF regardés |
| le PDF du retour ne reçoit plus que le rapport (`{ rapport }`) | `grep -rn "getEntreprise(" src/app/api` : 1, l'export de ses données (`mes-donnees`), pas un PDF ; plus aucune route de PDF ne relit l'entreprise | `grep -rlw "composerRapportEntretienPdf\|genererPdfRapportEntretien" src scripts` : 6 | `npx tsx scripts/test-dossier-du-client.ts` (8), `npx tsx scripts/test-fiche-signee-pdf.ts` (2), `npx tsx scripts/test-rapport-civilite-pdf.ts` (3), `npx tsx scripts/test-polices-documents.ts` (98) |
| l'en-tête du contrat figé à l'envoi (0264, `enTeteDuContrat`, `envoyerContrat`) | `grep -rln "composerDocument(" src` : 7, voir les inventaires | `grep -rlw "lireContratParJeton\|pdfDuContratParJeton\|pdfDuContratPourLePatron" src scripts appli` : 5 | `npx tsx scripts/test-contrats-entretien-db.ts` (cas neuf : signé, puis tout changé ; le brouillon ; le code d'avant), `npx tsx scripts/test-migration-0264-base-habitee.ts` (3, l'objet SQL comparé à celui du code), `npx tsx scripts/test-contrat-signe-pdf.ts` (3), `npx tsx scripts/test-contrats-entretien.ts` (18), e2e `contrat-quitte` et `pages-publiques-sans-navigation` |
| la carte ne se garde qu'entière, faite après la réponse (`after`) | `grep -rn "after(" src/app --include=*.ts`: le dépôt s'en sert déjà pour ce qui ne doit pas faire attendre (`src/app/devis/[jeton]/actions.ts:135`) ; lu : `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/after.md` | `grep -rlw laCarteDeLaFicheSignee src scripts appli` : 5 | `npx tsx scripts/test-fiche-securite-croquis-db.ts` (16 ; le cas de la carte réécrit : une carte manquée puis trouée ne se garde pas, la première entière se garde, une carte gardée ne redemande pas l'IGN), l'e2e `fiche-securite` (la signature au doigt, puis l'enregistrement) |
| la fiche se lit et s'écrit sans sa carte (`COLONNES_DE_LA_FICHE`) | `grep -c "\.select()\|\.returning()" src/server/repositories/fiches-securite.ts` : 0 | les 13 emplois du même fichier ; tous les appelants de `ficheDuChantier`, `enregistrerLaFiche`, `signerLaFiche`, `rouvrirLaFiche`, `completerLaFicheSignee` | `npx tsx scripts/test-fiche-securite-db.ts` (14), `test-fiche-securite-croquis-db.ts` (16), `test-fiche-signee-db.ts` (5), `test-fiches-securite-recherche.ts` (10), `test-assistant-joint-les-pieces-db.ts` (14), `test-patron-sur-les-chantiers-db.ts` (8), `test-retour-intervention-db.ts` (19), `test-roles-dans-l-entreprise-db.ts` (11) |
| le retour et le contrat lisent l'émetteur par `emetteurDuJour` | `grep -rlw emetteurDuJour src` : 4 ; plus aucune lecture à la main de l'entreprise pour un en-tête | `figerPassage`, `envoyerContrat`, `lireContratParJeton`, `pdfDuContrat` | `npx tsx scripts/test-passage-entretien.ts` (27), `test-contrats-entretien-db.ts` (21), `test-migration-0264-base-habitee.ts` (3), `test-dossier-client-db.ts` (3), `test-fiche-signee-db.ts` (5) |
| effacé, le client emporte ses coordonnées figées (`effacerClientDans`) | les deux tables qui figent des coordonnées du client par ce lot : `passages_entretien` et `contrats_entretien` ; les factures et devis gardent leur client par la loi, et la fiche de sécurité n'en fige que le nom | `grep -rlw "effacerClientDans\|effacerClient" src scripts appli` : 17 | `npx tsx scripts/test-contrats-entretien-db.ts` (cas neuf), `test-pieces-importees-db.ts` (34), `test-retention-effacement.ts` (24), `test-coordonnee-de-cet-envoi-db.ts` (11), `test-acompte-par-la-banque-db.ts` (26), `test-acomptes-notes-db.ts` (19), `test-avance-immediate-db.ts` (16), `test-dossiers-arrosage-db.ts` (10), `test-liens-dans-l-entreprise-db.ts` (7), `test-rapprochement-client-db.ts` (10), `test-fermeture-compte-db.ts` (30) |
| la page du contrat date la franchise de l'envoi (`jourDuContrat`) | `grep -rn "jourIso(new Date())" src/app` : plus aucune page publique de document ne date une loi du jour où on l'ouvre | `grep -rlw jourDuContrat src scripts` : 4 | `npx tsx scripts/test-contrats-entretien.ts` (19, dont le cas neuf), la page `/contrat/<jeton>` regardée |
| la facture d'acompte fige le nom de son émetteur (0265) | `ls -d src/app/*/\[jeton\] src/app/*/*/\[jeton\]` : 8 pages publiques, voir les inventaires | `grep -rlw "factureDAcompteParJeton\|faireLaFactureDAcompte" src scripts appli` : 9 | `npx tsx scripts/test-facture-d-acompte-db.ts` (36, dont le cas neuf), `test-acompte-par-la-banque-db.ts` (26), `test-fermeture-compte-db.ts` (30), `test-rectifications-db.ts` (20), e2e `facture-d-acompte` et `factures-d-acompte-chez-la-comptable` ; la page de la pièce : **pas regardée** (la démo n'a aucune facture d'acompte ; le cas base lit ce que la page affiche) |
| le mode d'emploi de « Corriger une fiche déjà signée » | `grep -n "fiche-securite" src/lib/fiches-mode-emploi/planning.ts` : la seule fiche qui parle d'une fiche signée qu'on change | `src/lib/mode-emploi.ts`, que lit l'assistant | `npx tsx scripts/test-mode-emploi.ts` (39) |

## La revue indépendante

Le skill `revue-des-oublis`, un agent qui n'a vu ni la conversation ni mes conclusions, sur le diff depuis `f6e81178c`. Douze trouvailles, chacune relue dans le code avant d'en décider :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce que devient ce qui est figé quand le client est effacé : `effacerClientDans` (`src/server/repositories/donnees-client.ts`) | 1. effacé, un client laissait son adresse et son téléphone dans le retour envoyé et le contrat parti, que ce lot venait de figer | **corrigé** : mis à vide avec sa fiche, son nom reste (`donnees-client.ts`, avant `const echeance`) ; cas neuf de `npx tsx scripts/test-contrats-entretien-db.ts`, vu rouge quand l'adresse reste dans le retour |
| les autres pages publiques par jeton qui relisent l'entreprise : `src/app/factures/acompte/[jeton]/page.tsx:38`, `factureDAcompteParJeton` | 2. la page d'une facture d'acompte émise lisait le nom de l'entreprise du jour, son PDF celui de l'émission | **corrigé** : migration 0265, le nom figé à l'émission (`faireLaFactureDAcompte`) et relu par la page ; cas neuf de `npx tsx scripts/test-facture-d-acompte-db.ts`, vu rouge quand la page lit le jour et quand l'émission ne fige rien |
| les dates de loi sur la page et sur le papier du contrat : `src/app/contrat/[jeton]/page.tsx:48`, `src/server/repositories/contrats-entretien.ts:502` | 3. la page datait la phrase de la franchise du jour où le client l'ouvre, le PDF du jour de l'envoi ; la loi change le 1er janvier 2027 | **corrigé** : une seule règle, `jourDuContrat` (`src/lib/contrats-entretien.ts`), pour la page et le PDF ; cas neuf de `npx tsx scripts/test-contrats-entretien.ts`, vu rouge quand la règle prend le jour d'ouverture |
| la carte gardée le jour d'une panne de l'IGN : `laCarteDeLaFicheSignee` (`src/server/pdf/pdf-de-la-fiche-de-securite.ts`) | 4. l'IGN muet ou troué à la signature, la fiche gardait « pas de carte » ou une carte trouée pour toujours | **corrigé** : seule une carte entière se garde, l'impression suivante réessaie ; `CarteSignee` (`src/lib/carte-du-point.ts`) ne connaît plus d'image absente ni incomplète ; `npx tsx scripts/test-fiche-securite-croquis-db.ts` vu rouge quand une carte trouée se garde |
| ce que le contrat figé imprime : `src/server/pdf/contrat-pdf.ts`, `identiteDeLEmetteur` (`src/server/repositories/factures.ts:357`) | 5. l'IBAN figé sur un contrat qui court plusieurs mois | **écarté** : c'est ce que le client a signé, et ta règle pour une pièce signée ; chaque facture du contrat demande le paiement avec l'IBAN du jour de son émission (`COLONNES_EMETTEUR` porte `iban`, figé sur la facture). Écrit dans `ARCHITECTURE.md` §775 |
| les lectures de l'émetteur : `emetteurDuJour` (`src/server/repositories/factures.ts:419`) | 6. l'en-tête du contrat relisait l'émetteur à la main, et `figerPassage` aussi | **corrigé** : les deux passent par `emetteurDuJour` ; `grep -rlw emetteurDuJour src` : 4 fichiers ; `npx tsx scripts/test-passage-entretien.ts` (27) et `test-contrats-entretien-db.ts` (21) verts |
| les écrans touchés et regardés : `npm run voir` | 7. la page et le PDF du contrat n'avaient pas été regardés | **corrigé** : contrat envoyé sur la démo, entreprise renommée, `npm run voir -- /contrat/<jeton>` et le PDF rendu par `pdftoppm` : tous deux disent encore « Atelier Démo EI » |
| la mémoire du dépôt : `ls docs/lot-*.html` | 8. les pages des deux documents de retour n'étaient pas refaites | **corrigé** : `node scripts/md-en-page.mjs` sur les deux, à la fin du lot |
| ce que la signature attend : `signerLaFicheAction` (`src/app/planning/fiche-securite-actions.ts`) | 9. la signature attendait l'IGN, jusqu'à six secondes | **corrigé** : la carte se fait après la réponse, par `after` (lu : `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/after.md` ; déjà employé par `src/app/devis/[jeton]/actions.ts:135`) ; e2e `fiche-securite` vert |
| les couches : `src/server/db/schema.ts:15`, `enTeteDuContrat` | 10. la règle « figé sinon le jour » du contrat vit dans `src/server`, et le schéma importe son type d'un dépôt | **écarté** : le repli lit la base, il ne peut pas descendre dans `src/lib` ; le type est celui de `identiteDeLEmetteur` (22 champs), le réécrire dans `src/lib` le doublerait ; `import type` est la seule remontée permise (`CLAUDE.md` §4 sexies) et `npx tsx scripts/test-couches.ts` est vert |
| la mémoire du dépôt : `TODO.md` | 11. le titre de la section ne parlait que de la fiche, elle tient aussi les contractions 0263 et 0264 | **corrigé** ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` vert |
| le coût des lectures : `src/server/repositories/fiches-securite.ts`, ses `select()` | 12. chaque ouverture et chaque enregistrement de la fiche relisait l'image de la carte, une centaine de kilo-octets | **corrigé** : `COLONNES_DE_LA_FICHE`, toutes les colonnes moins la carte, que seule `carteGardeeDeLaFiche` lit ; `grep -c "\.select()\|\.returning()" src/server/repositories/fiches-securite.ts` : 0. Aucun test neuf : rien ne change de ce que la fiche rend ; les huit suites de la fiche restent vertes |
| ce qu'elle n'a pas pu vérifier | la date de signature lue à la milliseconde face à `date_trunc('milliseconds')` ; les vraies tuiles de l'IGN ; le bouchon de la démo (`appli/scripts/demo-outils/bouchons/fiches.ts:200`) qui rend un retour sans les champs neufs ; les numéros de migration des autres branches | la milliseconde : **vérifiée**, le pilote coupe les microsecondes (`postgres-date` : `03.456789` rend `03.456Z`, `03.9999` rend `03.999Z`), ce que la garde compare ; les tuiles : **vérifiées** une fois `data.geopf.fr` ouvert au réseau de la session (`carteDuPointImprimee` sur Nantes, Paris et Lyon : trois cartes entières de 640 × 250, celle de Nantes regardée ; dans cette session, le `fetch` de Node ne passe par le proxy qu'avec `NODE_USE_ENV_PROXY=1`, un réglage propre à cette session) ; le bouchon : **laissé**, la démo ne fait pas de PDF et son écran ne lit que le nom de l'entreprise ; les numéros : **vérifiés** après `git fetch origin`, 0262 à 0265 libres partout (le plus haut ailleurs : 0261, `epic-clarke-zot062`) |

## Ce que la correction a supprimé

- les tuiles posées une à une dans le PDF de la fiche (une image composée à la place) ;
- la lecture de l'entreprise par la route du dossier client (`getEntreprise` dans `src/app/api/clients/[id]/dossier/route.ts`) et par le PDF du retour ;
- deux lectures de l'émetteur écrites à la main (`figerPassage`, l'en-tête du contrat) ;
- la carte « pas de carte » ou trouée gardée pour toujours, et le champ `incomplete` d'une carte gardée ;
- le `try/catch` qui faisait attendre la signature (remplacé par `after`, qui ne la fait pas attendre).

## Ce qui a été fait autrement, ou refusé

- **Le contrat d'entretien n'était pas dans ta question.** Le même défaut que le retour, trouvé en le cherchant ailleurs ; corrigé sans te le demander, par ta règle du 21 décembre (corriger tout ce qui tient au lot).
- **Les retours et contrats déjà partis sont figés sur ce qu'ils montrent le jour de la migration**, pas sur « non enregistré » : l'écart à `.claude/rules/migrations.md` est écrit en tête des migrations 0263 et 0264.
- **Les factures d'acompte déjà émises ne se rattrapent pas** : leur table est immuable (0256), et la migration ne l'ouvre pas ; leur page dit le nom du jour, comme avant. Il n'y en a au plus qu'une semaine (la 0256 date du 20 décembre).
- **Un retour envoyé par le code d'avant la 0263 lit l'entreprise du jour, sans les coordonnées du client** : le temps du déploiement seulement ; la contraction est dans `TODO.md`.
- **La migration de la fiche arrêtée passe de 0261 à 0262** : `epic-clarke-zot062` a pris le 0261 entre-temps.

## Les contrôles

- `npx tsc --noEmit` : 0 erreur.
- Suites base, toutes vertes (le nombre de cas entre parenthèses) : fiche de sécurité croquis (16), fiche de sécurité base (14) et règles (35), fiche signée base (5) et PDF (2), recherche des fiches (10), l'assistant joint les pièces (14), patron sur les chantiers (8), retour d'intervention (19), rôles (11), passage d'entretien (27), dossier du client (8) et base (3), civilité du retour (3), contrats règles (19) et base (21), contrat signé PDF (3), facture d'acompte (36), acompte par la banque (26), notes d'acompte (19), avance immédiate (16), pièces importées (34), rapprochement (10), liens dans l'entreprise (7), coordonnée de cet envoi (11), dossiers d'arrosage (10), rétention et effacement (24), fermeture du compte (30), rectifications (20), dates du mois (10), hivernage (7), fiche client (21), appariement (0 échec), polices des documents (98), mode d'emploi (39), photos debout (13) ; migrations sur base habitée : 0262 (3), 0263 (3), 0264 (3).
- Chaque correction vue rouge sur l'état dégradé, puis rendue : la carte trouée gardée, l'impression qui ignore la carte gardée, la page de la facture d'acompte qui lit le jour, l'émission qui ne fige rien, le jour du contrat pris au jour d'ouverture, l'adresse du client effacé restée dans le retour ; et, plus tôt dans le lot, quatorze dégradations de la carte, du retour, du contrat et des migrations.
- Suites navigateur : `fiche-securite, travaux-a-faire, fiche-entretien, tout-telecharger-client, fiche-client, pages-publiques-sans-navigation, fiche-chantier, contrat-quitte, facture-d-acompte, factures-d-acompte-chez-la-comptable` : **15/15 suites**, aucun ✗.
- Gardes : pas de doublon, pas de pansement, pas de code mort, couches, chartes lisibles, chiffre dans la case, toujours un retour (555 écrans), nom Cause, aucune flèche, titres de `TODO.md`, une seule recherche, tirets, doublons : tous verts.
- Écrans regardés : le PDF de la fiche avec sa carte composée ; les deux pages du retour et son PDF après le renommage de l'entreprise ; la page du contrat et son PDF après le renommage. La page d'une facture d'acompte : **pas regardée**.
- `npm run niveau` : **niveau 3**, 88 écrans. La batterie (`npm run verifier:avant-livraison`) : **pas jouée**, tu l'as refusée (« Non pas de batterie »).

## Ce qui reste ouvert

| | Qui le tranche |
|---|---|
| la batterie, puis `main` | toi : rien n'est livré tant que ce n'est pas sur `main` |
| les trois contractions (0262, 0263, 0264), dans `TODO.md` | une session, quand ces migrations tournent sur ton espace |
| le fond de croquis remplacé, et « Arbre 3 » sans troisième arbre (`TODO.md`) | toi |

## La mesure

- trouvé par la revue : 12 (10 corrigés, 2 écartés avec leur raison)
- trouvé par le patron après livraison : 0
