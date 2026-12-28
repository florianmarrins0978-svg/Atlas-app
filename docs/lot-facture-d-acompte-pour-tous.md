# La facture d'acompte pour tous, sur la facture : ta A, codée

28 décembre 2026. Ta réponse devant la planche `appli/soignee/facture-d-acompte-pour-tous.html`, et les deux défauts qu'elle avait trouvés.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| « Facture d'acompte » sur la facture | **Fait** : sur la facture en brouillon, la pastille ouvre la feuille ; tu tapes ce que le client verse, tu touches le moyen, et l'acompte se note avec sa facture d'acompte, d'un seul geste, pour tout client | le refus du particulier (« Un particulier n'en a pas besoin ») | `src/app/chantiers/[id]/facture/ReglementsRecus.tsx`, `src/server/repositories/factures-d-acompte.ts` (`noterLAcompteEtFaireSaFacture`), `src/lib/facture-d-acompte.ts` |
| Sans devis | **Fait** : la pièce nomme les travaux (« Acompte sur les travaux : Terrasse Garnier ») et sa TVA suit les lignes de la facture ce jour-là (2 000 € HT à 10 % et 500 € HT à 20 % : 700 € donnent 625 € HT et 75 € de TVA) | le devis obligatoire de la pièce (migration 0274, qui étend seulement : aucune ligne réécrite) | `drizzle/0274_facture_d_acompte_sans_devis.sql`, `src/server/repositories/paiements-facture.ts` (`acompteDeSaFactureDAcompte`) |
| Partout où la pièce se lit | **Fait** : relevé de TVA (« Facture d'acompte n° F… »), dossier du comptable (PDF, Excel, FEC), sa porte, la page client, le message au client | la lecture du seul devis dans 18 lignes (`git grep` ci-dessous) | `src/lib/pour-mon-comptable.ts` (`factureQuiLeNomme`), `src/lib/exigibilite-tva.ts` (`pieceDeLAcompte`) |
| « Créer une facture », chantier pas fini | **Fait** : il retombe sur la facture qui attend en brouillon, et range ce que tu as tapé (l'e-mail, la civilité) dans la fiche du client | le second chantier et la seconde facture vide | `src/server/repositories/factures.ts` (`chantierDuClientAFacturer`), `src/app/chantiers/nouveau/actions.ts` (`completerLaFicheDuClientAction`) |
| Le chantier de 4 jours | **Fait** : il reste au planning jusqu'à son dernier jour, et passe dans Terminés le lendemain | la règle du premier jour | `src/lib/onglet-chantier.ts`, `src/lib/creneaux-chantier.ts` (`dernierJourDuChantier`) |
| Le numéro du chèque d'un acompte facturé | **Trouvé par la revue, corrigé** : il se tape encore sur sa ligne, dans « Remplir la facture » ; le papier de la facture d'acompte ne l'imprime pas | le gel du numéro (`seulSonNomChange`, remplacée par `rienDeSaPieceNeChange`) | `src/lib/facture-d-acompte.ts` |
| Le brouillon d'un passage de contrat | **Trouvé par la revue, corrigé** : il ne détourne plus « Créer une facture » | rien : la condition s'ajoute à la requête | `src/server/repositories/factures.ts` |
| La facture née au jour 1 clôt le chantier | **Ouvert, à toi** : voir « Ce qui reste ouvert » | | `src/server/repositories/factures.ts` (`poserLaFactureBrouillon`) |

## Comment ça marche, pour toi

1. Terminés, « Créer une facture », le nom de ta cliente : tu retombes sur sa facture (ou elle naît).
2. Sous « Règlements reçus », « Facture d'acompte » : 700, puis Virement (ou Chèque, Espèces, Carte).
3. La ligne « Acompte, facture F2026-… » se pose, le net à payer baisse de 700 €. Touche le numéro : la pièce s'ouvre, « Envoyer la facture d'acompte au client ».

Faite, elle ne se reprend pas, et l'acompte ne se corrige plus (son nom et le numéro du chèque, si).

## La demande

> La À

Ta demande d'avant la planche, à laquelle elle répondait :

> Ok, donc tu vas prendre le relais. Dis-moi si c'est une bonne idée à partir de là. Donc une fois que tu as terminé, que je clique sur le client à facturer, il faudrait que du coup, quand j'arrive sur cette page-là, je puisse cliquer sur faire une facture d'acompte. […] Maintenant, j'ai une question. Si j'ai un chantier qui dure 4 jours, est-ce qu'à partir du premier jour, il passe dans terminé ou pas? Sinon, est-ce qu'en cliquant sur créer une facture, en rentrant le nom du coup de mon client dont le chantier n'est pas fini, il faudrait que je puisse retomber sur la facture et pouvoir sélectionner facture d'acompte.

## Fait autrement, ou refusé

- **Supprimer les lignes pas encore faites, comme tu le proposais** : écarté dès la planche. La facture d'acompte ne touche pas les lignes de la facture ; elle porte un montant, et se déduit à la fin. Les lignes restent ce qui reste à faire.
- **La réécriture du script qui a figé la planche** (`appli/scripts/facture-d-acompte-pour-tous/figer.mts`, son contournement `SANS_DEVIS`) : écartée. La planche est choisie et codée ; la refiger montrerait le code d'aujourd'hui. Son commentaire est daté (« avant la migration 0274 »).
- **« Acompte F2026-… » sur l'écran de la TVA collectée** : gardé. Il nomme l'acompte et sa pièce, comme « Acompte D-2026-012 » le fait avec un devis ; seul le commentaire disait « son devis », il est corrigé.
- **Le numéro de migration** : 0272 était pris par `main` (le verrou des entreprises) pendant le lot, et par une autre branche ; la mienne devient 0274.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 56 |
| écrans atteints | `npm run niveau \| grep "^Écrans atteints" \| tr ',' '\n' \| wc -l` | 88 |
| suites base du lot : celles qui importent un module touché, nomment une fonction touchée, ou ont été écrites ici | `grep -lE` des modules et fonctions touchés sur `scripts/test-*.ts`, sans `-e2e` (la liste : `suites-lot.txt` de la session, recopiée dans « Les chiffres ») | 86 |
| suites navigateur jouées : les 15 qui importent un module touché, et les 5 des gestes changés (Terminés, planning, « Créer une facture ») | `grep -- "-e2e"` de la même liste, plus `grep -l "Créer la facture\|listerChantiersTermines" scripts/*-e2e.ts` | 20 |
| les lignes qui écrivent le devis d'une facture d'acompte, toutes converties | `git grep -n 'f\.devis\b\|r\.devis\b\|{ devis: f\.devis\|numeroDevis: tva\.devis\|tva\.devis\|devisNumero' -- src` | 18 |
| appelants du rangement | `git grep -n 'ongletDuChantier(\|ongletDepuisJalons(' -- src \| grep -v 'export function'` | 4 (`src/app/page.tsx`, `onglet-chantier.ts`, `portes-du-planning.ts`, `factures.ts`) |
| lecteurs du dernier jour | `git grep -n 'dernierJourDuChantier(' -- src \| grep -v 'export function'` | 2 (le rangement, la date des travaux) |
| où se monte la feuille des règlements | `git grep -n '<ReglementsRecus' -- src` | 2 écrans (`FactureClient.tsx`, `TravauxSupplementairesClient.tsx`) et 2 fiches du mode d'emploi |
| appelants de la fiche complétée | `git grep -n 'completerLaFiche(' -- src \| grep -v 'export async function'` | 3 |
| où la pièce sans devis se dit | `git grep -n 'sansDevis' -- src` | 34 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la pièce sans devis (`TvaDeLAcompte` union, `pieceDeLAcompte`, `factureQuiLeNomme`) | `git grep -n 'f\.devis\b\|tva\.devis\|devisNumero' -- src` : 18 lignes, toutes converties | `git grep -ln 'TvaDeLAcompte\|pieceDeLAcompte' -- src` : 8 fichiers ; `git grep -n 'factureQuiLeNomme(' -- src` : 5 | `npx tsx scripts/test-facture-d-acompte-db.ts`, `test-fec-acomptes.ts`, `test-acces-comptable.ts`, `test-dossier-comptable-pdf.ts`, `test-dossier-trois-fichiers.ts`, et les 86 suites base ; `test-factures-d-acompte-chez-la-comptable-e2e`, `test-tva-collectee-par-facture-e2e` |
| la migration 0274 | `grep -rn "FORCE ROW LEVEL SECURITY" drizzle/ \| grep factures_d_acompte` : la table est sous FORCE ; la migration n'écrit aucune ligne | `git grep -n 'devisNumero\|travaux:' -- src/server` | `npx tsx scripts/test-migration-0274-base-habitee.ts` (deux pièces existantes, rejouée deux fois, la contrainte refuse une pièce sans devis ni travaux, la table reste immuable et sous FORCE) |
| la pastille et la feuille du montant tapé | `git grep -n 'tape: true' -- src` : 1 | `git grep -n '<ReglementsRecus' -- src` : 2 écrans | `npm run test:e2e -- --seulement "test-facture-d-acompte-e2e"` (le cas neuf : la pastille, 700 tapés, Virement, la base, la pièce) ; `test-acompte-coche-e2e`, `test-corriger-la-facture-e2e` |
| « Créer une facture » retombe sur le brouillon | `git grep -n 'chantierDuClientAFacturer' -- src` : 1 requête | `git grep -n 'chantierDuClientAFacturer\(Action\)\?(' -- src` : 2 | `npx tsx scripts/test-facture-sans-devis-db.ts` (23 cas, dont le passage de contrat, vu rouge) ; `test-facture-sans-devis-e2e` (13 cas, dont l'e-mail rangé dans la fiche, vu rouge) |
| la fiche complétée au retour sur le chantier | `git grep -n 'completerLaFiche(' -- src` : 3, la règle une seule fois | `git grep -n 'completerLaFicheDuClientAction' -- src` : l'écran de la fiche | `npx tsx scripts/test-nouveau-chantier-action.ts`, `test-ecritures-declarees.ts` (vu rouge : l'action ne déclarait pas son écriture) ; `test-facture-sans-devis-e2e` |
| le dernier jour | `grep -n "reduce<JourIso" src/lib/creneaux-chantier.ts` : le second calcul, retiré | `git grep -n 'ongletDuChantier(\|ongletDepuisJalons(' -- src` : 4 ; `dateDesTravauxProposee` | `npx tsx scripts/test-onglet-chantier.ts` (remis sur l'ancienne règle : 2 cas rouges), `test-portes-du-planning.ts`, `test-retour-au-planning.ts`, `test-contrats-entretien.ts`, `test-jour-du-patron.ts`, `test-documents-en-regle.ts` ; `test-planning-memoire-e2e`, `test-deplacer-sur-le-calendrier-e2e`, `test-onglets-termines-e2e`, `test-planning-vers-facture-e2e` |
| le numéro du chèque d'un acompte facturé | `git grep -n 'rienDeSaPieceNeChange\|reglementTenu' -- src` : le serveur et l'écran | `git grep -n 'majReglementRecu(' -- src` | `npx tsx scripts/test-facture-d-acompte-db.ts` (le cas neuf, vu rouge), `test-acomptes-notes-db.ts` |
| le mode d'emploi | `grep -n "se lisent seulement" src/lib/fiches-mode-emploi/facture.ts` : corrigé | `git grep -n "facture-d-acompte-sur-la-facture" -- src scripts` | `npx tsx scripts/test-mode-emploi.ts` (39 cas ; deux rouges avec mes premiers mots-clés, qui volaient la question « comment faire une facture sans devis » ; retirés) |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le diff du lot (49 fichiers à ce moment).

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa phrase 2, `sed -n 795,812p src/server/repositories/factures.ts` | 1. toute facture qui naît déclare le chantier terminé : au jour 1 d'un chantier de 4 jours, ouvrir sa facture l'envoie dans Terminés | **à toi** : c'est ta règle du 3 octobre (« c'est le patron qui sait quand un chantier est fait », `factures.ts`, commentaire de `chantierDuClientAFacturer`) ; calculé par `estAuCalendrier` (`src/lib/onglet-chantier.ts:213`) : au jour 1, le chantier sort aussi du calendrier, au jour 2 il y reste. La question est plus bas |
| l'élargissement, `factures.ts:843` et `src/lib/chantier-a-facturer.ts:50` | 2. le brouillon d'un passage de contrat devenait candidat | **corrigé** : la requête exclut les passages (`chantiers.contrat_entretien_id IS NULL`) ; le cas « RÉGRESSION — le brouillon d'un passage de contrat… » de `test-facture-sans-devis-db.ts`, vu rouge (« plusieurs »), puis vert |
| `git grep -n "veutSaFactureDAcompte" -- src` | 3. l'acompte déjà noté d'un particulier n'a pas de « La faire » | **à toi** : c'est l'apparence de ta B du 22 décembre (« sous chaque acompte d'un client professionnel », `scripts/test-facture-d-acompte-e2e.ts:5`) ; c'est l'option 1 de la question |
| `sed -n 125,145p src/lib/facture-d-acompte.ts` | 4. le chèque noté par « Facture d'acompte » n'aurait jamais son numéro | **corrigé à la racine** : le papier n'imprime que le moyen et la date (`noteDeLaFactureDAcompte`, `src/lib/facture-d-acompte.ts:116`) ; `rienDeSaPieceNeChange` laisse changer le numéro ; le cas « RÉGRESSION — sur la facture, le numéro de son chèque… », vu rouge, puis vert |
| `sed -n 455,475p src/lib/creneaux-chantier.ts` | 5. le dernier jour se calculait deux fois | **corrigé** : `dateDesTravauxProposee` lit `dernierJourDuChantier` ; `test-documents-en-regle.ts` (37 vérifications) vert |
| `grep -n SANS_DEVIS appli/scripts/facture-d-acompte-pour-tous/figer.mts` | 6. le script de la planche garde son contournement | **écarté** : planche choisie, codée ; refigée, elle montrerait le code d'aujourd'hui (`CLAUDE.md` §3 bis) ; le commentaire est daté |
| `git grep -n 'l.motif === "acompte"' -- src/app/termines` | 7. la TVA collectée écrit « Acompte F… » sans lire `sansDevis` | **écarté pour le libellé, corrigé pour les commentaires** : « Acompte » suivi de sa pièce vaut pour le devis comme pour la facture d'acompte (`src/app/termines/tva/collectee/page.tsx:93`) ; les commentaires de cette page et de `src/server/pdf/dossier-comptable-pdf.ts:70` disaient « son devis » |
| `git grep -n "LienDuReglement\|TvaAFiger"` | 8. deux types exportés que personne n'importe | **corrigé** : l'`export` retiré (`paiements-facture.ts:962` et `:1068`) |
| `git status --porcelain \| grep docs/` | 9. le document de retour manquait | **corrigé** : ce document, `docs/lot-facture-d-acompte-pour-tous.md`, lu par `manquesDuDocument` (`scripts/_document-de-retour.mjs`) : complet |
| `sed -n 9,12p CHANGELOG.md` | 10. pas d'entrée au journal | **corrigé** : l'entrée du 28 décembre, `grep -n "sa A, codée" CHANGELOG.md` : 1 |
| `sed -n 9,10p TODO.md` | 11. trois lignes de `TODO.md` à faire mourir | **corrigé** : la section réécrite, la ligne du rangement barrée, son reste (le calendrier d'un chantier de six mois) gardé ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` vert |
| `sed -n 3558,3563p ARCHITECTURE.md` | 12. trois passages faux, et pas de paragraphe neuf | **corrigé** : §33, la note du 20, le tableau du 3 octobre ; et §780 ajouté (`grep -n "^## §780" ARCHITECTURE.md`) |
| ce qu'elle n'a pas pu vérifier | un chantier sans devis ni facture au planning ; le calendrier d'un chantier de six mois ; deux appuis en même temps ; un nom de chantier vide ; les gardes de code mort et de doublons ; le numéro de migration sans `git fetch` | **lu ou joué** : `git fetch` a montré 0272 pris par `main` et par une autre branche, d'où 0274 ; `test-pas-de-code-mort.ts` et `garde-doublons.mjs` verts ; deux appuis : les tuiles s'éteignent pendant l'écriture (`enCours`, `ReglementsRecus.tsx`), et `attribuerNumero` prend son compteur par `UPDATE … RETURNING`, sous verrou de ligne (`src/server/repositories/factures.ts:188`) ; la facture n'est pas verrouillée, comme pour « Règlement reçu » ; le nom vide : `nomDuChantier` ne rend jamais un nom vide (`src/lib/nom-chantier.ts`, son dernier recours « Chantier du … ») ; pas vérifié pour un nom effacé à la main ; le calendrier de six mois et le chantier sans devis au planning : pas vérifié, laissés dans `TODO.md` |

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| **Ta question.** Un chantier de 4 jours avec devis, ta cliente particulière, au jour 1 : pour sa facture d'acompte, tu ouvres sa facture par « Créer une facture ». Or la naissance de la facture déclare le chantier terminé (ta règle du 3 octobre) : il passe dans Terminés, et ses 4 jours sortent du planning (calculé, pas regardé à l'écran). 1. « La faire » sous chaque acompte noté, particuliers compris : au planning, « Les acomptes », tu notes 700 € et tu touches « La faire » ; le chantier reste au planning. 2. Ouvrir la facture avant le dernier jour ne clôt plus le chantier : l'envoi de la facture ou « Fin de chantier » le clôt. 3. Laisser ainsi. Ma recommandation : la 2, c'est ton chemin mot pour mot, et elle ne change aucun écran | toi |
| Ton go pour la batterie (`npm run verifier:avant-livraison`, niveau 3 : la migration 0274) et pour `main` | toi (ta règle du 21 décembre 2026) |
| L'acompte déjà noté d'un particulier n'a pas de « La faire » : le retirer, puis le refaire par « Facture d'acompte » (réglé par l'option 1) | toi, avec la question |
| La feuille ne demande pas le numéro du chèque : il se tape ensuite sur sa ligne, dans « Remplir la facture » | rien à trancher |
| Une facture d'acompte ne se défait pas, comme celle d'un professionnel | rien à trancher |
| La facture d'acompte d'un particulier : la loi ne l'exige pas, elle est permise (CGI art. 289) ; à confirmer par ta comptable si tu le souhaites | toi, si tu veux |

## Les chiffres

| Contrôle | Résultat |
|---|---|
| `npx tsc --noEmit` | 0 erreur |
| `npm run niveau` | risque élevé, niveau 3, `npm run verifier:avant-livraison` (la migration) |
| 86 suites base du lot, contre la base montée et fusionnée avec `main` (verrou des entreprises allumé) | 85 vertes, 1 rouge (`test-ecritures-declarees` : ma nouvelle action ne déclarait pas son écriture), corrigée, puis verte |
| suites navigateur, avant la fusion | 17 sur 18 ; la rouge (`test-facture-sans-devis-e2e`, l'e-mail) corrigée, rejouée : 13 cas sur 13 |
| suites navigateur, après la fusion | 20 sur 20 (`npm run test:e2e -- --seulement "<les 20>"`), `test-facture-sans-devis-e2e` compris : verte deux fois depuis sa correction |
| gardes de fichiers | `test-pas-de-pansement`, `test-pas-de-doublon`, `garde-doublons`, `test-chartes-lisibles`, `test-chiffre-dans-la-case` (rouge sur ma case de largeur fixe, corrigée par `ChampChiffre`), `test-couches`, `test-pas-de-code-mort`, `test-aucune-fleche`, `test-nom-cause`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-todo-sans-titre-menteur`, `test-aucun-tiret`, `test-mode-emploi` : verts |
| contrôles vus rouges sur l'état dégradé | le rangement sur l'ancienne règle (2 cas) ; le numéro pris avant le refus (« un refus ne prend aucun numéro ») ; le passage de contrat ; le numéro du chèque ; l'e-mail au retour ; la case de largeur fixe |
| regardé à l'écran (captures de la suite navigateur, au téléphone) | la pastille sous « Règlements reçus », la feuille avec 700 tapés et « sur 2 800,00 € », la ligne « Acompte, facture F2026-000013 » et le net à payer à 2 100 €, la pièce « 700,00 €, Terrasse … » |
| la batterie entière | pas jouée : elle attend ton go |

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 0
