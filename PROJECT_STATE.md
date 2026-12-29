# État du projet

## LA BATTERIE COMMUNE DE LA TVA D'UN PRIX D'ACHAT ET DE LA VISITE GUIDÉE (29 décembre 2026) : BATTERIE AU VERT (819 ET 290), SUR `main` LE 29 DÉCEMBRE 2026

Sur la branche `claude/intelligent-bell-53zc8t` : « Une étiquette importée se lit comme scannée » et « Le prix d'achat porte sa TVA » (ce lot, migration 0276), la visite guidée rejouée et les gestes des prix (session 6, migration 0275), réunis avec `main`. La référence d'un article et le coût d'un prix passent par une seule règle (`prixDepuisAchat`) ; la visite est refigée avec la TVA de chaque prix. Détail : `docs/lot-batterie-tva-et-visite.md`.

## LA BATTERIE COMMUNE DES SESSIONS 5, 7 ET 8 (28 décembre 2026) : DEUX BATTERIES, DÉFAUTS CORRIGÉS, SUR `main` LE 29 DÉCEMBRE

Sur la branche `claude/pensive-noether-enq6ik` : « Reprendre son devis » (lots 1 à 4), « Ce que vous facturez » (session 7) et la dictée coupée (session 8), réunis avec `main`. La batterie a trouvé trois défauts, corrigés à leur racine : l'en-tête du contrat d'entretien, la capitale de l'article d'un prix, et un chantier terminé sans date qui attendait encore un jour ; la seconde revue a trouvé ce dernier défaut dans l'assistant, les demi-journées à poser et la reprise, corrigés par la même règle (`estFini`). `main` refusionné deux fois ensuite (le registre sous le SIRET, les conditions générales) ; la troisième revue, sur la fusion, a fait lire « À l'étranger » au client reconnu à la création, et une seule lecture de la saisie de la fiche (`ceQuiVaSurSaFiche`). Le garde-fou a demandé une seconde batterie (le diff depuis la première atteignait le niveau 3) : jouée sur son « oui », verte (815 suites en base, 288 navigateur). Détail : `docs/lot-batterie-commune-28-decembre.md`.

## REPRENDRE SON DEVIS, LOT 4 : LA CASE RÉF. ET LA FACTURE EN CASES (28 décembre 2026) : CODÉ, PAS SUR `main`

Sur la branche `claude/pensive-noether-enq6ik`, avec les lots 1 à 3. La case Réf. sur la ligne, seulement en cases avec une colonne Réf. ; la facture en « Forme Cause », « Comme le devis » ou son tableau à elle (migration 0278). Détail : `docs/lot-la-facture-en-cases.md`. Niveau 3 : batterie sur son « oui », puis `main`.

## REPRENDRE SON DEVIS, LOT 3 : CE QUE LE LOT 2 LAISSAIT OUVERT (27 décembre 2026) : CODÉ, PAS SUR `main`

Sur la branche `claude/pensive-noether-enq6ik`, avec les lots 1 et 2. Sa page lue, chaque partie encadrée et nommée (`SaPageLue`) ; ses coordonnées au bas de chaque page du devis en cases. Détail : `docs/lot-ce-qui-manquait.md`. Niveau 3 : batterie sur son « oui », puis `main`. Les planches de la référence tapée et de la facture en cases suivent, en lots à part.

## REPRENDRE SON DEVIS, LOT 2 : LE TABLEAU EN CASES (27 décembre 2026) : CODÉ, PAS SUR `main`

Sur la branche `claude/pensive-noether-enq6ik`, avec le lot 1. « Un tableau en cases » dans « L'allure de mes devis » ; « Votre tableau » règle intitulés, colonnes, largeurs, hauteur et case TVA sur sa vraie page ; le papier du devis est dessiné en cases ; la photo lit son tableau. Migration 0277. Détail : `docs/lot-tableau-en-cases.md`. Niveau 3 : batterie sur son « oui », puis `main`.

## REPRENDRE SON DEVIS, LOT 1 : TOUTES SES PHRASES, CHACUNE À SA PLACE (27 décembre 2026) : CODÉ, PAS SUR `main`

Sur la branche `claude/pensive-noether-enq6ik`. La photo d'un devis rend chaque phrase que le sien écrit en plus, posée à sa place ; « Placer mon logo » tient six textes, chacun gardé, retiré ou supprimé (« Remettre » jusqu'à « Valider ») ; ceux du bas s'impriment sous le total, sur sa page ; une photo sans fond éteint le sien, à sa place. Niveau 3 : batterie non jouée (sa réponse : « Pas de batterie »). Le tableau en cases suit (lot 2). `ARCHITECTURE.md` §787, `docs/lot-forme-cause-toutes-les-phrases.md`, `docs/lot-supprimer-un-texte.md`.

## TOUTE SA MAIN D'ŒUVRE S'ADDITIONNE, SUR UNE SEULE LIGNE (25 décembre 2026) : CODÉ, PAS SUR `main`

Sur la branche `claude/sleepy-clarke-jaj23k`. Rajoutée, la main d'œuvre s'additionne à sa ligne ; son équipe et ses partenaires se combinent dans la feuille avant « Ajouter » ; une seule ligne Main d'œuvre par TVA. Niveau 3 : batterie non jouée (elle attend son oui). `ARCHITECTURE.md` §769, `docs/lot-main-oeuvre-s-additionne.md`.

## UNE REQUÊTE À LA FOIS SUR UNE CONNEXION (21 décembre 2026) : SUR `main` LE 22 DÉCEMBRE, BATTERIE VERTE

Sa réponse : *« Corrige le »*. L'avertissement de `pg` vu à l'import (*« already executing a query »*, que sa version 9 refusera) venait de seize dépôts qui lancent leurs lectures ensemble sur la connexion unique d'une transaction, et de `lireLEcran`. Corrigé à la naissance de chaque connexion (`src/server/db/une-requete-a-la-fois.ts`, posé par `client.ts` et par l'import des fiches phyto, qui avait le même défaut) : une requête à la fois, dans l'ordre des appels, rien de plus lent. Suite : `test-une-requete-a-la-fois-db`. Niveau 3 : la batterie attend son « oui ». `ARCHITECTURE.md` §755, `docs/lot-une-requete-a-la-fois.md`.

## LE DOSSIER SANS BANQUE, LES LOTS DE LA COMPTABLE, LE RÈGLEMENT RETIRÉ APRÈS L'ARRÊT, LE SCAN ET LA DICTÉE (21 décembre 2026) : BATTERIE UNIQUE VERTE, SUR `main`

Ses demandes : *« Ok mais fusionne avec la session 4 »*, *« Je veux qu'une batterie je veux pas qu'à la fin elle me dise qu'il reste encore qlqc à corriger ou un lot à coder et à jouer »*, puis *« Les intégrer »* pour les lots de la comptable. Branche locale `lot/dossier-sans-banque` : le dossier en cours qui se remplit sans banque (`docs/lot-dossier-sans-banque.md`, `docs/lot-sans-banque-la-suite.md`, migrations 0245 à 0250), la dictée de la session 4, le scan automatique et la reprise des 503 (`docs/lot-scan-automatique-code.md`, `docs/lot-pages-reprise.md`), les lots de la comptable (recherche, .zip, « Nouveau depuis votre passage », valider et rejeter, signer ; migration 0251), et le règlement retiré après l'arrêt refait sur le socle de `main` (migration 0252, `docs/lot-reglement-retire-apres-l-arret.md`). La batterie unique : 759 suites base sur 759, 266 suites navigateur sur 266 ; ses quatre rouges du premier passage corrigés entre les deux (`docs/lot-reglement-retire-apres-l-arret.md`, « La batterie unique »). Sur `main` le 22 décembre.

## LA FUSION DES SESSIONS 2, 3 ET 8, ET LEUR BATTERIE COMMUNE (21 décembre 2026) : SECONDE BATTERIE VERTE, SUR `main`

Sa demande : *« tu vas d'abord fusionner avec la session 8 et la session 3. Tu vérifies bien de prendre tout leur lot et de ne rien oublier. Et ensuite, tu joues une seule batterie pour vous trois »*. Branche `claude/hopeful-lovelace-852ypw` : mes cinq lots, les heures des rappels (session 8, migration 0244) et la photo qui reprend le logo (session 3, `ARCHITECTURE.md` §746). Rien n'est perdu (une commande compte chaque ligne de chacun). La première batterie : 744 suites base sur 745, 264 navigateur sur 264 ; le seul rouge, une capitale recollée en fusionnant, est corrigé. La revue indépendante a trouvé ensuite treize oublis, tous vrais, tous traités : un bas de page mêlé perdu en silence, des règles et un test de la session 3 perdus à la fusion, une seconde capitale recollée, une seconde conversion d'une toile, les mots « fond de page » en double, trois écrans non regardés, la mémoire des deux autres sessions, et le verdict rouge. Le §745 de la session 3 était pris par une autre branche : il devient §746. Ces corrections touchent la lecture d'un devis (niveau 3) : une seconde batterie, sur son « oui » (*« Oui mais pas de 3 eme batterie ! »*), toute verte : 745 suites base sur 745, 264 navigateur sur 264, la connexion derrière un proxy. Sur `main` le 21 décembre 2026. `docs/lot-fusion-sessions-2-3-8.md`.

## CORRIGER UN IMPORT AVANT DE RANGER (21 décembre 2026) : BATTERIE VERTE AVEC LES SESSIONS 3 ET 8, SUR `main`

Ses réponses : *« 1 oui / 2 oui / 3 rajouter un bouton cliquable supprimer le client en même temps »*, puis *« il faut pouvoir modifier toute les infos nom adresse num etc »*. À l'import, la croix retire une pièce et « Remettre » la rend ; le crayon d'un client corrige son nom, son adresse et son numéro ; le serveur rejoue la même règle (`lignesCorrigees`) et efface les pièces retirées dans la transaction du rangement. Sur la fiche, une pièce qui est tout ce qu'elle porte peut l'emporter (« Supprimer aussi »). `ARCHITECTURE.md` §741, `docs/lot-corriger-un-import.md`.

## UNE PIÈCE IMPORTÉE PAR ERREUR SE SUPPRIME (21 décembre 2026) : BATTERIE VERTE AVEC LES SESSIONS 3 ET 8, SUR `main`

Sa question : *« Si jamais il importe une facture qui n'est pas la facture de son entreprise, il s'est trompé, il peut pas la supprimer »*, puis *« met le même bouton supprimer qui existe déjà dans les clients »*. Sur la feuille d'une facture ou d'un devis importés, « Supprimer cette facture » ou « Supprimer ce devis », au dessin de « Supprimer ce client » (`BoutonSupprimer`), puis la même feuille de confirmation ; le patron seul, une pièce rangée seule. `ARCHITECTURE.md` §740, `docs/lot-supprimer-une-piece-importee.md`. Ce qui restait ouvert (retirer une pièce à l'import, changer un nom lu, retirer la fiche créée) est codé : la section du dessus.

## LES PHOTOS IMPORTÉES COUCHÉES SE REDRESSENT (21 décembre 2026) : BATTERIE VERTE AVEC LES SESSIONS 3 ET 8, SUR `main`

Sa demande : *« Code le redressement et fait la planche pas de batterie »*. Une facture importée en photo depuis octobre, rangée couchée dans son PDF, se réécrit debout une fois, à l'ouverture de l'accueil ; la photo ressort octet pour octet, un PDF importé tel quel n'est jamais recomposé. Migration 0243, expand seul. Le geste « Tourner », pour la photo couchée sans étiquette, est dessiné sur `main` (planche « Tourner une pièce »), pas codé. `ARCHITECTURE.md` §739, `docs/lot-redresser-les-pieces-couchees.md`.

## LE NIVEAU D'UN FICHIER D'`appli/` (16 décembre 2026) : BATTERIE VERTE AVEC LES SESSIONS 3 ET 8, SUR `main`

Le calcul du niveau voit ce que le produit charge hors de `src/` (les vues 3D de l'arrosage, et depuis la revue du 20 décembre ce qu'il nomme en toutes lettres : la visite guidée, le service worker, le manifeste), compte tout fichier compilé comme de l'outillage, et reconnaît une adresse écrite dans un gabarit (70 écrans sur 94 ont leur suite, 52 avant). Sa décision du 16 décembre : une seule batterie pour ce lot et celui des photos. `ARCHITECTURE.md` §738, `docs/lot-niveau-des-fichiers-d-appli.md`.

## UNE PHOTO DEBOUT SUR LE PAPIER (16 décembre 2026) : BATTERIE VERTE AVEC LES SESSIONS 3 ET 8, SUR `main`

Sur son « Ensuite code » aux points ouverts du lot du fond. Une photo de téléphone suit désormais son étiquette sur chaque PDF : logo, fond, logo des services à la personne, attestation d'assurance, dossier du comptable, fiches de sécurité, facture importée en photo, plan d'arrosage. Une seule porte (`image-du-pdf.ts`), réunie le 20 décembre avec celle que `main` avait ouverte pour le lecteur JPEG (§721), les logos déjà rangés couchés sortent debout sans rien réécrire, la règle d'entrée du matin retirée. Les pièces importées en photo depuis octobre, rangées couchées en PDF, se redressent seules (lot suivant, 21 décembre). `ARCHITECTURE.md` §737, `docs/lot-photos-debout-sur-le-papier.md`.

## LA DICTÉE ENTEND SES MOTS (16 décembre 2026) : BATTERIE UNIQUE VERTE, SUR `main`

Sa demande : tester un maximum de mots du métier et corriger ceux que la dictée entend mal. Trois racines trouvées et corrigées (`ARCHITECTURE.md` §745) : Whisper ne garde que la fin de l'indice et ses mots étaient en tête (douze sur douze perdus, douze sur douze entendus après) ; les essences de sa grille n'y étaient pas ; le micro du devis écoutait sans ses mots. En plus : ogg, mp3, wav et flac partaient sous « note.audio » et OpenAI les refusait. Relu le 21 décembre sur sa question (doublon, rustine, casse) puis son « corrige d'abord » : doublon et paramètre mort retirés, et les cinq outils de mesure lisent de nouveau ses clés de `.env.local` (ils ne les lisaient plus). La série de 65 phrases, jouée le 21 décembre après le crédit : les 35 mots mal entendus passent en tête du fond de langue, 154 à 180 mots justes sur 189, aucun juste devenu faux ; `gpt-4o-transcribe` ferait mieux encore (368 sur 378 contre 353, deux voix), pas branché (TODO, en tête).

## LE SCAN AUTOMATIQUE DU TICKET (21 décembre 2026) : CODÉ, BATTERIE UNIQUE VERTE, SUR `main`

Ses demandes : *« j'aimerais bien avoir le scan automatique en plus de ce qu'on a déjà »* (20 décembre), puis sur la planche (21) : *« quand je clique sur le scan, on me propose les choses comme avant et en plus scan automatique »*, *« si le scan l'a pris correctement il faut pas qu'il se dégrade volontairement »*, *« quand le tel est sûr de lui je veux qu'il ouvre quand même et si ça va à l'utilisateur il valide et ça part »*. « Scanner un ticket » (Ma TVA) et « Photographier le ticket » (Check up) proposent « Scan automatique » ou « Photo ou fichier ». Le viseur filme la caméra arrière, cherche le ticket huit fois par seconde avec la règle de la photo, et se déclenche seul quand il est trouvé avec assurance, assez grand et immobile 700 ms (`src/lib/viseur-du-ticket.ts`). Sûr de lui, le téléphone montre « Le ticket gardé » ; « Continuer » l'envoie, « Reprendre les coins » enlève un doigt. La planche monte le vrai code et se rejoue par `jouer.mts`. Sur son « 1 oui », la facture faite hors de Cause jointe à un virement passe par la même prise et montre « La facture gardée ». `ARCHITECTURE.md` §744, `docs/lot-scan-automatique-code.md`. Niveau 3 (TVA) : la batterie est exigée ; lancée le 21 décembre, arrêtée à sa demande, elle attend son go, commune avec les autres sessions ; le lot reste sur sa branche. Pas joué ici : un vrai iPhone.

## LA BATTERIE COMMUNE DES TROIS LOTS : LES ACOMPTES, LA PHOTO D'UN DEVIS, LES PETITS DÉFAUTS (20 décembre 2026) : BATTERIE VERTE, SUR `main`

Sa demande : *« Prend correction facture le *5 * avec toi et joue une batterie pour vous 3 n'oubliez rien ! Je veux une batterie »*. Sur `claude/upbeat-allen-64a5tk` : les cinq lots des acomptes de « Correction facture » (l'acompte du devis décoché, « Facture acquittée » sur la feuille à tuiles avant et après l'envoi, les acomptes notés au fil du chantier par la porte de la banque, le quatrième acompte et le plafond du devis ; migrations 0237 à 0239, §732 à §735), la photo d'un devis de « *5* » (§736), et mes lots (les petits défauts, le prix négatif, les exemples pâles ; 0240, §728 à §731). La rencontre : 0237 prise deux fois (le total d'un achat devient 0240), quatre § renumérotés, l'acompte noté lu par `montantRecuAEcrire`, une écriture accordée de « notés » et « en trop ». La revue (10 trouvailles, toutes corrigées) et les recherches (4 de plus) : l'année ou le mois d'un instant se lit chez lui (`moisDuPatron`, 0241), le numéro des pièces aussi, sur l'heure réelle ; « -50 » ne reste plus dans « Noter un acompte » ; l'écart entre deux jours et un jour qui existe s'écrivent une fois (`joursEntre`, `estUnJourValide`) ; `test-agent-gestes` prend un limiteur neuf par cas. La batterie entière, sur son « oui » : verte du premier coup, 742 suites base, 262 suites navigateur, la connexion derrière un proxy. `docs/lot-batterie-commune-20-decembre.md`.

## LES PETITS DÉFAUTS RELEVÉS, ET LE CRAYON SUR « REMPLIR LA FACTURE » (19 décembre 2026) : BATTERIE JOUÉE, SUR `main` (20 décembre)

Sa demande : *« Mets le crayon aussi pour remplir la facture. Et fais-moi les petits défauts relevés. […] une fois que tout ça, ça sera fait, on jouera une seule batterie pour l'ensemble. »* Le crayon ; « 1 facture » au contrat ; « -50 » dit « négatif » sur l'écran Prix ; la base refuse un total d'achat négatif (0240) ; un taux « 1000 » se refuse ; « -5 » ne vaut plus 5 heures ; sur le devis, une case n'envoie qu'elle-même, « abc » ne s'écrit plus 0 €, et la ligne ouverte née dit ses refus et garde sa description effacée (devis et facture). Et ce que la revue des oublis a trouvé à côté : « 1.200 » refusé sur l'écran Prix, « 1 mensualité » sur le papier du contrat, « Continuer » de la dictée éteint au geste qui quitte une quantité refusée, une seule règle pour une quantité de partenaire, « 1 ligne lue », « 1 autre client, 1 pièce » et « Cette pièce est déjà dans Cause » à l'import. Rouvert avant la batterie, par sa règle (`CLAUDE.md` §5) : une seule règle d'accord (« 1 jours », « 1 photos »), « 1ᵉʳ » partout par `jour.ts` (sa décision du 20 décembre ; le papier écrit « 1er »), une seule lecture des nombres et des durées dictés ; puis, après la revue de la réouverture, le jour du patron partout où un instant devient une date (« Accepté le 1er janvier » pour un contrat signé à minuit et demi le 2 ; vingt et une lectures dans `src`, dix-sept suites et scripts). Après la revue du « 1ᵉʳ » : aucune date ni heure écrite par le navigateur, une seule capitale (`src/lib/capitale.ts`), une seule normalisation en mots, un seul nom de fichier remis. Ses décisions du 20 décembre appliquées : une fourchette compte son bas au prix, quel que soit le lien ; une semaine vaut cinq jours de travail, « quinze jours » et une quinzaine dix, « N jours de travail » N ; les suites navigateur rendent l'effectif et les salariés qu'elles trouvent (`poserEffectif`). La batterie, jouée le 20 décembre avec les acomptes et la photo d'un devis (l'entrée du dessus), est verte. « Huit jours » reste huit jours de travail (sa réponse du 20 décembre). `docs/lot-petits-defauts.md`, `ARCHITECTURE.md` §731.

## HORS D'UNE LIGNE AUSSI, UN PRIX NÉGATIF EST REFUSÉ (17 décembre 2026) : BATTERIE JOUÉE, SUR `main` (20 décembre)

Sa demande : *« Huit autres écrans acceptent encore un prix négatif. Le pire : un achat de TVA s'enregistre à -50 €. »* L'achat de TVA (total, taux et TVA du ticket), la main d'œuvre de la facture, la grille de prix, la répartition de la main d'œuvre, Mes tarifs (et l'assistant), le contrat d'entretien, le paiement en attente, le prix d'achat d'un fournisseur, la facture hors de Cause, la feuille de main d'œuvre (trouvée par la revue), et depuis sa réponse du 18 décembre (*« Oui un nombre négatif ne doit pas passer »*) le paiement de la facture et l'avoir refusent « -50 » par la même lecture, disent pourquoi quand la case est quittée, n'effacent plus rien, et ne gardent pas « -50 » à l'écran : la case reprend sa valeur (`useCaseQuiRefuse` pour celles que rien en base ne tient, dont le prix d'achat d'un fournisseur et le total d'une facture hors de Cause). Le doigt qui quitte une case refusée en touchant le bouton n'enregistre plus rien (une sonde du 18 décembre), le contrat et l'écran Prix compris depuis la troisième revue (19 décembre : « Envoyer » partait chez le client à l'ancien prix). Sur la même branche que le devis et le crayon de « Modifier la facture » : une seule batterie. `ARCHITECTURE.md` §730, `docs/lot-prix-negatif-autres-ecrans.md`.

## UN PRIX NÉGATIF EST REFUSÉ, ET NE RESTE PAS À L'ÉCRAN (17 décembre 2026) : BATTERIE JOUÉE, SUR `main` (20 décembre)

Sa demande : *« Un prix négatif doit être refusé et pas affiché. »* Sur le devis, le refus dit pourquoi sous la ligne, et la case, le total, l'ancien prix barré et le fournisseur reviennent sur ce que la base garde. La dictée ne propose plus de retouche négative, l'écran Prix ne garde plus le montant refusé. Trouvé par la revue : un chiffre refusé ne fait plus naître la ligne ouverte d'un devis ou d'une facture vide (elle restait vide en base). Le même prix négatif sur d'autres écrans : corrigé le même soir, la section du dessus. Une seule phrase (`lireLeNombreTape`) et une seule écriture des cases (`src/lib/cases-de-ligne.ts`) pour le devis et la facture. `ARCHITECTURE.md` §729, `docs/lot-prix-negatif-devis.md`.

## L'EXEMPLE D'UNE CASE VIDE RESTE PÂLE (18 décembre 2026) : BATTERIE JOUÉE, SUR `main` (20 décembre)

Sa réponse, *« Oui ils doivent rester pâle »* : sur le devis et la facture, l'exemple d'une case vide reprend le gris qu'il a ailleurs. Retirer la règle qui le passait à l'encre ne suffisait pas : la pièce réécrit `--atlas-muted` et `--atlas-inkSoft`, que l'exemple lisait. Il lit désormais deux variables à lui, posées par `variablesCharte` (`--atlas-exemple`, `--atlas-exempleDoux`), que la pièce ne touche pas ; la description, `colors.exemple`. Rien ne bouge hors de la pièce. Sa seconde réponse, le bandeau sur l'écran « Facture » : *« Non le bandeau ni touche pas »*, rien ne change. Niveau 3 (`globals.css`) : il a dit *« Ne lance pas de batterie »* ; la batterie commune du 20 décembre l'a emporté sur `main`. `ARCHITECTURE.md` §728, `docs/lot-exemples-pales.md`.

## LE DEVIS ET LA FACTURE S'ÉCRIVENT À L'ENCRE (17 décembre 2026) : BATTERIE JOUÉE, SUR `main`

Sa demande : rien en gris sur le devis et la facture. Le papier l'était déjà (§378). Les écrans passent à l'encre par une règle unique de `globals.css`, posée au gabarit des six routes de la pièce (`PieceALEncre` : devis complet, ses prix, devis parti, la facture et tous ses écrans, les deux pages du client), sur le bandeau de mise en forme et sur l'aperçu du PDF de la pièce ; l'exemple d'une case vide passait à l'encre en italique, et reste pâle depuis sa réponse du 18 décembre (`docs/lot-exemples-pales.md`). Restent à leur couleur : l'or, le vert pin, un bouton éteint, la barre du bas, les jours passés et de fin de semaine de la feuille d'envoi. Niveau 3 (l'argent) : batterie jouée le 18 décembre sur son « oui », avec l'autre lot du jour, 257/258, le seul rouge déjà rouge sur `main` (le « 1er » de `test-message-sans-autre-date-e2e`). `ARCHITECTURE.md` §728, `docs/lot-devis-facture-a-l-encre.md`.

## UNE LIGNE DE LA FACTURE SE GLISSE COMME UNE LIGNE DU DEVIS (17 décembre 2026) : BATTERIE JOUÉE, SUR `main`

Sa demande : sur la facture, le même bandeau que le devis, et déplacer les lignes en restant appuyé, « tout pareil » ; et le lien du courriel qui ne se touche pas. Le bandeau y était déjà (vu à l'écran) ; le glissé est fait, bloc par bloc, par la règle du devis (`poserLaLigneSurLaFacture`) ; le lien vient de `mailto:`, et sa racine (la pièce part de Cause, par Brevo) est sa décision du 20 septembre (`docs/A-FAIRE.md` §16), débloquée le 4 décembre : c'est le lot suivant, planche d'abord. La revue indépendante a fait sortir deux recopies du devis (l'écriture du glissé, l'état du geste), désormais partagées. Niveau 3 (l'argent) : batterie jouée le 18 décembre sur son « oui », avec l'autre lot du jour, 257/258, le seul rouge déjà rouge sur `main` (le « 1er » de `test-message-sans-autre-date-e2e`). `ARCHITECTURE.md` §727, `docs/lot-facture-comme-le-devis.md`.

## `npm run voir` ET LA PAGE D'UN DOCUMENT (17 décembre 2026) : OUTILLAGE, NIVEAU 2

Sa demande : *« Fait les corrections »*. `npm run voir` ne rend plus la porte à la place de l'écran avec un code 0 : il attend la connexion, franchit les documents à accepter, et échoue dès que l'adresse atteinte n'est pas celle demandée. `md-en-page.mjs` ne tourne plus sans fin sur un tableau sans séparation, et lit le début d'un tableau par la même règle que le contrôle du document de retour. Trouvé en corrigeant : le contrôle du niveau 2 tamponnait l'arbre d'après sa mesure ; il relève l'empreinte avant, comme la batterie. Reste : 15 tableaux sans en-tête dans 5 documents, `capture-documents-legaux.mts` qui finit en succès sans photo. `docs/lot-outillage-voir-et-pages.md`.

## AVANT L'ENVOI, TOUTE LIGNE DE LA FACTURE SE CORRIGE (17 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa demande : sur une facture pas encore envoyée, retirer une ligne ou changer son prix, et que le total suive. Sa règle du 9 septembre (les lignes du devis intouchables) est remplacée : la garde `seulesLesLignesCorrigeables` est retirée de l'écriture, la seule garde est le brouillon (`factureEncoreEnBrouillon` et le trigger de la migration 0018). Les deux blocs de l'écran ont cases et croix, par un seul balisage ; « dont main d'œuvre » reste sous le total ; un forfait garde la provenance de ses lignes. Trouvé par la revue indépendante : un acompte reçu plus grand que le total corrigé laissait partir la facture avec « Net à payer 0,00 € » ; l'envoi le refuse, par la règle que la facture électronique emploie aussi. Sur ses réponses du même jour : le bouton dit « Modifier la facture » et l'écran « Facture » ; le prix et la quantité négatifs se refusent, et l'écran revient à ce que la base garde (son total ne compte plus le chiffre refusé) ; une ligne retirée ne reparaît plus dans le total le temps de son écriture (`useRetraits`, commun aux dix-sept écrans du tiroir) ; « Annuler » et l'affichage d'un brouillon trop payé restent tels quels. Ouvert : le drapeau de la main d'œuvre, la visite guidée à refaire (`TODO.md`) ; le même refus muet sur l'écran du devis est corrigé par le lot du dessus. `ARCHITECTURE.md` §726, `docs/lot-corriger-la-facture.md`.
## LA PHOTO D'UN DEVIS NE POSE PLUS L'IDENTITÉ D'UN AUTRE (17 décembre 2026) : BATTERIE JOUÉE, SUR `main` (20 décembre)

Un IBAN, un SIRET, une adresse ou la mention 293 B lus sur la photo d'un autre devis n'entrent plus dans ses réglages, et l'écran le dit. Les moyens de paiement s'écrivent parmi ses trois choix, d'où qu'ils viennent (photo, assistant, écran), par `normaliserConditions`. Le papier blanc d'une photo ne repeint plus son fond, et un accent trop pâle se fonce jusqu'à se lire (sa réponse : *« Photo pas besoin de planche »*). Trouvé en chemin : une pièce importée en franchise datée de 2027 aurait perdu son HT (`citeLaFranchise`). Joué en base, au doigt, et dans les suites base qui atteignent le code touché. Niveau 3 (le devis) : la batterie commune du 20 décembre est verte. `ARCHITECTURE.md` §736, `docs/lot-photo-d-un-devis.md`.

## LA LECTURE DU JPEG CORRIGÉE DANS LA BIBLIOTHÈQUE (17 décembre 2026) : SUR `main`, BATTERIE VERTE

`pdf-lib` est sa reprise maintenue, `@cantoo/pdf-lib` 2.11.1 (alias npm, aucun `import` touché), avec `@cantoo/fontkit` 2.0.12. La copie du JPEG dans `embarquerImage` est partie. Les écarts de la reprise sont tenus par des cas : « ? » à la place d'un caractère hors WinAnsi, un PDF coupé refusé au dépôt, une page reprise posée entière (`ARCHITECTURE.md` §725, `docs/lot-lecture-jpeg.md`). Les 2 416 PDF des suites base, peints avant et après, ont le même rendu, sauf des pointillés décalés le long du trait ; ils pèsent 19 % de plus. Rejoué dans une base montée après la fusion de `main` : 75 suites vertes. La revue des oublis a trouvé huit choses, toutes vraies : sept corrigées (commentaires, `HANDOVER.md`, découpeur remesuré, §725, `scripts/_pdf-blanc.ts`), les écrans de dépôt dans la batterie. Batterie verte : 729 suites base, 254 suites navigateur, la connexion derrière un proxy.

## DOUBLONS ET RUSTINES, VAGUE 2 (ARGENT) (17 décembre 2026) : SUR `main`, BATTERIE VERTE

Les quatre premiers cas de l'inventaire, lus dans le code : tous vrais. Le chiffrage proposé ne s'additionnait pas (27 718 chiffrages sur 64 960) : il compte sa TVA par `totauxAvecReduction`, la règle du devis, et arrondit chaque part avant la suivante. Un paiement reçu se lisait en décimal au refus et s'écrivait en nombre à virgule (« 1,005 » écrit 1,00 ; « 1e3 » écrit 1 000 €) : refus et écriture lisent par `montantLu`, trois copies de la lecture supprimées. Un nombre tapé se lit par `chiffreCanonique` (« 1 234,56 » dans un prix de devis ne devient plus 0 ; « 1e3 », « 0x10 », « 12/03 » refusés), et `montantLu` s'écrit dessus. Le ticket ne colle plus les chiffres (« 12/03 » valait 1 203 €). Ma TVA lit le paiement comme le serveur. Une relecture indépendante, avant la batterie, a trouvé un décalage créé par le cas 3 : le contrôle d'une ligne de devis lisait par `Number()`, son montant par `chiffreCanonique` (« 1e3 » forgé écrivait 1 000 € de prix et 0,00 € de montant). Le contrôle lit et rend ce qu'il a lu (`nombreDeLigneLu`), que le dépôt écrit ; la ligne ouverte d'un devis vide lit de même. Copies locales : 54 noms et 103 copies le matin, 53 et 94 après ; noms exportés en double inchangés (53, 120 fichiers). La revue des oublis a trouvé le même défaut à quatre autres endroits, corrigés rouge puis vert : le prix du jour de la feuille de main d'œuvre, la grille de prix (et le prix qu'elle apprend d'un devis), le prix dicté, la main d'œuvre TTC de la facture. Vrais tests joués sur une base montée : les 134 suites sans navigateur qui importent un fichier du lot ; le paiement et les gestes au navigateur, rouges sur l'ancien code puis verts. Batterie entière verte : 729 suites base, 254 suites navigateur, la connexion derrière un proxy ; cinq écrans regardés. Niveau 3 (argent). `docs/lot-vague-2-argent.md`, `ARCHITECTURE.md` §724.

## AUCUN OUBLI (17 décembre 2026) : LE DOCUMENT DE RETOUR CONTRÔLÉ À LA POUSSÉE, LA REVUE INDÉPENDANTE

Sa question : comment être sûr qu'une correction puis une vérification ne repartent avec aucun oubli. La poussée sur `main` d'un lot de code refuse désormais un document `docs/lot-<nom>.md` sans ses cinq sections (listes avec leur commande et leur nombre, ce que chaque modification peut casser ailleurs, revue, mesure), et le skill `revue-des-oublis` fait relire le lot par un agent qui ne connaît pas les conclusions (§723). Le rappel ChatGPT, muet depuis sa création, est retiré ; le garde de `main`, qui laissait tout passer sans `node_modules`, ferme désormais la porte. Et sa règle du même jour : toute vérification se fait en lisant le code ; une décision de la revue sans la ligne lue ou la commande jouée est refusée. Document de retour : `docs/lot-aucun-oubli.md`. Niveau 2.

## LA PAGE DU LOGO (17 décembre 2026) : SUR `main`, BATTERIE VERTE

Le rouge intermittent du logo couché avait une cause : pdf-lib lit un JPEG depuis le début de son bloc de mémoire, et une petite photo y commence n'importe où. Une seule porte, `embarquerImage`, pose toute image dans un PDF (§721). Vu au passage : L'allure et « Placer sur la page » faisaient tomber le rendu du serveur dès qu'un texte y était posé ; le texte se compose une fois le navigateur aux commandes (§722). Les refus d'une image du logo se journalisent. Document : `docs/lot-page-du-logo.md`. Niveau 3 (la porte des images atteint 112 points d'entrée). Batterie verte sans un rouge : 726 sur 726 suites base, 253 sur 253 navigateur, connexion derrière un proxy.

## LE DEVIS OUVERT SUIT CE QUI S'ÉCRIT AILLEURS (17 décembre 2026) : SUR `main`, BATTERIE VERTE

Le client, l'adresse du chantier et l'émetteur de l'écran du devis suivent chaque rendu du serveur, comme ses lignes : un seul crochet (`useSuitLeServeur`), une seule règle (`recalerSurLaBase`, §720). Avant, la case touchée réécrivait l'ancienne valeur par-dessus une écriture de l'assistant ou d'un autre appareil. Document : `docs/lot-devis-ouvert-suit-la-base.md`. Batterie verte sans un rouge : 725 sur 725 suites base, 253 sur 253 navigateur, connexion derrière un proxy. Niveau 3 (devis).

## SES QUATRE POINTS DU 16 DÉCEMBRE 2026 (17 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa demande : les points 2, 4, 1 et 3 d'une seule batterie, sans rustine. Point 1 : toute écriture de l'appli se déclare par `declarerLEcriture()` (§717), le contrôle lit tous les fichiers d'action, près de quatre-vingts relectures qui compensaient sont retirées. Point 2 : la marge et les gars du partenaire après la dictée, par les pièces de la feuille (§719). Point 3 : la ligne perdue rejouée par quatre portes ; celle de l'assistant n'entrait pas à l'écran du devis ouvert, recalé désormais sur chaque rendu du serveur (`recalerLesLignes`, §718). Point 4 et chiffres : `docs/lot-quatre-points.md`. Batterie unique : 725 sur 725 suites base, 251 sur 252 navigateur, connexion derrière un proxy ; le rouge (`test-placer-mon-logo-e2e`) est celui de `main`, même sort des deux côtés.

## PAS DE DOUBLON, PAS DE RUSTINE (16 décembre 2026) : CONTRÔLE POSÉ, PREMIÈRE VAGUE D'ARGENT SUR `main`, BATTERIE VERTE

Sa demande : chercher partout les doublons et les rustines, les corriger, et faire de la règle une règle stricte de chaque correction. Posé : `test-pas-de-doublon.ts` (un nom de fonction, un fichier ; copies locales comprises) et sa dette qui ne fait que baisser, le garde `garde-doublons.mjs` à l'écriture, le rappel de la racine qui parle aussi sans le mot « corrige », l'invariant 11 de `CLAUDE.md`, devenu la première règle le 17 décembre (`ARCHITECTURE.md` §715). Vague 1 (argent), cinq fusions : une ligne de devis se compte par une seule règle (trois copies supprimées, un centime faux mesuré) ; un montant écrit se lit par une seule règle (les pièces importées perdaient « 1 250 € ») ; une adresse se coupe par une seule règle (la relance et l'attestation fiscale perdaient la ville d'une adresse finie par « , France ») ; l'acompte du réglage vient de l'échéancier (307,30 € imprimés au lieu de 307,31 €), et sa phrase aussi (« à la signature », sa décision ; « à la commande » et « 33.33 % » partis). Doublons exportés : 56 le matin, 53 le soir. Inventaire et dix premiers cas restants : `docs/doublons-et-rustines.md` ; document de retour : `docs/vague-1-argent.md`. Sa décision : pas de migration des montants déjà enregistrés (phase de test). Batterie verte sur son « oui » (suites base 722/722, navigateur 246/247, le seul rouge, le logo, vert rejoué sur `main` et sur le lot), poussé sur `main` le 16 décembre avec le lot des devis reçus. Niveau 3 (argent).
## LES DEVIS REÇUS D'UN FOURNISSEUR (16 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa capture : un devis reçu affiché entre deux bandes noires, sans zoom. « Voir » ouvre photo et PDF dans la visionneuse de Cause, la photo sans les bandes de sa capture (à l'écran seulement), et la flèche ramène à la fiche sur Devis. La batterie fournisseurs qu'il a demandée (`test-fournisseurs-devis-e2e.ts`, onze étapes, 1 à 10 et 4 bis) a trouvé et fait corriger cinq défauts : remise arrondie au centime faux, prix à trois décimales, ligne à 0,00 € prise pour un prix, « € HT » non lu, PDF de plus de quatre pages refusé. Le soir, sa réponse est codée : un devis plus récent remplace l'ancien prix, l'ancien barré à l'écran (fiche, et dépôt depuis la liste chez un fournisseur qu'il a). Sur sa question « à la racine ? », deux corrections reprises : une seule règle d'un prix (`lirePrixHt` supprimée, le prix tapé refusait « 8 € » et prenait 0,00 €) et plus de plafond de pages d'office (`refusDuPdfDepose`, le devis d'arrosage réparé du même coup). Sa suite navigateur verte seule (15 contrôles), puis la batterie entière sur son « oui » (`docs/vague-1-argent.md` §6), poussé sur `main` le 16 décembre. Niveau 3 (prix). `ARCHITECTURE.md` §714.

## LE DEVIS REVIENT DE L'APERÇU TEL QU'IL L'A LAISSÉ (16 décembre 2026) : SUR SA BRANCHE, BATTERIE À JOUER

Sa plainte : le gras souligné disparaît quand il revient de l'aperçu. Cause : vingt-deux écritures du devis sur vingt-cinq (et les quatre de la mise en page de l'aperçu) ne déclaraient pas le devis changé, et le retour ressortait l'écran du premier chargement ; le geste suivant effaçait alors le gras en base. Corrigé à un seul endroit (`leChantierAChange`), tenu par une suite au doigt et une règle sur les actions. `ARCHITECTURE.md` §712. **Étendu le même jour à la facture et à l'envoi du devis** (§713) : la facture perdait son titre, son gras et son prix au retour de « Voir le PDF », mesuré ; et la ligne perdue après une TVA à 10 % est reproduite, c'était ce défaut. Niveau 3 : une seule batterie pour les trois lots, sur son « oui » du 16 décembre.

## LE DEVIS, TVA CHANGÉE PLUSIEURS FOIS, ET LA MAIN D'ŒUVRE DES PARTENAIRES (16 décembre 2026) : SUR SA BRANCHE, BATTERIE À JOUER

Sa plainte : une ligne perdue après « Ajouter une TVA » à 10 %, la main d'œuvre d'un partenaire à 0, et ses gars à compter comme les siens. La ligne perdue n'est pas reproduite (une dizaine de séquences au doigt). Corrigé : une TVA ramenée au taux du devis ne le suivait plus (`tauxEnBase`). Ajouté : la marge du partenaire se tape dans la feuille, et ses gars se comptent à la journée ou à l'heure. `ARCHITECTURE.md` §711. Niveau 3 (devis, argent) : la batterie attend son « oui ».

## LA PHOTO REPREND LE LOGO, SA PLACE ET LE FOND (16 décembre 2026) : BATTERIE VERTE AVEC LES SESSIONS 2 ET 8, SUR `main` (21 décembre)

Sa planche validée : sous « Repris », le logo découpé de la photo, « Prendre ce logo » (le logo, sa place, le fond de page) ou « Garder le mien ». La lecture ne pose plus l'identité ni l'IBAN de l'entreprise photographiée, et « L'allure » propose dix-sept polices. Éprouvé ici sans batterie : 24 cas de découpe, le banc rejoué (11 logos sur 11), et le 20 décembre, après la revue des doublons, 401 suites du dépôt sur les 401 jouables sans base. Le 21 décembre, à la fusion : « Prendre ce logo » éprouvé en base et au doigt, l'écran regardé, la batterie commune verte (`docs/lot-fusion-sessions-2-3-8.md`).

## BILAN DE LA PRODUCTION SCALEWAY (16 décembre 2026) : SUR `main` ET EN PRODUCTION, BATTERIE VERTE (245 SUR 246, LE ROUGE VENAIT DE `main`, RÉPARÉ)

Sa demande : un check-up complet depuis le passage à Scaleway. Une copie de la production montée ici (construite, S3 à verrou d'objet, sans Redis) : trente-cinq écrans ouverts sans erreur, la photo d'un ticket rangée dans le compartiment, la lecture jusqu'à l'appel à l'IA. Défauts corrigés : **la cause probable de son ticket de gasoil**, le stockage S3 rangeait la photo sous une autre forme de clé que celle que l'enregistrement vérifiait, donc le ticket lu était refusé (« Cette photo de ticket n'est pas reconnue. »), comme le papier de véhicule et la facture faite ailleurs (§709) ; un compte vide chez le fournisseur d'IA se lisait comme une panne ou une limite de débit, un refus du fournisseur se comptait au plafond de l'artisan (§708) ; le défi de Face ID voyageait en clair et se forgeait (§710) ; `test-personne-db` rougissait en CI à chaque poussée ; `test-le-client-s-est-trompe-e2e` tombait chaque fois que son jour tiré était un 1er du mois (« 1er » non reconnu), rouge aussi sur `main`. `docs/bilan-production-scaleway.md`. Ce qui attend sa décision (essai gratuit qui finit vers le 21 décembre sans moyen de s'abonner, plafond IA de son entreprise, tâches planifiées absentes) : `TODO.md`, en tête.

## LE FOND, SUR QUELLES PAGES (16 décembre 2026) : SUR `main`, BATTERIE VERTE SAUF UN ROUGE DE `main`

Sa planche validée (*« Très bien la planche »*) : trois interrupteurs sous « En fond de page » de « Placer mon logo », le devis et la facture, les conditions générales, le formulaire de rétractation, allumés par défaut. Le PDF pose le fond selon le genre de chaque page. Éprouvé sur quatorze sortes d'images, ce qui a trouvé la photo de téléphone couchée sur le devis : redressée d'abord à l'entrée, puis sur le papier (§737). `ARCHITECTURE.md` §707, `docs/lot-fond-sur-quelles-pages.md`.

## LA PRODUCTION RECOIT DE NOUVEAU LES MISES À JOUR (16 décembre 2026)

Depuis le 15 décembre, 17 h 47, chaque déploiement Scaleway tombait au démarrage et revenait à l'image d'avant : le `Dockerfile` ne recopiait pas `scripts/_types-perimes.ts`, que `next.config.ts` importe. Recopié, et tenu par `scripts/test-image-complete.ts` (`ARCHITECTURE.md` §706). Relevé en cherchant pourquoi ses notifications ne s'allumaient pas : la production n'a pas la paire VAPID, absente de la liste des secrets qu'il a suivie (`docs/scaleway-a-transmettre.md`, partie 7, complétée) ; la paire lui a été transmise hors du dépôt, à poser par lui.

## UN PAIEMENT NOTÉ ENTRE PARTOUT (16 décembre 2026) : SUR `main`, BATTERIE VERTE SAUF UN ROUGE DE `main`

Le règlement noté sur la facture est la seule source d'un encaissement : chacun au compte de son moyen (512, 5112, 5115, 530, 471), la ligne de la banque ne fait que le remettre. Sans banque reliée, un chèque noté entre enfin au FEC. Le Check up et le « oui » relient la remise d'un règlement déjà noté (migration 0236, expand seul). « Encaissé » du PDF compte tous les règlements. `ARCHITECTURE.md` §705, `docs/lot-un-paiement-note-va-partout.md`. La simulation d'un mois (`test-dossier-simule-db.ts`) : 14 rouges sur 18 avant, 18 sur 18 après. Rejoué le jour même sur sa demande, sans défaut trouvé : 55 suites comptables vertes, le format du FEC relu ligne par ligne, et une simulation de deux mois avec un arrêt, la TVA aux débits et la franchise (`test-dossier-deux-mois-db.ts`, `docs/lot-series-de-tests-du-dossier.md`). Niveau 3 (argent, migration) : 713 sur 713 suites base, 245 sur 246 navigateur (le rouge, `test-le-client-s-est-trompe-e2e`, rougit aussi sur `main`), connexion derrière un proxy au vert. Reste ouvert : `TODO.md`.
## UN PRIX DICTÉ FAIT CE QUE FAIT UN PRIX ÉCRIT (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa demande : la dictée crée les catégories comme l'écriture, et le prix qu'il dicte s'inscrit, même quand un prix est déjà enregistré. La ligne dictée garde sa mesure (« 30 m² × 50 € »), le prix dit au m² est multiplié par le code, la ligne ajoutée au micro apprend aussi, et la technique dite (« démontage ») désigne la case de sa grille. Son tarif à lui et sa case à lui ne bougent pas. `ARCHITECTURE.md` §704. Suites vertes (rouges d'abord), `npm test` 711 sur 713 (deux rouges hors du lot, `TODO.md`). Reste : la batterie, et `npm run verifier:chaine-dictee` sur son espace.

## L'ASSISTANT CONNAÎT LES ÉCRANS AJOUTÉS DEPUIS NOVEMBRE (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa demande : *« si un utilisateur a la moindre question, il doit pouvoir se retourner sur lui »*. Cent fiches neuves du mode d'emploi (459 au lieu de 359), seize fiches anciennes corrigées, et un garde-fou : `test-mode-emploi.ts` refuse un écran sans fiche (`ARCHITECTURE.md` §703). 556 questions éprouvées. Joué ici : `test-mode-emploi` (39 sur 39), types, lint, contrôles de forme. **Niveau 3** (les fiches nomment l'argent et les rôles). Batterie complète verte le 15 décembre, sur son « oui » : 711 sur 711 suites base (dont `test-assistant-explique-l-appli`), 245 sur 245 navigateur, connexion derrière un proxy, jouée une dernière fois après la fusion du canal WhatsApp, qui touchait les mêmes fiches. Une première batterie avait rendu 708 sur 709 : la fiche de la franchise recopiait « TVA non applicable, art. 293 B du CGI », que `test-mention-franchise` réserve à `franchise-tva.ts` (la phrase change le 1er janvier 2027) ; la fiche dit désormais ce que la ligne fait, sans la recopier. Écrans pas regardés ; les vraies réponses de l'assistant se vérifient sur son espace, avec la clé. `docs/assistant-ce-qu-il-ignorait.md`. Dans la même batterie, sur sa décision : les conditions générales en version 7, la ligne de l'hébergeur sans téléphone (Scaleway n'en publie aucun).

## « ENVOYER EN PDF » (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Son choix sur sa planche `appli/envoyer-par-whatsapp.html`, « Télécharger l'envoie d'abord ». Sur une facture pas encore partie, « Télécharger » devient « Envoyer en PDF » : l'appui l'arrête (rangée chez le client), puis ouvre le partage du téléphone ; l'écran la dit « Envoyée le », sans canal inventé. Une mairie et le client de l'avance immédiate gardent « Télécharger ». Migration 0235 (expand seul). `ARCHITECTURE.md` §702, `docs/lot-envoyer-en-pdf.md`. Suite rouge sur le code d'avant puis verte, écran regardé à 390 et 360 px, batterie (niveau 3) verte : 711 sur 711 suites base, 246 sur 246 navigateur, connexion derrière un proxy. Pas vérifiable ici : la feuille de partage d'iOS.

## CHEZ LA COMPTABLE, SIGNER L'ATTESTATION ET REVOIR UNE LIGNE CORRIGÉE DEPUIS SON ESPACE (16 décembre 2026) : BATTERIE UNIQUE VERTE, SUR `main`

Ses réponses du 16 décembre (*« il faut qu'elle puisse signer l'attestation depuis son espace »*, *« afficher une ligne corrigée depuis votre rejet, fais-le aussi »*). « Terminer et signer » paraît dans sa vérification, par sa session, une fois toutes les lignes vues ; son adresse est déjà tapée, le PDF se télécharge de son espace, le patron le lit dans Mes dossiers. Une ligne qu'elle a rejetée et que le patron a justifiée autrement depuis son passage s'annonce dans « Nouveau depuis votre passage » : « 1 ligne corrigée depuis votre rejet. », qui mène à sa vérification. Aucune migration, `ARCHITECTURE.md` §754, `docs/lot-la-comptable-signe.md`. Niveau 3 (accès du comptable) : suites base vertes (33 sur 33 à l'accès, 13, 7 et 8 à la vérification, au renvoi et à l'attestation, actions gardées), règles pures vertes, les cinq suites navigateur de la comptable vertes sur sa demande (56 sur 56) et ses six écrans regardés. Batterie complète : attend son accord.

## CHEZ LA COMPTABLE, VALIDER ET REJETER DEPUIS SON ESPACE (15 décembre 2026) : BATTERIE UNIQUE VERTE, SUR `main`

Sa réponse du 15 décembre (*« il faut que la comptable puisse rejeter une ligne »*). « Vérifier ligne à ligne » sous chaque dossier arrêté de la page d'un client ouvre l'écran du lien, par sa session : Valider, Rejeter, Renvoyer à corriger (son adresse est celle de sa session). Le patron lit ses rejets dans Mes dossiers, même sans lien parti (`suivie`). L'attestation restait sur le lien (elle se signe aussi de son espace depuis le 16 décembre, entrée au-dessus). Aucune migration, `ARCHITECTURE.md` §753, `docs/lot-la-comptable-rejette.md`. Niveau 3 (isolation, accès du comptable) : suites base vertes (31 sur 31 à l'accès, 13 et 7 à la vérification et au renvoi, actions gardées), suite navigateur écrite (`test-acces-comptable-e2e.ts`), jouée par la batterie commune. Ce qui restait (la ligne corrigée, la signature depuis son espace) est fait le 16 décembre, entrée au-dessus.
## CHEZ LA COMPTABLE, « NOUVEAU DEPUIS VOTRE PASSAGE » (15 décembre 2026) : BATTERIE UNIQUE VERTE, SUR `main`

Fin du lot B (sa planche du 8 décembre). En haut de la page d'un client, ce qui a bougé depuis sa séance d'avant : « En cours, 6 pièces ajoutées, 3 lignes sans pièce. », puis chaque dossier arrêté depuis, qui mène à sa carte. Sous le client, dans sa liste : « 2 nouveautés depuis votre passage. ». Une séance réunit les ouvertures à moins de deux heures d'intervalle : revenir d'« En cours » n'efface rien. Migration 0251 (deux colonnes sur son accès, expand seul), `ARCHITECTURE.md` §751. Suites : `test-passage-du-comptable` 8/8 (rouge sur une règle de séance fausse), `test-acces-comptables-db` 29/29 (rouge sans le droit d'écrire le passage), `test-acces-comptable-e2e` 14/14 ; écran regardé. **Pas encore sur `main`**, comme le .zip : la prochaine batterie unique. Pas fait : « ligne corrigée depuis votre rejet » (la comptable ne rejette rien dans Cause), le dossier de clôture (Cause n'en prépare pas encore).

## CHEZ LA COMPTABLE, TOUT UN DOSSIER ARRÊTÉ EN UN .ZIP RANGÉ (15 décembre 2026) : BATTERIE UNIQUE VERTE, SUR `main`

Suite du lot B (sa planche du 8 décembre, « Tout le mois, rangé »). Sous les trois fichiers d'un dossier arrêté, « Tout le dossier, rangé » télécharge « Eden Nature, novembre 2026.zip » : Ventes (factures, avoirs, factures faites hors de Cause), Achats et frais (tickets et factures reçues), Banque (le dossier justifié), Pour votre logiciel (l'Excel et le FEC). Les noms sont ceux de la planche ; une pièce que le stockage ne rend pas se dit dans « A lire.txt ». Le patron le lit au journal, écrit avant la fin du .zip : un journal qui refuse fait tomber le .zip. Un appui, sans la feuille d'aperçu de la planche (`ARCHITECTURE.md` §750). Suites : `test-zip-du-dossier` 8/8, `test-acces-comptables-db` 27/27, `test-acces-comptable-e2e` (le .zip ouvert par `unzip`, le journal du patron, le 404 après retrait). **Pas encore sur `main`** : sa consigne du 15 décembre (*« ne jouez qu'une seule batterie pour vous 3 »*) fait partir la recherche avec l'intégration d'une autre session ; ce lot attend la batterie suivante.

## CHEZ LA COMPTABLE, CHERCHER UNE PIÈCE SUR TOUT L'EXERCICE (15 décembre 2026) : BATTERIE UNIQUE VERTE, SUR `main`

Suite du lot B (sa planche du 8 décembre), sur sa consigne « continue de faire ce qu'il reste à faire ». Sur la page d'un client, « Une pièce, un montant, un nom » cherche dans tout l'exercice choisi : le dossier en cours (s'il le lui montre) et chaque dossier arrêté. Un montant se compare par ses euros puis ses centimes (« 1250 » ne rend pas 12 500 €), un numéro de facture par ses chiffres, un nom sans accents ni capitales ; les plus récentes d'abord, trente au plus. Chaque pièce trouvée s'ouvre, y compris celle d'un dossier arrêté : la route devient `[dossier]/piece/[rang]` et n'ouvre que ce que la liste de CE dossier montre (`pieceDuDossier`). `ARCHITECTURE.md` §749, `docs/lot-chercher-une-piece.md`. Rouge d'abord : `test-acces-comptable.ts` (28 sur 28), `test-acces-comptables-db.ts` (26 sur 26) ; `test-acces-comptable-e2e.ts` et `test-dossiers-comptables-e2e.ts` verts. Écran regardé à 390 px : un nom (3 pièces), un montant (1), rien. Reste du lot B : « Nouveau depuis votre passage », le .zip, le dossier de clôture.

## UNE CONSTRUCTION NE TOMBE PLUS SUR LES TYPES D'UNE AUTRE (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Trouvé en livrant la recherche de la comptable : un écran supprimé ou déplacé faisait échouer toute construction suivante, et `tsc --noEmit`, sur « Cannot find module » dans le validateur de types d'une AUTRE construction. Chez lui, le banc garde les types de la version servie : sa fiche du 10 décembre servait le code du 4 et disait « LA CONSTRUCTION A ÉCHOUÉ » (un écran supprimé le 6). `scripts/_types-perimes.ts` écarte un dossier de types qui nomme un fichier disparu, à `next.config.ts` (toute commande `next`) et à `npm run typecheck`. `ARCHITECTURE.md` §701, `docs/types-perimes.md`. Rouge d'abord : `tsc --noEmit` sur `main` intact, et `test-types-perimes.ts`. Niveau 3 (configuration) : 710 sur 710 suites base, 244 sur 244 navigateur, construction et connexion derrière un proxy au vert. Chez lui : rallumer l'espace, puis lire « Code SERVI » sur sa fiche.

## LE CANAL WHATSAPP (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa planche `appli/envoyer-par-whatsapp.html` : WhatsApp est un canal comme le SMS et l'e-mail, partout où l'on en choisit un, tracé en base, et le devis parti par WhatsApp se range dans la fiche du client. Liste unique des canaux : `src/lib/canal-client.ts`. Lien `whatsapp://send`, numéro en international (`numeroInternational`). Migration 0234 (extension seule). `ARCHITECTURE.md` §700, `docs/lot-whatsapp.md`. Batterie (niveau 3) sur son « oui » : 711 sur 711 suites base, 245 sur 245 navigateur, connexion derrière un proxy, au vert. Reste : l'ouverture réelle de WhatsApp sur son iPhone, à jouer chez lui.

## CHEZ LA COMPTABLE, CHAQUE PIÈCE DU DOSSIER EN COURS S'OUVRE (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Suite du lot B (sa planche du 8 décembre), sur sa consigne « continue de faire ce qu'il reste à faire ». Un rang du dossier en cours qui a sa pièce (ticket photographié, facture reçue en PDF, facture émise ou avoir de Cause) l'ouvre dans un onglet à côté ; un rang sans pièce reste une ligne. La route ne sert que ce que la liste montre (`pieceDuRang`, la même règle que l'écran), relue à chaque appel sous la session de la comptable, le réglage « en cours » et la RLS du client. `ARCHITECTURE.md` §699, `docs/lot-ouvrir-une-piece-en-cours.md`. Rouge d'abord : `test-acces-comptable.ts`, `test-acces-comptables-db.ts`. Niveau 3 (accès du comptable) : 709 sur 709 suites base, 244 sur 244 navigateur, connexion derrière un proxy, au vert. Sur `main` le 15 décembre. Reste du lot B : la recherche, « Nouveau depuis votre passage », le .zip, le dossier de clôture.

## UN DOSSIER NE PASSE PLUS LA FIN DE L'EXERCICE, ET LA COMPTABLE RANGE PAR EXERCICE (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Trouvé en poursuivant la vérification comptable. Arrêté en janvier depuis décembre, un dossier mêlait deux exercices dans un même FEC. L'aperçu et l'arrêt le refusent avec la date où l'arrêter (`refusDExercice`) ; l'écran propose cette date d'office (`finProposee`). Une société close au 30 juin arrête d'abord au 30 juin. `ARCHITECTURE.md` §697, `docs/lot-dossier-fin-d-exercice.md`. Dans la même vague, sa planche du 8 décembre : chez la comptable, les dossiers d'un client se rangent par exercice (`ARCHITECTURE.md` §698). Niveau 3 (argent, accès du comptable) : 709 sur 709 suites base, 244 sur 244 navigateur, connexion derrière un proxy, au vert. Sur `main` le 15 décembre.

## CE QU'UN DOSSIER ARRÊTÉ A REÇU NE CHANGE PLUS (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa consigne : « continue de faire ce qu'il reste à faire ». Trois défauts comptables invisibles à l'écran, corrigés à la racine, tests rouges d'abord. Une ligne de banque d'un dossier arrêté ne se retouche plus, sauf celle que le comptable a rejetée (`ligneFigee`). L'arrêt refuse un FEC dont une écriture ne tombe pas juste (`refusDuDossierCompose`). Un acompte noté sur le brouillon avant un arrêt, la facture émise après, entre au dossier où la facture est émise (`reglementSaisiLe` ; il manquait aux deux FEC). `ARCHITECTURE.md` §696, `docs/lot-dossier-arrete-fige.md`. Niveau 3 (argent) : 709 sur 709 suites base, 244 sur 244 navigateur, connexion derrière un proxy, au vert. Reste à trancher par lui : le règlement retiré après un arrêt (`TODO.md`).

## PLUS DE « (BROUILLON) » SUR LE PAPIER (15 décembre 2026) : BATTERIE VERTE, REJOUÉE APRÈS LA FUSION DE `main`

Sa décision : le devis, la facture et le contrat en préparation portent le même titre que la pièce partie. Le risque du brouillon téléchargé puis partagé lui a été montré, il a choisi la mention seule (`ARCHITECTURE.md` §695). Le champ `statut` du papier de la facture et du contrat est retiré avec elle. Niveau 3 (argent) : batterie jouée sur son « oui », 704 sur 704 suites base, 244 sur 244 navigateur, connexion derrière un proxy, au vert. Reste : sa planche « Envoyer par WhatsApp » (le canal WhatsApp au devis, et « Télécharger » qui envoie d'abord une facture non émise).

## UNE TÂCHE INCONNUE DEVIENT UN TARIF (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa demande, juste après les haies : « pose de pavé, 50 € du m² » écrit sur un devis crée le tarif « Pose de pavé, 50 € le m² » dans Mes tarifs, et le devis suivant le reprend. Un tarif né d'un devis suit le dernier prix écrit ; celui qu'il a posé ou retouché ne bouge jamais ; un tarif retiré ne revient pas ; le devis d'un commercial apprend aussi. Un nom plus précis fait sa catégorie (« Pose de pavé granit »), et la ligne prend le tarif qu'elle nomme. La garde « plusieurs tarifs » du devis dicté juge travail par travail. Migration 0233 (expand seul). `ARCHITECTURE.md` §692. Règles pures et suites base vertes (rouges d'abord), types, lint et gardes verts. Une seule batterie pour les deux lots : batterie complète verte le 15 décembre (708 sur 708 suites base, 244 sur 244 navigateur, connexion derrière un proxy), puis la rencontre avec `main` verte (125 sur 125).

## UN PRIX DE HAIE PAR ESSENCE (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Sa demande : une catégorie par essence (« Photinia, 15 € du mètre linéaire »), le prix de photinia proposé à une haie de thuya tant que le thuya n'a pas le sien, et une catégorie neuve dès qu'il change le prix. Le devis apprend dans l'essence et dans le général, propose l'essence d'abord, et dit quand le prix est emprunté. Réglages, Mes prix : les catégories sous « Prix du mètre linéaire ». `ARCHITECTURE.md` §691. Règle pure verte (16 sur 16, rouge d'abord) ; types, lint et contrôles de garde verts ; suite base verte ; Mes prix regardé. Livré avec le lot des tarifs, même batterie.

## LES DEUX ROUGES DU DEVIS DANS LA BATTERIE (11 décembre 2026) : SUR `main` LE 11 DÉCEMBRE, BATTERIE SANS UNE ERREUR

Sa demande : *« Faut 0 erreur ! »*. `test-devis-complet-e2e` lisait la base à heure fixe pendant que le devis enregistre ses cases l'une après l'autre : elle attend désormais en base ce qu'elle affirme (reproduit en ralentissant les envois, aucune case perdue). `test-main-oeuvre-sur-une-ligne-e2e` attendait une carte que sa règle des trois choix retenus ne montrait plus : `oublierLeChoixDeMainOeuvre` (`scripts/_main-oeuvre-e2e.ts`). `docs/rouges-du-devis-dans-la-batterie.md`.

## UNE APPRENTIE DANS L'ÉQUIPE (9 décembre 2026) : SUR `main` LE 11 DÉCEMBRE, BATTERIE SANS RÉGRESSION

Sa planche du 9 décembre, codée sur son « Code ça pas de batterie » (`ARCHITECTURE.md` §686, `docs/apprentie-ecole-code.md`, migration 0224). Un interrupteur « En apprentissage » par salarié sur Équipe, la fiche de l'apprenti (périodes, calendrier, lecture du calendrier du CFA, « Valider »), ses jours d'école en absences « École » comptées travaillées, et au planning sa couleur dans la case, la légende, les pastilles, les cases à cocher et « Couleurs ». Écrans regardés, et la fiche du jour corrigée (elle listait l'école parmi les absents). Retenu deux jours par `test-devis-dictee-videe-e2e`, qui tombait aussi sans lui : la suite et le devis réparés à part (§685), le lot est passé. Quatrième batterie : 699 suites base sur 699, 240 navigateur sur 242 ; les deux rouges, sur le devis, rejoués par le garde-fou, verts sur `main` comme sur le lot. Sur `main` le 11 décembre. Reste chez lui : la lecture d'un vrai calendrier de CFA, avec une clé.

## LE DEVIS VIDÉ NE RELANCE PLUS SA DICTÉE (11 décembre 2026) : SUR `main` LE 11 DÉCEMBRE, BATTERIE SANS RÉGRESSION

Sa panne du 9 décembre restait vivante quand il passait les questions : vidé, le devis relançait sa dictée, et « Continuer » remettait les lignes. La chaîne range maintenant qu'elle a fait le devis (`notes_vocales.devis_prepare_le`, migration 0228) ; l'indice deviné part. La suite qui tombait une fois sur trois visait deux fois la même croix : corrigée aussi. `ARCHITECTURE.md` §685, `docs/devis-vide-sans-dictee-relancee.md`.

## LIER DES LIGNES DU DEVIS EN UN FORFAIT (9 décembre 2026) : SUR `main` LE 10 DÉCEMBRE, BATTERIE VERTE

Sa planche choisie le jour même. « Forfait » sous les lignes, un rond à la place de la croix, « Lier N lignes en un forfait » ; une ligne, 1 forfait, au prix de la somme ; « Délier » rend les lignes. Migration 0225. Trois suites vertes (règle, base sous `atlas_app`, navigateur par son geste) ; écran regardé sur téléphone et ordinateur ; PDF relu. Niveau 3 : batterie verte, sur `main` le 10 décembre. `ARCHITECTURE.md` §684, `docs/lier-en-forfait.md`.
## SON ESPACE NE RESTE PLUS EN RETARD (9 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, NIVEAU 2 VERT

La fiche de l'allumage et la mise à jour ne se disputent plus `origin/main` : la fiche regarde le distant sous une référence à elle, et la mise à jour dit sa vraie raison quand elle refuse (`ARCHITECTURE.md` §681). Suite de la mise à jour rouge puis verte. `verifier:avant-fusion` vert sur son « oui » : 692 suites sur 692.

## HUIT LOTS RÉUNIS POUR UNE SEULE BATTERIE (9 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, TROISIÈME BATTERIE VERTE

Son ordre : *« Prends la session 5 et 6 avec toi et fusionne-les et joue une seule batterie pour vous trois. »* Sur `claude/magical-cerf-2e30xe` : le devis sans date, l'accord avant le délai, les notifications sur le téléphone ; le logo à sa place et les PDF (session 6) ; « Ajouter » dans la carte, Poser et la durée, le jour touché à l'envoi (session 5). Batterie du 9 décembre : 231 suites navigateur sur 237 et trois suites base rouges, aucune dans l'application (`docs/lot-trois-sessions-une-batterie.md`). Seconde batterie sur son « oui » : 692 suites base sur 692, 235 navigateur sur 237. L'un des deux rouges était un vrai défaut (L'allure gardait l'ancien aperçu du logo au retour de « Placer mon logo »), corrigé par `revalidatePath` ; l'autre, un contrôle. Troisième batterie, sur son « oui » : 692 suites base sur 692, 237 navigateur sur 237, connexion derrière un proxy verte. Sur `main` le 9 décembre (commit `c255e1539`). Écrans touchés pas encore regardés à la main ; la notification sur un vrai iPhone se vérifie sur son espace.

## LES NOTIFICATIONS SUR LE TÉLÉPHONE, SANS SMS (9 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Réglages, Notifications : « Sur ce téléphone » allume les notifications de l'appareil (essai, aperçu de l'écran verrouillé, Safari et refus expliqués) ; sous chaque type, « Notification ». Par défaut, seules les réponses de clients sonnent, dès qu'elles arrivent ; les rappels, par une tournée horaire aux heures que l'entreprise règle (8 h à 20 h par défaut, « Heures des rappels », migration 0244). Web Push sans dépendance, migration 0223 (`ARCHITECTURE.md` §671). Batterie jouée avec les sept autres (voir en tête) ; l'iPhone se vérifie sur son espace.

## COMMENCER AVANT LA FIN DU DÉLAI (9 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Poser un chantier signé dans les 14 jours de rétractation de son client ouvre « Commencer le jeudi 10 ? » : demander son accord (SMS prêt), ajouter sans son accord (noté), ou choisir un autre jour. « Attend l'accord de Mme Aubry » en rouge sur le planning ; sur sa page, le client confirme (demande expresse) ou préfère attendre (retour dans « Sans date ») ; l'accueil reçoit sa réponse. Migration 0221 (`ARCHITECTURE.md` §670). Batterie jouée avec les sept autres (voir en tête).

## UN DEVIS PART SANS DATE (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Aucun jour touché, la feuille dit « Envoyer sans date » ; le client signe sans date (interrupteur éteint) ou propose la sienne (allumé), et le chantier signé arrive dans « Sans date ». Migration 0219. Batterie jouée avec les sept autres (voir en tête). ~~Ouvert : la demande expresse de rétractation quand la date est posée après la signature.~~ Fermé par le lot ci-dessus.

## LA PERSONNE SE LIT EN UNE REQUÊTE, LA CONNEXION SE GARDE (7 décembre 2026) : SUR `main` DEPUIS LE 9 DÉCEMBRE

Sa demande : *« fait l'amélioration pour toute l'appli »*. `lirePersonne` pose en une transaction les cinq questions qui précédaient chaque écran, et le pool garde ses connexions cinq minutes au lieu de dix secondes (`ARCHITECTURE.md` §668). À travers le relais : onze allers de moins sur chaque écran, Planning de 203 à 238 ms à 140 à 161 ms, aucune connexion rouverte après une pause. `test-personne-db` vert, vu rouge sur deux versions cassées. Fusionné sur `main` le 9 décembre (relevé le 16 décembre : la mémoire le disait encore sur sa branche).

## UN ÉCRAN LIT LA BASE DANS UNE SEULE TRANSACTION (7 décembre 2026) : SUR `main` DEPUIS LE 9 DÉCEMBRE

Sa demi-seconde à chaque écran. `lireLEcran` et `getCurrentCtx` en `cache()` (`ARCHITECTURE.md` §667) : Terminés de 117 allers à 55 et d'environ 390 à 235 ms à travers le relais ; tous les écrans gagnent la garde. `test-lecture-d-ecran-db` vert, vu rouge sur sept versions cassées. Fusionné sur `main` le 9 décembre (relevé le 16 décembre : la mémoire le disait encore sur sa branche).

## LA PAGE FIGÉE AU RETOUR ET LE MOT DE PASSE À RETAPER (7 décembre 2026) : SUR `main` DEPUIS LE 9 DÉCEMBRE

Après une absence d'au moins une minute, un lien resté sans effet huit secondes est rouvert par le navigateur en entier (`src/instrumentation-client.ts`, `ARCHITECTURE.md` §665). Fusionné sur `main` le 9 décembre (relevé le 16 décembre : la mémoire le disait encore sur sa branche). Qu'un iPhone en guérisse ne se vérifie que sur le sien. Le mot de passe retapé après fermeture de l'appli : pas trouvé (`TODO.md`).

À l'ouverture de l'icône sans session, la page se redemande une fois : iOS 27 retiendrait le cookie au premier aller, et il retapait son mot de passe (`src/middleware.ts`, `ARCHITECTURE.md` §666). Même branche, même batterie.

## LE LOGO À SA PLACE (planche du 8 décembre 2026) : LOT 1 SUR `main` LE 9 DÉCEMBRE ; LOTS 2 ET 3 SUR `main` LE 10 DÉCEMBRE, BATTERIE SANS RÉGRESSION

Lot 1, le logo d'en-tête : « Placer sur la page » dans « Mon logo », l'écran « Placer mon logo » sur la vraie première page (glisser, coin, deux doigts, « Visibilité », « En tête de page », « Remettre le logo comme aujourd'hui »), l'en-tête qui s'écarte par la même règle que le PDF, l'aperçu de « L'allure », la place figée sur la facture (migration 0222, §674). Plusieurs logos, quatre au plus : « Ajouter un logo », « Changer » et « Retirer » par logo, le rail et un interrupteur par logo sur « Placer mon logo » (table `logos_documents`). Batterie jouée avec les sept autres (voir en tête), sur `main` le 9 décembre. Lots 2 et 3 codés le 9 décembre (§678, migration 0227) : « En fond de page » (son logo ou une image à lui, « Changer », « Mon logo », place, angle, visibilité, sur chaque page, derrière tout) et « Un texte » (vingt polices, taille, couleur, gras, italique, souligné, surligné, alignement, « Arquer » au doigt), le texte poussant l'en-tête par la même règle que le PDF ; l'aperçu de « L'allure » montre les deux. Le même jour, sur sa demande, le logo sort du papier par le haut, la gauche et la droite, et grandit jusqu'à trois pages (§679, une seule borne pour le logo et le fond). Le soir, sur son ordre, réunis au lot de l'autre session : « Placer mon logo » sur son dernier devis envoyé, la page qui ne s'affiche plus noire, et le logo des services à la personne posé à côté des siens (§680). Suites pures vertes ; suite base, suite navigateur et batterie en attente de son « oui ».

## UN DEVIS, UN LOGO ET UN TICKET EN PDF (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

L'allure de ses devis et l'assistant lisent un PDF (`preparerDocumentALire`) ; ses deux logos acceptent un PDF, peint en PNG sur le téléphone (`logoPret`). Le PDF dans le choix ouvre « Fichiers » (§672). Le ticket de Ma TVA prend aussi une facture reçue en PDF, rangée telle quelle et montrée comme une facture au relevé, au comptable, dans le dossier et par l'assistant (§673). Batterie jouée avec les sept autres (voir en tête). Le croquis d'arrosage et le fond de la fiche de sécurité restent fermés au PDF (`TODO.md`).

## LA DESCRIPTION MISE EN FORME, COMME WORD (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Sa variante A, sans les outils de B : sur le devis, la description se met en forme depuis un bandeau posé au-dessus du clavier (police, taille, gras, italique, souligné, barré, couleur et arc-en-ciel, surligné, puces, numéros, effacer, annuler, rétablir). La forme vit à côté du texte (`mise_en_forme`, migration 0220) et suit la ligne jusqu'au PDF, à la facture et aux travaux en plus (`ARCHITECTURE.md` §663). Sur `main` le 9 décembre avec les deux lots ci-dessous et l'accessoire lié, une seule batterie verte. Écrans et iPhone pas regardés.

## UNE LIGNE LONGUE NE CACHE PLUS SON PRIX (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

L'enveloppe `.atlas-ligne` se referme par sa rangée de grille au lieu d'un `max-height` écrit en dur ; ses plafonds sont retirés partout (`ARCHITECTURE.md` §661). Sur `main` le 9 décembre, batterie verte. Écrans à regarder : le devis avec une description longue, le retrait d'une ligne (devis, planning, tarifs, accueil).

## UNE DESCRIPTION SANS LIMITE, SUR LE PAPIER (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Sa règle : aucune limite de taille au libellé. Il n'y en avait pas ; le PDF (devis, facture, avoir) perdait la fin d'une description plus haute qu'une page, laissait la page 1 vide sous une description seule, et laissait un mot sans espace couvrir les prix. Corrigé dans `document-commun.ts` (`ARCHITECTURE.md` §662), éprouvé par `scripts/test-libelle-sans-limite-pdf.ts`. Même batterie que la ligne longue ci-dessus, sur sa branche.

## LE JOUR TOUCHÉ À L'ÉCRAN D'ENVOI VOIT ABSENCES ET AGENDA (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Une seule carte d'occupation pour le calendrier et le jour touché. Niveau 3 (devis) ; batterie jouée avec les sept autres (voir en tête). `ARCHITECTURE.md` §677, `docs/lot-jour-touche-a-l-envoi.md`.

## POSER ET LA DURÉE, SA VERSION (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Dans la carte du jour, toucher un client en attente le retient et coche ses moitiés par sa durée ; « Poser » pose les moitiés cochées de ce jour seulement, et ce qui reste se dit sous les cases et dans la liste, en jours. Un chantier de plusieurs jours se pose jour par jour, à la suite ou non. La durée s'écrit à côté du nom. Le tiroir pose de même, et une durée inconnue ouvre les cases de la carte. Niveau 3 ; batterie jouée avec les sept autres (voir en tête), où sa suite « Poser une date » a rougi sur un chantier sans durée, corrigé dans le contrôle. `ARCHITECTURE.md` §676, `docs/lot-poser-et-la-duree.md`.

## LE COMPTABLE VOIT LE DOSSIER EN COURS, LOT B1, ET DEUX DÉFAUTS COMPTABLES CORRIGÉS (15 décembre 2026) : SUR `main`

Sa demande du 15 décembre : voir l'évolution, pas seulement le dossier arrêté. Chez le comptable, « En cours » sous le nom du client : du lendemain du dernier arrêt à aujourd'hui, « Peut encore changer », Ventes, Achats et frais, Banque, rien à télécharger. Chez le patron, « Ce que votre comptable voit » (au fil des jours par défaut, ou les dossiers arrêtés seulement). Migration 0232, `ARCHITECTURE.md` §693, `docs/lot-acces-du-comptable-b1.md`. Batterie jouée sur son « oui » (base 704 sur 705, navigateur 244 sur 244, connexion verte ; le seul rouge, un contrôle de forme, corrigé et rejoué) ; écrans regardés chez la comptable et chez lui.

**Vérifié à sa demande le même jour** (*« il faut qu'on n'ait aucun problème sur l'aspect comptable »*), deux défauts corrigés à la racine, `ARCHITECTURE.md` §694 : ce qui était saisi après un arrêt en étant daté d'un jour arrêté n'entrait dans aucun dossier (il entre au suivant, une seule fois) ; le FEC rendait due une autre TVA que l'écran TVA (une seule règle, `partsDesReglements`, et `test-fec-au-hasard.ts` sur 1 500 dossiers). Ses deux captures du matin aussi : « Arrêter mon dossier ici » se grise jusqu'à demain après un arrêt au jour même. Restent à trancher par lui : ce qui se retouche après un arrêt (`TODO.md`).

## L'ACCÈS DU COMPTABLE, LOT A (14 décembre 2026) : SUR `main`

La porte « Votre comptable » sous « Mes dossiers justifiés » (patron seul) ; inviter (preuve récente), renvoyer, annuler, retirer, le journal des téléchargements. Chez le comptable, un code e-mail la première fois, puis connectée sans limite (sa décision), tous ses clients, les dossiers arrêtés en PDF, Excel et FEC. Migration 0231 (quatre tables sous FORCE RLS), `ARCHITECTURE.md` §689, `docs/lot-acces-du-comptable-a.md`. Niveau 3 : suites pure, base et navigateur vertes, treize écrans regardés, batterie jouée (ses trois rouges, tous du lot, corrigés et rejoués). Lot B1 (le dossier en cours) sur `main` le 15 décembre, ci-dessus ; le reste du lot B (rangement, recherche, zip, dossier de clôture) à faire.

## LE DOSSIER DE CLÔTURE ET L'ACCÈS DU COMPTABLE (8 décembre 2026) : DEUX PLANCHES, L'ACCÈS CODÉ EN PARTIE (ci-dessus)

`appli/soignee/comptable-cloture.html` et son analyse `docs/comptable-pre-macher-le-bilan.md` : ce que Cause peut préparer pour le bilan du comptable, case par case, et ses écritures de clôture en FEC pour le logiciel du cabinet. `appli/soignee/comptable-acces.html` : l'accès permanent, deux côtés, et le rangement chez le comptable (exercice, mois, Ventes, Achats et frais, Banque, recherche, nouveautés) ; ses mois en cours se voient sans se télécharger, un réglage chez l'artisan. Tranché : prorata calculé, un compte de vente par taux. Deux trous relevés : Pour mon comptable ignore la fin d'exercice ; la TVA d'un acompte sur devis dans le FEC, à vérifier (`TODO.md`).

## L'ÉVACUATION AU BON TRAVAIL (8 décembre 2026) : SUR `main`, BATTERIE VERTE

`lignesVendables` range un accessoire sous le travail qu'il nomme, et les deux dictées rédigent leurs libellés par une règle commune. Sur `main`, batterie verte ; à juger en dictant. Suite (le lien dit par le modèle, migration 0218) sur `main` le 9 décembre, batterie verte.

## LA BARRE DU BAS EN LETTRE A GRAS, L'ONGLET « OUTILS » : SUR `main` LE 8 DÉCEMBRE 2026

Les cinq onglets à 13 px, 600 et 700 pour l'onglet courant, sans capitales ; « Paysage » devient « Outils » dans la barre, l'écran, ses sous-écrans, les fiches d'aide, le site, la visite guidée, les démonstrations et les films de la page Outils. Les images et les deux films de l'accueil du site ont reçu la barre neuve le 8 décembre. Batterie jouée le 8 décembre : le seul rouge venu du lot était un contrôle qui appuyait sous la barre, il appuie maintenant où tombe le doigt (`ARCHITECTURE.md` §656, `TODO.md`).

## LA RÈGLE DU « COMPLET », LA CASE PATRON ET LA FAUTE DE L'ÉCRAN D'ENVOI (7 décembre 2026) : BATTERIE VERTE, ÉCRANS REGARDÉS LE 8 DÉCEMBRE

Une demi-journée est complète par ses chantiers, ou quand tout le monde est pris s'il y a autant de gens que de chantiers (`placesPrises`, `ARCHITECTURE.md` §653) ; un absent est une personne prise. Le patron peut se cocher « Vous » sur les chantiers, s'il l'allume dans Équipe (§654, migration 0216), et y écrire son prénom à la place de « Vous » (migration 0217). « 2 jours n'y tiennent pas » s'accorde. Batterie commune avec le zoom, verte (`docs/lot-case-patron.md`) ; écrans regardés le 8 décembre.

## LE ZOOM À DEUX DOIGTS (7 décembre 2026) : BATTERIE VERTE, ÉCRAN REGARDÉ LE 8 DÉCEMBRE

Sa planche choisie : la visionneuse, donc tous les PDF (« Aperçu du PDF » compris), s'agrandit à deux doigts, jusqu'à quatre fois ; l'en-tête et la barre du bas gardent leur taille. Les écrans où il rédige ne s'agrandissent pas, à sa demande (`ARCHITECTURE.md` §655). Batterie commune avec la case patron, verte (`docs/lot-case-patron.md`) ; aperçu pincé regardé le 8 décembre.
## LES JOURS TRAVAILLÉS, DE L'INSCRIPTION À AUJOURD'HUI (8 décembre 2026) : SUR SA BRANCHE, BATTERIE À JOUER

Le 7 décembre, décembre comptait 22 jours par salarié, dont dix-sept à venir et les jours d'avant l'inscription. Le compte couvre désormais ce que Cause a vu, et l'écran comme le PDF disent la période. Niveau 3 ; batterie avec son oui. `ARCHITECTURE.md` §660.

## GLISSER UNE LIGNE DU DEVIS, LA B : LIVRÉE LE 7 DÉCEMBRE 2026, BATTERIE VERTE

Rester appuyé soulève la ligne, glisser la place, jusque dans l'autre TVA dont elle prend le taux ; relâcher sans glisser ouvre « Déplacer cette ligne » comme avant. Sur `main`. `ARCHITECTURE.md` §652, `docs/lot-glisser-une-ligne.md`.

## UNE SEULE TVA À 10 % GARDE CE QU'IL Y AJOUTE : LIVRÉE LE 7 DÉCEMBRE 2026, BATTERIE VERTE

Sur un devis dont la seule catégorie est à 10 %, la main d'œuvre et la ligne ajoutée restent à 10 %, la catégorie se nomme et les totaux disent 10 %. Suite navigateur vue rouge puis verte, jouée seule contre la base de démonstration ; écran regardé à 390 px. Sur `main`. `ARCHITECTURE.md` §651, `docs/lot-une-seule-tva.md`.

## LES CHIFFRES QUI SE COUPAIENT DANS LEUR CASE : LIVRÉS LE 7 DÉCEMBRE 2026, BATTERIE VERTE

« Acompte 30.0( % » et trois autres cases du même défaut : la relecture et la largeur vivent dans `ChampChiffre`, et `test-chiffre-dans-la-case.ts` relève toute case chiffrée de largeur fixe (`ARCHITECTURE.md` §650). Sur `main` ; les écrans touchés restent à regarder (`TODO.md`).

## « AJOUTER » DANS LA CARTE, LA DURÉE EN CASES DORÉES, « VALIDER » POUR LES SALARIÉS (7 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Ses choix du soir sur trois planches. « Ajouter » s'ouvre dans la carte du jour sur deux onglets, avec une seule liste de ce qui attend un jour ; la durée se coche en deux cases dorées qui font la journée ; « Valider » remplace « Fermer » sous les salariés. L'absence ne bouge pas (sa décision après la planche). Écrans pas encore regardés ; batterie jouée avec les sept autres (voir en tête) (`ARCHITECTURE.md` §675).

## LA FRANCHISE DE TVA SANS TVA : LIVRÉE LE 7 DÉCEMBRE 2026

En franchise, devis, factures et contrats naissent sans TVA, les brouillons suivent le régime, l'émission refuse une TVA restée, la migration 0215 corrige ce qui était en préparation. Écrans : « TVA non applicable, art. 293 B du CGI » et « Total à payer » ; papier sans colonnes « TVA % » ni « TOTAL TTC ». Suites rouges sur l'ancien code puis vertes, écrans regardés à 390 px, batterie complète verte (`docs/lot-franchise-tva.md`).

## LE COMPTE NEUF SANS PRIX INVENTÉ (6 décembre 2026) : LIVRÉ

Sur un compte sans tarif, une dictée sans prix ne pose plus aucun montant ; la main d'œuvre dictée a sa ligne, à chiffrer ; chaque arbre a sa ligne. Le camion dicté ne prend plus de ligne ; l'élagage d'un arbre et ce qu'on lui enlève tiennent sur une ligne (§647). Niveau 3, batterie verte le 6 décembre 2026 (656/656 suites base, 229/229 suites navigateur, connexion derrière un proxy). `ARCHITECTURE.md` §645, `docs/lot-compte-neuf-sans-prix-invente.md`.

## LA CARTE « VOS PRIX » SUR L'ACCUEIL D'UN COMPTE SANS PRIX (6 décembre 2026) : LIVRÉE

Choisie par lui sur sa planche. Au patron seul, tant qu'aucun prix n'est posé ; « Plus tard » jusqu'à la prochaine ouverture ; un prix l'éteint. Ses deux suites jouées dans la batterie commune, au vert (`ARCHITECTURE.md` §646).

## L'ÉCRAN D'ERREUR DU GABARIT, EN FRANÇAIS ET QUI DIT LA CAUSE (6 décembre 2026)

`src/app/global-error.tsx` remplace la page anglaise de Next.js quand le gabarit racine tombe, et écrit la cause en production. Sa panne sur l'iPhone n'est pas réparée : elle attend sa capture de ce nouvel écran. `ARCHITECTURE.md` §642, `docs/lot-ecran-erreur-du-gabarit.md`.

## LE SITE DE VENTE PRÊT POUR CAUSE.FR (5 décembre 2026) : SUR SA BRANCHE

Le site (`appli/vente/cause-2-visite.html`) mène à la vraie appli, n'a plus rien de maquette, et se déploie dans son propre conteneur Scaleway (`cause-site`) par `.github/workflows/deployer-site.yml`. Éprouvé ici : `test-assembler-site` (vu rouge sur l'ancienne page), le site assemblé ouvert dans un navigateur avec sa politique de contenu, polices chargées, essai, téléphone, formulaire. Reste à lui : la partie H de `docs/scaleway-a-transmettre.md`. `ARCHITECTURE.md` §641.

## LE SIRET QUI REPREND L'ENTREPRISE DU REGISTRE, ET LE NUMÉRO DE TVA (5 décembre 2026) : SUR `main`

Réglages montre la fiche du registre sous le SIRET ; « Reprendre ces informations » remplit nom, forme et adresse ; le numéro de TVA se calcule sur le SIREN. Batterie du 5 décembre 2026, une seule pour les deux lots : 875 suites sur 876, puis le seul rouge (le clic du test sur un bouton grisé, pas le produit) rejoué vert seul. `ARCHITECTURE.md` §640, `docs/lot-siret-repris-du-registre.md`.

## LE DOSSIER DU COMPTABLE SE VOIT AVANT D'AVOIR TOUT JUSTIFIÉ (4 décembre 2026) : SUR `main`

« Voir le dossier » sous l'arrêt grisé ; l'aperçu compose sans les lignes qui attendent et le dit ; l'arrêt refuse toujours. Batterie du 5 décembre 2026, une seule pour les deux lots : 875 suites sur 876, puis le seul rouge (le clic du test sur un bouton grisé, pas le produit) rejoué vert seul. `ARCHITECTURE.md` §639, `docs/lot-voir-avant-de-justifier.md`.
## LE DÉPLOIEMENT SCALEWAY (4 décembre 2026) : SUR `main`, INERTE TANT QUE SES VARIABLES NE SONT PAS POSÉES

Image, migrateur privé, workflow de déploiement et de retour arrière (`docs/lot-deploiement-scaleway.md`). L'amorçage de la base par le migrateur (§638) est codé et éprouvé ici, sur sa branche : il attend son « oui » pour le niveau 2.

## ✅ LE LIMITEUR DE DÉBIT DANS POSTGRESQL (4 décembre 2026) : SUR `main`

En production, les seuils comptent dans `limites_debit` (migration 0214) : Redis n'est plus exigé. Batterie complète au vert. `ARCHITECTURE.md` §636, `docs/lot-limiteur-postgres.md`.

## LES CONDITIONS GÉNÉRALES, VERSION 5 (1er décembre 2026) : RÉDIGÉES, LA BATTERIE À JOUER

Elles reprennent le contre-audit de la version 4 (`docs/contre-audit-cgu-v4.md`) et ses deux décisions (fiche de chantier pendant l'essai seulement avec l'option Paysage ; ses factures au départ, gardées dix ans sauf s'il demande l'effacement). En vigueur le 4 janvier 2027. **Pas publiables auprès de vrais artisans avant le contrat de sous-traitance et la politique de confidentialité, à faire rédiger** : la liste est en tête de `TODO.md`. Le code de la question des factures au départ est un lot à part.
## LA FIN D'UN COMPTE JUSQU'AU BOUT (1er décembre 2026) : CODÉE SUR `claude/fin-de-compte`, SUITES BASE À JOUER

L'archive gardée dix ans s'efface à son terme (migration 0210), et un abonnement que Stripe arrête seul ferme le compte. Lot posé sur celui des factures au départ (0209), lui aussi en attente. Les suites base sont écrites et non jouées : sa consigne du 1er décembre, « Pas de batterie ! ». Le planificateur des purges n'est toujours appelé par rien.
## L'ABONNEMENT TIENT LES CGU (1er décembre 2026) : CODÉ, NON ÉPROUVÉ EN BASE

Impayé (mise en demeure par e-mail, lecture seule quinze jours après, rien supprimé), préavis d'une nouvelle version par e-mail, fiche de chantier fermée pendant l'essai sans l'option Paysage, SIREN déjà essayé saisi après la carte. Branche `claude/abonnement-conforme`, `ARCHITECTURE.md` §635. Les suites base et la batterie attendent son « oui » (`TODO.md`).
## MES PRIX ET LE CATALOGUE DANS LA GRAMMAIRE DE MES TARIFS : CODÉS (30 novembre 2026), EN ATTENTE DE LEUR BATTERIE

La planche `appli/soignee/mes-prix-et-catalogue.html`, codée telle que « Proposé » la montre : `GrillesPrixClient.tsx`,
`src/app/catalogue/CatalogueClient.tsx`, `LignesSoignees.tsx`. Retirer passe par `useRetraits` sur les deux écrans.
Ni batterie ni écran regardé : voir `TODO.md`.

## LE PLAN D'ARROSAGE ET SES SIX CORRECTIONS DU 23 NOVEMBRE : CODÉES, LA BATTERIE À JOUER

Le tuyau au plus court en PE (`trace.ts`), les parts égales (`partsEgales`), un modèle de turbine par vanne, le minimum de Rain Bird au dernier arroseur (1,7 bar, et le surpresseur proposé quand il manque), une vanne de plus dès qu'elle y donne 0,1 bar (`avecLaPression`), deux nourrices au-delà de six voies (`fichesNourrices`). `ARCHITECTURE.md` §616. Ses décisions notées dans `.claude/rules/arrosage.md` : le PE reste à 150, Darcy et le 140 n'entrent pas ; la 3504 d'office. Les deux nourrices à l'écran (3D à côté, une flèche chacune, l'amenée en schéma) et sur le PDF (deux photos), sur sa planche choisie `appli/arrosage-deux-nourrices.html`. Reste : la batterie, sur son accord.

## ✅ LA PILE DU ROBINET EN 3D ET LES ÉCARTEMENTS DE RAIN BIRD : SUR `main` (23 novembre 2026)

Batterie complète au vert, complément d'après-fusion au vert. L'écran du plan au robinet n'a pas encore été regardé.
## LE RÉDUCTEUR NICKELÉ DANS LA NOURRICE EN 3D (30 novembre 2026) : DANS L'APPLI

Sur son « oui » du 30 novembre (*« J'ai vu la planche et elle me va »*) : sa pièce est celle de la nourrice (`appli/nourrice-3d/pieces/vanne-regulateur.js`, la clé `regulateur-ff34` inchangée), sur l'écran du plan, les photos de l'éclaté du PDF, la page des outils du site et le dessin de repli ; « Réducteur de pression PN15 3/4" » au catalogue ; sa photo de profil dans la liste des pièces. `appli/regulateur-3d/` a disparu. Corrigé avec lui : la scène 3D qui redessinait sans fin sur certains cadrages (`ARCHITECTURE.md` §620, `scripts/test-scene-3d-au-repos.ts`). Les 32 mm sur plats du corps sont sa mesure, le même soir.

## LA PAGE « QUI SOMMES-NOUS » DU SITE (24 et 29 novembre 2026) : SIX FORMES EN DEUX PLANCHES, À CHOISIR

## L'AUTOLIQUIDATION D'UN SOUS-TRAITANT : CODÉE (30 novembre 2026), EN ATTENTE DE LA BATTERIE COMMUNE

Sa planche validée le 30. L'interrupteur dans la feuille de l'achat (20 % ou 5,5 %, « Payée le »), la mention lue sur la facture, la suivante allumée d'avance ; Ma TVA la compte due et déduite, due seulement en franchise ; le FEC au journal OD (migration 0203, `ARCHITECTURE.md` §626). Vert ici : les règles, le FEC, `test-achats-autoliquides-db.ts` (6/6) ; la suite navigateur part avec la batterie. Pas fait : la ligne dans le PDF et l'Excel du dossier.

## LES NUMÉROS DE SON COMPTABLE, REPRIS DE SON FEC : CODÉ (30 novembre 2026), EN ATTENTE DE LA BATTERIE COMMUNE

Sa planche validée le 30. Réglages, Numéros de compte, « Reprendre ceux de mon comptable » : le FEC lu dans le téléphone, un compte seul repris, deux à choisir (`ARCHITECTURE.md` §625). Vert ici : `test-numeros-du-comptable.ts` (7/7) ; la suite navigateur part avec la batterie.

## LE JOURNAL DES PAIEMENTS EN COULISSE : CODÉ (30 novembre 2026), EN ATTENTE DE LA BATTERIE COMMUNE

Le logiciel de caisse, première moitié : un déclencheur de la base écrit chaque paiement noté, corrigé ou retiré dans `journal_des_paiements`, chaîné par empreinte, en lecture seule pour l'application ; l'existant est repris (migration 0202, `ARCHITECTURE.md` §624). Rien à l'écran. Vert ici : `test-migration-0202-base-habitee.ts` (10/10) et `test-journal-des-paiements-db.ts` (6/6). Restent qui a fait le geste, l'archive annuelle, l'attestation (`TODO.md`).

## PLUS DE 1 000 € EN ESPÈCES : CODÉ (29 novembre 2026), EN ATTENTE DE LA BATTERIE COMMUNE

Sa planche validée le 29. Un avertissement sous le montant, dans les trois écrans où se note un paiement, par une seule règle (`especesAuDelaDuPlafond`) ; il n'empêche rien (`ARCHITECTURE.md` §623). Vert ici : `test-plafond-des-especes.ts` (5/5). `test-plafond-des-especes-e2e.ts` écrit, pas joué : il attend la batterie.

## LES ESPÈCES DANS LE FEC D'IMPORT : CODÉES (29 novembre 2026), EN ATTENTE DE LA BATTERIE COMMUNE

Sa planche « Le FEC, deux cas », validée le 29. Journal de caisse (530), dépôt « Espèces déposées » par le 58 (migration 0201), dossier refusé si la caisse passerait sous zéro (`ARCHITECTURE.md` §622). Vert ici : `test-dossier-trois-fichiers.ts` (17/17), `test-dossiers-comptables-db.ts` (16/16), `test-mon-annee.ts`, `test-dossier-comptable-pdf.ts`. L'autoliquidation est codée le 30 (section du dessus).

## LES COINS DU TICKET AU DOIGT ET LA PHOTO FLOUE À LA PRISE DE VUE : CODÉS (29 novembre 2026), EN ATTENTE DE SA BATTERIE

Ses « oui » du 29 sur la planche. Quand le téléphone doute, la feuille des coins ; une photo floue ou un ticket trop loin s'arrêtent à la prise de vue, « Reprendre la photo » rouvre l'appareil. Ma TVA et la carte du relevé, par un seul crochet (`PriseDuTicket.tsx`, `ARCHITECTURE.md` §621). Joué ici dans l'appli : `test-coins-du-ticket-e2e.ts` (4/4), `test-photo-du-check-up-e2e.ts` (4/4). Batterie : une seule à la fin, pour l'ensemble des lots (sa consigne du 29). Le FEC en deux cas : renseigné en ligne, pas codé (`docs/coins-du-ticket-et-fec.md`). Revu le 21 décembre 2026 (§744) : sûr de lui, le téléphone montre désormais le ticket gardé, et le scan automatique s'ajoute (voir en tête).

## LE DOSSIER DU COMPTABLE EN TROIS FICHIERS : CODÉ (25 novembre 2026), SUR `main` (29 novembre)

Ses choix du 24 et son « on code tout ». Le PDF : registre des ventes, une page par catégorie sous son numéro de compte, chaque pièce numérotée (A 041), le ticket réécrit lisible avec sa photo nettoyée dessous (B). L'Excel à quatre onglets et le FEC d'import, rangés avec lui (migration 0200), sous lui dans Mes dossiers. Les numéros de compte dans Réglages, la catégorie d'une ligne choisie sur le relevé. Le ticket recadré dans le téléphone par la règle de la planche, l'originale gardée. Une seule batterie pour l'ensemble, avec le flux de publication des planches en deux jobs. Reste : l'autoliquidation, la caisse (`TODO.md`). Les coins au doigt : codés le 29 (ci-dessus).

## DEUX LOTS RÉUNIS SUR `claude/laughing-wright-xxntzg` (23 novembre 2026) : LA PILE DU ROBINET EN 3D ET LES ÉCARTEMENTS DE RAIN BIRD, DEPUIS SUR `main`

Sa demande : réunir les lots qui attendent une batterie, puis une seule batterie. Darcy et Moody en est sorti sur sa décision (*« Prends avec Rain Bird »*, devant `appli/arrosage-rainbird-et-darcy.html`) : réuni, il faisait passer son jardin de 3 réseaux à 2. `TODO.md` dit ce que coûte de le laisser de côté.

## LA PILE DU ROBINET EN 3D DANS L'ÉCRAN DU PLAN AU ROBINET : CODÉE (23 novembre 2026), SUR `main` LE MÊME JOUR

Sa planche `appli/arrosage-robinet-3d.html` (les neuf combinaisons, ses photos dans `docs/robinet-3d-photos/`), puis son « Parfait, code ça ». `MontageAuRobinet` montre la pile en 3D (`Robinet3D.tsx`, module `appli/robinet-3d/vue.js`) au-dessus de la liste de ses pièces ; les photos ne sont plus que le repli. La scène de la nourrice a l'option `debout`, le toucher est commun (`nourrice-3d/toucher.js`). `scripts/test-robinet-3d.ts`. Niveau 3 (`robinet.ts`, 160 points d'entrée) ; sa réponse à la batterie : *« Pas de batterie »*. Le lot attend sur `claude/laughing-wright-xxntzg`. `ARCHITECTURE.md` §608.

## LES NUMÉROS DE LA NOURRICE EN 3D, « VOIR », PLUS D'OMBRES : SUR `main` (23 novembre 2026)

Son choix sur `appli/arrosage-nourrice-3d-numeros.html` : la A noire, à l'éclaté seulement ; R1, R2… et la flèche de l'arrivée d'eau au bout des colonnes ; « Voir » ajouté à la feuille Changer / Supprimer d'une pièce de la légende (grise les autres modèles, allume ses numéros) ; plus d'ombres portées, partout. `appli/nourrice-3d/reperes.js` sert la planche et `Nourrice3D.tsx` (`ARCHITECTURE.md` §607). Contrôle pur : `scripts/test-numeros-nourrice-3d.ts`. Regardé dans la démonstration des outils. Batterie complète verte (618/618 suites base, 218/218 navigateur, connexion), jouée deux fois : la première avait un seul rouge, `test-tva-virement-de-la-banque-e2e`, rouge aussi sur `main` sans ce lot ; la seconde, après les photos du PDF reprises sans ombres, est toute verte.
## LES TURBINES AUX ÉCARTEMENTS DE RAIN BIRD (22 novembre 2026) : CODÉ, EN ATTENTE DE SA BATTERIE

Sa décision du 22, sans vent, pour les turbines seulement ; les tuyères gardent ses 80 % (`poseRainBird`, `ARCHITECTURE.md` §609). Son 12 × 12 passe à 2 réseaux, son 30 × 22 à 3. Le relevé du manuel : `docs/arrosage-manuel-rain-bird.md`. Restent à lui demander : le dénivelé, le coefficient du PE, le réseau alimenté par le milieu (`TODO.md`).

## LA NOURRICE EN 3D DANS L'ÉCRAN DU PLAN ET SUR LE SITE (22 novembre 2026) : SUR `main`

Sa demande du 22. `Nourrice3D.tsx` remplace le dessin dans « La nourrice » ; `appli/vente/outils.html` montre la même 3D à la place de la photo. Un seul module (`appli/nourrice-3d/vue.js`), `three` épinglé. Batterie complète verte le 22 au soir, jouée avec le lot du règlement reçu (617/617 suites base, 218/218 navigateur, connexion), et `appli/tests/e2e.js` (261 contrôles). Les films `outils-options` et `outils-nourrice` du site sont retournés sur la 3D. `ARCHITECTURE.md` §601.

## LA NOURRICE EN 3D, RÉALISTE, AVEC L'ÉCLATÉ AU TOUCHER : UNE PLANCHE (22 novembre 2026), PAS ENCORE VUE PAR LUI

Sa demande du 22. `appli/arrosage-nourrice-3d.html` : chaque pièce relevée sur ses photos, matières physiques, HDRI, ombres et occlusion ambiante ; un toucher éclate, un second remonte. De 1 à 6 voies, 0 à n en goutte-à-goutte. Les pièces dans `appli/nourrice-3d/` (`ARCHITECTURE.md` §600). 63 contrôles verts hors dépôt ; **non éprouvée sur un iPhone**. Retour : `docs/nourrice-3d-realiste.md`.

## LE DÉBUT DE LA VISITE GUIDÉE : DEUX PROPOSITIONS SUR SES QUATRE PREMIÈRES ÉTAPES (21 novembre 2026), PAS ENCORE CHOISIES

Sa demande du 21, reçue par deux sessions. `appli/visite-guidee-le-debut.html` (le geste en titre, bulle courte) et `appli/visite-guidee-le-debut-2.html` (l'appli à ses couleurs, la page qui arrive en haut puis glisse, la main, le surligneur). Mêmes écrans, rien dans `src/`, la visite d'aujourd'hui intacte. Safari d'iPhone non vérifié ici pour la seconde. `TODO.md` dit ce qui les sépare et ce qu'il doit trancher.

## LES DOSSIERS DU PLAN D'ARROSAGE : CODÉS (21 novembre 2026)

Sa planche du 21 et son « tout coder ». Sous les réserves du plan, « Enregistrer dans un dossier » ; « Mes dossiers » sous l'outil, et sous sa fermeture quand l'option n'est pas prise. Chaque enregistrement est figé (une version de plus, jamais écrasée, le même plan deux fois n'en fait pas), revu sans recalcul, repris dans l'outil avec le calcul du jour, téléchargé en PDF archivé (un réseau par page, sans réserves ni prix d'achat ; le 22, le plan en couleur y passe sur la largeur de la page, le mot « nourrice » et les losanges se dégagent du regard (§603) et l'angle de la nourrice éclatée s'arrondit, « Voir la saisie » dit ce qu'il a corrigé de la lecture de l'IA (§604), le PDF a sa page de la nourrice avec l'éclaté 3D vu du dessus (§605), et chaque page numérote ses pièces sur la photo et dans sa liste (§606) ; sur `main` le 22 novembre, batterie entière au vert). Supprimer efface tout ce qui désigne le client et garde le calcul 5 ans. `ARCHITECTURE.md` §599. Reste : la clause des conditions générales (lui et son juriste), `TODO.md`.

## LA PAGE DES OUTILS DU SITE DE VENTE, REPRISE DANS L'ESPRIT DU SITE : UNE PLANCHE (21 novembre 2026), VUE PAR LUI, RETOUCHÉE DEUX FOIS LE JOUR MÊME

Sa demande du 20 au soir. `appli/vente/outils.html`, même adresse : une histoire par outil (la scène, puis ses films), les trois scènes qui ne restent plus vides quand on descend, « La fiche, à lire » réparée sur ordinateur. Aucun prix changé, rien dans `src/`. **Sa demande du 21 en la voyant** : le film des turbines montre maintenant le réseau entier, une pièce touchée, supprimée, restée sur le plan grisée et barrée, et la pièce se voit de près sous le film. **Puis trois demandes sur le diagnostic, le même jour** : la licence de la photo n'est plus sous le téléphone (son crédit est dans les mentions légales, la licence l'exige), les captures figées sont parties, et un film « Vos dossiers. » montre un dossier créé pour y ranger la maladie, tourné sur sa planche du 20 : les dossiers ne sont pas codés. Il n'a pas encore vu cette version. `TODO.md` dit ce qui a été décidé sans lui et ce qui lui revient.

## LA MAIN D'ŒUVRE DE SON ÉQUIPE NE COMPTE PLUS DEUX FOIS : SUR `main` (21 novembre 2026)

Une seule forme par TVA, sa ligne ou ses parts : répartir encore remplace, reposer en ligne fait sortir ses parts des travaux (celle d'un partenaire reste), et sa ligne renommée n'en reçoit plus une seconde au rejeu de la dictée. Répartie, la feuille se rouvre sur ses travaux (sa planche du 20). Batterie verte le 21. `ARCHITECTURE.md` §596.

## SES RÉPONSES À LA GRILLE SOUS LE TRAVAIL DU DEVIS : SUR `main` (21 novembre 2026)

« Abattage entre 10 et 20 m, ⌀ 80 cm » sous la description, lu dans les cases, pour lui seul ; et plus rien dans le nom du travail (migration 0192 pour ceux d'avant). Batterie verte le 21, écran regardé. `ARCHITECTURE.md` §597 et §598.

## LA MARGE EN POUR CENT, LE PRIX D'UNE PIÈCE, LE PARTENAIRE HORS DE LA LIGNE, « ML », LE FOURNISSEUR DEPUIS SON DEVIS ET SOUS LA LIGNE DICTÉE : SUR `main` (20 novembre 2026)

Sur la branche `claude/intelligent-ptolemy-qviel9`. La marge se tape en pour cent (0 % sans marge) ; la recherche de Ce que je paie dit le prix d'une pièce ; le devis tapé à la main propose ses prix d'achat sous la ligne, pour lui seul (migration 0188) ; la ligne d'un partenaire ne porte plus son nom ; « ml » s'ajoute aux unités ; un devis déposé sans choisir la société crée ou reconnaît son fournisseur (migration 0189) ; une ligne dictée chiffrée par un achat garde son fournisseur sous elle, pour lui seul (`ARCHITECTURE.md` §592 à §595). Niveau 3 : batterie jouée, 216 suites navigateur sur 217 ; les deux contrôles qui cherchaient encore le nom du partenaire sur la ligne ont été corrigés, puis rejoués verts (612 sur 612).

## LA FEUILLE « MAIN D'ŒUVRE » CHANGE LA LIGNE DE SON ÉQUIPE : SUR `main` (20 novembre 2026)

**Remplacé le 25 décembre 2026** : sa main d'œuvre s'additionne sur une seule ligne (en tête).

Rouverte, la feuille repart de sa ligne ; « Changer la main d’œuvre » la change (une seule ligne de son équipe par TVA), un partenaire pose la sienne, « Répartis » retire sa ligne. Migration 0187 (les hommes de sa ligne). Batterie verte (une rouge venue d’ailleurs, rejouée verte des deux côtés). `ARCHITECTURE.md` §591.
## L'ESSAI AVEC LA CARTE : CODÉ, PAS SUR `main` (24 novembre 2026)

Sur la branche `claude/modest-pascal-l7ma19`, sur sa planche `appli/soignee/essai-avec-carte.html` : quand le paiement est branché, la porte demande la carte après les conditions (« Votre essai », quinze jours, rien de débité), et l'appli reste fermée jusqu'à elle (« Il manque votre carte »). Les comptes d'avant ne se ferment jamais. Migration 0199 (expand), `ARCHITECTURE.md` §618. **Niveau 3, batterie non jouée à sa demande.** Contrôles purs, faux prestataire et suites base du domaine verts (sur une base jetable) ; l'écran n'a pas été regardé.

## LES OUTILS DE PAYSAGE EN MODULE, ARTISAN POUR UNE SEULE PERSONNE, UN PLAN ET UN DIAGNOSTIC OFFERTS : CODÉ, PAS SUR `main` (19 novembre 2026)

Sur la branche `claude/happy-cannon-2rci5s`, sur ses planches choisies (`appli/soignee/abonnement-module-paysage.html`, « A, trois lignes, en doré » ; `appli/soignee/paysage-plan-offert.html`). Les outils de paysage (arrosage, diagnostic, fiches de chantier) s'ajoutent à n'importe quelle formule pour 6 € HT par mois, 60 € à l'année ; Entreprise et Illimité ne les comprennent plus ; Artisan est un seul accès, salariés compris ; un plan d'arrosage et un diagnostic sont offerts une fois par entreprise, essai compris. Migration 0187 (expand), `ARCHITECTURE.md` §617, `docs/abonnement-module-paysage.md`. **Niveau 3 (argent, migration) : la batterie n'est pas jouée, à sa demande (« code mais pas de batterie »).** Les contrôles purs, le faux prestataire et la suite base des offres sont verts ; les écrans ont été regardés. Restent sa batterie, la version 4 des conditions générales (sa décision), et le premier essai avec une vraie clé de paiement.

## DEUX DÉFAUTS CORRIGÉS, SUR `main` (19 novembre 2026)

Le PDF du retour d'intervention appelait « Mr. » chaque cliente : la civilité se fige désormais avec le nom à l'envoi (migration 0185, `ARCHITECTURE.md` §589). Un compte créé par l'inscription ne pouvait faire ni devis, ni facture, ni avoir, faute de compteur de numéros : toute entreprise neuve passe par `poserLEntrepriseNeuve`, et la migration 0186 pose le compteur aux comptes déjà inscrits (§590). Une seule batterie pour les deux, sur sa demande, verte.

## SA FAÇON D'ABATTRE ET LE DIAMÈTRE HORS DE LA DÉSIGNATION, SANS PARENTHÈSES : SUR `main` (19 novembre 2026)

Sa capture : « Abattage d'un chêne (Quercus robur) (abattage entre 10 et 20 m, ø 80 cm) ». Le client lit désormais « Abattage d'un chêne Quercus robur » ; la ligne reste chiffrée par sa case, et le texte en base garde ses réponses pour les moteurs. Vrai pour une façon d'abattre qu'il a nommée lui-même (lue dans ses grilles par `listerPrestationsDuDevis`). Batterie : 216 suites navigateur sur 217, la seule rouge (`test-anneau-dictee-e2e`) verte des deux côtés quand elle est rejouée sur la base de `main`, donc étrangère au lot. `ARCHITECTURE.md` §588.

## LA MISE À JOUR DE SON ESPACE DIT POURQUOI ELLE REFUSE, ALLUMAGE COMPRIS (18 novembre 2026), SUR `main`

`mettre-a-jour.sh` note son issue lui-même (`ARCHITECTURE.md` §587) ; avant, seul le bouton de Réglages la notait. Né de son devis du soir, sorti d'un espace resté sur le code du 9 novembre. La cause du refus reste à lire puis à corriger (`TODO.md`). Niveau 2 au vert sur son « oui » (suites du dépôt, 31 suites navigateur sur 31).

## LA SIGNATURE DU CLIENT, DEVIS, CONTRAT ET FICHE D'ENTRETIEN : SUR `main` (18 novembre 2026)

Ses deux planches du 17, approuvées le 18. Le client signe au doigt avant « J'accepte ce devis » (obligatoire) et sa signature remplit l'encadré du devis recomposé, rangé à côté de celui de l'envoi ; la fiche d'entretien se signe sur place, jamais obligatoire. `ARCHITECTURE.md` §584, migrations 0182 et 0183. Sa planche B, choisie le 18 : la toile du devis et du contrat d'entretien est dans une feuille, la page tient sur un écran (migration 0184 pour le contrat). Batterie de niveau 3 verte le 18 (605 suites base, 217 navigateur, connexion derrière un proxy), puis `main`. Les suites qui acceptaient un devis signent maintenant par le vrai geste (`scripts/_signer-au-doigt.ts`). Le 7 décembre, l'écran du devis aussi pose la signature dans son cadre (il le laissait vide) : sur `main` le 7 décembre.

## LA FICHE OUVERTE ET COMPOSER MA FICHE (A), ET « VOTRE DICTÉE » ENLEVÉE, SUR `main` (17 novembre 2026)

Un seul lot et une seule batterie (sa demande : *« fusionne le tout et joue qu'une seule batterie »*), niveau 3 : rayon de 14 points d'entrée par `notes-vocales.ts`. La fiche ouverte et Composer en A : `FicheChantierClient.tsx`, `ComposerMaFiche.tsx`, `RondDore` (une `taille`). La case « Votre dictée » quitte la fiche client : une dictée envoyée se refait en redictant, et le client reste intact (`test-anneau-dictee-e2e`). Le détail est dans `TODO.md`.

---
## LE NOM CAUSE, LIVRÉ (17 novembre 2026)

Le texte affiché dit Cause partout ; le code garde atlas. Reste à lui : les conditions générales (version nouvelle). L'icône est le C, choisi le 18 novembre (§586). `ARCHITECTURE.md` §581.

## L'ICÔNE DE CAUSE : LE C, INSTALLÉ (18 novembre 2026)

Son choix : *« je prends la C de la première planche »* (`appli/icone-de-cause.html`). `public/icone-source.svg` porte le C de la serif des devis et le point d'or ; `npm run icones` en tire les icônes d'iPhone et d'Android, le manifeste, et désormais le favicon de l'onglet (c'était encore le triangle par défaut de Next.js). `ARCHITECTURE.md` §586. Pas vu sur un vrai téléphone.

## L'ICÔNE DE CAUSE, EN DESSIN (17 novembre 2026), ÉCARTÉE LE 18 NOVEMBRE POUR LE C

Sa réponse devant les lettres : *« un truc hyper basique [...] il faudrait un dessin, une image, quelque chose qui claque »*. `appli/icone-de-cause-3.html` : trois dessins sans lettre, le rouge-gorge (H), le casque (I), la rosace (J), chacun sur fond vert, or ou crème, sur le bureau de téléphone de la planche d'avant. Éprouvée dans Chromium à 390, 360, 320 et 1280 px, chaque geste touché, gardée par `appli/tests/e2e.js` ; **pas regardée sur Safari**. Rien dans `src/`, rien d'installé. La suite : `TODO.md`.

### La planche d'avant (les lettres), jugée trop basique

Sa demande, depuis son téléphone : *« une planche pour l'icône de l'application quand il sera sur le bureau des téléphones des clients »*. `appli/icone-de-cause-2.html`, à côté de `appli/icone-de-cause.html` qui n'a pas bougé : un bureau à taille réelle, sept icônes à y essayer (A, B, C de la première planche, D à G nouvelles), iPhone ou Android, clair ou sombre, plein soleil, les sept ensemble. Éprouvée dans Chromium à 390, 360, 320 et 1280 px, chaque geste touché, et gardée par `appli/tests/e2e.js` ; **pas regardée sur Safari**, ce poste n'en a pas. Rien dans `src/`, rien d'installé : l'icône de `main` reste le « A » provisoire. Ce qu'il a à dire, et ce qu'il faudra faire à l'installation : `TODO.md`.

---
## LE SITE DE VENTE, C'EST `appli/vente/cause-2-visite.html` : RETENU PAR LUI LE 22 NOVEMBRE 2026, À CETTE ADRESSE LE 23 (la planche du 17), PAS ENCORE UN SITE QUI VEND

**Le 22 novembre**, après l'avoir vue sur son iPhone (*« Tout est bon »*), à « quelle page devient le site ? » : *« c'est la dernière page qu'on a faite en date, celle que tu as »*. `cause-2.html` est donc la référence du site ; `cause.html` et `chapitres-6.html` s'arrêtent là (`cause.html` ne se touche pas : elle a été faite pour la demande de l'Afnic, qui n'a toujours pas répondu pour cause.fr). « Retour au site », dans les mentions légales, y ramène, et un contrôle refuse tout lien du site vers une version passée (`appli/tests/e2e.js`). **Ce qui manque pour qu'elle vende** (l'hébergement de l'appli, sans lequel le bouton d'essai ne mène nulle part, le domaine, le formulaire qui n'envoie rien, son téléphone, son adresse, les mentions légales) est relevé en tête de sa section dans `TODO.md`, avec qui peut faire quoi. Rien dans `src/`.

**Le 23 novembre**, la visite guidée y est posée à ses trois places (la carte sous l'ouverture, la bande avant les prix, la carte sous l'option des outils), telle que la planche du 22 la montrait. Le même matin, il a désigné l'adresse de cette planche comme *« le site final, le seul qu'on garde »* : le site vit donc dans `cause-2-visite.html`, et `cause-2.html` y renvoie.

Il l'a regardée le soir même. Un seul bémol, *« le moment de choisir les salariés [...] c'est pas fluide »* : le film de l'équipe a été remonté pour elle (`nov-film-equipe-fluide`, les mêmes neuf états de l'appli, mais chaque élément glisse de l'un au suivant ; `appli/scripts/film-equipe-fluide.py`). L'appli, elle, change toujours d'un coup à cet endroit : à lui de dire s'il la veut aussi souple (`TODO.md`). Le 18 novembre, sa demande : « tous » en mot fort du titre des métiers, Paysagiste et Élagueur en tête de la liste ; fait dans la planche seule. Le même jour : la fiche d'intervention animée (Maps s'ouvre avec l'adresse, Appeler le client ouvre le téléphone), la carte et l'écran d'appel dessinés, et le client qui signe son devis dans le film d'Envoyez (la feuille « Votre signature », le paraphe, puis la signature posée sur le devis). Le 19 novembre, deux défauts qu'il a vus, corrigés : l'ouverture ne se fige plus (film recoupé, `appli/scripts/film-creer-un-devis-vif.sh`) et un film ne laisse plus repasser sa première image à sa fin. **Le même 19, sa réponse « 1 oui et 2 oui »** : les travaux cochés et le retour du soir rejoignent la cinématique de la fiche (11,2 s, du trajet à l'écran du patron), la section « Et aussi » quitte la page, et **les deux films (la fiche, la signature) sont tournés dans l'appli d'aujourd'hui**, sur une base d'essai locale : chaque écran y est figé tel que l'appli le peint, le montage anime ces écrans, et l'outil refuse de filmer s'ils ne se superposent pas à leurs photos (`appli/scripts/film-fiche.cjs`, `film-envoi-signe.cjs`, `appli/scripts/tournage/LISEZ-MOI.md`, `appli/scripts/rushes/`). Le rapetissement en fin de retour du soir a disparu avec le film des travaux. Ce que le tournage a montré de l'appli, à lui de dire : `TODO.md`.

Sa demande, depuis son téléphone : *« une maquette de la version améliorée, des animations plus jolies, plus spectaculaires, je te laisse toutes les libertés, ne modifie pas cette version »*. `appli/vente/cause-2.html`, à côté de `appli/vente/cause.html` qui n'a pas bougé : mêmes textes, mêmes prix, mêmes captures et mêmes films, seul le mouvement change (son en-tête dit quoi et pourquoi). Éprouvé dans Chromium, téléphone (390 × 664) et ordinateur, chaque geste touché ; Safari, que ce poste n'a pas, a été **regardé par lui sur son iPhone le 22 novembre**. Rien dans `src/`. Ce qu'il a encore à dire : `TODO.md`.

---
## LA FICHE DE CHANTIER SOIGNÉE, D ET B, CODÉE (9 novembre 2026), SUR `main` LE 16 NOVEMBRE

Sa planche `appli/fiche-de-chantier-soignee.html`, validée le 9 novembre ; son « oui » pour l'appli le 16. Composer ma fiche au sceau doré (`RondDore`, partagé avec les Réglages), Créer une fiche sur toute la largeur, En cours et Rapports envoyés dans une carte (`CarteDesFiches`), la tuile de Paysage pour un rapport parti (`TuileIcone`). Niveau 2 vert : 599 suites du dépôt, 34 suites navigateur.

---
## FACE ID PASSE À `@simplewebauthn` 13.3.3, CODÉ (18 novembre 2026), SUR `main` LE 18 NOVEMBRE

Sa demande après le tour des failles des dépendances. `src/server/cle-appareil.ts` suit l'API 13 (`credential` au lieu de `authenticator`, identifiant du compte en octets UTF-8 comme en 9), le navigateur passe `{ optionsJSON }`, les types viennent de `@simplewebauthn/server`. Base inchangée. Types, lint et contrôles purs verts ; `test-face-id-e2e.ts` porte deux cas neufs (le compte retenu sous le même nom qu'en 9, une clé posée avant la 13 qui s'ouvre toujours et une clé fausse qui ne s'ouvre pas) ; batterie de niveau 3 verte sur son « oui », 217 suites navigateur sur 217. Reste à l'essayer sur son téléphone, avec une clé déjà enregistrée. `ARCHITECTURE.md` §583. **Le même jour, `npm ci` refusait le dépôt** (next-auth réclame la 9) : une dérogation limitée à next-auth le répare, et `test-dependances-installables.ts` le vérifie à chaque `npm test` (§585).

---
## SUR UNE LIGNE, LE PRIX DE CHAQUE TRAVAIL À LA PLACE DE SA CROIX, CODÉ (17 novembre 2026), SUR `main` LE 18 NOVEMBRE

Sa planche `appli/soignee/carte-main-d-oeuvre-sur-une-ligne.html`, son « ok » du 17. La carte « Avant de chiffrer » et la feuille « + Main d'œuvre » du devis (la même carte) : sur une ligne, plus de croix, le prix du travail (`prixSurUneLigne`) ou « À chiffrer ». `sortisParLaCroix` : une croix de « Répartis » ne compte plus sur une ligne. Suite base vue rouge sur le code d'avant, puis 18 sur 18 ; batterie de niveau 3 sur son « oui », la rencontre avec `main` rejouée verte (600 suites base, 114 suites navigateur) ; les deux écrans regardés. `ARCHITECTURE.md` §579.

---
## LA MAIN D'ŒUVRE SUR UNE LIGNE, CHAQUE TRAVAIL À SON PRIX, CODÉE (9 novembre 2026), SUR `main` LE 9 NOVEMBRE

Sa planche `appli/soignee/devis-main-d-oeuvre-et-prix.html`, approuvée. `propositionAvecMainOeuvre` pose la ligne « Main d’œuvre », puis chaque travail à sa grille, sinon à chiffrer. Types, lint et contrôles purs verts ; suite base vue rouge sur le code d'avant, puis 17 sur 17 ; batterie (niveau 3) verte sur son « oui », 217 suites navigateur sur 217. `ARCHITECTURE.md` §579.

---
## JOURS TRAVAILLÉS DANS ÉQUIPE, CODÉ (8 novembre 2026), SUR `main` LE 8 NOVEMBRE

Sous « Combien de salariés ? », le même écran que Pour mon comptable, qui garde sa porte (`chargerJoursTravailles`, prop `ou` de `JoursTravailles`). Écran regardé, gestes joués à la main ; `verifier:avant-fusion` vert avec son oui (31 suites navigateur sur 31, dont `test-jours-dans-equipe-e2e`), puis la rencontre avec `main` rejouée verte (599 suites base sur 599).

---
## MON ANNÉE, CODÉE (8 novembre 2026), SUR `main` LE 8 NOVEMBRE

Par la batterie commune des trois lots (`docs/batterie-commune-8-novembre.md`),
avec sa suite navigateur, `test-mon-annee-e2e.ts`. Codé : Réglages, Mon année, son
interrupteur de Terminés, l'objectif, la saison, l'an dernier au même jour,
le reste mois par mois, ce qui peut encore rentrer, le bénéfice sur la banque,
et « Vos prix », rangés par ses tarifs lus sur le libellé des lignes.
`docs/mon-annee.md`.

**Dernière mise à jour :** 2026-11-08, `main`, trois lots réunis en une seule batterie à sa demande (`docs/batterie-commune-8-novembre.md`) : Mon année ; le téléphone du chantier, l'import depuis la fiche, les entrées et sorties, la colonne à 672 px, la fiche de l'espace ; le crédit d'impôt et l'avance immédiate. 215 suites navigateur sur 215, connexion verte ; sept suites base rouges corrigées, puis rejouées par `verifier-ce-qui-a-bouge` : 599 sur 599, navigateur 14 sur 14.
dernière migration `drizzle/0181_mon_annee.sql`, avec `0176` à `0180` (téléphone du chantier, import depuis la fiche, services à la personne, heures et attestations fiscales, avance immédiate), sur `main` le 8 novembre

---
## IMPORTER DEPUIS LA FICHE D'UN CLIENT, CODÉ (8 novembre 2026), SUR `main` LE 8 NOVEMBRE

Sa planche `appli/client-importer-depuis-sa-fiche.html` (*« code la 2, pas de batterie »*). Le bouton « Importer devis / facture » au bout de la fiche (`src/app/clients/PorteImport.tsx`, partagé avec Vos clients) ; l'envoi retient le client (migration `0177`) ; ses pièces se rangent chez lui (`lignesPourLeClient`, `src/lib/import-tableau.ts`) ; retour sur sa fiche avec `BandeImport`. Verts ici : règle, base (23), navigateur (13), puis la batterie commune du 8 novembre. `ARCHITECTURE.md` §572.
---
## LA VITESSE DE LA VERSION RAPIDE, MESURÉE LE 8 NOVEMBRE 2026

Sa crainte, devant son espace qui « ramait de fou » sous le bandeau « un écran
jamais ouvert peut tarder » : *« il ne faut pas que le jour où l'application
soit hébergée, il y ait des lags »*. Ce qu'il voyait était le mode de
construction de son banc (§225), qui n'existe pas une fois hébergé.

Mesuré ici sur `next build` puis `next start`, à 1536 x 730 px, jeu de
démonstration, médiane de trois ouvertures :

| | processeur normal | processeur ralenti 4 fois |
|---|---|---|
| ouvrir un écran (Chantiers, Clients, Planning, Terminés, Paysage, Catalogue, fiche client) | 0,13 à 0,20 s | 0,27 à 0,34 s |
| Réglages, le devis d'un chantier | 0,42 à 0,49 s | 0,49 s |
| passer d'un onglet à l'autre | 0,19 à 0,37 s | 0,44 à 0,62 s |
| réponse du serveur | 0,04 à 0,13 s | |
| code téléchargé par écran | 154 à 237 Ko | |

**Ce que ces chiffres ne disent PAS**, et qui reste à mesurer sur l'hébergement
choisi (`docs/A-FAIRE.md` §3) : la distance réseau jusqu'au serveur et à la
base (ici, tout est sur la même machine), et une entreprise qui a des centaines
de chantiers (ici, la démonstration en a quelques-uns).

---
## VOS ENTRÉES ET SORTIES, CODÉES (8 novembre 2026), SUR `main` LE 8 NOVEMBRE

Sa planche `appli/soignee/banque-entrees-sorties.html` (*« 1 tu peux coder »*). « Pour mon comptable » porte deux cases : le dossier en cours (Mois, Trimestre, Année ; une période qu'il entame dit où elle commence) et l'année, mois par mois, depuis le 1ᵉʳ janvier ou le premier jour donné par la banque. L'assistant lit le relevé (`src/server/ai/tools/lire-releve.ts`). Règles : `libelleDansLeDossier`, `debutCouvert`, `totauxDuReleve` (`src/lib/pour-mon-comptable.ts`) ; dépôt : `premierJourDuReleve`. Écran : `src/app/termines/comptable/page.tsx`, `DossierEnCours.tsx`. Aucune migration. Verts ici : règles (48), outil sous `atlas_app` (6), navigateur (14, rouge sur l'ancien écran), garde-fous, puis la batterie commune du 8 novembre. `ARCHITECTURE.md` §571.

---
## LA BATTERIE COMMUNE DU 6 NOVEMBRE AU SOIR, SUR `main` LE 7 NOVEMBRE

Neuf lots, une batterie (`docs/batterie-commune-6-novembre-soir.md`). Ceux
qui n'ont pas leur section plus bas : le sablier au trait (`IconeTrait`,
`scripts/test-sablier.ts`) ; déplacer un chantier en un appui ; la fiche
travaux, que les travaux (`seFaitSurLeChantier`, migration `0173`,
§564 et §565) ; la fiche de sécurité soignée, écran et PDF, avec le « ≤ »
dans Inter ; la facture d'abonnement d'Atlas, avec sa TVA (migration `0175`,
§567), rangée sous « Abonnement Atlas » dans Mes données. Aucun écran de ces
lots n'a été ouvert : à regarder sur son espace.

## LA FACTUR-X, CODÉE (5 novembre 2026), SUR `main` LE 6 NOVEMBRE

Ses choix du 5 novembre sur `appli/soignee/reglages-facture-electronique.html` : 1 A, 2 A, 3 B (`ARCHITECTURE.md` §555). Codé : le XML CII EN 16931 (`src/lib/facture-x.ts`), le PDF/A-3 (`src/server/pdf/facture-x-pdf.ts`), les polices « Atlas Archive », et l'émission des factures entreprise en Factur-X. Suites `test-facture-x` (règles officielles et veraPDF, 17 vertes) et `test-facture-x-emission-db` (3 vertes, rouge sans le branchement). **Et le branchement**, le même jour : migration 0165, écran `/reglages/facture-electronique`, connecteur de l'API commune XP Z12-013, choix 3 B dans `emettreFacture` ; suite `test-plateforme-facture-db` (12 vertes contre une fausse plateforme). **Reste** : l'adresse de Pennylane et un premier dépôt réel sur son compte d'essai (`TODO.md`).

---
## LES FÉRIÉS, LE MOTIF, LES JOURS TRAVAILLÉS ET LES ZONES, CODÉS (6 novembre 2026), SUR `main` LE 6 NOVEMBRE

Branche `lot/paie-zones-feries` (*« code tout ça, tu peux pousser mais ne lance pas de batterie »*). Les fériés en bleu au planning, calculés pour toute année (`src/lib/jours-feries.ts`) ; le motif d'une absence, au planning et dans Équipe (migration `0165`) ; Pour mon comptable, Mes salariés, Jours travaillés, le compte du mois corrigeable et son PDF (`src/app/termines/comptable/jours-travailles/`, migration `0166`) ; Réglages, Équipe, Zones de déplacement, et les jours de chaque salarié par zone (`src/app/reglages/equipe/zones/`, migration `0167`). Puis ses deux réponses du même jour : un férié au planning compte travaillé, et sa couleur se règle dans Couleurs (migration `0168`). Types, lint et contrôles purs verts ; migrations appliquées sur une base vide, `test-toute-table-est-cloisonnee` vert ; écrans rendus sans serveur à 360 et 390 px. **Niveau 3 : la batterie, avec son accord, avant `main`.** Les suites en base `test-nature-absence-repo` et `test-jours-travailles-repo` sont écrites et pas jouées. `ARCHITECTURE.md` §557, `docs/lot-paie-zones-feries.md`.


---
## UNE IDÉE POUR L'APPLI, CODÉE (5 novembre 2026), SUR `main` LE 6 NOVEMBRE

Branche `lot/idees-pour-l-appli`, d'après `appli/soignee/une-idee-pour-l-appli.html` (ses choix 1 A, 2 B, 3 B, puis *« code ça »*). En bas des Réglages, pour tous : « Une idée pour l'appli » (`src/app/reglages/idee/`), la dictée du chantier ou l'écrit, « Envoyée, Annuler », et Vos idées avec leur suite. Chez l'éditeur seul : la ligne « Les idées reçues » (`src/app/reglages/idees-recues/`), trois onglets, ranger avec Annuler, répondre ; un courriel par jour à `CONTACT_ATLAS`, sans le texte. L'assistant propose `envoyer_idee`. Migration `0170` (deux lecteurs, `withEditeur`), dépôt `src/server/repositories/idees.ts`, règles `src/lib/idees.ts`, `ARCHITECTURE.md` §558. Joués verts ici : types, lint, `test-idees`, `test-mode-emploi`, `test-acces-roles`, `test-couches`, `test-pas-de-code-mort`, `test-aucun-tiret`, `test-aucune-fleche`, `test-pas-de-pansement`. **Écrits, pas encore joués (ils vident la base) : `test-idees-db`, `test-idees-e2e`.** **Niveau 3 (migration, isolation) : la batterie attend son accord.**

---
## LA MENTION DE LA FRANCHISE, DATÉE (6 novembre 2026), SUR `main` LE 6 NOVEMBRE

« art. 293 B du CGI » jusqu'au 31 décembre 2026, « article L. 233-3 du code
des impositions sur les biens et services (CIBS) » à partir du 1er janvier
2027, au jour de chaque pièce (`mentionFranchise`, `ARCHITECTURE.md` §559).
Lot `lot/mention-franchise`, sur `main` le 6 novembre (batterie commune).

## HIVERNER L'ARROSAGE (B), CODÉ (6 novembre 2026), SUR `main` LE 7 NOVEMBRE

Lot `lot/hivernage`, sur `main` par la batterie commune du 6 au soir. La goutte des clients à
hiverner (Vos clients, la fiche, la semaine et le mois du planning), les deux
questions de la fiche et leurs cases dans ses coordonnées, « Le prévoir » qui
pose au planning, « C'est fait » et « Annuler ». Migration `0171_hivernage.sql`.
Règles : `src/lib/hivernage.ts`, `scripts/test-hivernage.ts` (vert) ; en base :
`scripts/test-hivernage-db.ts` (verte dans la batterie). « Le prévoir » refuse un
férié. Aucun écran ouvert.

## UNE NOTE SANS RÉSEAU (B), CODÉE (6 novembre 2026), SUR `main` LE 7 NOVEMBRE

Lot `lot/note-sans-reseau`, sur `main` par la batterie commune, d'après `appli/soignee/note-sans-reseau.html` (*« tu peux coder tout ça et ne lance pas de batterie »*). Un envoi raté garde la note sur le téléphone (IndexedDB) ; le disque dit « Gardée », puis « Envoyer » quand le serveur répond, et son appui l'envoie ; la fiche neuve garde la note dans la page ; un identifiant d'envoi évite les doublons (migration `0172_note_vocale_envoi.sql`). `ARCHITECTURE.md` §562. Suites pures, `test-note-vocale-envoi-db` et `test-note-sans-reseau-e2e` vertes dans la batterie. Reste : la ligne « 1 note à envoyer » de l'accueil, planche d'abord (`TODO.md`).

---
## LE PLAFOND DE LA FRANCHISE, CODÉ (6 novembre 2026), SUR `main` LE 7 NOVEMBRE

Lot `lot/franchise-plafond`, sur `main` par la batterie commune, d'après `appli/soignee/franchise-plafond.html`, A et B (*« tu peux coder tout ça et ne lance pas de batterie »*). Le compte de l'année face aux plafonds des services de 2026 (37 500 € et 41 250 €, sourcés au BOFiP du 1er juillet 2026), la ligne de Terminés à partir de 80 %, le compteur de Votre TVA, la feuille du compte, et l'arrêt de la facture qui passe le plafond majoré, dans `emettreFacture` (`ARCHITECTURE.md` §563). `test-franchise-plafond`, types, lint et 312 des 336 suites sans base verts (les 24 autres le sont aussi sur `main`, ou demandent une base) ; `test-franchise-plafond-db` verte dans la batterie ; aucun écran ouvert.

---
## FERMER SON COMPTE, CODÉ (5 novembre 2026), SUR `main` LE 7 NOVEMBRE

Branche `lot/fermeture-compte`, d'après `appli/soignee/fermer-mon-compte.html` (choix A) et la question 33 de `docs/QUESTIONS.md` (*« très bien code ça »*, et aucune batterie sans son accord). « Fermer mon compte » en bas de Mes données ; lecture seule et salariés refusés une fois fermé (`withEntreprise`) ; trente jours après, la purge planifiée efface le reste client par client ; se réabonner rouvre. Règles `src/lib/fermeture-compte.ts`, dépôt `src/server/repositories/fermeture-compte.ts`, écran `src/app/reglages/donnees/fermer/`, migration `0174`. `ARCHITECTURE.md` §566. Suites pures vertes (`test-fermeture-compte`, vue rouge contre une règle cassée) ; `test-fermeture-compte-db` verte dans la batterie commune, 13 sur 13 (elle se trompait deux fois, corrigée) ; types et style verts. Ce qui reste, dont la preuve d'acceptation d'un devis qui part avec le client, est dans `TODO.md`.

**Garder ses factures au départ, codé le 1er décembre 2026** (branche `claude/garder-ses-factures`, planche `appli/soignee/garder-ses-factures.html` validée) : en fermant comme en résiliant, « Les garder dix ans » ou « Les effacer », rien d'avance, rien ne part sans réponse ; résilier programme la fermeture ; « effacer » efface tout le compte à J+30 sauf ce qui reste à Cause. Migration `0209`, `ARCHITECTURE.md` §633. Suites base et pures vertes, vues rouges ; la suite navigateur est écrite et non jouée, la batterie attend son accord (`TODO.md`).

---
## LA MISE EN PAGE DU DEVIS, CODÉE (4 novembre 2026), SUR `main` LE 4 NOVEMBRE

Branche `lot/mise-en-page-devis`, d'après `appli/soignee/devis-mise-en-page.html` (*« tu peux coder ça, mais ne lance pas de batterie »*). Les pages se remplissent jusqu'au numéro de page, le pied suit la dernière ligne (22,4 points), les notes accompagnent les modalités ; dans l'aperçu d'un devis brouillon, toucher une ligne ou un bloc puis « Nouvelle page ici », « Tout remettre », la phrase jusqu'au premier saut (`ARCHITECTURE.md` §553). Générateur `src/server/pdf/document-commun.ts`, règles des clés `src/lib/sauts-de-page.ts`, dépôt `src/server/repositories/devis.ts`, route `/api/devis/[id]/mise-en-page`, écran `src/app/documents/pdf/VisionneusePdf.tsx`, migration `0164`. Suites `test-mise-en-page-devis`, `test-sauts-de-page-db`, `test-visionneuse-pdf`, types, lint et contrôles du dépôt verts ; geste joué au navigateur sur le poste. Puis ses deux réponses du même jour (`appli/soignee/devis-mise-en-page-questions.html`) : des espaces dans l'aperçu, plusieurs d'affilée (« Un espace ici », « Encore un espace », « Plus de place sur cette page. »), et le saut vu dans l'écran du devis (`SautDuDevis.tsx`) ; colonne `espaces_de_page` dans 0164 ; suite navigateur `test-mise-en-page-apercu-e2e.ts`. **Niveau 3 (migration, argent) : sur `main` le 4 novembre, par la batterie commune des quatre lots** (`docs/batterie-commune-4-novembre.md`). Plus rien à trancher.

---
## LA NOTE DU DEVIS, CODÉE (4 novembre 2026), SUR `main` LE 4 NOVEMBRE

Branche `lot/note-du-devis`, d'après `appli/soignee/devis-note-client.html` et `devis-note-avant-envoi.html` (*« tu peux coder ça, mais ne lance pas de batterie »*). La note de « Notes / conditions » paraît sur la page du client, juste avant « J'accepte ce devis » (`NoteDuDevis.tsx`) ; au premier toucher du champ, une fenêtre de 8 s montre au patron où son client la lira, une seule fois par compte (`OuLeClientLiraLaNote.tsx`, migration `0163`). `ARCHITECTURE.md` §552. Suites du domaine et suite navigateur `test-note-du-devis-e2e` jouées ; **niveau 3 (migration, devis public) : sur `main` le 4 novembre, par la batterie commune des quatre lots** ; la batterie a vu son action « fenêtre vue » sans garde ni raison, raison écrite (`test-actions-gardees-db.ts`). Retour : `docs/note-du-devis-codee.md`.
---
## « MES PARTENAIRES » SUR LA MAIN D'ŒUVRE DICTÉE, CODÉ (4 novembre 2026), SUR `main` LE 4 NOVEMBRE

Son « B » sur la planche `appli/soignee/main-oeuvre-dictee-partenaires.html` : sur la carte « Avant de chiffrer », la pastille « Mes partenaires » ouvre leurs prix, et un prix touché devient la main d'œuvre du devis, à son nom. Sans migration (la réponse garde le partenaire dans `precisions_chantier`). `ARCHITECTURE.md` §551. Suites vues rouges puis vertes : `test-feuille-main-oeuvre`, `test-main-oeuvre-dictee-db`, et `test-mo-dictee-partenaire-e2e` (neuve). **Sur `main` le 4 novembre, par la batterie commune des quatre lots.**

---
## LA FACTURE ET TERMINÉS DE LA PLANCHE, SUR `main` (4 novembre 2026)

Ses « oui » du 4 novembre, un seul lot avec ceux du 3 : sur la facture sans devis et « Travaux en plus », les pastilles TVA, Main d'œuvre et Remise ouvrent les feuilles du devis (`ARCHITECTURE.md` §549 ; Remise sur la seule facture sans devis, sa A du 7 octobre) ; « Règlement reçu » en pastille ; la facture d'un client supprimé part vers l'e-mail ou le numéro tapé, pour cet envoi seulement, rien n'est réécrit sur la fiche (§548, migration 0160). Terminés : le Filtre posé et le tri choisi en vert pâle, « Trier par » en pastilles, le sens sur le ruban du paiement (`RubanGlissant`, §547). Ce qui reste est dans `TODO.md`.

---
## « J'AI VU » SUR LES CARTES DES CONTRÔLES DES VÉHICULES (3 novembre 2026), SUR `main` LE 4 NOVEMBRE

Sa demande : *« il faut qu'il y ait une petite case J'ai vu »*, et son choix : la carte part tout de suite, et revient en rouge si le contrôle n'est pas fait à l'échéance. Le « vu » retient la date limite vue (migration 0159, trois colonnes vides sur `vehicules`)  ; le jour même de l'échéance, la carte revient en ambre (« Dernier jour aujourd'hui »), sans « J'ai vu », et passe au rouge le lendemain. La liste et la fiche des véhicules n'en tiennent pas compte. Règle `rappelsDeLAccueil`, `vuPossible`, `refusDuVu` (`src/lib/vehicules.ts`) ; `ARCHITECTURE.md` §546. Vues rouges puis vertes : `test-vehicules`, `test-vehicules-rls`, `test-rappel-vehicule-vu-e2e`. Sur `main` le 4 novembre, par la batterie commune.
## L'IMPORT : « ANNULER » SIX SECONDES, CE QUI RESTE SE REPREND (3 novembre 2026)

Sa capture : « 48 documents rangés, Annuler » ne partait jamais. Le bandeau part désormais après six secondes comptées au serveur (`ANNULER_PENDANT_MS`, `src/lib/delai-annuler.ts`, la durée de `useRetraits`) ; ce qui n'a pas pu se ranger reprend sa place dans la bande et l'import le reprend (`envoiAReprendre`). Un envoi ne connaît qu'un rangement (`emporterLesRestes`) : « Annuler » ne défait que le dernier, et le serveur le refuse hors de sa fenêtre. Sans migration. `ARCHITECTURE.md` §544. Suites ciblées vertes (`test-pieces-importees-db`, `test-import-tableau-db`, `test-delai-annuler`, `test-importer-pieces-e2e`) ; sur `main` le 4 novembre, par la batterie commune.
## LE NOM DU CLIENT SUR SES ANCIENS DEVIS (3 novembre 2026), SUR `main` LE 4 NOVEMBRE

Sa demande : *« il faut juste reconnaître le nom à chaque fois »*. L'import lit le nom sous toutes les écritures des civilités (MM et Mm pour Madame, sa règle), les couples, les particules, les entreprises et les collectivités, en haut de la pièce seulement, jamais l'artisan (`clientDuTexte`, `src/lib/import-pieces.ts` ; `civilite.ts` ; `ARCHITECTURE.md` §545). Suites pures vertes, vues rouges d'abord ; sur `main` le 4 novembre, par la batterie commune. Le cas Sanchez n'est pas reproduit (`TODO.md`).

---
## LE DÉTAIL SOUS LA LIGNE DU DEVIS, CODÉ (4 novembre 2026), SUR `main` LE 4 NOVEMBRE

Sa planche `appli/soignee/devis-detail-ligne.html`. Branche `lot/objet-et-detail` (avec le titre des PDF importés) : la dictée garde la façon de faire en une phrase (`prestations.detail`, migration 0162), la ligne du devis la reçoit sous son nom, effacer devant le détail le remonte avec un espace. Suites du domaine vertes, PDF regardé. **Sur `main` le 4 novembre, par la batterie commune des quatre lots** (avec le titre des PDF, migration 0161). `ARCHITECTURE.md` §550.

## SUPPRIMER UN CLIENT REMARCHE SUR SA BASE (1er novembre 2026)

La suppression d'un client tombait sur une clé composite de 0149 posée sans règle d'effacement (`ARCHITECTURE.md` §540). Migration `0158` : les vingt-six clés composites effacent comme le lien qu'elles doublent. Aucune donnée lue ni écrite. Niveau 3 (une migration).

Le 2 novembre, même lot : un client sous contrat d'entretien se supprime, le contrat accepté le retient et se nomme sous « Conservé par la loi » (§541). Même jour : la facture en brouillon ne bloque plus (elle se garde, numéro oblige), et un client supprimé quitte « Vos clients » (§542). **Sur `main` le 3 novembre 2026, réuni avec les quatre autres lots du jour en une seule batterie (206 suites navigateur sur 206, 547 suites base sur 549, les deux rouges l'étant déjà sur `main`).**

---
## « RÉESSAYER » SUR LA FICHE CLIENT, L'ÉCRAN NOTE VOCALE RETIRÉ (3 novembre 2026)

Sa réponse sur la planche (*« Oui, réessayer comme ça me va, tu peux coder »*) et son accord du même jour. Une dictée dont la chaîne échoue se reprend sous la phrase rouge, sans redicter (`DevisDepuisDictee`) ; la chaîne dit désormais l'échec de transcription au lieu de nier la dictée (`devis-depuis-dictee.ts`). La Transcription relance sur place (`RelancerLaTranscription.tsx`) ; `/chantiers/[id]/note-vocale` ne rend plus qu'un renvoi vers la fiche client. Partis : « Ajouter un fichier audio », la réécoute, le complément de note. `ARCHITECTURE.md` §543. Suites ciblées vertes (dont `test-reessayer-la-dictee-e2e`, vue rouge sur le code d'avant) ; **sur `main` le 3 novembre 2026, réuni avec les quatre autres lots du jour en une seule batterie (206 suites navigateur sur 206, 547 suites base sur 549, les deux rouges l'étant déjà sur `main`)**.

---
## LE DEVIS ET LA FACTURE DE LA PLANCHE, SUR `main` (3 novembre 2026)

Sa décision : *« laisse comme tu as fait, ensuite code ça »*, puis *« code le, pas de batterie »*. Les cinq ajouts du devis en pastilles ; la TVA, l'acompte et la remise sur le chiffre qu'il tape (`FeuilleDuTaux.tsx`) ; la main d'œuvre sur son calcul, son équipe ou ses partenaires, en ligne ou RÉPARTIE sur ses travaux (`FeuilleMainDoeuvre.tsx`, la barre d'« Avant de chiffrer » réutilisée). La part répartie se garde sur la ligne (migration 0155, nullable) et « dont main d'œuvre HT » la compte (`mainDoeuvreDeLaLigne`). `ARCHITECTURE.md` §536. Suites ciblées vertes, écrans regardés ; **sur `main` le 3 novembre**, réuni avec la facture en un seul lot à sa demande (*« on peut pas tout faire d'un coup ? »*) : batterie verte, 205 suites navigateur sur 205, 546 suites base sur 548, les deux rouges l'étant déjà sur `main`. Migration 0155, la dernière. Codé le 2 novembre aussi : la croix à la place du « − » doré, ce qui vient d'être ajouté qui s'éclaire, la main d'œuvre dictée comptée dans « dont », et le devis qui part dans l'ordre de l'écran (défaut trouvé en chemin). Reste : le retrait de l'acompte et d'une TVA par le tiroir.

**La facture et ce qui la suit** (planche du 2 novembre, `ARCHITECTURE.md` §537), dans le même lot : le paiement sur la barre A, l'impayé, « Il ne vous paiera pas », l'avoir et son détail, la mise en demeure qui attend le lendemain de l'échéance, les travaux en plus. Les deux lots portaient chacun une copie de la pastille : une seule reste (`src/components/atlas/PastilleAjout.tsx`).

---
## MA BANQUE SOIGNÉE, CODÉE (1er novembre 2026), SUR `main` le 3 novembre

Branche `lot/ma-banque-soignee`, d'après `appli/soignee/reglages-banque.html` (*« code ça, pas de batterie »*). Écran `src/app/reglages/banque/page.tsx`, règles `src/lib/ma-banque-en-mots.ts`, Ma banque dans le sommaire seulement reliée (`rubriquesReglages`), migration `0157` (refus de lecture gardé, expand seule) (`ARCHITECTURE.md` §539). Suites du domaine vertes, écrans regardés ici sur données de démonstration ; **niveau 3 (argent, migration), batterie non jouée à sa demande : pas sur `main`**. Retour : `docs/ma-banque-soignee-codee.md`.

## LES NEUF PLANCHES DU 31 OCTOBRE, CODÉES (1er novembre 2026)

Le devis, la facture, le contrat, les dates du mois et le compte rendu que reçoit le client ; Non payées, les retours d'intervention, le contrat d'entretien et Ses coordonnées chez l'artisan. Chaque écran suit la vue Proposé de sa planche (`appli/soignee/client-recoit.html`, `client-contrat.html`, `client-coordonnees.html`, `termines-non-payees.html`, `termines-retours.html`). Niveau 3 (devis, facture, une lecture en base). Retour : `docs/planches-du-31-octobre-codees.md`.

---
## LES PDF RANGÉS PAR CLIENT, COMME UN TABLEAU, SUR `main` (3 novembre 2026, par la batterie commune des cinq lots)

Sa demande du 31 octobre : CSV, Excel ou PDF, la même chose. Branche `lot/pdf-par-client` (poussée sur `claude/quatre-planches-atlas-6hi21h`). Les PDF lus passent par l'écran « Par client » et la règle des tableaux ; la lecture garde l'adresse, le téléphone et le lieu des travaux (migration 0156, expand). Suites du domaine vertes, écran regardé. **Sur `main` depuis le 3 novembre, fusionné par la batterie commune d'une autre session (« Cinq lots, une seule batterie »).** Le titre des PDF (la ligne « Objet ») est venu après : lot `lot/objet-et-detail`, migration 0161. `ARCHITECTURE.md` §538, `docs/pdf-par-client.md`.

## LE RELEVÉ DU 29 OCTOBRE, SUR `main` (31 octobre 2026)

Sur ses réponses du 29 octobre, poussé sur `main` le 31 (`ec0a53bc`) : l'attestation du comptable part en PDF joint, au patron et en copie au comptable ; Abonnement, « Attention au mot » sans encadré ; Crédits IA, sa carte et sa pastille, épuisé en rouge ; « Annuler » dans la feuille de la photo ; Voir le dossier, A (« 774 Ko, 60 lignes ») ; Vos clients soignée, avec le Filtre en son signe seul sur la ligne de la recherche. Batterie : 541/541 suites base, 202/203 navigateur ; le rouge (`test-poser-une-date-e2e`, fin de mois) l'est aussi sur `main` (`verifier-rouge-prealable.ts`). Retour : `docs/releve-29-octobre.md`.

## IMPORTER UN TABLEAU DE DEVIS ET FACTURES, SUR `main` (28 octobre 2026, livré le 29)

Même branche. Écran `src/app/clients/importer/ImporterTableau.tsx`, route `/api/pieces-importees/tableau`, rangement `rangerTableau`, règles `src/lib/import-tableau.ts` (`ARCHITECTURE.md` §533), migration `0154` (dernière migration). Suites de règles, de base et du parcours au navigateur vertes ; **niveau 3, batterie non jouée, pas sur `main`**. Reste : le `.xls` (SheetJS, réseau), les PDF au même écran par client (`TODO.md`).

---
## LA FICHE D'UN CLIENT : TITRE, MONTANT, PREMIÈRE TÂCHE ET LOUPE, SUR `main` (28 octobre 2026, livrée le 29)

Branche `claude/quatre-planches-atlas-6hi21h`, d'après `appli/soignee/client.html` (*« tu peux coder, ne lance pas de batterie »*). Écran : `src/app/clients/[id]/` ; lecture : `fiche-client.ts` ; règles : `lignesDeLaPiece`, `src/lib/recherche-piece.ts` (`ARCHITECTURE.md` §532). La loupe de Vos clients cherche aussi titres et montants (`ListeClients.tsx`, `listerFichesClients`). Suites de domaine et treize suites navigateur des écrans clients vertes ; **niveau 3, batterie non jouée, pas sur `main`**. Reste : l'import CSV et Excel (`TODO.md`).

---
## L'INTÉGRATION DU 28 OCTOBRE, SUR `main` (29 octobre 2026)

Salarié absent C (`lot/salarie-absent-c`), la lecture bancaire à profondeur
maximale (`claude/banque-lecture-dossier-complet`, migration 0153, expand
seule) et les points médians et tirets (`lot/points-et-tirets`), fusionnés
ensemble, plus trois corrections trouvées par la batterie : le rapprochement
d'une prestation enrichie (`ARCHITECTURE.md` §530), la forme de la piste
Salarié absent, le nom de la case de la grille des prix. Terminés y était
déjà depuis le 25 octobre. Payé par (bouts ronds) et le rond « Tout » de Vos
clients restent sur deux branches locales d'une autre session (`TODO.md`).
Le détail : `docs/integration-28-octobre.md`.

## L'ATTESTATION DU COMPTABLE ET LE RENVOI À CORRIGER, SUR `main` (28 octobre 2026)

Branche `claude/accountant-document-signature-2redc5`, d'après sa planche `appli/soignee/comptable-attestation.html` (*« tu peux coder, pas de batterie »*). Migration `drizzle/0151_attestations_du_comptable.sql` (expand : une table neuve, FORCE RLS, ni réécriture ni effacement). Règle : `src/lib/attestation-comptable.ts`. Serveur : `src/server/attestation-comptable.ts`, `src/server/pdf/attestation-comptable-pdf.ts`, `verification-comptable.ts`. Écrans : `src/app/comptable/[jeton]/` (`Attestation.tsx`, `Tampon.tsx`, la barre de `Verification.tsx`, la route `attestation/pdf`), Mes dossiers (la ligne de l'attestation, `VeilleDesNouvelles`), l'accueil (`CarteAttestation` dans `Notifications.tsx`), la route `termines/comptable/attestations/[id]/pdf`. Suites vertes ici : la règle (9), la base (8), le navigateur (7), et les deux suites voisines du comptable (14 et 7). **Sur `main` le 28 octobre**, batterie commune verte. `ARCHITECTURE.md` §523.

**Et le renvoi à corriger, codé le même jour sur la même branche** (sa planche `appli/soignee/comptable-retour.html`, *« tu peux coder ça, pas de batterie »*). Migration `drizzle/0152_retours_du_comptable.sql` (expand : une table neuve, FORCE RLS, seul `vu_le` bouge). Règle : `src/lib/retour-comptable.ts`. Serveur : `renvoyerParJeton`, `retoursAMontrer`, `marquerRetourVu` dans `verification-comptable.ts`. Écrans : `Renvoi.tsx` et la barre de `Verification.tsx` chez le comptable ; Mes dossiers (« Correction demandée », « Tout est corrigé » et son `mailto:`) ; l'accueil (`CarteRetour`). Suites vertes ici : la règle (6), la base (7), le navigateur (8), et les deux voisines (14 et 7). **Sur `main` le 28 octobre**, batterie commune verte. `ARCHITECTURE.md` §524.

---
## L'ASSISTANT JOINT LES DOCUMENTS QU'IL TROUVE, SUR `main` (28 octobre 2026)

Planche B retenue. Tous ses documents, à toucher sous la réponse : devis (et la ligne trouvée), factures, avoirs, rapports d'entretien, contrats, feuille et fiches d'un chantier, tickets, bilans, photos, pièces des fournisseurs, papiers des véhicules. `ARCHITECTURE.md` §525. Reste : la mémoire des pièces au rechargement (`TODO.md`).

## LA BARRE DE LA MAIN D'ŒUVRE, SUR `main` (28 octobre 2026)

Branche `lot/main-oeuvre-curseur`, d'après sa planche `appli/soignee/main-oeuvre-curseur.html` (palette Jardin, montant écrit à l'euro près). Écran : `src/components/atlas/RepartirLaMainOeuvre.tsx` (sorti de `src/app/chantiers/[id]/` le 4 novembre 2026, avec la feuille qui le monte). Règles : `src/lib/main-oeuvre-dictee.ts` (`repartirMainOeuvre` garde les montants qu'il a réglés, `glisserLeJoint`, `ecrireUnMontant`). Jetons : `pastelsMainOeuvre`. Suites : `test-repartir-main-oeuvre.ts`, `test-main-oeuvre-dictee-db.ts`, `test-main-oeuvre-barre-e2e.ts`. **Sur `main` le 28 octobre**, batterie commune verte. `ARCHITECTURE.md` §526, `docs/main-oeuvre-curseur.md`.

---
## SALARIÉ ABSENT, LA C, SUR `main` (27 octobre 2026, livrée le 29)

La feuille, la piste glissable, le geste d'un jour qui ne touche qu'à ce jour. Sur `main` par l'intégration du 28 octobre (`5d9c8d13`), après la batterie entière. `ARCHITECTURE.md` §528.

## ARROSAGE : SON CROQUIS DU 27 OCTOBRE (27 octobre 2026)

Coins tirés retirés des zones (`formes-du-dessin.ts`, `dessin-du-plan.ts`,
`DessinerLePlan.tsx`) ; consigne de lecture du croquis corrigée
(`lire-croquis.ts`) ; second croquis dans `verifier-croquis-arrosage.mts`.
**Reste** : le jouer sur son espace, et sa réponse sur le massif dans la
pelouse (`TODO.md`).

---
## POUR MON COMPTABLE SOIGNÉ, CODÉ (26 octobre 2026), PAS ENCORE SUR `main`

Branche `claude/pour-mon-comptable-soigne`, d'après ses trois planches du 25 octobre (`appli/soignee/termines-comptable.html` en boutons arrondis, `comptable-dossier.html`, `comptable-verification.html`). Migration `drizzle/0150_virement_recu_regle_au_dossier.sql` (expand : trois colonnes, contraintes élargies, cohérence stricte NOT VALID). Écrans : `src/app/termines/comptable/` (`DossierEnCours.tsx`, `CarteARegarder.tsx`, `a-regarder.ts`, `ArretDuDossier.tsx`, `Icone.tsx`, le relevé, Mes dossiers, la route `piece/[ligne]`), la feuille du ticket (`src/app/termines/tva/FeuilleAchat.tsx`), la page du comptable (`src/app/comptable/[jeton]/`), le PDF (`src/server/pdf/dossier-comptable-pdf.ts`). Règles : `src/lib/pour-mon-comptable.ts` (motifs par sens, écart, signe), `src/lib/facture-hors-atlas-lue.ts`. **Reste** : la batterie (niveau 3), puis `main` ; valider la contrainte sur sa base (`TODO.md`). `ARCHITECTURE.md` §515, `docs/pour-mon-comptable-soigne.md`.

---
## LES SEIZE RUBRIQUES DES RÉGLAGES, SOIGNÉES, CODÉES (26 octobre 2026), EN ATTENTE DE LEUR BATTERIE

Codé d'après `appli/soignee/reglages-*.html` (vue Proposé) sur `correction-reglages`, avec ses pièces communes (`src/components/atlas/reglages/`), l'en-tête `allure="soignee"` et la règle pure `enTeteDuDocument` que lisent l'écran et le PDF. Défauts corrigés au passage : la fin de chantier, « En bas, avec le SIRET », le zéro doublé du téléphone, le rappel rallumé à 7 jours, « Ce que votre devis dira ». Pas sur `main` tant que la batterie unique n'a pas tourné. `ARCHITECTURE.md` §518.

---
## TERMINÉS SOIGNÉ, CODÉ (25 octobre 2026)

Codé d'après `appli/soignee/termines.html` : `src/app/termines/page.tsx` (deux plages teintées), `ListeTermines.tsx` (boutons, Non payées, carré du jour), règle pure `carreDuJour` (`src/lib/termines-par-mois.ts`). Ma TVA et le comptable, les écrans, n'ont pas bougé. `ARCHITECTURE.md` §505.

## LES FACTURES DES FOURNISSEURS, CODÉ (23 octobre 2026), SUR `main` LE 24 OCTOBRE 2026 (batterie commune)

Codé : onglet Factures de la fiche (`FournisseursPartenaires.tsx`), dépôt photo, PDF, Excel ou CSV (`deposerDevisRecuAction`), remplacement d'un prix par une facture (`accepterLignesDuDevisAction`, `remplacerPrixAchat`), règle pure `rapprocherDuPrix` (`src/lib/devis-fournisseur-lu.ts`), migration `0139_factures_recues.sql`. Livré par la batterie commune du 24 octobre, avec la facture acquittée, la banque et le ticket : 496 suites base, 191 navigateur vertes. Elle a trouvé deux défauts, corrigés : la sauvegarde oubliait la banque reliée et les virements, et les cartes teintées de l'accueil perdaient en lisibilité en Nuit.

## SUPPRIMER PLUSIEURS CLIENTS (23 octobre 2026)

Codé : appui long sur une ligne de `ListeClients.tsx`, « Tout », barre rouge au-dessus des onglets, feuille partagée `src/components/atlas/FeuilleSuppressionClients.tsx` (aussi montée par `SupprimerCeClient`), aperçu `src/app/clients/actions.ts`. Contrôle : `test-fiche-client-e2e.ts`, deux cas.

## SE DÉCONNECTER RÉVOQUE LA SESSION (23 octobre 2026)

Codé, branche `claude/session-revocation-security-b8ulo7`. Migration `drizzle/0138_sessions_fermees.sql` (table neuve, expand seul). `deconnexionAction` ferme la session (`fermerLaSession`, `src/server/repositories/compte.ts`) avant d'effacer le cookie ; `getCurrentCtx` refuse une session fermée. Suites : `test-se-deconnecter-e2e` (cas 6), `test-compte-db`. Détail : `docs/session-revoquee.md`.

## LA FACTURE ACQUITTÉE APRÈS L'ENVOI, CODÉE (23 octobre 2026), SUR `main` LE 24 OCTOBRE 2026 (batterie commune)

L'interrupteur « Facture acquittée » s'offre sur la facture partie (moyen touché, solde noté par la porte de Terminés), et l'envoi devient « Envoyer la facture acquittée » : un second PDF archivé, même numéro, le tampon en plus, sur un lien à lui (migration 0141). L'original n'est jamais réécrit. `ARCHITECTURE.md` §490.

## MA BANQUE, L'ESSAI (22 octobre 2026)

## MA BANQUE, L'ESSAI (22 octobre 2026), ET LA SUITE (23 octobre 2026)

**La suite est codée, branche `lot/banque-suite`, pas encore sur `main`** : numéro lu, carte verte de l'accueil, question dans Ma TVA, accord prévenu, liaison en base (migration 0140). `ARCHITECTURE.md` §492.

Codé : `/reglages/banque` (patron seul, hors du sommaire), retour `/api/banque/retour`, client Enable Banking `src/server/banque/enable-banking.ts`, règle pure `src/lib/rapprochement-bancaire.ts`. Lecture seule. À jouer sur son espace avec sa clé : `docs/banque-essai.md`. Le reste de la planche `appli/banque-qui-previent.html` n'est pas codé.

## IMPORTER DEVIS ET FACTURES, CODÉ (22 octobre 2026), SUR `main` LE 23 OCTOBRE 2026 (batterie commune)

Branche `claude/importer-devis-factures`. Migration `drizzle/0136_pieces_importees.sql`
(deux tables neuves sous FORCE RLS). Écrans `/clients/importer` et la porte de
`/clients` ; routes `/api/pieces-importees/*` ; règles `import-pieces.ts`,
`lire-zip.ts` ; lecture `src/server/import/`. Batterie à jouer, à son signal.
`ARCHITECTURE.md` §482.

## TOUT TÉLÉCHARGER D'UN CLIENT (22 octobre 2026)

Un appui sous « Modifier ses coordonnées » rend un zip des devis, factures, fiches d'entretien (désormais en PDF) et avoirs du client, filtré par rôle. Planche retenue : A. Devis accepté gardé 10 ans (sa décision, lot séparé). Aucun des deux lots n'est sur `main` : la batterie entière n'a pas été jouée, à sa demande. `ARCHITECTURE.md` §483, `docs/telecharger-un-client.md`.

## LE FILTRE SUR LES LISTES DE CLIENTS, CODÉ (22 octobre 2026), SUR `main` LE 23 OCTOBRE 2026 (batterie commune)

Branche `lot/filtre-clients`, dossier `atlas-app-filtre`, **posée sur
`lot/facture-mairie-code`** : la liste « Services publics » n'existe que là.
Les deux lots partent sur `main` ensemble, après la batterie (pas lancée, à sa
demande). Règle pure : `src/lib/tri-clients.ts` ; bouton commun avec Terminés :
`src/components/atlas/BoutonFiltre.tsx`. Suite neuve : `test-tri-clients.ts`.
Détail : `docs/filtre-clients.md`.

## FACTURER UNE MAIRIE, CODÉ (22 octobre 2026), SUR `main` LE 23 OCTOBRE 2026 (batterie commune)

Branche `lot/facture-mairie-code`, dossier `atlas-app-chorus`, migration
`0137_client_public_et_chorus.sql` (expand seul). Niveau 3 : **la batterie n'a
pas été lancée, à sa demande** ; elle se lance avec son accord, puis le lot part
sur `main`. Les règles vivent dans `src/lib/civilite.ts` (client public,
catégorie, cases de la fiche, mots des trois listes) et
`src/lib/facture-publique.ts` (délai, échéance, phrase des retards, lignes du
PDF). Suites neuves : `test-client-public.ts`, `test-facture-mairie-db.ts`.
Le Filtre avec son calendrier sur les listes de clients est le lot suivant, pas
codé. Tout le détail : `docs/facture-mairie-chorus.md`.

## ARROSAGE : LES PRIX DES FOURNISSEURS ET L'IMPORT D'UN DEVIS, CODÉS (19 octobre 2026), PAS ENCORE SUR `main`

Branche `claude/arrosage-prix-et-devis`, **partie du lot fournisseurs**
(`claude/reglages-fournisseurs-partenaires`) dont elle lit les prix d'achat, et
non de la branche `lot/catalogue-aquaplus-corrections` de son PC, absente de
GitHub. Écrans : la liste de `main` reçoit les prix (`sesPrix`), `DepuisUnDevis.tsx`,
`EnregistrerLaDemande.tsx` ; règles : `prix-du-plan.ts`, `devis-du-plan.ts`.
Touché chez l'autre session, au plus court : un montage dans
`ArrosageClient.tsx` et `LePlanDuJardin.tsx`, `Dessin` exporté avec ses poses
grisées (`NourriceEclatee.tsx`), `FeuilleFournisseur` qui enregistre la
demande, `sommeDesGroupes` et `referenceFournisseur` sortis de
`messageAuFournisseur` (`postes.ts`), 99 photos dans `photos.ts`.
Document de retour : `docs/arrosage-prix-et-devis.md`.
Le 20 octobre : sa planche des prix par fournisseur codée (une pastille par
fournisseur, le mail ouvert avec son adresse, son message gardé).

## FOURNISSEURS ET PARTENAIRES, CODÉ (19 octobre 2026), PAS ENCORE SUR `main`

Branche `claude/reglages-fournisseurs-partenaires`, partie d'`origin/main`
(70ef3861). Migration `drizzle/0132_fournisseurs_partenaires.sql` (cinq tables
neuves sous FORCE RLS, rien d'existant touché). Écran `/reglages/fournisseurs`,
dépôt `fournisseurs-partenaires.ts`, règles `prix-achat.ts` et
`devis-fournisseur-lu.ts`, lecture IA `lire-devis-fournisseur.ts`, devis dicté
complété (`proposition-prix.ts`, `completerParSesAchats`) et outil de
l'assistant (`rechercher-tarifs-compatibles.ts`). Suites :
`test-fournisseurs-partenaires-rls`, `test-prix-achat`,
`test-devis-fournisseur-lu`, `test-devis-prix-achat-db`. **Niveau 3** (plancher
`drizzle/`, gravité argent) : batterie entière avant `main`, à lancer par lui.
Document de retour : `docs/fournisseurs-et-partenaires.md`.
Le 20 octobre : migration `0133` (l'adresse mail, le début et la fin du message
de chaque fournisseur), champ « Adresse mail » sur sa fiche.

## LE CHANTIER NEUF EN TÊTE DU FIL DE L'ACCUEIL (20 octobre 2026), SUR `main` LE 21 OCTOBRE 2026

Contrats d'entretien et chantiers forment un seul fil, rangé par la date
affichée : le chantier du jour n'est plus repoussé sous les contrats.

## UNE ACTION INCONNUE RECHARGE LA PAGE (17 octobre 2026)

L'écran d'erreur reconnaît une action que le serveur ne connaît plus et
recharge seul, comme pour un morceau de code disparu (`estPageVieillie`).
`scripts/test-client-page-vieillie-e2e.ts` (2).

## LA FEUILLE D'ENVOI SUR UNE PAGE VIEILLIE (17 octobre 2026)

Un jour touché, l'envoi et la préparation disent « Rien n'est parti. Rechargez
la page. » quand l'action est inconnue du serveur (bascule de version sous une
page ouverte). `scripts/test-envoi-page-vieillie-e2e.ts` (3). Détail :
`CHANGELOG.md` du 17 octobre.

## LE DEVIS SANS GLISSEMENT, SA CROIX PLUS LOIN DU TEXTE (16 octobre 2026), PAS ENCORE SUR `main`

Branche `claude/devis-croix-plus-a-droite`. La ligne du devis ne glisse plus
(`LigneRetirable` retiré de `DevisCompletClient.tsx`, la chute `.atlas-ligne`
gardée), la croix est en « D » (planche n° 136) : 18 px du texte au lieu de 8.
La fiche `devis-ligne-retirer` dit désormais « appuyez sur la croix ». Niveau 3
(gravité argent) : batterie entière, puis `main` avec son accord.

## SUR `main` LE 16 OCTOBRE 2026 : LE PLANNING DÉCOUPÉ EN DOUZE FICHIERS (15 octobre 2026)

`src/app/planning/PlanningClient.tsx` (6 095 lignes, 39 composants) est
découpé en douze fichiers du même dossier, **à l'identique** : aucune ligne de
comportement n'a bougé, seul `export` s'ajoute. Le plan des fichiers et la
règle du sens unique sont dans `ARCHITECTURE.md` §463. Le document de retour
est `docs/decoupage-du-planning.md`.

**Pour la suite** : un défaut de la fiche d'un jour se cherche dans
`CarteDuJour.tsx`, du tiroir dans `TiroirDuBas.tsx`, d'« Ajouter » dans
`AjoutAuJour.tsx` et ses deux voisins. `PlanningClient.tsx` ne garde que
l'écran et son état. Les types (`ChantierPlanning`…) se lisent dans
`types-du-planning.ts`, jamais depuis `PlanningClient`.

## SUR `main` LE 15 OCTOBRE 2026 : LES VÉHICULES DE L'ENTREPRISE

Réglages > Véhicules : papiers déposés en photo ou PDF et lus par l'IA, cases
corrigibles à la main, rappels des contrôles sur l'accueil du patron, « En cas
d'accident » pour les autres rôles. Migration 0131. Branche `lot/vehicules-code`.
Sur `main` par la batterie commune du 14 octobre (`0f0d3cd3`). `ARCHITECTURE.md` §461, `TODO.md`.

## SUR `main` LE 15 OCTOBRE 2026 : LA FICHE DE SÉCURITÉ COMPLÈTE, ET LA VRAIE CARTE GPS

Tout ce que montrent ses captures de Kleyk, codé d'après sa planche
`appli/fiche-de-securite-mieux.html` : équipe, compétences, entreprises,
arbres dangereux, croquis en plein écran, lectures signées, « Enregistrer ».
Le minimum légal bloque la signature, la lecture de chacun bloque
l'enregistrement. La carte IGN du point GPS, à l'écran et dans le PDF. Et
« Relever ici », mort depuis le premier jour (`geolocation=()`), remarche.
Livré par une batterie commune (banc d'essai, véhicules, fiche) : base 455/464, navigateur 180/184 puis les quatre rouges rejoués verts ou déjà rouges sur `main`. Document : `docs/lot-fiche-de-securite-complete.md`.

## SUR `main` LE 14 OCTOBRE 2026 : LA MAIN D'ŒUVRE QUI S'ADDITIONNE (13 octobre 2026)

« + Main d'œuvre » dans chaque TVA pose une ligne qui compte au total et à la
TVA de son taux ; « dont main d'œuvre HT » en est la somme. Migration 0130.
Batterie commune avec le lot TVA, sur `main` le 14 octobre. `ARCHITECTURE.md` §459.

## SUR `main` LE 14 OCTOBRE 2026 : LA TVA QUI NE SE RÉCUPÈRE PAS (13 octobre 2026)

Branche `claude/tva-non-recuperable`, migration 0129. Chaque achat porte sa nature ; la part
déductible se calcule au dépôt par `recuperation` et se pose dans
`tva_deductible`, qui garde son sens (`ARCHITECTURE.md` §460). Règle pure
rouge puis verte (`test-achat-tva`), dépôt 16/16 sous RLS sur une base dédiée,
migration éprouvée sur une table habitée, suite navigateur neuve
`test-tva-non-recuperable-e2e` 6/6, suites TVA touchées vertes, écrans
regardés. **Batterie non jouée, à sa demande du 13 octobre** : niveau 3
(migration, argent), le garde-fou refuse la fusion sans elle.

## SUR `main` LE 13 OCTOBRE 2026 : LA CAMPAGNE QA, SES FAILLES FERMÉES

Les rapports de l'établi QA de son PC (`qa/campagne`) ont donné cinq lots,
tous sur `main` (`08a1d0bb`, `49564a24`, `5d7bbf58`, `77f39912`) :

- **Next.js 16.3.8, sharp 0.35.5** : trois failles critiques fermées ;
- **la fiche de sécurité** : signée, elle est figée ; transmise, le salarié ne
  la rouvre plus ; six failles fermées (photo d'autrui retirable, photo effacée
  par la pellicule, forme et tailles non vérifiées, signature sur signature) ;
- **la durée et l'équipe** : la facturation les change tant que le chantier
  n'est pas au planning (sa réponse « A ») ;
- **les retours d'intervention** : forme et tailles bornées, photos de la fiche
  écartées ;
- **Redis en panne** : la connexion ne patiente plus ; « Fermer » des tarifs
  ne passe plus sous la barre ; la batterie ne laisse plus la base à terre.

Dernière batterie : **462/462** suites base, **183/183** navigateur, connexion
derrière un proxy. Le détail : `docs/qa-correctifs-verdict.md`.

---
## CODÉ, PAS ENCORE SUR `main` : LA MENTION DU RÉPERTOIRE DES MÉTIERS (9 octobre 2026)

Branche `claude/domain-name-availability-check-9rqv57`, migration 0128. Son
choix B (`appli/numero-rm.html`) : un champ facultatif « Répertoire des
métiers » sous le SIRET dans Mon entreprise, imprimé tel qu'écrit après le
SIRET (« SIRET …, RM 33 ») sur le devis, la facture et l'avoir ; rien s'il est
vide (`ARCHITECTURE.md` §458). Suite base `test-numero-rm-sur-les-pieces-db`
rouge puis verte ; écran et devis regardés. **Batterie non jouée, à sa
demande du 9 octobre** : sans elle (niveau 3, migration), le garde-fou refuse
la fusion sur `main`. Le lot reste sur sa branche.

---
## UN JOUR OUVERT RETIRE LA LISTE DU BAS : SUR `main` LE 8 OCTOBRE 2026

Sa réponse « la B » (`appli/planning-sans-doublon.html`) : toucher un jour ne
fait plus sauter la liste du bas sur ce jour, elle se retire tant que le jour
est ouvert. Trois contrôles qui l'amenaient en touchant un jour passent par les
sept jours ou par la carte du jour. Batterie au vert : 459/459 suites base,
183/183 navigateur, connexion derrière un proxy.

## LES DEVIS EXPIRÉS : 8 octobre 2026, SUR `main` LE 8

Sur `main` le 8 octobre (batterie commune, ci-dessous). Un devis dont le lien a expiré n'est plus « à planifier » : il se range
dans « Devis expirés » et revient par la porte « Devis expiré » de « Ajouter »
(relire, renvoyer, poser sans renvoyer). `ARCHITECTURE.md` §456.

## SUR `main` : LA BATTERIE COMMUNE DU 7 OCTOBRE 2026, SIX LOTS

Décennale en rappel, n° TVA « FR » d'office et téléphone juste, Supprimer du
planning et « Le client s'est trompé », travaux sans devis, double
vérification, mots de passe courants. Migrations 0123 à 0126. Batterie au
vert : 458/458 suites base, 182/182 navigateur, connexion derrière un proxy
(`docs/lot-decennale-rappel.md`). Les blocs « pas encore sur `main` » de ces
lots, plus bas, sont dépassés.

---
## SUR `main` : LA DÉCENNALE ET LE MÉDIATEUR RAPPELLENT (7 octobre 2026)

Ils ne bloquent plus ni le devis ni la facture : la feuille d'envoi du devis
les rappelle (`rappelsDuDevis`, `ARCHITECTURE.md` §451). Ne pas les remettre
dans `manquesDuDevis` : c'est sa règle. Migration 0124 : l'attestation déposée
est lue par l'IA (`attestation-lue.ts`, `lire-attestation.ts`), et ce qu'elle
trouve se rappelle. Lecture réelle non éprouvée ici (aucune clé).

## CODÉ : LE TÉLÉPHONE ET LE N° TVA DOIVENT ÊTRE JUSTES (7 octobre 2026)

Branche `claude/telephone-tva-justes`. `telephoneLu` (`src/lib/numero-telephone.ts`)
et `numeroTvaLu` resserré pour la France (`src/lib/autoliquidation.ts`). La fiche
client grise ses sorties tant qu'un numéro est faux. Pas encore sur `main`.

Réuni dans `claude/tva-fr-d-office` : la case n° TVA porte « FR » d'office
(création, fiche, facture), « FR » seul vaut une case vide, et la clé se
recalcule sur le SIREN pour une alerte qui ne bloque rien
(`avisSurLeNumeroTva`, `AvisNumeroTva.tsx`). Batterie non jouée : à lancer
sur son accord, une seule pour les deux lots.

## EN ATTENTE DE `main` : SUPPRIMER DU PLANNING (7 octobre 2026)

Branche `claude/supprimer-du-planning`. Son choix B : « Supprimer » sur la
fiche du jour, une question, puis six secondes pour annuler ; la même question
dans « Sans date ». Corrige aussi « Annuler » qui disparaissait avec le dernier
client sans date (`ARCHITECTURE.md` §452). Et « Le client s'est trompé » sur la
page Devis, son choix 3, avec la barre des six secondes (§453, migration
0123). Niveau 3 (migration) : la batterie n'est pas jouée, il l'a demandé.

## SUR LA BRANCHE : LES TRAVAUX D'UN CLIENT POSÉ SANS DEVIS (7 octobre 2026)

Branche `claude/travaux-sans-devis`, migration 0126. Sa réponse « oui, et 1 » à
`appli/travaux-sans-devis.html` : « Ajouter un travail » sur la fiche
d'intervention tant qu'aucun devis n'est parti ; le devis envoyé remplace la
liste (`ARCHITECTURE.md` §454). Suites jouées : la suite base neuve, la suite
navigateur neuve, `test-travaux-a-faire-e2e` et les suites voisines, au vert.
**Batterie non jouée, à sa demande** : niveau 3 (migration), donc pas de `main`
avant elle.

## SUR SA BRANCHE : LA DOUBLE VÉRIFICATION (7 octobre 2026)

Branche `claude/double-verification`, migration 0125. Appli d'authentification
après le mot de passe, Google ou Apple ; dix codes de secours ; appareil retenu
trente jours ; Face ID sans code. Obligatoire pour le patron et la facturation
en production réelle (`ARCHITECTURE.md` §455). Suites pures, base et navigateur
de ce lot jouées seules ; **batterie non jouée, à sa demande**.
## SUR `main` LE 8 OCTOBRE : LA FACTURE SUIT LE DEVIS (7 octobre 2026)

Branche `claude/acompte-retire-des-notes`, migration 0127. L'acompte retiré
du devis ne se réclame plus, ni sur le devis ni sur la facture ; puis les neuf
écarts du check-up (`docs/check-up-devis-facture.md`, `ARCHITECTURE.md` §457).
Sur `main` le 8 octobre, avec les devis expirés et la phrase de
sous-traitance : batterie commune au vert, 459/459 suites base, 183/183
navigateur, connexion derrière un proxy. Migration renumérotée 0127.

---
## SUR `main` : POSER UN CLIENT À SA PLACE (7 octobre 2026)

Branche `claude/add-quote-client-to-schedule-ve9xn7`, migration 0122. Son
choix B : « Client en attente » propose le client dont le devis attend sa
réponse ; « Signe sur son lien » ou « Signé sur papier ». Poser ne vaut jamais
accord (`ARCHITECTURE.md` §450). Batterie complète jouée le 7 octobre : au
vert, 453/453 suites base, 178/178 suites navigateur, connexion derrière un
proxy réussie. Fusion sur `main` demandée et accordée le même jour.

---
## SUR `main` : LA FENTE SE CHIFFRE AU FÛT (6 octobre 2026)

La fente demande « Quelle hauteur de fût ? » et sa grille se lit en hauteur de
fût ; la hauteur de l'arbre ne décide plus d'aucun prix (`ARCHITECTURE.md`
§449). Aucune migration. Batterie jouée le 6 octobre : 175/177, les deux
rouges venaient du lot (un libellé, le compte des questions) et ont été
rejoués verts.

---
## SUR `main` DEPUIS LE 6 OCTOBRE : LA FACTURE ET LE DEVIS EN RÈGLE (3 octobre 2026)

Branche `claude/tva-invoices-business-municipalities-lk2sjy`, migrations 0117,
0118 et 0119 (le 4 octobre : Mr, Mme ou Entreprise sur la fiche, « Vos
entreprises » derrière une porte, le devis en sous-traitance décoché d'office). Numéro de TVA sur la facture, vérification des mentions avant
l'envoi et l'émission, début des travaux et formulaire de rétractation sur le
devis, refus d'une date dans les 14 jours sans demande expresse, « EI » collé
au nom, sous-traitance sans TVA, date des travaux. **Batterie non jouée (sa
consigne : une seule pour l'ensemble, avec son accord).** Détail :
`docs/lot-mentions-facture-devis.md`, `ARCHITECTURE.md` §442 et §443.

## SUR `main` DEPUIS LE 6 OCTOBRE : L'APPLICATION SUR ORDINATEUR (3 octobre 2026)

Au-delà de 1024 px, la barre passe à gauche et le contenu s'ouvre sur 672 px
(1024 px jusqu'au 8 novembre 2026, §570) ;
les écrans sont les mêmes que sur le téléphone, seul le cadre change
(`ARCHITECTURE.md` §447). Branche `claude/app-sur-ordinateur`. Types, lint, les
suites de garde et sept suites navigateur de la barre au vert ; **la batterie
entière reste à jouer** (niveau 3), puis `main`.

## CODÉ : L'UNITÉ D'UNE LIGNE NE PORTE QUE LA RANGÉE (29 septembre 2026)

« arbre », « arbuste », « plante » ne s'écrivent plus dans la case Unité d'un
devis ou d'une facture : la ligne reçoit « u ». `uniteAdmise`, au dépôt ;
migration 0112 pour ce qui était déjà en base. Branche
`claude/unite-ligne-rangee-seule`, batterie non jouée (sa consigne).

· dernière migration `drizzle/0113_couleurs_du_planning.sql` (sur sa branche)

---
## SUR SA BRANCHE : LES COULEURS DU PLANNING (29 septembre 2026)

Rien, incomplet, complet, au-delà se choisissent sous la légende du planning,
pour toute l'entreprise, comme l'allure des devis. Migration 0113. Branche
`claude/couleurs-du-planning` ; la batterie n'est pas jouée, à sa demande.

· dernière migration `drizzle/0114_retire_de_la_liste.sql` (branche `claude/contrat-quitte-dans-chantiers`)

---
## SUR `main` LE 30 SEPTEMBRE 2026 : LE CONTRAT QUITTÉ DANS « VOS CHANTIERS » (29 septembre 2026)

L'écran du contrat d'entretien s'enregistre à chaque geste ; l'accueil liste
les contrats tant que le client ne les a pas acceptés (brouillon, envoyé sans
réponse, refusé), comme les devis. Glisser un devis ou un contrat envoyé le
retire de la liste sans rien effacer : le lien du client s'ouvre, sa réponse
ramène la ligne (migration 0114, §437). Branche
`claude/contrat-quitte-dans-chantiers`, `ARCHITECTURE.md` §436 et §437. Niveau 3,
batterie interdite ce jour-là : pas sur `main`.

## SUR SA BRANCHE : LE MESSAGE DU DEVIS (29 septembre 2026)

Le SMS suit la case « autre date », dit la durée du lien (45 jours, la date,
puis appeler), et le premier envoi porte SON message. Branche
`claude/message-du-premier-envoi`, migration 0115, `ARCHITECTURE.md` §438.
Niveau 3, batterie interdite ce jour-là : pas sur `main`.

## SUR SA BRANCHE : L'ASSISTANT SUR LA SÉCURITÉ ET LES ASTUCES (29 septembre 2026)

Neuf fiches neuves (sécurité, mot de passe, oubli, double authentification,
carte, lien client, RGPD, usage des données, astuces) ; la liste des 400
questions tenues, engendrée : `docs/assistant-questions-reponses.md`.
Puis « comment fonctionne le planning » : la visite d'un écran entier, et le
sens de « au-delà » (§440).
Branche `claude/assistant-all-questions-ahg55r`, `ARCHITECTURE.md` §439 et §440.
Niveau 3 (fiches de devis et de facture touchées) : batterie à jouer avant `main`.

## SUR `main` : L'ASSISTANT RÉPOND SUR SES DONNÉES (28 septembre 2026)

Quatre fiches « comment Atlas se comporte » (conservation, après l'arrêt, qui
voit, IA) ; plus de « support » inventé, l'adresse `CONTACT_ATLAS` à la place.
Puis, joué en artisan : la date du jour dans la consigne, le bilan d'une
période (`LireFactures`), quinze fiches neuves, trois tournures mieux lues.
Branche `claude/assistant-all-questions-ahg55r`, `ARCHITECTURE.md` §433 et §434.

## SUR `main` : L'ORGANIGRAMME (27 et 28 septembre 2026)

Réglages, Organigramme, ouvert à tous, modifiable par le patron
(chef d'équipe, ses gars, ajouter). Migration 0110. Manquent : retirer une
personne du milieu (§431). Sur `main` le 28 septembre.

## SUR `main` : CHACUN SES RAPPELS (27 et 28 septembre 2026)

Branche `claude/rappels-commercial-facturation-5ehltt`. Le patron reçoit tout,
le commercial les rappels de devis, la facturation ceux des factures, le
salarié aucun (`recoitLesRappels`). Sur `main` le 28 septembre, avec cinq autres lots, après UNE batterie
commune au vert (à sa demande).

## SUR `main` : SES DATES GARDÉES AVEC LA CORRECTION (27 et 28 septembre 2026)

Le client qui demande une correction garde ses dates : elles se lisent sous
son message sur l'écran du devis envoyé, et « Choisir la date » les pose au
renvoi. Migration 0109, `ARCHITECTURE.md` §429. Sur `main` le 28 septembre,
batterie commune des six lots au vert.

## SUR SA BRANCHE : LA PHOTO DE CHAQUE PERSONNE (27 septembre 2026)

Chacun pose sa photo dans Mon compte ; le patron relie chaque compte à son nom
dans « Qui a accès » et garde la main dans Équipe. La tête suit le nom au
planning et dans les absences. Migration 0111, route `/api/tetes`, §430.
Branche `claude/employee-profile-photo-g1mkbk`, **sur `main` le 28 septembre**,
batterie commune des six lots au vert (migration renumérotée 0111).

## SUR `main` : LES DATES DU MOIS D'UN CONTRAT (27 septembre 2026)

La dernière date d'un mois posée au planning ouvre « À envoyer » : un lien par
client et par mois, « autre date » permise ou non. Le client valide ou choisit
un jour libre du mois ; le planning suit. Migration 0108, `ARCHITECTURE.md`
§427. Pas encore : le trait « proposé », le rappel du 20. Batterie au vert le 27.

## SUR `main` : LE CONTRAT D'ENTRETIEN, LOTS 1 ET 2 (26 et 27 septembre 2026)

Fiche client : « Contrat d'entretien » à côté de « Nouveau devis ». Écran du
contrat, PDF, envoi par lien, acceptation par le client, passages dans « Sans
date » le 20 du mois d'avant (lot 1). Chaque passage se facture au prix du
contrat depuis Terminés, qui annonce son montant, et part avec le compte rendu
quand le contrat le demande (lot 2). Migration 0107. **Pas encore** : la
facturation A (mensualités). Batterie au vert le 27 septembre.
`ARCHITECTURE.md` §425 et §426, `TODO.md`.

## CODÉ, PAS SUR `main` : MON AGENDA EN SIMPLE (26 septembre 2026)

Une ligne par agenda et un volet « Gérer » ; sur le Planning, la phrase de
l'agenda se masque pour toujours (migration 0102). Sur la branche
`claude/simplifier-mon-agenda-2lexkg`, en attente de la batterie qu'il
déclenchera. `ARCHITECTURE.md` §418.

## CODÉ, PAS SUR `main` : L'ASSISTANT DÉBRIDÉ, ET QUI SE FERME D'UN GESTE (26 septembre 2026)

Les champs de ses outils déclarés, plusieurs recherches par tour, réponses non
coupées, lecture des factures, de l'équipe, des rappels et des diagnostics.
Le panneau se ferme en touchant le gris. Branche `claude/is-this-normal-6jbxjy`,
batterie à lui demander (`TODO.md`).

## CODÉ, PAS SUR `main` : VOIR UN EXEMPLE DE FACTURE (26 septembre 2026)

Bouton « Voir un exemple » sous « Devis & factures » et en bas de « Mon
entreprise » : la vraie facture, EXEMPLE en filigrane, trois lignes à 20, 10 et
5,5 %, aucun numéro pris (`ARCHITECTURE.md` §421). Avec le « ; » de la
périodicité de TVA. Attend la batterie, sur son accord. L'exemple du devis
n'est pas fait.

## CODÉ, PAS SUR `main` : LA HAUSSE D'UN DEVIS REPRIS (26 septembre 2026)

« Dernier devis » reprend à ses anciens prix, pose la question du tarif du jour,
et offre « Augmenter les prix ». Migration `drizzle/0106_hausse_du_devis_repris.sql`.
Branche `claude/client-disappearance-no-date-f26td1`. **Niveau 3 (migration,
argent) : la batterie n'a PAS été jouée, à sa demande** ; ce qui l'a été est
dans `HANDOVER.md`. `ARCHITECTURE.md` §423.

## FAIT : MA TVA À LA CALCULETTE, SUR `main` (25 septembre 2026)

Le mot « TVA collectée » ou « TVA déductible » ouvre une page à colonnes :
montant, taux, TVA, chacune avec son total, puis le récapitulatif par taux. Le
chiffre copie toujours. Une facture à deux taux se lit en deux lignes. Branche
`claude/tva-collecter-verification-qlli2x`, batterie de niveau 3 à jouer avant
`main` (`TODO.md`). `ARCHITECTURE.md` §416.

## LE RETOUR ENVOYÉ SE MODIFIE (25 septembre 2026, sur `main`)

Un appui sur « 1 retour envoyé » rouvre le dernier retour ; le renvoyer le
réécrit, sans en créer un second. Le jour même seulement : le lendemain, on
envoie le retour du jour. `ARCHITECTURE.md` §414.

**Corrigé le 26 septembre 2026, sur `main`** : le retour envoyé aujourd'hui
se rouvre depuis N'IMPORTE QUELLE journée du planning (il ne se rouvrait que
depuis celle d'aujourd'hui).

## CODÉ, PAS SUR `main` : GLISSER VERS LA DROITE POUR REVENIR (25 septembre 2026)

De n'importe où sur un écran qui a une flèche, le geste l'appuie. Batterie
entière à jouer avant `main`. `ARCHITECTURE.md` §415.

## FAIT : MOT DE PASSE OUBLIÉ (24 septembre 2026)

*« Il faut mettre cette fonction ! »* Lien sous le mot de passe, code par
e-mail, nouveau mot de passe, et l'on entre ; les autres appareils sont
déconnectés. Migration 0100. Livré sur `main` avec le lot de l'assistant,
après une batterie commune aux deux. `ARCHITECTURE.md` §412.

## FAIT : L'ASSISTANT CONNAÎT TOUTES LES FONCTIONS DE L'APPLI (24 septembre 2026)

324 fiches, une zone par fichier, chacune prouvée contre le code ; 36 fiches
fausses ou floues récrites ; recherche refaite pour trois cents fiches (`ARCHITECTURE.md`
§411). Reste à l'essayer avec un vrai modèle, sur son espace, et la batterie
avant `main`.

---

## CODÉ, PAS SUR `main` : OUVRIR LA FACTURE DEPUIS MA TVA (24 septembre 2026)

Un appui sur la zone du client, en attente comme au relevé, ouvre le PDF dans
la visionneuse ; la flèche ramène à la même hauteur. La visionneuse s'ouvre
aussi au rôle Facturation. Branche `claude/invoice-pdf-display-0pugox`, batterie
de niveau 3 à jouer avant `main` (`TODO.md`).

## FAIT : LA FLÈCHE RETOUR DE LA FICHE CLIENT GARDE LA SAISIE (22 septembre 2026)

*« Je remplis la fiche client, je fais retour, mais elle n'apparaît plus dans
mes clients en cours !! »* La flèche jetait ce qu'il avait tapé : dans la
feuille de l'accueil, aucun chantier ; depuis un devis, un chantier sans client.
Elle enregistre désormais ce qui a changé depuis l'ouverture, puis sort.
`ARCHITECTURE.md` §407.

## FAIT : LA FACTURE PORTE LE JOUR OÙ ELLE PART (22 septembre 2026)

Son constat : « Facturé le 21 septembre » un 22, sur une facture qu'il venait
d'envoyer. `date_emission` était posée à la CRÉATION du brouillon, et l'envoi ne
la rouvrait pas — le PDF du client portait cette date, l'échéance courait depuis
elle, et la TVA d'un brouillon de fin de trimestre serait tombée du mauvais
côté. La date et l'échéance se posent désormais à l'émission, AVANT la
composition du PDF ; l'échéance se décale du même nombre de jours, pour ne pas
écraser celle qu'il aurait choisie à la main. Les factures déjà émises ne
bougent pas. `ARCHITECTURE.md` §403.

## FAIT : LA FACTURE S'OUVRE AVEC SA PREMIÈRE LIGNE (22 septembre 2026)

*« Quand je crée une facture il devrait déjà avoir une ligne d'ouverte ! Je ne
dois pas avoir besoin d'ajouter une ligne au début ! »* La feuille où il remplit
une facture SANS devis s'ouvre désormais avec sa case, comme le devis depuis le
20 septembre — même règle, même fichier (`ligneOuverteAPoserSurLaFacture`). Une
facture née d'un devis n'en ouvre pas : on n'y saisit que des travaux
supplémentaires. Rien n'est écrit en base avant son premier mot : sur une
facture, une ligne vide part chez le client. `ARCHITECTURE.md` §394.

## FAIT : DES PHRASES, PLUS DE TIRET AU MILIEU (22 septembre 2026)

Sa règle du 22 septembre, portée partout : 240 tirets et points médians retirés
des écrans, du papier du client, des messages et des maquettes publiées, et
remplacés par de la ponctuation qui fait une phrase. Le devis imprime « Bon pour
accord, signature du client ». `scripts/test-aucun-tiret.ts` le tient désormais
dans `npm test`, et `scripts/garde-tirets.mjs` le refuse dès l'écriture, dans
chaque session. Restent, avec leur raison : les canevas juridiques (une version
publiée ne se modifie jamais) et la mémoire du dépôt, qui cite ses messages mot
pour mot. `ARCHITECTURE.md` §410.

## FAIT : LA FICHE DE SÉCURITÉ, SUR LA FICHE DU JOUR (22 septembre 2026)

La fiche d'intervention du décret 2021-1833, nommée « Fiche de sécurité » :
bandeau sur la fiche du jour (tous les chantiers), six écrans aux mots de la
feuille MSA, signature au doigt, PDF, transmission par la feuille de partage,
liste dans Paysage par mois ou par jour, et par nom de client tous mois confondus. Migration 0099. Le formulaire vit sous
`/planning/fiche-de-securite/[chantierId]` (ouvert aux salariés : la loi veut
qu'elle leur soit présentée), la liste sous `/paysage/fiches-securite`.
`docs/lot-fiche-de-securite.md`.

## FAIT : « FACTURE ACQUITTÉE » SOUS LE NET, ET SUR LES DEUX ÉCRANS (22 septembre 2026)

*« Depuis terminé, à facturer […] il doit y avoir sous net à payer un bouton on
off facture acquitté. J'ai essayé de cliquer dessus depuis la facture mais
impossible. »* La veille, l'interrupteur était parti avec les deux « + » sur la
feuille où il remplit ; or les « + » composent le document et lui constate.
Il revient sur la page que « À facturer » ouvre, passe **sous le net à payer**
aux deux endroits, et ne s'offre que sur un brouillon — une facture émise ne se
solde plus d'un doigt. `ARCHITECTURE.md` §404.

Et la panne qui allait avec : *« je peux pas mettre de règlement reçu non
plus »*. Sur une facture faite **sans devis**, le garde des règlements lisait
la colonne `total_ttc` — restée à zéro, puisque les totaux d'un brouillon se
recalculent depuis les lignes. Aucun acompte n'y passait, et l'interrupteur ne
posait aucun solde. Il calcule désormais le total comme l'écran et le PDF.
`ARCHITECTURE.md` §405.

**Ses trois remarques du 22 septembre, corrigées** : la saisie s'enregistre au
fil de l'eau (un lien qui sort de l'application ne coûte plus l'étape en
cours) ; le relevé GPS nomme sa cause, réessaie sans la haute précision, dit
qu'il travaille, et laisse écrire les coordonnées à la main ; le cadre des
champs est sorti de l'`<input>` pour que Safari cesse de le jeter sur les deux
heures. **Ce dernier point n'est pas reproductible ici** — il se regarde sur
son iPhone.

## FAIT : LA FACTURE SE REMPLIT OÙ ON LA REMPLIT (21 septembre 2026)

*« À corriger : le + main d'œuvre et + règlement reçu. Le bouton facture
acquittée doit apparaître lorsque je remplis la facture, comme sur le devis ! »*
Les trois gestes passent sur `travaux-supplementaires` — la feuille où il
remplit —, et la page de la facture ne fait plus que les lire. Le nom d'un
règlement s'écrit (migration 0098) au lieu d'être déduit du rang ;
l'acquittement porte « Acquittée le … » en or, le mot du PDF, aux deux
endroits ; « Remplir la facture » est collé sous le pouce. Planche
`appli/facture-remplir-acquittee.html`, codée sur son « code exactement cette
planche ». `ARCHITECTURE.md` §398.

## FAIT : LA NUIT DU 21 SEPTEMBRE 2026 — QUATRE LOTS SUR `main` DEPUIS SON PC

| Lot | Ce qu'il apporte |
|---|---|
| suites d'outillage sur Windows | `npm test` y rend « 8 non mesurable(s) ici », plus aucun rouge d'outillage ; chemins façon git dans l'empreinte, `exigerUnSystemePosix`, une suite base qui suivait mal l'atelier (`ARCHITECTURE.md` §396) |
| le garde-fou du dossier visé | une poussée depuis un autre dossier est jugée par le garde-fou de CE dossier (§397) |
| la comparaison des rouges lit les deux flux | un rouge n'y passe plus pour vert (§392) |
| photos en lot, trois plafonds | plusieurs photos d'un coup sur le retour du jour ; 15 / 10 / 30 (§393) |
| document à faire, point 16 | le nom de domaine qui bloque le devis par e-mail cliquable |

**Ce qui reste ouvert :** `test-travaux-a-faire-e2e` rougit selon l'ordre des suites (`TODO.md`) ; l'envoi du devis par Atlas attend son adresse pro.

· dernière migration `drizzle/0097_jours_retenus_par_le_client.sql`

---

## FAIT : UN CHANTIER TERMINÉ NE PERD PLUS SA DATE (21 septembre 2026)

*« Pourquoi Julien n'a pas de date ? »*, devant deux rangées « À FACTURER » sans
deuxième ligne. Sans `date_planifiee`, le chantier n'appartenait à **aucun
mois** : l'œil le montrait tant qu'il attendait sa facture, puis il quittait
l'écran le jour où elle partait, tout en comptant dans « N facturés ». Sa
décision : *« il faut même mettre la date du jour à laquelle on a créé la
facture »*. La date se lit désormais `date_planifiee ?? date d'émission de la
facture`, par une seule fonction (rangement, tri, affichage).
`ARCHITECTURE.md` §400. Et « retirer du planning » est **refusé** dès qu'une
facture est préparée : il effaçait la date du jour où le chantier a été fait,
sans un mot, par ses trois portes (`ARCHITECTURE.md` §401). Livré en deux lots
— la date au niveau 2, le refus au niveau 3, batterie entière.

## FAIT : L'ÉCRAN DU CLIENT — CONFIRMATION DU REFUS, ET SES JOURS (20 septembre 2026)

*« J'ai sans faire exprès cliqué sur je ne donne pas suite, aucun moyen
d'annuler. »* « Je ne donne pas suite » ouvre désormais une feuille de
confirmation (sa réponse « la A »), qui ne coûte aucun pixel à une page qui n'en
a plus. Dans le même lot, à sa demande — *« tu coderas tout d'un coup »* : le
libellé « Cette date ne me convient pas ? Je propose », son pluriel décidé sur
les JOURS, le geste de l'écran d'envoi repris dans le calendrier de la cliente
(`toucherUnJourDuClient`), et « Les travaux sont prévus sur N jours » sous la
question. Le serveur accepte sa LISTE de jours (migration 0097,
`jours_retenus`). Batterie entière, niveau 3. `ARCHITECTURE.md` §395.

## FAIT : UN CHANTIER CRÉÉ EST LÀ AU RETOUR (20 septembre 2026)

*« J'ai dû recharger la page pour qu'il arrive dans mes chantiers en cours. »*
Un retour rejoue la page telle qu'elle a été rendue (cache du navigateur, que
`staleTimes` ne touche pas) : `creerChantierAction` était la seule écriture de
l'accueil à ne pas déclarer ce qu'elle change. Elle déclare désormais l'accueil,
la liste des clients et la fiche du client. Niveau 2.

## FAIT : LA FEUILLE DU DEVIS S'OUVRE AVEC SA PREMIÈRE LIGNE (20 septembre 2026)

*« Quand j'ouvre la page du devis il doit avoir une ligne d'ouverte déjà. »*
Elle est là sur tout devis brouillon sans ligne — et elle n'existe **pas en
base** tant qu'il n'a rien écrit : une ligne vide posée d'office ferait
disparaître la dictée suivante (sa panne du 7 août). `ligne-ouverte-devis.ts`,
deux suites, vingt-cinq suites délestées d'un clic devenu inutile.
`ARCHITECTURE.md` §394.

## FAIT : LE PRÉNOM SEUL PROPOSE LE CLIENT (20 septembre 2026)

Il tapait « Julien » dans la fiche client et Atlas ne reconnaissait rien : la
reconnaissance compare des noms ENTIERS. Un nom commencé ouvre désormais une
liste sous la case — nom entier, ville, chantiers —, on la touche, les cases
vides se remplissent, et le chantier va sur SA fiche. La reconnaissance
automatique, elle, n'a pas bougé : elle ne pose toujours rien tant que ce n'est
pas certain. `ARCHITECTURE.md` §399.

## FAIT : LA FICHE D'INTERVENTION DE SA SIXIÈME PLANCHE (20 septembre 2026)

Carte cernée d'or (2 px, vraie bordure), quatre gestes sur une ligne avec le
dessin coloré, « Ma note » en noir sur papier doré, « Travaux à faire » en
bandeau dépliant (le compte fermé, les lignes à cocher dedans), « Envoyer le
retour du jour » qui part toujours, plusieurs retours par chantier (0096),
« Ouvrir le devis sans les prix » en noir. `TravauxAFaire.tsx` remplace
`FinDeChantier.tsx`. Batterie entière, niveau 3. `ARCHITECTURE.md` §389.

## FAIT : DEUX JOURS QUI NE SE TOUCHENT PAS (18 septembre 2026)

Un appui pose le premier jour et le bloc d'affilée ; un appui sur un jour du
chantier l'efface, l'appui suivant le remet où il veut ; « Vous proposez deux
dates » ouvre la seconde ; la cliente lit les jours en toutes lettres et
choisit. `envois_devis.jours_proposes` (0095), `propositions-de-jours.ts`,
`creneauxSurLesJours`. Batterie entière au vert, niveau 3.
`ARCHITECTURE.md` §388.

## FAIT : CINQ CONNEXIONS RÉUSSIES NE FERMENT PLUS LA PORTE AU SIXIÈME (17 septembre 2026)

*« Un ami s'était connecté à mon appli via son tél, et sur le sien ça n'a pas
marché. »* Le seuil de connexion montait avant `signIn`, donc même quand la
porte s'ouvrait ; deux téléphones sur un même wifi n'ayant qu'une adresse, cinq
entrées légitimes mettaient la sixième dehors avec le bon mot de passe.

Un seuil sait désormais **rendre** ce qu'un geste réussi lui a pris
(`rendreLimite`), et le message ne dit plus « depuis cet appareil » — ce n'était
pas son appareil. Trois contrôles, vus rouges d'abord. `ARCHITECTURE.md` §386.

**Reste ouvert :** le même libellé trompeur à la création de compte (`TODO.md`).

## FAIT : LA BATTERIE NE PROUVE QUE LE LOT (18 septembre 2026)

Le plancher apporté par `main` — gabarit racine, migration, configuration — ne
fait plus repartir la batterie entière : il fait remesurer le lot sur ce nouveau
sol. Une seule cause reste : le niveau 3 sur le diff du lot.
`ARCHITECTURE.md` §387.

## FAIT : LA GRAVITÉ DE `main` NE FAIT PLUS REPAYER SES VOISINES (18 septembre 2026)

Une session repartait pour quarante-cinq minutes parce que `main` avait apporté
du code d'argent — déjà éprouvé par celui qui l'a écrit. La rencontre se partage
désormais entre ce que le lot apporte (gravité pleine) et ce que `main` apporte
(seul son plancher refait la batterie). `ARCHITECTURE.md` §382.

## FAIT : CORRIGER UN ROUGE NE COÛTE PLUS LA BATTERIE ENTIÈRE (17 septembre 2026)

Une étape qui n'est pas une suite — Types, Lint, Mémoire du dépôt, Construction
— n'avait aucun moyen de redevenir verte seule : la table des étapes vivait
dans le script de la batterie. `npx tsx scripts/verifier-ce-qui-a-bouge.ts`
rejoue ce qui était rouge et ce que la correction peut casser, et remplace
`verifier-apres-fusion.ts`. `ARCHITECTURE.md` §381.

## FAIT : LE GARDE-FOU DE `main` NE RÉCLAME PLUS DE BATTERIE POUR RIEN (17 septembre 2026)

Il comparait des **dates** d'écriture : une fusion réécrit ce qu'elle apporte,
donc tout lot vert perdait son verdict dès qu'une session voisine fusionnait —
et le refus n'annonçait que la batterie entière. Il compare désormais des
CONTENUS (`scripts/_empreinte-des-sources.mjs`, partagé avec la batterie), et
quand seul ce que `main` a apporté a bougé, il renvoie au complément d'une
minute qu'il nomme lui-même. `ARCHITECTURE.md` §380.

## FAIT : LES ACOMPTES SUIVENT LA CORRECTION DU DEVIS (17 septembre 2026)

Sa panne : un devis rouvert pour correction ne gardait que l'acompte des
Réglages. Une nouvelle version recopie désormais l'échéancier posé (30/50/75),
ou aucun s'il les avait retirés ; le réglage ne sert plus qu'au premier devis
d'un chantier. Et « + Ajouter un acompte » dit pourquoi il refuse.
`ARCHITECTURE.md` §377.

## FAIT : LE PAPIER S'ÉCRIT EN NOIR (17 septembre 2026)

Plus aucun gris sur le PDF : étiquettes de colonnes, coordonnées et mentions
légales passent à l'encre, la ligne « DÉSIGNATION … TOTAL TTC » et « BASE HT ·
TAUX · TVA » se lisent en gras noir. `ARCHITECTURE.md` §378.

## FAIT : UNE PANNE DE BASE SE DIT SUR LES RÈGLEMENTS (17 septembre 2026)

Sa capture de 15 h 57 : « Ce règlement n'a pas pu être enregistré. Réessayez. »
sur 495,00 € dus au centime. Le produit était juste — sa base ne répondait plus,
et les trois actions de règlement laissaient l'exception sortir : rien à l'écran,
rien au journal. Elles rendent désormais la panne en valeur, avec le code de la
base et le geste sûr (`ARCHITECTURE.md` §379).

**Sa base à lui n'est pas réparée par ce lot** : elle se remet d'aplomb en
rallumant l'espace.

## FAIT : LE MENU DU BAS, ET LA RÉPONSE DU CLIENT QUI N'ARRIVAIT PAS (17 septembre 2026)

Deux défauts sur une même capture, la sienne, juste après l'envoi d'un devis.

**La barre du bas avait disparu.** Le décor de l'écran — barre, cadre,
rembourrage du bas — se choisissait dans la mise en page RACINE, au serveur, et
Next.js ne rejoue pas cette mise en page sur une navigation de lien : le décor
du devis (aucun) survivait à l'accueil, et pour toute la durée de l'onglet. Le
choix vit désormais dans `CadreApplication`, un composant client qui lit le
chemin courant. La barre ne se garde plus elle-même — la couche du 5 septembre
qui compensait s'en va avec la racine corrigée.

**La réponse du client n'arrivait qu'au rechargement.** Il n'y avait aucun
mécanisme : l'accueil lit les réponses une fois, la réponse arrive plus tard et
sur le téléphone du client. `VeilleDesNouvelles` relit l'accueil dès qu'il
revient à Atlas, et toutes les trente secondes pendant qu'il le regarde.
**Ce n'est pas une notification poussée** — Atlas fermé, rien ne sonne encore
(`TODO.md`, en tête). `ARCHITECTURE.md` §384.

## FAIT : L'ACCUEIL SANS CHANTIER — LA PORTE DU DEVIS AU TIERS HAUT (17 septembre 2026)

Sa place : *« découpe l'écran en 3 parts égales ! En partant du bas, le mets en
haut de la deuxième part »*. Mesurée à 26 % avant, **33,4 %** après ; avec des
chantiers, elle ne bouge pas (26 %). Deux ressorts poussent le bloc, la place se
mesure dans un navigateur (`scripts/test-accueil-vide-porte-e2e.ts`).
**Une première version l'avait posée à 66 %** — « 2/3 haut » lu à l'envers, et
c'est lui qui l'a vu. `ARCHITECTURE.md` §372. **Reste** le second anneau
« Créer une facture » de la même planche — il attend une migration (`TODO.md`,
en tête).

## « En cours » reste à l'écran quand il descend (16 septembre 2026)

Sa demande : *« quand je descends, le "en cours" disparaît ; il doit rester
visible tant qu'il y a des chantiers »*. La rubrique est clouée au haut du fil
de l'accueil (`sticky`, fond crème, `EcranChantiers.tsx`).

**À ne pas défaire :** les 10 px du haut sont portés par le CONTENU du fil, pas
par le cadre qui défile — une marge intérieure sur le cadre rétrécit la zone où
`sticky` peut clouer, et les chantiers repassent au-dessus de la rubrique.
`scripts/test-accueil-en-cours-colle-e2e.ts` le mesure.

## FAIT : « LA DEMI-JOURNÉE RETIRÉE NE SE REPOSE PAS » (16 septembre 2026)

Sa panne, capture à l'appui. Séquence sans rechargement — rendre une
demi-journée, « Retirer », reposer ailleurs : l'écran gardait les créneaux
d'avant, peignait le chantier sur son ancien jour et réclamait une moitié qui
n'existait qu'à l'écran. `EtatPose` porte désormais les créneaux, et
`retirerDuJour` les vide avec la date. `ARCHITECTURE.md` §371.

Second volet du même jour : la moitié libre rangée **sous le nom du chantier**
(`libresAvant`) n'offrait pas « Poser ici » — une demi-journée rendue ne se
remettait donc jamais au même endroit. Condition unique `poserIci`, mêmes
gestes aux deux montages de `LigneLibre`.

## La décennale et le médiateur (16 septembre 2026)

Cinq champs dans « Mon entreprise » (migration 0094), figés sur chaque devis et
chaque facture, imprimés en bas des deux, et qui remplissent les articles 9 et
11 des conditions générales. Les deux crochets du texte d'origine disparaissent
dès que Mon entreprise est rempli. Détail : `ARCHITECTURE.md` §368.

## Le niveau d'épreuve, calculé (14 septembre 2026)

`niveau = MAX(plancher, rayon d'impact, gravité)` — `scripts/_niveau-de-risque.mjs`.
Un chemin dans `src/` n'exige plus la batterie entière : ce qui l'exige est un
plancher (`drizzle/`, middleware, gabarit racine, accès base), la gravité
(authentification, isolation, argent) ou un rayon de dix points d'entrée.
`npm run niveau` le dit pour le lot en cours ; `garde-fusion-main.mjs` l'impose.

## FAIT : LES ÉQUIPES SE COCHENT JOUR PAR JOUR — 15 septembre 2026

Migration 0093 : `equipes_du_chantier.jour`, nullable — NULL vaut chaque jour,
comme avant, rien n'est converti. Sa règle : ajouter → ce jour et les suivants ;
retirer → ce jour seul. Règle unique dans `src/lib/equipes-par-jour.ts`, lue
par le serveur et par tous les écrans qui regardent un jour. Un chantier reposé
emmène ses jours. `ARCHITECTURE.md` §366, `docs/equipes-par-jour.md`.

## FAIT : UN DEVIS REFUSÉ PUIS RENVOYÉ GARDE SA DURÉE — 15 septembre 2026

`preparerEnvoi` et `creerEnvoi` relisent la durée que le chantier porte avant
de repartir de la dictée (`CHANGELOG.md`).

## FAIT : LE PAPIER, LE MÊME POUR LE DEVIS ET LA FACTURE — 14 septembre 2026, soir

Sa planche, codée sur son « PARFAIT ! ». Migration 0092 : titre, main d'œuvre
et unité sur la facture, numéro de chèque et solde sur les règlements. Un seul
composeur pour les deux papiers, les colonnes des pros, les acomptes reçus et
le net à payer, « Facture acquittée ». Suites pures, base et navigateur du lot
vertes ; le papier regardé en grand contre la planche. `ARCHITECTURE.md` §364.
## FAIT : UN CLIENT SE MODIFIE DEPUIS SA FICHE — 14 septembre 2026

« Modifier ses coordonnées » sous son nom : civilité, nom, téléphone, e-mail,
adresse. Rien du chantier. Avant, un client sans chantier en cours n'était
modifiable nulle part. `ARCHITECTURE.md` §364.

## FAIT : LES DOUZE SUITES ROUGES SONT VERTES, ET DEUX ÉCRANS RESSERRÉS — 14 septembre 2026

La batterie rend **153/153**. Dix des douze rouges étaient des contrôles
périmés — ils réclamaient ce qu'il avait fait changer ; deux étaient de vraies
pannes : la flèche du devis perdait sa feuille du planning, et deux écrans
débordaient du téléphone. Sa décision : les petits écrans défileront plutôt que
de voir le texte rapetisser. `ARCHITECTURE.md` §362 et §363.

## FAIT : L'ADRESSE D'UN COMPTE NEUF SE PROUVE PAR UN CODE — 14 septembre 2026

Il avait créé un compte avec une adresse inventée, et il était entré. Après
« Créer mon compte », le code à six chiffres reçu à l'adresse ; rien ne
s'ouvre avant (`GardeVerificationEmail`, `accueilPourEmail`,
`/verifier-email`). Atlas envoie son premier e-mail — Brevo, son choix, ou
`dev`. Migration 0091. Seul un compte créé par la porte attend un code : les
comptes existants ne changent pas. **Reste à lui : le compte Brevo et ses deux
variables dans l'espace.** `ARCHITECTURE.md` §361.

Le même jour : « Entrer dans Atlas » mène aux documents légaux, pas à
l'accueil — il avait travaillé une heure sans les avoir acceptés.

---

## FAIT : LA MAIN D'ŒUVRE SUR UN DEVIS VIDE, ET LA CLEF ABSENTE — 14 septembre 2026

Sa plainte à minuit : *« je mets le prix, elle s'efface toute seule »* — sur un
devis sans ligne, un total nul était pris pour un plafond. Elle se garde ; la
borne arrive avec la première ligne. Et `normaliserConditions` n'écrit plus
une clef absente : la photo d'un devis remettait ses conditions générales à
« effacé ». Et le bloc « Notes / conditions » dit la B qu'il a choisie : mode
de règlement, montant à régler par acompte, solde restant.
`ARCHITECTURE.md` §360 · `docs/devis-main-doeuvre-et-conditions-verdict.md`.

## FAIT : 0087 NE VOYAIT PAS SES PROPRES LIGNES — 13 septembre 2026

Cause réelle des trois écrans tombés. Une migration qui écrit des données sous
FORCE RLS ne touche rien : les conversions de 0087 étaient inopérantes, sa
contrainte échouait, et 0088 à 0090 restaient derrière. Corrigé par un
`NO FORCE`/`FORCE` autour de la conversion et une ligne pour les refus sans
phrase. Éprouvé sur une base habitée, sous RLS. `ARCHITECTURE.md` §358.

## FAIT : UNE `date` EST UN JOUR, PAS UN INSTANT — 13 septembre 2026

Le `pool` du produit rend `date` et `date[]` en « AAAA-MM-JJ » quel que soit
le fuseau du PC : quatre suites qui rougissaient d'un jour à l'heure de Paris
sont vertes sans rien compenser, et l'écran Terminés compte son mois à l'heure
de l'atelier. **Aucune migration.** Suite `test-date-est-un-jour-db.ts`.
Détail : `ARCHITECTURE.md` §355.

## FAIT : LA PANNE DE BASE SE DIT, AU LIEU DE L'ÉCRAN D'ERREUR — 13 septembre 2026

*« Je peux toujours pas crée de compte ! »* : une exception de la base sortait
de l'action et Next.js la remplaçait par un numéro opaque, sans une ligne de
journal. `creerSonCompte` journalise désormais l'erreur avec son `SQLSTATE` et
rend un refus lisible ; `src/lib/panne-de-base.ts` distingue les refus qui
disent « la base n'est pas celle que ce code attend » et donne le geste **sûr**
— rallumer l'espace, jamais reconstruire. Suite manquante écrite :
`test-creer-son-compte-e2e.ts`, qui entre par la porte et rougit sur le code
d'avant. **Ce qui tombe sur SA machine n'a pas pu être lu** — voir `TODO.md`,
**Puis, sur sa remarque « pas de rafistolage, va à la racine » :** un capital
hors bornes de la colonne faisait tomber la création entière — borné dans
`capitalEnBase`, là où la règle vit —, et trente-sept façons de remplir la porte
sont désormais éprouvées (`test-porte-aucune-saisie-ne-tombe-db.ts`). L'état de
sa base, lui, est publié par le lot voisin du même soir (§356). Détail :
`ARCHITECTURE.md` §357.

---

## FAIT : LA BASE SE RATTRAPE À CHAQUE ALLUMAGE — 13 septembre 2026

Sa panne : *« Plus rien ne fonctionne ! »*, « Planning » et « Terminés » tombés,
« Chantiers » debout. Sa base était restée en 0087 sous le code de `main` —
`column "conditions_generales" does not exist` (0090). Les deux chemins qui
migrent ne le faisaient que le jour où le code bougeait : un échec n'était jamais
retenté, et plus aucun geste ne rattrapait la base. Migrations à chaque allumage
et à chaque appui du bouton ; et l'écart se MESURE désormais — une ligne « Base »
sur la fiche de son espace, qui nomme les migrations manquantes, et le même
constat dans les Réglages. `ARCHITECTURE.md` §356 ·
`scripts/test-migrations-banc.ts` · `scripts/test-retard-de-la-base.ts`.

## FAIT : SIX PHOTOS NE FONT PLUS SIX CHANTIERS — 13 septembre 2026

Sur la fiche client, plusieurs photos choisies d'un coup recréaient un
chantier par photo : la mémoire du chantier créé au premier geste vit désormais
dans une référence (`chantierDeCetEcran`), gardée jusqu'au bout, effacée
seulement sur un échec. Suite `test-photos-avant-le-chantier-e2e.ts`. Détail :
`ARCHITECTURE.md` §349.

---

## FAIT : LA PLANCHE B DU DEVIS — 13 septembre 2026

« Remise de N % » partout ; « + Main d'œuvre » ouvre « dont main d'œuvre HT »
sous le total HT — nommée, jamais comptée, bornée au brut ; les conditions
réglées en gras sur le PDF ; ses conditions générales dans Réglages → Ce qui
s'imprime, remplies d'office, imprimées après le bon pour accord sur une page
à elles. **Migration 0090.** Détail : `ARCHITECTURE.md` §348.

---

## FAIT : JETER SA DICTÉE DEPUIS L'ÉCRAN OÙ IL LA FAIT — 13 septembre 2026

*« C'est sur cet écran que je le voulais. »* Le geste vit sous le micro
(glisser → Retirer → « Annuler » six secondes), avec les pièces communes. Le
lecteur de l'anneau, que **personne ne montait**, est parti : 244 lignes et
40 règles de style. **Aucune migration.** Détail : `ARCHITECTURE.md` §342.

---

## FAIT : L'ESSAI DE QUINZE JOURS, ET CE QUI SE FERME — 13 septembre 2026

Un compte créé par la porte reçoit quinze jours d'essai sans carte ; le ruban
en tête de l'accueil compte, rougit à trois jours de la fin ; au 16ᵉ jour,
**lecture seule** — tout se relit, rien ne se crée, s'abonner rouvre tout. La
fermeture vit dans `withEntreprise` (transaction `READ ONLY`), à un seul
endroit. À « Artisan », les absences et les retours s'ouvrent sur « c'est dans
Entreprise ». Son Atlas à lui, sans ligne d'abonnement, ne bouge pas.
**Migration 0089.** Détail : `ARCHITECTURE.md` §344.

---

## FAIT : L'ACOMPTE SUR LE DEVIS, LA B — 12 septembre 2026

Une ligne dorée par acompte sous « Total TTC », posée d'office depuis les
Réglages ; « + Ajouter un acompte » pour un 2ᵉ à mi-parcours (50 %) et un 3ᵉ
à l'avancement (75 %), **taux cumulés** ; « Reste à régler après acompte(s) »
et le montant, à l'écran et sur le PDF ; le « − » retire la ligne, la phrase
du réglage reste dans les notes. Colonne **Unité** après Qté. Au passage, le
PDF envoyé porte enfin la validité et les conditions (il ne les portait pas —
seul l'aperçu). **Migration 0088.** Détail : `ARCHITECTURE.md` §343.

---

## FAIT : LES CALCULS, VÉRIFIÉS ET CORRIGÉS À LA RACINE — 13 septembre 2026

*« Il faut vérifier tous les calculs, corrige le problème à la racine. »*
**L'addition n'était pas en cause** — le devis à 5 400 € venait de la saisie.
Trois vrais défauts en revanche : la multiplication d'une ligne était écrite
**trois fois** (deux sous un commentaire affirmant le contraire) ; `onBlur`
rangeait la valeur **du rendu précédent** sur vingt-cinq champs — nom, adresse,
SIRET, IBAN, prix accordé ; et **le prix accordé retiré revenait tout seul**,
une écriture perdue entre deux chemins du serveur dont un seul prenait le
verrou — **le verrou qui la corrige vient du lot de la planche B**, trouvé le
même soir des deux côtés. **Aucune migration.** Trois contrôles neufs, les trois
confrontés à leur défaut. Détail : `ARCHITECTURE.md` §351, §352, §353.

---

## FAIT : TOUT LE CIRCUIT PDF — 13 septembre 2026

*« Va vérifier à tous les endroits où on peut télécharger ou regarder le pdf. »*
Dix points recensés, trois défauts réels : **la visionneuse ne peignait aucun
document** depuis le 11 (pdf.js exigeait une méthode d'un an — épinglé à
5.4.624), le planning ouvrait encore un onglet de Safari, et la route de la
feuille écrivait ses en-têtes à la main. `test-tous-les-pdf.ts` tient la règle :
deux portes, et rien d'autre. **Aucune migration.** Détail :
`ARCHITECTURE.md` §341.

**Ce qui reste à lui :** dire si la feuille de partage d'iOS range le fichier —
aucun WebKit ici.

---

## FAIT : TERMINÉS — DEUX PORTES, LE MOIS CENTRÉ, ET L'ŒIL — 13 septembre 2026

Ses quatre demandes du jour, d'après sa capture, dessinées puis codées le soir
même (`appli/termines-l-oeil.html` → `src/app/termines/ListeTermines.tsx`).

| | |
|---|---|
| la rangée | deux portes seulement — « Retours d'intervention », « Créer une facture » —, `data-atlas="portes-termines"` |
| le mois | centré ; **en veille** (retrait, flèches fermées) quand l'œil est ouvert |
| l'œil | `data-atlas="oeil-a-facturer"`, 44 × 44, à côté de « 3 à facturer » ; fermé on voit le mois, ouvert on voit **tout ce qui attend, tous mois confondus** (règle du 22 août) |
| la phrase | 17 px ; absente s'il n'y a rien à compter ; sans rien qui attend, l'œil part avec son compte |
| les suites | `test-onglets-termines-e2e` (deux portes, plus d'onglet, l'œil dans les deux sens), `test-planning-vers-facture-e2e`, `test-tva-en-tete-e2e`, `test-facture-sans-devis-e2e` passent par l'œil ou la rangée des portes |
| le détail | `ARCHITECTURE.md` §350 |

---

## FAIT : SON ESPACE SE DÉBLAIE LUI-MÊME — 12 septembre 2026, au soir

*« L'appli ne répond plus. »* Sa fiche : serveur debout, **quatorze versions de
retard**, bloqué par un `package-lock.json` que `npm install` avait réécrit.
`mettre-a-jour.sh` le met désormais **de côté** (`git stash`, récupérable) au
lieu de s'abstenir à vie ; `proteger-lock.sh` et son test sont **supprimés**,
la couche n'ayant plus d'objet. **Aucune migration.** Détail :
`ARCHITECTURE.md` §339, qui corrige le §338 du matin.

**Ce qui reste :** son espace porte encore l'ancien script — un
`git stash push -- package-lock.json` puis un rallumage, une dernière fois
(`TODO.md`). Et le **404 du relais sur le port 3000 n'est pas reproduit** : la
fiche publie maintenant le relevé qui décide du geste, la cause reste ouverte.

---

## FAIT : « TÉLÉCHARGER » N'EST PLUS UN LIEN — 12 septembre 2026

*« Je peux plus télécharger en cliquant sur télécharger. »* Troisième capture du
même bouton. La page va désormais chercher le document et le remet à la feuille
de partage d'iOS — seule voie qui range un PDF sur un iPhone —, avec un repli
par lien d'objet local ailleurs. **Et un refus de la route s'affiche à
l'écran** : le silence qui faisait passer le bouton pour cassé est mort.
**Aucune migration.** Détail : `ARCHITECTURE.md` §340.

**Ce qui reste, et que lui seul peut trancher :** la feuille de partage ne
s'éprouve pas ici (aucun WebKit dans l'environnement de l'agent).

---

## FAIT : LE DIAGNOSTIC VÉGÉTAL — LE REFUS EST L'ÉCRAN PRINCIPAL — 12 septembre 2026

Sa réponse à la planche du 11 (`appli/diagnostic-le-refus-est-l-ecran.html`) :
*« C'est bien »*, et le nom reste « Diagnostic végétal ». Codé
(`ARCHITECTURE.md` §337) : la base range **quel** refus (migration 0087) et
l'écran dit **vu · pourquoi · le geste**, propres à chaque refus ; « personne
n'a regardé » offre **Réessayer** et **Réglages de l'IA** ; le résultat dit
« Probable · Platane » et porte sa source datée. Le moteur **refuse** le coude à
coude après la relance (sa décision du 11). Document de retour :
`docs/diagnostic-vegetal-impeccable.md`.

**Ce qui reste, et qui le tranche :** la licence INRAE (§24 de QUESTIONS), le
premier vrai appel de vision sur son banc, la durée de conservation des photos.

---

## FAIT : LE PDF SE REGARDE DANS L'APPLICATION, AVEC SA FLÈCHE — 11 septembre 2026

*« Quand j'ouvre le pdf pour voir la facture j'ai pas de touche retour. »* Les
liens vers un PDF (facture, devis, dossier du client) ouvrent désormais
`/documents/pdf`, un écran d'Atlas avec en-tête et flèche, qui peint le
fichier page par page (pdf.js). **Aucune migration.** Détail :
`ARCHITECTURE.md` §335.

---

## FAIT : CE QUI EST RETIRÉ NE REVIENT PLUS — 12 septembre 2026

Un chantier retiré au planning réapparaissait sur l'accueil, et revenait sur le
planning lui-même six secondes plus tard — alors que la base l'avait effacé.
`useRetraits` redemande désormais la page après l'écriture, et le planning
retire de sa liste le chantier effacé — comme le font déjà les six autres
écrans. La recopie qui compensait dans `EcranChantiers` est retirée. **Aucune
migration.**

Détail : `ARCHITECTURE.md` §336.

---

## FAIT : L'ÉCRAN DU PLAN D'ARROSAGE EST CELUI DE LA PLANCHE VALIDÉE — 18 octobre 2026

Sur la branche `lot/catalogue-aquaplus-corrections` (pas encore sur `main`,
aucune batterie jouée, à sa demande). L'écran rend, une fois le croquis lu : le
piquage, la nourrice éclatée, les réseaux un par un, les pièces posées sur le
plan, la liste et le message au fournisseur, les mots du plan ; chaque pièce se
change ou se supprime, au nombre choisi. `ARCHITECTURE.md` §470, `TODO.md` pour
ce qui reste (une suite navigateur avec un plan de démonstration),
`docs/arrosage-relais-session.md` pour tout l'état. **Le montage au robinet a
suivi le soir même** (§471) : nez de robinet sans nourrice ou nourrice, double
sortie, départ Ø16, Ø25 ou Ø32, la pile des pièces du robinet.

## FAIT : LE PLAN D'ARROSAGE REPRIS, ET SES RÈGLES SOUS VERROU — 11 septembre 2026

Sept tuyères en quinconce sur son couloir (sa règle du 18 août, retrouvée), le
Ø25 en un seul passage avec des antennes Ø16 de 2 m au plus (sa règle du
11 septembre), la liste des pièces lue sur le tracé en trois zones, le refus
sans nourrice, les réserves gardées après discussion, une carte par réseau,
plus une couleur en clair. `test-regles-du-patron.ts` tient dix-sept de ses
règles avec ses chiffres, et `garde-regles-du-patron.mjs` interdit de les
réécrire. **Aucune migration.** Détail : `ARCHITECTURE.md` §333 ; retour :
`docs/lot-arrosage-impeccable.md`.

---
## FAIT : LES ÉCRITURES D'UNE MÊME DONNÉE SE SUIVENT — 11 septembre 2026

Effacer une remise puis la reposer aussitôt pouvait la faire disparaître : deux
écritures parties ensemble, un ordre d'arrivée choisi par le réseau. Une file
les enchaîne désormais, sur le devis comme sur la facture. **Aucune migration.**

Détail : `ARCHITECTURE.md` §334.

---

## FAIT : LE PRIX ACCORDÉ AU CLIENT SUR UNE FACTURE — 11 septembre 2026

Le geste du devis — ligne dorée, « − », 5 % d'emblée — est désormais une pièce
commune montée par les deux écrans, et le serveur sait poser la remise sur une
facture en brouillon. **Aucune migration.**

Détail : `ARCHITECTURE.md` §332.

---

## FAIT : « NOTER UN RÈGLEMENT », LA PLANCHE N° 1 — 11 septembre 2026

*« Je choisis la 1. »* Deux cases nommées — « Payé le », « Montant reçu » —, le
montant vide et le bouton éteint tant que rien n'est tapé, et six mots sous le
bouton. **Aucune migration.**

Le défaut de fond venait de sa capture : `<input type="date">` se formate selon
la langue du téléphone, et le sien affichait « 09/11/2026 » pour un
11 septembre. Le jour s'écrit maintenant par `jourNumerique`, le champ natif
posé transparent dessous (`ARCHITECTURE.md` §330).

---

## FAIT : LA TRACE DE RÉCEPTION TIENT EN UNE DATE — 11 septembre 2026

*« Les phrases sont trop longues… Ouverte 11/09, la date en gras, l'heure tu
supprimes ; et s'il coche la case, marque seulement réception confirmée le
11/09. »* Les deux événements s'écrivaient l'un derrière l'autre, sur deux
lignes de téléphone, alors que cocher la case suppose d'avoir ouvert.

La phrase entière sort maintenant de `receptionEnMots` — les deux écrans qui la
montrent ne décident plus rien —, et la date s'écrit `11/09` (`jourCourt`, avec
l'année seulement si ce n'est pas la nôtre). L'heure reste en base.

Le chapô de l'écran ne garde qu'une moitié de phrase, en gras : « Elles
entreront au relevé quand vous appuierez sur « Payée ». »

Même écran, à droite : « reste sur 1 776,00 € » devient « Reste à payer
1 476,00 € / Sur les 1 776,00 € ». **Aucune migration.**

Détail : `ARCHITECTURE.md` §330.

---

## FAIT : PLUSIEURS TVA SUR UNE FACTURE, ET LE PRIX SANS ZÉRO — 11 septembre 2026

« Ajouter une TVA » ouvre une catégorie au lieu de repeindre toutes les lignes,
et ne disparaît plus : le second taux était impossible à poser. Le champ du prix
ne porte plus le zéro de la base, qui se collait devant ce qu'il tapait.

La grammaire et les fonctions sont celles du devis — `tauxTvaPropose` est
désormais commune, et la liste en dur du devis a disparu. **Aucune migration.**

Détail : `ARCHITECTURE.md` §331.

---

## FAIT (sous réserve de SA réponse) : LA POLICE DU DOCUMENT ANNONCE SA LONGUEUR — 11 septembre 2026

Sa facture téléchargée s'ouvrait blanche, pour la troisième fois. Le programme
TrueType embarqué depuis le 8 septembre ne portait pas `/Length1`, entrée que la
norme exige et que `pdf-lib` n'écrit jamais : un lecteur strict refuse alors la
police, et tout le texte disparaît avec elle.

`src/server/pdf/polices-embarquees.ts` la pose entre la composition et le
scellé, avec la longueur mesurée du programme décompressé. **Aucune migration.**

**Sous réserve** : aucun moteur Apple ici, donc rien ne prouve que c'était SA
panne. Deux documents témoins lui ont été envoyés ; `TODO.md` garde le point
ouvert, et les documents déjà archivés ne sont pas repris.

Détail : `ARCHITECTURE.md` §328.

---

## FAIT : LE MICRO REVIENT SUR LA FICHE QUI FACTURE — 11 septembre 2026

*« Il faut rajouter la petite note vocale comme sur la fiche client si on veut
dicter les infos de la facture ! »* Retiré la veille avec l'anneau et les
photos, sous une raison qui ne valait que pour ces deux-là. `<DicterCoordonnees>`
n'est plus conditionné à `pourLeDevis` ; l'anneau et les photos restent dehors.

## FAIT : LA FICHE DU CLIENT APPREND CE QU'IL TAPE — 11 septembre 2026

*« Il n'avait pas l'info de l'adresse e-mail, donc là je l'ai rajoutée […] il
doit la rajouter dans la catégorie client. »* L'e-mail entrait déjà ; **la
civilité, le canal d'envoi et l'adresse du chantier, non**. Racine : la règle
était écrite deux fois, une par chemin, et la copie de `creerChantierAction` —
celle du client reconnu à l'écran — avait divergé. `completerLaFiche` la porte
maintenant seule (`ARCHITECTURE.md` §327). Rien n'est jamais écrasé.

## FAIT : LE « 1 » DES RETOURS S'ÉTEINT QUAND IL LIT — 11 septembre 2026

La pastille comptait bien les non-lus ; c'est la page rejouée par le retour
arrière qui montrait l'image d'avant la lecture. L'action qui enregistre la
lecture périme désormais `/termines` et `/termines/retours`, comme le fait déjà
celle qui pose un retour. Un contrôle parcourt son chemin sans recharger —
onglet, carte, flèche — et il a été vu rouge contre l'ancien code
(`ARCHITECTURE.md` §329).

---

## FAIT : LES SUITES VISENT LE MOIS QUI EST À L'ÉCRAN — 11 septembre 2026

Le glissement des mois monte trois mois ; les deux voisins sont inertes pour le
patron, pas pour un sélecteur. Cinq suites tombaient sur un produit sain. Une
portée commune (`MOIS_A_L_ECRAN`), un geste de retenue écrit une seule fois, et
l'occupation lue dans `creneaux_chantier` plutôt qu'extrapolée d'un bloc.

**Aucun changement sous `src/`.** Détail : `ARCHITECTURE.md` §324.

---

## FAIT : POSER UN CLIENT SUR UN JOUR, SANS DEVIS — 10 septembre 2026

Sa planche retenue (`appli/bloquer-sans-devis.html`). « Ajouter » propose deux
voies : un chantier qui attend une date, ou **un client** qu'on écrit au
clavier. Connu, il apparaît avec son numéro ; **inconnu, sa fiche se crée** avec
ce qu'on saisit. Puis matin, après-midi ou la journée. « Annuler » ramène aux
deux voies à chaque étape.

**Ni prix, ni devis, ni équipe** : le temps est pris, c'est tout. Le chantier se
chiffre ensuite, ou jamais. **Aucune migration.**

Détail : `ARCHITECTURE.md` §323.

---

## FAIT : « DÉPLACER » DÉPLACE POUR DE BON — 17 septembre 2026

Sa demande : *« lorsque je clique sur déplacer ça me fait apparaître le planning
et je sélectionne un jour et le matin ou l'aprem ou journée pour réellement
déplacer mon client, parce que là c'est trop de clics à faire. »* Sa planche
retenue : `appli/deplacer-sur-le-calendrier.html`, la **2** — le calendrier du
haut s'allume — et la **A** — seul ce que le chantier occupe LE jour de départ
bouge.

**Sept appuis sont devenus trois** : Déplacer, le jour, le moment. Et une seule
écriture au lieu de deux : entre l'ancien « libérer » et l'ancien « reposer », la
demi-journée n'était nulle part.

**Ce qui part commande ce qui peut arriver.** Une demi-journée ne devient pas
une journée, une journée ne tient pas sur une demi-journée, et arriver sur une
demi-journée déjà sienne est refusé — sinon le chantier rétrécit en silence, et
cela se découvre le matin du chantier.

L'ancien chemin est parti avec : `BasculeDemi`, `liberer`,
`libererDemiJourneeAction`, `libererDemiJournee`, `sansLaDemi`.

Détail : `ARCHITECTURE.md` §373.

---

## FAIT : UNE DEMI-JOURNÉE SE LIBÈRE, ATTEND, ET SE REPOSE — 10 septembre 2026

Sa planche retenue (`appli/liberer-une-demi-journee.html`) : *« je clique sur le
matin, il devient vert et le matin du vendredi devient libre, et une demi-journée
de Mr Julien sort ; la demi-journée retirée peut être replacée. »*

**Ce geste-là n'existe plus depuis le 17 septembre 2026** (voir ci-dessus) :
« Déplacer » déplace, et l'interrupteur matin / après-midi est parti. Ce qui
reste de ce lot, c'est la base — et elle porte tout le reste.

**Ce que ça a demandé en base :** un chantier posé n'était qu'un bloc d'un seul
tenant. La table `creneaux_chantier` (migration **0085**) porte désormais où
chaque demi-journée est posée ; `duree_demi_journees` reste ce que le devis a
vendu, et l'écart entre les deux est ce qui attend une place. Les deux colonnes
d'avant sont **dérivées**, jamais écrites à la main.

**Rien n'a été repris pour les chantiers déjà posés**, délibérément : « aucun
créneau écrit » vaut le bloc calculé, dans une seule fonction (`creneauxPoses`).

Détail : `ARCHITECTURE.md` §322.
**Dernière mise à jour :** 2026-10-28, branche `claude/quatre-planches-atlas-6hi21h`,
· dernière migration `drizzle/0086_facture_sans_devis.sql`

---

## FAIT : FACTURER SANS PASSER PAR LA CASE DEVIS — 11 septembre 2026

*« Il faut que l'on puisse facturer sans avoir besoin de passer par la case
devis. »* Un dépannage réglé sur place : pas de devis, une facture tout de suite.
Le parcours entier — **Terminés → Créer une facture → fiche client → la facture
→ l'envoi**.

| | |
|---|---|
| la racine | `factures.devis_id` était `NOT NULL` — migration `0086`. Le faux devis caché a été écarté : il aurait consommé un numéro de la suite commerciale |
| quelles lignes il peut saisir | `lignes-corrigeables.ts`, une règle pure, appelée par l'écran ET par le `WHERE` du dépôt. Devenue `src/lib/bloc-de-la-ligne.ts` le 17 décembre 2026 : toutes, avant l'envoi (`ARCHITECTURE.md` §726) |
| la porte | le bouton doré de `src/app/termines/ListeTermines.tsx`, seconde rangée, collé à droite |
| la fiche client | `FormulaireNouveauChantier` avec `pour="facture"` — le même écran, sans la note vocale ni les photos |
| la facture naît vide | `creerFactureSansDevis` — aucune ligne inventée |
| **elle ne part pas vide** | `peutPreparerLaPiece` — la règle du devis, élargie et renommée |
| les suites | `test-lignes-corrigeables` (4, devenue `test-bloc-de-la-ligne`), `test-facture-sans-devis-db` (14), `test-facture-sans-devis-e2e` (le chemin qu'IL prend) |
| le détail | `ARCHITECTURE.md` §326 · le document pour lui : `docs/facture-sans-devis-verdict.md` |

**La porte a changé de place en cours de route** : codée sur l'accueil le
10 septembre (deux anneaux), déplacée dans Terminés le 11 à sa demande.
L'accueil a été rendu à l'identique.

---

## FAIT : LA PORTE DE CONNEXION SUIT SA PLANCHE — 10 septembre 2026

*« C'est cet écran que je veux […] je veux pouvoir me connecter avec Google ou
Apple »*. L'écran 3 de `appli/la-porte-en-plein-air.html`, choisi le
8 septembre et jamais codé : nuit, titre serif, Google, Apple, Face ID, gélules.

| | |
|---|---|
| la nuit, partagée avec la création de compte | `src/components/atlas/PorteDeNuit.tsx` |
| qui a le droit d'apparaître | `src/lib/fournisseurs-connexion.ts` — 19 cas, sans base ni réseau |
| le rattachement d'une identité extérieure | `src/server/identite-externe.ts` + le rappel `signIn` de `src/auth.ts` |
| **en attente de LUI** | l'identifiant OAuth Google (gratuit) et le Service ID Apple (99 €/an) — sans eux, les deux boutons ne s'affichent pas |

---

## FAIT : L'ABONNEMENT SE PAIE — 9 septembre 2026

*« Et que si on clique sur s'abonner qu'on puisse payer, mets tout le système en
place »*, puis *« fais-moi Stripe »*.

| | |
|---|---|
| les formules | Artisan 29 · Entreprise 59 · Illimité 120 € HT/mois, l'année à dix mois |
| ce qui se compte | qui FABRIQUE des devis et des factures — 1, 5, illimité. **Jamais les salariés** |
| le prestataire | Stripe, et lui seul le sait (`src/server/paiement/stripe.ts`) |
| ce qui marche | s'abonner, voir son état, changer de formule au prorata, gérer sa carte et résilier au guichet |
| ce qui ne se ferme pas | tout. Sans abonnement, aucun plafond, aucun écran retiré |

**Le prix ne vit qu'à un endroit** — `src/lib/abonnements.ts` — et le tarif est
fabriqué chez le prestataire à son image. Aucun identifiant de tarif à recopier
à la main : ce serait une seconde grille, et l'écart se compterait en euros
(`ARCHITECTURE.md` §319).

**Ce qui reste, et trois points sur quatre sont pour LUI** (`TODO.md`, en tête) :
le premier essai avec une vraie clé Stripe, le cloisonnement des fonctions par
formule qu'il doit trancher, la durée de l'essai gratuit, et les seize
`[À COMPLÉTER]` des conditions générales.

> **Corrigé le 9 septembre 2026 :** cette ligne annonçait
> `0077_civilite_et_prenom_du_compte.sql` alors que six migrations étaient
> appliquées depuis. Le code fait foi (`CLAUDE.md` §1) — et une dernière
> migration fausse envoie une session neuve appliquer ce qui est déjà là.

---

## FAIT : UNE SESSION PREND SON DOSSIER TOUTE SEULE — 10 septembre 2026

Sa demande : *« je veux qu'elle se débrouille, qu'elle aille dans un dossier à
chaque fois, seule »*. `npm run session` au lieu de `claude` : le lanceur prend
le premier dossier de travail libre et y ouvre la session.

Un dossier est occupé tant que le processus de sa session vit — un jeton laissé
par un terminal fermé brutalement ne condamne rien. Tous pris : il refuse et
donne la commande, il ne fabrique pas un worktree de plus en silence.

Aucune migration. `ARCHITECTURE.md` §321 · `CLAUDE.md` §1.0

**Reste ouvert :** il tape encore `npm run session`. Une fonction dans son
profil PowerShell rendrait le mot `claude` lui-même suffisant — à lui de dire
s'il la veut.

## FAIT : le retour perdait un pas à chaque fois — 10 septembre 2026

*« Deux fois le geste client → retour, et je reviens à la page d'accueil. »*
Deux pièces du lot de la veille se marchaient dessus : la flèche recule par le
navigateur, et ce recul déclenchait l'écoute qui retirait du journal l'écran
d'ARRIVÉE. Une seule fonction répondait à deux questions différentes ; elles
sont séparées. **Aucune migration.** Détail : `ARCHITECTURE.md` §316.

---

## FAIT : « Déplacer », un interrupteur à deux positions — 10 septembre 2026

Sa décision après la planche : *« fais celui-là, juste tu retires la journée »*.
« Déplacer » reste, il ouvre un interrupteur Matin / Après-midi, et se referme
dès qu'on choisit.

**Retirer « Journée » a fermé un vrai piège :** ce mot disait une étendue, pas
un départ, et le choisir réécrivait la durée du chantier — « Matin » sur une
journée vendue la ramenait à une demi-journée, en silence. Six pièces
disparaissent avec lui. **Aucune migration.** Détail : `ARCHITECTURE.md` §313.

**Et la journée se lit dans son ordre** — matin puis après-midi, toujours
(*« oui, matin puis aprèm »*). Elles échangeaient leur place selon l'heure du
chantier. Cela revient sur sa règle du 21 août, et il l'a tranché lui-même.

---

## FAIT : POSER UN CHANTIER NE DEMANDE PLUS QUAND — 9 septembre 2026

Sa remarque : *« si Claudette c'est un chantier 1 journée, deux, ou une demi, ça
doit se mettre tout seul — je dois pas avoir à choisir »*. On touche le nom du
chantier, il est posé.

**Ce que les trois boutons faisaient sans le dire :** ils réécrivaient la durée
du chantier. « Matin » sur une journée entière la ramenait à une demi-journée,
en silence — et l'après-midi repartait à la vente. Le défaut ne se voyait que le
jour du chantier.

Aucune migration : `planifierChantier` sans choix savait déjà lire la durée et
chercher la moitié de journée où elle tient. **« Déplacer » ne bouge pas** —
c'est là qu'un moment se corrige. La même racine a été retirée du chemin de
l'assistant, où un moment non dit valait « journée ».

`ARCHITECTURE.md` §308 · `docs/lot-poser-sans-choisir.md`

**Reste ouvert :** la planche 86 (`appli/planning-simple.html`) montre encore
« QUI puis QUAND ». Elle a été retenue par lui le 21 août et n'a pas été refaite.

## FAIT : « Matin » posait toute la journée — 9 septembre 2026

Sa panne : *« lorsque je clique sur le matin pour Mr. Julien, ça me met d'office
toute la journée »*. Le chantier dure deux jours ; quatre demi-journées posées à
partir du matin prennent forcément la journée entière. **Le calcul était juste,
la question posée à l'écran ne l'était pas.**

**Ma première réponse a été dépassée le soir même, et il faut le lire ainsi :**
elle retirait « Journée » des lignes de pose. La session voisine a supprimé la
question entière (§308) — la durée du devis décide seule —, et c'est sa réponse
qui vit. Le composant que j'avais écrit pour ces lignes est parti avec elles.

**Ce qui reste, et qui tenait un vrai défaut :** la durée se lisait de deux
endroits. L'écran prenait `dureeDemiJournees ?? 2` — NULL tant que rien n'est
posé, donc « une journée » sur un chantier de deux — pendant que le dépôt lisait
la dictée. `dureeDuChantier` répond aux deux, et `deplacerChantier` la lit aussi.
« Déplacer » n'offre plus « Journée » quand elle ne changerait rien.
**Aucune migration.** Détail : `ARCHITECTURE.md` §309.

**Reste ouvert, et c'est à lui de trancher :** couper un chantier en deux poses
(`TODO.md`).

## FAIT : LE COMPTEUR DE TVA NE SE REMPLIT PAS TOUT SEUL — 9 septembre 2026

Sa correction, capture à l'appui : *« même si c'est tous les mois, ça ne doit pas
rentrer au compteur tout seul ; il faut que l'utilisateur appuie sur payer »*.

**Le calcul était juste, les mots ne l'étaient pas.** Rien n'entre au relevé
sans un règlement noté — c'est ainsi depuis le 14 août, et deux suites le
tiennent. Mais trois phrases nommaient l'événement (« le jour où vous serez
payé ») au lieu de son geste : elles disent maintenant « quand vous appuierez
sur "Payée" ».

**Et une facture à 0,00 € n'attend plus rien** : la sienne restait en attente
avec un bouton « Payée » qui ne pouvait qu'échouer, un règlement de zéro étant
refusé. `etatPaiement` la dit soldée — rien à encaisser, rien à attendre.

Aucune migration. `ARCHITECTURE.md` §305.

---

## FAIT : LE BOUTON RETOUR EST UN VRAI BOUTON RETOUR — 9 septembre 2026

Sa demande : *« le bouton retour doit marcher comme un vrai bouton marche
arrière, il doit toujours renvoyer à la page d'où l'on vient juste avant. »*
Cinquième signalement de la même racine (20 août, 31 août, 7, 8 et 9 septembre)
— chaque écran déclarait sa sortie, et chaque porte d'entrée neuve la démentait.

**L'onglet tient le journal des écrans traversés**, et toute flèche y lit la
page d'avant. La sortie déclarée reste, comme repli : sur la première page d'un
onglet, il n'y a pas de page d'avant, et sa règle du 31 août s'applique telle
quelle. Aucune migration.

Retiré avec : « Aucun client rattaché à ce chantier » n'est plus un cul-de-sac —
le chemin vers la fiche se lit sous la phrase qui annonce le manque.

Document : `docs/lot-retour-page-davant.md` · `ARCHITECTURE.md` §311.

**Reste ouvert :** la retraite de la moitié « devine d'où il vient » des règles
`?de=` (`TODO.md`) — six écrans et six suites en dépendent.

---

## FAIT : LA FLÈCHE DE RETOUR REND SA PLACE — 9 septembre 2026

Sa remarque : *« si je clique sur un client tout en bas de la liste, je fais
retour, il me remet en haut de la liste — je veux rester où j'étais ! »*

Le défaut était dans la **flèche**, pas dans la liste : c'était un lien, donc une
navigation en avant, et une page neuve se pose en haut. Mesuré avant de
corriger — la flèche déposait à 0 px, le retour du navigateur rendait 2 941 px.
Elle recule désormais dans l'historique quand l'écran d'avant est bien celui
qu'elle vise, sur **les 49 écrans** qui la portent. L'entrée d'historique
empilée à chaque aller-retour disparaît avec.

Aucune migration. Document : `docs/lot-retour-garde-la-place.md` ·
`ARCHITECTURE.md` §314 — le §311 d'une session voisine décide **où** la flèche
mène, celui-ci **par quel chemin** elle y va.

**Reste ouvert, mesuré, et pas apporté par ce lot :** un retour sert l'écran
depuis la réserve de Next.js (`TODO.md`).

## FAIT : « 8 CHANTIERS » CÈDE LA PLACE À CE QUI S'EST PASSÉ — 9 septembre 2026

Sa question, puis sa décision dans la foulée : *« remplace par la dernière chose
qui s'est produit »*. Le compte était juste et c'est ce qui le rendait trompeur —
un chantier naît d'une dictée, bien avant le moindre document.

La ligne porte désormais « Devis 7 sept. », « Facture 2 sept. », « Fiche 28
août » — **les trois registres de la fiche, sous les mêmes conditions**. Rien à
annoncer : elle se tait.

Trois défauts de mise en page trouvés à la CAPTURE et par aucun test : la date
coupée sur les adresses longues, une seconde ligne vide, le séparateur collé.
`ARCHITECTURE.md` §315.

---

## FAIT : LA RÉCEPTION D’UNE FACTURE SE TRACE — 9 septembre 2026

Sa demande : une case « J’ai bien reçu cette facture » sur la page du client,
contre le « ah ouais mais j’ai pas vu votre facture ». **Elle ne bloque rien** —
il a écarté lui-même l’idée de conditionner le téléchargement.

**Deux dates, et la première est la plus solide :** l’OUVERTURE, qu’Atlas note
tout seul depuis le navigateur du client, et l’ACCUSÉ, facultatif. Sa question
— *« en cas de litige, où est-ce que l’utilisateur va rechercher cette info ? »*
— a fait la moitié du lot : « J’ai vu » n’éteint plus que la carte de l’accueil,
et les deux dates restent sur « Terminés › En attente de paiement ».

Migration 0081. Éprouvé **sous `atlas_app`** (le client écrit sans session).
Document : `docs/lot-reception-de-la-facture.md` · `ARCHITECTURE.md` §301.

**Reste à trancher, par lui :** le mot exact de la case, et si la même ligne
doit apparaître aussi sur l’écran de la facture du chantier.

---
## Le retour du devis — 8 septembre 2026

Depuis la feuille du planning, la flèche d'un devis pas encore envoyé ramène au
planning. Partout ailleurs — liste, notification, signet — elle mène toujours à
la fiche client (sa règle du 31 août). Décisions : `ARCHITECTURE.md` §296.

**Éprouvé :** quinze cas de règle pure, plus un qui déroule le chemin entier
(la porte écrit, l'écran relit). Les deux moitiés confrontées à la version
d'avant, séparément.

**Reste ouvert :** `planning → devis → fiche client` retombe sur la liste — une
adresse ne porte qu'un cran de mémoire.

· dernière migration `drizzle/0077_civilite_et_prenom_du_compte.sql`
(la mienne : `0076_identite_vivante_sur_la_facture.sql`)

**La porte en plein air est codée** (8 septembre 2026) : `/bienvenue` est l'écran
d'un visiteur sans compte, et `/creer-un-compte` pose seize questions une à une
— patron et entreprise créés d'un coup, session ouverte. `ARCHITECTURE.md` §297.

*(Deux en-têtes de mise à jour cohabitaient ici depuis une fusion du 29 août,
avec deux dates et deux migrations différentes — dont une périmée. Réunis : une
ligne fausse coûte plus cher qu'une ligne absente, et celle-ci l'était à
moitié.)*

*(Le numéro du dernier commit ne figure plus ici : il était faux dès le commit
suivant, et une ligne fausse coûte plus cher qu'une ligne absente. `git log
--oneline -20` le dit sans risque de se tromper.)*

Ce fichier dit **où en est le produit**, pas ce qu'on aimerait qu'il soit. Une
ligne « fait » qui ne l'est pas coûte plus cher qu'une ligne absente.

---

## FAIT : qui travaille quel jour, et le congé d'une demi-journée (8 septembre 2026)

Ses choix sur maquette (`appli/qui-travaille-quel-jour.html`) : **C et D2**.

**C** — la coche reste globale, et la pastille porte les jours de présence
(« Julien ven. », cerclée). **Aucune migration sur les affectations** : contre
mon premier chiffrage, l'exception se déduit des congés.

**D2** — une absence peut ne prendre qu'une demi-journée (migration **0076**).
Toucher un nom pose la journée ; « Matin / Après-midi » restreignent ensuite.

**Les contournements du 7 et du 8 tombent** : on ne refuse plus la coche que si
la personne n'est là aucun jour. Décisions : `ARCHITECTURE.md` §295.

---

## FAIT : poser un congé défait ce qu'il rend faux (8 septembre 2026)

Sa consigne devant le premier correctif : *« pas de pansement, corrige le
problème à la racine »*. Il avait raison : refuser de COCHER un absent fermait
une porte, et l'incohérence de sa capture était entrée par l'autre — sa coche
était ANTÉRIEURE au congé, que rien ne réconciliait.

Poser un congé retire maintenant la personne des chantiers traversés, dans la
même transaction, et le dit (planning : la pastille disparaît ; Réglages : une
ligne nomme les chantiers).

**⚠ LA RACINE RESTE, et c'est son arbitrage.** `equipes_du_chantier` n'a pas de
jour : une coche vaut pour le chantier entier. Sur un chantier de deux jours
dont un seul tombe sur un congé, la personne devient inaffectable. Migration +
changement de geste : `ARCHITECTURE.md` §294, question dans `TODO.md`.

---

## FAIT : on ne coche plus quelqu'un qui n'est pas là (8 septembre 2026)

Son signalement, capture à l'appui : Julien en congé le 10, la carte l'affiche
— et sa pastille reste cochable sur le chantier du jour. L'absence était comptée
là où elle change une DATE (14 août), nulle part où elle change une PERSONNE.

La règle vit dans `src/lib/equipe-absente.ts` et sert **les deux côtés** : elle
grise la pastille ET le serveur refuse la coche. Un écran ne protège rien.

**Décocher reste possible** — sinon la coche antérieure au congé, qui est l'état
qu'il a photographié, serait sans issue.

**Arbitrage :** chantier de deux jours, un seul de congé → refusé (une coche
vaut pour le chantier entier). Décisions : `ARCHITECTURE.md` §293.

**Éprouvé :** règle pure + **suite base du refus serveur**, les deux confrontées
à la version d'avant. Écran regardé : Julien pâle et non cliquable, Antoine
intact.

---

---

## Fait le 8 septembre 2026 — les pages que voit son client

- **La page de facture** de son client : aux couleurs d'Atlas, **sans montant**
  (sa demande : « ça incitera le client à ouvrir sa facture »), un seul bouton,
  le numéro et l'IBAN à copier d'un doigt, l'ordre du chèque. Tout vient de
  Réglages → Identité, **aucun champ n'a été créé**.
- **La page de devis** : passée aux jetons de charte. Elle portait encore le
  terre cuite abandonné le 3 août et le vert des textes sur son bouton
  d'acceptation. **Le montant y reste** — le client s'apprête à accepter.
- **Une correction de racine** : une facture lit l'identité de l'émetteur sur
  l'entreprise au moment où elle naît, plus sur le devis, qui pouvait dater de
  plusieurs mois (migration 0076, `ARCHITECTURE.md` §290 et §291).
- **La serrure Face ID** : « Me déconnecter partout » ferme aussi les clés
  d'appareil. C'était le seul défaut de sécurité connu et non corrigé.

**Abandonné le même jour, par lui :** la refonte de la page de connexion avec
Google et Apple — *« j'ai changé d'idée »*. Rien n'avait été codé, et le compte
développeur Apple n'a pas à être pris.

**Reste à coder, tranché par lui :** prévenir des factures parties avec l'ancien
IBAN, aux trois endroits de `appli/changer-d-iban.html` (voir `TODO.md`).

## FAIT : cinq sessions en même temps (8 septembre 2026, nuit)

Chaque session mesure chez elle. `ARCHITECTURE.md` §287 et §288,
`docs/lot-cinq-sessions-en-meme-temps.md`.

| | |
|---|---|
| **Fait** | un **atelier** par session — rang pris au premier port libre, qui dérive le port, la base, le coin de Redis et les dossiers bâtis (`scripts/_atelier.ts`) |
| **Fait** | la base d'un atelier neuf se crée seule, avec ses droits et ses migrations (`scripts/preparer-atelier.ts`) |
| **Fait** | un **dossier de travail** par session : `npm run sessions:preparer 5` |
| **Fait** | l'étape « Connexion derrière un proxy » cesse d'échouer en silence — elle lançait le banc par `npm` à travers un shell, qui avalait tout : le banc ne démarrait pas |
| **Mesuré** | deux batteries en même temps, deux dossiers, ateliers 1 et 2 : **303/321** suites base chacune, sans se toucher |
| **Corrigé** | `main` ne compilait plus à neuf : MON `git add scripts/` avait emporté 527 lignes du travail en cours d'une session voisine. Rendu par `9c34d4f0`, sans rien changer sur le disque |
| **Ouvert** | cinq batteries simultanées ne tiennent pas sur la machine : deux suffisent à faire tomber un serveur de développement |

## FAIT : deux mots du planning qu'il ne comprenait pas (7 septembre 2026)

Ses deux remarques, à quelques minutes : « que veut dire 1 chez le client ? » et
« comment savoir qu'il faut cliquer sur quelqu'un pas là ? ».

Choix sur planche (`appli/deux-mots-du-planning.html`) : **1 = B, 2 = A**. La
poignée écrit le titre exact de la liste qu'elle ouvre ; le geste d'absence
devient une pastille, comme tous les autres gestes de cette feuille.

**Le second défaut rendait invisible une fonction livrée la veille** (§267), et
la suite qui l'éprouvait était verte : elle visait le `data-atlas`, pas
l'allure. Elle mesure désormais le cerne. Décisions : `ARCHITECTURE.md` §274.

---

## FAIT : revenir au planning quand on en vient (7 septembre 2026)

Son signalement : depuis la feuille du planning, ouvrir le devis parti, la
facture ou la fiche client puis toucher la flèche déposait sur **l'accueil**.
Les trois écrans portaient une flèche écrite en dur — juste tant que seules les
listes y menaient. La feuille du 4 septembre leur a ouvert une seconde entrée
sans que la sortie l'apprenne.

La provenance voyage dans `?de=`, validée par égalité contre le planning de CE
chantier (`src/lib/retour-au-planning.ts`) — le motif de la fiche client depuis
le 31 août, pas un second mécanisme. **Sans provenance reconnue, rien ne
change :** chaque écran retrouve la destination qu'il avait.

**Reste ouvert :** le devis PAS ENCORE parti garde sa flèche vers la fiche
client (sa règle du 31 août). Décisions : `ARCHITECTURE.md` §273.

---

### « Devis & factures » coupé en quatre, et trois messages (7 septembre 2026)

## FAIT : le devis qui ne partait pas (7 septembre 2026)

| | |
|---|---|
| **Ce qui le bloquait** | `WinAnsi cannot encode "⌀"` — les polices d'un PDF ne connaissent que 224 caractères, et un seul manquant fait échouer le document ENTIER |
| **Corrigé comment** | à l'entrée du papier, une fois pour toutes (`src/lib/texte-pdf.ts`), et non par une troisième rustine : les deux caractères précédents avaient été réparés un par un, et le quatrième serait venu d'une dictée |
| **Ce qui ne bouge PAS** | le ⌀ reste partout dans le produit — sa demande du jour. Seul le PDF reçoit un Ø, le même rond barré |
| **La hauteur** | demandée sur l'ARBRE, plus sur la fente. Elle change de ligne, elle ne disparaît pas : sans elle, la fente n'a plus de case dans sa grille |
| **Son libellé ampué** | « Fente du gros bois de m de haut » : sa réponse était bien enregistrée, c'est le nettoyage du libellé client qui retirait le nombre en gardant sa phrase |
| **Le ⌀ étendu** | il s'écrit maintenant partout où un nombre EST un diamètre — libellé du devis client et cases de grilles —, sa règle du jour. Atlas les LISAIT déjà ainsi depuis le 31 août (§279) |
| **Les contrôles** | `test-texte-pdf` (neuf, il compose SON devis avec le ⌀), `test-questions-chiffrage`, `test-libelle-client` |
| **État** | **pas sur `main`** — batterie complète non jouée, son feu vert attendu |

---

## FAIT : « Monsieur » va sur la pastille, plus dans le nom (7 septembre 2026)

| | |
|---|---|
| **Son constat** | il dicte « monsieur Ludovic », la case du nom porte « Monsieur Ludovic » |
| **Ce qui change** | le mot est retiré du nom et **sélectionne la pastille** « Mr » ou « Mme » au-dessus. Le nom reste nu |
| **« Docteur », « Maître »** | **partent aussi — sa décision du jour même**, après que je lui ai livré l'inverse et dit le prix : aucune pastille ne les porte, donc le document écrira « Mr. Rivière ». *« Seulement les noms de famille ! »* |
| **Ce qui n'est jamais écrasé** | une pastille qu'il a touchée, et tout champ déjà saisi. La pastille ne dépend pas du nom : « Monsieur, 06 79… » l'allume quand même |
| **Sorti de l'écran** | la règle de remplissage est une fonction pure (`champsARemplir`) — elle n'était éprouvable nulle part tant qu'elle vivait dans des `setState` |
| **Les contrôles** | `test-civilite` (9 cas neufs), `test-coordonnees-dictees` (8 cas neufs). Les deux rougissent quand on retire le détachement — et l'un d'eux a attrapé « Maître » découpé à « Ma » |
| **NON ÉPROUVÉ ICI** | le parcours **micro compris** : pas de clé de transcription sur ce poste. À essayer sur son espace |

`ARCHITECTURE.md` §268 · `docs/lot-civilite-dictee.md`

---

## FAIT : fermer un jour depuis le planning (6 septembre 2026)

| | |
|---|---|
| **Le geste** | toucher un jour, toucher « Je ne suis pas là ». Avec des salariés, Atlas demande **qui**, par son nom. Se défait du même geste. Un jour passé ne se ferme pas |
| **Ce qui n'a PAS été ajouté** | aucune seconde façon de fermer un jour : la même ligne que l'écran des Réglages, le même calcul. **Aucune migration, aucune action serveur neuve** |
| **Corrigé auprès du patron** | je lui avais dit que les absences ne bloquaient pas les dates de ses clients — **c'était faux**, elles les bloquent depuis le 14 août. Le lot a été re-cadré en raccourci |
| **Vu à la capture** | le geste, posé en bas de la carte, tombait derrière le tiroir du bas et les noms étaient coupés. Remonté sous la date du jour |
| **Le contrôle** | `test-pas-la-ce-jour-e2e` — mesure l'atteignabilité, pas la présence ; rougit sur quatre cas quand on retire le geste ; rend la base comme il l'a trouvée |

---

## FAIT : « Mon entreprise », et la barre écrite trois fois (6 septembre 2026)

**Quatrième des six lots de la reprise des Réglages.**

| | |
|---|---|
| **Trouvé** | la barre d'enregistrement était écrite **trois fois** — le correctif du lot 3 n'avait atteint qu'un écran sur trois. Et la périodicité de TVA n'avait **jamais rejoint** son régime, malgré le commentaire du 14 août qui l'affirme |
| **Fait** | une seule barre, `src/components/atlas/BarreEnregistrer.tsx`, employée par « Devis & factures », « Mon entreprise » et « Mon compte » ; la périodicité posée sous le régime, en enfant ; son intertitre en doublon retiré |
| **Mesuré** | écart entre les deux moitiés de la TVA : **740 → 312 px** · hauteur de l'écran : **2 199 → 2 177 px** (plus court) |
| **Le contrôle** | `test-barre-enregistrer-e2e` parcourt les trois écrans et rougit sur les trois quand on lui remet le défaut |
| **Signalé, non corrigé** | `CompteClient` et `IdentiteClient` gardent deux façons de dire « ce qui reste à enregistrer » |

---

## FAIT (à moitié, et c'est voulu) : lire au soleil (6 septembre 2026)

Proposé et accepté le même jour, planche en main
(`appli/lire-au-soleil.html`).

| | |
|---|---|
| **Le constat** | le texte secondaire s'écrivait en 9,5 et 11,5 px dans un gris à **2,85–3,59** de contraste sur les six chartes claires (la norme demande 4,5). 525 emplois dans `src/` |
| **Fait — la taille** | `libelleCaps` 9,5 → **11 px**, `texteSituation` 11,5 → **13 px**. C'est un jeton : **toute l'application** |
| **Fait — la couleur** | `muted` → `inkSoft` pour ce qui se lit : **82 emplois, Réglages seulement** |
| **Reste** | la couleur hors des Réglages — accueil, planning, terminés, devis, facture, fiche client, Paysage. **Écran par écran, quand on y touche**, jamais en balayage |
| **Le coût, mesuré** | +0,6 % (sommaire) · +2,5 % (Mon entreprise) · +5,7 % (Devis & factures) · 0 (accueil) |
| **NON touché** | sa palette, le texte principal, et les trois choses du lot 3 |

---

## FAIT : « Devis & factures » (6 septembre 2026)

**Troisième des six lots de la reprise des Réglages.** L'écran le plus long de
l'application.

| | |
|---|---|
| **Mesuré avant** | 4 237 px · 6,4 écrans · 589 mots · 39 choses à toucher · **272 px lisibles sur 664** pendant qu'on règle l'allure |
| **Corrigé** | la barre d'enregistrement n'est plus permanente — elle coupait « Moyens de paiement acceptés » et son interrupteur dès la première fenêtre ; « Ce que votre devis dira » remonté sous les réglages qu'il résume (il était 3 000 px plus bas) |
| **Mesuré après** | 4 117 px · 6,20 écrans · **357 px lisibles** · 5 réglages entiers sur la première fenêtre au lieu de 3 et demi |
| **Ajouté** | `test-barre-enregistrer-e2e` — et un troisième cas RETIRÉ plutôt que livré vert, parce qu'il ne pouvait rien mesurer |
| **NON touché, et c'est le point** | rien n'est sorti de l'écran : l'allure, le message, l'aperçu collé et le numéro y sont par ses décisions des 23, 25 et 26 août |
| **Posé à lui, sans réponse** | faut-il couper cet écran ? Ses décisions datent d'un écran à deux blocs ; il en porte six |

---

## FAIT : l'en-tête unique des Réglages (6 septembre 2026)

**Deuxième des six lots de la reprise des Réglages.**

| | |
|---|---|
| **Fait** | `agenda`, `prix`, `prix/mesures` et `vocabulaire` passent à `EnTeteEcran` — titre 32 → **36 px**, surtitre doré remis SOUS le titre comme il l'a demandé le 26 août, **bouton de l'assistant rendu** ; les cinq blocs de contenu passent au rail de 26 px |
| **Renommé** | `/reglages/vocabulaire` s'appelle **« Mon vocabulaire »** : à 36 px, l'ancien titre se cassait en deux lignes sous la pastille de l'assistant |
| **Mesuré** | les quatre écrans **et deux témoins** : 36 px, une ligne, assistant présent, doré sous le titre — `scripts/capture-entetes-reglages.mts` |
| **Retourné** | `test-vocabulaire-editeur-e2e` visait la phrase renommée ; il vise l'adresse du lien |
| **Vu et NON corrigé** | « Mon agenda » demande un identifiant OAuth sur `console.cloud.google.com` — lot 5, et c'est le patron qui tranche |

---

## FAIT : le sommaire des réglages (6 septembre 2026)

**Premier des six lots de la reprise des Réglages** — la plus grosse zone jamais
retravaillée (11 810 lignes sous `src/app/reglages`, un sommaire et quatorze
écrans). Ouverte par sa consigne du 5 septembre 2026, désormais dans
`PRODUCT.md` : *« la plupart des patrons qui vont utiliser l'app sont des vieux
qui ont du mal à se servir de leur téléphone »*.

| | |
|---|---|
| **Fait** | les douze lignes d'explication retirées ; quatre libellés corrigés (Intégrations → **Mon agenda**, Sécurité & données → **Mes données**, Connexion → **Mot de passe**, Apparence → **Couleurs**) ; nom de rubrique 17 → 19 px ; intertitres et phrase du salarié passés de `muted` à `inkSoft` ; l'icône d'agenda a remplacé la pièce de puzzle |
| **Mesuré** | 1 310 → **1 145 px** de haut · 6 → **8** rubriques sans défiler · lignes de 56-84 → **56 px partout** · 89 → **30** mots |
| **Tranché à sa demande** | « Moins de mots » (§23, 19 août) : oui, les douze partent — codé. Planche 96, écran Équipe : **proposition C** — PAS codé, c'est le lot 6 |
| **Refusé** | renommer « Tarifs & catalogue » et « Devis & factures » (ses mots, justes, onze suites les lisent) ; serrer les lignes sous 56 px |
| **Pas obtenu, et dit** | l'écran ne tient toujours pas en une fenêtre de 664 px, et ne le tiendra pas |

**Reste des Réglages :** cinq lots, listés dans `HANDOVER.md`.

**Fusionné avec `main` après avoir remisé — non jeté — le travail en cours
d'une session voisine.** Voir `HANDOVER.md` et `TODO.md`.
---

## FAIT : la fiche client n'a plus qu'un visage (5 septembre 2026)

**Sa remarque :** *« ce n'est pas la même que lorsque j'ai cliqué sur nouveau
chantier […] la note vocale a changé. »*

| | |
|---|---|
| **fait** | la fiche client porte l'objet de la DICTÉE à la création comme au retour du devis (§261) |
| **fait** | elle ne disparaît plus quelques jours après, quand l'audio est purgé |
| **fait** | devant une note déjà là, l'invite « Appuyez et décrivez le chantier » se tait |

**Ce que cela coûte, et il le saura :** écouter et retirer la note se font
sur l'écran **Note vocale**, plus sur la fiche client.

**Tenu par** `scripts/test-fiche-client-un-seul-visage-e2e.ts`, vu rouge sur la
version d'avant.

---

## FAIT (code) : relire sa dictée — transcription et informations (5 septembre 2026)

Les deux derniers écrans du trajet `chantier → terminé` qui n'avaient jamais été
repris. Trois défauts de FORME, aucun de calcul : un échec de transcription
avait l'allure d'une transcription réussie ; la proposition et les vraies cases
portaient les mêmes mots avec les deux mêmes tons échangés ; l'or qui écrit un
mot tenait 2,77 de contraste. Détail et verdicts :
`docs/lot-relire-sa-dictee.md`. Planche retenue par le patron
(`appli/relire-sa-dictee.html`) : **« un seul à la fois »**.

**Le code est fait, la vérification ne l'est pas** : batterie complète, suites
base, suites bout-en-bout et captures restent dues — une autre de ses sessions
tenait le port 3000 et le même dossier (`TODO.md`).

Le trajet `chantier → terminé` est désormais repris de bout en bout.

## FAIT : l'audit de santé, et les cinq corrections qui en sortent (5 septembre 2026)

Premier passage du skill `atlas-code-health` (lecture seule) sur 1 857 fichiers,
puis le lot qui en découle. Sa réponse : *« oui espace le partout et fait les 4 »*.

| | |
|---|---|
| **la visionneuse de photos se voit sur les 8 chartes** | elle était à **1,09 / 1,12** de contraste sur Nuit et Sylve — croix et « Retirer » invisibles. Jeton neuf `orSurEncre` : les six claires gardent `#b98b47` au caractère près |
| **le numéro du client se lit espacé sur sa fiche** | `numeroLisible` n'avait qu'un appelant depuis le 12 août ; elle en a deux |
| **deux migrations ne peuvent plus prendre le même numéro** | `scripts/test-numeros-migrations.ts`. Onze doublons existent déjà, inscrits, **non renommables** |
| **cinq exports morts retirés** | dont `reservéAuPatron`, qui promettait une garde qu'elle n'assurait pas — aucun trou ouvert ni comblé, la garde est ailleurs |
| **quatorze contrôles de maquettes rejoignent la chaîne** | joués un par un avant : 13 verts, 1 vert mais lent, 1 rouge laissé dehors |

**Ce que j'ai dit et qui était faux, corrigé noir sur blanc :** `estPort` n'était
pas un oubli de validation (Zod le couvre à l'entrée), et « quinze contrôles
jamais joués » était à côté — **rien ne lance `verifier:maquette`**, ni la CI ni
la batterie. Le vrai défaut est d'un cran au-dessus, et il reste ouvert.

**Mesuré :** `tsc` 0, `lint` 0 erreur, neuf suites vertes dont la neuve.
**La batterie complète n'est PAS jouée** — il demande à être prévenu avant, et
une autre de ses sessions écrivait dans le même dossier.

Détail : `ARCHITECTURE.md` §259 · retour au patron : `docs/lot-audit-de-sante.md`.
Ce qui reste dû est dans `TODO.md`, en tête.

## FAIT (à moitié) : l'écran des prix (5 septembre 2026)

**Le code est écrit et les contrôles rapides sont verts ; la batterie complète,
la suite navigateur et les captures ne sont PAS jouées.** Il a demandé à être
prévenu avant toute batterie — ses sessions partagent le dossier —, et aucun
serveur ne répondait sur le port 3000.

| | |
|---|---|
| la case du montant garde la **virgule** française | `PrixClient.tsx` consomme `montantEcrivable` ; le `type="number"` qui écrivait zéro est parti |
| « à chiffrer » se **voit** et se **compte** | son choix « la B » sur planche, avec `ligneAttendSonPrix` — pas de seconde règle |
| le refus **emmène le doigt** sur la case | `/reglages` réservé au cas « aucune ligne » |
| `orTexte` | un or lisible quand il porte un mot (`ARCHITECTURE.md` §257) |

Détail et chiffres : `docs/lot-ecran-des-prix.md`. Ce qui reste dû est dans
`TODO.md`, en tête.

## FAIT : le devis, le premier arrêt (4 septembre 2026, soir)

L'écran où il relit ce qu'il engage. `ARCHITECTURE.md` §256,
`docs/lot-devis-le-premier-arret.md`.

| | |
|---|---|
| **Fait** | le refus « à chiffrer » remonte **avant** la feuille des dates : il nomme la ligne et ouvre son champ, au lieu de laisser choisir une date pour refuser au bout (`DevisCompletClient.tsx`) |
| **Fait** | les neuf couleurs écrites en clair suivent la charte — le voile de saisie était invisible sur Nuit et Sylve, et c'est le seul signe qu'on écrit dans ces champs sans cadre |
| **Fait** | 299 lignes de champs sorties dans `ChampsDuDevis.tsx`, à comportement identique |
| **Fait** | « Choisir la date » était au bout de **2,59 hauteurs d'écran** ; il a choisi **la B** sur `appli/devis-le-premier-arret.html`, et la barre collée est codée — 648 px d'une fenêtre de 664, à toute hauteur |
| **Mesuré** | base **300/310** et navigateur **70/127** : aucun rouge n'est de ce lot, vérifié en rejouant cinq suites tombées avec ET sans le lot (0/5 des deux côtés) |
| **Corrigé le 5 septembre** | la barre d'onglets couvrait bien son bouton — mais seulement quand on arrive sur le devis EN APPUYANT sur un lien : la mise en page racine n'est pas rejouée. À son adresse, aucune barre : sa mesure et la suite disaient vrai toutes les deux. Règle descendue dans `src/lib/ecrans-sans-navigation.ts`, appelée des deux côtés (`ARCHITECTURE.md` §258). Ce qui était faux dans mon annonce du 4 : « aussi sur les pages publiques du client », et surtout de l'avoir déduit sans regarder l'écran |

## FAIT : la facture, le second arrêt (4 septembre 2026)

Le dernier écran avant que l'argent parte n'était jamais passé par une revue.

| | |
|---|---|
| **Fait** | un devis renvoyé après la fin de chantier atteint enfin la facture — l'écran le nomme, avec sa version, et porte le geste qui rattrape (`src/lib/facture-face-au-devis.ts`) |
| | le devis qui fait foi est la dernière version **envoyée** : un chantier dont la v2 traînait en brouillon n'est plus refusé à tort |
| | le total se recompose à la main — prix accordé au client et un taux par catégorie, comme sur le papier |
| | la page que son client ouvre suit l'allure de SES documents ; sans réglage, elle est celle d'aujourd'hui au pixel près |
| **Mesuré, puis tranché par lui** | « Envoyer la facture » finit **287 px sous le pli** à 390 × 664 — *« on laisse et on descend comme aujourd'hui »*. Le resserrage ne rendrait qu'une soixantaine de pixels |
| **Tranché aussi** | les travaux en plus n'auront **aucun champ de trace** — « la A », sa deuxième réponse dans le même sens |
| **Fait le soir même** | l'allure se **fige à l'émission** (migration 0074) : une facture partie ne change plus d'aspect, quoi qu'il règle ensuite |
| **Éprouvé le soir même** | l'immuabilité d'une facture émise tient **dans tous les sens** (dépôt, SQL brut, aspect et montant) et a désormais son contrôle, qui sait échouer |

Détail : `ARCHITECTURE.md` §255 et `docs/facture-impeccable.md`.

---

## FAIT : la fiche du chantier est retirée (4 septembre 2026)

**Sa décision, prise deux fois** — 21 août : *« la fiche chantier, on la
supprime pour de bon »* ; 1er septembre, avec sa raison : *« toutes ces infos
sont déjà sur cette page — ça fait des doublons si on garde l'autre. »*

L'adresse `/chantiers/[id]` existe encore et **ne montre plus rien** : elle
redirige là où le travail s'est arrêté. Un signet, un lien profond, une
notification déjà partie la portent — un 404 les punirait d'avoir eu raison.

| Ce qui y menait | Mène à |
|---|---|
| photos, dictée | la fiche client, où la pellicule et l'anneau vivent |
| une date à poser | le planning |
| **la date est posée** | **le planning sur SA JOURNÉE**, portes levées — sa réponse du jour |
| les cinq flèches de retour | la liste des chantiers, comme la fiche elle-même |

**Ce que ce retrait a coûté, et qui est écrit :** « Sans date » et « En attente
du client » n'avaient aucun lien vers le chantier — elles portent désormais le
même chevron que les journées ; et plus aucun écran n'ouvre `/clients/[id]`
depuis un chantier, question laissée à son arbitrage (`TODO.md`).

Raisons : `ARCHITECTURE.md` §254. Retour au patron :
`docs/retirer-la-fiche-du-chantier.md`.

---

## FAIT : la feuille « Envoyer à … », passée au peigne (4 septembre 2026)

Sa demande : une passe complète sur la feuille du premier arrêt du parcours, dans
tous ses états. Maquette d'abord (planche 102), puis sa réponse — *« 1 à 7
fais-les, et le 8 je choisis la B »*.

| | |
|---|---|
| **fait** | les sept défauts réparés, plus le repli de la durée : `ChoixCanal` au lieu des capsules recopiées, une porte au devis vide, le refus en `colors.alert`, l'encre douce sur les phrases qui portent du sens, le libellé d'attente de même largeur, le pied collé en bas, la fiche du jour allégée |
| **outil** | `scripts/voir-envoi-au-client.mts` — onze états à 390 × 664, pour la charte qu'on lui donne |
| **gardé par** | `scripts/test-feuille-envoi-lisible-e2e.ts` (vu rouge) et `scripts/verifier-maquette-feuille-qui-envoie.mts` (vu rouge) |
| **le pourquoi** | `ARCHITECTURE.md` §252 · retour au patron : `docs/lot-feuille-qui-envoie.md` |
| **reste ouvert, pour lui** | le jeton `colors.muted` sous 4,5 sur six chartes dans toute l'application ; le bouton principal éteint, illisible sur les dix-sept écrans de `PrimaryButton` |

## FAIT : le vert des boutons, partout (4 septembre 2026)

Sa remarque : *« j'avais demandé à changer tous les boutons en vert clair, or si
tu regardes la page terminé ils n'ont pas changé — et vérifie s'il n'y a pas le
problème ailleurs »*. Treize boutons manquaient (`ARCHITECTURE.md` §251).

| | |
|---|---|
| **fait** | treize boutons passent à `colors.plein`, dont les deux onglets et la capsule de « Terminés » |
| **fait** | le galet est retiré — *« oui, vert clair partout »*, sa décision du jour. Une seule matière pour ce qu'on appuie |
| **fait** | `test-boutons-pleins` prend le sens inverse : tout aplat de `rust` doit être déclaré avec sa raison |
| **fait** | le rond d'envoi de l'arrosage n'écrit plus son mot en `#FFFFFF` (illisible sur Nuit et Sylve) |
| **fait** | « Avant de commencer », le premier écran d'un artisan, revient dans la charte — il était illisible sur Nuit |
| **reste** | trois détails de forme sur ce même écran, sans conséquence (`TODO.md`) |

---

## FAIT : le calendrier du client monte du bas (4 septembre 2026)

Sa réponse A, codée. La page du client garde ses 664 px quand la
contre-proposition s'ouvre — elle en faisait 990 (`ARCHITECTURE.md` §249).

| | |
|---|---|
| **fait** | le calendrier monte par-dessus, la page derrière ne bouge plus |
| **fait** | le contrôle du pli ouvre enfin la feuille qu'il annonçait |
| **reste** | avec une date à moins de 14 jours, la case de rétractation porte la page à 790 px — deux arbitrages, à lui |
| **tranché** | non : la page du client garde ses couleurs, il l'a dit le 4 septembre (§248) |

---

## FAIT : le devis, de la dictée à l'écran du client (3 septembre 2026)

Trois défauts réparés, un mesuré et rendu au patron, un constat posé.

| | |
|---|---|
| **fait** | l'attente du devis reconnaît l'arrêt d'avant-chiffrage, et son témoin est celui de l'écran (§244) |
| **fait** | les dates d'un envoi sont validées AVANT que le devis soit figé, et le refus nomme le bon bord (§245) |
| **fait** | « parti chez votre client » se vérifie au lieu de se déduire du statut |
| **fait** | « Envoyer le devis » ne s'éteint plus sans un mot (§246) |
| **mesuré, non corrigé** | l'écran du client déborde dès que le calendrier s'ouvre — 990 px pour 664 (§247). Trois formes lui sont soumises |
| **constaté, non corrigé** | sa page et son PDF ne portent pas la même identité (§248) |

**Deux réponses l'attendent** sur
https://florianmarrins0978-svg.github.io/Atlas-app/ecran-de-son-client.html —
rien ne se code avant.

**Ce qui reste vrai et ne doit pas être rouvert :** la panne du « 96 s » n'a
jamais été reproduite sur un poste de développement. Ce qui est réparé, c'est
l'impossibilité d'en sortir ; la cause première — une réponse d'action serveur
perdue — reste à observer sur son espace.

---

## FAIT : le planning — la journée s'ouvre dans le mois (3 septembre 2026)

**Sa validation :** *« je valide la maquette que tu as faite pour la page
planning, code-moi exactement cette maquette pour mon appli ! »* L'écran est
**codé et éprouvé** ; ce qui suit décrit ce qui est en place.

| Ce qui est en place | Où |
|---|---|
| la fiche d'une journée se déplie DANS le mois, sous sa semaine | `MoisCharge.tsx`, prop `volet` |
| la semaine lue est teintée dans le mois | `MoisCharge.tsx`, prop `semaineLue` |
| « Déplacer » / « Retirer » : une rangée par chantier | `PlanningClient.tsx`, `actes-chantier` |
| la commune sous la durée, des deux côtés | `src/lib/commune-adresse.ts` |
| « Sans date » + « En attente » + annulation dans un tiroir bas | `PlanningClient.tsx`, `TiroirDuBas` |
| `scrollIntoView` supprimé | la fiche naît sous le doigt |

**L'écran d'envoi ne bouge pas** : il emploie le même `MoisCharge` sans passer
les deux nouvelles options, et rend exactement ce qu'il rendait.

**Un point de la maquette a été refusé** — « toucher un nom dans les planifiés
remonte au mois » : cela ferait défiler la page sous son doigt, sa plainte du
22 août 2026. Détail : `ARCHITECTURE.md` §243, `docs/planning-verdict.md`.

---

## FAIT : la liste de ses clients — planche retenue, puis codée (3 septembre 2026)

**Son verdict, le soir même :** *« tu peux coder exactement cette maquette »*.
L'écran est donc **codé et éprouvé** ; ce qui suit décrit ce qui est en place.

**La planche reste** — `appli/vos-clients.html`, liée depuis `appli/essais.html` et
`docs/maquettes/index.html`. Adresse à lui donner **entière** :
`https://florianmarrins0978-svg.github.io/Atlas-app/vos-clients.html`

**Ce que la planche démontre, et qui n'était pas su :** sur **quatre clients
nommés Martins**, la liste d'aujourd'hui n'affiche rien qui les distingue — la
deuxième ligne porte « 5 chantiers · 3 200,00 € facturés » pour tous. La
proposition y met **le lieu**.

**Rien n'est inventé.** Les cinq informations d'une ligne existent :

| | |
|---|---|
| le nom | `clients.nom` |
| le lieu | `clients.adresse` — colonne présente, **que la liste ne charge pas** |
| les chantiers | compté (`fiche.chantiers`) |
| ce qui reste dû | `resteDu()` |
| la date du dernier chantier | `dernierJour` — **déjà calculé par `listerFichesClients`, jamais transmis à l'écran** |

**Le reste de la proposition :** le montant dû passe de 9,5 px en capitales à
16 px à côté du nom ; la liste **annonce son ordre** par bandes de mois (elle
était déjà rangée du plus récent au plus ancien, sans le dire) ; le compte
remonte dans l'en-tête et suit la recherche ; le gris secondaire passe de
`muted` à `inkSoft` — **3,32 de contraste contre 8,04**.

**TRANCHÉ PAR LUI :** le total facturé par client quitte la ligne. Le prix lui
avait été dit avant qu'on code — depuis l'allègement de la fiche le 2 septembre,
ce total ne se lit plus nulle part ailleurs — et il a répondu « code exactement
cette maquette ». **C'est la seule chose que ce lot retire.**

**Deux réparations que seule la capture a montrées :** la ligne du compte garde
sa place quand la recherche ne trouve rien (sinon le champ de saisie remontait
de 24 px sous le doigt à chaque frappe infructueuse), et la barre de recherche
est collante.

**LEVÉE, l'alerte de 18 h 55 :** une session voisine avait vu dans l'arbre de
travail des modifications non commises de `src/app/clients/`, de
`fiche-client.ts` et de `recherche-client.ts`, plus deux fichiers neufs, et
avait eu raison de ne pas les livrer sans savoir d'où elles venaient. **C'était
ce lot-ci, en cours d'écriture** — il est désormais commité en entier. Il n'y a
pas deux implémentations.

**Ce qu'une nouvelle conversation doit en tirer, et qui reste vrai :** avant
d'ouvrir un lot sur cet écran, `git log -- src/app/clients/`, et `CLAUDE.md`
§6 point A — regarder les autres branches AVANT d'écrire. Deux sessions ont déjà
codé la même chose le 23 août ; ce soir-là, deux ont failli recommencer.

### Ce que le lot a mis en place

| | |
|---|---|
| `src/lib/bandes-clients.ts` | la bande d'un client, et le regroupement — règle pure, sans base ni écran |
| `src/lib/recherche-client.ts` | `normaliserCaractere` et `morceauxSurlignes`, pour marquer ce qui répond à la frappe |
| `src/lib/jour.ts` | `moisDuJour` — **une seule table de mois dans le dépôt** |
| `fiche-client.ts` | `adresse` chargée et rendue par `listerFichesClients` |
| `src/app/clients/` | l'écran : fournisseur, compte animé, barre collante, bandes, ligne à deux blocs |
| `globals.css` | la couleur de la plage « Chercher un client » — un style en ligne ne vise pas un pseudo-élément |
| suites | `test-bandes-clients.ts` (neuve, 12 cas), `test-recherche-client.ts` (+7), `test-liste-clients.ts` (+1), `test-recherche-client-e2e.ts` (repères `data-atlas`, +5 cas) |

**Au passage, deux défauts du sommaire :** le premier essai d'`essais.html`
n'avait **pas de balise de fin** — le lien avalait le titre de famille suivant —,
et les **141 flèches décoratives** de `docs/maquettes/index.html` sont
retirées (sa règle du 25 août ; `test-aucune-fleche.ts` ne parcourt que
`src/`, il ne pouvait pas les voir).

---

## FAIT : les boutons verts portent le vert de sa note vocale, à plat (3 septembre 2026)

*Son verdict, après cinq déclinaisons sur `appli/boutons-verts.html` : « verdict
la D à plat sans brillant, donc tout ce qui est bouton cliquable tu remplaces
par la D — même pour le planning, le choix des noms des équipes (Julien,
Antoine) qui était en vert foncé », puis « ne fais pas de bricolage, remplace
correctement les lignes de code, ne fais pas de pansement », puis « ne touche
pas à la note vocale par contre ».*

Le chemin dans le code : un jeton nommé, `colors.plein`, posé par l'écran
lui-même. Il remplace le calque `--atlas-plein-fond` — un `background-image`
peint par-dessus les fonds en ligne, supprimé avec sa cause. Le pourquoi entier
est dans `ARCHITECTURE.md` §239.

| | |
|---|---|
| la couleur | `#7d9a6d` sur Origine ; les sept autres chartes gardent leur accent |
| ce qui a bougé | `design-tokens.ts`, `chartes.ts`, `globals.css`, et quarante-six aplats de boutons |
| la garde | `npx tsx scripts/test-boutons-pleins.ts` — 10 s, sans base ni navigateur |
| ce que ça coûte | la crème tient **2,97** de contraste sur ce vert (2,55 sous le doigt), là où il en faudrait 4,5. **Il l'a vu écrit en rouge sous chaque bouton avant de trancher** |

**Ce qui n'est PAS passé au vert sauge :** la note vocale (sa consigne du jour),
les capsules de « Terminés » qui portent le galet, le carré d'état du planning,
l'interrupteur de la fiche paysage, et `rust` lui-même — il teinte des textes,
des icônes et des liserés.

**S'il trouve le mot pâle en plein soleil**, ce qui reste à sa main sans toucher
à sa couleur : passer les lettres à l'encre plutôt qu'à la crème — #1c1c1a sur
#7d9a6d tient **5,46**. Ne pas le faire sans lui.

**La planche reste** (`appli/boutons-verts.html`, ses cinq états), gardée par
`appli/tests/essai-boutons-verts.mjs` : toute correction du bouton passera
d'abord par elle.

## FAIT : « Terminés » — le calme, et le galet (2 septembre 2026)

> **Le galet a été retiré le 4 septembre 2026**, à sa demande : *« oui, vert
> clair partout »*. Le **calme** reste ; la matière est de l'histoire.

*Ses deux choix, faits sur planches : « code moi la A le calme avec la 4 le
galet », puis « code l'idée du galet aussi pour le bouton Tout et À facturer ».*

| | |
|---|---|
| les planches | `appli/termines-elegance.html` · `appli/facturer-note-vocale.html` |
| l'écran | `src/app/termines/ListeTermines.tsx` · `src/app/termines/page.tsx` |
| la matière | `.atlas-galet` — **retirée le 4 septembre 2026** (`ARCHITECTURE.md` §251) |
| la garde | `test-galet.ts` — supprimé avec elle ; `scripts/test-boutons-pleins.ts` a pris le relais |
| le pourquoi | `ARCHITECTURE.md` §235 et §236 |

**Le calme :** les montants se posent sur la ligne de base du nom au lieu d'être
centrés sur la rangée (une colonne, enfin) ; le nom du mois passe de 21 à 26 px ;
les onglets à 44 px ; la carte de TVA respire de 20 px. La ligne d'état quitte
l'or et le gris — 2,8 et 3,4 de contraste — pour l'encre douce, à 8,0.

**Le galet :** la capsule « À facturer » et l'onglet actif prennent le vert, l'or
et l'ombre de la note vocale, avec un dégradé qui suit le grand axe et un seul
filet. La matière est **fixe sur les huit chartes**, comme celle du micro.

**Ce qui n'est PAS codé, et c'est son choix :** les propositions B (la plaque
sous le mois) et C (la colonne d'euros dans « À facturer ») restent dessinées.

**Ce qui reste ouvert :** « 3 à facturer · 10 facturés » compte tous les mois —
sa demande du 23 août — mais s'affiche sous le nom d'un mois précis, et ne bouge
pas quand on recule. Posé sur la planche, pas tranché.

## FAIT : l'accueil respire (2 septembre 2026)

Ses trois chiffres : **44 px** au-dessus du titre (au lieu de 34), titre à
**40 px** (au lieu de 36), **21 px** entre deux chantiers (au lieu de 17).
*« Par contre ne touche à rien d'autre »* — le bouton « Créer un devis » reste
où il est, sous le titre et au-dessus de « En cours ».

**La typographie ne change pas.** Trois identités lui ont été montrées sur cet
écran ; il garde Georgia et la police du téléphone. Aucune police n'est chargée
dans Atlas, et c'est délibéré.

---

## FAIT : la fiche client en registres (2 septembre 2026)

**Son feu vert, après avoir manipulé la maquette :** *« c'est très bien, code
exactement ce que tu viens de me faire comme maquette »*. Deux allers-retours
l'ont précédée, et il a corrigé deux de mes choix : le « Client » reste **doré**
et repasse **au-dessus** du nom ; la suppression garde le style discret et sa
fenêtre de prévention.

Ce que l'écran fait maintenant :

| | |
|---|---|
| l'en-tête | « CLIENT » doré au-dessus du nom, nom à **40 px**, adresse et téléphone en bas de casse |
| la dernière prestation | l'étiquette en capitales grises, **son contenu en serif encre pleine** |
| le dossier | **trois onglets** — Devis · Factures · Fiches — et un trait d'or qui glisse |
| une pièce | une ligne pleine largeur : numéro en serif à gauche, date à droite, chevron |
| un appui | inchangé — Enregistrer · Ouvrir · Partager (sa proposition C du 21 août) |
| supprimer | une ligne en capitales, puis la feuille de prévention du 27 août, refaite en filets |

**Ce que ça retire, et il a été prévenu :** on ne voit plus les trois catégories
d'un seul coup d'œil. C'est le prix des 118 px de colonne qui coupaient les
numéros de devis.

**Aucune règle métier n'a bougé** : ni les catégories, ni leur ordre du 20 août,
ni le tri, ni les trois choix d'un appui, ni les trois temps de la suppression.

**Un défaut d'outillage corrigé au passage :** `npm run verifier:avant-livraison`
rendait ses neuf étapes en échec en une seconde sous Windows — `spawnSync` n'y
sait pas lancer `npm`. La batterie tourne maintenant sur cette machine.

Détail : `docs/fiche-client-en-registres.md`, `ARCHITECTURE.md` §232.

## FAIT : la fiche client tient dans un écran, centrée (1ᵉʳ sept. 2026)

Sa demande : une seule page, centrée, sans marge excessive. La page faisait
933 px pour 844 de fenêtre — 272 px de réserve en bas pour une barre de 48.

Désormais **0 px de débordement** sur ses tailles d'iPhone, contenu centré.
Mesuré par `scripts/capture-fiche-client-hauteur.mts`, gardé par
`test-fiche-client-e2e` (qui sait rougir).

## FAIT : plusieurs TVA sur un même devis (1ᵉʳ sept. 2026)

**Sa question :** *« si j'ai de la main d'œuvre TVA à 20 et des plantes TVA à
10, je peux avoir deux TVA différentes ? »* Le devis n'en portait qu'une.

**Le taux ne se pose PAS ligne par ligne** — il l'a tranché contre la première
proposition : *« j'appuie sur ajouter une TVA, une catégorie s'ajoute et là je
mets toutes mes lignes qui seront en TVA à 10 »*.

| | |
|---|---|
| un seul taux | l'écran et le PDF sont **exactement** ceux d'avant |
| « + Ajouter une TVA » | une catégorie s'ouvre, avec sa première ligne |
| une catégorie | porte autant de lignes qu'il veut, et son sous-total HT |
| les totaux | une ligne de TVA par catégorie |
| le « − » | retire la catégorie ; **ses lignes reviennent**, elles ne meurent pas |
| **appui long** sur une ligne | la déplace vers une autre TVA — son choix du 1ᵉʳ sept. |

Le taux vit sur la ligne (migration 0073, nul = suit le devis) et voyage jusqu'à
la facture émise. Le prix accordé au client se répartit au prorata entre les
catégories — sans quoi la TVA se calculerait sur le brut. Règle :
`src/lib/reduction-devis.ts`. Détail : `ARCHITECTURE.md` §231. Maquette :
`appli/devis-tva-multiple.html`.

## « Terminés » porte la date du chantier, et la ligne dorée a maigri (31 août 2026)

Sous le nom du client, l'écran écrit maintenant **la date du chantier puis le
montant prévu** — « 12 août · 360,00 € prévus » —, et la capsule dit **« À
FACTURER »**. « Pas encore facturé » n'existe plus : la capsule le disait déjà,
sur la même ligne. Il a choisi la proposition B de
`appli/termines-date-du-chantier.html`, puis : *« très bien, code-moi ça »*.

| | |
|---|---|
| la règle | `libelleDateChantier` et `libelleEtatLigne`, dans `src/lib/termines-par-mois.ts` |
| l'écran | `src/app/termines/ListeTermines.tsx` |
| l'année | écrite **seulement si ce n'est pas celle du jour** — l'onglet « À facturer » mêle tous les mois |
| sans date ni devis | **pas de deuxième ligne du tout** : ni tiret, ni phrase, ni « · » pendu |

**Ce que la date EST, et il faut le savoir avant d'y toucher :** `datePlanifiee`,
la date du planning — l'application n'en garde aucune autre. Un chantier clôturé
sans être passé par le planning n'a donc pas de date. **Question ouverte, à
lui :** faut-il saisir une vraie date de réalisation à la clôture ?

---

## Il n'y a plus qu'une fiche client (31 août 2026)

**Sa demande, deux captures à l'appui :** *« lorsque je fais retour j'arrive sur
la page 1re photo alors que je veux arriver sur la 2e. Je sais pas d'où sort la
1re photo ? Si elle sert à rien il faut la supprimer. »*

La fiche rouverte (`/chantiers/[id]/coordonnees`) portait tout sauf la
pellicule, l'anneau et la chaîne du devis. Elle les porte désormais, **nourris
de ce que le chantier a déjà** — photos prises, note dictée. Seul
« Enregistrer » l'en distingue encore : elle seule a quelque chose à sauver.

Raisons : `ARCHITECTURE.md` §226.

---

## FAIT : la dictée est une ligne, sans aucun aplat (31 août 2026)

**C'est l'état du produit :** pendant qu'on dicte, la fiche porte une ligne fine
— poubelle, chrono, onde, et un rond d'envoi creux cerclé de vert. Plus de
disque plein, plus de pause. L'aplat sombre passe de 7 956 px² à 64.

Sa plainte du matin (*« ça dénature l'appli »*), quatre allures essayées, sa
réponse : la ligne, avec le rond. Détail et pièges : `ARCHITECTURE.md` §228.
**Le même dessin sert l'écran d'un chantier neuf**, qui porte le même
composant.

---
## Le banc garde sa version rapide pendant qu'il bâtit la suivante (31 août 2026, soir)

**Sa huitième plainte de lenteur** — *« l'appli est lente, corrige ça »*.
Jusqu'ici son banc jetait sa version rapide dès que le code changeait et servait
le mode développement le temps de bâtir : un mode où un écran neuf compile plus
lentement que le relais de GitHub n'accepte d'attendre. Il ne pouvait ouvrir
aucun écran qu'il n'avait pas déjà ouvert, et chaque redémarrage l'y remettait.

La version bâtie reste désormais en service pendant la construction, qui se fait
dans un dossier voisin ; la bascule est un échange de noms. Mesuré en le jouant :
`/login` en **0,28 s pendant la construction**. Une construction qui échoue ne le
condamne plus au mode lent jusqu'au lendemain — il garde une application entière,
en retard de quelques commits, et **l'écran comme la fiche le disent**.

Au passage : la fiche de son espace concluait « ✅ Tout concorde » sur un banc
sans version rapide, et envoyait donc chercher le défaut dans le produit.

`ARCHITECTURE.md` §225 · `docs/appli-lente-version-davant.md`

## EN ATTENTE : le geste des boutons — une planche, pas du code (31 août 2026)

**Rien n'a bougé dans l'application**, et c'est l'état exact du produit : les
boutons d'Atlas ne vibrent pas, et leur seul geste est `active:scale-[0.985]` —
moins d'un pixel sur une capsule de 50 px, aucune couleur.

Sa demande du 31 août : *« une mini vibration, que l'utilisateur soit sûr
d'avoir appuyé »*, et le bouton qui s'enfonce en s'éclaircissant. Trois forces
lui sont proposées sur `appli/le-bouton-qui-repond.html` — Discret, la sienne,
Marqué — sur les quatre surfaces qu'il touche.
**Sa réponse est attendue ; le pourquoi est en `ARCHITECTURE.md` §222.**

---

## Un devis sans client renvoie à la fiche client (31 août 2026)

**Sa demande, deux captures à l'appui :** *« j'ai oublié de renseigner la fiche
client du chantier. Lorsque je fais retour, je dois arriver sur la page de la
fiche client ! Pas sur la page que je te mets en deuxième photo. »*

| | |
|---|---|
| devis **sans client** | la flèche mène au formulaire « Fiche client » du chantier |
| devis **avec client** | la flèche rend la fiche client aussi — il y relit le nom et le canal avant d'envoyer (§229) |
| fiche enregistrée, venu du devis | on **retourne au devis**, qui porte enfin le client |
| fiche ouverte depuis l'accueil | flèche ET enregistrement rendent la liste — accordés le 4 septembre, la fiche du chantier ayant disparu (§254) |

La provenance voyage dans l'adresse (`?de=`) et n'est acceptée que si elle vaut
**exactement** le devis de ce chantier — sans quoi la flèche « retour » pourrait
sortir d'Atlas. Règle : `src/lib/retour-du-devis.ts`. Éprouvé par
`scripts/test-retour-du-devis.ts` et `scripts/test-devis-sans-client-e2e.ts`.
Raisons : `ARCHITECTURE.md` §221.

---

## Le diamètre dicté n'est plus redemandé (30 août 2026)

*Il disait « un érable de 40 centimètres au pied » et « deux souches de 60 », et
Atlas lui redemandait les deux. Le diamètre ne se perdait nulle part dans la
chaîne : **il n'était jamais créé** — le seul écrivain de la colonne était ses
réponses aux questions dont il se plaignait. Détail et pourquoi :
`ARCHITECTURE.md` §220.*

Trois choses en découlent, toutes visibles chez lui :

| | |
|---|---|
| l'arrêt d'avant-chiffrage | ne redemande plus un diamètre qu'il a prononcé |
| le devis | affiche « Dessouchage de souches de 60 cm », le compte restant en colonne Qté |
| la colonne de chaque ligne | s'intitule « Montant HT » ; le total du bas reste « Total HT » |

**Ce qui reste à éprouver, et qui ne peut pas l'être ici :** ce que le modèle
répond vraiment. `npm run verifier:chaine-dictee` sur son espace, où les clés
sont posées.

---

## Le devis du client : verrouillé, dans un écran, et téléchargeable après coup (31 août 2026)

Ses trois captures du téléphone d'une cliente.

| | État |
|---|---|
| Le PDF du client ne se modifie plus dans Acrobat | **fait** — chiffré, autorisations posées : imprimer et copier oui, modifier et annoter non |
| La facture et la feuille de chantier aussi | **fait** — un seul endroit protège les trois |
| Le devis protégé s'ouvre sans mot de passe | **fait, et éprouvé par un lecteur tiers** (moteur PDF de Chromium) |
| Toute la réponse tient dans un écran de 664 px | **fait** — 770 px demandés, 630 désormais |
| Le devis se télécharge après l'avoir accepté | **fait** — sur l'écran de retour et sur la confirmation |
| Le fichier descend au lieu de s'ouvrir dans le lecteur | **fait** — `?telecharger`, décidé par le serveur |

**Ce qui n'est PAS promis :** la protection n'est pas un coffre-fort. Elle
empêche la retouche d'un doigt, pas un outil déterminé — le format est public.
La pièce qui fait foi reste celle qu'Atlas archive à l'envoi.

**Ce qui reste ouvert :** aucun geste n'est proposé après un refus ni après une
demande de correction — à trancher par le patron.

Raisons et pièges : `ARCHITECTURE.md` §223.

## Un prix posé débloque l'envoi, et il peut proposer demain (31 août 2026)

Ses deux captures du matin, sur l'écran d'envoi du devis.

| | État |
|---|---|
| Un prix tapé sur l'écran du DEVIS efface « à chiffrer » | **fait** — il ne l'effaçait que depuis l'écran Prix, et l'envoi restait bloqué sans aucune sortie |
| La phrase du refus, écrite une seule fois | **fait** — deux versions avaient divergé, d'où ses fautes d'accord |
| Un devis ne peut plus afficher un total que son tableau contredit | **fait** — le PDF disait « à chiffrer » sur 1 720 € que le total comptait |
| Il peut proposer aujourd'hui et demain | **fait** — l'application prévient, elle ne refuse plus |
| L'application ne SUGGÈRE toujours rien avant après-demain | **inchangé, et voulu** |
| Un jour passé | **refusé**, et ce n'est pas un arbitrage |
| Son client peut accepter une date proche | **fait** — il ne le pouvait pas, et rien ne l'aurait signalé |

**Ce qui reste ouvert :** le délai de deux jours n'est réglable nulle part. Il
est écrit dans le code, pas dans les réglages de l'entreprise. Personne ne l'a
demandé — à trancher par le patron.

Raisons et pièges : `ARCHITECTURE.md` §216.

## La connexion tient dans un écran (31 août 2026)

**Sa demande :** *« Pour la page connexion je veux qu'elle tienne sur une seule
page et supprime toutes les petites phrases en gris sous les boutons, garde que
les titres. »*

| | |
|---|---|
| avant | **1203 px** pour 664 de hauteur utile — « Ailleurs » à un écran du reste |
| après | **658 px**, tout visible d'un seul tenant sur son iPhone |
| les gloses grises | **parties** : Face ID, « vous resterez connecté », « un téléphone perdu… », la ligne sous « Me déconnecter partout » |
| ce qui reste | les titres, les trois champs, les trois gestes |

**Ce qui ne s'est pas perdu avec les phrases :** « Au moins 12 caractères »
n'est plus affiché d'avance mais se dit **quand il tape trop court**
(`etatNouveau`), sans quoi un bouton serait resté éteint sans raison lisible.

**Ce qui s'est perdu, et qui est ouvert :** la promesse de Face ID — *« votre
visage ne quitte jamais votre téléphone »* — n'est plus à l'écran. Elle survit
dans le mode d'emploi. Les faits, eux, n'ont pas bougé : aucune donnée
biométrique n'entre en base, et c'est la base que la suite interroge.

Compte-rendu qui lui est destiné : `docs/connexion-une-page.md`. Le détail :
`ARCHITECTURE.md` §217.

## L'or est le même sur les huit apparences (31 août 2026)

**Sa consigne :** *« pour l'apparence, j'aimerais que tout ce qui est en doré
sur la version originale apparaisse en doré sur les autres apparences »*.

Chaque charte portait son propre second accent — sauge sur Pierre, argile sur
Moka, prune sur Prune, un bleu et un rose pour les traits de Brume et de Prune.
Changer d'apparence repeignait donc tout ce que l'or porte : l'accueil, les
libellés d'état, les filets, le sceau, le compteur de la dictée.

Les huit chartes portent l'or d'Origine, `#B98B47`, au caractère près
(`src/lib/chartes.ts`). Mesuré : il se détache mieux sur les deux sombres (6,14
sur Nuit) que sur Origine (2,77) — rien à remonter. Une suite tient la règle
pour les huit ; les deux suites existantes vérifiaient la présence des jetons et
la lisibilité, jamais l'identité. Détail : `ARCHITECTURE.md` §218.

---

## La connexion ne peut plus bouger (31 août 2026)

**Sa demande :** *« la page connexion n'est pas fixe, elle peut bouger encore ;
il ne faut pas qu'elle puisse bouger, aucun scroll possible »*.

| | |
|---|---|
| la page | **figée** : ni défilement, ni élastique du navigateur |
| le bandeau du banc | publie sa **vraie** hauteur (49 px, 66 sur écran étroit) au lieu des 40 écrits à la main |
| ce qui en profite | les trois écrans figés — chantiers, envoi, connexion — cessent d'être 50 px trop hauts sur son banc |
| ce qui reste | bandeau affiché, il manque 51 px : ils glissent dans une colonne intérieure plutôt que de cacher un bouton |

Sans le bandeau — le produit, et son banc dès que la construction est finie —
rien ne bouge d'un pixel. Le détail : `ARCHITECTURE.md` §227.

## Le planning garde deux ans de jours passés (31 août 2026)

**Sa question :** *« est-ce que le planning garde en mémoire les chantiers
passés ? Si non il faut qu'il les garde en mémoire au moins sur une année »*,
puis *« combien si je décide de garder en mémoire 2 ans ? C'est trop lourd ou
pas ? »*

**Ce qui était vrai :** rien n'était effacé — les chantiers sont tous en base, et
« Terminés » les liste — mais le CALENDRIER repeignait chaque jour en blanc le
lendemain. Son mois de juillet était vide alors qu'il y avait travaillé.

**Ce qui est fait**, planche 100, proposition **B** :

| | |
|---|---|
| le jour passé | garde ses barres et **ses couleurs**, comme s'il était à venir |
| jusqu'où | **deux ans** (`MEMOIRE_CALENDRIER_JOURS`) ; au-delà, « Terminés » |
| ce qu'on y fait | on **lit** : pas de « + Ajouter », pas de salarié à cocher, pas de déplacement |
| ce qui ne bouge pas | le chantier passé reste rangé dans « Terminés », lui seul |

**Le poids, mesuré** (`npm run mesurer:poids-planning`) : 1 000 chantiers — deux
ans — font 594 Ko bruts, **71 Ko** une fois la page comprimée. Et la requête du
planning, qui n'avait aucune borne basse, s'arrête désormais au même jour que
l'écran : dès la troisième année, elle envoie MOINS qu'avant.

Le raisonnement complet, les fautes évitées et les deux contrôles creux
retrouvés : `ARCHITECTURE.md` §224.

## La note vocale à la messagerie, et la fiche qui tient dans un écran (30 août 2026)

**Sa demande, en huit messages :** *« Il faut modifier la note vocale pour
qu'elle soit plus simple à utiliser, à la manière de celle de WhatsApp : on
appuie dessus, possibilité de supprimer ou d'appuyer sur la flèche pour envoyer
de suite la transcription, et arriver sur la page du devis. »* Puis, après trois
planches et ses trois choix : *« Très bien, code exactement ça ! »*

Ce que l'écran fait maintenant :

| | |
|---|---|
| au repos | un **disque plein**, son micro, deux ondes de **1,5 cm** de chaque côté |
| on appuie | la **poubelle** naît à gauche, l'**avion** à droite ; le micro devient un carré d'arrêt, le disque ne bouge pas |
| la poubelle | jette la note, relâche le micro, rend l'écran à ce qu'il était |
| l'avion | envoie, transcrit, **mène au devis** — rien d'autre à toucher |
| « Je rédige à la main » | **secondaire**, large de **66 %**, et il **disparaît** pendant qu'on parle |

**La fiche client tient dans un écran, sans défiler et sans vide en bas.** Elle
débordait de 492 px : l'anneau et le bouton étaient sous le pli. Mesuré sur son
écran (390 × 664) et par son parcours : 604 px de feuille pour 601 de contenu.

**Et elle ne se balade plus de droite à gauche.** Deux causes, aucune visible à
l'œil : le champ du nom gardait sa largeur naturelle et poussait le téléphone
31 px hors de l'écran ; la pellicule de photos dépassait de deux pixels de
chaque côté.

Le compte-rendu qui lui est destiné : `docs/note-vocale-messagerie.md`. Les
raisons et les pièges : `ARCHITECTURE.md` §211.

---

## Chaque notification se range d'un « J'ai vu » (30 août 2026)

**Sa demande, capture à l'appui :** *« pour chaque notification je dois pouvoir
cliquer sur vu pour les faire disparaître ; pourquoi certaines n'ont pas cette
fonction ? »*. Trois rappels sur quatre n'avaient aucun geste.

Les quatre cartes de rappel portent désormais le même mot que les réponses de
clients. **Le geste fait taire, il n'efface pas** : le rappel revient au bout de
son délai réglé si rien n'a bougé (`rappels_vus`, migration 0071). La facture
impayée garde sa mécanique du 16 août et ne prend que le libellé — « Plus tard »
disparaît.

Détail : `docs/j-ai-vu-sur-tous-les-rappels.md`, `ARCHITECTURE.md` §210.

## QUATRE RÔLES, ET LE COMMERCIAL NE FACTURE PLUS (30 août 2026)

Le modèle des utilisateurs est **figé** avant le déploiement.

| | |
|---|---|
| **Patron** | tout Atlas — l'administrateur de son entreprise |
| **Facturation** *(neuf)* | clients, devis, factures, TVA. Planning en lecture. Aucune administration |
| **Commercial** | clients, devis, planning en écriture (suppression comprise). **Aucune facturation** |
| **Salarié** | planning en lecture seule, sa feuille sans un montant |

Plusieurs personnes portent le même rôle — c'était déjà vrai en base (clé unique
sur entreprise + personne), il n'y a **pas** de compte partagé « Facturation ».

**Le défaut fermé dormait depuis le 13 août** : les dix actions du cycle
comptable se gardaient par « tout sauf le salarié », donc un commercial
facturait pour de bon — alors que `docs/QUESTIONS.md` §10 disait *« ni les
factures, ni la TVA »*. L'écran des accès lui **promettait** même le contraire.

**Ce que ça coûte :** un commercial ne clôture plus un chantier — « Créer la
facture » crée la facture.

Détail : `docs/modele-des-roles.md`, `ARCHITECTURE.md` §212. Migration 0071.

## Le planning du salarié est en LECTURE SEULE (30 août 2026)

**Sa décision :** *« Un salarié peut uniquement CONSULTER son planning. Il ne
doit pouvoir effectuer AUCUNE modification depuis le planning. »*

Ni supprimer un chantier, ni le poser, ni le déplacer, ni le retirer du
planning, ni écrire son pense-bête, ni cocher une équipe. **Refusé au serveur**
— une requête fabriquée avec l'identifiant de l'action et celui du chantier est
refusée comme un appui sur un bouton.

**Ce qui n'a pas bougé** : sa portée de lecture, sa feuille de chantier sans
montants, les droits du patron et ceux du commercial.

Trouvé en chemin et corrigé : les actions **photos** d'un chantier n'avaient
aucune garde — un salarié pouvait en supprimer n'importe laquelle, pour de bon.

Détail : `docs/salarie-planning-lecture-seule.md`, `ARCHITECTURE.md` §208.

## Ce qui a déjà été dicté ne se redemande plus (30 août 2026)

*« Tu dis deux souches de diamètre 60. Question : quel diamètre font les
souches ? »* La lecture découpe à la virgule ; la question ne regardait que sa
propre ligne, quand la hauteur était cherchée dans toute la dictée depuis le
premier jour. Corrigé — avec une garde : à deux arbres, on redemande ligne par
ligne, un diamètre dit quelque part n'appartenant pas forcément à celui qu'on
questionne.

Les questions ne nomment plus leur objet : « Quel diamètre ? », « Quelle
hauteur ? », « Quelle longueur ? ».

Deux textes qui décrivaient ce que l'écran montrait déjà sont partis :

| Où | Ce qui reste |
|---|---|
| écran Transcription | rien — le titre et le cadre suffisent |
| refus de chiffrer | « Aucun tarif ne correspond, et la dictée ne dit ni la durée ni l'équipe. » |

---

## L'arrêt d'avant-chiffrage : moins de mots, et plus de question absurde (30 août 2026)

Deux remarques de lui, le même jour, sur le même écran.

**L'incohérence.** *« Lorsque l'on parle de souche, ça sous-entend que l'arbre a
déjà été abattu — donc s'il n'y a pas d'arbre, pourquoi il y a la question de
comment on l'abat ? »* Le dessouchage était rangé avec l'abattage pour ne pas
redemander le diamètre du même tronc ; le raccourci commandait aussi la question
de la technique. Une souche reçoit maintenant son diamètre seul, sous le mot
juste.

**Les mots.** *« Trop de phrases inutiles, il faut aller droit au but,
l'utilisateur n'aime pas lire. »* Retirées : les deux lignes sous le titre, la
ligne d'explication sous chaque question — et le champ `pourquoi` avec elles —,
et la prestation réécrite à chaque question. Titre : « Avant de chiffrer ».

| | |
|---|---|
| `src/lib/questions-chiffrage.ts` | `estDessouchage`, sujet `dessouchage.diametre`, `pourquoi` supprimé |
| `src/app/chantiers/[id]/DevisDepuisDictee.tsx` | l'écran ne porte plus que prestation, question, réponses |
| trois suites navigateur | comptent les blocs `[data-atlas="question-chiffrage"]`, plus un libellé |

Détail : `ARCHITECTURE.md` §209.

---

## Plus aucune barre de défilement grise, la page comprise (30 août 2026)

Sa plainte du jour, depuis son PC : *« sur PC les bandes déroulantes grises
apparaissent, supprime-moi ça »*. Deuxième fois — le 11 août, seuls les cadres
qui défilent avaient été couverts, pas **la page elle-même**, qui défile aussi
(le gabarit lui donne `100dvh` de hauteur *minimale*).

Sur téléphone cette barre est en surimpression et s'efface seule ; sur
ordinateur elle s'installe à droite pour de bon. Le défaut ne pouvait apparaître
que chez lui, et le contrôle qui aurait dû l'attraper écartait explicitement
`<html>` et `<body>`.

| | |
|---|---|
| `src/app/globals.css` | une règle universelle `* { scrollbar-width: none }` remplace la déclaration recopiée zone par zone |
| `scripts/test-aucune-barre-de-defilement-e2e.ts` | mesure désormais la page ; éprouvé rouge (8 écrans sur 13) avant d'être éprouvé vert |

Le défilement n'a pas changé — molette, doigt, clavier, focus. Détail :
`ARCHITECTURE.md` §206.

## Le devis client ne répète plus les mesures (30 août 2026)

*Son premier vrai devis sorti de la chaîne corrigée portait « Haie de laurier
(800 ml) (800 ml) » et « Érable (40 cm de diamètre, 12 m de haut) ». Détail et
pourquoi : `ARCHITECTURE.md` §214.*

**Fait.**

| | Où |
|---|---|
| Le libellé que le client lit est nettoyé des mesures **déjà en colonne** | `src/lib/libelle-client.ts` |
| Ce que les moteurs de prix relisent — `membres` — reste **intact** | `src/lib/lignes-vendables.ts` |
| La recollure de la quantité ne double plus ce que le modèle a déjà écrit | `brouillon-service.ts` |
| Ses quatre lignes du 30 août, plus le refus de retirer une méthode | `scripts/test-libelle-client.ts` |

**Ce qui n'a PAS changé, et c'est délibéré :** aucune donnée structurée n'est
retirée de la base, aucun devis existant n'est réinterprété, l'invite du modèle
n'est pas touchée, et le regroupement des prestations est inchangé.

---

## Le banc répare ses dépendances désaccordées (29 août 2026)

Son espace exécutait Next 16.3.3 alors que le projet épingle 16.3.2 : les
binaires natifs de Next étant versionnés à l'identique, la construction mourait
après son en-tête, sans un mot — et la réinstallation automatique, qui exigeait
un message, ne se déclenchait jamais.

Le banc compare les versions avant de bâtir et réinstalle si elles ont dérivé.
Un second filet rattrape une construction morte sans rien dire. Éprouvé contre
son état exact. `ARCHITECTURE.md` §204.

---

## Le banc ne préchauffe plus quand la mémoire manque (29 août 2026)

Son espace restait en mode lent des jours durant : le préchauffage des 32 écrans
prend 887 Mo au serveur de développement, la construction de la version rapide
en veut 2 500, et son espace n'en a que 2 900 de disponibles. Le noyau tuait la
construction, le veilleur en relançait une, et rien ne se dénouait.

Le préchauffage s'abstient désormais sous le seuil, et le dit avec sa borne :
les premiers écrans sont lents *le temps de la construction, pas au-delà*. Les
machines qui ont la place préchauffent comme avant.

Éprouvé par `scripts/test-memoire-prechauffage.ts`, vu rougir contre trois
régressions. Mesures et pistes écartées : `ARCHITECTURE.md` §203.

---

## Le réglage dit la couleur qu'il produit au planning (31 août 2026)

**Sa réponse à la planche 99 : A**, arrêtée sur maquette puis codée le jour même
(`appli/reglages-planning-complet.html`).

Sous « Chantiers menés en même temps », l'écran disait *« C'est ce qui remplit
votre planning »* : il annonçait un effet sans montrer ce qu'on verrait. Il dit
maintenant **« 2 chantiers par jour. Planning ▪ complet. »**, avec le carré du
calendrier et son mot.

Deux pièces le tiennent, et elles ferment une divergence plutôt qu'elles
n'ajoutent une couleur : `MOT_ETAT` (`src/lib/planning-jour.ts`) porte les
quatre mots de la légende — que le calendrier écrivait en clair — et
`phraseDuCompteur` rend deux morceaux, puisque ce qui se glisse entre eux n'est
pas du texte mais `fondDeLEtat("plein")`.

---

## Ses salariés se comptent à part de ses équipes (26 août 2026)

**Sa réponse à la planche 97 : A**, arrêtée sur maquette puis codée le jour même
(`appli/salaries-et-equipes.html`, migration 0067, `ARCHITECTURE.md` §192).

Deux compteurs là où il n'y en avait qu'un : **les équipes** disent combien de
chantiers tiennent dans une journée, **les salariés** disent qui part. Régler
l'un ne dérègle plus l'autre — un paysagiste à quatre salariés peut enfin ne
mener qu'un chantier à la fois.

Sur le chantier, **la façon de faire n'a pas bougé d'un geste** (sa consigne) :
la pastille sur la demi-journée, la liste qui s'ouvre, les cases cochées une à
une, « Terminé ». Ce sont les libellés qui changent — « Équipe A » a disparu, le
repli est « Salarié 3 ».

La charge du planning est plafonnée à la capacité : trois gars sur un même
chantier ne ferment pas une journée qui en accepte deux. **À effectif égal —
son cas — le planning se remplit exactement comme avant.**

Un artisan seul reste à **zéro** salarié : aucune case à cocher, rien n'a changé
pour lui.

Reste ouvert : le renommage `equipes` → `salaries` en base et dans le code, tenu
à part parce qu'il touche vingt-trois fichiers (`TODO.md`).
## Les phrases du régime de TVA, réécrites (26 août 2026)

*« Quand le client le paye / quand je met la facture. C'est pas clair, on
comprend rien. »* **Fait.** Le surtitre dit le geste — « je reverse ma TVA aux
impôts » —, chaque ligne répond à « et alors ? », et une phrase annonce ce que
le choix change sur le mois affiché, y compris quand il n'y change rien.
`ARCHITECTURE.md` §195.

---

## Le rythme de la TVA fait bouger l'écran (26 août 2026)

*Sa plainte : « quand je change entre tous les mois et tous les trois mois,
c'est pareil, rien ne se passe ».* **Corrigé** — il manquait la revalidation,
et `force-dynamic` ne la remplace pas (`ARCHITECTURE.md` §193).

**Sa seconde plainte du même soir n'était PAS un défaut** : entre les deux
régimes de TVA, rien ne change quand toutes les factures du mois ont été payées
dans le mois. Ce qui manquait est une phrase à l'écran : **codée** le soir même
(`ARCHITECTURE.md` §195).

---

## Un choix fait par erreur se défait (26 août 2026)

*Sa demande : « si par erreur j'ai sélectionné un des 3 champs je ne peux plus
le désélectionner ! Je dois pouvoir désélectionner ».*

Sur la page que reçoit son client, un second appui sur la date déjà cochée la
**défait**, et rien ne se coche à la place. Vaut aussi pour « une autre date »,
dont le calendrier se referme. Le détail — et pourquoi `onClick` plutôt
qu'`onChange` — est dans `ARCHITECTURE.md` §191.

**Le même piège dort sur le choix entre deux tarifs ambigus**
(`PropositionPrixSection.tsx`) : il ne l'a pas signalé, c'est noté dans
`TODO.md`.

---

## « Terminés » : plus de traits, et la TVA se voit cliquable (26 août 2026)

*Ses deux demandes, planche `appli/termines-sans-traits.html`, sa réponse :
« le 3 ». Le détail est dans `ARCHITECTURE.md` §198.*

**Fait.** Plus aucun trait entre les rangées. La carte « Ma TVA à déclarer »
porte un contour doré — même forme, même titre, même montant.

**Ce qui a demandé plus que le retrait.** Le trait tenait le second étage d'une
rangée à distance du nom de la suivante : retiré sec, deux rangées se liraient
comme une seule. La respiration passe de 19 à 24 px, et la première rangée garde
22 px — tout ce qui reste de la démarcation qu'il avait demandée le 23 août.

## La chaîne dictée → devis a été refaite (27 août 2026)

*Le devis du 26 août portait trois défauts : la quantité dictée n'existait plus
comme donnée, une tonte et un démontage partageaient une identité, et une ligne
qu'on ne savait pas chiffrer s'écrivait « 0 € ». Le détail est dans
`ARCHITECTURE.md` §205 ; le dossier à retransmettre est
`docs/pour-chatgpt/07-correction-complete.md`.*

**Fait.**

| | Où |
|---|---|
| **Un référentiel des natures**, à la place de six vocabulaires dispersés — dont aucun ne connaissait la tonte | `src/lib/natures-prestation.ts` |
| **Une nature inconnue garde sa propre ligne** et sort « à chiffrer » : identité et capacité de chiffrage ne se confondent plus | `src/lib/lignes-vendables.ts` |
| **La quantité dictée atteint le CALCUL** — elle vivait en colonne et personne ne la lisait | `caracteristiqueDeLaQuantite` + `src/lib/mesures-prestation.ts` |
| **Quantité physique et quantité commerciale**, formalisées et jamais synchronisées | `src/lib/quantite-commerciale.ts` |
| **« À chiffrer » remplace « 0 € »** ; le devis ne se prépare ni ne s'envoie tant qu'une ligne attend son prix | migration 0070 + `src/lib/preparation-devis.ts` + `src/server/repositories/devis.ts` |
| **Comparabilité V2**, à côté de la V1 jamais réécrite : ordre de grandeur, unité, espèce | `src/lib/comparabilite-prix.ts` |
| **Sa correction tranche** au lieu de bloquer, et aucune extraction ne repasse dessus | `prestations.corrige_par_humain` |
| **`nature` et `espece` viennent de la dictée**, dans une liste fermée et vérifiée | `src/server/ai/schemas/extraction.ts` + `src/lib/prestation-structuree.ts` |
| **Une réponse tronquée cesse d'être une panne muette** | `ResultatLLM.fin` + `estJsonTronque` |

**Ce qui n'est PAS vérifié ici, faute de clé :** ce que le modèle rend vraiment
pour `nature` et `espece`, Whisper, et le `stop_reason` réel. Le §16 du dossier
07 donne le seul test à jouer sur son espace.

**Deux choses lui reviennent :** la planche
`https://florianmarrins0978-svg.github.io/Atlas-app/corriger-une-mesure.html`,
et la question « dessouchage de DEUX souches : faut-il multiplier le prix de
grille par deux ? ».

---
## Le numéro de ses documents se choisit (26 août 2026)

*Sa demande : « dans la catégorie facture il faut rajouter le format de numéro,
c'est obligatoire il me semble ». Puis « garde le F », « 6 chiffres », « oui
remettre à 0 chaque début d'année ». Le détail est dans `ARCHITECTURE.md` §188.*

**Fait.** Réglages → Devis & factures → « Le numéro de mes documents » : cinq
formats, chacun montrant ce qu'il donne, enregistré au fur et à mesure. Le
défaut est « Année et 6 chiffres », le « F » des factures reste, et le compteur
repart à 1 le 1ᵉʳ janvier — sauf sur « une suite sans année », où repartir
ferait deux documents du même numéro.

**Et un défaut à retardement est parti avec.** Le millésime était écrit en dur
dans le dépôt : en janvier 2027, ses factures auraient encore dit 2026. Aucune
suite ne pouvait le voir, puisqu'elles tournent aujourd'hui.

**Ce que ça ne fait pas :** renuméroter les documents déjà émis. Les réécrire
creuserait un trou dans la suite, ce que la loi interdit.

## L'assistant est devenu un agent (26 août 2026)

| | État |
|---|---|
| Dix gestes de plus, tous **proposés** : chantier, client, adresse, note, planning (poser/déplacer/retirer), tarifs, facture | **fait** — `propositions.ts`, `appliquerPropositionsAction` |
| Trois lectures pour viser : `RechercherChantier`, `LireClients`, `LirePlanning` | **fait** — 20 outils au total |
| On vise par **identifiant**, jamais par nom | **fait** — et chaque geste relit sa cible en base à l'écriture |
| Une proposition peut ne concerner **aucun** chantier | **fait** — migration `0067`, `IS NOT DISTINCT FROM` à la réclamation |
| Rien en direct : *« que ça reste le doigt du patron »* | **fait** — aucun geste sans confirmation |
| Envoyer, valider, émettre : **jamais** l'assistant | **fait** — `preparer_facture` s'arrête au brouillon |
| Le hors-sujet refusé **avant** le modèle, avec ses deux conditions | **fait** — `perimetre-assistant.ts` |
| Faux positifs éprouvés (12 questions qui doivent passer) | **fait** — `test-assistant-perimetre.ts` |
| Ce qu'un vrai fournisseur en fait | **non vérifié ici** (aucune clé) — chaîne entière éprouvée par le fournisseur `dev` |

## Trois rôles, trois sessions — qui atteint quoi (25 août 2026)

*Sa demande du 25 août : « chaque utilisateur possède son propre compte et sa
propre session […] les restrictions doivent être appliquées côté serveur, et pas
uniquement en masquant des boutons ». La règle elle-même est tranchée dans
`docs/QUESTIONS.md` §10 depuis le 13 août.*

| | État |
|---|---|
| Trois rôles en base — `proprietaire`, `commercial`, `salarie` ; `membre` repris en `salarie` | **fait** — migration `0065`, contrainte `CHECK` en base |
| La règle « qui atteint quoi », fonction pure et **unique source** | **fait** — `src/lib/acces-roles.ts` |
| Les écrans refusent au serveur, sans qu'aucun ait à y penser | **fait** — `GardeAcces`, dans `src/app/layout.tsx` |
| Les routes d'API refusent, et une route neuve ne peut pas l'oublier | **fait** — `exigerOuverture` ; `scripts/test-acces-routes-gardees.ts` rougit sur un oubli |
| Les actions restent gardées par rôle | **inchangé** — `exigerProprietaire`, plus les quatre gestes des accès |
| Écran Réglages → Équipe → « Qui a accès » : créer un compte, changer un rôle, retirer | **fait** — `src/app/reglages/equipe/QuiAAcces.tsx` |
| Ce qu'un salarié voit du planning : tout, ou son équipe — **par personne** | **fait** — tamis dans `contextePlanning`, jamais à l'écran |
| La barre du bas et le sommaire des réglages suivent le rôle | **fait** — même fonction que celle qui refuse |
| Le dernier patron ne peut ni se rétrograder ni se retirer | **fait** — `donner-un-acces.ts` |
| Isolation entre entreprises sur les accès eux-mêmes | **fait** — éprouvée sous `atlas_app` (`test-acces-roles-db.ts`) |
| **Un commercial LIT les tarifs sans les changer** (règle du 13 août) | **PAS FAIT** — `/reglages/tarifs` et `/reglages/prix` restent au patron seul, comme avant ce lot. Voir `TODO.md` |
| L'assistant est fermé au salarié — il reconstitue chantiers, clients et prix | **fait** — refus dans `poserQuestionAction`, bouton non rendu |
| La connexion mène chacun chez lui, sans renvoi enchaîné | **fait** — `src/server/accueil-apres-connexion.ts` ; sans quoi le salarié voyait une page blanche |
| Vu à l'écran | **fait pour le planning du salarié** (deux onglets, ni assistant ni lien d'agenda) et pour celui du patron (cinq onglets, inchangé). **L'écran « Qui a accès » n'a pas encore été capturé** |

## L'assistant explique l'appli, et sert le patron seul (25 août 2026)

| | État |
|---|---|
| Le mode d'emploi, écrit et cherchable — une soixantaine de gestes, écran par écran | **fait** — `src/lib/mode-emploi.ts`, outil `RechercherModeEmploi` |
| Chaque fiche **prouvée contre le code** (fichier source + morceaux de texte attendus) | **fait** — `scripts/test-mode-emploi.ts`, et le contrôle sait échouer |
| L'assistant récite le geste sans le reformuler, et **dit qu'il ne sait pas** quand il ne trouve rien | **fait** — consigne système + `chercherFiches` rend vide |
| « Comment je supprime… » ne déclenche plus une suppression de données | **fait** — le mode d'emploi passe en tête de la chaîne du fournisseur |
| Aller chercher une ligne dans le devis de n'importe quel client, la poser sur le devis ouvert | **fait** — `RechercherLignesDevis` + proposition `copier_ligne_devis` |
| Le montant est relu en base à la validation, jamais transmis | **fait** — `getLigneDevisPourCopie` ; un test exige que `donnees` ne porte que l'identifiant |
| Isolation entre entreprises sur cette recherche | **fait** — tenue par la RLS, éprouvée sous `atlas_app` avec deux lignes homonymes |
| L'assistant réservé au **responsable** : bouton absent, et les deux actions serveur relisent le rôle | **fait** — `poserQuestionAction`, `appliquerPropositionsAction` |
| Ce qu'un vrai fournisseur en fait | **non vérifié ici** (aucune clé) — la chaîne entière est éprouvée par le fournisseur `dev` ; la formulation d'un modèle réel est à voir sur son espace |

---

## L'échéance de la facture : proposée, modifiable (25 août 2026)

| | État |
|---|---|
| La facture porte une échéance dès sa création, depuis **son délai de paiement réglé** (0 = comptant), 30 j à défaut | **fait** — `factures.ts`, `echeanceFacture` ; plus de « 30 » en dur |
| L'échéance se **corrige** sur l'écran de la facture, tant qu'elle est brouillon | **fait** — `FactureClient`, `majEcheanceFactureAction` |
| Une facture arrêtée fige son échéance (champ caché ET refus serveur) | **fait** — `majEcheanceFacture` refuse hors brouillon |
| Règle de saisie pure (pas avant la facture, pas au-delà d'un an, comptant permis) | **fait** — `src/lib/echeance-facture.ts`, éprouvée sans base |
| Isolation entre entreprises | **fait** — tenue par la RLS (`test-factures`, rôle `atlas_app`) |

---

## Photographier un devis pour en reprendre l'allure (25 août 2026)

| | État |
|---|---|
| L'écran Réglages → Documents porte deux boutons *Photographier mon devis / ma facture*, **en tête** de « L'allure de mes devis » | **fait** — `DocumentsClient.tsx` ; appareil photo **ou** photothèque (`accept="image/*"`, sans `capture`) |
| Lecture de l'allure (couleurs, police reconnue) et des mentions | **fait** — `src/server/ai/services/lire-allure-devis.ts`, même patron que `lire-ticket.ts` |
| Jamais les lignes ni les prix ; jamais le logo (dit en réserve) | **fait** — la réserve du logo est **toujours** posée |
| La photo est nettoyée de ses métadonnées comme le logo | **fait** — `preparerPhotoEntrante` |
| Fonction pure de lecture éprouvée sans clé | **fait** — `scripts/test-lecture-allure-devis.ts`, 0 échec |
| L'appel réel au fournisseur de vision | **NON vérifié ici** (aucune clé) — à jouer sur son espace, comme la dictée |
## Sécurité : lot Audio fermé (26 août 2026)

| | État |
|---|---|
| Le format d'un audio se lit dans ses OCTETS | **fait** — `src/lib/signature-audio.ts`, sans bibliothèque |
| Le type et l'extension rangés viennent du format réel | **fait** — `extensionPour(mimeType)` est morte |
| Les quatre chemins passent par une porte unique | **fait** — 3 contrôles structurels |
| L'IA n'est jamais appelée avant la validation | **fait** — éprouvé en base |
| Une vraie dictée d'iPhone | **ÉPROUVÉE ET RÉUSSIE le 26 août 2026** — sur son propre iPhone, jusqu'à la génération des informations du devis |
| La QUALITÉ de ce que la dictée produit | **LOT SÉPARÉ** — prestations mal organisées, quantités et unités mal lues, prix historiques incohérents (`TODO.md`) |
| Sauvegardes | **toujours aucune** — le point le plus grave du dépôt |

**Batterie complète au vert le 27 août 2026**, sur l'état destiné à `main`
(branche `56f0119`, `origin/main` `3d455ed` intégré) : **259/259** suites base,
**115/115** suites navigateur, connexion réelle derrière une origine étrangère.

Les suites navigateur ont dû être jouées **par tranches**, un serveur neuf par
tranche : `next dev` (Turbopack) monte à 13,5 Go sur ce conteneur de 16 Go, et le
tueur de mémoire abat le serveur. Aucune assertion touchée, aucun délai ajouté,
aucune suite écartée. Cause non établie — voir `TODO.md`.

Rapport transmissible : `docs/lot-audio-rapport.md`. Raisonnement :
`ARCHITECTURE.md` §201.

---

## Sécurité : lot 3 — M9 à M12 et F1 à F13 fermés (25 août 2026)

| | État |
|---|---|
| **M9** — `password_hash` hors de portée d'`atlas_app` | **fait** — trois fonctions `SECURITY DEFINER`, droits par colonne |
| **M10** — les onze alertes de dépendances | **fait** — Next monté à la main en 16.3.2 |
| **M11** — se prouver à nouveau avant un geste sensible | **fait**, plus un contournement de « me déconnecter partout » trouvé hors brief |
| **M12** — la mise à jour du banc réservée au propriétaire | **fait** |
| **F1, F2, F5, F8, F9, F12, F13** | **fait** — aucun n'était une fuite de données |
| **F3** | **inchangé, et gardé** — 5 contrôles neufs contre une variable ajoutée demain |
| **F4, F6** | **faux problèmes** — refusés. Renommer une migration (F6) l'aurait fait rejouer partout |
| **F7** — l'écran RGPD (export / effacement client) | **décision du patron**, aucune interface construite |
| **F10** — la CSP `unsafe-inline` | **réel, lot à soi** — le retirer sans `nonce` casse l'application |
| **F11** | **déjà fermé par le lot 1** |
| `ATLAS_PROXY_SAUTS` en production | **à poser** — sans lui, tous les seuils par source restent communs |
| Sauvegardes | **toujours aucune** — le point le plus grave du dépôt |

**Batterie complète au vert le 26 août 2026** : 232/232 suites base, **110/110**
suites navigateur, connexion réelle derrière une origine étrangère.

Rapports transmissibles : `docs/lot-3-fermeture-f1-f13.md` puis
`docs/lot-3-cloture-et-lecture-audio.md` (clôture + lecture du lot Audio). Le raisonnement complet
est dans `ARCHITECTURE.md` §191.
---

## Sécurité : lot 2B — M3 et M6 fermés (24 août 2026)

| | État |
|---|---|
| Une image n'est **jamais** rangée ni envoyée sans nettoyage | **fait** — porte unique, `ARCHITECTURE.md` §164 |
| Les cinq chemins d'image la traversent (le **logo** compris) | **fait** — 3 contrôles structurels l'empêchent de diverger |
| HEIC/HEIF refusés, avec le geste qui le règle | **fait** (solution B assumée) |
| Le corps d'une requête est borné **pendant** sa lecture | **fait** — `ARCHITECTURE.md` §165 |
| Le type AUDIO reste le type déclaré (aucune signature vérifiée) | **signalé, non traité** — hors M3/M6 |
| Sauvegardes | **toujours aucune** — le point le plus grave du dépôt |

**Batterie complète au vert le 25 août 2026** : 223/223 suites base, 110/110
suites navigateur, connexion réelle derrière une origine étrangère. Verdict
transmissible : `docs/lot-2b-securite-verdict.md`.

**Sept contrôles de suites navigateur ont été réparés au passage**, tous
étrangers au lot : ils attendaient un délai plutôt qu'un signal, ou guettaient
une formulation plutôt qu'une règle (`CHANGELOG.md` du 25 août).

---

## Le lien envoyé au client ne peut plus être une adresse locale (24 août 2026)

Son client lisait « Connexion au serveur impossible » : le lien portait
`localhost`.

| | État |
|---|---|
| Une adresse locale ne part plus dans un message | **fait** (`ouvrableParLeClient`) |
| L'écran le dit, et dit que le rapport est sauf | **fait** |
| `ATLAS_URL_PUBLIQUE` pour un mandataire muet | **fait**, documentée dans `.env.example` |
| Les quatre copies du calcul d'adresse réunies | **fait** (`originePublique`) |
| Le garde-fou confronté à l'état dégradé | **fait** — la suite de la fiche rougit sans adresse déclarée |
| Le même refus sur le devis et la facture | **fait** — les cinq gestes d'envoi le portent |

Le détail et les partis pris : `ARCHITECTURE.md` §169.

---

## La fiche de chantier : supprimer un brouillon, retrouver où elle se compose (24 août 2026)

Ses deux phrases, sur une capture : *« Je ne peux pas supprimer les fiches en
cours »* et *« l'endroit où je pouvais créer ma fiche sur mesure […] a
disparu »*.

| | État |
|---|---|
| Une fiche EN COURS se retire depuis la liste, avec « Annuler » | **fait** (`FichesEnCours`, `supprimerPassage`) |
| Un rapport PARTI ne se supprime pas — et ne porte pas de croix | **fait**, tenu par une suite base ET une suite navigateur |
| L'endroit où la fiche se compose, atteignable en permanence | **fait** — en bas de la liste, propriétaire seulement |
| Créer une catégorie en la NOMMANT | **fait** — elle ne tombe plus dans « Divers » |
| Retirer une catégorie d'un geste | **fait** (`retirerFamille`) |
| Les écrans regardés, pas seulement testés | **fait** — trois défauts corrigés qu'aucune suite ne voyait |

Le détail et les partis pris : `ARCHITECTURE.md` §168.

---

## Choisir la date : un seul geste (25 août 2026)

Sa demande : *« je dois pouvoir sélectionner les jours juste en les touchant,
pas besoin de cliquer sur proposer »*.

| | État |
|---|---|
| Toucher une case propose la date | **fait** |
| Retoucher la retire | **fait** |
| La fiche du jour reste, sans bouton | **fait** (elle dit `proposé`) |
| Un jour refusé s'ouvre et dit pourquoi | **fait** |
| Deux cases touchées coup sur coup | **fait** — le verdict périmé est jeté |
| La planche 91 porte le même geste | **fait** (`appli/choisir-la-date.html`) |

Le détail et les partis pris : `ARCHITECTURE.md` §170.

---

## Le client touché ne remonte plus (23 août 2026)

Son défaut : le client haut sur l'écran disparaît quand on le touche.

| | État |
|---|---|
| La ligne touchée reste immobile sous le doigt | **fait** (`useAncrageDuGeste`) |
| La fiche s'ouvre **vers le bas**, comme au milieu de l'écran | **fait** |
| Sa séquence rejouée au navigateur, à 390 px | **fait** (`test-ligne-planning-e2e.ts`) |
| Le contrôle confronté à l'état dégradé | **fait** — rouge à 422 px sans l'ancrage |

Le détail et les partis pris : `ARCHITECTURE.md` §157.

---

## Sécurité : le lot 2 est corrigé (24 août 2026)

Ce qu'on dépose dans Atlas — photos, tickets, croquis, listes de prix.
`ARCHITECTURE.md` §165.

| | État |
|---|---|
| M5 — bombe de décompression sur l'import de tarifs | **fait** (borne à 32 Mo gonflés) |
| M4 — cadence sur l'import de tarifs | **fait** (les autres chemins l'avaient déjà) |
| M1 — le type servi ne vient plus du navigateur | **fait** (déduit de l'extension) |
| M2 — liste blanche d'images (le SVG passait) | **fait**, sur les quatre écrans |
| M3 — coordonnées GPS retirées des photos et des tickets | **fait** |
| Hors brief — type et cadence sur le croquis d'arrosage | **fait** |
| M6 — plafond d'octets | **déjà en place**, rien touché |

**Ce qui n'est pas fait, et qui ne se règle pas en codant :** les sauvegardes.
Il n'y en a aucune. C'est le point le plus grave du dépôt aujourd'hui
(`TODO.md`).

---

## Face ID : fait (24 août 2026) — sa réponse est **B**

| | État |
|---|---|
| La planche essayable — `appli/face-id.html`, planche 94 | **faite**, et **tranchée : B** |
| La porte — une ligne au-dessus, rien d'autre ne bouge | **faite** (`src/app/login/LigneFaceId.tsx`) |
| Réglages › Connexion : enregistrer, lister, retirer un appareil | **fait** |
| Migration 0063 + règles pures + second fournisseur `Credentials` | **fait** (`ARCHITECTURE.md` §163) |
| Parcouru en navigateur, appareil simulé de Chrome | **fait** (`test-face-id-e2e.ts`) |
| `ATLAS_RP_ID` posée en production | **à faire le jour du déploiement** — sans elle, Atlas refuse d'enregistrer une clé |
| Essayé sur SON iPhone, avec SON visage | **pas fait**, et personne ici ne peut le faire à sa place |

Ce qui est tranché et n'a pas à être rouvert : le mot de passe ne se retire
jamais, le compte se crée au mot de passe, l'activation est par appareil, et un
échec de visage ne compte aucune tentative ratée.

---

## Sécurité : le lot 1 de l'audit est corrigé (23 août 2026)

Un audit hostile complet a été mené sur le dépôt. Le détail des décisions est en
`ARCHITECTURE.md` §162 ; ce qui reste à faire est dans `TODO.md`.

| | État |
|---|---|
| **L'isolation entre entreprises** — 42 tables sur 42 en RLS forcée | **tient**, éprouvée en attaquant, pas en relisant |
| C1 — bourrage d'identifiants (28 800 essais/jour → 103) | **fait** |
| C1 — la protection survit à une panne de Redis | **fait** (compteur en base, migration 0062) |
| C1 — mot de passe à 12 caractères, sans mettre dehors les comptes existants | **fait** |
| E1 — `db:seed` ne peut plus vider une vraie base | **fait** |
| E2 — SSRF par l'agenda iCloud | **fait** (domaine, schéma, adresses internes, redirections) |
| E3 — les prix de vente réservés au propriétaire | **fait**, côté serveur |
| M7 — `trustHost` : une seule source de vérité | **fait** |
| M8 — le profil banc ne peut plus servir en production | **fait** |
| Sauvegardes et restauration | **RIEN** — c'est le premier point du lot suivant |
| M1–M6, M9–M12, F1–F13 | **à faire**, listés dans `TODO.md` |

**Deux variables à poser le jour du déploiement**, et leur absence ne se paie pas
pareil : sans `AUTH_TRUST_HOST` (ou `AUTH_URL`), **plus personne ne se
connecte** ; sans `ATLAS_PROXY_SAUTS`, le seuil par visiteur redevient commun à
tout le monde. La temporisation par compte, elle, ne dépend d'aucune des deux.

## Le plan d'arrosage dessiné (23 août 2026)

Son feu vert : *« très bien, tu peux coder la maquette »*.

| | État |
|---|---|
| Le contour du jardin, **union** des zones lues | **fait** (`terrain.ts`) |
| Le tracé des lignes et la tranchée, depuis la nourrice | **fait** (`trace.ts`) |
| Le dessin à l'écran : cotes, tranchée, réseaux en couleur | **fait** (`PlanDessine.tsx`) |
| Ronds/carrés, pleins/creux, losanges — sa planche du 17 août | **fait** |
| `tés + coudes = arroseurs`, **par réseau** | **fait**, et éprouvé ainsi |
| La tranchée partagée coûte zéro au réseau suivant | **fait** |
| Deux morceaux de terrain : liaison en pointillé + réserve | **fait** |
| **Sans nourrice, aucun plan** — ni dessin ni pièces | **fait** |
| La nourrice lue sur le croquis, jamais déduite | **fait** (`lire-croquis.ts`) |
| Quel arroseur, quelle buse, quelle portée, par réseau | **fait** |

**Non vérifié ici :** la lecture réelle d'une photo de croquis. Cet
environnement n'a aucune clé de vision — le modèle doit maintenant rendre les
positions des zones et l'endroit de la nourrice, et **cela n'a pas pu être
éprouvé** (`AGENTS.md`). C'est le premier essai à faire sur son banc.

Le détail : `ARCHITECTURE.md` §150.

### Discuter le plan (23 août 2026)

| | État |
|---|---|
| Un fil et un **champ libre** sous le plan | **fait** (`DiscuterLePlan.tsx`) |
| Atlas pose une **consigne**, jamais un tracé | **fait** (`consignes.ts`) |
| La discussion ne s'affiche **qu'avec un plan** | **fait**, et éprouvé par l'absence |
| **Aucune phrase pré-écrite** | **fait** |
| La nourrice **ne se discute pas** | **fait**, et l'écran le dit |
| Une référence hors catalogue est **refusée** | **fait**, sans jeter la réponse |
| Rien n'est enregistré — les paramètres voyagent | **fait** |

**Non vérifié ici :** le parcours entier (il faut une clé de vision pour obtenir
un plan). Les règles pures le sont : `test-consignes-arrosage.ts`,
`test-discussion-plan.ts`.

Le détail : `ARCHITECTURE.md` §167.

### Le moins de vannes, pas le moins d'arroseurs (23 août 2026)

| | État |
|---|---|
| Le choix de buse vise **le moins de vannes** | **fait** — l'ancien critère devient le départage |
| Le quinconce ne se resserre plus **sous la portée** | **fait** — sa règle du 17 août |
| Son jardin du 23 août : **2 réseaux** au lieu de 5 | **fait**, et éprouvé |
| Le carré de 12 m : **9 × 3504 buse 0,75** | **fait** — sa pose du 21 août |

Le détail : `ARCHITECTURE.md` §170.

### Lire un croquis à main levée (23 août 2026)

| | État |
|---|---|
| Un croquis **pas à l'échelle** se lit quand même | **fait** (`echelleTolerante`) |
| Le trajet du regard garde sa règle **stricte** | inchangé, et éprouvé |
| La **haie** donne l'échelle, elle aussi | **fait** |
| Dernier recours : la plus grande cote sur l'étendue du dessin | **fait**, marqué « approchée » |
| Un agencement illisible ne retire que le **dessin**, pas le plan | **fait** |
| Le refus n'accuse plus les cotes quand elles sont là | **fait** |
| Les **trois points qui soufflent** pendant la lecture | **fait** (`PointsQuiSoufflent`) |

Le détail : `ARCHITECTURE.md` §149.

### Ses deux corrections du 23 août

| | État |
|---|---|
| La pluviométrie **ne sépare plus** deux vannes | **fait** — *« ne prends pas en compte la pluviométrie »* |
| Le matériel sépare toujours (turbine ≠ tuyère) | inchangé, et éprouvé |
| Un réseau nomme **tous** ses modèles, comptés | **fait** (`materiels`) |
| Les pièces se comptent en **« 13x »**, plus en « 13 u » | **fait**, des deux côtés |
| Les mètres restent des mètres (« 80 ml ») | **fait** |

Le détail : `ARCHITECTURE.md` §151.
## Le planning ne promet plus ce qu'il ne peut pas tenir (23 août 2026)

| | État |
|---|---|
| « Ajouter un chantier » disparaît quand rien n'attend de jour | **fait** (`AjoutAuJour`) |
| Le cul-de-sac « Aucun chantier n'attend de jour » retiré du geste | **fait** — la phrase reste sous « Sans date », à sa place |
| Deux mesures : le bouton part, et il revient | **fait** (`test-planning-e2e.ts`) |

---

## Le mode nuit se lit (22 août 2026)

*« Le mode nuit est illisible. Corrige ça. »* — sa capture du planning.

| | État |
|---|---|
| Ce qu'on écrit sur un aplat plein suit la charte (`surPlein`) | **fait** — 8 endroits, `#faf9f5`/`#fff`/`fill="white"` |
| Les voiles d'encre suivent la charte (`voile()`) | **fait** — calendrier, interrupteur d'agenda |
| Alerte, bordeaux et vert pâle deviennent des jetons de charte | **fait** — teinte gardée, clarté accordée |
| Les cinq chartes claires, intactes au caractère près | **fait**, et fixé par une suite |
| Contrôle sans navigateur, sur les sept palettes | **fait** (`test-chartes-lisibles.ts`) |
| Contrôle qui REGARDE l'écran, Origine contre Nuit | **fait** (`test-mode-sombre-lisible-e2e.ts`) |

Non couvert : les états qui ne s'ouvrent qu'au doigt et les écrans profonds — le
parcours de la suite porte six écrans. Détail : `ARCHITECTURE.md` §160.

---

## Proposer une date : le calendrier du planning (22 août 2026)

Sa demande, validée sur planche 91 puis codée trait pour trait.

| | État |
|---|---|
| Le calendrier du planning dans « Choisir la date » | **fait** (`MoisCharge`, partagé avec l'écran Planning) |
| Toucher un jour dit **qui y est déjà**, avec son équipe | **fait** (`JourneeRegardee`) |
| **Regarder n'est plus retenir** — « Proposer ce jour » engage seul | **fait** |
| Un jour complet reste **touchable** | **fait**, à sa demande |
| La durée va jusqu'à **200 jours** | **fait** (`durees-chantier.ts`) |
| La charge et le chargement partagés, jamais recopiés | **fait** (`useOccupation`, `contextePlanning`) |

Le détail et les partis pris : `ARCHITECTURE.md` §143.

---

## De la dictée au devis : la chaîne part TOUTE SEULE (21 août 2026)

Sa panne de Madame Lucie : il dicte, ferme l'application, revient, clique le nom
— et n'arrive pas sur son devis.

| | État |
|---|---|
| La liste mène au **devis** dès qu'une dictée existe | **fait** (`chantier-etat.ts`) |
| Le devis **se prépare lui-même** en arrivant, sans qu'il appuie sur rien | **fait** (`devis-a-preparer.ts`, `PreparationDictee.tsx`) |
| Sortie de secours si la chaîne échoue : « Ouvrir le devis tel quel » | **fait** |
| La séquence entière rejouée au navigateur | **fait** (`test-madame-lucie-e2e.ts`) |
| La qualité de la rédaction avec une VRAIE clé | **non vérifiée ici** — `npm run verifier:dictee`, sur son espace |

Le détail et les partis pris : `ARCHITECTURE.md` §142.

---

## Diagnostic végétal — le module est prêt, **sa base est vide**

**Posé le 20 août 2026.** Troisième outil de l'onglet Paysage
(`/paysage/diagnostic`), après l'arrosage et la fiche de chantier.

| | État |
|---|---|
| Schéma (12 tables, migration 0056) | **fait** |
| Moteur déterministe : rapprochement, arbitrage, confiance | **fait**, éprouvé sans base ni réseau |
| Observation par un modèle de vision, vocabulaire fermé | **fait** — l'appel réel **non vérifié** ici, faute de clé |
| Écrans : prise de photo, résultat, relance, refus | **faits** |
| Retrait des métadonnées EXIF (JPEG/PNG/WebP) | **fait**, éprouvé sur l'octet |
| Conservation configurable + purge planifiée | **fait** |
| Rattachement facultatif à un chantier | **fait** |
| Import de fiches : schéma, huit refus, traçabilité | **fait**, éprouvé contre des fiches fautives |
| **Contrôle d'intégrité champ par champ après import** | **fait** — bloque la validation au moindre écart, et « validée » est impossible sans lui (contrainte) |
| **L'hôte identifié AVANT la maladie** | **fait** — sans essence établie, Atlas demande une photo puis refuse |
| Classement sémantique | **pas fait** — l'interface et son verrou existent, l'implémentation non |
| **Fiches phytosanitaires réelles** | **3 sur ~50** — fomès des résineux (DSF, 2013), anthracnose du platane et anthracnose du chêne et du hêtre (Ephytia/DSF, 2024) |

**La dernière ligne est le seul vrai reste, et elle n'est pas du code.**

La chaîne entière est éprouvée de bout en bout sur une donnée RÉELLE : récolte
du document officiel → lecture → saisie → contrôles → import → rapprochement →
conclusion (« Fomès des résineux · confiance probable », le plafond venant de la
fiche elle-même, qui déclare qu'une photo ne fait qu'orienter).

**Et la relance photo est éprouvée sur des fiches RÉELLES depuis le 20 août.**
Les deux anthracnoses donnent la même nécrose brune sur une feuille ; sans
l'essence, le moteur ne tranche pas et demande *« Photographiez une feuille
entière, posée à plat. »* — puis conclut à la seconde photo, l'invariant « une
seule relance » tenant. C'est le premier usage réel du mécanisme, et il a fallu
lever deux limites pour l'atteindre : une confusion ne pouvait relier que deux
fiches d'un **même fichier**, et son écriture se perdait **en silence** quand la
fiche visée n'était pas encore en base (`ARCHITECTURE.md` §135).

**Ce qui limite le rythme n'est pas la saisie mais le TYPE de document.** Les
bilans régionaux nomment les problèmes sans décrire les symptômes assez
précisément ; les **fiches-type** le font, et une seule a suffi pour une fiche
complète. INRAE (Ephytia) en contient beaucoup — **sa licence de réutilisation
est le vrai point bloquant**, et c'est une décision, pas du code.

---

## Ce qu'est Atlas

**La direction, dans ses mots (13 août 2026) :** *« créer un deuxième cerveau au
sein de l'application, pour qu'elle s'utilise comme un assistant de gestion /
devis, facture, planning. Elle doit apprendre, enregistrer, s'améliorer,
s'auto-alimenter. »*

**Ce qui apprend déjà :** la mémoire des prix facturés (`lecons_prix`), les cinq
grilles (remplies par les devis réels), la base documentaire. **Ce qui ne retient
rien, par ordre de poids :** le temps réel d'un chantier — donc Atlas ignore si
ses estimations de durée sont justes, alors que c'est la durée qui fait le prix —,
les coûts de chiffrage, les délais de paiement réels, et ce qu'un client refuse.
Le détail est dans `ARCHITECTURE.md` §90 et `docs/QUESTIONS.md` §17.

**L'IA EST BRANCHÉE, et ce n'est plus une hypothèse.** Le patron, le 21 août
2026 : *« il y a une clé IA, il y a Anthropic, elles sont connectées, les deux
clés »*. Sur son espace, la dictée est transcrite, les devis rédigés et les
photos regardées pour de bon — l'arrosage, le diagnostic végétal, le ticket de
caisse. Le poste de l'agent, lui, n'a aucune clé : ce qui en dépend se vérifie
**sur son espace**, jamais ici, et ne se déclare jamais impossible
(`CLAUDE.md` §1 ter).

**La leçon qui commande ce chantier :** `historique_prix` était lue et jamais
écrite. Devant toute idée d'apprentissage, la question n'est pas « avons-nous une
table ? » mais **« qui l'écrit, et à quel moment du parcours ? »**

Un agent au service de l'artisan patron, « comme un comptable » : il prépare les
devis, les envoie au client avec une proposition de date, recueille la réponse,
planifie le chantier, construit la facture à la fin, et tient le relevé de TVA
collectée.

Le parcours complet et ses points d'arrêt sont décrits dans **`docs/AGENT.md`** —
c'est le document de référence du produit.

**Trois arrêts, décidés et non négociables :**

1. Avant l'envoi du devis — une seule question : *une date, ou deux au choix du
   client ?*
2. À la réponse du client — le chantier se planifie, ou revient au patron.
3. Avant le départ de la facture — *rien n'a changé depuis le devis ?*

---

## Terminé et vérifié

**Chercher un client (20 août 2026).** La liste des clients porte une barre de
recherche : il tape un nom, la liste se réduit à chaque frappe. Sans accents,
sans casse, sans ponctuation, et dans n'importe quel ordre de mots. Règle pure
dans `src/lib/recherche-client.ts` (`ARCHITECTURE.md` §134), éprouvée sans
navigateur **et** au navigateur.

### Le socle (antérieur à cette série de travaux)

Chantiers, photos, note vocale, transcription, informations structurées, calcul
du prix, devis PDF, planning, catalogue, réglages tarifs. Authentification
(Auth.js), isolation par entreprise (RLS `FORCE`), stockage de fichiers,
limitation de débit, purge planifiée, journalisation. Assistant IA en lecture
seule avec quinze outils.

### Le parcours entretien : modèle → passage → rapport

Le troisième parcours du produit, à côté de devis → facture. Demandé le 16 août
2026, arbitré sur maquettes, codé les 16 et 18. Le récit complet, les décisions
et ce qui a été écarté : `ARCHITECTURE.md` §128.

| Brique | Où c'est |
|---|---|
| Le modèle de fiche — **un seul par entreprise**, jamais rangé par client | `src/server/repositories/prestations-entretien.ts` (migration `0051`) |
| L'écran où il le compose, retrait réversible | `src/app/reglages/fiche-entretien/` |
| Les règles pures du passage — repli sur le client, temps, empêchements d'envoi | `src/lib/passage-entretien.ts` |
| Le passage et ses lignes **copiées** du modèle | `src/server/repositories/passages-entretien.ts` (migration `0055`) |
| L'outil, dans l'onglet Paysage : ouvrir, cocher, nommer le client, envoyer | `src/app/paysage/fiche/` |
| La page que le client reçoit, lue par jeton sans session | `src/app/entretien/[jeton]/` |

**Trois invariants à ne pas rouvrir :**

- **un rapport parti ne change plus jamais** — les lignes et le nom du client
  sont copiés, pas relus. C'est ce qui en fait une preuve de passage ;
- **le client ne lit que ce qui a été fait**, et le tri est en base ;
- **rien ne part tout seul** : le message se prépare, il l'envoie de sa
  messagerie (`docs/A-FAIRE.md` §5).

**Ce qui n'est PAS fait, et qu'il ne faut pas annoncer** : le PDF du rapport, et
le bouton « J'ai bien reçu » horodaté sur la page du client.

### Le parcours devis → facture

| Brique | Où c'est |
|---|---|
| Envoi du devis au client, une ou deux dates | `src/app/chantiers/[id]/export/EnvoiAuClient.tsx` |
| Canal de communication recueilli à la création du chantier | `src/app/chantiers/nouveau/` |
| Jours libres du patron, calculés une seule fois pour tous les usages | `src/lib/disponibilites.ts` |
| Page publique de réponse du client (sans session) | `src/app/devis/[jeton]/` |
| Cycle d'envoi, jeton, expiration, réponse | `src/server/repositories/envois-devis.ts` |
| Suivi de ce que devient le devis (5 états) | `src/lib/etat-envoi.ts` |
| Statut affiché d'un chantier, de brouillon à facturé | `src/lib/chantier-etat.ts` |
| Retoucher le devis à la voix — elle propose, il coche (15 août) | `src/lib/retouches-devis.ts`, `src/server/ai/services/retouches-devis-service.ts`, `src/app/chantiers/[id]/devis-complet/DicterDansLeDevis.tsx` |
| **Et DICTER le chantier dans le devis** (20 août) — il raconte les travaux, hésitations comprises, et obtient des lignes rédigées avec leurs mesures. Aucun prix inventé. La rédaction dépend d'un modèle : `npm run verifier:dictee` la vérifie **là où il y a une clé**, et refuse de rendre un vert sans (`ARCHITECTURE.md` §113) | `src/lib/redaction-lignes.ts`, `src/lib/unites-tarif.ts`, `scripts/verifier-dictee-devis.mts` |
| Le prix accordé au client — remise en % sous le total, jusqu'à la facture (16 août) | `src/lib/reduction-devis.ts`, migration `0048` |
| La fiche d'un client — ses chantiers, ce qu'il doit, ce qu'on lui fait (16 août) | `src/lib/fiche-client.ts`, `src/app/clients/[id]/page.tsx` |
| **Un client est RETROUVÉ, plus recréé** à chaque chantier — rapprochement automatique, refusé si une coordonnée contredit (17 août) | `src/lib/rapprochement-client.ts`, `trouverOuCreerClient` |
| **Et il se RETIRE pour de bon** (17 août) — un « − » en face de la ligne (sa proposition B), écrire 0 %, vider la case, ou le dire à la voix. Les deux derniers chemins étaient cassés : l'écran gardait une remise que la base n'avait plus, et la réécrivait au passage suivant (`ARCHITECTURE.md` §120) | `src/app/chantiers/[id]/devis-complet/` |
| Notification « devis retourné » à l'accueil | `src/app/Notifications.tsx` |
| Reprise d'un devis retourné en nouvelle version | `src/app/chantiers/[id]/export/actions.ts` |
| Onglet « Terminés » et fin de chantier | `src/app/termines/` |
| Facture bâtie depuis le devis, arrêt 3 | `src/app/chantiers/[id]/facture/` |
| **Facture transmise par SMS ou par e-mail**, au choix, coordonnée saisie sur place | `src/app/chantiers/[id]/facture/TransmettreLaFacture.tsx` |
| **Facture téléchargeable**, sous un nom qui porte son numéro | `src/app/api/factures/[id]/pdf/route.ts` |
| **Chemin vers la facture sans passer par la fiche**, et rangement en un seul onglet. Il partait du planning jusqu'au 21 août 2026 ; l'écran refait ne le porte plus, et c'est la liste des « Terminés » qui y mène — sur sa ligne, ou par l'onglet « À facturer » | `src/lib/onglet-chantier.ts`, `src/app/termines/ListeTermines.tsx` |
| Installation sur téléphone : icône, plein écran, marges de sécurité | `src/app/layout.tsx`, `src/app/globals.css`, `scripts/generer-icones.mjs` |
| Relevé de TVA collectée, par trimestre | `src/app/termines/tva/` + `src/server/trimestre.ts` |
| Devis PDF reprenant le modèle du patron, sur autant de pages qu'il faut | `src/server/pdf/devis-pdf.ts` |
| Découpage de la dictée en prestations, matériel, déchets, durée, équipe | `src/server/orchestrateur/analyse-demande.ts` |
| Planning en demi-journées et nombre d'équipes (le client ne voit que la date) | `src/lib/disponibilites.ts` + `drizzle/0019_creneaux_et_equipes.sql` |
| Correction demandée par le client, avec son message porté au patron | `src/app/devis/[jeton]/formulaire.tsx` + `src/lib/etat-envoi.ts` |
| Écrire le devis soi-même, sans passer par la proposition de prix | `src/app/chantiers/[id]/informations/InformationsClient.tsx` → `prix?saisie=manuelle` |
| Transmission au client : messagerie ouverte **au bon destinataire**, canal changeable, coordonnée saisissable sur place | `src/app/chantiers/[id]/export/TransmettreAuClient.tsx` |
| **Le contact manquant se saisit dans la feuille d'envoi**, au lieu de renvoyer vers un écran retiré du tiroir (11 août 2026, `ARCHITECTURE.md` §62) | `src/app/chantiers/[id]/export/EnvoiAuClient.tsx` |
| **De la dictée au devis en un seul geste** : prestations, durée, équipe, prix, devis | `src/server/services/devis-depuis-dictee.ts` + `src/app/chantiers/[id]/DevisDepuisDictee.tsx` |
| La dictée est lue mot à mot quand aucun modèle ne répond — et l'écran le dit | `src/server/ai/lecture-litterale.ts` + `drizzle/0021_lecture_dictee.sql` |
| Rédiger le devis **entièrement à la main**, depuis la fiche du chantier | `src/app/chantiers/[id]/page.tsx` → `prix?saisie=manuelle` |
| Durée du chantier à la molette (½ journée → 100 jours), sur les deux écrans | `src/lib/durees-chantier.ts` + `src/app/chantiers/[id]/BandeDuree.tsx` |
| L'espace d'essai se met à jour seul, et l'application annonce sa version | `.devcontainer/mettre-a-jour.sh` + `src/server/version-executee.ts` |
| Créer un chantier sans rien saisir : son nom se déduit du client, de l'adresse, ou de la date | `src/lib/nom-chantier.ts` |
| **Le devis écrit à la main, document entier** : émetteur, IBAN, client, quantités, prix unitaires, TVA, conditions | `src/app/chantiers/[id]/devis-complet/` |
| **Emporter toutes ses données**, en un appui : un ZIP avec les 26 tables, les photos et les PDF, rangés par client puis par chantier (26 septembre 2026) ; d'une dictée, ses mots, jamais son audio (26 décembre 2026) | `src/server/repositories/export-entreprise.ts` + `src/app/api/mes-donnees/` + `src/lib/archive-zip.ts` |
| **L'agent s'arrête et demande ce qui fait le prix** (technique, diamètre), et se tait sur le reste | `src/lib/questions-chiffrage.ts` + `drizzle/0022_precisions_chantier.sql` |
| **Il retient ce que le patron chiffre**, et le lui rappelle sur le chantier comparable suivant | `src/lib/lecons-prix.ts` + `drizzle/0023_lecons_prix.sql` |
| **L'adresse se propose pendant la frappe** et se choisit d'un doigt — Base Adresse Nationale, jamais Google, et le champ reste libre | `src/components/atlas/ChampAdresse.tsx` + `src/server/adresses/base-adresse-nationale.ts` |
| **La note vocale lit un numéro et un e-mail dictés en toutes lettres**, sans qu'il ait à les annoncer | `src/lib/nombres-dictes.ts` + `src/lib/coordonnees-dictees.ts` |
| **L'agenda extérieur, au choix de l'artisan** — Atlas tient compte d'un agenda Google s'il le relie, lit ses créneaux occupés **et leurs intitulés**, et les affiche sur le planning. Ses identifiants Google se collent dans l'application. Sans raccordement, rien ne change | `src/lib/agenda-externe.ts` + `src/server/agenda/` + `src/app/reglages/agenda/` + `drizzle/0032_agendas_externes.sql` + `drizzle/0033_identifiants_google_par_entreprise.sql` |
| **L'agenda iCloud, dans les deux sens** — Atlas lit les créneaux occupés du compte Apple et **n'y propose plus** de date ; s'il l'allume, il pose ses chantiers dans le calendrier qu'il désigne et les retire quand il déplanifie. Les deux fournisseurs se fondent en une seule carte d'occupation. **Réserve : aucun échange réel avec iCloud n'a eu lieu ici** (réseau refusé) — voir `ARCHITECTURE.md` §75 | `src/lib/ics.ts` + `src/lib/caldav.ts` + `src/server/agenda/apple.ts` + `src/server/repositories/agenda-apple.ts` + `drizzle/0035_agenda_apple.sql` |
| **Le vocabulaire du métier**, écrit une fois et envoyé avec chaque dictée — réservé à l'éditeur. Vingt-sept entrées tirées de devis réels (huit règles, dix-neuf mots) ; budget de 9 000 caractères dont un quart réservé à ses corrections, et tout tient aujourd'hui à cinq cents caractères près | `src/app/reglages/vocabulaire/` + `src/lib/consigne-metier.ts` + `drizzle/0030_vocabulaire_devis_reels.sql` + `drizzle/0031_vocabulaire_corrige.sql` |
| **Le devis se découpe en lignes vendables** : abattage + broyage + évacuation ensemble, la fente à part, sans point-virgule | `src/lib/lignes-vendables.ts` |
| **Cinq grilles de prix** — abattage (technique × diamètre), fendage (hauteur × diamètre), dessouchage (diamètre), haie (au ml), grumes (à la tonne) — nées vides et remplies par ses devis | `src/lib/grille-prix.ts` + `src/app/reglages/prix/` + `drizzle/0029_grumes_a_la_tonne.sql` |
| **Le retour de la messagerie ramène à l'accueil**, avec un mot qui dit ce qui a été transmis | `src/lib/annonce-transmission.ts` + `src/components/atlas/AnnonceTransmission.tsx` |
| **Proposer une date jusqu'à 18 mois**, sans montrer au client plus de trois semaines autour | `src/lib/disponibilites.ts` (`fenetrePatron`, `bandesVisibles`) |
| **Un calendrier des deux côtés**, où les jours déjà pris sont barrés et ne se choisissent pas | `src/lib/calendrier.ts` + `src/components/atlas/Calendrier.tsx` |
| **Déposer sa liste de prix Excel ou CSV**, avec aperçu avant écriture | `src/app/reglages/ImportTarifs.tsx` + `src/lib/import-tarifs.ts` + `src/server/import/lire-classeur.ts` |
| **La TVA quand le client PAIE, et non quand la facture part** — le relevé se calcule sur la date du règlement (défaut légal d'une prestation de services, CGI art. 269-2-c) ; les factures parties attendent dans « Ma TVA » et y entrent d'un appui. Les acomptes n'apportent que leur part. Réglage encaissements / débits. Le passé ne bouge pas : la migration a supposé réglées les factures déjà émises, et le dit (`ARCHITECTURE.md` §110) | `src/lib/exigibilite-tva.ts` + `src/server/repositories/paiements-facture.ts` + `src/app/termines/tva/` + `drizzle/0045_paiements_et_exigibilite.sql` |
| **Ses tranches et ses travaux, au lieu des nôtres** — les diamètres, les hauteurs, les façons d'abattre et les travaux s'ajoutent et se retirent (écran « Mes prix » et écran « Mes mesures »). Retirer n'efface aucun prix : les cases sont rangées et reviennent. Un travail ajouté n'est PAS reconnu par le chiffrage depuis une dictée, et l'écran le dit (`ARCHITECTURE.md` §105) | `src/lib/grille-prix.ts` + `src/server/repositories/grilles-reglables.ts` + `src/app/reglages/prix/` + `drizzle/0041_tranches_et_natures_de_grille.sql` |
| **L'unité d'un tarif se CHOISIT** dans un bandeau déroulant (jour/homme, m², ml, heure, forfait, tonne, « aucune ») — la case reste libre pour le stère et l'arbre. Ce qu'elle évite : le rapprochement se fait à la lettre près, et « jours/homme » mal tapé faisait cesser la multiplication en silence (`ARCHITECTURE.md` §101) | `src/lib/unites-tarif.ts` + `src/components/atlas/ChoixUnite.tsx` + `src/app/reglages/ReglagesClient.tsx` |

### Le plan d'arrosage automatique — les maquettes, ESSAYABLES depuis le 17 août 2026

**Ce titre disait « rien n'est codé » : ce n'est plus vrai depuis le 20 août.**
L'outil vit dans l'application — voir §« Le plan d'arrosage vit DANS
l'application » plus bas. Ce qui suit décrit les **maquettes** de `appli/`, qui
restent la référence du calcul et l'endroit où il essaie une idée avant qu'elle
soit codée.

**Du croquis au plan, sa demande du 18 août :** *« une fois que j'ai envoyé la
photo, il y a le petit encart où on choisit la marque. Tout ce qu'il y a en
dessous, tu peux le supprimer. Et tu me fais le plan en couleur avec les
différents réseaux [...] et la liste des pièces à acheter. »*
→ **`appli/arrosage-croquis.html`** : un seul écran de saisie (la photo, la
marque), puis le plan en couleur et les pièces rangées en casiers. La lecture de
la photo y est **simulée**, et la page le dit en rouge ; le plan et la liste,
eux, sont vraiment calculés.

**Le calcul est commun aux deux pages : `appli/arrosage-calcul.js`.** Il n'a pas
été recopié — cette liste est ce qu'il commande chez son fournisseur, et deux
versions qui divergent font deux camions de pièces (`ARCHITECTURE.md` §126).

**La page qui calcule pour de bon : `appli/arrosage.html`**, publiée avec
l'appli, donc ouvrable au téléphone. Point d'eau, zones, secteurs, durées par
saison, plan et liste du matériel : tout se refait à chaque frappe.

**Sa décision sur la sortie, le 17 août :** *« il faut simplement créer le plan
et la liste du matos à acheter, ensuite moi j'envoie à mes fournisseurs, ils me
font un devis, puis je repasse par le circuit normal de l'application. »* Donc
**aucun prix** dans cet outil — le devis client emprunte le parcours qui existe.

### Le raisonnement, en trois planches sans JavaScript

**Sa demande :** *« un outil pour les paysagistes pour réaliser des plans
d'arrosage automatique. »* Terrain neuf : le produit ne parlait pas d'arrosage.

Trois planches, **aucune ligne de `src/`** : `docs/maquettes/69` (par où il entre
son jardin : la feuille, les zones, le plan dessiné), `70` (le découpage en
secteurs — rien à y choisir, c'est de l'arithmétique), `71` (ce qui en sort : le
devis, la carte du coffret, le plan client).

**Ce qui attend sa décision** : par où il entre, et par quelle sortie on
commence. Ma recommandation, écrite sur les planches : **les zones**, puis **le
devis** — c'est la seule entrée qui rend du temps de bureau, et la seule sortie
qui n'ouvre aucune plomberie nouvelle. Le détail est dans `TODO.md`
§ « 0 quaterquadragies ».

**Ce qui est déjà su du métier, et qui ne se rediscutera pas** : le débit se
mesure au seau ; une seule pluviométrie et un seul rythme par secteur ; aucun
prix inventé ; rien ne part tout seul. Les pertes de charge restent hors du
calcul, et c'est dit sur la planche plutôt que passé sous silence.

### Apparier deux demi-journées, par la route (16 août 2026)

Sa demande du 13 août — *« proposer deux demi-journées pour faire une journée,
mais de deux chantiers qui sont les plus proches »* — et sa décision du 16 :
**par la route**, après vérification du service de l'IGN sur une machine qui a
le réseau.

| Brique | Où c'est |
|---|---|
| Les règles pures : vol d'oiseau, seuil, classement, phrase affichée | `src/lib/appariement-demi-journees.ts` |
| Le trajet demandé à la Géoplateforme de l'IGN — sans clé, sans compte | `src/server/itineraire/geoplateforme.ts` |
| L'assemblage : rattrapage des coordonnées, présélection, appels, classement | `src/server/planning/appariement.ts` |
| Les coordonnées d'un chantier, et l'adresse qui les a produites | `drizzle/0049_coordonnees_chantier.sql` |
| ~~Le bandeau sous la journée dépareillée~~ — **retiré de l'écran le 21 août 2026** : la planche 84 n'en porte pas. Le calcul, lui, reste | `src/server/planning/appariement.ts` |
| La vérification du vrai service, là où il y a du réseau | `.github/workflows/itineraire.yml` |

**Ce qui protège le service public** : le vol d'oiseau classe et écarte d'abord,
chez nous, sans appel ; la route ne départage que les trois premiers. **Ce qui
ne sort pas d'Atlas** : deux paires de nombres, jamais un nom ni une adresse en
clair — tenu par un contrôle (`scripts/test-itineraire-ign.ts`).
`ARCHITECTURE.md` §117.

### Conformité RGPD

| Brique | Où c'est |
|---|---|
| Registre des traitements, sous-traitants, conservation | `docs/RGPD.md` |
| Grille de choix des fournisseurs d'IA, et leurs tarifs relevés | `docs/TRANSCRIPTION.md` |
| Relevé des tarifs d'IA à leur source (le réseau de l'agent les refuse) | `.github/workflows/relever-tarifs-ia.yml` |
| Refus de démarrer en production avec l'IA simulée | `src/server/env.ts` |
| Ce que l'application utilise vraiment, dit à l'écran | `src/lib/etat-ia.ts`, `src/app/reglages/` |
| Acceptation des documents légaux, avec empreinte | `src/app/documents-legaux/` |
| Purge de l'audio après transcription réussie | `src/server/retention.ts` |
| Export des données d'un client | `src/server/repositories/donnees-client.ts` |
| Effacement d'un client, respectant la conservation légale | idem |

### Le numéro du client, pris pour un téléphone (13 août 2026)

Deuxième passe sur le même défaut. Le 12 août, l'en-tête `format-detection`
avait été posée et annoncée comme réglant l'affaire ; le 13, le patron ouvre son
devis **depuis un SMS** et reçoit la même « Hydration failed », signature d'iOS
comprise — sur un banc à jour, vérifié par sa fiche d'état. Une vue intégrée à
Messages ne lit pas cette en-tête, et c'est le seul chemin par lequel son client
arrive sur la page.

| Brique | Où c'est |
|---|---|
| La règle : découper un numéro pour qu'il ne ressemble plus à un téléphone | `src/lib/numero-document.ts` |
| Ce qui répare vraiment — la coupure du texte aplati par `inline-flex` | `src/components/atlas/NumeroDeDocument.tsx` |
| Contrôles purs, sans navigateur | `scripts/test-numero-document.ts` |
| Le texte réellement aplati, lu sur un VRAI devis | `scripts/test-detection-automatique-e2e.ts` |
| Le pourquoi, le coût assumé et ce qui reste non prouvé | `ARCHITECTURE.md` §81 |

**Non éprouvé ici, et ça ne peut pas l'être** : la détection appartient à un
logiciel fermé d'Apple, absent de cet environnement. À faire confirmer par le
patron, depuis ses SMS (`TODO.md`).

### Le jour barré qui se faisait passer pour un jour pris (16 août 2026)

L'écran refusait une date sans dire pourquoi, et la phrase désignait une
occupation qui n'existait pas. La règle, elle, était juste : un jour vide se
barre quand la durée du chantier déborderait sur un lendemain plein.

| Brique | Où c'est |
|---|---|
| La phrase, et le cas reproduit qui la justifie | `src/lib/jours-barres.ts` |
| Le calendrier — le même pour le patron et pour son client | `src/components/atlas/Calendrier.tsx` |
| Contrôles purs : le fait, la phrase, et la consigne côté client | `scripts/test-jours-barres.ts` |
| Le pourquoi, et ce qui n'a PAS changé | `ARCHITECTURE.md` §115 |

### L'écran d'erreur qui ne menait nulle part (11 août 2026)

Un serveur redémarré sous un onglet resté ouvert, et les morceaux de code
changent de nom. Le patron a lu « Failed to load chunk » avec pour seul recours
un « Réessayer » qui refait le même rendu, avec les mêmes adresses mortes.

| Brique | Où c'est |
|---|---|
| La décision : reconnaître, recharger une fois, savoir s'arrêter | `src/lib/reprise-erreur.ts` |
| Le corps commun des neuf écrans d'erreur | `src/components/atlas/CorpsErreur.tsx` |
| Contrôles purs, dont son message exact et les cinq formulations de navigateurs | `scripts/test-reprise-erreur.ts` |
| La panne rejouée dans un vrai navigateur, à l'écran du patron | `scripts/test-reprise-morceau-e2e.ts` |
| La capture, pour regarder l'écran | `scripts/capture-reprise-morceau.mts` |
| Le pourquoi, et ce qui n'est pas couvert | `ARCHITECTURE.md` §63 |

### La session fantôme (10 août 2026)

Un cookie Auth.js est signé : il survit à la disparition du compte qu'il
désigne. Refaire le jeu de démonstration suffisait à enfermer le patron
dehors — l'application le laissait entrer, puis refusait toute écriture.

| Brique | Où c'est |
|---|---|
| Route qui efface les cookies et renvoie à la connexion | `src/app/api/session-perimee/route.ts` |
| Contrôle du compte, dans le **layout** (307 sans JavaScript) | `src/components/atlas/GardeEtapesDuCompte.tsx`, qui appelle `src/server/garde-etapes-du-compte.ts` |
| Compte disparu ≠ compte sans entreprise | `src/server/session-ctx.ts` |
| Contrôle, cinq points dont un navigateur sans JavaScript | `scripts/test-session-perimee-e2e.ts` |
| Le pourquoi, et les trois défauts trouvés à l'essai | `ARCHITECTURE.md` §54 |
| Le port du banc, rendu public à **chaque allumage** (le déclarer ne suffit pas) | `.devcontainer/ouvrir-port.sh` + `scripts/test-ouvrir-port.ts` |
| Un seul banc à la fois, et le veilleur ne tue plus la bascule | `.devcontainer/bascule-en-cours.sh` + `scripts/verrou-banc.mjs` + `scripts/test-bascule-veilleur.ts` (`ARCHITECTURE.md` §56) |

### La refonte de l'interface (10 août 2026)

**Mise à jour du 16 août 2026 :** « Nouveau chantier » a grossi — *« les
capitales, gros et très gras »*, choisi sur `docs/maquettes/67` : 13 px,
graisse 800, 0,22 em, rond de 42 px. `docs/maquettes/24-le-bouton-retenu.html`
n'est plus la référence du libellé et porte un bandeau qui le dit ; elle reste
celle du geste (onde, tours, grains), qui n'a pas bougé.

Le patron a arrêté un écran après une soirée de maquettes
(`docs/maquettes/`, treize propositions), puis l'a fait poser dans
l'application. Ce qui est **fait** :

- **L'accueil** : le fil qui porte les jours, la perle d'or qui se tient à
  mi-hauteur et désigne le chantier qu'on regarde, puis descend sur le dernier
  jour quand on arrive au bout (corrigé le 11 août 2026 : elle était posée sur le
  chantier en attente, donc tout en bas chez le patron — `ARCHITECTURE.md` §59),
  le trait qui glisse sous les onglets, et « Nouveau chantier » qui monte en
  feuille pendant que la liste recule. **Le fil glisse librement depuis le 11
  août 2026** : `scroll-snap-stop: always` l'arrêtait à chaque chantier — le
  patron le lisait comme du saccadé — et aucune zone qui défile ne montre plus
  sa barre grise. Le masque en dégradé et l'animation d'opacité sont hors de
  cause, c'est **mesuré** (`scripts/mesurer-fluidite-fil.mts`) : ne pas les
  accuser sans relancer la mesure.
- **Le devis, en tête et dans sa synthèse** (13 août) : le chantier ne s'appelle
  plus « Chez Martins » mais « Mr. Martins », et la carte pose le nom
  au-dessus du détail au lieu de les coller par un tiret. La civilité vit dans
  `src/lib/civilite.ts` — **et c'est un défaut, pas une donnée** : sans champ de
  civilité sur la fiche client, une cliente était nommée « Mr. ». **Tranché le
  soir même** : deux pastilles « Mr » / « Mme » au-dessus du nom, **à la création
  seulement** — sur le devis, le mot s'écrit, il ne se choisit pas (le devis est
  le document, pas la fiche). Recopiées sur le devis et la facture. Un client sur
  lequel il n'a rien touché garde l'apparence qu'il avait avant. Le message tout prêt l'aborde de la même façon (« Bonjour
  Mr. Martins »), et l'encart du client porte une phrase qui l'invite à écrire.
  `ARCHITECTURE.md` §77.
- **Le devis à la main** : ses trois zones de texte mesurent leur hauteur au
  lieu de l'estimer (11 août 2026). Elles comptaient les caractères ou les
  retours à la ligne, alors qu'un texte se coupe au mot : le devis cachait 24 px
  de ce que le patron venait d'y écrire.
- **Planning, Terminés, Réglages, relevé de TVA, fiche chantier** : même
  en-tête, mêmes rayons, mêmes capitales.
- **Les six écrans d'étape** : en-tête et boutons. Les corps de **Photos**, de
  **Note vocale**, d'**Informations** et de **Prix** aussi — plus l'en-tête
  d'Informations, oublié le matin même parce que cet écran ne fait pas partie
  des « six ».
- **La typographie** : plus aucune police téléchargée. L'application prend
  celles de l'appareil, comme la maquette que le patron a validée.
- **Le retrait, partout** (10 août, au soir) : le texte glisse, « Retirer » se
  découvre, la ligne tombe, un tiroir la retient. **Huit** endroits, une seule
  mécanique là où il y en avait trois. Les panneaux « Supprimer … ? »
  disparaissent : la sécurité passe d'une confirmation avant à une
  réversibilité après, et **rien n'est écrit tant que le tiroir est ouvert**.
  `ARCHITECTURE.md` §48.
- **L'anneau muet et la pellicule** (10 août, au soir) : sur la fiche
  chantier, la ligne « Note vocale » devient un anneau qu'on touche pour
  écouter — le compteur suit la lecture réelle et l'onde le volume réellement
  enregistré, pas un décor — et les photos une pellicule dans le tiroir du bas,
  case « + » en tête. `ARCHITECTURE.md` §49.
- **La pellicule ajoute sur place, et l'écran Photos n'existe plus** (11 août) :
  le « + » du tiroir ouvre directement le menu du téléphone — *Photothèque ·
  Prendre une photo · Choisir les fichiers* — au lieu de charger un écran puis
  d'y poser une feuille maison. Quatre gestes deviennent deux. Ajouter, regarder
  et retirer se font dans la pellicule ; `/chantiers/[id]/photos` répond 404, et
  une suite le vérifie. `ARCHITECTURE.md` §60.
- **La TVA due, les achats et le scanner de tickets** (13 août) : l'écran porte
  collectée, déductible et reste à payer — chacun copiable. Les achats entrent
  par l'appareil photo ou au clavier (`achats_tva`, migration
  `drizzle/0036_achats_tva.sql`). La lecture d'un ticket est branchée sur les
  clés du patron ; **la vision a dû être ajoutée à la couche IA**, qui ne
  manipulait que du texte. Ce qu'elle rend est une proposition : c'est ce qu'il
  confirme qui compte. Un crédit de TVA s'affiche en négatif, signe et phrase.
  La lecture de son ticket de gazole est vérifiée chez OpenAI depuis le
  22 décembre 2026 (§757) ; **chez Anthropic, qui lit ses tickets en
  production, NON VÉRIFIÉ ICI**.
  `ARCHITECTURE.md` §84.
- **Un ticket daté d'un autre mois ne disparaît plus** (13 août) : le patron
  ajoute un ticket du 24 juillet depuis l'écran d'août ; il était enregistré —
  dans juillet — et **invisible**, l'écran ne montrant qu'une période. La
  feuille annonce désormais la destination avant qu'il appuie, et l'écran l'y
  emmène après. `scripts/test-achat-hors-periode-e2e.ts`, `ARCHITECTURE.md` §91.
- **Une équipe peut partir cinq jours** (14 août) : les absences se notent dans
  Réglages → Équipe, sous les noms (`docs/maquettes/55`, proposition A). Une
  équipe absente **ne compte plus** dans les dates proposées — l'absence est
  traitée comme une occupation, ce qui la fait entrer dans les **quatre**
  calculs de capacité sans changer une signature. Migration
  `drizzle/0044_absences_equipe.sql`. Si toute l'entreprise part, l'agenda
  Google suffisait déjà et rien n'a été écrit pour ça. **Reste faux, et dit :**
  l'équipe d'un chantier est une étiquette, pas une contrainte.
  `ARCHITECTURE.md` §109.
- **Poser une date à la main, enfin possible** (17 août) : *« je peux toujours
  pas poser de date sur les chantiers test »*. Le geste marchait de bout en bout ;
  c'est le RACCORD qui manquait — en touchant un chantier de « Sans date »,
  l'écran écrivait « À poser » et ne bougeait pas, le calendrier restant 231 px
  au-dessus du haut de la fenêtre. `amenerAuCalendrier` existait déjà et
  annonçait servir « depuis deux endroits » : la liste ne l'a jamais appelée.
  **Aucune suite ne le voyait parce que Playwright fait défiler avant de
  cliquer** — un contrôle qui clique éprouve qu'une cible existe, jamais qu'elle
  est atteignable. `ARCHITECTURE.md` §127.
- **« Adresse non renseignée » ouvre l'écran du chantier** (17 août) : la mention
  de l'accueil devient un lien vers `/chantiers/[id]/coordonnees` — l'écran de
  création rouvert, prérempli, qui **enregistre** au lieu de créer. Sa demande,
  puis sa correction : *« que ça m'amène sur la page que je t'ai envoyée sur la
  deuxième photo. Rien de plus, rien de moins. »* **La mention SEULE est la
  cible** : le nom du chantier garde sa reprise du 13 août. **Le nom du chantier
  se recalcule** à l'enregistrement — sans quoi la ligne dirait « Chantier du … »
  pour toujours, le défaut corrigé partout sauf là où il l'a vu. Deux mots
  changent parce qu'ils mentiraient : « Nouveau » et « Créer le chantier ».
  `ARCHITECTURE.md` §124. **Leçon : devant une demande qui touche à un écran,
  chercher d'abord si l'écran existe** — une première planche avait dessiné une
  fiche client de toutes pièces.
- **Le rappel « facture impayée »** (16 août) : le **quatrième** rappel, et le
  seul qui porte un **rythme**. Sa demande : *« faut faire a plus b, mais il faut
  également qu'on puisse régler […] toutes les semaines ou tous les quinze jours,
  mais pas qu'il y ait la notification tous les jours. »* Il paraît à l'échéance
  — envoi **+ le délai de paiement** réglé, ou le jour de l'envoi sinon —, montre
  le **reste dû** (avec le total quand un acompte est arrivé), et s'éteint tout
  seul dès que le règlement est enregistré. « Plus tard » ne classe rien : il
  espace le rappel du rythme choisi, et c'est le **seul moteur** de ce rythme —
  sans geste, la carte reste, parce qu'une carte qui s'endort seule peut passer
  un jour où il n'ouvre pas l'application. La date de report vit sur le
  **chantier**, pas sur la facture : `trg_facture_immuable` refuse toute écriture
  sur une facture émise, et l'affaiblir aurait été un contournement. Migration
  `drizzle/0050_rappel_facture_impayee.sql`, `ARCHITECTURE.md` §118.
  **Deux défauts trouvés sur la capture et par aucun test** — « 1 jours après
  l'échéance », et deux espaces mangées par JSX autour d'un `<b>`. Le contrôle
  écrit contre le premier ne mesurait rien : la valeur d'un `<input>` ne figure
  pas dans `innerText`.
- **Le rappel du devis qui tarde** (16 août) : un **troisième** rappel dans
  Réglages → Notifications — *« Chantier sans devis »*, 4 jours, allumé
  d'origine —, et sa carte **teintée** à l'accueil avec le compte des jours dans
  l'étiquette (« DEVIS EN ATTENTE · 14 JOURS »). Sa demande du 14 août, ses
  décisions du 16 : *« la B et 4 »*, puis *« le G »*. Il ne se déduit d'aucun des
  deux rappels codés le 14 : ceux-là partent d'un ENVOI, et un devis jamais parti
  n'en laisse aucun — celui-ci se lit sur le chantier. Deux règles y sont
  gratuites : il s'efface seul quand le devis part, et un chantier terminé sans
  devis ne réclame plus rien. Migration `drizzle/0046_rappel_chantier_sans_devis.sql`.
  **Le ton lui a été reposé, capture à l'appui — il garde le sien** (« le B »,
  16 août) : c'est le seul des trois rappels où rien n'est encore parti au
  client. **Et le rang est tranché aussi** (« fait la B », 16 août, après trois
  photos) : sur l'accueil, **les rappels passent devant les réponses de
  clients** — ce qu'il doit faire avant ce qu'on lui a répondu —, **avec une
  place garantie à chaque sorte** pour qu'une pile de rappels ne puisse pas
  enterrer un refus (`src/lib/ordre-notifications.ts`). `TODO.md` §0 novivicies.
- **Une carte ne peut plus se reposer à moitié coupée** (16 août) : sa capture —
  *« le premier message est trop haut et le début n'est pas visible »*. Le cadre
  qui défile déclarait `scroll-snap-type` sans qu'aucun enfant n'ait jamais
  déclaré de point d'accroche : la propriété était **inerte depuis le premier
  jour**. Une carte s'arrête désormais à 24 px du bord, hors du fondu de 18 px.
- **« Surtout la page équipe » : l'écran jamais préparé d'avance** (14 août) :
  le banc compile ses écrans à l'avance, mais la liste — écrite à la main —
  ignorait les **sept sous-écrans de Réglages** créés depuis. « Équipe »
  s'ouvrait donc à froid pendant la construction, au-delà de la minute que le
  relais de GitHub accepte. La liste est désormais confrontée aux dossiers
  réels. Et un **bandeau** dit « Version rapide en construction — 12 écrans sur
  19 » puis s'efface seul, pour ne plus confondre « ça bâtit » et « c'est
  cassé ». **Écarté après mesure : bâtir en priorité basse** (aucun gain, la
  contention est le disque). `ARCHITECTURE.md` §103, `docs/maquettes/46`.
- **La TVA au mois ou au trimestre, et son calendrier** (12 août) : Réglages
  porte le choix, le mois coché d'avance — c'est le défaut légal (déclaration
  CA3 mensuelle ; le trimestre est une option sous 4 000 € de TVA due). L'écran
  de TVA et son calendrier suivent : douze pavés ou quatre. **Atlas ne dit
  jamais lequel s'applique** — le seuil porte sur la TVA due, or il ne connaît
  que la collectée. Migration `drizzle/0035_periodicite_tva.sql`.
  `ARCHITECTURE.md` §83.
- **« TERMINÉS » REFAIT** (22 août) : *« je la trouve beaucoup trop compliquée ;
  un utilisateur qui ne connaît pas l'application n'y comprend rien »*. Trois
  simplifications dessinées (planche 90, `appli/termines-simple.html`), **il a
  pris la B**, codée le soir même. **Un seul mois à la fois, qu'on feuillette**
  — `‹ Août 2026 ›`, et un mois vide répond « Rien en juillet 2026 ». **Ce qui
  reste à facturer NE SUIT PAS le mois** : l'onglet « À facturer » montre tout,
  tous mois confondus, parce qu'un chantier de juillet jamais facturé doit
  rester sous ses yeux en août. Les codes graphiques — fil, perles pleines ou
  creuses, pastille dorée, volet replié — sont remplacés par des **mots** :
  « Pas encore facturé », « Facturé le 20 août ». Le compte des factures est en
  **noir gras**, à sa demande. `src/lib/termines-par-mois.ts` porte les règles,
  `ListeTermines.tsx` l'écran. `CHANGELOG.md` du 22 août.
- **LE PLANNING REFAIT** (21 août) : *« cette page est beaucoup trop compliquée
  à comprendre pour les utilisateurs »*, puis deux soirées de maquette, neuf
  corrections, et *« code trait pour trait cette maquette »*. Le mois reste au
  mois — c'est lui qui sert à viser une date lointaine — et la semaine ne
  gouverne que la liste des planifiés. La **fiche du jour est bâtie sur le
  CHANTIER** : son nom une fois, ses demi-journées dessous, sans trait entre
  elles. Un chantier porte **plusieurs équipes, indépendantes le matin et
  l'après-midi** (migration `drizzle/0058_equipes_par_demi_journee.sql`, la
  colonne `chantiers.equipe_id` retirée). Le quota **prévient sans interdire**.
  `ARCHITECTURE.md` §129.
- **La feuille de chantier : le devis sans un seul prix** (21 août) : *« le
  salarié ne doit pas avoir accès au prix [...] le plus simple, ça serait de
  mettre le devis en PDF sans les prix »*. Ce n'est pas un document de plus —
  c'est le devis lui-même, rendu sans ses colonnes de prix (`sansChiffrage`,
  déjà employé par la fiche de chantier). Et les gestes de « Y aller » y vivent
  désormais : Maps, Waze, copier l'adresse, appeler le client — quatre, plus
  cinq. `src/app/api/chantiers/[chantierId]/feuille/pdf/`.
- **« Y aller » : l'adresse du chantier jusqu'au GPS** (12 août) : liens
  universels et jamais `waze://`, qui échoue en silence quand l'application
  manque. Sans adresse, rien ne s'invente : les destinations s'éteignent.
  Retenu après quatre maquettes (`docs/maquettes/29` à `32`). Les gestes ont
  déménagé dans la feuille de chantier le 21 août ; la règle pure, elle, n'a pas
  bougé (`src/lib/itineraire.ts`). Le bouton « Maps » ouvre **Google Maps**
  depuis le 31 août — c'est Plans d'Apple qui est sorti, pas Google.
  `ARCHITECTURE.md` §70.
- **Le planning au mois, et les équipes nommées** (10 août, au soir) : sept
  colonnes sans bordure et la journée qui s'ouvre sous le calendrier. Réglages
  laisse nommer les équipes — mais **seulement à partir de deux** : seul, le mot
  « équipe » ne s'écrit nulle part. Une table `equipes` (`nom` nullable) et une
  seule fonction pure qui décide du libellé. Les cinq marques d'occupation ont
  été remplacées le 21 août par quatre états qui se remplissent à la proportion.
  `ARCHITECTURE.md` §51, §52 et §129.
- **« Terminés » et le parcours de facturation** (10 août, au soir) : un fil par
  mois, l'encart « à facturer » posé DANS le mois et replié au repos, le relevé
  de TVA en simple ligne au pied. « Fin de chantier » s'appelle désormais
  **« Créer la facture »** — mais créer n'est toujours pas envoyer.
  `ARCHITECTURE.md` §53.
- **La fiche chantier tenue à sa maquette, et l'anneau qui dicte** (11 août) :
  le corps ne porte plus que l'anneau, au centre, **présent dès l'arrivée**.
  Sans note il est un micro — un appui dicte, un second enregistre, la fiche se
  rafraîchit sur place ; avec, il redevient le lecteur. Le bouton principal, la
  rédaction à la main et les étapes descendent dans le tiroir : la fiche dit
  toujours quoi faire ensuite, mais depuis son bandeau. L'en-tête suit la
  maquette (client en serif **avant** le titre, pastille sur la ligne de la
  flèche, pas de trait de fermeture), par trois réglages **facultatifs** de
  `EnTeteEcran` qui laissent les autres écrans intacts. `ARCHITECTURE.md` §57.
- **De l'anneau au devis, en une touche** (11 août, soir) : un appui dicte, un
  second arrête, et « MON DEVIS → » naît sous l'anneau — transcription,
  informations, prix, rédaction, et l'on arrive sur `devis-complet` sans écran
  intermédiaire. La chaîne lance elle-même la transcription, ce qui manquait.
  Le tiroir ne garde que Photos, Note vocale et Devis à la main ; les écrans
  retirés restent joignables par leur adresse.
  `scripts/test-anneau-vers-devis-e2e.ts`.
- **Le devis à la main s'ouvre depuis la création du chantier** (11 août) : un
  lien discret sous « Créer le chantier ». Le chantier est créé, puis le devis
  s'ouvre avec le client déjà en en-tête — nom, adresse, téléphone. La porte du
  tiroir reste : ce sont deux moments, pas deux chemins.
  `scripts/test-devis-main-depuis-creation-e2e.ts`.
- **Les suites mesurent l'écran du patron, et cherchent ce que le doigt
  n'atteint pas** (11 août) : le cadre vit à un seul endroit
  (`ECRAN_DU_PATRON`, 390 × 664 au lieu des 393 × 852 qu'on posait — la dalle
  d'un iPhone, pas la place réelle d'une page). Quarante-et-une suites et
  vingt-neuf scripts de capture en héritent. Le cadre honnête n'a révélé aucun
  défaut caché, mais il rendait enfin possible
  `scripts/test-rien-de-recouvert-e2e.ts` : quatorze écrans, et sur chacun la
  question « qui répondrait au doigt ? » posée à chaque lien, bouton et champ.
  C'est la famille des trois seuls défauts que ce dépôt n'a jamais su attraper
  autrement qu'à l'œil. `ARCHITECTURE.md` §58.
- **Une seule forme d'action, et un contrôle qui la garde** (12 août) : la
  capsule est posée sur les dix-sept écrans du produit, et
  `scripts/test-boutons-arrondis.ts` refuse tout bouton rectangulaire ajouté
  ensuite — c'est le patron qui avait vu, sur la feuille d'envoi, un carré à
  côté d'une capsule. Les champs et les cartes gardent leurs 4 px : le rayon
  distingue ce qu'on touche de ce qu'on lit. `ARCHITECTURE.md` §67.
- **Le devis qui ne partait pas** (12 août) : le banc d'essai sert une version
  **bâtie**, donc `NODE_ENV=production` sans qu'aucun déploiement existe — et la
  seconde barrière du stockage, plus stricte que la première, refusait tout
  envoi. Une règle écrite deux fois qui avait divergé. `ARCHITECTURE.md` §66.
- **L'écran de connexion, dessiné mais PAS posé** (12 août) : le seul écran
  resté dans l'identité d'avant le 3 août, parce qu'il est le seul vu **avant**
  d'être connecté. `docs/maquettes/35-l-ecran-de-connexion.html` — l'avant, puis
  quatre après. **Son choix est attendu ; `src/app/login/` n'a pas bougé.**
  Trois corrections partiront quoi qu'il choisisse, dont les champs à 16 px, en
  dessous desquels iOS lui agrandit la page. `TODO.md` §0 nonies.

Ce qui **reste**, avec l'ordre, les valeurs, les sept pièges et les deux
réserves : **`TODO.md` §7**. Le dessin fait foi dans
`docs/maquettes/13-le-fil-quatre-couleurs.html`, qui est du HTML pur.

**Cinq pièces partagées portent toute la grammaire** — `EnTeteEcran`,
`PrimaryButton`, `src/lib/design-tokens.ts`, et depuis le 10 août au soir
`LigneRetirable` + `TiroirDesRetires` (avec le crochet `useRetraits`). Une allure ne se recopie pas dans
un écran : elle s'ajoute à ces pièces, sinon les écrans divergent de nouveau.
Les deux voix de l'écran retenu y sont depuis le 10 août : **`libelleCaps`**
(les libellés, états et actions secondaires) et **`texteSituation`** (ce qui se
lit sans se toucher). `smallCaps`, l'ancienne voix, ne sert plus qu'aux
maquettes `/design/*` — un écran qui l'importe encore n'est pas refait.

### Le banc d'essai (9 août 2026)

- **Il se relève seul.** `.devcontainer/veiller.sh` contrôle la santé toutes les
  quinze secondes et relance le serveur quand il tombe. Avant, un serveur mort
  le restait : le patron lisait « HTTP ERROR 404 », qui sur cette adresse veut
  dire « plus rien n'écoute ».
- **Il compile seize écrans d'avance.** `scripts/prechauffer.mjs`, au démarrage,
  avec une session fabriquée — jamais par le formulaire de connexion, dont le
  limiteur aurait verrouillé le patron au bout de cinq redémarrages. Jamais en
  production.
- **Deux serveurs ne se disputent plus le port.** `npm run essai` s'arrête si
  quelque chose répond déjà.
- **L'application est enfin constructible** sans les secrets de production
  (`ARCHITECTURE.md` §43), donc mesurable : démarrage 212 ms, écrans entre 50 et
  100 ms sur une machine à 4 cœurs.

### Mise en ligne

L'application-coque statique (`appli/`) est publiée sur GitHub Pages à
`https://florianmarrins0978-svg.github.io/Atlas-app/`. Le workflow `.github/workflows/pages.yml`
vérifie le site **à son adresse publique** après déploiement.

**Ce site n'est PAS le produit.** Ce sont cinq maquettes reprises d'Arborea —
Nouveau devis, Devis, Factures, TVA déductible, Mes tarifs — sans base ni
serveur, et qui portent encore le nom d'Arborea. Elles ne montrent ni les
chantiers, ni le planning, ni l'envoi au client, ni la facture, ni la TVA
collectée. Un bandeau le dit désormais en tête de chaque écran : le patron
lui-même s'y était trompé, ce qui était prévisible et entièrement de notre
faute.

L'application Next.js, elle, **n'est hébergée nulle part** — voir « Ce qui
bloque ». Mais elle est **essayable en entier dès maintenant**, y compris depuis
un téléphone, via l'espace de travail décrit dans
[`docs/ESSAYER.md`](docs/ESSAYER.md). Distinguer les deux importe : l'essai ne
demande aucune décision, aucun compte et aucun budget ; seule la mise en
production les demande.

---

## Les maquettes essayables : une seule adresse, et `appli/` en est la racine

**Ce qu'on lui donne, et rien d'autre :**
`https://florianmarrins0978-svg.github.io/Atlas-app/essais.html`

`.github/workflows/pages.yml` publie **`appli/` comme racine du site** — tout ce
qui y est déposé part en ligne, et rien d'autre du dépôt. `appli/essais.html`
est la page d'entrée : elle liste toutes les maquettes manipulables, chacune sur
un pavé d'au moins 64 px.

**Deux règles payées cher :**

- **Une adresse se donne entière, jamais avec des points de suspension.** Le
  18 août 2026 il a répondu : *« quand je fais pour cliquer, je ne peux pas
  cliquer »*. Un lien tronqué n'est pas un lien.
- **Toute maquette neuve s'inscrit à trois endroits, sans quoi elle n'existe
  pas :** `appli/essais.html` (le patron y arrive), la liste vérifiée après
  déploiement dans `pages.yml` (elle répond vraiment), et
  `npm run verifier:maquette` (elle tient ce qu'elle promet). C'est la même
  leçon que les huit planches introuvables trouvées par
  `scripts/fusionner-maquettes.mjs`.

## Le plan d'arrosage vit DANS l'application — 20 août 2026

**Où il est :** `/paysage/arrosage`. L'écran Paysage n'ouvre plus de page
extérieure.

| Le morceau | Le fichier |
|---|---|
| Le calcul | `src/lib/arrosage/calcul.js` et `catalogue.js` |
| La lecture du croquis | `src/server/ai/services/lire-croquis.ts` |
| Le geste | `src/app/paysage/arrosage/actions.ts` |
| L'écran | `src/app/paysage/arrosage/ArrosageClient.tsx` |
| D'où vient le débit | `src/lib/arrosage/mesure-debit.ts` |
| Qui sait lire une image | `etatVision`, dans `src/lib/etat-ia.ts` |

**LE CROQUIS DIT OÙ SONT LES CHOSES** (22 août 2026, soir). La lecture relève
les places en fraction du dessin (zones et nourrice) ; l'échelle se déduit des
cotes, et le trajet du regard à la première tête entre dans le calcul de
pression — 0,29 bar sur trente mètres. Sans nourrice dessinée, il n'est pas
compté et l'écran le dit. `geometrie-croquis.ts`, `ARCHITECTURE.md` §149.

**CE QUI ARRIVE AU DERNIER ARROSEUR EST CALCULÉ** (22 août 2026, soir). Le
dernier trou connu est fermé : l'électrovanne, la ligne (débit décroissant
tronçon par tronçon), ses raccords et l'antenne Ø16 sont retirés en plus de
l'amenée. Sur son jardin à 3 bar : **2,28 bar au dernier arroseur**, et les
buses sont dimensionnées là-dessus. Deux passes, jamais trois. **Reste dehors :**
le trajet du regard à la première tête, qu'aucune saisie ne donne — les deux
écrans le disent. Détail : `ARCHITECTURE.md` §147.

**LES BUSES SONT RAMENÉES À LA PRESSION DU CHANTIER** (22 août 2026). Le
catalogue ne donne qu'une valeur par buse, à une pression de référence : le
débit suit désormais `√(P/P_ref)` (physique de l'orifice, corrigé dans les deux
sens) et la portée `P^(1/3)` **vers le bas seulement** — l'exposant de la portée
est une estimation, et une portée réduite est signalée sous le plan. Son jardin
d'exemple à 3 bar passe de trois à quatre réseaux. Détail : `ARCHITECTURE.md`
§145. **Reste non fait :** les pertes du réseau lui-même (`TODO.md`).

**LE DIAMÈTRE DU TUYAU SE CALCULE, ET L'OUTIL DIT LE SEUIL** (22 août 2026).
Sa demande : *« passé un certain nombre de mètres linéaires, il faut passer du
PEHD Ø25 au Ø32 »*. Deux critères, `amenee()` dans `calcul.js` :

| | |
|---|---|
| **le débit** | vitesse ≤ 1,5 m/s → Ø25 : 1,76 m³/h · Ø32 : 2,91 |
| **la longueur** | Hazen-Williams retournée → le seuil en mètres |

L'écran de l'application affiche « Ø25 jusqu'à 55 m, Ø32 au-delà » ; la page
publiée `appli/arrosage.html` affiche en plus le verdict, parce qu'elle demande
la longueur. Éprouvé par `scripts/test-arrosage-calcul.ts`, et **la ligne de
l'écran de l'application n'a PAS pu être vue ici** : elle n'apparaît qu'un
croquis lu, ce qui demande une clé d'IA. Détail : `ARCHITECTURE.md` §144.

**LA LECTURE DU CROQUIS S'ÉPROUVE : `npm run verifier:croquis`** (21 août 2026).
Elle dessine un croquis dans un navigateur — deux surfaces aux cotes
différentes, une haie en mètres linéaires, un massif, un point d'eau —, le
photographie et vérifie que ce qui revient porte SES chiffres, pas des valeurs
par défaut. **À jouer depuis son espace**, où ses clés sont posées : ici et en
CI, elle refuse de rendre un vert et nomme ce qui manque. C'est la réserve que
`lire-croquis.ts` portait depuis sa naissance, et qui est levée.

**Et l'écran demande la BONNE question.** Il annonçait « aucune clé d'IA n'est
posée » dès qu'il ne voyait ni Anthropic ni OpenAI — faux dans les deux sens
depuis que `VISION_PROVIDER` sépare « qui rédige » de « qui regarde ». Deux
défauts corrigés le 21 août : `lireCroquis` appelait le fournisseur de
RÉDACTION, et le message n'accusait jamais le bon coupable.

**Ce que l'écran demande, et ce qu'il ne demande PAS.** Au compteur, rien : en
Ø25 juste après le compteur, on a au moins 3 bar en dynamique comme en statique,
*« tu sais d'office que tu es bien »* (20 août). Au robinet de jardin, **deux
encarts séparés** — sa correction du 21 août : la **mesure au seau** (10 L
chronométrés, marquée « trop approximatif pour calculer un arrosage : prenez
le kit ») puis le **kit débit /
pression, buse 5** (bar statique, bar dynamique). Le seuil retenu est **2,5 bar
en dynamique** — en dessous, les tuyères se lèvent mal et arrosent court.

**Pourquoi séparés, et pourquoi le seau s'excuse.** Deux gestes, deux outils,
deux fiabilités : sous un même titre, un chiffre tiré d'un seau rempli à la main
paraissait valoir celui d'un manomètre. Or c'est le seul des trois à donner le
débit, et le moins précis des trois.

**La statique n'est pas décorative.** C'est l'ÉCART entre les deux qui accuse :
une statique à 4 bar qui tombe à 2 en débit désigne une conduite trop maigre ou
trop longue. Le réseau se retaille, la pression ne se force pas. Et **la
pression ne donne jamais le débit** : deux robinets à 3 bar délivrent l'un
1 m³/h, l'autre 3. Sans seau, le débit est estimé **et le plan le dit**.

**AVANT DE TOUCHER AU CALCUL, LIRE CECI.** `src/lib/arrosage/calcul.js` est une
copie **octet pour octet** de `appli/arrosage-calcul.js`, et
`scripts/verifier-arrosage-une-seule-source.mjs` refuse qu'elles divergent. Une
correction se porte donc **des deux côtés**, jamais d'un seul. C'est le prix
payé pour n'avoir qu'un seul calcul : deux versions finiraient par ne plus dire
la même chose, et c'est le paysagiste qui verrait l'écart entre la page qu'il
essaie et l'application qu'il utilise (`CLAUDE.md` §3).

Conséquence assumée : la copie serveur porte des fonctions de navigateur que
rien n'appelle, et un silence de lint en tête du fichier l'explique.

**L'IA lit le croquis, et il fallait le vérifier plutôt que de l'affirmer.** Il
avait été dit ici que cela demandait un contrat inexistant — **c'était faux**.
Le raccordement Anthropic et OpenAI est écrit depuis le 6 août, les deux savent
regarder une image, et le patron a confirmé le 20 août que **les clés sont
posées**. Sans clé, l'écran le dit avant le geste au lieu de faire photographier
pour rien.

**Ce que la lecture rend, et ce qu'elle ne rend pas :** des surfaces, des
longueurs, un point d'eau — en **proposition**. Une zone sans cote ne part pas
au calcul, un croquis illisible est refusé avec sa raison, et ce qui n'a pas été
lu s'affiche en réserves sous le plan.

## Atlas fabrique TROIS documents en PDF

**Le troisième est né le 20 août 2026**, sur sa demande : *« fais en sorte que
les fiches chantiers soient au format PDF maintenant »*. Jusque-là il n'y en
avait que deux, et le vocabulaire du dépôt trompait.

| Le document | Où il vit | Ce qu'il porte |
|---|---|---|
| **Devis** | `src/server/pdf/devis-pdf.ts`, `/api/devis/[id]/pdf` | prix, totaux, TVA, **cadre de signature** |
| **Facture** | `facture-pdf.ts`, `/api/factures/[id]/pdf` | prix, totaux, TVA, mention légale, **pas de signature** |
| **Fiche de chantier** | `fiche-chantier-pdf.ts`, `/api/chantiers/[chantierId]/fiche/pdf` | ce qui a été fait, le matériel, les observations, les photos — **aucun prix** |

Les trois sortent du **même moteur** (`document-commun.ts`) : même papier, même
en-tête, même bloc client, même pied. **L'en-tête porte l'identité de
l'entreprise en entier — nom, adresse, téléphone, e-mail, SIRET, une ligne
chacun — et le bloc du bas ne nomme plus que le client** (25 août 2026,
`ARCHITECTURE.md` §174) : il était écrit deux fois, et c'est le patron qui l'a
vu. Trois moteurs auraient produit
trois mises en page qui divergent, et c'est le client qui verrait la différence
entre les feuilles d'un même artisan.

**Ce qui distingue la fiche : `sansChiffrage`.** Ni colonnes de prix, ni totaux,
ni TVA, ni IBAN, ni signature. Ce n'est pas une économie de place — c'est ce qui
la rend **transmissible** : on peut la donner à un locataire, à un syndic, à
l'assurance d'un voisin, sans divulguer ce que le propriétaire a payé.

**AVANT DE TOUCHER À `document-commun.ts`, LIRE CECI.** Le devis et la facture
sont les pièces que le client reçoit, et l'une est ce qu'il paie. Un `if` mal
placé y décalerait un total sans que personne le voie avant l'impression. Une
**empreinte de leur trace entière** — chaque texte, sa position au centième de
point, sa taille, sa couleur, sa page — est figée dans
`scripts/test-fiche-chantier-pdf.ts` et refuse le moindre écart. Elle a été
relevée avant la première ligne de `sansChiffrage`, et éprouvée rouge en
décalant le moteur d'un seul point.

**Trois mots proches désignent encore trois choses différentes :**

| Le mot | Ce que c'est |
|---|---|
| **fiche de chantier (PDF)** | le document ci-dessus, depuis le 20 août 2026 |
| **fiche chantier (écran)** | `src/app/chantiers/[id]/` — photos, note vocale, étapes |
| **fiche d'entretien** | un MODÈLE de prestations à cocher, un par entreprise (migration 0051) |

**Un piège de Next.js payé le 20 août :** la route a d'abord été écrite sous
`/api/chantiers/[id]/`, alors que le dossier voisin emploie `[chantierId]`.
Next.js refuse deux noms pour le même segment dynamique — et **le serveur entier
ne démarre plus**. Cinq écrans échouaient au préchauffage, et la suite accusait
un bouton introuvable trois écrans plus loin. Le message du serveur, lui, disait
juste : *« You cannot use different slug names for the same dynamic path »*.
Aller le lire a pris trente secondes ; le deviner aurait pris une heure.

## Le lecteur du patron n'exécute pas JavaScript — les maquettes doivent s'en passer

**Constaté le 2026-08-10, et payé une fois.** Trois bancs d'essai lui ont été
envoyés avec leurs barres d'onglets construites en JavaScript. Chez lui, ils
arrivaient **vides** : les textes s'affichaient, les téléphones étaient des
rectangles nus. La contrainte était déjà écrite dans son propre fichier de
maquettes — « son lecteur n'en exécute pas ; les pages engendrées en JavaScript
lui arrivaient vides » — et n'existait nulle part ici.

Ce que cela impose à **toute maquette qui lui est destinée** :

- **Aucune balise `<script>`, aucun gestionnaire en ligne.** Le contrôle est
  mécanique : chercher `<script`, ` on…=`, `javascript:` dans la source.
- **Ce qui doit réagir au doigt se fait en CSS.** Une barre d'onglets se bâtit
  avec quatre `input[type=radio]`, des `label`, et
  `input:nth-of-type(n):checked ~ .trait`. Les colonnes étant égales, un onglet
  vaut exactement `translateX(100%)` : rien à mesurer.
- **Un repère qui suit le défilement se fait avec `position: sticky`**, pas
  avec un calcul. Une pastille collée à `top: 50%` dans la liste **est**, par
  construction, sur l'élément centré ; avec `scroll-snap-align: center` sur
  chaque ligne, celui-ci vient se caler dessous. Rien à mesurer, et surtout
  rien qui puisse se désynchroniser du défilement — ce qu'un suivi image par
  image finit toujours par faire sur un téléphone chargé. Trois pièges,
  éprouvés le 2026-08-10 :
  - **Le point d'ancrage détermine la position au repos.** Placé en tête de
    liste, le repère est déjà au centre avant tout défilement ; placé dans le
    flux à hauteur d'une ligne précise, il s'y tient jusqu'à ce qu'elle
    remonte. C'est ce second placement que le patron demande.
  - **Le `50 %` se calcule sur la boîte de contenu de la zone de défilement.**
    Un rembourrage bas posé sur cette zone la rétrécit et décale le repère de
    la moitié — la marge de fin qui permet à la dernière ligne d'atteindre le
    centre doit donc être posée sur le **contenu**, jamais sur le conteneur.
  - **`scroll-snap-stop: always` a été RETIRÉ de l'application le 11 août 2026,
    et il ne faut pas le remettre.** Il tenait bien « un élément à la fois »
    dans la maquette, mais chez le patron il arrêtait le fil à chaque chantier
    et il l'a lu comme du saccadé — *« je trouve que ça manque de fluidité […]
    c'est saccadé »*. L'accroche reste, en `proximity` : la ligne se recentre,
    mais le geste ne se fait plus couper. Ce paragraphe décrit donc la maquette
    d'origine, pas le code d'aujourd'hui.
  - **L'accroche ne se vérifie pas à la molette synthétique.** Chromium sans
    interface ne l'applique pas : le contrôle rend la même valeur quelle que
    soit la correction. L'éprouver par un défilement programmé, auquel le
    moteur applique bien l'accroche.
- **Éprouver avec `javaScriptEnabled: false`.** Une page bâtie en JS passe tous
  les contrôles ordinaires et arrive quand même vide chez lui. Le contrôle
  ouvre la page dans ce mode, compte les onglets, et **charge en contre-épreuve
  une page bâtie en JS pour vérifier qu'il y en trouve zéro** — sans quoi il ne
  prouverait rien. Aucun script du dépôt ne le fait à ce jour : il vit dans
  l'espace de travail de la conversation, et devra être rapatrié ici le jour où
  des maquettes seront produites depuis le dépôt.

Cela ne concerne pas l'application elle-même, qui est un Next.js qu'il ouvre
dans Safari. Uniquement ce qu'on lui **transmet à lire**.

---

## Une identité visuelle est en cours de remplacement — ne pas se fier au code seul

**Constaté le 2026-08-10, hors du dépôt**, puis précisé en lisant ses maquettes.
Le patron explore une identité que rien ici ne mentionne. Elle est engendrée de
son côté par un script nommé `engendrer-maquette-fil.mjs`, **absent du dépôt**,
et ses pages portent la consigne « ne pas les modifier à la main ».

**Quatre chartes**, pas une, et l'accent n'est jamais le vert pin d'Arborea :

| Charte | Fond | Encre | Accent |
|---|---|---|---|
| Origine | `#edece6` | `#16170f` | `#8f7130` |
| Ivoire | `#efece6` | `#221f1a` | `#8a7452` |
| Sylve (sombre) | `#16241c` | `#e6e6da` | `#c3b184` |
| Océan | `#e6ecf2` | `#0d1b2c` | `#1e4f86` |

**Trois formes de liste** sont mises en concurrence : *le fil* (une tige
verticale porte les jours, une seule perle sur ce qui attend une réponse),
*l'ourlet* (un cheveu vertical qui prend la couleur d'attente là où un geste est
dû), *la plage amincie*.

Ce que cela change pour le code, et pourquoi c'est écrit ici :

- **La navigation basse perd ses icônes.** Quatre libellés en petites capitales
  — 9,5 px, `letter-spacing: .28em`, graisse 500 — en grille de quatre colonnes
  égales. L'onglet actif prend la couleur d'encre et **un trait d'un pixel sur
  toute la largeur de sa colonne** (`box-shadow: inset 0 -1px 0`), pas sous le
  seul mot. `AtlasBottomNav` code aujourd'hui l'inverse : icône + libellé,
  accent porté par la couleur du texte.
- **Deux refus explicites, à ne pas défaire :** aucun cheveu sous « ATLAS » —
  seul reste celui qui ferme l'en-tête, au-dessus de « Nouveau chantier » ; et
  la couleur ne décore pas, elle ne se pose que là où un geste est attendu.
- `src/lib/design-tokens.ts` et `docs/DESIGN_SYSTEM.md` décrivent donc une
  identité que le patron est en train de quitter.

### Ce que le patron a arrêté le 2026-08-10, sur maquettes

Cinq choix faits, après avoir touché chaque variante sur son téléphone :

| | Retenu | Ce que ça veut dire |
|---|---|---|
| Charte | **Origine** | fond `#edece6`, encre `#16170f`, bronze `#8f7130` |
| Trait du bandeau | **G** | il dépasse sa cible et revient ; le mot choisi monte de 2 px, le mot quitté redescend |
| La perle du fil | **elle suit** | posée devant le 22 juillet au repos, accrochée à mi-hauteur dès que ce chantier remonte, **un chantier par glissement** |
| « Nouveau chantier » | **l'écran recule** | la liste passe à 93 % et s'assombrit, la feuille monte devant, son contenu arrive après elle dans l'ordre de lecture |
| Retirer un chantier | **le tiroir des retirés** (P) | on fait glisser **le texte** de la ligne vers la gauche, « Retirer » se découvre ; la ligne **tombe** et un tiroir s'ouvre au-dessus du bandeau : « Retiré à l'instant — Annuler » |

**Ce que le retrait retenu suppose.** Le geste n'efface pas : il déplace vers
un état réversible tant qu'on est sur l'écran. Trois règles en découlent, et
elles ont été payées à l'essai sur la maquette :

- **La date et le fil ne glissent pas avec le texte.** Faire partir la ligne
  d'un bloc coupe le nom en plein mot et laisse le fil traverser les lettres :
  ça se lit comme un défaut d'affichage, pas comme un geste. Seule la colonne
  du texte bouge, et un voile de 16 px la fait se **dissoudre** au bord plutôt
  que d'être tranchée. La marge négative du glisseur et le retrait intérieur du
  volet s'annulent, sinon la première lettre est mangée **au repos**.
- **« Annuler » doit viser la ligne réellement retirée.** Un libellé unique
  pointant toujours la même case rend la première ligne quand on retire la
  deuxième — l'annulation *supprime*. Chaque ligne porte son libellé, et on
  n'affiche que celui du dernier retrait, détecté par
  `:has(#cN:checked ~ .sup:checked)`.
- **Le décompte suit ce qui reste.** « Huit en cours » au-dessus de six lignes
  est le genre de détail qui décide seul du sentiment de soin. Sans script, une
  chaîne de `~ .sup:checked` compte les cases cochées.

**Réserve :** le tiroir et le décompte reposent sur `:has()`. S'il manque, la
ligne part quand même mais le tiroir ne s'ouvre pas — dégradation acceptable,
à confirmer sur l'iPhone du patron. Dans l'application, le tiroir devra porter
un délai réel avant l'écriture en base ; la maquette, elle, ne fait que cacher.

**Aucun chantier facturé n'apparaît sur cet écran** — ils vivent sous
« Terminés ». Le refus (« sa facture figure au relevé de TVA ») se joue donc
là-bas, et c'est là qu'il faudra l'écrire.

**Conséquence assumée sur la perle**, signalée deux fois et maintenue : elle ne
désigne plus le chantier dont le devis est revenu, puisqu'elle suit le doigt.
Seul reste le libellé « Devis retourné », en bronze. Ne pas « corriger » cela
par erreur en croyant retrouver l'intention d'origine.

**Réserve non levée :** « Nouveau chantier » est aujourd'hui une **page**
(`/chantiers/nouveau`, avec sa flèche de retour vers la liste), pas une
feuille modale. L'ouverture retenue raconte une feuille. Soit l'écran devient
une vraie feuille — et la flèche cède la place à un geste de fermeture vers le
bas —, soit l'ouverture devra changer le jour de l'intégration. Le patron a
tranché sur le style ; ce point de produit reste ouvert.

### Le planning, et les équipes nommées — 2026-08-10

Deux écrans de plus ont été arrêtés le même jour, sur maquettes :
`maquettes/atlas-planning.html` (le mois, les demi-journées, les équipes) et
`maquettes/atlas-equipes.html` (Réglages : nommer les équipes). Les deux sont
tenus par `npm run verifier:maquette` ; la spécification d'intégration est dans
`docs/INTEGRER-ORIGINE.md` §6 ter, la suite technique dans `TODO.md` §5.

**La règle du nommage, qui n'est pas un détail d'affichage** — elle vient d'une
demande explicite du patron : *« s'il n'a pas d'équipe et qu'il ne met rien, il
ne faut pas qu'il y ait quand même écrit équipe A équipe B »*.

- **À une équipe**, le planning n'écrit **aucun nom d'équipe** : une
  demi-journée est libre, ou elle porte le nom de son chantier. Réglages ne
  propose même pas de la nommer — offrir un champ dont la valeur ne sera jamais
  lue est un piège.
- **À deux et plus**, chaque équipe a sa ligne dans Réglages. Le champ vide
  affiche déjà « Équipe A » en gris : le repli est **montré** avant d'être subi.

Le principe qui tient les deux cas : **on n'invente jamais un nom, et on ne
laisse jamais deux lignes indiscernables.** Conséquence pour la base :
`equipes.nom` sera **nullable** — un nom absent est un état normal, pas une
donnée manquante — et **une seule fonction pure** décidera du libellé, pour le
planning comme pour la revalidation.

**Rien d'autre n'est tranché, et rien n'a été codé dans ce sens.** Mais une conversation
qui lirait le dépôt seul repartirait en vert pin avec des icônes, c'est-à-dire à
contresens. Quand le choix sera arrêté, ce sont `design-tokens.ts`,
`globals.css`, `manifest.json`, `AtlasBottomNav` et `docs/DESIGN_SYSTEM.md` qui
changent ensemble — les cinq, sinon deux chartes coexisteront comme en juillet.

---

## Ce qui reste, et que je peux faire seul

Voir `TODO.md` pour le détail et l'ordre.

- **Les clients ont enfin une porte — FAIT le 17 août au soir.** Sa remarque :
  *« la catégorie client n'a pas été créée »*. La fiche existait depuis la
  veille mais ne s'atteignait que depuis un chantier ; la **liste** s'ouvre
  maintenant depuis l'accueil (« Vos clients »), avec pour chacun ses chantiers,
  ce qui a été facturé et ce qui reste dû. **Pas de cinquième onglet** : il est
  réservé aux outils métier (`ARCHITECTURE.md` §125).

- **Le catalogue s'écrit — FAIT le 17 août** (`ARCHITECTURE.md` §122, migration
  0052). Il a posé deux fois la même question sur cet écran : *« À quoi sert
  cette page ?? On peut rien modifier rajouter »*. Ses mots s'accrochent
  désormais aux entrées d'Atlas (arrangement B de la planche 72), le catalogue
  partagé reste intouché, et **un mot ajouté est reconnu par la dictée** — les
  quatre chemins de recherche passent par la même fonction. Réparés au passage :
  la flèche de retour, et « aucun prix encore constaté », une phrase qui lisait
  une mémoire jamais écrite et ne se serait jamais éteinte. **Et Atlas PROPOSE
  désormais de retenir les mots qu'il entend** quand il sait à quoi ils se
  rapportent (migration 0053) : deux boutons, le « non » retenu pour toujours,
  et jamais rien dans le vocabulaire commun. **Une décision reste à lui**
  (`TODO.md` §0 octovicies bis) : faut-il remettre un prix sur ces cartes, alors
  que la mémoire des prix range par nature de chantier et non par mot.

- **Les réglages, dix rubriques** — **toutes dessinées, la première est codée**
  (`ARCHITECTURE.md` §94) : `/reglages/identite` existe, et le **régime de TVA
  se déclare au lieu d'être deviné d'après le taux**. **Le sommaire lui-même est CODÉ le
  14 août** (`ARCHITECTURE.md` §96), d'après une planche que le patron a envoyée
  de lui-même : dix rubriques, une icône chacune, « Devis & factures » et
  « Planning », en filets et dans la charte — sa planche était sombre, il a
  tranché « crème, comme le reste ». **Tout ce qui s'empilait sur l'écran est
  parti dans sa rubrique** : tarifs, grilles de prix et catalogue ensemble ;
  périodicité de TVA auprès du régime ; équipes du planning dans « Planning » ;
  vocabulaire sous « Atlas IA » ; données sous « Sécurité & données ». La
  version exécutée reste sur le sommaire, parce qu'une capture doit y répondre.
  **C'est aussi le premier écran d'Atlas où `getRole` décide de ce qui est
  RENDU** : un membre ne reçoit que l'ensemble « Moi », et chaque rubrique de
  l'entreprise refuse un non-propriétaire avant de lire une valeur. Le reste de
  l'application, lui, ne cloisonne toujours rien. **Les TREIZE rubriques sont
  ouvertes au 14 août 2026** — plus aucune ne porte « Bientôt »
  (`ARCHITECTURE.md` §108). Deux d'entre elles ne règlent rien et l'assument :
  *Abonnement* (ni prix ni offre décidés). **Apparence, elle, règle désormais
  les SEPT CHARTES DE COULEURS** — Origine, Pierre, Beurre, Moka, Prune, Sylve,
  Nuit, dont deux sombres (`ARCHITECTURE.md` §114). Elles repeignent toute
  l'application ; les devis et factures gardent l'identité d'Atlas. Par défaut,
  rien ne change : « Origine » reprend les valeurs d'avant au caractère près. *Notifications*,
  elle, porte **quatre rappels réels** qui apparaissent sur l'accueil — chantier
  sans devis, devis sans réponse, chantier fini non facturé, **facture impayée**.
  Ce dernier est arrivé le 16 août avec la donnée qui lui manquait — le paiement,
  noté depuis « Terminés › TVA » —, et c'est le seul qui porte un **rythme**
  (`ARCHITECTURE.md` §118). Les deux dernières ouvertes sont
  **« Mon compte »** et **« Connexion »** (`ARCHITECTURE.md` §107) : changer son
  nom, changer son mot de passe, et **« me déconnecter partout »** — une colonne
  plutôt qu'une table de sessions. Leurs libellés promettaient un *téléphone* et
  une liste d'*appareils* qui n'existent nulle part ; le patron a tranché « A A »
  le 14 août, les deux mots sont retirés. **L'e-mail ne se change pas encore**,
  et l'écran le dit : rien ne permettrait de vérifier une nouvelle adresse, et
  une faute de frappe fermerait le compte sans recours. Ce qui suit décrit l'état
  d'avant ce lot, et reste vrai pour les neuf autres rubriques : (`maquettes/atlas-reglages-plan.html`, `ARCHITECTURE.md` §86). Ce qui
  y est tranché : les deux niveaux « Moi » / « Mon entreprise », qui voit quoi,
  et ce qui n'aura jamais d'interrupteur. Ce qui ne l'est pas : le rôle
  **commercial** n'existe ni en base (`membres_entreprise.role` : propriétaire
  ou membre) ni dans les décisions écrites, et **le cloisonnement par rôle n'est
  pas codé** — un écran qui n'affiche pas une rubrique ne protège rien
  (`docs/QUESTIONS.md` §10). L'ordre des lots est dans `TODO.md` §0 quatervicies.
  **Lot 2 dessiné le 13 août** (l'identité) : il a révélé que le **régime de TVA
  est deviné d'après le taux appliqué** — donc faux dans les deux sens sur une
  pièce comptable —, que le **numéro de TVA intracommunautaire n'existe nulle
  part**, et que le **téléphone et l'e-mail ne s'impriment sur aucun document**
  (`ARCHITECTURE.md` §87). **Et surtout : le premier jour d'un artisan n'a
  jamais été vu.** Le jeu de départ pose une entreprise complète, il n'existe
  aucun parcours d'inscription, l'identité ne se saisit que dans le devis écrit
  à la main, et **rien ne la vérifie avant l'envoi** — le premier devis d'un vrai
  artisan part sans SIRET ni IBAN. Un blocage a été codé le 14 août puis
  **retiré le même jour à sa demande** : *« rien de plus, rien de moins »*
  (`ARCHITECTURE.md` §97). Ce n'est donc pas un oubli, c'est un risque qu'il
  assume. **Restent bloquants pour la commercialisation** : aucun écran ne
  permet de créer son entreprise, le jeu de départ en pose une déjà remplie, et
  le nom manquant s'écrit encore « Votre entreprise » au lieu d'être signalé
  (`docs/A-FAIRE.md` §10).
  **Lot 3 dessiné le 13 août** (l'équipe) : « équipe » désigne déjà une file du
  planning et non un compte — deux listes séparées —, et le **cloisonnement en
  lecture n'existe pas** : `getRole` n'est appelé dans aucun écran, un membre
  voit aujourd'hui tous les montants (`ARCHITECTURE.md` §88). **Lot 4 dessiné le
  13 août** (tarifs) : **les quatre priorités du patron sont dessinées**. Restent
  à coder la colonne de famille sur `tarifs`, le signalement d'une unité
  manquante, et le nombre de prix appris par grille (`ARCHITECTURE.md` §89).
  **L'unité, elle, est codée le 14 août** : elle se choisit dans un bandeau
  déroulant, sans se refermer sur une liste (`ARCHITECTURE.md` §101). **Et les
  tranches des grilles se règlent depuis le 14 août** : elles ne sont plus
  écrites dans le code (`ARCHITECTURE.md` §105).
  **Et surtout : `parametres_chiffrage` — cinq valeurs qui décident du prix
  proposé — n'a aucun écran.** Un artisan dont l'ouvrier coûte 260 €/jour verra
  des prix trop bas sans savoir d'où ils viennent.

- **Agenda Google** — la connexion du compte demande des identifiants que je n'ai
  pas ; le reste (lecture des disponibilités, écriture de l'intervention) est
  codable.
- **Agenda iCloud** — demandé le 12 août 2026 **dans les deux sens**, et
  **codé le jour même** : lecture des créneaux occupés, écriture des chantiers,
  retrait au débranchement (`ARCHITECTURE.md` §75). Ce qui **reste** : aucun
  échange réel avec iCloud n'a eu lieu — le réseau d'ici refuse
  `caldav.icloud.com`. Les trois appels HTTP ne seront éprouvés que sur son banc,
  avec un vrai mot de passe pour les apps. Tout ce qui décide, lui, est couvert
  ici. Ne pas l'annoncer vérifié avant.
- **Code SMS en renfort de l'acceptation** — l'empreinte, l'horodatage et
  l'adresse sont déjà conservés. **Sans objet en l'état**, pour la même raison.
- **Relance automatique** — l'état « à relancer » existe et s'affiche, le lien
  reste proposé pour un renvoi. **Sans objet en l'état** : aucun fournisseur
  d'envoi ne sera branché (`ARCHITECTURE.md` §13), la relance part de la
  messagerie du patron comme l'envoi.

---

## L'application est jugée trop chargée — mesuré, pas encore tranché (19 août)

**Sa plainte, la troisième** (11, 17 puis 19 août) : *« beaucoup trop de mots
dans tous les sens »*. Trois écrans ont été regardés à la taille de son
téléphone et leurs mots comptés :

| Écran | Aujourd'hui | Proposé |
|---|---|---|
| Fiche client | 39 mots | 19 |
| Accueil | 35 mots | 21 |
| Réglages | 89 mots | 26 |

**Proposé, pas codé** — `appli/moins-de-mots.html` est **Atlas dépouillé et
utilisable** : la barre du bas marche, « Créer un devis » ouvre la fiche, les
champs se remplissent, le devis part ; un bouton « Avant » remet l'écran
d'aujourd'hui. Sans JavaScript. Liée depuis `appli/essais.html` — la seule
adresse qu'il puisse ouvrir. Et `docs/QUESTIONS.md` §23. **Rien dans `src/`**
tant qu'il n'a pas choisi (`CLAUDE.md` §3 bis).

Ce qui compte le plus n'est pas les trois écrans : c'est que **rien n'empêche
l'application de regrossir**. Les deux fois précédentes, un écran a été corrigé
et la gêne est revenue ailleurs.

## Ce qui bloque, et qui n'avancera pas en codant

**Cinq** points, tous dans **`docs/A-FAIRE.md`**, tous en attente d'une
décision du patron. Celui du fournisseur d'envoi a été tranché le
2026-08-04 : il n'y en aura pas, et il est laissé barré ci-dessous pour éviter
qu'on le rouvre.

1. Choisir les deux fournisseurs d'IA définitifs (transcription, raisonnement).
   **Ce point a un effet visible tous les jours** : sans modèle, la dictée est
   seulement *recopiée*, jamais comprise. La recopie ne perd plus rien (voir
   `scripts/test-analyse-dictee.ts`) et elle mène désormais jusqu'au devis
   chiffré, mais elle ne sait pas qu'un chêne mort s'abat et qu'une haie se
   taille — et l'écran l'annonce plutôt que de la faire passer pour une analyse.
2. Faire rédiger le contrat de sous-traitance par un juriste.
3. Choisir un hébergement européen — **sans lui, personne d'autre que le patron
   ne peut se servir de l'application**. N'empêche NI d'essayer NI de finir le
   produit : voir `docs/ESSAYER.md`. La marche à suivre, les fournisseurs
   candidats et le partage des tâches sont détaillés dans `docs/A-FAIRE.md` §3.
4. Constituer une société et souscrire une assurance cyber.
5. ~~Brancher un fournisseur SMS et e-mail~~ — **tranché le 2026-08-04 : il n'y
   en aura pas** (`ARCHITECTURE.md` §13). Le patron ouvre lui-même sa
   messagerie, message et destinataire déjà remplis, et appuie sur envoyer.
   Ce point ne bloque donc plus, et il **allège** les points 2 et 3 : aucune
   donnée de client ne transitant chez un tiers, il n'y a aucun sous-traitant de
   plus à autoriser. Restent hors de portée, en conforts et non en blocages :
   relance automatique à sept jours, départ automatique de la facture, accusé de
   réception, code SMS à l'acceptation.
6. Choisir l'outil comptable qui **émet** les factures — le patron n'en a aucun
   à ce jour (8 août 2026). Ne pas confondre avec la réserve ci-dessous : que
   Atlas n'émette pas est **définitif** ; ce qui est ouvert, c'est seulement sur
   quoi se brancher. Chaque outil ayant son API, il n'y a rien à coder avant le
   choix. Deux obligations distinctes en dépendent — la conformité des factures
   des artisans à qui Atlas sera vendu, et celle d'Eden Nature pour ses propres
   factures, qu'Atlas existe ou non.

---

## Le terrain n'est pas vierge : deux concurrents directs

Découverts le 2026-08-03 **en cherchant un nom** — pas au cours d'une étude de
marché. C'est écrit ici parce qu'une conversation qui l'ignore raisonnerait
comme si le créneau était libre, et il ne l'est pas.

| Concurrent | Ce qu'il a pris | Ce qu'on en apprend |
|---|---|---|
| [`ouvra.app`](https://ouvra.app/) — SAS Automate, Paris | **Un métier** : plombiers-chauffagistes uniquement. Devis signé sur place, Factur-X 2026, relances automatiques. Catalogue de prestations pré-rempli, TVA du secteur. | Se restreindre à un métier permet de livrer un catalogue et des mentions légales *déjà justes*. C'est exactement ce que notre §3 d'`AGENT.md` refuse de deviner. |
| [`fabro.app`](https://fabro.app/en/) — app iOS artisans | **L'absence de réseau** : 100 % hors ligne, données sur le téléphone, multi-pays. | Sur un chantier, il n'y a pas de réseau. Notre parcours suppose l'inverse à chaque étape. |

**Notre angle reste distinct** : ni l'un ni l'autre ne part de la **dictée** ni
ne fait travailler un **agent** entre la note vocale et la facture. Ils
numérisent un formulaire ; nous supprimons le formulaire. Mais l'angle n'est
plus une évidence à ne pas défendre.

## Le nom « Atlas » est provisoire, et probablement indéposable

« Atlas » n'a jamais été choisi ni vérifié : c'est un nom de travail. Le mot est
massivement occupé dans les classes 9 et 42, ce qui rend le dépôt de marque et
la visibilité App Store douteux. **Un nom définitif est en cours d'arbitrage
avec le patron** (branche `claude/app-name-choice-hk5jz4`) ; rien n'est renommé
tant qu'il n'a pas tranché.

Onze candidats ont déjà été écartés sur occupation vérifiée — Silex, Ouvra,
Vulcain, Sève, Orme, Fabro, Amadou, Braise (voisin de Braze), entre autres. La
leçon vaut pour les suivants : **vérifier l'occupation avant de proposer**, un
mot ordinaire libre en classes 9/42 est devenu l'exception.

---

## Réserves assumées, à ne pas « corriger » par erreur

- **Atlas prépare, il n'émet pas.** La facture et le relevé de TVA sont
  préparés ; l'émission légale et la déclaration reviennent à l'outil comptable
  (`docs/AGENT.md` §6). Ce n'est pas « pas encore » : c'est définitif, et la
  réserve est affichée à l'écran du relevé.
- **Le dépôt est public**, décision du patron du 2026-08-01. `docs/RGPD.md` y
  compris. Voir `docs/QUESTIONS.md` §6 et §7.
- **La signature des commits est impossible** dans l'environnement d'exécution :
  la clé SSH configurée est un fichier vide sans partie privée. Signalé une fois,
  non contourné.
- **Une réponse à l'arrêt d'avant-chiffrage ne change pas encore le montant.**
  Ce n'est pas un oubli : `docs/EXEMPLE-DICTEE.md` §9c l'exige tant qu'aucun
  rapport n'a été observé entre les techniques et les prix. Ce qui manque est la
  mémoire (`TODO.md` §0 bis a et c), pas la question.
- **La sauvegarde *automatique* n'existe pas, et c'est un blocage réel** — pas
  un oubli. Elle exige une destination extérieure, donc l'hébergeur (point 3
  ci-dessus). Le bouton « Télécharger mes données » couvre l'essentiel en
  attendant. Voir `ARCHITECTURE.md` §25 et `TODO.md` §0.

---

## Éprouver ici : PostgreSQL et Redis tournent, sans Docker

**Corrigé le 2026-08-05, contre ce que le dépôt affirmait.** Docker manque bien,
mais les binaires PostgreSQL 16 et `redis-server` sont installés dans
l'environnement d'exécution de l'agent. Une commande monte le tout :

```bash
source scripts/monter-base-locale.sh   # cluster, rôles, Redis, migrations
npm test
```

La croyance inverse coûtait cher : « c'est la CI qui vérifiera » a été dit trois
fois alors que la CI n'avait jamais tourné, et les suites base n'étaient donc
éprouvées nulle part. **Cela ne remplace pas la CI** — le mandataire réseau et
l'absence de Docker restent réels pour le reste (voir `ARCHITECTURE.md` §15
et §17).

---

## Ce qu'il peut régler sur ses documents — 23 et 24 août 2026

Deux réglages neufs, tous deux dans **Réglages › Devis & factures**, tous deux
demandés par lui et tranchés sur planche.

| | Ce qu'il règle | Ce qui ne se règle pas |
|---|---|---|
| **Son message au client** | le texte qui part avec le devis, la facture et le compte rendu | l'objet du courriel, et le **lien** — Atlas refuse un message sans lui |
| **L'allure de ses devis** | dix typographies, le fond, l'accent, son logo | la feuille de chantier et le compte rendu, qui gardent leur allure (sa décision) |

**Le défaut est, dans les deux cas, ce que ses documents portaient déjà.** Rien
ne change tant qu'il n'y touche pas — et cela se vérifie, pas seulement se dit :
`test-allure-pdf.ts` compare deux devis octet pour octet.

`ARCHITECTURE.md` §161 et §164.

## Le capital social et le RCS s'impriment, s'il le veut — 30 août 2026

Trois mentions légales de société, réglées dans **Réglages › Identité** :
forme juridique (existait, jamais imprimée nulle part avant ce lot), capital
social et ville d'immatriculation au RCS (les deux neufs). Un seul réglage,
**« sous le nom » / « en bas, avec le SIRET » / « ne pas les imprimer »**,
gouverne les trois ensemble — défaut « ne pas les imprimer », pour ne
surprendre personne qui avait déjà saisi une forme juridique sans savoir
qu'elle ne s'imprimait pas. Le RCS ne redemande pas de numéro : c'est le
SIREN, déjà affiché sous le SIRET. Les deux champs neufs disparaissent pour
une EI ou une micro-entreprise (`formeADuCapital`, `src/lib/formes-juridiques.ts`).

**Trois défauts réels du dépôt, trouvés en construisant** : `formeConnue` ne
reconnaissait jamais « Micro-entreprise » (le tiret n'était retiré que d'un
côté de la comparaison) ; la forme juridique ne s'enregistrait JAMAIS depuis
la liste déroulante, une fermeture React périmée dans `ChampFormeJuridique`
existant depuis le 14 août ; et `enEuros` faisait planter tout PDF portant un
montant à quatre chiffres (l'espace fine de `Intl.NumberFormat`, que
l'encodage des polices PDF ne connaît pas). Les trois sont corrigés. Détail
dans `CHANGELOG.md` du jour et `ARCHITECTURE.md` §213.

## Vérifications au dernier point

| | |
|---|---|
| Suites base de données | **99/99**, jouées dans l'environnement de l'agent |
| Suites navigateur (bout en bout) | **44/44**, jouées dans l'environnement de l'agent |
| Types, lint | propres |
| CI GitHub | verte au commit `78c746a` ; `07fa28c` en cours au moment d'écrire |
