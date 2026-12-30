# Reprendre le travail

## LA BATTERIE COMMUNE DES SESSIONS 5, 7 ET 8 (28 décembre 2026)

Document de retour `docs/lot-batterie-commune-28-decembre.md`. Avant d'y toucher :

- **les migrations de la session 7 sont 0279 et 0280** (0275 et 0276 sur sa branche, prises après la `0275_une_date_dite_une_fois` d'une branche active) ; ses 0262 et 0263 gardent leur numéro, sous les 0264 à 0273 de `main` : de simples `ADD COLUMN IF NOT EXISTS`, l'ordre n'y change rien ;
- **« Opérations » est une case de la facture**, obligatoire dès qu'elle dit ce qu'elle facture (`obligatoires`, `src/lib/tableau-en-cases.ts`) : une référence de la forme Cause sans donnée de case disparaît de la facture en cases ;
- **une référence d'article se borne par `referenceDuPrix`** (60 signes, `REFERENCE_AU_PLUS`), la règle de `main` : celle du lot 4, à 80, est fondue dedans ;
- **`identiteDeLEmetteur` est ce que chaque pièce fige de son émetteur, le contrat d'entretien compris** (la 0264 l'a figé en SQL, `test-migration-0264` le compare) : ce que seule la facture porte s'ajoute dans `emetteurDeLaFacture`, et le contrat lit `identiteDuJour` ;
- **un chantier fini n'attend aucun jour** (`estFini`, `getPlanificationEtat`) : « En attente d'un jour » proposait un chantier terminé sans date, que le calendrier ne peignait plus une fois posé. La même règle tient l'assistant (`lire-planning.ts`), les demi-journées à poser (`demiJourneesAPoser`) et la reprise (`lienDeReprise` : fini, sa facture) ; qui demande « est-il fini ? » lit `estFini`, et ses jalons s'écrivent `JalonsDeFin` ;
- **les numéros d'un client passent par une seule porte, `completerSaFicheDeLaSaisie`** (la création, sa reprise, « Faire la facture » sur le devis qui attend) : elle lit « À l'étranger » sur la fiche, et l'écran de création le lit sur le client d'où il part ou qu'il reconnaît (`ClientReconnu.aLEtranger`) ; ce que la saisie porte pour la fiche se lit par `ceQuiVaSurSaFiche` (`src/lib/saisie-fiche-client.ts`), jamais recopié dans une action ;
- **les paragraphes d'`ARCHITECTURE.md` §783 et §784 sont à `main`** (le registre, les services nommés) : les nôtres sont §785 à §789 depuis la seconde fusion ;
- **un rouge qui ne vient qu'en batterie se rejoue derrière les suites qui le précèdent**, dans l'ordre du journal : `awk` sur les lignes `=== test-… ===` du journal de la batterie jusqu'à la suite rouge, puis `npm run test:e2e -- --seulement "<ces noms>"`. Pour le creuser sans tout rejouer, `--sans-seed` reprend la base telle qu'elles l'ont laissée, à condition de n'y jouer AUCUNE suite en base entre-temps (une suite en base vide la base, même une qui semble pure comme `test-etat-envoi`).

## LA CASE RÉF. ET LA FACTURE EN CASES (28 décembre 2026), CODÉ, PAS SUR `main`

`ARCHITECTURE.md` §789, migration 0278 (étendre seul), document de retour `docs/lot-la-facture-en-cases.md`. Avant d'y toucher :

- **ce qu'une facture imprime se décide par `formeImprimee`** (« Comme le devis » : le tableau du devis, suivi) ; une facture émise par sa forme figée (`factures.doc_forme`) ;
- **la case Réf. se montre par `montreLaReference` sur la forme qui s'imprime** (`formeQuiSImprime`), jamais sur le réglage en cours ;
- **une action dont l'écran se recale sur ses lignes les rend entières** (`lignesALEcran`, `src/app/chantiers/[id]/devis-complet/actions.ts`) : rendre un champ à la main oubliait le suivant, la référence après « à chiffrer » et la mise en forme ;
- **la photo d'une facture sur un vrai modèle n'a pas été jouée** (OpenAI répondait 429) : `npx tsx scripts/eprouver-tableau-de-la-photo.mts`, sur son espace.

## LE TABLEAU EN CASES (27 décembre 2026), CODÉ, PAS SUR `main`

`ARCHITECTURE.md` §788, migration 0277 (étendre seul), document de retour `docs/lot-tableau-en-cases.md`. Avant d'y toucher :

- **une colonne ne s'imprime que par `tableauImprime(forme, situation)`** : le PDF, la miniature de « L'allure » et la bande de « Votre tableau » ; une règle ajoutée ailleurs ferait régler autre chose que ce que son client reçoit ;
- **un régime de TVA se passe, il ne se suppose pas** : `situationOrdinaire(regimeTva, document)` pour les écrans de réglage et la photo, la situation du devis pour son papier ; `formeDeLAppli` n'a pas de défaut ;
- **la forme se pose par `avecLaForme`, et nulle part ailleurs** : « Garder la forme Cause » range le tableau dans `formeQuittee`, une forme posée l'oublie, « Valider » aussi (`aImprimer`) ; « Comme le devis » passe par elle (`avecLaFormeDuDevis`) ;
- **l'exemple sous un intitulé vient de la trace du PDF** (`exemple`, `cadreEnCases`) : ne pas recomposer un montant à l'écran ;
- **seul un fichier que pdf.js refuse lève `PdfQuiNeSOuvrePas`** (`premiere-page.ts`) : un `catch` plus large redirait « Ce PDF ne s'ouvre pas » pour une peinture ratée (`test-logo-pdf-au-navigateur`) ;
- **la normalisation des intitulés garde « ° »** : « N° TVA » se lit « n° tva » (`D_UN_AUTRE`) ;
- **la consigne `tableau` n'a pas été jouée sur un vrai modèle** : `npx tsx scripts/eprouver-tableau-de-la-photo.mts`, sur son espace ; elle rend aussi le cadre de chaque partie (`cadres`), que l'épreuve compare à la partie dessinée ;
- **le pied du devis se place sous ce qui est écrit AU-DESSUS du plancher** (`ecritSurLaPage`) : ses coordonnées, au bas de chaque page en cases (`poserLeBasDePage`), sont sous le plancher ; compter tout le texte de la page poussait le pied d'une page, et un devis court en prenait trois ;
- **le banc au doigt (`eprouver-photo-du-devis.mts`) se lance après `source scripts/monter-base-locale.sh`** : sans `AUTH_SECRET`, la connexion échoue en silence et le bouton de la photo ne répond jamais (180 s, `filechooser`).
- **« Placer mon logo » se règle sur le dernier devis ENVOYÉ** (`papierPourPlacerLeLogo`) : une suite navigateur qui mesure où tombe le total envoie le sien d'abord (`envoyerUnDevisCourt`, `test-placer-mon-logo-e2e.ts`), sans quoi elle hérite du devis de la suite d'avant (celui de `papier-facture` met le total au bas de la page) ;
- **la page lue se montre à sa vraie forme** : le téléphone la joint à sa photo (`joindreLaPage`), le serveur la relit (`pageRecue`) et pose les noms dessus ; sans elle, rien ne s'encadre et chaque partie se nomme dans « Repris » (`partiesDites`).

## SES PHRASES, CHACUNE À SA PLACE (27 décembre 2026), CODÉ, PAS SUR `main`

`ARCHITECTURE.md` §787, aucune migration, document de retour `docs/lot-forme-cause-toutes-les-phrases.md`. Avant d'y toucher :

- **la photo pose ses phrases sur la page (`PlacesDuPapier.textes`), jamais dans son bas de page** : `conditions.textePied` ne s'écrit plus depuis une photo ;
- **une phrase lue se compare à ses textes et à son bas de page par `normaliserEnMots`** (`avecLesTextesDeLaPhoto`) : une comparaison à soi laissait revenir une phrase qu'il avait retirée, dès que la lecture rendait un point de plus ;
- **une phrase que les bornes déplacent se dit** (`deplacee`, `texteDeLaPhoto`) ;
- **la consigne `phrases` n'a pas été jouée sur un vrai modèle** : `npx tsx scripts/eprouver-phrases-de-la-photo.mts`, sur son espace ;
- **un glisser de suite navigateur part d'un point dans la fenêtre** : `test-placer-mon-logo-e2e` vise 85 % de la page, et l'écran descendu par les interrupteurs le mettait dehors (le texte ne bougeait pas, `t` 147).
- **un texte du bas se pose sous le total, sur sa page** (`sousLeTotal`, sa réponse du 27 décembre 2026), c'est-à-dire sous le pied qui le suit : aucune page ne s'arrête au-dessus de lui ; l'écran de placement prend le pied de son aperçu (`PapierAPlacer.basDuPied`) décalé de l'en-tête poussé (`dCorps`), le papier celui du document ;
- **un glisser qui attend « rien n'a bougé » ne prouve rien** : le cas « plus haut que le total » part d'abord tout en bas, sans quoi il passait sur un écran qui ne range pas le texte (le cas d'avant le laissait déjà sous le total) ;
- **une photo sans fond éteint le sien, à sa place, dans le brouillon de la lecture** (`avecLeFondDeLaPhoto`), qu'il prenne le logo ou garde le sien ; une réponse muette ne vaut pas « aucun ».
- **un texte supprimé vit dans `PlacesDuPapier.supprimes`, du brouillon seulement** (`docs/lot-supprimer-un-texte.md`) : tout chemin qui écrit le papier validé passe par `valides` (`sansLesSupprimes`) ; un calcul qui reconstruit des places ôte ce qu'il change plutôt que nommer ce qui reste (`apresLeRetrait` perdait les supprimés) ; à rang égal, l'ordre de la liste est l'ordre des lignes (`supprimerUnTexte`, `remettreUnTexte`) ;
- **une page PDF se lit par pdf.js dès qu'elle porte ses textes** (`texteDuPdf` de `_simulation-du-dossier.ts`, puis `serre`) : leurs polices embarquées échappent au lecteur des flux bruts, et leurs lettres sortent une à une.

## UN GESTE QUI ÉCRIT DES PRIX D'ACHAT : LE VERROU DE LA SOCIÉTÉ, ET LES TIROIRS D'ABORD (27 décembre 2026), CODÉ, PAS SUR `main`

- **Le verrou de la société se prend en `no key update`, jamais en `update`** (`verrouillerLaSociete`, `src/server/repositories/fournisseurs-partenaires.ts`). Chaque prix écrit relit sa société pour sa clé étrangère (`key share`), que `update` bloque : un prix touché pendant une hausse tenait sa ligne et attendait la société, la hausse tenait la société et attendait la ligne, et Postgres tuait la hausse (`40P01`), 9 fois sur 10. `scripts/test-gestes-des-prix-db.ts` est rouge (2 cas) sous `update`, vert sous `no key update`. Entre eux, les deux gestes de chaîne (retirer un devis, augmenter) s'attendent toujours.
- **Sur la fiche d'un fournisseur, tout geste qui écrit un prix attend d'abord les trois tiroirs** (`viderLesTiroirs`, `FournisseursPartenaires.tsx`) : l'écran compte sans les prix masqués, le serveur avec la base.
- **Un prix changé ou augmenté devient le sien** (`devis_recu_id` vide) : retirer plus tard le devis d'où il venait ne l'emporte pas, et son prix barré se refait sur le prix d'avant le devis.

## TOUTE SA MAIN D'ŒUVRE S'ADDITIONNE, SUR UNE SEULE LIGNE (25 décembre 2026), CODÉ, PAS SUR `main`

Une seule règle : `mainDoeuvreAdditionnee` (`src/lib/feuille-main-oeuvre.ts`), lue par la feuille (son total) et par le serveur (`ajouterALaLigneDeMainDoeuvre`, `src/server/repositories/lignes-prix.ts`). La feuille envoie une liste de choix (son équipe et ses partenaires) ; rouverte, elle AJOUTE à la ligne de main d'œuvre de la TVA, jamais ne la remplace. Tout en jours d'homme et au centime près : « jour/homme » au prix moyen ; sinon un forfait au total exact. Une ligne à chiffrer ne s'additionne pas (refus dit). Répartir s'ajoute aux parts déjà posées (`poserLesPartsDeMainDoeuvre`). `ligneDejaAuDetail` prend toute ligne `main_doeuvre` comme la sienne, partenaire dicté compris. `ARCHITECTURE.md` §769, qui remplace §591 et §596.

## UN LONG PAPIER SE LIT EN MORCEAUX (22 décembre 2026)

`ARCHITECTURE.md` §758, aucune migration, document de retour `docs/lot-grand-ticket.md`. Avant d'y toucher :

- **une lecture qui recopie un papier entier passe par `morceauxALire`** (`src/server/morceaux-a-lire.ts`) : relever `maxTokens` ne rend pas lisible une image que le modèle a réduite ;
- **le total d'un ticket et ses lignes se demandent à part** (`lire-ticket.ts`), et un total écrit sur aucune ligne se refuse : sur une photo illisible, l'IA invente un total plausible, et parfois le magasin avec. `montantImprime` doit donc reconnaître chaque façon d'imprimer un montant : ce qu'elle ne reconnaît pas fait refuser un bon ticket ;
- **une mesure de lecture se compare au vrai papier, chiffre à chiffre** : « total juste » a été écrit pour un total faux de 80 centimes ;
- **les bandes et leur mise d'aplomb (`bandes-du-ticket.ts`) se rejouent sur un ticket penché, un ticket creusé et un liseré de table** : une bande droite met un prix en face du mauvais article, sans que rien ne le signale ;
- **le faux modèle de `test-grand-ticket-db.ts` réduit l'image et lit ce qui reste** (`_long-ticket.ts`) : un faux modèle qui sait déjà les lignes ne prouve rien d'un long ticket.

## UNE LECTURE D'IMAGE DIT LA PLACE DE SA RÉPONSE (22 décembre 2026)

`ARCHITECTURE.md` §757, aucune migration, document de retour `docs/lot-ticket-coupe.md`. Avant d'y toucher :

- **ajouter un champ à une lecture, c'est rallonger sa réponse** : relire son `maxTokens` dans le même geste. Le ticket est tombé le jour où il a recopié ses lignes, le croquis le jour où ses zones ont grandi, chaque fois sans que personne touche au plafond ;
- **la consigne du ticket (`SYSTEME`, `lire-ticket.ts`) ne se retouche pas sans la rejouer sur un vrai ticket** : une phrase de plus sur la mise en page a fait sauter l'en-tête au modèle (12 lignes rendues au lieu de 21). `api.openai.com` répond depuis une session distante : `LLM_PROVIDER=openai OPENAI_API_KEY=sk-proxy-injected NODE_USE_ENV_PROXY=1` ;
- **une lecture d'image coupée arrive en échec, `debut` compris** (`lectureDImage`) : ne pas la refaire réussir avec une marque à regarder, sept lecteurs sur onze l'oubliaient ;
- **un faux fournisseur coupe au `max_tokens` reçu** (`modeleQuiEcrit`, `test-appel-fournisseurs-ia.ts`) : une réponse factice toujours entière ne prouve rien d'un plafond.

## UNE CONNEXION À LA BASE SERT UNE REQUÊTE À LA FOIS (21 décembre 2026)

`ARCHITECTURE.md` §755, aucune migration, document de retour `docs/lot-une-requete-a-la-fois.md`. Avant d'y toucher :

- **un pool ouvert dans `src/` pose la file sur ses connexions** : `pool.on("connect", uneRequeteALaFois)` (`src/server/db/une-requete-a-la-fois.ts`). `test-une-requete-a-la-fois-db` refuse un `new Pool(` de `src/` sans elle. Un outil de `scripts/` qui lance plusieurs requêtes ensemble sur une connexion la pose aussi (`importer-fiches-phyto.ts`) ;
- **plusieurs lectures ensemble dans une transaction (`Promise.all`) sont permises** : la connexion les passe une à une, dans l'ordre des appels. Ne pas les remettre en série dépôt par dépôt, c'était la correction qui revenait ;
- **la méthode `query` propre à une connexion, c'est la file** : un espion ou une mesure se pose sur `pg.Client.prototype.query` (`scripts/_compter-les-allers.ts`), que la file relit à chaque envoi. `surveillerLesErreurs` (`with-entreprise.ts`) rend toujours la méthode qu'il a remplacée : c'est la file ;
- **l'appelant reçoit sa propre promesse**, que la file n'observe pas : une requête en échec que personne n'attend se signale encore (`unhandledRejection`).

## UN DOSSIER ARRÊTÉ NE CHANGE PLUS, ET CE QU'ON Y CORRIGE S'ÉCRIT AU SUIVANT (23 décembre 2026)

`ARCHITECTURE.md` §766, `docs/lot-la-comptable-corrige.md`. Avant d'y toucher :

- **tout geste qui change une entrée déjà arrêtée passe par `enRectifiant`** (`src/server/repositories/rectifications.ts`) : elle lit ce que l'entrée écrit avant le geste, puis après, et garde la différence dans `rectifications`. Un `update` d'achat ou de ligne posé à côté changerait l'écran et aucun FEC : c'était le trou. Les colonnes qui comptent dans une écriture sont dans `EtatEcrit` (`src/lib/rectifications.ts`) ;
- **un dossier est « sorti » dès que quelqu'un l'emporte** (`sortirLeDossier`, `sorti_le`) : téléchargement, .zip, attestation, arrêt du suivant, Mes données. Avant, il se refait avec ses corrections (`dossiers_refaits`, une fois) ; après, ses fichiers ne bougent plus (`estDansLArrete`). Le regarder dans l'appli ne le sort pas. Une nouvelle porte de sortie passe par `sortirLeDossier`, sinon deux versions circulent ;
- **Ma TVA compte un achat au mois du dossier qui l'écrit** (`src/lib/tva-des-achats.ts`) : le mois arrêté garde ce qu'il a compté, la différence va au jour du geste, un ticket ajouté après l'arrêt au jour où il est entré (`jourDeSaTva`). `tvaDeLaPeriode` (`src/server/tva-courante.ts`) est la seule addition ;
- **les dossiers rangés avant la 0258 n'ont pas leurs réglages** (`reglages`, `pieces` NULL) : leurs écritures se relisent avec ceux d'aujourd'hui. Ne jamais les remplir d'office.

## UN ACHAT ENTRE AU DOSSIER PAR SA PIÈCE, LA BANQUE NE FAIT QUE LE PAYER (21 décembre 2026)

`ARCHITECTURE.md` §747, `docs/lot-dossier-sans-banque.md`. Avant d'y toucher :

- **où un ticket s'écrit, et qui le paie, se décide dans `src/lib/achats-par-la-piece.ts` seul** (`ouLAchatEstEcrit`) : une fois, dans le dossier de sa date ; payé par sa ligne si elle est dans ce dossier, sinon par « Payé par » (`achats_tva.moyen_paiement`, 0250). NULL ne s'écrit plus que d'un ticket payé par sa ligne (`PAIEMENT_A_DIRE`, sa règle du 22 décembre 2026) ; un ticket ou une facture resté muet ATTEND (`paiementADire`, `LigneDuReleve.attente`, §764) : hors des trois fichiers, compté à justifier, et l'arrêt se refuse. « Pas encore payé » (`a_payer`, 0257, §765) n'attend pas : l'achat entre comme une somme due, et son paiement se range par `paye_le` et `paye_note_le`, peut-être dans un autre dossier. Une seconde lecture écrirait un achat deux fois, ou jamais ;
- **`dossiers_comptables.achats_par_la_piece` NULL veut dire « rangé sous la règle d'avant »** (0245) : un tel dossier n'a écrit un ticket que par sa ligne de banque, et sa relecture doit rester ce qu'il a reçu. Ne jamais le remplir d'office ;
- **ce que contient un dossier se lit dans `lireLeDossier(tx, fenetre)`** (`pour-mon-comptable.ts`) : entrées (lignes de banque et tickets entrés seuls, `origine`), tickets, arrêts. L'arrêt, sa vérification à elle, son attestation, Mes dossiers et l'en cours le lisent ; une lecture de la seule banque perd les tickets d'un patron sans banque ;
- **le relevé a une source par situation** (`releveDuDossier`, `releveDesJours`) : banque reliée (`lireLaLiaison`), ses lignes ; sinon, les entrées et les règlements non remis. Le point et la case de Terminés se comptent dans `pointDuReleve`, et leur texte dans `etatDeLaCaseDuDossier` ;
- **un verdict de sa comptable vise `mouvement_id` OU `achat_id`** (0246, `verdicts_comptable_une_entree`) ; une seule écriture les pose, par le lien comme depuis son espace (`poserLeVerdict`, `entreeDe`, `verification-comptable.ts`), et une seule lecture les range par entrée (`verdictsDuDossier`, `idDuVerdict`, `lignes-verifiees.ts`) ;
- **le titre d'une entrée sort de `titreDeLEntree`** : le libellé d'un ticket seul dit comment il a été payé (la colonne « Paiement » du PDF, la ligne de paiement du FEC), jamais son nom. **Chez sa comptable** (son écran, l'attestation qu'elle signe, son « En cours »), `nomChezLeComptable` : la pièce ET son paiement, « Ticket Point P, payé par carte » (son choix B du 22 décembre 2026).
- **la caisse se parcourt dans `marcheDeLaCaisse` seule** (`dossier-du-comptable.ts`), pour le dossier comme pour ce qu'il y avait avant lui (`caisseAvant`) : un achat en espèces y prend ce qu'elle a, le reste est un apport (`sansLigne.apport`, écrit en OD au compte `apport`). La caisse d'avant refait une marche PAR DOSSIER RANGÉ, chacun avec ce qu'il a écrit (`caisseAvant`, `ticketsSeuls`, `src/server/repositories/lignes-comptables.ts`) : une somme rendrait la caisse négative là où la marche la laisse à zéro, et une marche unique dans l'ordre des jours déplacerait un ticket saisi après un arrêt. Un dépôt plus gros que la caisse, lui, reste refusé (`refusDeLaCaisse`).
- **deux achats qui disent le même se comparent dans `src/lib/achat-en-double.ts` seul** (`sontEnDouble`), facture ou ticket ; la question se pose sous l'un des deux (`porteLaQuestion`), et `achats_distincts.facture_id` porte celui-là, un ticket compris malgré son nom ;
- **un règlement de client ne se note pas sans son moyen, par aucune porte** : `refusDuMoyenTouche` dans chaque porte de `paiements-facture.ts`, et sur une ligne de banque dont le libellé ne le dit pas, `moyenAToucher` (`banque.ts`) fait ouvrir les tuiles ;
- **la suite (§748)** : une facture de fournisseur aux deux totaux lus entre aux achats par `entrerLaFactureAuxAchats` (`achats-tva.ts`), sa TVA par `tvaDeLaFacture` seule ; elle reste offerte aux lignes (`facturesRecuesLibres`) jusqu'à ce qu'une ligne paie son achat. Joindre une pièce à une ligne passe par `relierTicket`, seul à poser `justification: "ticket"` : il paie l'achat sans le recompter, et donne à la ligne la catégorie du ticket si elle n'en a pas ;
- **le mot d'une pièce sort de `motDuTicket` ou `motDesPieces`**, jamais « ticket » écrit en dur : une facture se dit « Facture » ;
- **le PDF, l'Excel et l'écran de sa comptable lisent les mêmes règles** (`colonneDuPaiement`, `libelleAvecLApport`) : une phrase recopiée dans l'un divergera de l'autre ;
- **une action serveur pose `exigerFacturation` dans son propre corps**, même quand elle partage un chemin privé : le contrôle des rôles la lit là, et relève toutes les actions de Ma TVA dans leur fichier ;
- **un jour par défaut en base est celui de Paris** (`(now() AT TIME ZONE 'Europe/Paris')::date`, 0241 et 0249), jamais `current_date` : la base vit en UTC.

## LE NIVEAU D'UN FICHIER D'`appli/` (16 décembre 2026)

`ARCHITECTURE.md` §738. Un fichier hors de `src/` que `src/` charge (`import()`, `new URL()`, de proche en proche, ou son nom écrit en toutes lettres : `path.join(process.cwd(), "appli", …)`, `"/sw.js"` servi depuis `public/`) prend le rayon de qui le charge : les vues 3D de l'arrosage valent le niveau 2, avec les suites de leurs deux écrans. Un `.ts`, `.tsx` ou `.mts` que rien ne charge vaut 2, où qu'il soit (`instrumentation.ts` compris). Un nom fabriqué à l'exécution ne se voit pas (`TODO.md`). `neSExecutePas` et `porteUneGravite` prennent le graphe. Une suite peut écrire son adresse dans un gabarit (`` `${BASE}/…` ``) : `_suites-ciblees.mjs` la reconnaît, inutile de la recopier entre guillemets.

## UNE PHOTO DEBOUT SUR LE PAPIER (16 décembre 2026)

`ARCHITECTURE.md` §737, aucune migration. Avant d'y toucher :

- **une image qui part dans un PDF entre par `embarquerImage` et se pose par `dessinerImage`** (`src/server/pdf/image-du-pdf.ts`, signatures comprises) : l'image de pdf-lib ne sort pas de la porte. Un `embedJpg` ou un `embedPng` ailleurs fait rougir `test-image-du-pdf.ts` ;
- **`largeur` et `hauteur` d'une `ImageDuPdf` sont celles que l'œil voit**, étiquette appliquée : une boîte se calcule dessus, jamais sur les pixels rangés ;
- **les fichiers rangés gardent leur étiquette**, et rien ne les redresse : c'est le papier qui la lit, comme le navigateur. Sauf une pièce importée en photo par l'ancien `photoEnPdf` : rangée en PDF de côté, elle se réécrit debout une fois, à l'ouverture de l'accueil (§739, `redresserLesPiecesCouchees`). Sa reconnaissance (`peinteSansSonTour`) suppose le dessin de `drawImage` : un `photoEnPdf` qui peindrait autrement une photo sans tour doit garder `test-photos-debout-pdf.ts` vert ;
- **un PDF neuf qui pose une photo s'ajoute à `test-photos-debout-pdf.ts`** : `verifierDebout` relit la boîte autour de l'image peinte, sans avoir à la connaître.

## L'INDICE DE LA DICTÉE (16 décembre 2026)

`ARCHITECTURE.md` §745. Avant d'y toucher :

- **Whisper ne garde que les 223 DERNIERS jetons de l'indice** (`whisper/decoding.py`, ligne 609). `construireIndiceDictee` écrit donc le plus important en dernier ; un mot ajouté en tête est le premier à tomber ;
- **ses mots viennent de cinq sources** (`indicePourDictee`) : les essences de sa grille, ses cartes du catalogue et leurs « mes mots », le mot de chacun de ses articles fournisseurs (`articleDuPrix`), les termes du métier, puis le fond de langue (`MOTS_DU_METIER`) ;
- **tout chemin qui transcrit passe `indicePourDictee(ctx)`** ; sans indice, le fournisseur souffle le seul fond de langue ;
- **le nom du fichier envoyé sort des octets** (`reconnaitreAudio`) : aucun fournisseur de transcription ne reçoit le type annoncé par le téléphone, et `transcrire` n'a plus que `(octets, indice?)` ;
- **un outil de mesure prend ses clés par `import "./_cles-de-l-espace-posees";`, en PREMIÈRE ligne d'import** : posé plus bas, il arrive après que les réglages ont été lus et gardés (`test-cles-de-l-espace.ts`) ;
- **pour mesurer** : `npx tsx scripts/verifier-vocabulaire-dictee.mts` avec une clé OpenAI créditée ; dans une session du nuage, `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt OPENAI_API_KEY=proxy-injected TRANSCRIPTION_PROVIDER=openai`. Les voix restent dans le dossier temporaire (`cause-vocabulaire-dictee`) : une seconde mesure ne paie que la transcription ;
- **`MOTS_DU_METIER` est une liste de priorité mesurée** : le premier mot ferme l'indice. Un mot s'y ajoute sur une mesure, et la série se rejoue (154, puis 180 sur 189 avec onyx) ;
- **une mesure « sans indice » ne passe pas par le fournisseur** : sans indice, il souffle le fond de langue.

## LE SCAN AUTOMATIQUE DU TICKET (21 décembre 2026)

`ARCHITECTURE.md` §744, `docs/lot-scan-automatique-code.md`. Avant d'y toucher :

- **quand le viseur se déclenche est une règle pure** (`jugerUneImage`, `src/lib/viseur-du-ticket.ts`) : un seuil se change là et dans `test-viseur-du-ticket.ts`, jamais dans `ViseurDuTicket.tsx`, qui ne fait que filmer et peindre. La largeur du ticket se mesure par `largeurSurSesCoins`, la même que `redresser` et `avisSurLaPhoto` : une autre mesure ferait partir du viseur une photo que la feuille dirait « trop loin » ;
- **une photo, choisie ou prise par le viseur, s'aiguille par `aiguillerLaPhoto`** (`nettoyer-photo.ts`) : une troisième porte ne refait pas l'aiguillage ;
- **un autre papier que le ticket prend la même prise, avec ses mots** (`usePriseDuTicket(envoyer, papier)`, la table `MOTS` de `PriseDuTicket.tsx`) : la facture faite hors de Cause le fait depuis le 21 décembre. Un avis sur la photo est une valeur (`AvisSurLaPhoto`, `"floue"` ou `"loin"`), et seule la feuille en fait des mots : ne jamais reconnaître un avis au texte de sa phrase ;
- **le viseur ne s'éprouve qu'avec une caméra** : la fausse caméra de Chromium (`filmDuTicket` et `optionsDeLaFausseCamera`, `scripts/_photo-de-ticket.ts`) dans `test-scan-automatique-e2e.ts` et dans le rejeu de la planche (`appli/scripts/ticket-scan-automatique/jouer.mts`). Sans option, Chromium n'a pas de caméra : le viseur doit le dire ;
- **la planche monte la prise de l'appli** (`planche.tsx`) : après une retouche de la prise, refiger (`figer.mjs`, contre le serveur de développement, pour la feuille de style), recomposer (`composer.mjs`), rejouer (`jouer.mts`). Ne rien y recopier du viseur ni des feuilles.

## LES LOTS DE LA COMPTABLE, REPRIS SUR `main` LE 20 DÉCEMBRE 2026, PORTÉS DANS LE LOT SANS BANQUE LE 21

Les lots de la comptable (recherche, zip, « Nouveau depuis votre passage », valider et rejeter, signer) ont été écrits sur `claude/charming-cori-10kc7n`, **`origin/main` fusionné dedans le 20 décembre** (822828d74), **puis portés dans `lot/dossier-sans-banque` le 21 décembre**, pour partir avec lui dans une seule batterie (sa demande : *« je veux une seul batterie »*) : leurs verdicts visent l'entrée (0246), leur lecture du dossier est `lireLeDossier`, la pièce d'un ticket entré seul s'ouvre chez elle. La revue `revue-des-oublis` du 20 décembre, relue dans le code par la session, a décidé de la façon :

| | ce qu'elle a trouvé | ce qui a été fait, ou reste |
|---|---|---|
| **le lot « règlement retiré après l'arrêt »** | `main` a fait du paiement noté la seule source d'un encaissement (1fb10651c) : chèque, carte et « autre » écrivent au FEC (`reglementsDuDossier`, `cleDuMoyen`, compte `aClasser`), et la migration 0238 de `main` porte un déclencheur `reglement_parti_rend_son_virement` contraire à l'ancien `delierLeVirementDans`. `defaireReponse` garde le règlement quand `rattache` ; les portes de confirmation de `main` (`relierAuReglement`, `relierLaRemise`, `porterLesAcomptesNotes`) ne passaient par aucun refus d'une ligne figée | **retiré de la branche avant la fusion** (42ab46e14), **refait le 21 décembre sur ce socle** (`ARCHITECTURE.md` §752, migration 0252, `docs/lot-reglement-retire-apres-l-arret.md`) : un seul mécanisme, une correction pour tout moyen noté ; le critère « déjà au FEC d'un dossier arrêté » est tenu par `arretQuiRange` (une ligne rejetée reste rangée : un règlement qu'on lui relie après l'arrêt entre par le 471, `ligneDuReglement`), `estFigee` ne garde que les portes de la retouche |
| doublons (règle du dépôt, `test-pas-de-doublon.ts`) | numérotation des noms en collision recopiée une troisième fois (`src/lib/zip-du-dossier.ts`, déjà dans `src/lib/rangement-sauvegarde.ts` et `src/lib/dossier-du-client.ts`) ; l'enveloppe du zip et « A lire.txt » recopiés de `src/app/api/clients/[id]/dossier/route.ts` ; `pieceDuDossier` déjà exporté par `src/lib/pieces-de-l-assistant.ts` ; `attestationAffichee` déjà copie locale dans `src/app/termines/comptable/dossiers/page.tsx` | **corrigé** : `cheminLibre` (`rangement-sauvegarde.ts`, « (2) » partout), `fluxDeLArchive` et `entreeDesAbsents` (`archive-zip.ts`, les trois routes), `pieceDuDossierAuCabinet`, `attestationDeLaVerification` ; la copie locale de l'accord dans `passage-du-comptable.ts` passe par `nombreAccorde` |
| deux défauts | « Fermer » de la vérification depuis son espace oublie `?exercice=` (un dossier d'un exercice ancien ramène sur le plus récent) ; la recherche lit « 1.250,00 » comme un nom | **corrigés, test rouge d'abord** : `adresseDuDossierArrete` (`acces-comptable.ts`, la nouveauté et « Fermer ») ; la recherche lit par `nombreEcrit` (`chiffre-saisi.ts`) |
| écarté | « Rien de nouveau depuis votre passage » absent : voulu, écrit dans `docs/lot-nouveau-depuis-votre-passage.md` | rien |

**Fait à la fusion :** migration `0251_passage_du_comptable` (était 0236, pris par `main`) ; paragraphes §749 à §754 (étaient §702 à §707, pris par `main`), chaque renvoi de la branche relu ; dates par `jour.ts` (`jourComplet` et `jourEnMots` n'existent plus) ; les actions de la vérification depuis son espace déclarent leur écriture (`declarerLEcriture`), la signature en est dispensée comme par le lien (`test-ecritures-declarees.ts`). **Reste :** le lot « règlement retiré », refait dans le même lot (§752).

**Sa plainte du 20 décembre** (*« les factures qui sont rentrées au relevé de TVA, je peux les voir nulle part sur le dossier comptable »*) : réglée par le lot sans banque (§747, `ventesDAvant`, `releveDuDossier`).

## UNE CASE N'ENVOIE QU'ELLE-MÊME, ET CHAQUE NOMBRE SE LIT AVEC SA BORNE (19 décembre 2026)

`ARCHITECTURE.md` §731, `docs/lot-petits-defauts.md`. Avant d'y toucher :

- **la sortie d'une case du devis n'envoie que cette case** (`persisterLigne`, `DevisCompletClient.tsx`), telle que tapée : `normaliser` ne lit plus le chiffre, le dépôt le lit et refuse en le disant (`nombreDeLigne`). Renvoyer la ligne entière refait partir un prix refusé avec la description, et écrit « abc » à 0 € ;
- **`refusDeLaLigneOuverte` et `ligneOuverteAEcrire` ne gardent que la ligne ouverte PAS ENCORE NÉE** (`!ecritureDeLaLigneOuverte.current`), sur le devis et la facture. Née, elle s'écrit comme les autres : sa description effacée part, son « abc » se refuse ;
- **un nombre qui n'est pas un montant passe sa borne à la lecture commune** (`maximum` de `lireLeNombreDeLigne`, `lireLeNombreTape`, `lireUnMontantAuCentime`) : `TAUX_TVA_MAXIMAL` (`reduction-devis.ts`, écrit une fois, la lecture IA d'un ticket comprise) pour un taux, `QUANTITE_MAXIMALE` pour une quantité. Un taux ne se lit jamais par `montantSaisi` : par `tauxSaisi` ;
- **ce qu'une quantité de partenaire peut valoir, c'est `quantiteAdmise`** (`feuille-main-oeuvre.ts`) : au centième, PUIS au-dessus de zéro et sous la borne. La case, le calcul de l'écran et le serveur (`ligneDuChoix`) la lisent ; un contrôle à côté, comparé avant d'arrondir, laisse passer 0,001 heure. Sa case (`SaQuantite`) passe par `useCaseQuiRefuse` ; dans la dictée, « Continuer » vit hors de la carte, et l'écran passe son `useJusquAuGesteSuivant` en `apresLeRefus` pour qu'il s'éteigne au geste qui quitte la case ;
- **`montantEcrivable(saisi, ou)` ne lit que du texte** : l'écran Prix passe `"sur une ligne"`, l'assistant `"dans une case"` (aucune croix sous ses yeux). Ses décimales se comptent telles que tapées (`decimalesTapees`, `chiffre-saisi.ts`) : compter celles du nombre relu laisse « 1.200 » s'écrire 1,20 € ;
- **le total d'un achat a sa garde en base** : un déclencheur (0240), pas un CHECK, pour que les anciens achats négatifs se complètent encore. Une écriture neuve de `achats_tva` qui reçoit l'erreur 23514 a laissé passer un négatif avant elle ;
- **les phrases de facturation du contrat vivent dans `facturesDuContrat`** (`contrats-entretien.ts`) ; l'accord de tout compte, celui du contrat compris (« 1 mensualité »), passe par `src/lib/accord.ts` (`motAccorde`, `nombreAccorde`, `uniteAccordee` pour « 3 sacs » contre « 3 u »).
- **une seule écriture de chaque chose** : une date en lettres par `src/lib/jour.ts` (« 1ᵉʳ août », sa décision du 20 décembre 2026 ; un rang par `rangEcrit` ; les mois longs et abrégés, `moisDuJour`), « 1er » sur le papier, que `pourLePapier` (`src/lib/texte-pdf.ts`) et `policeSansExposants` (`src/server/pdf/polices-embarquees.ts`) écrivent seuls, une heure par `heureDite` et le carré d'un jour par `jourEnCarre` (`jour.ts`, jamais `toLocaleDateString` ni `toLocaleTimeString`), la capitale en tête par `enCapitale` (`src/lib/capitale.ts`), un nombre dit en lettres par `src/lib/nombres-dictes.ts`, une durée dictée par `dureeDictee` (`disponibilites.ts`). `scripts/test-premier-du-mois.ts` et `scripts/test-pas-de-doublon.ts` refusent le retour d'une copie ;
- **un instant se lit au jour du patron** (`jourIso`), jamais par `toISOString().slice(0, 10)`, et son année ou son mois par `moisDuPatron`, jamais par `getUTCFullYear` ou `getUTCMonth` (l'échéance de conservation, en base aussi : 0241) ; l'écart entre deux jours par `joursEntre`, un jour qui existe par `estUnJourValide` (`jour.ts`) ; le compteur des numéros lit l'heure réelle, jamais la date de la pièce (il ne fait qu'avancer) ; une fenêtre de jours part de `midiDuPatron`. `scripts/test-jour-du-patron.ts` fige les coupes en UTC qui restent, dans `src` et dans `scripts` : des calculs sur des jours déjà écrits. Dans une suite, le jour du patron décalé se lit par `jourDuPatron(-n)`, jamais par `ajouterJours(maintenant, n)`.
- **une durée dite se lit par `dureeDictee`** (`disponibilites.ts`), et ses pièces s'écrivent une fois (`UNITE_DITE`, `LIEN_DE_FOURCHETTE`, `DE_TRAVAIL`) : une liste d'unités ou de liens écrite ailleurs lit « entre 10 et 15 jours » comme « 15 jours ». **« Quinze jours » se résout là où ses mots entrent** (`dureeDite` : la sortie du modèle, la lecture mot à mot, l'assistant, la case « Durée » du brouillon), jamais à la relecture : la molette écrit « 15 jours » pour quinze jours de travail. Une entrée neuve de ses mots passe par `dureeDite` ;
- **une suite navigateur qui change l'effectif passe par `poserEffectif`** (`scripts/_effectif-e2e.ts`) et appelle ce qu'elle rend sur tous ses chemins (`finally`, ou `main().catch`). Un `UPDATE entreprises SET nombre_…` écrit à la main laisse des salariés aux suites suivantes, qui passent ou rougissent pour une raison qui n'est pas la leur.
- **une suite qui change le jour d'un chantier qu'elle n'a pas créé, ou qu'elle a posé, passe par `daterLeChantier`** (`scripts/_dater-chantier-e2e.ts`) : ses créneaux posés passent devant `date_planifiee` (`creneauxPoses`), et une date écrite seule le laisse où il était. Avec `pose`, elle écrit aussi le départ et la durée : un chantier pris à une autre suite garde la sienne. Seul un chantier jamais posé se date d'une requête.

## HORS D'UNE LIGNE AUSSI, UN NOMBRE REFUSÉ SE DIT, ET RIEN NE S'EFFACE (17 décembre 2026)

`ARCHITECTURE.md` §730, `docs/lot-prix-negatif-autres-ecrans.md`. Avant d'y toucher :

- **une case où se tape un montant lit par `lireLeNombreTape(saisi, quoi, ou)`** (`montant-ecrivable.ts`) ; `ou` vaut `"sur une ligne"` (la phrase propose la croix) ou `"dans une case"`. Jamais une lecture à soi, ni `replace(/[^0-9]/g, "")`. Une case qui n'est pas un montant passe sa borne (`maximum`) : la quantité d'un partenaire (`quantiteTapee`), le taux d'un ticket (`tauxSaisi`) ;
- **un montant tapé passe par `lireUnMontantTape`** (`import-tarifs.ts`) : `null` pour une case vide ou à zéro, la phrase pour un refus. Le calcul (vide, lecture, centime) vit une fois, dans `lireUnMontantAuCentime` (`montant-ecrivable.ts`). Sans nom de case, elle dit « un montant » : le paiement et l'avoir la prennent telle quelle, jamais par une fonction à eux. `montantLu` en est la forme muette : un tableau importé, ou ce qui a dit son refus avant (la main d'œuvre de la facture). Une case qui la prend et se tait confond « -50 » et une case vide, et c'est ce qui effaçait la grille et la main d'œuvre de la facture ;
- **un règlement reçu s'écrit par `montantRecuAEcrire`** (`acomptes-facture.ts`) : ses cinq portes (`paiements-facture.ts` : `noterPaiementDans`, `poserSurLeBrouillon`, `majReglementRecu`, `noterSurLeChantier`, `corrigerAcompteDuChantier` ; `git grep -n 'montantRecuAEcrire(' -- src/server`) et ses deux refus (`refusDuReglementRecu`, `refusDuPaiement`). Les acomptes notés au fil du chantier passent par la même porte que la banque (`docs/lot-acomptes-notes.md`, `ARCHITECTURE.md` §735). La phrase d'une case vide n'y vit qu'une fois ;
- **la phrase d'un refus se dit quand la case est quittée**, le bouton suit la frappe : dite à chaque touche, « 12 500 » passe par « « 12 5 » n'est pas un montant. » ;
- **et ce qui est refusé ne reste pas affiché** : une case que rien en base ne tient (le ticket, le montant reçu en attente et celui de la facture, l'avoir, le jour par homme de la feuille, le prix d'achat d'un fournisseur, le total d'une facture hors de Cause) passe par `useCaseQuiRefuse` (`src/components/atlas/`), qui lui fait reprendre, quittée sur un refus, ce qu'elle portait quand le doigt s'y est posé. Son `poser` est le geste entier de l'écran (la TVA suit le total), son `garder` rend ce que la frappe a changé à côté (la TVA « écrite », la coche d'un repas), et sa phrase passe par la place UNIQUE de l'écran (`dire`) : une phrase par case cachait la seconde sous la première. Une case neuve de ce genre le prend, plutôt qu'un `onBlur` à elle. Elle étale `caseProps` sur son `<input>`, et **chaque bouton qui enregistre ce qu'elle porte prend `vientDeRefuser` dans son `disabled`** : sans lui, le doigt posé sur le bouton quitte la case, la reprise s'y fait, et le bouton enregistre la valeur reprise (une sonde du 18 décembre, `ARCHITECTURE.md` §730). Une case qui reprend sa valeur autrement (le contrat, l'écran Prix du chantier) prend `useJusquAuGesteSuivant`, le même état, sans le recopier. Un autre choix sur l'écran retire la phrase du montant : la dernière dite ne cache pas celle d'un autre refus (l'avoir, « Tout le reste » du paiement) ;
- **un refus n'efface jamais ce qui est en base** : `poserPrixGrille` et `majMainDoeuvreDeFacture` rendent le refus avec ce que la base garde, et l'écran s'y remet. Seule une case VIDÉE efface ;
- **le ticket d'un achat se juge par `refusDuTicket`** (`achat-tva.ts`), à l'écran et dans l'action : total, taux et TVA ;
- **un tarif refusé est `PrixDeTarifRefuseError`** (`tarifs.ts`) : l'écran le reçoit en valeur, l'assistant en conflit. Un geste neuf qui écrit un tarif le lit aussi ;
- **le contrat remet le dernier texte LISIBLE tapé** (`prixLisible`, `ContratClient.tsx`), pas le prix réécrit : son enregistrement automatique part du texte, et le réécrire relançait une écriture qui effaçait la phrase. « Envoyer » et « Aperçu » s'éteignent du refus au geste suivant (`useJusquAuGesteSuivant`) : touché avec « -50 », « Envoyer » partait chez le client à l'ancien prix.

## UN NOMBRE DE LIGNE REFUSÉ SE DIT, ET L'ÉCRAN SE REMET SUR LA BASE (17 décembre 2026)

`ARCHITECTURE.md` §729, `docs/lot-prix-negatif-devis.md`. Avant d'y toucher :

- **un nombre de ligne du devis se refuse par `NombreDeLigneRefuseError`** (`lignes-prix.ts`), jamais par `ActionRefuseeError` : celui-là est le refus de droit, qui ne dit pas pourquoi. Une action qui écrit un nombre tapé le rend en valeur (`majLigneAction`), sans quoi l'écran ne lit qu'un identifiant ;
- **la phrase du refus est `lireLeNombreTape`** (`montant-ecrivable.ts`), pour le devis et la facture ;
- **une case de ligne s'écrit par `ligneEnCases` / `prixEnCase`, et se remet après un refus par `casesRemisesSurLaBase`** (`src/lib/cases-de-ligne.ts`) : la case ENVOYÉE seule. Le devis remet aussi l'ancien prix barré et le fournisseur, que l'écran efface avant la réponse ;
- **une retouche dictée passe par la règle de la ligne** (`montantDicte` appelle `nombreDeLigneLu`) : ce qu'aucune ligne ne peut porter n'est pas proposé. Et `appliquerRetouchesAction` relit le refus de `majLigneAction` : un refus arrête les retouches ;
- **la ligne ouverte ne naît pas d'un chiffre refusé** : tant qu'elle n'est pas en base, `refusDeLaLigneOuverte` dit la phrase du dépôt avant de la créer, et la case reprend `CASES_DE_LA_LIGNE_OUVERTE` (`ligne-ouverte-devis.ts`, devis et facture). Un geste neuf qui écrit la ligne ouverte passe par là ;
- **le même prix négatif hors des lignes est corrigé le même soir** : la section du dessus.

## LE DEVIS ET LA FACTURE S'ÉCRIVENT À L'ENCRE (17 décembre 2026)

`ARCHITECTURE.md` §728, `docs/lot-devis-facture-a-l-encre.md`. Avant d'y toucher :

- **la règle vit dans `globals.css`, une fois** (`.atlas-a-l-encre`) : sur la pièce, `muted` et `inkSoft` valent l'encre de la charte. Un écran ou un texte neuf du devis ou de la facture écrit avec ses teintes habituelles ; il ne recopie pas `colors.ink` ;
- **la classe se pose au GABARIT de la route, jamais à la racine d'un écran** : `PieceALEncre` est le `layout.tsx` de `chantiers/[id]/devis-complet`, `chantiers/[id]/prix`, `chantiers/[id]/export`, `chantiers/[id]/facture`, `devis/[jeton]` et `factures/[jeton]`. Un écran neuf sous ces routes est à l'encre sans rien faire. Ce qui sort du gabarit l'emporte avec `PieceALEncre` : le portail du bandeau (`DescriptionMiseEnForme.tsx`), l'aperçu du PDF quand `estLePapierDeLaPiece` le dit ;
- **l'exemple d'une case vide reste pâle** (sa réponse du 18 décembre, `docs/lot-exemples-pales.md`) : il lit `--atlas-exemple` (ou `--atlas-exempleDoux`, le gris des recherches), posés par `variablesCharte`, que la pièce ne réécrit pas ; à l'écran, `colors.exemple`. Un exemple neuf qui lirait `colors.muted` ou `--atlas-muted` passerait à l'encre sur la pièce : la suite le refuse, en le comparant à lui-même hors de la pièce. Une case écrite en `inkSoft` ou `muted` sans règle d'exemple à elle prend celui de Tailwind, la moitié de sa couleur, donc la moitié de l'encre sur la pièce : le titre du devis et de la facture a la sienne (`globals.css`, `titre-devis`) ;
- **un gris s'écrit par sa teinte (`colors.muted`, `colors.inkSoft`), jamais par une opacité** : la règle ne reprend que les teintes (`Calendrier.tsx`) ;
- **ce qui reste à sa couleur** : l'or, le vert pin, un bouton éteint, la barre du bas, « Chargement… » et l'écran d'erreur rendus au-dessus des gabarits (`src/app/loading.tsx`, `src/app/chantiers/[id]/loading.tsx`, `src/app/chantiers/[id]/error.tsx`), les jours passés et de fin de semaine de `MoisCharge.tsx`. `test-devis-facture-a-l-encre-e2e` épargne l'accent, la barre du bas, les icônes, un bouton éteint et un texte plus clair que son fond (l'écriture d'un bouton plein) ; une teinte neuve se décide avec lui avant d'y entrer ;
- **un écran neuf de la pièce s'ajoute à la liste de la suite**, avec une adresse qui y mène vraiment : elle refuse un écran qui renvoie ailleurs.

## UNE LIGNE DE LA FACTURE SE GLISSE COMME UNE LIGNE DU DEVIS (17 décembre 2026)

`ARCHITECTURE.md` §727, `docs/lot-facture-comme-le-devis.md`. Avant d'y toucher :

- **une seule règle, par bloc** : `poserLaLigneSurLaFacture` (`src/lib/glisser-une-ligne.ts`) sert l'écran ET `glisserLigneSurLaFacture`. Une ligne du devis ne sort pas du bloc « Le devis » : ne pas la laisser glisser parmi les travaux en plus, le papier la rangerait ailleurs ;
- **le crochet s'attache une fois à son conteneur** (`useGlisserLesLignes`, effet sur `[conteneur]`) : un bloc qui peut disparaître se met dans un cadre qui, lui, reste (`blocDuDevis`) ;
- **la suite du toucher s'écoute sur l'élément touché, jamais sur le conteneur** (`auToucher`, 24 décembre 2026) : une ligne passée dans l'autre TVA est recréée, et ce que reçoit l'élément détaché ne remonte plus. Remis sur le conteneur, `touchmove`, `touchend` et `touchcancel` refont geler la ligne en l'air (`test-glisser-une-ligne-e2e`, `test-glisser-ligne-facture-e2e`) ; et l'ancrage du défilement reste coupé le temps du geste ;
- **l'état du geste vit dans le crochet** : il rend `{ glisse, ligneSaisie }`, l'écran ne lui dit que `actif` et `onPoser`. Ne pas remettre d'états ni de rappels dans un écran ; ce que la base écrit après un glissé se calcule par `ecrituresDuGlisse`, pour le devis comme pour la facture ;
- **le dessin du glissé vit dans `dessinDuGlisse`** : un écran neuf qui glisse l'appelle, il ne le recopie pas ;
- **le bloc « Le devis » de l'éditeur se range TVA par TVA**, comme le papier (`lignesParBloc`) : un ordre différent poserait la ligne ailleurs que là où il la voit.

## `npm run voir` ÉCHOUE PLUTÔT QUE DE PHOTOGRAPHIER LA PORTE (17 décembre 2026)

`docs/lot-outillage-voir-et-pages.md`. **Un code non nul de `npm run voir` veut dire : l'écran n'a pas été vu.** La commande attend que la connexion aboutisse (l'adresse quitte `/login`) ou que l'écran écrive son refus, franchit les documents à accepter sur le chemin, puis compare l'adresse atteinte à l'adresse demandée : différentes, elle échoue en nommant les deux. **Pas de liste de murs** : la première correction en tenait une, et elle oubliait `/verifier-email`. Avant, sur un serveur froid, elle rendait la porte avec un code 0. **Un script qui se connecte attend ce qu'il affirme, jamais une durée** : le même principe tient déjà `test-connexion-limite-e2e.ts`. Et `md-en-page.mjs` ne prend un tableau que sur sa ligne de séparation, lue par `debutDeTableau` (`scripts/_tableau-markdown.mjs`), la même que le contrôle du document de retour : une ligne en barres sans elle reste du texte, au lieu de bloquer la page. **Un contrôle qui dépose un verdict relève l'empreinte AVANT ses étapes** et n'en dépose aucun si l'arbre a bougé pendant (`test-batterie-solitaire.ts`) : le niveau 2 tamponnait l'arbre d'après jusqu'au 17 décembre.

## UNE FACTURE EN BROUILLON SE CORRIGE LIGNE PAR LIGNE, DEVIS COMPRIS (17 décembre 2026)

`ARCHITECTURE.md` §726, `docs/lot-corriger-la-facture.md`. Avant d'y toucher :

- **la seule garde des lignes est le brouillon** : `factureEncoreEnBrouillon` en tête de chaque geste, et `trg_lignes_facture_immuable` (migration 0018) pour une facture émise. Ne pas remettre de garde par ligne dans un `WHERE` : sa demande du 17 décembre l'a retirée ;
- **la provenance range, elle n'interdit plus** : `ligneDuDevis` (`src/lib/bloc-de-la-ligne.ts`) décide du bloc à l'écran ; le papier sépare par `supplement`. Une ligne du devis dont le prix change reste une ligne du devis, et un forfait mêlant les deux blocs est refusé ;
- **toute écriture qui change le total rend « dont main d'œuvre »** (`mainDoeuvreTenueSousLeTotal`), et l'écran l'affiche (`tenirLaMainDoeuvre`). Un geste neuf qui change le total fait de même ;
- **une rangée de l'écran se dessine par `rangee()`**, pour les deux blocs, et la croix par `CroixDeLaLigne` (partagée avec le devis) ;
- **un chiffre refusé sur une ligne revient de la base** : le refus de `majLigneDeFacture` porte `enBase`, et `persisterLigne` remet la case envoyée sur ces chiffres. Un geste neuf qui écrit un chiffre de ligne rend de même ce que la base garde ; sans cela, le total de l'écran compte ce qu'elle a refusé. Le prix et la quantité se lisent par `lireLeNombreTape`, la règle du devis qui dit pourquoi elle refuse, avec sa phrase : un appelant neuf la reprend, il ne la réécrit pas ;
- **le tiroir « Annuler » garde masqué ce qu'il écrit**, jusqu'à la réponse de chaque écriture (`useRetraits`, `enEcriture`), puis jusqu'à ce que la page redemandée soit peinte (`ecrits`, `ARCHITECTURE.md` §781) : un écran qui garde sa liste en état la retire lui-même dans `valider`, avant de rendre la main, sans quoi la ligne reparaît ;
- **le bouton s'appelle « Modifier la facture »** et l'écran « Facture » (sa réponse du 17 décembre). Pour faire quitter une case, une planche clique le titre de l'écran (`h1`), jamais son mot ;
- **les règlements reçus se comparent au total à l'envoi**, par une seule règle (`refusDesReglementsAuDelaDuTotal`, `src/lib/acomptes-facture.ts`) que l'envoi (`emettreDansLaBase`) et la facture électronique appellent. Un refus neuf de l'envoi se rend par sa classe d'erreur, ajoutée aux deux `catch` de `src/app/chantiers/[id]/facture/actions.ts` : sans elle, l'écran dit « La facture n'a pas pu être envoyée. » (vu rouge au navigateur).
## UN TEXTE LU NE S'ÉCRIT DANS SES RÉGLAGES QUE PAR LA RÈGLE DE SA CASE (17 décembre 2026)

`ARCHITECTURE.md` §736, `docs/lot-photo-d-un-devis.md`. Avant d'y toucher :

- **Les moyens de paiement sont trois valeurs, en base comme à l'écran.** `normaliserConditions` n'écrit pas un texte que `moyenAccepteLu` ne range pas : un geste qui écrit autre chose ne fait RIEN, sans erreur. Une porte nouvelle qui écrit les moyens le dit à l'écran, comme l'assistant (`regler_documents`).
- **Une valeur libre d'avant reste en base** et s'affiche en pastille de plus (`ConditionsClient.tsx`) ; la toucher la range dans l'un des trois choix.
- **Ce que la photo retire de ses phrases vit dans `lire-allure-devis.ts`** (le bas de page ne s'écrit plus depuis une photo, 27 décembre 2026) ; les listes viennent d'ailleurs (`VOIES`, `FORMES_DE_SOCIETE`, `TELEPHONE`, `EMAIL`, `citeLaFranchise`). Ne pas y recopier une liste.
- **« Clair » n'a qu'une mesure, le contraste des chartes** (`fondClair`) : l'encre des documents, le sens où l'accent se corrige et le papier que la photo ne reprend pas en dépendent. Ne pas réécrire une luminosité pesée à part : c'est elle qui posait l'encre claire sur un vert vif.
- **La photo ne reprend pas un fond clair** (le papier), et **l'accent se mesure à l'écriture** (`reprendreAllureLue`), contre le fond qui s'imprimera. La lecture rend donc ses réserves en LISTE (`reserves`) ; la phrase de l'écran se compose à l'écriture. Une réserve neuve s'ajoute à la liste, jamais à une phrase.
- **Le seuil de l'accent se calcule sur les teintes de l'écran** (`CONTRASTE_ACCENT_MINIMAL`). Une teinte proposée plus pâle que le doré le ferait baisser : c'est voulu, l'écran ne peut pas offrir moins lisible que ce que la photo accepte.
- **Le geste se rejoue** : `npx tsx scripts/eprouver-photo-du-devis.mts` (serveur de développement, faux modèle ; la version bâtie refuse un modèle détourné).

## LE DEVIS ET LA FACTURE ONT CHACUN LEUR ALLURE (22 décembre 2026)

`ARCHITECTURE.md` §756, `docs/lot-la-meme-chose-pour-la-facture.md`. Avant d'y toucher :

- **Un réglage n'écrit que le brouillon** (`allures_documents`) ; `entreprises.doc_*` et `logos_documents` ne bougent qu'à « Valider » (`validerLesAllures`). Une suite qui lit `doc_accent` ou `doc_places` après un geste doit valider d'abord (`scripts/_allures.ts`, `scripts/_allures-e2e.ts`).
- **Un fichier d'image peut servir aux deux.** On n'efface que ce que `reglerUnDocument` ou `validerLesAllures` rend dans `aEffacer`, jamais l'image qu'on vient de quitter.
- **`allureDesDocuments` demande le document** : l'avoir suit la facture, le contrat d'entretien suit le devis.

## `pdf-lib` EST `@cantoo/pdf-lib`, SOUS LE MÊME NOM (17 décembre 2026)

`ARCHITECTURE.md` §725, `docs/lot-lecture-jpeg.md`. Avant d'y toucher :

- **`import … from "pdf-lib"` charge la reprise** (`"pdf-lib": "npm:@cantoo/pdf-lib@2.11.1"`, épinglée). La documentation de pdf-lib 1.17.1 ne vaut plus mot pour mot : lire ses sources dans `node_modules/pdf-lib/`.
- **Le fontkit est `@cantoo/fontkit`.** `@pdf-lib/fontkit` fait tomber toute police en sous-ensemble avec la reprise ; ne pas le remettre, même si un exemple trouvé ailleurs le montre.
- **Un caractère hors WinAnsi, sur une police standard, devient « ? » sans un mot**, à l'écriture comme à la mesure : tout texte posé passe d'abord par `texteDuPapier` / `surLePapier`. Deux mesures y échappent encore dans `document-commun.ts`, `ecrireCentre` et la phrase de la signature (`TODO.md`) : un texte neuf se mesure assaini.
- **Un PDF abîmé s'ouvre avec ce qui reste.** Une porte qui doit refuser un fichier incomplet le dit elle-même : `refusDuPdfDepose` exige `%%EOF` dans le dernier kilo-octet.
- **Une porte qui donne des octets à la bibliothèque a son cas au milieu d'un bloc** (`auMilieuDUnBloc` de `test-image-du-pdf`, un seul helper).
- **Un PDF blanc pour une suite se fabrique par `pdfBlanc`** (`scripts/_pdf-blanc.ts`). Trois suites en tenaient chacune sa copie ; la revue des oublis l'a relevé.

## UNE IMAGE ENTRE DANS UN PDF PAR `embarquerImage`, ET RIEN D'AUTRE (17 décembre 2026)

`ARCHITECTURE.md` §721 et §722, `docs/lot-page-du-logo.md`. **Une image posée dans un PDF passe par `embarquerImage`** (`src/server/pdf/image-du-pdf.ts`), jamais par `embedJpg` ou `embedPng` appelés à la main : une seule porte, qui choisit le lecteur du format. pdf-lib 1.17.1 lisait un JPEG depuis le début de son bloc de mémoire ; sa reprise le lit à sa place (§725). `scripts/test-image-du-pdf.ts` refuse toute autre porte, et pose chacune au milieu d'un bloc. **Ce qui se mesure dans le navigateur ne se compose pas au rendu du serveur** : `useSurLeClient` (`src/lib/use-sur-le-client.ts`) dit quand le navigateur a la main, et `useTextesALEcran` attend ce moment pour composer le texte de la page. **Les refus d'une image du logo se journalisent** (`imageRecue`, « Image du logo refusée » et sa cause) : c'est ce qui a donné la cause du rouge du logo.

## UN ÉTAT SEMÉ PAR LE SERVEUR LE SUIT : `useSuitLeServeur` (17 décembre 2026)

`ARCHITECTURE.md` §720, `docs/lot-devis-ouvert-suit-la-base.md`. L'écran du devis sème ses lignes, son client, l'adresse du chantier et l'émetteur par `useSuitLeServeur` (`src/components/atlas/useSuitLeServeur.ts`) ; la règle vit dans `recalerSurLaBase` (`src/lib/recaler-sur-la-base.ts`). **Un état neuf qui copie une valeur du serveur passe par ce crochet**, jamais par `useState(props.x)` seul ni par un `useEffect` qui recopie : le premier laisse la case touchée réécrire l'ancienne valeur, le second efface ce que le doigt écrit. Le test qui le tient : `scripts/test-devis-ouvert-suit-la-base-e2e.ts`.

## SES QUATRE POINTS DU 16 DÉCEMBRE 2026 : LES ÉCRITURES DÉCLARÉES, LE PARTENAIRE APRÈS LA DICTÉE, LA LIGNE PAR CHAQUE PORTE, LE TÉLÉCHARGEMENT

`ARCHITECTURE.md` §717 à §719, `docs/lot-quatre-points.md`. Avant d'y toucher :

- **toute action serveur qui écrit appelle `declarerLEcriture()`** (`src/server/declarer-l-ecriture.ts`), après l'écriture, dans TOUS les fichiers d'action de `src/`. C'est `refresh()` de Next.js : la réponse porte l'écran rendu à nouveau, et l'historique gardé pour le retour est vidé. `scripts/test-ecritures-declarees.ts` refuse une action neuve qui l'oublie, sauf raison écrite dans `SANS_DECLARATION` ; il refuse aussi tout autre appel à `next/cache` (`revalidatePath`, `revalidateTag`) : une seconde façon de déclarer serait celle qu'on oublie ;
- **une action qui pose ou retire le cookie de session ne déclare pas** : Next.js relit déjà l'écran, et la déclaration le restreindrait (la raison `COOKIE` du contrôle) ;
- **pas de `router.refresh()` ni de `location.reload()` après une action qui déclare** : ils redemandaient l'écran une seconde fois. Ceux qui restent ont une raison écrite à côté : après un `fetch` vers une route (une route ne déclare pas), une attente qui relit, un écran de secours ;
- **hors d'un serveur Next, la déclaration ne fait rien** (`NEXT_RUNTIME` absent) : les suites base appellent les actions comme des fonctions ;
- **un écran qui garde ses valeurs dans un `useState` ne les relit PAS après la déclaration** : la déclaration sert le RETOUR (l'écran remonte, et relit). Une écriture faite pendant que l'écran est ouvert (l'assistant) doit lui être rendue : l'écran du devis le fait pour ses lignes, son client, l'adresse du chantier et l'émetteur par **un seul crochet, `useSuitLeServeur`** (`src/components/atlas/useSuitLeServeur.ts`, §720), qui applique une seule règle, `recalerSurLaBase` (`src/lib/recaler-sur-la-base.ts`) : ce qui a changé au serveur entre, ce que le doigt a écrit reste. **Un état neuf semé par le serveur passe par ce crochet, jamais par un `useState(props.x)` ni par un `useEffect` qui recopie** : semé une fois, il laisse la case touchée réécrire l'ancienne valeur par-dessus une écriture faite ailleurs (vu le 17 décembre, `test-devis-ouvert-suit-la-base-e2e`) ;
- **une ligne ajoutée par l'écran du devis passe par `avecLaLigne`** : le rendu neuf du serveur peut l'avoir apportée avant la réponse du geste ; un `[...cur, ligne]` la doublerait ;
- **la main d'œuvre d'un partenaire se règle par les mêmes pièces dans la feuille et après la dictée** (`PartenairesDeLaMainOeuvre.tsx`, `partenaireALEcran`, `relirePartenaire`, §719). Une troisième porte prend ces pièces, jamais une copie ;
- **le téléchargement qui avait rougi une fois sur sept** : voir `docs/lot-quatre-points.md`, point 4.

## AUCUN OUBLI : LE DOCUMENT DE RETOUR ET LA REVUE (17 décembre 2026)

`CLAUDE.md` (la première règle, point 5, et §2 bis), `ARCHITECTURE.md` §723, `docs/lot-aucun-oubli.md`. Avant de livrer un lot de code :

- **à la fin du lot, `/revue-des-oublis`** (le dossier du lot en argument s'il n'est pas le dossier courant). Le second agent ne lit du document que La demande, Les inventaires et « Ce que chaque modification peut casser ailleurs » : écrire ces trois sections AVANT de la lancer. Chaque trouvaille se relit DANS LE CODE (sa règle du 17 décembre, *« il vérifie en lisant le code et pas en inventant ou en déduisant »*), puis se corrige ou s'écarte avec sa raison et ce qui a été lu (`fichier:ligne` ou la commande) : le contrôle refuse une décision sans rien de lu, « ce qui y a été joué » sans la suite qui a tourné (ou « pas vérifié »), et une revue sans sa ligne « ce qu'elle n'a pas pu vérifier », que la session lit ou joue elle-même ;
- **le document `docs/lot-<nom>.md` porte cinq sections**, dont `garde-fusion-main.mjs` contrôle la forme à la poussée sur `main` (`scripts/_document-de-retour.mjs`) : son refus montre le gabarit. Une barre dans une commande s'écrit `\|` ;
- **un lot de documents seuls n'en a pas besoin** (niveau 1), et le contrôle ne lit jamais les anciens documents ;
- **de vrais tests, contre une base montée, sans lui demander** (sa règle du 17 décembre, `CLAUDE.md`, la première règle, point 3) : `source scripts/monter-base-locale.sh` si `pg_isready` ne répond pas, puis les suites base du lot et les suites navigateur des écrans touchés. La batterie entière, elle, attend toujours son « oui » ;
- **un garde qui plante ferme la porte** : sans `node_modules`, la poussée est refusée avec « npm ci ». Avant, elle passait sans aucun contrôle ;
- **la mesure** : `grep -H "trouvé par le patron après livraison" docs/lot-*.md`. Une session qui corrige un oubli qu'il a signalé sur un lot livré incrémente la ligne dans le document de CE lot. Si elle ne tombe pas à zéro en trois lots, on le lui dit.

## PAS DE DOUBLON, PAS DE RUSTINE (16 décembre 2026)

`CLAUDE.md`, la première règle, `ARCHITECTURE.md` §715, `docs/doublons-et-rustines.md`. Avant d'y toucher :

- **une règle s'écrit une fois** : avant d'en écrire une, chercher si elle existe (le nom ET le calcul). `scripts/test-pas-de-doublon.ts` refuse un nom de fonction exportée par deux fichiers de `src/`, et une fonction LOCALE qui porte le nom d'une fonction exportée ailleurs ;
- **la dette est dans `scripts/_doublons.mjs`** (`DETTE`, `DETTE_LOCALE`), lue par le test ET par le garde d'écriture. Fondre un doublon oblige à baisser son compte dans le même lot : le test rougit sinon, et c'est voulu (le compte qu'il regarde doit dire vrai) ;
- **le garde d'écriture avertit et ne bloque pas** (`garde-doublons.mjs`, `PostToolUse`) : un déplacement crée un doublon le temps du geste. Il se tait sur ce qui est déjà dans la dette ;
- **une ligne de devis se compte par `montantDeLaLigne` de `src/lib/montant-de-ligne.ts`, partout** : l'écran du devis complet, la dictée et la reprise avaient leur copie, toutes trois supprimées le 16 décembre. L'écran passe des chaînes décimales (`sommeDesMontants` pour un sous-total), jamais des nombres à virgule ;
- **un montant écrit se lit par `montantLu` de `src/lib/import-tarifs.ts`**, pièces importées comprises (leur copie est supprimée). Le point des milliers n'y vaut que suivi de la virgule des centimes : seul, « 0.125 » reste le prix d'une pièce ;
- **une adresse se coupe par `adresseEnParties` de `src/lib/adresses.ts`** (venue de `facture-x.ts`) : la ville d'une lettre, d'une attestation, d'une facture Factur-X ou d'un jour travaillé en sort. N'en écrire aucune autre ;
- **l'acompte d'un devis en euros vient d'`echeancierDevis`**, même sans échéancier posé ; `lignesConditionsDevis` prend le total en chaîne décimale, jamais en nombre ;
- **la phrase de l'acompte du réglage est celle de l'échéancier** (`phrasesDuReglage`) : « à la signature », sa décision du 16 décembre. Ne pas réécrire une phrase d'acompte à la main dans `conditions-documents.ts` ; le solde se lit sur le taux (`soldeAReception`), jamais sur le reste ;
- **ce qui n'a pas été réécrit, et ne le sera pas** : les montants déjà enregistrés par les anciennes copies (dictée, reprise des prix). Sa décision du 16 décembre : l'appli est en phase de test, ses utilisateurs sont fictifs, on corrige la cause et l'on ne migre pas les données ;
- **un nombre tapé se lit par `chiffreCanonique` de `src/lib/chiffre-saisi.ts`** (vague 2, 17 décembre, `ARCHITECTURE.md` §724) : espaces et point des milliers, euro, HT, TTC lus ; « 1e3 », « 0x10 », « 12/03 », « 12 50 » refusés. `montantLu` (un prix : positif, plafonné, deux décimales ; aussi la case d'une grille de prix, le prix dicté et le prix du jour de la main d'œuvre), `montantSaisi` (un ticket) et `nombreDeLigneLu` (une ligne de devis, dont le dépôt écrit ce qu'il a lu) s'écrivent dessus. Un montant tiré d'un autre (un TTC, un prix au mètre) se compte en décimal par la règle qui fait le papier (`totauxAvecReduction`), jamais d'un trait en nombre à virgule. Un lecteur neuf l'appelle, il ne retire pas les caractères lui-même. Le « % » n'en est pas une unité : un taux ne doit pas devenir un montant ;
- **un paiement reçu s'écrit tel que son refus l'a lu** : `refusDuPaiement`, `refusDuReglementRecu` et `paiements-facture.ts` lisent par `montantRecuAEcrire` (sur `lireUnMontantTape` depuis le 18 décembre : « -50 » s'y dit négatif), et l'écriture garde sa chaîne. Plus de `Number(montant).toFixed(2)` sur un montant (« 1,005 » s'écrivait 1,00) ;
- **le chiffrage proposé compte sa TVA par `totauxAvecReduction`**, la règle du devis, et arrondit chaque part avant la suivante (`moteur.ts`) ;
- **la suite** : le cas 5 de `docs/doublons-et-rustines.md` (les lecteurs d'un montant qui restent, six d'un taux, quatorze d'une quantité, les trois `nombre` de l'IA), puis les cas 6 à 10. Une vague, un domaine, trois à cinq corrections, chacune avec son test rouge et la vérification de ceux qui s'en servent. Document de la vague 2 : `docs/lot-vague-2-argent.md`.

## LES DEVIS REÇUS D'UN FOURNISSEUR (16 décembre 2026)

`ARCHITECTURE.md` §714, `docs/lot-fournisseurs-devis-recus.md`. Avant d'y toucher :

- **un document reçu s'ouvre par `visionneuseDuDocumentRecu`** (`src/lib/visionneuse-pdf.ts`), jamais en aperçu sous la liste ni dans un nouvel onglet : c'est ce qui donne le zoom et le retour à la fiche. La photo y est peinte par `photoDuDocument` (`VisionneusePdf.tsx`), qui lit le type de la réponse ;
- **la découpe ne touche jamais le fichier gardé** : `bandesDeLaCapture` ne sert qu'à l'affichage. Ses seuils (uniforme, plus sombre que le papier, 2 % minimum, un quart maximum) sont tenus par `test-bandes-d-une-capture.ts` ;
- **un prix passe par `montantLu`, et par rien d'autre** : lu par l'IA, lu sur un tableur, revalidé au serveur (`prendreLesLignes`), tapé sur la fiche (`ajouterPrixAction`), total d'une facture lue. `lirePrixHt`, la seconde règle qui prenait 0,00 €, est supprimée : n'en recréer aucune ;
- **un devis ou une facture REMPLACE le prix qu'il change** (`prendreLesLignes`, `rapprocherDuPrix`), l'ancien barré à l'écran avant son appui : sur la fiche, et dans le dépôt depuis la liste chez un fournisseur qu'il a déjà (`prixDe`). Sa réponse du 16 décembre ;
- **un montant ne se change jamais sur place** : le nouveau s'écrit par `quiRemplace` (un devis, une facture, une étiquette par `remplacerPrixAchat`, un prix touché par `changerPrixAchat`, une hausse par `augmenterLesPrix`), qui pose `remplace_id`. Retirer un devis retire ses prix et rend ceux qu'ils remplaçaient (`retirerDevisRecu`, un retrait à la fois par société) ; un montant changé sur place garderait le `devis_recu_id` de son devis et partirait avec lui (27 décembre 2026). **Seule la TVA s'écrit sur place** (`changerPrixAchat`, même montant, autre taux) : le montant reste celui du devis, et le prix part avec lui, sa TVA comprise (`ARCHITECTURE.md` §791, 28 décembre 2026). Un prix gardé TTC (une étiquette, migration 0281) a pour montant ce TTC : à une autre TVA, son hors taxes s'écrit sur place avec elle, sans rien barrer (§792, 29 décembre 2026) ;
- **un geste qui écrit des prix attend d'abord les retraits du tiroir** (`await retraits.fermer()`) : l'écran rapproche sans les prix masqués, le serveur avec la base (27 décembre 2026) ;
- **`refusDuPdfDepose` n'a plus de plafond d'office** : un dépôt neuf dit le sien (`null` pour un document qui ne se mesure pas en pages). Le plafond de l'attestation, valeur d'office, faisait refuser un devis de cinq pages ;
- **la fiche ouverte s'écrit dans l'adresse par `retoucherLAdresse`**, jamais par `replaceState(null)` : la marque de provenance doit survivre, sinon la flèche ne recule plus ;
- **le journal ne garde qu'une trace par écran consécutif** (`journalApresVisite`) : deux traces de la même fiche faisaient revenir à la plus ancienne. Ce défaut ne se voyait QUE sur la version bâtie : une suite de retour se joue dans le lanceur (`npm run test:e2e -- --seulement …`), pas seulement contre `next dev` ;
- **`test-fournisseurs-devis-e2e.ts` porte ses propres fichiers** (CSV, un `.xlsx` par `ecrireArchiveZip`, une capture par `sharp`, un PDF par `pdf-lib`) et nettoie ses sociétés à la fin. **Ses étapes du soir (4 bis, 5, 9 et la fin du 10 dans le fichier : le devis qui remplace, la facture, le prix tapé à zéro, le dépôt depuis la liste chez un fournisseur qu'il a) n'ont jamais été jouées** : il a dit *« ne lance pas de batterie »*. La première chose à faire sur son « oui » : `npm run test:e2e -- --seulement "fournisseurs-devis"`.

## LE DEVIS REVIENT DE L'APERÇU TEL QU'IL L'A LAISSÉ (16 décembre 2026) : SUR SA BRANCHE, BATTERIE À JOUER

`ARCHITECTURE.md` §712, `docs/lot-devis-retour-apres-apercu.md`. Avant d'y toucher :

- **une écriture du devis, de son aperçu, de son envoi ou de la facture déclare son changement** : `leChantierAChange()` alors, `declarerLEcriture()` depuis le §717, qui l'a étendue à toute l'appli ;
- **pas de `router.refresh()` après une action qui déclare** : sa réponse porte déjà l'écran rendu à nouveau ; treize ont été retirés pour cette raison (§713) ;
- **hors d'un serveur Next, elle lève APRÈS l'écriture** (« static generation store missing ») : une suite base qui appelle une de ces actions lit le résultat dans la base, comme `test-gestes-sensibles-db.ts` (`accepte`) ;
- **la conclusion du 9 décembre (« la piste du cache au retour de l'aperçu est écartée ») était fausse** : `test-devis-apercu-retour-e2e` passe sans correctif parce que son retrait part après le départ vers l'aperçu ;
- **la facture et l'envoi du devis ont été corrigés le même jour** (§713) ; restent les 151 fichiers d'actions qui ne déclarent rien, et l'assistant : `TODO.md`.

## LE DEVIS, TVA CHANGÉE PLUSIEURS FOIS, ET LA MAIN D'ŒUVRE DES PARTENAIRES (16 décembre 2026) : SUR SA BRANCHE, BATTERIE À JOUER

`ARCHITECTURE.md` §711, `docs/lot-devis-tva-et-main-d-oeuvre.md`. Avant d'y toucher :

- **le taux qu'une ligne garde en base se décide dans `tauxEnBase`** (`src/lib/reduction-devis.ts`) : le taux du document s'écrit `null`, et la ligne suit alors le devis. Un geste neuf qui pose un taux (changer, déplacer, glisser) passe par elle, jamais par un `=== tauxDuDevis` recopié : la quatrième copie l'avait oublié ;
- **la marge d'un partenaire vient de la case de la feuille** (`margeTapee` dans le choix), relue par `lireMarge` au serveur (`ligneDuChoix`) sur le prix lu en base (`avecLaMarge`). Absente (une page d'avant), le serveur prend la marge enregistrée. Vide, la ligne reste à chiffrer : jamais au prix d'achat ;
- **ses gars ne comptent qu'au temps** (`seCompteEnHommes` : journée, jour, heure, h). La ligne porte le temps total dans l'unité du partenaire ; aucune colonne neuve ;
- **la ligne perdue du 16 décembre n'est pas reproduite** : si elle revient, lui demander la suite exacte de ses gestes, et si un rechargement la fait revenir (le défilement vers la TVA neuve la cache au-dessus) ;
- **le calcul de la feuille reste à l'écran au-dessus du bouton** (sa demande du 16 décembre au soir : *« ça doit s'afficher »*) : le cadré doré colle au-dessus du pied (`FeuilleMainDoeuvre.tsx`), à une hauteur MESURÉE sur le pied, jamais recopiée. `test-devis-tva-et-main-d-oeuvre-e2e` vérifie qu'il est à son écran sans rien dessus (`aSonEcran`), pas seulement dans la page ;

## LA PHOTO REPREND LE LOGO, ET NE LIT PLUS L'IDENTITÉ D'UN AUTRE (16 décembre 2026) : BATTERIE VERTE AVEC LES SESSIONS 2 ET 8, SUR `main` (21 décembre)

`ARCHITECTURE.md` §746, aucune migration, document de retour `docs/lot-photo-reprend-le-logo.md`. Avant d'y toucher :

- **le cadre du logo se lit sur la page que le téléphone a envoyée** (`preparerLeDocument`) : changer ce qui part au serveur sans changer ce qui se découpe décale le cadre, en silence ;
- **la découpe est la règle de `appli/scripts/photo-reprend-le-logo/decouper.py`, à un écart près** (l'allongement en pixels) : une retouche se mesure d'abord sur le banc, puis se recopie ; le harnais de comparaison n'est pas commité, il se refait en lisant les pages en `.rgba` ;
- **une famille de police ne se propose que si ses fichiers ont tous les signes d'un devis** : `manque` dans `FAMILLES_MISE_EN_FORME`, relu dans les fichiers par `test-polices-documents.ts` ;
- **une phrase ou un moyen de paiement lus sur une photo passent par les règles de `main`** (`COORDONNEES`, `SANS_CONTENU` et `DEJA_IMPRIME` dans `lire-allure-devis.ts`, `moyenAccepteLu` dans `modalites-paiement.ts`) : la consigne seule ne suffit pas, les modèles la débordent. Les règles propres à ce lot sont parties à la fusion du 21 décembre (§746) ;
- **une image se lit entre quatre coins par `lireEntreLesCoins`, ses taches s'étiquettent par `etiqueter`** (`redresser-ticket.ts`), la toile du téléphone se prend par `toile` (`nettoyer-photo.ts`), un fichier se fait par `toileEnFichier` (`logo-pret.ts`) : le ticket et la page photographiée partagent ces pièces depuis le 20 décembre ; une retouche se rejoue sur les deux (`test-redresser-ticket.ts`, `test-logo-de-la-photo.ts`) ;
- **une phrase qui ne redit que le numéro de page, la signature ou le cachet tombe sans bruit ; mêlée à d'autres mots, elle tombe et se dit** (`DEJA_IMPRIME`, une seule liste pour les deux usages) : une règle qui efface une phrase sans le dire perd ce qu'elle disait d'autre ;
- **une image contenue se centre dans une boîte souple, jamais dans une grille `place-items-center`** : la hauteur à 100 % de l'image ne s'y résout pas, et un logo plus haut que sa case y est rogné ; `imagesRognees` (`scripts/_images-entieres.ts`) le mesure dans les suites qui ouvrent ces cases ;
- **éprouvé à la fusion** : « Prendre ce logo » en base (`test-logo-de-la-photo-db.ts`) et au doigt (`eprouver-photo-du-devis.mts`, hors batterie), l'écran regardé ; la batterie et la livraison : `docs/lot-fusion-sessions-2-3-8.md`.

## LA CLÉ D'UN FICHIER RANGÉ, ET LE DÉFI DE FACE ID (16 décembre 2026)

`ARCHITECTURE.md` §709 et §710. Avant d'y toucher :

- **une clé de stockage se fabrique par `cleDeStockage`** (`src/lib/cle-de-stockage.ts`), pour les deux stockages. Le S3 avait sa propre forme, et la production refusait chaque ticket lu. La batterie range sur le disque : l'adaptateur S3 n'est éprouvé que par `test-cle-de-stockage.ts` ;
- **une clé revenue du navigateur se vérifie par `cleDuDossier(cle, dossier)`**, sur le dossier même où l'écran range, écrit une fois (`dossierDesTickets`, `dossierDesPapiers`, `DOSSIER_HORS_ATLAS`). Jamais un `startsWith` recopié ;
- **le cookie du défi WebAuthn se scelle** (`src/lib/defi-scelle.ts`, `AUTH_SECRET`). Changer `AUTH_SECRET` fait refaire un geste de Face ID en cours, rien de plus.

## LES REFUS DES FOURNISSEURS D'IA (16 décembre 2026)

`ARCHITECTURE.md` §708. Avant d'y toucher :

- **un appel à un fournisseur d'IA passe par `appelerLeFournisseur`** (`src/server/ai/providers/appel-fournisseur.ts`) : le délai, le refus, la lecture de la réponse et la panne y sont nommés une fois. Ils étaient recopiés cinq fois, et deux copies avaient vieilli. Un fournisseur neuf ajoute son nom à `Fournisseur` et sa variable à `VARIABLE_DE_CLE` ;
- **le nom de l'issue décide de ce qui se paie** : `fournisseur_indisponible` veut dire « rien n'est parti », `timeout` et `reponse_invalide` « a pu être facturé ». Ne jamais ranger une réponse reçue sous `fournisseur_indisponible` ;
- **le code HTTP ne dit pas le compte vide** : Anthropic le dit par un 400 dont seul le message parle, OpenAI par un 429 `insufficient_quota`. Le corps est lu, jamais journalisé ;
- **ce que le fournisseur n'a pas traité ne se compte pas** (`rienNEstFacture`, `errors.ts`, à côté des types dont il fixe le sens) ; un type d'erreur neuf s'y range ou non en se demandant si la réponse a pu être facturée, et dans le doute il n'y entre pas ;
- **une phrase qui dit quoi faire se rend telle quelle** (`seDitTelQuel`, `errors.ts`) : le plafond du mois, le compte à recharger.

**La production n'est pas le banc** : ni `ATLAS_IA_SANS_PLAFOND`, ni `ATLAS_EDITEUR_EMAIL`, ni appel des tâches planifiées, ni Stripe. Son compte y est en essai. `TODO.md`, en tête.

## LE FOND, SUR QUELLES PAGES (16 décembre 2026)

`ARCHITECTURE.md` §707, aucune migration. Avant d'y toucher :

- **une page sait son genre** (`ctx.genre` dans `composerDocument`) ; une annexe neuve déclare le sien (`AnnexeDocument.genre`), et un genre neuf s'ajoute à `GENRES_DE_PAGE`, que `lireFond` relit en liste fermée : la place d'un compte qui n'a pas le genre neuf doit alors dire ce qu'il vaut, sinon `lireFond` refuse le fond entier ;
- **le genre se pose AVANT `pageSuivante`** : les pages de suite d'une annexe longue en héritent (`test-fond-sur-quelles-pages-pdf.ts` rougit sinon) ;
- **« Placer » montre toujours le fond**, quels que soient les interrupteurs : son papier se compose sans places, l'écran le peint.

## LA PRODUCTION ET SES NOTIFICATIONS (16 décembre 2026)

- **Un fichier importé par `next.config.ts` doit être recopié dans l'image** (étape « execution » du `Dockerfile`) : `next start` le transpile en démarrant. L'oubli ne se voit pas à la construction, seulement au démarrage, et le déploiement revient alors en silence à l'image d'avant. `scripts/test-image-complete.ts` le refuse (`ARCHITECTURE.md` §706).
- **Devant « il me manque des versions » sur `app.cause.fr`** : lire d'abord le dernier passage de `deployer-scaleway.yml` (`gh api repos/florianmarrins0978-svg/Atlas-app/actions/workflows/deployer-scaleway.yml/runs?per_page=3`), puis le journal de son étape « Basculer ».
- **« Pas encore en service sur Cause. » sous Notifications** veut dire : le serveur n'a pas `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY`. Sur son espace elles se créent seules ; en production, ce sont des secrets du conteneur `cause`, posés par lui le 16 décembre 2026 (essai reçu sur son iPhone). **Ne jamais les changer** (`docs/scaleway-a-transmettre.md`, partie 7).
- **Un déploiement qui échoue à « Vérifier l'adresse publique » juste après qu'il a touché la console** : il a enregistré les paramètres du conteneur pendant la bascule, et le formulaire a remis l'image qu'il avait lue. Rien de cassé ; la poussée suivante sur `main` redéploie.

## UN PAIEMENT NOTÉ ENTRE PARTOUT (16 décembre 2026)

`ARCHITECTURE.md` §705, migration 0236. Avant d'y toucher :

- **un encaissement s'écrit depuis le règlement noté, jamais depuis la ligne de la banque** (`ecrituresDuDossier`, boucle des `reglements`). Une ligne de client écrit 512 contre le compte du moyen (`compteQueLaLigneCredite`) et son surplus au 411 (`surplusDeLaLigne`). Remettre la ligne comme source, c'est compter deux fois ;
- **le compte d'un moyen se décide à un seul endroit** : `cleDuMoyen` (`src/lib/dossier-du-comptable.ts`). L'Excel (onglet Banque), le FEC et le PDF le lisent ;
- **une remise se relie, elle ne se note pas** : `confirmerDans` cherche d'abord un règlement noté du même montant qu'aucune ligne n'apporte (`sansRemise`), le Check up passe par `remisesDesReglements`. `rattache` empêche « Annuler » de retirer ce que le patron a noté ;
- **`test-fec-au-hasard.ts` écrit sa propre table moyen vers compte** : la relire depuis `cleDuMoyen` rendrait le contrôle aveugle à une erreur de la table (vu le 16 décembre, une mutation restait verte) ;
- **le bilan du Check up compte aussi les entrées qui attendent** : il ne dit plus « Tout est justifié » au-dessus d'un virement client sans facture.
## UN PRIX DICTÉ FAIT CE QUE FAIT UN PRIX ÉCRIT (15 décembre 2026) : SUR `main`, BATTERIE VERTE

L'apprentissage : `src/server/services/apprendre-de-la-ligne.ts`, appelé par `majLigneAction` et le `case "ajouter"` d'`appliquerRetouchesAction` (`src/app/chantiers/[id]/devis-complet/actions.ts`) et par `appliquerPropositionPrix` quand la ligne porte `dicte` (`src/server/chiffrage/appliquer-proposition.ts`). Le marqueur `dicte` naît dans `proposition-prix.ts` (branche du prix dicté, et `horsMO.dicte` du chemin main d'œuvre). La mesure : `auTauxSiJuste` (`src/lib/quantite-commerciale.ts`). Le prix à l'unité : `prixUnitaire` (`src/server/ai/schemas/extraction.ts`, l'invite d'`extraction-service.ts`), additionné dans `structureDeLaPrestation` ; dit sans quantité, `prixSansQuantite` le met dans « à vérifier ». Un forfait qui vend un travail mesuré fait un tarif à l'unité (`laMesure`, `tarif-depuis-devis.ts`). La technique : `techniqueDite` et `techniqueDeLAbattage` (`src/lib/grille-prix.ts`). Le diamètre : l'ordre des motifs de `mesures-arbre.ts`. La décimale de la désignation : `motsDe` (`libelle-client.ts`). La fiche de l'assistant : `reglages-tarifs-appris`. Pour rejouer : `npx tsx scripts/test-tarif-depuis-dictee-db.ts` (base d'essai). `ARCHITECTURE.md` §704.

## L'ASSISTANT ET LES ÉCRANS NEUFS (15 décembre 2026) : SUR `main`, BATTERIE VERTE

`ARCHITECTURE.md` §703, `docs/assistant-ce-qu-il-ignorait.md`. Avant de toucher au mode d'emploi :

- **un écran neuf demande sa fiche dans le même lot** : `test-mode-emploi.ts` rougit sur tout `src/app/**/page.tsx` qu'aucune fiche ne couvre (sa `source`, un `ailleurs`, ou un fichier que la page importe). Une page sans geste à expliquer (redirection, maquette, écran de l'éditeur) s'écrit dans `ECRANS_SANS_FICHE`, avec sa raison ;
- **le classement est fragile** : les mots-clés pèsent selon leur rareté, et une fiche neuve aux mots-clés communs (« facture », « client », « payé ») chasse une réponse ancienne. Devant un rouge des ATTENDUS, on change les mots-clés de la fiche neuve, jamais la question ;
- **une fiche ne recopie jamais la mention de franchise** : « TVA non applicable… » ne vit que dans `src/lib/franchise-tva.ts`, parce qu'elle change le 1er janvier 2027 ; `test-mention-franchise` rougit sinon (c'est le seul rouge de la première batterie). La fiche dit ce que la ligne fait, la preuve vise l'article ;
- **une preuve n'est pas un libellé visible** : `aria-label` et le `libelle` d'`Interrupteur` ne s'affichent pas. La fiche cite ce qu'il LIT (« Sur les chantiers »), la preuve peut viser l'attribut ;
- les zones neuves : `comptable.ts`, `entreprise.ts`, `credit-d-impot.ts`, et leurs questions sous `comptable`, `entreprise`, `redaction`, `terrain` dans `scripts/_questions-mode-emploi.ts`.

## « ENVOYER EN PDF » (15 décembre 2026) : SUR `main`

`ARCHITECTURE.md` §702, `docs/lot-envoyer-en-pdf.md`, migration 0235. Avant d'y toucher :

- **un PDF de facture ne sort jamais d'une facture que l'appli ne tient pas pour partie** : la pastille du haut (`telecharger-facture`) et « Télécharger pour Chorus Pro » passent par `arreterAvantLePdf` (`FactureClient.tsx`), qui arrête d'abord. Un geste neuf qui remet le PDF d'une facture en préparation passe par elle ;
- **le départ en PDF s'écrit dans l'arrêt** (`emettreFacture`, option `enPdf`, colonne `factures.envoyee_en_pdf_le`) : après l'arrêt, la facture est immuable et l'écriture serait refusée ;
- **« partie » se lit sur les deux départs** : `page.tsx` donne à l'écran le plus récent (lien du client ou PDF). Ne jamais revenir à `envois_factures` seul, ni y écrire une ligne au canal inventé ;
- **une mairie et le client de l'avance immédiate gardent « Télécharger »** (`enPdf`, `!clientPublic && !voieUrssaf`) ;
- **une suite qui appuie sur la pastille du PDF prend son propre chantier** (`scripts/_facture-neuve-e2e.ts`) : l'appui arrête la facture.

## CHEZ LA COMPTABLE, SIGNER L'ATTESTATION ET REVOIR UNE LIGNE CORRIGÉE DEPUIS SON ESPACE (16 décembre 2026)

**Où vit la règle :** la signature, `src/server/attestation-comptable.ts` (`PorteDeLaSignature`, `signerLAttestation`, `signerEtPrevenir`) et derrière la porte `dossierASigner`, `rangerLAttestation`, `fichierDeLaDerniereAttestation` (`verification-comptable.ts`) ; la signature se lit par `lireLaSignature` (`src/lib/attestation-comptable.ts`) ; son PDF, `src/app/comptable/clients/[acces]/[dossier]/attestation/route.ts`. La ligne corrigée, `nouveautesDuClient` (`src/lib/passage-du-comptable.ts`, genre `corrigees`), nourrie par `dossiersAvecUnRejet` (`acces-comptables.ts`), qui lit les lignes par `lignes-verifiees.ts`.

**Les pièges :** « corrigée » se décide par `etatDeVerification` et nulle part ailleurs (sa vérification et « Nouveau » doivent dire la même chose) ; `lignes-verifiees.ts` existe pour que `acces-comptables.ts` et `verification-comptable.ts` ne s'importent pas l'un l'autre, ne pas y remettre la lecture ; un geste nouveau de signature passe par `signerEtPrevenir`, jamais par une action qui recopie la relecture et les courriels. Suites : `test-acces-comptables-db.ts` (la signature par son espace, refusée tant qu'une ligne attend ou par un autre accès ; la ligne corrigée annoncée puis effacée une fois revue), `test-passage-du-comptable.ts`, `test-attestation-comptable.ts`, `test-acces-comptable-e2e.ts`. `ARCHITECTURE.md` §754.

## CHEZ LA COMPTABLE, VALIDER ET REJETER DEPUIS SON ESPACE (15 décembre 2026)

**Où vit la règle :** `src/server/repositories/verification-comptable.ts`. Deux portes ouvrent le même dossier : le lien (`ouvrir`, par le jeton) et son espace (`ouvrirLeDossierDuCabinet`, dans `acces-comptables.ts` : session, accès, dossier). Derrière, un seul code : `poserLeVerdict`, `renvoyer`, `lignesVerifiees`. À l'écran, `Verification` et `Renvoi` reçoivent une `porte` (`src/app/comptable/[jeton]/porte.ts`) qui choisit l'action et l'adresse des pièces ; les lignes se mettent en forme dans `lignes-a-verifier.ts` pour les deux pages.

**Les pièges :** un geste nouveau de vérification s'écrit derrière la porte, jamais dans un `...ParJeton` ou un `...AuCabinet` (deux copies divergeraient) ; Mes dossiers montre une vérification quand `suivie` est vrai (un lien parti OU un verdict posé), pas seulement `envoye` ; l'attestation se signe aux deux portes depuis le 16 décembre (entrée au-dessus). Suites : `test-acces-comptables-db.ts` (le geste, le patron qui lit, six refus d'isolation, le retrait), `test-acces-comptable-e2e.ts` (le parcours des deux côtés).
## UNE CONSTRUCTION NE TOMBE PLUS SUR LES TYPES D'UNE AUTRE (15 décembre 2026)

**Devant « Failed to type check » et un « Cannot find module » dans un `.next*/types/validator.ts`**, ce n'est pas le lot : c'est le validateur d'une autre construction, bâtie avant qu'un écran disparaisse. `scripts/_types-perimes.ts` l'écarte désormais à `next.config.ts` et à `npm run typecheck`, et le journal dit « Types périmés écartés : … ». **Les pièges :** ne pas exclure ces dossiers de `tsconfig.json` (la construction en cours perdrait le contrôle de ses écrans) ; ne pas effacer tous les types (une construction voisine du même dossier perdrait les siens en pleine mesure) ; l'outil est en `.ts` parce que `next.config.ts` se charge aussi sous Node 20 (la CI), qui ne `require` pas un `.mjs`. **Chez lui** : sa fiche du 10 décembre servait le code du 4 (« LA CONSTRUCTION A ÉCHOUÉ ») ; après ce lot, rallumer l'espace doit rebâtir. À vérifier sur sa fiche (« Code SERVI » égal au « Code récupéré »). `ARCHITECTURE.md` §701.

## LE CANAL WHATSAPP (15 décembre 2026) : SUR `main`

`ARCHITECTURE.md` §700. Avant d'y toucher :

- **un canal se lit dans `src/lib/canal-client.ts`, jamais en dur** : `CANAUX` pour les capsules, `coordonneeDuCanal` pour le destinataire, `parTelephone` pour ce qui prend un numéro. Un `canal === "sms" ? téléphone : e-mail` envoie un WhatsApp à l'adresse e-mail ;
- **une action serveur qui reçoit un canal le revérifie** (`estUnCanal`, refus `CANAL_INCONNU` en valeur) ;
- **le lien est `whatsapp://send`**, construit par `lienTransmission` (`message-client.ts`) avec `numeroInternational` ; `wa.me` remplacerait la page de Cause ;
- **les suites navigateur interceptent `whatsapp:`** comme `sms:` (`RETENIR_LE_SAUT_VERS_LA_MESSAGERIE`, `scripts/_navigateur.mjs`, posé par `scripts/e2e-browser.ts` et la visite guidée) : sans quoi la navigation coupe la suite.

## UNE TÂCHE INCONNUE DEVIENT UN TARIF (15 décembre 2026) : SUR `main`, AVEC LES HAIES

La règle : `src/lib/tarif-depuis-devis.ts` (`tarifDepuisLaLigne`, `intituleDeLaLigne`) ; le service `src/server/services/apprendre-tarif.ts`, appelé par `modifierLigne` (`src/app/chantiers/[id]/devis-complet/actions.ts`) juste après `apprendrePrixGrille` ; le dépôt `tarifs.ts` (`tarifsPourApprendre`, `creerTarifAppris`, `corrigerTarifAppris`, et `modifierTarif` qui remet `origine` à `NULL`) ; migration `drizzle/0233_tarif_ne_d_un_devis.sql` (0232 a été prise par une autre branche). Le rapprochement : `tarifsLesPlusPrecis` et `tarifsDUneLigne` (`src/lib/tarifs-correspondants.ts`), lus par `prixDUneLigneDictee`, la garde de `propositionDeVente` et `vos-prix.ts`. Livré : batterie complète verte le 15 décembre (708 sur 708 suites base, 244 sur 244 navigateur, connexion derrière un proxy), puis la rencontre avec `main` verte (125 sur 125) ; son geste joué au navigateur, Mes tarifs et Mes prix regardés. `ARCHITECTURE.md` §692.

## UN PRIX DE HAIE PAR ESSENCE (15 décembre 2026) : SUR `main`, BATTERIE VERTE

Lot sur `claude/optimistic-darwin-q7n3dc`. La règle : `src/lib/grille-prix.ts`, section « La haie, essence par essence » (`cleEssence`, `celluleEssence`, `prixDeHaie`, `casesDeHaieAApprendre`, `essenceDesPrestations`) ; branchée dans `apprendre-grille.ts` (branche haie), `proposition-prix.ts` (`prixDeLaHaie`, `dOuVientLePrixDeLaHaie`) et `GrillesPrixClient.tsx` (forme une-case). Livré avec le lot des tarifs, même batterie verte. Sa base garde son « Prix du mètre linéaire » à 15 € : la catégorie Photinia naîtra au prochain prix de haie de photinia qu'il touchera sur un devis (rien n'est réécrit chez lui). `ARCHITECTURE.md` §691.

## LE COMPTABLE VOIT LE DOSSIER EN COURS, LOT B1, ET LES DEUX DÉFAUTS COMPTABLES DU 15 DÉCEMBRE 2026 : SUR `main`

`ARCHITECTURE.md` §693, §694, §696, §697, §698, §699, §702, §703 et §704, `docs/lot-acces-du-comptable-b1.md`, `docs/lot-dossier-arrete-fige.md`, `docs/lot-dossier-fin-d-exercice.md`, `docs/lot-ouvrir-une-piece-en-cours.md`, `docs/lot-chercher-une-piece.md`, `docs/lot-zip-d-un-dossier.md`, `docs/lot-nouveau-depuis-votre-passage.md`. Avant d'y toucher :

- **le comptable lit l'en cours dans SA transaction** (`dossierEnCoursDuClient`, `acces-comptables.ts`) : session, client, réglage, puis les lecteurs de l'arrêt au niveau de la transaction (`lireDossierEnCours`, `lireLeDossier`, `lireFacturesDuDossier`). Ne jamais passer par `withEntreprise` pour lui : il n'est membre de rien, et se faire passer pour le patron lui donnerait ses droits ;
- **un lecteur de l'arrêt qu'on change change aussi ce que voit le comptable** : c'est voulu, et ce qu'il regarde doit rester ce qu'il recevra ;
- **le mot de la pièce d'une ligne vit dans `motDeLaPiece`** (`src/lib/pour-mon-comptable.ts`), lu par l'en cours ET par le lien privé ;
- **le réglage est `entreprises.comptable_voit_en_cours`** (0232, `true` par défaut), lu dans la transaction du comptable, jamais à l'écran : « Les dossiers arrêtés seulement » doit fermer l'adresse même tapée à la main (`"cache"`).
- **ce qu'un dossier contient se lit dans `dansLeDossier`, jamais dans une date seule** (`ARCHITECTURE.md` §694) : une saisie faite après un arrêt, datée d'un jour déjà arrêté, entre au dossier suivant. Toute lecture neuve d'un dossier (lignes, factures, avoirs, règlements) prend la FENÊTRE (`FenetreDuDossier`), pas `du` et `au` ; `lireLesLignes(tx, du, au)` n'est plus exportée pour cette raison ;
- **l'instant de l'arrêt se prend à la base AVANT les lectures** (`instantDeLaBase`) et devient `arrete_le` : le prendre après ferait tomber dans les deux dossiers ce qui est saisi pendant la composition ;
- **la TVA qu'un règlement rend due vient de `partsDesReglements`** (`exigibilite-tva.ts`), pour l'écran TVA comme pour le FEC (`reglementDe`). Une ligne de banque porte le règlement de son « oui » (`virements_recus.paiement_id`) : jamais un prorata du montant viré. `scripts/test-fec-au-hasard.ts` tient l'égalité des deux, au centime.
- **le patron ne retouche plus une ligne d'un dossier arrêté, sauf rejetée par sa comptable** (`ligneFigee`, `ARCHITECTURE.md` §696) ; elle, corrige sans rejeter (`corrigerLaLigne`, §766) : un geste neuf sur une ligne de banque passe par `poser` (ou lit `estFigee`), jamais par un `update` à côté. Le rejet rouvre la ligne : c'est la boucle du lien privé, ne pas la fermer ;
- **un règlement entre en comptabilité quand sa facture existe, un acompte à TVA figée le jour où il est saisi** (`reglementSaisiLe`, son troisième argument ; `ARCHITECTURE.md` §760) : l'heure de saisie d'un règlement se lit dans `lireFacturesAvecPaiements`, jamais dans `paiements_facture.created_at` seul ;
- **les refus de l'arrêt vivent dans `refusDuDossierCompose`** : un refus neuf s'y ajoute, et la suite du refus « lignes en attente » éprouve le branchement.
- **un dossier ne passe pas la fin de l'exercice** (`refusDExercice`, lu dans `composerLeDossier`) et **l'écran propose une date que le serveur accepte** (`finProposee`, calculée par la page `termines/comptable`) : une règle de date neuve se pose des deux côtés, jamais au serveur seul. Une suite qui arrête un dossier daté de la veille prend un exercice loin d'aujourd'hui (`exerciceLoinDAujourdhui`), sinon elle rougit au 1er janvier ;
- **chez la comptable, un client se lit par exercice** (`exercicesDuClient`, `dossiersDeLExercice`, `exerciceChoisi` dans `src/lib/acces-comptable.ts`) : un écran neuf du côté de la comptable (recherche, .zip) porte sur l'exercice choisi, lu dans `?exercice=`. Une suite qui y cherche un dossier précis vide d'abord ceux du compte de démonstration ;
- **un rang n'ouvre que ce que la liste de SON dossier montre** (`ouvre` dans `rangsDuDossierEnCours`, relu par `pieceDuRang` dans `pieceDuDossierAuCabinet`, `ARCHITECTURE.md` §699 et §702) : le dossier en cours (`en-cours`) ou un dossier arrêté par son identifiant, une seule route `[dossier]/piece/[rang]`. Une pièce neuve à montrer chez la comptable passe par ces deux-là, jamais par une clé de stockage reçue du navigateur. Le serveur dit si une ligne a un fichier (`piece`, par `pieceDeLaLigne`) ; rien ne s'écrit au journal, qui ne dit que les téléchargements.
- **le .zip d'un dossier arrêté se lit en base, se remplit hors d'elle, et se note au journal avant son catalogue** (`zipPourLeComptable`, `fichiersDuZip`, `noterLeZip`, `ARCHITECTURE.md` §703) : ses clés se lisent sous l'isolation du client, jamais reçues du navigateur ; une pièce que le stockage ne rend pas va dans « A lire.txt ». Un nom de fichier du dossier arrêté passe par `fichiersDuDossierArrete`, le seul endroit où il s'écrit. **Sur le serveur de développement**, un fichier rangé par `BoutonTelechargerDocument` arrive nommé « download » dans Playwright, la tuile PDF comme le .zip, alors que l'en-tête annonce le bon nom ; la version bâtie nomme juste (`test-acces-comptable-e2e.ts` le tient). Vu le 15 décembre 2026, non expliqué : ne pas le prendre pour un défaut du lot.
- **« Nouveau depuis votre passage » : la page du client écrit le passage, sa liste ne fait que lire** (`passerChezLeClient`, `nouveautesDesClients`, `src/lib/passage-du-comptable.ts`, `ARCHITECTURE.md` §704). Les deux lisent le même repère par construction (`repereDuPassage` avant, `apresLePassage` après) : une règle de séance qui change doit garder cette propriété, que `test-passage-du-comptable.ts` éprouve sur mille séquences. Une page qui afficherait les nouveautés sans passer par `passerChezLeClient` ne noterait jamais le passage.
- **la recherche sur l'exercice charge ses rangs avec l'écran du client** (`piecesDeLExercice`) et l'écran les filtre (`piecesTrouvees`, `ARCHITECTURE.md` §702) : un montant se compare par sa partie entière, jamais par le début du nombre (« 1250 » ne rend pas 12 500 €).

## LES DEUX ROUGES DU DEVIS DANS LA BATTERIE (11 décembre 2026)

Deux règles pour les suites du devis (`docs/rouges-du-devis-dans-la-batterie.md`) :

- **le devis écrit ses cases à la suite** (`aLaSuite`, `DevisCompletClient.tsx`) : une suite lit la base avec `attendreEnBase` sur TOUT ce qu'elle affirme, jamais après un `waitForTimeout` ;
- **une suite qui a besoin de la carte « main d'œuvre » de la dictée appelle `oublierLeChoixDeMainOeuvre`** : après trois fois le même choix, la question ne se pose plus (`modeRetenu`), et les suites d'avant y répondent sur le même compte.

## UNE APPRENTIE DANS L'ÉQUIPE (9 décembre 2026) : SUR `main` LE 11 DÉCEMBRE, BATTERIE SANS RÉGRESSION

`ARCHITECTURE.md` §686, `docs/apprentie-ecole-code.md`, planche `appli/soignee/apprentie-ecole.html`. Niveau 3 (migration 0224). Sur `main` le 11 décembre. Avant d'y toucher :

- **un jour d'école est une absence de nature `ecole`** : tout lecteur d'absences le voit déjà. Ne pas en faire une table à part, et ne pas l'ajouter au choix des absences ordinaires (`NATURES_AU_CHOIX`) : elle n'entre que par la fiche de l'apprenti (`remplacerJoursDEcole`, qui ne remplace que l'avenir) ;
- **la couleur d'un apprenti est sur `equipes.couleur_ecole`**, et arrive à l'écran par `--atlas-etat-ecole-N` (`variablesDesApprentis`, posées dans `CouleursDesEtats` au planning et autour de `VosSalaries` sur Équipe). Jamais une couleur en clair dans un écran ;
- **qui est à l'école un jour donné : `rangsALEcole`**, et rien d'autre (la case, la légende, la pastille, la fiche du jour la lisent toutes par `ecoleDuJour` dans `PlanningClient`) ;
- **l'école ne se montre pas parmi les absences** (`sansLesJoursDEcole`) : la liste d'Équipe et la feuille « Salarié absent ? » la laissent à la fiche ; `test-apprentie-ecole-e2e` tient les deux écrans ;
- **reste à éprouver sur son espace** : l'import d'un vrai calendrier de CFA (photo et PDF) ;
- **`FicheApprenti` passe par `FichePhoto`**, qui a gagné trois réglages facultatifs (`nomAEcrire`, `children`, `aLaPlace`) : sans eux, la fiche de la photo est celle d'avant.

## LE DEVIS VIDÉ NE RELANCE PLUS SA DICTÉE (11 décembre 2026)

`ARCHITECTURE.md` §685. Avant d'y toucher :

- **« la dictée a fait son devis » est un FAIT rangé** : `notes_vocales.devis_prepare_le`, posé par `chiffrerEtPreparer` (seulement si des lignes existent), remis à vide par `enregistrerNoteVocale`. `devisAPreparer` le lit ; ne jamais le redéduire des questions ouvertes, qui se recalculent sur le devis ;
- **une suite qui retire des lignes vise chaque croix par sa ligne** (`[data-glisser-ligne="<id>"]`), jamais `croix.first()` : la ligne retirée reste dans la page tant que le tiroir est ouvert ;
- **un devis vide dont la dictée ne se relance pas montre la ligne pour écrire** (`LIGNE_OUVERTE`), avec sa croix : ce n'est pas une ligne revenue ;
- **sans clé, la dictée d'essai pose ses questions** : relancée, elle s'arrête à elles. Un contrôle qui attend des lignes réécrites ne voit donc rien ici ; regarder si la dictée se RELANCE.

## LIER DES LIGNES DU DEVIS EN UN FORFAIT (9 décembre 2026) : SUR `main` LE 10 DÉCEMBRE, BATTERIE VERTE

Pour reprendre : la règle est `src/lib/lier-en-forfait.ts` ; le dépôt `lierEnForfait` / `delierLeForfait` (`lignes-prix.ts`) relit les lignes en base et écrit tout dans une transaction ; l'écran ne passe que des identifiants (`lierEnForfaitAction`, `delierLeForfaitAction`). Le forfait est une ligne ordinaire : rien d'autre dans l'application n'a eu à changer (§684). Suites : `test-lier-en-forfait.ts`, `test-lier-en-forfait-db.ts`, `test-lier-en-forfait-e2e.ts`. Il manque la batterie (niveau 3), sur son « oui ».
## LE LOGO À SA PLACE, LOTS 2 ET 3, ET « PLACER MON LOGO » SUR SON VRAI DEVIS (9 décembre 2026) : SUR `main` LE 10 DÉCEMBRE, BATTERIE SANS RÉGRESSION

Le fond de page et le texte encadré, le reste de sa planche (§678, `docs/logo-a-sa-place-lots-2-et-3.md`). Niveau 3 (`drizzle/0227`, devis et facture) : batterie jouée le 10 décembre (base 694 sur 694, navigateur 237 sur 239, les deux rouges venus d'ailleurs, comparés sur `main`). Avant d'y toucher :

- **le texte se compose dans `src/lib/texte-de-la-page.ts`, et nulle part ailleurs** : l'écran et le PDF ne diffèrent que par la mesure d'une lettre (toile ou `fontkit`, le même fichier) ; une seconde composition lui montrerait une boîte que son devis n'a pas ;
- **`fond.autre` vient de la base** (`placesGardees`, `src/lib/reglages-du-papier.ts`), jamais de l'écran ;
- **le logo et le fond n'ont qu'une borne, `bornerImage`** (§679) : trois pages au plus par le plus grand côté, 60 points (ou la moitié) toujours sur la page, et la lecture (`horsDePortee`) couvre tout ce qu'elle donne. Une borne ajoutée ailleurs, à l'écran ou dans le PDF, l'empêcherait de couper son logo comme il l'a demandé ;
- **éteints, le fond et le texte se gardent** (`placesAEcrire`) : « Remettre » ne doit pas effacer ses mots ;
- **un style de texte invalide n'est pas corrigé, il n'est pas posé** (`lireTexte`) ; seules la taille et l'arc se bornent ;
- **dans un composant client, aucune fonction qui touche une référence ne s'appelle pendant le dessin** : un gestionnaire s'écrit en ligne (`onKeyDown={(ev) => auClavier(c, ev)}`), un morceau répété devient un composant (`Curseur`). Le contrôle de style le refuse, à raison ;
- **« Placer mon logo » n'a plus de devis d'exemple** (§682) : son dernier envoyé, sinon son dernier brouillon, sinon l'écran dit de faire un devis. La page vit dans `devis.ts` (`papierPourPlacerLeLogo`), plus dans `factures.ts` ;
- **les deux lots de « Placer mon logo » sont réunis sur `claude/epic-turing-mocctu`** (son ordre du 9 décembre au soir : *« fusionne l'autre session »*) : la page noire et son dernier devis envoyé, venus de `claude/sleepy-thompson-80as66`, avec le fond, le texte et le logo hors du papier. **Une seule batterie pour tous**, et `sleepy-thompson` ne part plus seule vers `main` ;
- **ce que « Placer mon logo » reçoit du serveur l'amorce une fois** (§683) : chaque enregistrement fait relire la page, et un effet qui en reprenait les logos enregistrait en boucle et lâchait « Arquer ». Un effet neuf qui lit `logos` ou `placesInitiales` ne doit rien remettre à zéro ;
- **le logo des services à la personne n'est jamais peint dans la page de l'écran** (§680) : il suit les siens, et l'écran le pose par `placeDesServices`, comme le PDF. `composerLeDevisAPlacer` le rend à part (`logoDesServices`) ;
- **joués le 10 décembre** : `test-placer-mon-logo-e2e.ts` (25 cas) et `test-places-du-papier-db.ts`, verts ; les écrans ont été parcourus par les suites, pas regardés à la main.

## SON ESPACE RESTAIT EN RETARD (9 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, NIVEAU 2 VERT (692 SUITES SUR 692)

À l'allumage, la fiche et la mise à jour faisaient chacune `git fetch origin main` à la même seconde : l'une perdait, et quand c'était la mise à jour, l'espace gardait son code jusqu'à l'allumage suivant. Le sien a servi le code du 4 décembre cinq jours durant. La fiche range maintenant ce qu'elle voit sous `refs/atlas/regard/<branche>` (`scripts/_regard-amont.mjs`) ; `mettre-a-jour.sh` nomme le verrou et garde l'erreur de git au journal (`ARCHITECTURE.md` §681, retour `docs/espace-en-retard.md`). `test-mise-a-jour-espace.ts` vu rouge puis vert. **Chez lui, l'ancienne fiche tourne jusqu'à la première mise à jour réussie** : si un allumage perd encore, « Chercher les dernières corrections » dans Réglages la joue seule. **Devant une fiche qui dit « impossible : un autre programme récupérait le code au même moment »**, c'est une collision, pas le réseau ; son journal porte la phrase de git.

## HUIT LOTS SUR `main` (9 décembre 2026) : TROISIÈME BATTERIE VERTE

Les trois lots ci-dessous, ceux de la session 5 (`nifty-clarke-fq1w8z`) et de la session 6 (`epic-turing-mocctu`) sont fusionnés ici, sur son ordre ; ces deux branches ne portent plus rien à fusionner. La batterie du 9 décembre a rendu six rouges, tous dans les contrôles, corrigés au commit `1844131ca` (`docs/lot-trois-sessions-une-batterie.md`). `verifier-ce-qui-a-bouge.ts` refuse le rattrapage : `test-acces-roles.ts` porte une gravité sécurité par son nom, donc niveau 3. La seconde, sur son « oui », a rendu 692 base sur 692 et 235 navigateur sur 237 ; corrigés au commit `d48fc65aa`, dont un vrai défaut (`placerLogoAction` ne faisait pas relire L'allure, que la flèche rend en reculant). **Si PostgreSQL ne répond plus après une pause du poste** (« La base d'essai est INJOIGNABLE »), `source scripts/monter-base-locale.sh` le rallume sans rien effacer. **La troisième, sur son « oui », est verte** (692 base sur 692, 237 navigateur sur 237, connexion derrière un proxy) : poussée sur `main` le 9 décembre, commit `c255e1539`. **Reste** : regarder les écrans touchés (Réglages, Notifications ; la feuille d'accord du planning ; la page du client ; l'accueil ; Placer mon logo), et la notification sur un vrai iPhone, pas vérifiable ICI. Les suites base des trois lots (`test-accord-avant-le-delai-db`, `test-notifications-telephone-db`, celles des sessions 5 et 6) ont tourné dans cette batterie.

## LES NOTIFICATIONS SUR LE TÉLÉPHONE (9 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Même branche, `claude/magical-cerf-2e30xe`, par-dessus les deux lots ci-dessous : les trois partent ensemble, une seule batterie de niveau 3 (migrations 0219, 0221, 0223). **Rien ne se lance sans son « oui »** : ni `scripts/test-notifications-telephone-db.ts` (elle vide la base), ni l'écran, ni la batterie. `ARCHITECTURE.md` §671, retour : `docs/lot-notifications-telephone.md`. Avant d'y toucher :

- **AUCUN SMS** : sa décision du 9 décembre. Ne pas en rajouter, ne pas lui reposer la question du prix ;
- **une réponse de client sonne par `after()`** dans `src/app/devis/[jeton]/actions.ts` ; `pousserLaReponseDuClient` et `pousserLAccordDuClient` ne lèvent jamais. Une réponse neuve sur cette page appelle l'une des deux, sinon elle ne sonne pas ;
- **un rappel neuf sur l'accueil sonne tout seul** s'il passe par `rappelsEnCours` ou `envoisCaducs` : la tournée les lit, et `rappelAffiche` (`src/lib/cartes-de-l-accueil.ts`) donne les mots. Un type de rappel neuf demande une ligne dans `TYPES_TELEPHONE` ET dans le `CHECK` de la migration : `test-notifications-telephone` compare les deux ;
- **la paire VAPID ne se régénère jamais** : un fichier `cles-notifications.json` abîmé sur son espace se regarde, il ne se remplace pas (les téléphones abonnés deviendraient muets) ;
- **aucun réseau dans une transaction** : lire, fermer, envoyer, puis nettoyer dans une transaction neuve ;
- **l'écran Réglages n'a pas été regardé** (`npm run voir -- /reglages/notifications` prend le port 3000) ; la réception sur un vrai iPhone n'est **pas vérifiable ICI**.

## COMMENCER AVANT LA FIN DU DÉLAI (9 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Même branche, `claude/magical-cerf-2e30xe`, par-dessus le lot ci-dessous : les deux partent ensemble, une seule batterie de niveau 3 (migrations 0219 et 0221). **Rien ne se lance sans son « oui »** : ni `scripts/test-accord-avant-le-delai-db.ts` (elle vide la base), ni un serveur pour regarder les écrans, ni la batterie.

La règle vit dans `src/lib/accord-avant-le-delai.ts` (pure, 36 cas) et se juge au seul écrivain des créneaux, `ecrireLesCreneaux` : un refus `AccordADeciderError`, rendu en `RefusDAccord` par `sousLeDelai`, ouvre la feuille ; l'écran rejoue le même geste avec la décision (`ARCHITECTURE.md` §670). L'état vit sur le dernier envoi accepté (`accord_*`, migration 0221). Joué ici : types, lint, la suite pure, les contrôles statiques (actions gardées, mode d'emploi, tirets, couches, code mort). Retour : `docs/lot-accord-avant-le-delai.md`.

**Piège de fusion** : `claude/nifty-clarke-fq1w8z` remplace les gestes « planifier » et « reposer » par `poserLesMoitiesAction`. La règle l'arrête quand même ; sans la décision dans sa signature, l'écran rendrait une erreur au lieu de la feuille. **Fait le 9 décembre, à la fusion des trois lots** : une seule fonction de l'écran, `poserDesMoities`, ouvre la feuille pour la carte, le tiroir et le morceau au doigt.

## UN DEVIS PART SANS DATE (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Sur `main` le 9 décembre, avec les sept autres lots (voir en tête) : niveau 3 (devis, migration 0219).

Tout part de quatre règles pures : `nombreDeDatesRecevable`, `partiSansDate`, `sansDateAChoisir` (`dates-envoi.ts`) et `aucunJourPropose` (`propositions-de-jours.ts`) ; le reste les lit (`ARCHITECTURE.md` §669). Joué ici, hors batterie : types, lint, `test-devis-sans-date` (16), `test-envois-devis` (43), `test-etat-envoi` (25), `test-migration-0219-base-habitee` (6), `test-mode-emploi` (32), les suites du message, des jours et des règles d'écriture, trois suites navigateur de l'envoi avec date et de la page du client, et le parcours sans date dans un navigateur, écrans regardés. Ces suites base ont vidé la base de démonstration de CE conteneur (sur son « oui » du 8 décembre). Le document de retour : `docs/lot-devis-sans-date.md`.

## LA PERSONNE SE LIT EN UNE REQUÊTE, LA CONNEXION SE GARDE (7 décembre 2026) : SUR `main` DEPUIS LE 9 DÉCEMBRE

`ARCHITECTURE.md` §668, `docs/lot-ecrans-plus-rapides.md`. Même branche que §667, niveau 3 : la batterie attend son « oui ». Avant d'y toucher :

- **une question sur la personne connectée se pose à `lirePersonne`** (`src/server/repositories/personne.ts`), jamais par une lecture à côté : code e-mail, compte, conditions acceptées, coupure des jetons, première adhésion, charte. Une colonne neuve s'y ajoute, et `test-personne-db` la compare à la base ;
- **une colonne dans une sous-requête s'écrit avec `qualifiee()`** : drizzle omet la table, et la comparaison se fait alors dans la mauvaise ;
- **`app.utilisateur_id` n'est posé que dans des transactions que leur fonction ouvre elle-même** (`lirePersonne`, et les écritures d'avant) : `test-lecture-d-ecran-db` cas 20 le relit ;
- **le pool garde ses connexions cinq minutes** : un script qui oublie `pool.end()` rend quand même la main (`allowExitOnIdle`). Ne pas remettre le réglage par défaut sans remesurer l'accueil après une pause ;
- **remesurer** : `scripts/mesurer-changement-d-ecran.mts` (colonne « connexions » : celles rouvertes pendant l'écran), servi à travers `scripts/relais-latence-base.mjs`.

## UN ÉCRAN LIT LA BASE DANS UNE SEULE TRANSACTION (7 décembre 2026) : SUR `main` DEPUIS LE 9 DÉCEMBRE

`ARCHITECTURE.md` §667, `docs/lot-ecrans-plus-rapides.md`. Niveau 3 : la batterie attend son « oui ». Avant d'y toucher :

- **`lireLEcran(ctx, fn)` ne change aucun dépôt** : `withEntreprise` regarde s'il est appelé dans un écran ouvert pour la même personne et la même entreprise, sans option, et y lit ; sinon il ouvre sa transaction comme avant ;
- **n'y mettre que des lectures** : un appel extérieur tiendrait la connexion, une écriture serait refusée puis rejouée (juste, mais deux fois plus long). Dans Terminés, la relève de l'Urssaf reste dehors ;
- **un écran qui lit en parallèle n'y gagne pas** : Chantiers essayé, plus lent (mesuré). Le regroupement sert les écrans qui lisent en file ;
- **la connexion se lit par `tx._.session.client`** (drizzle ne l'expose pas) : une montée de drizzle qui la cache éteint le partage et fait rougir `test-lecture-d-ecran-db` ;
- **`getCurrentCtx` est en `cache()`** : une fois par rendu, jamais d'une requête à l'autre, et pas dans une action serveur (React ne mémorise que pendant un rendu) ;
- **remesurer** : `scripts/mesurer-changement-d-ecran.mts`, servi à travers `scripts/relais-latence-base.mjs`.

## LA PAGE FIGÉE AU RETOUR ET LE MOT DE PASSE À RETAPER (7 décembre 2026) : SUR `main` DEPUIS LE 9 DÉCEMBRE

`ARCHITECTURE.md` §665 et §666. Niveau 3 (plancher) : la batterie attend son « oui ». Avant d'y toucher :

- **la garde regarde le GESTE** (`onRouterTransitionStart` dans `src/instrumentation-client.ts`), pas une requête : ce qui retient un lien change d'un écran à l'autre. Ne pas la remplacer par une enveloppe de `fetch`, qui toucherait l'envoi des photos ;
- **elle ne vaut qu'après une longue absence** (une minute, puis deux minutes de fenêtre, huit secondes de patience : `src/lib/retour-de-veille.ts`). L'étendre à toute heure rechargerait des pages lentes de chantier ;
- **devant « ma page est figée » : demander d'abord s'il l'avait quittée**, puis lire §665. Une page figée sans absence n'est pas ce cas-là ;
- **le second défaut, sur la même branche** : après avoir fermé l'appli d'écran d'accueil, il retape son mot de passe. Parade codée (§666) : à l'ouverture sans session, la page se redemande une fois, car iOS 27 retiendrait le cookie au premier aller. **Une fois en ligne, lui demander s'il retape encore** : si oui, la piste est fausse et le cookie vraiment effacé (`TODO.md`).

## LE LOGO À SA PLACE, LOT 1 (9 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Venu de la session 6, sur `main` le 9 décembre avec les sept autres lots (niveau 3 : `drizzle/`, devis et facture). Ce qu'il faut savoir avant d'y toucher (§674, `docs/logo-a-sa-place-lot-1.md`) :

- **la règle de l'en-tête vit dans `src/lib/places-du-papier.ts`, et nulle part ailleurs** : l'écran et le PDF l'appellent tous les deux ; une seconde écriture lui montrerait un en-tête que son client ne reçoit pas ;
- **la place du jour s'écrit `null`**, jamais en clair, et `lirePlaces` relit tout ce qui touche `doc_places` ;
- **sans rien placé, le PDF ne bouge pas d'un point** : `test-logo-a-sa-place-pdf.ts` le tient, et les empreintes des feuilles de chantier aussi ;
- **l'écran reçoit la page, il ne la dessine pas** (`/api/reglages/papier-a-placer`, `sansPapier`, `trace.enTete`) : un changement de l'en-tête du PDF se voit donc tout seul sur « Placer mon logo » ; **et cette page est son dernier devis envoyé** (`composerLeDevisAPlacer`, 9 décembre), l'exemple seulement s'il n'en a envoyé aucun ;
- **les lots 2 (fond) et 3 (texte) écrivent dans la même colonne**, sous les clés `fond` et `texte`, relues par `lirePlaces` (voir en tête) ;
- **plusieurs logos (même jour)** : le sien reste dans `entreprises`, les autres dans `logos_documents` (RLS `FORCE`, entreprise écrite en clair dans chaque requête) et leurs places sous `doc_places.autres[id]`. **Un logo en plus sans place n'est pas posé** : c'est ce qui fige la liste des logos d'une facture. Les règles (ajouter, changer, retirer avec promotion du suivant) vivent dans `src/lib/reglages-du-papier.ts`, leur écriture dans `src/server/repositories/allures-documents.ts` (§756) ;
- **joué vert dans la batterie du 9 décembre** : `test-placer-mon-logo-e2e.ts`, `test-places-du-papier-db.ts` et `test-fichiers-autorisation-db.ts`. La suite navigateur y a trouvé un vrai défaut : L'allure gardait l'ancien aperçu au retour, corrigé par `revalidatePath` dans `placerLogoAction`. L'écran n'a pas été regardé à la main.

## UN DEVIS, UN LOGO ET UN TICKET EN PDF (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Une seule porte pour ce qu'une IA lit sans le ranger : `preparerDocumentALire` (`src/server/document-a-lire.ts`), photo nettoyée ou PDF tel quel, dix pages au plus. Le logo en PDF ne touche pas le serveur : `logoPret` (`src/components/atlas/logo-pret.ts`) le peint en PNG avec pdf.js sur le téléphone, et `test-logo-pdf-au-navigateur.ts` le prouve dans une vraie toile, sans serveur. À juger chez lui : que « Fichiers » s'ouvre au choix (le PDF dans `accept` en est la cause supposée sur Android, d'après son constat ; pas vérifiable ICI). Niveau 3 : ne pas lancer la batterie sans son « oui ». §672.

Le ticket de Ma TVA en PDF (§673) : **ce qu'est un ticket se lit dans sa clé**, `natureDeLaCle` (`src/lib/type-de-fichier.ts`), jamais deviné ailleurs ; `pieceDeLaLigne` le dit au relevé, au comptable et au dossier. Un écran neuf qui montre un ticket lit la nature là. Le 4ᵉ cas de `test-coins-du-ticket-e2e.ts` (une facture PDF rangée octet pour octet) a été joué vert dans la batterie du 9 décembre.

## LA DESCRIPTION MISE EN FORME, COMME WORD (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Sur `claude/gallant-johnson-beqkt5`, même batterie que les deux lots ci-dessous, et que l'accessoire lié de la session 4 (`claude/funny-archimedes-npxr6r`, fusionnée ici sur sa demande : *« fusionne-les et joue une seule batterie pour vous trois »*). Le lot de la session 3 (la page figée au retour) est sorti de la vague : sa suite ne sait pas rougir (`TODO.md`, « DEUX LOTS SORTIS DE LA VAGUE »). `ARCHITECTURE.md` §663 et `TODO.md` disent tout ; avant d'y toucher :

- **`libelle` reste le texte simple, toujours** ; la forme ne s'applique que si son texte le redonne (`formeDuLibelle`). Ne jamais écrire du HTML dans `mise_en_forme`, ni la lire sans `lireMiseEnForme` ;
- **`undefined` veut dire « pas touché »** côté dépôt : une case qui n'est pas la description n'envoie pas `miseEnForme`, sinon elle l'efface ;
- **toute action qui rend des lignes à l'écran du devis rend aussi `miseEnForme`** : l'écran se recale sur elle (`appliquerRetouchesAction`) ;
- **le bandeau ne fait rien par `innerHTML`** et ne pose aucune minuterie : la sortie de la case se lit au `pointerdown` et au `relatedTarget` ;
- **Noir est l'encre** : il ôte la couleur ; Vert pin et Bordeaux restent à regarder sur Nuit et Sylve ;
- **les suites navigateur du devis lisent la case par `[role="textbox"]` et `innerText`** : la description n'est plus un `<textarea>` ;
- **une case `contenteditable` neuve est un champ pour le geste « glisser une ligne »** (`useGlisserLesLignes.ts`, `aLaSouris`) : oubliée, la souris n'y entre plus, et le prix tapé juste avant ne s'enregistre pas. C'est le seul vrai défaut que la batterie du 8 décembre au soir a trouvé.

## UNE LIGNE LONGUE NE CACHE PLUS SON PRIX (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Sur `claude/gallant-johnson-beqkt5`. `.atlas-ligne` est une grille d'une rangée (`1fr`, `0fr` retirée), `.atlas-chute` en `min-height: 0` ; `LigneRetirable` n'a plus de `hauteurMax`, le devis plus de `maxHeight: 420`, et son saut de page vit dans `.atlas-chute` (un second enfant de l'enveloppe ne se refermerait pas). Ce qui reste : regarder le retrait d'une ligne sur le devis, le planning, les tarifs et l'accueil. `ARCHITECTURE.md` §661.

## UNE DESCRIPTION SANS LIMITE, SUR LE PAPIER (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE

Sur `claude/gallant-johnson-beqkt5`, avec la ligne longue ci-dessus : une batterie pour les deux. **Ne jamais ajouter de limite au libellé** : c'est sa règle (§662). Une ligne plus haute qu'une page continue sur la suivante (morceaux consignés sous la même clé, `suite` après le premier) ; une ligne qui tient sur une page ne se coupe toujours pas. Reste à regarder, serveur lancé sur son « oui » : l'écran de la facture et celui des travaux en plus avec une description de plusieurs milliers de caractères.

## LE JOUR TOUCHÉ À L'ÉCRAN D'ENVOI (8 décembre 2026) : CORRIGÉ SUR `claude/nifty-clarke-fq1w8z`, COMMIT À PART

- **une seule carte d'occupation** à l'écran d'envoi : `preparerSurUneCarte` (`preparation-envoi.ts`). Ne pas rouvrir une seconde lecture pour un autre horizon : passer une autre `carte` ;
- **la carte ne sort jamais du serveur** : `preparerEnvoi` ne rend que la préparation (une `Map` ne traverse pas une action) ;
- **le cas du défaut est écrit, pas joué** (`test-preparation-envoi.ts`, l'équipe absente à dix jours et à treize mois) : le voir rouge sur l'ancien code, puis vert, dès son « oui ». `ARCHITECTURE.md` §677.

## POSER ET LA DURÉE (8 décembre 2026) : CODÉ SUR `claude/nifty-clarke-fq1w8z`, PAS SUR `main`

`ARCHITECTURE.md` §676, `docs/lot-poser-et-la-duree.md`. Avant d'y toucher :

- **une seule règle décide d'une pose dans la carte** : `poserLesMoities` (`src/lib/creneaux-chantier.ts`), relue par `poserDesMoities` (`chantiers.ts`) avant `ecrireLesCreneaux`. Ne pas recopier un refus dans l'écran : il le lit dans la règle ;
- **« inconnue » n'est pas « par défaut »** : `dureeConnue` rend `null`, `dureeDuChantier` garde la journée par défaut pour les chemins qui posent un bloc. Les cases cochées d'office lisent la première ;
- **la durée ne rétrécit jamais** quand on pose moins : c'est l'écart avec les créneaux qui fait le reste. Elle ne s'écrit que quand elle était inconnue ;
- **« Poser » n'a plus d'`aria-disabled`** : Playwright refuse de l'appuyer sinon, et une suite qui veut un refus le lit dans le texte ;
- **le tiroir pose jour par jour aussi** (`poser(chantier, jour, cle)`, `PlanningClient.tsx`) ; sans durée connue, il ouvre la carte du jour sur le chantier (`ouvert.retenu`) et se referme (`IssueDeLaPose`), sans quoi il recouvrirait ses cases. Une durée inconnue ne vaut jamais la journée par défaut dans ces gestes ;
- **rien n'est joué au navigateur** : `test-planning-e2e`, `test-poser-une-date-e2e`, `test-bloquer-sans-devis-e2e`, `test-deplacer-sur-le-calendrier-e2e` sont adaptées et non jouées ; `test-salarie-planning-lecture-seule-db` (base) nomme `poserLesMoitiesAction`, non jouée. Il a dit *« pas de batterie »* : rien sans un nouveau « oui ».

## L'ACCÈS DU COMPTABLE, LOT A (14 décembre 2026) : CE QU'IL FAUT SAVOIR AVANT D'Y TOUCHER

- **Le comptable n'est pas un membre** : ni `users`, ni `membres_entreprise`. Sa chaîne : le cookie `cause-comptable` (chemin `/comptable`, jeton de 43 caractères) → `app.session_comptable` (son empreinte) → la session → `app.comptable_email` → ses accès vivants → `app.entreprise_id` posé DEPUIS l'accès. Rien ne vient du navigateur sinon le jeton et l'identifiant d'un accès, revérifié avec l'adresse (`ouvrirLeClient`, `src/server/repositories/acces-comptables.ts`) ;
- **ses lectures sont en transaction `read only`** : Postgres, pas la vigilance du code, garantit que rien ne se modifie. Seul le téléchargement écrit, sa ligne de journal ;
- **un `DELETE` sous RLS passe aussi par les politiques SELECT** : le ménage des sessions finies a sa propre politique de lecture (`sessions_comptables_finies_par_adresse`), sans laquelle il ne toucherait rien, en silence ;
- **sa session n'a pas de fin** (sa décision du 14 décembre, *« tout le temps sans limite »*) : pas d'échéance en base, le cookie (400 jours, le plafond des navigateurs) se renouvelle à chaque téléchargement. Ne pas lui remettre une durée sans lui demander ;
- **la porte ne dit jamais qui a été invité** : « Recevoir un code » répond pareil à toute adresse ; une adresse sans code lit « Code incorrect. ». Ne pas « améliorer » ces phrases ;
- **la porte reprend la porte de nuit de Cause** (`PorteDeNuit`, `SaisieDuCode`), pas le crème de la planche : une seule saisie du code ;
- **`test-acces-comptable-e2e.ts`** : le repère de la feuille du mot de passe est sur son TITRE ; la case se trouve par son nom (« Votre mot de passe »).
- **chaque lecture des accès redit l'adresse et le retrait** (`invitationsVivantes`) : sous le serveur des suites navigateur, qui traverse la RLS, la politique seule envoyait un code à une adresse jamais invitée. Ne pas retirer ce filtre en le croyant redondant ;
- **une table neuve portant `entreprise_id` entre dans « Mes données »** (`export-entreprise.ts`) ou dans `EXCLUSIONS_MOTIVEES` avec sa raison : la batterie l'a rappelé pour `acces_comptables` et `journal_comptable`, qui y sont. Une action serveur sans rôle (la porte du comptable) s'écrit dans les `EXEMPTIONS` de `test-actions-gardees-db.ts`, une adresse fermée au commercial dans `test-acces-roles.ts`.

## LE DOSSIER DE CLÔTURE ET L'ACCÈS DU COMPTABLE (8 décembre 2026) : PLANCHES À CHOISIR

Tout est dans `docs/comptable-pre-macher-le-bilan.md` : la plaquette page par page, les cases 2033 relues sur les formulaires 2025, ce qui reste au comptable, ce qu'il a tranché le 8 décembre (prorata calculé et montré, un compte de vente par taux, un fichier qui s'importe dans Cegid et s'y modifie) et les questions à poser à sa comptable (§9). Sa comptable est « elle » dans ses mots ; le cabinet travaille sous Cegid. L'accès permanent : `appli/soignee/comptable-acces.html`, rangé comme le logiciel du cabinet (§5.4 du document) ; il veut qu'elle voie ses mois en cours, en lecture, sans téléchargement avant l'arrêt. Au codage, un dossier arrêté couvre une période choisie, pas forcément un mois. **La plaquette qu'il a envoyée appartient à une autre entreprise : ni son nom, ni ses chiffres n'entrent jamais dans le dépôt, qui est public.** Un acompte, dans Cause, est un paiement sur devis : à la clôture, c'est une avance du client (case 164), jamais un produit constaté d'avance.

## L'ÉVACUATION AU BON TRAVAIL ET LES LIBELLÉS RÉDIGÉS (8 décembre 2026) : SUR `main`, BATTERIE VERTE

**Suite codée, pas sur `main`** : le modèle nomme le travail qu'un accessoire sert, le lien se garde (`prestations.accompagne_id`, migration 0218, §664). Branche `claude/funny-archimedes-npxr6r`, fusionnée dans `claude/gallant-johnson-beqkt5` le 8 décembre au soir, sur `main` le 9 décembre 2026, batterie verte (674 suites base, 234 navigateur, la connexion derrière un proxy ; le seul rouge, la fermeture de compte, tenait à l'heure et s'est rejoué vert).

La rédaction d'un libellé de devis vit dans `src/lib/rediger-un-libelle.ts`, lue par les deux dictées (§658). `test-transcription-simulee` (base) non joué ici. Il a dit *« ne lance pas de batterie »* : ne pas la lancer sans un nouveau « oui ».

Un accessoire dicté (évacuation, broyage) rejoint le travail qu'il nomme, sinon la ligne principale (`lignesVendables`, `ARCHITECTURE.md` §657). Sur `main` le 8 décembre, dans une vague de quatre lots à batterie verte. Suites base de `test-devis-grilles` et `test-dictee-devis-identite` non jouées ici (elles vident la base, donc sous la même autorisation).

## LA BARRE DU BAS EN LETTRE A GRAS, L'ONGLET « OUTILS » : SUR `main` LE 8 DÉCEMBRE 2026, BATTERIE JOUÉE

`ARCHITECTURE.md` §656, `docs/lot-barre-du-bas.md`, `TODO.md`. Niveau 3 (gabarit racine). Avant d'y toucher :

- **l'adresse reste `/paysage`**, seul le libellé dit « Outils » : `test-barre-basse-e2e.ts` lit l'onglet « Outils » et le titre de l'écran ;
- **la marge à 360 px est de 4,4 px** (« Chantiers » courant, 700, Inter) : grossir d'un pixel ou ajouter un onglet la fait tomber sous le seuil de 4 du contrôle ;
- **une barre figée se reprend par `appli/scripts/barre-du-bas-les-mots/poser-sur-les-figes.mjs`**, pas à la main ; les planches déjà montrées gardent l'ancienne barre, délibérément ;
- **les images de l'accueil du site** ont reçu la barre neuve sans être retournées (`appli/scripts/barre-du-bas-les-mots/LISEZ-MOI.md`) : un écran neuf qui change la barre se reprend par ces outils, et la barre d'avant sert de mire ;
- **une suite qui appuie au bas de l'écran vise où tombe le doigt**, pas le centre d'un bouton : la barre de 51 px recouvre d'un pixel le centre de « Envoyer » sur 664 px, et `test-anneau-dictee-e2e` a rougi pour ça (§656) ;
- **batterie du 8 décembre** : un seul rouge du lot, ce contrôle-là, corrigé ; `test-une-seule-recherche.ts` est rouge sur `main` sans lui (`TODO.md`).

## LA RÈGLE DU « COMPLET », LA CASE PATRON ET SON NOM (7 décembre 2026) : BATTERIE VERTE, ÉCRANS REGARDÉS LE 8 DÉCEMBRE

- **une seule pièce décide du remplissage** : `placesPrises` (`src/lib/equipes.ts`), avec `Effectif`. **Il se construit par `effectifDe`**, jamais à la main : `capacite` = `nombre_equipes`, `personnes` = `nombre_salaries` plus un quand le patron se coche (`patronSeCoche`). `equipesMobilisees` et `fusionnerAbsences` n'existent plus ; ne pas les recréer ;
- **la coche du patron** (§654, migration 0216) : une ligne d'`equipes_du_chantier` avec `equipe_id` NULL, rang `RANG_DU_PATRON` (0) à l'écran. Pour la LIRE, `RANG_DE_LA_COCHE` et un `leftJoin` sur `equipes` (`occupation-chantiers.ts`) ; une jointure interne l'écarte, ce qui est voulu pour les jours travaillés et les absences. Les deux fiches (sécurité, chantier) le lisent, sous `nomDuPatronSurUnPapier`, jamais « Vous ». Dans `basculerEquipeDuChantier`, le rang 0 se traite AVANT `idEquipeDeRang`, qui borne à 1 ;
- **éteindre le réglage retire ses coches** (`poserPatronSurLesChantiers`) : aucune lecture n'a donc à relire le réglage ;
- **son nom à l'écran** : `nomDeLaCoche` avec un `PatronAuPlanning` posé par `contextePlanning` : le nom qu'il s'est donné sur la ligne « Vous » des Réglages (`entreprises.nom_du_patron_au_planning`, migration 0217) d'abord, puis « Vous » pour lui et « Le patron » pour un autre lecteur. **Jamais `users.prenom`** : il signe les attestations (`patronDans`). Le champ « Vous » n'a pas encore été regardé à l'écran ;
- **pour regarder l'écran en développement, `localhost`, jamais `127.0.0.1`** : Next 16 bloque alors les ressources de développement (`allowedDevOrigins`), la page ne s'hydrate pas, et aucun geste ne répond, sans erreur dans la console ;
- **`compterOccupation(planifies, effectif, absents)` et `occupationDemi(pris, effectif, absents, gensDe)`** : les deux paramètres sont obligatoires, à dessein ; les absents se comptent par `absentsParCreneau` et entrent AVANT la règle ;
- **`contrainteSurHorizon`** (`preparation-envoi.ts`) ne lit toujours ni absences ni agenda : écart d'avant ce lot, dans `TODO.md`.

## LE ZOOM À DEUX DOIGTS (7 décembre 2026) : BATTERIE VERTE, ÉCRAN REGARDÉ LE 8 DÉCEMBRE

`ARCHITECTURE.md` §655. Avant d'y toucher :

- **le zoom du navigateur reste interdit** (`maximumScale: 1`) ; `ZoomDuDocument` agrandit le document seul, par `zoom` CSS. Ne pas passer à `transform` : texte flou, éléments `fixed` mal placés ;
- **seulement dans la visionneuse** : sa précision du 7 décembre, *« dans l'aperçu, hein, seulement. Ou sur le PDF »*. Ne pas le poser sur les écrans où il rédige ;
- **à taille normale, le cadre ne fait rien** : les pages se mesurent comme sans lui ;
- **« Page entière » s'efface devant la barre d'une ligne choisie** (`laisserLaPlace`) : sur l'aperçu d'un brouillon, les deux vivent au bas de l'écran ;
- **la toile de PDF se repeint** à la taille posée (`repeindreALaLoupe`), plafonnée par `definitionDeLaToile` ;
- **ce qui l'éprouve** : `test-zoom-du-document.ts` (sans base) et `test-zoom-du-document-e2e.ts` (6/6 dans la batterie du 7 décembre).
## LES JOURS TRAVAILLÉS, DE L'INSCRIPTION À AUJOURD'HUI (8 décembre 2026) : SUR `claude/relaxed-mayer-04tfi8`, BATTERIE À JOUER

`ARCHITECTURE.md` §660. Avant d'y toucher :

- **la coupure vit dans `dansLaPeriode`**, appelée par `compteDuMois` avant le calcul et par le dépôt pour les jours ouvrés de la période : ne pas filtrer à part les absences, les fériés ou les zones, ils divergeraient ;
- **la période vient de `moisDesSalaries`** (`du` : l'inscription de l'entreprise ; `au` : son troisième paramètre, aujourd'hui par défaut) et ressort en `periode` : l'écran (`charger.ts`) et le PDF la lisent, plus aucun `mois === ceMois` à côté ;
- **l'inscription, c'est `entreprises.created_at`**, pas la ligne `equipes` du salarié (née au hasard d'un nom ou d'un chantier) ;
- **ce qui l'éprouve** : `scripts/test-jours-travailles.ts` (« SA CAPTURE DU 7 DÉCEMBRE », « SA RÉPONSE DU 8 DÉCEMBRE »), vus rouges ; `test-jours-travailles-repo` vieillit ses entreprises avant novembre, sans quoi novembre compterait 0.

## GLISSER UNE LIGNE DU DEVIS : LIVRÉE LE 7 DÉCEMBRE 2026, BATTERIE VERTE

`ARCHITECTURE.md` §652, `docs/lot-glisser-une-ligne.md`. Avant d'y toucher :

- **une seule règle** : `poserLaLigneGlissee` (`src/lib/glisser-une-ligne.ts`) sert l'écran et `glisserLigneDuDevis`. Ne pas recalculer l'ordre ailleurs ;
- **elle écrit l'ordre entier** : n'écrire que la ligne déplacée peut inverser les TVA au rechargement ;
- **une ligne qui change de TVA est recréée par React** : le geste la retrouve par `data-glisser-ligne` (`rattacher`). Garder ce repère sur la place, et `data-glisser-carte` sur `.atlas-ligne` ;
- **les repères que le geste lit** : `data-glisser-tva`, `data-glisser-tete`, `data-glisser-pied`. Un bloc sans eux ne reçoit pas de ligne ;
- **ce qui l'éprouve** : `test-glisser-une-ligne.ts` (sans base) et `test-glisser-une-ligne-e2e.ts`, dont les distances se mesurent sur les lignes. Toutes deux vues rouges sur une version fautive.

## UNE SEULE TVA À 10 % : LIVRÉE LE 7 DÉCEMBRE 2026, BATTERIE VERTE

`ARCHITECTURE.md` §651. Avant d'y toucher :

- **« les taux se nomment » se demande à `tauxANommer`**, jamais à `categories.length > 1` : une catégorie seule peut ne pas être celle du devis ;
- **titre, boutons, totaux, appui long** de l'écran du devis lisent tous `tauxNommes` : ne pas en rebrancher un sur le compte des catégories ;
- **ce qui l'éprouve** : `test-tva-seule-garde-ses-lignes-e2e.ts` (l'état de départ posé en base, le geste par les boutons) et `test-taux-a-nommer.ts`.

## LES CHIFFRES QUI SE COUPAIENT DANS LEUR CASE : LIVRÉS LE 7 DÉCEMBRE 2026, BATTERIE VERTE

`ARCHITECTURE.md` §650. Avant d'y toucher :

- **une case qui porte un chiffre de la base est un `ChampChiffre`** (`src/components/atlas/ChampChiffre.tsx`) : elle relit « 30.00 » en « 30 » elle-même. Ne pas relire à l'entrée des données (état initial, retour d'action) : c'est ce qui s'oubliait ;
- **`largeurMinimum`** garde la place d'avant et grandit au-delà ; `null` laisse la mise en page décider (colonne du tableau, champ pleine largeur) ;
- **une case chiffrée de largeur fixe** se déclare dans `scripts/test-chiffre-dans-la-case.ts` (`CASES_FIXES`) avec le plus long chiffre qu'elle porte ; la suite mesure s'il y tient ;
- **le prix d'un tarif est un champ de texte** : `tarifs.ts` lit sa virgule (`prixLu`) et refuse un prix illisible.

## « AJOUTER » DANS LA CARTE, LES CASES DORÉES, « VALIDER » (7 décembre 2026) : CODÉ SUR LA BRANCHE DE SESSION, NI REGARDÉ NI ÉPROUVÉ EN NAVIGATEUR

`ARCHITECTURE.md` §675, `TODO.md`. Ses choix sur trois planches. Avant d'y toucher :

- **le moment se lit par `quandDesMoities`** (`src/lib/planning-jour.ts`) : deux cases, les deux font `journee`. Ne pas remettre de case cochée d'office (l'après-midi seul deviendrait une journée) ;
- **`CasesDuMoment.tsx` ne sert que la pose** (`quand-poser`). L'absence n'a pas bougé, sa décision après sa planche : la feuille des salariés garde `PisteAbsence`, « Absent ? » d'un artisan seul garde `BasculeDuMoment` (`quand-absent`). Ne pas les « harmoniser » ;
- **deux dessins de mots en or** : `MotAChoisir` (un moment retenu parmi trois, souligné) et `PrenomACocher` (des prénoms qu'on coche, « + Jean »). Ne pas les fondre ;
- **une seule liste d'attente** sous la recherche d'« Un client » (`en-attente`, lignes `data-qui`, `data-qui-morceau`, `data-qui-lien`, `data-qui-expire`). Les voies `voie-chantier` et `voie-expire` n'existent plus ;
- **« Annuler » referme tout**, et « Ajouter » ne devient plus « Fermer » ;
- **« Valider » (salariés) ne fait que replier** : les prénoms sont enregistrés à chaque toucher (`basculerEquipe`) ;
- **joué ici** : types, lint, et les contrôles sans navigateur (planning-jour vu rouge puis vert, code mort, couches, tirets, flèches, chartes, pansement, nom, boutons arrondis, mode d'emploi). **Pas joué** : les suites navigateur adaptées (`test-bloquer-sans-devis-e2e` surtout), et les écrans n'ont pas été regardés. Niveau 3 : batterie avec son « oui ».

## LA FRANCHISE DE TVA SANS TVA : LIVRÉE LE 7 DÉCEMBRE 2026, BATTERIE VERTE

`ARCHITECTURE.md` §648, `docs/lot-franchise-tva.md`. Sur `main`. Avant d'y toucher :

- **une seule question dit « sans TVA »** : `sansTva` (`src/lib/franchise-tva.ts`), vraie en sous-traitance ou en franchise. Ne pas tester `regimeTva === "franchise"` à côté pour décider d'un taux ;
- **la mécanique vit dans `src/server/repositories/pieces-sans-tva.ts`** (`poserLesTauxSansTva`, `rendreLesTaux`, `suivreLeRegime`) : `entreprises.ts` et `factures.ts` l'appellent. La remettre dans `factures.ts` crée un cycle avec `entreprises.ts` ;
- **sortir de la franchise ne se rejoue pas** : `suivreLeRegime` ne rend les taux qu'au vrai changement (`avant === "franchise"`) ;
- **`taux_avant_autoliquidation` sert aux deux raisons** d'être sans TVA ; elles ne se croisent jamais (la sous-traitance se refuse en franchise) ;
- **le papier** : `sansColonnesDeTva` retire « TVA % » et « TOTAL TTC » ; `sansTva` seul (la sous-traitance) les garde. Ne pas fondre les deux : la loi ne demande pas la même chose ;
- **ce qui l'éprouve** : `test-papier-franchise.ts` (sans base), `test-franchise-sans-tva-db.ts` et `test-migration-0215-base-habitee.ts`, tous vus rouges sur l'ancien code puis verts. Un devis en préparation doit réécrire son taux en se refaisant (`getOuCreerDevisBrouillon`) : c'est le défaut que la suite base a trouvé.

## LE COMPTE NEUF SANS PRIX INVENTÉ (6 décembre 2026) : LIVRÉ, BATTERIE VERTE

`ARCHITECTURE.md` §645, `docs/lot-compte-neuf-sans-prix-invente.md`. Avant d'y toucher :

- **aucun prix ne sort des `parametres_chiffrage`** dans la chaîne de la dictée : sans tarif ni grille, `origine: "aucun"` et le devis s'écrit « à chiffrer ». Ne pas rétablir un repli « calculé » : c'est ce qu'il a vu comme un prix inventé, deux fois (7 août, 6 décembre) ;
- **`mainOeuvreDictee` rend `tarif: null`** quand il a dicté jours et hommes sans prix du jour : tout appelant doit traiter ce cas (pas de carte de répartition, une ligne Main d'œuvre à chiffrer) ;
- **`lignesVendables` regroupe par travail, plus par nature** : un arbre par ligne, les accessoires sur le principal ;
- **batterie verte le 6 décembre 2026 (656/656 suites base, 229/229 suites navigateur, connexion derrière un proxy)**. Le cas entier est dans `test-main-oeuvre-dictee-db.ts`, « compte neuf, une journée à trois hommes » ;
- **le camion ne prend jamais de ligne** (`ARCHITECTURE.md` §647) : `materielDuDevis` le retire du matériel dicté pour les trois chemins du chiffrage à la fois. Ne pas le filtrer sur un seul : un camion « avec chauffeur » retirerait un homme à la main d'œuvre. Le broyeur garde sa ligne ;
- **l'invite d'extraction a une seconde exception** (ce qu'on enlève d'un arbre pendant sa taille est son détail). Toute retouche de cette règle se rejoue sur son espace : `npm run verifier:chaine-dictee`.

## LA CARTE « VOS PRIX » DE L'ACCUEIL (6 décembre 2026) : LIVRÉE, BATTERIE VERTE

Son idée et son oui du jour (`appli/soignee/vos-prix-a-l-accueil.html`). Lot à part, parti de `main`, niveau 3 (les prix). La règle et ses raisons : `ARCHITECTURE.md` §646. Réunie au lot du compte neuf pour une seule batterie, sur son accord : batterie verte le 6 décembre 2026 (656/656 suites base, 229/229 suites navigateur, connexion derrière un proxy), dont `test-prix-poses-db.ts` et `test-carte-vos-prix-e2e.ts`. Sur un compte neuf, `npm run voir -- /` doit montrer « Vos prix » au-dessus de la visite guidée, serrée à 12 px.

## LA DOUBLE VÉRIFICATION EST FACULTATIVE (6 décembre 2026)

Sa demande : elle ne s'allume que dans Réglages, Double vérification ; plus aucun compte n'est renvoyé vers un écran d'activation forcée. Ne pas la remettre obligatoire sans lui : `ARCHITECTURE.md` §644. L'écran `/double-verification` et `getCurrentCtxPourActiver` n'existent plus.

## L'ÉCRAN D'ERREUR DU GABARIT (6 décembre 2026) : SA PANNE N'EST PAS COMPRISE

**Vers 11 h le même jour, il est entré par l'icône, sans la page anglaise. Rien n'a été corrigé pour cela : à surveiller (`TODO.md`).**

`ARCHITECTURE.md` §642, `docs/lot-ecran-erreur-du-gabarit.md`. Sa panne (page anglaise sur son iPhone, depuis l'icône, dans Safari ET en navigation privée, donc sans compte connecté) n'est PAS comprise : elle ne se reproduit pas ici, même avec le moteur WebKit présenté en iPhone. Ce lot la rend lisible. **La suite : sa capture de l'écran « Une erreur », bloc « Détail ».** Le nom et le message disent le composant ; corriger alors à la racine, test rouge d'abord. Deux comptes d'essai existent sur app.cause.fr : edennature.contact+essai@gmail.com et +essai2, double vérification active (sa clé et son mot de passe ne sont PAS dans le dépôt). Pour reproduire une panne du gabarit dans un navigateur : la méthode de `test-ecran-erreur-global-e2e.ts`.

## LE SITE SUR CAUSE.FR (5 décembre 2026)

**Les pièges :** la source du site reste `appli/vente/cause-2-visite.html` ; `scripts/assembler-site.mjs` en tire le site à la racine (les pages de `vente/` y montent, la visite guidée les rejoint) et refuse un lien vers un fichier absent. Une page neuve du site s'ajoute à `PAGES` de l'assembleur ET aux `paths` de `deployer-site.yml`, sinon elle ne part pas. Les films se nomment dans le script (`"images/nov-film-" + nom`) : d'où le dossier `images` recopié entier. La politique de contenu de `docker/site/nginx.conf` refuse toute source extérieure : une police ou un script pris ailleurs n'y chargera pas. Pour regarder le site assemblé : `node scripts/assembler-site.mjs <dossier>`, puis un serveur de fichiers.

## LA FICHE DU REGISTRE DANS RÉGLAGES (5 décembre 2026)

`ARCHITECTURE.md` §640. Avant d'y toucher :

- **la carte est `AuRegistre`, commune à l'inscription et à Réglages** : ne pas la redessiner dans un écran. La fiche d'un client n'a plus de carte depuis le 30 décembre 2026 (`ARCHITECTURE.md` §794) : le SIRET y remplit les cases vides sans geste, avec « Annuler ». Réglages et la fiche d'un client demandent par la même mécanique (`useFicheDuRegistre`) : un changement du crochet se rejoue dans Réglages ;
- **rien ne s'écrit sans « Reprendre ces informations »**, sauf le numéro de TVA calculé quand la case est vide et l'entreprise assujettie ;
- **non joués ici** : l'écran lui-même (aucun serveur lancé, sur sa consigne) et la batterie. Aucune suite navigateur ne l'ouvre : le serveur de la batterie interrogerait le vrai registre. Joués : `test-registre-entreprises.ts` et les contrôles de forme.

## L'APERÇU DU DOSSIER AVEC DES LIGNES EN ATTENTE (4 décembre 2026)

`ARCHITECTURE.md` §639. Avant d'y toucher :

- **la composition ne refuse plus pour des lignes en attente** : elle les écarte et les compte (`enAttente`). Le refus vit dans `arreterLeDossier`, et nulle part ailleurs ;
- **le PDF lit `enAttente`** pour son titre et sa bande : un appel neuf à `composerDossierComptable` doit le passer (le type l'exige) ;
- **non joués** : la suite navigateur `test-dossiers-comptables-e2e.ts` (son nouveau cas « Voir le dossier » tant qu'une ligne attend) et la batterie, sur sa consigne. Joués ici : `test-dossiers-comptables-db.ts` (rouge avec l'ancien code, puis 18 sur 18) et `test-dossier-comptable-pdf.ts` (25 sur 25).
## LE DÉPLOIEMENT SCALEWAY (4 décembre 2026) : CODÉ, INERTE TANT QUE SES VARIABLES NE SONT PAS POSÉES

`ARCHITECTURE.md` §637 et §638, `docs/lot-deploiement-scaleway.md`. Ce qu'il faut savoir avant d'y toucher :

- **ne jamais faire renvoyer le journal du migrateur au workflow** : le dépôt est public, ses journaux aussi ;
- **la vérification exige `ready`** ; `live` répond 200 même sur une configuration fausse ;
- **la région ne s'écrit nulle part en dur** : `SCW_REGION` (variable GitHub, obligatoire, sans valeur par défaut) ; la pile est à Amsterdam depuis le 5 décembre 2026, Paris étant fermé aux bases gérées ;
- **une seule bascule, `scripts/deployer-scaleway.mjs`** : le workflow et le retour arrière l'appellent, ne pas réécrire l'appel à l'API dans un YAML ;
- **jamais de `GRANT … ON ALL TABLES` à `atlas_app` dans l'amorçage** (`scripts/_amorcer-base.mjs`) : rejoué à chaque déploiement, il rouvrirait ce que des migrations ferment (0064, `users`). Les droits par défaut suffisent, `scripts/test-amorcer-base-scaleway.ts` compare chaque table à la CI ;
- **connexion et usage du schéma se VÉRIFIENT, ils ne se posent pas** : Scaleway interdit `GRANT CONNECT`, et PostgreSQL n'en fait qu'un avertissement ;
- **éprouver en local** : `npx tsx scripts/test-deployer-scaleway.ts` (fausse API Scaleway), et l'image elle-même par `docker build` ; sur ce poste, le mandataire intercepte le HTTPS, et `npm ci` dans l'image a besoin de son certificat (copie locale du Dockerfile, jamais dans le fichier du dépôt).

## LE LIMITEUR DE DÉBIT EN PRODUCTION : POSTGRESQL (4 décembre 2026)

`ARCHITECTURE.md` §636. Ce qu'il faut savoir avant d'y toucher :

- **en production, `getMagasin` rend toujours `MagasinLimitePostgres`**, même avec `REDIS_URL` : ne pas remettre « Redis s'il est là », son espace éprouverait alors un autre chemin que Scaleway ;
- **le compteur tient en UNE requête** (`INCREMENTER`) : la couper en lecture puis écriture perd des essais, et `test-limite-postgres-db.ts` rougit (rafale sur une clé qui existe déjà) ;
- **`limites_debit` est UNLOGGED** : vidée après un arrêt brutal de la base, c'est voulu ;
- **une table de plus à vider** : le seed, `_test-db.ts` et le lanceur des suites navigateur la nomment. Un seuil neuf n'a plus besoin d'être ajouté au ménage des suites navigateur.

## MES PRIX ET LE CATALOGUE (30 novembre 2026) : CODÉS, PAS ENCORE SUR `main`

**Le retrait ne s'écrit plus au geste.** Sur Mes prix comme sur le catalogue, retirer un travail, une tranche ou un
mot passe par `useRetraits` : l'action serveur part à la fermeture du tiroir. Une suite qui recharge juste après
« Retirer » mesure une course : elle attend d'abord `.atlas-tiroir[data-ouvert='oui']` détaché. **Le décompte
global « N cases remplies sur 82 » n'existe plus** : une suite lit celui de la rangée (« 1 prix sur 8 »,
« Aucun prix ») ou compte les cases peintes (`test-cases-reglables-e2e.ts`, `axesVus`).

## L'ESSAI AVEC LA CARTE (24 novembre 2026)

`ARCHITECTURE.md` §618. Ce qu'il faut savoir avant d'y toucher :

- **la fermeture vit dans `garderLaPage`** (`OUVERTS_SANS_CARTE`) ; un écran neuf qui doit s'ouvrir avant la carte s'y ajoute, sinon il renvoie à `/essai` ;
- **un seul paiement, `sabonnerAction`** : il pose la carte avec l'essai tant que `doitPoserSaCarte`. Ne pas écrire une seconde action pour `/essai` ;
- **le crochet ne crée pas d'abonnement inconnu**, et c'est voulu (migration 0084) : c'est `session_de_carte`, relue par `/essai` et par l'action, qui rattrape l'onglet fermé après la carte ;
- **`carte_requise` ne se remet jamais à faux** : c'est l'abonnement chez le prestataire qui ouvre.

## LE PLAN D'ARROSAGE ET SES SIX CORRECTIONS DU 23 NOVEMBRE

`ARCHITECTURE.md` §616. Ce qu'il faut savoir avant d'y toucher :

- **la recherche (`chercherUnPlan`) juge chaque pression deux fois**, remplie et partagée en parts égales, et retient le plan partagé : c'est lui qui se pose. Le tableau « essayé et retiré » de §616 dit ce qui a déjà échoué ;
- **`avecLaPression`** : le moins de vannes, et une vanne de plus dès qu'elle donne 0,1 bar au dernier arroseur. Le retirer remet son 16 × 10 et 8 × 8 en 2 vannes de 5000 Plus, qu'il a refusées ;
- **`seLeve` prend le minimum de la fiche, comme Rain Bird** (1,7 bar pour la 3504 et la 5000 Plus) : une marge de 0,3 bar a été posée puis retirée le même soir, ne pas la remettre sans lui (`.claude/rules/arrosage.md`) ;
- **`ficheNourrice` est la fiche d'UNE nourrice**, lue par la 3D et la vue éclatée ; les listes lisent `fichesNourrices`, qui en compose deux au-delà de six voies ; le partage vit dans `partageDesNourrices`, et l'écran (`composerLesNourrices`), la 3D (`nourrice-3d/deux-nourrices.js`) et le PDF le lisent ;
- **`aCote` reste hors de `composition.js`** : l'empreinte des photos du PDF lit ce fichier, et l'y remettre périme les photos sans qu'aucune pièce ait changé ;
- **le tracé** : un segment déjà creusé coûte son PE moins un millième (`DEPARTAGE`), jamais zéro ;
- **on ne fusionne pas la branche d'une autre session**, même quand elle a l'air d'attendre sa batterie : la session Rain Bird attendait sur un « Non, attends » du patron, et sa fusion ici a cassé la publication des planches jusqu'à `e1225b7`.
## LE RÉDUCTEUR NICKELÉ DE LA NOURRICE EN 3D (30 novembre 2026) : DANS L'APPLI

`ARCHITECTURE.md` §619 et §620. Ce qu'il faut savoir avant d'y toucher :

- **la pièce est sous la clé du noir** (`regulateur-ff34`, dans `nourrice-3d/pieces/vanne-regulateur.js`) : des dossiers enregistrés la portent, elle ne se renomme pas ;
- **retoucher une pièce de `nourrice-3d/pieces/` périme les photos de l'éclaté du PDF** : `npx tsx scripts/rendre-nourrice-eclatee.mts`, puis commiter les 27 photos, `places.json` et `empreinte.json` (`test-pdf-du-plan-arrosage.ts` rougit sinon) ;
- **les 32 mm sur plats sont sa mesure** (`DEMI`, 30 novembre 2026) : c'est l'échelle de toute la pièce ; la changer demande de rendre les photos de l'éclaté ;
- **la planche du réducteur ouvre la nourrice de l'appli** (`ouvrirNourrice`) et pose elle-même « La pièce seule » dans la scène : une retouche de `S.poser` ou de `S.regarder` la concerne ;
- **la scène décide seule si l'appareil photo a bougé** (`aBouge`, `scene.js`) : ne pas rebrancher le redessin sur le « change » des commandes de three, qui le dit à tort sur certains cadrages ;
- **la photo du dessin de repli est couchée** (l'entrée à droite) : `COLONNE` la redresse par ses deux bouts ; une autre photo demande de relever les deux bouts de nouveau ;
- **la démonstration du site** (`appli/vente/demo/`) se rebâtit par `npx tsx appli/scripts/demo-outils/construire.ts` quand l'écran du plan change. Ce lot n'a repris que `arrosage.*` : la reconstruction déplaçait aussi `diagnostic.*` et `fiches.*` (des classes nées depuis sur `main`), hors de ce lot.

## LE JOURNAL DES PAIEMENTS (30 novembre 2026) : CODÉ, PAS ENCORE SUR `main`

**Avant d'y toucher** : lire `ARCHITECTURE.md` §624. Trois pièges. **Le contenu chaîné est figé** (`v_contenu` dans `drizzle/0202_journal_des_paiements.sql`) : un champ ajouté ou reformaté casse toutes les empreintes déjà écrites ; un champ neuf se chaîne dans une migration qui le dit, à partir d'un rang donné. **L'application ne peut pas écrire le journal** : n'y ajoutez pas de fonction qui l'écrive, c'est le déclencheur qui le fait. **Un DELETE sans contexte d'une table de paiements échoue désormais** (le journal ne peut pas écrire hors d'une entreprise), sauf quand l'entreprise elle-même est effacée : une migration qui retire des paiements boucle par entreprise.

## QUI SOMMES-NOUS, EN MOUVEMENT : TROIS AUTRES FORMES (29 novembre 2026)

`appli/vente/qui-sommes-nous-2.html`, à côté de la première, qui ne bouge pas. **Avant d'y toucher** : la 3D est un module (`<script type="module">` en bas de page, carte d'import vers `../vendor/three`), chargé seulement quand la forme « le chantier » se montre ; elle écoute deux événements du script classique, `forme` et `etape`, et chaque étape fixe une heure de la journée et une place de caméra (`ETATS`, `JOURNEE`) vers lesquelles la scène glisse dans le temps, jamais au pas du doigt. Avec le mouvement, les cartes du fil sont cachées et copiées en sous-titres dans la scène. **Le piège payé ici** : une règle CSS qui vise `[pathLength]` sous un parent dont la classe change ne s'applique pas dans Chrome (l'attribut à majuscule n'entre pas dans son invalidation), et le plan restait à moitié vide alors que `matches()` disait vrai ; les traits du plan portent donc la classe `t`. Le plan est un SVG écrit une fois pour toutes (houppiers festonnés calculés hors de la page) : le retoucher se fait dans le SVG.

## LE DOSSIER DU COMPTABLE EN TROIS FICHIERS (25 novembre 2026)

**Avant d'y toucher** : lire `ARCHITECTURE.md` §611. Quatre pièges. **Un chiffre se change dans le modèle, jamais dans un fichier** : `src/lib/dossier-du-comptable.ts` calcule, le PDF, l'Excel et le FEC écrivent. **Le FEC d'import ne prend jamais le nom du FEC légal** (`nomDuFec`, `test-dossier-trois-fichiers.ts` le refuse). **La photo d'un ticket est rangée deux fois** : `photo_cle` l'originale, `photo_nette_cle` le ticket nettoyé ; ne plus jamais remplacer l'une par l'autre. **Le ticket se recadre par une seule règle** (`redresser-ticket.ts`), celle que sa planche a éprouvée sur sa vraie photo : la retoucher, c'est la confronter de nouveau à `appli/soignee/ticket-sur-le-genou.jpg` dans un navigateur, en plus de `test-redresser-ticket.ts`. **La prise d'un ticket passe par un seul crochet** (`usePriseDuTicket`, `ARCHITECTURE.md` §621, revu au §744) : une troisième porte qui photographie un ticket le prend aussi, sans quoi elle n'aurait ni le scan automatique, ni les coins, ni la reprise d'une photo floue. Une photo fabriquée pour une suite se prend dans `scripts/_photo-de-ticket.ts` : une raie tous les 36 pixels passe pour floue. **Les espèces du FEC** (`ARCHITECTURE.md` §622) : la part de TVA d'un paiement se calcule par `tvaDuPaiement` pour un virement comme pour des espèces, jamais à côté ; et une liste de réponses ne se recopie pas (« Mon année » lit `MOTIFS_RECUS`).

## LA PAGE « QUI SOMMES-NOUS » DU SITE : TROIS FORMES, PAS ENCORE CHOISIE (24 novembre 2026)

`appli/vente/qui-sommes-nous.html`, une planche. **Avant d'y toucher** : les trois formes vivent dans trois `<main data-forme>` d'un seul fichier, le bandeau noir en montre une et cache les autres (`hidden`) ; un élément d'une forme cachée n'entre jamais dans l'écran, il attend qu'on la montre. Le monde, la barre, le menu et le pied sont recopiés du site retenu (`cause-2-visite.html`) : une retouche du site ne s'y reporte pas toute seule. Les traits dessinés (outils, signature) partent de `stroke-dasharray:1 2` et d'un décalage de 1,02, jamais de 1 : un trait de longueur nulle garde ses bouts arrondis et se peignait en points. Les relevés du détecteur Impeccable propres au monde du site y sont acceptés comme sur le site (`.impeccable/config.json`). Ce qui l'attend : `TODO.md`, en tête.

## LES TURBINES AUX ÉCARTEMENTS DE RAIN BIRD (22 novembre 2026)

**Avant de toucher à la pose d'une zone** : lire `ARCHITECTURE.md` §609. Une turbine passe par `poseRainBird` (carré 1,1 × la portée, ou rectangle 1,2 × et 1,0 ×, sans vent), une tuyère par l'ancienne recherche à 80 %. Ne pas remettre les tuyères sous Rain Bird : il l'a refusé (« Mes 7 en quinconce »). Les instantanés `appli/arrosage-*-calcul.js` des planches ne sont pas reconstruits.

## LA NOURRICE EN 3D DANS L'APPLI ET SUR LE SITE (22 novembre 2026) : SUR `main`

**Avant d'y toucher** : lire `ARCHITECTURE.md` §601, et §607 pour les repères (numéros, R1, la flèche) et « Voir ». Les repères se retouchent dans `appli/nourrice-3d/reperes.js`, et `scripts/test-numeros-nourrice-3d.ts` doit rester vert : c'est lui qui garantit que le 4 de la 3D est le 4 de la légende. La 3D se retouche dans `appli/nourrice-3d/`, jamais ailleurs : la planche, le site et l'écran du plan l'importent. **`three` bouge partout à la fois** (`package.json` et `appli/vendor/three/`). Les films du site filment la démonstration des outils : après toute retouche de l'écran du plan, `npx tsx appli/scripts/demo-outils/construire.ts`, puis retourner les films concernés (`node appli/scripts/film-outils.cjs appli/vente/images --film <nom>`). La démonstration vise l'éclairage de la 3D par son chemin publié (`PHOTOS` dans `construire.ts`).

## LA NOURRICE EN 3D RÉALISTE (22 novembre 2026) : UNE PLANCHE, PAS ENCORE VUE PAR LUI

`appli/arrosage-nourrice-3d.html` et `appli/nourrice-3d/`. Pour y toucher : lire `ARCHITECTURE.md` §600 (le contrat des bouts, le sens d'un profil, la mesure). Une pièce neuve se pose dans `pieces/`, déclare ses bouts, et s'inscrit dans `pieces/index.js` et dans l'ordre des colonnes de `composition.js`. Rien ne se pose à l'oeil. Le rendu se regarde dans Chromium sans écran (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`), une demi-seconde par image : la fluidité ne s'y juge pas.

## LE DÉBUT DE LA VISITE GUIDÉE : DEUX PROPOSITIONS (21 novembre 2026), PAS ENCORE CHOISIES

Deux sessions ont reçu la même demande et y ont répondu : `appli/visite-guidee-le-debut.html` et `appli/visite-guidee-le-debut-2.html`. **Tant qu'il n'a pas choisi, on ne porte rien sur la visite entière et l'on ne retouche pas la planche de l'autre.** Pour la seconde, **avant d'y toucher** : le guide se retouche dans `appli/scripts/visite-le-debut-2/` (ses sources, l'assembleur, le parcours au doigt dans dix cas, et `appli/scripts/visite-le-debut-2/LISEZ-MOI.md`), jamais dans la planche, qui se recompose ; une étape porte `cible` (ce qu'on touche, l'anneau), `regard` (ce qu'on lit, surligné), `avec` (ce qui doit tenir à l'écran) et `memePage` (un onglet ne remonte pas la page) ; les écrans figés ont `pointer-events: none`, donc tout appui arrive sur la page et se lit par ses coordonnées, au doigt (`pointerdown` puis `pointerup`), jamais au clic, que Safari n'envoie pas hors d'un bouton ; `zone()` décide par la géométrie où la bulle gêne, pas par la largeur de l'écran. Safari d'iPhone n'a pas pu être joué ici (Chromium seul). **Avant d'ouvrir un lot né d'un message qu'il a pu envoyer à plusieurs sessions, refaire `git fetch origin main` en cours de route** : la première proposition est arrivée sur `main` vingt-cinq minutes après le début de la seconde. `TODO.md`.

## LES DOSSIERS DU PLAN D'ARROSAGE (21 novembre 2026) : CODÉS

`ARCHITECTURE.md` §599 dit ce qui tient quoi. **Avant d'y toucher, quatre pièges.** Le serveur ne croit pas le plan de l'écran : il refait le plan depuis la saisie et compare `empreinteDuPlan`, qui ne lit que le discret (lignes au centième, réseaux, têtes) parce que `Math.pow` diffère d'un moteur à l'autre ; un champ ajouté au calcul qui change la liste change donc l'empreinte, et c'est voulu. Le PDF trace le dessin de `PlanDessine` : `donnees-du-pdf.ts` (couche app) le parcourt, `svg-vers-pdf.ts` le trace, et un élément SVG nouveau dans `PlanDessine` fait rougir `test-pdf-du-plan-arrosage.ts` tant que le traceur ne le connaît pas (c'est voulu : sinon un trait manque en silence). Sur un plan revu, seuls les blocs qui modifient sont `inert` : un geste posé dans un ancêtre inerte ne répond plus du tout, « Reprendre dans l'outil » l'a payé. Supprimer un dossier le retire du journal de navigation, lui et ses plans, sinon la flèche y ramène. Chaque page du PDF numérote ses pièces (§606) : une photo neuve posée sur une page doit recevoir sa pastille (`pastillesDuCoin`), sinon le contrôle rougit, et un maillon neuf de la chaîne doit déclarer ses `refs`. La page de la nourrice du PDF pose une PHOTO de l'éclaté 3D (§605) : une pièce changée dans `appli/nourrice-3d/` fait rougir `test-pdf-du-plan-arrosage.ts`, et `npx tsx scripts/rendre-nourrice-eclatee.mts` refait les 27 photos (deux minutes, sans le port 3000 ni la base). Ce que l'IA avait lu suit chaque zone dans `luSurLaPhoto` (§604) : un chemin neuf qui recrée une zone au lieu de la recopier doit le garder, sinon « Voir la saisie » se tait. Le mot « nourrice » et les losanges proches du regard se posent par `placeDuMotNourrice` et `degagerLesLosanges` (§603) : un trait ou un symbole neuf dans `PlanDessine.tsx` doit entrer dans leurs obstacles, et ses mesures dans `EPAISSEURS`, sinon le mot peut retomber dessus. La page d'un réseau du PDF se dispose par `disposerLeMilieu` (pure) : toucher à la taille d'une vignette ou à la place d'une pièce sans y toucher fait rougir `test-pdf-du-plan-arrosage.ts`, qui replace les vignettes lui-même. Les suites : `test-plan-enregistre.ts`, `test-dossiers-arrosage-db.ts`, `test-pdf-du-plan-arrosage.ts` (`--images <dossier>` rend les pages), `test-dossiers-arrosage-e2e.ts`. La planche se refait par `appli/scripts/dossiers-arrosage/`.

## LA PAGE DES OUTILS DU SITE, REPRISE DANS L'ESPRIT DU SITE (21 novembre 2026) : UNE PLANCHE, VUE PAR LUI, RETOUCHÉE DEUX FOIS LE JOUR MÊME

**Ses trois demandes suivantes, sur le diagnostic, faites aussi le 21** : la licence de la photo n'est plus sous le téléphone, les captures figées sont parties, et un film montre un dossier créé pour y ranger la maladie. **Trois choses à savoir avant d'y retoucher.** La photo de la feuille est sous licence CC BY : son crédit ne se supprime pas, il a déménagé dans `appli/vente/mentions-legales-cause.html` (« Crédits »), et un contrôle le tient ; le retirer demande une autre photo. Les dossiers du diagnostic NE SONT PAS CODÉS : le film est tourné sur sa planche `appli/soignee/diagnostic-dossiers.html`, à laquelle il n'a pas répondu par écrit. Et cette planche montre l'oïdium du chêne alors qu'il veut le peuplier seul en exemple : le récit du film (`film-outils.cjs`) dit comment il s'en tient à ce qui vaut pour toute fiche, et refuse de tourner sinon. Ce qui lui revient est dans `TODO.md`. **Et la publication de ce lot a buté une demi-heure sur GitHub Pages** : un déploiement en échec ne se relance pas par « Re-run failed jobs » (chaque relance ajoute un artefact en double, et annule la publication neuve d'une autre session) ; on en lance une neuve sur `main`. Le détail et les deux messages d'erreur sont dans `TODO.md`, à la fin de l'entrée de la page des outils.

**Sa seule demande en la voyant, le 21** : le film des turbines doit montrer le réseau entier, une pièce touchée, supprimée, puis grisée et barrée. Fait le jour même : le film `outils-turbines` est retourné, et la pièce supprimée se voit de près sous lui (`outils-piece-supprimee.jpg`). **Pour retourner UN film** : `node appli/scripts/film-outils.cjs appli/vente/images --film <nom>` ; les films d'avant jouent leurs gestes sans être photographiés, parce que chacun part de l'état que les précédents laissent (le réseau 1 en Ø32, donc huit turbines sur un seul réseau). **Pour un gros plan net** : un récit `grosPlan`, joué par `--images` sur un écran peint deux fois plus fin ; ne pas demander une capture plus fine au navigateur par une seconde session de pilotage, elle défait la finesse de l'écran des films (essayé le 21).

`appli/vente/outils.html`, refaite en place sur sa demande du 20 au soir (*« dans le même esprit que ce qu'on a fait sur notre site internet »*) : une histoire par outil dans une seule bande, la scène puis ses films. Rien dans `src/`, aucun prix changé, un seul film retourné (le réseau entier). **Avant d'y toucher** : les trois scènes du haut se jouent UNE fois et vont au bout (`uneFois`), seuls les films se rejouent (`scene`) ; la carte des deux réseaux et la nourrice sont des découpes, en feuille de style, d'une capture entière, à remesurer si `film-outils.cjs --images` rend une autre taille (les chiffres sont en tête de la page et dans `TODO.md`). **Le piège qui a caché le défaut** : on regardait chaque scène arrêté devant elle ; en descendant sans s'arrêter, la carte du réseau ne sortait jamais. Un contrôle d'une scène la TRAVERSE, comme `appli/tests/e2e.js` le fait maintenant, et **doucement quand il juge un ordre** : d'un grand pas, deux éléments entrent dans le même rendu et l'ordre fautif ne se montre pas (à 120 px par pas, la carte du réseau 2 écrite avant la 1 passait au vert ; à 30 px elle rougit). Relue à froid le jour même par un second regard, sur des captures de la page finie : cinq retouches, dites en tête de la page. Ce qui a été décidé sans lui est dans `TODO.md`, avec un défaut de la vérification du site en ligne vu en livrant (un 503 de passage la fait rougir). Pas regardé sur Safari.

## LA MAIN D'ŒUVRE DE SON ÉQUIPE N'A QU'UNE FORME PAR TVA (20 novembre 2026), SUR `main`

**Remplacé le 25 décembre 2026** par « Toute sa main d'œuvre s'additionne » (en tête) ; ses fonctions sont parties.

La part de son équipe se reconnaît à ses jours d'homme (`partDeSonEquipe`) ; poser son équipe la fait sortir des travaux que l'écran désigne (`travauxDeSaTva`), dans la même transaction que la ligne (`poserLaLigneDeSonEquipe`, qui emploie `insererLigne` et `reecrireLigne`). `ligneDejaAuDetail` prend la ligne visée entière. Répartie, la feuille se rouvre sur ses travaux (`equipeDeSesParts`). `ARCHITECTURE.md` §596.

## SES RÉPONSES À LA GRILLE SOUS LE TRAVAIL (20 novembre 2026), SUR `main`

`reponsesSousLesLignes` (pur) assemble `liensDesLignesDuChantier` et `listerPrestationsDuDevis` dans la page du devis ; `ReponsesSousLeTravail` les montre sous la description. `mesureLisible` est la seule phrase d'une mesure. Plus rien ne s'écrit dans le libellé (`libelleEnrichi` est parti), 0192 nettoie ceux d'avant ; `debutsDUnLibelleEnrichi` et l'effacement de `libelleClient` restent jusqu'à ce que 0192 soit passée chez lui. `ARCHITECTURE.md` §597 et §598.

## LA FEUILLE « MAIN D'ŒUVRE » CHANGE LA LIGNE DE SON ÉQUIPE SUR `main` (20 novembre 2026)

**Remplacé le 25 décembre 2026** par « Toute sa main d'œuvre s'additionne » (en tête) ; `estLaLigneDeSonEquipe` est partie.

Une ligne de son équipe se reconnaît à `main_doeuvre` et à « jour/homme » (`estLaLigneDeSonEquipe`), jamais à son libellé. L'écran désigne celle de la TVA où il a appuyé ; `poserLaMainDoeuvreDeLaFeuille` la revérifie et la change, ou ajoute. Les hommes vivent dans `lignes_prix.hommes_main_doeuvre` (migration 0187) et ne passent que par le paramètre `duServeur` de `modifierLignePrix`. Deux rencontres restent ouvertes (répartir deux fois, rejeu de la dictée) : `TODO.md`. `ARCHITECTURE.md` §591.
## LES OUTILS DE PAYSAGE EN MODULE, ARTISAN POUR UNE SEULE PERSONNE, UN PLAN ET UN DIAGNOSTIC OFFERTS : CODÉ, PAS SUR `main` (19 novembre 2026)

Sur la branche `claude/happy-cannon-2rci5s`, sur ses planches choisies (`appli/soignee/abonnement-module-paysage.html`, « A, trois lignes, en doré » ; `appli/soignee/paysage-plan-offert.html`). Les outils de paysage (arrosage, diagnostic, fiches de chantier) s'ajoutent à n'importe quelle formule pour 6 € HT par mois, 60 € à l'année ; Entreprise et Illimité ne les comprennent plus ; Artisan est un seul accès, salariés compris ; un plan d'arrosage et un diagnostic sont offerts une fois par entreprise, essai compris. Migration 0187 (expand), `ARCHITECTURE.md` §617, `docs/abonnement-module-paysage.md`. **Niveau 3 (argent, migration) : la batterie n'est pas jouée, à sa demande (« code mais pas de batterie »).** Les contrôles purs, le faux prestataire et la suite base des offres sont verts ; les écrans ont été regardés. Restent sa batterie, la version 4 des conditions générales (sa décision), et le premier essai avec une vraie clé de paiement.

**Pour reprendre :** la batterie (`npm run verifier:avant-livraison`, une fois son « oui » reçu, en tâche suivie, `CLAUDE.md` §5), puis `main`. Les suites qui comptent : `test-abonnements.ts` (la règle), `test-paiement-stripe.ts` (un seul prix formule et outils), `test-offres-prises-db.ts`, `test-abonnement-db.ts` et `test-essai-lecture-seule-db.ts` (ces deux-là vident la base : pas sans son accord). **Pas vérifiable ici** : un vrai paiement avec les outils (aucun compte Stripe), la lecture d'un croquis ou d'une plante (aucune clé de vision) ; à jouer sur son espace.

## DEUX DÉFAUTS CORRIGÉS, SUR `main` (19 novembre 2026)

Le PDF du retour d'intervention appelait « Mr. » chaque cliente : la civilité se fige désormais avec le nom à l'envoi (migration 0185, `ARCHITECTURE.md` §589). Depuis le 27 décembre 2026, tout son en-tête se fige aussi à l'envoi (migration 0267, `enTeteDuRetour`, `ARCHITECTURE.md` §775) : sa page et son PDF ne relisent plus ni l'entreprise ni la fiche du client. Un compte créé par l'inscription ne pouvait faire ni devis, ni facture, ni avoir, faute de compteur de numéros : toute entreprise neuve passe par `poserLEntrepriseNeuve`, et la migration 0186 pose le compteur aux comptes déjà inscrits (§590). Une seule batterie pour les deux, sur sa demande, verte.

## LA DÉSIGNATION NE PORTE NI SES RÉPONSES À LA GRILLE NI PARENTHÈSES (19 novembre 2026), SUR `main`

Ses réponses « Avant de chiffrer » (façon d'abattre, diamètre) restent écrites dans le libellé en base, parce que les moteurs y relisent le diamètre ; `libelleClient` les retire de ce que le client lit, nom choisi par lui compris (`methodeLibelle`, lu dans ses grilles). Cette écriture puis effacement est une dette : ranger ses réponses dans leurs colonnes seules la supprimerait (proposé le 19 novembre, sans réponse encore). `ARCHITECTURE.md` §588.

## « J'AI ENCORE LE DÉFAUT D'AVANT » : LIRE D'ABORD QUEL CODE SON ESPACE SERT (18 novembre 2026)

Son devis « Main d'œuvre : abattage…, taille… » sur une seule case venait du code du 9 novembre au matin : §579 l'a corrigé le soir même, et son espace servait encore `d673dbb`, son rallumage ne l'ayant pas avancé. Devant un défaut déjà corrigé, la ligne « Code SERVI » de sa fiche (issue n° 47) se compare au commit de la correction (`git merge-base --is-ancestor <correction> <servi>`) AVANT de chercher dans le produit. Depuis §587, la ligne « Dernière m.à.j. » dit pourquoi une mise à jour a refusé, allumage compris. Ce qui reste : `TODO.md`, en tête.

## LA SIGNATURE DU CLIENT, DEVIS, CONTRAT ET FICHE D'ENTRETIEN : SUR `main` (18 novembre 2026)

Ses deux planches du 17, approuvées le 18. Le client signe au doigt avant « J'accepte ce devis » (obligatoire) et sa signature remplit l'encadré du devis recomposé, rangé à côté de celui de l'envoi ; la fiche d'entretien se signe sur place, jamais obligatoire. `ARCHITECTURE.md` §584, migrations 0182 et 0183. Sa planche B, choisie le 18 : la toile du devis et du contrat d'entretien est dans une feuille, la page tient sur un écran (migration 0184 pour le contrat). Batterie de niveau 3 verte le 18 (605 suites base, 217 navigateur, connexion derrière un proxy), puis `main`. Les suites qui acceptaient un devis signent maintenant par le vrai geste (`scripts/_signer-au-doigt.ts`).

## L'APPLICATION S'APPELLE CAUSE (17 novembre 2026)

Tout texte neuf écrit **Cause**, jamais Atlas. Les noms internes (`atlas_app`, `data-atlas`, `ATLAS_*`, préfixe `atlas-` des rendez-vous) ne se renomment pas : `ARCHITECTURE.md` §581 dit pourquoi.

**L'icône est le C** (18 novembre 2026) : une seule source, `public/icone-source.svg`, dont le dessin doit tenir dans le cercle central de 80 % ; `npm run icones` refait tout, favicon compris (`ARCHITECTURE.md` §586).

**À lire en premier, dans une nouvelle conversation.** Ce fichier suppose que
vous ne savez rien de ce qui précède — c'est exactement le cas de figure qu'il
sert.

**Point de reprise :** 2026-11-18 · `main` : Face ID passe à `@simplewebauthn` 13.3.3, les clés déjà enregistrées gardées (`ARCHITECTURE.md` §583), batterie verte ; reste à l'essayer sur son téléphone. Son `npm ci` refusait le dépôt : réparé par une dérogation limitée à next-auth, et `test-dependances-installables.ts` refait désormais l'installation depuis zéro dans `npm test` (§585). Avant, le 17 novembre : la fiche ouverte et Composer ma fiche en A, et « Votre dictée » enlevée de la fiche client, en une seule batterie (niveau 3). Avant, le 16 novembre : la fiche de chantier soignée, D et B (niveau 2 vert). Avant, le 9 novembre : la main d'œuvre « sur une
ligne », chaque travail à son prix (`ARCHITECTURE.md` §579), batterie verte
(217 suites navigateur sur 217). La croix de la carte en mode « ligne » :
planche choisie le 17 novembre, sur `main` le 18 (le prix du travail à sa
place, `ARCHITECTURE.md` §579). Reste l'origine de « frêne oxyphylle ».
Avant : sur `main`, la batterie commune du 8 novembre
(`docs/batterie-commune-8-novembre.md`).
(l'historique fait foi : `git log --oneline -20`)

---
## L'ICÔNE DE CAUSE (17 novembre 2026) : TROIS PLANCHES, EN ATTENTE D'UNE LETTRE ET D'UN FOND

`appli/icone-de-cause.html` (A, B, C, une autre session), `appli/icone-de-cause-2.html` (les mêmes et D à G, sur un bureau de téléphone à taille réelle), puis `appli/icone-de-cause-3.html`. **Il a jugé les lettres « hyper basiques »** et veut un dessin qui se retient : la troisième planche porte trois images sans lettre (le rouge-gorge H, le casque I, la rosace J), chacune sur trois fonds. C'est elle qui attend sa réponse.

**Les pièges :**

- **La troisième planche RECOPIE le banc d'essai de la deuxième** (le bureau, les voisines, les réglages, l'appli qui s'ouvre). Un défaut corrigé dans l'une se corrige dans l'autre ; le contrôle de `appli/tests/e2e.js` joue les mêmes gestes sur les deux (`PLANCHES_D_ICONE`).
- **Dans la troisième, « fond » veut dire le fond de l'ICÔNE** (vert, or, crème, `data-fond`), et le fond d'écran du téléphone s'appelle `papier` (`data-papier`). Dans la deuxième, `data-fond` est encore le fond d'écran.
- **Un dessin dit ses couleurs fond par fond** (`teintes`) : sur le crème, l'or ne tient pas seul (1,6 pour 1), la forme y passe au vert.
- **Trois couleurs de dessin ne se changent pas sans relire l'en-tête de la troisième planche** : la gorge du rouge-gorge est ROUGE (`#E4572E`, la seule couleur hors de sa charte ; en or, l'oiseau rond devenait un poussin) ; la rosace n'est JAMAIS verte sur un fond clair (verte dans un cercle vert sur du blanc, c'est le « Sole delle Alpi », l'emblème de la Lega italienne) ; le casque n'est JAMAIS vert (un casque militaire). Sur fond or ou crème, casque et rosace restent dorés sur un rond vert (`medaillon`, `rond`).
- **Le choix se dit par le nom du dessin** (« Je prends le casque »), pas par sa lettre : un I en bâton se lit comme un l ou un 1. Les lettres restent dans la barre, en serif.
- **Il a cité l'icône de Claude et celle de ChatGPT comme exemples de ce qui claque.** Ce sont des exemples, pas des modèles : tout éclat de rayons et tout entrelacs proche ont été écartés pour ne pas les copier.

- **Les lettres ne bougent jamais.** A, B, C sont la première planche, D à G la deuxième, H à J la troisième. Une proposition de plus prend la lettre suivante (K) ; une proposition retirée laisse sa lettre vide. Il répond par une lettre, et elle doit vouloir dire la même chose sur les deux pages.
- **A, B et C sont une COPIE** des dessins de la première planche (l'objet `CAUSE` du script). Si la première change, la seconde ne suit pas : les deux se retouchent ensemble.
- **Android se montre comme `scripts/generer-icones.mjs` le fabrique**, pas comme un simple rond rogné : le dessin réduit à 60 % sur son fond étendu, dont le rond garde 80 %. D'où le `scale(.75)` de la fonction `image` de la planche. Un dessin qui va jusqu'aux bords (la carte, la feuille de notes des voisines) porte `plein` et se rogne sans se réduire.
- **`FOND` est écrit en dur en crème dans `scripts/generer-icones.mjs`.** Une icône au fond coloré (B, D, E, F) sortirait sur Android en carré de couleur dans un rond crème. À corriger à l'installation, pas avant (`TODO.md`).
- **Une icône se juge à 60, 29 et 16 px, parmi des voisines de couleur.** Quatre idées ont été écartées à cette épreuve alors qu'elles tenaient en grand (l'en-tête de la planche les nomme) : ne pas les reproposer sans les avoir regardées à ces tailles.
- **Safari n'a pas été regardé.** L'appli s'ouvre depuis l'icône par un rognage animé (`clip-path`), le geste le plus fragile hors de Chromium.
- **Le contrôle de `appli/tests/e2e.js` lit ce qui est PEINT** (le dessin posé, la forme, le fond, le filtre), jamais une classe. Il barre la publication de toutes les planches : s'il rougit, c'est la planche qui se corrige.
- **« Revenir au bureau » se place d'après ce qui se VOIT**, pas d'après le bas du cadre : le bureau d'Android est plus haut et passe sous la barre des sept, un petit téléphone aussi. La variable `--remonte` porte ce qui est caché ; le bouton et le fondu sous lui remontent d'autant. Le contrôle l'a vu rouge avant la correction.
- **La capture de l'appli ouverte vient de `appli/vente/images/accueil.jpg`.** Si le dossier du site de vente est rangé autrement, le contrôle le dira (il exige des pixels).

---
## LE SITE DE VENTE, C'EST `appli/vente/cause-2.html` (sa décision du 22 novembre 2026)

**Corrigé le 2 décembre 2026 : depuis le 23 novembre, `cause-2.html` ne fait que renvoyer à `appli/vente/cause-2-visite.html`, le site final (« le seul qu'on garde »). C'est CE fichier qu'on retouche.**

**À lire avant de toucher au site.** Le 22 novembre, à « quelle page devient le site ? » : *« c'est la dernière page qu'on a faite en date, celle que tu as »*, après l'avoir vue sur son iPhone (*« Tout est bon »*). **Une retouche du site se fait dans `cause-2.html` et nulle part ailleurs** ; `cause.html` et `chapitres-6.html` s'arrêtent là, plus rien ne s'y reporte, et `cause.html` ne se touche pas (c'est la maquette faite pour la demande de l'Afnic, toujours sans réponse ce jour-là). Les pages que le site ouvre (`outils.html`, `mentions-legales-cause.html`) y ramènent : `appli/tests/e2e.js`, « le site retenu », refuse tout lien du site vers une version passée (vu rouge sur « Retour au site », qui menait à `cause.html`). **Ce n'est pas encore un site qui vend** : l'appli n'est hébergée nulle part (`docs/A-FAIRE.md` §3 ; Scaleway est choisi, `docs/lot-sauvegarde-cloture.md`, c'est l'installation qui reste), donc ses boutons d'essai ne mènent nulle part ; pas de domaine, un formulaire qui n'envoie rien, des mentions à compléter. Le relevé, et qui peut faire quoi, est en tête de sa section dans `TODO.md`.

`appli/vente/cause-2.html`, posée à côté de `appli/vente/cause.html` pour comparer (sa demande : des animations plus spectaculaires, toutes libertés, sans toucher à l'autre). Les textes, les prix, les captures et les films sont ceux de `cause.html`, sauf le film de l'équipe, celui de la fiche d'intervention, celui d'Envoyez (plus bas), l'ordre des métiers, et la section « Et aussi », fondue dans la cinématique de la fiche le 19 novembre (son oui). Il l'a regardée le soir même : un seul bémol, le choix des salariés, *« pas fluide »*. Le lendemain : *« le mot fort, c'est de dire que c'est pour tous les artisans [...] mettre en priorité paysagiste et élagueur »* ; « tous » porte le titre de la section, les deux métiers ouvrent la liste, seuls sur leur rang (un faux élément rangé entre eux et les suivants, `order`), et la liste attend que son titre soit monté (`apres`, dans `guetter`).

**Comment elle tient, en trois phrases.** Un petit script en tête pose la classe `anime` avant le premier rendu (jamais en mouvement réduit, jamais sans script) : tout état caché ne l'est que sous elle, et elle saute au bout de quatre secondes si le script du bas n'aboutit pas. Une seule boucle suit le défilement et pose `--t` sur chaque socle proche de l'écran (1 à l'entrée, 0 posé) : la feuille de style en tire la rotation, le socle mesuré ne bouge jamais, et un objet posé perd sa transformation (`.repos`). Les scènes d'écran se jouent dans le temps, à l'arrivée, avec la mécanique des films de `cause.html` (`bobine`, `scene`, `camera`), reprise telle quelle.

**Les pièges :**

- **Safari : vu par lui, sur son iPhone, le 22 novembre** (*« Tout est bon »*, la fiche jusqu'au retour). Ce poste n'a que Chromium, et l'installation d'un WebKit y a été refusée : une retouche du mouvement se regarde de nouveau chez lui. À surveiller en premier, à chaque retouche : les téléphones en 3D avec un film dedans, la feuille qui s'écrit (masque), les bandes nuit qui s'élargissent (rognage), le compteur de la TVA.
- **La relecture du mouvement s'est arrêtée à deux tours**, son plafond. Le second verdict tenait huit corrections sur neuf ; la neuvième, la feuille d'Envoyez qui dépassait de sa scène, a été refaite après lui (elle vit dans `.coulisse`, rognée au cadre de la scène, et le script mesure la place autour du téléphone). Personne d'autre que son auteur ne l'a regardée depuis : c'est la première scène à lui faire juger.
- **Le film de l'équipe est le sien** (`images/nov-film-equipe-fluide.*`, soixante images par seconde). Celui d'origine montrait l'appli telle qu'elle est : neuf états, huit coupes, la carte qui saute. Le nouveau sort de `appli/scripts/film-equipe-fluide.py`, qui reprend ces neuf états dans le film d'origine et calcule le glissement entre deux. **Ne pas écraser `nov-film-equipe.*`** : `cause.html` et `chapitres-6.html` le jouent toujours. Pour changer un rythme, toucher `PASSAGES` et `REPOS` dans le script et le rejouer (`python3 appli/scripts/film-equipe-fluide.py appli/vente/images`) ; `--planches <dossier> --sans-film` donne une pellicule par passage, à regarder avant d'encoder. Trois pièges payés en l'écrivant : il calcule sur les plans du film (luminance et couleur), parce que passer par des couleurs d'écran le sortait un cran plus sombre que sa dernière image ; un élément se cale sur la FORME de son encre, parce qu'un carré qui fonce déplaçait son centre et dédoublait « Matin » ; et un libellé et son carré ont chacun leur lutin, parce que dans le film d'origine ils ne descendent pas toujours du même nombre de pixels (38 et 40).
- **Deux films sont TOURNÉS DANS L'APPLI, figée étape par étape** (19 novembre, son « 1 oui et 2 oui ») : celui de la fiche d'intervention (`images/nov-film-fiche.*`, 11,2 s : Maps, l'appel, les travaux cochés, la remarque, le retour du jour, l'écran du patron) et celui d'Envoyez (`images/nov-film-envoi-signe.*`, 7,3 s : le client choisit sa date, signe, et sa signature se pose sur le devis). **La marche entière est dans `appli/scripts/tournage/LISEZ-MOI.md`** : la base d'essai LOCALE, le serveur à l'heure du récit (`horloge.cjs`, `serveur.sh`), le chantier Lemaire saisi par les écrans (`recit.cjs`), les états gardés (`etat.sh`), puis `tourner-signature.mjs` et `tourner-fiche.mjs`, qui figent chaque étape du vrai geste (`scripts/planche-figee/figer.mjs`) dans `appli/scripts/rushes/<film>/etats.html` avec sa photo. Le montage (`appli/scripts/film-fiche.js`, `film-envoi-signe.js`) anime ces écrans figés, et `film-*.cjs` **refuse de filmer** si un écran du film ne se superpose pas à sa photo (zéro pixel d'écart au tournage : trois écrans pour la signature, six étapes pour la fiche). Rejoué en entier depuis ces scripts le 19 au soir, du jeu d'essai aux films : les mêmes photos au pixel près, les mêmes mesures, le même tracé. Les films, eux, ne sortent pas identiques à l'octet d'un rendu à l'autre : une soixantaine de pixels de lissage (les chevrons, les pictogrammes) varient de quelques niveaux d'une photo à la suivante du même instant. C'est le navigateur, pas les rushes.
- **Ce que ces montages tiennent de l'appli, et ce qu'ils ajoutent.** Un écran figé garde les transitions de l'appli : y changer un style joue le vrai mouvement, et `rejouer` (dans `film-fiche.js`) l'arrête à l'instant filmé. Le pli des travaux, le chevron, le rond qui se remplit, la coche qui se trace et le trait d'avance sont donc ceux de `TravauxAFaire.tsx`. Une toile ne se fige pas : le paraphe est redessiné avec les points que la vraie toile a reçus (`mesures.json`), par les gestes de `Signature.tsx`. **Du montage, et dit dans chaque en-tête** : la feuille « Votre signature » qui monte et la case des quatorze jours qui glisse (l'appli les pose d'un coup), la signature qui vole de la page au PDF, la fiche qui défile sous le cadre, la remarque tapée lettre à lettre, le fondu vers l'écran du patron. **Dessinés** : la carte et l'écran d'appel (l'appli ouvre Google Maps et le téléphone, dont les écrans ne sont pas à nous ; de vraies captures seraient une question de droits à lui poser d'abord).
- **Pièges payés en tournant.** L'écran du montage garde la largeur du tournage (402 pour la fiche, 390 pour la page du client, écran tactile) et le film n'en photographie qu'un cadre : des règles de l'appli changent sous 370 et 380 px et selon que l'écran est tactile. La fiche est à un demi-pixel dans la page : le cadre la déplace d'un nombre entier de pixels d'écran, sans quoi son texte serait refait flou, et le calage essaie cinq décalages d'un tiers de pixel (la photo d'un élément commence au pixel entier d'avant lui). Ce qui flotte sur l'écran (barre du bas, tiroir) est caché dans le montage et peut se poser sur une photo : `film-fiche.cjs` dit ce qu'il compare. Quand les travaux se replient, la fiche perd cinq cents pixels en 300 ms : le cadre suit son bord bas, sinon il montre un instant la suite du planning. La base d'essai garde l'heure du poste : le retour posé par `now()` est ramené de l'écart de l'horloge. Le jeton du lien du client est ôté des écrans figés. **Les polices sont celles du poste** (Inter et un sérif de substitution, l'appli emploie celles du système) : aucun film du site n'a les polices d'un iPhone.
- **Sur téléphone, la figure de la fiche tient ENTIÈRE à l'écran** (`.entiere` : sa largeur se déduit de la hauteur libre entre la barre du haut, 72 px, et le bouton d'essai, 104 px). Son film dure onze secondes et ce qui bouge descend dans le cadre : plus haute, la remarque et « Retour du jour envoyé » se joueraient sous le bouton. Elle part quand ses trois quarts du haut sont à l'écran, entre la barre et le bouton (`.zone-depart`) : exiger la figure entière ne laissait que soixante pixels de défilement où le film pouvait partir. Le contrôle des planches le tient (« la figure tient entière »). **Ce contrôle a fait échouer une publication le 19 au soir** : il défilait vers la figure avant que la page soit posée (polices, images), ce qui passait ici et pas sur la machine de publication. Un contrôle qui mesure une place attend d'abord `networkidle` et les polices, puis vérifie que l'élément est resté où il l'a amené.
- **Ne supprimer ni `nov-film-envoi.*`, ni `nov-client-2.jpg`, ni `nov-film-travaux.*`, `nov-travaux-5.jpg`, `nov-retour.jpg`, `nov-fiche-intervention.jpg`** : `cause.html` et `chapitres-6.html` les montrent toujours (la capture fixe de la fiche, le film des travaux avec son recul de caméra, l'image du retour, tous d'avant la fiche travaux refaite le 6 novembre). `cause-2.html` ne les emploie plus.
- **Ce que le tournage a montré de l'appli** (rien n'est touché dans `src/`, c'est à lui de dire, `TODO.md`) : sur le PDF signé, le filet du corps du document traverse le haut de l'encadré « Bon pour accord » ; « Envoyer le retour du jour » passe sur deux lignes à 390 et 402 px de large ; ce bouton se rallume 300 ms pendant que les travaux se replient (le film le garde éteint, seul écart avec l'appli dans la fiche).
- **Un film fini reste SOUS sa dernière image** (`bobine`, `finir`, et le film de l'ouverture). Le cacher au moment où l'image se pose laissait repasser la première image du film le temps d'un rendu : le navigateur décode à ce moment-là une image qu'il n'a jamais peinte. Les films dont l'image de fin est aussi l'image posée n'avaient pas le défaut, ce qui le cachait. Le contrôle des planches le tient (« reste sous sa dernière image »). `cause.html` et `chapitres-6.html` gardent l'ancienne mécanique.
- **L'ouverture joue un film RECOUPÉ** (`images/nov-creer-un-devis-vif.*`, `appli/scripts/film-creer-un-devis-vif.sh`). Dans l'appli le « + » tourne 520 ms avant que la fiche monte (`ouvrirAvecLeGeste`) : à la taille du site on ne le voit pas, il a vu un gel d'une demi-seconde. Ici, un quart de tour puis la fiche. **Devant « ça se fige » sur un film de l'appli, chercher d'abord un geste trop petit pour se voir** avant de soupçonner la lecture. La caméra de l'ouverture recule à l'horloge du film (`jusqua`), pas à heure fixe. Pour mesurer ce genre de chose, photographier le cadre en rafale et compter ce qui bouge d'une image à l'autre ; pour ne manquer aucun rendu, la diffusion d'écran du navigateur (`Page.startScreencast`).
- **L'appli, elle, change toujours d'un coup à cet endroit.** Le site est donc plus souple qu'elle sur ce passage, et il le sait (dit dans le message du 17 novembre). S'il veut la même souplesse dans l'appli : une planche d'abord (`CLAUDE.md` §3 bis), puis le film se refilmerait sur l'appli au lieu d'être calculé.
- **Ses refus passés sont dans l'en-tête de la planche**, avec ses phrases. Les relire avant d'ajouter un effet : un geste d'écran lié au défilement, un dessin posé sur un écran de l'appli ou une scène qui part tard lui ont déjà fait dire non.
- **Rien ne doit dépasser en largeur.** Une capture de toute la largeur qui grossit ou se penche vers le lecteur dépasse de l'écran : `--tp` (la seule part d'entrée de `--t`) sert à cela.
- **`impeccable motion-capture` ne sait ni défiler ni suivre des scènes enchaînées par minuteries.** Il sert pour un clic (la bascule des prix, une question). Pour le reste, on descend la page par petits pas dans Playwright et l'on photographie aux instants voulus.
- **Après `npm ci`, la suite des maquettes ne trouve plus son navigateur dans le nuage** : `appli/tests/e2e.js` prend alors le Playwright du dépôt, qui attend une autre version de Chromium. Lui donner celui du poste : `PLAYWRIGHT_EXECUTABLE_PATH=/opt/pw-browsers/chromium BASE_URL=http://127.0.0.1:8787 node tests/e2e.js`, depuis `appli/`, avec `python3 -m http.server 8787` lancé dans `appli/`.
- **Sur téléphone, le bouton d'essai couvre le bas de l'écran presque tout le long de la page.** Ce qui ne se joue qu'une fois en entrant prend la marge `sousLePouce` (104 px), sans quoi il se joue caché. Sauf dans le pied de page, où le bouton n'est plus là : avec cette marge, le grand nom du bas ne pouvait jamais être assez vu pour monter.
- **Deux contrôles la gardent** dans `appli/tests/e2e.js` (`PAGES_DE_VENTE`), les mêmes que pour `chapitres-6.html` : le bouton d'essai caché ne dépasse pas avec la marge d'un iPhone, et chaque film se joue jusqu'à sa dernière image. Vus rouges en servant la page avec des films introuvables. Chaque page y nomme ses films : renommer un film dans une page sans le dire là fait rougir « a son cadre dans la page ».
- **Il l'a retenue le 22 novembre** : des trois pages qui décrivaient le même site (`chapitres-6.html`, `cause.html`, `cause-2.html`), celle-ci est la référence (voir en tête de cette section).

---
## DEUX ESPACES, DEUX BASES (8 novembre 2026)

**Sa plainte :** sur son PC, Atlas est vide (aucun client, aucune facture, TVA à
zéro), alors que tout est sur son téléphone. **Ce n'est pas un défaut du code** :
le PC ouvre l'espace `super-duper-umbrella-vpg6477549gjcxxjx` (ouvert le
3 octobre pour `claude/app-sur-ordinateur`, §568), le téléphone ouvre
`reimagined-space-yodel`, sur `main` (sa capture de github.com, le
8 novembre). C'est celui-là qui porte ses données. **Réglé le jour même** : il a ouvert
yodel sur son PC, s'est connecté, et a retrouvé ses clients. Chaque espace porte son propre PostgreSQL (`atlas-pgdata`,
`.devcontainer/docker-compose.yml`) : deux espaces, deux bases, rien entre les
deux. Un espace n'expose que du HTTP, donc deux espaces ne peuvent pas partager
une base : la seule base commune viendra avec l'hébergement (Scaleway, décidé).

**Le remède, sans code :** ouvrir sur le PC la MÊME adresse que sur le
téléphone. `docs/ESSAYER.md` disait l'inverse (« en créer un neuf, puis
supprimer l'ancien ») : corrigé.

**Le piège pour la session suivante :** la fiche n°47 n'écrit pas le nom de
l'espace qui la publie. Avec deux espaces allumés, elle décrit le dernier qui
a écrit : le 8 novembre à 10 h 12, c'était le PC (« Branche suivie :
claude/app-sur-ordinateur »), pas le téléphone. `TODO.md` le porte.

---
## LA BATTERIE COMMUNE DU 6 NOVEMBRE : CE QUE LA RENCONTRE DE QUATRE LOTS A COÛTÉ

**Les pièges :** quatre lots partis de `main` à des jours différents prenaient les mêmes numéros. Avant de fusionner, lister `drizzle/` de chaque branche : 0165 était pris trois fois, 0167 deux fois. Une migration qui n'est sur aucun `main` se renumérote sans risque (aucune base ne l'a jouée), et ses renvois se relisent UN PAR UN, jamais au `sed` : « 0167 » désignait aussi les zones. Même chose pour les paragraphes d'`ARCHITECTURE.md` (§556 pris deux fois). Une constante retirée par un lot (`MENTION_FRANCHISE`) peut être lue par un autre : le compilateur l'a dit, la suite `test-facture-x` le tient. **Une suite qui passe seule et tombe à la batterie ne ment pas** : elle dépend de ce que les autres laissent. Lui faire DIRE ce que l'écran montre a donné la cause en un tour (`test-le-client-s-est-trompe-e2e`, qui se propose désormais son propre jour). Le détail : `docs/batterie-commune-6-novembre.md`.

---
## LES JOURS TRAVAILLÉS ET LES ZONES (6 novembre 2026), sur `main` le 6 novembre

**Les pièges :** le CALCUL ne s'écrit jamais ; `jours_travailles_corriges` ne porte que la correction, et un chiffre égal au calcul efface la ligne (`corrigerLeMois`) : sinon une absence notée ensuite ne changerait plus rien. Le salarié se désigne par son RANG. Un jour n'a de zone que si TOUS ses chantiers sont situés, et une position ne vaut que pour l'adresse qui l'a produite (`positionSiSituee`). Le siège se situe à l'écriture du réglage (`src/server/zones-deplacement.ts`), jamais à la lecture. Les cases corrigées ne s'effacent pas quand une borne change. L'écran et le PDF lisent `moisDesSalaries` et les mêmes phrases (`phraseDeLAbsence`, `phraseDeLaCorrection`) : n'en écrire aucune ailleurs. Un férié n'est pas un `EtatDemi` : sa couleur passe par `CleCouleur`, et rien ne doit jamais le fermer au planning (`test-jours-feries`) ; il PRÉVIENT après le geste (`avisFerie`), il ne demande rien avant. **`AbsenceAffichee.nature` est obligatoire** : facultative, l'écran Équipe l'oubliait sans un mot. Pour regarder les écrans sans serveur, le composant se rend dans un navigateur avec des stubs de `next/navigation`, `next/link` et des actions (méthode dans `docs/lot-paie-zones-feries.md`). Batterie pas jouée, `ARCHITECTURE.md` §557.

---
## LA FACTUR-X (5 novembre 2026), sur `main` le 6 novembre

**Les pièges :** une Factur-X est un PDF/A-3, donc **jamais chiffrée** : l'option `archivable` de `composerDocument` saute `protegerContreModification`, embarque toutes les polices (jamais `StandardFonts`) et ne recopie pas l'attestation en pages (elle part en fichier joint). Ajouter à `composerDocument` un dessin qui emploie une police du format ou une transparence sans y penser fait échouer veraPDF, pas l'écran. Le XML et le PDF calculent leurs totaux par la même fonction ; si un jour ils divergent, `xmlFactureX` refuse et la facture part en PDF ordinaire, avec un `logger.warn`. Les contrôleurs (Saxon, veraPDF, règles EN 16931) se récupèrent dans `~/.cache/atlas-facture-x` au premier passage de `test-facture-x.ts` : il faut Java, Maven et git. **Le branchement** : avec une plateforme reliée, le dépôt se fait DANS la transaction d'émission, en dernier ; ne jamais le sortir de la transaction (une facture émise ici et absente là-bas, ou l'inverse, est exactement ce que son choix 3 B interdit). La rubrique n'apparaît que si `ATLAS_PENNYLANE_FLUX_URL` et `ATLAS_PENNYLANE_ANNUAIRE_URL` sont posées : sans annuaire, la facture n'aurait pas d'adresse où arriver (BT-49, lue à l'émission). Pour regarder l'écran ici : `scripts/_fausse-plateforme.ts`, puis `npm run dev` avec les trois variables (flux, jeton, annuaire) pointées dessus. `ARCHITECTURE.md` §555.

---
## UNE IDÉE POUR L'APPLI (5 novembre 2026), sur `main` le 6 novembre

**Les pièges :** `idees` est la SEULE table où un compte lit d'autres entreprises que la sienne, et seulement dans `withEditeur` (`app.lecteur_des_idees`). Ne jamais poser ce réglage ailleurs, et ne jamais lire `users` ni `entreprises` pour l'éditeur : le nom de l'auteur et celui de son entreprise sont figés sur la ligne exprès. L'artisan n'a ni UPDATE ni DELETE : « Annuler » se joue avant l'envoi (`useRetraits`), ne pas le « réparer » par un effacement. `withEditeur` lève pour tout autre compte : la page Réglages appelle `estEditeur` avant de compter. `idees_alertes` est sans isolation (une date seule), `atlas_app` n'y efface rien : une suite la vide sous le propriétaire. Le banc d'essai tourne sans `ATLAS_EDITEUR_EMAIL` : le côté éditeur s'éprouve en base (`test-idees-db.ts`), la suite navigateur vérifie que la porte reste fermée au compte de démonstration. Sur son espace, `completer-env-local.sh` écrit `ATLAS_EDITEUR_EMAIL=demo@atlas.local` dans `.env.local` (8 novembre 2026), et `banc.mjs` le rejoue avant chaque lancement (9 novembre) : à l'allumage seul, il tournait avant la récupération du code, et le bouton « Mettre à jour » n'y passait jamais. `run-e2e-tests.ts` la vide pour les suites. `ARCHITECTURE.md` §558.

---
## HIVERNER L'ARROSAGE (6 novembre 2026), lot `lot/hivernage`, pas sur `main`

**Le piège :** une case à cocher ne sait dire que oui ou non. Posée telle
quelle sur un fait nullable (`clients.arrosage_automatique`), elle écrivait
« non » à chaque enregistrement de « Modifier ses coordonnées », même pour
corriger un téléphone, et la question de la fiche disparaissait pour toujours.
L'écran garde donc trois états (`SesCoordonnees.tsx`), et depuis le
26 décembre 2026 il n'envoie une case que si on l'a touchée : la case de
l'arrosage se coche d'elle-même pour un devis accepté qui le nomme
(`sonArrosage`), et la renvoyer l'écrivait comme sa réponse. **Et la goutte se lit à la MARQUE du chantier**
(`chantiers.nature`), jamais à son libellé, que le patron réécrit.

## UNE NOTE SANS RÉSEAU (6 novembre 2026), sur `lot/note-sans-reseau`, pas sur `main`

**Les pièges :** « le réseau est revenu » se demande au SERVEUR (`diagnostiquerLiaison`), jamais à `navigator.onLine`, qui dit « en ligne » sur un wifi sans internet. Le son se range en octets dans IndexedDB, pas en `Blob`. Un envoi porte son identifiant (`envoi_id`, 0172) : sans lui, un second appui après une réponse perdue réécrivait la note et relançait le devis. Une phrase qui dit « refaites la note » est fausse depuis ce lot : la note est gardée. `ARCHITECTURE.md` §562.
## LE PLAFOND DE LA FRANCHISE (6 novembre 2026), pas sur `main`

**Les pièges :** l'arrêt du plafond vit dans `emettreFacture` (`FacturePasseLePlafondError`) ; tout nouvel appelant direct doit l'attraper et le rendre en valeur, faute de quoi une entreprise en franchise près du plafond voit une panne là où l'appli lui pose une question. « L'envoyer sans TVA » n'est que `malgreLePlafond: true`, rien d'autre ne le pose. Et les plafonds de `src/lib/franchise-plafond.ts` se relisent à chaque loi de finances : ils portent leur source et leur date.
## LA FICHE TRAVAUX : QUE LES TRAVAUX (6 novembre 2026), sur `main` le 7 novembre (batterie commune)

**Les pièges :** la règle lit le PREMIER mot du libellé (`seFaitSurLeChantier`, `src/lib/taches-du-devis.ts`), jamais un mot quelque part : « Dessouchage à la rogneuse » doit garder sa case. Ajouter un engin à la liste se fait là, avec un cas qui le garde et un cas qui le cache dans `test-taches-du-devis`. La reprise « Dernier devis » exige `mainDoeuvre` dans `LigneAReprendre` : le retirer refait perdre le drapeau sans un mot. **L'écran (sa planche A)** coupe chaque case en nom et quantité par `enDeuxParts`, l'inverse exact de `tachesDuDevis` : changer l'écriture de la quantité sans lui recolle « 25 ml » au nom. La case, elle, reste un texte entier, celui que les retours enregistrent. **La reprise de la main d'œuvre répartie** (§565) : `prix_ancien` d'une ligne reprise est le prix du TRAVAIL seul ; la part a ses bases (`part_ancienne`, `part_grille`). Écrire un `prixAncien` part comprise refait effacer la main d'œuvre au premier « Mettre à jour ». **Reste** : la regarder sur son espace (fiche ouverte sur un chantier à devis, puis un devis refait par « Dernier devis » avec une main d'œuvre répartie) ; la suite base n'a pas été vue rouge sur l'ancien code (`TODO.md`).

---
## LA MISE EN PAGE DU DEVIS (4 novembre 2026), sur `main` le 4 novembre

**Les pièges :** un saut se pose DEVANT un élément (`ligne:<id de la ligne de prix>`, `totaux`, `notes`, `modalites`), jamais à une hauteur ; et l'identifiant est celui de la LIGNE DE PRIX (`lignes_devis.ligne_prix_id`), parce que les lignes d'un brouillon sont effacées et recopiées à chaque synchronisation. Le PDF nomme ses lignes par elle (`l.lignePrixId ?? l.id`) : y remettre `l.id` détache tous les sauts sans un message. La route `mise-en-page` doit composer EXACTEMENT comme la route du PDF (brouillon resynchronisé d'abord), sinon il coupe la ligne voisine. `composerDocument` compose deux fois au plus (`sautQuiManque`), jamais en boucle. `atlas-plein` ne donne pas de fond : un bouton plein prend aussi `colors.plein` et `surPlein`. **Les espaces** : la page n'en prend que ce qu'elle tient, et c'est le générateur qui le dit (`ajouterUnEspaceDevant` compose AVANT d'écrire) ; ne jamais refaire ce calcul dans l'écran. Un saut posé devant un élément retire ses espaces. **0164 a reçu `espaces_de_page` en place** : une base d'essai qui avait déjà joué 0164 ne la rejoue pas (le lanceur reconnaît le nom), il faut y ajouter la colonne à la main ou la recréer. Sur `main` le 4 novembre, par la batterie commune des quatre lots (`docs/batterie-commune-4-novembre.md`, `ARCHITECTURE.md` §553).

---
## LA NOTE DU DEVIS (4 novembre 2026), sur `main` le 4 novembre

**Les pièges :** la note se lit dans `devis.conditions_paiement`, celui que le PDF imprimait déjà ; elle n'est pas un champ neuf. Sur la page du client, ne jamais faire basculer `NoteDuDevis` d'un `div` à un `button` : le texte mesuré serait remplacé et la note longue ne s'ouvrirait plus ; et un texte coupé par `line-clamp` se mesure la coupe levée. Côté patron, `users` n'accorde ses colonnes qu'une à une à `atlas_app` : toute colonne neuve de `users` demande son `GRANT` dans sa migration (0163 en est l'exemple). Et une action serveur sans garde de rôle se déclare avec sa raison dans `EXEMPTIONS` de `scripts/test-actions-gardees-db.ts` : `aideNoteDevisVueAction` ne l'était pas, et c'est le seul rouge que la batterie commune a trouvé dans les lots. `ARCHITECTURE.md` §552.

---
## « MES PARTENAIRES » SUR LA MAIN D'ŒUVRE DICTÉE (4 novembre 2026), sur `main` le 4 novembre

**Les pièges :** le prix d'un partenaire se relit TOUJOURS au serveur (`partenaireDuChoix`, `src/server/chiffrage/proposition-prix.ts`) ; la réponse ne porte qu'un identifiant et une quantité, et la quantité d'un prix à la journée est remplacée par les jours dictés (`quantiteDuPartenaire`). La carte (`MainOeuvreDeLaDictee.tsx`) lit son total sur la réponse enregistrée, pas sur la case : c'est ce qui garde « ce qu'il voit est ce qui part ». La liste des partenaires est une pièce commune (`PartenairesDeLaMainOeuvre.tsx`) : la feuille du devis et la carte la montent, une retouche se fait là. `ARCHITECTURE.md` §551.

---
## LA FACTURE ET TERMINÉS DE LA PLANCHE (4 novembre 2026), sur `main`

**Les pièges :** les feuilles TVA, Main d'œuvre et Remise vivent dans `src/components/atlas/` et servent le devis ET la facture ; une retouche se fait là, jamais dans une copie (`ARCHITECTURE.md` §549). Sur la facture, `poserUneLigne` revalide le taux par `tauxTvaValide` et `ajouterMainDoeuvreDeFacture` refuse une facture arrêtée (`factureEncoreEnBrouillon`). « dont main d'œuvre HT » y reste un montant, il ne suit pas un prix changé ensuite (`TODO.md`). Le client supprimé : `coordonneeDeCetEnvoi` (`src/lib/coordonnee-de-cet-envoi.ts`) décide, l'adresse tapée n'est écrite que dans `envois_factures.destinataire` (0160), jamais sur la fiche (§548). Le ruban glissant d'un choix à deux ou trois cases est `RubanGlissant` (§547) : le paiement et le sens du tri le prennent, ne pas en redessiner un.

---
## « J'AI VU » SUR LES CONTRÔLES DES VÉHICULES (3 novembre 2026), sur `main` le 4 novembre

Le « vu » retient la DATE LIMITE vue (`controle_technique_vu_pour` et ses deux voisines, migration 0159), jamais l'instant du geste : la comparer à la date du contrôle suffit, et une nouvelle date le remet à neuf sans rien effacer (`ARCHITECTURE.md` §546). **Les pièges :** la liste et la fiche des véhicules lisent `rappelsDesVehicules`, sans filtre ; seul l'accueil passe par `rappelsDeLAccueil`. Mettre le filtre dans la première cacherait l'état du camion sur sa fiche. À l'écran, la clé d'une carte porte sa date (`cleDuRappel`) : revenue rouge, ou posée sur une nouvelle date, ce n'est plus la carte qu'il a fait partir. Le jour se prend au serveur (`jourIso` dans `marquerRappelVehiculeVuAction`), et `refusDuVu` rejoue la règle sur la ligne verrouillée. Suites : `test-vehicules` (la règle), `test-vehicules-rls` (sous `atlas_app`), `test-rappel-vehicule-vu-e2e` (son geste ; la date dépassée s'écrit en base, elle ne s'attend pas).

---
## L'IMPORT APRÈS UN RANGEMENT PARTIEL (3 novembre 2026)

« Annuler » dure six secondes et ce qui reste se reprend (`ARCHITECTURE.md` §544). **Les pièges :** un envoi ne connaît qu'un rangement, ne jamais en ranger un second en place (`emporterLesRestes` : le second rangement, `creerEnvoi` et `rangerTableau` emportent ce qui reste dans l'envoi neuf) ; les comptes d'`envoiEnCours` disent ce qui RESTE, une pièce rangée n'y entre plus, et un envoi rangé n'attend que ce qu'il porte ; `annulerRangement` rend `{ ok }` ou `{ ok: false, pourquoi }`, et un `assert.ok` dessus passe toujours. Au navigateur, « Annuler » s'appuie dans ses six secondes : la fiche se regarde APRÈS. Pour voir une suite navigateur rouge avant de coder, une suite base aux types encore faux casse la construction (`next build` vérifie aussi `scripts/`) : la mettre de côté le temps de bâtir.

---
## LE NOM DU CLIENT SUR SES ANCIENS DEVIS (3 novembre 2026), sur `main` le 4 novembre

Le cœur est `clientDuTexte` (`src/lib/import-pieces.ts`) : le haut de la pièce (avant le titre du tableau), les civilités par `pastilleDuMot` et les catégories par `categorieDuClient` (`src/lib/civilite.ts`, une seule règle), le nom de son entreprise passé par `traiterPiecesEnAttente`. Le piège à connaître : **« M », « MR » et « MM » sans point sont aussi des unités**, et ne comptent que suivis d'une adresse ; **et l'en-tête de l'artisan porte sa propre forme juridique**, tenu par trois conditions (une adresse avant, une adresse après, pas de SIRET derrière). Chaque garde est tenue par un cas de `test-import-pieces.ts` qui rougit sans elle (vérifié en retirant chacune). Ce qui reste : `TODO.md`, première entrée. §545.

## LE DEVIS ET LA FACTURE DE LA PLANCHE, SUR `main` (3 novembre 2026)

Un seul lot, à sa demande : les feuilles du devis (TVA, acompte, remise, main d'œuvre, partenaires, répartition), la croix, l'éclairage de ce qui arrive, l'ordre des lignes, et les huit écrans de la facture (`ARCHITECTURE.md` §536 et §537). Migration 0155 (`part_main_doeuvre`, nullable). Une seule pastille pour les deux (`src/components/atlas/PastilleAjout.tsx`). **Ce qui attend :** rien de lui sur la note vocale. Son « Réessayer » est codé sur la fiche client et l'ancien écran `/note-vocale` est retiré (son adresse renvoie à la fiche client, `ARCHITECTURE.md` §543) ; reste la batterie entière du lot réuni, puis `main`. **Les pièges :** une transcription qui échoue rend `echec` (« La transcription n'a pas abouti. … »), jamais `transcription_absente`, sinon « Réessayer » ne paraît pas ; une phrase d'échec de `DevisDepuisDictee` dit ce qui s'est passé, jamais « Réessayez », le geste est dessous. Pour poster un son dans une suite, la route `/api/notes-vocales/[chantierId]` (l'import de fichier est parti). Plus aucun écran ne fait réécouter une note : la question est ouverte dans `TODO.md` (« écouter sa note depuis la fiche client ? »).

## MA BANQUE SOIGNÉE (1er novembre 2026), sur `lot/ma-banque-soignee`

**Les pièges :** `lu_le` est posé AVANT l'appel à la banque ; il ne dit jamais si la lecture a réussi. C'est `lecture_refusee` (0157) qui le dit, et `etatDeLaLecture` qui décide de la pastille : ne jamais afficher « Lue » à partir de `lu_le` seul. Ma banque n'entre dans le sommaire que reliée (`rubriquesReglages(role, banqueReliee)`), parce que sans contrat Enable Banking la porte refuse chez les autres artisans. Les boutons Oui et Non viennent de `ReponseVirement`, partagé avec l'accueil et Ma TVA : les retoucher change trois écrans (`ARCHITECTURE.md` §539).

## SUPPRIMER UN CLIENT, ET L'ORDRE DES DÉCLENCHEURS (1er novembre 2026)

**Le piège :** une base neuve ne montre pas tout. PostgreSQL tire les déclencheurs des clés étrangères dans l'ordre alphabétique de leur nom, qui porte un numéro interne ; sur sa base, cet ordre peut être l'inverse de celui des essais. Une clé qui en double une autre doit donc effacer comme elle (`ARCHITECTURE.md` §540), et une nouvelle clé composite se pose avec le `ON DELETE` du lien qu'elle double. `test-liens-dans-l-entreprise-db.ts` refuse le contraire, et rejoue la suppression d'un client dans le pire ordre. Pour le poser, il recrée la clé composite PUIS l'ancien lien : recréer l'ancien seul ne suffit pas quand la base a passé un nombre de chiffres (`a_159050` passe avant `a_20217`, vu le 2 novembre sur la base d'essai elle-même).

**Le contrat d'entretien accepté retient le client** (§541). **Une facture en brouillon aussi** : elle a déjà pris son numéro, l'effacer trouerait la suite (§542). Un client supprimé quitte « Vos clients » même retenu ; sa fiche reste ouverte derrière ses pièces. Une pièce conservée porte sa `designation` entière, « n° » compris : un écran qui l'affiche la recopie telle quelle.

---
## LES PLANCHES DU 31 OCTOBRE, CODÉES (1er novembre 2026)

**Les pièges :** les pages du client ne reçoivent aucune charte (`estPageDuClient`) : leurs jetons retombent sur Arborea, ne jamais y écrire une couleur en clair. Le mot pour l'artisan du devis n'existe dans le document qu'une fois ouvert (`data-atlas="ouvrir-le-mot"`) : une suite qui remplit `#precision` l'ouvre d'abord, comme le client. Le succès du contrat rend la DÉCISION (`{ succes: "accepte" | "refuse" }`) et c'est la page qui écrit la phrase. « Ses coordonnées » (Vos clients, le client, « Modifier ses coordonnées ») n'a PAS de photos, sa décision du 1er novembre : ne pas les y remettre. Le serveur de développement garde parfois l'ancienne version d'un module après un export ajouté (« … is not a function ») : le relancer par son numéro de processus.

---
## IMPORTER UN TABLEAU (28 octobre 2026)

**Les pièges :** l'écran et la route refont le même plan (`planDeRangement`) ; une règle ajoutée d'un côté seulement ferait ranger autre chose que ce qu'il a vu. Une pièce importée peut n'avoir AUCUN fichier (`fichier_cle` NULL, `format: "tableau"`) : tout ce qui lit `fichierCle` doit le supporter. Pour l'essayer ici, `scratchpad` n'est pas versionné : un CSV de la planche se recompose depuis `scripts/test-import-tableau-db.ts`. Ne jamais arrêter le serveur de développement par son nom (`pkill`, `kill $(pgrep …)`) : la session le refuse, à raison ; le chercher, puis viser son numéro.

---
## LA FICHE D'UN CLIENT : TITRE, MONTANT ET LOUPE (28 octobre 2026)

**Le piège :** `PieceDuClient.titre` désigne la pièce et nomme son fichier ; le titre d'un devis va dans `objet`, jamais dans `titre` (`ARCHITECTURE.md` §532). Les deux loupes filtrent avec `piecesQuiRepondent` ; une pièce de la liste et de la fiche se compose par les mêmes fonctions en tête de `fiche-client.ts`. Pour REGARDER la fiche ici, `npm run voir` ne se connecte plus (il remplit le formulaire avant qu'il soit prêt et l'action reçoit un formulaire vide) : attendre `networkidle` avant de taper.

---
## L'ATTESTATION DU COMPTABLE (27 octobre 2026)

Le comptable signe, sur son lien, une attestation qui se range avec le dossier (`ARCHITECTURE.md` §523). **Les pièges :** une attestation ne se réécrit jamais (la base ne rend que `vu_le`) : une nouvelle signature fait une nouvelle ligne, et c'est la dernière qui compte. Les comptes se refont au serveur sur les verdicts ; ne jamais les prendre du navigateur. Le courriel passe par Brevo et ne doit RIEN porter du dossier (ni libellé, ni montant, ni PDF) : `test-attestation-comptable.ts` le refuse. Pour regarder la page du comptable sur un serveur de développement, passer par `localhost` : sur `127.0.0.1`, Next refuse ses scripts et la page ne s'hydrate pas (aucun bouton ne répond).

**Le renvoi à corriger** (`ARCHITECTURE.md` §524) : les lignes renvoyées sont les REJETS relus au serveur, jamais une liste du navigateur ; un renvoi ne se réécrit pas (seul `vu_le`). **Atlas n'écrit jamais au comptable** : « Prévenir mon comptable » est un `mailto:` vers l'adresse qu'il a laissée, et doit le rester (sa règle, rien ne part sans son geste). L'avis Brevo au patron ne porte ni ligne, ni montant, ni le mot du comptable : `test-retour-comptable.ts` et la suite base le refusent. Pour l'éprouver au navigateur, une ligne de CARTE (« CB … ») : seule elle offre « Ticket perdu ».

---
## L'ASSISTANT JOINT LES DOCUMENTS (27 octobre 2026)

Un outil qui veut joindre un document met `piece: pieceDu…()` dans son résultat (`src/lib/pieces-de-l-assistant.ts`) ; rien d'autre à brancher. Ne jamais fabriquer une pièce à la main ni laisser le modèle écrire une adresse (§525). Une photo se donne à `VisionneusePhoto` par son ADRESSE.

---
## LA BARRE DE LA MAIN D'ŒUVRE (27 octobre 2026, sur `main` le 28)

`RepartirLaMainOeuvre.tsx` porte la planche `appli/soignee/main-oeuvre-curseur.html` (vue « Proposé », palette Jardin), codée sans batterie à sa demande. **Les pièges :** l'écran ne calcule rien, il appelle `jointATirer`, `glisserLeJoint` et `ecrireUnMontant` (`src/lib/main-oeuvre-dictee.ts`) et enregistre les montants obtenus comme parts ; `repartirMainOeuvre` écrit telles quelles des parts qui font juste le total, et repartage à la dizaine tout le reste. Changer l'une des trois sans les deux autres refait diverger la barre et le devis. Les teintes sont des jetons FIXES (`pastelsMainOeuvre`) et leur encre aussi : ne pas les dériver de la charte. Le montant d'un morceau se mesure dans un effet, sur le DOM, et ne passe pas par l'état (la règle `set-state-in-effect`). **Reste** : `npm run verifier:avant-livraison` (niveau 3), puis `main` (`ARCHITECTURE.md` §526, `docs/main-oeuvre-curseur.md`).
## SALARIÉ ABSENT, LA C (27 octobre 2026, sur `main` le 29)

Sur `main` depuis le 29 octobre 2026, avec la banque (0153) et les points médians, après la batterie entière (`docs/integration-28-octobre.md`). La feuille « Salarié absent ? » (`PasLaCeJour.tsx`, `PisteAbsence.tsx`) et le geste d'un jour (`absenceDuJour`, `gesteDuJour`), qui corrige la semaine effacée par un seul jour. Détail : `ARCHITECTURE.md` §528, `docs/salarie-absent-c.md`.

## POUR MON COMPTABLE : UN VIREMENT REÇU SE RÈGLE DANS SA LIGNE (26 octobre 2026)

Une entrée se justifie par sa facture d'Atlas (`confirmerLaLigneRecue`, qui écrit la réponse de l'accueil dans la même transaction), par une facture faite hors d'Atlas (`facture_hors_atlas`, 0150) ou par une réponse de son sens (`MOTIFS_RECUS`). **Les pièges :** toute pose passe par `poser`, qui lit la ligne VERROUILLÉE et compare la pièce dans la même transaction (`refusDEcart`) : une nouvelle façon de justifier qui écrirait à côté échapperait au contrôle du montant. Le ticket photographié depuis sa ligne se compare AVANT d'être rangé (`ecartAvecLaLigne`). Le fichier d'une facture hors d'Atlas remplacée revient en `pieceRetiree` : l'action l'efface, après l'écriture. La contrainte de cohérence de 0150 est NOT VALID : ne la valider qu'après avoir compté les lignes qui ne la tiennent pas sur sa base (`ARCHITECTURE.md` §515).

## LES RÉGLAGES SOIGNÉS ATTENDENT LEUR BATTERIE, SUR `correction-reglages` (26 octobre 2026)

Les seize rubriques des Réglages sont codées d'après leurs planches, avec deux défauts du même jour (la fin de chantier qui ne s'enregistrait pas, « En bas, avec le SIRET » qui ne faisait rien), dans le dossier `/home/user/atlas-correction-reglages`, branche `correction-reglages`. **Il a demandé une seule batterie pour tout, et pas avant son feu vert** : `npm run verifier:avant-livraison` dans ce dossier, puis `git -C /home/user/atlas-correction-reglages push origin HEAD:main` une fois verte (niveau 3). **Les pièges :** un écran des Réglages s'assemble avec `src/components/atlas/reglages/` (jamais un `Picto` ou un choix recopié) ; l'aperçu du papier et le PDF lisent tous deux `enTeteDuDocument` ; le titre d'un `Paquet` porte sa police et sa graisse en ligne, parce que `globals.css` impose le serif et 400 à tout `h2`. `ARCHITECTURE.md` §518, `TODO.md` pour ce que le code a pris sur les points encore ouverts.

---
## LA CLÉ DE SESSION DE SON ESPACE LUI EST PROPRE (25 octobre 2026)

`banc.mjs` lance le serveur avec la clé de `/workspaces/.atlas-secrets/auth-secret`, créée et re-chiffrée par `scripts/secret-de-l-espace.ts`. **Les pièges :** ne jamais effacer un fichier de ce dossier (une clé perdue rend ses secrets illisibles) ; un `npm run dev` lancé à la main sur son espace tourne encore sous l'ancienne clé du dépôt. `ARCHITECTURE.md` §503.

---
## UNE ÉCRITURE NE PREND QUE LES CHAMPS QU'ELLE NOMME (25 octobre 2026)

**Le piège :** un `.set({ ...data })` sur un objet venu d'une action serveur écrit toute colonne dont la clé porte le nom. Passer par `seulement(data, [...])` (`src/lib/champs-permis.ts`). Et la garde d'une action passe avant tout aiguillage (`test-actions-gardees-db.ts`). `ARCHITECTURE.md` §502 ; l'inventaire complet est dans `docs/audit-2026-10-etape-3-inventaire.md`.

---
## AUDIT DE SÉCURITÉ D'OCTOBRE : OÙ IL EN EST (25 octobre 2026)

Fait : lot 0 (dépendances), étape 2 (`docs/audit-2026-10-etape-2.md`), R1, vague 1 (`ARCHITECTURE.md` §500, §501). **Les pièges :** une route de `src/app/api` lit son corps par `src/server/corps-borne.ts`, jamais en direct (`test-corps-borne.ts` refuse) ; une adresse e-mail dans le journal s'écrit en empreinte, et `npm run empreinte -- adresse` la retrouve. **Les corrections de l'audit se groupent en vague** (`CLAUDE.md` §6). Prochaine étape : l'inventaire complet (étape 3 du prompt renforcé, `docs/audit-securite-prompt-renforce.md` §6).

---
## L'IBAN DEMANDE LE MOT DE PASSE PAR TOUTES LES PORTES (25 octobre 2026)

La preuve d'identité des coordonnées bancaires vit dans `mettreAJourEntreprise` (`src/server/repositories/entreprises.ts`), plus dans une action. **Le piège :** une action qui appelle `mettreAJourEntreprise` avec un IBAN doit rendre `PreuveRecenteExigeeError` en valeur (`preuveExigee`), et son écran ouvrir `DemanderPreuve`. `ARCHITECTURE.md` §500. L'audit en cours est décrit dans `docs/audit-2026-10-etape-2.md`.

---
## LES DÉPENDANCES SUIVENT LES AVIS DE SÉCURITÉ (25 octobre 2026)

Next.js 16.4.2, React 19.2.9, zod 4.6.7, Sentry 10.76.2. **Le piège :** ne pas prendre la version sortie la veille. Dix jours de recul au moins, parce que les paquets piégés de 2026 sont retirés en quelques jours. `npm audit --omit=dev` doit rendre au plus les trois avis faibles de SimpleWebAuthn, expliqués dans `ARCHITECTURE.md` §499.

---
## LES SUITES NE VIDENT PLUS SA BASE (25 octobre 2026)

`nettoyerBase()` et `run-e2e-tests.ts` refusent toute base qui n'est pas `atlas_test` ou `atlas_test_aN` (`garderNettoyage`, `src/lib/garde-seed.ts`). **Le piège :** sur son espace, `DATABASE_URL` désigne `atlas_dev`, sa vraie base ; une suite jouée là sans la batterie l'aurait vidée. Pour jouer des suites chez lui : `npm run verifier:avant-fusion`, qui pose la base d'essai. `ARCHITECTURE.md` §498. **Et le seed refuse lui-même `atlas_dev` qui porte une entreprise** (code 3, que `preparer.sh` lit) : la question vit dans `src/server/db/occupation-de-la-base.ts`, et le seul forçage, `ATLAS_SEED_FORCER=oui-j-efface-tout`, ne se propose jamais.

---
## LES FACTURES DES FOURNISSEURS (23 octobre 2026)

Une facture reçue est une ligne de `devis_recus` avec `genre = 'facture'` : même fichier gardé, même porte (`/reglages/fournisseurs/devis/[id]`, un tableur s'y télécharge), même lecture IA (le modèle rend aussi `total_ht` et `total_ttc`). Un Excel ou un CSV passe par la règle des tarifs (`lireFichierTarifs`, puis `lignesDuTableau`) : il est lu AVANT d'être gardé, et refusé s'il ne s'ouvre pas. **Le piège :** une facture REMPLACE le prix qu'elle confirme, un devis AJOUTE ; le rapprochement se refait au serveur avec la règle qui a dessiné l'écran, jamais sur ce que le navigateur renvoie. Un prix inchangé remplacé perd son ancien barré : la facture le confirme.

## SUPPRIMER PLUSIEURS CLIENTS (23 octobre 2026)

La feuille de suppression d'un client et celle de plusieurs clients sont **une seule pièce** (`FeuilleSuppressionClients.tsx`) : une phrase de prévention changée là change les deux, c'est voulu. La liste ne lit ce que la loi garde qu'à l'ouverture de la feuille (`apercuSuppressionClientsAction`), pas à chaque affichage. Le piège : iOS ouvre son propre menu sur un lien tenu ; `APPUI_SANS_MENU` le coupe, et le clic qui suit l'appui long est avalé, sans quoi la fiche s'ouvrirait.

## SE DÉCONNECTER RÉVOQUE LA SESSION (23 octobre 2026)

Pour reprendre : `ARCHITECTURE.md` §488. Le piège à connaître : **un JWT d'Atlas ne meurt jamais de vieillesse** tant qu'on le présente, parce que chaque réponse le réémet ; c'est pourquoi `sessions_fermees` n'a pas de purge, et pourquoi `atlas_app` n'y a ni `DELETE` ni `UPDATE`. Ce qui n'est pas tenu : les huit lectures directes d’`auth()` hors `getCurrentCtx`, dans sept fichiers (gardes du gabarit, documents légaux, vérification de l'adresse, charte) ne consultent ni la coupure ni la fermeture ; inscrit dans `TODO.md`.

## LA FACTURE ACQUITTÉE APRÈS L'ENVOI : branche `claude/facture-acquittee` (23 octobre 2026)

Sur `main` le 24 octobre 2026, par la batterie commune des quatre lots (factures fournisseurs, facture acquittée, banque, ticket). Vert ici : types, lint, `test-facture-acquittee-db.ts` (vu rouge sans la correction), les suites voisines. `test-papier-facture-db.ts` a été adapté : il défendait la règle « sur un brouillon seulement », retirée à sa demande. `ARCHITECTURE.md` §490, `docs/facture-acquittee.md`.

## MA BANQUE, L'ESSAI (22 octobre 2026)

## MA BANQUE, L'ESSAI (22 octobre 2026), ET LA SUITE (23 octobre 2026)

**La suite** : `ARCHITECTURE.md` §492. Le cœur est `src/lib/rapprochement-bancaire.ts` (la proposition, pure) et `src/lib/virement-en-mots.ts` (les phrases, communes à l'accueil, Ma TVA et Ma banque) ; `src/server/repositories/banque.ts` écrit le oui et le paiement dans une seule transaction, le virement verrouillé. `scripts/test-banque-db.ts` le prouve, dont le seul cas où le verrou est la seule protection (un acompte confirmé deux fois). Aucune tâche de fond : la banque se lit à l'ouverture des écrans (`after`), une fois par demi-heure.

Pour reprendre : `docs/banque-essai.md` dit ses trois gestes, `ARCHITECTURE.md` (dernier §) le pourquoi. Le piège à connaître : **l'écran ne peut pas s'éprouver ici**, il faut sa clé Enable Banking et sa connexion au Crédit Mutuel. Sans le fichier `.pem`, l'écran affiche « Pas encore branché » et l'adresse de retour à déclarer ; c'est ce qu'on a regardé. Il se connecte deux fois à sa banque pendant l'essai (chez Enable Banking, puis depuis Atlas) : c'est leur règle, pas un défaut.

## IMPORTER DEVIS ET FACTURES : branche `claude/importer-devis-factures` (22 octobre 2026)

Codée, éprouvée par ses suites (`test-import-pieces`, `test-pieces-importees-db`,
`test-importer-pieces-e2e`), **batterie non jouée** sur sa consigne : elle part
avec les autres lots en attente (dont `claude/tout-telecharger-client`), à son
signal. Migration `0136_pieces_importees.sql` ; touche `next.config.ts`
(plancher, donc niveau 3). Ce qui reste : `TODO.md`, entrée « importer son
ancienne appli ». Document de retour : `docs/importer-devis-factures.md`.

## TOUT TÉLÉCHARGER D'UN CLIENT (22 octobre 2026)

`src/app/api/clients/[id]/dossier/route.ts` assemble le zip ; la liste vient de `chargerFicheClient`, le filtre par rôle de `src/lib/dossier-du-client.ts`, les sources de `src/server/repositories/dossier-client.ts`, le compte rendu en PDF de `src/server/pdf/rapport-entretien-pdf.ts`. Un PDF archivé absent n'est jamais refait : il est nommé dans « A lire.txt ». §483.

## LE FILTRE DES LISTES DE CLIENTS : branche `lot/filtre-clients` (22 octobre 2026)

Branche `lot/filtre-clients`, dossier `atlas-app-filtre`, **posée sur
`lot/facture-mairie-code`** : la liste « Services publics » n'existe que là.
Les deux lots partent sur `main` ensemble, après la batterie (pas lancée, à sa
demande). Règle pure : `src/lib/tri-clients.ts` ; bouton commun avec Terminés :
`src/components/atlas/BoutonFiltre.tsx`. Suite neuve : `test-tri-clients.ts`.
Détail : `docs/filtre-clients.md`.

## FACTURER UNE MAIRIE : branche `lot/facture-mairie-code` (22 octobre 2026)

Branche `lot/facture-mairie-code`, dossier `atlas-app-chorus`, migration
`0137_client_public_et_chorus.sql` (expand seul). Niveau 3 : **la batterie n'a
pas été lancée, à sa demande** ; elle se lance avec son accord, puis le lot part
sur `main`. Les règles vivent dans `src/lib/civilite.ts` (client public,
catégorie, cases de la fiche, mots des trois listes) et
`src/lib/facture-publique.ts` (délai, échéance, phrase des retards, lignes du
PDF). Suites neuves : `test-client-public.ts`, `test-facture-mairie-db.ts`.
Le Filtre avec son calendrier sur les listes de clients est le lot suivant, pas
codé. Tout le détail : `docs/facture-mairie-chorus.md`.

## ARROSAGE, PRIX ET DEVIS : branche `claude/arrosage-prix-et-devis` (19 octobre 2026)

Elle part du lot fournisseurs, pas de la branche aquaplus de son PC (absente
de GitHub). **Quand il poussera sa branche locale**, fusionner `main` puis
celle-ci : les fichiers neufs ne se heurtent à rien ; `ArrosageClient.tsx`,
`LePlanDuJardin.tsx`, `NourriceEclatee.tsx`, `FeuillePiece.tsx`, `postes.ts`
et `photos.ts` portent de petits ajouts à reporter si l'autre session les a
bougés. **Non éprouvé ici** : la lecture d'un vrai devis par l'IA.

**Le 20 octobre** : la liste prend les prix du fournisseur de la pastille
(`lesPrixDe`), plus jamais le moins cher ; « Au fournisseur » ouvre un
`mailto:` quand un fournisseur existe (`MailAuFournisseur`, `FeuillePiece.tsx`),
sinon garde « Copier » (`SansFournisseur`), et c'est le seul chemin, avec le
complément d'un devis, où `EnregistrerLaDemande` sert encore.

## FOURNISSEURS ET PARTENAIRES : branche `claude/reglages-fournisseurs-partenaires` (19 octobre 2026)

**Ce qui est fait** : sa planche validée est l'écran `/reglages/fournisseurs`
(`FournisseursPartenaires.tsx`). Les règles sont pures dans `src/lib/prix-achat.ts`
(marges, ordre vente puis achat puis à chiffrer, recherche et rangement des
clients réemployés) ; le devis dicté les lit dans `completerParSesAchats`
(`proposition-prix.ts`), **qui ne change rien tant qu'aucun prix d'achat n'est
enregistré**. `ARCHITECTURE.md` §473 dit les décisions.

**Ce qui n'est pas éprouvé ici** : la lecture IA d'un devis reçu (aucune clé
sur ce poste). Le dépôt, lui, a été joué au navigateur : la photo est rangée,
nommée, listée, et l'écran dit « Devis gardé. », la raison de la lecture
(`prixAProposer`, `ARCHITECTURE.md` §781), puis « Tapez les prix dans « Prix » ».

**Le 20 octobre** : `0133` ajoute `email`, `debut_mail`, `fin_mail` à
`societes_achat`. L'adresse se règle sur la fiche (Réglages) ; le début et la
fin, depuis le plan d'arrosage (lot B), tous deux par `reglerContactAction`.

**Pour le lot B (arrosage)** : `enregistrerDemande` (dépôt) attend son premier
appelant, le message au fournisseur du plan ; `lireDevisFournisseur` sert aussi
à importer un devis sur le plan.

## LE CHANTIER NEUF EN TÊTE DU FIL (20 octobre 2026), SUR `main` LE 21 OCTOBRE 2026

Sa plainte : un chantier créé puis « retour » n'apparaît pas dans les chantiers
en cours. Il existait, sous tous les contrats d'entretien. Le fil de l'accueil
est maintenant UNE liste rangée par la date affichée (`dansLOrdreDuFil`,
`ARCHITECTURE.md` §477). Suite : `test-accueil-chantier-neuf-en-tete-e2e`.
Livré avec le lot des conditions, après une batterie commune au vert.

## L'ÉCRAN DU PLAN D'ARROSAGE, CODÉ : branche `lot/catalogue-aquaplus-corrections`, dossier `atlas-app-aquaplus` (18 octobre 2026)

**Ce qui est fait** : l'écran qu'il a validé (`appli/arrosage-plan.html`) est
dans l'application : `src/app/paysage/arrosage/LePlanDuJardin.tsx` et ce qu'il
assemble (`NourriceEclatee`, `PiecesDuReseau`, `ListeDesPieces`, `FeuillePiece`,
`MotsDuPlan`, `Vignette`), sur des règles pures (`le-plan.ts`, `postes.ts`,
`retouches.ts`, `nourrice-eclatee.ts`, `photos.ts`). `ARCHITECTURE.md` §470 dit
les quatre décisions. Tout l'état du lot est dans `docs/arrosage-relais-session.md`.
**Le montage au robinet aussi** (§471, le soir même) : `robinet.ts` porte ses
deux montages et les pièces validées, `MontageAuRobinet.tsx` la pile ; le choix
(`parametres.robinet`) et le piquage en mètres voyagent avec les paramètres.

**Pour le regarder sans serveur** : `npx tsx scripts/capture-plan-arrosage.ts <dossier>`,
puis `ecran-du-plan.png`, `ecran-du-plan-robinet-nez.png` et
`ecran-du-plan-robinet-nourrice.png`. Pour l'éprouver : `npx tsx scripts/test-arrosage-postes.ts`.

**Le piège** : les photos sont servies depuis `public/arrosage-photos/`, copie
d'`appli/arrosage-photos/` ; une photo validée entre dans les deux dossiers ET
dans `photos.ts`, sinon « photo à venir ». Et aucune batterie n'a été jouée sur
ce lot, à sa demande : une seule à la fin, qu'il demande.

**Ce qui reste** : `TODO.md`, « l'écran du plan est codé ».
## UNE ACTION INCONNUE RECHARGE LA PAGE (17 octobre 2026)

**Les trois familles de gestes sur une page vieillie**, et qui les tient :
le refus attrapé par l'écran (sa propre phrase, à faire dire « Rechargez »
écran par écran, `TODO.md`) ; le refus jeté au rendu (`error.tsx`, recharge
seul) ; le refus que personne n'attend (`VeilleReponseServeur`, bandeau).

**Le piège** : chaque bascule de version de son espace laisse les pages
ouvertes avec des identifiants d'action périmés. Une action lancée par un
formulaire (`useActionState`) jette le refus jusqu'à l'écran d'erreur ;
`estPageVieillie` (`src/lib/reprise-erreur.ts`) le reconnaît désormais par le
nom `UnrecognizedActionError` et par le message, et recharge une fois. Un
écran qui attrape le refus lui-même doit le dire à sa façon (feuille d'envoi,
planning). Côté client, rien n'est parti : il refait son choix.

## LA FEUILLE D'ENVOI SUR UNE PAGE VIEILLIE (17 octobre 2026)

**Le piège à ne pas refaire** : sa plainte « je ne peux plus choisir de date,
ni envoyer » arrivait quatre minutes après une bascule de version de son
espace (la fiche l'horodate). Rejouée ici sur la version servie, la feuille
marchait. La cause était sa page, ouverte d'avant. Lire la fiche AVANT de
chercher dans le produit (`CLAUDE.md` §1 bis, `AGENTS.md`).

**Ce qui est fait** : `EnvoiAuClient.tsx` reconnaît une action inconnue
(`unstable_isUnrecognizedActionError` de `next/navigation`) et écrit
`PAGE_VIEILLIE` au pied. **Pour éprouver une page vieillie sans rebâtir** :
réécrire l'en-tête `next-action` des requêtes avec un identifiant inconnu,
c'est le vrai serveur qui répond « inconnue » (voir la suite).

## LE DEVIS SANS GLISSEMENT : branche `claude/devis-croix-plus-a-droite` (16 octobre 2026)

**Ce qui est fait** : sur le devis seulement, plus de glissement ; la croix
seule retire, avec « Annuler ». Elle est en `absolute -right-5 -top-3` dans la
rangée de la description (`pr-[42px]`), et l'enveloppe `.atlas-ligne` reçoit
`-mr-5 pr-5` pour ne pas la couper : elle masque ce qui dépasse pour se
refermer. Sur grand écran, `sm:-right-3` l'arrête au bord de la colonne Qté.

**Le piège** : remettre la croix dans `LigneRetirable` la recouperait au bord
de `.atlas-glisse`, qui défile. C'est pour ça qu'elle ne pouvait pas aller plus
loin avant.

**Ce qui reste** : les autres écrans (prix, informations, note vocale,
planning, liste des chantiers, nouveau chantier) glissent toujours ; sa demande
visait le devis.

## LE PLANNING DÉCOUPÉ EN DOUZE FICHIERS : sur `main` le 16 octobre 2026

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

## SUR SON PC, APRÈS UN REDÉMARRAGE : RALLUMER DOCKER AVANT TOUTE MESURE (14 octobre 2026)

**Docker Desktop ne se relance pas tout seul quand son PC redémarre**, et ses
sessions se ferment avec lui. Payé deux fois dans la même batterie commune, le
14 octobre : la base de test et Redis étaient éteints, et rien ne le disait
clairement.

**Les symptômes, qui accusent tous le mauvais coupable :**

| Ce qu'on voit | Ce que c'est |
|---|---|
| `ECONNREFUSED` dans une suite, ou au seed | la base est éteinte, pas cassée |
| `verifier-rouge-prealable` rend « illisible » des deux côtés | le moteur des suites n'a pas pu démarrer |
| une commande lancée en arrière-plan « n'a pas fini avant la fin de la session précédente » | le PC a redémarré pendant qu'elle tournait |

**Le geste, sûr, il n'efface rien** (les conteneurs et leurs données restent) :

```bash
docker info >/dev/null 2>&1 || powershell -c 'Start-Process "C:\Users\Flori\AppData\Local\Programs\DockerDesktop\Docker Desktop.exe"'
docker start atlas-postgres atlas-redis      # puis attendre « healthy » : docker ps
```

**Donc, en reprenant une session coupée, avant de croire un rouge :**
`docker ps`. Et une batterie interrompue se reprend par
`npx tsx scripts/verifier-ce-qui-a-bouge.ts`, pas en entier.

---
## LES VÉHICULES DE L'ENTREPRISE : sur `main` le 15 octobre 2026

Branche `lot/vehicules-code`, dossier `C:/Users/Flori/AppData/Local/Temp/atlas-lot-vehicules`.
Codé sans batterie, à sa demande. Joué ici : types, style, les contrôles statiques
du lot, `test-vehicules.ts`, `test-vehicules-rls.ts`, `test-export-entreprise.ts`
sur une base jetable migrée de 0 à 0131, et le parcours dans un navigateur
(feuille titrée, papier non reconnu puis classé, PDF servi, case corrigée, vue
salarié). **Pas joué ici** : la lecture par l'IA (aucune clé) et les champs de
fichier sur un vrai iPhone : à essayer sur son espace. Batterie jouée (commune, 14 octobre).

## LA FICHE DE SÉCURITÉ COMPLÈTE ET LA CARTE GPS : sur `main` le 15 octobre 2026

| | |
|---|---|
| la règle | `pointsDuMinimumLegal` (les huit points, faits ou non : Signer les montre tous), `minimumLegal` (leur reste, ce qui bloque), `etatDesParties` (« Fait » ou « À remplir » à côté de chaque partie, même source), `refusDeFinaliser`, `lecturesManquantes`, `validite` dans `src/lib/fiche-securite.ts` ; le croquis dans `src/lib/croquis-securite.ts` |
| l'écran | `FormulaireFicheDeSecurite.tsx` (six étapes, puis signatures et envoi), `Croquis.tsx` (éditeur plein écran) |
| la base | `completerLaFicheSignee` ajoute une lecture ou l'enregistrement à une fiche signée **sans la rouvrir** ; Paysage ne liste une fiche à équipe qu'enregistrée |
| la carte | `src/lib/carte-du-point.ts` (tuiles, une fois pour l'écran et le PDF), `CarteDuPoint.tsx`, `/api/carte/tuile` et `/api/carte/adresse` (gardées, comptées, ouvertes au salarié) |
| la position | `next.config.ts` : `geolocation=(self)`. Le `()` du premier jour tuait « Relever ici » ; deux contrôles le tiennent |

**Le piège** : `contenuRecu` ignore `lectures`, `prevention`, `envois` et
`finaliseeLe` venus de l'écran. Ils ne s'écrivent que par leurs actions,
sinon un enregistrement ordinaire forgerait la lecture d'un ouvrier.

## LA MAIN D'ŒUVRE QUI S'ADDITIONNE : sur `main` le 14 octobre 2026

Branche `lot/main-doeuvre-par-tva`, dossier `atlas-app-lot-mo`, migration 0130.
Avant de toucher la main d'œuvre du devis (`ARCHITECTURE.md` §459) :

- **c'est une LIGNE** (drapeau `main_doeuvre`), jamais un montant d'en-tête ;
  « dont main d'œuvre HT » en est la somme, `mainDoeuvreDesLignes` ;
- **la facture n'a pas suivi** : elle saisit encore son « dont » à la main ;
- niveau 3 (migration, argent) : **batterie entière, avec son accord**.

## LA TVA QUI NE SE RÉCUPÈRE PAS : sur `main` le 14 octobre 2026

Branche `claude/tva-non-recuperable`, migration 0129. Avant de toucher aux achats
(`ARCHITECTURE.md` §460) :

- **`tva_deductible` veut toujours dire « ce qui compte »** : le total, le
  relevé et la calculette le somment sans rien savoir des natures. Ne pas les
  faire recalculer ailleurs ;
- **la part se calcule au dépôt, jamais ne se reçoit** : le navigateur envoie
  la TVA du ticket (`tvaTicket`) et la nature, `creerAchatTva` et
  `completerRepasAchat` appellent `recuperation`. Un écran trafiqué ne fait
  pas compter un hôtel ;
- **une ligne sans nature est un achat d'avant 0129** : elle garde sa ligne
  « TVA déductible » d'avant. Rien ne la réécrit ;
- **la mention de l'entreprise se COCHE, elle ne s'écrit pas dans l'appli** :
  sa question « et sans stylo ? » a été tranchée, la loi la veut sur la note.

## LA CAMPAGNE QA : 13 octobre 2026, SUR `main`

Avant de toucher la fiche de sécurité, les rôles ou le limiteur :

- **la fiche se ferme dans le `WHERE`, pas avant l'écriture** : `enregistrerLaFiche`
  et `signerLaFiche` exigent `signee_le IS NULL` ; `rouvrirLaFiche` ne touche une
  fiche transmise que si `peutRouvrirUneFicheTransmise` (tout rôle sauf salarié) ;
- **une photo de la fiche ne part que par la fiche** : `supprimerPhoto` refuse
  une photo tenue par une fiche et rend `{ ok: false, raison }` ;
- **ce que le téléphone envoie se borne dans `src/lib/`** : `ecritureRecue`,
  `refusDeLaSignature` (vrai PNG), `retourRecu`. Ne pas revalider à côté ;
- **la durée et l'équipe** : une seule règle, `dureeEtEquipeModifiables`, posée
  sur un chantier par `dureeEtEquipeModifiablesIci` ;
- **Redis** : `MagasinLimiteRedis` échoue tout de suite pendant une reconnexion,
  et `verifierLimite` compte en mémoire. Ne pas remettre d'attente ;
- **l'établi QA de son PC** : Postgres 55432, Redis 56379, `npm run qa:preuve`.
  Jamais `qa:reset`, jamais `docker compose down -v`. Il pousse `qa/campagne`
  lui-même.

## LA MENTION DU RÉPERTOIRE DES MÉTIERS : 9 octobre 2026, PAS ENCORE SUR `main`

Branche `claude/domain-name-availability-check-9rqv57`, migration 0128. Avant
de toucher l'en-tête des pièces (`ARCHITECTURE.md` §458) :

- **la mention est libre et facultative** : aucun texte trouvé ne dit laquelle
  un artisan porte depuis le RNE. Ne pas la rendre obligatoire, ne pas en
  imprimer une d'office ;
- **une seule fonction compose la ligne**, `ligneSiret` dans
  `document-commun.ts` : « SIRET …, RM 33 », le SIRET seul, ou la mention
  seule quand le SIRET manque ;
- **figée comme le SIRET** sur le devis et la facture (`entreprise_numero_rm`) ;
  l'avoir la lit par la facture. La fiche de chantier et la mise en demeure ne
  l'impriment pas : elles n'ont pas été demandées.

## LES DEVIS EXPIRÉS : 8 octobre 2026, SUR `main`

`devis_expire` dans `getPlanificationEtat`. Ne pas le remettre dans « Sans
date » : il s'y posait sans signature. Les trois gestes réutilisent l'envoi de
l'écran Devis et la pose de « Poser à sa place » (§456) ; ne pas leur écrire un
chemin à eux. Sur `main` le 8 octobre (batterie commune).

## SUR `main` : LA DÉCENNALE ET LE MÉDIATEUR RAPPELLENT (7 octobre 2026)

Ils ne bloquent plus ni le devis ni la facture : la feuille d'envoi du devis
les rappelle (`rappelsDuDevis`, `ARCHITECTURE.md` §451). Ne pas les remettre
dans `manquesDuDevis` : c'est sa règle. Migration 0124 : l'attestation déposée
est lue par l'IA (`attestation-lue.ts`, `lire-attestation.ts`), et ce qu'elle
trouve se rappelle. Lecture réelle non éprouvée ici (aucune clé).

---

## LE TÉLÉPHONE ET LE N° TVA JUSTES : 7 octobre 2026, PAS ENCORE SUR `main`

Un téléphone se lit par `telephoneLu`, et par lui seul : l'écran comme les trois
actions (`chantiers/nouveau`, `chantiers/[id]/coordonnees`,
`clients/[id]/coordonnees`). Le micro de la fiche refuse AVANT de dicter
(`refusAvantDeDicter`) : refuser une note à l'arrivée la perdrait.

Réuni dans la branche `claude/tva-fr-d-office`, avec deux décisions du patron
du 7 octobre (planche `appli/verifier-la-tva.html`, la B) :

| | |
|---|---|
| la case n° TVA porte « FR » d'office | fiche à la création, « Ses coordonnées », facture en sous-traitance (`DEBUT_NUMERO_TVA`) |
| « FR » seul | une case VIDE (`numeroTvaVide`) : il ne bloque jamais, ni l'écran ni le serveur |
| la forme | bloque (lot téléphone et TVA) |
| la clé, recalculée sur le SIREN | une ligne rouge et « Mettre FR… », **sans bloquer** : `avisSurLeNumeroTva`, monté par `AvisNumeroTva.tsx` et relu par aucune action |

**Ne pas faire relire l'avis par le serveur** : sa condition, « faut pas que ça
bloque ». Une erreur de la formule doit coûter une ligne rouge, jamais un devis.
Le n° TVA ruisselle déjà de la fiche au devis (`devis.ts`) puis à la facture
(`instantaneDuDevis`) ; `test-documents-en-regle-db.ts` le tient.

## SUPPRIMER DU PLANNING : 7 octobre 2026

Branche `claude/supprimer-du-planning`. Avant de toucher une suppression au
planning :

- **`QuestionDeSuppression` n'écrit rien** : elle rend la main à
  `retraits.retirer`. Ne pas y brancher `supprimerChantierAction`, les six
  secondes d'annulation en dépendent.
- **`aRetire` tient le tiroir du bas** tant qu'un retrait attend : sans lui,
  « Annuler » part avec le dernier client sans date.
- **`acceptations_defaites` ne se réécrit pas** : `atlas_app` n'y a ni
  UPDATE ni DELETE (migration 0123). Une suite qui doit la nettoyer le fait
  sous `postgres`.
- **Défaire une acceptation passe par `deplanifierDansLaTransaction`** :
  ne pas recopier le retrait du planning.
- **Un serveur de développement sans `ATLAS_URL_PUBLIQUE` bloque l'envoi des
  devis** (adresse locale) : les suites du devis rougissent alors sans défaut.
  `run-e2e-tests.ts` la pose ; à la main, la poser aussi.

## LES TRAVAUX D'UN CLIENT : 7 octobre 2026, puis 26 décembre 2026

Migrations 0126 (`travaux_a_la_main`) et 0261 (`travaux_en_plus`). Avant de
toucher « Travaux à faire » :

- **`travauxAffiches`** décide seule de la liste : la base (devis envoyé, sinon
  travaux à la main, sinon brouillon), puis les travaux en plus. Ne pas relire
  le devis ailleurs.
- **`listeOuAjouter`** dit où va un ajout, **`travailAuRang`** ce qui
  s'enlève : jamais une ligne du devis (sa règle du 26 décembre 2026 : un
  travail ajouté va sur la fiche, jamais sur le devis ; ARCHITECTURE §773).
- **`casesDuJour`** construit les cases depuis la liste DU JOUR, cochées comme
  le dernier retour. Ne pas revenir aux cases du dernier retour.

---

## LA DOUBLE VÉRIFICATION : 7 octobre 2026, SUR SA BRANCHE

Branche `claude/double-verification`, migration 0125. Avant de toucher la
connexion :

- **le code s'exige dans `authorize`** (`src/auth.ts`), jamais dans une action :
  toute connexion par mot de passe y passe, mot de passe oublié compris ;
- **les routes `POST /api/auth/callback/*` sont murées sauf Google et Apple**
  (une liste qui OUVRE) : un nouveau fournisseur `Credentials` reste fermé ;
- **aucune session avant le code** : `connexions_en_attente` + cookie
  `atlas-connexion-en-attente`, puis le fournisseur `second-facteur`. Ne pas
  inventer de session « à moitié entrée » ;
- **Face ID n'y passe jamais** ; Google et Apple, si ;
- **plus d'obligation depuis le 6 décembre 2026** (sa demande, `ARCHITECTURE.md`
  §644) : elle s'allume dans Réglages, pour qui le veut.


## LA FACTURE SUIT LE DEVIS : 7 octobre 2026, SUR `main` LE 8

Branche `claude/acompte-retire-des-notes`, migration 0127. Avant de toucher la
facture, le devis ou leurs totaux (`ARCHITECTURE.md` §457) :

- **la remise ne porte que sur les lignes du devis** : `recoitLaRemise` dans
  `totauxAvecReduction`. Toute ligne de facture passée à cette règle doit
  porter son `supplement`, sinon un travail ajouté se remise à tort ;
- **les acomptes du devis voyagent avec son total** (`PromesseDuDevis`) : ne
  jamais les recompter sur le total de la facture ;
- **l'échéance vient du délai du devis** ; les Réglages ne servent qu'à une
  facture sans devis ;
- **`emettreFacture` refuse une facture en retard sur le devis** : ce n'est
  pas un bug de suite si un test qui corrige un devis puis émet rougit.

Batterie entière pas jouée : elle est due avant `main`.

## POSER UN CLIENT À SA PLACE : 7 octobre 2026, SUR `main` LE 7

Branche `claude/add-quote-client-to-schedule-ve9xn7`, migration 0122. Avant de
toucher un envoi de devis ou la pose au planning :

- **`dates_fixees_par_artisan`** : le lien montre les jours où le chantier est
  POSÉ (lus au planning à chaque ouverture) et n'écrit que l'accord. Sans place
  au planning, il redevient le lien d'avant (`joursFixesDeLEnvoi`).
- **`accord_sur_papier`** : une acceptation saisie par le patron, jamais un
  clic du client. Ne pas la présenter comme une signature en ligne.
- **`planifierDansLaTransaction`** est la pose elle-même ; `planifierChantier`
  ne fait que l'envelopper. Ne pas la recopier.

## LA FACTURE ET LE DEVIS EN RÈGLE : 3 au 5 octobre 2026, SUR `main` LE 6

Branche `claude/tva-invoices-business-municipalities-lk2sjy`, migrations 0117
et 0118. Trois choses à savoir avant de toucher une facture ou un envoi :

- **Une suite qui envoie un devis ou émet une facture par la porte du patron**
  doit avoir une entreprise en règle (`scripts/_entreprise-en-regle.ts`) et,
  pour la facture, une adresse de client ou de chantier ;
- **un client qui accepte une date dans ses 14 jours** doit cocher la demande
  expresse (`demarrageAnticipe`), sinon `enregistrerReponse` refuse ;
- **la sous-traitance vit dans les taux** : `factures.autoliquidation` vrai
  veut dire taux à 0 en base. Ne jamais écrire un taux sur une telle facture
  sans passer par `majAutoliquidationFacture`.
- **sur le devis, elle vit sur le chantier** (`chantiers.autoliquidation`,
  migration 0119) : ses lignes de prix suivent le taux du devis, à zéro. Tout
  écrivain de lignes de prix passe par `lignes-prix.ts`, dont la garde
  `sansTvaSurLeChantier` refuse les taux ;
- **« Entreprise » est une civilité** (`CiviliteClient`), et
  `estUneEntreprise` dit qui est une entreprise, pour la porte « Vos
  entreprises » comme pour la sous-traitance.

Pourquoi : `ARCHITECTURE.md` §443. Batterie à jouer avec son accord.

## L'APPLICATION SUR ORDINATEUR : 3 octobre 2026, SUR `main` LE 6

**À savoir avant de toucher à un écran** : il n'existe pas de version
ordinateur d'une page. Le cadre seul change au-delà de 1024 px, dans
`globals.css` (« L'ORDINATEUR »). Un élément qui flotte au-dessus du contenu
prend `.atlas-colonne-fixe`, une feuille qui monte du bas `.atlas-feuille`,
jamais `fixed inset-x-0 mx-auto max-w-md` : sur ordinateur il se poserait sous
la barre de gauche. `ARCHITECTURE.md` §447, `test-sur-ordinateur-e2e`.

## LES COULEURS DU PLANNING : 29 septembre 2026, sur `main` le 30

Branche `claude/couleurs-du-planning`, migration 0113. Tout passe par
`fondDeLEtat`, qui lit `--atlas-etat-<état>` ; `CouleursDesEtats` pose ces
variables au-dessus des trois écrans qui montrent ces états (planning, envoi,
Réglages Équipe). **Un écran neuf qui montre rien, incomplet, complet ou
au-delà doit être enveloppé par `CouleursDesEtats`**, sinon il garde les
couleurs d'avant. Pourquoi : `ARCHITECTURE.md` §435. Batterie commune jouée, sur `main` le 30
septembre.


## LE MESSAGE DU DEVIS : 29 septembre 2026, sur `main` le 30

| | |
|---|---|
| **les règles** | `src/lib/message-client.ts` : `[autre-date]` (`clauseAutreDate`), `[validite]` (`clauseValidite`, obligatoire en devis), `EnvoiDuDevis` exigé par `composerMessageClient` |
| **les deux chemins** | premier envoi : `envoyerAuClientAction` rend `modeleMessage` et `envoiDuDevis`, `ouvrirLaMessagerie` les exige ; relance : `src/app/chantiers/[id]/export/page.tsx` lit l'envoi (`envoiOuvert`) |
| **la base** | migration 0115, ses messages réécrits (éprouvée sur base habitée) |
| **le piège** | une suite qui écrit SON message en base ne le retire pas : une suite d'envoi qui compte sur le message d'Atlas doit le remettre elle-même |
| **le détail** | `ARCHITECTURE.md` §438, `docs/message-du-devis.md` |

## LA LISTE DES RÉPONSES DE L'ASSISTANT : 29 septembre 2026, sur `main` le 30

`docs/assistant-questions-reponses.md` s'ENGENDRE (`npx tsx
scripts/engendrer-questions-reponses.ts`) : ne jamais la corriger à la main.
Une question ajoutée à `scripts/_questions-mode-emploi.ts` y entre à la
prochaine génération. §439.

« Comment fonctionne X » ne passe pas par la recherche : `visiteDemandee` rend
l'écran, `fichesDeLEcran` ses fiches, dans l'ordre du fichier. Une fiche mal
rangée (mauvais `ecran`) manque donc à la visite. §440.

## L'ASSISTANT RÉPOND SUR SES DONNÉES : 28 septembre 2026, SUR `main`

Zone `src/lib/fiches-mode-emploi/fonctionnement.ts`. **Piège** : la fiche de
conservation dit « rien ne s'efface tout seul » parce que la purge n'est pas
branchée ; quand elle le sera, `test-mode-emploi` rougira, et la fiche doit
alors dire les durées de `src/server/retention.ts`. §433.

Puis la zone `artisan` de `scripts/_questions-mode-emploi.ts` : ses questions
jouées, à enrichir plutôt qu'à réécrire. Une question qui rate se corrige par
les mots-clés, `EXPRESSIONS` ou une fiche neuve, jamais en changeant la
question. Le jour de l'atelier entre par `consigneDuJour` ; une période se
compte par `bilanDeLaPeriode`, jamais par le modèle. §434.

## SES DATES AVEC LA CORRECTION : 27 septembre 2026, PAS SUR `main`

| | |
|---|---|
| **la base** | `drizzle/0109_jours_souhaites_a_la_correction.sql`, colonne `jours_souhaites` d'`envois_devis` |
| **l'écriture** | `enregistrerReponse` (branche non acceptée), l'action de `src/app/devis/[jeton]/actions.ts` lui passe les dates |
| **la lecture** | `preparerEnvoi` rend `joursDuClient` ; `premiereProposition` décide ce que la feuille pose ; `ExportClient` affiche « Ses dates » |
| **les suites** | `test-correction-devis` (base), `test-propositions-de-jours` (pure) |
| **reste** | la batterie entière avant `main` |

## LE CONTRAT D'ENTRETIEN — 26 et 27 septembre 2026 (lots 1 et 2, sur `main`)

| | |
|---|---|
| **les règles** | `src/lib/contrats-entretien.ts` : période, passages, totaux, mensualités, arrivée, relecture |
| **la base** | `drizzle/0107_contrats_entretien.sql`, `contratsEntretien` et deux colonnes de `chantiers` ; `en_tete_fige` (0264, 27 décembre 2026) : l'entreprise et le client figés à l'envoi, lus par `enTeteDuContrat` pour la page et le PDF ; un brouillon montre le jour |
| **le dépôt** | `src/server/repositories/contrats-entretien.ts` ; le PDF `src/server/pdf/contrat-pdf.ts` |
| **les écrans** | `src/app/clients/[id]/contrat/`, la page du client `src/app/contrat/[jeton]/`, le PDF `src/app/api/contrats/[id]/pdf` |
| **l'arrivée** | `contextePlanning` appelle `poserLesPassagesArrives` avant de lire |
| **les suites** | `test-contrats-entretien` (pure), `test-contrats-entretien-db` (atlas_app) |
| **la facture (lot 2)** | `terminerChantier` bâtit celle d'un passage (`poserLaFactureDuPassage`) ; Terminés lit `totalPrevuTtc` ; l'automatisme vit dans `factureDuPassageAvecSonCompteRendu`, appelé par `envoyerFicheAction` |
| **le piège** | la facturation A s'enregistre et s'imprime, mais ne crée aucune facture : c'est le lot 3 |
| **les dates du mois (27 sept.)** | règles `src/lib/dates-du-mois.ts`, base `drizzle/0108_dates_du_mois.sql`, dépôt `src/server/repositories/dates-du-mois.ts`, tiroir `src/app/planning/DatesDuMois.tsx`, page du client `src/app/contrat/dates/[jeton]/` ; suites `test-dates-du-mois` et `test-dates-du-mois-db` |
| **le brouillon quitté (29 sept., branche `claude/contrat-quitte-dans-chantiers`)** | l'écran s'écrit à chaque geste (une file, `enregistrer()` dans `ContratClient.tsx`) ; l'accueil lit `contratsEnCours` (le dernier contrat de chaque client, tant qu'il n'est pas accepté), `BrinChantier.sorte` choisit le retrait ; suite `test-contrat-quitte-e2e`. §436 |
| **retirer sans couper le lien (29 sept., même branche)** | migration 0114 `retire_de_la_liste_at` ; `seRetireSansEffacer` et `retireDeLaListe` (`chantier-etat.ts`) ; `BrinChantier.retrait` choisit l'action ; suite `test-retirer-sans-casser-le-lien-e2e`. **Piège** : un devis envoyé ne mène pas à une adresse portant son identifiant (sa reprise est `/planning`), on le cherche par son nom. §437 |

## MON AGENDA EN SIMPLE : 26 septembre 2026

Codé sur `claude/simplifier-mon-agenda-2lexkg`, **pas sur `main`** : il a
interdit la batterie, et le lot est de niveau 3 (migration 0102). Pour livrer :
lui demander le moment, jouer `npm run verifier:avant-livraison` dans le dossier
du lot, puis pousser. **Piège à connaître** : débrancher Google efface ses
identifiants ; c'est pourquoi la saisie reste accessible quand rien n'est
configuré (§418).

## L'ASSISTANT DÉBRIDÉ — 26 septembre 2026, PAS SUR `main`

| | |
|---|---|
| **la branche** | `claude/is-this-normal-6jbxjy`, batterie non jouée (il l'a interdite sans son accord) |
| **le schéma des outils** | `schema-outils.ts` le déduit du Zod de chaque outil. Ne jamais revenir à une fiche écrite à la main |
| **la boucle** | `ResultatLLMAvecOutils.appels` : plusieurs appels par tour, chacun avec son `id` et ses `parametres` ; `unAppel()` pour les faux fournisseurs |
| **les nouveaux outils** | `lire-factures.ts`, `lire-equipes.ts`, `lire-rappels.ts`, `lire-diagnostics.ts` |
| **le panneau** | toucher le gris ferme, croix de 44 px, 44 px de gris toujours visibles (`AssistantSidebar.tsx`) |
| **le piège** | un outil appelé deux fois portait le même identifiant : Anthropic refuse la requête, le patron lit « indisponible » |
| **le détail** | `ARCHITECTURE.md` §420, `docs/assistant-debride-verdict.md` |

## VOIR UN EXEMPLE DE FACTURE — 26 septembre 2026

Branche `claude/invoice-preview-mock-data-ti2n5y`. `src/app/reglages/VoirUnExemple.tsx`,
`src/app/api/factures/exemple/pdf/route.ts`, `genererPdfFactureExemple` dans
`src/server/repositories/factures.ts`, `src/lib/facture-d-exemple.ts`. Niveau 3 : batterie
avant `main`, **uniquement sur son accord**. Détail : `ARCHITECTURE.md` §421.

## LA HAUSSE D'UN DEVIS REPRIS — 26 septembre 2026, PAS SUR `main`

| | |
|---|---|
| **la règle** | `src/lib/hausse-du-devis.ts` : taux lu (0,1 à 100, une décimale), prix unitaire augmenté en décimal, arrondi demi vers le haut, toujours recalculé depuis la base |
| **la reprise** | `src/lib/reprise-des-prix.ts` : l'ancien prix reste, le tarif du jour est `prixGrille` (sort « grille-proposee ») |
| **la base** | migration 0106 : `lignes_prix.prix_ancien`, `prix_grille`, `chantiers.reprise_grille`, `hausse_reprise` |
| **l'écriture** | `appliquerLaReprise` (`reprise-du-devis.ts`) ; `modifierLignePrix` efface `prix_ancien` au premier prix TAPÉ (comparé en valeur) |
| **l'écran** | `RepriseDuDevis.tsx`, en tête de `DevisCompletClient`, caché sur un devis figé ou qui n'est pas une reprise |
| **joué** | tsc, lint, suites `test-hausse-du-devis`, `test-reprise-des-prix`, `test-reprise-du-devis-db` (atlas_app, sait rougir), 8 suites base voisines, `test-repartir-du-client-e2e` seule (11/11), parcours regardé à 390 px |
| **pas joué** | la batterie entière, à sa demande du 26 septembre : obligatoire avant `main` (niveau 3) |
| **reste** | « Reprendre le devis » sur un devis expiré (écran d'envoi) n'a pas la bande : il rouvre le même devis, dont les lignes ne sont pas « reprises » |

## MA TVA À LA CALCULETTE — 25 septembre 2026

| | |
|---|---|
| **les écrans** | `src/app/termines/tva/collectee/`, `deductible/`, le tableau commun `TableauCalculette.tsx` |
| **la porte** | `LigneMontant` avec `lien` : le mot ouvre, le chiffre copie ; sans `lien`, la rangée entière copie |
| **la règle** | `src/lib/tva-par-taux.ts` : `regrouperParPiece` range les lignes du relevé par pièce (une facture, un avoir, un acompte sur devis) ; chaque ligne porte sa répartition, ses parts exactes sous « d'abord le taux le plus haut » ou ses poids à proportion, que `partsDesLignes` arrondit une fois, sans jamais changer un total (planche A du 26 décembre 2026, méthode des taux du 27, `ARCHITECTURE.md` §780) |
| **le dépôt** | `piecesDuReleve` (`factures.ts`), qui prend le relevé que `tvaDeLaPeriode` a lu : « TVA collectée » et la liste de Ma TVA en font les mêmes pièces, sans seconde lecture |
| **le surligné** | toucher une pièce ouvre sa facture surlignée (`lienDeLaPiece`, `src/app/termines/tva/piece-du-releve.ts`) ; la place se lit dans le PDF servi (`bandesDeLaPage`, `src/lib/surligner-le-papier.ts`), par les libellés que le papier imprime (`src/lib/lignes-du-papier.ts`) |
| **les suites** | `test-tva-par-taux`, `test-tva-par-taux-db`, `test-surligner-le-papier` (toutes les typographies), `test-tva-calculette-e2e`, `test-tva-collectee-par-facture-e2e` |
| **le piège** | `LigneReleveTva.tauxTva` est une MOYENNE sur une facture mixte : ne jamais l'afficher comme un taux |
| **le second piège** | sous une police à chasse fixe (Cousine), pdf.js rend « TVA 20 % » en trois morceaux : un libellé se lit sur la rangée, jamais dans un seul morceau |

## LE RETOUR ENVOYÉ SE MODIFIE — 25 septembre 2026

| | |
|---|---|
| **l'écran** | `src/app/planning/TravauxAFaire.tsx` : le bloc « N retours envoyés » est un bouton qui rouvre le dernier retour |
| **l'action** | `modifierLeRetourAction`, `src/app/planning/retour-actions.ts`, mêmes gardes que l'envoi |
| **la règle** | `retourModifiable` (`src/lib/retour-intervention.ts`) : envoyé aujourd'hui (Paris), quelle que soit la journée où la fiche est ouverte (corrigé le 26 septembre 2026) |
| **le dépôt** | `modifierLeDernierRetour`, refuse tout retour qui n'est pas le dernier, ou pas d'aujourd'hui |
| **les suites** | `test-retour-intervention-db.ts`, `test-travaux-a-faire-e2e.ts` |

## GLISSER POUR REVENIR — 25 septembre 2026

Le geste appuie sur l'élément `data-geste-retour` de l'écran : une flèche neuve
sans cette marque n'a pas de geste. Sur la branche `claude/swipe-back-gesture-t2ki42`,
batterie non jouée. `ARCHITECTURE.md` §415.

## MOT DE PASSE OUBLIÉ — 24 septembre 2026

| | |
|---|---|
| **l'écran** | `src/app/mot-de-passe-oublie/`, public ; le lien est sur `FormulaireConnexion` |
| **la base** | `codes_mot_de_passe` et `reinitialiser_mot_de_passe`, migration 0100 |
| **le dépôt** | `src/server/repositories/mot-de-passe-oublie.ts` |
| **la suite** | `scripts/test-mot-de-passe-oublie-db.ts` |
| **ce qui reste** | un envoi réel par Brevo, à regarder sur son espace (ici, aucun e-mail ne part) |

## L'ASSISTANT DIT OÙ LES CHOSES SONT RANGÉES — 24 septembre 2026

Fiches de lieu, sommaire et preuves sans commentaires : `ARCHITECTURE.md` §411.
**Pour ajouter une réponse de l'assistant, on ajoute une FICHE** dans le
fichier de sa zone (`src/lib/fiches-mode-emploi/`, 459 fiches au 15 décembre 2026) et sa question
dans `scripts/_questions-mode-emploi.ts`, jamais une consigne au modèle.
`src/lib/mode-emploi.ts` ne porte que le type et la recherche.

---

## LA FLÈCHE RETOUR DE LA FICHE CLIENT ENREGISTRE — 22 septembre 2026

| | |
|---|---|
| **ce qu'il a vu** | fiche client remplie, retour : son client n'est pas dans « En cours » |
| **la racine** | seul « Je rédige à la main » enregistrait ; la flèche sortait en jetant la saisie |
| **où c'est corrigé** | `FormulaireNouveauChantier` : `sortirEnEnregistrant` — flèche, voile et Échap (`FermetureDeLaFeuille`) |
| **la règle** | `saisieAEnregistrer`, `src/lib/saisie-fiche-client.ts` — l'écart avec l'ouverture |
| **ce qui reste** | le geste retour du navigateur sur la fiche en page (`TODO.md`) |

---

## LA DATE D'UNE FACTURE EST CELLE DE SON ENVOI — 22 septembre 2026

| | |
|---|---|
| **ce qu'il a vu** | « Facturé le 21 septembre » un 22, sur une facture qu'il venait d'envoyer |
| **la racine** | `date_emission` posée à la création du BROUILLON (`poserLaFactureBrouillon`), jamais rouverte à l'envoi |
| **ce que ça touchait** | l'écran Terminés, le PDF du client, le délai de paiement, le relevé de TVA |
| **où c'est corrigé** | `emettreFacture`, **avant** la composition du PDF — plus bas, le papier archivé garderait l'ancienne date |
| **la règle** | `datesDeLaFactureQuiPart`, `src/lib/echeance-facture.ts` — pure, éprouvée sans base |

**L'échéance se DÉCALE du même nombre de jours, elle ne se recalcule pas.** La
refaire depuis le délai réglé écraserait celle qu'il a posée à la main avant
l'envoi ; la laisser en place raccourcirait le délai que le papier annonce (« à
30 jours à compter de la facture »). Ne pas rouvrir : le raisonnement complet
est dans `ARCHITECTURE.md` §403.

**Les factures DÉJÀ émises n'ont pas été touchées** — une pièce partie est
immuable, et réécrire la date de celle que son client a reçue serait pire que le
défaut. Si une ancienne facture l'intrigue, c'est ça.

---

## LA LIGNE OUVERTE D'AVANCE — devis ET facture

| | |
|---|---|
| la règle pure | `src/lib/ligne-ouverte-devis.ts` — `ligneOuverteAPoser` (devis), `ligneOuverteAPoserSurLaFacture` (facture sans devis), `ligneOuverteAEcrire` (ce qui la fait naître) |
| les écrans | `src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx` · `src/app/chantiers/[id]/facture/travaux-supplementaires/TravauxSupplementairesClient.tsx` |
| les suites | `test-ligne-ouverte-devis.ts` · `test-ligne-ouverte-devis-e2e.ts` · `test-ligne-ouverte-facture.ts` · `test-ligne-ouverte-facture-e2e.ts` |

**Le piège à connaître** : cette ligne n'existe PAS en base tant qu'il n'a rien
écrit, et ce n'est pas un détail d'implémentation. Sur le devis, une ligne vide
écrite d'office fait disparaître une dictée (panne du 7 août 2026) ; sur la
facture, elle s'imprime chez le client en face de 0,00 €. Toute écriture d'une
ligne de ces deux écrans passe donc par `idEnBase()`, et jamais par `l.id`.

**Et une suite qui appuie sur « + Ajouter une ligne » avant d'écrire sa
première ligne pose aujourd'hui une ligne VIDE de plus.** C'est ce qui a été
corrigé dans `test-facture-sans-devis-e2e.ts` et `capture-facture-sans-devis.mts`
le 22 septembre.

## PLUS DE TIRET AU MILIEU D'UNE PHRASE — 22 septembre 2026

*« Je ne veux plus de tiret, je veux des phrases normales, sans tiret en plein
milieu. »* 240 tirets et points médians réécrits dans tout ce qui s'affiche.

| | |
|---|---|
| le garde-fou | `scripts/test-aucun-tiret.ts`, dans `npm test` : il lit l'arbre TypeScript de `src/` (chaînes et texte d'écran, jamais les commentaires) et le texte des maquettes de `appli/` |
| ce qui remplace | virgule, deux-points quand la suite explique, point pour une phrase entière, parenthèses pour une incise |
| ce qui garde le sien | `src/server/documents-legaux/versions.ts` (une version publiée ne se modifie jamais) et la mémoire du dépôt, qui cite ses messages |
| le piège | le catalogue d'arrosage existe en DEUX copies identiques (`appli/` et `src/lib/arrosage/`) : toucher un libellé d'un seul côté fait rougir `verifier-arrosage-une-seule-source.mjs` |
| à l'écriture | `scripts/garde-tirets.mjs`, branché sur chaque écriture (`.claude/settings.json`) : il refuse la phrase avant qu'elle soit posée |
| à la poussée vers `main` | `tiretsDuLot` dans `garde-fusion-main.mjs`, **à tous les niveaux** : une maquette seule est de niveau 1 et ne joue rien, c'est par là que ça sortait |
| la règle, une seule fois | `scripts/_tirets.mjs`, lue par les deux. **Après tout changement de sa détection, la confronter aux fichiers affichés du dépôt** : c'est ainsi qu'on a vu 211 puis 4 faux refus, jamais en la relisant |

`ARCHITECTURE.md` §410.

## LA FICHE DE SÉCURITÉ — 22 septembre 2026

| | |
|---|---|
| la règle pure | `src/lib/fiche-securite.ts` : les mots de la MSA (`LIBELLES`), les points de vigilance, ce qui manque, ce qui est gardé d'une fiche à l'autre |
| le croquis | `src/lib/croquis-securite.ts` : les outils, la forme de chaque marque pour l'écran ET le PDF (`FORME_DES_MARQUES`), la feuille de 400 sur 300 où tout point est ramené (`pointDansLaFeuille`, `croquisDansLaFeuille`) |
| la base | `fiches_securite` (une par chantier, jsonb), `fiches_securite_photos`, `fiches_securite_memoire` — migration 0099, FORCE RLS ; `chantier_signe` (0266) : **une fiche signée est arrêtée** (sa règle du 26 décembre 2026), ce qu'elle dit du chantier s'écrit à la signature, part avec « Modifier », et une seule règle le relit (`ceQueDitLaFiche`, `src/lib/fiche-securite.ts`) ; `carte_signee` (0266, sa réponse du 27 décembre 2026) : la carte IGN gardée juste après la réponse de la signature (`after`), à part de `FicheEnregistree` et des lectures de la fiche (`COLONNES_DE_LA_FICHE`), lue par `arretDeLaSignature`, gardée par le seul `laCarteDeLaFicheSignee`, et seulement entière (l'IGN muet ou une tuile manquante : l'impression suivante réessaie) |
| le dépôt | `src/server/repositories/fiches-securite.ts` |
| les gestes | `src/app/planning/fiche-securite-actions.ts` (sous /planning : les salariés doivent pouvoir la lire) |
| les écrans | `src/app/planning/FicheDeSecurite.tsx` (bandeau), `src/app/planning/fiche-de-securite/[chantierId]/` (formulaire, signature, PDF), `src/app/paysage/fiches-securite/` (liste) |
| le PDF | `src/server/pdf/fiche-securite-pdf.ts`, son propre moteur (cases, signature, note de la feuille) ; `src/server/pdf/pdf-de-la-fiche-de-securite.ts` le compose depuis la base, pour la route et pour les suites : signée, avec le chantier et la carte qu'elle a signés ; en cours, avec celui du jour, même supprimé, et la carte que l'IGN rend ce jour-là (`carteDuPointImprimee`, une image assemblée) |
| les suites | `test-fiche-securite.ts` (règles + PDF), `test-fiche-securite-db.ts` (RLS, mémoire, purge), `test-fiche-securite-croquis-db.ts` (croquis tirés au hasard sur dix chantiers, bornes, PDF, rognage au pixel ; `GRAINE=` rejoue un tirage), `test-fiche-securite-e2e.ts` (le chemin entier) |

**UNE PHOTO APPARTIENT À L'ENDROIT OÙ ELLE A ÉTÉ POSÉE — 22 septembre 2026,
`ARCHITECTURE.md` §406.** Celle de la fiche ne se voit QUE sur la fiche : la
liaison `fiches_securite_photos` s'écrit dès l'ajout
(`ajouterPhotoDeLaFicheAction` → `attacherPhotoALaFiche`), et
`listerPhotosHorsFicheDeSecurite` la retire des photos du chantier — c'est elle
que lisent « Travaux à faire » et la pellicule du client. Toute pièce neuve qui
montre « les photos du chantier » emploie celle-là, jamais `listerPhotos`.

Deux conséquences à connaître : la fiche porte « Retirer » sur sa visionneuse
(elle est la seule porte, et une fiche signée refuse) ; et l'image entre par
`recevoirPhotoDeChantier`, le chemin commun aux trois écrans qui en posent —
une seconde porte d'entrée divergerait sur le nettoyage des métadonnées.

Une vignette de l'écran 3 s'ouvre avec `VisionneusePhoto`, celle de toute
l'application — ne pas en écrire une seconde (`CLAUDE.md` §3).

**Le piège à connaître** : `supprimerPhoto` demande aussi à la fiche avant de
mettre un fichier en purge. Une nouvelle pièce qui montre des photos du
chantier doit faire pareil, sinon la purge lui ouvre un trou des mois plus tard.

**Elle s'enregistre pendant qu'il écrit** (22 septembre 2026) : deux secondes
de silence, plus un envoi quand l'onglet passe en arrière-plan. C'est
`rafraichirLesEcrans: false` sur `enregistrerLaFicheAction` — sans lui, le
routeur refait les trois écrans du bandeau toutes les deux secondes sous ses
doigts. « Suivant » et « Retour », eux, rafraîchissent : c'est là qu'il quitte.
Pourquoi : l'écran porte des liens qui SORTENT de l'application, et iOS peut
décharger la page pendant qu'il lit.

**Un cadre de champ ne se pose jamais sur l'`<input>`** (22 septembre 2026).
Safari habille `input[type="time"]` à sa façon et jette le `box-shadow` : ses
deux heures se lisaient comme un seul encart blanc, alors que Nom et Prénom —
le même composant — montraient deux cadres. Le cadre vit donc sur un `<span>`,
qu'aucun navigateur ne rhabille. **Chromium ne reproduit pas ce défaut** : une
capture ici ne prouve rien de son iPhone.

**Le second piège, payé le 22 septembre 2026** : « Enregistrer le PDF » ne
s'écrit JAMAIS en `<a href="…?telecharger=1">`. Sur iPhone, un PDF servi en
`attachment` reste un document que Safari peint — il s'ouvre au lieu de se
ranger. Les deux seules portes sont `BoutonTelechargerDocument` (garder) et
`adresseDeLaVisionneuse` (regarder) ; `scripts/test-tous-les-pdf.ts` les tient,
et il suit maintenant une adresse rangée dans une variable.

## OÙ VIT UN GESTE DE LA FACTURE — 21 septembre 2026

Deux écrans portent les mêmes chiffres, et ils ne font pas le même métier.
Avant de poser un bouton sur l'un des deux, savoir lequel :

| | |
|---|---|
| `facture/travaux-supplementaires` | **il REMPLIT** : lignes, TVA, remise, main d'œuvre, règlements reçus |
| `facture` | **il VÉRIFIE** (arrêt 3) : les mêmes chiffres en lecture, et l'envoi |

**« Facture acquittée » est sur les DEUX, sous le net à payer** — sa correction
du 22 septembre 2026, après l'avoir cherché en vain sur la page où « À
facturer » le mène. Saisir un règlement compose le document ; solder le
constate, et le constat se fait aussi devant ce qui va partir. Il ne suit donc
pas `fige` mais son propre `acquittement`, fermé par l'ÉMISSION seule
(`ARCHITECTURE.md` §404).

**Et le total d'un BROUILLON ne se lit jamais dans `factures.total_ttc`** : la
colonne vaut « 0.00 » sur une facture née sans devis, et rien ne la réécrit
avant l'émission. Tout ce qui décide sur un brouillon appelle
`totauxAvecReduction` — c'est ce qui a coûté les règlements d'une facture
directe le 22 septembre 2026 (`ARCHITECTURE.md` §405).

Les pièces sont partagées, jamais recopiées : `ReglementsRecus` (prop `fige`,
et `carte` pour savoir s'il porte sa propre carte) et `LigneMainDoeuvre` (ses
trois gestes sont optionnels : figée, la ligne n'en a pas). Le nom d'un
règlement se lit par `nomAcompte` — ce qu'il a écrit d'abord, la déduction du
rang ensuite —, et l'acquittement par `tamponAcquittee`, celui du PDF.
`ARCHITECTURE.md` §396.

---

## LIVRER DEPUIS SON PC — ce que la nuit du 21 septembre 2026 a appris

- **un dossier = un verdict** : jouer le contrôle d'un second lot dans le même worktree écrase `.atlas-dernier-verdict.json` du premier — un worktree par lot, ou finir l'un avant l'autre ;
- **`verifier-rouge-prealable` veut `DATABASE_URL`/`REDIS_URL` posées telles quelles** (pas seulement `ATLAS_BASE_*`), sinon « illisible » des deux côtés ;
- **`next build` gonfle `tsconfig.json`** : le mettre de côté (`git stash push -- tsconfig.json`) avant `verifier-ce-qui-a-bouge` et avant de pousser, sinon « le lot a changé » au niveau 3 ;
- **une suite dont le nom porte « devis »** fait monter n'importe quel lot au niveau 3 : corriger une suite de ce nom coûte une batterie ;
- **les suites qui tuent un groupe de processus** laissent un orphelin sur Windows si elles ne le déclarent pas (`exigerUnSystemePosix`) — les arrêter par PID, jamais par nom.


## LA DATE D'UN CHANTIER TERMINÉ A DEUX SOURCES — et le planning n'est plus la seule

**Depuis le 21 septembre 2026** (`ARCHITECTURE.md` §400). Avant de toucher à
« Terminés » ou au rangement par mois :

| | |
|---|---|
| ce qui donne le jour d'un chantier | `dateDuChantier` = `date_planifiee ?? facture.date_emission` |
| ce qui l'emploie | le rangement par mois, le tri, et la ligne affichée — **la même fonction**, jamais trois lectures |
| ce qu'il ne faut PAS faire | écrire cette date dans `date_planifiee` : c'est la colonne du planning, et un chantier facturé redemanderait une place |
| ce qui est refusé | « retirer du planning » sur un chantier dont la facture est préparée — `DeplanificationImpossibleError`, levée dans le dépôt, rendue en valeur par les trois portes (`ARCHITECTURE.md` §401) |

## UNE ÉCRITURE DÉCLARE CE QU'ELLE CHANGE — sinon le RETOUR rejoue l'écran d'avant

**Son défaut du 20 septembre 2026 :** un chantier créé, un retour, et l'accueil
sans lui jusqu'au rechargement. Ce qu'une session doit savoir avant de chercher
un défaut d'affichage de ce genre :

| | |
|---|---|
| un lien vers un écran | l'écran est redemandé au serveur |
| **un retour** (flèche ou geste du navigateur) | la page **telle qu'elle a été rendue**, et aucun délai n'en sort |
| ce qui vide ce cache-là | une écriture qui le DIT — `revalidatePath` dans l'action |

Devant « je dois recharger pour voir », la question n'est donc pas « la lecture
est-elle juste » mais « **quelle écriture ne déclare pas cet écran** ».
`ARCHITECTURE.md` §391.

## L'ÉCRAN DE SON CLIENT A CHANGÉ — 20 septembre 2026

Quatre demandes en une soirée, codées **en un seul lot** à sa demande. Ce qu'une
session doit savoir avant de toucher `src/app/devis/[jeton]/` :

- **« Je ne donne pas suite » n'envoie plus rien par lui-même** : il ouvre une
  feuille de confirmation, sa réponse « la A ». Il avait fermé un de ses devis
  par erreur, et il n'y a AUCUN retour (`deja_repondu`). Le `submit` vit DANS la
  feuille, à l'intérieur du `<form>` — l'en sortir enverrait un formulaire vide ;
- **le repère `data-atlas="ne-pas-donner-suite"` n'est pas décoratif** : la
  suite qui garde « tout tient dans un écran » mesurait zéro sans lui ;
- **la cliente pose SES jours**, avec le geste de l'écran d'envoi
  (`toucherUnJourDuClient` = `toucherUnJour` avec une seule proposition). Ne pas
  réécrire cette règle ailleurs ;
- **le pluriel se décide sur les JOURS**, jamais sur le nombre de propositions ;
- **le serveur accepte une liste** (migration 0097, `jours_retenus`) et décide
  de la contre-proposition sur les JOURS, pas sur le premier d'entre eux ;
- **rien de la durée ni des créneaux ne descend jusqu'à elle** : le compte de
  jours se lit sur `joursProposes`, déjà envoyés. `test-creneaux-planning.ts`
  inspecte la charge sérialisée et doit rester vert.

`ARCHITECTURE.md` §395. Les planches restent en ligne :
`appli/le-refus-par-erreur.html`, `appli/proposer-ses-jours.html`.

---

## LA PREMIÈRE LIGNE DU DEVIS EST OUVERTE D'AVANCE — 20 septembre 2026

*« Quand j'ouvre la page du devis il doit avoir une ligne d'ouverte déjà. »*
Ce qu'une session doit savoir avant de toucher `DevisCompletClient.tsx` :

- **la ligne ouverte n'est PAS en base.** Elle porte l'identifiant réservé
  `ligne-ouverte` et s'écrit au premier mot (`src/lib/ligne-ouverte-devis.ts`).
  **Ne jamais la poser en base à l'ouverture de l'écran** : trois endroits
  lisent « aucune ligne » comme « la dictée n'a pas encore tourné », et sa
  panne du 7 août 2026 revient (`ARCHITECTURE.md` §394) ;
- **tout appel serveur qui prend l'identifiant d'une ligne passe par
  `idEnBase()`** — il l'écrit si besoin, une seule fois ;
- **l'identifiant de la rangée ne change JAMAIS à l'écran.** Le remplacer par
  celui de la base démonte la rangée sous React, et le champ où il écrit
  disparaît sans rendre sa valeur : c'est le prix perdu du 20 septembre ;
- **les suites n'appuient plus sur « + Ajouter une ligne » pour la première
  ligne** de cet écran. Celles de l'écran Prix, si.

## LE NOM COMMENCÉ PROPOSE, LE NOM ENTIER POSE — 20 septembre 2026

Sur la fiche client (`FormulaireNouveauChantier.tsx`), deux mécanismes vivent
côte à côte, et il ne faut pas les confondre :

- **`clientAPreremplir`** répond « est-ce certainement lui ? » et **pose** les
  cases vides. Elle compare des noms ENTIERS, et rend `null` sur le moindre
  doute — quatre Martins sans numéro, c'est `null`. **Ne pas la desserrer** :
  poser le numéro d'un homme sur la fiche d'un autre est le seul dégât de cet
  écran, et il ne se répare pas d'un clic ;
- **`clientsProposes`** répond « par quoi cela peut-il commencer ? » et
  **propose** une liste, qui attend son doigt. Elle ose là où la pose se tait.

Les deux arrivent par la MÊME action (`reconnaitreLeClientAction`, qui rend
`{ lui, propositions }`) : ne pas en ajouter une seconde, ce serait deux
requêtes par pause de frappe. Et le choix se retient (`choisiPour`), sinon la
liste se rouvre sous son doigt. `ARCHITECTURE.md` §399.

## LA FICHE D'INTERVENTION EST CELLE DE SA SIXIÈME PLANCHE — 20 septembre 2026

Six planches en une journée (`appli/fiche-intervention-*.html`), la sixième
codée sur son *« tu peux coder exactement cette planche »*. Ce qu'une session
doit savoir avant de toucher `FeuilleChantier` (`PlanningClient.tsx`) ou
`TravauxAFaire.tsx` :

- **les lignes du devis vivent dans le bandeau « Travaux à faire », fermé** —
  *« un devis de trois pages, ça va faire trop long sur le planning »*. Ne pas
  les remettre sur la fiche ;
- **le retour part toujours** — sans photo, sans tout cocher —, et **un
  chantier en porte plusieurs** (migration 0096, plus d'index unique). Les deux
  réglages de `/reglages/equipe` sont des RAPPELS, plus des verrous ;
- **le contour de la fiche est une `border`**, jamais un `box-shadow: inset`
  (les coins, sa photo du 20) ; « Ouvrir le devis sans les prix » est en noir
  gras ; « Ma note » en noir ;
- **« Terminés, Retour d'intervention »** — sans point.

`ARCHITECTURE.md` §389. Les planches 2 à 5 restent en ligne, écartées.

## LA FICHE DU JOUR DU PLANNING N'A PLUS UN BOUTON — noir un fait, or un geste

Sa planche du 18 septembre 2026, codée le 19 (`appli/planning-tout-ensemble-en-mieux.html`,
`docs/lot-planning-tout-ensemble.md`). Deux dessins portent tous les gestes de
la fiche : `MotEnOr` (un mot en or qu'on touche) et `MotAChoisir` (un mot parmi
d'autres, le retenu en noir souligné d'or) — `PlanningClient.tsx`. **Avant d'y
poser une capsule, un aplat ou un cadre, relire la planche** : c'est exactement
ce qu'il a fait retirer (*« j'en ai marre des gros boutons »*). Ce qui garde
l'ancienne forme, parce que la planche ne le dessinait pas : la liste derrière
« Client en attente », les formulaires « Un client » / « Autre chose », le
bandeau de « Déplacer ».

---
## UN SEUIL DE CONNEXION NE COMPTE QUE CE QUI RATE — et il sait rendre

**Le défaut du 17 septembre 2026, dans ses mots :** *« un ami s'était connecté à
mon appli via son tél, et sur le sien ça n'a pas marché »*. Cinq entrées
RÉUSSIES depuis un même wifi, et la sixième était mise dehors quinze minutes,
avec le bon mot de passe — le compteur montait avant `signIn` et ne redescendait
jamais.

Ce qu'il faut savoir avant de toucher à `src/server/rate-limit/` :

| | |
|---|---|
| le compteur monte **avant** le geste | c'est ce qui le rend atomique — ne pas le déplacer |
| un geste **réussi** appelle `rendreLimite(cle)` | il n'a rien à consommer : un seuil compte des essais qui RATENT |
| `DECR` nu est un piège | sur une clé absente il la crée à −1 **sans TTL** : un compteur immortel |

Le compteur d'échecs en base (`src/server/repositories/tentatives-connexion.ts`) faisait
déjà la bonne chose ; les deux disent enfin la même chose. Détail et pièges :
`ARCHITECTURE.md` §386.


## LA BATTERIE ENTIÈRE NE PROUVE QUE LE LOT

Depuis le 18 septembre 2026 : **une seule cause** fait repartir les cinquante
minutes — le risque propre du lot (niveau 3 sur SON diff). Ce que `main`
apporte, plancher compris, a déjà été prouvé par la session qui l'a écrit ; ce
qui reste à mesurer, c'est le lot **sur ce nouveau sol** — ses écrans, les
suites du fond si la base a bougé, la construction si le bâti a bougé, la
connexion derrière un proxy. `ARCHITECTURE.md` §387.

---
## CE QUE `main` APPORTE NE FAIT PLUS REPAYER LA BATTERIE

Depuis le 18 septembre 2026 : la gravité de ce que `main` apporte — devis,
acomptes, sécurité — a **déjà** été éprouvée par la session qui l'a écrite.
Seul son PLANCHER (migration, gabarit racine, accès à la base, configuration)
fait repartir la batterie entière ; sa gravité, elle, force `npm test`.
Le lot, lui, garde sa gravité pleine. `ARCHITECTURE.md` §382.

---

## UN ROUGE SE REJOUE SEUL — LA BATTERIE N'EST PLUS LE SEUL CHEMIN

Depuis le 17 septembre 2026 au soir : après une batterie rouge, on corrige, puis

```bash
npx tsx scripts/verifier-ce-qui-a-bouge.ts
```

Il rejoue ce qui était rouge et ce que la correction peut casser — quelques
minutes —, garde le rouge de ce qu'il n'a pas remesuré, et renvoie à la
batterie seulement si ce qui a bougé atteint le niveau 3. Il remplace
`verifier-apres-fusion.ts`. `ARCHITECTURE.md` §381.

---
## `main` QUI AVANCE NE COÛTE PLUS UNE BATTERIE

Depuis le 17 septembre 2026, `garde-fusion-main.mjs` ne regarde plus la **date**
de la dernière écriture — une fusion réécrit ce qu'elle apporte, et cela périmait
le verdict de tout lot vert dès qu'une session voisine fusionnait. Il compare des
CONTENUS, avec la fonction de la batterie (`scripts/_empreinte-des-sources.mjs`).

**Devant un refus de poussée, lire lequel des trois il annonce :**

| Ce qu'il dit | Ce qu'on joue |
|---|---|
| « le lot a changé depuis sa vérification » | le contrôle de son niveau (`npm run niveau` le dit) |
| « main a apporté N fichier(s) » | `npx tsx scripts/verifier-ce-qui-a-bouge.ts` — une minute, souvent rien |
| rien : la poussée passe | rien |

`ARCHITECTURE.md` §380.

---
## Les acomptes d'un devis SUIVENT sa correction — et le papier est tout noir

Depuis le 17 septembre 2026 : rouvrir un devis parti crée une nouvelle version,
et elle **garde l'échéancier posé** (30/50/75) au lieu de reposer le seul
acompte des Réglages — c'est la panne qu'il a vue. Le réglage ne vaut plus que
pour le tout premier devis d'un chantier ; un devis dont il a tout retiré n'en
reprend aucun. Et « + Ajouter un acompte » ne refuse plus en silence : la raison
s'affiche. `ARCHITECTURE.md` §377.

Le papier (PDF devis et facture) : toutes les écritures à l'encre, la ligne
d'en-tête du tableau et « BASE HT · TAUX · TVA » en gras noir. La teinte se
décide dans `teintesDe` et nulle part ailleurs. `ARCHITECTURE.md` §378.

## Une panne de base ne se lit plus « Réessayez » sur les règlements

Depuis le 17 septembre 2026, les trois gestes de règlement de `/termines/tva`
(« J'ai reçu le paiement », « Enregistrer ce règlement », la croix qui retire)
ne laissent plus une exception sortir de l'action : elle est journalisée avec
son code `SQLSTATE` et revient **en valeur**, avec la phrase de
`src/lib/panne-de-base.ts` — qui nomme la base et donne le geste sûr, rallumer
l'espace (`ARCHITECTURE.md` §379).

**Ce qui l'a provoqué :** sa capture du 17 septembre à 15 h 57, « Ce règlement
n'a pas pu être enregistré. Réessayez. » sur 495,00 € parfaitement dus. Le
produit était juste ; c'est sa base qui ne répondait plus, et rien ne le disait.

**Le réflexe qui aurait fait gagner l'heure**, et il vaut pour toute plainte de
ce genre : lire la fiche que son espace publie tout seul — la question GitHub
n° 47, « État du banc d'essai ». Elle porte le commit servi, l'état de la base
et ce que la migration refuse. « Serveur : répond sur le port 3000 » **ne dit
rien** d'une base morte : `/api/health/live` ne la touche jamais.


---

**Point de reprise :** 2026-09-17 · `main` — le menu du bas après un devis envoyé, et l'accueil qui se relit tout seul
(l'historique fait foi : `git log --oneline -20`)

---
## Le décor d'un écran se décide au NAVIGATEUR, pas au serveur

Depuis le 17 septembre 2026, ce qui entoure un écran — la barre du bas, le cadre
`atlas-contenu`, le panneau de l'assistant — est choisi par `CadreApplication`,
un composant client qui lit `usePathname()`. **Ne pas le remonter dans
`layout.tsx`** : la mise en page racine ne se rejoue pas sur une navigation de
lien, et le décor du premier écran de l'onglet vaudrait alors pour tous les
suivants. C'est ce qui faisait disparaître son menu du bas après un envoi de
devis. Les chemins publics, eux, restent tranchés au serveur — il n'y a pas de
session à y lire. `ARCHITECTURE.md` §384.

## L'accueil se relit tout seul, et ce n'est pas une notification

`VeilleDesNouvelles` relit l'accueil dès que la page redevient visible, et
toutes les trente secondes tant qu'elle l'est. C'est ce qui fait arriver la
réponse d'un client sans qu'il recharge. Atlas FERMÉ, rien ne sonne : la
notification poussée n'existe pas (`TODO.md`, en tête) — ne pas la présenter
comme faite.

---
## L'accueil vide : la porte du devis est au TIERS HAUT, poussée par deux ressorts

Depuis le 17 septembre 2026, quand aucun chantier n'est en cours, « Créer un
devis » descend au **tiers haut** (33,4 % mesuré) — *« découpe l'écran en 3 parts
égales, en partant du bas mets-le en haut de la deuxième »*. Avec des chantiers,
rien ne bouge (26 %). Ce n'est pas une place écrite en dur : deux ressorts
(2 contre 13) poussent le bloc, et **c'est la PLACE qui se mesure**
(`scripts/test-accueil-vide-porte-e2e.ts`, sur un compte sans ruban d'essai —
l'écran qu'il a), jamais le rapport.

**La leçon du lot :** « 2/3 haut » avait d'abord été lu « à 66 % », livré ainsi,
et c'est LUI qui a vu la capture — *« il est trop bas là ! »*. Une fraction se
lit dans les deux sens, un écran non. `ARCHITECTURE.md` §372 ; le second anneau
« Créer une facture » de la même planche reste à faire (`TODO.md`, en tête).

---

## Une proposition de date est une date de DÉPART, et le chantier colle les jours

Sa question du 17 septembre 2026 : *« un chantier de deux jours, je veux lui
proposer le 18 et venir finir le 22 — comment je fais ? »* Aujourd'hui,
impossible avant l'acceptation : les deux dates du calendrier d'envoi sont deux
**choix** (boutons radio chez le client), et la date retenue devient un bloc
d'un seul tenant (`creneauxDuChantier`, `envois-devis.ts`). Le morcellement
n'existe qu'**après**, au planning — et le client n'en sait rien.

**Codé le 18 septembre 2026** (`ARCHITECTURE.md` §388), et **sur `main`** :
la batterie entière est passée au vert sur ce lot, niveau 3 — c'est sa
migration `0095`, son schéma et le devis qui l'y portent. La planche `appli/deux-jours-pas-colles.html` (119)
raconte le chemin. Refaite le soir même — *« je comprends rien, l'idée c'est
que ce soit simple et joli »* — sur une seule idée : **un appui, un jour du
chantier**, puis refaite une troisième fois **sur le geste qu'il a dicté** :
un appui pose le premier jour et le chantier se remplit d'affilée, un appui
sur un jour du chantier l'efface sans rien décaler — l'appui suivant le remet
où il veut —, et un interrupteur « Deuxième proposition » pour que la cliente
choisisse.
`TODO.md`, en tête.

---

## Où un chantier est POSÉ se repeint en ENTIER après chaque geste

Depuis la migration 0085, `date_planifiee` + `creneau_debut` + la durée ne
disent plus où un chantier est : `creneaux_chantier` le dit, une ligne par
demi-journée, et les trois colonnes en sont dérivées. Un geste de l'écran qui
ne repeint que ces colonnes laisse donc une liste périmée — c'est la panne du
16 septembre 2026 (« la demi-journée retirée de Mr Julien ne se repose pas »),
où le chantier se peignait sur son ancien jour et réclamait une moitié qui
n'existait qu'à l'écran. Toute action qui pose, retire ou déplace rend
désormais ses créneaux. `ARCHITECTURE.md` §371.

Et une moitié libre se dessine à deux endroits — en queue de journée, ou sous
le nom du chantier qu'elle précède (`libresAvant`). Les deux montages doivent
porter les mêmes gestes : le second n'offrait pas « Poser ici », et la moitié
rendue ne pouvait pas se remettre d'où elle venait (même §).

## Les crochets des conditions générales ne se remplissent plus à la main

Depuis le 16 septembre 2026, l'assureur décennale et le médiateur se saisissent
dans « Mon entreprise » et remplissent tout seuls les articles 9 et 11
(`src/lib/mentions-obligatoires.ts`). Un crochet dont la valeur manque RESTE un
crochet : c'est ce qui le rend visible. `ARCHITECTURE.md` §368.

## « En cours » est clouée en haut du fil de l'accueil

Sa demande du 16 septembre 2026 : *« quand je descends, le "en cours" disparaît ;
il doit rester visible tant qu'il y a des chantiers »*. La rubrique est en
`sticky` dans le fil (`EcranChantiers.tsx`). **Les 10 px du haut sont portés par
le contenu du fil, jamais par le cadre qui défile** : une marge intérieure sur le
cadre rétrécit la zone où `sticky` peut clouer, et les chantiers repassent
au-dessus d'elle. Mesuré : `scripts/test-accueil-en-cours-colle-e2e.ts`.

## Avant de pousser : `npm run niveau`

Depuis le 14 septembre 2026, le niveau d'épreuve se calcule sur le diff —
`MAX(plancher, rayon d'impact, gravité)`. La commande le dit sans qu'on pousse
pour l'apprendre, et nomme les suites navigateur à jouer quand il rend 2. Le
détail : `.claude/rules/testing.md`, et `ARCHITECTURE.md` §365.

## Dernier lot — LES ÉQUIPES JOUR PAR JOUR, ET LA DURÉE AU RENVOI (15 septembre 2026)

Deux plaintes du matin. **La durée** : un devis refusé puis renvoyé repartait
de la dictée — `preparerEnvoi`/`creerEnvoi` relisent d'abord ce que le chantier
porte. **Les équipes** : décocher Julien le 4ᵉ jour le décochait partout.
Migration 0093 (`jour` nullable sur `equipes_du_chantier`, NULL = chaque jour,
rien converti) ; règle unique `src/lib/equipes-par-jour.ts` — ajouter → ce jour
et les suivants, retirer → ce jour seul ; `basculerEquipeDuChantier` prend un
`jour?` ; `ecrireLesCreneaux` fait suivre les lignes datées quand le chantier
bouge (`reporterLesEquipes`), et `planifierChantier` écrit les créneaux AVANT
la date du chantier pour cette raison. **Ce qui a changé de sens** :
`equipes.matin` / `apres_midi` = « au moins un jour » ; pour un jour, toujours
`equipesDuJour`. `ARCHITECTURE.md` §368.

**Piège vu en route** : `docs/verification-email.md` avait été écrasé par une
page HTML au commit `eb775d53` (une commande `md-en-page` mal visée) ; restauré
ici avec le constat DMARC qui devait s'y ajouter.

## Lot d'avant — LE PAPIER, LE MÊME POUR LE DEVIS ET LA FACTURE (14 septembre 2026, soir)

**À retenir :** un seul composeur dessine les deux pièces ; ce qui distingue
la facture passe par ses options (`apresTotal`, `tampon`, `informations`).
Les centimes des colonnes tombent juste par `lignesDuPapier` — ne jamais
recalculer un net de ligne ailleurs. Les acomptes reçus sont des
`paiements_facture` posés sur le brouillon, datés d'avant l'émission si c'est
la signature : c'est voulu, et `refusDuReglementRecu` en porte la règle.

**Ce que la suite navigateur a appris :** après « Créer la facture », l'écran
se relit (`router.refresh()`) mais React garde l'instance et ses `useState`
— titre vide, main d'œuvre absente. `FactureClient` est monté avec
`key={facture.id}` : une facture, un montage. **Reste la batterie complète
avant `main`.**
`ARCHITECTURE.md` §364 · `docs/le-papier-devis-et-facture-verdict.md`.

---
## Dernier lot — L'ADRESSE SE PROUVE PAR UN CODE (14 septembre 2026)

| | |
|---|---|
| sa demande | *« j'ai réussi à me connecter avec une adresse fausse qui n'existe pas ! […] un numéro envoyé par email à rentrer pour pouvoir valider son compte »* |
| ce qui est fait | après « Créer mon compte », le code reçu à l'adresse ; `GardeVerificationEmail` (layout) et `accueilPourEmail` ferment tout tant qu'il n'est pas entré ; `/verifier-email` pour un compte qui revient ; Brevo ou `dev` (`src/server/courriel/`) |
| ce qui décide | **une ligne dans `codes_verification_email`**, pas `email_verified` vide — les comptes existants, les salariés, Google et Apple n'ont pas de ligne et ne changent pas |
| la migration | **0091** — à appliquer avant de rejouer les suites |
| les suites | `test-code-verification`, `test-verification-email-db`, `test-creer-son-compte-e2e` (étendue), `test-env` (Brevo refusé absent en production) |
| **reste à lui** | créer le compte Brevo, vérifier l'adresse expéditrice, poser `BREVO_API_KEY` et `COURRIEL_EXPEDITEUR` dans son espace — sans elles, le banc tourne en `dev` et le code s'écrit dans le journal du serveur |
| le soir | « Retour » sur l'écran du code (session fermée, retour à `/bienvenue`) — il s'y était retrouvé enfermé sans code reçu |
| le détail | `ARCHITECTURE.md` §361 |

**Livré avec, le même jour :** « Entrer dans Atlas » mène aux documents légaux,
pas à l'accueil — la garde du layout ne se rejoue pas sur une navigation côté
client, et il avait travaillé une heure sans les avoir acceptés.

---
## Lot du 14 septembre 2026 — MODIFIER UN CLIENT DEPUIS SA FICHE

**À retenir :** `/clients/[id]/coordonnees` écrit SEULEMENT le client. L'autre
porte (`/chantiers/[id]/coordonnees`) reste, et reste utile — mais elle porte
l'adresse des travaux, et le client y reprend celle-ci quand il n'en a pas à
lui. Ne pas les fusionner : c'est cette confusion qui justifie le second écran
(`ARCHITECTURE.md` §364).

La porte est une ligne sous ses coordonnées, en OR (sa réponse « la A »). Elle
s'éprouve par `scripts/test-modifier-client-e2e.ts`, qui entre par la fiche —
pas par l'action — et vérifie en base que l'adresse du CHANTIER n'a pas bougé.

---
## Lot du 14 septembre 2026 — LES DOUZE SUITES ROUGES, ET DEUX ÉCRANS RESSERRÉS

**À retenir : la batterie rend 153/153.** Les douze suites navigateur rouges qui
vivaient sur `main` depuis le 11 septembre sont reprises une par une
(`TODO.md`, relevé du 13, barré).

| | |
|---|---|
| **dix étaient des contrôles périmés** | ils réclamaient un libellé retiré, une adresse d'avant la visionneuse, ou le décor du fournisseur de dictée remplacé le 9 septembre |
| **deux étaient de vraies pannes** | la flèche du devis ne ramenait plus à la feuille du planning (`ARCHITECTURE.md` §362) ; la fiche client et la page du client débordaient du téléphone (§363) |

**Sa décision à retenir, elle ne se rediscute pas :** *« on aura ce problème
sur beaucoup d'écrans, on pourra pas satisfaire tout le monde ; faut pas que
les caractères soient trop petits sinon c'est illisible, donc ils
défileront. »* La règle « une seule page » vaut sur SON téléphone ; en dessous,
l'écran défile — et le seul contrôle qui reste est que rien ne finisse sous la
barre d'onglets.

**Ce que ces reprises apprennent, et qui resservira :** un contrôle qui vise un
MOT, une ADRESSE ou un CENTRE DE LIGNE rougira le jour où le patron fait
changer l'écran. On vise la section, le fichier demandé, la fonction qui
décide, et le geste qu'il fait lui — le nom du chantier, pas le milieu de sa
ligne (`CLAUDE.md` §5 bis et §5 quater).

**La planche qu'il a regardée avant :**
`appli/resserrer-deux-ecrans.html` — ses écrans photographiés, avant et après.

---
## Lot du même jour — LA MAIN D'ŒUVRE SUR UN DEVIS VIDE, ET LA CLEF ABSENTE (14 septembre 2026)

**À retenir :** `normaliserConditions` n'écrit plus une clef absente — un
appelant qui ne règle qu'une chose n'a plus à relire l'entreprise pour
protéger les autres, et ne peut plus oublier la dernière colonne née (c'est ce
qui vidait les conditions générales à chaque photo de devis). Et un total HT
nul ne borne pas la main d'œuvre : elle se garde jusqu'à la première ligne.

Et le bloc « Notes / conditions » écrit la B qu'il a choisie dans l'heure :
« Mode de règlement : … », « Montant à régler … », « Solde restant à régler ».
Son retour :
`docs/devis-main-doeuvre-et-conditions-verdict.md`. `ARCHITECTURE.md` §360.

---
## Lot d'avant — 0087 NE VOYAIT PAS SES PROPRES LIGNES (13 septembre 2026)

**À retenir avant tout :** une migration qui met à jour des DONNÉES sur une
table sous `FORCE ROW LEVEL SECURITY` ne touche **rien** — le rôle qui migre n'a
pas `BYPASSRLS`, et sans contexte d'entreprise il ne voit aucune ligne. Aucune
erreur, zéro ligne mise à jour. 0087 ne s'en est aperçue que parce qu'elle
vérifie son travail par une contrainte ; les autres migrations de ce genre
échouent sans le dire. **À vérifier avant d'écrire un `UPDATE` dans une
migration.**

Le reste en découle : 0087 bloquée → 0088 à 0090 jamais tentées → le code lisait
`entreprises.conditions_generales` sur une base qui ne l'avait pas → Planning,
Terminés et Réglages tombaient, les cinq autres écrans tenaient.

`ARCHITECTURE.md` §358 · `scripts/test-migration-0087-base-habitee.ts` (rouge
avant, vert après, et sa première version mentait faute de porter la RLS).

---
## Dernier lot — UNE `date` EST UN JOUR, PAS UN INSTANT (13 septembre 2026, soir)

| | |
|---|---|
| le défaut | quatre suites (`poser-une-date`, `liberer-une-demi-journee`, `date-lointaine`, `deux-dates-calendrier`) rougissaient d'un jour sur un PC à Paris, vertes en UTC |
| la racine | le pilote `pg` rend une `date` en `Date` à minuit LOCAL ; `toISOString()` recule d'un jour à l'est de Greenwich. Drizzle se protégeait ; le `pool` brut, non |
| la correction | `src/server/db/client.ts` : `date` et `date[]` en texte au pilote, une fois. Les `instanceof Date ? toISOString()` des quatre suites sont partis |
| en chemin | `src/app/termines/page.tsx` comptait le mois en UTC — passe par `jourIso` (§177) |
| la migration | **aucune** |
| la suite | `test-date-est-un-jour-db.ts` — rougit sur l'ancien pilote dans n'importe quel fuseau |
| le détail | `ARCHITECTURE.md` §355 |

**LE PIÈGE :** une `date` relue par `pool.query` est désormais une **chaîne**,
jamais un `Date`. Ne pas remettre un `instanceof Date` « au cas où » : c'est
la couche qui vient d'être retirée.

---
## Lot du même soir — LA BASE SE RATTRAPE À CHAQUE ALLUMAGE (13 septembre 2026)

**Sa panne :** *« Plus rien ne fonctionne ! »* — « Planning » et « Terminés »
tombés ensemble, « Chantiers » debout.

**À retenir pour la prochaine panne de cette forme :** ce partage nomme la
cause. Planning et Terminés lisent l'entreprise ENTIÈRE (`getEntreprise`, un
`select()` sans projection, donc toutes les colonnes du schéma) ; la liste des
chantiers non. **Deux écrans par terre et un debout = une colonne manquante,
donc une migration non appliquée.** Reproduit contre une base arrêtée en 0087
sous le code de `main` : `column "conditions_generales" does not exist` (0090).

**La racine n'était pas la migration, c'était sa CONDITION** : les deux chemins
qui migrent — `.devcontainer/demarrer.sh` et le bouton « Chercher les dernières
corrections » — ne le faisaient que lorsque le code venait de bouger. Une
migration échouée n'était jamais retentée, et l'allumage suivant répondait
« déjà à jour ». Plus aucun geste ne rattrapait sa base.

Deux moitiés, et il fallait les deux : **la base se rattrape** à chaque allumage
et à chaque appui (rejeu gratuit, `_migrations` saute ce qui est appliqué), et
**l'écart se mesure** — la fiche de son espace porte une ligne « Base » qui nomme
les migrations manquantes, l'écran des Réglages le dit aussi, et le geste rendu
n'efface rien.

**Ce qui a été refusé :** toucher au `select()` sans projection de
`getEntreprise`. Ce serait le pansement — le schéma recopié à vingt-huit
endroits, et le prochain écart muet ailleurs.

`ARCHITECTURE.md` §356 · `scripts/test-migrations-banc.ts` ·
`scripts/test-retard-de-la-base.ts` (les deux éprouvés rouges).

---
## Lot du même soir — « JE PEUX TOUJOURS PAS CRÉER DE COMPTE » (13 septembre 2026, le soir)

| | |
|---|---|
| sa plainte | *« Je peux toujours pas crée de compte ! »*, capture à l'appui : « Une erreur · Cette page n'a pas pu s'afficher · Référence : 3285538552 » |
| reproduit | le parcours entier joué au navigateur sur une base privée de la migration 0089 rend **exactement** cet écran |
| la racine | une exception de la base sortait de l'action serveur : Next.js la remplace par un numéro, et rien n'était journalisé — le défaut muet qu'`AGENTS.md` interdit |
| la correction | `creerSonCompte` journalise l'erreur avec son `SQLSTATE` et rend un refus ; `src/lib/panne-de-base.ts` dit si le refus veut dire « base en retard », et donne le geste **sûr** (rallumer l'espace) |
| la suite qui manquait | `test-creer-son-compte-e2e.ts` — les seize questions dans un vrai navigateur, les trois lignes en base, puis la migration réellement retirée. Rougit sur le code d'avant |
| la migration | **aucune** |
| le détail | `ARCHITECTURE.md` §357 |

**PUIS SA REMARQUE DU SOIR, ET ELLE A CHANGÉ LE LOT :** *« arrête de faire du
rafistolage, va corriger le problème à la racine »*. Rendre la panne bavarde
était le préalable, pas la réparation. Deux racines ont suivi :

| | |
|---|---|
| le chemin LISSE était le seul éprouvé | trente-sept façons de remplir la porte, balayées (`test-porte-aucune-saisie-ne-tombe-db.ts`) : un capital de quinze chiffres faisait tomber la création entière. Borné dans `capitalEnBase`, là où la règle vit |
| sa machine savait, sans le dire | traité par le lot ci-dessus, livré le même soir (§356). Une lecture écrite ici en parallèle a été **jetée** : deux façons de lire un même état divergent toujours |

**CE QUI N'A PAS PU ÊTRE VÉRIFIÉ, et ne doit pas être présenté comme acquis :**
ce qui tombe sur SA machine. Le journal de son espace n'est publié nulle part,
et sa fiche (fiche GitHub n° 47) n'avait pas été réécrite depuis 08:31 alors
qu'il l'utilisait à 17:43 — donc son veilleur ne publiait plus. La cause la plus
probable reste une base en retard sur le code servi (son espace annonçait déjà
six versions de retard), et le refus neuf la nommera dès qu'il retentera.

**LE PIÈGE, pour toute suite qui entre par la porte :** la création de compte
**ouvre la session elle-même** — un second parcours part en « Avant de
commencer » tant qu'on n'a pas effacé les cookies. Et `networkidle` n'arrive
jamais sur un banc servi en mode développement : le bandeau de construction
interroge le serveur toutes les cinq secondes.

---
## Lot précédent — TERMINÉS : DEUX PORTES, LE MOIS CENTRÉ, ET L'ŒIL (13 septembre 2026)

| | |
|---|---|
| sa demande | sa capture, et quatre lignes : deux boutons sous la TVA, le mois centré, plus de « Tout » ni « À facturer », l'œil barré à côté de « 3 à facturer » |
| la planche | `appli/termines-l-oeil.html`, retenue le soir même : *« très bien, et par défaut on doit tout voir et on clique pour voir seulement les à facturer »* |
| ce qui est fait | `ListeTermines.tsx` : la rangée `portes-termines` (deux liens), `NavigationMois` centrée avec `enVeille`, la phrase de comptes à 17 px qui porte l'`Oeil` (`oeil-a-facturer`) |
| la règle gardée | **l'œil ouvert ignore le mois** — c'était celle de l'onglet « À facturer » (22 août, retard de facturation). Le mois se met en veille, il ne bouge pas |
| ce qui a DISPARU | `Onglet`, `Compte`, la section « Rien n'attend. Vous êtes à jour. » |
| le défaut attrapé après coup | sur un mois vide, la phrase et l'œil partaient avec la liste — un chantier d'août à facturer devenait invisible le 1ᵉʳ septembre. Trouvé par la suite jouée SEULE (la batterie remplit septembre avant elle) ; la phrase vit au-dessus de « Rien en … » |
| la migration | **aucune** |
| les suites | `test-onglets-termines-e2e` (+1 cas : l'œil dans les deux sens, et il refuse de conclure sans chantier à facturer) ; trois suites passent par l'œil au lieu de l'onglet |
| le détail | `ARCHITECTURE.md` §350 |

**Ce que la planche disait et que le code ne fait pas :** la planche d'abord
filtrait **le mois affiché** ; codé « tous mois confondus » parce que c'est sa
règle du 22 août, et la planche a été réalignée. À lui de dire si le mois en
veille lui va.

---
## Lot précédent — LA BATTERIE REFUSE DE REPARTIR POUR RIEN (13 septembre 2026)

| | |
|---|---|
| sa question | *« tu faisais tourner une batterie pour pousser quoi ? »* (10 septembre) — trois batteries complètes pour trois fichiers de suites |
| ce qui est fait | `verifier-avant-livraison` note son verdict (`_dernier-verdict.ts`, `.atlas-dernier-verdict.json` ignoré par git) ; `_portee-batterie.ts` refuse « rien n'a bougé » et « seules des suites ont bougé » (elle donne les `npx tsx`) ; tout le reste vaut batterie complète ; **seul un vert retient** ; `-- --forcer` passe outre |
| les suites | `test-portee-batterie`, `test-dernier-verdict` |
| le détail | `ARCHITECTURE.md` §359 |

**Livré avec :** le code du lot « six photos » ci-dessous, dont la doc était sur
`main` depuis le matin sans lui.

---
## Lot précédent — SIX PHOTOS NE FONT PLUS SIX CHANTIERS (13 septembre 2026)

| | |
|---|---|
| sa plainte | *« j'ai ajouté six photos, j'ai fait retour, il m'en a créé six avec une photo à chaque fois »* |
| la racine | `assurerChantier` (`FormulaireNouveauChantier.tsx`) lisait le chantier créé dans un état React — invisible pour la boucle d'envoi de `Pellicule`, qui garde la fonction d'avant la première photo — et effaçait la promesse dès qu'elle aboutissait |
| la correction | la promesse vit dans `chantierDeCetEcran` (une `useRef`), gardée jusqu'au bout ; l'état ne sert qu'au rendu ; « Je rédige à la main » lit la même référence ; elle ne s'efface que sur un échec |
| la suite | `test-photos-avant-le-chantier-e2e.ts` — six photos, compte en base ; rougit sur l'ancien code |

**LE PIÈGE, pour tout écran qui crée au premier geste :** ce qu'un geste déjà
en cours doit relire vit dans une référence, jamais dans un état
(`ARCHITECTURE.md` §349).

---
## Lot précédent — LA PLANCHE B DU DEVIS (13 septembre 2026)

| | |
|---|---|
| sa demande | *« code la planche la B »* — `appli/devis-remise-main-d-oeuvre-conditions.html`, ses réponses du 12 septembre |
| ce qui a changé | « Prix accordé au client » → **« Remise de N % »** (`LIBELLE_REDUCTION`, pièce renommée `Remise.tsx`) ; **« dont main d'œuvre HT »** sous le total HT (`main-doeuvre-devis.ts`, `LigneMainDoeuvre.tsx`, `devis.main_doeuvre_ht`) — nommée, jamais comptée, bornée au brut, champ vide à l'ouverture ; conditions réglées **en gras** sur le PDF (`notesEnGras`, `gras` dans la trace) ; **conditions générales** dans Réglages → Ce qui s'imprime (`conditions-generales.ts`, `entreprises.conditions_generales`, snapshot `devis.conditions_generales`), imprimées en annexe après le bon pour accord |
| la migration | **0090** |
| les suites | `test-planche-b-devis` (règle + trace), `test-planche-b-devis-db`, `test-planche-b-devis-e2e` ; les suites de la remise ont suivi le mot |

**LE PIÈGE : l'encodage des CGV est INVERSÉ.** `null` = texte d'origine
(la case arrive remplie, sa demande), `""` = effacé, texte = le sien. Ne pas le
« corriger » sur le modèle du texte de pied.

**CE QUI RESTE À LUI.** Deux crochets dans le texte d'origine — assureur,
médiateur — que l'écran compte tant qu'ils y sont. Les mentions légales
manquantes (décennale, médiateur, délai d'exécution) restent proposées dans
`TODO.md`, pas tranchées.
## Lot précédent — LES CALCULS, ET LES DEUX CHIFFRES QUI SE PERDAIENT (13 septembre 2026)

| | |
|---|---|
| sa demande | *« Il faut vérifier tous les calculs, corrige le problème à la racine ! Pas de code mort »* — et, la veille : *« si les lignes ne s'additionnent pas ou mal, c'est hyper grave et ça ne doit jamais arriver »* |
| ce qui était JUSTE | l'addition, les totaux, la TVA, la remise. Le devis à 5 400 € venait de la SAISIE, pas du calcul |
| **trois vrais défauts** | la multiplication d'une ligne écrite **trois fois** ; `onBlur` rangeant la valeur **d'avant** sur vingt-cinq champs ; le prix accordé **qui revenait tout seul**, une écriture perdue entre deux chemins du serveur — **le verrou qui la corrige vient du lot de la planche B**, trouvé le même soir des deux côtés |
| la migration | **aucune** (celle de la planche B, 0090, vient d'un autre lot) |
| les pièces | `src/lib/montant-de-ligne.ts` (neuf), `PrixAccordeAuClient`, `ChampsDuDevis`, `BrouillonSection`, `IdentiteClient`, `ChampTelephone`, `PlanningClient`, `CompteClient` |
| les suites | `test-montant-de-ligne.ts`, `test-valeur-du-champ.ts`, `test-remise-qui-revient-db.ts` — les trois neuves, les trois confrontées à leur défaut |
| le détail | `ARCHITECTURE.md` §351, §352, §353 |

**LE PIÈGE, ET IL SE REPRODUIRA :** un rouge intermittent qu'on met sur le
compte d'un « contrôle capricieux ». `test-reduction-devis-e2e` tombait une fois
sur deux depuis des jours ; c'était le produit qui perdait une écriture, et un
devis pouvait partir chez le client plus cher que promis. **Rendre le produit
bavard AVANT de conclure** (`AGENTS.md`).

**CE QUI RESTE À LUI :** sur la case « Qté », poser le doigt et taper « 2 » sur
une case qui affiche « 1 » donne **12**. C'est sa règle du 11 septembre ; à lui
de dire s'il la garde ou si l'entrée dans la case sélectionne tout.

---
## Lot précédent — JETER SA DICTÉE, ET LE LECTEUR MORT (13 septembre 2026)

| | |
|---|---|
| sa décision | *« C'est sur cet écran que je le voulais ! Car en cas de problème on peut supprimer la dictée comme ça »* |
| la racine | le glissement existait — sur l'écran Note vocale. Et le rendu « lecteur » d'`AnneauNoteVocale`, qui le portait, **n'était monté par aucun écran** |
| retiré | 244 lignes de composant, 40 règles de style, 3 animations que plus rien ne jouait |
| la migration | **aucune** |
| les pièces | `FormulaireNouveauChantier` (le geste), `AnneauNoteVocale` (757 → 513 lignes), `globals.css` (1812 → 1541) |
| les suites | `test-retirer-sa-dictee-e2e.ts` (neuve, jusqu'à la base), `test-geste-jamais-bloque.ts` |
| le détail | `ARCHITECTURE.md` §342 |

**LES DEUX PIÈGES, et ils se reproduiront ailleurs :** un tiroir « Annuler »
posé DANS la condition qu'il annule disparaît au moment du retrait — le geste
devient irréversible sans le dire. Et la pellicule des photos porte un second
tiroir sur ce même écran : sans repère, un contrôle vise le premier venu.

**CE QUI RESTE À LUI :** dire si la feuille de partage d'iOS range le fichier
(lot du PDF), et ce qui a fait échouer sa dictée de ce matin — la panne est
désormais journalisée, elle ne sera plus muette.

---
## Lot précédent — L'ESSAI DE QUINZE JOURS, ET CE QUI SE FERME (13 septembre 2026)

| | |
|---|---|
| sa demande | la planche `appli/l-essai-et-ce-qui-est-ferme.html` (10 septembre) : *« essai gratuit 15 jours »*, lecture seule au 16ᵉ jour, absences et retours réservés à « Entreprise ». Le code avait été commencé dans le dossier et laissé sans compiler ; il a dit *« finis déjà ça »* |
| ce qui a changé | la porte pose une ligne `abonnements` en `essai` (formule « on essaie tout », `FORMULE_DE_LESSAI`) ; `RubanEssai` en tête de l'accueil ; **`withEntreprise` passe la transaction en `READ ONLY`** quand l'essai est fini — Postgres refuse, `EssaiTermineError` ; bouton « Créer un devis » éteint + phrase, `EcranLectureSeule` sur `/chantiers/nouveau` ; `FonctionReservee` à la place des absences (Équipe) et des retours, pastille éteinte, `exigerFonction` sur les actions, `reglesDuRetour` au planning |
| la migration | **0089** — le statut `essai` entre dans la contrainte |
| la règle | `src/lib/abonnements.ts` : `etatDeLEssai`, `enLectureSeule`, `fonctionOuverte`, `formuleChoisie`, `texteDuRuban` |
| les suites | `test-abonnements` (règle), `test-essai-lecture-seule-db` (la transaction, sous `atlas_app`), `test-essai-e2e` (son geste) |

**LE PIÈGE : la seule porte.** `enregistrerLAbonnement` écrit avec
`{ pourSortirDeLEssai: true }`. Une écriture de plus qui devrait passer en
lecture seule se DÉCLARE là, elle ne contourne pas `withEntreprise`.

**Son Atlas à lui n'a pas de ligne d'abonnement** : rien de tout cela ne le
touche. Ne pas lui en créer une « pour voir ».

**CE QUI RESTE À LUI.** Le « 15 » dans l'article 14.2 des conditions générales
(version 3 — une version publiée ne se modifie jamais).

---
## Lot précédent — L'ACOMPTE SUR LE DEVIS, LA B (12 septembre 2026)

| | |
|---|---|
| sa demande | *« rajouter un acompte automatisé sur le devis, un peu comme on fait pour rajouter une TVA »* — planche `appli/l-acompte-sur-le-devis.html`, la B, six retours dans la soirée, puis *« Parfait code la B »* |
| ce qui a changé | sous « Total TTC » : une ligne dorée par acompte (taux **cumulé**, montant = ce qui tombe ce jour-là), « Reste à régler après acompte(s) », « + Ajouter un acompte » ; la phrase des conditions écrite sous les notes ; la colonne **Unité** après Qté ; le PDF porte l'échéancier sous le total et les phrases dans les notes |
| la migration | **0088** — `acomptes_devis` (rang 1..3, taux cumulé), RLS, trigger d'immuabilité comme `lignes_devis` |
| la règle | `src/lib/acomptes-devis.ts` — une seule fonction pour l'écran, le dépôt (`ecrireAcomptes` réécrit tout, borné, réaligné) et le PDF |
| corrigé en chemin | le PDF **envoyé** partait sans validité ni conditions réglées ; `donneesPdfDuDevis` sert désormais l'aperçu, l'envoi et la feuille sans prix |
| les suites | `test-acomptes-devis` (pur), `test-acomptes-pdf` (trace), `test-acomptes-devis-e2e` (son geste, gabarit iPhone) |

**LE PIÈGE DES TAUX.** Ils sont CUMULÉS, et c'est sa décision : « 50 » au rang
2 n'est pas « la moitié ce jour-là ». Le libellé le dit dès le deuxième
(« Acompte à mi-parcours 50 % » — sans parenthèses ni « réglés », sa correction du 13 septembre). La borne s'applique quand le doigt
QUITTE le champ — à la frappe, « 75 » commence par « 7 » et sauterait à 50.

**CE QUI RESTE À LUI.** Une « facture d'acompte » une fois le devis accepté —
posé dans la planche, sans réponse. Le devis DIT l'acompte, il ne le facture pas.

## Lot précédent — TOUT LE CIRCUIT PDF (13 septembre 2026)

| | |
|---|---|
| sa demande | *« va vérifier à tous les endroits où on peut télécharger ou regarder le pdf — je veux plus que ça se reproduise »* |
| trouvé | **la visionneuse ne peignait AUCUN document** depuis le 11 ; le planning ouvrait encore un onglet de Safari ; la route de la feuille écrivait ses en-têtes à la main |
| la racine | `pdfjs-dist` ≥ 5.5 appelle `Map.prototype.getOrInsertComputed`, absente des navigateurs d'avant 2025 |
| la migration | **aucune** |
| les pièces | `package.json` (pdfjs-dist **épinglé** 5.4.624), `PlanningClient.tsx`, `src/app/api/chantiers/[chantierId]/feuille/pdf/route.ts` |
| les suites | `test-tous-les-pdf.ts` (neuve : les deux portes), `test-visionneuse-pdf.ts` (+1 : l'épingle) |
| le détail | `ARCHITECTURE.md` §341 |

**LE PIÈGE, et il coûte tout l'écran :** ne PAS remonter `pdfjs-dist` sans
vérifier. `grep -c getOrInsertComputed node_modules/pdfjs-dist/build/pdf.mjs`
doit rendre 0 — sinon la visionneuse refuse tout document, chez lui comme chez
ses clients. Le build `legacy` ne sauve rien : il appelle la même méthode.

**LA RÈGLE À TENIR :** un écran ne remet jamais un PDF au navigateur. Deux
portes — `BoutonTelechargerDocument` pour garder, `adresseDeLaVisionneuse` pour
regarder.

---
## Lot précédent — SON ESPACE SE DÉBLAIE LUI-MÊME (12 septembre 2026, au soir)

## Dernier lot — RECONSTRUIRE L'ESPACE N'EFFACE PLUS SES CHANTIERS (13 septembre 2026)

| | |
|---|---|
| sa question | *« Ça va pas supprimer toutes mes données ? »* — devant le « Rebuild Container » que le lot précédent venait de lui conseiller |
| la réponse | **OUI**, en l'état. Et c'est lui qui l'a vue — **pour la deuxième fois** (10 août : *« ça va effacer tout ce qu'il y a en mémoire »*) |
| la racine | `preparer.sh` est le `postCreateCommand` : il tourne à chaque reconstruction et appelait le seed sans rien demander. Le seed VIDE la base ; la base, elle, SURVIT sur le volume nommé `atlas-pgdata` |
| révisé | le 25 octobre 2026 : la question vit dans le seed lui-même (`src/server/db/occupation-de-la-base.ts`), `base-habitee.mjs` a disparu. `ARCHITECTURE.md` §498 |
| ce qui était fait | la sonde `base-habitee.mjs`, supprimée depuis, — habitée (0), vierge (1), indéterminé (2). `preparer.sh` n'amorce que sur 1, et **le doute ne vide pas** |
| le piège fermé | le zéro d'un rôle qui ne traverse pas la RLS ne vaut pas « vierge » : il vaudrait la base entière. Mesuré auprès de la base, jamais déduit du nom du rôle |
| la migration | **aucune** |
| les suites | `test-base-habitee.ts` (neuve, jouée contre une vraie base dans cinq états, rouge contre l'ancien `preparer.sh`) |
| le détail | `ARCHITECTURE.md` §346 |

**Vider puis reconstruire reste le contrat du seed**, et les suites en
dépendent. Depuis le 25 octobre 2026, il refuse lui-même `atlas_dev` habitée.

**Avant toute reconstruction, chez lui :** `npm run sauvegarder:banc`.

---
## Dernier lot — UN REMÈDE QUI RÉUSSIT N'EST PAS UN REMÈDE QUI RÉPARE (13 septembre 2026)

| | |
|---|---|
| sa plainte | *« L'appli ne fonctionne toujours pas ! Je vais me coucher, répare ça ! »* — capture iPhone de 1 h 58 : un TÉLÉCHARGEMENT proposé à la place d'Atlas. **Quatrième nuit** de la même panne |
| ce que sa fiche disait | serveur debout sur 3000, veilleur en place, **404 du relais** — `[démarrage : ouvert]`. Datée 23 h 59 **UTC**, soit 1 h 59 chez lui : elle était VIVANTE, pas périmée |
| la racine | `veiller.sh` reposait `PORT_OUVERT=oui` sur la seule foi du mot rendu par `gh`, annulant au tour suivant la remesure posée le 31 août contre ce défaut exact. Son journal écrivait *« port 3000 ouvert au public »* toutes les cinq minutes **sur un port mort** |
| ce qui est fait | le remède est suivi de la mesure ; sans effet trois fois, il **cesse de se rejouer** et le dit. La remesure, elle, continue — un relais qui revient est repris seul |
| ce qui a DISPARU | le mot `ouvert` de la liste `ouvert\|hors-codespace\|sans-gh`, et la ligne de succès qui l'accompagnait |
| la migration | **aucune** |
| les pièces | `.devcontainer/veiller.sh`, `scripts/_verdict-port.mjs` (le geste du cas `ouvert`) |
| les suites | `test-port-remesure.ts` (réécrite sur la règle : elle compte **29 lignes de succès sur un port mort** contre l'ancien veilleur), `test-ouvrir-port.ts` (+1), `test-verdict-port.ts` (+1) |
| le détail | `ARCHITECTURE.md` §345 |

**AUCUN FICHIER DE `src/` N'EST TOUCHÉ.** Cette panne n'est pas dans le produit :
la requête n'atteint jamais Atlas. Ne pas chercher dans les écrans.

**CE QUI RESTE OUVERT, et c'est la vraie question.** La perte du port n'est
toujours **pas reproduite** — cet environnement n'a pas de Codespace. L'hypothèse
la mieux étayée est écrite dans `TODO.md` avec le geste qui la tranche :
son port 3000 serait *détecté* au lieu d'être *déclaré*, et « Rebuild Container »
appliquerait la déclaration que son espace n'a jamais reçue (piège du §55, pour
la cinquième fois). **Ne pas coder de remède automatique avant ce verdict** : une
reconstruction lancée seule rejoue `preparer.sh` chez lui, sans personne devant.

---
## Dernier lot — SON ESPACE SE DÉBLAIE LUI-MÊME (12 septembre 2026, au soir)

| | |
|---|---|
| sa plainte | *« L'appli ne répond plus corrige ça »* |
| ce que sa fiche disait | serveur debout sur 3000, **404 du relais** à l'adresse publique, et **quatorze versions de retard** — `M package-lock.json` |
| la racine | `mettre-a-jour.sh` prenait un fichier que la machine écrit elle-même pour du travail humain, et s'abstenait à vie. Le correctif du matin (« proteger-lock.sh ») ne pouvait pas l'atteindre : il faut recevoir du code pour recevoir ce correctif-là |
| ce qui est fait | `mettre-a-jour.sh` met `package-lock.json` de côté (`git stash push --`, récupérable) avant de juger l'arbre. Un vrai fichier modifié arrête toujours tout |
| ce qui a DISPARU | « proteger-lock.sh », ses deux appels dans `demarrer.sh`, et sa suite « test-proteger-lock » |
| la migration | **aucune** |
| les suites | `test-mise-a-jour-espace.ts` (+2 cas, rouges contre l'ancien script), `test-verdict-port.ts` (+1) |
| le détail | `ARCHITECTURE.md` §339, qui **corrige le §338 noir sur blanc** |

**LE PIÈGE À NE PAS REFAIRE.** Le §338, écrit trois heures plus tôt, avait
explicitement écarté cette correction — « un cas particulier posé à côté de la
règle générale ». L'objection valait contre un `git checkout --`, qui jette ;
elle ne vaut pas contre un `git stash`, qui rend. Et la couche ajoutée, c'était
l'autre : « proteger-lock.sh » n'enlevait rien et laissait la panne entière pour
tout espace déjà pris.

**CE QUI RESTE OUVERT.** Deux choses, dans `TODO.md` :
son espace porte encore l'ancien script (`git stash push -- package-lock.json`
puis rallumer, une dernière fois) ; et le **404 du relais sur le port 3000 n'est
pas reproduit** — le verdict et son geste sont corrigés, la cause ne l'est pas.

---
## Le même soir — MA TVA N'A PLUS QU'UNE LOGIQUE (12 septembre 2026)

| | |
|---|---|
| sa demande | *« Parfait ! Code exactement cette planche ! Trait pour trait ! »* — `appli/ma-tva-une-seule-logique.html`, après cinq retouches dans la soirée |
| ce qui a changé | l'écran `termines/tva` entier : le rythme en un mot sous les mois, trois montants qui portent leur mot entier, « Crédit de TVA » à la place d'un moins, les gestes d'achat SOUS le total, l'attente limitée à trois, deux preuves où chaque ligne dit son TTC **et** sa TVA, un total sous chacune |
| ce qui a DÉMÉNAGÉ | le régime encaissements / débits : de la feuille du relevé vers « Mon entreprise » (`src/app/reglages/ExigibiliteTva.tsx`), avec sa phrase d'écart calculée sur la période courante. `reglerExigibiliteAction` l'a suivi dans `src/app/reglages/actions.ts` |
| ce qui a DISPARU | `DeclarationsTva.tsx` (la ligne de provenance et sa feuille), la phrase sous l'attente, la phrase du crédit, les icônes des lignes d'achat, la seconde lecture du relevé sur cette page |
| la migration | **aucune** |
| les pièces | `src/app/termines/tva/page.tsx`, `RythmeTva.tsx`, `EnAttenteDePaiement.tsx`, `src/app/reglages/identite/page.tsx` + `IdentiteClient.tsx` (la fente `declarations`) |
| les suites | adaptées à la règle et non à l'ancien écran : `test-periodicite-tva-e2e`, `test-tva-au-paiement-e2e`, `test-tva-en-tete-e2e`, `test-achat-hors-periode-e2e`, `test-boutons-pleins` |

**CE QU'IL NE FAUT PAS REFAIRE.** Le brief (ChatGPT) demandait de *supprimer*
le régime, pris pour « un mode manuel et un mode automatique ». C'est un régime
fiscal posé le 14 août à sa demande (`docs/QUESTIONS.md`) ; le retirer
fausserait la TVA de qui a opté pour les débits. Il est sorti de la vue, pas du
produit — et il a été DIT au patron, deux fois.

**LE PIÈGE DU RYTHME.** Le mot « mensuelle » est un bouton de 44 px, mais le
trait doré vit sur un `<span>` intérieur : posé sur le bouton, il flotte un
centimètre sous le mot. L'autre mot flotte en `absolute` sous le premier, au
même bord gauche — une seule alternative, donc un seul mot.

---
## Le même jour — « TÉLÉCHARGER » N'EST PLUS UN LIEN (12 septembre 2026)

| | |
|---|---|
| sa plainte | *« Je peux plus télécharger en cliquant sur télécharger »* — capture iPhone, sous une facture, **la troisième sur ce bouton** |
| la racine | un LIEN remet le fichier au navigateur : iOS PEINT un PDF au lieu de le ranger, et n'en rapporte jamais le refus. Les deux correctifs d'avant s'annulaient (7 sept. : mentir sur le type → fichier illisible ; 10 sept. : vérité rétablie → ne descend plus) |
| la migration | **aucune** |
| les pièces | `src/components/atlas/BoutonTelechargerDocument.tsx`, et dans `src/lib/remise-de-fichier.ts` : `adresseDeTelechargement`, `messageDeTelechargementRate`, `nomAnnonceParLeServeur` |
| remplacé | les six `<a href download>` — facture, devis (écran et page du client), pièce du dossier, page publique de la facture |
| les suites | `test-telecharger-document-e2e.ts` (neuve, confrontée au silence qu'elle refuse), `test-remise-de-fichier.ts` (+5), et trois suites adaptées à la règle plutôt qu'à la balise |
| le détail | `ARCHITECTURE.md` §340 |

**LE PIÈGE, et il décide de tout :** ne JAMAIS revenir à un type générique pour
forcer l'enregistrement. Le type annoncé colle au fichier enregistré, et
`nosniff` interdit ensuite d'y reconnaître un PDF — c'est la page blanche du
10 septembre, sur un document intact.

**CE QUI N'EST PAS ÉPROUVÉ ICI :** aucun WebKit dans l'environnement de
l'agent, donc la feuille de partage d'iOS se juge sur SON téléphone. Chromium
prend la seconde voie (lien d'objet local), et c'est elle qui est verte.

**Plus aucun lien nu vers un fichier à ranger** (24 décembre 2026,
`docs/lot-dossier-client-sans-impasse.md`) : « Tout télécharger » et
« Télécharger mes données » en étaient, et dans l'appli installée le .zip
s'ouvrait à la place de l'écran, sans retour. Les deux passent par
`remettreLeFichier`, la preuve d'identité gardée devant le second.

---
## Encore avant — LE PDF SE REGARDE DANS L'APPLICATION, AVEC SA FLÈCHE (11 septembre 2026)

| | |
|---|---|
| sa plainte | *« quand j'ouvre le pdf pour voir la facture j'ai pas de touche retour »* — capture iPhone, le PDF peint par Safari dans un onglet neuf |
| la racine | les trois liens (`Voir la facture en PDF`, `Aperçu du PDF`, `Ouvrir`) remettaient le fichier au navigateur, `target="_blank"` |
| la migration | **aucune** ; une dépendance neuve, `pdfjs-dist` |
| les pièces | `src/app/documents/pdf/` (page + `VisionneusePdf.tsx`), `src/lib/visionneuse-pdf.ts`, `src/types/pdfjs-dist-webpack.d.ts` |
| les suites | `test-visionneuse-pdf.ts` (7), `test-visionneuse-pdf-e2e.ts` (son geste, gabarit iPhone, encre mesurée sur la toile) |
| le détail | `ARCHITECTURE.md` §335 |

**LE PIÈGE.** Le fil de travail de pdf.js vient de l'entrée `webpack.mjs` de `pdfjs-dist`
(`new URL(…, import.meta.url)`). Ne pas le remplacer par une copie dans
`public/` : pdf.js refuse un fil dont la version n'est pas la sienne, et la
copie ne suit pas le paquet. Et les pièces « page » du dossier client gardent
leur onglet — c'est l'adresse publique du client, sans en-tête d'application.

---
## Encore avant — CE QUI EST RETIRÉ NE REVIENT PLUS (12 septembre 2026)

**Sa plainte :** *« lorsqu'on retire un chantier posé au planning, il réapparaît
sur la page d'accueil ! »* Mesuré avant de corriger : c'était double — la ligne
revenait aussi **sur le planning**, six secondes après le geste, la base ayant
pourtant bien écrit la suppression.

**Ce qui est fait :** `useRetraits` redemande la page une fois l'écriture faite
(`router.refresh()`, qui traverse le démontage — l'écriture part souvent pendant
qu'il change d'écran), et `PlanningClient` retire de sa liste locale le chantier
que le serveur a effacé, comme le font déjà les six autres écrans. Le
`router.refresh()` recopié dans `EcranChantiers` est retiré (redite de
`Pellicule` aussi).

**Ce qui a été écrit puis DÉFAIT, pour ne pas le refaire :** un masque définitif
dans le crochet. La note vocale l'interdit — la clé du retrait y est le
chantier, pas la note : une note effacée puis réenregistrée serait restée
invisible.

**Ce qui tient ça :** `scripts/test-retrait-ne-revient-pas-e2e.ts` — son chemin,
le tiroir du planning puis l'onglet du bas, et la base interrogée. Jouée contre
la version d'avant, elle rougit sur le cas du planning.

**Ce qui reste ouvert :** rien de ce lot. À savoir si l'on y revient : les huit
listes qui suppriment passent toutes par ce crochet, donc une régression ici se
verrait partout à la fois. Détail : `ARCHITECTURE.md` §336.

---
## Lot précédent — LE PLAN D'ARROSAGE REPRIS, ET SES RÈGLES SOUS VERROU (11 septembre 2026)

**Ce qui est fait :** le calcul rend 7 tuyères en quinconce sur son couloir de
10 × 2 (sa règle du 18 août, morte le 24) et garde ses 9 turbines sur le 12 × 12 ;
le tracé passe le Ø25 une fois et va chercher chaque tête par une antenne Ø16 de
2 m au plus (`trace.ts` : `pied`, `antennes` ; `plan-dessine.ts` :
`piedDeLaTete`) ; la liste des pièces se lit sur le tracé, en trois zones
(`pieces.ts`) ; un croquis sans nourrice est refusé avec le geste qui débloque
(`croquis-complet.ts`) ; les réserves du calcul suivent le plan après une
discussion (`lePlan()` dans `actions.ts`) ; l'écran porte une carte par réseau,
les réserves sous le dessin, et plus une couleur en clair.

**Ce qui tient tout ça :** `scripts/test-regles-du-patron.ts` — dix-sept règles,
ses phrases, ses chiffres. **Un rouge ne s'y réécrit pas** : le code a tort, ou
c'est lui qui a changé la règle (sa phrase s'ajoute sous le repère, l'ancienne
barrée). `scripts/garde-regles-du-patron.mjs` le tient mécaniquement sur chaque
geste de chaque session.

**Ce qui reste ouvert, et à qui :**

| | Qui tranche |
|---|---|
| Le damier pour les turbines des grandes pelouses (§127 le disait ; le 23 août il a dessiné 9 alignées) — aujourd'hui : tuyères seulement | **lui** |
| L'amenée : lue sur le croquis (le piquage y est obligatoire) ou gardée à 30 m écrite à l'écran | **lui** — aujourd'hui 30 m, dit sous le plan |
| Les positions sur une vraie photo — jamais éprouvées : ce poste n'a pas de clé de vision | **son banc** |
| `appli/arrosage.html` et ses deux scripts, en sursis : le comptage par rangées de `listeMateriel` part avec eux | **lui**, après avoir vu l'écran |

**Pour reprendre :** `npx tsx scripts/test-regles-du-patron.ts` d'abord — si une
règle est rouge, ce n'est pas elle qu'on touche. Puis
`npx tsx scripts/capture-plan-arrosage.ts <dossier>` pour REGARDER le dessin,
avec le cas à quatre réseaux et un couloir. Détail : `ARCHITECTURE.md` §333 ;
document de retour : `docs/lot-arrosage-impeccable.md`.

## Dernier lot — LES ÉCRITURES D'UNE MÊME DONNÉE SE SUIVENT (11 septembre 2026)

| | |
|---|---|
| le défaut | poser une remise juste après l'avoir effacée la laissait à `null` — deux écritures, un ordre d'arrivée choisi par le réseau |
| la pièce | `src/lib/file-d-ecritures.ts` (pure), `src/components/atlas/useEcrituresALaSuite.ts` (le support) |
| la migration | **aucune** |
| les suites | `scripts/test-ecritures-a-la-suite.ts` (4, témoin compris) |
| le détail | `ARCHITECTURE.md` §334 |

**LE PIÈGE DE LA PREMIÈRE VERSION, deux fois.** La règle vivait dans le hook :
`useRef` hors d'un rendu lève « Cannot read properties of null », et rien ne
pouvait l'éprouver sans monter un écran. Descendue dans `lib`, elle se joue en
millisecondes. Puis le hook a gardé la file dans un `useRef` posé **pendant le
rendu** — ce que React interdit, et que le lint du dépôt a refusé. C'est
`useState(() => …)` qu'il faut : joué une fois, jamais rejoué.

---

## Dernier lot — LE PRIX ACCORDÉ AU CLIENT SUR UNE FACTURE (11 septembre 2026)

| | |
|---|---|
| ses mots | *« la réduction client cliquable comme sur le devis »* · *« reprends exactement celle du devis — couleur, forme, mots »* |
| la pièce commune | `src/components/atlas/Remise.tsx` (née `PrixAccordeAuClient.tsx`, renommée le 13 septembre), montée par le devis ET la facture |
| le serveur | `majReductionDeFacture` + `majReductionFactureAction` — ils n'existaient pas |
| la migration | **aucune** |
| les suites | `test-remise-facture-db.ts` (5), `test-facture-sans-devis-e2e.ts` (12) |
| le détail | `ARCHITECTURE.md` §332 |

**LE PIÈGE QUE LA BASE A ARRÊTÉ.** `factures_reduction_paire_ck` exige le
pourcentage ET le montant, ou aucun des deux. Écrire le seul pourcentage échoue
— et le message de `drizzle` ne dit PAS la contrainte : il faut lire la `cause`
de l'erreur (la suite le fait désormais).

---

## Dernier lot — PLUSIEURS TVA SUR UNE FACTURE, ET LE ZÉRO DU PRIX (11 septembre 2026)

| | |
|---|---|
| ses mots | *« je ne peux pas ajouter plusieurs TVA »* · *« le 0 est toujours présent »* |
| la racine | la grammaire TVA du devis réécrite en plus pauvre pour la facture, et `prixAEcrire` branchée sur un seul des deux écrans |
| la migration | **aucune** |
| les pièces | `TravauxSupplementairesClient.tsx`, `src/lib/reduction-devis.ts` (`tauxTvaPropose`), `DevisCompletClient.tsx` (sa liste en dur retirée) |
| les suites | `test-facture-sans-devis-e2e.ts` (11), les deux moitiés vues rouges |
| le détail | `ARCHITECTURE.md` §331 |

**LE PIÈGE À NE PAS REFABRIQUER.** Le champ du prix se vide à
l'INITIALISATION de l'état, jamais au rendu. Dérivé à chaque frappe, il se
viderait au premier « 0 » tapé — et « 0,50 » deviendrait impossible à écrire.

**ET LA RÈGLE N'A PLUS D'EXCEPTION — sa décision du soir :** une case de saisie
ne porte jamais de zéro, devis, facture et écran des prix compris. `prixAEcrire`
ne prend plus de drapeau. Ne pas rétablir le zéro d'une ligne offerte : le
montant calculé, lui, reste affiché à côté et dit la gratuité.

**Et le « − » d'une catégorie ne retire QUE ses lignes** : `retirerLignesDeFacture`
sans identifiant vide la facture entière. C'était sans conséquence tant qu'il
n'y avait qu'un groupe ; avec deux taux, cela emporterait l'autre.

## Dernier lot — « NOTER UN RÈGLEMENT » : LES CASES ONT UN NOM (11 septembre 2026)

| | |
|---|---|
| son choix | la planche n° 1 de `appli/noter-un-reglement.html` — deux cases nommées |
| ce qui change | « Payé le » / « Montant reçu » ; montant **vide** ; bouton éteint sans montant ; six mots sous le bouton |
| la racine | `<input type="date">` se formate selon la LANGUE DU TÉLÉPHONE : le sien écrivait « 09/11/2026 » pour un 11 septembre |
| la migration | **aucune** |
| les pièces | `src/app/termines/tva/EnAttenteDePaiement.tsx` |
| les suites | `scripts/test-tva-au-paiement-e2e.ts` — le motif `jj/mm/aaaa` visé dans un navigateur qui n'est PAS en français |
| le détail | `ARCHITECTURE.md` §330 |

**ET LA LIGNE ENREGISTRÉE A LA FORME DES CASES** : « Acompte payé le
11/09/2026 » à gauche, le montant à droite, aux mêmes places — on relit ce qu'on
a tapé là où on l'a tapé. Les règlements repris par la migration gardent
« Supposé réglé le … » : eux n'ont jamais été constatés.

**NE PAS REMETTRE LE CHAMP NATIF SEUL.** Le texte de la date est écrit par
l'application et le champ natif est transparent par-dessus : c'est ce qui rend
le jour lisible pareil sur tous les téléphones. Un contrôle qui lit la valeur
(`2026-09-11`) ne verra jamais revenir ce défaut — seul le texte affiché le dit.

---

## Dernier lot — LA TRACE DE RÉCEPTION TIENT EN UNE DATE (11 septembre 2026)

| | |
|---|---|
| sa demande | *« les phrases sont trop longues… Ouverte 11/09, la date en gras, l'heure tu supprimes ; et s'il coche la case, seulement réception confirmée le 11/09 »* |
| ce qui change | une seule date à l'écran, en gras, au format `11/09` — l'heure quitte l'affichage, elle reste en base (`ouverte_at`) |
| la migration | **aucune** |
| les pièces | `src/lib/reception-facture.ts`, `src/lib/jour.ts` (`jourCourt`), `src/lib/documents-du-client.ts`, `src/app/termines/tva/EnAttenteDePaiement.tsx`, `src/app/clients/[id]/PieceDuDossier.tsx` |
| les suites | `scripts/test-reception-facture.ts` (6), `scripts/test-reception-facture-db.ts` |
| la capture | `npx tsx scripts/capture-trace-reception.mts <dossier>` — quatre états, plus le formulaire ouvert |
| le détail | `ARCHITECTURE.md` §330 |

**LA PHRASE NE SE DÉCIDE PLUS DANS LES ÉCRANS.** `receptionEnMots` rend
`{ avant, date }` — la phrase déjà choisie, plus le jour à mettre en gras. Les
deux écrans qui la montrent ne portent aucune condition. Y remettre un `if`
recréerait la divergence que ce lot vient de retirer.

**ET LE CHAPÔ NE GARDE QU'UNE MOITIÉ DE PHRASE** — « Elles entreront au relevé
quand vous appuierez sur « Payée ». », en gras, entière. Les deux moitiés
retirées redisaient le titre de l'écran et le « quand ».

**ON NE DÉPLACE RIEN, ON RÉÉCRIT SUR PLACE — et cela a coûté deux allers-retours
le 11 septembre 2026 :** *« il fallait laisser les phrases où elles étaient,
juste les modifier »*. Les deux lignes « Reste à payer 1 476,00 € / Sur les
1 776,00 € » remplacent « reste sur … » **dans la colonne de droite**, là où
elle vivait, et seulement quand un acompte est passé. Le formulaire de saisie et
la ligne « émise le … » sont revenus tels qu'ils étaient.

---


## Dernier lot — LA PHOTO D'UN RETOUR EN BIBLIOTHÈQUE (11 septembre 2026)

| | |
|---|---|
| sa décision | planche `appli/photo-en-bibliotheque.html`, variante **avec la rangée** — *« Voilà je veux ça ! »* —, et toucher hors de la photo ferme |
| la migration | **aucune** |
| les pièces | `src/components/atlas/VisionneusePhoto.tsx` (liste + rang), `ListeDesRetours.tsx`, `Pellicule.tsx`, `surPhoto` dans `design-tokens.ts` |
| les suites | `test-onglets-termines-e2e.ts` (deux fichiers réels posés dans `.storage`, photo mesurée PLUS PETITE que l'écran, croix à droite, chevron, rangée, voile qui ferme) ; `test-boutons-arrondis.ts` borne la rangée |
| le détail | `CHANGELOG.md` du 11 septembre |

**LE PIÈGE.** `data-atlas="photo-en-grand"` reste le VOILE, qui couvre tout
l'écran — c'est lui qu'on touche pour fermer. Ce qui ne doit pas couvrir
l'écran, c'est `photo-ouverte`. Une suite qui mesurerait le premier en croyant
mesurer la photo rendrait un vert sur un plein écran.

---
## Dernier lot — LA FACTURE TÉLÉCHARGÉE S'OUVRAIT BLANCHE (11 septembre 2026)

| | |
|---|---|
| la plainte | *« lorsque je télécharge la facture je ne peux toujours pas la lire »* — page blanche, 3ᵉ fois |
| la racine | `/Length1` absent du programme TrueType embarqué — requis par la norme, jamais écrit par `pdf-lib` |
| la migration | **aucune** |
| les pièces | `src/server/pdf/polices-embarquees.ts` (neuf), `src/server/pdf/document-commun.ts` |
| les suites | `scripts/test-polices-embarquees.ts` (8), vue rouge contre le code d'avant |
| le détail | `ARCHITECTURE.md` §328 |

**CE QUI N'EST PAS PROUVÉ, ET QU'IL NE FAUT PAS PRÉSENTER COMME ACQUIS.** Aucun
moteur Apple ici, et les trois moteurs disponibles — `pypdf`, `qpdf`, PDFium —
sont justement ceux qui se passent de l'entrée : ils peignaient déjà le document
entier AVANT la correction. Ce qui est mesuré, c'est que l'entrée manquait,
que la norme l'exige, et qu'elle est désormais juste. Que ce soit **la** cause
de sa page blanche est une déduction — appuyée par la chronologie (typographie
embarquée le 8 septembre, première page blanche le 10). Deux documents témoins
lui ont été envoyés le 11 pour trancher ; **sa réponse est à chercher avant de
conclure**.

**ET LES FACTURES DÉJÀ ARRÊTÉES NE SE TOUCHENT PAS — sa décision du
11 septembre 2026 :** *« oui touche pas celles déjà arrêtées »*. Le lien du
client sert le fichier composé à l'arrêt, jamais un document régénéré : sa
F2026-000007 restera blanche chez un lecteur strict, et c'est voulu. Ne pas
reproposer de « réparer les anciennes ».

---

## Dernier lot — LE MICRO SUR LA FICHE QUI FACTURE, ET LA FICHE QUI APPREND (11 septembre 2026)

**Deux demandes dans un message, sur la fiche client qui mène à « Faire la
facture ».**

**1. Le petit micro est de retour.** *« Il faut rajouter la petite note vocale
comme sur la fiche client si on veut dicter les infos de la facture ! »* Il
était tombé la veille avec l'anneau et les photos ; seuls ces deux-là
nourrissaient le chiffrage. Une ligne : `FormulaireNouveauChantier.tsx`, le
`pourLeDevis &&` devant `<DicterCoordonnees>`. **L'anneau et les photos restent
dehors** — la raison qui les écarte n'a pas changé.

**2. Ce qu'il tape sur cet écran entre dans la fiche du client.** L'e-mail y
entrait **déjà** (c'est la moitié de sa demande qui marchait). La civilité, le
canal d'envoi et l'adresse du chantier, **non** — et sa capture porte les trois.

**La racine, et c'est ce qu'il faut retenir :** la règle « compléter le vide,
n'écraser jamais » était écrite **deux fois**, une par chemin menant à une fiche
connue. La copie de `creerChantierAction` — le chemin du client qu'Atlas vient
de reconnaître à l'écran, donc celui de sa demande — avait divergé en silence.
Une seule fonction désormais : `completerLaFiche`, dans
`src/server/repositories/clients.ts`. Détail et tableau : `ARCHITECTURE.md`
§327.

**Où c'est éprouvé :** `scripts/test-rapprochement-client-db.ts` (les deux
chemins côte à côte, et le refus d'écraser) et
`scripts/test-facture-sans-devis-e2e.ts` — celui-ci par SA porte : taper le nom,
voir « Repris de sa fiche », ajouter l'e-mail, faire la facture, relire la fiche.
Les deux suites ont été vues **rouges** contre la version d'avant.

---
## Dernier lot — LE « 1 » DES RETOURS RESTAIT ALLUMÉ APRÈS LECTURE (11 septembre 2026)

| | |
|---|---|
| sa plainte | *« je viens d'aller regarder le retour d'inter mais le petit 1 est resté visible »* |
| la migration | **aucune** |
| les pièces | `src/app/termines/retours/actions.ts` — `revalidatePath("/termines")` et `("/termines/retours")` |
| les suites | `scripts/test-onglets-termines-e2e.ts`, un cas de plus qui ne recharge JAMAIS |
| le détail | `ARCHITECTURE.md` §329 |

**CE QU'IL NE FAUT PAS CHERCHER AILLEURS.** Le compte était juste en base, et la
pastille ne compte que les non-lus depuis le 9 septembre. Ce qui mentait, c'est
la page gardée par le navigateur : la flèche d'en-tête **recule**
(`FlecheRetour`, `router.back()`), et un retour arrière rejoue la page d'avant
la lecture. Une écriture qui ne périme pas les écrans qu'elle change laisse
l'ancienne image sous son doigt.

**ET LES DEUX SUITES QUI COUVRAIENT LA PASTILLE ÉTAIENT VERTES**, parce qu'elles
rechargent (`page.goto`) — ce qui contourne précisément le mécanisme en cause.
Le cas ajouté parcourt son chemin à lui, sans un seul rechargement, et il a été
mis au rouge contre l'ancien code avant d'être cru.

---
## Dernier lot — GOOGLE ET APPLE SE MONTRENT AVANT D'OUVRIR (11 septembre 2026)

| | |
|---|---|
| sa décision | les deux marques se dessinent même sans clé — choix posé avec son coût, il l'a retenu |
| la migration | **aucune** |
| les pièces | `src/lib/fournisseurs-connexion.ts`, `src/server/cles-fournisseurs.ts` (neuf), `src/app/login/{page,actions,BoutonsFournisseurs}.tsx` |
| les suites | `scripts/test-fournisseurs-connexion.ts` (19) |
| le détail | `ARCHITECTURE.md` §325 |

**CE QUI NE SE DÉFAIT PAS SANS L'AUTRE.** L'affichage n'est tenable QUE parce
que `entrerAvecAction` refuse un fournisseur non branché **avant** Auth.js, avec
une phrase qui nomme ce qui manque et ce qui marche. Retirer ce refus rendrait
les boutons muets : `signIn("google")` sortirait vers la page d'Auth.js, et l'on
quitterait Atlas sans comprendre. Les deux vont ensemble, et une suite le tient.

**LA RÈGLE INVERSE EST MORTE, MAIS PAS PARTOUT.** *« Un bouton qui ne peut pas
aboutir est pire qu'un bouton absent »* tient toujours pour **Face ID** : il n'y
a personne à qui poser la question, donc aucune phrase utile à rendre.

---
## Dernier lot — LA SORTIE RENVOYAIT SUR `localhost` (10 septembre 2026)

| | |
|---|---|
| ce qui a changé | `deconnexionAction` ne confie plus la redirection à Auth.js : `signOut({ redirect: false })`, puis notre `redirect("/login")` |
| la migration | **aucune** |
| les pièces | `src/app/login/actions.ts` |
| les suites | `scripts/test-sortie-sans-hote.ts` (3), mise au rouge contre les trois défauts |
| le détail | `CHANGELOG.md` du 10 septembre |

**LE PIÈGE À NE PAS « RÉPARER ».** `alignerHoteSurOrigine` (`src/middleware.ts`)
réécrit `x-forwarded-host` sur l'`Origin` du navigateur — c'est ce qui rend les
actions serveur possibles derrière le mandataire d'un espace de travail. Auth.js
lisait cet en-tête et en faisait une adresse absolue : `http://localhost:3000/login`,
morte sur un téléphone. **Défaire l'alignement rouvrirait « Invalid Server
Actions request. »** et personne ne pourrait plus entrer du tout. La réponse est
de ne rien laisser deviner : un chemin RELATIF ne porte aucun hôte.

**Et ce qui n'a pas pu être éprouvé ici :** la reproduction au navigateur.
`verifier-connexion.mjs` pose son hôte étranger sur chaque requête, ressources
comprises — la page ne s'hydrate pas. Sur un hôte ordinaire, l'hôte deviné se
trouve être le bon, donc rien ne rougit. Le contrôle vise le mécanisme.

---
## Dernier lot — LE CALENDRIER GARDE TROIS MOIS : LES SUITES VISENT CELUI DE L'ÉCRAN (11 septembre 2026)

| | |
|---|---|
| ce que ça règle | 5 rouges de la nuit, tous sur un produit sain |
| la portée | `MOIS_A_L_ECRAN` (`scripts/_calendrier-e2e.ts`) — `[data-atlas$="grille-mois"]` |
| le geste commun | `retenirAuCalendrier`, remonté là : il **ne retouche pas** un jour déjà proposé |
| le détail | `ARCHITECTURE.md` §324 |

**LE PIÈGE À NE PAS REFABRIQUER.** Le glissement des mois monte le précédent et
le suivant hors du cadre. Ils sont inertes pour le patron (`aria-hidden`,
`tabindex="-1"`, `pointer-events: none`) — **pas pour un sélecteur** : une case
cherchée dans toute la page peut être hors de l'écran, Playwright la clique quand
même, et c'est le cadre qui reçoit le doigt. Toute recherche de `[data-jour]` au
calendrier passe par `MOIS_A_L_ECRAN`.

**Et le second piège :** un jour déjà proposé par l'écran se RETIRE au clic
suivant. Une suite qui choisit son jour dans la base doit regarder son état avant
d'appuyer — c'est ce que fait le geste commun.

**Ce qui est POSÉ se lit dans `creneaux_chantier`**, plus dans `date_planifiee +
durée` (§322). Une suite qui extrapole le bloc voit libre un jour où le chantier
travaille vraiment, et son rouge accuse alors un écran qui compte juste.

---
## Lot précédent — POSER UN CLIENT SUR UN JOUR, SANS DEVIS (10 septembre 2026)

| | |
|---|---|
| sa planche | `appli/bloquer-sans-devis.html`, essayée puis retenue |
| le geste | « Ajouter » propose deux voies : un chantier en attente, ou **un client** écrit au clavier. Inconnu, **sa fiche se crée**. Puis matin, après-midi ou la journée |
| la migration | **aucune** — `creerChantier` accepte seulement `dureeDemiJournees` |
| les pièces | `chercherDesClientsAction`, `poserUnClientAction`, `AjoutDunClient` |
| les suites | `test-poser-un-client-db.ts` (9), `test-bloquer-sans-devis-e2e.ts` (5, **son geste**) |
| le détail | `ARCHITECTURE.md` §323 |

**LES TROIS PIÈGES À NE PAS REFABRIQUER.**

1. **« Journée » n'existe QUE sur cette voie.** Ailleurs, choisir un moment
   réécrivait la durée vendue au devis (le défaut du 9 septembre). Ici le
   chantier naît du geste : le choix EST sa durée. `creerChantier` accepte
   `dureeDemiJournees` pour cela, et pour rien d'autre.
2. **La recherche de clients reste au SERVEUR.** Descendre le carnet dans le
   navigateur à chaque ouverture du planning, pour un geste qui sert deux fois
   par mois, c'est ce que cette action évite — et elle porte la garde
   d'écriture bien qu'elle lise, parce que ce chemin n'existe que pour poser.
3. **Un `.then()` seul n'attrape pas un refus.** Une action serveur postée
   depuis une page qui a survécu à son serveur REJETTE : sans `.catch()`, le
   geste ne fait rien et ne dit rien. Trois gestes de cet écran l'ont payé le
   11 septembre 2026, et le pire tenait la fiche d'un client inconnu fermée
   pour toujours.
4. **Le tiroir du bas publie sa hauteur** (`--atlas-tiroir`), et
   `.atlas-contenu` la réserve. Y écrire un nombre en dur, c'est refaire le
   défaut que la barre a déjà payé.

---
## Le même jour — LES BOUTONS GOOGLE ET APPLE NE MANQUAIENT PAS, ILS SE TAISAIENT (10 septembre 2026)

| | |
|---|---|
| ce qui a changé | `.env.local` se **complète** à chaque allumage au lieu de n'être écrit qu'une fois ; le démarrage dit si Google et Apple sont branchés, et écrit l'adresse de retour à déclarer chez Google |
| la migration | **aucune** |
| les pièces | `.devcontainer/completer-env-local.sh` (neuf), `.devcontainer/demarrer.sh`, `docs/entrer-avec-google.md` |
| les suites | `scripts/test-completer-env-local.ts` (6) |
| le détail | `CHANGELOG.md` du 10 septembre, `TODO.md` en tête |

**Le défaut n'était PAS dans l'écran.** Sa capture montrait la porte sans
Google, sans Apple et sans le « ou ». Avec des clés d'essai, `/login` rend
exactement la planche — vérifié en le regardant. La porte n'affiche un
fournisseur que si SES DEUX clés sont posées, et c'est une règle qu'on ne
défait pas (`src/lib/fournisseurs-connexion.ts`).

**LE PIÈGE À NE PAS REFAIRE, et il vaut pour toute clé future :** un fichier de
secours écrit sous un `if [ ! -f ]` fige les noms du jour de sa naissance. Une
clé ajoutée ensuite n'atteint jamais un espace déjà allumé, et le symptôme est
un écran qui a l'air en retard sur sa maquette. Toute clé neuve s'ajoute donc à
`completer-env-local.sh`, pas seulement à `src/server/env.ts`.

---
## Lot du 17 septembre 2026 — « DÉPLACER » DÉPLACE POUR DE BON

| | |
|---|---|
| sa demande | *« lorsque je clique sur déplacer ça me fait apparaître le planning et je sélectionne un jour et le matin ou l'aprem ou journée pour réellement déplacer mon client — là c'est trop de clics »* |
| sa planche | `appli/deplacer-sur-le-calendrier.html`, la **2** (calendrier du haut) et la **A** (seul le jour choisi bouge) |
| le compte | sept appuis avant, **trois** depuis |
| la règle | `ceQueLeJourPorte`, `momentsOfferts`, `deplacerCeQueLeJourPorte` (`src/lib/creneaux-chantier.ts`) — sans base, sans écran |
| une seule écriture | `deplacerCeQueLeJourPorteEnBase` : l'ancien chemin en faisait deux, et entre les deux la demi-journée n'était nulle part |
| où vit le geste | **sous le calendrier** (`data-atlas="deplacement-en-cours"`), jamais dans la fiche : elle disparaît au premier mois tourné |
| retiré avec | `BasculeDemi`, `liberer`, `libererDemiJourneeAction`, `libererDemiJournee`, `sansLaDemi` |
| les suites | `test-creneaux-chantier.ts` (8 cas neufs), `test-deplacer-sur-le-calendrier-e2e.ts` |
| le détail | `ARCHITECTURE.md` §373 |

**LE PIÈGE À NE PAS REFABRIQUER.** Ce qui part commande ce qui peut arriver :
une demi-journée ne devient pas une journée, une journée ne tient pas sur une
demi-journée, et arriver sur une demi-journée déjà sienne rétrécit le chantier
**sans que rien ne le dise**. Les trois sont refusés, dans `lib` — pas dans
l'écran, qui peut changer.

---
## Lot précédent — UNE DEMI-JOURNÉE SE LIBÈRE ET SE REPOSE (10 septembre 2026)

**Remplacé le 17 septembre 2026** par le lot ci-dessus : « Déplacer » ne libère
plus, il déplace. Ce qui suit reste vrai de `creneaux_chantier` et de la règle
du repli ; l'interrupteur matin / après-midi, lui, n'existe plus.


| | |
|---|---|
| sa planche | `appli/liberer-une-demi-journee.html`, essayée puis retenue — *« je clique sur le matin, le matin du vendredi devient libre, et une demi-journée de Mr Julien sort ; la demi-journée retirée peut être replacée »* |
| ce qui manquait | un chantier posé était un **bloc d'un seul tenant** : aucun endroit où écrire « le matin est rendu, l'après-midi tient » |
| la table | `creneaux_chantier` (migration 0085) — une ligne par demi-journée occupée |
| la règle | `duree_demi_journees` = ce qu'il **demande** · les créneaux = où il est **posé** · l'écart = ce qui **attend** en bas |
| retiré | `deplacerChantierAction` — plus personne ne l'appelait |
| les suites | `test-creneaux-chantier.ts` (12 cas), `test-deplacer-sur-le-calendrier-e2e.ts` (8, **son geste de bout en bout**) |
| le détail | `ARCHITECTURE.md` §322 |

**LES DEUX PIÈGES À NE PAS REFABRIQUER.**

1. **`ecrireLesCreneaux` est le SEUL écrivain** de `date_planifiee` et
   `creneau_debut`, qu'il dérive des créneaux. Écrire l'un sans l'autre fait
   diverger deux vérités, et un chantier finit posé deux fois.
2. **Aucun créneau écrit vaut le BLOC calculé**, jamais « rien d'occupé » — la
   migration n'a rien repris, délibérément. Le repli vit dans `creneauxPoses`
   (`src/lib/disponibilites.ts`) et nulle part ailleurs : le contourner libère
   d'un coup toutes les demi-journées déjà prises, et l'écran d'envoi propose au
   client un jour où quelqu'un travaille.

**Et trois défauts se sont vus À L'ÉCRAN, pas en suites** : le lendemain
noirci au calendrier, « une journée » écrit sous un chantier qui n'occupe plus
qu'une moitié, et le tiroir du bas qui ne s'ouvrait pas pour un morceau seul.
Regarder une capture fait partie du travail (`CLAUDE.md` §5).

---
## Le même jour — UNE SESSION PREND SON DOSSIER TOUTE SEULE (10 septembre 2026)

| | |
|---|---|
| ce qui a changé | `npm run session` remplace `claude` : le lanceur prend le premier dossier de travail libre et y ouvre la session. `npm run session 2` désigne un dossier précis |
| la migration | **aucune** |
| les pièces | `scripts/ouvrir-session.mjs`, `scripts/preparer-sessions.mjs` (racine par git, importable) |
| les suites | `scripts/test-ouvrir-session.ts` (5), `test-preparer-sessions.ts` (7) |
| le détail | `ARCHITECTURE.md` §321, `CLAUDE.md` §1.0 |

**LE PIÈGE À NE PAS DÉFAIRE :** un dossier est occupé par un PROCESSUS vivant,
jamais par un fichier. Le lanceur attend sa session — son PID est la preuve. Le
remplacer par un horodatage ou un battement, c'est refaire le défaut du verrou
de la batterie du 9 septembre, dans un sens ou dans l'autre : un dossier libéré
au milieu du travail, ou condamné pour toujours.

**Et il ne crée aucun dossier** : quand tout est pris il refuse et donne la
commande. Créer, c'est le métier de `sessions:preparer`, seul à savoir installer
les dépendances et recopier le `.env`.

---
## Lot précédent — LE RETOUR PERDAIT UN PAS À CHAQUE FOIS (10 septembre 2026)
## Dernier lot — FACTURER SANS PASSER PAR LA CASE DEVIS (11 septembre 2026)

| | |
|---|---|
| sa demande | *« il faut que l'on puisse facturer sans avoir besoin de passer par la case devis »* (10), puis *« sous retour d'intervention, collé à droite, tu mets créer une facture en doré »* (11) |
| la racine | `factures.devis_id` était `NOT NULL` : aucune facture ne pouvait exister sans devis. Migration `drizzle/0086_facture_sans_devis.sql` |
| la règle neuve | `lignes-corrigeables.ts`, quelles lignes se corrigent. Appelée par l'écran ET par le `WHERE` du dépôt, jamais écrite deux fois. Devenue `src/lib/bloc-de-la-ligne.ts` le 17 décembre 2026 (`ARCHITECTURE.md` §726) |
| la porte | `src/app/termines/ListeTermines.tsx`, seconde rangée sous les onglets. **Pas** une 4ᵉ pastille : elle déborde de 75 px, mesuré |
| renommé | `ajouterLigneDeFacture`/`majLigneDeFacture`/`retirerLignesDeFacture` (ex-« travaux supplémentaires »), et `peutPreparerLaPiece` (ex-`peutPreparerDevis`) |
| supprimé | le composant d'anneau extrait pour porter DEUX gestes sur l'accueil — la porte a déménagé dans Terminés, l'accueil n'en a plus qu'un, et un fichier que rien n'importe se supprime (`CLAUDE.md` §4 quinquies). `git log` le retrouve |
| les deux refus qui comptent | une facture VIDE ne part pas ; « Reprendre le devis » est fermé sur une facture directe (il effacerait toute la saisie) |
| le détail | `ARCHITECTURE.md` §326 |

**Le piège si vous reprenez à froid :** `supplement = null` (factures d'avant la
migration 0082) veut dire « jamais marquée », PAS « c'est un supplément ». Les
traiter comme saisissables rouvrirait toutes les anciennes factures.

---

## Dernier lot — LE RETOUR PERDAIT UN PAS À CHAQUE FOIS (10 septembre 2026)

| | |
|---|---|
| sa panne | *« deux fois le geste client → retour, et je reviens à la page d'accueil »* |
| la racine | `router.back()` de la flèche déclenche un `popstate` ; l'écoute écrite pour le bouton du navigateur RETIRAIT alors l'écran d'arrivée — la destination elle-même |
| les pièces | `journalJusquACetEcran` (`src/lib/journal-de-navigation.ts`), `atterrirIci` et `sAbonnerAuJournal` (`journal-navigateur.ts`) |
| retiré | l'appel qui effaçait le sol sous les pieds, et l'abonnement de la flèche au `popstate` |
| les suites | `test-journal-de-navigation.ts` (+4), `test-retour-page-davant-e2e.ts` (+2, son geste refait quatre fois) |
| le détail | `ARCHITECTURE.md` §316 |

**LE PIÈGE À NE PAS REFABRIQUER.** « Je quitte cet écran en arrière » et « je
viens d'atterrir ici » ne sont pas la même question : la première retire
l'écran, la seconde le GARDE et ne coupe que ce qui le suit. Une seule fonction
répondait aux deux.

**ET L'ORDRE DES DEUX EFFETS COMPTE** : la visite se note AVANT que le
`popstate` n'arrive, donc le journal porte deux fois l'écran d'arrivée. Toute
troncature qui viserait la dernière ligne ne couperait rien.

## Dernier lot — LA PORTE DE CONNEXION, EN NUIT, AVEC GOOGLE ET APPLE (10 septembre 2026)

| | |
|---|---|
| sa demande | *« ça n'a rien à voir, c'est cet écran que je veux — je veux pouvoir me connecter avec Google ou Apple »*, photo de la planche à l'appui |
| la planche | `appli/la-porte-en-plein-air.html`, écran 3 (choisi le 8 septembre, jamais codé) |
| les pièces | `src/components/atlas/PorteDeNuit.tsx`, `src/app/login/{page,FormulaireConnexion,BoutonsFournisseurs}.tsx`, `src/lib/fournisseurs-connexion.ts`, `src/server/identite-externe.ts` |
| ce que ça RETIRE | `MarqueAtlas.tsx` (plus rien ne l'importait), `.atlas-sceau-en-marche`, `.atlas-champ-ligne` |
| le piège à connaître | les alias de `globals.css` (`--ink`, `--card`…) sont **calculés sur `:root`** et hérités figés : une charte posée plus bas ne les recalcule pas. D'où `.atlas-charte-locale`, et `ARCHITECTURE.md` §317 |
| **ce qui BLOQUE** | les deux boutons ne s'afficheront chez lui **qu'une fois les clés posées** : `AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET` (gratuit) et `AUTH_APPLE_ID`/`AUTH_APPLE_SECRET` (compte développeur payant). Lui seul peut ouvrir ces comptes |

---
## Dernier lot — « DÉPLACER », UN INTERRUPTEUR À DEUX POSITIONS (10 septembre 2026)

| | |
|---|---|
| sa décision | *« fais celui-là, juste tu retires la journée. Il faut garder le bouton déplacer ; on clique sur matin ou aprem et le bouton disparaît »* |
| la planche | `appli/deplacer-plus-simple.html`, proposition 2 |
| ce que ça RETIRE | `QuandChantier`, `departEtDuree`, `quandDuChantier`, `poseOfferte`, `MOT_QUAND`, `estUnMomentValide` — six pièces qui n'existaient que pour rattraper un mot |
| les pièces | `BasculeDemi` (`PlanningClient.tsx`), `estUnDemiValide` (`src/lib/planning-jour.ts`), `departDuChantier` (`src/lib/disponibilites.ts`, depuis le 30 décembre 2026 : la seule règle du chantier sans créneau) |
| aucune migration | le vocabulaire retenu est celui que la base porte depuis 0019 |
| le détail | `ARCHITECTURE.md` §313 |

**LE PIÈGE QUE CE LOT A FERMÉ.** « Journée » ne décrivait pas un départ mais une
ÉTENDUE : la choisir réécrivait `dureeDemiJournees`. « Matin » sur un chantier
d'une journée le ramenait donc à une demi-journée, en silence — l'après-midi
redevenait vendable, et le défaut ne se voyait que le jour du chantier. **Ne
jamais laisser un geste du planning écrire une durée** : elle vient du devis.

**ET LA JOURNÉE SE LIT DANS SON ORDRE — matin puis après-midi, toujours.** Sa
réponse du même jour : *« oui, matin puis aprèm »*. Les deux moitiés
échangeaient leur place selon l'heure du chantier, et l'appui sur « Matin » les
faisait sauter.

**ET SA RÈGLE DU 21 AOÛT TIENT TOUJOURS** — *« le nom doit rester en premier,
ensuite matin et ensuite aprèm »*. Une moitié libre qui précède un chantier
descend DANS son bloc (`libresAvant`), sous son nom, au lieu d'ouvrir la fiche.
**Les deux règles se tenaient ensemble** : la première version de ce lot les
avait crues incompatibles et lui avait présenté un arbitrage qu'il n'avait pas à
trancher. Le pourquoi est dans `ARCHITECTURE.md` §313.

---
## Dernier lot — POSER UN CHANTIER NE DEMANDE PLUS QUAND (9 septembre 2026)

| | |
|---|---|
| ce qui a changé | « Ajouter un chantier » pose le chantier dès qu'on touche son nom ; le tiroir du bas n'offre plus qu'un bouton « Poser ». Plus de « Matin · Ap.-m. · Journée » avant la pose |
| la migration | **aucune** |
| les pièces | `src/app/planning/PlanningClient.tsx` (`poser`, `AjoutAuJour`, `TiroirDuBas`), `src/app/chantiers/[id]/informations/actions.ts` |
| les suites | `test-planning-repo.ts` (2 neuves), `test-planning-e2e.ts`, `test-poser-une-date-e2e.ts` |
| le détail | `ARCHITECTURE.md` §308, `docs/lot-poser-sans-choisir.md` |

**LE PIÈGE À NE PAS DÉFAIRE :** ces trois boutons n'avaient pas l'air d'écrire
quoi que ce soit, et ils réécrivaient `dureeDemiJournees`. « Matin » sur un
chantier d'une JOURNÉE le ramenait à une demi-journée, sans un mot, et
l'après-midi redevenait vendable. Le remettre pour « laisser le choix », c'est
remettre ce défaut-là. Le choix d'un moment vit dans **« Déplacer »**, sur un
chantier déjà posé — là il est une demande, pas une question de passage.

**Ce qui décide à leur place existait déjà :** `planifierChantier` appelé sans
`choix` lit la durée du chantier et cherche la moitié de journée où elle tient
(`departPossible`) — la même règle que le jour proposé au client.

## Dernier lot — « MATIN » POSAIT TOUTE LA JOURNÉE (9 septembre 2026)

| | |
|---|---|
| sa panne | *« lorsque je clique sur le matin pour Mr. Julien, ça me met d'office toute la journée »* |
| la racine | la durée d'un chantier se lisait de deux endroits : l'écran prenait `dureeDemiJournees ?? 2` — NULL tant que rien n'est posé — pendant que le dépôt lisait la dictée |
| les pièces | `dureeDuChantier` (`src/lib/disponibilites.ts`), `poseOfferte` (`src/lib/planning-jour.ts`) |
| retiré | le `.filter()` inline de « Déplacer », et la déduction de durée recopiée dans `planifierChantier` |
| **corrigé le soir même** | ma première réponse retirait « Journée » des LIGNES DE POSE. La session voisine a supprimé la question entière (§308) : sa réponse vit, la mienne a été retirée avec son composant |
| les suites | `test-planning-jour.ts` (+2), `test-creneaux.ts` (+3), `test-poser-une-date-e2e.ts` (+1, sur « Déplacer ») |
| aucune migration | les deux colonnes existent depuis 0019 |
| le détail | `ARCHITECTURE.md` §309, `docs/lot-poser-le-matin.md` |

**LE PIÈGE À NE PAS DÉFAIRE :** `departEtDuree` ne raccourcit JAMAIS un chantier
de plus d'une journée, et ce n'est pas un oubli. Le faire donnerait à la lettre
ce qu'il demande — « Matin » = une demi-journée — et effacerait trois
demi-journées de son planning sans un mot. Le symptôme se corrige en disant la
durée, jamais en la coupant.

**ET LA DURÉE NE SE LIT QUE D'UN ENDROIT.** L'écran lisait `dureeDemiJournees ?? 2`
— NULL tant que rien n'est posé, donc « une journée » sur un chantier de deux,
au moment précis où il choisit où le poser. `dureeDuChantier` répond désormais
au dépôt comme à l'écran ; ne pas réintroduire de seconde lecture.

## Dernier lot — L'ABONNEMENT SE PAIE, PAR STRIPE (9 septembre 2026)

| | |
|---|---|
| ce qui a changé | l'écran « Abonnement » porte les trois formules, l'état, et de quoi régler ; le plafond de personnes aux devis mord |
| la migration | `drizzle/0084_abonnement.sql` — `abonnements` (une ligne par entreprise) et `evenements_paiement` (l'idempotence du crochet) |
| les pièces | `src/lib/abonnements.ts` (les règles), `src/lib/signature-stripe.ts`, `src/server/paiement/stripe.ts`, `src/server/repositories/abonnements.ts`, `src/app/reglages/abonnement/`, `src/app/api/paiement/route.ts` |
| les suites | `test-abonnements.ts` (22), `test-signature-stripe.ts` (16), `test-abonnement-db.ts` (15, sous `atlas_app`), `test-paiement-stripe.ts` (31, faux prestataire local) |
| le détail | `ARCHITECTURE.md` §319, `docs/lot-abonnement-stripe.md` |

**CE QU'IL NE FAUT PAS « SIMPLIFIER », et c'est le cœur du lot.** Le prix ne
vient PAS de Stripe. On ne crée pas de tarifs à la main dans son tableau de bord
pour en coller les identifiants dans la configuration : ce serait une seconde
grille tarifaire, et le jour où l'une change sans l'autre, l'écran affiche 29 €
pendant que la banque prélève autre chose. `src/lib/abonnements.ts` décide, et
le tarif est fabriqué à son image sous une clé qui porte le montant.

**Conséquence à connaître avant de toucher au guichet :** le portail client de
Stripe ne sait changer de formule que parmi des tarifs déclarés à la main. Le
changement se fait donc DANS Atlas, au prorata, en remplaçant la ligne de
l'abonnement — jamais en rouvrant un paiement, ce qui donnerait deux
abonnements vivants et deux prélèvements.

**RIEN NE SE FERME AUJOURD'HUI.** Sans abonnement, aucun plafond, aucun écran
retiré. Et il n'y a pas d'état « essai » : sa durée n'est pas décidée, la
contrainte `CHECK` de la migration le refuse exprès.

**CE QUI N'A PAS ÉTÉ ÉPROUVÉ ICI** — à ne pas présenter comme acquis : aucun
compte Stripe n'existe. Les suites vérifient ce qu'Atlas ENVOIE contre un faux
prestataire local ; que Stripe accepte ces paramètres se vérifie avec une clé
d'essai, sur son espace (`TODO.md`, premier point).

---
## Dernier lot — LE COMPTEUR DE TVA NOMME SON GESTE (9 septembre 2026)

| | |
|---|---|
| ce qui a changé | trois phrases de l'écran TVA, et l'état d'une facture à 0 € |
| la migration | aucune |
| les pièces | `DeclarationsTva.tsx` et `RegimeTva.tsx` (le premier supprimé, le second devenu `src/app/reglages/ExigibiliteTva.tsx` le 12 septembre), `src/app/termines/tva/EnAttenteDePaiement.tsx`, `src/lib/exigibilite-tva.ts` |
| les suites | `scripts/test-exigibilite-tva.ts` (+2 cas) ; le parcours reste tenu par `test-tva-au-paiement-e2e.ts` |
| le détail | `ARCHITECTURE.md` §305 |

**CE QU'IL NE FAUT PAS RÉÉCRIRE EN SENS INVERSE.** Il a lu « le jour où vous
serez payé » et compris qu'Atlas apprend seul qu'un virement est arrivé. Aucune
phrase de cet écran ne doit plus nommer l'ENCAISSEMENT comme l'événement qui
remplit le compteur : c'est son appui sur « Payée » qui le fait, et rien
d'autre. Seul le TITRE du régime garde les mots de la loi — « Le mois où mon
client me paie » est ce qu'il a déclaré aux impôts.

**Et le calcul n'a pas bougé** : il était déjà juste, depuis le 14 août. Devant
une plainte de ce genre, vérifier `entreesDuReleve` AVANT de toucher au calcul —
le défaut peut n'être que dans les mots.

## Dernier lot — LA LIGNE D'UN CLIENT DIT CE QUI S'EST PASSÉ (9 septembre 2026)

| | |
|---|---|
| ce qui a changé | « 8 chantiers » cède la place à la dernière chose qui s'est produite — « Devis 7 sept. », « Facture 2 sept. », « Fiche 28 août » |
| la migration | **aucune** |
| les pièces | `derniereTraceDuClient` et `jourDeLaLigne` (`src/lib/documents-du-client.ts`), `listerFichesClients`, `ListeClients.tsx` |
| les suites | `test-documents-du-client.ts` (la règle), `test-liste-clients.ts` (la base), `test-ligne-du-client-e2e.ts` (**les boîtes**) |
| le détail | `ARCHITECTURE.md` §315, `docs/lot-retour-garde-la-place.md` |

**LE PIÈGE À NE PAS DÉFAIRE :** les trois candidats sont exactement les trois
registres de la FICHE — devis parti, facture émise, fiche envoyée —, et sous les
mêmes conditions. Y ajouter un chantier ouvert recréerait le défaut qu'on vient
de retirer : la ligne promettrait ce que la fiche n'a pas.

**ET C'EST L'ADRESSE QUI SE ROGNE, JAMAIS LA DATE.** Écrits d'un seul tenant,
les deux débordent des 316 px de sa ligne et ce sont les derniers mots qui
tombent — donc la date, c'est-à-dire ce qu'on venait d'ajouter. Deux boîtes, et
l'année qui tombe quand c'est celle qui court (`jourDeLaLigne`). Les trois
défauts de mise en page sont sortis d'une CAPTURE, d'aucun test.

---
## Lot précédent — LA FLÈCHE DE RETOUR REND SA PLACE (9 septembre 2026)

| | |
|---|---|
| ce qui a changé | la flèche de retour **recule** dans l'historique au lieu de naviguer vers l'écran d'avant — sur les 49 écrans qui la portent |
| la migration | **aucune** |
| les pièces | `marquerLaProvenance` / `onPeutReculerVers` (`src/components/atlas/journal-navigateur.ts`), lues par `FlecheRetour`, posées par `JournalDeNavigation` |
| la suite | `scripts/test-retour-garde-la-place-e2e.ts` (4 cas ; rouge sur 2 contre la version d'avant) |
| le détail | `ARCHITECTURE.md` §314, `docs/lot-retour-garde-la-place.md` |

**DEUX MÉCANISMES, DEUX QUESTIONS — et ne pas les confondre.** Le §311, écrit le
même soir par une autre session, décide **où** la flèche mène (le journal de
l'onglet). Ce lot-ci décide **par quel chemin** elle y va. Le premier jet était
une seconde flèche complète, avec son propre souvenir : elle a été **jetée** à la
fusion, parce que deux pièces pour un même bouton, c'est le §3.

**LE PIÈGE À NE PAS DÉFAIRE :** elle ne recule **que sur preuve**. Chaque entrée
d'historique porte l'adresse d'où elle a été ouverte ; sans marque, le lien fait
son travail comme avant. Un `router.back()` inconditionnel ferait un bouton mort
sur une fiche ouverte par un signet, et redéposerait sur un formulaire qu'on
vient d'enregistrer — c'est la troisième objection du §311, et elle tient.

**Ce qui reste ouvert, et c'est mesuré :** un retour sert l'écran depuis la
réserve de Next.js. Pas apporté par ce lot — le retour du navigateur en souffre
pareil, et depuis toujours. `TODO.md` porte la mesure et la piste ; ne pas
remettre un `router.refresh()` sur `popstate`, il remet le défilement à zéro.

---
## Dernier lot — LA RÉCEPTION D’UNE FACTURE (9 septembre 2026)

## Dernier lot — LE RETOUR EST UN VRAI RETOUR (9 septembre 2026)

| | |
|---|---|
| ce qui a changé | **toute** flèche de retour ramène à la page d'où l'on vient. L'onglet tient le journal des écrans traversés ; la sortie déclarée par l'écran devient le repli |
| la migration | aucune |
| les pièces | `src/lib/journal-de-navigation.ts` (la règle, pure), `src/components/atlas/journal-navigateur.ts`, `JournalDeNavigation.tsx` (posé dans `src/app/layout.tsx`), `FlecheRetour.tsx` (LA flèche, pour tous les écrans) |
| les suites | `scripts/test-journal-de-navigation.ts` (18), `scripts/test-retour-page-davant-e2e.ts` (5) |
| le détail | `ARCHITECTURE.md` §311, `docs/lot-retour-page-davant.md` |

**LE PIÈGE À NE PAS DÉFAIRE — RECULER SE DÉCLARE, IL NE SE DEVINE PAS.** Le
journal ne reconnaît PAS un retour à la forme de sa trace : rouvrir un écran déjà
vu laisse exactement la même trace, et une version qui devinait faisait sauter
deux écrans à la flèche. Trois gestes seulement reculent, et chacun le dit :
l'appui sur la flèche, l'enregistrement d'une fiche client qui ramène au devis,
et `popstate` (le bouton du navigateur). En ajouter un quatrième sans le déclarer
refabrique la panne du 9 septembre.

**Second piège, du même lot :** la flèche rendue par le SERVEUR porte la sortie
déclarée, puis se corrige dès que la page est vivante — le journal est dans le
navigateur. Elle lit donc un journal **en retard d'un pas**, et `pagePrecedente`
applique la visite courante avant de lire pour cette raison précise. Une suite
qui lit son `href` à l'instant où l'écran paraît attrape la valeur d'avant : il
faut attendre, comme le fait `test-retour-page-davant-e2e.ts` — dont l'échec rend
le journal de l'onglet en clair, sans quoi il ne dirait qu'« délai dépassé ».

**Et pour éprouver la sortie DÉCLARÉE, il faut arriver à froid.** Une suite qui
s'est connectée puis promenée a forcément un journal : elle ne verra jamais le
repli. `scripts/_arriver-a-froid.ts` vide le journal de l'onglet et recharge —
c'est l'état d'un signet, sans ouvrir un contexte ni se reconnecter.

**Ce qui reste des règles `?de=` :** elles servent de repli, et décident encore
où l'on va après avoir ENREGISTRÉ un formulaire (`apresLesCoordonnees` — retiré le
17 septembre 2026, `ARCHITECTURE.md` §383 : « Je rédige à la main » mène au devis
d'où qu'on vienne). Leur
moitié « devine d'où il vient » est redondante avec le journal — sa retraite est
dans `TODO.md`, délibérément pas faite dans ce lot.

---
## Lot précédent — LA RÉCEPTION D’UNE FACTURE (9 septembre 2026)

| | |
|---|---|
| ce qui a changé | une case « J’ai bien reçu cette facture » sur la page du client, une carte sur l’accueil, et deux dates sous chaque facture de « En attente de paiement » |
| la migration | `drizzle/0081_reception_de_la_facture.sql` — `ouverte_at`, `accuse_at`, `vu_par_patron_at` sur **l’envoi**, jamais sur la facture |
| les pièces | `src/app/factures/[jeton]/AccuseDeReception.tsx`, `src/lib/reception-facture.ts`, `envois-factures.ts` |
| les suites | `scripts/test-reception-facture-db.ts` (12, sous `atlas_app`), `test-reception-facture.ts` (6) |
| le détail | `ARCHITECTURE.md` §301, `docs/lot-reception-de-la-facture.md` |

**LE PIÈGE À NE PAS DÉFAIRE :** la date d’ouverture part du **navigateur**, pas
du rendu du serveur. Une messagerie qui déplie l’aperçu d’un lien, un antivirus,
un robot d’indexation demandent tous l’adresse sans exécuter de JavaScript — une
date née d’un rendu serait fausse le jour précis où elle sert de preuve. Et elle
ne s’écrit qu’une fois : sans le garde `IS NULL`, chaque rechargement la
repousserait.

**Et pour regarder l’écran : `localhost`, JAMAIS `127.0.0.1`.** En
développement, Next refuse alors de servir le JavaScript de la page, la case ne
réagit pas, et l’on cherche une heure dans du code juste. Déjà payé le
3 septembre, repayé le 9.

---
## Dernier lot — LA BATTERIE NE MESURE PLUS À DEUX (8 septembre 2026)

**Décisions :** `ARCHITECTURE.md` §300. **Aucune migration.**

Elle refuse de démarrer si une autre tourne ou si la précédente a laissé des
restes, et refuse de rendre un verdict si des fichiers de code ont bougé pendant
qu'elle mesurait. Elle emporte son groupe entier quand on l'arrête — c'était la
racine : `pkill` tue le père, jamais les suites, qui continuaient à vider la base
sous la batterie suivante.

**LA LEÇON DU LOT.** Le garde-fou s'est dénoncé lui-même dans la minute qui a
suivi son écriture, et c'est en le confrontant à une VRAIE batterie qu'on l'a vu,
pas en le relisant. Un garde-fou qui parle toujours s'apprend à être ignoré.

---
## Dernier lot — LA PORTE EN PLEIN AIR (8 septembre 2026)

**Planche :** `appli/la-porte-en-plein-air.html`, écrans 1 et 2 — retenus par
lui. **Décisions :** `ARCHITECTURE.md` §297. **Migration : 0077** (civilité et
prénom du compte). **Document de retour :** `docs/lot-porte-en-plein-air-code.md`.

**Ce qui existe maintenant.** `/bienvenue` — la photo, ATLAS, deux gestes — est
où arrive un visiteur sans session. `/creer-un-compte` pose **une question à la
fois**, seize au plus, et crée le patron ET son entreprise dans une seule
transaction, session ouverte comprise. `/login` garde son adresse, sa charte et
son formulaire ; il reçoit seulement le retour vers la porte et « Pas de
compte ? ».

**LA LEÇON DU LOT — trois défauts trouvés en REGARDANT, aucun par un test.** Le
plus coûteux : le middleware redirigeait **tout `public/`**, donc la photo, les
icônes, le manifeste et les deux pages légales qu'on fait accepter. Il listait
ses exceptions une par une, et la liste avait vieilli. Le même défaut de forme
était dans `.gitignore`, qui nommait les dossiers bâtis un par un : le huitième
manquait, **Tailwind a relu ses propres classes compilées**, et la feuille de
style entière a cessé de compiler sur du code juste.

**Ce qui reste ouvert, et qui est à LUI :** trois points d'apparence
(`TODO.md`) — la phrase des conditions ou une case à cocher, la photo fixe ou
non, et « seize questions, est-ce trop ? ».

---
## Lot précédent — LE RETOUR DU DEVIS (8 septembre 2026)

**Sa demande, captures à l'appui :** depuis le planning, ouvrir un devis pas
encore envoyé puis reculer le déposait sur la fiche client. Deux retours pour
retrouver sa journée. *« Oui fais la 1 »* — le devis se souvient d'où l'on
vient.

**Décisions :** `ARCHITECTURE.md` §296.

**LE PIÈGE À NE PAS ROUVRIR.** Un paragraphe de `portes-du-planning.ts` disait
que seul `/export` devait emporter la provenance, et que c'était délibéré. Le
raisonnement était bon — ne pas écrire dans l'adresse une promesse que l'écran
ne tient pas — mais la conclusion l'était d'un cran de trop : il fallait faire
RELIRE le paramètre, pas le retirer. Écrit ainsi, il annonçait le cas traité.

**Où vit la règle :** `src/lib/retour-du-devis.ts`, qui rend maintenant
`{ href, libelle }` — l'adresse et le mot ensemble, parce que deux fonctions
qui doivent changer d'avis ensemble ne le font qu'à moitié (la fiche client l'a
payé le 7 septembre). Aucune base, aucun écran.

**Ce qui reste ouvert :** `planning → devis → fiche client` retombe sur la
liste, une adresse ne portant qu'un cran de mémoire. Rien n'est cassé — sa
règle du 7 septembre veut que cette flèche-là sorte — mais s'il le signale,
c'est une chaîne de provenances qu'il faudra.

---
## Lot d'avant — QUI TRAVAILLE QUEL JOUR (8 septembre 2026)

**Planche :** `appli/qui-travaille-quel-jour.html` — retenu **C et D2**.
**Décisions :** `ARCHITECTURE.md` §295. **Migration : 0076.**

**LA LEÇON DU LOT.** Les règles des §293 et §294 étaient des CONTOURNEMENTS
d'une limite du modèle. Quand la limite tombe, le contournement doit tomber
avec — sinon il reste comme une interdiction que plus rien ne justifie. Les
deux ont été relâchés ici, et leurs contrôles RETOURNÉS.

**LE RISQUE DE CETTE MIGRATION**, si l'on reprend ce coin : huit `select`
lisent `absences_equipe`. Une demi-journée comptée pour une journée entière
dans UN seul rendrait la capacité fausse là et nulle part ailleurs — et une
date refusée à un client ne se voit pas. Le compte se vérifie :
`grep -rc "dernierJour: absencesEquipe.dernierJour," src` doit égaler
`grep -rc "dernierDemi: absencesEquipe.dernierDemi," src`.

**Une erreur de chiffrage à connaître :** j'ai annoncé deux migrations au
patron. Une seule était nécessaire — C déduit l'exception des congés au lieu de
la faire saisir.

---

## Dernier lot — POSER UN CONGÉ DÉFAIT CE QU'IL REND FAUX (8 septembre 2026)

**Décisions :** `ARCHITECTURE.md` §294. **Document :** `docs/lot-ne-pas-cocher-un-absent.md`.

**CE QU'IL A CORRIGÉ CHEZ MOI, et c'est la leçon du lot :** j'ai livré un
correctif qui refusait de COCHER un absent. Il a répondu *« pas de pansement,
corrige le problème à la racine »* — et l'incohérence de sa capture était
effectivement entrée par l'AUTRE bout : sa coche était antérieure au congé.

**Devant un défaut d'état incohérent, énumérer les DEUX sens** : ce qui crée
l'état faux en avant, et ce qui le crée en arrière. Fermer un seul sens donne
l'illusion du travail fait.

**⚠ LA RACINE PROFONDE N'EST PAS CORRIGÉE, et c'est délibéré.**
`equipes_du_chantier` porte `(chantier, demi, équipe)` — aucun jour. Sur un
chantier de deux jours dont un seul tombe sur un congé, la personne devient
inaffectable sur ce chantier. Corriger demande une migration ET change son
geste : question posée dans `TODO.md`, à ne pas trancher seul.

---

## Lot précédent — ON NE COCHE PLUS UN ABSENT (8 septembre 2026)

**Décisions :** `ARCHITECTURE.md` §293.

**LE PIÈGE À RETENIR.** « Absence » est née le 14 août d'une question de
CAPACITÉ — combien de dates proposer au client. Personne n'est allé voir ce
qu'elle devait changer ailleurs, et pendant trois semaines on pouvait envoyer
sur un chantier quelqu'un que l'application savait absent.

Devant une notion arrivée par un seul chemin, se demander : *où d'autre
devrait-elle compter ?*

**La règle sert les deux côtés** (`equipe-absente.ts`) : elle grise la pastille
et le serveur refuse la coche. Un écran ne protège rien, il se contourne.

**Décocher reste toujours possible** — `cocheRefusee(..., dejaCochee)` rend
`false` quand la case est déjà mise. Sans cette sortie, une coche antérieure au
congé serait irréparable : aucun autre chemin ne retire quelqu'un d'une
demi-journée.

**Le refus rend l'état INCHANGÉ**, jamais `null` (qui veut dire « pas à vous »)
ni une exception (dont le message n'arrive jamais au patron).

---

## Dernier lot — LES PAGES QUE VOIT SON CLIENT (8 septembre 2026)

**Ce qu'il faut savoir avant de toucher aux pages publiques par jeton.**

| | |
|---|---|
| **la page de facture** | `src/app/factures/[jeton]/page.tsx` — couleurs d'Atlas, **pas de montant** (sa demande), un seul bouton, l'IBAN et le numéro à copier (`PastilleACopier.tsx`), l'ordre du chèque |
| **la page de devis** | `src/app/devis/[jeton]/` — passée aux jetons de charte : elle écrivait ses couleurs en dur et portait encore le terre cuite du 3 août. **Le montant y RESTE** : le client s'apprête à accepter |
| **la règle du paiement** | `src/lib/modalites-paiement.ts` — IBAN groupé par quatre, IBAN nu pour le copier-coller, ordre du chèque, consigne du libellé. **La page ET le PDF passent par elle** |
| **la racine corrigée** | une facture lit l'identité de l'émetteur sur l'ENTREPRISE au moment où elle naît, plus sur le devis (migration 0076, `ARCHITECTURE.md` §290) |
| **la serrure Face ID** | « Me déconnecter partout » ferme aussi les clés d'appareil |

**Deux pièges à ne pas rouvrir :**

1. **ne pas lire l'IBAN vivant sur la page du client.** Le PDF servi est le
   fichier archivé : la page afficherait alors un IBAN et le PDF un autre, dans
   le même envoi. Les deux lisent les colonnes figées de la facture ;
2. **la page du devis tient en 390 × 664, case de rétractation comprise.** Sa
   règle du 31 août, mesurée par `scripts/test-devis-client-e2e.ts`. Elle a
   attrapé ce lot deux fois (713 px, puis 676) : tout ajout se paie ailleurs,
   sur les espacements et jamais sur une phrase.

Le document du lot, avec les verdicts et les chiffres :
`docs/lot-pages-du-client.md`.

---

## Dernier lot — CINQ SESSIONS EN MÊME TEMPS (8 septembre 2026, nuit)

**Sa demande :** *« l'idée c'est qu'après ça chaque session puisse tourner en
même temps sans se gêner »*. Il en fait tourner cinq dans le même dossier ; une
seule pouvait mesurer.

**Ce qui est en place :**

| | |
|---|---|
| un **atelier** par session | rang pris au premier port libre → port, base, Redis et dossiers bâtis (`scripts/_atelier.ts`) |
| un **dossier** par session | `npm run sessions:preparer 5` (`git worktree`) |
| la commande | **inchangée** : `npm run verifier:avant-livraison` |

**Le rang 0 rend exactement la batterie d'avant.** Une session seule ne voit
aucune différence — c'est ce qui rend le lot éprouvable.

**CE QU'IL FAUT SAVOIR AVANT DE REPRENDRE, et qui n'est pas de ce lot :**

1. ~~`main` ne compile pas à neuf~~ — **réparé (`9c34d4f0`), et c'était moi.**
   Mon `git add scripts/` a emporté 527 lignes du travail en cours d'une session
   voisine, non enregistré dans l'arbre partagé. J'ai d'abord accusé cette
   session ; `git log` a montré que le commit était le mien. Rendu sans rien
   changer sur le disque. **La règle à en tirer : jamais de `git add <dossier>`
   dans un arbre partagé — on nomme les fichiers de son lot.**

2. **Cinq batteries EN MÊME TEMPS ne tiennent pas sur cette machine.** Deux ont
   suffi à faire tomber un serveur (connexion à 43 s, puis panique interne de
   Turbopack). Les suites BASE tiennent à deux ; les suites NAVIGATEUR non. Ce
   que le lot donne vraiment : cinq sessions qui **travaillent** ensemble, et
   chacune qui **mesure quand elle veut** sans attendre le port de l'autre.

**Le document pour lui :** `docs/lot-cinq-sessions-en-meme-temps.md`.
Le détail : `ARCHITECTURE.md` §287 (l'atelier) et §288 (le dossier).


---

## ⚠ CE LOT A ÉTÉ DÉFAIT LE 10 SEPTEMBRE 2026 — le type générique est parti

Son verdict, celui qu'on attendait : *« page blanche »*, sur la facture puis sur
le devis. `application/octet-stream` colle au fichier ENREGISTRÉ ; avec
`nosniff`, iOS n'a plus le droit d'y reconnaître un PDF, et le document rouvert
depuis les téléchargements n'a plus de lecteur.

`Content-Type` dit désormais le **vrai** type dans les deux cas ; seule
`Content-Disposition: attachment` range le fichier. Détail et raisons :
`ARCHITECTURE.md` §275. **Ce qui reste à vérifier chez lui : qu'un appui sur
« Télécharger » range bien le fichier, et non qu'il l'affiche.**

## Lot défait — « ÇA NE LA TÉLÉCHARGE PAS » (7 septembre 2026)

**Document du lot :** `docs/lot-telecharger-la-facture.md`.
**Décisions :** `ARCHITECTURE.md` §275.

**Ce qui a changé, en une ligne :** une adresse `?telecharger=1` sert désormais
`application/octet-stream` au lieu de `application/pdf`. Un navigateur qui a un
lecteur pour le type qu'on lui sert **s'en sert** — `attachment` ne l'en empêche
pas, et c'est ce qui ouvrait la facture au lieu de l'enregistrer.

**⚠ CE LOT N'A PAS PU ÊTRE ÉPROUVÉ LÀ OÙ LE DÉFAUT SE VOIT.** Le mandataire de
l'agent refuse le miroir de Playwright : pas de WebKit, donc pas de moteur de
Safari. Chromium, lui, rangeait déjà le fichier **avant** le correctif — il
range toujours après. Ce qui est prouvé ici : la règle s'applique aux cinq
routes, l'aperçu n'a pas bougé, et un vrai appui fait descendre un fichier.
**Le seul verdict qui compte est le sien, sur son iPhone.**

**Le diagnostic ne sort pas de nulle part**, et c'est ce qui le rend crédible :
le 7 août 2026, `scripts/test-mes-donnees-e2e.ts` avait déjà consigné que son
Safari ignore le `filename` de `Content-Disposition` (la sauvegarde arrivait
nommée « reglages »). Un navigateur qui ne lit pas le nom de l'en-tête n'a
aucune raison d'en respecter la disposition ; la sauvegarde descendait quand
même parce qu'un `.zip` ne s'affiche pas. Le PDF, si.

**S'il dit que ça ne marche toujours pas**, la question suivante n'est pas « as-tu
rechargé » mais : *que se passe-t-il exactement quand tu appuies ?* Trois
réponses, trois pistes différentes — la facture s'ouvre (le type n'est pas
arrivé jusqu'à lui : version servie), une feuille demande de confirmer (c'est
iOS, et c'est normal), ou rien du tout (alors la requête n'aboutit pas, et il
faut rendre le refus bavard — l'écran n'affiche AUCUN message aujourd'hui).

**Ce qui a été refusé, et pourquoi :** faire passer le téléchargement par du
JavaScript (`fetch` + `blob`) pour pouvoir afficher l'erreur. Cela remplacerait
un chemin natif qui fonctionne partout ailleurs par un chemin qui dépend de ce
que ce même Safari fait des adresses `blob:` — soigner un doute avec un second
doute.

---

## Lot précédent — DEUX MOTS DU PLANNING (7 septembre 2026)

**Planche :** `appli/deux-mots-du-planning.html` — retenu **1 = B, 2 = A**.
**Décisions :** `ARCHITECTURE.md` §274.

**LE PIÈGE À RETENIR, et il vaut pour tout geste neuf.** « Quelqu'un n'est pas
là » était un bouton sans cerne ni fond : invisible pour lui, cliquable pour un
script. `test-pas-la-ce-jour-e2e.ts` était donc VERTE sur une fonction que
personne ne pouvait trouver.

Un contrôle qui vise un `data-atlas` prouve qu'un geste EXISTE, jamais qu'il se
VOIT. La suite mesure désormais l'allure (cerne, ombre, ou fond propre) et
refuse de conclure sur une boîte de zéro pixel.

**Et le libellé d'une liste s'écrit une fois** (`EN_ATTENTE_DU_CLIENT`) : le
titre et la poignée qui l'annonce avaient dérivé, et c'est le raccourci de la
poignée qu'il n'a pas compris.

---

## Lot précédent — REVENIR AU PLANNING QUAND ON EN VIENT (7 septembre 2026)

**Document du lot :** `docs/lot-retour-au-planning.md`.
**Décisions :** `ARCHITECTURE.md` §273.

Son signalement : depuis la feuille du planning, ouvrir un module puis toucher
la flèche déposait sur l'accueil. Les trois écrans visés portaient une flèche
**écrite en dur** — juste tant qu'ils ne s'atteignaient que depuis les listes.

**AUCUN MÉCANISME NEUF.** La provenance voyage dans `?de=`, validée par
égalité : c'est le motif de `retour-du-devis.ts` depuis le 31 août, repris tel
quel dans `src/lib/retour-au-planning.ts`. Sans provenance reconnue, chaque
écran retrouve sa destination d'avant — le repli n'a pas bougé.

**Le piège si l'on reprend ce coin :** ajouter une porte vers un écran sans
regarder d'où sa flèche repart. C'est exactement ce qui a produit ce défaut, et
chaque moitié était juste séparément.

**Reste ouvert, et c'est son arbitrage :** le devis PAS ENCORE parti garde sa
flèche vers la fiche client (sa règle du 31 août). Depuis le planning, ce
chemin-là fait donc deux pas pour sortir.

---

---

## Lot précédent — « DEVIS & FACTURES » COUPÉ EN QUATRE (7 septembre 2026)

## Dernier lot — LE DEVIS QUI NE PARTAIT PAS (7 septembre 2026)

**Document du lot :** `docs/lot-diametre-verdict.md`.
**Décisions :** `ARCHITECTURE.md` §276 à §282.

**Le lot a doublé de taille en cours de route** : il a essayé pendant qu'on
corrigeait, et chaque essai a rendu un défaut de plus — la dictée de la fiche
client (§274), puis trois autres (§275). **Tous ont été trouvés parce qu'il
essayait, aucun par une suite.**

Trois défauts signalés dans un seul message, et le plus grave l'empêchait
d'envoyer un devis : `WinAnsi cannot encode "⌀"`.

**CE QU'IL FAUT SAVOIR AVANT DE TOUCHER À CES TROIS ENDROITS :**

1. **Le ⌀ reste le ⌀ partout dans le produit, et il a été ÉTENDU (§271).** C'est sa demande explicite du
   7 septembre. Seul le PAPIER reçoit un Ø — `src/lib/texte-pdf.ts` —, parce
   que les polices standard d'un PDF ne connaissent que 224 caractères. Ne pas
   « harmoniser » en remplaçant le ⌀ dans `questions-chiffrage.ts` : ce serait
   défaire ce qu'il vient de valider.
2. **La hauteur a changé de ligne, elle n'a pas été supprimée.** Elle se
   demande sur l'ARBRE quand il y en a un, sur la fente sinon. La retirer
   complètement laisserait la fente sans prix, en silence (§269).
3. **« Il n'a pas réussi à retranscrire ma réponse » était un faux diagnostic —
   le sien, et je l'écris parce qu'il compte.** La réponse était bien
   enregistrée : c'est le nettoyage du libellé client qui retirait le nombre
   en gardant sa phrase (§270). Chercher du côté de la saisie aurait fait
   perdre la soirée.

3. **Il y a TROIS documents, pas deux.** Le compte rendu de passage part avec
   ce même mécanisme (`composerMessageEntretien`) : c'est ce qu'on a failli
   oublier, et le patron ne pouvait pas le savoir.

4. **Deux jetons ne se retirent pas** (`refusDuMessage`) : le lien, et le mot
   du document. Ce n'est pas un dessin — l'écran ne les encadre plus, à sa
   demande ; c'est le refus qui le tient.

5. **Quatre typographies ont été retirées**, et une clef retirée est TRADUITE
   vers la plus proche (`TYPOGRAPHIE_REMPLACEE`). Ne pas supprimer cette table :
   les factures portent leur allure figée (0074) et peuvent encore nommer
   Playfair dans dix ans.

---
## Lot précédent — « MONSIEUR » VA SUR LA PASTILLE (7 septembre 2026)

**Document du lot :** `docs/lot-civilite-dictee.md`. **Décisions :**
`ARCHITECTURE.md` §268. **Pas de maquette** : rien n'est dessiné, un mot change
de champ.

Il a dicté « monsieur Ludovic » ; la case du nom portait « Monsieur Ludovic ».
`detacherCivilite` (`src/lib/civilite.ts`) retire le mot du nom et rend la
pastille qu'il désigne.

**⚠ DEUX FONCTIONS INVERSES, À NE JAMAIS SÉPARER.** `detacherCivilite` et
`avecCivilite` vivent dans le même fichier sur la MÊME liste de graphies. Poser
l'une ailleurs, ou recopier sa liste, et un nom dicté ressortira sans sa
civilité sur le devis. `CIVILITES_CONNUES` se **déduit** des deux listes de
travail — ne pas la réécrire à la main.

**⚠ « DOCTEUR » ET « MAÎTRE » PARTENT AUSSI, SANS ALLUMER DE PASTILLE — et ce
n'est pas un oubli.** J'avais livré l'inverse en disant le prix : le titre
s'efface, le nom nu reçoit le défaut « Mr. », donc « Mr. Rivière » pour une femme
médecin. Il a tranché le jour même : *« seulement les noms de famille ! »*. Dans
`CIVILITES_A_RETIRER` ils portent la valeur `null`, et `detacherCivilite`
interroge la liste avec `in` — tester la valeur les remettrait dans le nom.

**⚠ LE PREMIER MOT SE DÉCOUPE AVEC `\p{L}`, JAMAIS `\w`.** « Maître »
s'arrêtait à « Ma » : en JavaScript `\w` reste l'alphabet anglais même sous le
drapeau `u`. Un seul mot accentué dans la liste, et il passait au travers.

**La règle de remplissage a quitté l'écran** : `champsARemplir`
(`src/lib/coordonnees-dictees.ts`) décide, `FormulaireNouveauChantier` ne fait
que poser. Elle rend **uniquement ce qui change** — un champ absent est un champ
auquel on ne touche pas.

**NON ÉPROUVÉ ICI :** le parcours micro compris. Ce poste n'a pas de clé de
transcription (le fournisseur y rend un texte de remplacement), donc aucune
suite navigateur ne peut partir du micro. Les deux suites tiennent la chaîne
SOUS le micro, et elles savent rougir.


**ÉTAT À LA FERMETURE :** batterie complète **non jouée** — son feu vert
attendu (`CLAUDE.md` §5). 18 suites concernées vertes ; 4 rouges faute de
`DATABASE_URL` sur le poste, tombées à l'import. **Rien n'est sur `main`.**

---
## Lot précédent — FERMER UN JOUR DEPUIS LE PLANNING (6 septembre 2026)

**Document du lot :** `docs/lot-pas-la-ce-jour.md`.
**Planche :** `appli/pas-la-ce-jour.html`.
**Décisions :** `ARCHITECTURE.md` §267.

**⚠ CE LOT N'AJOUTE AUCUN MÉCANISME, et il ne faut pas croire l'inverse.** Le
geste écrit **la même ligne** que l'écran des Réglages — une absence d'un jour,
par `noterAbsenceAction` —, et c'est `fusionnerAbsences` qui retire la place,
comme depuis le 14 août. **Aucune migration, aucune action serveur neuve.**

Côté serveur, deux champs seulement : `absencesSurLaFenetre` rend l'`id` (pour
défaire d'un appui) et le `rang` (pour écrire le NOM). Le calcul n'en lit aucun.

**UNE AFFIRMATION FAUSSE À CONNAÎTRE, parce qu'elle a failli coûter un lot
entier.** J'ai dit au patron que les absences « ne bloquaient pas les dates
proposées aux clients ». **Elles les bloquent depuis le 14 août.** J'avais
cherché les appelants de `listerAbsencesEquipe` — la fonction de LISTE, employée
par l'écran des Réglages — alors que `contrainteDuPlanning` interroge la TABLE
directement.

**Chercher les appelants d'une fonction ne dit rien de ce qui lit la table.**

**Le geste est en TÊTE de carte, sous la date**, et pas en bas : en bas il
tombait derrière `TiroirDuBas` (`fixed`, z-19) et les noms étaient coupés. Ne
pas le redescendre « parce que c'est le geste le moins fréquent » — c'était mon
raisonnement, et la capture l'a démenti.

**`test-pas-la-ce-jour-e2e` mesure l'ATTEIGNABILITÉ**, pas la présence : le
geste était bien là quand il était inutilisable. Il remet le jour à l'état
ouvert avant ET après — une première version a sali la base et fait accuser du
code juste.

---

## Lot précédent — « MON ENTREPRISE », ET LA BARRE ÉCRITE TROIS FOIS (6 septembre 2026)

**Document du lot :** `docs/lot-mon-entreprise.md`.
**Décisions :** `ARCHITECTURE.md` §266.

**Quatrième des six lots de la reprise des Réglages.** Pas de maquette : ce lot
ne dessine rien, il remet une chose à sa place et supprime deux copies.

**⚠ LA BARRE D'ENREGISTREMENT EST UNE PIÈCE PARTAGÉE DEPUIS CE LOT** —
`src/components/atlas/BarreEnregistrer.tsx`. Elle était écrite **trois fois**
(« Devis & factures », « Mon entreprise », « Mon compte »), si bien que le
correctif du §264 n'avait atteint qu'un écran sur trois. **Ne pas en réécrire
une quatrième** : elle porte aussi la règle du §264 — elle n'existe que s'il y a
quelque chose à enregistrer, s'attarde 2,5 s sur « Enregistré ✓ », puis rend la
place.

**La périodicité de TVA arrive en ENFANT dans `IdentiteClient`** (`periodicite`),
posée sous le régime de TVA. Elle reste montée par la page, qui seule lit la
base. Elle a perdu son intertitre « VOTRE TVA », qui doublonnait avec « VOTRE
RÉGIME DE TVA » une fois les deux collés. Mesuré : l'écart entre les deux
moitiés passe de 740 px à 312, et l'écran raccourcit (2 199 → 2 177).

**`scripts/test-barre-enregistrer-e2e.ts` parcourt les TROIS écrans.** Confronté
au défaut, il rougit sur les trois — c'est ce qui prouve que la pièce est
commune. Un seul rouge voudrait dire qu'il reste une jumelle.

**Signalé et NON corrigé :** `CompteClient` et `IdentiteClient` gardent chacun
leur façon de dire « ce qui reste à enregistrer » (oui/non contre liste de
champs). Ce n'est plus un défaut d'affichage, c'est encore deux écritures d'une
même question — et les unifier touche à la façon dont ces écrans enregistrent.

---

## Lot précédent — LIRE AU SOLEIL, premier morceau (6 septembre 2026)

**Document du lot :** `docs/lot-lire-au-soleil.md`.
**Planche :** `appli/lire-au-soleil.html`.
**Décisions :** `ARCHITECTURE.md` §265.

**Proposé puis accepté le même jour**, sur son invitation *« tu peux proposer
autre chose si tu estimes que tu peux mieux faire »*.

**⚠ CE LOT TOUCHE TOUS LES ÉCRANS, et il faut savoir comment.**

| | |
|---|---|
| **la taille** | `libelleCaps` 9,5 → **11 px**, `texteSituation` 11,5 → **13 px**, dans `src/lib/design-tokens.ts`. **Un jeton : toute l'application d'un coup** |
| **la couleur** | `muted` → `inkSoft` **pour ce qui doit se lire** — 82 emplois, **dans les Réglages seulement** |

**Ne PAS faire de la couleur un balayage.** `muted` est juste là où il dit
« ceci n'est pas à lire » : l'exemple d'un champ vide, un réglage éteint, une
rubrique « bientôt », les deux phrases de banc d'essai. Le reste se fait écran
par écran, quand on touche l'écran. **525 emplois dans `src/`, 82 repris.**

**Le coût, mesuré avant de proposer puis vérifié après :** +0,6 % sur le
sommaire, +2,5 % sur Mon entreprise, +5,7 % sur « Devis & factures », 0 sur
l'accueil. C'est le marché qu'il a accepté, et il faut le connaître avant de
défaire quoi que ce soit : il a dit trois fois que l'application était trop
longue.

**Sa charte n'a pas été touchée** — c'est l'emploi qui a changé. Ne pas y
toucher : `test-chartes-lisibles.ts` §144 refuse délibérément d'y poser un seuil,
pour ne pas accuser un choix qu'il a fait.

---

## Lot précédent — « DEVIS & FACTURES » (6 septembre 2026)

**Document du lot :** `docs/lot-devis-et-factures.md`.
**Planche :** `appli/devis-et-factures.html`.
**Décisions :** `ARCHITECTURE.md` §264.

**Troisième des six lots de la reprise des Réglages.** L'écran le plus long de
l'application : 4 237 px, 6,4 écrans, 589 mots, 39 choses à toucher.

**Corrigé :** la barre d'enregistrement était rendue en permanence, opaque, et
coupait « Moyens de paiement acceptés » et son interrupteur dès la première
fenêtre. Elle n'apparaît plus que s'il y a quelque chose à enregistrer. Et
« Ce que votre devis dira » est remonté sous les interrupteurs qu'il résume, au
lieu d'être 3 000 px plus bas.

**⚠ CE QUI NE DOIT PAS ÊTRE « RANGÉ » PAR UNE SESSION SUIVANTE.** Cet écran est
long parce que le patron a décidé, planche en main, que tout y reste :

| | |
|---|---|
| l'allure des devis | réponse **B** du 23 août — « ici et pas dans une rubrique à part » |
| le message au client | réponse **A** du 23 août |
| l'aperçu collé en haut | réponse **B** du 25 août |
| le format de numéro | sa demande du 26 août |

Trois suites tiennent ces places. **Le découper est SA décision**, elle lui a été
posée dans le document du lot, et elle n'a pas de réponse à ce jour.

**Deux choses signalées et non corrigées, volontairement :** l'écran enregistre
de deux façons (l'allure toute seule, le message par un bouton), et l'aperçu
collé recouvre le contenu qui passe dessous — c'est le prix de sa réponse B.

---

## Lot précédent — L'EN-TÊTE UNIQUE DES RÉGLAGES (6 septembre 2026)

**Document du lot :** `docs/lot-entete-unique-reglages.md`.
**Décisions :** `ARCHITECTURE.md` §263.
**Captures :** `npx tsx --env-file=.env scripts/capture-entetes-reglages.mts <dossier>`

**Deuxième des six lots de la reprise des Réglages.** Quatre écrans —
`agenda`, `prix`, `prix/mesures`, `vocabulaire` — se dessinaient leur propre
en-tête au lieu d'employer `EnTeteEcran` : titre à 32 px au lieu de 36,
surtitre doré AU-DESSUS du titre alors qu'il a demandé l'inverse le 26 août, et
**aucun bouton d'assistant**. Ils sont passés à la pièce commune, et les cinq
blocs de contenu au rail de 26 px.

**Pas de maquette, et c'est voulu :** ce lot n'invente aucune apparence, il
fait entrer quatre écrans dans une grammaire déjà validée. La preuve est une
capture de l'application, pas un dessin.

**Deux conséquences qu'il faut connaître avant de toucher à ces écrans :**

- **`/reglages/vocabulaire` s'appelle « Mon vocabulaire »**, plus « Le
  vocabulaire de mon métier » : à 36 px, l'ancien titre se cassait en deux
  lignes sous la pastille de l'assistant. `test-vocabulaire-editeur-e2e` vise
  désormais l'ADRESSE du lien, pas la phrase — sinon il serait resté vert sans
  plus rien prouver ;
- **pour voir cet écran, il faut lancer le serveur avec la variable** :
  `ATLAS_EDITEUR_EMAIL=demo@atlas.local npm run dev`. Sans elle, l'adresse rend
  la page « introuvable » de Next — et le script de capture a d'abord MESURÉ
  cette page-là en croyant mesurer l'écran. Il refuse maintenant de conclure
  quand le titre lu n'est pas celui attendu.

**Ce que la capture a montré, et qui appartient au lot 5 :** « Mon agenda »
demande de créer un identifiant OAuth sur `console.cloud.google.com` et s'annonce
« pas encore disponible » tant que ce n'est pas fait. Le côté iCloud demande un
« mot de passe pour les apps ». Les deux sont hors de portée de l'utilisateur
que décrit `PRODUCT.md`, et **c'est au patron de dire ce qu'on en fait**.

---


## Lot précédent — LE SOMMAIRE DES RÉGLAGES (6 septembre 2026)

**Document du lot :** `docs/lot-sommaire-des-reglages.md`.
**Planche :** `appli/sommaire-des-reglages.html`.
**Décisions :** `ARCHITECTURE.md` §262.

**Premier des six lots de la reprise des Réglages**, ouverte par sa consigne du
5 septembre 2026 — *« la plupart des patrons qui vont utiliser l'app sont des
vieux qui ont du mal à se servir de leur téléphone »* (`PRODUCT.md`,
Accessibility & Inclusion).

**Ce qui a été fait :** les douze lignes d'explication du sommaire retirées (le
champ `dit` a été SUPPRIMÉ du type `Rubrique`, pas vidé) ; quatre libellés
corrigés parce qu'ils mentaient — Intégrations → **Mon agenda**, Sécurité &
données → **Mes données**, Connexion → **Mot de passe**, Apparence →
**Couleurs** ; le nom d'une rubrique passé de 17 à 19 px ; les deux intertitres
et la phrase du salarié passés de `muted` à `inkSoft`.

**Deux questions ont été TRANCHÉES à sa demande**, plutôt que reposées :
« Moins de mots » (`docs/QUESTIONS.md` §23, 19 août) — oui, les douze partent,
codé ; et la planche 96 sur l'écran Équipe (26 août) — **proposition C**, le
titre pose la question. **La seconde n'est PAS codée** : elle vient au lot 6.

**L'ordre des lots qui reste**, tel qu'il lui a été proposé et qu'il a accepté :

| Lot | Quoi |
|---|---|
| 2 | l'en-tête unique : `agenda`, `prix`, `prix/mesures` et `vocabulaire` se dessinent le leur au lieu d'employer `EnTeteEcran` — d'où un titre à 32 px au lieu de 36, le surtitre doré AU-DESSUS du titre alors qu'il a demandé l'inverse le 26 août, et **pas de bouton d'assistant** |
| 3 | « Devis & factures » : 1 267 lignes et six blocs sans rapport en un seul écran |
| 4 | « Mon entreprise » : le régime de TVA et sa périodicité sont séparés par tout le bloc bancaire |
| 5 | « Mon agenda » : le raccordement iCloud demande d'aller générer un mot de passe sur `account.apple.com` |
| 6 | Équipe (proposition C), notifications, mot de passe, données, couleurs, IA, abonnement, compte |

**⚠ LA FUSION A DEMANDÉ DE METTRE DE CÔTÉ LE TRAVAIL D'UNE AUTRE SESSION.** Au
moment de livrer, l'arbre partagé portait **124 fichiers non enregistrés** — le
passage des suites navigateur à `scripts/_adresse.ts` —, dont trois que `main`
avait modifiés de son côté, ce qui bloquait `git merge`.

Ils ont été **remisés, pas jetés** : une copie hors du dépôt d'abord, puis
`git stash push` sur ces trois fichiers seulement, puis la fusion, puis la
remise. Si un jour la remise a échoué, le remisage porte le nom
« travail en cours d'une session voisine » et la copie était dans le dossier
temporaire de la session. **Ne pas forcer sur ce genre de situation** : le
garde-fou `scripts/garde-travail-non-enregistre.mjs` existe parce que ce
travail-là a déjà été perdu une fois (`CLAUDE.md` §6).

---

## Lot précédent — LA FICHE CLIENT N'A QU'UN VISAGE (5 septembre 2026)

**Sa remarque, capture à l'appui :** *« J'ai fait nouveau chantier […] j'ai
dicté mon chantier, mais j'ai oublié de remplir les informations de mes clients
[…] j'ai fait retour […] ce n'est pas la même que lorsque j'ai cliqué sur
nouveau chantier. Tu verras par toi-même que la note vocale a changé. »*

**Ce qu'il faut savoir avant d'y toucher :**

| | |
|---|---|
| la **fiche client** | `/chantiers/nouveau` et `/chantiers/[id]/coordonnees` sont le MÊME composant (`FormulaireNouveauChantier`) — elle ne passe plus jamais de `storageKey` à `AnneauNoteVocale` |
| l'**objet vocal** | la dictée (`.atlas-dictee`) ici, TOUJOURS. Écouter et retirer vivent sur l'écran **Note vocale** (`/chantiers/[id]/note-vocale`) |
| `aUneNote` | remplace l'ancien `note: {storageKey, dureeSecondes}` : il ne sert plus qu'à taire l'invite « Appuyez et décrivez le chantier » |
| le **troisième visage** | l'audio purgé après transcription (`storage_key` à `null`) faisait disparaître l'anneau ENTIER de la fiche. Corrigé, et tenu par une suite |
| ce que ça **coûte** | écouter et retirer ne se font plus depuis la fiche client — c'est l'écran Note vocale, qu'ouvrent la Transcription et le brouillon des Informations. Le lecteur d'`AnneauNoteVocale` n'a donc plus aucun appelant |

**La suite qui le tient :** `scripts/test-fiche-client-un-seul-visage-e2e.ts` —
elle rejoue sa séquence (créer, dicter, envoyer, ouvrir le devis, faire retour)
avec le micro simulé de Chromium, et elle a été **vue rouge** sur la version
d'avant. Paragraphe d'architecture : §261.

---

## Lot du même jour — RELIRE SA DICTÉE : TRANSCRIPTION ET INFORMATIONS (5 septembre 2026)

**Document du lot :** `docs/lot-relire-sa-dictee.md`.
**Planche validée par le patron :** `appli/relire-sa-dictee.html` — il a retenu
**« un seul à la fois »**.

Ce qui a changé, en trois lignes : la plage de l'écran Transcription ne porte
plus que SES mots (l'attente, l'échec et l'absence se posent sur le fond de page
avec leur geste) ; sur les Informations, ses vraies cases n'apparaissent qu'une
fois le brouillon confirmé, et l'écran ne porte alors qu'un seul bouton ; l'or
qui écrit un mot passe à `orTexte`, et le voile du tiroir suit enfin la charte.

**LA BATTERIE A ÉTÉ JOUÉE** — une seule, pour les deux sessions qui partagent le
dossier : `types`, `lint` et `mémoire` verts, **304/314** suites base,
**115/128** suites navigateur, et l'étape « Connexion derrière un proxy » qui a
**refusé de mesurer** (serveur pas prêt en dix minutes — le défaut d'outillage
nommé le 5 septembre au matin, commit 9204542a).

**Les six suites qui couvrent ces deux écrans sont vertes** :
`test-transcription-e2e`, `test-informations-e2e`, `test-brouillon-e2e`,
`test-ia-01-e2e`, plus les deux neuves `test-etat-transcription` (10/10) et
`test-aucune-couleur-en-clair` — toutes deux **confrontées à l'état dégradé**,
rouges sur le bon coupable.

**Les 23 rouges : aucune ne nomme un fichier de ce lot.** Deux accusent le
travail non enregistré de la session voisine (`FormulaireNouveauChantier.tsx`,
`ChoixCanal.tsx`), quatre sont écrites comme déjà rouges dans `TODO.md` depuis
le 29 août, les treize autres tombent sur le devis, le planning, la page du
client et le calendrier. **Ce qui n'a PAS pu être établi :** qu'elles
rougissaient déjà avant ce lot — le prouver demanderait de rejouer la batterie
sur le code d'avant, et l'arbre porte le travail non enregistré d'une autre
session.

**Les captures sont prises** (`scripts/capture-relire-sa-dictee.mts`, 18 images,
390 × 664, Origine et Nuit, les six états). Elles ont attrapé **trois défauts
qu'aucune suite ne voyait** : un geste centré à côté d'un geste aligné à gauche,
les trois points d'attente partis au milieu de l'écran, et « Entendu » écrit
avant que rien n'ait été entendu. Cinquième fois qu'une image trouve ce qu'un
vert ne trouve pas.

Les suites bout-en-bout n'ont pas été touchées **alors qu'une seule le méritait
peut-être** : les 124 fichiers `scripts/test-*-e2e.ts` sont en cours de
modification par la session voisine (passage à `ADRESSE`). Les libellés qu'elles
épinglent ont donc été **préservés au mot près** — dont « Aucune note vocale pour
ce chantier. », que la planche raccourcissait.

---

## Lot précédent — L'AUDIT DE SANTÉ, ET CE QU'IL A CORRIGÉ (5 septembre 2026)

**Ce lot est vérifié à hauteur de ce qui pouvait l'être, et pas au-delà.**
`tsc --noEmit` à zéro, `lint` à 0 erreur (18 avertissements, tous antérieurs).
Suites jouées et vertes : `test-chartes-lisibles` (14/14),
`test-numeros-migrations` (4/4, neuf), `test-maquettes-hors-production`,
`test-rubriques-reglages`, `test-numero-lisible`, `test-ligne-etat-chantier`,
`test-reglages-gardes`, `test-import-fiches-phyto`, `test-allure-documents`.
**La batterie complète n'a PAS été jouée** — il a demandé à être prévenu avant,
et une autre de ses sessions travaillait dans le même dossier (voir plus bas).

Cinq choses, toutes nées du skill `atlas-code-health` joué en lecture seule :

1. **La visionneuse de photos était illisible sur Nuit et Sylve.** Fond
   `colors.ink`, et par-dessus une croix `#F6F1E6` et des pastilles blanches :
   1,09 et 1,12 de contraste. Sur les deux chartes sombres, l'encre est CLAIRE —
   on ne voyait plus comment sortir de la photo. Jeton neuf `orSurEncre` pour
   garder le doré du mot « Retirer » ; `surPlein` et `voile(surPlein, …)` pour
   le reste.
2. **Le numéro du client se lit espacé sur sa fiche** (`numeroLisible`), comme à
   l'écran d'envoi.
3. **`scripts/test-numeros-migrations.ts`** refuse un numéro de migration neuf en
   double. Onze existent déjà ; ils sont inscrits et **ne se renomment pas**.
4. **Cinq exports morts retirés**, plus `mockChantiersTest` et trois scripts du
   premier commit.
5. **Quatorze contrôles de maquettes rejoignent `verifier:maquette`.**

**LE PIÈGE À CONNAÎTRE SI L'ON REPREND CE FICHIER.** `orSurEncre` va dans le
sens INVERSE d'`orTexte` : l'un s'écarte du fond, l'autre de l'encre. Sur une
charte sombre, le premier s'éclaircit et le second s'assombrit. Les fusionner
« pour faire propre » redonnerait exactement le défaut réparé, sur l'une des deux
moitiés. Le contrôle le dit, mais on peut le lire trop vite.

**CE QUI RESTE OUVERT, et qui est dans `TODO.md` :**

| | |
|---|---|
| la chaîne `verifier:maquette` **n'est lancée par personne** | ni CI, ni batterie. C'est plus large que ce que l'audit avait annoncé, et cela se décide (coût : dix à vingt minutes de CI) |
| `verifier-maquette-logo.mjs` | rouge, « Page crashed » sous Playwright, non diagnostiqué, laissé HORS de la chaîne |

**Et une chose qui n'est pas de ce lot mais qu'il faut savoir en arrivant :** le
5 septembre, une autre session travaillait dans le même arbre — 123 suites
modifiées pour centraliser l'adresse du serveur (`scripts/_adresse.ts`) et
paralléliser les suites navigateur. Rien de ce lot-ci ne les touche, et rien
d'elles n'a été commité ici. Si `git status` paraît énorme, c'est cela.

---

## Lot précédent — L'ÉCRAN DES PRIX (5 septembre 2026)

**Ce lot n'est pas fini, et il ne faut pas le croire fini.** Le code est écrit,
`tsc` et `lint` sont à zéro, `test-case-du-prix.ts` (10/10) et
`test-chartes-lisibles.ts` (14/14) sont verts. **La batterie complète, la suite
navigateur `test-case-du-prix-e2e.ts` et les captures n'ont PAS été jouées** —
le patron a demandé à être prévenu avant, parce que ses sessions partagent le
dossier, et aucun serveur ne répondait sur le port 3000.

Trois choses corrigées sur `/chantiers/[id]/prix` :

1. **la case du montant avalait la virgule** — un `type="number"` rendait du
   vide devant « 1 400,50 », et `"" || "0"` partait à zéro pendant que l'écran
   affichait le bon chiffre. Elle est en `text` + `inputMode="decimal"`, lue par
   `montantEcrivable` — **la règle existait déjà, on n'en a pas écrit de
   troisième** ;
2. **« à chiffrer » n'était dessiné nulle part** alors que le drapeau vivait
   dans l'état de l'écran depuis la migration 0070. Son choix sur planche : la
   **B** — le mot dans la case et les deux plages teintées. Le compte se calcule
   par `ligneAttendSonPrix`, la règle partagée ;
3. **le refus offrait « Ouvrir mes tarifs » dans ses trois cas**, y compris
   quand la réparation était trois centimètres plus haut. La porte suit la
   raison.

**Le piège à connaître si l'on reprend ce fichier :** la case affiche le montant
à la française, avec l'espace **insécable** d'`Intl`, et sa sortie de champ
relit ce qu'elle affiche. Toute modification de `enMontant` ou de
`montantEcrivable` doit garder cet aller-retour — sinon le patron voit son
propre montant refusé sans avoir rien tapé. C'est éprouvé, ne pas retirer le
contrôle.

**Une question lui revient**, sur capture : l'or d'un mot est passé plus sombre
sur les six chartes claires (`ARCHITECTURE.md` §257). Ça se défait en une ligne.

## Lot précédent — LE DEVIS, LE PREMIER ARRÊT (4 septembre 2026, soir)

**Quatre lots ont tourné dans le même dossier ce jour-là.** Celui-ci ne touche
QUE `src/app/chantiers/[id]/devis-complet/`.

**Ce qu'il ferme** (`ARCHITECTURE.md` §256, `docs/lot-devis-le-premier-arret.md`) :

| | |
|---|---|
| une ligne « à chiffrer » | laissait ouvrir la feuille des dates. Il choisissait une date, appuyait « Envoyer », et **le serveur refusait alors** — en l'envoyant « sur l'écran du devis », où il se tenait déjà. Le refus remonte avant la feuille, nomme la ligne, et ouvre son champ |
| neuf couleurs écrites en clair | le voile de saisie — **seul signe** qu'on écrit dans ces champs sans cadre — était invisible sur Nuit et Sylve. Il suit la charte (`voile()`) |
| 1 657 lignes | 299 sorties dans `ChampsDuDevis.tsx`, sans qu'un comportement change (1 479 restantes) |

| le bouton du premier arrêt | était au bout de **2,59 hauteurs d'écran**. Il a choisi **la B** sur la planche : la barre reste collée en bas, le document ne bouge pas |

**LA BATTERIE : base 300/310, navigateur 70/127 — et AUCUN rouge n'est de ce
lot.** Vérifié plutôt que supposé : cinq suites tombées ont été rejouées **avec**
puis **sans** le lot (`DevisCompletClient.tsx` remis dans son état d'avant), et
elles rendent **0/5 des deux côtés**.

**⚠ DEUX CHOSES À SAVOIR, ET LA SECONDE EST UNE ERREUR DE MA PART :**

1. **La batterie se lance chez lui avec son adresse à lui**, depuis que les
   trois adresses sont surchargeables :

   ```bash
   export ATLAS_BASE_SUPER="postgresql://postgres:postgres_dev_pw@localhost:5432/atlas_test"
   npm run verifier:avant-livraison
   ```

   Piège qui a coûté le diagnostic : `docker exec … psql` accepte les deux mots
   de passe — l'authentification locale du conteneur est en confiance. Essayer
   **depuis l'hôte**.
   **Et le prévenir AVANT de la lancer** : ses sessions partagent le dossier, et
   le serveur tombe si une autre écrit pendant la mesure.
2. ~~La barre d'onglets est revenue sur la page du devis~~ — **réparé le
   5 septembre 2026, et les deux mesures étaient justes.** Le devis ouvert à son
   adresse n'a pas de barre (SA mesure) ; atteint en appuyant sur « Je rédige
   à la main », il gardait celle de l'écran d'avant (la suite) — la mise en page
   racine n'est pas rejouée sur une navigation de lien. C'est ce qui couvrait son
   bouton d'envoi sur sa capture iPhone. La règle vit désormais dans
   `src/lib/ecrans-sans-navigation.ts`, appelée des deux côtés
   (`ARCHITECTURE.md` §258). **Ma faute reste entière sur un point :** j'avais
   annoncé le défaut « aussi sur les pages publiques du client » — c'était faux —
   et je l'avais déduit d'une suite rouge sans regarder l'écran.

**Ne pas rouvrir « Voir le document » (la A)** : il l'a écartée.

---

## Lot précédent — LA FACTURE, LE SECOND ARRÊT (4 septembre 2026)

**Trois lots ont tourné EN MÊME TEMPS ce jour-là, dans le même dossier :** la
fiche du chantier retirée, la feuille du planning, et celui-ci. Si l'arbre paraît
incohérent en reprenant, c'est de là que ça vient — voir plus bas.

**Ce que ce lot ferme** (`ARCHITECTURE.md` §255,
`docs/facture-impeccable.md`) :

| | |
|---|---|
| un devis renvoyé après la fin de chantier | n'atteignait **jamais** la facture. L'écran le nomme désormais, avec sa version, et porte le geste qui rattrape |
| un chantier facturable | était refusé quand une v2 traînait en brouillon (« n'a jamais été envoyé » — faux) |
| le total de l'arrêt | ne se recomposait pas : ni le prix accordé, ni les taux multiples. Il appelle maintenant `totauxAvecReduction`, comme l'émission |
| la page du client | portait le crème d'Atlas, pas l'allure de ses documents |

**TROIS CHOSES ONT ÉTÉ TRANCHÉES PAR LUI LE MÊME SOIR — ne pas les rouvrir :**

| Question | Sa réponse |
|---|---|
| la trace de l'accord sur les travaux en plus | **« la A »** — aucun champ, aucune pastille. C'est la DEUXIÈME fois qu'il l'écarte |
| « Envoyer la facture » à 287 px sous le pli | **« on laisse et on descend comme aujourd'hui »** |
| l'allure des documents sur la facture émise | **figée à l'envoi** — migration 0074, faite |

Les deux premières sont écrites en tête de `appli/ts-la-trace-de-laccord.html`.
**Ne pas rouvrir non plus la FORME des travaux supplémentaires** : tranchée le
1ᵉʳ septembre à 01 h 25, en tête de `appli/ts-sur-la-facture.html`.

**UN PIÈGE À CONNAÎTRE AVANT D'ÉCRIRE UN CONTRÔLE SUR UNE ERREUR DE BASE.**
`drizzle` **enveloppe** l'erreur de PostgreSQL : `Error.message` ne porte que
« Failed query: update … », et le texte du trigger — « Une facture émise est
immuable » — vit dans `error.cause`. Un `assert.rejects(fn, /immuable/i)` échoue
donc **sur une protection qui marche**, et fait conclure l'inverse de la vérité.
Ça a coûté une soirée le 4 septembre, et il a fallu qu'il exige d'aller au fond
pour que ce soit vu.

`scripts/db-tests.ts` y échappe parce qu'il passe par `pg` sans ORM. Lire la
chaîne des causes : `refusDe`, dans
`scripts/test-facture-reprend-le-devis-db.ts`.

**Et l'immuabilité d'une facture émise, elle, tient dans tous les sens** — par le
dépôt, en SQL brut, sur l'aspect comme sur le montant. Son contrôle existe et
sait échouer.

**Le contraste qui rend le piège lisible :** `test-factures.ts` éprouvait déjà
l'immuabilité des LIGNES d'une facture émise, et il passe **parce qu'il n'emploie
aucun motif** — `assert.rejects(fn)` tout court accepte n'importe quelle erreur.
Sans motif ça passe, avec motif ça échoue sur la même protection.

**Le piège à connaître avant de mesurer quoi que ce soit.** La batterie base a
rendu **287/310 puis un tout autre relevé** à quelques minutes d'intervalle, sur
le même code : les suites tombées disaient *« deadlock detected »* et
*« Utilisateur X n'est pas membre de l'entreprise Y »* — la signature d'un
`TRUNCATE` venu d'à côté. `nettoyerBase()` vide la base, et deux batteries
concurrentes se détruisent l'une l'autre. **Une batterie est une machine à un
seul occupant** ; jouée pendant qu'une autre session travaille, son total ne veut
rien dire. Chaque suite de ce lot est verte jouée seule.

---

## Lot précédent — LA FICHE DU CHANTIER RETIRÉE (4 septembre 2026)

**Sa décision, prise deux fois** — 21 août : *« la fiche chantier, on la supprime
pour de bon »* ; 1er septembre : *« toutes ces infos sont déjà sur cette page,
ça fait des doublons si on garde l'autre. »*

**Ce qui l'avait retenue jusque-là :** elle portait la seule sortie vers la
facture. La facture a déménagé au planning le matin même (§253) ; l'écran a pu
partir l'après-midi.

**L'ADRESSE `/chantiers/[id]` EXISTE ENCORE — elle ne montre plus rien, elle
redirige.** Un signet, un lien profond, une notification déjà partie la portent :
un 404 les punirait d'avoir eu raison.

| Ce qui menait à la fiche | Mène à |
|---|---|
| photos, dictée | `/chantiers/[id]/coordonnees` |
| date à poser | `/planning` |
| **date posée** | **`/planning?chantier=[id]`** — sa journée, portes levées |
| les cinq flèches de retour | `/` |

**LE PIÈGE, si l'on doit y revenir :** `lienDeReprise` rendait cette même adresse
dans quatre cas, et la route l'interroge. La corriger vient TOUJOURS avant de
rediriger — sinon la boucle, sur un chantier posé, c'est-à-dire son cas.

**Ce qui reste ouvert, et qui est à LUI :** plus aucun écran n'ouvre
`/clients/[id]` depuis un chantier (`TODO.md`). Le pourquoi entier est en
`ARCHITECTURE.md` §254, le retour au patron en
`docs/retirer-la-fiche-du-chantier.md`.

**Ce poste, et ça a coûté une batterie :** toutes ses sessions travaillent dans
LE MÊME DOSSIER. Deux batteries navigateur ont été perdues le 4 septembre parce
qu'une autre session écrivait pendant qu'elles tournaient. Les signatures à
reconnaître, elles ne trompent pas : « n'est pas membre de l'entreprise »,
« deadlock detected », et les essais négatifs qui écrivent sur disque
(`roles-capacites`, `salarie-planning-lecture-seule`) qui annoncent « la capacité
n'a pas la forme attendue ». **Ce ne sont pas des rouges du produit.** Le
prévenir avant de lancer : il fait taire les autres.

```bash
docker start atlas-postgres atlas-redis
sed 's/atlas_dev/atlas_test/g' .env > .env.batterie   # son .env vise atlas_dev, que les suites videraient
npx tsx --env-file=.env.batterie scripts/run-all-tests.ts > /tmp/base.log 2>&1
# suites navigateur : DATABASE_URL sur le rôle postgres (postgres_dev_pw), le seul qui traverse la RLS
```

---

## Lot précédent — LA FEUILLE « ENVOYER À … », PASSÉE AU PEIGNE (4 septembre 2026)

**Sa demande :** une passe complète sur la feuille qui monte quand on appuie sur
« Choisir la date », **dans tous ses états**, chartes sombres comprises.

**La maquette d'abord** (planche 102), puis **sa réponse : « 1 à 7 fais-les, et
le 8 je choisis la B »**. Tout est codé. Le pourquoi entier est en
`ARCHITECTURE.md` §252, le retour au patron en `docs/lot-feuille-qui-envoie.md`.

**Ce que la lecture a trouvé, et qu'aucun test ne voyait :** sur **cinq chartes
sur huit** — pierre, beurre, moka, sylve, nuit —, les deux capsules « Par SMS » /
« Par e-mail » étaient **indiscernables**. Elles étaient recopiées à la main dans
`EnvoiAuClient.tsx` au lieu d'employer `ChoixCanal`, et leur seule marque d'actif
était une couleur de texte que ces cinq chartes rendent identique (`rust` et
`ink` valent la même valeur ; fonds à 1,04-1,29 de contraste). Trois suites
vérifiaient que les deux capsules sont présentes et cliquables — aucune ne
demandait qu'on puisse **distinguer** laquelle est prise.

Et le blocage `devis_vide` était un **cul-de-sac** : il disait d'aller poser ses
prix sans offrir de porte, alors qu'il s'atteint en trois gestes.

**Un piège de CSS payé à la capture** : le pied collé de la feuille demande
`bottom: -36px`, pas `bottom: 0` — la règle colle la boîte de MARGE, et la marge
négative qui avale le `pb-9` de `BottomSheet` laissait le pied 36 px trop haut,
avec la liste des dates qui passait dessous.

**L'outil de regard vit désormais dans le dépôt :**

```bash
npx tsx scripts/voir-envoi-au-client.mts /tmp/vues        # onze états, 390 × 664
npx tsx scripts/voir-envoi-au-client.mts /tmp/vues nuit   # la charte sombre
```

**Trois pièges de ce poste, découverts là et écrits nulle part ailleurs :** poser
un décor de chantiers demande un rôle qui **traverse la RLS** (`atlas_owner` est
refusé comme `atlas_app` — `FORCE ROW LEVEL SECURITY`), d'où
`DATABASE_DECOR_URL` ; la charte de couleurs vit sur **`users.charte`**, pas sur
l'entreprise ; et **une série de captures déclenche la limite de connexion** —
le symptôme trompe (la connexion répond 200, la page ne bouge plus), et les deux
clés se vident à la main :

```bash
docker exec atlas-redis redis-cli DEL \
  "ratelimit:connexion:compte:demo@atlas.local" \
  "ratelimit:connexion:demo@atlas.local:essai:::1"
```

**ET SURTOUT — HUIT SUITES NAVIGATEUR SONT ROUGES SUR CE POSTE, ET CE N'EST PAS
LE PRODUIT.** Mesuré arbre nu : 0/8 avant comme après tout lot. Elles relisent
une date de chantier par `rows[0].jour.toISOString().slice(0,10)`, or le pilote
PostgreSQL rend une colonne `date` à **minuit LOCAL** — sur ce poste réglé à
UTC+2, `toISOString()` recule d'une journée. La base garde la bonne date ; en CI
(UTC) tout passe. **Ne pas chercher dans son propre lot** : le détail, la preuve
en trois lignes et la liste des huit sont dans `TODO.md`.

---

## Lot précédent — LE VERT DES BOUTONS, PARTOUT (4 septembre 2026)

**Sa remarque :** *« j'avais demandé à changer tous les boutons en vert clair,
or si tu regardes la page terminé ils n'ont pas changé — et vérifie s'il n'y a
pas le problème ailleurs »*. Treize boutons manquaient.

**Le trou était dans le contrôle, pas dans le balayage.** `test-boutons-pleins`
ne regardait que ce qui portait déjà `atlas-plein` — donc uniquement les boutons
que le balayage du 3 septembre avait trouvés. Il regarde désormais dans l'autre
sens : **tout aplat de `colors.rust` doit être déclaré**, avec sa raison
(`APLATS_DECLARES`). Le pourquoi entier est en `ARCHITECTURE.md` §251.

**LE GALET EST RETIRÉ, et c'est lui qui l'a tranché** — *« oui, vert clair
partout »*. Il n'y a plus qu'une matière pour ce qu'on appuie : `colors.plein`.
La note vocale garde la sienne, et elle seule. `test-galet.ts` est
supprimé avec le dessin qu'il gardait.

**Ce qu'il ne faut pas défaire :** les interrupteurs, les coches et les pastilles
radio gardent `rust` — ils disent un état ; les remettre au vert ferait un écran
où tout se ressemble. Et les pages du client n'ont pas bougé (§248).

**Deux réparations trouvées en cherchant :** le rond d'envoi de l'arrosage
écrivait son mot en `#FFFFFF` (illisible sur Nuit et Sylve) ; et l'écran
« Avant de commencer » — le premier qu'un artisan voit — avait un fond figé en
crème sous un texte qui suivait la charte, donc **illisible sur Nuit**.

**Sur ce poste, la batterie se joue sur `atlas_test`** — `.env` pointe sur
`atlas_dev`, que `nettoyerBase()` viderait — et les suites navigateur demandent
que le `next dev` du port 3000 soit arrêté.

---

## Le lot d'avant — LE CALENDRIER DU CLIENT MONTE DU BAS (4 septembre 2026)

**Sa réponse, sur planche :** *« J'aime bien la À la feuille »*. Codé —
`src/app/devis/[jeton]/formulaire.tsx`, `ARCHITECTURE.md` §249. La page du
client passe de 990 à 664 px quand la contre-proposition s'ouvre.

**Trois pièges à ne pas défaire :** le champ caché `dateAutre` vit HORS de la
feuille ; refermer sans avoir choisi défait le choix ; la phrase de refus vit
dans la feuille. Le pourquoi de chacun est en §249.

**Ce qui reste, mesuré :** avec une date à moins de quatorze jours, la case de
rétractation porte la page à 790 px. Deux façons d'y arriver, deux arbitrages —
à lui (`TODO.md`). Sa seconde question — les couleurs de la page du client — a
été tranchée le 4 septembre : *« garde les couleurs d'origine »* (§248).

---

## Lot précédent — LE DEVIS, de la dictée à l'écran du client (3 septembre 2026)

**Périmètre demandé par le patron :** les quatre surfaces du devis — préparation
depuis la dictée, l'arrêt où il valide, la pièce qui part, l'écran du client. Ni
l'arrosage, ni le planning, ni la facture.

**Verdict point par point, à lui retransmettre :** `docs/lot-devis-verdict.md`
(page : `docs/lot-devis-verdict.html`). Paragraphes d'architecture : §244 à §248.

**Ce qu'il faut savoir avant d'y toucher :**

| | |
|---|---|
| l'**attente du devis** | rend un objet, plus une chaîne : `{type:"pret"}`, `{type:"questions", questions}`, `{type:"abandon"}` (`src/lib/attente-devis.ts`) |
| le **témoin de « prêt »** | c'est le NOMBRE DE LIGNES, plus `devisGenereAt` — que la page du devis pose elle-même en s'ouvrant, donc vrai avant tout travail (§244) |
| `questionsRestantes` | **exportée** du service : la route `devis-pret` l'appelle. Ne pas la recopier — deux listes de questions divergeraient |
| les **dates d'un envoi** | `src/lib/dates-envoi.ts`, appelée par l'action AVANT de figer le devis, et par `creerEnvoi` à l'écriture. Motifs `passee` / `trop_loin`, jamais « n'est plus libre » (§245) |
| « **parti chez votre client** » | ne se déduit plus du statut : `unLienExistePourLeDevis(ctx, devisId)`, par devis et non par chantier |
| « **Envoyer le devis** » | n'est plus éteint faute de date : il répond, et c'est sa réponse qui dit ce qui manque (§246) |

**Deux réponses sont attendues du patron**, et rien ne se code avant :
https://florianmarrins0978-svg.github.io/Atlas-app/ecran-de-son-client.html

1. le calendrier du client déborde de l'écran (990 px pour 664) — A, B ou C ;
2. sa page suit-elle les couleurs de son devis (§248).

**La panne du « 96 s » n'est toujours pas reproduite ici** — ce qui est réparé,
c'est l'impossibilité d'en sortir. Au prochain essai sur son espace, l'écran
nommera l'état au lieu de compter.

---

## Dernier lot — LE PLANNING, la journée dans le mois (3 septembre 2026)

**Sa validation, maquette en main :** *« je valide la maquette que tu as faite
pour la page planning, code-moi exactement cette maquette pour mon appli ! Ne
fais pas de pansement ou d'ajout de code sur du code, remplace, modifie, corrige
pour que ça fonctionne sans rien casser. »* L'écran est en place —
`src/app/planning/PlanningClient.tsx`, `src/components/atlas/MoisCharge.tsx`,
`ARCHITECTURE.md` §243, verdict point par point : `docs/planning-verdict.md`.

**Ce qu'il faut savoir avant d'y toucher :**

| | |
|---|---|
| la **fiche d'une journée** | se déplie DANS le mois, entre la semaine qui porte le jour et la suivante — `MoisCharge` a une prop `volet` |
| **`scrollIntoView` a disparu** | elle naît sous le doigt ; le rattrapage déplacerait maintenant la case qu'on vient de toucher |
| la **semaine lue** | teintée dans le mois (`semaineLue`) : les deux navigations ne s'ignorent plus |
| **« Déplacer » / « Retirer »** | une seule rangée par CHANTIER, sous ses demi-journées — plus une paire par demi-journée |
| la **commune** | sous la durée, des deux côtés (`src/lib/commune-adresse.ts`) — et **rien** quand l'adresse ne permet pas de conclure |
| **« Sans date » + « En attente »** | dans `TiroirDuBas`, cloué au bord bas sous une poignée qui les compte |
| **le tiroir fermé n'existe pour personne** | `visibility: hidden` — sans quoi le clavier et les lecteurs d'écran l'atteignent encore |
| **l'écran d'envoi ne bouge pas** | il ne passe ni `volet` ni `semaineLue` : `MoisCharge` rend exactement ce qu'il rendait |

**Le seul point de la maquette qui n'a PAS été codé, et il ne doit pas l'être :**
elle annonçait que toucher un nom dans les planifiés « remonte au mois ». Cela
ferait défiler la page sous son doigt — sa plainte du 22 août 2026, *« il
disparaît sous mes yeux »*, qu'une suite entière défend
(`test-ligne-planning-e2e.ts`). La ligne des planifiés garde son dépliage sur
place.

**Les suites qui ont dû être adaptées** (`CLAUDE.md` §5 bis) : `test-planning-e2e`,
`test-poser-une-date-e2e` et `test-glisser-supprimer-e2e` ouvrent le tiroir avant
de toucher « Sans date » — la pièce commune est `scripts/_tiroir-planning-e2e.ts`.

---

## Lot précédent — « Ma TVA », REFONDUE (3 septembre 2026)

**Son verdict sur la planche :** *« je valide cette maquette pour la page Ma
TVA, tu peux coder exactement ça »*. L'écran est en place —
`src/app/termines/tva/`, `ARCHITECTURE.md` §242, verdict point par point :
`docs/tva-verdict.md`.

**Ce qu'il faut savoir avant d'y toucher :**

| | |
|---|---|
| l'écran est une **addition** | collectée, moins déductible, un trait, le reste — trois `LigneMontant`, alignées à droite, **toutes les trois copiables** |
| les **deux réglages** | plus en tête d'écran : une ligne de provenance sous le total ouvrait une feuille (`DeclarationsTva`, supprimée le 12 septembre : le rythme est un mot sous les mois, le régime est dans « Mon entreprise ») |
| la **facturation** | LIT la ligne de provenance, sans geste, et la feuille n'est **pas rendue** pour elle — une suite lit le texte de la page et le vérifie |
| les **deux gestes d'achat** | dans l'addition, entre « Déductible » et le trait. La LISTE des achats est redevenue du serveur, dans `page.tsx` |
| la **frise des périodes** | remplace les deux flèches ; l'année, collée à gauche, ouvre le calendrier |
| **aucun formateur d'euros local** | `enEuros` partout : `Intl` sépare les milliers par une espace que Playfair ne porte pas, et « 1 620,00 € » sortait « 1620,00 € » |
| **`rustTint` ne sert plus de plage** ici | 1,14 de contraste sur Nuit : il est dérivé du fond, pas de l'encre |

**Le calcul n'a pas bougé d'une ligne** : régime, périodicité, crédit de TVA,
attente non bornée à la période et effacée aux débits, ticket hors période qui
emmène l'écran là où il atterrit, mention finale mot pour mot.

---

## Lot précédent : « Internal Server Error » — on demande à npm (3 sept. 2026)

**Un `node_modules` amputé d'une dépendance de Sentry.** `instrumentation.ts`
la charge avant toute requête : le serveur démarre, répond à
`/api/health/live` — qui ne touche rien —, et rend « Internal Server Error »
sur chaque écran. La fiche voyait donc un serveur en bonne santé.

**Et le banc ne s'est pas réparé pour la TROISIÈME fois**, parce que la
réparation reconnaissait des PHRASES : `Cannot find module` (22 août),
`Could not find the Next.js package` (31 août), `Module not found` de Turbopack
(3 septembre). Chaque correctif ajoutait une phrase à la liste.

| | |
|---|---|
| ce qui a bougé | `scripts/coherence-dependances.mjs`, `scripts/banc.mjs` |
| la garde | `npx tsx scripts/test-coherence-dependances.ts` — 6 cas vérifiés rouges contre la version d'avant |
| le pourquoi | `ARCHITECTURE.md` §241 |

**À SAVOIR AVANT D'Y RETOUCHER :**

- **Ne jamais rajouter une phrase d'outil.** L'énumération a été supprimée
  exprès. La question se pose à npm (`arbreIncomplet`), qui nomme ce qui manque.
- **« Extraneous » n'est PAS « manquant ».** `npm ls` rend un code non nul pour
  des paquets EN TROP, ce qui est banal après un changement de branche. Les
  compter ferait réinstaller un espace sain à chaque démarrage — un garde-fou
  qui parle à tort s'apprend à être ignoré.
- **`jouerEnRetenant` sait se taire** (5ᵉ paramètre) : `npm ls` liste l'arbre
  entier, et le journal du patron n'a pas à le recevoir.
- **Les cas asynchrones de `test-coherence-dependances.ts` sont ATTENDUS.** Ils
  ne l'étaient pas : ils s'affichaient verts quoi qu'il arrive. Si l'on ajoute
  un cas qui rend une promesse, il doit passer par `enCours`.

---

## Lot précédent — la liste de ses clients, CODÉE (3 septembre 2026)

**Son verdict sur la planche, le soir même :** *« tu peux coder exactement cette
maquette »*. L'écran est en place — `src/app/clients/`,
`src/lib/bandes-clients.ts`, `ARCHITECTURE.md` §240.

**Ce qu'il faut savoir avant d'y toucher :**

| | |
|---|---|
| l'ordre de la liste | il vient du **dépôt** (`listerFichesClients`), pas de l'écran. `grouperEnBandes` ne trie rien — deux règles d'ordre pour une liste, et c'est l'écran qui aurait tort en silence |
| « aujourd'hui » | posé au **serveur** (`jourIso`) et descendu en accessoire. Le lire dans le navigateur ferait clignoter « août » en « septembre » à l'hydratation, entre minuit et 2 h |
| le surlignage | `morceauxSurlignes` est une **seconde lecture** du texte que le filtre lit. Une suite les confronte sur un corpus : elle a déjà attrapé un écart réel. Ne pas la contourner |
| les repères de suite | `data-atlas="nom-client"`, `situation-client`, `reste-du`, `compte-clients`. Une suite qui viserait de nouveau l'emboîtement des balises rougirait à la prochaine refonte |

**La planche reste essayable** — `appli/vos-clients.html`, liée depuis
`appli/essais.html` et `docs/maquettes/index.html`. Adresse **entière** :
`https://florianmarrins0978-svg.github.io/Atlas-app/vos-clients.html`

---

### Ce que la planche démontrait, et qui a décidé du code

**Ce qui n'était pas su :** sur **quatre clients nommés Martins**, la liste
n'affichait rien qui les distingue — la deuxième ligne portait « 5 chantiers ·
3 200,00 € facturés » pour tous. Le **lieu** y est désormais.

**Rien n'est inventé.** Les cinq informations d'une ligne existaient déjà :

| | |
|---|---|
| le nom | `clients.nom` |
| le lieu | `clients.adresse` — colonne présente, que la liste **ne chargeait pas** ; elle la charge |
| les chantiers | compté (`fiche.chantiers`) |
| ce qui reste dû | `resteDu()` |
| la date du dernier chantier | `dernierJour` — **déjà calculé par `listerFichesClients`, jamais transmis à l'écran** ; il l'est |

**Le reste :** le montant dû passe de 9,5 px en capitales à 16 px à côté du
nom ; la liste **annonce son ordre** par bandes de mois (elle était déjà rangée
du plus récent au plus ancien, sans le dire) ; le compte remonte dans l'en-tête
et suit la recherche ; le gris secondaire passe de `muted` à `inkSoft` —
**3,32 de contraste contre 8,04**.

**TRANCHÉ PAR LUI :** le total facturé par client quitte la ligne. Le prix lui
avait été dit — depuis l'allègement de la fiche le 2 septembre, ce total ne se
lit plus nulle part ailleurs —, et il a répondu de coder la maquette telle
quelle.

**Deux réparations que seule la capture a montrées :** la ligne du compte garde
sa place quand la recherche ne trouve rien (sinon le champ de saisie remontait
de 24 px sous le doigt à chaque frappe infructueuse), et la barre de recherche
est collante.

**LEVÉE, l'alerte de 18 h 55 :** une session voisine avait vu dans l'arbre de
travail des modifications non commises de `src/app/clients/`, de
`fiche-client.ts` et de `recherche-client.ts`, plus deux fichiers neufs, et
avait eu raison de ne pas les livrer sans savoir d'où elles venaient. **C'était
ce lot-ci, en cours d'écriture** — il est commité en entier. Il n'y a pas deux
implémentations de cet écran.

**Ce qu'une nouvelle conversation doit en tirer, et qui reste vrai :** avant
d'ouvrir un lot sur cet écran, `git log -- src/app/clients/`. Et `CLAUDE.md` §6
point A : regarder les autres branches AVANT d'écrire — deux sessions ont déjà
codé la même chose le 23 août, et deux ont failli recommencer ce soir-là.

**Au passage, deux défauts du sommaire :** le premier essai d'`essais.html`
n'avait **pas de balise de fin** — le lien avalait le titre de famille suivant —,
et les **141 flèches décoratives** de `docs/maquettes/index.html` sont
retirées (sa règle du 25 août ; `test-aucune-fleche.ts` ne parcourt que
`src/`, il ne pouvait pas les voir).

---

## Dernier lot : les boutons verts au vert de sa note vocale, à plat (3 septembre 2026)

*Son verdict, après cinq déclinaisons sur `appli/boutons-verts.html` : « verdict
la D à plat sans brillant, donc tout ce qui est bouton cliquable tu remplaces
par la D », puis « ne fais pas de bricolage, remplace correctement les lignes de
code, ne fais pas de pansement », puis « ne touche pas à la note vocale par
contre ».*

**Le correctif est un JETON, pas un calque**, et c'est le sens de sa seconde
phrase : `colors.plein` — l'aplat des boutons qu'on appuie — remplace
`--atlas-plein-fond`, ce `background-image` qu'on peignait par-dessus les fonds
en ligne. Le pourquoi entier : `ARCHITECTURE.md` §239.

| | |
|---|---|
| la couleur | `#7d9a6d` sur Origine ; les sept autres chartes gardent leur accent |
| ce qui a bougé | `design-tokens.ts`, `chartes.ts`, `globals.css`, et quarante-six aplats |
| la garde | `npx tsx scripts/test-boutons-pleins.ts` — 10 s, sans base ni navigateur |
| la planche | `appli/boutons-verts.html`, ses cinq états — toute correction passe d'abord par elle |

**À SAVOIR AVANT D'Y RETOUCHER :**

- **`rust` n'est PAS l'aplat des boutons.** Il teinte des textes, des icônes,
  des liserés et les fonds pâles `rustTint`. Un bouton plein pose `colors.plein`,
  et c'est tout ce qui le pose.
- **Le calque ne doit pas revenir.** Si quelqu'un rouvre un `background-image`
  sur `.atlas-plein`, il regagnera en silence sur le jeton — changer la couleur
  ne fera plus rien, et rien ne rougira. `scripts/test-chartes.ts` le refuse des
  deux côtés (la variable ET la feuille de style).
- **Le contraste est un choix, pas un oubli.** La crème tient 2,97 sur ce vert,
  2,55 sous le doigt, là où il en faudrait 4,5 ; le vert d'avant en tenait
  11,72. Le chiffre était écrit en rouge sous chaque bouton de la planche quand
  il a tranché. **Ne pas « réparer » ça tout seul :** ce qui reste à sa main est
  de passer les lettres à l'encre (5,46), et c'est à lui de le dire.
- **Ce qui ne doit pas suivre :** la note vocale (sa consigne du jour), les
  capsules de « Terminés » qui portent le galet du 2 septembre, le carré d'état
  du planning (`data-atlas="carre"` dit une demi-journée, pas une action), et
  l'interrupteur de la fiche paysage.
- **La batterie complète n'a PAS pu être verte ici** — huit suites échouent pour
  des raisons de machine sous Windows, toutes antérieures à ce lot (détail dans
  `TODO.md`). Ce qui a été joué et qui est vert : `tsc`, le lint, la mémoire, et
  les suites du domaine — chartes, chartes lisibles, galet, boutons pleins,
  aucune flèche. Le reste est éprouvé par la CI, sous Linux.

## Lot précédent — LA PLANCHE : la matière de la note vocale sur les boutons verts — PLANCHE (3 septembre 2026)

Ses deux messages : *« utilise la couleur de la note vocale page fiche client et
mets-la sur chaque bouton à cliquer qui sont aujourd'hui de couleur verte »*,
puis *« c'est celle-là la bonne couleur mais sans le petit halo lumineux qui
tourne à l'intérieur »*, puis *« garde la tasse telle qu'elle la A mais avec
seulement un bord doré tout autour »*, puis *« mets juste la couleur de la note
vocale sur les boutons sans le liseré doré, seulement la couleur pour voir »*,
et enfin *« fais une planche avec la couleur de la note vocale mais sans l'effet
brillant »*. **Rien n'est codé** — une planche, et une réponse
attendue (`CLAUDE.md` §3 bis).

**La matière est tranchée, et par lui : LA TASSE (`.atlas-micro`), sans son
`::before` animé.** Ni le galet du 2 septembre — qui reste sur « À facturer » —,
ni les trois anneaux or / porcelaine / or de la note vocale. **Ce qui reste
ouvert, c'est le brillant et le bord**, et c'est ce que la planche pose : la
couleur seule, avec un bord doré, la lumière gardée à sa taille, ou à plat.

**Le piège, si quelqu'un reprend ce travail :** ne pas poser ce dégradé tel quel
sur `PrimaryButton`. Sa lumière est un cercle placé en **pour cent** (34 % /
26 %) ; sur un bouton, ce point tombe au MILIEU du mot, qui ne tient plus que
**2,1** de contraste pour un seuil de 4,5 — dès 148 px, pas seulement sur les
longs.

| | |
|---|---|
| la planche | `appli/boutons-verts.html` — ses chiffres sont calculés sur les boutons rendus, pas écrits |
| l'adresse | `https://florianmarrins0978-svg.github.io/Atlas-app/boutons-verts.html` |
| la garde | `appli/tests/essai-boutons-verts.mjs` — refuse le halo et la porcelaine, compare les verts à `globals.css`, et attend 400 ms parce que le filet est en transition à 220 |
| ce qu'il regarde | **A**, la couleur seule. Le mot y tient 2,1, et il l'a vu écrit sous le bouton |
| où ça se code | `--atlas-plein-fond` (`src/lib/chartes.ts`, Origine seule) + un relief à ajouter à `.atlas-plein` pour le filet d'or |
| ce qui ne bouge pas | les boutons creux, les sept autres apparences, les capsules de « Terminés » |
## Lot précédent : la page blanche, à la racine (2 sept. 2026, au soir)

**`npm ci` effaçait `node_modules` sous un banc qui tournait.** `demarrer.sh`
posait le veilleur — donc un `next-server` qui sert et un `next build` qui
bâtit —, puis lançait `npm ci`, qui SUPPRIME `node_modules`, et n'arrêtait ces
processus que vingt lignes plus bas. npm effaçait ce qu'il pouvait, échouait sur
ce qui était tenu ouvert (`ENOTEMPTY`), et laissait l'arbre amputé. `next`
disparaissait : le serveur mourait à la seconde, le veilleur le relançait, il
remourait — toutes les quinze secondes, une heure durant, **sans qu'aucune trace
ne soit écrite nulle part**.

| | |
|---|---|
| ce qui a bougé | `.devcontainer/demarrer.sh`, `scripts/banc.mjs` |
| la garde | `npx tsx scripts/test-prechauffage.ts` et `scripts/test-banc-lent-se-dit.ts` — 4 cas neufs |
| le pourquoi | `ARCHITECTURE.md` §238 |
| le retour pour lui | `docs/page-blanche-au-demarrage.md` |

**À SAVOIR AVANT D'Y RETOUCHER :**

- **L'ordre de `demarrer.sh` est le correctif, et il est fragile.** Le banc doit
  être arrêté AVANT `npm ci`, jamais après. `test-prechauffage.ts` le fixe — et
  son premier jet était INUTILE : il trouvait le `pkill` de l'en-tête du script
  et passait au vert sur le code défectueux. Il est borné des deux côtés
  (entre `MISE_A_JOUR=` et l'installation) ; ne pas relâcher cette borne.
- **Le veilleur posé AVANT la mise à jour n'est pas le défaut.** C'est le
  correctif du 9 août, et il tient : le patron doit avoir une application qui
  répond quoi qu'il arrive. Ne pas le déplacer en croyant simplifier.
- **`npm ci` est sans danger dans `reinstallerSiDesaccordees`**, contrairement à
  ce que `banc.mjs` a longtemps dit : depuis le 31 août cette garde s'exécute
  AVANT le lancement du serveur, il n'y a plus aucun sol à retirer.
- **Le code de sortie de npm ne prouve rien** : `paquetsEpinglesAbsents()`
  regarde le disque. Une commande qui rend 0 en laissant `next` absent était
  comptée comme réparée.
- **`deposerEchec` est le seul écrivain du témoin d'échec.** La fiche n'en lit
  qu'un format (`lire-echec-construction.mjs`) : ne pas recopier le bloc.

## Lot précédent : la fiche de l'espace mentait sur sa propre panne (2 sept. 2026)

**Sa plainte : *« l'appli ne démarre pas, page blanche »*.** `CLAUDE.md` §1 bis
dit de lire la fiche avant tout — elle a été lue, et **c'est elle qui était
fausse**. Trois verdicts affirmaient ce qu'ils ne mesuraient pas ; l'un d'eux
envoyait rallumer l'espace au moment précis où cela jette la construction.

| | |
|---|---|
| ce qui a bougé | `scripts/diagnostiquer-espace.mjs`, `scripts/port-libre.mjs` (neuf), `scripts/banc.mjs` |
| la garde | `npx tsx scripts/test-banc-lent-se-dit.ts` — 5 cas neufs, vérifiés rouges contre la version d'avant |
| le pourquoi | `ARCHITECTURE.md` §237 |
| le retour pour lui | `docs/page-blanche-au-demarrage.md` |

**À SAVOIR AVANT DE TOUCHER À CET ÉCRAN-LÀ, ou de conclure quoi que ce soit :**

- **La panne n'est PAS corrigée, et il ne faut pas le croire.** Ce lot corrige
  ce que la fiche DIT, pas ce qui empêchait son banc de servir. Sa fiche de
  18 h 55 montrait une construction en cours, une version bâtie utilisable
  (`ddf69f2`) et **rien sur le port** — un état que `relais-version-batie.mjs`
  interdit depuis le 31 août. `TODO.md` porte le point ouvert.
- **La cause n'est lisible que dans SON `/tmp/essai.log`.** Depuis ce poste, le
  banc joué au même commit sert sans faute : `npm run banc` puis `/login` rend
  200. Ne pas conclure d'ici.
- **`portLibre` a quitté `banc.mjs`** pour `scripts/port-libre.mjs`, parce que
  la fiche pose désormais la même question. Ne pas la recopier ailleurs : cette
  question-là a déjà été fausse une fois (elle demandait « la santé
  répond-elle ? » jusqu'au 10 août, d'où l'`EADDRINUSE` de ce soir-là).
- **`ATLAS_MOMENT` et `ATLAS_VERROU_VEILLEUR` sont lus par le diagnostic.** Ce
  sont les variables qui existaient déjà (`rapporter-espace.mjs`,
  `veiller.sh`) — ne pas en inventer de secondes.

---

## Lot précédent : « Terminés » — le calme, et le galet (2 septembre 2026)

> **LE GALET N'EXISTE PLUS depuis le 4 septembre 2026** — *« oui, vert clair
> partout »*. Ce qui suit reste vrai du **calme** (les mesures, les
> espacements), et devient de l'histoire pour la matière. Ne pas s'en servir
> comme d'une consigne : `ARCHITECTURE.md` §251 dit ce qui est en place.

Maquette d'abord, code ensuite, deux fois de suite. Il a demandé un visuel de
« Terminés » plus haut de gamme (`appli/termines-elegance.html`, trois crans),
puis la capsule « À facturer » dans la matière de sa note vocale
(`appli/facturer-note-vocale.html`, quatre déclinaisons). Il a pris **A + 4**,
puis a ajouté : *« code l'idée du galet aussi pour le bouton Tout et À
facturer »*.

| | |
|---|---|
| ce qui a bougé | `src/app/termines/ListeTermines.tsx`, `page.tsx`, `globals.css` |
| la matière | `.atlas-galet` — **retirée le 4 septembre 2026** |
| la garde | `test-galet.ts` — **supprimé avec elle** ; `npx tsx scripts/test-boutons-pleins.ts` a pris le relais |
| le pourquoi | `ARCHITECTURE.md` §235 (le galet) et §236 (le calme) |

**Le piège qui allait avec, et qui n'a plus lieu d'être.** La capsule portait
`atlas-plein` ET `atlas-galet`, qui posaient tous deux un `background-image` à
spécificité égale : c'était le dernier écrit dans `globals.css` qui gagnait.
Les deux boutons prennent aujourd'hui `colors.plein` en style en ligne, et la
collision a disparu avec la classe.

**Deux propositions ne sont pas codées, et c'est son choix :** la plaque sous le
mois (B) et la colonne d'euros dans « À facturer » (C). Elles restent
essayables en ligne si la question revient.

## Le même jour : la fiche client en registres (2 septembre 2026)

Maquette d'abord, code ensuite. *« C'est très bien, code exactement ce que tu
viens de me faire comme maquette. »* Les trois encadrés côte à côte sont devenus
**trois onglets** (`src/app/clients/[id]/RegistresDuDossier.tsx`), et la pièce
prend toute la largeur.

**Ce qu'il faut savoir avant d'y toucher :**

- **Ses catégories, son ordre et son tri sont intacts** — seule la forme a
  changé. Ne pas les rouvrir en croyant qu'un onglet est une simplification.
- **« Client » est DORÉ et AU-DESSUS du nom sur cet écran, et il l'a demandé
  deux fois.** Ailleurs le surtitre reste sous le titre (sa règle du 26 août) :
  la différence vit dans `EnTeteEcran`, réglage `allure="ample"`, dont le repli
  est la grammaire commune au caractère près.
- **Le noir gras est passé de l'étiquette « Dernière prestation » à son
  CONTENU.** C'est un revirement de sa demande du 20 août, assumé et écrit
  (`ARCHITECTURE.md` §232) — ne pas le « corriger » en citant l'ancienne.
- **Les trois panneaux sont TOUS rendus**, un seul est visible : les suites
  lisent le dossier entier. Une suite qui clique une pièce doit d'abord toucher
  son onglet.
- **La pastille rouge « PDF » a été retirée volontairement** : `colors.alert` sur
  un document qui n'alerte rien. `estUnFichier` commande toujours la feuille.
- **`npm run verifier:avant-livraison` tourne enfin sous Windows.** Sans
  `shell`, `spawnSync` n'y lance pas `npm` : la batterie rendait ses neuf étapes
  en échec en une seconde, y compris celles qui passent à la main.

- **L’accueil a été aéré le 2 septembre, à SES chiffres** : 44 px au-dessus
  du titre, titre à 40 px, 21 px entre deux chantiers. « Ne touche à rien
  d’autre » — le bouton « Créer un devis » reste sous le titre, au-dessus de
  « En cours », et ce n’est pas un oubli.
- **LA TYPOGRAPHIE A ÉTÉ PROPOSÉE ET REFUSÉE.** Quatre identités lui ont été
  montrées sur l’accueil (Playfair · Inter, Fraunces · Public Sans, Schibsted
  Grotesk, contre l’actuelle) : « j’aime pas, garde l’original ». Atlas ne
  charge donc AUCUNE police — Georgia et celle du téléphone —, et c’est une
  décision, pas une lacune. Ne pas la rouvrir sans qu’il le demande.

Compte-rendu qui lui est destiné : `docs/fiche-client-en-registres.md`.
Raisons et pièges : `ARCHITECTURE.md` §232.

---

## Le même jour : la fiche client remise dans un écran (1ᵉʳ sept. 2026)

**Le piège à connaître avant d'y retoucher :** le gabarit réserve DÉJÀ la barre
d'onglets (`main.atlas-contenu`, `padding-bottom: var(--atlas-barre)`). Toute
hauteur d'écran posée dans un écran s'y AJOUTE. Et `min-h-full` n'y sert à rien :
le parent n'a qu'un `min-height` en pourcentage, qui ne résout pas.

La bonne forme, sur cet écran : `minHeight: calc(100svh - var(--atlas-barre))`
et `my-auto` sur le contenu — jamais `justify-center`, qui couperait le haut sur
un petit téléphone.

Pour mesurer plutôt que deviner : `npx tsx scripts/capture-fiche-client-hauteur.mts`
(serveur lancé), qui rend le débordement sur trois tailles d'iPhone.

## Le même jour : deux défauts de la dictée signalés par lui (1ᵉʳ sept. 2026)

1. **L'invite « Appuyez et décrivez le chantier » restait** pendant que le devis
   se préparait — l'écran demandait de refaire ce qui était en cours. Corrigé :
   `AnneauNoteVocale` reçoit `preparationEnCours`.
2. **« La note n'atteint plus le devis. »** Sa capture montrait le compteur à
   96 s. **NON REPRODUIT ICI** — le parcours dictée → devis passe au vert sur ce
   poste (`test-devis-depuis-dictee-e2e`, 8/8), sur le commit qu'il servait.

   Ce qui a été livré n'est donc PAS un correctif mais un **bavardage** : la
   panne se dit au lieu de se compter. L'exception traversait l'action serveur,
   Next.js la remplaçait par un identifiant opaque, et l'écran comptait des
   secondes. Au prochain essai, il aura la raison à l'écran — et c'est elle qui
   dira quoi réparer.

   **Ne pas conclure sans elle.** Le service journalise déjà la cause côté
   serveur (`devis-depuis-dictee.ts`) : le journal de son espace la porte.

## Dernier lot : plusieurs TVA sur un devis (1ᵉʳ sept. 2026)

**Ce qui est fait, et poussé.** Main d'œuvre à 20 %, végétaux à 10 %, sur le
même devis — par CATÉGORIE, jamais par ligne (c'est lui qui l'a tranché).

**Ce qu'il faut savoir avant d'y toucher :**

1. **La catégorie est une VUE, pas une table.** Le taux vit sur
   `lignes_prix.taux_tva` ; l'écran groupe. Une catégorie sans ligne n'existe
   pas — d'où « Ajouter une TVA » qui crée la catégorie ET sa première ligne.
2. **`NULL` veut dire « suit le devis ».** Toutes les lignes d'avant sont
   nulles : aucun devis émis ne change d'un centime, et aucune reprise de
   données n'a eu lieu. Conséquence : changer le taux de la PREMIÈRE catégorie
   doit toucher les lignes nulles — `changerTauxCategorie` reçoit donc le taux
   du devis en paramètre.
3. **La remise se répartit au prorata**, et le centime résiduel va à la plus
   grosse base. La retirer du seul total ferait calculer chaque TVA sur le brut.
4. **`totauxAvecReduction` rend toujours `parTaux`**, même à un seul taux. Ne
   pas rebrancher un calcul « simple » à côté : ce serait la seconde
   implémentation que `CLAUDE.md` §3 interdit.
5. **L'appui long déplace une ligne** (`useAppuiLong`), et la ligne rejoint la
   FIN de son nouveau groupe — sans ce rang, déplacer la première ligne fait
   remonter toute sa catégorie. Le geste épargne les champs de saisie et ne
   s'arme pas quand il n'y a qu'une TVA.

**Trois défauts trouvés en REGARDANT, pas au test** — et c'est ce qui doit
rester en tête :

| ce qui était vert | ce que l'image montrait |
|---|---|
| le calcul sur zéro ligne | un devis **vide** n'avait plus de bouton « Ajouter une ligne » |
| les totaux justes | le « − » s'affichait sur la catégorie d'accueil (« 20 » ≠ « 20.00 ») |
| le PDF à deux taux | une catégorie coupée par un saut de page perdait son titre |

**Piège d'environnement, à ne pas re-diagnostiquer :** `monter-base-locale.sh`
**n'exporte pas `REDIS_URL`** alors qu'il démarre Redis. Sans elle, le limiteur
de connexion vit en mémoire et **toutes les suites navigateur tombent à partir
de la deuxième**, sur un « dépassement de délai » qui accuse le formulaire de
connexion. Lancer la batterie ainsi :

```bash
source scripts/monter-base-locale.sh && REDIS_URL=redis://localhost:6379 npm run verifier:avant-livraison
```

Et la batterie e2e **complète** ne tient pas dans ce conteneur : le serveur
s'arrête vers la troisième suite (le journal noyau dit « out of memory »). Les
suites se rejouent par groupes de cinq, ce que le runner suggère lui-même.

## Dernier lot : la date du chantier dans « Terminés » (31 août 2026)

Sa demande, capture à l'appui : *« changer le bouton FACTURER en À FACTURER, et
à côté du nom du client inscrire la date à laquelle le chantier a été réalisé »*.
Puis, devant la planche : *« supprime "Pas encore facturé" en doré »*. Il a
retenu la **proposition B** et dit *« code-moi ça »* — c'est codé.

| | |
|---|---|
| la planche | `appli/termines-date-du-chantier.html` (quatre places, A à D) |
| la règle | `libelleDateChantier`, `libelleEtatLigne` — `src/lib/termines-par-mois.ts` |
| l'écran | `src/app/termines/ListeTermines.tsx` |
| les contrôles | `scripts/test-termines-par-mois.ts` (7 cas neufs), `scripts/capture-termines.mts` |
| ce qui reste à lui | faut-il une VRAIE date de réalisation, saisie à la clôture ? |

**Les deux choses à savoir avant d'y toucher.** La date affichée est
`datePlanifiee` — celle du planning, la seule que l'application garde ; un
chantier clôturé sans y être passé n'en a aucune, et sa rangée n'a alors **plus
de deuxième ligne du tout**. Et l'**année du jour vient de `moisCourant`**, que
le serveur calcule : la relire d'un `new Date()` dans le composant casserait
l'hydratation au passage de minuit.

**Ne pas chercher la capsule par son texte** : elle porte
`data-atlas="capsule-a-facturer"` depuis que « Facturer » est devenu « À
facturer », et deux contrôles avaient rougi sur du code juste faute de ce repère
(`CLAUDE.md` §5 bis).

---

## Le même soir : la dictée est une LIGNE, et elle est codée (31 août 2026)

Sa plainte du matin — *« ça dénature l'appli »* —, quatre allures essayées, puis
sa réponse : **la ligne**, avec un **rond** autour de l'avion.

| | |
|---|---|
| ce qui a changé | `src/app/chantiers/[id]/AnneauNoteVocale.tsx`, `magnetophone.ts`, bloc `.atlas-ligne-dictee` de `globals.css`, la marge de `page.tsx` |
| le pourquoi | `ARCHITECTURE.md` §228 |
| les planches | `appli/dictee-embellie.html` (les quatre allures) et `appli/dictee-la-ligne.html` (ses corrections) |
| l'aplat sombre | **7 956 px² → 64** |

**Les trois choses à savoir avant d'y toucher :**

1. **La pause n'existe plus** — ni bouton, ni `basculerSuspension` dans le
   magnétophone. C'est sa demande, pas un oubli : on parle, puis on jette ou on
   envoie. Si elle revient, jamais en `arreter()` puis `demarrer()` (deux
   enregistrements, le second écrase le premier).
2. **Le fond du rond est `transparent`**, jamais un beige écrit : sept chartes,
   dont deux sombres, et deux écrans qui n'ont pas le même fond.
3. **Le même composant sert l'écran d'un chantier neuf.** Sa demande ne parlait
   que de la fiche chantier ; les deux ont changé, délibérément.

**La batterie est au vert** : 122/122 suites navigateur, les suites base, la
connexion derrière un proxy, les 60 planches. Les cinq suites qui tombaient le
31 au soir sont vertes le 1ᵉʳ sans qu'une ligne ait changé — défaut de fin de
mois, consigné dans `TODO.md`. Ne pas accuser un lot avant d'avoir regardé la
date.

---

## Le même soir : il n'y a plus qu'UNE fiche client (31 août 2026)

Sa demande, deux captures à l'appui : *« lorsque je fais retour j'arrive sur la
page 1re photo alors que je veux arriver sur la 2e. Je sais pas d'où sort la 1re
photo ? Si elle sert à rien il faut la supprimer. »* Les deux montraient le même
écran — l'une entière, l'autre privée de ses photos, de son anneau et de la
chaîne du devis par trois `!reprise`. Ces gardes sont tombées.

**Ce qu'il faut savoir avant d'y toucher :**

- **Les gardes venaient du 17 août (« RIEN DE PLUS, RIEN DE MOINS », §124)** et
  elles étaient justes pour le chemin de l'accueil, où l'on vient corriger une
  adresse. Elles sont devenues fausses dès qu'on arrive là **depuis un devis
  vide**, où tout est à faire. Ne pas les remettre au nom du 17 août.
- **Les pièces partent de ce que le chantier porte DÉJÀ** : `src/app/chantiers/[id]/coordonnees/page.tsx`
  lit `listerPhotos` et `getNoteVocale`. Une pellicule vide sur un chantier
  photographié lui ferait croire ses photos perdues — c'est la moitié du travail,
  et celle qui s'oublie.
- **« Enregistrer » est la SEULE différence qui reste**, et elle a une raison :
  faire partir ce qu'il TAPE sur un chantier qui existe. La création, elle,
  enregistre par le geste.
- **Dicter là-dessus n'écrase pas un devis corrigé à la main** : `DevisDepuisDictee`
  rend un `conflit` et pose la question. Vérifié avant d'ouvrir le chemin.

Raisons et pièges : `ARCHITECTURE.md` §226.

## Le même jour : quatre allures pour la dictée de la fiche chantier (31 août 2026)

**Rien n'est codé, et c'est volontaire** (`CLAUDE.md` §3 bis). Sa remarque,
capture à l'appui : *« propose-moi une maquette pour embellir cette partie de la
fiche chantier, je trouve que ça dénature l'appli »*.

| | |
|---|---|
| la planche | `appli/dictee-embellie.html` |
| en ligne | https://florianmarrins0978-svg.github.io/Atlas-app/dictee-embellie.html |
| son contrôle | `scripts/verifier-maquette-dictee-embellie.mjs` (dans `npm run verifier:maquette`) |
| ce qu'on attend | **un numéro** : 1 la barre, 2 l'anneau, 3 la ligne, 4 le galet — ou rien ne change |
| ce que ça touchera | `src/app/chantiers/[id]/AnneauNoteVocale.tsx` et le bloc `.atlas-dictee` de `src/app/globals.css` |

**Ce qui a servi de boussole, et qui se mesure.** Sa plainte n'est pas un goût :
pendant la dictée, l'écran porte **deux aplats vert pin — 7 956 px²** — là où le
reste de la fiche n'en porte aucun ; rien ne tient les trois boutons ensemble ;
et le chrono, l'onde et le disque sont sur trois axes différents. Le contrôle
**additionne la surface peinte** et refuse une proposition qui ne réduirait pas
l'aplat : sans lui, quatre variations pouvaient déplacer le défaut sans le
régler, et rester vertes.

**Le repos ne bouge pas dans les quatre** — le micro plein et ses ondes de
1,5 cm, son choix du 30 août. Il n'a rien reproché à cet état-là, et changer
deux choses à la fois l'empêcherait de choisir.

---
## Le même soir : la version rapide ne se jette plus pour en bâtir une autre (31 août 2026)

Sa plainte, capture à l'appui : *« l'appli est lente, corrige ça »* — **la
huitième du même genre** (14, 16, 17, 20, 25, 29 août, puis deux fois le 31).
Compte-rendu qui lui est destiné : `docs/appli-lente-version-davant.md`.

**Ce qu'il faut savoir avant d'y toucher :**

- **Rien n'était cassé, et c'est pour ça que ça durait.** Son banc jetait sa
  version rapide dès que le code changeait, et servait `next dev` le temps de
  bâtir — un mode où un écran neuf compile plus lentement que le relais de
  GitHub n'accepte d'attendre. **Il ne pouvait ouvrir aucun écran qu'il n'avait
  pas déjà ouvert.** Le coût était assumé comme « une gêne qui s'arrête »
  (`memoire-prechauffage.mjs`) — sauf qu'avec six sessions poussant sur `main`
  dans la même soirée, chaque redémarrage l'y remettait.
- **La version bâtie reste maintenant en service pendant la construction**, qui
  se fait dans `.next-batie-neuve`, et la bascule est un échange de noms
  (`scripts/relais-version-batie.mjs`). Trois dossiers, pas deux : `next build`
  efface sa destination, bâtir dans celui qu'on sert retirerait le sol au
  serveur.
- **Le prix se dit à l'écran, et ce n'est pas facultatif** : pendant la
  construction il voit le code d'AVANT. Le bandeau l'annonce, la fiche aussi.
  Retirer l'un des deux rouvrirait le malentendu du 12 août — « commit
  récupéré » contre « commit servi » —, qui a coûté deux heures.
- **`leBandeauDoitParler()` et non `laVersionRapideSeConstruit()`** dans
  `layout.tsx`. Le second répond « non » sous `NODE_ENV=production`, c'est-à-dire
  au moment exact où l'on sert la version d'avant : le composant n'aurait jamais
  été monté, et tout ce qu'il annonce serait resté lettre morte. **La porte a
  failli rester fermée** — c'est la faute du 28 août à l'identique.
- **Le témoin de chantier porte un pid** (`/tmp/atlas-construction-en-cours.json`).
  Son banc se fait abattre par le noyau quand la mémoire manque, et laisse son
  témoin ; sans vérification de vie, le bandeau annoncerait une construction
  éternelle.
- **Éprouvé en le JOUANT, deux fois** — version bâtie réelle, témoin forcé sur
  un commit périmé, `npm run banc` pour de bon : `/login` en **0,28 s pendant la
  construction**, puis échange des dossiers et témoin à jour. Une relecture
  n'aurait rien prouvé.
- **Ce qui reste ouvert :** ne pas rebâtir quand le commit ne touche ni `src/`
  ni la configuration (un quart des commits de `main`). Écarté ce soir — voir
  `TODO.md` pour la raison.
- **La batterie : 299/299 en base, 122/122 au navigateur, connexion verte.** Les
  suites navigateur n'ont PAS tenu d'une traite — serveur abattu par le noyau à
  13,5 Go, comme les 27, 29 et 30 août — et ont été jouées par
  `scripts/jouer-suites-par-groupes.mjs`, puis les six d'un groupe manquant
  rejouées une par une. Rien de ce lot n'y est pour quelque chose : c'est le
  défaut de machine noté plus bas, dont la cause reste NON ÉTABLIE.
- **Trois rouges de contrôles en chemin**, tous du même genre : ils visaient la
  forme d'hier (`detached: true` compté, `let serveur = raison ?` cherché mot
  pour mot). Un seul accusait à raison — `etat-banc.ts` refaisait la décision
  « est-ce un banc » au lieu d'appeler `estBancDEssai()`.

## Le même jour : une planche pour le geste des boutons (31 août 2026)

**Rien n'est codé, et c'est volontaire** (`CLAUDE.md` §3 bis). Sa demande :
*« une mini vibration, que l'utilisateur soit sûr d'avoir appuyé »*, et le
bouton qui **s'enfonce en s'éclaircissant** — capture d'une touche noire qui
pâlit sous le doigt.

| | |
|---|---|
| la planche | `appli/le-bouton-qui-repond.html` |
| en ligne | https://florianmarrins0978-svg.github.io/Atlas-app/le-bouton-qui-repond.html |
| son contrôle | `scripts/verifier-maquette-bouton-qui-repond.mjs` (dans `npm run verifier:maquette`) |
| le pourquoi | `ARCHITECTURE.md` §222 |
| ce qu'on attend | la force (Discret, le sien, Marqué), **le numéro du vert** parmi dix, et l'interrupteur « Vibration au toucher » ou non |
| tranché | **la vibration par le web est morte** : il a touché un interrupteur natif d'iOS, rien n'a vibré. Ne pas écrire un quatrième correctif web — ce sera `@capacitor/haptics` dans l'application |

**Les deux choses à savoir avant d'y toucher.** L'application porte DÉJÀ
`active:scale-[0.985]` sur `PrimaryButton.tsx` — moins d'un pixel, aucune
couleur : le geste est dans le code et pas sous le doigt. Et **Safari sur iPhone
ne donne pas la vibration aux pages web** : la planche passe par l'interrupteur
natif d'iOS, l'application emballée passerait par `@capacitor/haptics`. Dire
« c'est impossible » serait faux ; dire « c'est fait » aussi.

---

## Le même jour : un devis sans client renvoie à la fiche client (31 août 2026)

Sa demande, deux captures à l'appui : *« j'ai oublié de renseigner la fiche
client du chantier. Lorsque je fais retour, je dois arriver sur la page de la
fiche client ! Pas sur la page que je te mets en deuxième photo. »* La flèche du
devis mène désormais au formulaire « Fiche client » **quand aucun client n'est
rattaché**, et enregistrer y ramène au devis.

**Ce qu'il faut savoir avant d'y toucher :**

- **DEUX écrans s'appellent « fiche client ».** `/clients/[id]` est le dossier
  du client (règle : `src/lib/retour-fiche-client.ts`) ; `/chantiers/[id]/coordonnees`
  est le formulaire qu'on remplit, titré « Fiche client » à l'écran (règle :
  `src/lib/retour-du-devis.ts`). C'est le second qu'il désigne — il dit
  *renseigner*. Les mêler ferait sortir d'un chantier celui qui y était.
- **Le premier jet de ce lot a ÉCRASÉ `scripts/test-retour-fiche-client-e2e.ts`**,
  qui existait déjà pour l'autre écran. Récupérée avant commit. Regarder ce
  qu'on écrase avant d'écrire : un nom « évident » l'est souvent déjà pour
  quelqu'un d'autre.
- **La provenance (`?de=`) se valide par ÉGALITÉ, pas par motif** : elle est
  comparée au seul chemin qu'elle a le droit de valoir — le devis de CE
  chantier. Un `?de=` étranger ferait de la flèche une sortie hors d'Atlas.
- **Sans provenance, rien ne bouge** : la fiche ouverte depuis l'accueil
  (« Adresse non renseignée », 17 août) garde sa flèche vers la liste et son
  enregistrement vers la fiche du chantier.

Raisons et pièges : `ARCHITECTURE.md` §221.


## Le 30 août : le diamètre dicté entre en colonne

**Ce qu'il faut savoir avant d'y toucher :**

- **Le défaut n'était pas une perte, c'était une absence.** `caracteristiques`
  n'avait qu'un seul écrivain — les réponses du patron à l'arrêt
  d'avant-chiffrage. La dictée ne pouvait donc jamais y poser un diamètre, et
  la question revenait toujours. Une session qui chercherait « où la valeur se
  perd » chercherait indéfiniment.
- **`structureDeLaPrestation` est le dernier endroit où la mesure existe.** La
  `description` que le modèle rend n'est PAS persistée : `ajouterPrestation`
  n'écrit que le libellé et les colonnes. La lire plus loin — dans
  `questions-chiffrage.ts`, par exemple — serait la chercher là où elle n'est
  plus.
- **`estUnGeste(texte)` répond oui dès qu'un geste apparaît QUELQUE PART.** Ce
  n'est pas « ce texte est un geste ». S'en servir pour reconnaître un libellé
  nu produit « Démontage d'un érable de arbre de 40 cm » — c'est arrivé, et
  seul le contrôle de bout en bout l'a vu.
- **Le contrôle qui compte est `scripts/test-son-cas-reel.ts`** : il part de ce
  que le modèle rend et va jusqu'à ce que le patron lit. Les suites unitaires
  étaient toutes vertes pendant que la chaîne était cassée.
- **Ce qui n'est PAS prouvé ici :** ce que le modèle répond vraiment. Pas de
  clé dans cet environnement (`CLAUDE.md` §1 ter) — `npm run verifier:chaine-dictee`
  sur son espace.


## Le même jour : le devis du client, verrouillé et tenant dans un écran (31 août 2026)

Ses trois captures du téléphone d'une cliente. Compte-rendu qui lui est
destiné : `docs/devis-client-verrouille.md`.

**Ce qu'il faut savoir avant d'y toucher :**

- **Tout ce qui sort de `composerDocument` part chiffré** — devis, facture,
  feuille de chantier. Un seul endroit, parce qu'un document oublié ne se
  verrait pas : c'est chez le client qu'on l'apprendrait.
- **Le chiffrement doit rester REPRODUCTIBLE.** `test-allure-pdf.ts` compare
  deux compositions du même devis octet pour octet, et cette égalité garde une
  promesse qui compte. Le mot de passe propriétaire dérive donc d'une graine
  tirée **une fois par processus** et de l'empreinte du fichier. Tirer au sort
  par document ferait rougir ce contrôle — et c'est le contrôle qu'on
  retirerait, pas le défaut.
- **`useObjectStreams: false` n'est pas un réglage, c'est une nécessité** : un
  flux d'objets chiffrerait deux fois les textes qu'il porte, et le fichier ne
  s'ouvrirait nulle part. Idem pour `updateMetadata: false`, sans quoi pdf-lib
  réécrit la date de modification au chargement.
- **Le contrôle qui compte est `test-devis-lisible.ts`**, pas celui qui relit la
  protection : le danger réel est un devis que plus personne n'ouvre. Il emploie
  un lecteur écrit d'après la norme (`scripts/_lecteur-pdf-protege.ts`), qui
  n'importe rien du produit, avec pour plancher le même devis dont un chiffre de
  la clé est faux.
- **NE PAS le réécrire avec un navigateur.** La première version demandait à
  Chromium de peindre le PDF : la CI installe le *headless shell*, sans lecteur
  PDF, qui le télécharge au lieu de l'afficher — « Download is starting », et un
  rouge qui accuse le devis. Les vrais moteurs (qpdf, Chromium complet) ont
  validé le document à la main le 31 août ; cela ne se rejoue pas en CI.
- **Tout contrôle qui LIT un PDF doit désormais le déchiffrer** —
  `texteDuPdf` de `scripts/_lecteur-pdf-protege.ts`. C'est ce qui a rattrapé
  `test-note-hors-documents-e2e.ts`, dont la garde a refusé de conclure plutôt
  que de rendre un vert imprenable.
- **La page du client tient dans 664 px, et rien ne doit la rallonger sans que
  la mesure le dise** (`test-devis-client-e2e.ts`, « TOUT TIENT DANS UN ÉCRAN »).
  Elle est mesurée sur le cas le plus haut : client nommé, adresse, deux dates et
  la contre-proposition ouverte.
- **Le bouton de correction n'est plus éteint**, et sa phrase grise est partie :
  il refuse en répondant. La règle, elle, n'a pas bougé — le dépôt refuse
  toujours une correction sans message (`message_manquant`).
- **Le lien de l'en-tête TÉLÉCHARGE, il n'ouvre plus.** « Voir le devis complet »
  est devenu « Télécharger mon devis (PDF) », en gras et souligné, avec
  `?telecharger`. Le remettre en simple lecture rendrait son libellé faux.
- **Ce qui reste ouvert :** rien n'est proposé après un refus ni après une
  demande de correction. À rouvrir avec lui s'il veut le contraire.

Raisons et pièges : `ARCHITECTURE.md` §223.

## Lot précédent : le prix qui ne débloquait rien, et le lendemain qu'on lui refusait (31 août 2026)


Ses deux captures du matin, sur l'écran d'envoi du devis. Compte-rendu qui lui
est destiné : `docs/devis-prix-et-date-proche.md`.

**Ce qu'il faut savoir avant d'y toucher :**

- **Le drapeau « à chiffrer » s'éteint sur le montant CALCULÉ, jamais sur
  l'entrée.** Deux écrans écrivent dans `modifierLignePrix` et ils n'envoient
  pas la même chose : l'écran Prix poste `{ montant }`, l'écran du devis poste
  `{ libelle, quantite, prixUnitaire }`. Lire `data.montant` laissait le second
  chemin bloquer l'envoi pour toujours — sans aucune sortie, et sans que rien à
  l'écran ne le trahisse.
- **UN MONTANT POSÉ RÉPOND À LA QUESTION — le drapeau ne décide pas seul.**
  Sa troisième capture : un PDF portant « à chiffrer » sur des lignes qui
  pesaient 1 720 €, sous un Total HT qui les comptait. Une seule fonction lit
  désormais cette question (`ligneAttendSonPrix`) pour l'écran, le PDF et
  l'envoi — elle n'était juste que sur l'écran. **Ce qui est imprimé fait le
  total imprimé.**
- **Et c'est sûr parce que les deux chemins qui lèvent le drapeau écrivent
  `montant: "0"` avec lui.** Un montant non nul sur une ligne marquée vient
  forcément de sa main, jamais d'un prix deviné. Si un jour un chemin écrit un
  montant deviné sous le drapeau, cet invariant tombe — c'est la seule chose à
  surveiller.
- **L'extinction est à SENS UNIQUE, et c'est délibéré.** Un montant qui retombe
  à zéro ne relève pas le drapeau : « à chiffrer » dit que le prix n'a pas été
  trouvé, pas que la ligne vaut zéro.
- **Le délai de deux jours n'est plus une interdiction.** Il gouverne ce que
  l'application SUGGÈRE (`fenetreProposition`) ; ce que le patron CHOISIT
  (`fenetrePatron`) commence aujourd'hui. Réunir les deux fenêtres casserait
  l'une des deux règles, dans un sens ou dans l'autre.
- **Le piège qui aurait suivi, et qui était muet :** une date proposée avant
  après-demain tombait sous la fenêtre du CLIENT, qui se serait fait répondre
  « date indisponible » sur la date qu'il venait de recevoir. `bandesVisibles`
  descend son plancher jusqu'à la date proposée, jamais plus bas.

Raisons et pièges : `ARCHITECTURE.md` §216.

## Le même jour : la connexion tient dans un écran (31 août 2026)

**Sa demande :** *« Pour la page connexion je veux qu'elle tienne sur une seule
page et supprime toutes les petites phrases en gris sous les boutons, garde que
les titres. »* Compte-rendu qui lui est destiné : `docs/connexion-une-page.md` ;
le raisonnement complet, `ARCHITECTURE.md` §217.

**Ce qu'il faut savoir avant d'y toucher :**

- **`pb-24` ne doit pas revenir sur cet écran** — ni sur un autre. `main
  .atlas-contenu` (`src/app/layout.tsx`) réserve déjà la hauteur de la barre du
  bas ; la réserver une seconde fois coûtait 96 px de vide qui poussaient la
  dernière rubrique sous le pli. C'est le même défaut que celui corrigé sur
  l'export de chantier, et il se relit sans méfiance.
- **L'œil des champs garde ses 44 px de cible.** Ce sont ses marges négatives
  (`-my-[10px]`) qui l'empêchent d'imposer cette hauteur à sa rangée. Les
  retirer rendrait 60 px à l'écran et le ferait défiler de nouveau ; réduire la
  cible à la place se paierait avec des gants, sur un chantier.
- **Aucune phrase grise ne se remet sous un bouton de cet écran.** Il les a
  toutes fait retirer, et `test-face-id-e2e.ts` vérifie désormais que la glose
  de Face ID ne revient pas — le contrôle qui l'exigeait a été retourné, pas
  supprimé (`CLAUDE.md` §5 bis).
- **La longueur minimale se dit quand elle mord, jamais d'avance**
  (`etatNouveau`, `src/lib/mot-de-passe.ts`). La retirer sans ce remplacement
  laisserait un bouton éteint sans raison lisible.
- **Ce qui reste ouvert :** la promesse de Face ID (*« votre visage ne quitte
  jamais votre téléphone »*) n'est plus à l'écran. Elle ne vit plus que dans le
  mode d'emploi. À rouvrir avec lui s'il la veut ailleurs — pas à remettre sous
  le bouton.

## Le même jour : l'or est le même sur les huit apparences (31 août 2026)

**Sa consigne :** *« pour l'apparence, j'aimerais que tout ce qui est en doré
sur la version originale apparaisse en doré sur les autres apparences »* — la
généralisation de celle du 27 août, qui ne portait que sur Brume.

`src/lib/chartes.ts` posait le second accent de chaque planche dans `or` : huit
chartes, huit ors différents, dont trois qui n'étaient plus dorés du tout.
`OR_ORIGINE` / `OR_CLAIR_ORIGINE` les remplacent partout ; `depuisPlanche` ne
reçoit plus de `bronze` ni de `pleinSigne`.

**Ce qu'il faut savoir avant d'y toucher :** la lisibilité de l'or a été mesurée
charte par charte AVANT de le figer — il tient 6,14 sur Nuit contre 2,77 sur
Origine, donc rien à remonter sur les sombres. Le remonter romprait la consigne
sans rien gagner. Le contrôle qui tient la règle est dans
`scripts/test-chartes.ts` (« l'or est le même sur les huit chartes »), vu rouge
contre la version d'avant. `ARCHITECTURE.md` §218.

---

## Encore avant : la note vocale à la messagerie, et la fiche qui tient dans un écran (30 août 2026)

Ses trois choix codés (`appli/note-vocale-choix.html`) : au repos un **disque
plein** avec deux ondes de **1,5 cm** ; dès qu'on parle, la **poubelle à gauche**
et l'**avion à droite**, le micro devenant un carré d'arrêt sans que le disque
bouge ; l'avion envoie et **mène au devis** sans rien d'autre à toucher. « Je
rédige à la main » est **secondaire, large de 66 %, et disparaît** pendant la
dictée. Compte-rendu qui lui est destiné : `docs/note-vocale-messagerie.md`.

**Ce qu'il faut savoir avant d'y toucher :**

- **Suspendre passe par `MediaRecorder.pause()`, jamais par un arrêt suivi d'un
  redémarrage** — celui-ci produit deux fichiers, et le second écrase le
  premier : la moitié de ce qu'il a dit, perdue sans qu'il le sache.
- **Jeter relâche le micro ET oublie les morceaux.** Masquer sans vider laisse
  une note rejetée partable par mégarde. Jeter ne supprime pas le chantier :
  une photo a pu le créer avant.
- **Les ondes de repos s'effacent dès qu'on appuie**, et c'est de la géométrie :
  1,5 cm plus 9 px font 66 px de part et d'autre du disque, quand la poubelle et
  l'avion ne peuvent se poser qu'à une vingtaine.
- **La fiche client a été resserrée avec les mesures de SA planche**, pas avec
  des valeurs inventées : case 44 px, retrait 11/14, rayon 12, carré photo 58,
  pastille 7/28, interligne 7. Elle débordait de 492 px ; elle tient.
- **Mesurer une feuille n'est pas mesurer une page** —
  `scripts/capture-dictee-fiche-client.mts`, et `ARCHITECTURE.md` §211 pour les
  trois erreurs de mesure payées ce jour-là.

Raisons et pièges : `ARCHITECTURE.md` §211.

## Encore avant : « J'ai vu » sur les quatre rappels (30 août 2026)

Sa demande du jour : chaque notification doit pouvoir se ranger d'un appui. Les
trois rappels qui n'avaient aucun geste en ont un, et la facture impayée prend
le même mot (son « Plus tard » est parti — la mécanique, elle, n'a pas bougé).

**Ce qu'il faut savoir avant d'y toucher :** « J'ai vu » fait **taire** un
rappel le temps de son délai réglé, il ne l'efface pas — l'acquittement est en
base (`rappels_vus`, migration 0071) et le rappel revient si la situation dure.
En faire un effacement définitif rouvrirait exactement ce que ces rappels
existent pour éviter. Raisons et pièges : `ARCHITECTURE.md` §210.

---

## PIÈGE : « ELLE EST SUPER LENTE » = LA VERSION RAPIDE N'EST PAS BÂTIE (31 août 2026)

Le bandeau « Version rapide en construction » en haut de son écran, et chaque
page qui met jusqu'à une minute à s'ouvrir : la construction a échoué, le banc
sert le mode développement. **La fiche (#47) dit toujours pourquoi, à la ligne
`dit:` du relevé d'échec.** Ne pas chercher ailleurs avant de l'avoir lue.

**Le cas du 31 août, et il peut revenir :** `node_modules/next` manquait, et
`npx` téléchargeait alors un Next du registre pour le lancer — une version qui
n'est pas celle du projet, et qui échoue sur « Could not find the Next.js
package ». Le banc appelle désormais le binaire du projet et se réinstalle tout
seul (`ARCHITECTURE.md` §219).

**Ce qui reste vrai quoi qu'il arrive :** un `▲ Next.js <version>` qui ne
correspond pas à `package.json` veut dire que ce n'est PAS le Next du projet qui
tourne. C'est la première chose à comparer.

---

## PIÈGE : UN TÉLÉCHARGEMENT AU LIEU DE LA PAGE = PERSONNE NE SERT (31 août 2026)

**Sa capture de 1 h 07 :** Safari sur `about:blank`, une feuille qui propose
d'**enregistrer un fichier** portant le nom de son espace. Pas de page, pas
d'erreur — et rien qui ressemble à une panne d'application.

**C'est la signature d'un refus NU du relais de GitHub** : une réponse sans
type ne s'affiche pas, elle se télécharge. Le relais répond ainsi quand il ne
trouve personne derrière le port 3000 — donc quand aucun serveur ne tourne, ou
quand l'espace est arrêté.

**Ce qu'il ne faut PAS faire devant cette image :** l'envoyer dans l'onglet
PORTS. Le port n'y est pour rien tant que rien n'écoute derrière.

**L'ordre qui tranche, et il tient en deux lectures :**

| | |
|---|---|
| la fiche (#47) n'a **plus bougé depuis 20 min** | l'espace est **ARRÊTÉ** — il faut le rallumer, rien d'autre ne peut le faire |
| elle est fraîche, `Serveur : NE RÉPOND PAS` | le veilleur relance ; la fiche dit désormais que le port n'est pas en cause |
| elle est fraîche, `Serveur : répond` | **là seulement**, le port est le suspect — et c'était SON cas du 31 août |

La fiche ne se contredit plus sur ce point (`ARCHITECTURE.md` §215) : jusqu'au
31 août, elle accusait le port juste sous la ligne qui disait qu'aucun serveur
n'écoutait.

**Et le troisième cas est celui qui l'a réellement privé d'application cette
nuit-là.** Son espace tournait, Atlas répondait, la version rapide était bâtie
sur le dernier commit — mais le relais avait perdu le port, et `veiller.sh`
retenait `PORT_OUVERT=oui` pour toute la session : plus rien ne redemandait. Il
remesure maintenant depuis l'adresse publique toutes les cinq minutes. Si le
port reste perdu malgré tout, le geste est dans la fiche : onglet PORTS,
**retirer puis remettre 3000** — la bascule de visibilité ne peut rien sur un
port que le relais ne connaît plus.

**Et ce qui ne se répare pas :** un Codespace se met en veille seul après un
temps d'inactivité. L'application ne peut pas rester debout pendant qu'il dort ;
au réveil, il faut rallumer l'espace.

---

## PIÈGE : `npm test` VIDE LA BASE — RESEMER APRÈS, JAMAIS AVANT, UNE VÉRIFICATION AU NAVIGATEUR (30 août 2026)

Vu en essayant l'écran Identité après une batterie complète : le compte de
démonstration avait disparu, alors que `npm run db:seed` l'avait créé une
heure plus tôt. `nettoyerBase()` (`TRUNCATE … CASCADE`) tourne à l'intérieur
de plusieurs suites — c'est déjà écrit dans `CLAUDE.md` §5 à propos des
suites jouées EN PARALLÈLE, et ça vaut tout autant en séquence : la batterie
complète efface le jeu de démonstration au passage. **L'ordre qui marche :**
`npm test` (ou la batterie complète), PUIS `npm run db:seed`, PUIS la
vérification au navigateur — jamais l'inverse.

**Second piège, dans la foulée : un verrou de connexion survit au reseed.**
Plusieurs tentatives de connexion (ratées avant le reseed, le mot de passe
n'existant plus) posent une clé `ratelimit:connexion:*` dans **Redis**, pas
dans la base — la reseeder ne le lève pas. Devant « Trop de tentatives
depuis cet appareil », `redis-cli -u "$REDIS_URL" flushall` avant de
réessayer.

---

## PIÈGE : CE QUI EST INVISIBLE SUR TÉLÉPHONE PEUT ÊTRE PERMANENT SUR PC (30 août 2026)

Il travaille aussi **depuis un PC**, et une partie de ce qu'il y voit ne se
reproduit ni ici ni sur son iPhone. Les barres de défilement en sont l'exemple
type : sur téléphone elles sont en **surimpression** — elles s'effacent seules,
n'apparaissent sur aucune capture et ne prennent aucune largeur ; sur ordinateur
elles s'**installent** et ne repartent pas.

D'où la règle : **devant une plainte qui mentionne « sur PC », ne pas chercher à
la reproduire sur l'écran du patron** (`ECRAN_DU_PATRON`, un iPhone 13). Les
suites navigateur qui n'imposent pas de `viewport` ouvrent déjà 1280 × 720,
c'est-à-dire un PC — c'est là qu'il faut mesurer.

Corrigé ce jour-là : `globals.css` masque désormais TOUTE barre
(`* { scrollbar-width: none }`), la page comprise. Voir `ARCHITECTURE.md` §206 —
et surtout la leçon générale : `test-aucune-barre-de-defilement-e2e.ts` écartait
`<html>` et `<body>` avec un commentaire qui justifiait l'exclusion. **Une
exclusion écrite noir sur blanc se relit sans méfiance ; c'est précisément là
qu'un défaut se cache.**

## LE LIBELLÉ DU DEVIS A DEUX LECTEURS — ne jamais les confondre

**Posé le 30 août 2026**, après qu'un vrai devis a montré « Haie de laurier
(800 ml) (800 ml) ». Ce qu'il faut savoir avant de toucher à un libellé :

| | Qui le lit | Ce qu'on a le droit d'en faire |
|---|---|---|
| `prestations.libelle` | les **moteurs de prix** — quatre relisent encore le texte | **rien** : le nettoyer fait perdre à une haie son prix au mètre linéaire |
| `LigneVendable.libelle` | le **client**, sur son devis | nettoyé par `libelleClient()` |
| `LigneVendable.membres` | `mesuresResolues`, en repli des colonnes | **rien** : c'est le texte brut |

**Le piège, et il est tentant :** corriger l'affichage en nettoyant le libellé
stocké. `mesures-prestation.ts` prévient contre lui en tête de fichier ; la
tentation revient à chaque fois qu'on regarde un devis.

**Et si une mesure disparaît d'un devis sans qu'on l'ait demandé**, la cause est
dans `libelle-client.ts` : il ne retire un fragment que si TOUT ce qu'il dit est
déjà en colonne. Un fragment retiré à tort veut dire qu'une information a été
prise pour une mesure — le cas à protéger est « Érable — démontage en
rétention », dont la méthode n'est nulle part ailleurs.

---

## SA CONSTRUCTION MOURAIT SUR DES DÉPENDANCES DÉSACCORDÉES — 29 août 2026

**Devant « l'appli est lente » ou « ça ne marche toujours pas », lire sa fiche
et regarder la ligne `dit:` du relevé d'échec.** Deux lignes seulement, dont
l'en-tête de Next, = dépendances abîmées, PAS un manque de mémoire.

Ce soir-là son relevé disait : `code: 1`, **5,7 Go libres**, et
« ▲ Next.js 16.3.3 » alors que le projet épingle **16.3.2**. Les binaires natifs
de Next sont versionnés à l'identique : désaccordés, le compilateur meurt après
l'en-tête, sans un mot. Son banc ne pouvait pas s'en sortir — sa réinstallation
automatique exigeait `Cannot find module`, et il n'y avait aucun message.

Le banc compare maintenant les versions avant de bâtir et réinstalle
(`scripts/coherence-dependances.mjs`). **Reste inexpliqué : comment ses
`node_modules` ont dérivé.** Voir `TODO.md`.

**L'ordre dans lequel chercher, quand son banc est lent** — les trois causes
vues en une seule soirée, dans l'ordre où elles se distinguent :

| Ce que dit sa fiche | Cause | Geste |
|---|---|---|
| `dit:` = 2 lignes, en-tête Next seul | dépendances désaccordées | réparé tout seul au prochain démarrage |
| `signal: SIGKILL`, mémoire basse | abattue faute de mémoire | rallumer l'espace |
| fiche non réécrite depuis 20 min | espace **arrêté** | rallumer l'espace |

---

## SON BANC ÉTAIT LENT PARCE QU'IL PRÉCHAUFFAIT — réparé le 29 août 2026

**Si le patron redit « l'appli est lente » ou « les fichiers ne chargent pas »,
ceci est la panne à écarter en premier**, et elle a un chiffre.

Le banc bâtit la version rapide pendant qu'il sert en mode développement, et il
préchauffe 32 écrans à côté pour qu'ils s'ouvrent du premier coup. Sur son
espace, les deux ne tiennent pas ensemble :

| | |
|---|---|
| préchauffer les 32 écrans | **+887 Mo** au serveur (658 → 1 545 Mo) |
| `next build` | **2 500 Mo** |
| ce dont son espace dispose | **2 900 Mo** |

Il manquait 500 Mo : le noyau tuait la construction, le veilleur en relançait
une, et le banc restait lent indéfiniment. Le préchauffage s'abstient désormais
sous le seuil (`scripts/memoire-prechauffage.mjs`).

**Ce qu'il ne faut PAS refaire** — quatre réglages mesurés, quatre inutiles :
moins de workers (2 471 Mo contre 2 452), sans typecheck (2 734, *pire*),
plafond de tas Node (2 500). **Turbopack est écrit en Rust** : sa mémoire est
hors du tas de V8, aucune option de Node n'y touche. Détail complet et pièges
dans `ARCHITECTURE.md` §203.

**Et le piège de mesure, parce qu'il coûterait la même soirée :** le serveur de
Next s'appelle `next-server`, pas `node`. Un compteur qui somme les processus
nommés `node` rate le principal consommateur et rend un chiffre qui BAISSE
quand on ajoute du travail.

**Ce qui n'est pas réparé :** sa fiche dit « la dernière construction a échoué »
mais jamais **pourquoi**. Le témoin porte pourtant le code de sortie et le relevé
mémoire de l'instant ; `diagnostiquer-espace.mjs` n'en lit que la date. Voir
`TODO.md`.

*(Une première version de ce bloc affirmait qu'un processus tué ne rend aucun
code et qu'aucun témoin n'est écrit : c'est faux — un `SIGKILL` rend 137, et le
témoin est bien écrit. Corrigé le 29 août, sa capture de 22 h 37 à l'appui.)*

---

## LA COURBE MÉMOIRE DE LA BATTERIE, MESURÉE (30 août 2026)

Le point ci-dessous datait du 27 août et disait « le serveur meurt, on ne sait
pas pourquoi ». Il est maintenant mesuré, en échantillonnant `next-server`
toutes les vingt secondes :

| Moment | `anon-rss` |
|---|---|
| serveur démarré | **0,6 Go** |
| les 33 écrans préchauffés | **8,9 Go** |
| une suite plus tard | **12,7 Go**, puis abattu par le conteneur |

**Ce n'est aucune suite en particulier** : c'est l'application entière compilée
par Turbopack qui ne tient pas dans le plafond. Le préchauffage n'en crée pas
la mémoire — il l'avance —, mais devant un plafond, avancer c'est mourir plus
tôt.

**Ce qui a changé, et comment jouer la batterie aujourd'hui :**

- la feuille de chantier en PDF est préchauffée (`API_DE_CHANTIER` dans
  `scripts/prechauffer.mjs`) : 45–50 s de compilation devenus 476 ms ;
- **en tranche (`--seulement`), le préchauffage se réduit à trois routes** —
  une tranche démarre à 1 Go au lieu de 9 ;
- `--seulement` accepte **plusieurs motifs séparés par des virgules**, donc des
  groupes de la taille qu'on veut :
  `npm run test:e2e -- --seulement test-x-e2e.ts,test-y-e2e.ts` ;
- **la batterie d'une traite ne tient toujours pas dans ce conteneur.** Les
  suites navigateur se jouent par groupes de six, un serveur neuf par groupe :

  ```bash
  node scripts/jouer-suites-par-groupes.mjs /tmp/atlas-groupes.log 6
  ```

  **Ce script est commité, et c'est délibéré** : trois sessions l'avaient
  réécrit puis jeté (27, 29, 30 août), chacune en redécouvrant les deux mêmes
  pièges — **seul le premier groupe amorce la base** (`--sans-seed` pour les
  suivants : les suites ne sont pas indépendantes, `test-aucun-texte-coupe`
  cherche un devis qu'une suite d'avant a créé), et **un seul pilote à la
  fois** (deux se partageant le port 3000 ont rendu quatorze faux rouges).

**Piste ÉCARTÉE, à ne pas repayer :** `next dev --webpack` tient à 5,7 Go, mais
ne sert pas la même application — la feuille « Absences » ne s'ouvrait plus, et
deux vérifications rougissaient sur du code juste.

## PIÈGE : MESURER UN ÉCRAN SANS LE BANDEAU DU BANC (31 août 2026)

**Son banc porte un bandeau que le produit n'a pas** — « Version rapide en
construction ». Il mange **49 px** à 390 de large, **66** à 375 (sa phrase passe
à deux lignes), et il **disparaît** quand la construction s'achève.

**Conséquence, et elle a déjà coûté un aller-retour :** un contrôle de hauteur
joué sans lui mesure un écran que le patron n'a jamais sous les yeux. Le 31 août,
`test-face-id-e2e` annonçait « 658 px pour 664 — ça tient » pendant que sa
capture montrait « Me déconnecter partout » sous la barre du bas.

**Le geste, pour tout contrôle qui mesure une hauteur :** rejouer le bandeau —
un bloc de 49 px en tête du corps, et `--atlas-bandeau: 49px` sur la racine.
C'est ce que fait `test-connexion-figee-e2e.ts`, et c'est ce qui l'a rendu
capable d'échouer.

**Et sur le produit lui-même, `--atlas-bandeau` vaut zéro** : le bandeau
n'existe pas hors banc. Une mesure faite avec vaut donc pour son banc, pas pour
ce qu'il livrera.

## PIÈGE : `npm run build` PUIS LA BATTERIE = TURBOPACK SE FIGE (31 août 2026)

**Le symptôme, et il n'accuse personne :** une suite navigateur reste plantée
sur `page.goto` pendant 45 s, le journal du serveur s'arrête sur
`○ Compiling /paysage ...` et n'écrit plus jamais rien. Le serveur, lui,
**répond** — `curl /login` rend 200 en 94 ms. Ce n'est donc ni la mémoire, ni un
serveur mort : c'est UNE ROUTE qui ne finit jamais de compiler.

**La cause :** `npm run build` et `next dev` partagent le dossier `.next`. Une
construction jouée avant la batterie y laisse un cache que le mode
développement reprend et sur lequel il se fige.

**Ce qui a été vérifié plutôt que supposé**, parce que le doute portait sur un
lot en cours :

| | |
|---|---|
| la suite sur la branche | rouge, deux fois |
| la même suite sur `origin/main` **tel quel** | rouge aussi — donc pas le lot |
| `npm run build` | **vert**, `/paysage` compile sans une erreur |
| après `rm -rf .next`, sur `main` | **verte** |

**Le geste :** `rm -rf .next` avant de lancer les suites navigateur, dès qu'une
construction a été jouée depuis. Une heure perdue à chercher un défaut dans du
code juste — et deux fois failli accuser un lot qui n'y était pour rien.

## LA BATTERIE NE TIENT PLUS EN UN SEUL SERVEUR — à lire avant de la lancer (27 août 2026)

**Si `npm run verifier:avant-livraison` rend un rouge sur une suite navigateur,
regarder D'ABORD si le serveur n'est pas mort de faim.** Le signe qui ne trompe
pas, dans le journal de la batterie :

    ❌ Le serveur ne répond plus avant test-<quelquechose>.ts — il s'est arrêté (code 0).

Ce n'est pas la suite nommée qui est en cause : **elle n'a jamais été lancée.**
Mesuré le 27 août — le serveur reste plat à 2 Go pendant treize suites, puis
`test-coupure-sessions-e2e` le fait bondir à 5,9 Go, et il monte jusqu'à 13,5 Go
**sans plus recevoir une seule requête**. Les fils `tokio-rt` — Turbopack —
brûlent le processeur, le fil JavaScript est au repos. Le conteneur a 16 Go.

Pour vérifier en dix secondes :

    dmesg -T | grep -i "Killed process"
    free -m

**Comment mesurer quand même** : jouer les suites par tranches, un serveur neuf
par tranche, avec le filtre qui existe déjà —

    npm run test:e2e -- --seulement test-<lettre>

…en reprenant l'environnement de l'étape « Suites navigateur » de
`scripts/verifier-avant-livraison.ts` (sans `REDIS_URL`, le dépôt refuse de
tourner, et il a raison). Puis **rejouer seules** les suites qu'aucune tranche
n'a lancées : une suite jamais jouée n'est ni verte ni rouge.

**Cause NON ÉTABLIE** (`TODO.md`) : la même batterie tenait d'une traite deux
heures plus tôt, dans ce même conteneur. Ne pas écrire que c'est réglé.

---

## PIÈGE : UNE VALEUR LUE SUR UN RENDU EST UNE VALEUR EN RETARD (30 août 2026)

`onBlur` se déclenche quand on quitte un champ. Si le gestionnaire lit l'état
React — la ligne du dernier rendu —, il peut lire **ce qui précédait la frappe** :
React ne rend pas au moment où l'on tape, il le programme.

Sur le devis, cela envoyait un **zéro** au serveur pendant que l'écran affichait
le prix. Six enquêtes l'ont manqué en accusant la lenteur de la machine.

**La règle qui en sort :** un gestionnaire de sortie de champ prend la valeur
**du champ** (`e.currentTarget.value`), jamais celle d'un rendu. Le DOM porte
déjà ce qui a été tapé ; c'est la seule source qui ne puisse pas être en retard.

**Et pour l'éprouver :** poser la valeur dans le DOM **sans** événement `input`
— React ignore alors le changement, exactement comme un rendu en retard —, puis
envoyer `focusout`. **Jamais `blur`** : il ne bulle pas, React ne l'écoute pas,
et une sonde qui l'emploie ne déclenche rien du tout. C'est ce qui a fait
retirer, à tort, une hypothèse juste (`scripts/test-prix-du-devis-survit-e2e.ts`).

## LES CAPACITÉS S'ÉCRIVENT EN LISTE BLANCHE — ne jamais revenir en arrière (30 août 2026)

`src/lib/acces-roles.ts` porte cinq capacités. **Chacune nomme qui l'a :**

    return role === "proprietaire" || role === "facturation";   // ✅
    return role !== "salarie";                                   // ❌ jamais

Ce n'est pas un goût de style. Sous l'ancienne forme, le rôle « facturation »
né le 30 août serait arrivé **avec le droit d'émettre des factures et de
supprimer des chantiers**, sans qu'une seule ligne change et sans qu'un test
rougisse. Un contrôle lit désormais la source et refuse toute règle écrite par
la négative (`test-roles-capacites-db.ts`).

Un rôle ajouté demain naît donc **sans aucun droit**, et il faut l'inscrire
capacité par capacité. C'est voulu : plus long à écrire une fois, et c'est la
seule version qui se relit.

**Et le rôle n'est nulle part ailleurs qu'en base.** Il n'est pas dans le jeton
Auth.js ; `autorisation.ts` le relit à chaque requête sous `withEntreprise`. Un
rôle changé par le patron s'applique à la requête suivante — ne pas « améliorer »
cela avec un cache qui survivrait à la requête.

## UN COMMERCIAL NE FACTURE PLUS — et il ne clôture plus un chantier (30 août 2026)

Le geste « Créer la facture » ne change pas un état : `terminerChantier` **crée
la facture**. Il relève donc de `exigerFacturation`, comme l'émission, les
paiements, les achats et les tickets de TVA.

Conséquence à connaître avant de croire à un défaut : **un commercial qui dit
« je ne peux plus finir mes chantiers » n'a pas de bogue.** C'est la règle du
patron du 13 août, appliquée depuis le 30. Si un jour il veut séparer « marquer
fait » de « facturer », c'est deux gestes à écrire — un travail de produit.

## UN SALARIÉ NE MODIFIE PLUS RIEN AU PLANNING (30 août 2026)

**Sa décision, et elle est sans nuance :** *« Un salarié peut uniquement
CONSULTER son planning. »*

Avant d'ajouter quoi que ce soit au planning, savoir ceci :

| | |
|---|---|
| **la règle** | `peutModifierLePlanning` (`src/lib/acces-roles.ts`) |
| **la garde** | `exigerEcritureSurLePlanning` (`src/server/garde-action.ts`) |
| **où l'appeler** | en PREMIÈRE ligne de toute action du planning qui écrit, **avant** la portée |

**Ne pas confondre avec la portée.** `porteePlanning` dit QUELS chantiers on
voit ; celle-ci dit si l'on peut y toucher. Les deux se cumulent, aucune ne
dispense de l'autre — et le patron a demandé expressément que la portée ne bouge
pas.

**Toute action serveur neuve doit porter une garde**, où qu'elle vive :
`scripts/test-actions-gardees-db.ts` relève désormais **tout** fichier
« use server » du dépôt et rougit sur celui qui n'en a pas. Une ouverture voulue
s'écrit dans sa table d'exemptions, avec sa raison.

Détail : `ARCHITECTURE.md` §208, `docs/salarie-planning-lecture-seule.md`.

---

## L'ASSISTANT ENTEND ET VOIT DEPUIS LE 27 AOÛT 2026

Le micro **remplit le champ**, il n'envoie rien (`dicterQuestionAction`). La
photo est **lue** (`regarder-photo.ts`), et c'est la lecture qui entre dans la
conversation — jamais l'image : `genererAvecOutils` ne sait pas la porter.

Trois choses à ne pas défaire :

1. la photo passe par `preparerPhotoEntrante` — métadonnées retirées avant tout
   envoi chez un tiers, refus quand le nettoyage échoue ;
2. la lecture est rangée **avant** la question, sous un titre qui dit que c'est
   une observation. Une étiquette photographiée peut ressembler à un ordre ;
3. le filtre de périmètre lit **la question**, pas la photo.

La vision n'est **pas** éprouvable ici (aucune clé) : les contrôles posent un
fournisseur d'essai. La dictée, elle, l'est de bout en bout.

---

## L'ASSISTANT A UNE MÉMOIRE DEPUIS LE 27 AOÛT 2026

Son fil vit en base (`messages_assistant`, migration 0069) et se relit à
l'ouverture du panneau. Deux choses à savoir avant d'y toucher :

1. **Le fil est isolé PAR PERSONNE dans le dépôt, pas par la RLS.** La politique
   de la table n'isole que les entreprises ; c'est
   `eq(messagesAssistant.utilisateurId, ctx.utilisateurId)` qui sépare deux
   associés. Retirer cette ligne ne fait rougir aucun écran —
   `scripts/test-fil-assistant.ts` est le seul garde-fou.
2. **L'ordre du fil tient à `rang`, une séquence, jamais à `created_at`.**
   `now()` rend l'instant de début de transaction : la question et sa réponse,
   écrites ensemble, portent la même date, et le classement retombait sur un
   UUID. La réponse passait devant la question une fois sur deux.

Ce qui ne revient pas encore : les cases à cocher d'une proposition
(`TODO.md`, « Une proposition ne revient pas après un rechargement »).

---

## LES SALARIÉS NE SONT PLUS LES ÉQUIPES — à savoir avant d'y toucher (26 août 2026)

**La chose à comprendre en trente secondes**, parce que le nommage n'a pas suivi :

| Ce qu'on lit dans le code | Ce que ça veut dire depuis le 26 août |
|---|---|
| `entreprises.nombre_equipes` | la CAPACITÉ — combien de chantiers par jour |
| `entreprises.nombre_salaries` | combien de GENS — donc de noms cochables |
| table `equipes` | **les salariés** (rang + nom facultatif) |
| table `equipes_du_chantier` | **qui part**, demi-journée par demi-journée |

⚠ **La table `equipes` porte les gars, pas des files de planning.** Le renommage
est une tâche à part (`TODO.md`) : vingt-trois fichiers, les politiques RLS, les
contraintes. Ne pas le mêler à autre chose.

**Ce qu'il a interdit de changer, mot pour mot :** *« il ne faut pas changer la
méthode d'affiliation des gars sur les chantiers […] on garde la même façon de
faire »*, et *« 2 équipes = 2 chantiers par jour, comme avant, ça ne bouge
pas »*.

**LE PIÈGE, si l'on touche à la charge du planning.** On coche désormais des
GENS : trois gars peuvent tenir sur une entreprise à deux chantiers par jour.
`equipesMobilisees` plafonne donc la charge à la capacité. Retirer ce plafond
ferait fermer par un seul chantier une journée qui en accepte deux — et l'écran
d'envoi refuserait au client des jours réellement libres, pendant que le
planning les annonce.

`compterOccupation` exige `nombreEquipes` **sans valeur par défaut**, et c'est
délibéré : un appelant oublié compterait sans plafond en silence. Ne pas ajouter
de défaut « pour simplifier ».

**Et le plancher des salariés est ZÉRO**, pas un : un artisan seul n'a personne.
Le remonter ferait apparaître une case « Salarié 1 » à cocher sur chacune de ses
demi-journées.

Le détail : `ARCHITECTURE.md` §192, migration `drizzle/0067_salaries_a_part.sql`.

---

## ✅ PLANCHE 99 RÉPONDUE ET CODÉE — le réglage dit sa couleur (31 août 2026)

**Sa demande :** *« écrit deux chantiers par jour, planning complet, et met le
petit carré vert foncé avec écrit "complet" du planning »* — sur l'écran
**Réglages**, qu'il a désigné : *« c'est sur cette page que doit se faire la
modification »*.

**Sa réponse : la A.** L'écran Réglages dit « 2 chantiers par jour. Planning ▪
complet. » Le carré vient de `fondDeLEtat`, le mot de `MOT_ETAT`
(`src/lib/planning-jour.ts`) — une table neuve où la légende du calendrier lit
elle aussi ses quatre mots. `phraseDuCompteur` rend donc deux morceaux, et non
plus une phrase : ce qui se glisse entre eux n'est pas du texte.

**Le piège, si l'on y revient :** ne jamais réécrire « complet » ni le vert dans
un écran. Deux chartes sont sombres, et deux rédactions du même mot divergent.

## UNE RÉPONSE ATTENDUE — planche 98, le jour proposé (31 août 2026)

**J'avais mal lu sa demande** : il visait les Réglages, pas le calendrier
d'envoi. Le défaut décrit ici est réel, mais il ne l'a pas signalé.

**Sa remarque :** *« écrit deux chantiers par jour, planning complet, et met le
petit carré vert foncé avec écrit "complet" du planning »*. Le calcul est juste ;
c'est `colors.rust` qui sert à la fois de « complet » et de « proposé » dans
`src/components/atlas/MoisCharge.tsx`, et l'aplat noie les deux barres du jour.

`appli/jour-propose-pas-complet.html` (le point / la pastille) attend son choix.
**Rien n'est codé** — sa consigne : *« ne code rien, fais-moi un visuel »*.

## UNE RÉPONSE ENCORE ATTENDUE DE LUI — planche 96 (26 août 2026)

- **Planche 96** — `appli/ecran-equipe.html`. Il a répondu **C** pour le titre
  et la synthèse. Reste à savoir si la phrase sur les congés reste sur l'écran
  Équipe ou retourne dans « Absences ». **Non codée.**
- **Planche 97** — `appli/salaries-et-equipes.html`. **Répondue (A) et codée le
  26 août** : voir le paragraphe plus haut.
- **Planche 98** — `appli/planning-memoire.html` (31 août 2026). *« Est-ce que
  le planning garde en mémoire les chantiers passés ? »* — **RÉPONDUE (B) et
  codée le 31 août** : le calendrier garde **deux ans**, les jours passés
  gardent leurs couleurs, et ils se lisent sans s'écrire. Le pourquoi complet est
  dans `ARCHITECTURE.md` §224. **À savoir avant d'y toucher :** `estAuCalendrier`
  et `estAuPlanning` sont deux questions distinctes, et les réunir remettrait un
  chantier dans deux onglets.

## LA NOTE VOCALE « À LA WHATSAPP » EST CODÉE (30 août 2026)

**Les trois planches restent en ligne, et c'est voulu** : `note-vocale-simple`
porte les GESTES, `-au-repos` le DESSIN au repos, `-choix` **ses choix réunis**.
La troisième est la **référence du code** — il a demandé de s'y référer une
dernière fois avant de conclure, et c'est ce qui a corrigé les valeurs de
resserrement inventées à côté des siennes.

**Ce qui a été tranché en son absence, et qu'il peut défaire.** Pendant la
dictée, le disque plein RESTE et son micro devient un carré d'arrêt. Sa
proposition 2 disait « l'anneau », mais elle le gardait parce que le repos ÉTAIT
l'anneau — ce qui n'est plus le cas depuis qu'il a choisi le repos B. C'est la
lecture que porte la planche qu'il a validée. L'autre — le disque cède la place
à un anneau creux — se refait en deux minutes (`.atlas-micro`,
`.atlas-carre-stop` dans `globals.css`).

**Deux pièges de dessin, payés ici et qui se reproduiront ailleurs :** un
`<span>` resté en ligne ne prend ni `width` ni `height` — le carré d'arrêt
rendait une boîte de zéro pixel et le disque s'affichait vide, sans qu'aucun
test le voie ; et deux ornements de 1,5 cm de part et d'autre d'un objet de
76 px **ne laissent pas la place** à deux boutons de 46 px sur un écran de
390 — ils s'effacent donc pendant la dictée.

**Ce qui reste mesuré comme non résolu**, et qui n'est pas un oubli : sur un
écran plus court que le sien (un iPhone SE, 560 px utiles) la feuille déborde
encore de 101 px ; et pendant la dictée, les 40 px libérés par le bouton restent
vides — les combler ferait descendre le micro sous le doigt qui vient de
l'appuyer.

## PIÈGE : `force-dynamic` NE FAIT PAS PARTIR LA DEMANDE (26 août 2026)

On lit `export const dynamic = "force-dynamic"` comme « cette page est toujours
fraîche ». **Elle ne dit rien de tel** : elle commande au SERVEUR de recalculer
à chaque demande — encore faut-il qu'une demande parte. Sans `revalidatePath`,
le routeur du navigateur reserve sa copie et n'appelle personne.

C'est ce qui a fait dire au patron *« rien ne se passe »* en basculant le rythme
de sa TVA : base écrite, calcul juste, écran figé sur « Août 2026 ».

**Toute action serveur qui change ce qu'un AUTRE écran affiche appelle
`revalidatePath`**, même quand la page visée est `force-dynamic`.

Et le contrôle qui l'attrape doit rejouer **sa séquence** : basculer sans
quitter l'écran. Toutes les suites du rythme passaient par Réglages puis
rouvraient le relevé — une page rouverte est toujours juste, et elles étaient
vertes depuis le 12 août. `ARCHITECTURE.md` §193.

---

## PIÈGE : UN BOUTON RADIO NE SE DÉCOCHE PAS (26 août 2026)

Sa plainte du 26 août, sur la page de son client : *« je ne peux plus le
désélectionner »*. Ce n'était pas le produit — **le navigateur ne sait pas
décocher un radio**, il ne connaît que « passer de l'un à l'autre ».

Ce qu'il faut savoir avant d'y retoucher, et qui ne se devine pas :

- **`onChange` ne part JAMAIS** sur une case déjà cochée : le navigateur ne
  signale un changement que s'il y en a un. C'est `onClick` qui attrape ce
  geste-là, et lui seul ;
- **React ne repeint pas entre deux gestionnaires d'un même événement** : à
  l'entrée de `onClick`, l'état porte encore la valeur d'avant l'appui. La
  comparaison « c'est déjà celle-ci ? » suffit donc, sans drapeau — un drapeau
  survivrait à un rendu et défairait le choix suivant ;
- **le contrôle qui compte n'est pas « ça se défait »**, c'est *« un appui sur
  une AUTRE ligne choisit toujours »* : défaire à chaque appui passe le premier
  et rend le formulaire inutilisable.

`src/app/devis/[jeton]/formulaire.tsx`, `ARCHITECTURE.md` §191. Le même piège
dort sur `PropositionPrixSection.tsx` (`TODO.md`).

## LA CHAÎNE DICTÉE → DEVIS A ÉTÉ REFAITE LE 27 AOÛT 2026 — à lire avant d'y toucher

**Sept choses ont changé, et chacune ferme un défaut mesuré.** Le détail est
dans `ARCHITECTURE.md` §205 ; voici ce qu'il faut savoir pour ne pas les
défaire.

1. **Le vocabulaire métier vit dans UN endroit** : `src/lib/natures-prestation.ts`.
   Six modules portaient chacun le sien, et aucun ne connaissait la tonte. Ne
   pas en recréer un septième : ajouter une nature se fait là, et nulle part
   ailleurs.

2. **Une nature inconnue garde sa propre ligne.** Elle ne rejoint rien — pas
   même une autre nature inconnue. Le fourre-tout `principal` est mort, et le
   ressusciter sous un autre nom rouvrirait la corruption du 26 août.

3. **`LigneVendable.cle` porte la nature ; `principal` est un RÔLE à part.**
   Les confondre était le défaut.

4. **Une ligne sans prix vaut `null`, jamais `"0"`.** Sur un devis, un zéro se
   lit « gratuit ». `peutPreparerDevis` et `envoyerDevis` refusent tant qu'une
   ligne est `a_chiffrer`.

5. **La quantité dictée entre dans le CALCUL** (`caracteristiqueDeLaQuantite`).
   Avant, la colonne existait et personne ne la lisait : la corriger ne changeait
   rien au prix.

6. **`prestations.corrige_par_humain` change le comportement du chiffrage.**
   Une valeur qu'il a posée TRANCHE face au libellé, au lieu de produire une
   contradiction. Attention : `modifierPrestation` marque ce drapeau (c'est le
   geste de l'artisan), `renommerPrestation` ne le marque pas (c'est le report
   automatique des réponses de l'arrêt). **Ne pas les confondre** — l'un gèlerait
   ses colonnes sans que personne ne l'ait demandé.

7. **Les clés `lecons_prix.signature` (V1) ne se réécrivent JAMAIS.** La V2 vit
   dans `signature_v2`. Toucher à la V1 orphelinerait toute sa mémoire de prix,
   sans un mot et sans erreur.

**Un écran attend sa réponse** avant d'entrer dans `src/` (`CLAUDE.md` §3 bis) :
`https://florianmarrins0978-svg.github.io/Atlas-app/corriger-une-mesure.html`

**Et une question métier lui revient** : « dessouchage de DEUX souches » —
faut-il multiplier le prix de grille par deux ? Le comportement d'aujourd'hui
est conservé, et l'écran pose la question.

---

## ⏰ IL ATTEND QU'ON LE RELANCE : LA LISTE DES TRAVAUX QU'IL VEND (27 août 2026)

**Sa réponse, en toutes lettres :** *« Oui j'en vend mais attend on créera une
liste complète ensuite si tu le veux faudra que tu me le rappelle. »*

Il vend de la **plantation** et de la **clôture**. Aucune des deux n'existe dans
le dépôt — le vocabulaire des trois modules qui classent une prestation
(`src/lib/lignes-vendables.ts`, `src/lib/prix-attribuable.ts`, `src/lib/lecons-prix.ts`) se
limite à : abattage, élagage, haie, dessouchage, fendage, grumes, broyage,
évacuation, billonnage.

**C'est à NOUS de rouvrir le sujet**, il l'a demandé explicitement. Une session
qui reprend la chaîne dictée → devis le relance en lui montrant cette liste :
il n'a qu'à dire ce qui manque. Le détail de ce qui reste bloqué en attendant
est dans `TODO.md`, section « Dictée → devis ».

**Et l'on n'invente pas les natures à sa place** (`CLAUDE.md` §4) : une liste
devinée ferait retomber ses travaux dans le fourre-tout `principal`, c'est-à-dire
sur la ligne d'abattage — le défaut que l'audit du 26 août a mesuré.

---

## PIÈGE : UNE SUITE QUI LIT LE MOIS AFFICHÉ ROUGIT EN FIN DE MOIS (26 août 2026)

`test-envoi-client-e2e` a rougi le 26 août — **et à l'identique sur `main`**. Elle
cherchait deux jours libres au-delà du délai minimal (J+3) dans le mois AFFICHÉ,
qui commence toujours au 1er. À deux jours de la fin du mois, il n'en restait
qu'un. Le produit était sain ; c'est le contrôle qui n'avait pas prévu la date du
jour.

**Devant une suite de calendrier rouge, regarder d'abord le quantième.** Le
remède est écrit : `joursRetenables` tourne la page du mois quand celui-ci est
trop court. Toute suite neuve qui compte des jours doit faire de même.

## PIÈGE : UN MESSAGE QUI ACCUSE LE PATRON (26 août 2026)

**« L'assistant a mal formé sa demande à un outil interne. Reformulez votre
question. »** — il a reformulé trois fois, et c'est exactement ce qu'on lui
demandait de faire. La faute était le nom d'un champ, côté modèle.

| | |
|---|---|
| **Un outil mal appelé n'est pas une panne** | le refus part AU MODÈLE, avec les champs qui manquent, et il rappelle. Ne pas remettre un `return` d'erreur à cet endroit |
| **Les alias sont volontaires** | `nom`, `motCle` et `question` désignent la même idée selon l'outil : les quatre acceptent les trois. Ne pas « nettoyer » ça |
| **Jamais de JSON à l'écran** | une erreur d'outil est adressée au MODÈLE. `direEnFrancais` s'en charge côté fournisseur d'essai |
| **Le point d'injection de `fabrique.ts`** | sert à éprouver un modèle qui SE TROMPE. Sans lui, ce défaut ne se retient pas |

## L'ASSISTANT EST UN AGENT : CE QU'IL FAUT SAVOIR AVANT D'Y TOUCHER (26 août 2026)

| | |
|---|---|
| **Rien en direct, jamais** | tout geste est une proposition cochée. Sa règle : *« très important que ça reste le doigt du patron »*. Ne pas « simplifier » en exécutant un geste anodin |
| **Envoyer, valider, émettre** | ne sont PAS des gestes de l'assistant, et ne le deviendront pas sans qu'il le redemande en face |
| **On vise par identifiant** | jamais par nom. Un geste qui accepterait un nom corrigerait le mauvais Martin |
| **La cible se relit à l'ÉCRITURE** | pas à la proposition. Entre les deux, il a pu la supprimer |
| **Le périmètre a DEUX conditions** | marque du dehors **et** aucun mot d'Atlas. Retirer la seconde ferait taire l'assistant sur de vraies questions — c'est le piège, pas le refus |
| **« temps » n'est pas un mot du dehors** | il dit aussi le temps passé sur un chantier. Les mots ambigus restent hors de la liste, délibérément |
| **Une proposition peut n'avoir aucun chantier** | migration 0067. La réclamation compare avec `IS NOT DISTINCT FROM` : `= NULL` ne retrouverait rien |

## L'ASSISTANT RÉCITE UN MODE D'EMPLOI ÉCRIT (25 août 2026)

Avant d'y toucher :

| | |
|---|---|
| **Les gestes vivent dans un fichier, pas dans le modèle** | `src/lib/mode-emploi.ts`. L'assistant les récite **tels quels** : ne pas lui laisser reformuler, ce serait une seconde version du mode d'emploi |
| **Une fiche se PROUVE** | elle porte `source` (un fichier) et `preuves` (des morceaux de texte qui doivent s'y trouver). Vous changez un libellé d'écran ? `npx tsx scripts/test-mode-emploi.ts` vous dira quelle fiche vient de mentir |
| **Rougir est le comportement voulu** | ne « réparez » pas une fiche en retirant sa preuve : corrigez le geste. Une fiche sans preuve n'est plus confrontable, et le contrôle l'interdit |
| **La recherche doit savoir NE RIEN trouver** | deux mots communs minimum, un mot-clé plein minimum. Relâcher ces seuils fait répondre à des questions qui n'en sont pas, et l'on cesse alors de croire l'assistant |
| **Le mode d'emploi passe EN TÊTE de la chaîne du fournisseur** | sinon « comment je supprime un client ? » repart dans la branche des suppressions et propose de modifier ses données. C'est le défaut qui a motivé l'ordre actuel de `src/server/ai/providers/llm/dev.ts` |
| **Regarder l'écran, pas seulement le vert** | `npx tsx scripts/capture-assistant-mode-emploi.mts <dossier>` (serveur démarré). C'est lui qui a montré la réponse à trois gestes que douze tests verts ne voyaient pas |
| **L'assistant est réservé au propriétaire** | le bouton disparaît, mais la barrière est dans les deux actions serveur. Ne pas la retirer « parce que le bouton n'est pas là » |

## PHOTOGRAPHIER UN DEVIS POUR EN REPRENDRE L'ALLURE (25 août 2026)

Nouvelle brique, sur l'écran Réglages → Documents. Avant d'y toucher :

| | |
|---|---|
| **La lecture vit dans un service** | `src/server/ai/services/lire-allure-devis.ts`. `lireReponseAllure` est PURE et éprouvée sans clé (`scripts/test-lecture-allure-devis.ts`) ; `lireAllureDevis` appelle le fournisseur de vision — **non vérifié ici**, à jouer sur son espace avec sa clé, comme la dictée |
| **La photo fusionne, elle n'écrase pas** | `reprendreAllureLue` (`lire-allure-devis.ts`, appelée par `reprendreAllurePhotoAction`) : un champ non lu (`null`) laisse la valeur d'avant. On ne pose une police que sur une famille reconnue ; une couleur mal lue vaut `null` ; un acompte hors bornes tombe |
| **Le logo n'est JAMAIS repris** | un modèle décrit une image, il ne la découpe pas. La réserve le dit toujours — ne pas « améliorer » ça en croyant reprendre le logo |
| **La photo passe par la porte unique** | `preparerPhotoEntrante`, comme le logo : métadonnées GPS retirées avant tout envoi |
| **Vu à l'écran** | `npx tsx scripts/capture-documents-photo.mts <dossier>` (serveur bâti + connecté). Le `next dev` de ce conteneur ne découvre pas les routes — servir une version **bâtie** (`next build` + `next start`, `ATLAS_PROFIL=banc AUTH_TRUST_HOST=true`) |

## RÔLES ET ACCÈS : ce qu'il faut savoir avant d'y toucher (25 août 2026)

Le cloisonnement par rôle existe depuis ce jour-là. Trois choses à connaître
avant d'écrire un écran ou une route :

| | |
|---|---|
| **La règle est UNE fonction pure** | `src/lib/acces-roles.ts`. Elle dessine la barre du bas, filtre le sommaire des réglages, ET refuse les adresses. Ne pas en écrire une seconde |
| **Un ÉCRAN neuf : une ligne** | `await garderLaPage();` en première instruction (`src/server/garde-page.ts`). Plus dans `layout.tsx` depuis le 25 octobre 2026 : un gabarit ne se rejoue pas à la navigation interne (E8, `ARCHITECTURE.md` §504). `scripts/test-pages-gardees.ts` rougit sinon. Fermé d'office au salarié (liste blanche), ouvert au commercial |
| **Un geste qui ouvre l'entreprise** | une identité récente (`GESTES_SENSIBLES`, `src/lib/preuve-recente.ts`) : IBAN, clés d'appareil, export complet, et depuis le 26 octobre 2026 donner, changer ou retirer un accès (`ARCHITECTURE.md` §507). Rendue en valeur (`preuveExigee`), l'écran ouvre `DemanderPreuve` |
| **Une ROUTE d'API neuve, SI** | elle ne traverse aucune mise en page. `const refus = await exigerOuverture(ctx); if (refus) return refus;` en tête du handler. `scripts/test-acces-routes-gardees.ts` rougit sinon |

**Le piège à connaître, et il a coûté un rouge pendant ce lot :** écrire dans
`membres_entreprise` par `db` en direct, hors `withEntreprise`. La RLS refuse
**sans erreur** — zéro ligne touchée, aucun message —, et le contrôle rougit
alors en accusant tout autre chose. C'est `CLAUDE.md` §3, rencontré dans un test.

**Ce qu'un salarié ATTEINT, et rien d'autre :** la liste `OUVERT_AU_SALARIE`
(`src/lib/acces-roles.ts`), ses réglages à lui et ceux que tous lisent, et
`/api/chantiers/<id>/feuille/pdf`, le devis sans un seul montant. Elle ne se
recopie pas ici (elle y avait pris trois chemins de retard au 24 décembre 2026).
Ouvrir un chemin de plus se fait dans `OUVERT_AU_SALARIE` et se paie d'une ligne
dans `scripts/test-acces-roles.ts`, à la main. C'est
voulu : c'est le seul moment où quelqu'un regarde.
## LOT AUDIO FERMÉ (26 août 2026)

| | |
|---|---|
| **Le format se lit dans les octets** | `src/lib/signature-audio.ts`. `fichier.type` ne décide plus de rien côté serveur |
| **Format inconnu → REFUS** | et **si un format légitime est refusé chez lui, on n'ouvre PAS de repli sur `fichier.type` : on élargit la reconnaissance.** C'est sa règle, pas une préférence |
| **Une porte unique** | `src/server/audio-entrant.ts`, et 3 contrôles structurels empêchent le cinquième chemin de faire sa cuisine |
| **Ni bibliothèque, ni parseur** | lire un conteneur entier sur une entrée hostile serait pire que le défaut |
| **MP3 et AAC : une CHAÎNE de trames** | deux octets `FF Ex` apparaissent par hasard dans n'importe quel binaire |
| **L'iPhone A ÉTÉ essayé, et ça passe** | 26 août 2026, sur son propre appareil, jusqu'à la génération des informations du devis. Ce poste n'a toujours pas Safari : c'est un essai HUMAIN qui l'a prouvé, et un futur changement de `signature-audio.ts` en redemandera un |
| **Ne pas confondre avec le lot QUALITÉ** | ce qui SORT de la dictée — prestations, quantités, prix historiques — est un lot à part, ouvert le 26 août (`TODO.md`). Le lot Audio ne garantit que l'ENTRÉE du fichier |

**Le piège de ce lot, et il reviendra : un contrôle en base qui mesure ZÉRO.**
`notes_vocales` porte `FORCE ROW LEVEL SECURITY` — **le propriétaire y est
soumis aussi**. Un compte lu sans poser `app.entreprise_id` rend 0 quoi qu'il
arrive, et ment dans les deux sens : « rien n'a été rangé » sur un fichier
hostile réellement rangé.

---

## LOT 3 FERMÉ — F1 À F13 (25 août 2026)

Sept constats codés, quatre refusés, deux gardés sans toucher au code. Ce qu'il
faut savoir avant d'y revenir :

| | |
|---|---|
| **Le rapport d'audit n'est PAS dans le dépôt** | onze des treize points ne citaient aucun fichier. Ils ont été mesurés, pas crus — et quatre étaient faux |
| **Aucun des sept n'était une fuite de données** | F5 est une panne d'écran, F12 de la surface, F13 une demande polie aux moteurs. Le dire est un choix : une alerte qui exagère s'apprend à être ignorée |
| **NE JAMAIS renommer une migration** | `run-migrations.ts` les suit par nom de fichier. C'était F6, et « le corriger » l'aurait fait rejouer sur toutes les bases |
| **Chaque rubrique de réglages pose SA garde** | `adressesAutorisees()` promettait une garde centrale qui n'a jamais existé. `scripts/test-reglages-gardes.ts` tient la règle à sa place |
| **Le seuil par source ne s'applique que si la source est ÉTABLIE** | sans `ATLAS_PROXY_SAUTS`, tous les clients partagent un seau : le seuil deviendrait une arme retournée |

**Le piège de ce lot, et il reviendra : un contrôle structurel est vert pour de
mauvaises raisons.** Celui de F8 a passé trois fois sur le défaut qu'il porte
dans son nom — une ligne d'import, puis un commentaire qui cite la garde, puis
le mot `params` dans une destructuration. **Un contrôle qui lit du source
blanchit ses commentaires, ne regarde que le corps de la fonction, et compare ce
qui suit `await` — jamais la ligne entière.**
---

## LOT 2B FERMÉ, ET SEPT CONTRÔLES RÉPARÉS AVEC LUI (25 août 2026)

M3 et M6 sont clos. Ce qu'il faut savoir avant d'y toucher :

| | |
|---|---|
| **Une seule porte pour les images** | `src/server/photo-entrante.ts`. Cinq chemins la traversent, **le logo d'entreprise compris**. Trois contrôles structurels empêchent qu'un sixième fasse sa propre cuisine |
| **Si le nettoyage échoue, on REFUSE** | c'est l'inverse de la règle du matin même, et le revirement est assumé : un fichier illisible était rangé avec ses coordonnées GPS |
| **Le corps est borné PENDANT sa lecture** | `src/server/corps-borne.ts`. `content-length` est un premier refus, jamais la garantie — il est écrit par le client |

**Et le piège qui a coûté cinq batteries.** Sept suites navigateur sont tombées
en chemin, **aucune à cause du lot**, toutes vertes rejouées seules. Deux causes,
et elles reviendront :

1. **un délai fixe à la place d'un signal** — `waitForTimeout(300)` après une
   action serveur, `waitForURL` suivi d'un `innerText` alors que la page porte
   encore « Chargement… ». Sous la batterie complète, ces délais sont dépassés,
   et le contrôle accuse alors le produit ;
2. **une formulation à la place d'une règle** — la date « 1 mars » quand
   le français écrit « 1er mars », ou l'une des deux phrases d'un écran qui en
   a deux selon son état.

Devant une suite navigateur rouge, **la jouer seule d'abord** :
`npm run test:e2e -- --seulement "<un bout du nom>"`. Verte seule, rouge en
batterie : c'est l'une de ces deux causes, jamais un défaut du produit.

---

## LE CALENDRIER D'ENVOI : TOUCHER, C'EST PROPOSER (25 août 2026)

Sa demande — *« je dois pouvoir sélectionner les jours juste en les touchant,
pas besoin de cliquer sur proposer »* — a retiré « Proposer ce jour » de la
fiche du jour, sur l'écran d'envoi au client.

**Le piège si vous touchez à ces suites :** deux d'entre elles refermaient la
fiche par un SECOND appui sur la même case. Ce geste retire aujourd'hui la date
qu'on vient de poser — une suite qui le garde compte une date sur deux, et
accuse le code. Détail : `ARCHITECTURE.md` §170.


---

## PIÈGE : « TOUT REMONTE » N'EST PAS UN DÉFILEMENT (23 août 2026)

**Si un écran d'Atlas saute sous le doigt, ne cherchez pas de `scrollTo` — il
n'y en a pas.** Sur le planning, ouvrir une fiche en REFERME une autre
(`carteListe` n'en porte qu'une). Quand la fiche refermée était plus haut dans
la page, tout ce qui suit remonte de sa hauteur : 422 px mesurés, et la ligne
touchée sort de l'écran.

**Safari n'implémente pas `overflow-anchor`** — et c'est Safari qu'il a dans la
main. Le rattrapage est donc à notre charge : `useAncrageDuGeste` relève la
position de la ligne dans le gestionnaire, et la restaure en `useLayoutEffect`
(jamais `useEffect` : le second peint d'abord, et l'on verrait le saut).

Le même piège guette partout où un panneau se referme au-dessus du point
regardé. Détail : `ARCHITECTURE.md` §157.
## PIÈGE : UN LIEN ENVOYÉ AU CLIENT PREND L'ADRESSE DU NAVIGATEUR (24 août 2026)

**Devant « le client ne reçoit rien » ou « connexion au serveur impossible » :
regarder d'abord PAR QUELLE ADRESSE il a ouvert Atlas.**

Un lien fabriqué depuis `http://localhost:3000` — la redirection de port de son
éditeur — désigne le téléphone du client. Le rapport, le devis ou la facture
existent, leur jeton est bon ; seule l'adresse ne mène nulle part.

Atlas refuse maintenant de composer le message et le DIT (`ouvrableParLeClient`,
`src/lib/adresse-du-client.ts`). Deux choses à savoir :

- **`ATLAS_URL_PUBLIQUE`** est la réponse d'un déploiement derrière un mandataire
  muet — posée, elle commande. Son banc ne la pose pas, et n'en a pas besoin tant
  qu'il ouvre Atlas par l'adresse de son espace.
- **Les suites navigateur DÉCLARENT une adresse publique** (`run-e2e-tests.ts`) :
  sans cela, tournant sur `localhost`, elles rougiraient toutes en accusant
  l'envoi. Le refus lui-même s'éprouve sans navigateur
  (`test-adresse-du-client.ts`).

Détail : `ARCHITECTURE.md` §169.

---

## Fiche de chantier : ce que le 24 août a changé (aucune migration)

Deux plaintes de sa part, un même mécanisme derrière : **un écran qui retire ce
dont on se sert au moment où l'on commence à s'en servir.**

- **Un brouillon se supprime** depuis la liste — croix, puis « Annuler » pendant
  six secondes (`useRetraits`, sa règle du 10 août). **Un rapport parti, non** :
  son lien vit chez le client, et l'effacer changerait cette adresse en page
  morte. `supprimerPassage` refuse, et l'écran ne pose pas de croix dessus.
- **L'endroit où la fiche se compose n'avait pas disparu** : son lien vivait
  dans l'encart de la fiche VIDE, qui s'efface à la première prestation posée.
  Il est désormais en bas de `/paysage/fiche`, en permanence, pour le seul
  propriétaire.
- **Les catégories se créent nommées et se retirent d'un geste** — avant, créer
  rangeait dans « Divers » et retirer n'existait pas.

**Rien en base** : aucune migration, la table `passages_entretien` portait déjà
son `GRANT DELETE` et sa politique d'isolation (migration 0055).

**Et ce qui vaut d'être retenu :** trois défauts de ce lot sont sortis de
CAPTURES REGARDÉES, aucun d'une suite rouge — un titre resté seul, deux croix
identiques aux conséquences très différentes, une ligne serrée contre la barre
d'onglets. C'est la sixième fois dans ce dépôt. Détail : `ARCHITECTURE.md` §168.

---

## QUATRE MIGRATIONS, DEUX NUMÉROS EN DOUBLE — et ce n'est pas cassé

Le 23-24 août 2026, plusieurs sessions ont travaillé en parallèle et se sont
croisées sur la numérotation :

| Numéro | Les deux fichiers |
|---|---|
| **0062** | `message_client` · `tentatives_connexion` |
| **0063** | `allure_documents` · `cles_appareil` |

**Rien ne casse** : `run-migrations.ts` trie par nom de fichier complet et
retient chaque nom séparément dans `_migrations`. Les quatre s'appliquent,
toujours dans le même ordre, et aucune ne dépend d'une autre.

**Ce qu'il ne faut PAS faire : en renommer une.** Le suivi est keyé sur le nom
du fichier ; le changer ferait rejouer la migration sur toute base qui l'a déjà.

**Et la leçon, elle, se retient :** un numéro de migration ne se réserve pas.
Avant d'en poser un, regarder `git branch -r --sort=-committerdate` et le
`drizzle/` des branches vivantes (`CLAUDE.md` §6, point A). La suite reprend à
**0064**.

---

## FACE ID : CODÉ LE 24 AOÛT 2026 — SA RÉPONSE EST **B**

Planche 94 (`appli/face-id.html`), tranchée : la porte d'aujourd'hui, **plus une
ligne au-dessus**. Rien n'a changé de place — `name="email"`, `name="password"`
et `type="submit"` sont où ils étaient, ce dont dépendent vingt scripts de
capture et `verifier-connexion.mjs`. Détail complet : `ARCHITECTURE.md` §163.

**À POSER LE JOUR DU DÉPLOIEMENT : `ATLAS_RP_ID`** (le domaine nu, `atlas.fr`).
Sans elle, Atlas **refuse** d'enregistrer une clé en production — et le dit dans
son journal, pas à l'écran. C'est volontaire : deviner le domaine depuis
l'en-tête `Host` reviendrait à croire ce que le client écrit.

**Le piège de ce lot, et il est déjà désamorcé : `next-auth` porte un
fournisseur `passkey` tout fait, il est dans `node_modules`, et le prendre
paraît évident. `@auth/core` refuse le WebAuthn **sans adaptateur de base**
(« WebAuthn requires an adapter ») ; Atlas n'en a aucun, sa session est un JWT
sans table. En brancher un ferait naître `accounts`/`sessions`, changerait la
façon dont chaque requête retrouve l'utilisateur, et remettrait en jeu le
contexte d'entreprise, `middleware.ts` et la déconnexion partout — **pour un
bouton sur la porte**. Le chemin retenu est un **second fournisseur
`Credentials`** qui vérifie l'assertion avec `@simplewebauthn/server` : la couche
session ne bouge pas (`ARCHITECTURE.md` §163).

**Trois choses viennent de lui et ne se rouvrent pas :** le mot de passe ne se
retire jamais, le compte se crée au mot de passe, et **un échec de visage ne
compte aucune tentative ratée** — appeler `noterEchec` sur ce chemin ferait
temporiser son compte parce que son téléphone ne l'a pas reconnu, c'est-à-dire la
panne du 6 août 2026 refaite par un autre bord.

**Et un piège de CONTRÔLE, payé le 24 août.** La suite qui garde cette
troisième règle a d'abord été écrite avec un appareil simulé réglé pour refuser
le visage. Elle est restée **verte contre un `noterEchec` posé exprès** : le
navigateur refusait de lui-même, le serveur n'était jamais atteint, et
l'assertion ne mesurait rien. Le cas qui prouve quelque chose est celui où le
téléphone signe **correctement** et où c'est Atlas qui ne connaît plus la clé —
la clé retirée depuis un autre appareil. Avant d'écrire un contrôle sur ce
chemin : *le serveur est-il seulement atteint ?*

---

## SÉCURITÉ : CE QUI A CHANGÉ LE 23 AOÛT 2026, ET LES TROIS PIÈGES À NE PAS REFAIRE

Un audit hostile a été mené, et son **lot 1** est corrigé. Le détail est en
`ARCHITECTURE.md` §162 ; la suite est dans `TODO.md`. Ce qu'il faut avoir en
tête avant de toucher à ces zones :

**Ce qui a changé, en une ligne chacun :**

| | |
|---|---|
| `src/lib/tentatives-connexion.ts` + migration 0062 | la temporisation par compte, **en base** — elle survit à une panne de Redis |
| `src/lib/source-visiteur.ts` | `x-forwarded-for` n'est cru que derrière `ATLAS_PROXY_SAUTS` |
| `src/lib/garde-seed.ts` | `db:seed` doit prouver sa cible avant tout `TRUNCATE` |
| `src/lib/destination-caldav.ts` | où Atlas a le droit d'aller frapper en CalDAV |
| `src/lib/confiance-hote.ts` | `trustHost`, **une seule fois** |
| `src/server/env.ts` | refuse « profil banc + déploiement réel » |

**LES TROIS PIÈGES — ils se re-tendront, et chacun casse quelque chose qui
marche :**

1. **Ne pas tirer au hasard le mot de passe de démonstration.** `demo1234` est
   attendu par **136 fichiers**, dont `verifier-connexion.mjs` — la dernière
   étape de la batterie de livraison. Il reste le défaut, et la garde du seed
   fait qu'il ne peut s'appliquer que sur une base d'essai.
2. **Ne pas interdire les redirections CalDAV.** iCloud renvoie `301` de
   `caldav.icloud.com` vers `p42-caldav.icloud.com` : l'interdire casserait
   **tout raccordement Apple**. Ce qui est interdit, c'est de SORTIR du domaine.
3. **Ne pas refuser le banc sur `NODE_ENV=production`.** Le banc EST
   « production + profil banc » — `next start` l'impose. Le critère est la
   contradiction : profil banc **et** S3, ou profil banc **et**
   `ATLAS_DEPLOIEMENT=production`.

**Et une règle qui vaut au-delà de ce lot :** une garde de rôle se pose sur
**l'action et l'écran**, jamais dans le dépôt. `apprendre-grille.ts` écrit des
prix tout seul pendant qu'un devis s'établit ; une garde posée trop bas aurait
empêché un salarié d'établir un devis, et personne n'aurait relié la panne à un
contrôle de rôle.


---

## LE PLAN D'ARROSAGE EST DESSINÉ — CE QU'IL FAUT SAVOIR AVANT D'Y TOUCHER (23 août 2026)

**Trois fichiers purs, et aucun ne recalcule ce qui existait :**

| | |
|---|---|
| `src/lib/arrosage/terrain.ts` | le contour, **union** des zones (jamais leur juxtaposition) |
| `src/lib/arrosage/trace.ts` | par où passe le tuyau — graphe + plus-court-chemin |
| `src/lib/arrosage/plan-dessine.ts` | l'assemblage, les réserves et **les deux refus** |

`calcul.js` n'a gagné que `dessin` : la mise au jour des points que `poser()`
calculait déjà, en coordonnées absolues. **Ne pas en écrire un second** — la
divergence que `CLAUDE.md` §3 interdit se paie en matériel commandé de travers.

### Les deux refus sont durs, et c'est voulu

Pas d'endroit **définitif** de la nourrice → aucun plan : ni dessin, **ni liste
de pièces**. Une liste sans tracé se commande quand même. Idem si le croquis ne
situe pas les zones les unes par rapport aux autres : le calcul rend alors
`x = 0, y = 0`, deux pelouses se superposeraient exactement, et rien ne le
dirait.

**La nourrice n'est jamais déduite** (sa règle du 22 août). `lire-croquis.ts` la
cherche et rend `null` si elle n'est pas dessinée.

### Ce qui n'a PAS pu être éprouvé ici

La lecture réelle d'une photo : le modèle doit désormais rendre `x_m`, `y_m` par
zone et l'endroit de la nourrice. **Aucune clé de vision dans cet
environnement** — la fonction pure `lireReponseCroquis` est éprouvée
(`test-lecture-croquis.ts`), l'appel au fournisseur ne l'est pas. Premier essai à
faire sur son banc.

### LA DISCUSSION POSE UN PARAMÈTRE, ELLE NE DESSINE PAS (23 août 2026)

Ce qui sort d'un message est **une consigne** prise dans une liste fermée
(`consignes.ts`) : marque, corps, matériel d'une zone, buse d'une zone, sonde.
Rien d'autre. C'est le calcul qui refait le plan.

**Ne pas élargir cette liste sans y réfléchir** : un plan retouché à la main ne
se recalcule plus, et la fois d'après le tracé, les métrés et les pièces ne
viennent plus de la même source.

**La nourrice n'y est pas, et ne doit pas y entrer** (`CLAUDE.md` §4 bis). Elle
voyage dans les paramètres parce que le DESSIN en a besoin, pas parce qu'elle
serait réglable.

**Le fil ne s'affiche qu'avec un plan** — sa borne : *« la discussion ne doit
jamais créer un plan »*. C'est l'absence qui est éprouvée en e2e.

### DEUX ÉCHELLES, ET NE PAS LES CONFONDRE (23 août 2026)

| | Ce qu'elle sert | Devant un dessin approximatif |
|---|---|---|
| `echelleDuCroquis` | le trajet du regard → la pression → l'espacement | **refuse** |
| `echelleTolerante` | le dessin | **conclut**, et le dit en réserve |

**Ne pas « harmoniser » les deux.** Une pelouse placée de travers se voit à
l'œil ; une pression fausse ne se voit qu'en juillet. C'est sa correction :
*« les utilisateurs ne vont pas s'amuser à faire des croquis à l'échelle »*.

**Et l'agencement n'est pas l'un des trois éléments obligatoires** (métrés,
piquage, nourrice). Un agencement illisible ne retire que le DESSIN : le plan
sort quand même, avec une réserve qui dit pourquoi.

### LE CROQUIS SE LIT EN FRACTIONS, ET UN SEUL ENDROIT LES CONVERTIT

`lire-croquis.ts` rend des places **en fraction du dessin** (0 à 1), jamais des
mètres — c'est tout ce qu'une image permet. `poserSurLeTerrain()`, dans
`geometrie-croquis.ts`, en fait des mètres pour le dessin ; c'est le même module
qui déduit l'échelle pour le trajet du regard, **et il ne doit pas y en avoir un
second**. Les côtés viennent des cotes lues, la place vient du dessin.

**Le défaut à craindre est muet** : oublier la conversion laisse un plan
cohérent avec lui-même, dessiné sur un jardin d'un mètre de large. Il est
éprouvé sur une mesure (`test-geometrie-croquis.ts`), pas sur une forme.

### DEUX RÈGLES ONT CHANGÉ LE 23 AOÛT — ne pas les « corriger »

**La pluviométrie n'est plus dans la clé de secteur.** Elle y était depuis le
17 août, mise par LUI ; retirée le 23 par LUI (*« ne prends pas en compte la
pluviométrie »*). Deux turbines de buses différentes peuvent donc partager une
vanne, avec des mm/h différents pour une même durée d'ouverture. **C'est voulu,
il arbitre à l'arrosage** — le remettre serait défaire sa décision.

Ce qui tient toujours : une turbine et une tuyère ne partagent JAMAIS une vanne.
Les deux faces sont éprouvées dans `test-arrosage-calcul.ts`.

**Les pièces se comptent en « 13x », pas « 13 u ».** L'unité reste dans les
données (`{ q, u }`) ; seul l'affichage change, par `quantiteEcrite(q, u)`, qui
vit dans la partie PARTAGÉE de `calcul.js` — donc à recopier dans les deux
copies si on y touche. Les mètres restent des mètres.

### Regarder le dessin sans serveur ni clé

```bash
npx tsx scripts/capture-plan-arrosage.ts /tmp/captures
```

Il a déjà attrapé quatre défauts qu'aucun test ne voyait (`ARCHITECTURE.md`
§150). **S'en servir avant de dire qu'un changement de dessin va bien.**

## PRÉVENIR N'EST PAS REFUSER — et « proposée » n'est pas « forcée »

Posé le 23 août 2026. **Deux de ses règles se ressemblent et disent le
contraire ; ce qui les sépare est la délibération.**

| Sa phrase | Ce qu'elle exige |
|---|---|
| 22 août — *« je peux proposer le 24 alors qu'un client a validé le 24, ça ne doit jamais se reproduire »* | l'application ne suggère **jamais** d'elle-même un jour plein |
| 23 août — *« s'il juge qu'il peut rajouter un chantier, il doit pouvoir le faire quand même »* | il peut **forcer** un jour plein, en le voyant écrit « complet » |

Les deux tiennent ensemble parce que `premiersJoursLibres` ne suggère aucun jour
plein, tandis que `verifierJourPropose` **prévient sans refuser**.

**Le piège, et il a été payé :** à la réponse du client, « la date figure dans
l'envoi » ne suffit PAS à l'autoriser. Un jour proposé alors qu'il était LIBRE,
puis rempli entre-temps, passerait sans que personne n'ait rien décidé — le
double chantier du 22 août, dans sa version course. Seule `envois_devis.
dates_forcees` (migration 0059) distingue les deux : c'est la photographie,
prise à l'envoi, de ce qui était déjà plein. Elle se calcule **au serveur** ;
reçue de l'écran, elle serait un moyen de forcer n'importe quel jour.

**Ce qui reste refusé partout**, parce que ce n'est pas un jugement d'artisan :
une date passée, ou au-delà de dix-huit mois.

---

## UNE RÉFÉRENCE, OU RIEN — et le sûr, c'est MOINS d'arroseurs par vanne

**Deux consignes du 22 août 2026 au soir, toutes deux à ne jamais rouvrir.**

**1. Ne jamais afficher une référence non relevée.** La colonne « référence »
montrait les clés internes du catalogue (`te-taraude-25-34-25`,
`electrovanne-100dv`). Ce sont des noms de variables : on ne commande pas avec.
`CATALOGUE.referenceDe(cle)` est le seul juge — elle rend la référence
seulement si l'entrée porte un `releve`. L'écran affiche `reference`, jamais
`ref`. Un contrôle de la planche interdit d'en réafficher.

**2. Le sûr, c'est MOINS d'arroseurs par vanne — pas plus.** La règle du
`CLAUDE.md` §4 ter était écrite à l'envers, et c'est lui qui l'a redressée :
*« un arroseur de trop fait que le réseau ne peut pas se lever ! »* Une tête de
plus sur une vanne, c'est du débit en plus sur la même conduite. Devant un
doute : moins d'arroseurs par vanne, plus de réseaux, la perte la plus forte, la
portée la plus courte.

---

## LE CROQUIS PORTE LES PLACES — en fraction, jamais en mètres (22 août 2026)

`lire-croquis.ts` demande maintenant, pour chaque zone et pour la nourrice, une
place entre 0 et 1 (`x`, `y`, `largeur_fraction`, `hauteur_fraction`).
`geometrie-croquis.ts` en tire les mètres.

**L'échelle sort des cotes déjà lues** — 16 m sur 0,40 du croquis = 40 m par
unité — en prenant la **médiane** des estimations. Au-delà du double d'écart
entre zones, elle REFUSE de conclure et rend une raison.

**Ne jamais rogner une place hors de [0, 1]** : un « 12 » pour un x n'est pas
une fraction, et le ramener à 1 fabrique une distance de tuyau fausse.

**La distance est en Manhattan, jusqu'au BORD de la zone** — pas au centre : la
longueur dans la zone est déjà comptée par la ligne d'arroseurs.

**Sans nourrice dessinée, aucun trajet**, et surtout aucune supposition : elle
ne se déduit jamais du point d'eau (`CLAUDE.md` §4 bis).

**Elle vit hors de `calcul.js`** parce que ce fichier est une copie partagée
avec `appli/` : la distance est passée en entrée (`regardVersZone`).

Détail : `ARCHITECTURE.md` §149.
## « LE SERVEUR N'A JAMAIS RÉPONDU » ALORS QU'IL DIT « READY » : `rm -rf .next` (24 août 2026)

**Symptôme, et il ment sur sa cause.** Les suites navigateur s'arrêtent net :

```
Démarrage du serveur (mode développement)...
❌ Le serveur n'a jamais répondu — abandon.
--- Dernières lignes du serveur de développement ---
  ✓ Ready in 391ms
```

Le journal dit « prêt », le socket **écoute vraiment** (`/proc/net/tcp`, état
`0A`), et aucune requête n'obtient de réponse — **même au bout de cinq
minutes**, mesuré. Ce n'est donc pas une compilation lente : c'est un blocage.

**La cause : le cache `.next` corrompu.** Un `rm -rf .next` suffit, et la
première requête répond alors en sept secondes, cache vide compris.

**Ce qui envoie chercher au mauvais endroit**, et m'a coûté trois tentatives :
`npm run verifier:connexion` passe au vert dans la même batterie, juste après —
il démarre un `next start` (version bâtie), qui n'emprunte pas ce cache. On croit
donc que le serveur va bien et que ce sont les suites qui échouent.

**Devant ce message, dans cet ordre :**

1. `rm -rf .next`, puis relancer — c'est presque toujours cela ;
2. vérifier qu'aucun **orphelin** ne tient le port 3000 : `next start` laissé par
   l'étape « connexion derrière un proxy » d'une batterie précédente ne se
   nettoie pas toujours ;
3. et ne pas viser `pkill -f next` : le motif se trouve dans la ligne de commande
   du shell qui l'exécute, et l'on tue sa propre session. Viser
   `next-server` et `next dev -p 3000`, en s'excluant soi-même.

---

## UNE COULEUR ÉCRITE EN CLAIR EST JUSTE SUR CINQ CHARTES ET FAUSSE SUR DEUX (22 août 2026)

**Sa capture du planning en « Nuit », six mots :** *« Le mode nuit est
illisible. Corrige ça. »*

**La règle à retenir avant d'écrire une couleur.** Sept chartes cohabitent, dont
**deux sombres** — Nuit et Sylve. Sur celles-là, `rust` (l'accent) est CLAIR,
`cream` et `card` sont SOMBRES : les pôles s'inversent. Une valeur écrite en
clair est donc juste cinq fois sur sept, et personne ne s'en aperçoit tant qu'on
ne pose pas la charte.

| Ce qu'on veut | Ce qu'il faut écrire | Ce qu'il ne faut PLUS écrire |
|---|---|---|
| du texte sur l'accent plein ou sur l'alerte | `surPlein` | `#faf9f5`, `#fff`, `fill="white"` |
| un voile d'encre | `voile(colors.ink, 0.42)` | `rgba(28,28,26,0.42)` |
| un voile sur un aplat plein | `voile(surPlein, 0.22)` | `rgba(250,249,245,0.22)` |
| une couleur de signal | `colors.alert`, `colors.bordeaux`, `colors.vertPale` | leur valeur hexadécimale |

**Devant un doute, la commande qui répond** — dix secondes, sans base ni
serveur :

```bash
npx tsx scripts/test-chartes-lisibles.ts
```

Et celle qui REGARDE l'écran, Origine contre Nuit, sur six parcours (il lui faut
le serveur et la base) :

```bash
npx tsx scripts/test-mode-sombre-lisible-e2e.ts
```

Le pourquoi de chaque choix, et ce qui reste non couvert : `ARCHITECTURE.md`
§160.

---

## LA PRESSION QUI DIMENSIONNE EST CELLE DU DERNIER ARROSEUR (22 août 2026)

**Avant de toucher à `decouper` ou à `buseALaPression`, sachez ceci :** le
calcul tourne **deux fois**.

1. un plan à la pression de la SOURCE ;
2. on mesure ce que perdent l'amenée et le pire réseau, on retire, on REFAIT.

`pressionDeCalcul` (globale) porte la pression de la passe 2. Elle est remise à
`null` au début de chaque `decouper` **et** dans le `finally` de `calculerPlan` —
deux gardes, parce que sur un serveur deux artisans calculent en même temps.

**Ne pas ajouter de troisième passe.** Elle irait dans le mauvais sens : moins
de pression → moins de débit → moins de perte → la pression remonterait. On
tournerait autour de la valeur. Deux passes gardent les pertes des débits les
plus forts, donc le côté sûr.

**Ce qui est compté :** ligne (débit décroissant, Manhattan), antenne Ø16,
électrovanne (0,25 bar, **non relevé**), raccords (+15 %, **non relevé**).
**Ce qui ne l'est pas :** le trajet regard → première tête. Les deux écrans le
disent ; ne pas le taire si vous y touchez.

**Les chiffres affichés viennent tous de la passe 2** — sinon deux pertes
d'amenée différentes cohabiteraient dans le même écran.

**Et `test-arrosage-calcul.ts` fige la perte à 0,442 bar ± 0,005.** Ce n'est pas
une rigidité gratuite : ce chiffre décide du nombre d'arroseurs par ligne. S'il
change, c'est SCIEMMENT, avec la raison dans le commit.

Détail : `ARCHITECTURE.md` §147.

---

## UN RÉSEAU EST PLAFONNÉ PAR SON TUYAU (22 août 2026)

`decouper()` coupe un réseau au **plus petit** de deux chiffres :

| | |
|---|---|
| la source | débit au seau × 0,85 |
| le tuyau | 1,76 m³/h — le Ø25 à 1,5 m/s |

Toutes ses lignes de réseau sont en Ø25 (té 25×3/4"×25, coude 25×3/4"). Avant le
22 août, seule la source comptait : à 3 m³/h mesurés, un réseau tirait 2,55 m³/h
dans un tuyau qui n'en passe que 1,76.

**Ce défaut ne se voyait pas chez lui** — son compteur donne 1,80, la source
commandait toujours. C'est la leçon à retenir : une règle éprouvée sur un seul
chantier n'est pas éprouvée.

**Conséquence sur un contrôle existant :** le critère de vitesse d'`amenee()`
n'est plus atteignable par `calculerPlan`, puisque le plafond agit en amont. Il
reste en place comme garde-fou, et `test-arrosage-calcul.ts` le DIT plutôt que
de laisser croire qu'il veille encore.

---

## LES BUSES SONT CORRIGÉES À LA PRESSION — NE PAS GONFLER LA PORTÉE (22 août 2026)

**Avant de retoucher `modelePour` :** les buses du catalogue sont ramenées à la
pression du chantier avant tout choix, puis **retriées** par portée décroissante
(deux buses de pressions de référence différentes ne se réduisent pas du même
facteur, et tout le choix « la plus grande qui tient » repose sur cet ordre).

| | La loi | Statut | Sens |
|---|---|---|---|
| débit | `√(P/P_ref)` — Torricelli | physique | les deux sens |
| portée | `P^(1/3)` | **estimation** | **vers le bas uniquement** |

**Ne jamais gonfler la portée**, même si la pression est supérieure à celle du
catalogue : l'exposant n'est pas relevé de ses catalogues, et espacer les
arroseurs sur un chiffre supposé fabrique un trou d'arrosage qu'on ne voit qu'en
juillet. Une portée réduite est signalée sous le plan (`porteeEstimee`).

**La pression retenue est celle de la SOURCE**, pas celle du dernier arroseur :
les pertes du réseau ne sont pas calculées (`TODO.md`). C'est un progrès, pas
une garantie — ne pas l'annoncer autrement.

Détail : `ARCHITECTURE.md` §145.

---

## UNE LÉGENDE DE PLAN SE VÉRIFIE CONTRE LE CATALOGUE (22 août 2026)

**Ce qui s'est passé.** Le patron a lu sur le plan « 4 arroseurs en 5004 buse
3.0 » et a demandé si c'était tenable. Ça ne l'était pas — 2,84 m³/h là où le
Ø25 en passe 1,76 — **mais le plan ne posait pas de 5004** : neuf 3504 buse 0,75
et quatre tuyères. Seule la **légende** était restée sur le matériel de la
première version de la planche.

**Le pire :** `verifier-maquette-arrosage-plan.mjs` **exigeait** cette légende,
libellés en dur. Elle ne pouvait donc pas être corrigée sans faire rougir la
batterie. Un contrôle qui fixe un libellé fige une erreur (`CLAUDE.md` §5 bis).

**La règle, valable pour toute planche :** une légende se vérifie contre le
catalogue (le nom exact de la buse, sa portée) **et** contre la liste des pièces
de la même page. Si les trois ne s'accordent pas, l'un ment et rien ne dit
lequel au moment de commander.

**Le calcul, lui, n'était pas en cause** — il coupe bien les réseaux sous le
débit disponible. Devant une plainte sur un chiffre d'arrosage : regarder
d'abord si le chiffre vient du CALCUL ou d'un libellé écrit à la main.

---

## LE DIAMÈTRE DU TUYAU D'ARROSAGE : DEUX CRITÈRES, PAS UN (22 août 2026)

**Si vous touchez au calcul d'arrosage, lisez ceci d'abord.** Le choix Ø25 / Ø32
ne dépend PAS que de la longueur, et c'est le piège qui était dans le code :

| Ce qui impose le Ø32 | Pourquoi on ne peut pas l'oublier |
|---|---|
| le **débit** (vitesse ≤ 1,5 m/s) | un tuyau court ne perd presque rien : sur la seule perte de charge, un Ø25 « passe » à n'importe quel débit pourvu qu'il soit assez court |
| la **longueur** (perte de charge) | au-delà du seuil, la marge de pression est mangée avant les arroseurs |

Débits maximaux qui en découlent : **Ø25 → 1,76 m³/h**, **Ø32 → 2,91**. Le
chiffre du Ø25 recoupe sa propre mesure au seau sur son compteur (1,80 m³/h) —
c'est ce qui permet de le croire.

**Le débit prime sur la longueur** : aucune longueur ne rattrape un débit trop
fort, alors qu'une amenée trop longue se raccourcit parfois en déplaçant le
regard. Quand le débit interdit le Ø25, `longueurMax25` rend **0**, jamais un
nombre de mètres — un seuil qu'on croit et qui ne tient pas coûte une tranchée.

**Les deux copies du calcul doivent rester identiques** (`appli/arrosage-calcul.js`
et `src/lib/arrosage/calcul.js`) : `npm run verifier:maquette` rougit sinon.

**Ce qui n'a pas pu être éprouvé ici :** la ligne du seuil dans l'écran de
l'application (`ArrosageClient.tsx`) n'apparaît qu'après lecture d'un croquis,
donc avec une clé d'IA. Elle a été vue au navigateur sur `appli/arrosage.html`,
dans ses deux cas. À regarder sur son espace au premier plan calculé.

Détail complet : `ARCHITECTURE.md` §144.

---

## LA PLACE SE COMPTE EN ÉQUIPES — et QUATRE lectures doivent s'accorder

Posé le 22 août 2026, sur sa règle : *« oui si c'est des journées complètes, non
si c'est des demi-journées »*.

Un chantier prend **autant d'équipes qu'on lui en coche, au moins une**
(`equipesMobilisees`, `src/lib/disponibilites.ts`). Toute nouvelle lecture de
la place doit passer par là — jamais par un `pris.length`.

**Elles sont quatre, et elles doivent rendre le même verdict** (`CLAUDE.md` §3) :

| Où | Ce qu'elle décide |
|---|---|
| `preparerEnvoi` | les jours suggérés et les jours barrés de SON calendrier |
| `verifierJourPropose` | la date qu'il pose lui-même au calendrier |
| `contrainteDuPlanning` | ce que le CLIENT peut retenir |
| `PlanningClient` → `occupationDemi` | la couleur des pastilles |

Les trois premières lisent les affectations par `equipesParChantier`
(`occupation-chantiers.ts`) ; la quatrième les a déjà à l'écran. **N'en corriger
qu'une déplace le défaut au lieu de le réparer** : le planning dirait « complet »
pendant que l'écran d'envoi offrirait le jour.

**Le piège de l'assertion muette, payé ici :** `preparerEnvoi().joursLibres` ne
rend que les **six premiers** jours suggérés. Une assertion du type
« tel jour n'est pas dans joursLibres » sur un jour plus lointain est vraie par
construction et ne prouve rien. Interroger `joursOccupes`, qui couvre douze mois.

---

## L'OCCUPATION SE BORNE SUR LA FIN DU CHANTIER, JAMAIS SUR SON DÉPART

Corrigé le 22 août 2026, après *« je peux proposer le 24 alors qu'un client a
validé le 24 »*. **Toute nouvelle requête d'occupation doit passer par
`encoreEnCoursDepuis`** (`src/server/repositories/occupation-chantiers.ts`) —
jamais par un `gte(chantiers.datePlanifiee, …)` réécrit à la main.

La raison tient en une phrase : un chantier de trois jours parti le jeudi tient
encore le lundi, et borner sur son jour de départ le rend **invisible**. Le jour
paraît libre, l'écran le propose, et — c'est ce qui rendait le défaut grave — la
revérification de la réponse du client lisait la même occupation tronquée, donc
**rien ne rattrapait la faute en aval**.

Trois chemins la partagent, et ils doivent continuer de la partager
(`CLAUDE.md` §3) : l'écran d'envoi, la validation de la date que le patron pose
au calendrier, la revérification de la réponse du client.

**Et la leçon de méthode, qui vaut partout :** un contrôle qui attend un refus
doit **nommer le motif attendu**. Le troisième contrôle de ce lot n'affirmait
que « ça échoue » — il était vert des deux côtés de la correction, parce que le
refus venait en réalité d'un lien expiré.

---

## « RIEN N'EST VISIBLE SUR MON PLANNING » — DIAGNOSTIQUÉ, pas encore réglé

Sa panne du 22 août 2026. **Si elle revient, la réponse est déjà là — ne pas la
rechercher :**

| | |
|---|---|
| La date est-elle perdue ? | **Non.** `enregistrerReponse` écrit `date_planifiee` sur le chantier dans la MÊME transaction que la réponse du client |
| Le chantier est-il sur le planning ? | **Oui**, le jour porte sa barre pleine dans le mois |
| Alors pourquoi ne le voit-il pas ? | La liste des planifiés s'ouvre sur **la semaine du jour**, la trouve vide, et écrit « Aucun chantier posé cette semaine » — pendant que le chantier attend la semaine d'après |
| Ce qui le débloque tout de suite | toucher le jour dans le calendrier, ou la flèche **›** de la semaine |

**Rien n'est codé** : la planche 87 (`appli/planning-semaine-ouverte.html`)
attend qu'il choisisse entre A, B et C. Voir `TODO.md`.

**La leçon à garder même quand ce cas sera réglé :** un écran qui montre une
**fenêtre** — une semaine, un mois, une page — doit dire ce qu'il y a **hors de
sa fenêtre** quand elle est vide. Sinon son « aucun » se lit « il n'y en a nulle
part », et c'est le produit qu'on croit cassé. Chercher les autres endroits qui
ont ce défaut avant qu'il ne les trouve.

---

## « TERMINÉS » : UNE PLANCHE ATTEND SA RÉPONSE — ne pas coder l'écran
## « TERMINÉS » A ÉTÉ REFAIT LE 22 AOÛT 2026 — ce qu'il faut savoir avant d'y toucher

Sa plainte, capture à l'appui : *« je la trouve beaucoup trop compliquée. Un
utilisateur qui ne connaît pas l'application et qui arrive sur cette page ne
comprend rien. »* Trois propositions dessinées, et **il a pris la B** —
`appli/termines-simple.html`, planche 90. **Elle reste la référence** : toute
correction de cet écran s'y porte d'abord, sinon les deux divergent, et c'est
elle qu'il ouvre sur son téléphone.

**Ce qui a disparu de l'écran, et qu'il ne faut pas ramener :** le fil vertical
et ses perles pleines ou creuses, la pastille dorée, le **volet replié** qui
cachait les chantiers à facturer, « Facturé, tous mois confondus », le surtitre
et le cheveu. Une suite qui réclamerait l'un d'eux rendrait l'écran impossible à
changer (`CLAUDE.md` §5 bis) — c'est déjà arrivé, et `test-planning-vers-facture-e2e.ts`
a été adapté : il passe par ce qui montre tout ce qui attend — l'onglet
« À facturer » jusqu'au 13 septembre 2026, **l'œil** (`oeil-a-facturer`) depuis.

**Deux choses gouvernent le nouvel écran, et elles se paient si on les ignore :**

1. **Un seul mois à la fois, qu'on feuillette** — `‹ Août 2026 ›`. On se déplace
   sur le **calendrier**, pas sur la liste des mois qui portent quelque chose :
   un mois vide répond « Rien en juillet 2026 ». La flèche du futur se ferme sur
   le mois le plus récent.
2. **CE QUI RESTE À FACTURER NE SUIT PAS LE MOIS.** Sa demande : *« il faut
   pouvoir revenir dans le passé si jamais on a du retard sur la facturation »*.
   L'œil ouvert (l'onglet « À facturer », jusqu'au 13 septembre 2026) ignore le
   mois affiché — un chantier de juillet jamais facturé se voit encore en août.
   `aFacturerPartout` porte cette règle, et la suite pure la fixe.

**Le piège qui a coûté deux suites rouges** : un chantier **clôturé avant sa
date** reste dans « Terminés » avec une date **à venir**. Ouvrir sur « le mois
le plus récent qui porte quelque chose » menait donc au mois prochain, vide, et
le travail du mois en cours avait disparu. `bornesDuFeuilletage` s'ouvre sur le
mois courant dès qu'il existe quelque chose de plus tard. Ne pas revenir à
`moisLePlusRecent` pour l'entrée : c'est exactement le défaut.

**Les règles sont dans `src/lib/termines-par-mois.ts`**, pures et éprouvées sans
base (`scripts/test-termines-par-mois.ts`). L'écran n'y décide de rien.

Le détail — ce qui se comprenait mal, et pourquoi — est dans `CHANGELOG.md` du
22 août.

---

## LE PLANNING A ÉTÉ REFAIT LE 21 AOÛT 2026 — ce qu'il faut savoir avant d'y toucher

**L'écran suit `appli/planning-simple.html` (planche 84) trait pour trait**, sur
sa consigne : *« code trait pour trait cette maquette. Ne modifie rien ! Ne
change rien ! »*. Toute correction du planning se porte **d'abord sur la
planche**, sinon les deux divergent — et c'est elle qu'il ouvre sur son
téléphone.

**Trois choses ont changé sous l'écran, et elles se paient si on les ignore :**

1. **`chantiers.equipe_id` N'EXISTE PLUS.** Les équipes vivent dans
   `equipes_du_chantier (chantier_id, demi, equipe_id)` — plusieurs par
   demi-journée, et le matin indépendant de l'après-midi
   (`drizzle/0058_equipes_par_demi_journee.sql`). Un `UPDATE chantiers SET
   equipe_id = …` dans une suite ne compilera plus ; c'est voulu.
2. **Le patron ne se voit plus refuser un créneau.** `CreneauIndisponible` et
   `EquipeIndisponible` ont disparu : *« il ne doit pas y avoir de limite [...]
   nous, on prévient juste »*. **Le chemin du CLIENT, lui, garde toutes ses
   limites** (`jourRetenable`, `premiersJoursLibres`) — ne pas les relâcher.
3. **Les règles sont dans `src/lib/planning-jour.ts`**, pures et éprouvées sans
   base (`scripts/test-planning-jour.ts`). L'écran n'y décide de rien.

**Ce qui a quitté l'écran**, la planche ne le portant pas : « Créer la facture »
(le fil des « Terminés » y mène toujours), la liste « Dans mon agenda », et la
proposition de chantier voisin. Le code serveur des trois est intact — `TODO.md`
dit où, et ce qu'il faut lui demander.

### Une batterie qui rougit d'un coup : regarder si la BASE n'a pas été coupée sous elle

**Le cluster PostgreSQL local est PARTAGÉ entre les sessions.** Le patron en fait
tourner deux ou trois en parallèle (`CLAUDE.md` §6), et elles travaillent toutes
sur `/tmp/atlas-pgdata`. Une session qui l'arrête et le relance coupe la batterie
d'une autre en plein vol.

**Ce que ça donne à l'écran, et c'est trompeur :** une suite rougit sur des
assertions d'affichage — « le nom du client manque », l'écran ne portant plus que
« ATLAS ». On cherche alors dans le rendu, alors que la page n'a simplement plus
de session : la connexion s'est faite refuser.

**Le geste qui tranche, en dix secondes :**

```bash
grep -n "shutdown request\|terminating connection" /tmp/atlas-pgdata/log | tail
```

Une ligne `received fast shutdown request` à l'heure de l'échec, et c'est réglé :
la base a été arrêtée sous la batterie. Le journal du serveur de développement
(`/tmp/atlas-serveur-e2e.log`) porte la même chose vue de l'autre bord —
« terminating connection due to administrator command », puis un
`CallbackRouteError` sur la connexion.

**Ce qu'on fait alors :** rejouer la suite seule. Ce qu'on ne fait PAS : corriger
un écran qui n'a rien. Vécu le 21 août 2026, sur `test-fiche-client-e2e` — trois
cas rouges, zéro défaut.

### Le piège qui a coûté deux heures : `export type { … }` dans un « use server »

**Ne jamais réexporter un type depuis un fichier d'actions serveur.** Le lot
portait, dans `src/app/planning/actions.ts`, un innocent :

```ts
export type { FeuilleDuChantier };   // ⛔ tue TOUT le module
```

Le chargeur d'actions de Next réécrit ce fichier en une liste d'exports de
**valeurs**, une par action. Le nom exporté « type » y survit sous forme de
référence à une chose que TypeScript vient d'effacer, et le module meurt à son
évaluation :

```
⨯ ReferenceError: FeuilleDuChantier is not defined
    at .next-internal/server/app/planning/page/actions.js (server actions loader)
```

**Toutes les actions de l'écran répondent alors 500** — poser une date, désigner
une équipe, déplacer, retirer : plus rien n'atteignait la base. Et **rien ne le
disait** : `tsc --noEmit` vert, `eslint` vert (le code source est juste, c'est la
réécriture qui ne l'est pas), et le geste « réussissait » à l'écran sans un mot,
puisqu'une action serveur ne rend jamais son erreur au patron (§0 ter).

**Ce qui a fait perdre les deux heures :** avoir cru à un défaut de décor de
suite, et cherché dans le contrôle plutôt que dans le journal du serveur. Il y
était, en toutes lettres, dès la première minute. **Devant une action qui
n'écrit rien : lire `/tmp/atlas-serveur-e2e.log` AVANT de toucher au contrôle.**

Le type se prend à sa source, avec `import type` — qui s'efface à la compilation,
et c'est déjà la convention du dépôt (`Notifications.tsx`, `PrixClient.tsx` et
cinq autres écrans le font). `scripts/test-actions-serveur-sans-export-de-type.ts`
rend la faute impossible : il balaie les 32 fichiers « use server », refuse les
deux orthographes, et sait rougir sur la faute même du 21 août.

---

## Les suites navigateur échouent TOUTES à la connexion : vider `.next` (21 août 2026)

**Le symptôme trompe** : cent une suites tombent l'une après l'autre sur
`page.waitForURL` après avoir soumis le formulaire de connexion. On cherche
alors du côté de l'authentification, de la limitation de débit, du jeu de
démonstration — trois pistes, aucune bonne.

**Le vrai signe est deux lignes plus haut, dans le journal du lanceur :**

```
Préchauffage de 27 écrans (compilation à la demande)...
Préchauffage terminé : 3 écran(s) prêts, 24 en échec — 10 s.
```

Un préchauffage sain prend **soixante à quatre-vingts secondes** et rend tous
les écrans prêts. Dix secondes et vingt-quatre échecs veulent dire que le
serveur ne compile plus rien dans les temps — et un écran qui met plus de trente
secondes à se bâtir fait expirer la connexion de la première suite, puis de
toutes les autres.

**La cause, mesurée :** le cache de développement `.next/` avait enflé à
**4,3 Go** au fil des passages. Le geste : arrêter ce qui tient le port
(`fuser -n tcp 3000`, puis `kill -9`), `rm -rf .next .next-verification`, et
relancer. Le premier passage est plus long ; les suivants redeviennent normaux.

**Ce n'est pas un défaut du produit**, et il ne faut pas le chercher là : la
construction (`npm run build`) et les cent quatre-vingt-onze suites base étaient
vertes dans le même passage.

## « L'application ne s'ouvre plus » : LIRE LA FICHE JUSQU'AU BOUT (22 août 2026)

**Payé le matin du 22 août, et c'est la faute que `CLAUDE.md` §1 bis existe pour
empêcher.** Il signale une panne. La fiche est lue — mais seulement sa DATE :
périmée de dix heures, donc « ton espace est éteint, rallume-le ». Il le rallume.
*« Ça marche toujours pas. »*

**L'avertissement était dans la même fiche, dix lignes plus bas, et il y était
déjà la veille :**

> ⚠ LE PORT 3000 EST PRIVÉ : GitHub répond par sa page de connexion à la place
> d'Atlas. Depuis un téléphone non connecté à GitHub, il n'y a rien à voir, et
> l'application paraît « ne plus se lancer » alors qu'elle tourne.

**Pourquoi cela n'apparaît que certains matins.** Un port privé reste joignable
tant que le navigateur porte une session GitHub valide — c'est pourquoi il a
travaillé toute la soirée du 21 sans rien remarquer. La session expire dans la
nuit ; le lendemain, GitHub renvoie sa page de connexion, et Atlas semble mort.

**La règle qui en sort :** la fiche se lit **en entier**, et sa section « Ce
qu'il faut en conclure » se lit AVANT de formuler quoi que ce soit. Sa date
tranche sur l'espace ; elle ne tranche pas sur la panne.

**Le remède définitif est de recréer son espace** : `devcontainer.json` publie le
port et installe `gh`, mais **seulement pour un espace à naître**
(`ARCHITECTURE.md` §55). Le sien est antérieur, d'où le `sans-gh` qui revient à
chaque allumage. Tant qu'il le garde, c'est trois clics : onglet PORTS → clic
droit sur 3000 → Visibilité → Public.

---

## La dictée mène AU DEVIS, et le devis se prépare tout seul (21 août 2026)

**Sa panne, qu'il a lui-même qualifiée de « point le plus important » :** il
dicte chez Madame Lucie, rappuie sur l'anneau, **ferme l'application**, revient,
clique le nom dans la liste — et n'arrive pas sur son devis.

Deux choses ont changé, et il faut connaître les deux :

1. `getNextAction` mène au **devis** dès qu'une dictée existe, et cette ligne
   passe **avant** `informationsVerifieesAt` — la chaîne pose ce jalon avant son
   arrêt d'avant-chiffrage, et l'ordre inverse renvoie sur l'écran « Prix » ;
2. **la page du devis prépare la dictée elle-même en arrivant**
   (`src/lib/devis-a-preparer.ts`, `src/app/chantiers/[id]/devis-complet/PreparationDictee.tsx`). Pas
   au relâchement de l'anneau : il ferme l'application dans la seconde qui suit,
   l'appel partirait avec l'onglet.

Le détail et les partis pris sont dans `ARCHITECTURE.md` §142. La séquence
entière est rejouée par `scripts/test-madame-lucie-e2e.ts`.

---
## « La page ne s'ouvre plus » : REGARDER LA PUBLICATION AVANT DE CHERCHER (21 août 2026)

**Payé le 21 août au soir.** Trois corrections de maquette poussées coup sur
coup, trois messages « c'est poussé, recharge » — et lui : *« la page ne s'ouvre
plus »*. La maquette était juste, le dépôt était juste. **C'est la publication
qui n'avait pas eu lieu.**

`.github/workflows/pages.yml` porte `concurrency: pages` avec
`cancel-in-progress: true` : **chaque poussée ANNULE la publication en cours.**
Une rafale de trois poussées en cinq minutes laisse donc deux déploiements
« cancelled » et un seul qui aboutit — et entre les deux, l'adresse ne sert rien
de neuf, voire ne répond pas.

**Donc, avant de lui dire de regarder :** attendre que la publication soit verte
(onglet Actions → « Publication de l'appli sur GitHub Pages »). Elle interroge
elle-même chaque page à son adresse publique après déploiement — quand elle est
verte, la page répond pour de bon.

**Et devant la plainte :** regarder la dernière exécution AVANT de chercher dans
la page. Une maquette qu'on vient de corriger trois fois est bien plus souvent
non publiée que cassée.

## « L'application est lente » : REGARDER QUI CONSTRUIT (20 août 2026)

**Le produit n'est pas lent** — mesuré ce soir-là sur le code du jour, version
bâtie : connexion à l'accueil 890 ms, chaque écran entre 0,6 et 1,1 s. Devant
cette plainte, ne pas partir chercher une requête coûteuse.

**Ce qui est lent, c'est son banc quand il sert la VERSION LENTE** — le mode
développement, où chaque écran se compile à l'ouverture. Trois questions, dans
cet ordre :

1. **sa fiche d'état est-elle encore écrite ?** Le publieur meurt avec le
   veilleur (`veiller.sh`) : une fiche muette plus de vingt minutes dit que **le
   veilleur est tombé** — donc que plus personne ne construit la version rapide,
   et qu'il restera lent indéfiniment. Le geste : rallumer l'espace ;
2. `Code SERVI` sur la fiche : un commit = version rapide en place ; « aucune
   version bâtie » = construction en cours ou échouée, la fiche le distingue ;
3. l'écran **Réglages** le dit maintenant lui-même, et sans mentir
   (`src/lib/version-lente.ts`) : il n'annonce « ça vient tout seul » que si
   quelqu'un construit vraiment, sinon il l'envoie rallumer.

**Ce qui reste ouvert :** pourquoi son veilleur meurt. Le journal de démarrage
n'est délibérément pas publié, et la fiche ne peut rien dire quand c'est le
veilleur qui tombe. La piste — une trace d'agonie publiée à l'allumage suivant —
est dans `TODO.md`.

## Le retour de la fiche client dépend d'où l'on vient (20 août 2026)

*« Ça ne me fait pas un retour, mais deux retours. »* La fiche renvoyait à
l'accueil ; elle renvoie maintenant à la liste des clients, ou **au chantier**
quand on vient de là. L'origine voyage dans `?de=`, traduite par
`src/lib/retour-fiche-client.ts`.

**Ne pas « simplifier » en remettant un lien fixe** : la fiche s'ouvre depuis
deux endroits, et un retour fixe se trompe pour l'un des deux
(`ARCHITECTURE.md` §135). Et **ne pas retirer le filtre** : la valeur vient de
l'adresse, donc de n'importe qui.

## Diagnostic végétal : ce qu'il faut savoir avant d'y toucher (20 août 2026, repris le 12 septembre)

**Depuis le 12 septembre 2026, le refus est l'écran principal** (`ARCHITECTURE.md`
§337) : la base range la CLÉ du refus (`diagnostics.refus`, migration 0087) et
l'écran compose phrase et geste depuis les listes fermées de
`src/lib/diagnostic-vegetal.ts` — `MOTIFS_REFUS`, `GESTE_APRES_REFUS`. Ajouter
un refus, c'est donc trois gestes : la clé et sa phrase, son geste (ou `null`,
décidé), et la contrainte `diagnostics_refus_ck` de la base. Le mot du
fournisseur vit dans `panne`, jamais dans `refus`. « Vu sur la photo » vient de
`decrireObservation` : quatre `Record` sur le vocabulaire — un mot sans libellé
ne compile pas — et l'essence est `taxons.nom_commun`, jamais le `nom_commun`
du modèle. « Réessayer » (`reprendreAnalyseAction`) ne vaut que pour `echoue`.

**Le module est complet ; sa base est presque vide, et c'est le bon état.**
Trois fiches réelles au 20 août 2026 (fomès des résineux, les deux anthracnoses)
sur ~50 visées. Hors de ce périmètre, l'écran répond « je ne peux pas
confirmer » — **rien n'est cassé** : les fiches se recopient de sources
officielles, jamais inventées, et c'est une règle du patron
(`ARCHITECTURE.md` §135.10).

**Pour voir le parcours fonctionner ici**, chargez les fixtures d'essai :

```bash
source scripts/monter-base-locale.sh
DATABASE_URL="$DATABASE_ADMIN_URL" npx tsx scripts/importer-fiches-phyto.ts donnees/phyto/fixtures --fixtures
```

Elles ne sortiront **que** si `ATLAS_FIXTURES_PHYTO=1` est posé dans le
processus qui lit — c'est une double garde délibérée. Sans elle, la lecture les
filtre, exactement comme en production.

**Six pièges, dans l'ordre où on les rencontre :**

1. **L'import exige le rôle PROPRIÉTAIRE.** `atlas_app` n'a que `SELECT` sur la
   base phytosanitaire (migration 0056). Le script le vérifie et le dit ; sans
   ce contrôle, l'erreur tomberait au milieu de l'import.
2. **Une lecture SQL brute d'une table à RLS rend ZÉRO ligne sans contexte**, et
   *silencieusement*. Trois cas de `test-diagnostic-base.ts` en sont morts avant
   d'être corrigés : ils lisaient `0` et concluaient « rien n'a été écrit » alors
   que tout l'était. Employez `withEntreprise`, ou `set_config(..., true)` dans
   une transaction — jamais `pool.query` nu.
3. **Une confusion peut viser une fiche d'un AUTRE fichier**, et c'est le cas
   courant — voir `ARCHITECTURE.md` §136. Deux choses en découlent : le contrôle
   d'import relève les codes de **tous** les lots avant de valider, et les liens
   qui n'ont pas pu être posés sont raccordés à la fin. Ne pas revenir à un
   `INSERT … SELECT` posé dans la foulée : sur une fiche pas encore écrite, il
   n'insère rien **sans se plaindre**, et la relance photo disparaît de l'écran.
4. **L'import n'écrit JAMAIS « validee » directement**, et la contrainte
   `fiches_phyto_integrite_ck` le rend impossible (migration 0057). Une fiche
   entre `en_revue` ; seule la comparaison champ par champ, réussie dans la même
   transaction, la promeut. Si vous ajoutez une colonne à `fiches_phyto`,
   **écrivez-la dans `CHAMPS_SCALAIRES`** (`src/lib/import-fiches-phyto.ts`) :
   la liste est tenue à la main précisément pour qu'un oubli d'`INSERT` ne passe
   pas inaperçu (`ARCHITECTURE.md` §138).
5. **Le moteur exige une essence établie avant de conclure.** Une observation
   sans taxon reconnu, ou avec `certitude: "incertaine"`, ne rend jamais de
   diagnostic — elle demande une photo d'identification, puis refuse. Une suite
   qui construirait une `Observation` sans `essence` obtiendrait donc un
   `complement` là où elle attend une conclusion, et cela n'a rien à voir avec ce
   qu'elle croit éprouver.
6. **Le vocabulaire est PARTAGÉ** entre les fiches et la consigne du modèle
   (`src/lib/diagnostic-vegetal.ts`). Ajouter un mot d'un seul côté ne produit
   aucune erreur : simplement une fiche qui ne sort plus jamais. Deux contrôles
   l'attrapent — `verifierVocabulaire()` à l'import, et une suite qui vérifie
   que chaque mot figure bien dans la consigne.

**Où sont les choses :**

| | |
|---|---|
| Règles pures (score, arbitrage, confiance, mentions) | `src/lib/diagnostic-vegetal.ts` |
| Appel au modèle + lecture de sa réponse | `src/server/diagnostic/observation.ts` |
| Orchestration | `src/server/diagnostic/moteur.ts` |
| Base commune (lecture seule) | `src/server/repositories/fiches-phyto.ts` |
| Diagnostics (RLS) | `src/server/repositories/diagnostics.ts` |
| EXIF, conservation, import | `src/lib/exif.ts`, `retention-diagnostic.ts`, `import-fiches-phyto.ts` |
| Écrans | `src/app/paysage/diagnostic/` |

**Ce qui n'a PAS été vérifié, et doit s'écrire ainsi :** l'appel réel au
fournisseur de vision, **depuis cet environnement-ci** — il n'y a pas de clé sur
le poste de l'agent, comme pour la lecture des tickets de gazole. Tout le reste
l'a été.

**Attention à ne pas en tirer la mauvaise conclusion :** chez lui, les clés sont
posées et l'IA tourne (`CLAUDE.md` §1 ter). Ce qui manque ici est un moyen de
mesure, pas une fonctionnalité — et cela se joue sur son espace.

---


## La recherche de clients est CODÉE (20 août 2026)

Sa demande du matin : *« il faut une barre de recherche où je peux taper le nom
d'un client »*. Faite, éprouvée, sur `main`. La règle est dans
`src/lib/recherche-client.ts` et l'écran ne la refait pas — un contrôle le
vérifie en lisant le fichier de l'écran.

**Le piège, et il ressort d'une capture, pas d'une suite :** `type="search"`
fait poser au navigateur une croix d'effacement **bleu vif**, seule tache de
couleur de l'écran. Ne pas remettre `type="search"` en croyant bien faire —
`ARCHITECTURE.md` §134.

## ⏸ « TROP DE MOTS » — mesuré le 19 août, il n'a pas encore répondu

**Sa plainte, et c'est la troisième :** *« il y a beaucoup trop de mots dans
tous les sens […] des entrepreneurs qui n'ont pas de temps […] il y a des
boomers dessus »*. Le 11 et le 17 août, la même chose avait été dite et un écran
avait été corrigé au jugé ; la gêne est revenue ailleurs à chaque fois.

**Ce qui existe :** `appli/moins-de-mots.html` — **Atlas dépouillé, qui se
sert** : la barre du bas marche, « Créer un devis » ouvre la fiche, les champs
se remplissent au clavier, le devis part. Un bouton « Avant » remet l'écran
d'aujourd'hui. Sans une ligne de JavaScript. Liée depuis `appli/essais.html`.
`docs/QUESTIONS.md` §23.

**⚠ DEUX VERSIONS ONT ÉTÉ REFUSÉES AVANT CELLE-LÀ.** *« Je t'ai dit de rien
coder »* — la première portait deux scripts autour de la maquette ; une demande
de maquette n'autorise pas l'outillage qui va avec, même hors de `src/`. Puis
*« une maquette dynamique QUE JE PUISSE UTILISER »* — la deuxième était une
planche avant/après à REGARDER. **Une maquette, ici, est un bout d'application
qui marche**, pas une présentation de ce qu'elle serait. Les autres essayables
de `appli/` le sont déjà : s'en inspirer.

**Fusionné sur `main` le 19 août 2026.** Il avait d'abord répondu non, puis
demandé : *« si tu fusionnes, l'application actuelle ne sera plus ? »*. **Poser
la question de la fusion sans dire ce qu'elle change chez lui, c'est lui faire
porter un risque qu'il ne peut pas évaluer.** La réponse — zéro fichier de
`src/` touché, une page de plus dans `appli/` — a suffi. À dire d'emblée la
prochaine fois.

**CE QU'ON ATTEND DE LUI, et rien ne se code avant :** la planche 82 lui
va-t-elle ? (`CLAUDE.md` §3 bis.)

**LA CHOSE À NE PAS OUBLIER SI L'ON REPREND CE SUJET.** Corriger trois écrans de
plus ne réglera rien — ce serait la quatrième fois. Ce qui manque, c'est **un
contrôle qui compte les mots de chaque écran et rougit quand un écran en
gagne**. Sans lui, l'application regrossira, parce que chaque décision juste
ajoute une ligne et que personne n'en retire jamais.

## Le plan DESSINÉ attend sa validation — 21 août 2026

**`appli/arrosage-plan.html`** : son croquis (pelouse en L, 176 m²), le plan à
ses cotes, 13 arroseurs, 3 réseaux de couleurs sous 1,80 m³/h.
**NE RIEN CODER dans l'application avant sa réponse** — c'est sa consigne
explicite : *« je veux d'abord voir, analyser, et une fois que j'aurai validé,
on pourra commencer à coder »*. Ce qui attend sa décision est dans `TODO.md`,
§« Le plan DESSINÉ ».

**Le contrôle recalcule le plan, il ne regarde pas une mise en page** : surface
relue depuis le polygone, couverture maillée tous les 50 cm (un trou = une tache
jaune en juillet), débit par voie, métrés mesurés sur le tracé, et **aucun nom de
réseau répété ni coupé** — le défaut exact de sa capture.

**Son adresse directe** (jamais via `essais.html`, sa demande du 20 août) :
`https://florianmarrins0978-svg.github.io/Atlas-app/arrosage-plan.html`

## L'arrosage est DANS l'application — 20 août 2026 au soir

**AUCUN ÉCRAN NE FORCE L'APPAREIL PHOTO** (21 août) : `capture="environment"`
est retiré du croquis d'arrosage et du diagnostic végétal. Sa règle : *« soit je
peux mettre une photo de ma bibliothèque, soit prendre une photo »*. Le retirer
ne coûte rien, le garder interdit la photo prise la veille. Deux contrôles le
tiennent, et celui du diagnostic — qui réclamait l'inverse — a été retourné.

**LA CLÉ D'IA : IL A EU RAISON TROIS FOIS, ET LE DÉPÔT AVAIT TORT.** *« Les clés
sont posées, elles fonctionnent pour la rédaction du devis. Utilise-la. »*
L'écran demandait « une clé existe-t-elle ? » au lieu de « celui qui va LIRE
l'image a-t-il la sienne ? ». Deux questions différentes depuis que
`VISION_PROVIDER` existe. Conséquences trouvées en tirant le fil :

- `lireCroquis` appelait `getFournisseurLLM()` — celui qui RÉDIGE — alors que
  `getFournisseurVision()` existait pour ça. **Silencieux.**
- `etatVision` (`src/lib/etat-ia.ts`) tranche désormais, et son motif est celui
  que l'écran affiche : jamais deux façons de dire la même règle.
- **`npm run verifier:croquis`** dessine un croquis, le photographie et le fait
  lire pour de bon. À jouer **depuis son espace**, où ses clés sont posées :
  ici, la commande refuse de rendre un vert et nomme ce qui manque.

**SES SEUILS, ET ILS DIFFÈRENT SELON LE PIQUAGE** (21 août) : compteur → 3 bar ;
seau seul → **2,5 bar** (`BAR_SUPPOSE_AU_SEAU`), parce qu'à un robinet rien ne
garantit le Ø25 ; kit à 2,5 ou 3 bar → impeccable, aucune réserve. Le seuil est
atteint **à** 2,5, pas dépassé.

**QUATRE CORRECTIONS DE SA PART LE MÊME SOIR, et la première est une leçon.**

1. **La photo ne partait pas.** Le bouton ouvrait l'appareil, rien ne soumettait
   ensuite. **La suite ne l'avait pas vu parce qu'elle ne posait jamais de
   photo.** Devant un geste, éprouver le geste ENTIER — pas ses pièces.
2. **Rien ne s'affiche au compteur.** En Ø25 après compteur, on a au moins 3 bar
   en dynamique comme en statique : *« tu sais d'office que tu es bien »*. Donc
   ni mesure demandée, **ni réserve écrite** — un avertissement inutile
   s'apprend à être ignoré.
3. **La pression utile est la DYNAMIQUE, buse taille 5.** La statique, robinet
   fermé, est toujours flatteuse.
4. **Deux libellés :** pas de piquage sur pompe ; « Robinet de jardin » et non
   « Ailleurs (…) », qui se coupait dans le menu à 390 px.

5. **Le kit porte les DEUX pressions, et le seuil est 2,5 bar.** *« Kit de
   mesure débit/pression avec buse taille 5, nb de bar statique, nb de bar
   dynamique. Si il y a 2,5 bar, 3 bar en dynamique, alors c'est parfait. »*
   `BAR_MINIMUM_DYNAMIQUE = 2,5` dans `src/lib/arrosage/mesure-debit.ts`.
   La statique n'est pas décorative : **l'écart** entre les deux (> 1,5 bar)
   accuse une conduite trop maigre — c'est le réseau qu'on retaille, pas la
   pression qu'on force. Les deux réserves s'empilent quand les deux sont vraies.

6. **Le seau et le kit sont DEUX encarts** (21 août) — *« la mesure au seau ne
   doit pas rentrer dans le kit débit/pression »*. Deux gestes, deux outils,
   deux fiabilités ; le seau porte sous son champ une mention qui **déconseille**
   et désigne le kit — une simple nuance (« peu précis ») se franchit sans y
   penser, il l'a fait retirer pour cela. `data-atlas="seau"` et `data-atlas="kit"` tiennent la RÈGLE — ni
   l'ordre des blocs, ni leurs titres exacts.

**LA RÈGLE À NE PAS PERDRE :** la pression **ne donne pas** le débit. Deux
robinets à 3 bar délivrent l'un 1 m³/h, l'autre 3.
`src/lib/arrosage/mesure-debit.ts` en fait une règle pure : mesure au seau, ou
estimation **signalée**, ou refus. Jamais un chiffre supposé qui se présente
comme mesuré.



*« Code le tout dans l'appli. »* `/paysage/arrosage` : le piquage, la mesure au
seau, le croquis photographié — puis le plan et le détail des pièces. L'écran
Paysage n'ouvre plus de page extérieure.

**TROIS PIÈGES À CONNAÎTRE AVANT D'Y TOUCHER :**

1. **`src/lib/arrosage/calcul.js` est une copie octet pour octet de
   `appli/arrosage-calcul.js`.** Une correction se porte **des deux côtés** —
   `scripts/verifier-arrosage-une-seule-source.mjs` refuse qu'elles divergent.
2. **Aucune fonction NOMMÉE dans un `page.evaluate`.** Le compilateur y injecte
   un helper `__name` qui n'existe pas dans le navigateur : l'évaluation tombe
   sur « __name is not defined », et la panne n'a rien à voir avec l'écran.
3. **`innerText`, jamais `textContent`, pour compter ce qui est à l'écran.** Le
   second rend tout le document, menus repliés compris : il annonçait 270 mots
   là où l'écran en montre 21.

**Ce qui est à lui, et qui reste ouvert :** le **reste dû** revient-il sur la
fiche d'un client ? Il est parti avec « tout le reste » le 20 août.

## Deux maquettes attendent sa réponse — 20 août 2026

- **`appli/arrosage-simple.html`** : la maquette qui a servi à l'arrêter.
  **Codée depuis** — voir la section ci-dessus. Le débit a été remis, sur sa
  décision. `appli/arrosage.html` (l'ancienne page) n'a pas été touchée.
- **`appli/fiche-client.html`** : la fiche client refondue, **déjà codée**.
  Reste ouvert : le **reste dû** revient-il sur cet écran ?

**Il ne veut plus passer par `essais.html`** — *« arrête de me le mettre dans
Atlas app essai »*. Lui donner **l'adresse directe** de la page :
`https://florianmarrins0978-svg.github.io/Atlas-app/<page>.html`

`arrosage-simple.html` n'est donc liée nulle part : elle figure **nommément**
dans la liste vérifiée de `pages.yml`, sans quoi la liste déduite d'`essais.html`
ne la verrait pas et on lui donnerait une adresse non éprouvée.

## La fiche client est refondue, et le troisième PDF existe — 20 août 2026

**Ses trois décisions, le 20 août :** une **colonne Facture** en plus des deux
premières, le **PDF de fiche de chantier** fabriqué pour de bon, et *« on va
modifier la vraie application »* — le feu vert pour coder.

**Ce qui est fait et poussé :** `src/app/clients/[id]/page.tsx` (dernière
prestation en titre noir gras, trois colonnes de PDF du plus récent au plus
ancien, le reste retiré), `src/server/pdf/fiche-chantier-pdf.ts`,
`/api/chantiers/[chantierId]/fiche/pdf`, `src/lib/documents-du-client.ts` (la
règle de tri, une seule pour les trois colonnes).

**Ce qui reste ouvert, et qui est à lui :**

- **Le reste dû ne figure plus sur la fiche d'un client.** Il se regarde dans
  Terminés → En attente de paiement. La maquette lui demande s'il le veut ici
  aussi ; il n'a pas répondu.
- **On n'ouvre plus un chantier depuis un client** — on ouvre sa fiche en PDF.
  Il a été prévenu et a tranché, mais c'est le genre de perte qui se sent à
  l'usage, pas à la lecture.
- **La fiche de chantier ne s'ENVOIE pas encore.** Elle se télécharge. Le jour
  où elle partira chez un client, il faudra la **figer** comme le devis et la
  facture : ce qui est parti ne se réécrit pas. C'est écrit dans la route.

**Et il ne veut plus passer par `essais.html` pour ses maquettes** — lui donner
l'adresse directe de la page.

## ⏸ « TROP DE MOTS » — mesuré le 19 août, il n'a pas encore répondu

**Sa plainte, et c'est la troisième :** *« il y a beaucoup trop de mots dans
tous les sens […] des entrepreneurs qui n'ont pas de temps […] il y a des
boomers dessus »*. Le 11 et le 17 août, la même chose avait été dite et un écran
avait été corrigé au jugé ; la gêne est revenue ailleurs à chaque fois.

**Ce qui existe :** `appli/moins-de-mots.html` — **Atlas dépouillé, qui se
sert** : la barre du bas marche, « Créer un devis » ouvre la fiche, les champs
se remplissent au clavier, le devis part. Un bouton « Avant » remet l'écran
d'aujourd'hui. Sans une ligne de JavaScript. Liée depuis `appli/essais.html`.
`docs/QUESTIONS.md` §23.

**⚠ DEUX VERSIONS ONT ÉTÉ REFUSÉES AVANT CELLE-LÀ.** *« Je t'ai dit de rien
coder »* — la première portait deux scripts autour de la maquette ; une demande
de maquette n'autorise pas l'outillage qui va avec, même hors de `src/`. Puis
*« une maquette dynamique QUE JE PUISSE UTILISER »* — la deuxième était une
planche avant/après à REGARDER. **Une maquette, ici, est un bout d'application
qui marche**, pas une présentation de ce qu'elle serait. Les autres essayables
de `appli/` le sont déjà : s'en inspirer.

**Fusionné sur `main` le 19 août 2026.** Il avait d'abord répondu non, puis
demandé : *« si tu fusionnes, l'application actuelle ne sera plus ? »*. **Poser
la question de la fusion sans dire ce qu'elle change chez lui, c'est lui faire
porter un risque qu'il ne peut pas évaluer.** La réponse — zéro fichier de
`src/` touché, une page de plus dans `appli/` — a suffi. À dire d'emblée la
prochaine fois.

**CE QU'ON ATTEND DE LUI, et rien ne se code avant :** la planche 82 lui
va-t-elle ? (`CLAUDE.md` §3 bis.)

**LA CHOSE À NE PAS OUBLIER SI L'ON REPREND CE SUJET.** Corriger trois écrans de
plus ne réglera rien — ce serait la quatrième fois. Ce qui manque, c'est **un
contrôle qui compte les mots de chaque écran et rougit quand un écran en
gagne**. Sans lui, l'application regrossira, parce que chaque décision juste
ajoute une ligne et que personne n'en retire jamais.

## ⏸ La fiche client allégée — dessinée le 20 août, il tranche avant qu'on code

**Une réponse à trois questions**, posées dans la maquette
`appli/fiche-client.html` et détaillées en tête de `TODO.md` : fabrique-t-on le
PDF « fiche chantier » (il n'existe pas), où vont les **factures** qui n'ont
plus d'encadré, et perd-on le chemin d'un client vers un chantier.

**Ne rien coder de la fiche client avant sa réponse** (`CLAUDE.md` §3 bis).

**L'adresse qu'on lui a donnée**, et la seule :
`https://florianmarrins0978-svg.github.io/Atlas-app/essais.html`
Toute maquette neuve s'y inscrit — voir `PROJECT_STATE.md`, « Les maquettes
essayables ».

## Ne JAMAIS attendre une publication en interrogeant `github.io`

**Payé le 18 août 2026.** Après une fusion sur `main`, une boucle interrogeait
`https://…github.io/Atlas-app/…` toutes les 30 s pour annoncer la mise en ligne.
Au bout de vingt minutes elle a conclu *« la publication a peut-être échoué »* —
et c'était **faux** : la publication avait réussi onze minutes plus tôt.

Le mandataire réseau de cet environnement **refuse `github.io`**
(`CLAUDE.md` §5). La boucle ne mesurait donc pas le déploiement, elle mesurait
un `CONNECT tunnel failed, response 403` — et rendait `000` à chaque tour. Elle
ne pouvait pas réussir, quel que soit l'état du site. C'est le piège du contrôle
qui mesure zéro, dans sa version la plus traître : il ne rend pas un faux vert,
il rend un faux ROUGE, et l'on part chercher une panne qui n'existe pas.

**Ce qu'on interroge à la place :** l'état du flux `pages.yml`, par l'outil
GitHub (`actions_list`, `list_workflow_runs`) — `conclusion: success` sur le
commit qu'on vient de pousser. C'est l'observable qu'on a vraiment.

**Et la règle générale :** avant d'écrire une boucle d'attente, se demander si
son test peut réussir ici. Un `curl` vers une adresse que le mandataire refuse
n'attend rien — il échoue en boucle.

## Voir la machine du patron sans y avoir accès

**Il n'y a aucun accès, et il ne faut pas en fabriquer un.** La question a été
posée le 12 août 2026 (*« trouve un moyen pour que tu aies accès à mon
espace »*) et tranchée : une boucle qui exécuterait chez lui des ordres lus dans
le dépôt serait une porte dérobée sur une machine portant ses identifiants. Ne
pas la rouvrir en croyant bien faire.

Ce qui existe à la place : **son espace publie son état**, à chaque allumage, sur
une fiche GitHub dont le titre est fixe (`TITRE_FICHE` dans
`scripts/rapporter-espace.mjs`). Elle porte le commit récupéré, le commit
réellement SERVI, l'état des services et la fin du journal de démarrage.

**Si la fiche est introuvable, ne pas conclure qu'il n'a pas redémarré.** Le
12 août 2026 elle est restée vide après deux redémarrages, parce que la
publication passait par `gh` — absent de son conteneur, et impossible à y faire
entrer : tout ce que `devcontainer.json` déclare est posé **à la naissance** de
l'espace, et le sien est plus ancien. Redémarrer récupère le code, jamais les
outils (`ARCHITECTURE.md` §69). La publication passe désormais par l'API avec le
jeton que Codespaces pose dans chaque terminal, donc sans rien à installer — et
`scripts/eprouver-publication-fiche.mjs`, joué en CI, vérifie qu'elle part pour
de bon.

**Devant un « ça ne marche pas », lire cette fiche AVANT de faire taper quoi que
ce soit au patron.** C'est exactement ce qui a coûté quatre allers-retours dans
la nuit du 11 au 12 août : des hypothèses formulées à distance, toutes fausses,
pendant que sa machine savait tout.

**Et une fiche FIGÉE ne veut pas dire « espace arrêté » sur les anciens
espaces.** Défaut trouvé le 16 août 2026 : la publication vivait au bas de la
boucle de `veiller.sh`, qui cesse d'avancer dès qu'elle appelle `npm run banc`
— un appel qui ne rend la main qu'à la mort du serveur suivant. La fiche se
figeait donc **au moment exact où le veilleur se mettait au travail**, et sa
propre règle de lecture (« passé vingt minutes, l'espace est arrêté ») envoyait
rallumer une machine qui tournait. Corrigé : la publication vit dans un
processus séparé. **Mais un espace allumé avant cette correction porte encore
l'ancien veilleur** — devant une fiche figée, regarder le commit qu'elle annonce
avant d'en conclure quoi que ce soit.

Cette phrase-là n'est plus à retenir : `.claude/settings.json` branche
`scripts/rappel-panne.mjs` sur chaque message reçu, et le rappel réapparaît de
lui-même dès qu'il signale une panne — dans cette session comme dans les trois
ou quatre autres qu'il fait tourner en parallèle. Il ajoute du contexte, il ne
bloque rien, et devant le moindre doute il se tait : un rappel qui parle à tort
finit ignoré, et le garde-fou se perd sans bruit.

---

## ⚠ « ELLE NE SE LANCE PLUS » sur une fiche VERTE : regarder le port

**Le 21 août 2026.** Sa fiche disait « le serveur répond », « tout concorde » —
et il ne pouvait pas ouvrir l'application. Un **port privé** donne exactement ce
symptôme : GitHub répond par sa page de connexion à la place d'Atlas, et depuis
un téléphone non connecté il n'y a rien à voir.

La fiche porte désormais une ligne `Port 3000`. **La lire avant toute
hypothèse.** Si elle dit PRIVÉ, le remède est chez lui, en trois clics : onglet
PORTS → clic droit sur 3000 → « Visibilité du port » → « Public ».

Pourquoi ça revient : `devcontainer.json` déclare le port public, mais ce
fichier n'est appliqué qu'à la CRÉATION de l'espace — le sien est plus ancien.
Le geste est rejoué à chaque allumage par `ouvrir-port.sh`, qui a besoin de `gh`,
absent de cette image.

## ⚠ « PAGE BLANCHE » : lire la ligne « Code SERVI » avant tout (16 août 2026)

Sur la fiche, deux lignes ensemble tranchent la question sans hypothèse :

| Ce que la fiche montre | Ce que ça veut dire |
|---|---|
| `Serveur : répond` **+** `Code SERVI : … construction en cours` | **rien à réparer, c'est passager** — le banc compile chaque écran à l'ouverture (30-100 s) et le mandataire de GitHub renonce à 60 s. Recharger une minute plus tard suffit |
| `Code SERVI : … la construction a ÉCHOUÉ` | **ça ne se répare pas tout seul** — le banc restera lent tant que `next build` ne passe pas. Le bloc « Au moment de l'échec » porte l'heure, le disque, la mémoire **et ce que la construction a dit** : lire cette dernière ligne EN PREMIER, c'est elle qui tranche |

**« Another next build process is already running » : ne pas effacer le
verrou.** Le message parle d'une construction « qui n'est pas sortie
proprement », ce qui fait croire à un fichier périmé. **Éprouvé le 16 août
2026 : faux.** Un `lock` posé à la main n'empêche aucune construction — le
verrou est pris auprès du système et relâché par le noyau à la mort du
processus. Quand ce message apparaît, **une construction tourne pour de bon**,
et l'effacer en lancerait une seconde à côté. La vraie cause était ailleurs :
`demarrer.sh` n'incluait pas `build` dans son `pkill`, et orphelinait une
construction à chaque démarrage (`CHANGELOG.md` du 16 août).

**LE MÊME MESSAGE EST REVENU LE 17 AOÛT AU SOIR, et ce n'était pas la même
panne.** *« Même problème qu'hier, l'appli est super lente. »* Le `pkill` du
démarrage tient toujours — mais il ne protège QUE le démarrage. Son espace n'a
que 8 Go (181 Mo libres au moment de la panne) : quand la mémoire manque, le
noyau tue un processus, le banc part, et **sa construction lui survit**. Le
veilleur relance un banc, qui tombe sur le verrou de l'orpheline.

**Ce qui est posé depuis** (`ARCHITECTURE.md` §129) :

- **le banc déloge l'orpheline avant de bâtir** (`scripts/verrou-construction.mjs`)
  — on ne double pas une construction, on retire celle qui n'a plus de
  destinataire : le banc qui aurait basculé dessus est mort ;
- **il réessaie une fois** quand c'est ce refus-là qui a parlé ;
- **le verrou de banc se prend en création exclusive** (`wx`) : deux bancs qui
  démarrent dans la même seconde ne pouvaient PAS se voir — ils repartaient tous
  les deux, avec deux constructions.

**Ce qui reste vrai et ne doit pas être défait :** on n'efface jamais le fichier
`lock`. Tuer le processus, oui ; effacer sa trace, jamais.
| `Serveur : NE RÉPOND PAS`, fiche écrite **à l'allumage** | normal à cet instant, le veilleur relève dans quinze secondes |
| `Serveur : NE RÉPOND PAS`, fiche écrite **par le veilleur** | vraie panne |

Le 16 août au soir, une page blanche a été traitée comme un défaut de produit
pendant une soirée. La page de connexion s'affichait parfaitement sur son commit
exact, et la construction réussissait : il était simplement dans la fenêtre de
construction. `TODO.md` 0 quadragies ter.

---

## ⚠ LE PREMIER RÉFLEXE, DEMANDÉ PAR LE PATRON LE 12 AOÛT 2026

**À faire juste après avoir lu la fiche ci-dessus** : la fiche dit dans quel
état est sa machine, la question ci-dessous dit dans quel état est son onglet.
Les deux se lisent avant la moindre hypothèse, et pour la même raison — regarder
coûte une minute, supposer a coûté deux jours.

> *« Retiens ce problème, et la prochaine fois qu'on a un souci, commence par
> regarder si ce n'est pas ça. »*

**Devant tout défaut qu'il signale et qui ne se reproduit pas ici, la PREMIÈRE
question n'est pas « quel écran ? » mais : SA PAGE A-T-ELLE SURVÉCU À SON
SERVEUR ?**

Son banc redémarre plusieurs fois par soirée — mise à jour automatique, bascule
développement / version bâtie, veilleur qui relève un serveur tombé. Son onglet,
lui, reste ouvert des heures. **Tout ce qui a été fabriqué au moment de la
construction et inscrit dans sa page devient alors périmé sous ses doigts.**

Trois défauts en deux jours, trois symptômes sans rapport apparent, **une seule
racine** — et deux jours perdus à les traiter séparément :

| Ce qu'il voit | Ce qui a vieilli | Où c'est écrit |
|---|---|---|
| « Cette page n'a pas pu s'afficher », et « Réessayer » n'y peut rien | les adresses des morceaux de code | `ARCHITECTURE.md` §63 |
| « L'enregistrement n'a pas pu être transmis » | l'identifiant de l'action serveur | `ARCHITECTURE.md` §65 |
| « Atlas prépare le devis… » sans fin, il recharge et le devis est là | rien — la réponse s'est perdue en route | `CHANGELOG.md` 12 août |

**Ce qu'il faut faire, dans cet ordre :**

1. **Lui demander deux choses**, avant toute hypothèse : *depuis combien de
   temps la page était-elle ouverte ?* et *est-ce qu'un rechargement répare ?*
   Si recharger répare, la cause est ici — inutile de chercher ailleurs.
2. **Reproduire sa séquence, pas la nôtre.** Les suites ouvrent une page et
   agissent dans la seconde ; lui laisse passer du temps.
   `npx tsx scripts/eprouver-page-vieillie.mts` fait exactement cela : ouvrir,
   redémarrer le serveur, agir.
3. **Chercher ce qui est fabriqué à la construction** dans le chemin en cause —
   identifiant d'action serveur, nom de fichier de code, réponse attendue d'un
   aller-retour tenu ouvert.

**La règle qui en découle, et qui vaut d'avance :** tout ce qu'on déclenche
depuis un écran où l'on STATIONNE doit passer par une adresse stable (une URL),
et ne jamais dépendre d'une seule réponse tenue ouverte. Voir `ARCHITECTURE.md`
§65.

---

## ⚠ Plusieurs conversations travaillent sur ce dépôt EN MÊME TEMPS

**Sa décision du 13 août 2026 — ne PAS rejouer la batterie à chaque fusion.**
*« Seulement quand le code touche. »* Un lot déjà éprouvé au vert n'a pas à
repasser soixante suites parce qu'une autre session a poussé du code sans
rapport. Le tableau qui dit ce qui compte comme « ça touche » est dans
`CLAUDE.md` §6 — et **une migration arrivée par la fusion s'applique d'abord**,
sans quoi la batterie rend des dizaines de rouges qui n'accusent que la base.

**Ce que ça ne relâche pas** : la batterie complète reste obligatoire avant la
PREMIÈRE poussée d'un lot, sur son propre code.


**Dit par le patron le 11 août 2026 :** *« sur d'autres sessions, je demande de
faire d'autres corrections. »* Ce n'est donc pas une hypothèse : `main` bouge
pendant qu'on travaille, et il a bougé de trois commits en une après-midi.

Trois conséquences, à appliquer sans y réfléchir :

1. **Avant de fusionner, ramener `main` chez soi et REJOUER la batterie.**
   Fusionner sans cela livre un mélange que personne n'a éprouvé : chaque côté
   était vert seul, ce qui ne dit rien de leur somme.
2. **Attendre des conflits dans les six fichiers de mémoire, et les garder tous
   les deux.** `ARCHITECTURE.md`, `CHANGELOG.md` et `TODO.md` conflictent à
   chaque fois — les deux sessions écrivent à la suite. Renuméroter sa propre
   section (celle qui est déjà sur `main` garde son numéro) et **corriger les
   renvois « §NN » des autres fichiers**, sinon ils désignent le travail de
   quelqu'un d'autre.
3. **Si deux sessions touchent le même écran, regarder avant de fusionner.**
   Ici, la session voisine a bâti PAR-DESSUS le travail de la fiche chantier,
   pas à la place — mais rien ne le garantissait, et chacune était verte de son
   côté. Deux verts ne font pas un vert.

Ne jamais forcer une poussée : ce serait effacer le travail d'une autre
conversation, sans qu'elle en sache rien.

---

## En trois phrases

Atlas est un agent au service de l'artisan patron : il prépare les devis, les
envoie au client avec une proposition de date, recueille la réponse, planifie le
chantier, construit la facture à la fin et tient le relevé de TVA. Le parcours
complet est décrit dans **`docs/AGENT.md`** — c'est la référence du produit, à
lire avant toute décision de conception. Le socle technique est une application
Next.js avec PostgreSQL, isolée par entreprise via *row level security*.

## ⚠ À RESSORTIR AU PATRON quand le sujet arrive

**Sa consigne du 9 août 2026, à propos de la validation Google :** *« quand on
sera arrivé à la partie commercialisation, je veux que tu me le ressortes
automatiquement parce que je ne vais pas m'en souvenir. »*

Ce bloc est le mécanisme. Il est **en tête de ce fichier**, que `CLAUDE.md` §1
fait lire au début de **chaque** conversation. Ne pas le déplacer plus bas, ne
pas le résumer : il n'a de valeur que s'il est impossible à manquer.

**La règle : dès qu'un des déclencheurs ci-dessous apparaît dans la
conversation, le point correspondant se dit AVANT de répondre au reste.** Le
patron n'a pas à s'en souvenir — c'est le rôle de ce fichier, et sa défaillance
serait une défaillance du dépôt.

| Si le patron parle de… | Lui ressortir |
|---|---|
| **commercialiser, vendre, premiers clients payants, lancement, mise sur le marché, plusieurs artisans** | **La validation de l'application par Google** (`docs/A-FAIRE.md` §8). Sans elle, l'agenda ne fonctionne que pour **une centaine de comptes inscrits à la main** — et le mur arrive d'un coup, sans prévenir. La vérification demande un domaine, une politique de confidentialité **publiée**, une page d'accueil, une vidéo, et **plusieurs semaines**. Le délai ne se rattrape pas : la demande se lance bien avant la date de vente. Détail complet dans `docs/QUESTIONS.md` §12 |
| **« avant il y avait… », « où c'est passé ? », « je ne retrouve plus… »** | **NE PAS DEVINER : fouiller l'historique AVANT de répondre**, et lui rendre la liste des candidats plutôt qu'une hypothèse. Le 15 août 2026 — *« avant il y avait le Nombre de jour en doré »* —, la fouille a rendu trois choses différentes, dont **une qui n'a jamais été codée** : une ligne dorée de la maquette 51, qu'il avait manipulée la veille. Répondre de mémoire aurait fait coder ce qui existait déjà ailleurs. Et **penser d'abord aux maquettes qu'on lui a envoyées** : il les essaie en vrai, elles ressemblent à l'application, et rien ne les en distingue sur son téléphone (`TODO.md` §0 novemvicies quinquies) |

Un point traité ici se **barre** avec sa date plutôt qu'il ne se supprime :
savoir qu'il a été dit évite de le redire, et savoir quand évite de croire qu'il
est encore valable.

---

## Le piège du 12 août : à jour, et pourtant vieux

**Le patron envoie une capture de l'écran de création. C'est celui d'AVANT** —
bouton pleine largeur, lien en capitales, phrase de pied. Tout ce qui a été
livré la veille est invisible chez lui.

**La cause n'est ni son téléphone ni un cache.** `.devcontainer/mettre-a-jour.sh`
récupère **la branche sur laquelle l'espace se trouve déjà** :

```sh
BRANCHE="$(git rev-parse --abbrev-ref HEAD)"
git fetch --quiet origin "$BRANCHE"
```

Le travail était sur `claude/new-session-a1l4v9` ; son espace est ailleurs. La
mise à jour fonctionne donc parfaitement, **et rend « à jour »** — sur une
branche qui ne recevra jamais ce travail. C'est exactement la classe de
malentendus que « Chercher les dernières corrections » existait pour éteindre
(voir l'en-tête de `BoutonMiseAJour.tsx`, trois soirées perdues), revenue par une
autre porte : ce n'est plus le code qui est vieux, c'est la BRANCHE qui n'est pas
la bonne.

**Ce qu'il faut faire avant de livrer quoi que ce soit à essayer :**

1. **Vérifier où est son espace.** Une capture de l'écran Réglages donne la
   version (`versionExecutee`) — mais **pas la branche**. C'est le trou : une
   capture ne peut pas répondre à « suis-je sur la bonne branche ? ». Poser le
   nom de la branche à côté de la version fermerait ce trou définitivement.
2. **Ne jamais dire « c'est livré » sans dire OÙ.** Une branche poussée n'est pas
   une application mise à jour. Tant que le travail n'est pas sur la branche que
   son espace suit, il n'existe pas pour lui.

## Le 12 août : deux défauts sur une seule capture

**« Je ne peux pas envoyer mon devis, ni par SMS ni par mail. »** La feuille
d'envoi affichait *« Stockage local sélectionné en production — configuration
refusée »*. `src/server/storage/index.ts` ne regardait que `NODE_ENV`, alors que
le banc **sert une version bâtie** et que `next start` impose
`NODE_ENV=production` sans rien déployer. La configuration connaissait la
distinction (`bancDEssai`) ; cette barrière-là l'ignorait.

**La leçon, plus large que le correctif :** son commentaire affirmait « le module
d'environnement refuse déjà… », ce qui était FAUX sur le banc. Une barrière qui
se croit redondante et ne l'est plus est invisible — personne ne relit une
duplication supposée fidèle. `CLAUDE.md` §3 : jamais de règle dupliquée.

**« Le bouton, ce n'est pas le même. »** La feuille d'envoi dessinait son bouton
à la main. **Une action principale dessinée sur place échappe à toute décision
d'ensemble.** Avant de dire « le bouton est partout », chercher les boutons
peints à la main :

```sh
grep -rn "backgroundColor: colors.rust" src/app src/components --include="*.tsx"
```

**Et le trou du script de capture :** `capture-bouton-partout.mjs` parcourt des
ADRESSES. Une feuille qui monte sur un geste n'en a pas — elle était donc hors
de son champ, et le compte « dix-sept écrans » ne comptait que ce qu'il savait
atteindre. Les conversions restantes sont listées dans `TODO.md` §0 octies, non
faites d'office : sa règle est *« montre-moi avant de faire »*.

## Tous les boutons sont arrondis (12 août)

Seize boutons dessinés à la main portaient encore un rayon de 4 px. **Seul le
rayon a changé** — deux d'entre eux sont des `type="submit"` (connexion,
documents légaux) et `PrimaryButton` impose `type="button"` : les y faire passer
casserait leur formulaire, en silence.

`scripts/test-boutons-arrondis.ts` garde la forme et nomme le coupable. Il porte
un témoin : un motif devenu aveugle passerait au vert sur une application
entièrement carrée.

**Et une trouvaille, non traitée :** l'écran de connexion est le seul resté dans
l'ancienne identité — terre cuite `#B5502F` écrite en dur, carte blanche, aucune
serif. C'est le premier écran qu'il voit. `TODO.md` §0 nonies.

## La porte est refaite (12 août) — et deux pièges à connaître

`src/app/login/page.tsx` porte ses trois choix : ligne d'imprimé, sceau à la
**rose des vents**, et **le tour** pendant la vérification. `ARCHITECTURE.md` §71.

**Piège A — le serveur de développement n'hydrate pas cet écran, ICI.** Sa
liaison de rechargement à chaud est refusée par le mandataire réseau, le
formulaire part en HTML pur, la page se recharge et **tout champ redevient vide
quel que soit le code**. Quatre correctifs justes ont été déclarés morts pour
cette raison. Avant d'accuser le code : mesurer sur la version BÂTIE
(`npm run banc`), pas sur `next dev`. `test-porte-e2e.ts` compte désormais les
navigations complètes et annonce « non concluant » plutôt que rouge.

**Piège B — React remet le formulaire à zéro APRÈS le rendu qui suit l'action.**
Ni un champ contrôlé, ni un effet, ni `defaultValue` ne font survivre une valeur
à cette remise. Ce qui tient : une `ref` qui met la valeur par défaut à jour
**et** une `key` qui remonte le champ à chaque envoi. Ne pas « simplifier » l'un
des deux.

## Mon compte et Connexion : CODÉS le 14 août — trois pièges

Dix rubriques sur treize sont codées. Ce lot a ouvert les deux dernières
(`ARCHITECTURE.md` §107), et il laisse trois choses à ne pas découvrir à froid :

1. **`src/server/repositories/compte.ts` n'appelle PAS `withEntreprise`**, contre
   la règle de `CLAUDE.md` §3. `users` est la seule table sans RLS : elle ne
   porte pas d'`entreprise_id`. Ce qui protège à la place, c'est que chaque
   requête est bornée par `ctx.utilisateurId` — **un `where` oublié changerait le
   mot de passe de tout le monde, et rien d'autre ne le verrait**.
   `scripts/test-compte-db.ts` monte deux comptes exprès pour ça.
2. **« Me déconnecter partout » se fait dans `getCurrentCtx`**, pas dans le
   middleware (Edge, pas de base). Il compare `session.user.emisLe` — recopié de
   `token.iat` par `auth.config.ts` — à `users.jetons_valides_depuis`. Un jeton
   **sans** `iat` passe : refuser par défaut aurait déconnecté tout le monde au
   déploiement.
3. **La suite navigateur ne change JAMAIS le mot de passe de démonstration.**
   Il sert aux 75 suites de la batterie : le changer fermerait la porte à toutes
   les suivantes, et l'échec accuserait la page de connexion.

## Les treize rubriques ont toutes leur planche (14 août)

`maquettes/atlas-reglages-moi.html` a fermé la série : **Mon compte** et
**Connexion** étaient les deux dernières jamais dessinées. Huit rubriques sont
codées, cinq attendent.

**La planche pose DEUX QUESTIONS, et il faut les lui poser avant de coder** —
parce que le sommaire promet deux choses qui n'existent nulle part :

| La promesse du sommaire | Ce que la base porte vraiment |
|---|---|
| « Nom, e-mail et **téléphone** » | `users` : `email`, `nom`, `image`, `password_hash`. **Pas de téléphone**, et rien ne l'appellerait — ni SMS ni e-mail sortant (tranché le 4 août) |
| « Mot de passe et **appareils** » | `src/auth.ts` : `session: {strategy: "jwt"}`. **Aucune session en base**, donc rien à lister — il faudrait l'écrire |

**Ne pas dessiner d'appareils plausibles en attendant sa réponse.** « iPhone ·
Mantes-la-Jolie · il y a 2 h » se valide en dix secondes, et le défaut
n'apparaît qu'au moment de coder. Le contrôle de la planche le refuse
explicitement, et il sait rougir.

Le détail, les deux réponses possibles et leur coût sont dans `TODO.md`
§0 octovicies.

## Les réglages : le PLAN posé, les rubriques EN ATTENTE (13 août)

`maquettes/atlas-reglages-plan.html` — quatre écrans : les réglages vus par le
**patron**, par le **commercial**, par le **salarié**, et **l'interrupteur**.
Contrôlé par `maquettes/verifier-atlas-reglages-plan.mjs`, branché dans
`npm run verifier:maquette`. **Rien dans `src/`** — sa règle du 11 août.

**Ce que ce lot tranche, et qui vaut pour les neuf rubriques suivantes :** les
deux ensembles « Moi » / « Mon entreprise » ; le fait qu'une rubrique interdite
soit **absente** et non masquée ; et la liste de ce qui n'aura **jamais**
d'interrupteur (mentions légales de la facture, identité de l'émetteur,
numérotation continue, conservation légale).

**Trois choses à ne pas croire acquises :**

1. **Le rôle « commercial » n'existe nulle part** — ni en base
   (`membres_entreprise.role` : `proprietaire` | `membre`), ni dans
   `docs/QUESTIONS.md` §10, qui connaît l'éditeur, le patron et le salarié.
   Il est dessiné pour être tranché.
2. **Le cloisonnement par rôle n'est pas codé.** Ne pas conclure de la maquette
   qu'un salarié ne voit pas les prix : `QUESTIONS.md` §10 exige que la donnée
   ne SORTE pas du serveur, et rien de tel n'est en place aujourd'hui.
3. **Le logo existe depuis le 24 août 2026** — `document-commun.ts` le pose
   au-dessus du nom (`imageDuLogo`), et l'écran de rédaction aussi depuis le
   25 (`ARCHITECTURE.md` §173). Cette ligne affirmait le contraire : elle a été
   corrigée le 25 août, elle envoyait chercher au mauvais endroit.
   Ce qui reste vrai : remplacer le devis entier par un **modèle importé** n'est
   pas possible sans perdre les totaux, la TVA et la numérotation — à dire avant
   d'y revenir.

   **Les conditions, elles, se règlent depuis le 14 août 2026**
   (`ARCHITECTURE.md` §102) : « 30 jours » n'est plus en dur dans
   `devis-pdf.ts`, il vient de la rubrique « Devis & factures » et se **fige**
   dans `devis.validite_jours` à la création — corriger le réglage ne réécrit
   pas un devis déjà parti. **Attention : seule la validité atteint le PDF.**
   L'acompte, le délai, les moyens de paiement, le rappel des pénalités et le
   texte de pied sont enregistrés et montrés en aperçu, mais ne s'impriment pas
   encore (`TODO.md` §0 quinvicies bis). Les mentions légales de la FACTURE
   restent scellées en dur dans `src/lib/mention-de-la-facture.ts`, et c'est délibéré.

**⚠ LE PREMIER JOUR D'UN ARTISAN N'A JAMAIS ÉTÉ VU.** Sa remarque du 13 août :
*« quand l'application sera commercialisée, le devis sera vierge, et c'est avec
ces informations-là qu'il devra se remplir automatiquement ».* Ne pas la sous-
estimer : `seed.ts` pose une entreprise **complète** (« Atelier Démo », SIRET,
IBAN), donc tout ce qui est éprouvé ici et sur son banc part d'un état rempli.
Or **il n'existe aucun parcours d'inscription**, **l'identité ne se saisit que
dans le devis écrit à la main**, et **rien ne la vérifie avant l'envoi**. Le
premier devis d'un vrai artisan partirait sans SIRET ni IBAN, sans un mot. Le
détail des six faits est dans `ARCHITECTURE.md` §87, la liste de travail dans
`TODO.md` §0 tricies.

**La saisie de « Mon entreprise » a été refaite le 14 août 2026**
(`ARCHITECTURE.md` §99) : adresse qui propose, téléphone à drapeau, forme
juridique en liste, bouton d'enregistrement. **Trois choses à ne pas casser :**

1. **`src/lib/telephone.ts` définit la découpe SANS le zéro de tête.** Le
   national le recolle au premier groupe, l'international ne le met pas — c'est
   ce qui rend le numéro joignable depuis l'étranger. Deux tables auraient
   divergé.
2. **Rien n'a changé en base.** Le numéro reste rangé tel qu'il s'écrit, et
   l'indicatif se relit de la valeur. Ne pas ajouter de colonne « pays ».
3. **Le bouton d'enregistrement ne remplace pas l'écriture automatique**, il la
   dit. Les champs s'écrivent toujours seuls en quittant la ligne.

**Le blocage de l'envoi sans SIRET a été codé PUIS RETIRÉ le 14 août 2026**
(`ARCHITECTURE.md` §97). Le patron l'avait choisi le matin, planche en main ; en
voyant l'écran il a tranché l'inverse : *« rien de plus, rien de moins »* — les
réglages alimentent le devis, ils ne commandent pas l'écran d'envoi.

**Ne pas le recoder en croyant réparer un oubli.** Aujourd'hui un devis part
sans SIRET si le patron n'en a pas saisi, et rien ne l'en avertit : c'est un
risque qu'il assume, l'argument lui ayant été donné.

**Ce qu'il voulait, en revanche, existe déjà** : `getOuCreerDevisBrouillon`
recopie l'entreprise dans le devis, et un brouillon rafraîchit sa copie à chaque
ouverture — un SIRET saisi ce soir apparaît dès qu'on rouvre le devis.

**Les réglages ont été REFONDUS le 14 août 2026** (`ARCHITECTURE.md` §96), à sa
demande : *« je veux que tu recrées entièrement la page de réglage »*. L'écran
est devenu un **sommaire** de treize rubriques en deux ensembles, et tout ce qui
s'y empilait est parti dans sa rubrique. **Quatre choses à savoir avant d'y
toucher :**

1. **Les adresses ont bougé.** Les tarifs sont sur `/reglages/tarifs`, les
   équipes du planning sur `/reglages/planning`, l'IA sur `/reglages/ia`, les
   données sur `/reglages/donnees`, et la périodicité de TVA a rejoint le régime
   sur `/reglages/identite`. Cinq suites navigateur ont dû être redirigées.
2. **La liste vit dans `src/lib/rubriques-reglages.ts`**, pas dans l'écran. Y
   ajouter une rubrique la fait apparaître ; changer son rôle change ce que le
   serveur rend. Ne pas dupliquer cette liste ailleurs.
3. **C'est le premier écran où `getRole` décide de ce qui est RENDU**, et cela
   ne vaut QUE pour les réglages : chantiers, devis et factures montrent encore
   tous les montants à un membre. Ne pas lire ce lot comme si le cloisonnement
   était fait.
4. **Six rubriques sont marquées « Bientôt »** et ne sont pas des liens : mon
   compte, notifications, connexion, apparence, l'équipe au sens des comptes, et
   « Devis & factures ». Leur donner un `href` suffit à les ouvrir.

**Le sommaire lui-même, dessiné le 14 août** — et il vient d'une planche que le
patron a envoyée sans qu'on la demande, noir et or, avec ce seul mot : « c'est
ça que je voulais ! ». `maquettes/atlas-reglages-sommaire.html`,
`ARCHITECTURE.md` §95. **Trois choses à ne pas rater si l'on reprend ce sujet
à froid :**

1. **Il reste un choix à obtenir : filets ou cartes.** Les deux registres sont
   sur la planche, côte à côte, avec la même liste. Ne pas trancher à sa place.
2. **Les couleurs ont été demandées, pas devinées.** Sa planche était sombre ;
   il a répondu « crème, comme le reste ». Le mode sombre reste « Apparence »,
   marquée *Bientôt*. Ne pas rouvrir sans lui.
3. **Les deux ensembles « Moi » / « L'entreprise » ne sont pas décoratifs** : sa
   liste de dix était plate, et sans eux il n'y a nulle part où couper pour le
   salarié. Coder cet écran suppose donc le cloisonnement par rôle EN LECTURE,
   qui n'existe pas encore (`getRole` n'est appelé dans aucun écran).

**Lot 2 fait le 13 août : l'identité de l'entreprise**
(`maquettes/atlas-reglages-identite.html`, `ARCHITECTURE.md` §87). Il a révélé
**trois manques qui sont du code, pas du dessin** : le régime de TVA est deviné
d'après le taux appliqué et se trompe dans les deux sens ; le numéro de TVA
intracommunautaire n'existe nulle part ; le téléphone et l'e-mail sont saisis et
ne s'impriment sur aucun document. Ils sont dans `TODO.md` §0 tricies.

**Lot 3 fait le 13 août : l'équipe et les rôles**
(`maquettes/atlas-reglages-equipe.html`, `ARCHITECTURE.md` §88). Deux choses à
ne pas rater : **« équipe » désigne déjà une FILE DU PLANNING**, pas un compte —
la rubrique tient donc deux listes séparées ; et **le cloisonnement en lecture
n'existe pas** : `getRole` n'est appelé dans aucun écran, un membre voit tous
les montants.

**Lot 4 fait le 13 août : tarifs et catalogue** — les quatre priorités du
patron sont dessinées (`ARCHITECTURE.md` §89). À retenir : **ses tarifs** lui
appartiennent, **le catalogue est partagé** et ne porte aucun prix, et **les
cinq grilles apprennent de ses devis** au lieu de se saisir.

**LA DIRECTION DU PRODUIT, posée le 13 août 2026 :** *« créer un deuxième
cerveau au sein de l'application — elle doit apprendre, enregistrer, s'améliorer,
s'auto-alimenter »*. Ce qui apprend déjà : `lecons_prix`, les cinq grilles, la
base documentaire. Ce qui manque le plus : **le temps réel d'un chantier n'est
enregistré nulle part**, donc Atlas ignore si ses estimations de durée sont
justes — alors que c'est la durée qui fait le prix. **Et la leçon qui commande
tout :** `historique_prix` était lue et jamais écrite ; devant toute idée
d'apprentissage, demander **qui l'écrit et à quel moment**, jamais « avons-nous
une table ? » (`ARCHITECTURE.md` §90, `docs/QUESTIONS.md` §17).

**⚠ `parametres_chiffrage` agit sans être visible.** Cinq valeurs par
entreprise — 200 €/jour l'ouvrier, 280 € le chef, 35 € le déplacement, 20 % de
marge, 20 % de TVA — décident du prix proposé dès qu'aucun tarif ne correspond,
et **aucun écran ne permet de les changer**. Trouvé le 13 août en répondant à sa
question « l'IA se servira de ces infos ? ». Ne pas le redécouvrir
(`ARCHITECTURE.md` §83).

L'ordre des lots est dans `TODO.md` §0 tricies ; le pourquoi dans
`ARCHITECTURE.md` §80 à §83.

**Deux conventions posées le 13 août, qui valent pour toutes les planches à
venir.** Les couleurs sont **recopiées de `src/lib/design-tokens.ts`** et le
contrôle lit ce fichier pour les comparer (les neuf planches antérieures gardent
l'ancien nuancier : elles passeront à la charte quand leur sujet sera rouvert).
Et le gros plan se fait à la **loupe** (`zoom` au-dessus de 1000 px), jamais en
élargissant le téléphone : sinon les libellés tiendraient sur une ligne et les
cibles paraîtraient confortables, sans que ce soit vrai sur son iPhone. La loupe
est éteinte en iPhone 13, ce qui laisse les contrôles mesurer juste — un contrôle
le vérifie, et c'est lui qu'il ne faut pas retirer.

**Et la grammaire est celle des ÉCRANS, relevée dans le code des composants :**
retrait de **26 px** (et non les 24 de `spacing.pageX`, qui est l'ancienne
échelle — seuls `error.tsx`, `loading.tsx` et `Notifications.tsx` y sont
restés), titre de 36 px, **un cheveu qui ferme l'en-tête**, titres de section
**gris précédés d'un trait**, barre basse à 9,5 px / 0,28 em. Et l'écran de la
planche doit mesurer **390 px** : sous 520 px la coque du téléphone s'efface,
sinon il n'en fait que 336 et la barre basse de l'application n'y tient pas —
c'est ce qui avait fait rapetisser sa chasse dans les planches précédentes
(`ARCHITECTURE.md` §86).

**Piège payé sur cette planche :** éprouver qu'un contrôle sait échouer écrit
ses captures dans `maquettes/vues/` comme une exécution normale. La planche a
été relue sur une image produite par la version **cassée**. Relancer le contrôle
sur le fichier sain avant de regarder.

---

## L'écran de connexion : maquette posée, choix EN ATTENTE (12 août)

`docs/maquettes/35-l-ecran-de-connexion.html` — l'avant reproduit, puis quatre
après (la carte gardée, sans carte, le sceau, la ligne d'imprimé). **Ne rien
poser dans `src/app/login/` avant qu'il ait désigné laquelle**, sa règle du
11 août.

**FAIT le 12 août au soir** — ce qui suit est conservé pour la trace du chemin.

**Il a déjà tranché la mise en page, le 12 août au soir :** la **4** (les champs
en ligne d'imprimé), **sans le titre « Connexion » ni la sous-ligne**, avec **le
sceau et ATLAS de la 3** au-dessus. Ce qui reste ouvert est **l'animation de la
marque à l'entrée** — six propositions dans
`docs/maquettes/36-le-logo-qui-sanime.html`, son numéro attendu.

**Puis il a retenu « le tour »** (maquette 36, proposition 3) et demandé
d'autres gravures : `docs/maquettes/37-le-motif-du-sceau.html`, huit motifs,
**son numéro attendu**. Le rond d'or, l'écran et l'animation n'y bougent plus.

**La leçon de la 34, qui vaut pour toute icône de ce dépôt :** un motif se juge
**à sa taille réelle**, jamais agrandi. La bande en tête de cette maquette est
là pour ça, et elle a tué trois propositions — à 29 px avec un trait d'1,5, une
tige et trois ovales se rejoignent en pâté quel que soit l'écartement. Une seule
grande forme tient toujours ; trois petites, jamais.

**Trois choses à ne pas défaire, dans la maquette comme dans l'écran :**

1. **`pointer-events:none` sur `.conn` une fois entré.** Les deux écrans
   occupent la même case de grille ; un écran à `opacity:0` continue
   d'intercepter le doigt, et « Recommencer » ne répondait pas. Invisible sur
   toute capture.
2. **La demi-seconde est un plancher, pas une attente.** Voir `TODO.md`
   §0 nonies : au moment de coder, décider ce que fait l'animation quand le
   serveur tarde. Les six bouclent dans la maquette, exprès.
3. **`scripts/verifier-maquette-logo.mjs` doit rester joué** après toute
   retouche : il éprouve les douze écrans (fichier seul et page unique)
   JavaScript coupé, et il sait échouer.

**Ce qui ne dépend PAS de son choix, et qui part avec n'importe laquelle :**

1. **Les champs passent à 16 px.** Ils sont en 15, et en dessous de 16 **iOS
   agrandit la page dès qu'un champ prend le focus** — le jeton
   `styleChampPlage` existe depuis le 10 août pour cette raison exacte, et cet
   écran ne s'en sert pas. C'est un défaut de son téléphone, pas une préférence.
2. **Le refus passe de `text-red-600` à `colors.alert`.**
3. **La place du message reste réservée** (`min-height`), sinon le bouton
   descend d'une ligne au moment où il appuie dessus.

**Pourquoi cet écran échappe à tout :** c'est le seul vu **avant** d'être
connecté, donc le seul qu'aucun parcours de l'application ne traverse. Le même
raisonnement vaut pour `src/app/documents-legaux/formulaire.tsx`.

## L'agenda iCloud : CODÉ le 12 août — et ce qui reste à éprouver chez lui

**La maquette a été montrée, puis il a tranché :** *« code pour qu'on puisse
lire et écrire dans cet agenda »*. C'est fait — `ARCHITECTURE.md` §75 porte le
détail et le pourquoi.

**⚠ CE QUI N'A JAMAIS PARLÉ À APPLE.** Aucun échange réel avec iCloud n'a eu
lieu : le mandataire réseau d'ici refuse `caldav.icloud.com`. Les trois appels
HTTP de `src/server/agenda/apple.ts` sont donc **non éprouvés**, et tout le
reste — ce qui décide — l'est entièrement (`test-ics.ts`, `test-caldav.ts`,
`test-agenda-apple-base.ts`). **Ne pas lui dire que le raccordement est vérifié
avant qu'il l'ait branché une fois.**

Si ça échoue chez lui, regarder dans cet ordre : la **découverte** (iCloud
redirige vers le serveur du compte, et un `PROPFIND` transformé en `GET` rend
une page au lieu d'un `multistatus`), la **double authentification** (sans elle,
Apple n'émet pas de mot de passe pour les apps, et refuse en 401 comme un mot de
passe faux), puis le **dépôt**. Dans les trois cas, la phrase d'Apple est
affichée telle quelle sur l'écran des réglages : la lire avant de supposer.

**Le contexte, pour ne pas le redécouvrir.** Il a envoyé une capture du
Calendrier d'Apple : *« je peux connecter ce calendrier à mon appli ? »* Le
Calendrier n'étant qu'une **vitrine** — il affiche iCloud comme Gmail —, la
question a été posée avant de répondre. Ses deux réponses : le compte est
**iCloud**, et il veut **les deux sens**. Réponse complète et chiffrée dans
`docs/QUESTIONS.md` §14, chemin de mise en œuvre dans `TODO.md` §0 unvicies.

**Ce qui change tout par rapport à Google** : Apple n'a **aucun** bouton
« accepter » pour l'agenda. Il faut CalDAV et un **mot de passe spécifique à
l'app**, généré sur son compte Apple — et ce mot de passe **ouvre tout
l'iCloud**, mail et fichiers compris, parce qu'Apple ne sait pas le restreindre
à un service. Ce n'est pas un détail à ranger en petits caractères : c'est la
raison pour laquelle l'avertissement est **au-dessus** du champ dans la
maquette, et pourquoi le contrôle le vérifie **par sa position**.

**Trois choses à ne pas défaire dans cette maquette-là :**

1. **L'interrupteur d'écriture reste éteint au départ**, et le choix du
   calendrier n'existe pas tant qu'il l'est. Écrire dans son agenda personnel
   est une décision ; un réglage allumé d'office la lui prend.
2. **Le repli est un calendrier « Atlas » séparé**, pas « Perso ». Ce qu'Atlas a
   posé se retire alors d'un geste au débranchement — semé dans « Perso », il se
   reprend un par un.
3. **Pas de raccourci `font:` avec `inherit`.** `font:400 16px/1.4 inherit` est
   **invalide** et la déclaration entière tombe : les champs repassaient à
   13,3 px (donc le zoom de Safari) et les boutons à 43 px, sous les 44 px du
   doigt. Trouvé par le contrôle, invisible à l'écran. Le même piège dort dans
   les autres maquettes du dossier.

**Un quatrième piège, propre au JSX et trouvé sur une capture :** l'écran
affichait « votre iCloud**—** pas seulement l'agenda ». Le JSX avale l'espace
qui suit une balise fermante à cet endroit — l'écran de Google portait déjà un
`{" "}` pour cette raison, sans que personne l'ait écrit. Quatre phrases du même
écran portaient le piège. **Aucun test de texte ne l'attrape** : le contrôle
vise désormais le texte RENDU (`test-agenda-reglages-e2e.ts`).

**⚠ Le faux rouge qui a coûté quatre batteries le 12 août n'était PAS le
préchauffage.** `run-e2e-tests.ts` recueillait la sortie du serveur par un
tuyau, et lance chaque suite avec `spawnSync` — qui bloque sa boucle
d'événements. Personne ne vidait le tuyau pendant une suite ; à 64 Ko, **le
serveur se bloquait en écriture** et ne répondait plus. Le rouge tombait alors
sur l'écran suivant, au hasard. La sortie va dans un fichier depuis. Si un
dépassement de délai inexplicable revient sur une suite lourde, vérifier
d'abord que rien n'est repassé en `pipe`.

**Pour diagnostiquer une suite navigateur sans rejouer la batterie :**
`npm run test:e2e -- --seulement <motif>`. Écrit le 12 août après avoir rejoué
vingt-cinq minutes pour observer UNE suite — c'est ce coût-là qui pousse à
supposer une cause au lieu d'aller la lire. Le script dit à voix haute qu'il
n'est pas la batterie.

## L'ASSISTANT A QUITTÉ LE COIN FLOTTANT (13 août)

*« La B mais de la même couleur qu'elle est déjà »* — le bouton est dans
l'en-tête, à côté du titre, en vert pin plein. `ARCHITECTURE.md` §106.

**⚠ Ne jamais le remettre en `fixed`.** C'était la cause : cinq écrans ont été
déplacés cet été pour éviter cette bulle. Et **ne pas lui donner une ligne à
lui** au-dessus du titre : essayé, mesuré, défait — 72 px en tête de chaque
écran, et la dernière semaine du planning passait sous la barre.

`scripts/test-assistant-en-tete-e2e.ts` tient les deux, plus les lignes du titre.

**⚠ Le groupe qui porte l'assistant est `self-stretch`, et ça compte.** « Modifier »,
posé par une autre session à la même place, s'aligne par `self-end` : enfermé dans
un groupe haut de 44 px, il descendait de 21 px sous la ligne du titre. Une fusion
propre ne prouve rien sur la mise en page — deux gestes peuvent se disputer le
même espace sans qu'aucun conflit ne se déclare.

## L'ATTENTE DE LA DICTÉE EST CODÉE — « le souffle » (13 août)

Il a répondu **« code la C »**. Les points enflent et se rétractent l'un après
l'autre, sans se déplacer. `ARCHITECTURE.md` §80 porte le détail.

**Quatre choses à ne pas défaire**, listées dans `TODO.md` §0 tricies — dont
le bouton qui **ne redevient pas** à demi effacé, et la phrase « Atlas rédige… »,
qui est la seule des trois moitiés à parvenir à qui n'a pas les yeux sur l'écran.

**L'attente qui s'éternise rend la main** (« oui fait ça ») : « Atlas rédige… »,
puis à 12 s « C'est plus long que d'habitude. », puis à 45 s « Pas de réponse.
Réessayez. » et le micro revient. **Renoncer n'interrompt pas l'appel** — et
comme il peut redicter pendant que la première réponse court encore, un numéro
de tour empêche celle-ci de remettre l'écran au repos au milieu du nouvel
enregistrement.

**⚠ Une phrase d'attente tient sur UNE LIGNE — 31 caractères, mesurés.** Au-delà
elle prend toute la colonne de 190 px et casse « Un chantier » en deux, en plein
milieu de l'attente. Deux contrôles la gardent, et le second existe parce que le
premier a dormi (`TODO.md` §0 tricies quater). **Le message de fin de dictée
a le même défaut, et il est antérieur** : 47 caractères, non touché, c'est son
choix.

**La photo souffle aussi**, tranché par lui le jour même : *« oui souffle aussi
pour la photo »*. Le bouton d'ajout portait le même caractère immobile. Les
points y sont **or** et non vert sans qu'une mesure ait été recopiée — ils
prennent `currentColor`. C'est pour cela que la couleur n'est pas écrite dans le
composant : ne pas l'y remettre.

**⚠ Un piège d'outillage à connaître avant d'écrire une suite qui RALENTIT le
serveur** (les deux le font, pour rendre l'attente observable) : router une
adresse dans Playwright **désactive le cache HTTP de toute la page**. La
visionneuse des photos repartait du réseau pour une image déjà affichée, son
`<img>` n'avait pas fini de charger, et **l'échec accusait la visionneuse** qui
n'y était pour rien. Relâcher la route dès la mesure faite, et seulement une fois
l'échange retenu terminé — la couper en vol donne « Route is already handled! ».
`TODO.md` §0 tricies ter.

*Ce qui suit est l'historique du choix, gardé pour ne pas rouvrir ce qui est clos.*

## Les cinq attentes proposées (13 août)

**Sa demande :** *« une fois qu'on a appuyé sur le dictaphone, on ne sait pas ce
qui se passe. Les trois petits points sont fixes […] on ne sait pas si ça bug ou
non. »*

Deux planches — la **42** expose les cinq gestes côte à côte, la **43** est celle
qu'il a MANIPULÉE (il appuie sur le micro, arrête, les points bougent), et c'est
elle qui a tranché. Cinq attentes : A la vague, B la vague ample, **C le
souffle** (retenue), D le point qui court, E l'anneau qui tourne. Les quatre
écartées restent dans les planches : s'il rouvre le sujet, repartir de là plutôt
que de redessiner.

**Trois choses à ne pas redécouvrir :**

1. **Ce n'étaient pas des points arrêtés, c'était le caractère « … »** — un seul
   glyphe. Il n'y avait rien à remettre en marche ; trois points séparés étaient
   à écrire. Devant un « ça ne bouge plus », vérifier d'abord qu'une animation
   a seulement existé.
2. **Le vrai silence n'était pas l'animation, c'était la PHRASE ABSENTE.**
   L'écran parle quand il écoute et quand il a fini, et se taisait pendant le
   seul moment où l'on se demande s'il est en panne. Le bouton passait en plus à
   `opacity: 0.5` — le vocabulaire d'un bouton éteint. Ces deux points-là
   n'étaient pas dans sa demande ; ils lui ont été montrés dans les cinq
   propositions, et il ne les a pas refusés.
3. **Une image fixe ne montre pas un mouvement.** `animer-maquette-points.mjs`
   fabrique un GIF par proposition (sans ffmpeg, absent d'ici) — et il **relit
   sa sortie**, parce qu'au premier jet il certifiait « ✓ » une image fixe.
## ⚠ Rouvrir un chantier, c'est REPRENDRE (13 août) — et la leçon qui va avec

La liste des chantiers ne mène plus à la fiche mais **à l'écran où le travail
s'est arrêté** (`lienDeReprise`, `ARCHITECTURE.md` §98). Sa demande, mot pour
mot : *« que ça me renvoie à l'étape où je me suis arrêté ».*

**La leçon, et elle vaut au-delà de ce point.** Le premier correctif a traité un
défaut RÉEL mais pas le sien : la fiche annonçait « Brouillon » et proposait
« Ajouter des photos » sur un devis prêt à partir. C'était juste à corriger, et
ce n'était pas ce qu'il demandait. Il a dû le redire : *« non non, mais ne
touche pas au centre en fait. Tu n'as pas compris ma requête. »*

Ce qui l'avait fait dévier : sa plainte décrivait un SYMPTÔME (« je suis obligé
de refaire toutes les étapes »), et le premier écran regardé portait bien un
défaut. **Trouver un défaut sur le chemin ne prouve pas que c'est le sien.** La
phrase qui tranchait était pourtant dans son message : *« si je reclique sur mon
chantier »* — c'est la LIGNE DE LA LISTE qu'il désignait, pas la fiche.

**Ne pas rouvrir le centre de la fiche** sans qu'il le demande. La maquette
`maquettes/atlas-centre-de-la-fiche.html` reste au placard, et n'a rien changé
dans `src/`.

## ⚠ Faire le ménage des serveurs dans un appel SÉPARÉ de la batterie

**Payé quatre batteries, le 17 août 2026.** `test-fiche-pendant-relance` rougit
si la commande qui lance la batterie contient elle-même
`pgrep -af "next-server|next dev"` — le ménage des serveurs orphelins.

`veiller.sh` ne conclut « serveur mort » que si `pgrep -f '[n]ext(…)'` ne trouve
**rien**, et `pgrep -f` compare la **ligne de commande entière de tout processus
vivant**. Le shell qui porte à la fois le ménage et la batterie reste vivant
pendant toute celle-ci : sa propre ligne de commande contient « next dev », le
veilleur croit voir un serveur, et la suite échoue sur un montage qui n'a pas
reproduit son cas.

**Donc : deux appels, jamais un.** Le ménage d'abord, qui se termine ; la
batterie ensuite, dans une commande qui ne nomme aucun de ces motifs.

**Et la leçon générale :** une commande de diagnostic qui NOMME un motif
surveillé par le produit devient elle-même ce qu'elle cherche. Le rouge était
reproductible quatre fois, « sous charge » était une explication plausible — et
fausse. `TODO.md` §0 trigies quater.

## ⚠ Un contrôle qui CLIQUE n'éprouve pas qu'une cible est ATTEIGNABLE

**Payé le 17 août 2026, et deux fois par le patron.** Il ne pouvait pas poser de
date à la main sur le planning ; toutes les suites du planning étaient vertes, et
l'une d'elles parcourt le geste entier.

**Playwright fait défiler un élément jusqu'à lui AVANT de cliquer dessus.** Un
contrôle qui clique éprouve donc qu'une cible EXISTE, jamais qu'elle est sous les
yeux. Chez lui, le calendrier était 231 px au-dessus du haut de l'écran après
l'appui : rien ne bougeait, aucune journée ne s'ouvrait, et il concluait que la
fonctionnalité n'existait pas.

**Devant un « je ne peux pas faire X » alors que la suite de X est verte :
MESURER la position de la cible dans la fenêtre**, jamais se fier au fait que le
clic passe. `test-poser-une-date-e2e` le fait, et refuse de conclure si la scène
n'est pas la sienne. `ARCHITECTURE.md` §127.

**Et la cause était lisible sans exécuter :** `amenerAuCalendrier` annonçait dans
son propre commentaire servir « depuis deux endroits », et n'était appelée que
d'un seul. Une fonction dont la note promet deux appelants et qui n'en a qu'un
est un défaut qui ne rougit nulle part.

## Piège d'outillage : une page SUPPRIMÉE laisse un validateur qui rougit

**Payé le 17 août 2026, vingt minutes.** La batterie est tombée sur deux étapes
— **Types** et **Construction** — avec ce message :

> `.next-batie/types/validator.ts(440,39): Cannot find module
> '../../src/app/reglages/planning/page.js'`

**Aucune source ne mentionnait cette page.** Une autre session l'avait
supprimée à dessein (« Supprimer la rubrique Planning, qui doublait Équipe »).
Ce qui restait, c'était le **validateur engendré** par une construction
antérieure — et `tsconfig.json` inclut `.next-batie/types/**/*.ts`
délibérément, pour que les défauts de route se voient ici plutôt que chez le
patron.

**L'erreur accuse le mauvais coupable :** elle envoie chercher une page
disparue, alors que le fautif est un dossier de construction périmé. Et elle est
circulaire — la construction se type-vérifie contre le reste qu'elle devrait
remplacer.

**Le geste, et il ne coûte rien :**

```bash
rm -rf .next-batie .next-verification   # engendrés, ignorés par git
```

**Ce qui reste à faire, et n'a PAS été fait ici** (ce lot ne touchait que des
planches) : la batterie devrait nettoyer ces dossiers avant l'étape
« Construction » de `scripts/verifier-avant-livraison.ts`. Sans quoi le piège
reviendra à la prochaine page supprimée.

## ⚠ UNE CAPTURE PLEINE PAGE MENT SUR LA BARRE DU BAS

Posé le 25 août 2026, après avoir signalé au patron un défaut qui n'existait pas.

`page.screenshot({ fullPage: true })` dessine les éléments **fixés** une seule
fois, à la place qu'ils occupent dans le CADRE — donc au milieu d'une longue
page. La barre du bas paraît alors couper un paragraphe en deux, et l'image est
convaincante.

**Ce n'est pas ce que voit le patron.** Pour savoir si un texte passe vraiment
dessous : dérouler jusqu'en bas, puis comparer le `bottom` de chaque texte au
`top` de `.atlas-nav-basse`. Mesuré ainsi sur l'écran Équipe : **rien n'était
recouvert**.

**Le vrai recouvrement existe pourtant** — `.atlas-contenu` et les `pb-*` sont là
pour ça, et `IdentiteClient` porte `pb-40` pour une raison. Ne pas conclure du
faux au vrai : **mesurer, chaque fois.**

## ⚠ LANCER UNE SUITE NAVIGATEUR À LA MAIN : DEUX PIÈGES QUI FONT ACCUSER LE CODE

Posé le 25 août 2026, après une heure perdue à croire `main` cassé.

**1. `ATLAS_URL_PUBLIQUE` n'est PAS optionnelle.** `run-e2e-tests.ts` la pose
lui-même (`https://atlas-suites.test`) sur le serveur qu'il démarre. Lancée
contre un `npm run dev` ordinaire, une suite d'envoi voit une adresse LOCALE :
Atlas refuse alors d'ouvrir la messagerie — à juste titre, le lien ne mènerait
nulle part (`ARCHITECTURE.md` §169) — et renvoie vers l'écran du devis parti au
lieu de l'accueil. `test-envoi-client-e2e` rendait **5 sur 11**, et le produit
n'y était pour rien. Sur le banc du patron, dont l'adresse est publique, tout
fonctionne.

```bash
ATLAS_URL_PUBLIQUE=https://atlas-suites.test npm run dev   # pour jouer une suite à la main
```

**2. Le PREMIER passage sur un écran compile.** Un serveur qui vient de démarrer
peut dépasser le délai d'une suite sur la seule compilation de la route. La même
suite, rejouée sur le serveur chaud, passe. **Avant d'accuser son propre lot :
rejouer.** J'ai bien failli défaire un changement juste pour cette raison.

## Ce qui vient d'être terminé

**« COMPOSER MA FICHE » A QUITTÉ LES RÉGLAGES (26 août).** Elle vit sous
`/paysage/fiche/composer`, et sa porte est **en tête** de la fiche de chantier.
Trois choses à ne pas défaire par mégarde : la rubrique ne revient pas dans les
Réglages (un contrôle le tient), la porte ne redescend pas en bas (un
commentaire du 24 août disait l'inverse — il a été récrit), et le titre doré est
`colors.or`, jamais `colors.rust` qui vaut le vert pin. `ARCHITECTURE.md` §197.


**LE JOUR SE COMPTE CHEZ LUI, PLUS À GREENWICH (25 août).** `jourIso` rendait le
jour UTC : entre minuit et 2 h du matin, l'été, Atlas croyait qu'on était encore
la veille. Il l'a trouvé en demandant quand son chantier passerait dans
Terminés. **Une seule fonction porte la définition du jour** — c'est ce qui a
permis de tout corriger d'un coup, et ce qu'il faut préserver : ne jamais
recopier un `toISOString().slice(0, 10)` quelque part. `ARCHITECTURE.md` §182.


**L'EN-TÊTE DU DEVIS, DEUX LOTS DE SUITE (25 août).**

1. **Son logo sur l'écran du devis.** Il l'avait posé dans « Devis & factures »
   et ne le voyait pas là où il rédige. Le PDF le portait déjà ; c'est l'écran
   qui compose son en-tête à la main, sans passer par la fabrique de documents.
   `ARCHITECTURE.md` §173.
2. **L'émetteur n'apparaît plus deux fois, et une ligne par information.**
   *« Pourquoi il y a deux fois l'émetteur sur l'aperçu ? »* — le bloc
   « ÉMETTEUR » du bas est retiré, l'en-tête prend tout (nom, adresse,
   téléphone, e-mail, SIRET, **une ligne chacun**), le client passe à gauche.
   `ARCHITECTURE.md` §174.

**Deux écritures du même en-tête, et c'est le piège du coin** — `document-commun.ts`
(devis *et* facture) et `DevisCompletClient.tsx`. Le premier lot l'a découvert,
le second l'a payé le lendemain. Si un troisième élément arrive un jour (une
mention, un cachet), **penser aux DEUX** — et regarder l'image, pas seulement le
vert des suites : c'est une capture qui dit si une ligne de plus vient toucher
les références du devis (`scripts/capture-allure-devis.mts`).


**LE PENSE-BÊTE DE LA FEUILLE DE CHANTIER (23 août).** *« Entre "Copier
l'adresse" et "Ouvrir le PDF", un petit encadré où marquer quelque chose. »*
Proposition A retenue : cadre ouvert en permanence. Colonne `chantiers.note`,
migration 0061, règle pure dans `src/lib/note-chantier.ts`.

**⚠ IL A ÉTÉ CODÉ DEUX FOIS LE MÊME JOUR, par deux sessions qui ne se voyaient
pas.** Celle arrivée la première sur `main` fait foi ; la seconde a été retirée
en entier — deux colonnes pour la même note auraient été les deux vérités que
`CLAUDE.md` §3 interdit. **Ne pas ressusciter `note_feuille` ni la migration
0060 du même nom** en la retrouvant dans l'historique : elle a été abandonnée
délibérément, pas oubliée.

*La leçon, et elle vaut pour la suite : il fait tourner trois ou quatre sessions
en parallèle, et aucune ne lit les autres. Devant une demande qui vient de lui,
`git fetch origin main` AVANT de coder coûte dix secondes et peut épargner un
lot entier.*

**Trois choses à ne pas défaire :**

1. **Elle ne part sur AUCUN document** — sa décision. Ni devis, ni facture, ni
   PDF sans les prix. C'est cette promesse qui l'autorise à y écrire ce qu'il ne
   dirait pas devant le client, et `scripts/test-note-hors-documents-e2e.ts` la
   tient.
2. **Enregistré en sortant du cadre**, jamais par un bouton.
3. **Le champ à 16 px** : en dessous, iOS zoome et l'écran saute sous son doigt.
   Contrainte du système, pas choix de charte.

**⚠ ET LE LECTEUR DE PDF DE CETTE SUITE, deux fois faux avant d'être juste :** le
texte d'un PDF est comprimé, puis écrit en hexadécimal. Chercher des mots en
clair y trouve toujours zéro — donc toujours vert, y compris confronté à une note
délibérément versée dans le document. Le contrôle prouve désormais d'abord qu'il
sait LIRE ce PDF, en y retrouvant une ligne du devis. **Ne pas retirer cette
vérification préalable** en croyant simplifier (`ARCHITECTURE.md` §154).

**⚠ ET LE LECTEUR DE PDF DE LA SUITE, deux fois faux avant d'être juste :** le
texte d'un PDF est comprimé, puis écrit en hexadécimal. Chercher des mots en
clair y trouve toujours zéro — donc toujours vert. Le contrôle prouve maintenant
d'abord qu'il sait lire ce PDF, en y retrouvant une ligne du devis. **Ne pas
retirer cette vérification préalable** en croyant simplifier.


**LA TVA SE LIT EN TÊTE, LES GESTES TOUCHENT LEUR CHIFFRE (23 août).** Ses deux
remarques : *« l'outil Ma TVA à déclarer, il est caché »* et *« on ne comprend
pas trop que scanner ou écrire à la main, c'est pour la TVA déductible »*. Deux
planches essayables, deux choix — **« Pour ma TVA la B / Et pour les achats la
C »** (`ARCHITECTURE.md` §149).

**Trois choses à ne pas défaire :**

1. **Le montant se lit dans `src/server/tva-courante.ts`**, jamais recomposé dans
   l'écran : deux additions de la même somme lui montreraient deux chiffres à
   deux écrans d'intervalle, sans savoir lequel croire.
2. **La carte nomme sa période, et dit « Reste à payer »** — jamais « À payer ».
   Ce montant n'est pas dû le jour où il le lit.
3. **La couture entre l'encadré des chiffres et les deux gestes** est tout ce
   qui dit le lien : aucun mot ne le dit. L'arrondi bas appartient au bloc des
   gestes, plus à l'encadré.

**⚠ ET LE PIÈGE, QUI A ÉTÉ PAYÉ DEUX FOIS ICI :** ces deux choix sont des choix
de **place**, et une place ne casse pas. `scripts/test-tva-en-tete-e2e.ts` mesure
donc des places. Deux de ses mesures étaient fausses avant d'être justes — l'une
comparait la carte à sa **propre mention** (qui descend avec elle) et restait
**verte sur le défaut dont elle portait le nom** ; l'autre comptait le
rembourrage d'une carte comme une brèche et **accusait à tort**. Les repères
`data-atlas="contenu-termines"` et `data-atlas="encadre-tva"` existent pour ça :
ne pas les retirer en croyant nettoyer.


**« IL PEUT PROPOSER UNE AUTRE DATE » (17 août, au soir).** Un interrupteur sous
les dates, avant le bouton d'envoi : le patron décide, envoi par envoi, si le
client peut sortir des dates offertes. `ARCHITECTURE.md` §132, migration 0055.

**Trois choses à ne pas défaire :**

1. **Le choix est FIGÉ dans l'envoi**, pas lu dans un réglage — l'écran du
   client doit dire demain ce qu'il disait aujourd'hui.
2. **Vrai par défaut**, à la colonne comme à l'écran : les liens déjà partis
   gardent leur promesse.
3. **Le refus vit dans `enregistrerReponse`**, pas seulement à l'écran. La page
   du client est publique et son formulaire se rejoue ; cacher le calendrier ne
   ferme rien.


**⚠ « ENCORE LA VERSION LENTE » : LE VEILLEUR RETENTE MAINTENANT (18 août).**
Une construction ratée laisse le banc en mode développement — et ce mode
**répond** à la santé. Le veilleur, qui ne relançait que sur un port muet, se
déclarait donc content pour la soirée entière. Il lit désormais le témoin
d'échec : trois tentatives espacées de dix minutes, jamais deux constructions à
la fois (`ARCHITECTURE.md` §131).

**LA MÉTHODE, ET ELLE A TRANCHÉ EN DIX SECONDES :** lire la fiche d'état
(issue #47) AVANT toute hypothèse. Elle portait le message exact de l'échec et
le commit réellement servi — sans elle, on aurait cherché du côté du réseau.

**LA RUBRIQUE « PLANNING » DES RÉGLAGES N'EXISTE PLUS (16 août).** Sa question :
*« quelle est la différence entre planning et équipe ? »* — il n'y en avait
aucune, les deux rendaient le même composant. Tout est dans **« Équipe »** :
combien partent en même temps, leurs noms, leurs absences. **Ne pas la recréer**
le jour où les horaires viendront (`ARCHITECTURE.md` §129, `docs/QUESTIONS.md`
§21).

**LES RETOURS DES RÉGLAGES (17 août).** Les réglages ont **deux étages**, et un
écran du second doit ramener à **sa rubrique**, pas à la racine — sa remarque :
*« lorsque je vais dans mes prix et que je fais un retour, je retourne
directement dans l'application et pas dans la catégorie tarif »*. Trois écrans
étaient fautifs (Mes prix, Le catalogue — qui n'avait **aucune** flèche —, Le
vocabulaire).

**Avant d'ajouter un écran sous une rubrique :** l'inscrire dans la table de
`scripts/test-retours-reglages-e2e.ts`. Aucun test ne voyait ce défaut parce
qu'aucun ne PARCOURAIT le chemin — chaque écran s'ouvrait par son adresse, où la
question ne se pose pas.

*(Le catalogue a été refait en parallèle par une autre session — voir plus bas —
et porte sa propre flèche : c'est cette version-là qui a été gardée.)*
**LA LISTE DES CLIENTS (17 août, au soir) — sa remarque : « la catégorie client
n'a pas été créée ».** Elle s'ouvre depuis l'accueil (« Vos clients », sous le
compteur), pas depuis un cinquième onglet : celui-ci est réservé aux outils
métier (`ARCHITECTURE.md` §125), et la barre déborde déjà à cinq colonnes.

**Deux choses à ne pas défaire :**

1. **La liste et la fiche partagent `composerFicheClient`.** Un second calcul du
   reste dû se contredirait d'un écran à l'autre, et c'est lui qui le verrait.
2. **Quatre requêtes, pas cinq par client.** Charger la fiche complète de chaque
   client à tour de rôle rendrait la liste plus lente à mesure qu'il en a — et
   c'est un écran d'accueil.

**« ADRESSE NON RENSEIGNÉE » OUVRE L'ÉCRAN DU CHANTIER (17 août).** La mention de
l'accueil est un lien vers `/chantiers/[id]/coordonnees` — l'écran de création
rouvert, prérempli, qui enregistre au lieu de créer. `ARCHITECTURE.md` §124.

**Trois choses à savoir avant d'y toucher :**

1. **UNE LIGNE DE L'ACCUEIL = UN SEUL `<a>`, et cet invariant a été découvert
   en le cassant.** La mention seule est la cible ; le nom du chantier garde sa
   reprise du 13 août. Un lien dans un lien n'étant pas valide, la première
   version avait coupé le lien de la ligne en trois — **et trois suites sont
   tombées d'un coup** : `test-dashboard` compte `a.atlas-brin`,
   `test-suivi-devis` remonte à `ancestor::a[1]`, `test-transcription` clique au
   milieu de `.atlas-ligne`. La mention est donc un `<span role="link">` posé
   DANS l'ancre, qui détourne le geste. **Ne pas la « rétablir » en vrai lien.**
2. **Le nom du chantier se RECALCULE à l'enregistrement**, avec la date de
   CRÉATION du chantier et non celle du jour. Sans ce recalcul, la ligne
   afficherait « Chantier du … » pour toujours — le défaut corrigé partout sauf
   là où il l'a vu. Avec la date du jour, le chantier se renommerait et il ne le
   reconnaîtrait plus.
3. **Deux mots seulement changent** entre créer et reprendre : le surtitre et le
   bouton. Ils changent parce qu'ils mentiraient, pas par décoration.

**LA LEÇON DE MÉTHODE, ET ELLE A COÛTÉ DEUX ALLERS-RETOURS.** Une première
planche avait dessiné une « fiche client » de toutes pièces ; il a répondu
*« rien de plus, rien de moins »* en renvoyant la capture de l'écran qui
existait. **Devant une demande qui touche à un écran, chercher d'abord si
l'écran existe.** Ce qui avait égaré : le code annonce lui-même qu'il manque une
fiche client — c'est vrai, et ce n'était pas sa demande.

**LE CATALOGUE EST ÉCRIVABLE (17 août) — CODÉ, arrangement B.** Il a posé deux
fois la même question (14 puis 17 août) : *« À quoi sert cette page ?? On peut
rien modifier rajouter »*. Ses mots s'accrochent désormais aux entrées d'Atlas,
en or. Planche `docs/maquettes/72-mes-mots-au-catalogue.html`, récit complet
dans `ARCHITECTURE.md` §123, migration 0052.

**Quatre choses à savoir avant d'y toucher :**

1. **Le catalogue reste PARTAGÉ et intouchable** (migration 0007, aucune RLS).
   Ses mots vivent dans `mots_catalogue`, isolée par RLS, et se superposent au
   commun à la lecture. Rien ne retire jamais un mot d'Atlas : ce serait le
   retirer chez tous les autres artisans.
2. **Un mot visible DOIT être un mot reconnu.** Les quatre chemins de recherche
   passent par `rechercherCartes` — les deux outils de l'agent, celui des
   synonymes, le service de chiffrage. En débrancher un rendrait des mots
   affichés et muets : il croirait avoir appris quelque chose à Atlas, et rien
   ne le détromperait. La suite base rougit exactement là.
3. **Le rapprochement se fait par INCLUSION**, comme pour le commun : « écime »
   attrape « écime-moi le tilleul », « écimage » ne l'attrape pas. Le champ de
   saisie le dit. Ne pas inventer une seconde règle pour ses mots — deux règles
   divergent toujours.
4. **Ne pas remettre de prix sur cet écran sans trancher le rapprochement.**
   `lecons_prix` range par nature de chantier, pas par mot de catalogue : un
   prix d'abattage sous « Élagage » serait pire que la phrase retirée.

**L'AUTO-ALIMENTATION EXISTE DEPUIS LE MÊME JOUR** (`ARCHITECTURE.md` §123,
« Ce qu'Atlas PROPOSE de retenir », migration 0053) : Atlas **propose** de retenir un mot entendu quand il sait à
quoi il se rapporte — la ligne retenue sur le devis doit être reconnue par le
catalogue, faute de quoi rien n'est proposé. Deux choses à ne pas défaire :

- **le « non » est définitif** (colonne `refuse`) : une proposition qui revient
  après un refus n'est plus une proposition ;
- **mais un mot écarté puis écrit à la main se relève** (`ajouterMot`). Sans ce
  relèvement, l'index unique le refuse en SILENCE : il tape le mot, rien
  n'apparaît, et rien ne dit que c'est son propre « non » qui le bloque.

**Le vocabulaire d'Atlas, lui, ne s'alimente jamais tout seul** — il est commun
à toutes les entreprises.

**LA FICHE DU CLIENT (16 août).** Elle s'ouvre depuis le tiroir d'un chantier et
montre ce que l'application savait déjà : combien de chantiers, combien facturé,
combien reste dû, et ce qu'on lui fait d'habitude.

**UN CLIENT EST DÉSORMAIS RETROUVÉ, PLUS RECRÉÉ (17 août).** La fiche était
vide par construction — `creerClient` insérait toujours, et deux chantiers pour
« M. Martins » faisaient deux fiches. Il l'a tranché le lendemain, en écartant
qu'on lui **propose** des correspondances : le rapprochement est **automatique**
(`trouverOuCreerClient`, règle dans `src/lib/rapprochement-client.ts`).

**Ce qu'il faut savoir avant d'y toucher :** une coordonnée qui **contredit**
interdit le rapprochement — deux « Martins » aux téléphones différents restent
deux fiches. Rien n'est jamais écrasé : la saisie complète les cases vides, pas
les autres. Un client effacé (RGPD) n'est jamais réutilisé. Et **une fiche est
maintenant partagée** : corriger l'adresse du client depuis un devis la corrige
sur les autres chantiers du même client. `ARCHITECTURE.md` §122.

Trois pièges de ce lot : « 0 € » ne doit jamais s'afficher pour un client non
facturé (« — » et une phrase) ; les prestations se comptent en chantiers et non
en lignes ; et un contrôle qui cherche « 0,00 € » dans une page le trouve dans
« 450,00 € ». `ARCHITECTURE.md` §121.

**LE PRIX ACCORDÉ NE VIT PAS SUR UNE LIGNE (17 août).** Il vit sur l'EN-TÊTE du
devis (`reduction_pourcent`), et c'est le prix de l'arrangement B qu'il a choisi
le 16. Conséquence pratique : **tout ce qui recopie « les lignes » et rien
d'autre l'oublie en silence.** C'est ce qui a produit ses deux défauts du
17 août — la dictée qui retirait la remise puis la voyait revenir, et le « 0 % »
qui laissait une ligne or sur un devis dont le PDF n'imprimait rien. Avant de
toucher à quoi que ce soit qui relise le devis après une écriture, se demander
si l'en-tête repart avec.

**⚠ UN CONTRÔLE QUI RECHARGE N'ÉPROUVE PAS L'ÉCRAN, IL ÉPROUVE LA BASE (17 août).**
`test-reduction-devis-e2e` était vert sur un retrait de remise… en rechargeant la
page juste avant de vérifier. Le défaut vivait précisément dans l'état de
l'écran. Le nouveau cas mesure **sans rechargement**, et il est rouge sans le
correctif.

**ET IL FAUT ÉPROUVER SON GESTE, PAS LE NÔTRE.** La suite vidait la case ; lui
écrit « 0 » par-dessus — viser un champ de 36 px sur un téléphone, sélectionner
un chiffre et le supprimer n'est pas ce qu'on fait. Les deux chemins mènent à
« aucune réduction », un seul était éprouvé.

**LE « PETIT MOINS » EST CODÉ (17 août) — sa proposition B.** Un rond de 26 px
devant le libellé du prix accordé. **Il partage le tiroir des lignes**, sous la
clé réservée `prix-accorde-au-client` : ne pas lui fabriquer un second tiroir,
c'est ce que le patron a fait disparaître le 10 août. Et **le total montre le
prix plein dès l'appui**, alors que rien n'est encore écrit — un geste sans effet
visible pendant six secondes se lit comme une panne.

**⚠ UNE COULEUR POSÉE SUR `<html>` NE PEUT PAS SUIVRE UNE NAVIGATION (16 août).**
Il choisit « Nuit », rien ne change — et c'était exact. Les variables de charte
sont posées par le gabarit RACINE ; une navigation côté client ne le rejoue pas,
donc l'attribut `style` de `<html>` reste celui du chargement initial. **Ni
`revalidatePath` ni `router.refresh()` ne règlent cela** : c'est le navigateur qui
doit repeindre le même élément. Réparé et éprouvé sur SA séquence — appui, onglet,
onglet, sans rechargement (`ARCHITECTURE.md` §119).

**ET LA LEÇON, LA MÊME QUE LE 12 AOÛT :** le contrôle existant était **vert** — il
rechargeait la page entre chaque écran. Le seul chemin où le défaut existe, les
onglets du bas, n'était parcouru nulle part. **Rejouer sa séquence, pas le geste
isolé.**


**LE RAPPEL « FACTURE IMPAYÉE » (16 août) — le quatrième, et le premier qui a un
RYTHME.** Il paraît à l'échéance (envoi **+ le délai de paiement** réglé dans
« Devis & factures », ou le jour de l'envoi si aucun délai ne l'est — son
« A plus B »), montre le **reste dû**, et s'éteint tout seul dès que le règlement
est noté dans « Terminés › TVA ». `ARCHITECTURE.md` §115.

**Trois choses à savoir avant d'y toucher :**

1. **La date de report vit sur le CHANTIER**
   (`chantiers.rappel_facture_repousse_le`), pas sur la facture.
   `trg_facture_immuable` refuse TOUTE écriture sur une facture émise, y compris
   une date d'affichage — l'affaiblir serait le contournement que `CLAUDE.md` §4
   interdit. La relation est de un à un, rien ne se perd.
2. **« Plus tard » est le SEUL moteur du rythme.** Sans geste, la carte reste,
   tous les jours. C'est voulu : une carte qui s'endormirait seule pourrait
   passer un jour où il n'ouvre pas l'application. Et « Plus tard » ne classe
   rien — la facture reste en attente de paiement, ce n'est pas « J'ai vu ».
3. **Les trois rythmes sont une CONTRAINTE, pas un menu.** Une case de saisie
   rouvrirait le « tous les jours » qu'il a explicitement exclu.

**Et le piège de méthode que ce lot a payé, qui vaut pour n'importe quel écran :
la valeur d'un `<input>` ne figure pas dans `innerText`.** Un contrôle qui
cherchait « 1 jours » dans le texte de la page ne pouvait jamais le trouver — il
était vert sur l'écran fautif. C'est la cinquième fois que ce dépôt paie un
contrôle qui mesure zéro. **La capture aussi peut mentir** : `fullPage` a
photographié le milieu du cadre qui défile (`.atlas-fil-defile`), sans une seule
carte, et un montage a écrit `WHERE id = NULL` sans se plaindre — d'où une image
annonçant « 60 jours » au lieu de 30, faute qui était celle du montage et non de
l'application.

**⚠ CHAQUE ARROSEUR PORTE DEUX SBE, PAS UN (17 août) — le bas (toujours 3/4",
sur la ligne) et le haut (au diamètre du corps). Compté depuis ce lot.**

**⚠ LE TRACÉ DU RÉSEAU LATÉRAL EST TRANCHÉ ET CALCULÉ (17 août, planche 73,
répondue par un croquis plutôt qu'en mots).** Plusieurs lignes parallèles
depuis le regard — **avec une règle physique à ne pas oublier** : une
jonction (té 25×25×25) là où le tronc CONTINUE vers une autre rangée (on doit
couper le tuyau), mais RIEN à la toute dernière rangée — le tronc s'y arrête
en se courbant, sans pièce à couper. `listeMateriel()` calcule maintenant
`nombre − ny` tés de ligne, `ny` coudes de fin, `ny − 1` jonctions (jamais
`ny`) à partir de `poser()`. **Ne jamais compter `ny` jonctions** : c'est
l'erreur qu'un lecteur pressé ferait, et c'est exactement celle que sa
correction du 17 août visait.

**LA RÈGLE GÉNÉRALE DERRIÈRE, donnée en croquis le 17 août : compter les
PORTIONS DE TUYAU qui se rejoignent en un point.** Deux portions → coude (le
tuyau se courbe, aucune pièce). Trois portions → té/jonction (on doit couper
le tuyau pour insérer la pièce). C'est le même principe qui classe Départ et
Milieu (3 portions : ça entre, ça continue, ça monte vers l'arroseur) en té,
Fin (2 portions : ça entre, ça monte) en coude, et la jonction du tronc (3
tant qu'une rangée suit, 2 à la dernière) — **à réutiliser tel quel pour
tout futur point de raccordement**, plutôt que de retrouver un cas par cas.

**ET LE NOMBRE QUI EN DÉCOULE, ÉPROUVÉ PAR LUI SUR UN TRACÉ LIBRE (planche
74) : `N` arroseurs sur un réseau ⇒ `N − 1` TÉS, toujours.** Un réseau part
d'une seule ligne et finit sur `N` bouts ; chaque té ajoute un bout. **Ni la
forme du terrain ni l'ordre de raccordement ne changent ce compte.** Il l'a
vérifié en envoyant un croquis délibérément irrégulier (six arroseurs
dispersés, courbes, branches inégales) et en demandant de placer les tés —
c'était un contrôle du raisonnement, pas une demande de dessin. **La formule
de `listeMateriel()` passe ce contrôle sans être modifiée** : sur une grille,
`(nombre − ny)` tés + `(ny − 1)` jonctions **= `nombre − 1`**. Devant tout
doute futur sur un comptage de tuyauterie, c'est le repère qui tranche en une
soustraction.

**⚠ LES FICHES DE NOURRICE EXISTENT MAINTENANT (1 à 6 voies, 17 août) et
REMPLACENT les lignes génériques (électrovanne/regard/programmateur) dès
qu'elles s'appliquent — dans la liste ET dans le registre de prix.
`CATALOGUE.piecesNourrice` porte chaque pièce une seule fois ; **ne jamais
retaper un nom de pièce dans une fiche**, toujours référencer par `ref`.

**⚠ UNE VOIE GOUTTE-À-GOUTTE MODIFIE SA NOURRICE, LES AUTRES VOIES NON
(17 août).** Sa règle : électrovanne MM standard → FF, plus régulateur FF
3/4", plus deux mamelons réduits MM 1"-3/4" et un mamelon fileté MM 1" — par
voie concernée seulement. `CATALOGUE.ficheNourrice(n, combienGoutte)` fait
cette bascule au-dessus de la fiche de base, jamais `CATALOGUE.nourrices[n]`
directement — **les trois endroits qui lisaient la fiche brute
(`dessinerNourrice`, `listeMateriel`, `texteDeLaListe`) passent maintenant
tous par cette fonction**, sans quoi l'un des trois afficherait la fiche
non modifiée. Elle fusionne aussi les lignes de même référence en sortie :
sans cette fusion, le mamelon réduit de la bascule s'affichait à côté de
celui de la fiche de base au lieu de s'additionner avec lui — deux lignes
« 2 u » plutôt qu'une « 4 u ».

**⚠ LE QUINCONCE RETIRE UN ARROSEUR, IL NE LE DÉPLACE PAS (17 août — trouvé
par lui, capture cerclée).** Une rangée décalée porte UNE tête de moins que la
rangée alignée. Le plan et le calcul partagent une seule fonction
(`pointsDeLaPose`) — **ne jamais réintroduire un second calcul de position**,
c'est exactement ce qui a produit le défaut.

**⚠ MESURER UNE COLONNE DE GRILLE : DEUX FAÇONS DE SE TROMPER, payées le
17 août.** (1) Diviser la largeur de la rangée par le nombre de colonnes compte
les marges intérieures comme de la place — 72 px annoncés pour 66,4 réels.
(2) Mesurer la boîte de la CELLULE ne marche pas non plus : une cellule `1fr`
**s'élargit quand son contenu déborde**, donc « déborde » ne se voit jamais.
**La mesure juste est la PART** : contenu de la rangée moins ses marges, divisé
par le nombre de colonnes. Et la leçon générale : **deux mesures qui devraient
tomber pareil valent mieux qu'une seule** — ici le trait d'or et la colonne,
identiques par construction, et c'est leur écart qui a révélé l'erreur.

**⚠ LA BARRE DU BAS PORTE CINQ ONGLETS DEPUIS LE 17 AOÛT, ET ELLE EST JUSTE
À LA LIMITE.** « Paysage » s'ajoute à Chantiers/Planning/Terminés/Réglages, et
la lettre est passée à 8,5 px / 0,14em pour que « CHANTIERS » rentre encore sur
un écran de 360 (sa variante C : 59,8 px pour 66,4 de part, soit 6,2 px de
marge — sans ce changement il débordait de 12,4 px).
**Trois pièges si l'on y retouche :** la largeur du trait d'or est écrite en
dur (`/ 5`) et doit suivre tout ajout d'onglet ; remonter la lettre à 9,5 px
fait déborder à nouveau ; et un sixième onglet ne rentre pas.
`scripts/test-barre-basse-e2e.ts` mesure tout cela à 360 px et exige 6 px de
marge — **ce défaut est invisible en développant sur un grand écran.**

**⚠ NE JAMAIS ÉCRIRE `charger() || {défauts}` — le piège a frappé le 17 août.**
Dès qu'une sauvegarde existe, l'objet de défauts est entièrement sauté : tout
champ ajouté au produit APRÈS sa première visite lui arrive `undefined`, à lui
seul, et sans un mot. On part toujours de `DEFAUTS` et on pose la sauvegarde
par-dessus champ par champ (`arrosage.html`). **Le même piège guette partout
où un état persistant s'étoffe** — et il est invisible en développant, puisque
le navigateur y part vide.

**⚠ L'OUTIL N'A PLUS QUE TROIS SECTIONS (17 août) : point d'eau, CROQUIS,
liste. Le découpage PUIS le plan ont été retirés, sur sa demande** (*« à quoi
sert le 3 ? »* → « enlevez-le »). Le plan de zones dessinait des rectangles
abstraits, utiles au développeur, pas à lui — le sien est celui de la planche
75. **La pose, le découpage et l'affectation aux vannes tournent toujours**,
invisibles, et décident des électrovannes, de la nourrice et des tés. Sa consigne : *« tu supprimes la 3, et la 2 ça doit être la
photo du croquis ».* **Le découpage en secteurs ne s'AFFICHE plus, mais il se
CALCULE toujours** — il donne les couleurs du plan, le nombre d'électrovannes
et la fiche de nourrice. Sont partis avec l'écran : les durées, le cycle total,
et le sélecteur de saison (`etat.saison` reste, à « juillet »). Les contrôles
correspondants lisent maintenant `decouper()` — **ne pas les réécrire sur des
sélecteurs DOM qui n'existent plus.**

**⚠ LA PHOTO DU CROQUIS EST REDIMENSIONNÉE AVANT D'ÊTRE GARDÉE, et c'est
vital :** une photo de téléphone (3 à 8 Mo) ferait sauter `localStorage`
(~5 Mo pour tout le jardin) — et c'est le JARDIN ENTIER qui disparaîtrait au
rechargement, pas seulement l'image. 1400 px, JPEG 0,75. En cas d'échec malgré
tout, on remet l'état d'avant et on le dit. **Et l'écran annonce qu'il ne lit
pas encore les cotes** : page statique, pas de serveur, la lecture demande
`src/server/ai/`.

**⚠ UNE PLANCHE NE RECOPIE JAMAIS UN CALCUL QUE L'OUTIL SAIT FAIRE.** Payé le
17 août : la planche 75 portait une liste de fournitures tapée à la main, avec
un « regard 3 voies » composé de pièces piochées dans plusieurs de ses fiches.
Il l'a lue et a tout de suite vu le mélange. **Le code refusait déjà cette
composition** (§4) — c'est la planche qui l'a faite. Une planche montre ce qui
n'existe pas encore ; tout ce qui tourne déjà se lit dans l'outil.

**⚠ LES TUYÈRES SONT POUR LES PETITS ESPACES : 4 m DE PETIT CÔTÉ, GRAND MAX
(17 août).** Sa règle — « un carré de douze par dix, c'est que des arroseurs ;
les tuyères, c'est un carré de trois par trois, ou un couloir de dix sur
deux ». Le seuil de l'outil était à 8 m : **il était faux du simple au
double**, et faisait partir des pelouses entières en tuyères, donc en
pluviométrie triple. C'est le PETIT CÔTÉ qui décide, et lui seul.
`TUYERE_JUSQUA` dans `arrosage.html`. **Le repli vers les tuyères au-delà de
4 m est interdit** : si aucune turbine ne pave, l'écran le dit plutôt que de
rendre un plan posable et faux.

**⚠ UN SECTEUR, UNE PLUVIOMÉTRIE — et le TYPE ne suffit pas à le garantir.**
La clé de groupe de `decouper()` porte le type, la famille **et la
pluviométrie**. Sans elle, deux turbines de buses différentes (5,9 et
6,1 mm/h) se retrouvaient sur la même vanne, ouverte pour une seule durée.
Le défaut est resté invisible tant que les deux pelouses d'exemple étaient de
familles différentes ; **c'est le coloriage par réseau qui l'a montré**, en
leur donnant la même couleur. Ne pas retirer la pluviométrie de cette clé.

**⚠ Ø25 PAR DÉFAUT DU COMPTEUR AU REGARD, Ø32 SEULEMENT SI LE CALCUL LE
DÉMONTRE (17 août).** Hazen-Williams sur le débit du PLUS GROS SECTEUR — les
vannes s'ouvrent l'une après l'autre, prendre la somme surdimensionnerait
chaque chantier. **Le calcul ne couvre QUE l'amenée** : ni antennes, ni
raccords, ni électrovanne — un « le Ø25 suffit » est un plancher, pas une
garantie, et l'écran le dit. **Les diamètres INTÉRIEURS sont `provisoire`** :
ils dépendent de la pression nominale (PN6/PN10/PN16), non précisée, et se
tromper de gamme fausse le verdict dans le sens dangereux.

**⚠ UN CONTRÔLE DOIT GARDER UNE RÈGLE, PAS UN JARDIN.** Trois cas ont rougi le
17 août sans qu'aucun défaut existe, simplement parce que ses règles avaient
changé le jardin d'exemple : une portée de 3,6 écrite en dur, une référence de
buse nommée, une boucle de cinq clics pour vider six zones. Ils lisent
désormais la portée réelle de chaque zone, **demandent au plan quelle
référence il commande**, et retirent jusqu'à ce qu'il n'en reste plus. Devant
un cas qui rougit après un changement de règle métier, se demander d'abord
s'il gardait un nombre plutôt qu'un invariant.

**⚠ LE PARCOURS COMPLET DU PRODUIT EST ÉCRIT — il l'a dicté le 17 août, et il
est dans `TODO.md` § « 0 quaterquadragies AA », en dix étapes avec leur état.**
À lire avant de décider quoi coder ensuite : sept des dix sont faites, et les
confondre ferait refaire ce qui existe. **Deux blocages de structure y sont
nommés, à ne pas contourner par une invention :** la page publiée est statique,
donc elle ne peut pas LIRE une photo (l'IA vit dans `src/server/ai/`) ; et il
n'existe pas de plan d'ensemble du jardin, donc **le regard n'a nulle part où
se poser** — chaque zone est dessinée seule, l'outil ignore où la pelouse est
par rapport au massif. Le placer « quelque part » serait inventer un jardin.

**⚠ `decouper()` DIT MAINTENANT QUEL ARROSEUR EST SUR QUELLE VANNE
(`reseauDuPoint`), et le plan colorie d'après CETTE liste.** Ne jamais
recalculer l'affectation dans le rendu — c'est la divergence qui avait produit
l'arroseur en trop du quinconce. Trois règles tiennent ce découpage, chacune
gardée par un contrôle vu rouge : la coupe suit **l'ordre de pose** et reste
**d'un seul tenant** (une vanne dessert une bande, jamais un arroseur sur
deux) ; elle se fait **au point près et non à la rangée** (une rangée peut
dépasser la limite à elle seule) ; et le **débit annoncé d'un secteur est
celui de ses arroseurs réels**, jamais le total divisé en parts égales.

**⚠ LE DÉBIT D'UNE TURBINE NE DÉPEND PAS DE L'ARC — sa règle du 17 août, et
c'est elle qui a débloqué les six familles.** *« Les débits, portées qui sont
dans le tableau sont donnés pour les arroseurs en 360 degrés ; c'est les mêmes
données que pour 90 ou 180 degrés. »* Le chiffre unique du tableau vaut donc à
tous les arcs, et un passage d'`arrosage-catalogue.js` le recopie sur le 90° et
le 180° — **des turbines SEULEMENT**. Les tuyères gardent leurs valeurs par
angle, qui diffèrent vraiment (6-VAN : 0,27 à 90°, 0,32 à 360°). **Ne jamais
diviser par l'arc, et ne jamais étendre l'uniformisation aux tuyères** : deux
contrôles opposés gardent ce couple, et chacun a été vu rouge sur son défaut.

**⚠ UNE TURBINE NE PREND PAS UN CORPS DE TUYÈRE — défaut vu sur une CAPTURE,
par aucun des 39 contrôles d'alors.** Le jour où les turbines sont devenues
posables, la liste comptait encore 22 corps 1800 et 22 SBE 1/2" pour un jardin
dont 11 arroseurs étaient des turbines. `listeMateriel()` compte maintenant le
corps **par famille** et le SBE du haut **par diamètre de corps**. Et le corps
d'une turbine **ne se choisit pas** (la buse 0,75 du 3504 ne va que dans un
corps 3504) : `CATALOGUE.corpsDeLaBuse` les apparie par la référence
(`RA3504-B075` → `RA3504`). **Cette convention de référence est une dette** —
un contrôle exige que chaque buse de turbine posable trouve son corps, sinon
une transcription future ferait manquer un corps en silence. **Reste à faire :
le deuxième sélecteur de corps**, pour qu'il choisisse hauteur et options des
turbines comme il le fait des tuyères. Rien n'est faux en attendant.

**⚠ UNE BUSE SANS SES TROIS ANGLES (90°/180°/360°) N'EST JAMAIS CHOISIE SEULE
(17 août).** Les R-VAN Rain Bird se vendent en DEUX références par taille — une
réglable 45°-270° (jamais 360°), une fixe 360° (jamais autre chose). `busesDe()`
exige les trois angles sur une même référence avant de la rendre poseable ; les
deux restent visibles dans le registre de prix. **Ne pas relâcher cette
exigence à deux angles** : une version antérieure du filtre a laissé passer la
réglable seule, et le calcul de l'intérieur d'une pelouse (qui a besoin du
360°) a produit « Mesures à compléter » au lieu d'un plan.

**⚠ LES CORPS SONT ENTRÉS (Rain Bird 1800, Hunter Pro-Spray/I-Spray), MAIS
AUCUN N'EST CHOISI PAR DÉFAUT.** Quatre hauteurs, trois options — un choix de
chantier qu'il n'a pas encore tranché. Ne pas en supposer un « raisonnable » :
c'est exactement le genre de décision qu'il a réservée depuis le début.

**⚠ SA RÈGLE DE POSE (17 août), et l'outil faisait l'inverse.** « 80 % minimum
entre chaque arroseur. Portée 5 m : ~5,50 m, 6 m max, 5 m étant la perfection.
Jamais moins. 4 m, 3 m : JAMAIS. » Donc **écart ∈ [portée ; 1,2 × portée]** — le
recouvrement se mesure sur l'écart, pas sur la portée. **Ne pas resserrer sous
la portée par prudence** : c'est un arroseur de trop tous les quatre mètres, donc
un secteur de plus et un devis plus cher.

**⚠ ET LE CHOIX DE BUSE OBÉIT À CETTE RÈGLE.** Une turbine de 9 m ne pave pas une
pelouse de 12 m de large ; l'outil prend la plus grande buse qui pave les deux
côtés (`paveSelonSaRegle`). Ne pas revenir à « la plus grande qui rentre » suivie
d'une alerte : cette version-là criait sur toutes les zones, y compris les
bonnes, et une alerte qui parle à tort s'apprend à être ignorée.

**⚠ SES PRIX NE SONT JAMAIS DANS LE CATALOGUE (17 août).** Sa consigne : les
tarifs imprimés sont des prix CLIENT, ils ne s'enregistrent pas — pas même en
commentaire. Ses prix négociés se saisissent dans `appli/arrosage-tarifs.html`
et vivent dans son navigateur. **Une case vide reste vide** : le total du plan
annonce les lignes manquantes plutôt que de les combler. Les mélanger ferait
chiffrer un devis au prix public, et ça ne se verrait pas — le total reste
plausible.

**⚠ UN ARROSEUR = UN CORPS + UNE BUSE, et le débit se LIT par arc.** Sa page du
17 août (Aqua Plus 2026 p. 8, buses VAN) : le débit d'un quart de tour n'est pas
le quart du tour complet sur les petites buses. Ne pas « simplifier » en
divisant — un contrôle mesure 1,64 m³/h sur une zone qui retient la 6-VAN, et
1,62 trahirait la division. Les corps escamotables manquent encore.

**⚠ LE CATALOGUE D'ARROSAGE EST À LUI, PAS À NOUS (17 août).** Il a dit
« plusieurs choses sont fausses », et il envoie ses photos d'arroseurs et ses
nomenclatures. `appli/arrosage-catalogue.js` les reçoit ; **chaque entrée porte
une `source`** (`'patron'` ou `'provisoire'`), et l'écran compte ce qui reste
provisoire. **Ne jamais présenter une valeur provisoire comme acquise**, et ne
jamais composer une **nourrice** absente : `CATALOGUE.nourrices` est vide parce
qu'il en donnera les fiches. **Aucun plafond à six voies** (sa réponse du
17 août) — et **ne pas fabriquer une nourrice de douze en doublant celle de
six** : une seule grande ou deux petites, il ne l'a pas tranché. L'écran annonce la fiche
manquante — c'est voulu, ce n'est pas un trou à boucher. Détail complet dans
`TODO.md` § « 0 quaterquadragies ».

**⚠ LE RECOUVREMENT (80 %) EST UNE LECTURE À CONFIRMER.** Sa phrase : « il faut
un recouvrement d'au moins quatre-vingt pour cent ». Lu comme *écart = 80 % de
la portée*. Réglable à l'écran, et l'écart en mètres y est écrit pour qu'il
tranche d'un regard. Passer de 100 à 80 % fait passer le jardin d'exemple de 8 à
9 secteurs : ce réglage décide du nombre d'arroseurs, donc de la facture.

**⚠ DEUX PAGES ESSAYABLES, ET LE CALCUL EST DANS UN TROISIÈME FICHIER (18 août).**

- `appli/arrosage.html` — l'outil complet : le point d'eau, le croquis, la liste.
- `appli/arrosage-croquis.html` — sa demande du 18 août : **la photo et la
  marque, rien d'autre**, puis le plan en couleur et les pièces en casiers.
- `appli/arrosage-calcul.js` — **le calcul, partagé par les deux.** Ni l'une ni
  l'autre ne calcule quoi que ce soit : elles dessinent ce qu'il rend.

**Le piège de ce partage, payé le jour même.** `corpsCourant()` était resté dans
`arrosage.html` : toute page AUTRE que celle-là partait en `ReferenceError` dès
qu'un jardin posait une tuyère, et l'écran rendait *« la liste se remplit dès
qu'un jardin est lu »* — un vide qui ressemble à un état normal. Les 73 et les
105 suites étaient vertes ; aucune ne demandait la liste d'un jardin MIXTE.
**À toute extraction, relire le fichier de DÉPART, pas celui d'arrivée**
(`ARCHITECTURE.md` §126).

**Et la clé de sauvegarde sépare les deux pages.** Le module lit
`window.CLE_ETAT` ; la maquette pose `atlas-arrosage-croquis`. Sans cela,
l'essayer effacerait le jardin qu'il a saisi dans l'outil.

**⚠ LE PLAN D'ARROSAGE : LA PAGE ESSAYABLE EST `appli/arrosage.html` (17 août).**
Sa consigne, après les trois planches : *« je veux que tu code rien, d'abord des
maquettes dynamiques en .html que je puisse essayer, pas de photo »*.

- **Elle vit dans `appli/` et NON dans `docs/maquettes/`, et ce n'est pas un
  rangement.** Les planches y sont sans JavaScript parce que son lecteur n'en
  exécute pas ; or il demande à essayer. `appli/` est le seul dossier PUBLIÉ du
  dépôt (`pages.yml`) : c'est le seul endroit où la page s'ouvre dans un vrai
  navigateur, au téléphone, avec le calcul qui tourne. **Ne pas la « ranger »
  dans `docs/maquettes/` : elle y arriverait vide.**
- **AUCUN PRIX, et c'est SA décision du 17 août** : *« il faut simplement créer
  le plan et la liste du matos à acheter, ensuite moi j'envoie à mes
  fournisseurs, ils me font un devis, puis je repasse par le circuit normal de
  l'application »*. La sortie est une liste de QUANTITÉS. Un contrôle refuse
  tout montant en euros — ne pas le contourner par bonne volonté.
- **Elle est gardée par TROIS suites, toutes jouées avant publication** depuis
  le 18 août : `appli/tests/e2e.js` (105), `essai-arrosage-detaille.cjs` (73) et
  `essai-croquis.cjs` (25). Les deux dernières avaient leur adresse écrite en
  dur et ne barraient donc **aucune** mise en ligne — c'est ce qui a laissé
  passer le défaut de `corpsCourant`. Elles lisent `BASE_URL` maintenant.
- **Ce que l'essai apprend et qu'aucune planche ne disait** : sur « au mieux »,
  les deux pelouses passent en turbines et le jardin tombe de huit secteurs à
  quatre. Le jardin de départ garde les tuyères pour que la bascule se voie.
- **Les prix fournisseurs : ne pas tenter d'aller les chercher.** Chausson et
  Aqua Plus sont refusés par le mandataire réseau (vérifié), et leurs sites
  n'auraient que des prix publics. La voie est ailleurs, et elle existe déjà :
  Chausson laisse **télécharger le tarif négocié en Excel/CSV** depuis le compte
  client, et Atlas sait importer un tarif Excel/CSV.
- **Il a proposé de joindre ses devis fournisseurs** : ils serviront au
  catalogue de matériel (désignations, références), pas aux prix.

**LE PLAN D'ARROSAGE AUTOMATIQUE (17 août) — TROIS MAQUETTES, RIEN N'EST CODÉ.**
Sa demande : *« un outil pour les paysagistes pour réaliser des plans d'arrosage
automatique »*. Terrain neuf — rien dans le produit ne parlait d'arrosage.

- **Les planches** : `docs/maquettes/69-le-plan-darrosage.html` (par où il entre
  son jardin), `70-le-debit-ne-se-partage-pas.html` (le découpage en secteurs,
  **rien à y choisir**), `71-ce-qui-sort-du-plan.html` (devis, carte du coffret,
  plan client). **Sa décision est attendue sur deux points**, listés dans
  `TODO.md` § « 0 quaterquadragies ».
- **TOUS LES NOMBRES SONT CALCULÉS**, pas écrits : cinq mesures entrent
  (dimensions des zones, débit au seau), le reste en découle — arroseurs,
  débits, secteurs, durées, cycle, nomenclature. **Ne pas retoucher les planches
  à la main**, elles divergeraient : `scripts/engendrer-maquette-arrosage.mjs`.
- **Le calcul qui commande tout** : le robinet donne 1,80 m³/h, le jardin en
  demande 8,47 → huit secteurs, cycle de 3 h 14. **Deux règles passent avant le
  remplissage** — une seule pluviométrie par secteur (une vanne ouvre son
  secteur entier, pour la même durée) et un seul rythme par secteur. Les
  mélanger, c'est trois fois trop d'eau d'un côté, quoi qu'on règle ensuite.
- **Le défaut à ne pas recommettre, il a été commis ici** : le champ `materiel`
  (une chaîne) écrasé par l'objet du catalogue fondait les deux pelouses —
  turbines et tuyères — dans le même secteur. La planche s'affichait
  parfaitement. C'est un cas de contrôle depuis.
- **Deux défauts sortis d'une CAPTURE et d'aucun test** (les 6ᵉ et 7ᵉ de ce
  dépôt) : le matériel affiché en clé technique (« tuyere »), et la cote « 12 m »
  rognée en **« 2 m »** par le cadre du plan — texte entier dans la page, donc
  invisible à tout contrôle de DOM. Le contrôle compare maintenant les **boîtes**.
- **Ce qui n'est PAS ouvert, et qu'il faut dire** : pertes de charge et
  dimensionnement des tuyaux. Sans effet sur un pavillon en PE 32, déterminants
  sur une longue ligne.
- **L'arrosage rejoint la fiche d'entretien** (mise en route, hivernage) : deux
  lignes de modèle, pas un quatrième parcours.

**LA FICHE DE CHANTIER TOURNE (18 août) — le parcours entier est codé.** Il a
demandé le 16 août de recréer les fiches de chantier d'une autre application
(paysagistes en contrat d'entretien : cocher ce qui a été fait, envoyer au
client). Le modèle, l'écran des réglages, le passage et le rapport du client
existent. Le détail, et les deux versions du repli qui ont été refusées par leur
propre contrôle, sont dans `ARCHITECTURE.md` §128.

**Ce qu'il faut savoir avant d'y toucher :**

- **le repli lit TOUT l'historique envoyé du client**, pas son dernier passage.
  Ne pas « simplifier » vers le dernier passage : une taille de haie d'automne
  disparaîtrait dès le passage de mars, et il ne pourrait plus la cocher en
  octobre ;
- **les lignes d'un passage sont une COPIE du modèle**, le nom du client aussi
  (recopié à l'envoi). Une jointure serait plus courte et fausse au premier
  retrait ;
- **le tri « seulement ce qui a été fait » est en BASE**, pas à l'affichage. Le
  faire à l'écran laisserait les dix-sept autres lignes dans le HTML du client ;
- **il reste deux conforts non faits** : le PDF du rapport, et le « J'ai bien
  reçu » horodaté sur la page du client (`TODO.md` § « La fiche d'entretien »).

Ce qui suit décrit l'état du 16 août et reste vrai sur les décisions :

- **LE MODÈLE EST EN BASE depuis le 16 août** (migration `0051`). Un seul par
  entreprise, aucune fiche rangée par client. Il ne se sème PAS tout seul à
  l'ouverture d'un écran : la pose est un geste (`poserModeleFourni`). L'écran
  des Réglages reste à écrire.
- **TOUT EST TRANCHÉ le 16 août** : familles sur le chantier, seulement ce qui
  a été fait chez le client, la molette du TÉLÉPHONE (« la A »), et **un seul
  modèle** pré-rempli à chaque envoi — rien n'est rangé par client. L'ordre de
  construction est dans `TODO.md` § « La fiche d'entretien ».
- **Une lecture à confirmer d'un mot** : le pré-remplissage se fait d'après le
  DERNIER PASSAGE du client, pas depuis le modèle à chaque fois — sinon il
  réajusterait douze fois par an.
- **PAS DE SIGNATURE, décidé le 16 août.** Ne pas la rouvrir par bonne volonté :
  le client est absent onze fois sur douze, et sur sa propre capture de l'autre
  application les deux signatures étaient « Non signé ». La preuve tient à
  l'horodatage et à l'empreinte du contenu, comme pour l'acceptation d'un devis.
  **Et un rapport sans signature ne doit pas AVOIR L'AIR incomplet** : pas de
  « Non signé » en gris — un contrôle le tient.
- **L'envoi est celui du devis, et RIEN NE PART TOUT SEUL** (`docs/A-FAIRE.md`
  §5, tranché le 3 août). Le mot « automatique » qu'il emploie désigne le message
  préparé, pas l'expédition.
- **L'invariant à ne pas perdre** : un rapport déjà envoyé ne change plus jamais
  quand le modèle change. Il est signé et parti chez le client.
- **Le temps passé se choisit à la MOLETTE, pas au clavier** (16 août) —
  `docs/maquettes/65-choisir-l-heure.html`. La molette Atlas y est faite sans
  JavaScript (accroche + repère collé) : le procédé, et ses trois pièges, sont
  décrits dans `PROJECT_STATE.md`. Ne pas la refaire en suivant le défilement
  image par image, ça se désynchronise sur un téléphone chargé.
- **C'est un TROISIÈME parcours**, pas une case en plus : contrat → passages →
  rapport, à côté de devis → facture.
- **Le piège à ne pas recopier** : l'autre application liste les vingt
  prestations avec « Vrai »/« Faux ». Quatre étant faites, le client lit seize
  fois « Faux » sur un passage qu'il paie.
- **Les planches sont ENGENDRÉES** (`scripts/engendrer-maquette-fiche-entretien.mjs`)
  d'une seule liste : ne pas les retoucher à la main, elles divergeraient.

**« LE NOUVEAU CHANTIER » A GROSSI (16 août) — dessiné le matin, choisi et codé
dans la journée.** Sa réponse devant `docs/maquettes/67` : **« les capitales,
gros et très gras »** — 13 px, graisse 800, interlettrage 0,22 em, rond de
42 px, signe inchangé à 20. Les valeurs vivent dans `globals.css`
(`.atlas-mot`, `.atlas-rond`).

**⚠ `docs/maquettes/24-le-bouton-retenu.html` n'est PLUS la référence du
libellé** — elle porte un bandeau qui le dit, et renvoie à la 67. Elle reste
celle de l'onde, des trois tours et des onze grains, qui n'ont pas bougé. Ne pas
« ré-harmoniser » le reste sur ses chiffres.

**Et ne pas rétrécir le mot pour faire tenir autre chose à côté :** à 360 px, le
mot, l'écart et le rond font 237 px pour 308 disponibles.
`test-bouton-nouveau-chantier-e2e.ts` mesure les deux dérives — le retour au
libellé minuscule et la coupure en « … ».

**Et un piège de la page unique, corrigé au passage.**
`scripts/fusionner-maquettes.mjs` préfixe les identifiants pour qu'ils ne se
marchent pas dessus d'une maquette à l'autre. Il ne le faisait **que dans le
corps** : `#t-3:checked ~ …` et `label[for="t-3"]` restaient nus dans la feuille
de style et ne désignaient plus rien. La planche s'affichait parfaitement et ne
répondait à rien — aucune capture ne le montre. Les deux sont réécrits ensemble
depuis, et la fusion refuse toute référence orpheline.

**LE PRIX ACCORDÉ AU CLIENT (16 août).** « Fais cinq pour cent sur le montant du
devis » : une remise en pourcentage, sous le total, qui suit jusqu'à la facture
et au relevé de TVA. Son choix : l'arrangement **B** de `docs/maquettes/61`, le
plus cher des trois — **ne pas le rouvrir**, le coût lui a été annoncé avant.

**⚠ TROIS PIÈGES DE CE LOT, tous payés une fois :**

1. **Ne JAMAIS recalculer un total ailleurs qu'en appelant
   `totauxAvecReduction`** (`src/lib/reduction-devis.ts`). B n'est pas une ligne
   du tableau : tout endroit qui additionne des lignes à la main oublie la
   remise, et c'est un montant faux sur un document parti chez un client.
2. **`total_ht` est le montant NET**, réduction déduite. Le relevé de TVA,
   l'export comptable et les paiements y cherchent ce qui est dû.
3. **Pas de « moins » typographique dans un PDF.** `−` (U+2212) fait lever
   `pdf-lib` et plus aucun devis ne se génère. L'écran, lui, l'affiche très
   bien — le défaut est invisible partout ailleurs.

**Ce qui n'a pas été parcouru ici** : le geste à la VOIX, faute de transcription
et de modèle sur cette machine. `ARCHITECTURE.md` §116.

**UN JOUR BARRÉ N'EST PAS UN JOUR PRIS (16 août).** Sa capture de l'écran
d'envoi, et un défaut de PHRASE, pas de règle.

1. **Ce qu'il voyait.** Le 18 refusé, sans savoir pourquoi — et l'écran écrivait
   « les jours barrés sont déjà pris » alors qu'il n'y avait rien dessus.
2. **Ce qui se passe vraiment.** Un jour barré répond à « un chantier de CETTE
   durée peut-il y COMMENCER ? ». Deux jours partis du 18 déborderaient sur le
   19, qui est plein. **Reproduit avant de corriger**, et la règle est juste.
3. **Ce qui a changé.** La phrase nomme la durée — et ce faisant, elle montre le
   levier : la durée se change juste au-dessus du calendrier.
   `src/lib/jours-barres.ts`, `ARCHITECTURE.md` §115.
4. **`dureeDemiJournees` n'a pas de valeur par défaut sur `Calendrier`**
   (`number | null`), et il faut que ça le reste : le patron a droit à la durée,
   **son client non** — consigne tenue par `test-creneaux-planning.ts`, qui a
   refusé la première version de ce lot (*« la durée du chantier a fuité vers la
   page du client »*). Un défaut silencieux ferait pencher un écran du mauvais
   côté sans que personne ne le décide.
5. **Aucune règle de réservation n'a bougé.** Si un jour paraît mal barré,
   chercher dans `disponibilites.ts`, pas dans cette correction.

**ET UN RAPPEL QUI VIENT DE RESSERVIR (16 août).** Il signale « la demi-journée
ne s'affiche pas sur le planning » : c'était vrai la veille, corrigé la nuit même
(§111), et **son banc avait une version de retard** — sa fiche d'état le disait
en toutes lettres. Lire la fiche AVANT de chercher dans le produit a fait gagner
la moitié de l'échange.


**LE MICRO DU DEVIS (15 août) — et le seul piège qu'il porte.** Il peut
désormais dicter des corrections dans le devis : « supprime la deuxième ligne »,
« monte la taille de haie à 350 », « rajoute le broyage à 500 », « fondage du
bois » pour « Fendage du bois ». Elle **propose**, il **coche** — sa proposition
A (`docs/maquettes/54`). Rien ne bouge avant son appui.

**⚠ LE PIÈGE, ET IL EST À DIRE PLUTÔT QU'À TAIRE :** la feuille de confirmation
**remplie n'a jamais été parcourue de bout en bout ici**. Cet environnement n'a
ni service de transcription ni modèle. Ce qui est éprouvé : la règle sans
navigateur (`scripts/test-retouches-devis.ts`, 27 cas) et le micro au navigateur
(`scripts/test-dicter-dans-le-devis-e2e.ts`, 5 cas). Le raccord voix → feuille ne
l'est pas. **Si le patron signale que « ça ne comprend rien », commencer par
vérifier qu'une clé est bien posée sur son banc** (`npm run verifier:ia`) avant
de chercher dans la règle.

Trois refus sont dans le code et ne se négocient pas : aucun prix ne s'invente,
deux lignes qui se ressemblent rendent « à préciser », un nom reconnu nulle part
ne se rabat pas sur le numéro de ligne. `ARCHITECTURE.md` §113.

**ET DEPUIS LE 20 AOÛT, LE MÊME MICRO PREND LE CHANTIER ENTIER.** Sa demande :
*« qu'il appuie sur la note vocale, qu'il parle en expliquant les tâches à
faire, et que l'intelligence artificielle comprenne et rédige ça sous forme de
belles phrases »*. Il raconte — « j'aimerais tailler ma haie, enfin je ne sais
plus, je crois vingt mètres linéaires […] couper les inflorescences des
hortensias, et tondre la pelouse » — et il obtient trois lignes à cocher :
**Taille de haie** (20 ml), **Taille des inflorescences d'hortensias**, **Tonte
de la pelouse**. Rien n'a changé à l'écran : c'est l'invite du modèle qui tient
les deux façons de parler, parce qu'elles arrivent mêlées dans la même dictée.

**⚠ ET LE MÊME PIÈGE, EN PIRE.** « Belles phrases » est une promesse tenue par
un modèle de langage, et **rien ici ne peut la mesurer** — ni cet environnement,
ni la CI, qui pose une clé de remplacement. `npm run verifier:dictee` envoie sa
dictée entière au vrai modèle et vérifie les trois lignes, la mesure retenue et
l'absence de prix inventé ; **il n'a pas encore été joué**, faute de clé, et il
sort en erreur plutôt que de rendre un vert vide. À jouer depuis son espace
avant de considérer la promesse tenue. Ce qui EST éprouvé ici : tout ce que le
dépôt fait de la réponse du modèle, et la règle qui dit ce qui trahit une phrase
recopiée (`src/lib/redaction-lignes.ts`, confrontée à ses propres phrases).

**LA LIGNE DU PLANNING PORTE SES TROIS INFOS (15 août).** « 14 août · journée »,
« 17 août · matin · ½ journée », « 21 août · matin · 3 jours » — la date, le
moment de départ, la durée, **toute la ligne en or**. Sa demande sur la
maquette 59 : *« je veux journée et toute la ligne »*.

**L'INVARIANT À NE JAMAIS PERDRE, et il n'est pas d'écriture :** « matin » ne
s'écrit **jamais sans sa durée**. Seul, il redit le défaut du 13 août — *« ça
laisse à penser que juste le matin est bloqué »*. C'est le nombre accolé qui le
rend honnête. Un contrôle balaie les deux cents durées pour qu'un allègement
futur ne les sépare pas en silence (`ARCHITECTURE.md` §111).

**Et ce qui a été perdu au passage, sciemment :** « du 21 au 25 août ». La ligne
ne dit plus quand un chantier long **finit**, et les week-ends sautés interdisent
de le recalculer de tête. **Ne pas le remettre sur la ligne sans qu'il le
demande** — il y a été retiré pour faire tenir le nombre de jours ; sa place
serait la feuille du chevron.


**LA TVA AU PAIEMENT (16 août).** Sa question : *« si un client ne me paie pas,
la facture rentre quand même dans mon relevé »*. Elle était fondée : pour une
prestation de services, la TVA est due **à l'encaissement** (CGI art. 269-2-c),
et les débits — ce que faisait Atlas — sont une **option** qui se demande.

Quatre choses à savoir avant d'y toucher :

1. **Le défaut a CHANGÉ** (`entreprises.tva_exigibilite` = `encaissements`). Ne
   pas le remettre aux débits « pour retrouver l'ancien comportement » : c'est
   l'ancien comportement qui était faux.
2. **La migration 0045 a posé un règlement sur chaque facture déjà émise**, daté
   de son émission. C'est ce qui empêche un trimestre déjà déclaré de retomber à
   zéro. Ces lignes portent `origine='reprise'` et l'écran le dit — ne pas les
   effacer, et ne pas les faire passer pour des observations.
3. **Un acompte se compte au PRORATA du TTC**, et le règlement qui solde reçoit
   le reliquat. Sans cela, la somme des lignes du relevé ne tombe plus sur la
   facture, à un ou deux centimes près — et personne ne sait expliquer l'écart.
4. **Les refus ne LÈVENT jamais.** `new Decimal("zéro")` jette : une exception
   en action serveur devient un identifiant opaque chez lui. Tout refus passe
   par une valeur de retour, avec sa phrase.

Ce qui n'est PAS fait, et qu'il a choisi : le **rapprochement bancaire**
(`docs/A-FAIRE.md` §13, maquette `atlas-banque-rapprochement.html`). Il demande
un prestataire agréé, donc un contrat. La saisie à la main reste de toute façon
nécessaire — l'accès bancaire se coupe tous les 90 jours.

Le reste : `ARCHITECTURE.md` §110.


**⚠ UNE DATE CALCULÉE DEPUIS « AUJOURD'HUI » EST UNE BOMBE À RETARDEMENT (16 août).**
`test-pastille-equipe-e2e` visait `+ 20 jours` : jeudi le jour où il a été écrit,
**samedi** deux jours plus tard — et le planning refuse le week-end par
construction, donc ni journée rendue, ni bouton. Le message accusait le bouton ;
le bouton allait très bien. **Devant un rouge sur une suite qui touche au
planning, regarder d'abord quel jour de la semaine elle vise.** Corrigé avec
`estWeekEndIso`, et éprouvé dans les deux sens.

**LE DEVIS QUI TARDE : CODÉ (16 août).** Ses trois mots — *« la B et 4 »* puis
*« le G »* — sont appliqués : carte teintée avec le compte des jours, 4 jours par
défaut, libellé **« Chantier sans devis »**, premier des trois réglages. Détail et
deux points laissés en suspens : `TODO.md` §0 novivicies.

**⚠ L'ORDRE DES CARTES DE L'ACCUEIL EST UNE RÈGLE, PAS UNE CONCATÉNATION** —
`src/lib/ordre-notifications.ts`, deux décisions du 16 août : les rappels passent
devant (« fait la B »), ET une place est garantie aux réponses de clients
(« ok alors fait le »). La règle d'origine — *« les réponses d'abord, quelqu'un a
agi, cela prime sur un silence »* — est datée : ne pas la restaurer en la lisant
quelque part. `ARCHITECTURE.md` §112.

**⚠ IL Y A MAINTENANT TROIS RAPPELS, PAS DEUX** — `src/lib/rappels.ts`. Le
troisième se lit sur le CHANTIER (`created_at`, `devis_envoye_at`) et non sur un
envoi : un devis jamais parti ne laisse aucune ligne dans `envois_devis`.

**PHOTOGRAPHIER PLUTÔT QUE DÉCRIRE, ET LE FAIRE SUR LA BONNE SCÈNE.** Deux fois
dans ce lot, la description était fausse et l'image l'a dit : (1) j'ai annoncé
que sa carte passait derrière dès UNE réponse en attente — il en faut deux ;
(2) « montrer trois cartes » semblait résoudre le rang, et l'image montre la
troisième sous le bord de l'écran. `scripts/capture-rang-trois-cas.sh` monte la
scène minimale et rend le code même en cas d'échec.

**LA LEÇON DE CE PASSAGE, ET ELLE VAUT AU-DELÀ :** une confusion entre deux
libellés **n'existe qu'en contexte**. Montrer une ligne seule ne prouve rien —
c'est côte à côte avec sa voisine qu'elle se juge, et la règle tenue porte donc
sur les VOISINES, pas sur toutes les paires. C'est le patron qui l'a vu, pas un
contrôle.

**ET UN PIÈGE DE PLUS, LE 22e : UNE PROPRIÉTÉ VALIDE QUI NE FAIT RIEN.**
`.atlas-fil-defile` déclarait `scroll-snap-type: y proximity` depuis le premier
jour, et aucun enfant n'avait jamais déclaré `scroll-snap-align`. La propriété
était inerte, et rien ne pouvait le dire — elle est parfaitement valide. Sa
conséquence : une carte s'arrêtait où le doigt la laissait, son étiquette effacée
par le fondu de 18 px du cadre. *« Le premier message est trop haut et le début
n'est pas visible. »* Corrigé, et mesuré : une carte s'arrête à 24 px du bord.

**⚠ LA RUBRIQUE NOTIFICATIONS EST CODÉE DEPUIS LE 14 AOÛT** — `src/lib/rappels.ts`,
`src/app/reglages/notifications/`, `drizzle/0043_rappels_notifications.sql`. Deux
rappels réglables (« devis sans réponse », 7 j ; « chantier fini pas facturé »,
3 j), un interrupteur chacun, et le délai qui se tape : « Au bout de [ N ] jours »,
bornes 1–90, rangé sur `entreprises`. **Ne pas le redessiner.** Sa demande n'y est
pas : ces deux-là parlent d'un devis PARTI, lui d'un devis JAMAIS parti.

**LA LEÇON DE CE LOT, ET ELLE A COÛTÉ DEUX RÉÉCRITURES : CHERCHER CE QUI EXISTE
AVANT DE DESSINER.** La planche a décrit deux fois un monde disparu — d'abord un
écran de notifications déjà dessiné le 13, puis un délai déjà codé le 14. **Le
dossier `maquettes/` (l'application) et `docs/maquettes/` (les décisions) sont
deux endroits distincts, et le code en est un troisième** — regarder les trois
avant de dessiner, jamais un seul.

**ET HUIT MAQUETTES N'ÉTAIENT ATTEIGNABLES PAR AUCUN CHEMIN** (38, 39, 41, 42,
43, 46, puis 47 et 53 apportées par la fusion) : ni page unique, ni sommaire. `TODO.md` l'affirmait sans conséquence ; c'était
faux. `fusionner-maquettes.mjs` refuse désormais une maquette orpheline, un lien
mort dans le sommaire, et un numéro porté deux fois. **Avant d'écrire une
nouvelle planche, jouer `node scripts/fusionner-maquettes.mjs` : il donne le
prochain numéro libre en refusant le doublon.**


**« L'APPLI NE MARCHE PLUS » — ELLE MARCHAIT (14 août, tard).** Son iPhone
proposait de télécharger un fichier au lieu d'ouvrir Atlas. **Son espace de
travail s'était éteint** : GitHub arrête un espace inactif au bout d'une
trentaine de minutes, l'adresse survit, plus personne ne répond, et Safari
propose d'enregistrer ce silence.

**COMMENT ÇA S'EST DIAGNOSTIQUÉ SANS LUI, ET À REFAIRE PAREIL :** la fiche
d'état que son espace publie tout seul —
[issue #47](https://github.com/florianmarrins0978-svg/Atlas-app/issues/47).
Elle donnait la branche suivie, le commit récupéré (`08a5377` : le correctif
était bien arrivé) et « serveur : répond ». **Sa date est le premier
diagnostic** : réécrite tous les quarts d'heure, un silence de plus de vingt
minutes signifie « espace arrêté », pas « serveur en panne ».

**Ne pas conclure « c'est sa machine » sans avoir éprouvé le code**, parce que
la batterie tourne en mode DÉVELOPPEMENT et que son banc sert du **bâti** :
`npm run build`, puis `npx next start` avec `ATLAS_PROFIL=banc` — et vérifier
que `/` et `/login` rendent `200 text/html`. Sans ce profil, on obtient deux
erreurs qui n'accusent que le poste d'essai (`UntrustedHost`, puis
`LLM_PROVIDER vaut « dev » en production`).

**Ce qui a été ajouté pour lui :** `docs/ESSAYER.md` porte une section
« L'application ne s'ouvre plus du tout », avec sa capture décrite dans ses
mots et le remède en deux gestes. Elle reste lisible quand son espace est
éteint — c'est tout l'intérêt.

**LE DEVIS SE REPREND AVANT DE PARTIR (13 août).** « Modifier », en or, en face
du titre de l'écran d'envoi. Sa capture : *« si je veux modifier mon devis avant
de l'envoyer, je peux pas »* — et c'était vrai, le lien n'existait qu'APRÈS
l'envoi.

**Deux choses à ne pas défaire :**

1. **Le lien n'existe qu'avant l'envoi.** Un devis parti ne se modifie plus (la
   base refuse) : il se *reprend*, et l'écran d'après l'envoi porte déjà ce
   geste-là. `ARCHITECTURE.md` §104.
2. **`self-end` sur le lien.** `EnTeteEcran` aligne ses enfants par le haut :
   sans lui, le mot remonte à côté du surtitre au lieu de se poser sur la ligne
   du titre — et **rien ne rougirait**, d'où la mesure des rectangles dans
   `test-modifier-avant-envoi-e2e`.

**Et la façon dont ça s'est décidé, à imiter :** cinq maquettes avant tout code
(`docs/maquettes/45-…`). Sa première idée — le mot « Devis » cliquable — y
figure telle qu'il l'a dite ; il l'a écartée lui-même en voyant les autres.

**AJOUTER ET RETIRER DES CASES DANS « MES PRIX » (14 août).** Sa demande :
*« je dois pouvoir ajouter ou retirer des cases »*, puis, devant les trois
formes dessinées : *« code les toutes »*.

Cinq choses à savoir avant d'y toucher :

1. **Une case ne s'ajoute pas toute seule.** Elle naît du croisement de deux
   tranches : un diamètre de plus en pose DIX (1 dessouchage, 3 abattage,
   6 fendage). L'écran l'annonce avant qu'il valide, et le nombre est calculé
   (`casesParTranche`) — ne jamais l'écrire en dur.
2. **`axes` est un paramètre OBLIGATOIRE** de toutes les fonctions de
   `grille-prix.ts`. Ne pas y remettre de valeur par défaut « pour simplifier » :
   un devis chiffré contre les tranches d'origine pendant qu'il remplit les
   siennes est un prix faux qu'aucune erreur ne signale.
3. **Rien n'est semé en base.** Une entreprise sans ligne reçoit les valeurs de
   départ ; le PREMIER geste sur un axe recopie les tranches d'origine avant
   d'appliquer le geste. Retirer cette recopie effacerait ses huit tranches d'un
   coup, au premier ajout.
4. **Retirer n'efface aucun prix.** `retiree_le`, jamais un `DELETE` : les cases
   de `grille_prix` restent, sont ignorées à la lecture, et reviennent avec la
   tranche. Et la clé n'est jamais réemployée — sinon un prix hériterait d'une
   case qui n'était pas la sienne.
5. **Un travail ajouté par lui n'est PAS reconnu par le chiffrage.** L'écran le
   dit sous son titre. Ne pas retirer cette phrase en croyant faire propre : il
   le découvrirait sur un devis.

Le reste : `ARCHITECTURE.md` §105.

**L'UNITÉ D'UN TARIF SE CHOISIT (14 août).** Sa demande du 13 : *« crée-moi un
bandeau déroulant avec infos à choisir, jours/hommes, m² etc. »*, puis *« fais
celle-là »* devant la forme 1 de `maquettes/atlas-unite-deroulante.html`.

Ce qu'il faut retenir avant d'y toucher :

1. **La case DOIT rester libre.** Le bandeau se termine par une ligne
   d'écriture. Un élagueur a le stère, l'arbre, la tonne de grumes — une liste
   fermée lui retirerait ce qu'il a aujourd'hui. Deux suites montent la garde.
2. **La graphie des unités proposées n'est pas décorative.** « jour/homme » est
   exactement ce que `tarif-main-oeuvre.ts` reconnaît, à la lettre près. La
   renommer ferait disparaître son prix de main d'œuvre de la grille sans
   qu'aucun type ne bronche : `test-unites-tarif.ts` garde ce point précis.
3. **Le bandeau ne peut PAS être posé en surimpression sur la carte du tarif.**
   La carte vit dans un `LigneRetirable` qui masque ce qui dépasse : le bandeau
   y était tranché (mesuré : coupé à 504 px quand il en demandait 863). D'où
   deux pièces — `CaseUnite` dedans, `BandeauUnites` juste en dessous. Ne pas
   « ranger » l'un dans l'autre en croyant simplifier.
4. **Ce qui n'est pas fait, et c'est délibéré :** les unités déjà saisies ne
   sont pas corrigées. « m2 » enregistré reste « m2 » — réécrire ses données à
   son insu changerait des prix qu'il n'a pas demandé de changer.

Le reste : `ARCHITECTURE.md` §101.

**LE NUMÉRO DU DEVIS N'EST PLUS UN NUMÉRO DE TÉLÉPHONE (13 août).** Deuxième
passe sur le même défaut, et la première ne pouvait pas marcher.

1. **Ce qui s'est passé.** Il ouvre le lien de son devis reçu **par SMS** et
   reçoit « Hydration failed », avec la signature d'iOS
   (`x-apple-data-detectors-type="telephone"`) — la veille, un correctif avait
   été annoncé pour exactement cela.
2. **Son banc n'était pas en retard.** Vérifié avant toute hypothèse, par la
   fiche d'état (§ ci-dessus) : réécrite à 14 h 55, `main` à `5a6e999`, donc le
   correctif de la veille bel et bien servi. **C'est ce contrôle-là qui a évité
   de repartir sur une fausse piste.**
3. **Pourquoi l'en-tête ne suffisait pas.** `format-detection` est une DEMANDE
   au navigateur. Safari l'écoute ; la vue intégrée qui s'ouvre depuis Messages,
   non — et c'est le seul chemin par lequel son client arrive sur le devis.
4. **Ce qui répare est `inline-flex`, pas le découpage.** Un détecteur lit le
   texte APLATI de la page, pas le DOM. Entourer chaque moitié du numéro d'un
   `<span>` — la recette qui circule — ne change RIEN à ce texte ; mesuré avant
   d'écrire le composant. Seuls les blocs le coupent, et les enfants d'une boîte
   flexible sont blockifiés. **Ne pas « simplifier » `NumeroDeDocument` :** le
   rendu serait identique au pixel près et le défaut reviendrait en silence.
5. **Ce que ça coûte, et qu'il faut savoir avant qu'il le remarque :** un numéro
   copié depuis l'écran emporte des retours à la ligne. Intact dans le PDF, le
   SMS et la base.
6. **Ce qui reste à éprouver chez lui.** La détection appartient à un logiciel
   fermé d'Apple, absent d'ici. Les suites vérifient que le texte offert à ce
   logiciel ne contient plus de suite de chiffres appelable ; elles ne peuvent
   pas vérifier ce qu'il en fera. **Lui demander de rouvrir le lien depuis ses
   SMS**, et de dire ce qu'il voit. Détail : `ARCHITECTURE.md` §81.
**LA CIVILITÉ EST DEVENUE UNE DONNÉE (13 août, au soir).** Deux pastilles
« Mr » / « Mme » au-dessus du nom, **à la création seulement**.
`clients.civilite`, recopiée sur le devis et la facture (migration 0038).

**Elles ont été posées sur l'écran du devis, puis retirées le jour même, à sa
demande** — *« il ne faut pas qu'il y ait les pastilles cliquables sur le
devis »*. Le devis est le DOCUMENT, pas la fiche : le mot y est du texte, écrit
devant le nom. **Ne pas les y remettre sans lui.** Conséquence assumée, et qu'il
connaît : une civilité choisie de travers ne se corrige plus après la création,
faute d'écran de fiche client.

**Quatre choses à savoir avant d'y toucher :**

1. **NULL est un état normal, et le plus courant.** Une société n'est ni l'un ni
   l'autre. Ce que NULL vaut à l'écran est décidé dans `avecCivilite`, jamais en
   base : la règle d'avant s'y applique encore, et **c'est ce qui a évité que
   tous ses clients existants changent d'apparence du jour au lendemain**.
2. **L'ordre des questions dans `avecCivilite` n'est pas indifférent** : une
   civilité déjà écrite prime sur tout, puis son choix, puis la détection de
   société et de collectivité. Inverser les deux premiers redonne « Mme Mme Roux ».
3. **Le document garde une COPIE.** Corriger une fiche client ne doit pas
   réécrire un devis déjà parti.
4. **Le placeholder du nom vaut « Bernard », plus « M. Bernard »** — 54 fichiers
   de contrôle le visaient. `getByPlaceholder("Bernard")` attrape aussi
   « bernard@exemple.fr » : viser `input[placeholder="Bernard"]`.

**Ce qui reste ouvert et lui appartient** (`TODO.md`) : il n'y a que deux
pastilles, donc rien pour dire « c'est une société » autrement qu'en n'en
touchant aucune. Suffisant aujourd'hui ; à rouvrir s'il facture des entreprises.

Détail complet : `ARCHITECTURE.md` §81.

---

### La TVA due, les achats et la lecture des tickets (13 août 2026)

`src/lib/achat-tva.ts`, `drizzle/0036_achats_tva.sql`,
`src/server/repositories/achats-tva.ts`, l'écran `src/app/termines/tva/` et
`src/server/ai/services/lire-ticket.ts`.

**Six choses à ne pas défaire :**

1. **La TVA d'un ticket se RETIRE du total, elle ne s'y ajoute pas.** 120 € à
   20 % contiennent 20 € de TVA, pas 24. Un contrôle affirme l'inégalité
   explicitement — le corriger « dans l'autre sens » fausserait tout le relevé
   sans que rien ne se voie.
2. **`tva_deductible` est le seul montant obligatoire.** Exiger le total
   reviendrait à refuser les tickets qui n'affichent qu'une ligne de TVA, donc à
   perdre cette TVA.
3. **Aucune règle de déductibilité n'est encodée, et il ne faut pas en
   ajouter.** Elles dépendent de la dépense et du véhicule ; le comptable
   tranche.
4. **Le reste à payer peut être négatif** — c'est un crédit de TVA, et il
   s'affiche. Le borner à zéro cacherait le mois qui compte le plus.
5. **Ce que la lecture rend est une PROPOSITION.** Les champs arrivent
   pré-remplis ; c'est la valeur CONFIRMÉE qui part en base. Ne jamais
   enregistrer directement ce que le modèle a lu.
6. **Un achat daté hors de la période regardée doit se DIRE, puis EMMENER**
   (ajouté le 13 août 2026, sur son signalement). La feuille annonce la
   destination avant l'appui, et l'écran navigue vers elle après. Sans ça,
   l'achat est enregistré au bon endroit et **disparaît** : l'écran ne montre
   qu'une période, aucun des trois chiffres ne bouge, et le patron conclut que
   rien n'a été pris — c'est exactement ce qui s'est produit avec son ticket du
   24 juillet ajouté en août. `scripts/test-achat-hors-periode-e2e.ts` le garde,
   et **piège 19** dit pourquoi le premier correctif ne corrigeait rien.

**NON VÉRIFIÉ, et ça ne peut pas l'être ici :** la lecture d'un vrai ticket.
Aucune clé dans cet environnement. Si le patron signale une lecture fautive, le
plus utile est **la photo du ticket ET ce que l'écran a proposé** : c'est
l'écart entre les deux qui dit quoi corriger. Tout ce qui entoure la lecture est
éprouvé (`scripts/test-lecture-ticket.ts`, onze cas, sans réseau).

**Un piège d'outillage payé deux fois le 13 août :** ne jamais jouer une suite
base ni éditer un fichier PENDANT `verifier:avant-livraison`. `nettoyerBase()`
vide la base sous les pieds des cinquante autres suites, et une édition en cours
casse la compilation de celles qui n'ont pas encore démarré. Les deux batteries
rouges de la journée étaient cela, pas des défauts du code.

---


**« MONSIEUR MARTINS », ET LE TIRET RETIRÉ (13 août).** Sa capture de l'écran
Devis. Le nom du chantier ne dit plus « Chez … », la ligne du client porte sa
civilité, et le détail passe **sous** le nom au lieu d'être collé par un tiret.

**Quatre choses à savoir avant d'y toucher :**

1. **La civilité vit dans `src/lib/civilite.ts`, et nulle part ailleurs.** Trois
   endroits l'appellent — dont le message qui part chez le client. Le MOT vit
   dans `CIVILITE_PAR_DEFAUT` et a déjà changé une fois en une journée
   (« Monsieur », puis « Mr. ») : les contrôles le demandent à la règle plutôt
   que de le recopier, sauf un qui l'épingle en clair. La civilité est un
   **défaut, pas une donnée** : il n'y
   a aucun champ de civilité dans la fiche client, donc une cliente sera mal
   nommée. Le vrai remède — un choix à la création — n'a pas été ajouté sans son
   accord. **À lui poser.**
2. **Un invariant a été levé, pas oublié.** `nom-chantier.ts` tenait que chaque
   mot du nom venait de la saisie ; « Monsieur » rompt cette règle, et le patron
   l'a demandé en connaissance de cause. Ne pas la rétablir sans lui.
3. **UNE MIGRATION DE DONNÉES SUR UNE TABLE SOUS RLS NE FAIT RIEN, EN SILENCE.**
   C'est la leçon qui ressert le plus. `chantiers` et `clients` portent la RLS
   en mode **forcé** : le propriétaire y est soumis, et sans `app.entreprise_id`
   posé, `current_setting` rend une chaîne vide, le prédicat vaut NULL et
   **aucune ligne n'est visible**. Le premier `UPDATE` écrit s'est appliqué sans
   erreur, a rapporté un succès, et n'a touché aucune ligne. La migration 0036
   boucle donc sur les entreprises en posant le contexte de chacune — jamais en
   désactivant la RLS. Les migrations d'avant ne modifiaient que
   `termes_metier`, sans RLS forcée : ce cas était neuf.
4. **Un « 1 migration appliquée » ne prouve rien.** Le contrôle rejoue la
   migration et vérifie le résultat. Il a d'abord été un **faux vert** : il
   posait lui-même le contexte pour ses insertions, la migration en héritait, et
   il passait au vert sur la version défaillante. Il efface maintenant le
   contexte avant de jouer la migration.

**Et un rappel que cette journée redonne :** trois suites navigateur recopiaient
« Chez … » au lieu d'appeler la règle. Elles sont passées au rouge le jour où le
mot a changé. Elles appellent maintenant `nomDuChantier` / `avecCivilite`.

Détail complet : `ARCHITECTURE.md` §77.

**SIX BRANCHES RÉUNIES DANS `main` (13 août).** Sa demande : *« Fusionne. »*
`main` porte désormais l'agenda iCloud, l'écran de la facture (SMS **ou**
e-mail, et le téléchargement), le lien cliquable du message au client, et toute
la mémoire qui vivait à côté. Plus aucune branche `claude/*` ne détient de
travail que `main` n'ait pas.

**Trois pièges à connaître avant la prochaine fusion**, tous payés celle-ci :

1. **Deux branches numérotent la même section d'`ARCHITECTURE.md`.** Il y avait
   deux §67 et deux §68. Renuméroter ne suffit pas — **onze renvois** les
   visaient depuis quatre fichiers de mémoire et jusque dans un commentaire de
   suite. Chercher `§NN` dans tout le dépôt après toute renumérotation, et
   trancher renvoi par renvoi : ceux de `main` ne bougent pas.
2. **Le même bloc rangé à deux endroits fait un doublon silencieux**, parce que
   `git` voit deux ajouts et non un déplacement. Avant de « garder les deux
   côtés » d'un conflit de mémoire, vérifier que ce ne sont pas deux
   exemplaires du même texte.
3. **Une mémoire fusionnée peut se contredire.** Ici, `scroll-snap-stop:
   always` était donné pour règle par une branche et **retiré depuis le 11
   août** dans `main` (le patron lisait l'arrêt comme du saccadé) ; et
   `HANDOVER.md` annonçait encore « rien n'est codé » pour une refonte livrée.
   La question n'est pas « lequel garder » mais **« lequel est encore vrai »**.

Batterie entière au vert avant de pousser : types, lint, mémoire, 124/124
suites base, 65/65 suites navigateur, 23 contrôles de maquette, et la connexion
réelle derrière une origine étrangère.

**⚠ LE NOM DU CHANTIER A ÉTÉ CORRIGÉ DEUX FOIS LE MÊME JOUR, PAR DEUX
SESSIONS.** Il l'a demandé aux deux. La version retenue est celle de `main` —
« Monsieur Martins » (`ARCHITECTURE.md` §77, `src/lib/civilite.ts`) — et non la
mienne, qui rendait le nom nu. **Ne pas la « rétablir »** : il a levé la règle
du « rien d'inventé » pour la civilité, en le sachant.

**Ce que la collision a appris, et qui vaut pour toute migration à venir :** un
`UPDATE` de données sans contexte d'entreprise ne voit AUCUNE ligne sous la RLS
forcée. Il s'applique, rapporte un succès, et ne change rien — en silence. Ma
migration faisait exactement cela. Traiter entreprise par entreprise.

**LA LIGNE SOUS LE NOM EST TRANCHÉE ET CODÉE** — le D, avec la date d'envoi
(`ARCHITECTURE.md` §77). Trois choses à ne pas défaire :

- **la date d'envoi ne se devine pas.** Sans envoi enregistré, pas de seconde
  ligne. Le repli tentant — `majAt`, la date affichée à gauche — n'est PAS la
  date d'envoi : une photo ajoutée la déplace ;
- **l'or sur un devis parti est SA décision**, contre la règle d'avant (l'or
  pour ce qui attend un geste de lui). C'était écrit sur la planche qu'il a
  choisie. Si la liste devient trop dorée, `APPELLE_UN_GESTE` se défait sur une
  ligne ;
- **le lieu ne répète jamais le nom.** Défaut né du retrait de « Chez », vu à
  l'œil sur une capture : retirer un mot d'un libellé peut faire entrer deux
  autres en collision.

**Et une règle qui vaut au-delà de ce lot : un libellé se mesure SUR L'ÉCRAN.**
Une maquette HTML rend les mots plus larges qu'Inter dans l'application — la
première planche faisait passer sur deux lignes un libellé qui tient sur une
chez lui, et aurait donc écarté les bons libellés pour une raison fausse.
`scripts/engendrer-maquette-ligne-chantier.mts` joue chaque libellé dans
l'application et le photographie à 430 px (son téléphone) **et** à 390 px. La
largeur de son téléphone fait partie de la décision : le libellé actuel est
déjà à la limite.

**LE CALENDRIER D'ENVOI NE MARQUAIT QU'UN JOUR (12 août).** Il ne pouvait
proposer qu'une date dès qu'il la prenait au calendrier, alors que son client
doit pouvoir choisir entre deux (`ARCHITECTURE.md` §74).

**Deux leçons qui resserviront, et qui ne sont pas propres à cet écran :**

1. **Un état parallèle à la vérité finit toujours par mentir.** L'écran gardait
   la date du calendrier dans une chaîne à part, à côté de la sélection réelle.
   Le symptôme visible n'était pas le pire : rappuyer sur un jour retenu le
   **remettait** au lieu de l'enlever, parce que le geste se comparait à l'état
   parallèle. Devant un écran où « ça ne se désélectionne pas », chercher
   d'abord s'il existe deux états pour une seule chose.
2. **Un parcours à moitié joué ne prouve que la moitié qu'on joue.**
   `test-date-lointaine-e2e` choisissait UNE date au calendrier, et passait.
   Quand un écran offre un maximum — deux dates, trois photos, cinq lignes —
   l'éprouver à un seul exemplaire ne dit rien du second, et c'est au second que
   les états parallèles se révèlent.

**Et la règle des deux dates était écrite en double** : `basculerJour` existait
depuis le 9 août dans `src/lib/calendrier.ts`, pure et éprouvée, sans que
personne s'en serve. L'écran avait sa copie. C'est le §3 de `CLAUDE.md` — devant
une règle métier dans un composant, vérifier d'abord si le dépôt ne la porte pas
déjà.

**⚠ Deux suites voisines ont dû être réparées au passage, et la seconde vaut un
réflexe.** `test-retour-messagerie-e2e` **empruntait** son chantier à une autre
suite (`WHERE reponse IS NULL LIMIT 1`, sans `ORDER BY` ni propriétaire) : il ne
savait pas tourner seul, et ajouter une suite ailleurs a suffi à changer l'ordre
des lignes et à le faire rougir — en accusant le retour de messagerie, qui n'y
était pour rien. **Devant une suite qui rougit sans rapport avec ce qu'on vient
de toucher, regarder d'abord si elle possède ses données ou si elle les
emprunte.** Chacune fabrique désormais les siennes.


**LA FACTURE PART PAR E-MAIL, ET SE TÉLÉCHARGE (12 août).** Deux des trois
manques qu'il avait signalés le 10 août (`TODO.md` §8, `ARCHITECTURE.md` §73).

**Cinq choses à savoir avant d'y toucher :**

1. **Les TROIS manques sont réglés.** Le bouton a pris la capsule le 12 août —
   *« code la A »*, après deux planches (`docs/maquettes/38-…` puis `31-…`, cinq
   gestes qui se pressent). Il passe par `PrimaryButton`, **jamais par un
   dessin recopié sur place** : c'est le défaut qu'on répare, et le repeindre à
   la main le ferait revenir au prochain changement de charte. Deux suites
   mesurent son rayon calculé et rougissent si cela arrive.

   **Les quatre gestes écartés restent dans la maquette 39** — la lueur, le
   cachet, l'encre, le trait. S'il rouvre le sujet, repartir de là plutôt que
   de redessiner. Et se souvenir que **le cachet était la seule proposition qui
   ne reposait pas sur un goût** : c'est le geste de « Nouveau chantier », donc
   un vocabulaire partagé entre deux écrans.

   **⚠ UNE MAQUETTE NE PORTE PAS DE SCRIPT.** La première version de la 31
   engendrait ses cinq téléphones en JavaScript : chez le patron, page vide —
   *« rien apparaît sur ta maquette »*. Elle passait ici, dans un navigateur
   complet ; script coupé, zéro écran. La règle existait déjà pour les
   maquettes 25 et 26 (`scripts/verifier-maquette-bascule.mjs` joue les huit
   bascules JavaScript COUPÉ) et n'a pas été appliquée. **Tout contrôle de
   maquette tourne désormais `javaScriptEnabled: false`** — une case à cocher
   et des règles `:checked ~` suffisent à tout, y compris à une demi-seconde
   d'attente (`transition-delay`).

   **Un piège de MESURE qui a failli faire livrer un geste mort**, et qui
   resservira à chaque maquette animée : `locator.screenshot()` attend que
   l'élément soit **stable**, c'est-à-dire que l'animation soit finie — il
   photographie donc toujours l'après, jamais le pendant. Passer par
   `page.screenshot({ clip })`. Et surtout : **le contrôle de la lueur est
   passé au vert deux fois sur un geste que l'œil ne voyait jamais** (opacité
   et transform étaient irréprochables ; la lumière traversait le bouton en
   quatre-vingts millisecondes). Ce qu'il faut mesurer, c'est **combien de
   temps** une chose est visible, pas qu'elle bouge.
2. **Ce bouton était passé au travers parce qu'il est peint à la main dans
   l'écran** — même cause que la feuille d'envoi du devis (§66). Devant un
   bouton qui « n'est pas le même », chercher d'abord s'il est dessiné sur
   place plutôt qu'issu de `PrimaryButton`.
3. **Le nom du fichier PDF vit à DEUX endroits** — l'attribut `download` du lien
   et l'en-tête du serveur — et rien ne les relie dans le code. Deux suites les
   comparent, et elles ont trouvé l'écart au premier jet : après l'arrêt de la
   facture, sans rechargement, l'écran annonçait un brouillon quand le serveur
   servait la pièce définitive. **Ne pas retirer cette comparaison.**
4. **C'est le serveur qui décide du téléchargement**, pas l'attribut `download`
   du lien : iOS l'ignore selon les versions, et le PDF s'ouvrirait alors dans
   un onglet — le défaut d'origine, déguisé en correctif.
5. **Le point §8 n'était nulle part sur `main`.** Il avait été consigné sur
   `claude/migrate-app-atlas-zz31ac`, restée deux commits derrière, et aucune
   conversation lisant `TODO.md` ne pouvait le voir. Le patron a dû le
   redemander. `CLAUDE.md` §6 vaut aussi pour la mémoire : **une ligne poussée
   sur une branche n'existe pour personne.**

**La carte de réponse mène là où est le geste (12 août).** Le patron : *« si
c'est accepté, ouvrir le devis validé, pas le devis en construction ; si le
client demande une modification, ouvrir le devis pour pouvoir le modifier. »*

**Trois choses à savoir :**

1. **La règle vit dans `src/lib/suite-de-la-reponse.ts`**, pas dans le
   composant : accepté → `devis-complet` figé, tel que le client l'a reçu ;
   **correction → `devis-complet` AUSSI, mais après reprise** (drapeau
   `reprendreAvant`) ; refus et lien périmé → l'écran d'envoi, qui laisse le
   choix. **Ne jamais mener un devis à corriger sur `devis-complet` SANS la
   reprise** : il est immuable une fois parti, et le patron se retrouverait
   devant un document qui refuse sa frappe.
2. **Corrigé le 13 août 2026, par lui :** *« lorsque je clique sur corriger le
   devis, je dois arriver directement sur la page du devis pour pouvoir le
   corriger. »* La veille, la correction passait par l'écran d'envoi, au nom de
   « ne jamais reprendre à sa place ». Le principe reste juste — **mais il ne
   s'appliquait pas ici : c'est LUI qui appuie**, sur un bouton qui annonce
   « Corriger le devis ». Le geste est le sien ; l'en priver lui coûtait un
   écran et un second appui.

   Il vaut toujours ailleurs : un devis **accepté** ne se reprend jamais
   d'office (ce serait remplacer sans le dire le document sur lequel les deux
   se sont mis d'accord), et un **refus** ou un **silence** n'appellent pas
   forcément un nouveau devis — la suite peut être d'abandonner le chantier.
3. **Une acceptation sur une date PROPOSÉE ne fait aucune carte**, et c'est
   voulu (`notificationsPatron`). Seuls un refus, une correction, une
   contre-proposition de date ou un message du client en font une. Un contrôle
   qui l'ignore cherche une carte qui n'existera jamais — vécu le jour même.

---

### La TVA au mois ou au trimestre (12 août 2026)

`src/server/periode-tva.ts` (règle pure), `drizzle/0035_periodicite_tva.sql`,
Réglages → « Votre TVA », et le calendrier
`src/app/termines/tva/CalendrierPeriodes.tsx`.

**Trois choses à ne pas défaire :**

1. **Le mois est le défaut LÉGAL, pas une préférence.** La déclaration CA3 est
   mensuelle ; le trimestre est une option ouverte sous 4 000 € de TVA due.
   Repasser le défaut au trimestre serait un retour au défaut d'avant.
2. **Atlas ne calcule JAMAIS le droit au trimestre.** Le seuil porte sur la TVA
   *due* — collectée moins déductible — et ce produit ne voit aucune facture
   d'achat. Un écran qui conseillerait inventerait une donnée ; une suite
   (`test-periodicite-tva-e2e.ts`) rougit s'il s'y met.
3. **`lirePeriode` dépend de la périodicité** : « 12 » est un mois valide et un
   trimestre absurde. Lire l'adresse sans le réglage laisserait passer un
   douzième trimestre.

`src/server/trimestre.ts` subsiste, employé par `test-factures.ts` seul. Il n'a
plus d'appelant dans `src/`.

---

**Les pages du CLIENT ne portent plus la navigation du patron (12 août).** Sa
facture affichait « Chantiers · Planning · Terminés · Réglages » au bas de
l'écran de son client.

**Trois choses à savoir :**

1. **Il n'y a jamais eu de fuite** — un appui menait à la page de connexion, et
   le contrôle qui le prouve était vert avant même le correctif. Le dire
   d'emblée si le sujet revient : c'était une gêne d'affichage, pas un défaut de
   confidentialité.
2. **La liste des chemins publics vit dans `src/lib/chemins-publics.ts`, et
   nulle part ailleurs.** Elle était tenue en double — middleware d'un côté,
   mise en page de l'autre — et les deux ont divergé. **Ne pas en recréer une
   seconde** : un écran public ajouté plus tard n'entrerait que dans l'une.
3. **`test-pages-publiques-sans-navigation-e2e.ts` lit cette liste à sa source**
   et rougit si un chemin déclaré n'y est pas éprouvé. Il visite de vrais
   jetons : un jeton inventé rendrait « lien inconnu », et le contrôle serait
   vert sur du vide.
**L'ÉCRAN DU DEVIS PARTI EST CODÉ — « le signet d'or » (12 août).** Il a répondu
« code le 5 ». Un filet d'or pour l'état, le nom du devis et le montant seuls au
centre, « Modifier mon devis » sous le total, et en bas le geste puis les trois
actions en encre. Les lignes de prestations restent AVANT l'envoi et disparaissent
après : ce sont deux écrans, pas un avec des variantes.

**Cinq choses à ne pas défaire** sont listées dans `TODO.md` 0 septdecies — dont
`atlas-ecran` (deux tentatives de hauteur écrite à la main ont débordé de 100 puis
68 px) et l'avertissement de « Modifier mon devis », qui protège un engagement
réel : rouvrir un devis parti n'annule pas l'envoi, le client peut encore accepter
l'ancien prix.

**Ce qui reste ouvert :** le rayon du bouton (4, 8, 12 ou pilule — bande au bas de
la maquette 33). Son choix vaudra pour vingt-sept écrans. Il a demandé la maquette en toutes lettres : *« fabrique-
**⚠ SI LE PATRON MONTRE « An unexpected response was received from the server. »**
Regarder d'abord **quelle version son banc sert**. Si la pile d'appel contient
`.next/dev`, il est sur la version LENTE : chaque écran s'y compile au premier
appel, et le relais de GitHub abandonne au bout d'une minute en rendant sa
propre page d'erreur — le navigateur reçoit du HTML là où il attendait une
réponse. Ce n'est pas un défaut du code, c'est un banc qui n'a pas fini de se
construire. Depuis le 12 août, l'écran Réglages le dit lui-même, et un veilleur
(`src/components/atlas/VeilleReponseServeur.tsx`) pose une phrase française avec
un bouton « Recharger ».

**Ne pas élargir ce veilleur.** Il ne reconnaît que quatre formulations, et il
doit continuer de REFUSER tout le reste : habiller un défaut du code en
« le serveur se prépare » ferait recharger une page qui ne guérira pas, et
masquerait le défaut. `scripts/test-reponse-illisible.ts` tient ce refus.


**⚠ L'ÉCRAN DU DEVIS ATTEND UNE LETTRE — ne rien coder avant (12 août).**
Le CONTENU est arrêté (nom du devis, total, « Modifier mon devis », trois actions
en encre) ; c'est la MISE EN PAGE qui attend un numéro —
`docs/maquettes/26-le-devis-sur-sa-base.html`, cinq propositions. Le détail et les
trois points ouverts sont dans `TODO.md` 0 septdecies. Il a demandé la maquette en toutes lettres : *« fabrique-
moi la maquette et montre-la-moi avant de coder quoi que ce soit »*.

**Et NE PAS chercher une panne d'envoi de devis.** Elle a été signalée puis
démentie par lui le même jour : sa messagerie s'ouvrait bien, l'adresse du
client était fausse. `TODO.md` 0 quindecies bis dit ce qui a été vérifié — CSP,
longueur de l'adresse — pour qu'on ne le refasse pas.

---

### Les gestes de « Y aller » — désormais dans la feuille de chantier

Ils sont nés le 12 août 2026 dans un panneau qu'un chevron doré faisait
remonter : Plans, Google Maps, Waze, copier l'adresse, appeler le client.
**Depuis le 21 août 2026 ils vivent dans la FEUILLE DE CHANTIER**, posée dans la
page du planning refait (planche 84) — et ils ne sont plus que quatre : *« pas
besoin d'en mettre trois »*. C'est **Plans d'Apple** qui est sorti, pas Google :
le bouton « Maps » le servait jusqu'au 31 août 2026, où il a tranché — *« pour
Maps c'est Google Maps que je veux »*.

- `src/lib/itineraire.ts` — la règle pure (liens universels, jamais `waze://`).
- `src/app/planning/PlanningClient.tsx` — la feuille (`FeuilleChantier`), qui
  lit `liensItineraire` et `lienAppel` plutôt que de recomposer les adresses.
- `listerChantiersPourPlanning` remonte `adresseChantier` et `clientTelephone`.
- Contrôles : `scripts/test-itineraire.ts` (11), la section « feuille de
  chantier » de `scripts/test-planning-e2e.ts`, quatre de plus dans
  `scripts/test-nom-chantier.ts`, deux cas de plus dans
  `scripts/test-planning-repo.ts`. Tous ont été confrontés au défaut qu'ils
  prétendent voir avant d'être retenus.

**Deux choses à savoir avant d'y toucher :**

1. **La case « Toujours celle-là » de la maquette n'est PAS implémentée**, et
   c'est délibéré : mémoriser un choix de GPS sans nulle part où le défaire
   enferme le patron dans une application touchée par erreur. Elle attend son
   interrupteur dans Réglages. Ne pas l'ajouter en croyant combler un oubli.
2. **« Créer la facture » est dans la FEUILLE, plus sur la ligne** — sa
   décision du 12 août, prise en regardant la capture. Le chemin du planning
   vers la facture, ouvert le 8 août parce que l'écran était un cul-de-sac,
   coûte donc un appui de plus. Trois suites le parcourent en entier, et l'une
   vérifie qu'il a bien quitté la ligne : **le remettre là romprait deux
   contrôles**, pas un.

**Une question lui est posée et attend sa réponse :** un chantier sans adresse
n'a plus de chemin pour aller la saisir, la feuille se contentant de dire « à
saisir sur la fiche du chantier ». Faut-il un bouton « Saisir l'adresse » à cet
endroit ? Rien ne sera ajouté sans lui.

---


**⚠ SI LE PATRON DIT « ce n'est toujours pas là » : REGARDER LA BRANCHE
D'ABORD.** C'est le défaut du 11 août au soir, et il coûterait le même
aller-retour à chaque fois. Son espace de travail suit **`main`**, et rien ne
l'en fera sortir : `.devcontainer/mettre-a-jour.sh` fait un
`git merge --ff-only origin/<branche courante>`, à l'allumage **et** derrière le
bouton « Chercher les dernières corrections » de Réglages. **Un travail livré
sur une branche ne lui parviendra jamais**, quelle que soit la date affichée,
quel que soit le nombre de fois qu'il presse le bouton.

Ce soir-là il a dit : *« la modification n'est pas effectuée. Et pourtant, j'ai
la nouvelle dernière mise à jour, celle de dix-neuf heures et quelques. »* Il
avait raison sur les deux points — `main` avait bien bougé à 19 h 37, et le
bouton était ailleurs. **Avant de chercher un défaut dans le code, jouer :**

```bash
git show origin/main:<le fichier> | grep <la marque du travail>
```

La ligne « Version » de Réglages nomme désormais la branche
(`11/08/2026 19:37 · b45cd5d · main`) : une capture suffit à trancher, sans
avoir à le lui demander. Elle ne le disait pas, et c'est ce qui a permis le
malentendu.

**Le bouton « Nouveau chantier » a été fusionné dans `main` le 11 août au soir**,
sur son accord explicite (`6059641`). Il est donc chez lui. Ce qui reste utile
ici, c'est le piège : il resservira au prochain travail livré sur une branche.

**Douze remplaçants au gros bouton, en deux tournées (11 août).** Le patron ne
veut plus de l'aplat vert « Nouveau chantier » au milieu de l'écran Chantiers ;
le reste lui convient. Maquettes 14 et 15 dans `docs/maquettes/`, sur la dalle
réelle (390 × 664). **Rien n'est codé, et rien ne doit l'être avant son choix**
— `TODO.md`, 0 terdecies. Ne pas trancher à sa place : c'est le troisième
arbitrage graphique qu'il garde pour lui.

**La troisième tournée est la sienne** : il a décrit le geste lui-même — une
pastille ronde qui tourne, jette une onde et des éclats, et ouvre la feuille une
demi-seconde plus tard. Maquette 16, la seule des seize **qui se presse** :
`node scripts/verifier-maquette-pastille.mjs` la met à l'épreuve au doigt.

**Où en est son choix, exactement.** Le sceau de papier a d'abord plu, puis a
été écarté : *« le fond blanc me dérange »*. Ce qui tient encore : un objet
rond, à la place de l'aplat, la gerbe et la demi-seconde. Ce qui est ouvert : la
**matière** (maquette 18 — laque, or brossé, cire, encre vivante, ou pas de
disque du tout) et la **façon dont la page arrive** — deux propositions font
grandir le bouton jusqu'à ce qu'il DEVIENNE la page.

**Le bouton « Nouveau chantier » est CODÉ (11 août, au soir).** L'aplat vert a
disparu de `EcranChantiers.tsx` : à sa place, le mot écrit et un anneau d'un
cheveu qui bat tant qu'on ne l'a pas touché ; à l'appui, trois tours, onze
grains d'or, et la feuille 520 ms plus tard. Toutes les mesures viennent de
`docs/maquettes/24-le-bouton-retenu.html` — **les reprendre de là si on y
retouche**, jamais de mémoire.

**Quatre choses à ne pas défaire**, chacune payée par un défaut réel :
l'enfoncement immédiat (140 ms) sans lequel la demi-seconde passe pour une
panne ; l'ignorance du second appui, sans laquelle deux chantiers naissent au
lieu d'un ; le respect de « mouvement réduit », qui ouvre alors tout de suite ;
et le `href` conservé, qui mène à l'écran entier avant l'hydratation.

*Ce qui suit est l'historique du choix, gardé pour ne pas rouvrir ce qui est
clos.*

**LE BOUTON EST ARRÊTÉ, ET CHIFFRÉ — c'est par là qu'on reprend.**
`docs/maquettes/24-le-bouton-retenu.html` : « Nouveau chantier » écrit, le rond
qui bat à sa droite, trois tours et onze grains d'or à l'appui, la feuille une
demi-seconde plus tard. Le tableau au bas de la maquette donne toutes les
mesures. **Rien n'est codé** — c'est la seule chose qui reste (`TODO.md`,
0 terdecies).

*Ce qui suit est l'historique du choix, gardé pour ne pas rouvrir ce qui est
clos.*

**LE BOUTON EST CHOISI, et c'est là qu'il faut reprendre.** C'est **l'anneau
d'un cheveu avec son « + »**, qui doit **tourner à fond puis ouvrir la page**.
Il est **au centre**, à la place de l'ancien aplat vert, avec **un petit trait
de chaque côté qui s'écarte à l'appui**. Quinze déclinaisons attendent son verdict : huit du tour seul (maquette 22 ; la
version en haut à droite est restée dans la 21) et sept qui ajoutent **le mot**
et un **battement d'attente** (maquette 23 — c'est la dernière, et celle qu'il a
décrite pièce par pièce). Deux d'entre elles reprennent **l'anneau de la
note vocale** — c'est la piste la plus solide, parce que c'est la seule qui ne
repose pas sur un goût : les deux écrans partageraient enfin le même
vocabulaire. Rien n'est codé.

**Ce qui précède n'est plus d'actualité, et ne doit pas être ressorti :**

**Où en est le choix au 11 août au soir.** Il a fini par décrire le bouton
lui-même : *« un rond avec un plus, et lorsque j'appuie, une dynamique un peu
style explosion, de débris, avec le rond qui s'agrandit »*. Ce squelette est
acquis — disque plein, « + », gerbe, agrandissement jusqu'à la page, aucun fond
clair. Six gerbes sont à l'essai (maquette 20) ; il ne reste qu'à en désigner
une.

**Quatre refus de suite disent deux choses.** D'abord, décliner un même objet ne
le sauve pas : ce qui a débloqué la conversation à chaque fois, c'est de changer
d'axe — la nature du geste (16), la gravure (17), la matière et l'ouverture
(18), la retenue (19). Ensuite, et c'est la correction la plus utile qu'il ait
faite : *« tu as primé sur l'originalité au détriment de l'élégance »*. Chercher
l'inédit **contre** la tenue est un mauvais échange ; la maquette 19 retire la
gerbe, les matières imitées et les mouvements simultanés, et n'en garde qu'un
seul à la fois.

**Et une règle en est sortie, qui prime sur l'envie d'aider** (`CLAUDE.md`
§3 bis) : une demande d'apparence ou de geste se **dessine** d'abord. La
pastille avait été portée d'un coup dans l'application ; il l'a arrêté net —
*« crée-moi une maquette avant de changer quoi que ce soit »*. Le changement a
été défait, `src/` est intact.

**Ce que la première tournée a appris, et qui resservira :** proposer six
variantes du même geste, ce n'est pas proposer six idées. Il l'a renvoyée d'un
« je ne suis pas encore hyper convaincu ». La seconde change de **nature** à
chaque proposition, et c'est ce qu'il faudra refaire si une troisième est
demandée.

**Le contact du client se saisit dans la feuille d'envoi (11 août, tard).**
`ARCHITECTURE.md` §62. Le patron : *« l'encart qui permet d'envoyer aux clients
par SMS, par e-mail, a disparu. »*

**Trois choses à savoir avant d'y toucher :**

1. **Ne jamais rétablir le renvoi « sur sa fiche ».** L'écran « Informations » a
   quitté le tiroir du chantier le même soir : cette phrase désigne une porte
   qui n'existe plus, et un chantier dicté (client « non renseigné ») ne pouvait
   alors plus jamais partir. La règle vaut pour tout arrêt du parcours : **un
   écran qui refuse d'avancer offre de lever ce qui l'arrête, ou nomme un
   endroit qui existe.** Jamais l'un sans l'autre.
2. **La coordonnée est écrite SUR LE CLIENT**, pas retenue pour cet envoi — même
   information que la fiche portait. Et la feuille **rejoue la préparation**
   après l'enregistrement : l'état vient du serveur, jamais d'un blocage effacé
   à la main.
3. **`devis_absent` reste un arrêt sec, et c'est juste** : aucune saisie ne le
   lève. Ne pas l'aligner sur les deux autres par symétrie.

**« Mon devis » n'attend plus une réponse perdue (12 août).** Le patron :
*« il s'est passé plus de six minutes et j'ai dû recharger la page. »*

**Trois choses à savoir :**

1. **La chaîne n'est PAS lente — c'est mesuré**, 96 ms et 42 ms sans modèle
   raccordé, et chaque appel à un modèle est borné à 30 s. Ce qui durait, c'était
   l'attente d'une réponse qui ne revenait pas. La chaîne journalise désormais sa
   durée et son statut : **regarder le journal avant de la soupçonner.**
2. **Quand la réponse se perd, l'écran interroge `/api/chantiers/<id>/devis-pret`**
   et va au devis dès qu'il existe (`src/lib/attente-devis.ts`). L'attente
   **renonce** au bout de cinq minutes — ne pas retirer cette limite, une attente
   sans fin est le défaut qu'on répare.
3. **Même famille que §63 et §65** : un long aller-retour tenu ouvert est fragile
   par nature. Devant un quatrième symptôme de ce genre, chercher là.

**⚠ LA NOTE VOCALE PART PAR UNE URL, PLUS JAMAIS PAR UNE ACTION SERVEUR
(12 août).** C'est la cause — reproduite, pas supposée — des trois signalements
du patron : *« L'enregistrement n'a pas pu être transmis. »*

Une action serveur porte un **identifiant fabriqué à la construction** et
inscrit dans la page. Son banc se met à jour tout seul ; une page restée ouverte
appelle alors un identifiant disparu, et l'envoi échoue **sans atteindre le
serveur** — donc sans trace, sans refus, avec une phrase qui accuse le réseau.

**La preuve :** `npx tsx scripts/eprouver-page-vieillie.mts` ouvre la fiche,
redémarre le serveur, puis dicte. Code d'avant → `500` et le message du patron
mot pour mot, base vide. Par la route → `200`, note rangée.

**Trois choses à ne pas défaire :**

1. **Ne pas ramener l'enregistrement dans une action serveur.**
   `test-note-vocale-par-url-e2e.ts` rougit si on le fait.
2. **La règle vit dans `src/server/services/note-vocale-entrante.ts`**, partagée
   par l'anneau, l'écran de dictée et l'import. Trois copies divergeraient.
3. **Le raisonnement vaut pour tout envoi de fichier depuis un écran où l'on
   stationne.** Les photos passent encore par une action : si le patron signale
   un jour la même chose sur elles, la cause est écrite ici.
4. **C'est le MÊME phénomène que le §63** — les morceaux de code disparus,
   trouvés le même soir par une session voisine, sans concertation. Deux
   symptômes, une seule cause : **son onglet survit à son serveur.** Devant un
   troisième symptôme du même genre, chercher là, et non dans le réseau ni dans
   le produit.

**Les refus de note vocale disent pourquoi (11 août, tard).** Le patron voyait
*« Impossible d'enregistrer la note pour l'instant. Réessayez. »* sans que
personne puisse savoir ce qui s'était passé.

**Cinq choses à savoir avant d'y toucher :**

1. **Un refus ATTENDU est une valeur de retour, jamais une exception.**
   `enregistrerNoteVocaleAction` rend `{ ok: false, raison }`. Ce n'est pas un
   goût de style : **Next.js remplace en production le message d'une action
   serveur par un identifiant opaque**, et le banc du patron sert une version
   bâtie. Une exception ne lui parvient donc jamais lisible. La documentation du
   cadre le prescrit (`node_modules/next/dist/docs/01-app/01-getting-started/
   10-error-handling.md`). **Ne pas revenir à `throw` pour un refus.**
2. **CORRIGÉ LE 12 AOÛT : les pannes imprévues ne lèvent plus non plus.** La
   veille, elles levaient encore — et le patron a rapporté le lendemain la
   phrase de secours, *« la connexion a été interrompue »*. Le correctif était à
   moitié fait, et la moitié manquante était celle qui se produisait. Toute
   panne rend maintenant une phrase qui **nomme le maillon**
   (`src/lib/panne-note-vocale.ts` : session · cadence · lecture · stockage ·
   base). Le détail technique reste au journal, jamais à l'écran. **Ne pas
   revenir à `throw` ici non plus.**
3. **L'écran ne conclut plus « c'est le réseau », il demande au serveur.**
   `src/lib/diagnostic-liaison.ts` : si le serveur répond, l'appel a échoué pour
   une autre raison — presque toujours une **page vieillie** (l'espace se
   reconstruit, les actions changent d'identifiant, une page déjà ouverte appelle
   une action disparue ; recharger suffit). Accuser le réseau sans avoir demandé,
   c'était envoyer chercher au mauvais endroit.
4. **Le défaut n'a PAS été reproduit ici**, et c'est écrit tel quel. La dictée a
   été rejouée avec un micro simulé en développement, puis sur la version bâtie
   derrière une origine étrangère : elle passe à chaque fois. Ce qui est corrigé,
   c'est le silence, pas la panne. **Demander la phrase exacte plutôt que de
   supposer** — le tableau des phrases est dans `TODO.md` §0.
5. **Un fichier de zéro octet est refusé à l'entrée.** Avant, il descendait
   jusqu'à la base, qui le rejetait, et l'écran affichait la requête SQL
   entière — noms de tables et identifiant d'entreprise compris.

**Le défilement du fil, et la barre grise (11 août, au soir).** Le patron :
*« c'est saccadé »*, *« je ne veux pas voir cette bande grise du tout, je veux
juste que ça slide. »*

**Quatre choses à savoir avant d'y toucher :**

1. **`scroll-snap-stop: always` a été retiré de `.atlas-ligne`, et il ne faut
   pas le remettre sans le patron.** Il avait été posé le 10 août pour qu'un
   geste vif n'avance que d'un chantier ; c'est lui qui bloquait l'élan. Reste
   `proximity` sur le cadre et `center` sur la ligne : la perle se recale à
   l'arrêt, sans arrêter le doigt. L'arbitrage — « un geste = un chantier »
   contre « ça glisse » — a été tranché en faveur du second, dans ses mots.
2. **Le masque en dégradé et l'animation d'opacité sont HORS DE CAUSE, c'est
   mesuré.** `npx tsx scripts/mesurer-fluidite-fil.mts [--sans-masque]
   [--sans-animation] [--sans-accroche]` : les quatre combinaisons donnent 60
   images par seconde, médiane 16,7 ms. Ce sont les deux suspects évidents ; les
   retirer abîmerait l'écran sans rien gagner. **Relancer la mesure avant de les
   accuser à nouveau.**
3. **CONFIRMÉ SUR SON IPHONE, le soir même :** *« la fluidité de l'iPhone, ça
   aussi, ça a été corrigé. »* Le retrait de l'accroche a suffi. La mesure faite
   ici ne portait que sur Chromium sans tête — le navigateur ne produit pas
   l'élan d'un vrai doigt — et ce point restait donc ouvert par honnêteté ; il
   est clos par l'appareil lui-même. **Le `mask-image` est hors de cause, sur le
   vrai téléphone**, et non plus seulement dans une mesure de laboratoire : ne
   pas le déplacer « au cas où ». Le repli reste décrit dans `TODO.md` §0 bis,
   pour une plainte NOUVELLE, pas pour celle-là.
4. **Aucune zone qui défile ne montre sa barre, et un balayage y veille.**
   `test-aucune-barre-de-defilement-e2e.ts` parcourt douze écrans et exige
   `scrollbar-width: none` sur toute zone qui déborde vraiment. Il lit la
   propriété calculée, pas les pixels : ici la barre est en surimpression, elle
   ne prend aucune largeur et n'apparaît jamais sur une capture.

**Le devis coupait le texte, trouvé par ce même balayage (11 août).** Les trois
zones de `devis-complet` estimaient leur hauteur ; elles la **mesurent**
désormais (`ZoneQuiGrandit`, `scrollHeight`). Deux choses à retenir :

1. **La barre grise était le symptôme, la coupure était le défaut.** La masquer
   aurait rendu le balayage vert et la perte de texte silencieuse. C'est
   pourquoi `test-aucun-texte-coupe-e2e.ts` existe : il écrit un texte long pour
   de bon et vérifie qu'il tient dans sa boîte, et rien de caché ne le contente.
2. **Il lui faut un devis NON envoyé en base.** Un devis parti est figé, ses
   zones sont en lecture seule et rien ne s'y écrit — le contrôle le dit et
   rougit plutôt que de passer vert sans avoir rien éprouvé.

**La bascule et la capsule sont EN PLACE sur l'écran de création (11 août, tard).**
Deux mots en serif, un trait d'or qui glisse, un seul bouton dont le libellé se
fond. « Je l'écris » puis le bouton mène directement au devis entier, client déjà
en en-tête. `ARCHITECTURE.md` §64.

**Quatre choses à ne pas défaire :**

1. **Un seul bouton, et c'est tout l'enjeu.** Deux boutons à égalité
   obligeraient tout le monde à trancher avant d'avoir vu le chantier, alors que
   neuf fois sur dix la réponse est « je dicterai ». La bascule existe pour
   garder les deux chemins visibles SANS ajouter ce coût.
2. **La capsule est partout, et c'est tranché** (« partout », 11 août au soir).
   `PrimaryButton` est sur **dix-sept écrans** — 8 du produit, 9 d'erreur via
   `CorpsErreur` — et il n'existe **plus qu'une seule forme** d'action
   principale : la variante « plaque » a été retirée, pas mise de côté. **Ne pas
   se fier à un chiffre écrit dans un commentaire** : celui-ci a annoncé
   « vingt-sept » pendant deux jours sans que rien ne le vérifie, et il a été
   répété au patron. La commande qui recompte est dans l'en-tête de
   `PrimaryButton.tsx`.

   **Sa règle, à respecter pour tout changement qui touche plusieurs écrans :**
   *« montre-moi avant de faire, plutôt que de faire pour revenir en arrière »*.
   `scripts/capture-bouton-partout.mjs` photographie l'action principale sur les
   écrans réels sans rien modifier ; l'« après » s'obtient dans une copie de
   travail qu'on remet ensuite. **Et la planche se cadre à largeur d'écran
   constante** : deux captures de largeurs différentes se remettent à la même
   taille, et la comparaison dit alors l'inverse de la vérité — c'est arrivé.
3. **Le chantier est créé AVANT le devis**, toujours, par la même fonction
   (`creerPuisAller`). C'est ce qui permet au devis de relire le client. Sauter
   la création produirait le devis orphelin qu'il redoutait.
4. **Le repère `data-atlas="action-creation"`** sur le bouton n'est pas
   décoratif : les DEUX libellés vivent dans le bouton, l'un à `opacity:0`, et un
   sélecteur par le texte les trouverait tous les deux.

**Le piège, payé deux fois maintenant :** `innerText` ne connaît pas l'opacité.
Un contrôle qui lit le libellé du bouton par le texte passe au vert **même sur
une bascule morte** — il ne sait pas échouer, donc il ne prouve rien. Lire le
style calculé, et attendre la fin du fondu (260 ms) avant de conclure.

**La phrase de pied de la création est retirée, et six façons de montrer les
deux portes sont proposées (11 août, tard).** Sa demande, capture à l'appui :
*« on ne voit que création de chantier, on ne voit pas devis à la main »*.

- **Retiré** : « Le nom crée la fiche du client. Le reste se corrige ensuite,
  sur le devis. » La ligne subsiste mais ne parle qu'en cas d'erreur — sa place
  reste **réservée** (`min-h-[19px]`), sinon l'apparition d'un message ferait
  sauter la mise en page sous le doigt qui vient d'appuyer.
- **Proposé** : `docs/maquettes/25-les-deux-portes.html`, six mises en page où
  les deux sorties se voient d'un coup. **Il a retenu la n° 4, la bascule**, et
  demandé plus élégant : six déclinaisons de cette seule idée sont dans
  `docs/maquettes/26-la-bascule-affinee.html`, et
  `docs/maquettes/27-banc-dessai-bascule.html` les fait **essayer** (champs où
  l'on tape, bascule, bouton qui mène vraiment à deux écrans différents).
  **Il a retenu la déclinaison 1, le trait qui glisse.** Reste le BOUTON, qu'il
  trouve « trop gros, carré » : huit formes dans
  `docs/maquettes/28-le-bouton.html`, **non tranchées** — voir `TODO.md`
  §0 septies.

  **Deux choses à ne pas oublier de lui dire s'il choisit :** ce bouton est sur
  **vingt-sept écrans** (`PrimaryButton.tsx`), donc le changer ici le change
  partout ; et la proposition 8 **revient sur la décision du 10 août** — le
  rayon droit avait été retenu pour ne pas ressembler à un bouton
  d'application.

  **Le banc n'est PAS dans la page unique, et c'est délibéré** : il navigue
  entre plusieurs écrans et prend tout le téléphone, deux choses qu'une page de
  comparaison ne sait pas accueillir. Ne pas l'ajouter à `MAQUETTES` dans
  `fusionner-maquettes.mjs` en croyant réparer un oubli.

  **Le point fragile du banc, s'il faut y toucher :** le bouton est **deux liens
  superposés**, et seul celui qu'on lit reçoit le doigt. Retirer le
  `pointer-events:none` du lien invisible ferait mener le bouton toujours au même
  écran, **en silence**, pendant que son libellé aurait changé — un contrôle qui
  lit seulement le libellé passerait au vert dessus. Le nôtre appuie pour de bon.

  **Et un défaut de mise en page à ne pas repayer :** `.champ` est un `<label>`,
  donc **inline** — sans `display:block`, ses marges latérales ne s'appliquent
  pas et les champs partent à ras bord du téléphone, pendant que le bouton reste
  en retrait. Invisible sur un écran d'ordinateur, invisible pour tout contrôle,
  visible sur une capture au format de son téléphone.

**Deux choses à ne pas défaire dans cette maquette :**

1. **Aucun script, et c'est éprouvé** — `node scripts/verifier-maquette-bascule.mjs`
   joue les **huit** bascules des maquettes 25 et 26 **JavaScript coupé**, dans
   les fichiers seuls ET dans la page unique, où la fusion réécrit les
   sélecteurs. C'est là que ça casserait sans bruit. Il est générique : il
   cherche les blocs marqués `data-bascule` et les mots marqués `data-mot` —
   une déclinaison de plus est donc éprouvée sans qu'on touche au contrôle, et
   le NOMBRE attendu par fichier y est écrit pour qu'une déclinaison oubliée ne
   passe pas en silence. Il sait échouer : casser la règle `:checked ~` rend
   douze rouges.

   **Et le piège qu'il a coûté :** lire le libellé du bouton juste après le clic
   donne l'état d'AVANT. Pendant la première moitié d'un fondu de 260 ms,
   l'ancien mot est encore au-dessus de 0,5 d'opacité — deux lectures identiques
   d'affilée y sont la norme. Six maquettes justes ont été déclarées rouges pour
   cela. On exige donc une valeur **tenue plus longtemps que la plus longue
   transition**, jamais deux lectures d'affilée.
2. **Le geste unique reste la question de fond.** Deux boutons à égalité
   obligent tout le monde à trancher, alors que neuf fois sur dix la réponse est
   « je dicterai » — c'est ce qui avait fait retenir le lien discret le 11 août
   au matin. Seule la proposition 4 montre les deux **sans** rien demander.

**L'écran d'erreur se relève tout seul d'un morceau de code disparu
(11 août, au soir).** Sa capture de 18 h 02 : `ChunkLoadError`, « Failed to load
chunk », et un bouton « Réessayer » qui ne pouvait pas marcher — `reset()` refait
le même rendu avec les mêmes adresses mortes. `ARCHITECTURE.md` §63.

**Quatre choses à savoir avant d'y toucher :**

1. **La décision est une fonction pure**, `src/lib/reprise-erreur.ts`, et le
   corps commun des dix écrans est `src/components/atlas/CorpsErreur.tsx`. Ne
   pas recopier un `<PrimaryButton onClick={reset}>` dans un `error.tsx` : c'est
   très exactement le défaut réparé, et il reviendrait par là.
2. **Une seule fois par fenêtre de cinq minutes**, et cette borne vaut le
   correctif. Sans elle, une panne qui dure donne un téléphone qui recharge sans
   fin — il n'afficherait alors *jamais* le message qui lui dit quoi faire.
   `sessionStorage` (pas `localStorage`), lecture enveloppée : **Safari en
   navigation privée lève à la simple lecture**, et il n'y a pas d'écran
   d'erreur derrière un écran d'erreur.
3. **On note AVANT de recharger.** Noter après, c'est ne jamais noter : la page
   est déjà partie.
4. **`pb-40` sous le bouton n'est pas de l'espacement.** Mesuré : la bulle de
   l'assistant recouvrait 48 px du bouton dès que le message dépassait deux
   lignes. Un contrôle rougit si la réserve disparaît.

**Et un piège de mesure, qui a d'abord fait passer un contrôle pour rien :**
Playwright émet `framenavigated` sur les navigations `pushState` du routeur,
sans qu'aucune page n'ait rechargé. **C'est la requête de DOCUMENT qui signe un
rechargement**, et elle seule.

**« Terminés » et la facturation (10 août, au soir).** L'écran est un fil par
mois ; l'encart « à facturer » vit dans le mois et se déplie d'un appui.
`ARCHITECTURE.md` §53.

**Trois choses à savoir avant d'y toucher :**

1. **« Créer la facture » a remplacé « Fin de chantier »** partout — décision du
   patron du 10 août. Le geste n'a pas changé : il bâtit la facture à partir du
   devis, et **n'envoie rien**. Créer n'est pas envoyer, et ça ne se plie pas.
2. **À zéro chantier en attente, la chaîne « à facturer » ne doit apparaître
   nulle part.** Un contrôle de capture échoue si elle revient.
3. **Un montant inconnu n'est pas zéro.** Un chantier sans devis chiffré affiche
   « — », et l'encart tait son total plutôt que d'annoncer « 0,00 € ».

**Le planning au mois et les équipes nommées (10 août, au soir).** Le planning
est un calendrier de sept colonnes ; toucher un jour ouvre sa journée dessous,
avec une ligne par équipe. Réglages laisse nommer les équipes.
`ARCHITECTURE.md` §51 et §52.

**Quatre choses à savoir avant d'y toucher :**

1. **À UNE seule équipe, le mot « équipe » ne s'écrit nulle part** — ni au
   planning, ni dans une phrase d'explication, et Réglages ne propose aucun
   champ. C'est la demande du patron, pas un détail d'affichage. Un contrôle de
   capture échoue si la chaîne « quipe » réapparaît.
2. **Le repli « Équipe A » est un AFFICHAGE.** `equipes.nom` est nullable et n'a
   aucune valeur par défaut ; `libelleEquipe` (`src/lib/equipes.ts`) est la
   seule à décider, pour l'écran comme pour le serveur.
3. **`entreprises.nombre_equipes` fait autorité sur le nombre** ; la table ne
   porte que des noms. Une ligne survit au-delà du compteur, à dessein :
   redescendre puis remonter ne doit pas perdre un nom saisi à la main.
4. **La grille se cale sur LUNDI** — `(getUTCDay() + 6) % 7`. Le 1er août 2026
   est un samedi : un calage sur dimanche fait glisser tout le mois d'un jour,
   sans qu'aucun chiffre ne manque.

**L'anneau de la dictée est au centre de la fiche, dès l'arrivée (11 août).**
Demandé par le patron. Sans note il est un micro (un appui dicte, un second
enregistre) ; avec, il redevient le lecteur. Le magnétophone est partagé
(`src/app/chantiers/[id]/magnetophone.ts`) — ne pas le recopier dans un
troisième écran.

**Avant de raisonner sur l'espace du patron, le regarder :
`npm run diagnostiquer:espace`.** Il rend la branche suivie, le code récupéré,
**le code réellement servi**, l'état du serveur et du veilleur. Deux hypothèses
ont été avancées à distance le 11 août pour expliquer un « ça ne marche pas », et
les deux étaient fausses — chacune lui a coûté un aller-retour. Cette commande
existe pour que la troisième ne le soit pas.

**La version bâtie ne se recompile JAMAIS (11 août, soir).** `next start` sert
un dossier figé : tirer du code sous ses pieds n'y change rien. Le bouton
« Chercher les dernières corrections » promettait une recompilation impossible,
et le patron a passé une soirée à recharger un écran qui ne pouvait pas changer.

La règle est dans `src/lib/issue-mise-a-jour.ts`, en fonction pure. **Ne jamais
la ramener à un message unique** : les trois cas sont distincts, et le troisième
— version bâtie *sans veilleur* — doit rester sans coupure, sous peine
d'éteindre l'application du patron sans personne pour la relever.

**Pour savoir si un espace a vraiment pris le code :** le démarrage affiche
`⚠ MISE À JOUR impossible : <raison>`. Les causes les plus fréquentes sont un
dépôt sale et une branche qui n'est pas celle qu'on pousse.

**« Mon devis » sous l'anneau enchaîne tout jusqu'au devis (11 août, soir).**
Cinq choses à savoir avant d'y toucher :

- **La chaîne lance la transcription elle-même** (`devis-depuis-dictee.ts`,
  étape 1). C'était le maillon manquant ; le retirer renverrait ce geste sur
  l'écran Transcription, à quatre écrans de la dictée.
- **`variante="anneau"` de `DevisDepuisDictee`** — l'écriture nue, en OR et non
  en vert pin. Dérogation assumée à la charte : en vert elle faisait un second
  centre à côté de l'anneau.
- **Informations, Prix et Devis ont quitté le tiroir**, mais **leurs écrans
  répondent toujours** à leur adresse. Un contrôle l'exige.
- **Le bandeau du tiroir se tait dès qu'une note existe** : l'étape suivante
  calculée vaut souvent l'une des lignes retirées, et l'annoncer enverrait
  chercher une porte condamnée.
- **Sans service de transcription raccordé, le geste s'arrête en le disant.**
  C'est l'état réel de l'application, pas un défaut — et c'est éprouvé.

**Le devis à la main s'ouvre aussi depuis l'écran de création (11 août, soir).**
`creerPuisAller("fiche" | "devis")` — **une seule fonction de création**, deux
destinations. Le chantier est créé d'abord : c'est ce qui permet à
`devis-complet` de relire le client. Deux fonctions auraient divergé au premier
champ ajouté.

Trois choses à savoir avant d'y toucher :

- **La porte du tiroir reste**, et ce n'est pas un doublon : deux *moments*, pas
  deux chemins (« je sais déjà » vs « finalement je l'écris »).
- **Sans nom de client, aucune fiche client n'est créée**, et le devis n'offre
  pas d'en rattacher un. **Ce n'est plus écrit nulle part à l'écran** depuis le
  11 août au soir : le patron a fait retirer la phrase de pied qui le disait
  (« Le nom crée la fiche du client… »), l'écran étant plus net sans elle. Le cas
  reste vrai ; s'il devait un jour se voir, c'est **sur l'écran du devis** qu'il
  faudrait le dire — pas en remettant une phrase permanente sur la création.
- **La réserve de bas d'écran (`pb-40`) ne vaut qu'en page.** En feuille, celle-ci
  est `fixed` en `z-[50]` et recouvre déjà la bulle : y ajouter la même réserve
  ne protège de rien et laisse quatre-vingts pixels de vide.

**La pellicule ajoute sur place, et l'écran Photos a été supprimé (11 août,
soir).** Le « + » du tiroir n'est plus un lien : il ouvre le menu du téléphone,
sur la fiche. `src/app/chantiers/[id]/Pellicule.tsx`, `ARCHITECTURE.md` §60.
Quatre choses à savoir avant d'y toucher :

- **Aucun champ de fichier ne doit porter `capture`.** Sur un iPhone, il impose
  l'appareil photo, retire l'accès à la photothèque, et le menu à trois entrées
  — celui que le patron a photographié — n'apparaît jamais. Une suite compte les
  champs et refuse `capture` : c'est le seul garde-fou, aucune machine de test
  ne rendra ce menu.
- **La visionneuse sort par un portail, et il le faut.** Le tiroir porte un
  `z-index` : rendue dedans, elle passe **sous** la barre de navigation, qui se
  peint en travers de la photo.
- **Le tiroir mesure sa hauteur par `ResizeObserver`.** La pellicule ne passe
  plus par ses propriétés : une liste de dépendances ne verrait plus rien, et le
  tiroir des retirés resterait derrière le bord, « Annuler » hors d'atteinte.
- **`/chantiers/[id]/photos` n'existe plus** (404, vérifié). Les liens de
  `chantier-etat.ts` pointent désormais sur la fiche elle-même.

**Le corps de la fiche ne porte QUE l'anneau (11 août, après-midi).** Sa
maquette (`maquettes/atlas-note-vocale.html`) ne montre aucun bouton, et il l'a
redemandé deux fois : *« exactement, respecte strictement ma maquette »*. Ce
qu'il faut savoir avant d'y toucher :

- **L'étape suivante vit désormais dans le bandeau du tiroir**, et la rédaction
  à la main dans sa liste. Vider le corps sans les descendre a fait tomber six
  suites d'un coup — c'étaient deux demandes à lui, des 3 et 4 août.
  `getSecondarySteps` est donc appelé **sans** `nextAction.key` : l'exclure
  ferait disparaître l'étape suivante de l'application entière.
- **`EnTeteEcran` a trois réglages facultatifs** (`precisionPlacee`, `cheveu`,
  `actionPlacee`), employés par cette seule fiche. Leurs valeurs par défaut
  gardent la grammaire commune du 10 août : ne pas les inverser.

**L'écran des suites vit à UN endroit : `ECRAN_DU_PATRON`, dans
`scripts/e2e-browser.ts`** (11 août, après-midi). Ne pas réécrire de
`viewport: { width: 393, height: 852 }` dans une suite : c'était la dalle d'un
iPhone 14, pas la place réelle d'une page (390 × **664**, barre du navigateur
déduite), et ces 190 px de trop ont laissé passer un lien recouvert chez lui.
Une suite qui a VRAIMENT besoin d'un autre cadre en passe un explicitement — il
est alors conservé, et c'est un choix visible dans son code.

**Le cadre honnête n'a révélé aucun défaut caché** : 46/47, l'unique rouge étant
un dépassement de délai du serveur de développement (la suite rejouée seule
passe). Ce n'est pas une déception, c'est un résultat.

**`scripts/test-rien-de-recouvert-e2e.ts` cherche, sur quatorze écrans, ce qui
est hors d'atteinte du doigt.** Avant d'y toucher, savoir que trois précautions
y sont *indispensables*, chacune payée par une volée de fausses accusations :
on amène la cible au centre avant de juger (sinon tout ce qui est sous la barre
du bas est accusé à tort), on écarte ce qu'un parent **rogne** (l'encart « à
facturer » replié garde ses liens dans la page), et on écarte la parenté
directe. Les retirer rendrait cette suite bruyante, donc ignorée.

**Le seed conserve les identifiants Google (11 août, matin).** `agendas_externes`
porte `entreprise_id … ON DELETE CASCADE` : le `TRUNCATE … entreprises` du seed
emportait ce que le patron avait tapé à la main. On garde les **identifiants**
(il est allé les créer chez Google), pas les **jetons** (l'accord valait pour
l'entreprise disparue) — sinon l'écran annoncerait un raccordement qui ne vaut
plus. Attention en y touchant : la RLS est en `FORCE`, il faut POSER
`app.entreprise_id` pour lire, sinon la conservation ne conserve rien **en
silence** — c'est arrivé au premier jet, contrôle au vert compris.

**Le banc attend la VIE DU SERVEUR, pas une montre (11 août, nuit).** Il
concluait « l'application n'a pas répondu après trois minutes — cause la plus
fréquente : la base n'est pas montée » … trois secondes avant qu'elle réponde,
et la base allait bien. Sur ce disque, une compaction de cache prend quinze
secondes. **Ne jamais remettre de délai fixe ni d'accusation par défaut** : un
contrôle échoue si « base de données » revient dans ce message.

**Le banc déloge un orphelin au démarrage (11 août, nuit).** Un `next-server`
d'une exécution précédente tenait le port et faisait échouer le démarrage avant
tout. Distinction à ne pas casser : *quelque chose répond à la santé* = Atlas
sert, on n'y touche pas ; *port pris et rien ne répond* = orphelin, délogé.

**Le serveur du banc est DÉTACHÉ, et c'est son groupe qu'on tue (11 août, nuit).**
La vraie cause des quatre `EADDRINUSE` : `npx next dev` est une pile
d'enveloppes, et `next-server` **survit à la mort de son père**. Tuer l'enfant
ne libère pas le port ; `pkill -f` visait un motif, pas des processus — ça
marchait ici et pas chez lui. `detached: true` + `process.kill(-pid)` emporte
tout le groupe. **Ne jamais retirer l'un sans l'autre** : détaché sans mort du
groupe, chaque Ctrl+C laisserait un orphelin sur le port — ce qui empoisonnait
justement chacune de ses tentatives suivantes.

**La bascule déloge d'abord, vérifie ensuite, réessaie — et ne meurt plus
(10 août, très tard).** `serveur.kill()` ne tue que l'enveloppe `npx` : le
processus qui écoute se renomme `next-server` et lui survit. Le `pkill` était
appelé en dernier recours ; il est maintenant le **premier geste, sans
condition**. Et si la reprise du port échoue malgré tout, le banc **relance un
serveur de développement** au lieu de mourir : un banc lent reste un banc.

**Le remède de la session fantôme a tourné en rond (10 août, très tard).** Deux
causes, dont la première invisible à `curl` :

1. **`__Secure-` / `__Host-` exigent l'attribut `Secure`** — sans lui le
   NAVIGATEUR jette le Set-Cookie, en silence. Derrière le relais (HTTPS), c'est
   ce nom-là qui porte la session : l'effacement échouait, le fantôme survivait.
   L'attribut suit le NOM, jamais une supposition d'environnement — le poser sur
   un nom sans préfixe le rendrait inopérant en clair.
2. **`/login` ne doit JAMAIS être soumis au contrôle du compte** : c'est ce qui
   transformait la panne en boucle infinie.

Et `portRendu` posait la mauvaise question : la santé, au lieu du port. Un
serveur tué cesse de répondre bien avant de rendre sa socket — d'où le retour
d'« EADDRINUSE ». Il essaie maintenant d'écouter sur le port.

**La construction mourait en rendant la main (10 août, tard).**
« setRawMode EIO » puis « Segmentation fault », APRÈS un « Compiled
successfully ». Next.js prend le contrôle du terminal quand son entrée en est
un ; dans un espace distant ce terminal peut disparaître sous lui. **Aucun
enfant du banc ne reçoit plus d'entrée** (`["ignore","inherit","inherit"]`) —
la sortie reste héritée, et Ctrl+C marche toujours, il passe par le groupe de
processus. Ne pas remettre `stdio: "inherit"` : un contrôle échoue.

**Deux bancs se tuaient l'un l'autre — « EADDRINUSE », errno -98 (10 août, tard).**
Le veilleur ne pouvait pas distinguer une BASCULE d'une MORT : pendant que
`banc.mjs` remplace son serveur, la santé se tait et aucun `next` ne tourne —
ses deux conditions de relance, mot pour mot. Il lançait un second banc, qui
prenait le port. Et rien n'empêchait le patron d'en lancer un troisième à la
main. Deux gardes désormais :

- `.devcontainer/bascule-en-cours.sh` — un drapeau, **qui expire en 3 min**.
  Ne jamais le rendre permanent : un banc tué rendrait le veilleur muet pour
  toujours, et le 404 du 9 août reviendrait sans que rien ne l'y relie.
- `scripts/verrou-banc.mjs` — un seul banc à la fois, **par identifiant de
  processus** et non par simple drapeau, pour la même raison.

Regarder le PORT ne suffit pas : pendant sa construction, un banc n'y répond pas
encore. C'est l'existence d'un autre banc qu'il faut voir.
`scripts/test-bascule-veilleur.ts`, douze contrôles.

**L'annonce n'affirme plus que l'adresse est joignable (10 août, tard).** Elle
écrivait « Ouvrable depuis un téléphone, telle quelle » alors que le port était
privé : le terminal affirmait le contraire de ce que le patron voyait. Ce module
ne peut pas le savoir — seul `diagnostiquer-banc.mjs` interroge l'adresse du
dehors. **Règle : ne rien affirmer qu'on n'a pas vérifié ; décrire la panne et
sa sortie.** Un contrôle échoue si la promesse revient.

**`npm run essai` dit maintenant qu'il est l'atelier (10 août, tard).** Le patron
l'a lancé sur son espace et a attendu plus de trois minutes sur la plus petite
route du dépôt : `next dev` compile chaque écran à l'ouverture, et le disque
d'un espace distant est lent. **Troisième fois** que cette lenteur coûte une
soirée, alors que `npm run banc` existe pour ça depuis deux fois. La règle qui
en sort : **une commande qui laisse prendre le mauvais chemin sans un mot vaut
un défaut.** Texte dans `scripts/annonce-atelier.mjs` (pas enfoui dans
`essai.mjs` : un message enfoui n'est jamais vu échouer), tenu par
`test-annonce-atelier.ts`. Il se tait en local, où l'atelier est le bon outil.

**Le port du banc, ouvert à chaque allumage (10 août, tard).** Le diagnostic du
patron a rapporté une page de connexion **GitHub** à la place d'Atlas :
`devcontainer.json` déclare le port public depuis le 6 août, mais ce fichier
n'est appliqué **qu'à la création** de l'espace, et le sien est plus ancien.
Troisième fois que ce piège coûte une soirée — le même qu'`ATLAS_BANC_ESSAI`
dans `docker-compose.yml`. **Une déclaration ne répare pas un espace déjà né :
tout correctif d'environnement doit être rejoué à chaque allumage**, dans
`.devcontainer/demarrer.sh`, qui descend avec le code. Fait par
`ouvrir-port.sh`, tenu par `scripts/test-ouvrir-port.ts` avec un faux `gh` —
`gh` n'existe pas dans l'espace de l'agent, et un contrôle qu'on ne peut pas
jouer ne prouve rien.

**Et attention au remède qu'on indique :** `gh` n'existe PAS dans ce conteneur
(image `typescript-node:22`), contrairement à l'image Codespaces par défaut. Le
premier message renvoyait vers `gh …` et le patron a reçu « command not found ».
Partout, c'est l'onglet **PORTS** de l'éditeur qui passe devant.

**La session fantôme, close et tenue par un test (10 août, tard).** Le remède
posé plus tôt dans la soirée fonctionnait sur le papier et **pas dans un
navigateur** : le contrôle écrit pour le tenir a trouvé trois défauts d'affilée.
Le détail est dans `CHANGELOG.md` du 2026-08-10 ; ce qui compte pour la suite du
travail, en trois points qui ne concernent pas que ce coin du code :

1. **Une redirection lancée depuis une PAGE ne peut pas être un 307.** Elle rend
   sous la frontière de `src/app/loading.tsx`, où l'enveloppe HTML est déjà
   partie : Next.js répond **200**, et le renvoi est joué en JavaScript. Vu à
   l'essai — 23 ko de page, `NEXT_REDIRECT` enfoui dans la charge React, pendant
   que le contrôle passait au vert. **Un contrôle d'accès qui doit valoir sans
   JavaScript vit dans le layout**, jamais dans la page.
2. **`NextResponse.redirect` renvoie vers l'adresse d'ÉCOUTE.** Elle fabrique une
   adresse absolue depuis `request.url`, soit `http://0.0.0.0:3000/…`. Derrière
   le relais du patron, elle ne mène nulle part — le remède l'aurait laissé
   devant une page blanche, comme le défaut. **Renvoyer relatif.**
3. **`no-undef` était éteint sur tout le JavaScript du dépôt.** `banc.mjs` lisait
   une variable `bati` qui n'existait pas : types verts, lint vert, et le banc
   mourait **après la construction**, une fois annoncé prêt. La règle est
   activée, avec les globales lues sur Node lui-même.

**Et un piège d'environnement, pas de code :** Redis démarré depuis un dossier
qui a ensuite disparu refuse toute écriture (`MISCONF … unable to persist`), et
sept suites échouent alors en accusant la taille des fichiers ou l'IA. Le
démarrer avec `--dir` sur un dossier stable.

**L'anneau muet et la pellicule, sur la fiche chantier (10 août, au soir).** La
ligne « Note vocale » devient un anneau qu'on touche pour écouter et qu'on
pousse vers le haut pour retirer ; les photos deviennent une pellicule dans le
tiroir du bas, case « + » en tête. `ARCHITECTURE.md` §49.

**Cinq choses à savoir avant d'y toucher :**

1. **Le compteur et l'onde sont réels**, pas décoratifs : `currentTime` pour
   l'un, un `AnalyserNode` sur l'élément audio pour l'autre. Le contexte audio
   naît **suspendu** et se rendort en arrière-plan — `resume()` à chaque appui,
   sinon l'onde mesure un silence qu'on a soi-même créé en intercalant
   l'analyseur.
2. **`display: flex` n'étire pas un `<button>`.** La maquette pose un
   `<label>` ; « Retirer » se retrouvait collé au bord gauche, **visible,
   touchable, et tous les contrôles au vert**. `width: 100%` est obligatoire ici.
3. **`--atlas-barre` est une réserve de place (68 px), pas la hauteur que la
   barre dessine (49 px).** Le tiroir mesure donc la barre réelle. Ne pas
   « corriger » la variable : cela déplacerait le cheveu du bandeau sur tous les
   écrans, dont l'accueil, que le patron a arrêté.
4. **Le jeu de démonstration contient de vrais fichiers** depuis ce lot (PNG et
   WAV fabriqués dans `seed.ts`). Avant, il déclarait des clés sans octets
   derrière : l'anneau restait inerte sans rien dire.
5. **Les cinq états se capturent en une commande** :
   `npx tsx scripts/capture-fiche-note-vocale.mts <dossier> <id-chantier>`.

**Le retrait est le même partout (10 août, au soir).** Le texte glisse vers la
gauche, « Retirer » se découvre, la ligne tombe, un tiroir la retient :
« Retiré à l'instant — Annuler ». Huit endroits, une seule mécanique là où il
y en avait trois.

**Quatre choses à savoir avant d'y toucher — les trois premières sont des
promesses, pas des détails :**

1. **Rien n'est écrit tant que le tiroir est ouvert.** La photo et la note
   vocale mettent leur fichier en file de purge dans la MÊME transaction que la
   suppression : appeler le serveur au moment du geste rendrait « Annuler »
   menteur — la ligne reviendrait, le fichier non. `useRetraits` masque la
   ligne et n'écrit qu'à la fermeture (minuteur, démontage), ou, la page
   quittée, par la page suivante du même écran, qui reprend la trace inscrite
   au geste (`useRetraits.ts`, 28 décembre 2026).
2. **Le fond ne glisse jamais.** Seule la colonne du texte bouge ; la date, le
   fil et la plage restent en place (`avant`, `plage`). Laisser la carte partir
   avec son fond la tire hors de l'écran, bordure tranchée — vu en capture sur
   le planning et les tarifs.
3. **« Annuler » vise le DERNIER retrait.** Un libellé unique pointant toujours
   la même ligne rendrait la première quand on retire la deuxième :
   l'annulation supprimerait.
4. **Les photos ne prennent pas le glissement**, et ce n'est pas un oubli : une
   vignette carrée n'est pas une ligne. Elles gardent le reste du geste et se
   retirent depuis la visionneuse.

**Et le piège qui a coûté une heure, sur du code juste :** une capture qui vise
`127.0.0.1` obtient une page **jamais hydratée** — Next refuse d'y servir ses
ressources de développement. Les boutons existent sans écouteur, on clique dans
le vide, et tout accuse l'écran. **Viser `localhost`.**

**Les corps d'Informations et de Prix sont refaits (10 août) — étape 2 de
`TODO.md` §7.** Reste l'étape 3 : Devis, Export, Facture.

**Avant de reprendre la refonte, quatre choses qui font gagner une heure :**

1. **Les deux voix sont des jetons**, plus des valeurs à retaper :
   `libelleCaps` et `texteSituation` dans `src/lib/design-tokens.ts`.
   `smallCaps` est l'ANCIENNE voix — un écran qui l'importe encore n'est pas
   refait, et elle ne survit que pour les maquettes `/design/*`.
2. **`innerText` rend le texte tel qu'il s'affiche.** Trois contrôles
   cherchaient « Prix Calculé » ou « Déjà au détail » et sont devenus rouges le
   jour où ces libellés sont passés en capitales — sans qu'aucun défaut
   n'existe. Deux l'étaient déjà avant ce lot. Avant de corriger le produit,
   regarder si le contrôle lit du **rendu** ou de la **donnée**.
3. **Prendre la capture, en haut ET en bas :**
   `npx tsx scripts/capture-etape.mts <dossier> <chantierId> <étape…>`.
   Les deux seuls défauts réels de ce lot n'étaient visibles que là : la croix
   qui retire une ligne de prix **sortait de l'écran** (elle existait dans la
   page, donc les contrôles la trouvaient), et la bulle de l'assistant mordait
   sur « Préparer le devis ».
4. **Le jeu de démonstration ne pose aucun brouillon**, et sa dictée ne
   s'analyse pas ici : pour regarder l'écran Informations plein, insérer soi-même
   une ligne dans `brouillons_informations`. Sinon on juge un écran vide.

**Les maquettes tiennent sur une seule page (9 août, tard).**
`docs/maquettes/toutes-les-maquettes.html` porte toutes les propositions et un
sommaire à ancres. **Ne pas la modifier à la main** : elle est engendrée par
`node scripts/fusionner-maquettes.mjs` à partir des fichiers numérotés voisins,
qui restent la source — une maquette neuve s'ajoute à la liste `MAQUETTES` du
script, et ses identifiants de gabarit à `IDS_A_PREFIXER`. Après toute
retouche, régénérer puis jouer `node scripts/verifier-maquettes-page-unique.mjs`
— il clique chaque titre dans un navigateur.

**Et surtout : ne pas repartager un sommaire de liens externes.** Une page
publiée s'exécute confinée et ne peut naviguer nulle part ; le patron a cliqué
huit fois dans le vide avant qu'on s'en aperçoive. Et lui envoyer les
**fichiers** plutôt que des adresses : un artefact lui demande de se connecter,
un fichier ne demande rien à personne.

**L'écran des chantiers est celui qu'il a retenu (10 août 2026) — c'est fait.**
Le fil, la perle, le trait d'or qui glisse, la feuille qui monte. **Avant d'y
toucher, lire l'en-tête de `src/app/EcranChantiers.tsx`** : il liste les trois
choses qu'il a explicitement refusées, et les remettre reviendrait à défaire ce
qu'il a validé.

**La perle se tient à mi-hauteur du fil, et descend sur le dernier jour quand on
arrive au bout.** Elle ne désigne PAS le chantier qui attend un geste — cette
intention est celle d'avant la maquette du 10 août, et l'avoir « restaurée » a
mis un point de couleur immuablement en bas de l'écran du patron. C'est écrit
trois fois maintenant (`ARCHITECTURE.md` §59, `docs/INTEGRER-ORIGINE.md` §3, ici)
parce que ça a été défait deux fois. La descente finale est la seule part
calculée (`src/lib/perle-descente.ts`) : `sticky` ne sait pas descendre pendant
que le contenu monte. Le contrôle qui tient l'ensemble — et qui MESURE au lieu
de constater une présence — est `npx tsx scripts/capture-accueil-perle.mts`,
serveur en écoute.

**Deux pièges de ce lot, qui coûteront une heure à qui les redécouvre :**
1. `npm run banc` **ne rebâtit que si le commit a changé**. Tant que le travail
   n'est pas commité, il ressert la version d'avant — et l'on mesure du code qui
   n'est pas sur le disque. `rm .next/atlas-version-batie.txt` force le rebâti.
2. Les suites base **abîment le jeu de démonstration** : après `npm test`, la
   connexion `demo@atlas.local` échoue jusqu'à un nouveau
   `DATABASE_URL="$DATABASE_ADMIN_URL" npm run db:seed`.

**Le chemin qui y a mené**, si la question se repose : `docs/maquettes/`, de la
reproduction de sa première capture (01) jusqu'au fil en couleurs (11 à 13). La
charte retenue est **Origine** — celle que l'application portait déjà.

**Ce qu'il a explicitement refusé, et qui ne doit pas revenir :** le trait entre
ATLAS et « Bonjour Florian », la boîte autour d'un chantier, et toute couleur
qui ne désigne rien.

**La grammaire est portée par TROIS pièces partagées** — les toucher change
toute l'application d'un coup, et c'est voulu : `PrimaryButton` (27 écrans),
`EnTeteEcran` (nouveau) et les jetons de `src/lib/design-tokens.ts`
(`radius`, `cardShadow` qui vaut « none »). Ne pas recopier une allure dans un
écran : l'ajouter à ces pièces.

**Où en est la refonte, au 10 août au soir.** Faits : l'accueil, Planning,
Terminés, Réglages, le relevé de TVA, la fiche chantier, et les écrans d'étape
— tous à `EnTeteEcran`, aux jetons resserrés et au bouton commun. Les CORPS de
Photos, Note vocale, Informations et Prix le sont aussi. **Ce qui reste :** les
corps de **Devis, Export et Facture**.

**Un angle mort à connaître :** « les six écrans d'étape » ne comptaient pas
Informations, dont l'en-tête était donc resté à l'ancienne grammaire jusqu'au
soir du 10. Vérifier que **Transcription** ne dort pas dans le même angle mort
avant de déclarer la refonte finie.

**La fiche chantier sert de modèle** : en-tête commun avec `retour` et
`action`, intitulés en serif 19 px, lignes du dessous en capitales espacées,
séparateurs d'un cheveu, aucune pilule. Et deux règles tirées de l'étape 2 :
une **plage** occupe la largeur entière, une **action en toutes lettres**
s'aligne à gauche (`self-start`, sans quoi elle s'étire et se centre seule) ;
et une action en capitales espacées prend **deux fois** la place de la même en
bas de casse — c'est ce qui a chassé « Voir la transcription » de l'en-tête.

**Deux familles ne doivent PAS suivre**, et ce n'est pas un oubli : les
maquettes `/design/*` (découplées du produit) et les pages que le CLIENT reçoit
(`devis/[jeton]`, `factures/[jeton]`). Un devis n'est pas un écran.

**Une règle de charte, née de la 12 et qui vaut pour tout l'écran :** une
couleur qui ne veut rien dire est une couleur en trop. L'accent d'attente ne se
pose que sur ce qui réclame un geste du patron — nulle part ailleurs.

**Comment lui montrer une maquette. Deux règles, apprises à ses dépens.**

1. **Une maquette ne doit contenir AUCUN script.** C'est la vraie cause de
   *« Je ne peux pas ouvrir ça »*, répété trois fois : les maquettes 06, 10 et
   11 engendraient leurs écrans en JavaScript, la 09 est du HTML pur — et la 09
   est la seule qu'il ait ouverte, du premier coup, sur son téléphone. Son
   lecteur n'exécute pas les scripts. La garantie « rien ne diverge d'un écran
   à l'autre » se tient donc dans le script qui ÉCRIT la page
   (`scripts/engendrer-maquette-couleurs.mjs`), pas dans la page.
   **Les maquettes 03, 04, 05, 06 et 10 ont encore des scripts** : les
   convertir avant de les lui renvoyer.
2. **Lui envoyer aussi des images.** Une planche PNG s'affiche dans la
   conversation sans rien à ouvrir. Le fichier HTML complète, l'adresse d'un
   artefact ne suffit jamais.

**L'écran Chantiers est refait d'après une maquette du patron (9 août).** Il a
demandé une reproduction, pas une interprétation.

**Avant de toucher à l'écran d'accueil ou à la charte :** la charte a désormais
DEUX accents. Le vert pin porte ce qu'on fait (action principale, onglet actif),
l'or ce qu'on lit (salut, statuts, filets, sceau) — et sur les cartes, l'or
signale les états qui attendent un geste du patron. Les mélanger rend l'écran
bavard, c'est-à-dire l'aspect « tableau de bord » qu'il refuse.

Les mesures ne sont pas approximatives : filet 1 px, accent de bord 2 px, rayon
14 px, ombre 4 %, écart entre cartes 10 px. Et le conteneur du titre garde son
`overflow-hidden` — sans lui la branche élargit le document et la page glisse
latéralement. `npx tsx scripts/capture-accueil.mts <fichier.png>` prend les
captures et imprime la boîte de la barre basse. `ARCHITECTURE.md` §46.

**Le démarrage lance le serveur AVANT la mise à jour (9 août, au soir).** Son
journal s'arrêtait sur « migrations : faites » et rien n'écoutait : le lancement
venait en dernier, et `postStartCommand` était interrompu avant. Deux heures
perdues à chercher ailleurs.

**Avant de toucher à `.devcontainer/demarrer.sh` :** `lancer_veilleur` doit
rester AVANT `mettre-a-jour.sh`, et l'`exec bash "$0"` ne doit pas revenir —
c'était l'endroit exact où le démarrage mourait. Le code neuf prend effet par le
redémarrage du veilleur, pas par une relance du script. Éprouvé en tuant le
démarrage à cinq secondes. `ARCHITECTURE.md` §45.

**Le banc sert une version BÂTIE, plus un serveur de développement (9 août).**
Après dix-sept heures de 504, 404, 502 et ports en conflit, le patron : *« On
arrête de tourner en rond, corrige-moi ça une bonne fois pour toutes. »* Tous
ces symptômes venaient de `next dev`, qui compile chaque écran à l'ouverture.
Mesuré après : **36 à 80 ms par écran** contre 38,7 s.

**Avant de toucher au démarrage du banc ou à `src/server/env.ts` :**
`npm run banc` bâtit puis sert (repli sur `next dev` si la construction échoue).
`next start` impose `NODE_ENV=production` : le profil `ATLAS_PROFIL=banc`
(`src/profil-banc.ts`, posé par `demarrer.sh`) relâche **exactement deux
choses** — IA simulée et stockage local. AUTH_SECRET, CRON_SECRET, Redis restent
exigés, l'isolation ne bouge pas. Quatre fichiers en dépendent : la
configuration, le proxy, l'environnement, Auth.js. `ARCHITECTURE.md` §45.

**Et `npm run verifier:connexion` monte maintenant `npm run banc`**, pas
`npm run essai` : c'est lui, et lui seul, qui a trouvé `UntrustedHost` — Auth.js
refusant l'hôte du mandataire en production, pendant que l'artisan lisait « Une
erreur ». Éprouver autre chose que ce qu'on livre, c'est ne rien éprouver.

**Une page d'état lisible au téléphone (9 août).** *« Va regarder toi-même, je
peux pas te l'envoyer. »* Il travaille au téléphone ; le terminal de l'éditeur
ne lui est pas offert, et je n'ai aucun accès à son espace.

**Avant de diagnostiquer un banc muet :** lui faire ouvrir
`<adresse>/api/health/banc`. Elle répond sans session, sans base, en quelques
millisecondes, et donne la version exécutée, l'avancement du préchauffage et ce
qui bloque. `ARCHITECTURE.md` §44.

**La cause première du 404, et elle était là depuis le début (9 août).**
`npx next dev` n'est qu'une pile d'enveloppes : le processus qui écoute se
**renomme** `next-server`. Le `pkill -f "next dev"` du démarrage tuait donc les
enveloppes et laissait le vrai serveur orphelin, accroché au port — le suivant
ne pouvait plus s'y attacher, et l'orphelin servait un cache périmé : toutes les
pages en 404, santé comprise.

**Avant de toucher à un `pkill` dans ce dépôt :** viser `[n]ext(-server| dev)`,
jamais `next dev` seul. Et ne jamais mettre le motif et une occurrence littérale
dans la même commande — le shell qui la porte se tue lui-même (arrivé deux fois
en une soirée). `ARCHITECTURE.md` §44.

**Le banc se relève seul, et compile ses écrans d'avance (9 août).** Le patron
a lu deux pages d'erreur coup sur coup, et **aucune n'était une lenteur** :
« HTTP ERROR 504 » parce que `next dev` compilait l'écran pendant qu'il
attendait (38,7 s pour `/termines`, 373 ms ensuite), et « HTTP ERROR 404 »
parce que **le serveur était mort** — sur cette adresse, 404 veut dire « plus
rien n'écoute ».

**Avant de toucher au démarrage du banc :** `.devcontainer/demarrer.sh` ne lance
plus le serveur, il lance `.devcontainer/veiller.sh`, qui le relance quand il
tombe. Le veilleur exige **deux** conditions (santé muette ET aucun `next dev`)
— sur la seule santé, une grosse compilation ferait lancer un second serveur qui
tuerait le premier. `scripts/prechauffer.mjs` compile ensuite seize écrans, à la
file, avec une session **fabriquée** et non ouverte par le formulaire : le
limiteur autorise cinq connexions par quart d'heure et par adresse IP, et
quelques redémarrages auraient verrouillé le patron hors de son application.
Jamais en production. `ARCHITECTURE.md` §44.

**L'application ne pouvait pas être bâtie (9 août).** Il s'inquiétait de la
lenteur ; pour lui répondre avec des chiffres il fallait une version optimisée —
et `npm run build` échouait. `next build` se déclare `NODE_ENV=production`,
`src/auth.ts` lit le secret de session dès l'import, et **tous** les refus de
`src/server/env.ts` tombaient pendant la compilation. Bâtir exigeait une clé
d'IA facturée, un compartiment S3 et un secret de tâche planifiée : personne ne
l'avait donc jamais fait.

**Avant de toucher à `src/server/env.ts` :** les refus sont suspendus pendant la
construction **et pendant elle seule** (`NEXT_PHASE`). `scripts/test-env.ts`
l'éprouve dans les deux sens, et le second cas est le plus important —
construction acceptée sans aucun secret, **exécution et démarrage du serveur
bâti toujours refusés**. Sans lui, `NEXT_PHASE` serait un interrupteur ouvrant
toutes les protections de production. `ARCHITECTURE.md` §43.

**Les chiffres, enfin mesurés** (version bâtie, 4 cœurs) : démarrage 212 ms,
écrans entre 50 et 100 ms, première ouverture au même prix que la deuxième.
Non mesurés, et dits comme tels : les PDF et la dictée.

**Les migrations du banc tournaient sous le mauvais rôle, en silence (9 août).**
`atlas_app` n'a aucun droit de DDL : elles échouaient à chaque mise à jour, et
les deux appelants avalaient l'échec. Le patron voyait « Mise à jour
récupérée », puis un écran tombait sur une table absente.

**Avant de toucher à la mise à jour du banc :** les migrations passent par
`.devcontainer/appliquer-migrations.sh`, et **par lui seul** — un contrôle
interdit de relancer `db:migrate` ailleurs, parce que c'est par là que le
mauvais rôle reviendrait. Le script choisit `DATABASE_ADMIN_URL` puis
`DATABASE_URL`, et rend « faites » ou « échec : <ce que la base a répondu> ».
`ARCHITECTURE.md` §42.


**La note vocale lit un numéro sans qu'on l'annonce (9 août).** Il signalait que
sans dire « numéro de téléphone », rien n'était reconnu. **Le défaut n'était pas
celui-là** : la transcription écrit parfois les chiffres en toutes lettres, et
aucune recherche de chiffres ne pouvait les voir. Son annonce ne faisait que
déclencher le rattrapage du modèle de langue.

**Avant de toucher à `src/lib/nombres-dictes.ts` :** deux régimes de lecture, et
c'est la transcription qui choisit. Avec traits d'union, on la suit mot à mot
(elle a déjà découpé) ; sans aucun tiret, on recolle au plus long. Inverser
l'un des deux casse l'autre — les deux ont été mesurés sur des dictées réelles.
70 et 90 n'acceptent pas d'unité derrière eux, et « cent » est délibérément
absent du vocabulaire reconnu. `ARCHITECTURE.md` §40.

**Deux défauts trouvés en cherchant le sien, tous deux du même genre** — un
champ faux mais crédible plutôt qu'un champ vide : `0033 6 12 34 56 78` rendait
`0336123456`, et « florian tiret martins arobase… » rendait `martins@gmail.com`.
C'est la forme de défaut la plus coûteuse du produit : personne ne relit un
champ qui a l'air juste.


**Les identifiants Google se saisissent DANS l'application (9 août).** Écran
« Mon agenda », trois cases. Ceux de l'entreprise priment sur les variables
d'installation, qui restent en repli. **Trois règles à ne pas défaire** :
« configuré » n'est pas « relié » (entre le collage et le retour de Google, rien
n'est autorisé) ; changer d'identifiants efface les jetons (ils appartiennent à
l'autre projet Google) ; un secret vide conserve l'ancien (Google ne le remontre
jamais). `ARCHITECTURE.md` §41.

**L'agenda lit aussi les intitulés (9 août).** La portée est passée de
`freebusy` à `events.readonly` sur sa demande. **Ce qui n'est pas négociable :**
l'intitulé est FACULTATIF dans `PeriodeOccupee` et n'entre dans aucun calcul —
c'est ce qui garantit qu'il ne peut pas se glisser vers la page du client, qui
ne reçoit que des dates. Attention aux trois pièges d'`events.list` :
`singleEvents` pour déplier les séries, la fin exclusive des événements « toute
la journée », et les événements annulés ou « disponible » à écarter.

**L'agenda extérieur, au choix de l'artisan (9 août).** Atlas peut tenir compte
d'un agenda Google, si l'artisan le relie. **Avant ce lot, un rendez-vous noté
ailleurs était invisible** : Atlas proposait ce jour-là et le client le
choisissait.

**Trois choses à savoir avant d'y toucher :**

1. **Une seule carte d'occupation.** Les rendez-vous se fondent dans la même
   `Map` que les chantiers (`fusionnerOccupationExterne`), et les quatre chemins
   qui décident ensuite la lisent sans savoir d'où vient l'occupation. **Ne
   jamais ajouter un second calcul à côté** — c'est ce dédoublement qui avait
   rangé un chantier dans deux onglets à la fois. `ARCHITECTURE.md` §39.
2. **Le client passe par là aussi**, parce que c'est lui qui retient la date.
   Ses deux chemins publics dérivent l'entreprise du **jeton**, et lisent
   l'agenda AVANT d'ouvrir leur transaction — un appel HTTP dans une transaction
   immobiliserait une connexion du pool pendant une panne de Google.
3. **Ce qui n'est pas éprouvé, et pourquoi.** L'aller-retour réel avec Google —
   autorisation, échange du code, renouvellement — n'a pas pu l'être : pas de
   compte ici, et le mandataire refuse Google. Tout ce qui décide a été sorti de
   ce chemin exprès ; il ne reste que trois appels HTTP. Cela se vérifiera chez
   le patron, avec ses identifiants (`docs/A-FAIRE.md` §7).

**Deux pièges rencontrés, à ne pas repayer.** Un module `"use server"` ne peut
exporter QUE des fonctions asynchrones : une constante y fait perdre **tous** les
exports du fichier, types et lint verts, écran mort. Et le titre de l'écran
mentait — cas de panne traité après le cas nominal ; la phrase vit maintenant
dans `titreEtatAgenda()`, une fonction pure, avec son contrôle.


**Le vocabulaire d'un vrai devis d'élagueur (9 août).** Huit règles de rédaction
et dix-neuf mots du métier, tirés de six documents d'un confrère —
`termes_metier` en compte vingt-sept.

**À savoir avant d'en ajouter, et c'est mesuré, pas supposé :** la consigne
envoyée avec chaque dictée a un budget de **9 000 caractères**, dont un quart est
RÉSERVÉ à ses corrections. Tout tient aujourd'hui — 8 512 caractères, 27 termes
sur 27, 5 corrections sur 5 — mais il n'y a plus qu'environ cinq cents
caractères de marge. **Le prochain qui ajoute du vocabulaire doit remesurer**
(`construireConsigneMetier(termes, corrections)` rend `termesRetenus` et
`ecartes`) : au-delà, des termes repartent au vestiaire en silence pour qui ne
regarde pas. L'ordre des termes décide de qui part : d'abord ce qui change un
prix ou crée une ligne détachable. `ARCHITECTURE.md` §37 et §38.

**Et une leçon qui n'est pas technique** : la définition « le gros bois se débite
en 40 ou 50 cm » a été écrite le matin à partir de deux exemples, et démentie
l'après-midi par un devis à 33 cm. Deux occurrences ne fondent pas une
énumération — un champ sans source fiable reste ouvert (`docs/AGENT.md` §3).

**Un calendrier des deux côtés (9 août).** Le client ne peut plus choisir un jour
déjà pris — il est barré et ne répond pas. Le patron a le même : ses journées
prises sont barrées sur **douze mois** (`HORIZON_OCCUPATION_PATRON_JOURS`, 365
jours), alors qu'il peut proposer une date jusqu'à **dix-huit mois**
(`HORIZON_PATRON_JOURS`, 550 jours) — deux horizons distincts, ne pas les
confondre. Un seul composant sert les deux écrans, et il ne décide de rien : tout
vient de `src/lib/calendrier.ts`. **L'ordre des raisons dans `etatDuJour` n'est
pas indifférent** — un jour hors fenêtre ne doit jamais se dire « déjà pris »
chez le client, sinon sa page laisse filtrer le planning. `ARCHITECTURE.md` §36.

**Une règle de travail, avant tout le reste :** les suites navigateur tournent
sous un rôle qui **traverse la RLS**, donc elles ne peuvent pas voir un défaut
d'isolation. Le 8 août, le lien de facture et le PDF du devis étaient morts en
production — vus par hasard, jamais par un contrôle. **Tout chemin public par
jeton s'éprouve dans une suite base, sous `atlas_app`**
(`scripts/test-facture-jeton-rls.ts`). `ARCHITECTURE.md` §34.

**Du planning à la facture, sans détour.** Le patron ne pouvait pas atteindre le
devis d'un chantier planifié : toucher sa carte n'ouvrait qu'un sélecteur de
date. Elle mène maintenant au chantier et porte un bouton « Fin de chantier ».

**À savoir avant de toucher au rangement des chantiers :** la règle vit dans
`src/lib/onglet-chantier.ts` et **nulle part ailleurs**. Elle y était déjà, mais
seul l'écran Chantiers l'appelait — le planning et le dépôt des terminés en
gardaient chacun une copie, avec un signe d'écart. Résultat : un chantier prévu
aujourd'hui dans deux onglets, et un chantier clôturé avant sa date dans aucun,
sa facture perdue de vue. Ne jamais recopier ce filtre dans un écran : trois
portes existent (`ongletDuChantier`, `ongletDepuisJalons`, `estAuPlanning`),
elles couvrent les trois formes de donnée. `ARCHITECTURE.md` §33.

**Trois grilles de prix, et son devis de référence enfin juste.** Il a répondu
le 8 août au soir : on garde les 8 × 6 tranches du fendage, la haie prend sa
ligne avec un prix au mètre, l'abattage a sa grille à la technique × le
diamètre. Son devis du 5 août — haie 350, abattage 600, fendage 300 — sort
maintenant tel qu'il l'avait écrit. **La règle à connaître avant de toucher au
chiffrage :** dès que la ligne principale a un prix de grille, le total devient
la somme des postes au lieu du tarif à la journée (`ARCHITECTURE.md` §32).

**Il peut déposer sa liste de prix Excel ou CSV**, au lieu de la retaper :
`Réglages → J'ai déjà mes prix ailleurs`. Lue sans aucune bibliothèque, et
surtout **montrée avant d'être écrite** — ce qui s'ajoute, ce qui change, ce qui
n'a pas été compris. Le PDF est refusé, à dessein : voir `TODO.md` §0 sexies
avant de le reproposer.

**Le patron peut proposer une date à dix-huit mois.** Il ne pouvait proposer que
les six prochains jours ouvrés — il l'a signalé avant que ça ne lui coûte un
client. Deux horizons désormais, et **ne pas les confondre est la décision qui
compte** : le sien va à dix-huit mois, celui du client reste à trois mois ou à
trois semaines autour de la date proposée. La page publique reçoit la liste des
jours occupés ; lui ouvrir dix-huit mois reviendrait à lui donner le carnet de
commandes. Voir `ARCHITECTURE.md` §30.

**Le devis se découpe enfin en lignes vendables.** C'est le défaut que le patron
a signalé trois fois en deux jours — *« tout ce que je dicte arrive sur la même
ligne »* —, et qui avait survécu à un diagnostic sans correction. L'abattage, le
broyage et l'évacuation vont ensemble ; la fente fait sa ligne ; le billonnage
n'en fait aucune ; il n'y a plus de point-virgule. La règle est pure et éprouvée
sur ses dictées : `src/lib/lignes-vendables.ts`.

Avec elle, **sa grille de prix pour fendre le bois** : hauteur de l'arbre ×
diamètre du tronc, 8 × 6 cases, **née vide**. Aucune case ne se devine depuis ses
voisines — une case vide est une question posée. Elle se remplit à la main
(`Réglages → Mes prix pour fendre le bois`) et toute seule, à chaque prix de
fente écrit sur un vrai devis. Voir `ARCHITECTURE.md` §29, et `TODO.md`
§0 quinquies pour les trois questions restées ouvertes — **notamment les bornes
des tranches, faciles à changer aujourd'hui, coûteuses après trente devis**.

Avant cela : le parcours **devis → réponse du client → chantier → facture →
TVA**, de bout en bout, avec ses trois points d'arrêt. Plus le suivi de ce que devient un devis une
fois parti : en attente, à relancer, caduc, retourné, accepté.

Et, en dernier lieu, **le devis PDF** : il reproduit désormais
`appli/devis-modele.html`, le modèle que le patron avait construit lui-même pour
Arborea. C'est le seul document que son client reçoit, et ce n'était pas le sien.
Voir `ARCHITECTURE.md` §16 pour les choix, dont la trace qui rend la mise en page
vérifiable.

**Et, en dernier, le patron peut emporter ses données.** `Réglages → Télécharger
mes données` produit un ZIP : les vingt-trois tables de son entreprise, ses
photos, ses enregistrements, ses PDF, et un mode d'emploi. Ce n'est pas un
confort — c'est la condition qu'il a posée lui-même avant de nourrir la mémoire
de l'agent : *« le jour où je mets ça en ligne, est-ce que je perds toute la
mémoire ? »* Voir `ARCHITECTURE.md` §26 pour les choix, dont ce qui a été
écarté (`pg_dump`, un privilège d'export, une bibliothèque d'archivage).

La sauvegarde **automatique**, elle, reste bloquée sur le choix d'un hébergeur :
elle a besoin d'une destination extérieure. Ne pas la reproposer sans lire
`TODO.md` §0(b).

**Et une correction qui change la façon de travailler ici.** Le dépôt affirmait
que la batterie base de données ne pouvait pas tourner dans l'environnement de
l'agent. C'est faux : Docker manque, pas PostgreSQL ni Redis.

```bash
source scripts/monter-base-locale.sh   # cluster, rôles, Redis, migrations
npm test
```

Croire l'inverse a fait dire trois fois « c'est la CI qui vérifiera » alors que
la CI n'avait jamais tourné. **Jouer la batterie avant de livrer**, sans
attendre.

**Et, avant cela, l'IA.** La production refuse désormais de démarrer sur l'IA
simulée — c'était le dernier repli silencieux vers un comportement de
développement que `src/server/env.ts` laissait passer. Au passage, les tarifs
des fournisseurs se relèvent maintenant à leur source depuis une machine GitHub
(`relever-tarifs-ia.yml`), le réseau de l'agent les refusant : un mois d'Atlas
au volume du patron coûterait **2 à 8 $**, transcription comprise.

Détail dans `CHANGELOG.md`, état complet dans `PROJECT_STATE.md`.

**Et, en dernier lieu, l'esthétique — sur maquettes, pas dans le code.** Le
patron a arrêté **cinq** choix le 2026-08-10 : la charte **Origine** (ivoire et
bronze, qui remplace le vert pin d'Arborea), le **trait G** au bandeau, la
**perle** qui suit le défilement, l'**écran qui recule** à l'ouverture de
« Nouveau chantier », et le **tiroir des retirés** pour supprimer une ligne.

S'y ajoutent, le même jour, deux écrans : le **planning** (le mois, les
demi-journées, une ligne par équipe) et **Réglages · vos équipes**. Ce dernier
porte une règle à ne pas défaire : **à une seule équipe, le planning n'écrit
aucun nom d'équipe** — le patron l'a demandé mot pour mot. À deux et plus, le
champ vide affiche déjà « Équipe A » en gris. On n'invente jamais un nom, et on
ne laisse jamais deux lignes indiscernables (`docs/INTEGRER-ORIGINE.md` §6 ter).

**Ce paragraphe décrivait un état révolu, et le laisser tel quel aurait coûté :**
au 10 août la refonte n'était que sur maquettes, mais elle est **portée dans
l'application depuis le 11 août 2026** — `design-tokens.ts` est en Origine, le
fil, la perle, le tiroir des retirés et le bandeau y sont. Une conversation qui
lirait « rien n'est encore codé » referait le travail. Le détail est dans
`PROJECT_STATE.md` et `CHANGELOG.md` ; `docs/INTEGRER-ORIGINE.md` reste la
spécification d'origine, pas l'état du code.

Deux contraintes à ne pas redécouvrir : **les maquettes envoyées au patron ne
doivent contenir aucun JavaScript** (son lecteur n'en exécute pas — les pages
engendrées en script lui arrivaient vides), et **il faut regarder les captures**.
Sur ce lot, quatre défauts se sont vus à l'écran et aucun aux contrôles : des
cases à cocher bleues d'iOS en pleine page ivoire, une ligne d'en-tête effacée
par une classe homonyme, un nom coupé en plein mot par le glissement, et
« CHANTIERS » qui touchait « PLANNING ».

## Où reprendre

**`TODO.md` §0 bis — l'agent qui apprend. Le patron l'a demandé expressément le
6 août 2026 :** *« Ok, garde ça en mémoire et on fera ça après. N'oublie pas de
le faire. »*

Ce n'est donc pas une liste d'idées : c'est le prochain travail, et il ne doit
pas avoir à le redemander. Dans l'ordre — l'**entretien de départ**, l'**écart
devis / facture**, puis **photos ↔ prix**. Le rapport entre techniques (×1,67,
×2,33) vient après, quand `lecons_prix` aura de quoi le calculer.

Ce qui est déjà fait de cette série : le tapis roulant, l'arrêt d'avant-chiffrage
(§0 ter) et la mémoire des corrections (§0 quater).

Le reste de `TODO.md` ensuite. L'**agenda Google** est partiellement bloqué : la
connexion du compte demande des identifiants que le patron doit fournir.

**Avant de proposer autre chose,** lire `docs/A-FAIRE.md` : **cinq** points
bloquent un usage réel et **aucun ne s'avance en codant**. Ne pas les
redécouvrir ni les reposer au patron : ils sont écrits, avec leur coût et leur
propriétaire.

Le dernier arrivé est le point 6, **choisir l'outil qui émet les factures**
(8 août 2026). Deux choses y sont à ne pas confondre. La première est acquise
et ne se rouvre pas : **Atlas prépare les factures, il ne les émet pas au sens
légal** — `docs/AGENT.md` §6, acté le 31 juillet, « hors périmètre
définitivement ». Ce qui est ouvert, c'est seulement *sur quel outil se
brancher*, et le patron n'en a aucun à ce jour. Tant que le choix n'est pas
fait, écrire du code de branchement serait écrire du code à jeter.

Le cinquième — brancher un fournisseur SMS et e-mail — a été **tranché le
2026-08-04 : il n'y en aura pas.** Le devis part de la messagerie du patron.
Lire `ARCHITECTURE.md` §13 avant de proposer quoi que ce soit sur l'envoi : deux
choses y sont écartées **pour de bon**, un prestataire d'envoi et la pièce
jointe au message. Les reproposer serait rouvrir un débat déjà clos.

---

## Ce qu'il faut savoir avant de toucher au code

### La règle qui prime : éprouver avant d'acter

Rien ne se déclare valide sans avoir été parcouru en entier, dans les conditions
du patron. Trois bancs d'essai livrés « prêts » ont échoué chez lui alors que le
code était juste. Le détail est dans `AGENTS.md`, en tête — et il est lu à chaque
conversation. Ce qui ne peut pas être éprouvé ici part en CI :
`banc-essai.yml` monte l'espace de travail et s'en sert, `pages.yml` vérifie le
site publié à son adresse réelle.

### Les vingt-deux pièges de ce dépôt

0. **Une action serveur refusée ne dit rien d'utile.** Next.js compare `Origin`
   à l'hôte : derrière un proxy (Codespaces), ils diffèrent et TOUTE action est
   rejetée — connexion comprise — avec pour seul message « Invalid Server
   Actions request. ». Aucune suite ne le voit : elles interrogent toutes
   `127.0.0.1`, où les deux coïncident. C'est le rôle de
   `scripts/verifier-connexion.mjs`, qui pose exprès une origine étrangère.
0 ter. **Le message d'une exception levée par une action serveur N'ARRIVE PAS
   jusqu'à l'écran du patron.** Next.js le remplace en production par un
   identifiant opaque, et le banc sert une version bâtie : un code qui affiche
   `err.message` en croyant montrer la cause ne montre qu'un digest. C'est le
   piège qui a rendu « Impossible d'enregistrer la note » indéchiffrable le 11
   août 2026. **Tout refus attendu se rend en valeur de retour** —
   `{ ok: false, raison }` — jamais en exception ; les pannes imprévues lèvent,
   mais se journalisent AVANT (`logger.error`), sans quoi elles ne laissent
   aucune trace nulle part. Le cadre le prescrit noir sur blanc :
   `node_modules/next/dist/docs/01-app/01-getting-started/10-error-handling.md`.
0 bis. **Les fabriques d'IA retombent sur `dev` par leur `default:`.** Une faute
   de frappe dans `LLM_PROVIDER` ou `TRANSCRIPTION_PROVIDER` donnait donc l'IA
   simulée, sans un mot, et la dictée rendait « [Transcription simulée — … ] ».
   `src/server/env.ts` refuse maintenant de démarrer en production sur un nom
   inconnu, sur « dev », ou sur un fournisseur privé de sa clé. En développement
   rien ne change : le mode simulé y est le fonctionnement normal — mais l'écran
   `Réglages` dit désormais lequel des trois états s'applique (`src/lib/etat-ia.ts`),
   parce qu'un refus muet vaut moins qu'un refus qui s'explique.
1. **Une requête hors `withEntreprise()` ne renvoie rien, silencieusement.** Pas
   d'erreur : zéro ligne. Un traitement qui ne trouve rien à faire paraît
   fonctionner. C'est déjà arrivé une fois (la purge d'audio).
2. **Un devis envoyé et une facture émise sont immuables**, par trigger
   PostgreSQL. Toute correction passe par une nouvelle version ou un avoir.
3. **Le relevé de TVA n'est pas stocké**, il se recalcule. Sa stabilité dépend du
   point 2 : casser l'un casse l'autre.
4. **Ne jamais formater une date via `new Date(iso)`.** Utiliser
   `src/lib/jour.ts`. Le décalage de fuseau affiche « dimanche 22 » pour un
   chantier calé le lundi 23.
5. **Les suites de bout en bout tournent sous un rôle qui traverse la RLS** parce
   qu'elles inspectent la base. Les suites de dépôt, non — c'est ce qu'elles
   démontrent.
6. **Une suite `scripts/test-*.ts` s'exécute en CommonJS** : pas d'`await` au
   premier niveau, sinon esbuild refuse le fichier entier. Envelopper dans
   `async function main()` puis `main().catch(...)`, comme les suites voisines.
   Un script de mise au point qui a besoin de l'`await` de premier niveau prend
   l'extension `.mts` — et n'est alors plus découvert par le lanceur.
7. **Un fichier `"use server"` n'exporte que des fonctions asynchrones.** Y
   exporter une classe, une constante ou un type annule **tous** les exports du
   module : l'application entière répond 500, et **ni `tsc` ni `eslint` ne le
   voient**. Le message ne parle même pas du coupable — il dit qu'un autre
   fichier importe une action « qui n'existe pas ». Les règles métier et les
   classes d'erreur vivent dans `src/lib/`, jamais dans un fichier d'actions.
8. **Un PDF ne connaît que WinAnsi.** Les polices standard de pdf-lib refusent
   tout caractère hors de cet encodage, et l'appel échoue sur la ligne entière.
   L'espace fine insécable (U+202F) que `toLocaleString('fr-FR')` glisse dans
   « 1 400,00 € » en fait partie : utiliser l'insécable ordinaire (U+00A0), qui,
   elle, existe. Le symbole € passe, les accents aussi.
9. **L'analyse d'une dictée jette ce qu'elle ne sait pas classer, sans le dire.**
   `src/server/orchestrateur/analyse-demande.ts` ne comprend rien : il découpe.
   Un segment mal découpé ne produit pas d'erreur — il produit un écran plus
   court, que personne ne peut distinguer d'une dictée pauvre. Le patron y a
   perdu une prestation et trois machines d'un coup. D'où l'invariant que tient
   `scripts/test-analyse-dictee.ts` : **aucun mot dicté ne disparaît**, et la
   liste des mots qu'on s'autorise à absorber est écrite en toutes lettres dans
   la suite. Toucher au découpage sans relancer cette suite, c'est refaire le
   défaut. Corollaire éprouvé : dans ces expressions rationnelles, les
   frontières de mot ne sont pas décoratives — sans `\b`, `jours?` se déclenche
   à l'intérieur de « journée » et ampute le segment.
10. **Un état d'écriture qui vit dans le navigateur ment au premier retour
    arrière.** « Ajouté au détail » était un `useState` : il mourait à chaque
    navigation, l'écran reproposait une ligne déjà écrite, et un seul appui
    doublait le devis du patron (1 674 € → 3 348 € HT). La règle : **tout ce qui
    dit « c'est déjà fait » se déduit des données, jamais d'un drapeau local** —
    et le serveur applique la même fonction, parce qu'un écran ne protège rien.
    Motif à réutiliser : `src/lib/proposition-au-detail.ts`.

11. **Le planning ne se lit plus en jours pleins.** Un jour porte deux
    demi-journées, chacune tenant autant de chantiers que l'entreprise a
    d'équipes (`ARCHITECTURE.md` §22). Deux conséquences à ne pas défaire : un
    chantier planifié **avant** la migration 0019 n'a ni créneau ni durée et
    doit continuer d'occuper la journée entière — le relâcher rendrait
    proposables des après-midis déjà pris ; et le **week-end reste retenable**,
    il n'est qu'exclu des jours *suggérés*, parce qu'un client peut demander un
    samedi. Avoir confondu les deux a cassé deux suites d'un coup.

12. **Une donnée enregistrée n'est pas une donnée montrée.** `precision_client`
    existait depuis le premier jour, le client y écrivait, et **aucun écran ne
    l'affichait**. Le patron lisait « le client n'a pas donné suite » sans jamais
    savoir qu'on lui avait écrit « le devis comprend une faute ». Rien ne le
    signalait — ni erreur, ni test : le champ était simplement absent de toutes
    les requêtes. Avant d'ajouter un champ que l'utilisateur remplit, écrire le
    contrôle qui vérifie qu'il **ressort** quelque part
    (`scripts/test-correction-devis.ts`).

13. **Une règle juste que l'écran n'applique pas ne protège personne.**
    `lienTransmission()` composait `sms:0679…` correctement, et sa suite était
    verte ; l'écran, lui, passait par `navigator.share`, qui sur iPhone ne
    transmet **qu'un texte** — le patron ouvrait Messages avec un champ « À : »
    vide. Deux leçons à ne pas défaire : ce que la page **propose réellement**
    se contrôle à l'endroit où le patron appuie (`test-transmission-e2e.ts`), et
    une adresse portée par un `href` est **lisible dans la page**, donc
    vérifiable — c'est pour cela que c'est un `<a>` et non un
    `window.location.href`. Corollaire trouvé par ce contrôle neuf : l'écran
    lisait la coordonnée dans **l'instantané figé du devis**, si bien qu'une
    adresse tout juste saisie n'apparaissait jamais. Une donnée que
    l'utilisateur vient d'écrire se relit sur la **fiche vivante**.

14. **Des maillons tous verts ne font pas une chaîne.** Brouillon,
    confirmation, chiffrage, ligne de prix, devis : chacun avait sa suite, et
    chacune passait. Aucune ne les parcourait **à la file** — et le parcours, lui,
    ne menait nulle part : cinq gestes sur quatre écrans, dont aucun ne menait au
    suivant, avec un devis à 0,00 € au bout si l'un était oublié. Le patron l'a
    dit deux fois avant qu'on l'entende. Quand un lot ajoute une étape à un
    parcours, la suite qui compte est celle qui va **du premier écran au
    dernier** (`test-devis-depuis-dictee-e2e.ts`). Corollaire de conception :
    quand deux chemins font la même chose, la règle sort dans un service et les
    deux l'appellent — `confirmerBrouillon()`, `appliquerPropositionPrix()` — car
    c'est le chemin le moins relu qui garde le vieux défaut.

15. **Un service qui ne sait pas échouer proprement bloque tout le reste.**
    `JSON.parse(reponseDuModele)` sans filet : une réponse encadrée en
    ```` ```json ```` suffisait à afficher « Réponse du fournisseur non conforme
    (JSON invalide). » et à arrêter net le chantier du patron. Deux règles en
    sont sorties : **tolérer l'emballage, jamais le fond** (le schéma reste seul
    juge), et **ne jamais laisser l'utilisateur devant rien** — ici, la dictée est
    relue mot à mot, sans réseau ni clé. Un repli doit se **dire** : le brouillon
    porte `lecture = 'litterale'` et l'écran l'annonce, sans quoi le patron relit
    une recopie en la croyant analysée.

16. **Un espace de travail ne récupère jamais le code neuf tout seul.** Le
    patron a réessayé, un jour plus tard, des correctifs livrés la veille, et
    conclu qu'ils ne marchaient pas. Trois échanges perdus sur des défauts déjà
    réparés. Depuis : `.devcontainer/mettre-a-jour.sh` avance à chaque allumage
    (jamais en écrasant du travail non enregistré, jamais en forçant), et
    **l'application affiche sa version dans les Réglages**. Règle générale :
    avant de chercher un défaut qu'un correctif devait fermer, **demander la
    version** — une capture de l'écran Réglages y répond.

17. **Une configuration par défaut qui ignore ce qu'on lui donne.** Le patron
    avait posé ses clés Anthropic et OpenAI ; l'IA restait débranchée, et rien
    ne disait pourquoi. `LLM_PROVIDER` valait `dev` par défaut, le conteneur
    d'essai écrivait `dev` en dur sans transmettre les clés, et le fournisseur
    OpenAI n'était qu'une ébauche répondant « non implémenté » — trois causes
    cumulées, aucune visible. Trois règles en sont sorties, à ne pas défaire :
    **une variable vide vaut une variable absente** (`?? défaut` ne rattrape pas
    la chaîne vide, et un conteneur transmet volontiers `${X:-}`) ; **ce qui ne
    figure pas dans `.devcontainer/docker-compose.yml` n'existe pas dans le
    conteneur**, secrets compris ; et **une ébauche ne se fait jamais passer
    pour un fournisseur** — elle est refusée à la configuration, pas au premier
    appui du patron. L'état réel se lit désormais à l'écran Réglages, au
    démarrage, et par `npm run verifier:ia` (`ARCHITECTURE.md` §26).

    *Corollaire sur les données :* la protection ne tient plus à une valeur par
    défaut mais à **l'absence de clé**. C'est pourquoi la batterie retire les
    clés d'IA de toute étape qui exécute le produit — **et pose
    `LLM_PROVIDER=dev` explicitement** : retirer les variables ne suffit pas,
    Next.js charge `.env.local` de lui-même, et c'est justement là que le patron
    est invité à coller les siennes.

    *Corollaire sur l'espace d'essai :* un conteneur construit avant le
    correctif garde l'ancien réglage figé. `.devcontainer/reglage-ia.sh` le
    neutralise plutôt que d'exiger une reconstruction — introuvable sur un
    téléphone.

    *Et le piège du remède :* `.env.local` est désormais écrit d'avance, **vide**,
    pour que le patron n'ait qu'à coller ses clés. Le charger naïvement
    (`set -a ; . .env.local`) écrase alors avec du vide les clés venues des
    secrets de la plateforme — le correctif recréait le défaut. Une seule règle
    de chargement, dans `.devcontainer/charger-cles.sh` : rien de vide n'est
    exporté, et ce qui existe déjà l'emporte toujours sur le fichier.

18. **Un aperçu qui n'imprime pas ce que montre l'écran.** Le devis à la main
    modifie `lignes_prix` ; le PDF imprime `lignes_devis`, l'instantané du
    document. Cet instantané n'était rafraîchi qu'au **chargement de la page** —
    le patron écrivait ses lignes, touchait « Aperçu du PDF », et recevait un
    document vide : « rien n'a été enregistré ». Ses lignes étaient pourtant
    bien là. Règle qui en sort : **partout où l'on imprime, on rafraîchit
    d'abord** (`src/app/api/devis/[id]/pdf/route.ts`), et toute règle d'affichage
    partagée entre l'écran et le papier vit dans une fonction commune —
    `src/lib/adresses.ts` en est née.

    *Deux corollaires trouvés le même jour, tous deux invisibles aux tests :* un
    champ de saisie **vide, sans repère et haut de 24 px** se lit comme « pas
    cliquable » alors qu'un contrôle répond « éditable : oui » — la taille d'une
    cible tactile se mesure (44 px), elle ne se déduit pas. Et `innerText`
    **n'inclut pas le contenu des champs** : un contrôle qui l'interroge pour
    vérifier l'ordre d'un formulaire ne voit rien du tout.

19. **`router.refresh()` juste après `router.push()` ANNULE la navigation.**
    `refresh` redemande au serveur l'adresse **courante** ; le `push` en cours
    retombe dessus. Aucune erreur, aucune trace : l'écran ne bouge simplement
    pas. Le 13 août 2026, ce doublet a rendu inopérant le correctif du ticket
    daté d'un autre mois — le code était écrit, la ligne bien en base, et le
    défaut du patron intact. Il a fallu une sonde imprimant l'adresse et le
    titre après l'appui pour le voir. **Un `push` suffit** : une page
    `force-dynamic` est refaite côté serveur à chaque navigation. Le `refresh`
    ne se garde que sur la branche qui reste sur place. `ARCHITECTURE.md` §106.

    *Corollaire de méthode, et c'est le vrai enseignement :* un écran qui écrit
    dans une période et en affiche une autre ne se voit dans **aucune** suite
    qui regarde une moitié. Le dépôt était juste, les bornes étaient justes,
    tout était vert — le trou était dans le raccord. Là où deux couches se
    passent une valeur, il faut une suite qui traverse **du doigt jusqu'au
    chiffre** (`scripts/test-achat-hors-periode-e2e.ts`).

20. **Une liste d'écrans écrite à la main vieillit en silence.**
    `ECRANS_A_PRECHAUFFER` (`scripts/prechauffer.mjs`) dit quels écrans le banc
    compile d'avance. Réglages a été découpé en sept sous-écrans (§96) sans que
    la liste bouge : **aucun des sept n'était préchauffé**, et le patron a trouvé
    le défaut avant nous — *« Surtout la page équipe »*, le 14 août 2026. Sur ses
    deux cœurs, un écran non préchauffé ouvert pendant la construction dépasse la
    minute que le relais de GitHub accepte d'attendre : la page n'arrive jamais.
    Rien ne rougissait, et rien ne pouvait rougir. `test-prechauffage.ts`
    confronte désormais la liste aux dossiers réels de `src/app/reglages`.
    **Ajouter un écran de premier rang, c'est l'ajouter à cette liste** —
    `ARCHITECTURE.md` §106.

    *Deux corollaires du même jour.* **Une fonction prévue et jamais branchée ne
    se voit pas :** `prechauffer.mjs` portait un rappel `avancer` et
    `/api/health/banc` savait lire le fichier qu'il devait produire — personne ne
    le lui passait, et la page de diagnostic répondait « pas encore commencé »
    depuis cinq jours. Et **`nice` ne règle rien ici :** faire bâtir en priorité
    basse a été mesuré (16,2 s → 17,4 s à la connexion, construction 69 s → 67 s)
    et **écarté** — la contention est le disque, pas le processeur.

21. **Une date calculée depuis « aujourd'hui » finit par tomber un samedi.**
    `test-pastille-equipe-e2e` visait `Date.now() + 20 jours` pour trouver un
    jour libre. Écrit le 14 août 2026 : un jeudi, tout vert. Joué le 16 : un
    **samedi** — et le planning refuse le week-end par construction, écrit
    « Jamais proposé » et ne rend même pas la journée, donc ni cases d'équipe ni
    bouton. Le message accusait alors le bouton d'un défaut qui n'était pas le
    sien, et le contrôle serait redevenu vert tout seul le lundi.

    **La règle :** un contrôle qui touche au planning vise le **premier jour
    ouvrable**, jamais un décalage fixe — et il emprunte `estWeekEndIso`
    (`src/lib/mois.ts`) plutôt que de réécrire la règle, sans quoi les deux
    finissent par diverger. Plus large : **un rouge qui n'apparaît que certains
    jours de la semaine n'est presque jamais le défaut qu'il annonce.**

22. **Une propriété CSS valide qui ne fait rien.**
    `.atlas-fil-defile` déclarait `scroll-snap-type: y proximity` depuis le
    premier jour — et **aucun de ses enfants n'avait jamais déclaré
    `scroll-snap-align`**. Sans cible, la propriété est inerte : elle est
    parfaitement valide, aucun outil ne la signale, et le fil ne s'accrochait
    nulle part. Conséquence vue par le patron le 16 août 2026 : *« le premier
    message est trop haut et le début n'est pas visible »* — une carte
    s'arrêtait où le doigt la laissait, et le fondu de 18 px du cadre effaçait
    son étiquette.

    **La règle :** une propriété qui a besoin d'une CONTREPARTIE (snap/align,
    `grid-template` sans `grid-area`, `aria-controls` sans cible) se vérifie des
    deux côtés. Et le point d'accroche porte un `scroll-margin-top` plus grand
    que le fondu — sinon la carte s'accroche pile dans le fondu, c'est-à-dire à
    moitié effacée : le même défaut, réparé à l'identique.

### Le vocabulaire

Tout est en français, y compris en base : `chantiers`, `devis`, `envois_devis`,
`factures`, `lignes_facture`, `entreprise_id`. Un `withEntreprise`, pas un
`withCompany`. S'y tenir.

### Les deux documents du patron

`docs/QUESTIONS.md` et `docs/A-FAIRE.md` sont écrits **pour lui**, en langage
courant. Règles de tenue dans `AGENTS.md` : les consulter avant de répondre à une
question de fond, citer le passage plutôt que reformuler, et **proposer** un
ajout sans jamais l'imposer. Après modification, régénérer la page consultable :

```bash
node scripts/md-en-page.mjs docs/QUESTIONS.md docs/questions.html
node scripts/md-en-page.mjs docs/A-FAIRE.md
```

---

## Voir l'application tourner, sans rien monter

Le plus court chemin est [`docs/ESSAYER.md`](docs/ESSAYER.md) : un espace de
travail GitHub monte la base, applique le schéma, insère les données de
démonstration, **démarre l'application tout seul** et l'expose sur une adresse
publique ouvrable depuis un téléphone. Tout est dans `.devcontainer/`.

**Ne jamais y remettre une commande à taper.** Quatre échecs d'ouverture
d'affilée l'ont été sur le terminal, aucun sur l'application : le patron essaie
Atlas depuis un téléphone, où viser un curseur et faire un `Ctrl+C` n'existent
pas. `demarrer.sh` (joué par `postStartCommand`) est la réponse, et
`verifier.sh` contrôle en CI que l'application répond **sans commande**.

C'est aussi ce qu'il faut donner au patron quand il demande à essayer : le site
publié ne montre que des maquettes.

## Monter l'environnement à la main

PostgreSQL 16 et Redis doivent tourner. Les rôles attendus sont créés par
`scripts/bootstrap-postgres-ci.sql`.

```bash
# Migrations (rôle propriétaire)
DATABASE_URL=postgresql://atlas_owner:atlas_owner_ci_pw@localhost:5432/atlas_test \
  npm run db:migrate

# Données de démonstration (compte demo@atlas.local / demo1234)
DATABASE_URL=postgresql://postgres:postgres_ci_pw@localhost:5432/atlas_test \
  AUTH_SECRET=ci-secret-not-a-real-production-value-000000000000 \
  npx tsx src/server/db/seed.ts

# Suites base de données (rôle applicatif, soumis à RLS)
DATABASE_URL=postgresql://atlas_app:atlas_app_ci_pw@localhost:5432/atlas_test \
  DATABASE_ADMIN_URL=postgresql://atlas_owner:atlas_owner_ci_pw@localhost:5432/atlas_test \
  AUTH_SECRET=ci-secret-not-a-real-production-value-000000000000 \
  npm test

# Suites navigateur (démarre son propre serveur sur le port 3000)
DATABASE_URL=postgresql://postgres:postgres_ci_pw@localhost:5432/atlas_test \
  AUTH_SECRET=ci-secret-not-a-real-production-value-000000000000 \
  CRON_SECRET=ci-placeholder-cron-secret-0000000000 \
  REDIS_URL=redis://localhost:6379 \
  npm run test:e2e
```

**Deux pièges d'exécution :**

- **Ne jamais donner `REDIS_URL` à `npm test`.** La suite des propositions IA
  ouvre alors une connexion qui n'est jamais refermée : le processus ne se
  termine plus, et la série entière reste bloquée **sans le moindre message**.
  Isolé : code 124 avec la variable, code 0 sans. La CI ne la fournit qu'aux
  suites navigateur, qui en ont besoin pour remettre à zéro la limitation de
  débit. `verifier-avant-livraison.ts` la retire explicitement.
- `npm test` **efface la base** entre les suites : le compte de démonstration
  disparaît. Réamorcer avant de relancer les suites navigateur.
- Un serveur de développement déjà en écoute sur le port 3000 fait échouer
  `test:e2e` de façon détournée. Vérifier avant de lancer.

## Repères dans le code

| Question | Fichier |
|---|---|
| Comment le parcours doit se comporter | `docs/AGENT.md` |
| Isolation par entreprise | `src/server/db/with-entreprise.ts` |
| Où en est un devis parti | `src/lib/etat-envoi.ts` |
| Jours libres du patron | `src/lib/disponibilites.ts` |
| Cycle d'envoi et réponse du client | `src/server/repositories/envois-devis.ts` |
| Facture, fin de chantier, relevé de TVA | `src/server/repositories/factures.ts` |
| Conservation, purge, effacement | `src/server/retention.ts`, `src/server/repositories/donnees-client.ts` |
| Schéma complet | `src/server/db/schema.ts` + `drizzle/*.sql` |
| Le message qui part chez son client | `src/lib/message-client.ts` |
| L'allure de ses devis (typo, fond, accent, logo) | `src/lib/allure-documents.ts` |
| Les polices embarquées dans les PDF | `src/server/pdf/polices/LISEZ-MOI.md` — **réduites, et embarquées entières** |

## Le compte de démonstration

`demo@atlas.local` / `demo1234`. Il accepte les documents légaux dans le seed,
avec la mention explicite « consentement fictif » — sans quoi toutes les suites
navigateur échouent sur la garde d'acceptation.
