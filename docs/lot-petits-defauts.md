# Les petits défauts relevés, et le crayon sur « Remplir la facture »

Le 19 décembre 2026. `ARCHITECTURE.md` §731. Lot parti de `a0adb30ee`, sur la
branche `claude/upbeat-allen-64a5tk`, qui porte aussi le lot du prix négatif
(`docs/lot-prix-negatif-autres-ecrans.md`) : une seule batterie pour les deux,
à sa demande.

Le lot a été rouvert le même jour, avant la batterie, par sa consigne
« Corrige les défauts avant de lance des batterie », devenue une règle
(`CLAUDE.md` §5) : ce que le lot, sa revue et ses recherches ont trouvé
ensuite est corrigé ici, le même défaut ailleurs compris (le tableau, à partir
de la ligne « sa consigne »). La réouverture part de `eb2d1159a`, le premier
commit du lot ; son récit : `ARCHITECTURE.md` §731, point 5.

## Ce qui a été fait, point par point

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le crayon sur « Remplir la facture » | fait : la pastille porte le crayon, comme « Modifier la facture » | `src/app/chantiers/[id]/facture/FactureClient.tsx:1062` ; `test-petits-defauts-e2e`, cas 1 (le premier trait du crayon, lu dans le SVG) |
| 1. le contrat dit « 1 factures » | corrigé : « 1 facture » ; les phrases de facturation vivent dans `facturesDuContrat`, et l'accord d'un compte passe par la règle unique `nombreAccorde`, que le papier du contrat emploie aussi (il imprimait « 1 mensualités », trouvaille 3 de la revue) | `src/lib/contrats-entretien.ts:168`, `:177` ; `src/lib/accord.ts` ; `ContratClient.tsx:683`, `:690` ; `src/server/pdf/contrat-pdf.ts:74-75` ; `test-contrats-entretien`, `test-contrat-signe-pdf` cas C, `test-petits-defauts-e2e` cas 3, `test-accord` |
| 2. l'écran Prix refuse « -50 » par « n'est pas un montant » | corrigé : « Un montant ne se tape pas en négatif : retirez plutôt la ligne avec sa croix. », la phrase du devis et de la facture | `src/lib/montant-ecrivable.ts:69` (`montantEcrivable(saisi, ou)` lit par `lireLeNombreTape`, et compte les décimales tapées, `src/lib/chiffre-saisi.ts:48`) ; `test-case-du-prix`, `test-montant-ecrivable`, `test-case-du-prix-e2e`, `test-prix-negatif-partout-e2e` |
| 3. la base n'interdit pas un total d'achat négatif | corrigé : un déclencheur refuse l'écriture d'un total négatif (23514) ; un ancien achat négatif se complète et se retire encore | `drizzle/0237_total_d_un_achat_jamais_negatif.sql` ; `test-petits-defauts-db` (la 0237 jouée sur une table habitée, puis rejouée) |
| 4. un taux de ticket « 1000 » fait tomber l'enregistrement | corrigé : « « 1000 » est trop grand. », le bouton s'éteint, la case reprend son taux ; l'action refuse aussi | `src/lib/achat-tva.ts:94` (`tauxSaisi`), `src/lib/reduction-devis.ts:101` (`TAUX_TVA_MAXIMAL`) ; `src/app/termines/tva/actions.ts:70` ; `test-achat-tva`, `test-petits-defauts-db`, `test-petits-defauts-e2e` cas 4 |
| 5. « -5 » devient 5 dans la feuille de main d'œuvre | corrigé : pendant la frappe, « Écrivez une quantité au-dessus de zéro. » et le bouton éteint ; la case quittée reprend sa valeur et dit « Une quantité ne se tape pas en négatif. » (`useCaseQuiRefuse`, comme le jour par homme) ; « 1/2 » ne vaut plus 12. La carte de la dictée, qui partage la case (`SaQuantite`), fait de même, et son « Continuer » s'éteint au geste qui quitte la case sur un refus. Ce qu'une quantité peut valoir s'écrit une fois (`quantiteAdmise`), pour la case, le calcul et le serveur | `src/lib/feuille-main-oeuvre.ts:374` (`quantiteAdmise`), `lireLaQuantiteTapee`, `quantiteDuPartenaire:266` ; `src/server/chiffrage/main-oeuvre-choisie.ts:61` ; `FeuilleMainDoeuvre.tsx`, `MainOeuvreDeLaDictee.tsx`, `DevisDepuisDictee.tsx:633`, `PartenairesDeLaMainOeuvre.tsx` ; `test-feuille-main-oeuvre`, `test-main-oeuvre-partenaire-db`, `test-feuille-main-oeuvre-e2e`, `test-mo-dictee-partenaire-e2e` |
| 6. la description quittée juste après un prix refusé renvoie ce prix | corrigé : la sortie d'une case n'envoie qu'elle-même | `DevisCompletClient.tsx`, `persisterLigne` (l'envoi, et `reprendreRappel`) ; `test-petits-defauts-e2e` cas 6 (réseau ralenti d'une seconde et demie) |
| 7. la ligne vide déjà en base ne dit rien de « abc » | corrigé, sur le devis ET sur la facture : les deux questions de la ligne ouverte ne valent que tant qu'elle n'est pas née | `DevisCompletClient.tsx:968`, `TravauxSupplementairesClient.tsx:572` ; `test-petits-defauts-e2e` cas 2 et 7 |
| trouvé en lisant : « abc » ou « 12/03 » dans le prix d'une ligne enregistrée du devis s'écrivait 0 € sans un mot | corrigé : `normaliser` rend le texte tapé, le dépôt le lit et refuse en le disant | `src/app/chantiers/[id]/devis-complet/ChampsDuDevis.tsx:37` ; `test-petits-defauts-e2e` cas 5, `test-chiffre-saisi` |
| trouvé en lisant : sur la ligne ouverte déjà née, effacer la description ne s'écrivait plus (le PDF gardait l'ancienne) | corrigé, devis et facture, par la même garde que le point 7 | `test-petits-defauts-e2e` cas 2 et 7 (la description effacée relue en base) |
| trouvé après la revue, en complétant ce document : l'écran d'import d'un tableau disait aussi « Et 1 autres clients, 1 pièces. » (au-delà des trente clients montrés) et « Ces 1 pièces sont déjà dans Cause » (une ligne rangée deux fois) | corrigé, comme « 1 ligne lue » sur le même écran | `src/app/clients/importer/ImporterTableau.tsx:177`, `:200`, `:371` ; `test-importer-pieces-e2e`, deux cas neufs, vus rouges sur le serveur bâti avant (« Ces 1 pièces sont déjà dans Cause », « autres clients ») |
| sa consigne « Corrige les défauts avant de lance des batterie » : les trois écrans laissés à sa décision | corrigés : « 1 ligne lue, 1 reconnue » (l'arrosage depuis un devis), « 1 ligne » (l'aperçu du fichier des écritures), « pour 1 voie » (la nourrice) | `src/app/paysage/arrosage/DepuisUnDevis.tsx:176`, `src/app/termines/comptable/apercu/ApercuDuDossier.tsx:181`, `src/app/paysage/arrosage/NourriceEclatee.tsx:91` ; `test-accord` |
| le même défaut ailleurs, cherché dans tout `src` (les inventaires) : « 1 …s » dans une phrase | corrigés : « Paiement à 1 jours » (les conditions du devis, et leur résumé), « 1 photos au plus à la fois », « La nourrice 1 voies » et « 1 électrovannes sur le devis, donc 1 réseaux », « 1,50 € dus », « 1,50 € prévus », « 1,50 € notés sur la facture », « Les 1,50 € en trop restent à régler », « 1 hommes pendant 1.5 jours » (la proposition de prix : aussi le point anglais), « porte 1.5 sacs » (la quantité commerciale : aussi le point anglais), « 1.5 sacs » d'un ajout dicté | `src/lib/conditions-documents.ts:239`, `src/lib/resume-devis-et-factures.ts:51`, `src/lib/photos-plafonds.ts:78-79`, `src/lib/arrosage/devis-du-plan.ts:121-122`, `src/lib/ligne-du-client.ts:30`, `src/lib/termines-par-mois.ts:491`, `src/lib/rapprochement-bancaire.ts:198` (`phraseDuPaiementNote`, la phrase que la banque et le comptable écrivaient chacun), `src/app/reponses-virements.ts:73`, `src/server/chiffrage/proposition-prix.ts:720`, `src/lib/quantite-commerciale.ts:136`, `src/server/chiffrage/ajouts-dictes.ts:118` ; `test-accord` (7 rouges sur le code d'avant, de « Paiement à 1 jours » à « Le 1,50 € en trop »), `test-termines-par-mois` (« 1,50 € prévus »), `test-main-oeuvre-dictee-db` (« deux hommes et un apprenti ») ; `phraseDuPaiementNote` et `phraseDuTropPercu` (`rapprochement-bancaire.ts:198`, `:210`) sont neuves, la banque et le comptable écrivant chacun la leur |
| une seule règle d'accord : le pluriel commence à deux (« 1,5 jour ») | fait : `motAccorde` et `nombreAccorde` ; les cinq copies et `compteDuContrat` passent par elle, et deux copies accordaient « 1,5 jours » (`n > 1`) | `src/lib/accord.ts` ; 46 appels (`grep -rnE "\b(nombreAccorde\|motAccorde)\(" src \| grep -v "^src/lib/accord.ts" \| wc -l`) ; `test-accord`, dont une garde qui refuse une sixième copie |
| « du 1 au 5 mars » dans les absences (trouvaille 15 de la revue), et le même défaut partout | corrigé à la racine : une date en lettres s'écrit par `src/lib/jour.ts` seul, qui porte la seule table des mois (`MOIS_LONGS`) et le « 1er » (`quantieme`, privée). Dix-neuf écritures par le navigateur (`toLocaleDateString`, qui ne connaît pas l'ordinal) et cinq recompositions à la main y passent ; dix tables des mois et huit copies du quantième sont retirées ; « du … au … » (`duJourAuJour` : une absence, la semaine du planning), le titre d'un mois (`moisEtAnnee`, `moisEnTitre` : neuf écritures), le nom d'un mois (`moisDuJour`) et « 1er trimestre » (`rangDuTrimestre`) s'écrivent une fois | `src/lib/jour.ts:15`, `:31`, `:191`, `:202`, `:209`, `:253` ; `src/server/trimestre.ts:49` ; `test-premier-du-mois` (15 rouges sur le code d'avant : 9 portes, 6 gardes de lecture du code ; la septième garde, la lecture de la table par une date, est venue ensuite, rouge sur le code de la réouverture), `test-absences-equipe` (3), `test-jours-feries` (« Le 1ᵉʳ mai »), `test-abonnements` (« 1 janvier 2026 ») |
| trouvé en écrivant ce document : quatre dates écrivaient encore « 1 » pour le premier du mois | corrigés : « Aucune fiche signée le 1 septembre 2026 » (`titreDeLaPeriode`), « 1 août » lu à voix haute dans le calendrier de l'envoi (`MoisCharge.tsx`), « Facturé le 1 août » et la date d'un chantier « 1 août » dans les terminés (`moisSeul`, retirée : c'était une copie de `moisDuJour`, comme deux autres lectures de la table par une date) | `src/lib/periode.ts:79`, `src/components/atlas/MoisCharge.tsx:657`, `src/lib/termines-par-mois.ts:410`, `:495`, `src/lib/dates-du-mois.ts:60`, `src/app/planning/DatesDuMois.tsx:112` ; `test-premier-du-mois`, `test-termines-par-mois` (3 rouges avant, dont deux sur le code de la réouverture) |
| trouvé en écrivant ce document : Mon année comptait le mois en cours par son quantième | corrigé : le mois en cours porte son jour (`MoisCompare.jusquAu`, un `JourIso`), écrit par `jourEtMois` | `src/lib/mon-annee.ts:144`, `:173` ; `test-mon-annee` (rouge avant : `jusquAu: 8`) |
| les nombres dits en lettres | corrigé à la racine : une seule lecture, `src/lib/nombres-dictes.ts` (`enChiffres`, `SUITE_DE_MOTS_NOMBRES`). Cinq tables à part, arrêtées à trois ou à dix, et une sixième qui additionnait deux nombres voisins : « quatre sacs de ciment » comptait un sac, « deux hommes et un apprenti » un homme, « douze jours » réservait une journée, « quinze-vingt mètres » faisait 35 m. `nombreDicte` lit le premier nombre d'un texte ; `quantiteLue` ne retire plus que le blanc des milliers (« 2 3 hommes » faisait 23) | `src/lib/nombres-dictes.ts:345`, `:359` ; `src/lib/prestation-structuree.ts:128`, `:149` ; `src/server/chiffrage/parse.ts` retiré ; `test-main-oeuvre-dictee-db` (6 rouges sur le code d'avant), `test-analyse-dictee`, `test-grille-prix`, `test-prestation-structuree`, `test-prix-achat` (un rouge chacune) |
| les durées dictées | corrigé : une seule lecture, `dureeDictee`, qui rend les deux bouts d'une fourchette et lit la demi-journée derrière les jours (« 2 jours ½ », ce que la molette écrit, se relisait « 2 jours »). Le planning en réserve le haut (`dureeEnDemiJournees`), le prix compte le bas (`joursDictes`), comme avant. L'envoi au client écrit la durée par `libelleDureeCourt` (sa copie `libelleDuree` retirée) ; « 2,5 » m³ ne se lit plus 2 | `src/lib/disponibilites.ts:639`, `:694`, `:713`, `:816` ; `test-creneaux` (3 rouges avant), `test-main-oeuvre-dictee-db` (« une journée et demie », « une demi-journée », « 2,5 m³ ») |
| le jour du patron dans les suites | corrigé : onze fichiers comptaient leurs dates en temps universel (neuf suites, le jeu d'essai `src/server/db/seed.ts` et une capture) (à minuit vingt, `test-dossiers-comptables-e2e` attendait le 20 quand l'appli disait le 19) ; elles passent par `jourDuPatron`, et la garde reconnaît les deux formes d'un jour décalé | `scripts/_jour-e2e.ts:24` ; `test-jour-du-patron` (rouge avant : les onze fichiers) |
| revue de la réouverture, trouvaille 1 : « vingt et un jours » laissait « vingt » et « un jours » comme deux prestations | corrigé : le découpage d'une dictée ne coupe plus sur le « et » d'un nombre (`decouper`, qui marque le « et » d'une suite de nombres avant la coupe, puis le rend) ; la durée trouvée sur le texte entier se retire de nouveau | `src/server/orchestrateur/analyse-demande.ts:84` ; `test-analyse-dictee` (le cas regarde aussi les prestations ; rouge sur `eb2d1159a`) |
| trouvaille 2 : un contrat accepté à minuit et demi le 2 janvier disait « Accepté le 1er janvier » | corrigé : la page passe à l'écran le jour du patron (`jourIso`), plus l'instant que l'écran coupait en temps universel ; les trois `.slice(0, 10)` de l'écran sont retirés | `src/app/clients/[id]/contrat/page.tsx` ; `ContratClient.tsx` ; `test-contrat-quitte-e2e` (cas neuf : « Accepté le 2 janvier », « Envoyé le 1er avril », rouge avant) |
| trouvaille 3 : le prélèvement de l'abonnement daté de la veille près de minuit (`docs/doublons-et-rustines.md`, « relevé »), et le PDF d'un contrat d'entretien daté en temps universel | corrigé : `jourEnLettres`, `jourEtMoisEnLettres` et le carré de l'échéance (`carreDeLEcheance`, neuve, une fois pour la ligne et pour l'écran du changement de formule) lisent l'instant par `jourIso` ; le `jourIso` local en UTC des contrats d'entretien est retiré pour celui de `jour.ts`. La suite qui figeait le jour UTC attend désormais « 2 janvier 2026 » | `src/lib/abonnements.ts`, `src/app/reglages/abonnement/ConfirmerLeChangement.tsx`, `src/server/repositories/contrats-entretien.ts` ; `test-abonnements`, `test-premier-du-mois`, `test-changement-de-formule`, `test-contrats-entretien-db` (le PDF d'un envoi à 0 h 30 le 1er avril est daté 01/04/2026), tous rouges avant |
| le même défaut ailleurs (la trouvaille 3 cherchée dans tout `src`) : un instant lu en temps universel | corrigé, vingt et une lectures passées par `jourIso` : le jour d'envoi du calendrier des dates du mois, les fenêtres de créneaux (proposition au client, planning du patron, calendrier de l'envoi, jours sans place, premiers jours libres, mémoire du planning), le nom d'une sauvegarde, le PDF d'un dossier d'arrosage, trois outils de l'assistant (diagnostics, rappels, recherche d'un chantier), les dates d'un paiement en ligne, l'échéance de conservation d'un client, l'export, la fiche d'un chantier terminé, la fiche d'un client (trois). Toute fenêtre de jours part de `midiDuPatron` (neuve) | `src/lib/disponibilites.ts` (`midiDuPatron`), `src/server/repositories/preparation-envoi.ts`, `src/server/contexte-planning.ts`, `src/server/repositories/dates-du-mois.ts`, `src/lib/nom-sauvegarde.ts`, `src/server/paiement/stripe.ts`, `src/server/repositories/donnees-client.ts:188`, `export-entreprise.ts:754`, `fiche-chantier-pdf.ts:133`, `fiche-client.ts` ; `test-fenetre-lointaine`, `test-preparation-envoi`, `test-dates-du-mois-db`, `test-nom-cause`, `test-paiement-stripe` (rouges avant), et `test-jour-du-patron`, qui refuse désormais une coupe en UTC d'un instant dans `src` |
| trouvaille 6 : au-delà de la molette, « 201 jours ½ » pour 402 demi-journées | corrigé : seule une durée impaire porte sa demi-journée | `src/lib/disponibilites.ts:830` ; `test-libelle-occupation` (rouge sur `eb2d1159a`) |
| trouvaille 7 : « 3 us », « 3 sacss » dans la quantité commerciale | corrigé : le pluriel d'une unité s'écrit une fois (`uniteAccordee`), pour la quantité commerciale et l'ajout dicté, qui avaient chacun le leur | `src/lib/accord.ts:37`, `quantite-commerciale.ts`, `ajouts-dictes.ts` ; `test-accord`, `test-quantite-commerciale` |
| trouvaille 8 : `ditLaDuree` du planning refaisait le calcul de `libelleDuree` | corrigé : retirée, le planning et ses outils emploient `libelleDuree` | `src/lib/planning-jour.ts`, `outils-du-planning.ts` ; `test-planning-jour` |
| trouvaille 12 : cinq scripts de capture datés en temps universel, que la garde ne lisait pas (`.mts`, `.mjs`) | corrigé : `jourDuPatron` ou `jourIso` ; la garde lit aussi `.mts` et `.mjs` | `scripts/capture-facture-impayee.mts`, `capture-rang-du-rappel.mts`, `voir-envoi-au-client.mts`, `recolter-sources-phyto.mjs`, `relever-tarifs-ia.mjs` ; `test-jour-du-patron` (rouge avant : `voir-envoi-au-client.mts`) |
| trouvaille 13 : « - 5 » se lisait 5 dans une prestation dictée | corrigé : le moins garde son nombre même séparé d'un blanc, et se refuse | `src/lib/prestation-structuree.ts:131` ; `test-prestation-structuree` |
| trouvé en cherchant le même défaut : trois tables des mois abrégés (abonnement, documents du client, période de TVA), et un homonyme `moisAbrege` | corrigé : une seule table, `MOIS_ABREGES` de `jour.ts` ; `moisAbrege` d'`abonnements.ts` retirée | `src/lib/jour.ts:133` ; `test-premier-du-mois` (« une seule table des mois abrégés », rouge avant) |
| trouvé en durcissant la garde (le même défaut que la trouvaille 12, cherché dans tous les scripts) : dix-sept suites et scripts comptaient encore un jour depuis l'instant, en temps universel, sous des écritures que la garde ne reconnaissait pas | corrigé : six jours nés de `new Date()` ou de `Date.now()` (`test-absence-equipe-e2e`, `test-avoir-et-non-payee-e2e`, `test-equipes-par-jour-e2e`, `test-le-client-s-est-trompe-e2e`, `test-planning-e2e`, `capture-reste-equipes.mts`) partent de `jourDuPatron` ; deux lecteurs à soi en UTC (`jourIso` de `test-apprentie-ecole-e2e`, `jour` de `test-acces-comptable`, qui passait à la règle un autre lecteur que l'écran) laissent la place à `jourIso` ; un instant passé en paramètre (`creer-chantiers-test-trajets.mts`) et un horodatage de commit (`compter-heures.mjs`) se lisent par `jourIso` ; vingt fenêtres `versJourIso(ajouterJours(maintenant, n))` de sept fichiers deviennent `jourDuPatron(-n)`. La garde suit désormais la variable née de l'instant jusqu'à sa coupe, compte les coupes des scripts une à une comme celles de `src`, et refuse dans les scripts une fenêtre partie de l'instant | `scripts/test-jour-du-patron.ts` (rouge avant : 3 échecs, ces dix-sept fichiers nommés) ; `test-acces-comptable` 22 sur 22 ; `compter-heures.mjs` rend la même sortie qu'avant ; les suites navigateur touchées rejouées (les chiffres des contrôles) |
| trouvé par la passe navigateur : `test-travaux-a-faire-e2e` prenait un chantier dont le devis ne porte que la main d'œuvre, et attendait « 2 travai… » quand l'écran dit « 2 travaux » | la suite était mal posée : le chantier se choisit par la règle de l'écran (`tachesDuDevis` sur le dernier devis envoyé), et le compte attendu passe par `nombreAccorde` | `scripts/test-travaux-a-faire-e2e.ts` ; rejouée seule : 13 cas verts |
| trouvé par les suites de la réouverture : « Quatre sacs de ciment » sorti à un sac | le test était mal posé : il dictait les sacs comme une ligne de travail, qui porte sa propre quantité (« 1 » au forfait), quand la dictée les range dans le matériel, compté par son libellé (`brouillon-service.ts:234`). Le cas passe par le matériel, vu rouge sur le code d'avant (l'ancienne `quantiteDictee` ne connaissait que deux et trois) ; le repli sur le libellé d'une ligne de travail n'était jamais atteint (toute ligne proposée porte sa quantité en chiffres) : retiré | `src/server/chiffrage/proposition-prix.ts:1710` ; `test-main-oeuvre-dictee-db`, et les huit autres suites de la proposition de prix |
| trouvé par la batterie : sur l'écran Prix, une case quittée enregistrait l'état du dernier rendu, qui peut avoir une frappe de retard (`onBlur={valider}`, venu du lot du prix négatif) | corrigé : `valider` reçoit la valeur que porte le champ, à la sortie et à Entrée ; la fiche du mode d'emploi suit le code | `src/app/reglages/prix/GrillesPrixClient.tsx:585` ; `test-valeur-du-champ` et `test-mode-emploi`, rouges dans la batterie, verts après |

### Ce que la correction a supprimé

- L'envoi de la ligne ENTIÈRE à chaque sortie de case du devis
  (`libelle`, `quantite`, `prixUnitaire`, `unite` partaient toujours) ; et dans
  « Reprendre » un prix rappelé, la description et la quantité renvoyées avec
  lui.
- La lecture du chiffre dans `normaliser` (`String(nombreSaisi(valeur))`), et
  l'import de `nombreSaisi` de `ChampsDuDevis.tsx`.
- La garde `if (estLigneOuverte(ligne.id) && !ligneOuverteAEcrire(ligne)) return;`,
  valable même une fois la ligne née, sur le devis et sur la facture : elle est
  rentrée sous la condition « pas encore née ».
- La lecture du taux d'un ticket par `montantSaisi`, et sa borne, celle d'un
  montant (cinq appels de `FeuilleAchat.tsx`, un de l'action).
- La lecture stricte du texte de `montantEcrivable` (`chiffreCanonique` puis
  sa propre phrase « n'est pas un montant » pour un négatif).
- `const nombres` et les deux phrases écrites en ligne de `ContratClient.tsx`.
- La lecture à soi de `quantiteTapee` (garder les chiffres, coller le reste),
  et le `99999` écrit en dur au serveur (`main-oeuvre-choisie.ts`).
- Après la revue : les trois rédactions de ce qu'une quantité peut valoir
  (`Math.round(tapee * 100) / 100` et ses deux bornes dans
  `quantiteDuPartenaire`, `quantite > 0 && quantite <= QUANTITE_MAXIMALE` dans
  `ligneDuChoix`, le `toDecimalPlaces(2)` et son `> 0` dans
  `lireLaQuantiteTapee`), remplacées par `quantiteAdmise` ; la lecture d'un
  `number` de `montantEcrivable` et sa fonction `verifierNombre`, que plus
  aucun appelant n'empruntait, avec leurs cas de suite (`montantEcrivable(-50)`,
  l'objet, le tableau et le booléen) ; la fonction privée `factures(n)` du
  contrat, devenue `compteDuContrat` ; « mensualités » écrit en dur deux fois
  dans `contrat-pdf.ts` ; le `100` écrit en dur de `lire-ticket.ts`.
- À la réouverture (`git diff eb2d1159a -- src`, les lignes `-export`,
  `-const`, `-function`) :
  - l'accord : les cinq copies de `pluriel` (`MonAnnee.tsx`,
    `FranchiseDeTva.tsx`, `acces-comptable.ts`, `prix-achat.ts`,
    `dossier-comptable-pdf.ts`) et `compteDuContrat` ;
  - les dates : dix tables des mois (`mois.ts`, `NOMS_DES_MOIS` de
    `mon-annee.ts`, `jours-travailles.ts`, `termines-par-mois.ts`,
    `pour-mon-comptable.ts`, `periode-tva.ts`, `abonnements.ts`,
    `ListeDesFiches.tsx`, `FormulaireFicheDeSecurite.tsx`,
    `fiche-securite-pdf.ts`) ; les écritures à part d'un jour : `jourEnMots`
    (trois fois), `jourEnLettres` (deux), `dateLongue` (quatre),
    `jourDepuisIso` (deux), `jourEnClair`, `dateEnClair`, `dateCitee`,
    `enToutesLettres`, `jourDit`, le quantième de `MonAnnee.tsx` et du
    planning ; `libelleAbsence`, `nomDuMois` (deux), `moisSeul` ; le `?? ""`
    devenu inutile derrière `moisDuJour` (`vehicules/[id]/page.tsx`) ;
  - les nombres : `src/server/chiffrage/parse.ts` (`parseNombreFrancais`, sa
    table arrêtée à dix) et `parseNombreFrancaisDecimal` ; la table `NOMBRE`
    d'`analyse-demande.ts` ; `valeurDesMots` et `enChiffres` de
    `mesures-arbre.ts` ; la table de `quantiteDictee` (« deux », « trois ») ;
    le repli jamais atteint sur le libellé d'une ligne de travail
    (`proposition-prix.ts`) ;
  - la durée : l'ancienne `dureeEnDemiJournees`, réécrite sur `dureeDictee`, et
    `libelleDuree` de l'envoi au client.
- Après la revue de la réouverture :
  - `ditLaDuree` du planning (trouvaille 8) ; la règle d'unité à soi d'`ajouts-dictes.ts`
    et le « s » ajouté à l'aveugle de `quantite-commerciale.ts` (trouvaille 7) ;
  - trois tables des mois abrégés (`abonnements.ts`, `MOIS_COURTS` de
    `documents-du-client.ts`, `courts` de `periode-tva.ts`) et `moisAbrege(d)`
    d'`abonnements.ts` ; le `jourIso` local en UTC de
    `repositories/contrats-entretien.ts` ;
  - les trois `.slice(0, 10)` de `ContratClient.tsx` et celui de
    `DatesDuMois.tsx` ; l'import de `versJourIso` d'`abonnements.ts` ;
  - dans `test-travaux-a-faire-e2e`, le `EXISTS` qui choisissait le chantier
    et la seconde requête des lignes.
  - dans les scripts : la détection étroite de la garde (`d = new Date()` suivi
    de `d.setUTCDate(d.getUTCDate() ± n)` à deux lignes près), remplacée par
    celle qui suit la variable ; les lecteurs à soi `jourIso` de
    `test-apprentie-ecole-e2e` et `jour` de `test-acces-comptable` ; le
    `const aujourdHui = new Date()` de `test-date-lointaine-e2e` ; l'import de
    `versJourIso` et `ajouterJours` dans six fichiers qui ne s'en servaient
    plus.
- À l'écran Prix, la lecture de l'état `saisie` à la sortie de la case
  (`valider()` sans argument).

### Fait autrement que demandé, ou refusé

- **Le point 3 par un déclencheur, pas un CHECK.** Un CHECK, même
  `NOT VALID`, se revérifie à chaque `UPDATE` de la ligne : compléter les
  preuves d'un ancien repas négatif aurait échoué. Le déclencheur ne regarde
  que `total_ttc` à l'écriture. Les anciens achats négatifs restent : rien ne
  s'efface sans lui (`TODO.md`, sa décision ouverte).
- **Le point 2 change aussi ce que l'écran Prix accepte** : il lit désormais ce
  que la lecture commune lit partout ailleurs (« 1.234,56 », « +50 »,
  « 50 HT »). La troisième décimale garde son refus et sa phrase, comptée
  sur ce qui a été tapé : « 1.200 » reste refusé (trouvaille 2). Le chemin de
  l'assistant, qui passe un texte et non un nombre, dit « Un montant ne se tape
  pas en négatif. », sans croix (trouvaille 1).
- **La case des heures reprend sa valeur, en plus de ne plus lire 5.** Vue sur
  la photo de la feuille : « -5 » restait dans la case une fois quittée, sous
  la phrase. Sa règle « refusé et pas affiché » vaut pour toute case que rien
  en base ne tient (`HANDOVER.md`) : la case passe par `useCaseQuiRefuse`,
  dans la feuille comme dans la carte de la dictée, qui la partage. Pendant la
  frappe, le total de la carte reste celui de la dernière quantité lisible ;
  quittée sur un refus, la case reprend ce qu'elle portait quand le doigt s'y
  est posé, et le total la suit. Son bouton est sur l'écran qui la monte
  (`DevisDepuisDictee.tsx`) : l'écran passe son `useJusquAuGesteSuivant` à la
  case (`apresLeRefus`), et « Continuer » s'éteint au geste qui la quitte
  (trouvaille 4).
- **Refusé, hors périmètre, puis corrigé à la réouverture** (les lignes du
  tableau à partir de « sa consigne ») : relire un à un les pluriels écrits en ligne
  dans `src` (`git grep -nE '\$\{[^}]+\} [a-zà-ü]+s\b' -- src | wc -l` :
  174 lignes, la plupart accordées par une condition voisine). La revue en a
  trouvé deux qui écrivaient « 1 … s » dans un cas réel, corrigés : le papier
  du contrat et l'import d'un tableau d'une ligne. Cette recherche ne voyait
  pas les pluriels écrits en JSX ; celle-ci les voit, sur un compte de liste
  (`git grep -nE '[^$]\{[^{}]*\.length[^{}]*\} [a-zà-ü]+s\b' -- 'src/*.tsx'` :
  12 avant la correction, 11 après). Le même écran d'import en portait encore
  deux, corrigés (le tableau des points). Trois autres écrans écrivent encore
  « 1 …s » dans un cas réel, **laissés à sa décision**, hors de sa liste :
  `src/app/paysage/arrosage/DepuisUnDevis.tsx:175` (un devis d'une ligne :
  « 1 lignes lues, 1 reconnues »), `src/app/termines/comptable/apercu/ApercuDuDossier.tsx:180`
  (un fichier des écritures d'une ligne : « 1 lignes »),
  `src/app/paysage/arrosage/NourriceEclatee.tsx:90` (« pour 1 voies » ; qu'une
  seule voie y arrive : pas vérifié). Les trois `src/app/design/` sont des
  maquettes. Le reste des 174 : pas vérifié.
- **Écarté, à sa décision, puis corrigé à la réouverture** : « du 1 au 5 mars » dans les absences
  (`libelleAbsence`, `TODO.md`, « Petit défaut vu en codant la C »). Il ne
  figurait pas dans la liste qui lui a été donnée, et sa racine est ailleurs :
  la date s'y écrit par `toLocaleDateString`, quand `src/lib/jour.ts` porte la
  table des mois et le « 1er ». Proposé dans la réponse.
- **Gardés, à la réouverture, avec leur raison** : les 118 accords écrits en
  ligne sur un compte entier (`n > 1 ? "s"`) sont justes ; les passer par
  `nombreAccorde` serait un refactoring qu'il n'a pas demandé. Le prix d'une
  durée en fourchette suit le bas, le planning réserve le haut, comme avant :
  le changer est sa décision. `pour-mon-comptable.ts` et
  `jours-travailles.ts` écrivent « 1ᵉʳ » : laquelle des deux écritures garder
  est sa décision, et `test-premier-du-mois` le rappelle le jour venu.
- **Gardé, après la revue de la réouverture** : le registre de conservation
  écrit « jusqu'au 2031-12-31 » (`src/server/retention.ts:144`). Le jour est
  juste (`echeanceConservation` le bâtit à minuit en temps universel,
  `src/lib/conservation.ts:20`, jamais lu d'un instant) ; seul
  son format est en chiffres, et c'est un texte stocké en base
  (`conservationMotif`) : le changer n'était pas demandé.
- **Gardé, avec sa raison** : « 40 m » se lit 40 dans la case d'une quantité
  (trouvaille 8). Le cas est dans la suite depuis le 1er novembre 2026
  (`1aaab43b8`, « une quantité se tape avec une virgule ») : l'unité tapée
  derrière une quantité se retire, et « 1/2 » ou « -5 » ne s'en servent pas
  pour passer (le retrait ne touche que la fin, après le dernier chiffre).

### Ce qui reste ouvert, et qui le tranche

- Les achats négatifs déjà enregistrés : lui, depuis l'écran (`TODO.md`).
- Ses trois décisions de la réouverture (`TODO.md`) : « 1er » ou « 1ᵉʳ »
  partout (sa réponse fera aussi passer les jours travaillés par
  `duJourAuJour`, qui corrige « Du 20 au 20 décembre ») ; une durée dite en fourchette, le prix suit le bas ou le haut ;
  combien de jours fait « une semaine », et ce que veut dire « quinze jours ».
- Les homonymes (`moisDuJour` quatre fois, `enChiffres` de `MonAnnee.tsx` qui
  écrit des euros, `jourIso(annee, mois, jour)` de `periode-tva.ts` et de
  `trimestre.ts`, `jourCourt` trois fois ; `moisAbrege` n'en est plus un, sa
  copie d'`abonnements.ts` est retirée) : dans la dette de
  `scripts/_doublons.mjs`, pour le lot des homonymes à renommer (`TODO.md`) ;
  ils ne font pas le même calcul, sauf `moisDuJour` de `jours-travailles.ts`
  et de `tri-clients.ts`, deux découpes de « AAAA-MM » (la seconde refuse ce
  qui n'est pas une date). Les fondre demande d'abord de les renommer : ce lot
  vient dans l'ordre que `TODO.md` lui a fait choisir.
- Pendant la bascule, le code de `main` d'avant ce lot verrait un total négatif
  refusé par la base en erreur, au lieu de l'enregistrer : son espace applique
  la migration au même allumage que le code, la fenêtre est celle d'un
  redémarrage.
- La seconde batterie entière, après la correction de l'écran Prix : lui,
  son « oui » (`verifier-ce-qui-a-bouge` refuse le rattrapage au niveau 3).

## La demande

> Mets le crayon aussi pour remplir la facture. Et fais-moi les petits défauts relevés. Tu me les fais maintenant. Tu me corriges tout ça. Pas de rustine, pas de doublon. Tu vérifies bien tout. C'est rien cassé ailleurs. Et une fois que tout ça, ça sera fait, on jouera une seule batterie pour l'ensemble.

Puis, avant la batterie :

> Corrige les défauts avant de lance des batterie

> Ça doit être une règles ça ! Rajoute la !

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `{ git diff --name-only a0adb30ee; git ls-files --others --exclude-standard; } \| sort -u \| wc -l` | 51, ce document et sa page compris |
| écrans atteints (toute la branche) | `npm run niveau` | 87 adresses |
| appels des lectures et règles touchées dans `src` | `git grep -nE "\b(lireLeNombreDeLigne\|lireLeNombreTape\|lireUnMontantAuCentime\|montantEcrivable\|decimalesTapees\|tauxTvaValide\|montantSaisi\|tauxSaisi\|quantiteTapee\|lireLaQuantiteTapee\|quantiteAdmise\|quantiteDuPartenaire\|refusDeLaLigneOuverte\|ligneOuverteAEcrire\|compteDuContrat\|useCaseQuiRefuse)\(" -- src \| grep -v "export function" \| wc -l` | 76, plus 2 de `facturesDuContrat.` |
| écritures de `achats_tva` | `git grep -nE "insert\(achatsTva\)\|update\(achatsTva\)" -- src` | 3 : la création, le retrait (`deleted_at`), la complétion d'un repas |
| écritures d'une ligne du devis depuis l'écran | `git grep -n "majLigneAction(" -- "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` | 2 : `persisterLigne` et `reprendreRappel` |
| appelants de `persisterLigne` sur le devis | `grep -c "persisterLigne(" "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` | 6 lignes, dont la définition : 5 appelants, chacun avec sa case (`frais`), aucun n'envoyait la ligne sans dire quelle case |
| suites base et unitaires qui importent un module touché | `grep -lE "lib/(montant-ecrivable\|reduction-devis\|achat-tva\|feuille-main-oeuvre\|contrats-entretien)\|termines/tva/actions\|devis-complet/(ChampsDuDevis\|actions)\|travaux-supplementaires\|repositories/(achats-tva\|lignes-prix\|factures\|contrats-entretien)\|chiffrage/main-oeuvre-choisie" scripts/*.ts \| grep -v -- "-e2e\." \| wc -l` (les modules du lot, et les dépôts qui lisent par eux ; `grep` et non `git grep`, qui ne voit pas la suite neuve du lot), puis, après la revue, `grep -lE "montant-ecrivable\|chiffre-saisi\|contrats-entretien\|feuille-main-oeuvre\|lire-ticket\|main-oeuvre-choisie\|contrat-pdf\|lignes-prix\|achat-tva\|informations/actions\|reduction-devis\|ajouter_ligne_prix" scripts/*.ts \| grep -v -- "-e2e" \| wc -l` | 138, puis 123 ; ensemble 152, dont 5 aides : 147 suites, toutes jouées, plus `test-ligne-ouverte-devis` et `test-ligne-ouverte-facture` (elles y passent par `ligne-ouverte-devis.ts`) : 149 |
| suites navigateur qui ouvrent un écran touché | `grep -lE 'devis-complet\|travaux-supplementaires\|/contrat\|termines/tva\|/prix\b\|/prix\?\|/prix`\|mo-quantite\|mo-partenaires\|Remplir la facture\|ajouter-travaux-supplementaires' scripts/*-e2e.ts \| wc -l` | 132 ; 45 rejouées à part (la liste ci-dessous), toutes dans la batterie |
| pluriels écrits en JSX sur un compte de liste | `git grep -nE '[^$]\{[^{}]*\.length[^{}]*\} [a-zà-ü]+s\b' -- 'src/*.tsx' \| wc -l` | 11 après la correction (12 avant) : 3 écrans réels laissés à sa décision, 3 maquettes, 5 qui n'écrivent jamais « 1 …s » : un accord déjà écrit (`ImportTarifs.tsx:198`), un mot qui n'est pas un pluriel (« devis », « sous », un style), deux adresses au moins par construction (`ImporterTableau.tsx:599`) |
| à la réouverture, fichiers touchés | `{ git diff --name-only eb2d1159a; git ls-files --others --exclude-standard; } \| sort -u \| wc -l` | 176, ce document et sa page compris, mesuré avant la refusion de `main` (qui ajoute ses six fichiers de planche au compte) ; puis la correction de l'écran Prix : deux fichiers de `src`, et le document du lot du prix négatif avec sa page |
| dates écrites par le navigateur (un jour et son mois) | `git grep -nE 'day: "numeric"\|dateStyle: "(long\|full\|medium)"' -- src ':!src/app/design' \| wc -l` | 19 sur `eb2d1159a`, 0 après |
| tables des mois | `git grep -l '"février"' -- src ':!src/app/design' \| wc -l` | 11 sur `eb2d1159a`, 1 après (`jour.ts`) |
| copies du quantième | `git grep -nE '=== ?1 \? "1er"' -- src ':!src/app/design' \| wc -l` | 10 sur `eb2d1159a`, 2 après (`jour.ts`, et « 1er trimestre » de `trimestre.ts`) |
| lectures de la table par une date | `git grep -nE 'MOIS_LONGS\[\s*Number\(' -- src \| wc -l` | 3 : `moisDuJour`, et les deux fichiers à sa décision (« 1ᵉʳ ») |
| copies de l'accord | `git grep -nE 'const pluriel = \(n: number' -- src \| wc -l` | 5 sur `eb2d1159a`, 0 après ; 46 appels de la règle (`grep -rnE "\b(nombreAccorde\|motAccorde)\(" src \| grep -v "^src/lib/accord.ts" \| wc -l`) |
| accords écrits en ligne | `git grep -nE '> ?1 \? "[a-z]*"' -- src ':!src/app/design' \| wc -l` | 126 sur `eb2d1159a`, 118 après, justes (`n > 1` sur un compte entier) |
| tables de nombres dits en lettres | `git grep -lP 'deux: ?2\b\|\\bdeux\\b\|[\|]deux[\|]' -- src ':!src/app/design' \| wc -l` | 6 sur `eb2d1159a`, 1 après (`nombres-dictes.ts`) |
| lectures par `parseNombreFrancais` | `git grep -n 'parseNombreFrancais(' -- src \| wc -l` | 12 sur `eb2d1159a`, 0 après |
| fichiers qui comptaient les jours en temps universel | `npx tsx scripts/test-jour-du-patron.ts` | 11 sur `eb2d1159a`, 0 après |
| suites base et unitaires qui importent un fichier touché | `grep -lF -f <({ git diff --name-only eb2d1159a -- src; git ls-files --others --exclude-standard -- src; } \| sed -E 's#^src/(.*)\.tsx?$#src/\1"#') scripts/test-*.ts \| grep -v -- -e2e \| wc -l` | 132, jouées avec 105 autres qui importent un importeur d'un fichier touché : 237 |
| suites navigateur rejouées à part, avant la revue de la réouverture | « les suites du lot », sans commande, plus `grep -l "jourDuPatron" scripts/test-*-e2e.ts` et `grep -lE "mon-annee\|/absences\|apprenti\|/contrat\|termines\|comptable\|jours-travailles\|arrosage\|credits\|calendrier\|MoisCharge\|/planning" scripts/test-*-e2e.ts` | 111, un compte qui ne se refait pas (trouvaille 9 : l'union des deux commandes donne 96) ; remplacé par les deux lignes suivantes |
| suites navigateur qui ouvrent un écran touché depuis `eb2d1159a` | les adresses de `git diff --name-only eb2d1159a -- src/app`, cherchées dans `scripts/test-*-e2e.ts` (la commande sous ce tableau) | 257 sur 257 : toute la batterie navigateur, qui les joue toutes ; un premier motif oubliait les adresses écrites `${BASE}/…` et n'en comptait que 211 |
| suites navigateur jouées à part après la revue de la réouverture | choisies à la main, une par comportement changé ; leur liste, sous ce tableau, se recompte par ``sed -n '/^Les 48 jouées/,/^$/p' docs/lot-petits-defauts.md \| grep -oE '`[a-z-]+`' \| sort -u \| wc -l`` | 48 |
| suites base et unitaires qui importent un fichier touché depuis `eb2d1159a` (après la revue) | `for f in $({ git diff --name-only eb2d1159a -- src; git ls-files --others --exclude-standard -- src; }); do m=$(basename "${f%.*}"); [ "$m" = page ] \|\| [ "$m" = route ] && continue; grep -lE "/$m\"\|/$m'" scripts/test-*.ts; done \| sort -u \| grep -v -- -e2e.ts \| wc -l` | 193 |
| instants coupés en temps universel dans `src` | `git grep -n "toISOString().slice(0, *10)" -- src \| wc -l` | 48 sur `eb2d1159a`, 34 après : chacune relue, toutes portent sur un jour déjà écrit (midi ou minuit en temps universel), et `test-jour-du-patron` les nomme une à une (`COUPES_D_UN_JOUR`) |
| tables des mois abrégés | `git grep -nE '"janv\.?"' -- src \| wc -l` | 4 sur `eb2d1159a`, 1 après (`jour.ts`) |
| suites qui lisent le code comme du texte, sans l'importer : l'angle mort de l'inventaire par les imports, où la batterie a trouvé ses deux rouges | `grep -lE "readFileSync\|readdirSync" scripts/test-*.ts \| grep -v -- "-e2e\.ts" \| wc -l` | 166 ; les 127 qui n'ouvrent pas de base (`grep -LE "DATABASE_URL\|withEntreprise\|from \"\.\./src/server/db\|postgres\|_base-de-test\|monterBase\|pool"` sur ces 166), rejouées après la correction : 127 vertes |
| colonnes de taux en `numeric(5, 2)` | `git grep -nE "taux_tva.*numeric\(5, ?2\)" -- drizzle` | 8 ; les taux de ligne passent par `tauxTvaValide`, borné par la même constante |

Les 45 suites navigateur rejouées à part : le devis (`devis-a-la-main`,
`devis-complet`, `ligne-ouverte-devis`, `devis-ouvert-suit-la-base`,
`prix-du-devis-survit`, `ligne-perdue-par-chaque-porte`,
`saisie-ne-retire-pas-la-ligne`, `detail-sous-la-ligne`, `devis-qui-tarde`,
`lecons-prix`, `reduction-devis`, `devis-tva-et-main-d-oeuvre`,
`glisser-une-ligne`, `devis-facture-a-l-encre`, `montants-tapes`,
`calcul-prix`, `lier-en-forfait`, `devis-refus-a-chiffrer`,
`geste-muet-page-vieillie`, `dicter-dans-le-devis`, `tva-multiple`) ; la
facture (`ligne-ouverte-facture`, `corriger-la-facture`,
`ajouts-de-la-facture`, `facture-sans-devis`, `lier-en-forfait-facture`,
`glisser-ligne-facture`, `case-du-prix-pleine`, `facture-retour-apres-pdf`) ;
le contrat (`contrat-quitte`) ; le ticket (`coins-du-ticket`,
`tva-calculette`, `autoliquidation`, `tva-non-recuperable`,
`achat-hors-periode`, `tva-seule-garde-ses-lignes`, `tva-au-paiement`) ;
l'écran Prix (`prix`, `case-du-prix`) ; la main d'œuvre
(`feuille-main-oeuvre`, `mo-dictee-partenaire`, `main-oeuvre-sur-une-ligne`,
`main-oeuvre-barre`) ; le lot (`petits-defauts`, `prix-negatif-partout`).
Toutes avec le suffixe `-e2e`.

Les 257 suites qui ouvrent un écran touché depuis `eb2d1159a` :

```bash
git diff --name-only eb2d1159a -- src/app | sed -E 's#^src/app##; s#/[^/]*\.(tsx?|ts)$##; s#\[[^]]*\]#[^/"`]+#g' | sort -u > routes.lst
grep -lE "(BASE\}?|localhost[^\"]*|\"|\`)($(paste -sd'|' routes.lst))([\"\`/?]|\$\{)" scripts/test-*-e2e.ts | wc -l
```

Les 48 jouées à part après la revue de la réouverture, une par comportement
changé : `suivi-devis` puis `travaux-a-faire` (la suite rouge de la passe
d'avant, rejouée derrière celle qui lui laisse son devis), `travaux-a-la-main`,
`contrat-quitte` (le jour du contrat) ; les terminés et la facture
(`onglets-termines`, `planning-vers-facture`, `avoir-et-non-payee`,
`petits-defauts`) ; le comptable (`verification-comptable`,
`acces-comptable`, `retour-comptable`, `attestation-comptable`,
`numeros-du-comptable`, `dossiers-comptables`, `pour-mon-comptable`) ; les
véhicules (`vehicule-date-reinitialisee`, `rappel-vehicule-vu`) ; le planning
et les dates (`planning`, `planning-memoire`, `deux-dates-calendrier`,
`ligne-planning`, `jours-dans-equipe`, `supprimer-du-planning`, `mon-annee`,
`poser-une-date`, `choisir-la-date`, `pages-publiques-sans-navigation`) ;
l'abonnement (`essai`, `credits-ia`, `garde-des-pages`) ; la dictée
(`devis-depuis-dictee`, `informations`, `anneau-dictee`) ; l'envoi au client
(`devis-client`, `date-lointaine`, `note-du-devis`, `poser-a-sa-place`,
`envoi-client`, `client-page-vieillie`) ; le reste des écrans de dates
(`dossiers-arrosage`, `arrosage`, `mes-donnees`, `fiche-client`,
`retour-fiche-client`, `fiche-chantier`, `fiche-securite`,
`periodicite-tva`, `tva-calculette`). Toutes avec le suffixe `-e2e`.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le crayon sur « Remplir la facture » (`FactureClient.tsx:1062`) | `git grep -n 'icone="plus"' -- src/app/chantiers` : 2, les « + » des travaux supplémentaires, qui ajoutent bien une ligne | `grep -l "Remplir la facture" scripts/*-e2e.ts` : 5 suites | `test-petits-defauts-e2e`, `test-ligne-ouverte-facture-e2e`, `test-ajouts-de-la-facture-e2e`, `test-facture-sans-devis-e2e`, `test-facture-retour-apres-pdf-e2e` |
| `facturesDuContrat`, et `compteDuContrat` pour l'écran et le papier (`contrats-entretien.ts:165`) | `git grep -nE '\$\{[^}]+\} factures' -- src` : 2 autres, `AlerteAncienIban.tsx:95` et `virement-en-mots.ts:69`, tous deux pour plusieurs factures seulement (le cas « plusieurs ») | `git grep -n "compteDuContrat(" -- src \| grep -v "export function" \| wc -l` : 6, les quatre phrases de l'écran et les deux du papier | `test-contrats-entretien`, `test-contrats-entretien-db`, `test-contrat-signe-pdf`, `test-papier-franchise`, `test-contrat-quitte-e2e`, `test-petits-defauts-e2e` |
| `montantEcrivable(saisi, ou)` lit par `lireLeNombreTape` et compte les décimales tapées (`montant-ecrivable.ts:69`) ; sa lecture d'un `number` retirée | `git grep -n "n'est pas un montant" -- src` : la phrase ne vit plus que dans des commentaires, dont celui de `PrixClient.tsx:185`, remis à jour | `git grep -n "montantEcrivable(" -- src \| grep -v "export function"` : 3, l'écran Prix (2, « sur une ligne ») et l'assistant (`informations/actions.ts:537`, « dans une case »), tous des textes | `test-case-du-prix`, `test-montant-ecrivable`, `test-remediation`, `test-ia-05-catalogue`, `test-ia-06-chiffrage`, `test-case-du-prix-e2e`, `test-prix-e2e`, `test-calcul-prix-e2e`, `test-prix-negatif-partout-e2e` |
| `chiffreCanonique` bâtie sur `nombreEcrit`, que `decimalesTapees` lit aussi (`chiffre-saisi.ts:48`) | une seule normalisation, partagée : aucune seconde lecture ; `git grep -nE "decimalPlaces\(\)" -- src` : 1, `main-oeuvre-dictee.ts:247`, sur un nombre déjà lu, pas un texte tapé | `git grep -n "chiffreCanonique(" -- src \| grep -v "export function" \| wc -l` : 11, sortie inchangée | `test-chiffre-saisi`, `test-montants-tapes-e2e`, et les 149 suites base de l'inventaire |
| le taux d'un ticket par `tauxSaisi`, borné à `TAUX_TVA_MAXIMAL` (`achat-tva.ts:94`, `reduction-devis.ts:101`) | `git grep -n "montantSaisi(" -- src \| grep -v "export function"` : 10, tous des montants (total, TVA) ; `git grep -nE "taux_tva.*numeric\(5, ?2\)" -- drizzle` : 8 colonnes, les taux de ligne bornés par `tauxTvaValide`, qui prend la même constante | `git grep -n "tauxSaisi(" -- src \| grep -v "export function"` : 6, la feuille d'achat (5) et l'action (1) | `test-achat-tva`, `test-achats-tva-repo`, `test-petits-defauts-db`, `test-reduction-devis`, `test-coins-du-ticket-e2e`, `test-tva-calculette-e2e`, `test-autoliquidation-e2e`, `test-tva-non-recuperable-e2e`, `test-achat-hors-periode-e2e` |
| `quantiteTapee` et `lireLaQuantiteTapee` par la lecture commune, bornées ; la case des heures sur `useCaseQuiRefuse` (`SaQuantite`) ; `quantiteAdmise` pour la case, le calcul et le serveur ; « Continuer » de la dictée éteint après un refus (`apresLeRefus`) | `git grep -nE 'replace\(/\[\^(0-9\|\\d)' -- src` : 11 ; restent des lecteurs à soi, hors de ce lot : `devis-du-plan.ts:55` (arrosage, cas 5 de `docs/doublons-et-rustines.md`), `vehicules.ts:180`, `document-vehicule-lu.ts:51` et `MonAnnee.tsx:632` (sa décision : « bénéfice faut pas y toucher ») ; les autres sont des téléphones ou des lectures du modèle | `git grep -n "quantiteTapee(\|lireLaQuantiteTapee\|quantiteAdmise\|SaQuantite\|QUANTITE_MAXIMALE" -- src` : la feuille, la carte de la dictée, et `ligneDuChoix` au serveur ; `git grep -n "useCaseQuiRefuse(" -- src \| grep -v "export function" \| wc -l` : 11 cases, dont une seule passe `apresLeRefus` | `test-feuille-main-oeuvre`, `test-main-oeuvre-partenaire-db`, `test-feuille-main-oeuvre-e2e`, `test-mo-dictee-partenaire-e2e`, `test-main-oeuvre-sur-une-ligne-e2e`, `test-main-oeuvre-barre-e2e`, `test-devis-depuis-dictee-e2e`, `test-questions-chiffrage-e2e`, `test-prix-negatif-partout-e2e` |
| une case du devis n'envoie qu'elle-même, telle que tapée (`persisterLigne`, `normaliser`) | `git grep -n "nombreSaisi(" -- src/app src/components` : 6, tous des calculs d'affichage (totaux, comparaison au prix d'achat), aucun n'écrit ; la facture envoyait déjà la seule case (`majLigneDeFactureAction(factureId, id, frais)`) | `grep -n "persisterLigne(" "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` : 5 appelants, chacun avec sa case | `test-chiffre-saisi` (adapté à la règle, vu rouge sur l'ancien `normaliser`), `test-devis-repo`, `test-nombres-de-ligne-db`, et les 21 suites navigateur du devis de la liste |
| les questions de la ligne ouverte ne valent que tant qu'elle n'est pas née (`DevisCompletClient.tsx:968`, `TravauxSupplementairesClient.tsx:572`) | `git grep -n "ligneOuverteAEcrire(\|refusDeLaLigneOuverte(" -- src/app` : les deux écrans, tous deux corrigés | `git grep -ln "ligne-ouverte-devis" -- src` : le devis, la facture et leur règle | `test-ligne-ouverte-devis`, `test-ligne-ouverte-facture`, `test-ligne-ouverte-devis-e2e`, `test-ligne-ouverte-facture-e2e`, `test-ligne-perdue-par-chaque-porte-e2e`, `test-petits-defauts-e2e` |
| la migration 0237 : un déclencheur sur `total_ttc` | `git grep -nE "total_ttc" -- drizzle/0036_achats_tva.sql` : la colonne sans contrainte, quand `tva_ticket` et `tva_deductible` en ont une | `git grep -nE "insert\(achatsTva\)\|update\(achatsTva\)" -- src` : 3 écritures ; aucun script n'y écrit un total négatif (`grep -rn "total_ttc" scripts \| grep -- "-[0-9]"`) | `test-petits-defauts-db` (8 cas, dont la 0237 sur un schéma habité puis rejouée), `test-achats-tva-repo`, `test-achat-retenu-db`, `test-achats-autoliquides-db` |
| la lecture IA d'un ticket borne le taux par `TAUX_TVA_MAXIMAL` (`lire-ticket.ts:186`) | `git grep -nE "<= ?100\b" -- src \| wc -l` : 1, `acomptes-devis.ts`, un pourcentage d'acompte | `git grep -ln "ai/services/lire-ticket" -- src` : 1, `termines/tva/actions.ts`, la lecture d'un ticket photographié | `test-lecture-ticket`, `test-coins-du-ticket-e2e` |
| les trois comptes de l'import d'un tableau accordés (`ImporterTableau.tsx:177`, `:200`, `:371`) | `git grep -nE "nombre\([^)]*\)\} [a-zà-ü]+s\b\|\$\{[^}]*\} [a-zà-ü]+s\b" -- src/app/clients/importer/` : le reste s'accorde déjà ; ailleurs, `git grep -nE '[^$]\{[^{}]*\.length[^{}]*\} [a-zà-ü]+s\b' -- 'src/*.tsx'` : trois écrans laissés à sa décision (ci-dessus) | `git grep -ln "ImporterTableau" -- src` : 4, l'écran qui le monte (`ImporterPieces.tsx`), lui-même, et deux renvois écrits (`fiches-mode-emploi/fonctionnement.ts:294`, `ligne-du-client.ts:34`) | `test-importer-pieces-e2e` (deux cas neufs, rouges puis verts) ; une ligne : vue à l'écran, ci-dessous |
| à la réouverture, l'accord par `nombreAccorde` (`src/lib/accord.ts`) | `git grep -nE '> ?1 \? "[a-z]*"' -- src ':!src/app/design' \| wc -l` : 118 accords en ligne sur un compte entier, justes ; les « 1 …s » d'un compte qui peut valoir 1,5 sont passés par la règle | `grep -rnE "\b(nombreAccorde\|motAccorde)\(" src \| grep -v "^src/lib/accord.ts" \| wc -l` : 46 | `test-accord`, `test-contrats-entretien`, `test-contrat-signe-pdf`, `test-termines-par-mois`, `test-ajouts-dictes-db`, `test-main-oeuvre-dictee-db`, `test-importer-pieces-e2e`, et les 237 suites base |
| à la réouverture, une date en lettres par `jour.ts` (`moisDuJour` rend "" sur un mois illisible, comme `moisEtAnnee`) | `git grep -nE 'day: "numeric"\|dateStyle: "(long\|full\|medium)"' -- src ':!src/app/design' \| wc -l` : 0 ; `git grep -nE 'MOIS_LONGS\[\s*Number\(' -- src` : 3, `moisDuJour` et les deux fichiers à sa décision ; les jours d'un calendrier (`CarreDeDate`, `ValiderLesDates.tsx:82`) gardent leur chiffre seul, sous le mois | `git grep -nE "\b(duJourAuJour\|moisEtAnnee\|moisEnTitre\|moisDuJour\|jourEtMois\|numeroDuJour\|jourSansAnnee)\(" -- src \| grep -v "^src/lib/jour.ts" \| wc -l` : 106 | `test-premier-du-mois`, `test-termines-par-mois`, `test-dates-du-mois`, `test-dates-du-mois-db`, `test-mon-annee`, `test-absences-equipe`, `test-jours-feries`, `test-abonnements`, `test-calendrier`, `test-periode`, `test-vehicules`, et les suites navigateur des écrans de dates (111 rejouées) |
| à la réouverture, une seule lecture des nombres en lettres (`nombres-dictes.ts`, `nombreDicte`) | `git grep -lP 'deux: ?2\b\|\\bdeux\\b\|[\|]deux[\|]' -- src ':!src/app/design'` : 1, `nombres-dictes.ts` | `git grep -n "nombreDicte(\|enChiffres(" -- src \| grep -v "export function" \| wc -l` : 13 | `test-main-oeuvre-dictee-db`, `test-analyse-dictee`, `test-grille-prix`, `test-prestation-structuree`, `test-prix-achat`, `test-questions-chiffrage`, `test-prestation-structuree-db`, `test-son-cas-reel`, les neuf suites de la proposition de prix (`grep -l "preparerPropositionPrix" scripts/test-*.ts`), `test-devis-depuis-dictee-e2e`, `test-informations-e2e`, `test-mo-dictee-partenaire-e2e` |
| à la réouverture, une seule lecture d'une durée dictée (`dureeDictee`) | `git grep -n "function libelleDuree" -- src` : 2, `libelleDuree` et `libelleDureeCourt` de `disponibilites.ts` (3 sur `eb2d1159a`, avec la copie de l'envoi au client) ; la molette écrit ce que `dureeDictee` relit (`test-creneaux`, chaque durée de `DUREES`) | `git grep -n "dureeDictee(\|joursDictes(\|dureeEnDemiJournees(" -- src \| grep -v "export function" \| wc -l` : 16 | `test-creneaux`, `test-main-oeuvre-dictee-db`, `test-analyse-dictee`, `test-planning-portee-db`, et les suites navigateur du planning |
| à la réouverture, le repli jamais atteint retiré de `completerParSesAchats` (`proposition-prix.ts:1710`) | `nombreDicte` et `Number` lisent pareil une quantité en chiffres (« 1 », « 1.5 », « 0.75 », « 800 », sondé) ; le matériel garde sa lecture du libellé (`git grep -n "quantiteDictee(" -- src/server`) | `grep -l "preparerPropositionPrix\|propositionPrix" scripts/test-*.ts \| grep -v e2e` : 9 suites | les neuf, vertes dans le passage des 193 : `test-proposition-prix` (21), `test-main-oeuvre-dictee-db` (27), `test-devis-grilles` (26), `test-tarif-depuis-devis-db` (12), `test-haie-par-essence-db` (10), `test-correction-humaine-db` (9), `test-devis-prix-achat-db` (8), `test-dictee-devis-identite-db` (6), `test-prix-dicte-db` (5), aucun échec |
| à la réouverture, le jour du patron dans les suites (`scripts/_jour-e2e.ts`) | `npx tsx scripts/test-jour-du-patron.ts` : 0 fichier en temps universel | `git grep -n "jourDuPatron(" -- scripts src \| cut -d: -f1 \| sort -u \| wc -l` : 21 fichiers | `test-jour-du-patron`, les onze fichiers rejoués (dont `test-dossiers-comptables-e2e`, rouge à minuit vingt) |
| après la revue de la réouverture, un instant lu par `jourIso`, et toute fenêtre de jours partie de `midiDuPatron` (`disponibilites.ts`) | `git grep -n "toISOString().slice(0, *10)" -- src \| wc -l` : 34, toutes sur un jour déjà écrit, nommées par `test-jour-du-patron` | `git grep -n "midiDuPatron(" -- src \| grep -v "export function" \| wc -l` : 6 (les deux fenêtres, le calendrier de l'envoi, les jours sans place, les premiers jours libres, la mémoire du planning) | `test-fenetre-lointaine`, `test-creneaux`, `test-agenda-externe`, `test-preparation-envoi`, `test-envois-devis`, `test-dates-du-mois-db`, `test-nom-cause`, `test-paiement-stripe`, `test-jour-du-patron`, les 193 suites base ; au navigateur `test-choisir-la-date-e2e`, `test-date-lointaine-e2e`, `test-devis-client-e2e`, `test-envoi-client-e2e` |
| le jour du contrat passé par la page (`contrat/page.tsx`, `ContratClient.tsx`) | `git grep -nE "\.slice\(0, ?10\)" -- "src/app/clients/[id]/contrat" \| wc -l` : 0 | `git grep -n "reponduLe\|envoyeLe" -- "src/app/clients/[id]/contrat" \| wc -l` : 7, la page et l'écran seuls | `test-contrat-quitte-e2e` (cas neuf), `test-contrats-entretien`, `test-contrats-entretien-db` |
| une seule table des mois abrégés et `carreDeLEcheance` (`jour.ts`, `abonnements.ts`) | `git grep -nE '"janv\.?"' -- src \| wc -l` : 1 | `git grep -n "carreDeLEcheance(\|MOIS_ABREGES" -- src \| grep -v "^src/lib/jour.ts" \| wc -l` : 12 | `test-abonnements`, `test-changement-de-formule`, `test-documents-du-client`, `test-periode-tva`, `test-premier-du-mois` ; au navigateur `test-essai-e2e`, `test-credits-ia-e2e` |
| le PDF d'un contrat d'entretien daté par `jourIso` (`repositories/contrats-entretien.ts`) | `git grep -n "function jourIso" -- src` : `jour.ts`, et les deux homonymes qui bâtissent un jour de ses trois nombres (`periode-tva.ts`, `trimestre.ts`, la dette des homonymes) | `git grep -n "jourIso(" -- src/server/repositories/contrats-entretien.ts \| wc -l` : 3 | `test-contrats-entretien-db` (cas neuf), `test-contrat-signe-pdf` |
| le pluriel d'une unité par `uniteAccordee` (`accord.ts`) | `git grep -nE '\$\{unite\}s\|\$\{u\}s' -- src \| wc -l` : 0 | `git grep -n "uniteAccordee(" -- src \| grep -v "export function" \| wc -l` : 2 | `test-accord`, `test-quantite-commerciale`, `test-ajouts-dictes-db` |
| la demi-journée du repli de `libelleDureeCourt` | `git grep -n "jours ½" -- src` : 4, dont la molette (`durees-chantier.ts:56`, des durées impaires) | `git grep -n "libelleDureeCourt(" -- src \| grep -v "export function" \| wc -l` : 2, l'envoi au client et le moment d'un créneau | `test-libelle-occupation`, `test-creneaux`, `test-envoi-client-e2e` |
| `ditLaDuree` retirée pour `libelleDuree` | ``git grep -n 'jours et demi`' -- src \| wc -l`` : 1 | `git grep -n "libelleDuree(" -- src \| grep -v "export function" \| wc -l` : 12 | `test-planning-jour`, `test-creneaux`, au navigateur `test-planning-e2e`, `test-ligne-planning-e2e` |
| le « et » d'un nombre protégé du découpage (`analyse-demande.ts`) | `git grep -n "SEPARATEURS" -- src/server/orchestrateur` : la seule coupe des dictées | `git grep -n "analyserDemandeTexte(" -- src \| grep -v "export function" \| wc -l` : 3 | `test-analyse-dictee` ; au navigateur `test-devis-depuis-dictee-e2e`, `test-informations-e2e`, `test-anneau-dictee-e2e` |
| « - 5 » refusé par `quantiteLue` | `git grep -n "valeur <= 0" -- src/lib/prestation-structuree.ts` : 2, `quantiteLue` et la lecture des nombres d'une phrase (`:304`), qui refusent toutes deux zéro et les négatifs | `git grep -n "quantiteLue(" -- src \| grep -v "export function" \| wc -l` : 6 | `test-prestation-structuree`, `test-prestation-structuree-db` |
| la garde du jour du patron étendue aux scripts, et dix-sept suites et scripts qui en sortent | `npx tsx scripts/test-jour-du-patron.ts` : 0 échec | `grep -rlE "jourDuPatron\(" scripts \| wc -l` : 36 fichiers | `test-jour-du-patron`, `test-acces-comptable`, et au navigateur les dix suites touchées (les chiffres des contrôles) |
| `valider(valeur)` de la case de l'écran Prix | `npx tsx scripts/test-valeur-du-champ.ts`, qui lit tout `src` : 1 avant, 0 après | `grep -n "valider(" src/app/reglages/prix/GrillesPrixClient.tsx` : la sortie, Entrée et « Fermer » (les autres `valider` du fichier sont ceux des formulaires d'ajout) ; la fiche `reglages-prix-case` (`grep -rn "reglages-prix-case" src`) | `test-valeur-du-champ`, `test-mode-emploi` (39 sur 39) ; au navigateur `test-prix-negatif-partout-e2e`, `test-cases-reglables-e2e`, `test-grille-prix-e2e`, `test-case-du-prix-e2e`, `test-prix-e2e`, `test-retours-reglages-e2e`, `test-aucune-barre-de-defilement-e2e`, `test-rien-de-recouvert-e2e` : 8 sur 8 |

## Les chiffres des contrôles

- **Rouge d'abord**, sur le code d'avant (`a0adb30ee`, un arbre de travail à
  part) : `test-petits-defauts-e2e` 7 rouges sur 7 ; `test-case-du-prix-e2e`
  rouge (aucune phrase « négatif ») ; `test-feuille-main-oeuvre-e2e` rouge
  (« 5 heures × 60 €, plus 35 % » au lieu de la phrase) ;
  `test-petits-defauts-db` 5 rouges (le taux 1000 lève une erreur numérique, le
  -50 passe) ; les quatre suites unitaires, un rouge chacune ;
  `test-chiffre-saisi`, adapté, rouge sur l'ancien `normaliser` (« 12/03 » lu 0).
- **Rouge d'abord, pour la revue** : `test-case-du-prix` 2 rouges (« 1.200 »
  accepté, la croix proposée à l'assistant) ; `test-contrat-signe-pdf` 1 rouge
  (« Facturation : 1 mensualités ») ; `test-feuille-main-oeuvre` 1 rouge
  (0,001 heure rendait 0) ; `test-main-oeuvre-partenaire-db` 1 rouge (la ligne
  `"quantite":"0"` acceptée) ; `test-mo-dictee-partenaire-e2e` 1 rouge, joué
  sur le serveur bâti avant la correction (« Continuer » allumé après le refus).
- **Vert après** : les 4 suites navigateur du lot (`4/4 suites réussies`) ;
  `test-petits-defauts-db` 8 sur 8 ; puis, toutes corrections de la revue
  faites, les 149 suites base et unitaires de l'inventaire : `verts=149
  rouges=0`.
- Les 45 suites navigateur rejouées à part, avant la revue : `45/45 suites
  réussies`. Les 22 rejouées après la revue (la dictée, la feuille, l'écran
  Prix, le contrat, l'import, le ticket, le devis) : `22/22 suites
  réussies`, dont « le geste qui quitte la case sur un refus » de
  `test-mo-dictee-partenaire-e2e`, vu rouge avant. Un premier passage était
  tombé 22 fois sur la connexion : lancé sans `AUTH_SECRET`
  (`ErreurConfiguration` dans le journal du serveur), une faute de lancement,
  rejoué avec l'environnement chargé.
- **Après la revue, l'écran d'import** : `test-importer-pieces-e2e`, deux cas
  neufs, joués sur le serveur bâti avant leur correction : 2 rouges (« Ces 1
  pièces sont déjà dans Cause », « autres clients ») ; après, rebâti : `1/1
  suites réussies`, ses 16 cas verts. Le second passage vert : la batterie.
- Les gardes, rejouées après la correction de l'écran d'import : `npx tsc
  --noEmit` vert, le lint vert (82 fichiers), `test-pas-de-doublon`,
  `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`,
  `test-aucun-tiret`, `test-chartes-lisibles`, `test-aucune-fleche`,
  `test-nom-cause` verts ;
  aucun tiret ni point médian entre deux mots, ni dans ce document ni dans
  ce que le lot ajoute à `src` (`re.compile(r"\w\s*[—–·]\s*\w")` sur le
  document et sur `git diff a0adb30ee -- src`, en Python : 0). `garde-tirets`
  ne le dit pas : c'est un déclencheur qui lit son entrée sur stdin, et il
  épargne `docs/` (`scripts/garde-tirets.mjs`). Le `{}` cité ici avant ne
  prouvait rien.
- **Après la revue de la réouverture, rouge d'abord** (sur `eb2d1159a`, ou sur
  le code d'avant chaque correction) : `test-contrat-quitte-e2e` (« Accepté le
  1er janvier »), `test-premier-du-mois` (2), `test-abonnements` (2),
  `test-changement-de-formule` (1), `test-contrats-entretien-db` (le PDF sans
  « 01/04/2026 »), `test-fenetre-lointaine` (1), `test-preparation-envoi` (1),
  `test-dates-du-mois-db` (1), `test-nom-cause` (Greenwich),
  `test-paiement-stripe` (1), `test-analyse-dictee` (2),
  `test-libelle-occupation` (1), et `test-jour-du-patron` : 3 échecs sur
  l'ancien arbre, puis 3 encore une fois la garde durcie (les dix-sept suites et
  scripts nommés), avant leur correction.
- **Vert après** : les 193 suites base et unitaires qui importent un fichier
  touché (« Les inventaires ») : `vertes:193 rouges:0` ; la passe navigateur
  de 48 suites : `48/48 suites réussies`, dont `test-travaux-a-faire-e2e`, ainsi
  vert pour la deuxième fois après sa correction ; les 11 suites navigateur
  rejouées après la correction des scripts : `11/11 suites réussies`, sortie 0 ;
  `test-jour-du-patron` 0 échec ; `test-acces-comptable` 22 sur 22.
- Les gardes, rejouées après les dernières corrections : `npx tsc --noEmit`
  vert ; le lint vert (230 fichiers, et les cinq `.mts` et `.mjs` touchés) ;
  `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`,
  `test-couches`, `test-aucun-tiret` verts ; `garde-doublons` rend `{}` ;
  `verifier-memoire` vert (8 fichiers).
- La batterie entière (`npm run verifier:avant-livraison`), jouée sur
  `e4ee40849` (le lot, `main` refusionné) : 260 sur 260 suites navigateur, la
  connexion derrière un proxy verte ; une étape rouge, les suites base :
  `test-valeur-du-champ` et `test-mode-emploi`, un seul défaut (le point
  « trouvé par la batterie »).
- Après sa correction, rejoués seuls : les deux verts (`test-mode-emploi` 39
  sur 39) ; les huit suites navigateur de l'écran Prix, 7 sur 8, puis
  `test-rien-de-recouvert-e2e` rejouée seule, verte. Son serveur était tombé
  (`ERR_CONNECTION_REFUSED`) pendant que je jouais à côté les 127 suites qui
  lisent le code, dont certaines manient le port 3000 : cause probable, une
  passe jouée en parallèle. Les 127 : vertes ; `npx tsc --noEmit` 0, le lint
  vert.
- `npx tsx scripts/verifier-ce-qui-a-bouge.ts` refuse le rattrapage : le lot
  est de niveau 3, la batterie entière est exigée. Elle attend son « oui ».

## Les écrans regardés

Ouverts sur le serveur bâti (`next start`, base `atlas_test`), au format d'un
téléphone (390 × 844), et chaque image regardée.

| Écran et geste | Ce que l'image montre |
|---|---|
| la facture en brouillon | « Remplir la facture » porte le crayon |
| le contrat, « Après chaque passage » | « 1 facture de 45,00 € HT, le jour du compte rendu. » |
| le ticket, taux « 1000 » quitté | la case reprend 20, « « 1000 » est trop grand. », « Ajouter aux achats » éteint |
| l'écran Prix, « -50 » quitté | la case reprend 600,00, « Un montant ne se tape pas en négatif : retirez plutôt la ligne avec sa croix. » |
| l'écran Prix, « 1.200 » quitté | la case reprend 600,00, « « 1.200 » a plus de deux décimales : un euro n'en a que deux. » |
| le devis, « abc » dans le prix d'une ligne enregistrée | la case reprend 600, « « abc » n'est pas un prix. » sous la ligne |
| la feuille de main d'œuvre, partenaire à l'heure, « -5 » quitté | la case reprend 8, « Une quantité ne se tape pas en négatif. » à la place du calcul, 648,00 € HT, « Ajouter la main d'œuvre » éteint |
| la carte de la dictée, même geste | la case reprend 10, la même phrase à la place du calcul (là où la marge dit déjà son refus), 810 €, « Continuer sans répondre à tout » éteint |
| l'import d'un tableau d'une seule ligne | « 1 ligne lue », « 1 devis », « 0 facture » |
| l'import d'un tableau de trente et un clients, puis d'une ligne rangée deux fois | pas photographiés : le texte de l'écran lu par `test-importer-pieces-e2e`, « Et 1 autre client, 1 pièce. » et « Cette pièce est déjà dans Cause : rien de nouveau à ranger. » |

Après la revue de la réouverture (trouvaille 10), sur le serveur bâti par la
passe navigateur (`next start`, base `atlas_test`, le compte de démonstration,
390 × 844), le 20 décembre vers 1 h, heure de Paris :

| Écran | Ce que l'image ou le texte de l'écran montre |
|---|---|
| le contrat d'entretien d'un client, envoyé le 31 mars à 22 h 30 en temps universel | « Envoyé le 1er avril » (photographié) : le jour chez lui, plus celui de Greenwich |
| le planning | « Du 20 au 26 décembre », « dimanche 20 décembre » (texte lu) |
| les terminés | « Facturé le 20 décembre » (texte lu) |
| Mon année | « Au 20 décembre 2026 » (texte lu) |
| l'abonnement | « Repart à zéro le 1er janvier. » (texte lu) |
| le dossier du comptable | « Dossier en cours depuis le 1ᵉʳ janvier 2026 » : l'écriture que sa décision tranchera (texte lu) |
| l'équipe, les jours travaillés | **« Du 20 au 20 décembre, 0 jour ouvré sur 22, le 25 est férié. »** (photographié) : un défaut d'avant le lot, ci-dessous |
| l'envoi au client, le calendrier des dates, les absences, les véhicules, l'apprenti, les écrans du comptable, l'arrosage | pas photographiés : leur texte est lu par les suites navigateur jouées à part (les 48 de « Les inventaires », et les 11 rejouées après la correction des scripts, dont `test-absence-equipe-e2e` et `test-apprentie-ecole-e2e`) |

**Trouvé en regardant l'écran** : le jour de l'inscription, les jours
travaillés disent « Du 20 au 20 décembre ». La phrase s'écrit à part
(`resumeDuMois`, `src/lib/jours-travailles.ts:356`, là depuis le 11 décembre
2026) quand la règle commune écrit « le 20 décembre » pour un seul jour
(`duJourAuJour`, `src/lib/jour.ts:254`). Ce fichier garde sa propre écriture
parce qu'il écrit « 1ᵉʳ » quand `jour.ts` écrit « 1er » : le passer par la règle
commune, c'est trancher à sa place. Il attend donc sa réponse à la décision 1
(`TODO.md`), qui le fera passer par `duJourAuJour`.

## La revue indépendante

Le skill `revue-des-oublis`, un second agent, en lecture seule, sur le lot
avant cette section. Quinze trouvailles, chacune relue dans le code ; treize
corrigées (cinq avec un test vu rouge d'abord), deux écartées avec leur
raison.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les appelants de `montantEcrivable` (`git grep -n "montantEcrivable(" -- src`) | 1. l'assistant passe un TEXTE (`informations/actions.ts:493`, `String(donnees.montant ?? "")`) : il recevait « retirez plutôt la ligne avec sa croix » ; la lecture d'un `number` et `verifierNombre` n'avaient plus d'appelant, et §731 disait le contraire | corrigé : `montantEcrivable(saisi, ou)` (`montant-ecrivable.ts:69`), l'assistant passe « dans une case » ; la lecture d'un `number` retirée avec ses cas. Rouge d'abord : `test-case-du-prix`, « le refus d'un montant hors d'une ligne ne parle pas de croix » |
| le même défaut ailleurs, ce que la lecture commune change (`git grep -n "chiffreCanonique" -- src/lib/montant-ecrivable.ts`) | 2. « 1.200 » et « 12,500 » s'écrivaient 1,20 € et 12,50 € (`chiffreCanonique` relit « 1.2 ») ; l'ancienne lecture les refusait | corrigé à la racine de la lecture : `decimalesTapees` (`chiffre-saisi.ts:48`), sur la même normalisation que `chiffreCanonique` (`nombreEcrit`). Rouge d'abord : `test-case-du-prix`, « « 1.200 » et « 12,500 » restent refusés » |
| l'accord, ailleurs (`grep -n "mensualités" src/server/pdf/contrat-pdf.ts`) | 3. le papier du contrat imprimait « 1 mensualités » (un mois, ou deux mensualités inégales) | corrigé : `compteDuContrat` (`contrats-entretien.ts:165`), écrit une fois pour l'écran et le papier (`contrat-pdf.ts:74-75`). Rouge d'abord : `test-contrat-signe-pdf` cas C |
| le bouton de l'écran qui monte la carte de la dictée (`git grep -ln "MainOeuvreDeLaDictee" -- src`) | 4. « Continuer vers le devis » (`DevisDepuisDictee.tsx`) ne lisait pas `vientDeRefuser` : touché avec « -5 » dans la case, il partait avec la quantité reprise | corrigé : l'écran passe son `useJusquAuGesteSuivant` à la case (`apresLeRefus`, `useCaseQuiRefuse.ts`) et l'éteint (`DevisDepuisDictee.tsx:633`). Rouge d'abord, joué au navigateur sur le serveur bâti avant : `test-mo-dictee-partenaire-e2e`, « le geste qui quitte la case sur un refus peut continuer vers le devis » |
| les suites des modules touchés (`git grep -l "main-oeuvre-choisie" -- scripts`) | 5. `test-main-oeuvre-partenaire-db` absente de l'inventaire | jouée, et un cas ajouté (trouvaille 7) : 10 réussis sur 10 ; l'inventaire porte désormais `chiffrage/main-oeuvre-choisie` |
| les bornes écrites en dur (`git grep -nE "<= ?100\b" -- src`) | 6. `lire-ticket.ts:184` bornait le taux par `100` | corrigé : `TAUX_TVA_MAXIMAL` (`lire-ticket.ts:186`) ; la valeur ne change pas, `test-lecture-ticket` vert |
| un doublon, le calcul compris (`git grep -n "QUANTITE_MAXIMALE" -- src`) | 7. « au-dessus de zéro, sous la borne, au centième » écrit trois fois : la case, le calcul de l'écran, le serveur | corrigé : `quantiteAdmise` (`feuille-main-oeuvre.ts:374`) ; deux des trois comparaient avant d'arrondir. Rouge d'abord : `test-feuille-main-oeuvre` (0,001 heure rendait 0) et `test-main-oeuvre-partenaire-db` (la ligne s'écrivait `"quantite":"0"`) |
| un pansement (`feuille-main-oeuvre.ts:377`) | 8. le retrait de l'unité dans `lireLaQuantiteTapee`, un cas à côté de la règle | écarté, avec sa raison : « 40 m » est dans la suite depuis le 1er novembre 2026 (`git log --all -S'40 m' -- scripts/test-feuille-main-oeuvre.ts` : `1aaab43b8`) ; le retrait ne touche que la fin, « -5 h » et « 1/2 » restent refusés |
| une liste sans sa commande (chaque commande de « Les inventaires » rejouée, dont `git diff --name-only a0adb30ee`) | 9. 37 fichiers au lieu de 36 (la page n'était pas encore écrite), 5 appelants quand la commande en compte 6 (la définition), 137 suites quand `git grep` ne voit pas la suite neuve | corrigé : les commandes et les nombres de « Les inventaires », `grep` au lieu de `git grep`, la définition dite |
| un écran touché non regardé (`git diff --name-only a0adb30ee -- src/app src/components`) | 10. « Les écrans regardés » était vide | corrigé : la section ci-dessus, neuf écrans ouverts sur `next start` (390 × 844) et chaque image regardée, la case des heures photographiée après son changement |
| la mémoire du dépôt (`git status --porcelain docs/`) | 11. `docs/doublons-et-rustines.html` pas régénérée | corrigé : `node scripts/md-en-page.mjs docs/doublons-et-rustines.md` |
| les commentaires des fichiers touchés (`git diff a0adb30ee -- src`, relu) | 12. périmés : `lignes-prix.ts:383`, `:408`, `:425` ; `DevisCompletClient.tsx:952`, `:983` ; la liste des cases de `useCaseQuiRefuse.ts` ; l'en-tête de la 0237 (« se retire et se remet » : `supprimerAchatTva` n'a pas d'inverse, `git grep -n "deletedAt: null" -- src/server/repositories/achats-tva.ts` : 0) | corrigé, chacun relu contre le code d'aujourd'hui : `lignes-prix.ts`, `DevisCompletClient.tsx`, `useCaseQuiRefuse.ts`, l'en-tête de `0237_total_d_un_achat_jamais_negatif.sql` |
| les renvois à une règle retirée (`git grep -n "amais de règle dupliquée" -- src`) | 13. `achat-tva.ts:144`, ouvert par ce lot, que `TODO.md` demandait de corriger au prochain lot qui l'ouvre | corrigé, et la ligne de `TODO.md` le dit ; les cinq autres restent pour les lots qui ouvriront leurs fichiers |
| l'accord, ailleurs (`ImporterTableau.tsx`, lu) | 14. l'import d'un tableau d'une ligne disait « 1 lignes lues » (`ImporterTableau.tsx:200`) | corrigé sur le modèle de la branche voisine, qui accordait déjà « document » ; le même écran en portait deux autres, trouvés après la revue et corrigés (le tableau des points) ; aucun outil d'accord commun n'existe dans `src/lib` (`acces-comptable.ts:240` en a un privé), en créer un : hors périmètre |
| sa demande, phrase par phrase (`grep -n "Petit défaut" TODO.md`) | 15. un relevé intitulé « Petit défaut » dans `TODO.md` (« du 1 au 5 mars », `libelleAbsence`) n'est pas traité | écarté, à sa décision : il n'était pas dans la liste qui lui a été donnée, et sa racine est la date (`jour.ts`), un autre sujet. Proposé dans la réponse |
| ce qu'elle n'a pas pu vérifier | `tsc`, les trouvailles 1 et 2 jouées, la trouvaille 4 au navigateur, la 0237 sur une base réelle, la page de ce document | la session : `npx tsc --noEmit` vert ; 1 et 2 jouées (`test-case-du-prix`, rouge puis vert) ; 4 jouée au navigateur (rouge puis vert) ; la 0237 jouée sur une table habitée (`test-petits-defauts-db`), sa base à lui : à son prochain allumage ; la page, écrite avant le commit |

### La revue de la réouverture

Le même skill, un second agent, en lecture seule, sur le lot rouvert, avant
que ce document en parle. Treize trouvailles, chacune relue dans le code :
treize corrigées, aucune écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| les appelants de `SUITE_DE_MOTS_NOMBRES` (`git grep -n "NOMBRE" -- src/server/orchestrateur/analyse-demande.ts`) | 1. « vingt et un jours » se coupait sur son « et » : deux prestations, « vingt » et « un jours » | corrigé (le tableau des points) ; `test-analyse-dictee` regarde les prestations |
| le jour en temps universel, ailleurs (`grep -n "slice(0, 10)" 'src/app/clients/[id]/contrat/ContratClient.tsx'`) | 2. un contrat accepté à minuit et demi le 2 janvier : « Accepté le 1er janvier » | corrigé ; cas neuf de `test-contrat-quitte-e2e`, rouge avant |
| un défaut laissé ouvert sans question (`sed -n 149p docs/doublons-et-rustines.md`) | 3. le prélèvement de l'abonnement daté de la veille, et `test-premier-du-mois` qui figeait ce jour faux ; le PDF du contrat d'entretien | corrigé, et cherché dans tout `src` : vingt et une lectures d'instants (le tableau des points) |
| la mémoire du dépôt (`node scripts/verifier-memoire.mjs`) | 4. `ARCHITECTURE.md` citait `parse.ts`, retiré | corrigé ; `verifier-memoire` vert |
| la mémoire du dépôt (`git grep -n compteDuContrat -- src`) | 5. `HANDOVER.md` citait `compteDuContrat`, retirée, et ne disait rien des règles uniques neuves | corrigé : l'accord par `accord.ts`, une seule écriture des dates, des nombres et des durées, l'instant lu au jour du patron |
| les appelants de `libelleDureeCourt` (`EnvoiAuClient.tsx:724`) | 6. au-delà de la molette, « 201 jours ½ » pour 402 demi-journées | corrigé ; `test-libelle-occupation`, rouge sur `eb2d1159a` |
| un doublon, par le calcul (`quantite-commerciale.ts:136`, `ajouts-dictes.ts:118`) | 7. deux règles du pluriel d'une unité, dont l'une écrivait « 3 us », « 3 sacss » | corrigé : `uniteAccordee` |
| un doublon, par le calcul (``git grep -n 'jours et demi`' -- src``) | 8. `ditLaDuree` du planning refaisait `libelleDuree` | corrigé : retirée ; la recherche ne rend plus qu'une ligne, la règle, `disponibilites.ts:780` |
| une liste sans commande (`grep -n "111, un compte" docs/lot-petits-defauts.md`, la ligne des 111 suites navigateur) | 9. « les suites du lot » n'est pas une commande ; l'union des deux autres donne 96 | corrigé : « Les inventaires » porte la commande des suites qui ouvrent un écran touché (le bloc sous le tableau, rejoué : 257, autant que `ls scripts/test-*-e2e.ts \| wc -l`), et la liste des 48 jouées à part, dite choisie à la main, avec la commande qui la recompte |
| un écran touché non regardé (`git diff --name-only eb2d1159a -- src/app`) | 10. aucun écran de la réouverture dans « Les écrans regardés » | corrigé : la section, à la suite des écrans du premier passage : sept écrans ouverts sur `next start` (390 × 844), chaque image regardée |
| les suites des écrans touchés (`grep -lE "/export\|/factures/\|documents-legaux\|diagnostic\|fermer\|vehicules" scripts/test-*-e2e.ts`) | 11. les écrans d'envoi, des factures, des documents légaux, du diagnostic, de la fermeture et des véhicules hors des deux commandes | corrigé : la commande sous « Les inventaires » compte toute la batterie (257) ; des 77 suites de cette recherche, son premier motif en manquait 6, dont une seule ouvre un écran touché, `test-le-client-s-est-trompe-e2e` (`${BASE}/chantiers/…/export`, rejouée verte dans la passe des 11) ; dans les cinq autres, le mot n'est pas une adresse touchée (un tiroir à fermer, une route d'API) ; la batterie les joue toutes |
| le jour en temps universel dans les scripts (`grep -n "toISOString().slice(0, 10)" scripts/*.mts scripts/*.mjs`) | 12. deux captures datées en temps universel, que la garde ne lisait pas | corrigé, et cherché dans tous les scripts : dix-sept fichiers (le tableau des points), la garde durcie ; `npx tsx scripts/test-jour-du-patron.ts` : 3 échecs qui nomment les fichiers avant les corrections, 0 après |
| la lecture d'une quantité (`prestation-structuree.ts:130`) | 13. « - 5 » se lisait 5 | corrigé ; cas neuf de `test-prestation-structuree` |

## La mesure

- trouvé par la revue : 28 (la première : 15, dont 13 corrigées et 2
  écartées avec leur raison, toutes deux corrigées à la réouverture ; celle de
  la réouverture : 13, toutes corrigées)
- trouvé par le patron après livraison : 0
- trouvé par la session après la revue, en complétant ce document : 5 (les
  deux de l'écran d'import corrigés, les trois autres écrans laissés à sa
  décision, puis corrigés à la réouverture) ; après la revue de la
  réouverture, en cherchant le même défaut : les vingt et une lectures
  d'instants de `src`, les tables des mois abrégés, les dix-sept suites et
  scripts, et la suite mal posée de la passe navigateur
