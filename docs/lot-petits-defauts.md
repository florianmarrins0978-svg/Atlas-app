# Les petits défauts relevés, et le crayon sur « Remplir la facture »

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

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
| 1. le contrat dit « 1 factures » | corrigé : « 1 facture » ; les phrases de facturation vivent dans `facturesDuContrat`, et l'accord d'un compte passe par la règle unique `nombreAccorde`, que le papier du contrat emploie aussi (il imprimait « 1 mensualités », trouvaille 3 de la revue) | `src/lib/contrats-entretien.ts:168`, `:177` ; `src/lib/accord.ts` ; `ContratClient.tsx:684`, `:691` ; `src/server/pdf/contrat-pdf.ts:71-72` ; `test-contrats-entretien`, `test-contrat-signe-pdf` cas C, `test-petits-defauts-e2e` cas 3, `test-accord` |
| 2. l'écran Prix refuse « -50 » par « n'est pas un montant » | corrigé : « Un montant ne se tape pas en négatif : retirez plutôt la ligne avec sa croix. », la phrase du devis et de la facture | `src/lib/montant-ecrivable.ts:70` (`montantEcrivable(saisi, ou)` lit par `lireLeNombreTape`, et compte les décimales tapées, `src/lib/chiffre-saisi.ts:48`) ; `test-case-du-prix`, `test-montant-ecrivable`, `test-case-du-prix-e2e`, `test-prix-negatif-partout-e2e` |
| 3. la base n'interdit pas un total d'achat négatif | corrigé : un déclencheur refuse l'écriture d'un total négatif (23514) ; un ancien achat négatif se complète et se retire encore | `drizzle/0240_total_d_un_achat_jamais_negatif.sql` ; `test-petits-defauts-db` (la 0240 jouée sur une table habitée, puis rejouée) |
| 4. un taux de ticket « 1000 » fait tomber l'enregistrement | corrigé : « « 1000 » est trop grand. », le bouton s'éteint, la case reprend son taux ; l'action refuse aussi | `src/lib/achat-tva.ts:94` (`tauxSaisi`), `src/lib/reduction-devis.ts:101` (`TAUX_TVA_MAXIMAL`) ; `src/app/termines/tva/actions.ts:70` ; `test-achat-tva`, `test-petits-defauts-db`, `test-petits-defauts-e2e` cas 4 |
| 5. « -5 » devient 5 dans la feuille de main d'œuvre | corrigé : pendant la frappe, « Écrivez une quantité au-dessus de zéro. » et le bouton éteint ; la case quittée reprend sa valeur et dit « Une quantité ne se tape pas en négatif. » (`useCaseQuiRefuse`, comme le jour par homme) ; « 1/2 » ne vaut plus 12. La carte de la dictée, qui partage la case (`SaQuantite`), fait de même, et son « Continuer » s'éteint au geste qui quitte la case sur un refus. Ce qu'une quantité peut valoir s'écrit une fois (`quantiteAdmise`), pour la case, le calcul et le serveur | `src/lib/feuille-main-oeuvre.ts:374` (`quantiteAdmise`), `lireLaQuantiteTapee`, `quantiteDuPartenaire:266` ; `src/server/chiffrage/main-oeuvre-choisie.ts:61` ; `FeuilleMainDoeuvre.tsx`, `MainOeuvreDeLaDictee.tsx`, `DevisDepuisDictee.tsx:633`, `PartenairesDeLaMainOeuvre.tsx` ; `test-feuille-main-oeuvre`, `test-main-oeuvre-partenaire-db`, `test-feuille-main-oeuvre-e2e`, `test-mo-dictee-partenaire-e2e` |
| 6. la description quittée juste après un prix refusé renvoie ce prix | corrigé : la sortie d'une case n'envoie qu'elle-même | `DevisCompletClient.tsx`, `persisterLigne` (l'envoi, et `reprendreRappel`) ; `test-petits-defauts-e2e` cas 6 (réseau ralenti d'une seconde et demie) |
| 7. la ligne vide déjà en base ne dit rien de « abc » | corrigé, sur le devis ET sur la facture : les deux questions de la ligne ouverte ne valent que tant qu'elle n'est pas née | `DevisCompletClient.tsx:968`, `TravauxSupplementairesClient.tsx:572` ; `test-petits-defauts-e2e` cas 2 et 7 |
| trouvé en lisant : « abc » ou « 12/03 » dans le prix d'une ligne enregistrée du devis s'écrivait 0 € sans un mot | corrigé : `normaliser` rend le texte tapé, le dépôt le lit et refuse en le disant | `src/app/chantiers/[id]/devis-complet/ChampsDuDevis.tsx:37` ; `test-petits-defauts-e2e` cas 5, `test-chiffre-saisi` |
| trouvé en lisant : sur la ligne ouverte déjà née, effacer la description ne s'écrivait plus (le PDF gardait l'ancienne) | corrigé, devis et facture, par la même garde que le point 7 | `test-petits-defauts-e2e` cas 2 et 7 (la description effacée relue en base) |
| trouvé après la revue, en complétant ce document : l'écran d'import d'un tableau disait aussi « Et 1 autres clients, 1 pièces. » (au-delà des trente clients montrés) et « Ces 1 pièces sont déjà dans Cause » (une ligne rangée deux fois) | corrigé, comme « 1 ligne lue » sur le même écran | `src/app/clients/importer/ImporterTableau.tsx:176`, `:199`, `:370` ; `test-importer-pieces-e2e`, deux cas neufs, vus rouges sur le serveur bâti avant (« Ces 1 pièces sont déjà dans Cause », « autres clients ») |
| sa consigne « Corrige les défauts avant de lance des batterie » : les trois écrans laissés à sa décision | corrigés : « 1 ligne lue, 1 reconnue » (l'arrosage depuis un devis), « 1 ligne » (l'aperçu du fichier des écritures), « pour 1 voie » (la nourrice) | `src/app/paysage/arrosage/DepuisUnDevis.tsx:176`, `src/app/termines/comptable/apercu/ApercuDuDossier.tsx:181`, `src/app/paysage/arrosage/NourriceEclatee.tsx:91` ; `test-accord` |
| le même défaut ailleurs, cherché dans tout `src` (les inventaires) : « 1 …s » dans une phrase | corrigés : « Paiement à 1 jours » (les conditions du devis, et leur résumé), « 1 photos au plus à la fois », « La nourrice 1 voies » et « 1 électrovannes sur le devis, donc 1 réseaux », « 1,50 € dus », « 1,50 € prévus », « 1,50 € notés sur la facture », « Les 1,50 € en trop restent à régler », « 1 hommes pendant 1.5 jours » (la proposition de prix : aussi le point anglais), « porte 1.5 sacs » (la quantité commerciale : aussi le point anglais), « 1.5 sacs » d'un ajout dicté | `src/lib/conditions-documents.ts:239`, `src/lib/resume-devis-et-factures.ts:52`, `src/lib/photos-plafonds.ts:78-79`, `src/lib/arrosage/devis-du-plan.ts:121-122`, `src/lib/ligne-du-client.ts:30`, `src/lib/termines-par-mois.ts:489`, `src/lib/rapprochement-bancaire.ts:198` (`phraseDuPaiementNote`, la phrase que la banque et le comptable écrivaient chacun), `src/app/reponses-virements.ts:73`, `src/server/chiffrage/proposition-prix.ts:720`, `src/lib/quantite-commerciale.ts:136`, `src/server/chiffrage/ajouts-dictes.ts:118` ; `test-accord` (7 rouges sur le code d'avant, de « Paiement à 1 jours » à « Le 1,50 € en trop »), `test-termines-par-mois` (« 1,50 € prévus »), `test-main-oeuvre-dictee-db` (« deux hommes et un apprenti ») ; `phraseDuPaiementNote` et `phraseDuTropPercu` (`rapprochement-bancaire.ts:198`, `:210`) sont neuves, la banque et le comptable écrivant chacun la leur |
| une seule règle d'accord : le pluriel commence à deux (« 1,5 jour ») | fait : `motAccorde` et `nombreAccorde` ; les cinq copies et `compteDuContrat` passent par elle, et deux copies accordaient « 1,5 jours » (`n > 1`) | `src/lib/accord.ts` ; 44 appels (`grep -rnE "\b(nombreAccorde\|motAccorde)\(" src \| grep -v "^src/lib/accord.ts" \| wc -l`) ; `test-accord`, dont une garde qui refuse une sixième copie |
| « du 1 au 5 mars » dans les absences (trouvaille 15 de la revue), et le même défaut partout | corrigé à la racine : une date en lettres s'écrit par `src/lib/jour.ts` seul, qui porte la seule table des mois (`MOIS_LONGS`) et le « 1er » (`quantieme`, privée). Dix-neuf écritures par le navigateur (`toLocaleDateString`, qui ne connaît pas l'ordinal) et cinq recompositions à la main y passent ; dix tables des mois et huit copies du quantième sont retirées ; « du … au … » (`duJourAuJour` : une absence, la semaine du planning), le titre d'un mois (`moisEtAnnee`, `moisEnTitre` : neuf écritures), le nom d'un mois (`moisDuJour`) et « 1er trimestre » (`rangDuTrimestre`) s'écrivent une fois | `src/lib/jour.ts:17`, `:46`, `:264`, `:275`, `:282`, `:326` ; `src/lib/periode.ts:105` ; `test-premier-du-mois` (15 rouges sur le code d'avant : 9 portes, 6 gardes de lecture du code ; la septième garde, la lecture de la table par une date, est venue ensuite, rouge sur le code de la réouverture), `test-absences-equipe` (3), `test-jours-feries` (« Le 1ᵉʳ mai »), `test-abonnements` (« 1 janvier 2026 ») |
| trouvé en écrivant ce document : quatre dates écrivaient encore « 1 » pour le premier du mois | corrigés : « Aucune fiche signée le 1 septembre 2026 » (`titreDeLaPeriode`), « 1 août » lu à voix haute dans le calendrier de l'envoi (`MoisCharge.tsx`), « Facturé le 1 août » et la date d'un chantier « 1 août » dans les terminés (`moisSeul`, retirée : c'était une copie de `moisDuJour`, comme deux autres lectures de la table par une date) | `src/lib/periode.ts:79`, `src/components/atlas/MoisCharge.tsx:657`, `src/lib/termines-par-mois.ts:410`, `:493`, `src/lib/dates-du-mois.ts:60`, `src/app/planning/DatesDuMois.tsx:112` ; `test-premier-du-mois`, `test-termines-par-mois` (3 rouges avant, dont deux sur le code de la réouverture) |
| trouvé en écrivant ce document : Mon année comptait le mois en cours par son quantième | corrigé : le mois en cours porte son jour (`MoisCompare.jusquAu`, un `JourIso`), écrit par `jourEtMois` | `src/lib/mon-annee.ts:146`, `:175` ; `test-mon-annee` (rouge avant : `jusquAu: 8`) |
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
| trouvé en cherchant le même défaut : trois tables des mois abrégés (abonnement, documents du client, période de TVA), et un homonyme `moisAbrege` | corrigé : une seule table, `MOIS_ABREGES` de `jour.ts` ; `moisAbrege` d'`abonnements.ts` retirée | `src/lib/jour.ts:147` ; `test-premier-du-mois` (« une seule table des mois abrégés », rouge avant) |
| trouvé en durcissant la garde (le même défaut que la trouvaille 12, cherché dans tous les scripts) : dix-sept suites et scripts comptaient encore un jour depuis l'instant, en temps universel, sous des écritures que la garde ne reconnaissait pas | corrigé : six jours nés de `new Date()` ou de `Date.now()` (`test-absence-equipe-e2e`, `test-avoir-et-non-payee-e2e`, `test-equipes-par-jour-e2e`, `test-le-client-s-est-trompe-e2e`, `test-planning-e2e`, `capture-reste-equipes.mts`) partent de `jourDuPatron` ; deux lecteurs à soi en UTC (`jourIso` de `test-apprentie-ecole-e2e`, `jour` de `test-acces-comptable`, qui passait à la règle un autre lecteur que l'écran) laissent la place à `jourIso` ; un instant passé en paramètre (`creer-chantiers-test-trajets.mts`) et un horodatage de commit (`compter-heures.mjs`) se lisent par `jourIso` ; vingt fenêtres `versJourIso(ajouterJours(maintenant, n))` de sept fichiers deviennent `jourDuPatron(-n)`. La garde suit désormais la variable née de l'instant jusqu'à sa coupe, compte les coupes des scripts une à une comme celles de `src`, et refuse dans les scripts une fenêtre partie de l'instant | `scripts/test-jour-du-patron.ts` (rouge avant : 3 échecs, ces dix-sept fichiers nommés) ; `test-acces-comptable` 22 sur 22 ; `compter-heures.mjs` rend la même sortie qu'avant ; les suites navigateur touchées rejouées (les chiffres des contrôles) |
| trouvé par la passe navigateur : `test-travaux-a-faire-e2e` prenait un chantier dont le devis ne porte que la main d'œuvre, et attendait « 2 travai… » quand l'écran dit « 2 travaux » | la suite était mal posée : le chantier se choisit par la règle de l'écran (`tachesDuDevis` sur le dernier devis envoyé), et le compte attendu passe par `nombreAccorde` | `scripts/test-travaux-a-faire-e2e.ts` ; rejouée seule : 13 cas verts |
| trouvé par les suites de la réouverture : « Quatre sacs de ciment » sorti à un sac | le test était mal posé : il dictait les sacs comme une ligne de travail, qui porte sa propre quantité (« 1 » au forfait), quand la dictée les range dans le matériel, compté par son libellé (`brouillon-service.ts:234`). Le cas passe par le matériel, vu rouge sur le code d'avant (l'ancienne `quantiteDictee` ne connaissait que deux et trois) ; le repli sur le libellé d'une ligne de travail n'était jamais atteint (toute ligne proposée porte sa quantité en chiffres) : retiré | `src/server/chiffrage/proposition-prix.ts:1710` ; `test-main-oeuvre-dictee-db`, et les huit autres suites de la proposition de prix |
| trouvé par la batterie : sur l'écran Prix, une case quittée enregistrait l'état du dernier rendu, qui peut avoir une frappe de retard (`onBlur={valider}`, venu du lot du prix négatif) | corrigé : `valider` reçoit la valeur que porte le champ, à la sortie et à Entrée ; la fiche du mode d'emploi suit le code | `src/app/reglages/prix/GrillesPrixClient.tsx:586` ; `test-valeur-du-champ` et `test-mode-emploi`, rouges dans la batterie, verts après |
| sa décision du 20 décembre 2026 (« 1 le 2eme ») : « 1ᵉʳ » partout | fait à la racine : le rang s'écrit une fois, `rangEcrit`, pour le premier du mois (« 1ᵉʳ août »), le trimestre (« 1ᵉʳ trimestre », « 3ᵉ trimestre » : `rangDuTrimestre`, descendue de `src/server/trimestre.ts` à `src/lib/periode.ts`) et le jour d'une proposition au client (« 1ᵉʳ jour », « 2ᵉ jour ») ; les libellés fixes suivent (« le 1ᵉʳ de chaque mois », « en vigueur depuis le 1ᵉʳ mars 2022 », « du 1ᵉʳ janvier au 31 mars »). Le papier écrit « 1er » : aucune des 51 polices embarquées n'a « ᵉ » ni « ʳ » (`@cantoo/fontkit`, `hasGlyphForCodePoint`) ; `pourLePapier` les rend en lettres (`EXPOSANTS`), et les cinq PDF qui embarquent Inter sans lui (fiche de sécurité, mise en demeure, attestations fiscale et comptable, jours travaillés) passent par `policeSansExposants`, qui convertit à l'entrée de la police : Inter leur garde « ≤ » et « œ » | `src/lib/jour.ts:31` ; `src/lib/periode.ts:105` ; `src/lib/texte-pdf.ts:72`, `src/server/pdf/polices-embarquees.ts:127` ; `src/app/chantiers/[id]/export/EnvoiAuClient.tsx:101` ; `test-premier-du-mois` (deux gardes neuves, rouges sur le code d'avant : la copie du rang `i === 0 ? "er" : "e"` de l'envoi au client, et un « 1er » dans un texte du code) ; 27 suites adaptées à sa décision (`CLAUDE.md` §5 bis : le libellé change, la suite suit) |
| trouvé en appliquant sa décision : les jours travaillés écrivaient « Du 20 au 20 décembre » le jour même de l'inscription, et Mon année « Du 1er au 1er décembre » le premier du mois | corrigé : les deux périodes passent par `duJourAuJour` (« Le 20 décembre », « Le 1ᵉʳ décembre ») ; Mon année par `duPremierAu`, neuve, qui retire les deux « Du 1er au » écrits à la main dans l'écran | `src/lib/jours-travailles.ts:324`, `src/lib/mon-annee.ts:188`, `src/app/reglages/mon-annee/MonAnnee.tsx` ; `test-jours-travailles` (cas neuf, rouge sur le code d'avant), `test-mon-annee` (cas neuf) |
| trouvé en cherchant ce que la décision casse : le nom de secours d'un fichier téléchargé (l'en-tête en ASCII) retirait les exposants comme des accents : « Client, 1 octobre 2026.zip » | corrigé : la décomposition de compatibilité (NFKD) rend « 1er » | `src/lib/remise-de-fichier.ts:105` ; `test-remise-de-fichier` (cas neuf, rouge avant) |
| trouvé en vérifiant les chiffres de ce document : la période d'un dossier justifié se recomposait quatorze fois (`Du ${jourDeLettre(du)} au ${jourDeLettre(au)}`), à côté de `periodeDuDossier` qui l'écrivait déjà, et un dossier d'un seul jour s'y lisait « du 1ᵉʳ décembre 2026 au 1ᵉʳ décembre 2026 » : rien ne refuse un arrêt le lendemain du précédent (`refusDArret`) | corrigé à la racine : `duJourAuJourEnEntier` (`jour.ts`) écrit la période une fois, et « du 1ᵉʳ décembre 2026 » pour un seul jour (le « du » garde le sens : « le dossier du 1ᵉʳ décembre » ; « le dossier justifié le 1ᵉʳ décembre » se lirait comme le jour où on l'a justifié). `periodeDuDossier` et `periodeEnLettres` (le contrat) passent par elle ; les écrans, les courriels, le PDF du comptable et l'arrêt du dossier passent par elles. Les deux périodes sans année (le PDF du dossier, la ligne de l'année du comptable) passent par `duJourAuJour` : « du 1ᵉʳ au 30 novembre » (le mois une fois, la règle de l'appli), « le 1ᵉʳ décembre » pour un jour | `src/lib/jour.ts:349` ; `src/lib/acces-comptable.ts:128` ; `src/lib/contrats-entretien.ts:94` ; `src/lib/attestation-comptable.ts`, `src/lib/retour-comptable.ts`, `src/server/pdf/dossier-comptable-pdf.ts:266`, `src/app/termines/comptable/ArretDuDossier.tsx:117`, `src/app/termines/comptable/page.tsx:142` ; `test-premier-du-mois` (cas neuf : « Du 1ᵉʳ décembre 2026 » ; garde neuve, ci-dessous) ; `test-pour-mon-comptable-e2e`, adaptée : son relevé ne commence qu'aujourd'hui, et la ligne de l'année se lit « 2026, le 20 décembre », là où elle se lisait « du 20 décembre au 20 décembre » (rouge à la passe navigateur : le changement voulu) |
| trouvé en cherchant le même défaut : la fiche d'un client écrivait « 1 déc. 2026 » (son `jourCourt`, avec sa propre écriture du jour, que l'assistant reprenait aussi) ; neuf « 20/12/2026 » se recomposaient dans huit fichiers à côté de `jourNumerique`, dont une copie du même nom dans le PDF du contrat ; trois « 05/10 », dont un second `jourCourt` dans l'attestation du comptable ; l'écran des fournisseurs lisait le jour d'un instant par sa propre locale | corrigé : `dateAbregee` (« 1ᵉʳ déc. 2026 », `jour.ts`) remplace le `jourCourt` des documents du client ; `jourEtMoisEnChiffres` (« 05/10 ») celui de l'attestation et les deux autres ; `jourCourt` de `jour.ts` passe par les deux écritures en chiffres ; les neuf copies passent par `jourNumerique`, le jour de l'instant par `jourIso`. `jourCourt` n'a plus qu'un sens | `src/lib/jour.ts:190`, `:249`, `:376` ; `src/lib/documents-du-client.ts`, `src/server/repositories/fiche-client.ts`, `src/lib/pieces-de-l-assistant.ts`, `src/app/clients/[id]/page.tsx`, `src/app/clients/importer/ImporterTableau.tsx` ; `test-documents-du-client` (« 1ᵉʳ déc. 2026 »), `test-premier-du-mois` (garde « aucune date ne se recompose hors de jour.ts », rouge sur le code d'avant : cinq copies nommées), `test-pas-de-doublon` (la dette baissée : `jourCourt` et `jourNumerique` retirés de `scripts/_doublons.mjs`) |
| trouvé en regardant l'écran : sur la fiche d'un client, une pièce importée dont le numéro n'a pas été lu portait son jour en titre ET dessous (« Taille de haie », puis « 1ᵉʳ déc. 2026, 1ᵉʳ déc. 2026 »), et la loupe laissait « Devis du » en suspens sous une pièce sans ligne grise | corrigé à la source : la pièce ne redit plus son jour en précision quand il lui sert de titre ; `lignesDeLaPiece` dit « du » quand la ligne grise commence par le jour (celui d'une fiche, ou d'une pièce sans numéro), et le mot seul quand il n'y a pas de ligne grise. Défaut d'avant le lot | `src/server/repositories/fiche-client.ts:171`, `src/lib/documents-du-client.ts:340` ; `test-pieces-importees-db` (cas neuf, rouge avant : « le jour se redit sous le titre »), `test-documents-du-client` (deux cas neufs, rouges avant : « Devis 1ᵉʳ déc. 2026 », « Devis du ») |
| trouvé en cherchant ce que la décision casse : dans la loupe d'un client, « 1er octobre » tapé ne trouvait plus la fiche d'entretien du 1ᵉʳ octobre, ni un chantier nommé « Chantier du 1ᵉʳ août » ; le mode d'emploi lisait « 1ᵉʳ janvier » comme « 1 janvier ». Les normalisations retiraient les accents (NFD) sans replier les lettres en exposant | corrigé à la racine : la normalisation de recherche (et son double caractère par caractère, pour le surlignage) et celle du mode d'emploi passent en NFKD, qui rend « 1er ». Aucune de ces clés n'est gardée en base : chaque comparaison normalise ses deux côtés au moment même | `src/lib/recherche-client.ts:38`, `:88`, `:62` (`normaliserEnMots`, que le mode d'emploi emploie) ; `test-premier-du-mois` (cas neuf, rouge avant), `test-recherche-client`, `test-recherche-piece`, `test-mode-emploi` |

| sa décision 2 (« Compte deux jours ») : « 2 à 3 jours » | rien à changer au calcul : le prix comptait déjà le bas, le planning réserve le haut. Le commentaire qui renvoyait la question à sa décision la cite désormais | `src/lib/disponibilites.ts` (`joursDictes`) ; `test-creneaux` (cas neuf : 2 jours au prix, 3 au planning) |
| sa décision 3 : une semaine fait 5 jours, « quinze jours » en fait 10, « N jours de travail » en fait N | fait à la racine. La lecture unique de la durée connaît la semaine (`JOURS_PAR_SEMAINE`, cinq : le calendrier de l'appli travaille du lundi au vendredi, `jourOuvre`) : « 3 semaines » comptait 0 jour au prix et ne réservait rien, il en compte 15 et réserve trois semaines ; « 2 à 3 semaines », 10 au prix et 15 au planning. « Quinze jours » se résout là où la parole entre (`dureeDite`) : la sortie du modèle, la lecture mot à mot, la durée que l'assistant propose ; il devient « 2 semaines ». Pas à la relecture : la molette écrit « 15 jours » pour quinze jours de travail, et ses chantiers déjà posés changeraient de durée en silence. « De travail » fait désormais partie de la durée lue mot à mot (il restait en prestation). Dans une fourchette, « 10 à 15 jours » garde ses jours. La consigne du modèle lui demande de recopier la durée avec ses mots. Après la revue : une quinzaine vaut dix jours ; une fourchette se lit quel que soit son lien (« deux ou trois jours » : deux au prix ; « entre 10 et 15 jours » : dix au prix, quinze au planning) ; la case « Durée » du brouillon est une entrée de ses mots | `src/lib/disponibilites.ts` (`JOURS_PAR_SEMAINE`, `UNITE_DITE`, `LIEN_DE_FOURCHETTE`, `DE_TRAVAIL`, `dureeDite`, `dureeDictee`) ; `src/server/orchestrateur/analyse-demande.ts` (`REGEX_DUREE`, `dureeTexte`) ; `src/server/ai/services/extraction-service.ts` (la sortie du modèle, la consigne) ; `src/app/chantiers/[id]/informations/actions.ts` (`modifier_duree`) ; `test-creneaux` (cas neuf, rouge avant), `test-lecture-dictee` (cinq cas neufs par `extraire` et `lireLitteralement`, trois rouges avant), `test-ia-03-propositions` (cas neuf par `appliquerPropositionsAction`, vu rouge sans la correction de l'action) |
| sa décision 4 (« corrigé maintenant ») : les suites qui laissent des salariés | fait : une seule façon de poser l'effectif d'une suite, `poserEffectif`, qui rend les deux compteurs et chaque ligne de salarié telle qu'elle l'a trouvée (après la revue : toutes, sans liste à déclarer, et sur chaque chemin de sortie). Onze suites y passent : les cinq qui ne rendaient rien, les deux qui rendaient le nombre d'équipes à la place, les trois qui rendaient juste chacune à sa façon (leurs copies retirées), et celle de la poignée | `scripts/_effectif-e2e.ts` ; les onze suites (« Les inventaires ») ; la passe navigateur des écrans qui dépendent des salariés (« Les chiffres des contrôles ») |
| trouvé en corrigeant la décision 4 : `test-ligne-planning-e2e` cochait le salarié de rang 1 sans le poser, et quatre suites laissaient leurs salariés nommés (Paul, Julien, Antoine, Malik) | corrigé : la ligne du planning pose son salarié ; les noms sont rendus avec l'effectif (`nommes`). Aucune suite n'attend le nom de repli d'un salarié (``grep -ln "Salarié 1\|Salarié 2\|Équipe A" scripts/*-e2e.ts`` : deux fichiers, des commentaires seulement) | `scripts/test-ligne-planning-e2e.ts` ; `scripts/_effectif-e2e.ts` |
| trouvé par la passe de ce lot : `test-fiche-securite-e2e` rouge derrière `test-equipes-par-jour-e2e` | corrigé à la racine : un chantier se date dans les suites par une seule aide, `daterLeChantier`, qui efface ses créneaux posés avec la date, comme le retrait du planning de l'appli. Trois suites déplaçaient par sa seule date un chantier qu'elles n'avaient pas créé (`fiche-securite`, `travaux-a-faire`, `travaux-a-la-main`, qui le rendait aussi « Sans date » en lui laissant ses créneaux) ; deux déplacements de `test-planning-e2e` de même ; six retraits et deux déplacements écrivaient déjà les deux à la main, chacun à sa façon, et passent par l'aide. Rejouée, la paire a montré la seconde moitié : « Huit jours » arrivait bien à aujourd'hui, avec ses huit jours, et la fiche du jour portait six fiches de sécurité où la suite en attendait une. L'aide écrit donc aussi le départ et la durée du bloc quand la suite en dépend (`pose`) : un chantier d'une journée pour les trois suites qui prennent celui d'une autre, et les deux décors qui les écrivaient à côté (`poser-une-date`, le voisin du planning) | `scripts/_dater-chantier-e2e.ts` ; la paire rouge avant, verte après (« Les chiffres des contrôles ») |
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
- Pour sa décision « 1ᵉʳ » (`git diff 0fa1a17ab -- src`) : le quantième et
  `leJour` de `jours-travailles.ts` ; `jourEnMots` et `jourComplet` de
  `pour-mon-comptable.ts`, copies de `jourEtMois` et `jourDeLettre` (53 appels,
  dans 15 fichiers, repassés par `jour.ts`) ; `rangDuTrimestre` de
  `src/server/trimestre.ts`, qui écrivait son rang à part ; les quatre
  `papier()` des PDF (jours travaillés, attestations fiscale et comptable,
  dossier comptable), chacun sa conversion des exposants
  (``git grep -nE 'function papier\(' 0fa1a17ab -- src/server/pdf`` : 4) ; le rang à soi de
  l'envoi au client (`i === 0 ? "er" : "e"`) ; les deux « Du 1er au » de
  `MonAnnee.tsx` ; dans `test-premier-du-mois`, l'exception `A_SA_DECISION`
  et celle de `trimestre.ts`.
- Pour le même défaut cherché ensuite : les quatorze recompositions de la
  période d'un dossier ou d'un contrat ; les deux « du ${jourEtMois(…)} au »
  du PDF du dossier et de l'écran du comptable ; le `jourCourt` des documents
  du client (et son « 1 déc. ») et celui de l'attestation du comptable ;
  `jjmm` et `jjmmaaaa` du PDF du dossier ; les neuf copies de `jourNumerique`
  (`jour`, `jourFr`, deux `jourFrancais`, la `jourNumerique` locale du PDF du
  contrat, deux `reverse().join("/")`, la composition de la page du
  comptable) ; `jourDe` de l'écran des fournisseurs, copie de `jourIso` ; deux
  imports de `jour.ts` que la fusion de `jourEnMots` avait doublés ; dans
  `scripts/_doublons.mjs`, les dettes `jourCourt` et `jourNumerique`.
- Pour ce que l'écran a montré ensuite : le jour redit en précision sous le
  titre d'une pièce sans numéro ; le « du » laissé en suspens par la loupe.
- Pour la loupe : rien n'est retiré, la normalisation change de forme (NFD
  devient NFKD) dans les trois fonctions qui comparent ce qu'il tape à ce que
  l'appli écrit ; aucun repli à côté n'existait à retirer.
- Pour la revue de la décision « 1ᵉʳ » (« La revue indépendante ») : `enClair`
  de la TVA en attente ; `carreDeLEcheance` de l'abonnement et les carrés
  recomposés de six écrans (`carreDuJour` des terminés passe par
  `jourEnCarre`) ; `heure()` de la fiche
  de sécurité, `heureDeParis` de son PDF, `heureDeLAtelier` de la banque, et
  trois heures écrites sur place ; la `heureDite` et le `PARIS` de
  `mots-des-dossiers.ts` (descendus dans `jour.ts`) ; la `jourEtMois` locale de
  l'accueil ; les trois copies de `normaliser` « en mots » ; les quarante et une
  copies de la capitale en tête, dont `maj`, trois `majuscule`, trois
  `capitale` et deux `enPhrase` ; le `papier` de l'arrosage ; `droite =
  droite` ; `propre` et `montant` de l'attestation fiscale ; les deux noms de
  fichier écrits à côté de `enTetesDeRemise` ; le jour que la page de la fiche
  d'entretien envoyait à `ouvrirFicheAction` ; les treize façons de trouver
  Chromium écrites dans des scripts (`navigateurPreInstalle`, `pre()`, six
  chemins `chromium-1194` en dur, cinq `/opt/pw-browsers/chromium`) ; le
  commentaire de `test-poignee-ferme-e2e` qui disait l'écran des absences
  « ne dépend d'aucune donnée », faux depuis le 15 août 2026 ; dans
  `_doublons.mjs`, les dettes
  `normaliser` (3) et `jourEtMois` (1), et la dette locale `normaliser` de 6 à
  5.
- Pour ses décisions 2, 3 et 4 : le commentaire de `joursDictes` qui renvoyait
  la fourchette à « sa décision (TODO) » ; les quatre façons de rendre
  l'effectif écrites dans les suites (`apprentie-ecole`, `jours-dans-equipe`,
  `pas-la-ce-jour`, la poignée), remplacées par l'aide ; les deux rendus faux
  (`absence-equipe`, `reste-equipes` remettaient le nombre d'équipes à la place
  des salariés) ; les noms de salariés que quatre suites laissaient ; le
  salarié de rang 1 que `test-ligne-planning-e2e` attendait d'une autre suite.
  Après leur revue : les trois listes du lien d'une fourchette (`dureeDite`,
  `dureeDictee`, `REGEX_DUREE`), la liste des unités et celle de « de travail »
  écrites dans `REGEX_DUREE` ; le paramètre `nommes` de l'aide, son type
  `Salarie` et sa liste de trois colonnes à rendre ; `proposition.dureePrevue &&`
  devant `dureeDite` (elle lit désormais une durée absente).
- Pour la fiche de sécurité : les cinq déplacements par la seule date d'un
  chantier qui pouvait porter des créneaux (`fiche-securite`,
  `travaux-a-faire` deux fois, `travaux-a-la-main` deux fois), trois de
  `test-planning-e2e` (le chantier mis en attente, le retour du samedi, le
  voisin du jour), et les neuf effacements de créneaux écrits à la main avant
  une date (`planning` deux fois, `devis-expire`, `poser-a-sa-place`,
  `bloquer-sans-devis` deux fois, `poser-une-date` deux fois,
  `deplacer-sur-le-calendrier`) ; dans
  `bloquer-sans-devis`, les deux boucles de retrait fondues en une ;
  l'assertion « le décor n'a pas pu poser la date du samedi », que l'aide
  porte pour tous ; les deux écritures du départ et de la durée faites à côté
  de la date (`poser-une-date`, le voisin du planning), que l'aide écrit avec
  elle.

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
- **Gardés, à la réouverture, avec leur raison** : les 117 accords écrits en
  ligne sur un compte entier (`n > 1 ? "s"`) sont justes ; les passer par
  `nombreAccorde` serait un refactoring qu'il n'a pas demandé. Le prix d'une
  durée en fourchette suit le bas, le planning réserve le haut, comme avant :
  le changer est sa décision. `pour-mon-comptable.ts` et
  `jours-travailles.ts` écrivaient « 1ᵉʳ » : laquelle des deux écritures
  garder était sa décision ; il a choisi « 1ᵉʳ » le 20 décembre (ci-dessus).
- **Gardé, avec sa raison : le papier écrit « 1er ».** Aucune police
  embarquée n'a les deux lettres en exposant ; les écrire en petit et
  surélevées sur le papier demanderait de composer chaque date en deux
  morceaux, dans chaque document. Les descriptions des outils de l'assistant
  suivent l'écran (« depuis le 1ᵉʳ janvier »).
- **Gardé, avec sa raison : l'export comptable (FEC, en ISO-8859-15) ne reçoit
  aucune date en lettres** : ses libellés viennent des lignes de banque et
  des pièces (`src/lib/fec-import.ts:211`), et `dossier-du-comptable.ts`
  n'importe de `jour.ts` que `jourNumerique`. Un « 1ᵉʳ » y deviendrait « 1?? ».
- **Gardés, avec leur raison, en cherchant les périodes et les dates en
  chiffres** : « 3 passages du 5 novembre au 26 novembre 2026 » (l'Urssaf,
  `branchement.ts:600`), jamais un seul jour (un passage a sa phrase), et que
  l'Urssaf affiche telle quelle ; son commentaire disait « du 5 au 26
  novembre », corrigé sur le code. Le nom des fichiers du dossier en dates ISO
  (« Dossier justifié du 2026-11-01 au 2026-11-30.pdf ») : un nom qui se range
  dans l'ordre. « Bilan du 1ᵉʳ janv. 2026 au 31 déc. 2026 » (l'assistant) : un
  bilan couvre un exercice, jamais un jour. Le carré d'une échéance
  (`carreDeLEcheance`) lit `MOIS_ABREGES` par le mois de son jour : la seule
  table, le jour écrit seul au-dessus ; `moisAbrege` rend `null` sur une date
  illisible, ce que ce jour (`jourIso` d'un instant) n'est jamais, et passer
  par elle demanderait un `??` qui masque. La fiche d'entretien, gardée ici
  d'abord au jour du téléphone, prend désormais son jour au serveur, dans le
  fuseau du patron (`ouvrirFicheAction`, « La revue de la décision « 1ᵉʳ » »).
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

- **Sans garde qui lise le texte des suites** : neuf suites datent par une
  requête un chantier qu'elles viennent de créer, jamais posé, en même temps
  que le reste de leur décor (les sept de la facture, `ligne-planning`,
  `planning-memoire`), et `test-planning-e2e` date des chantiers « Sans
  date », qui n'ont aucun créneau. C'est juste : sans créneau, la date dit
  tout. Une garde qui interdirait l'écriture de la date refuserait ce code
  juste, et une qui la permettrait laisserait passer le défaut. Ce qui tient
  la règle : l'aide, et son commentaire qui dit quand s'en passer.

### Ce qui reste ouvert, et qui le tranche

- Les achats négatifs déjà enregistrés : lui, depuis l'écran (`TODO.md`).
- Ses trois décisions de la réouverture sont tranchées (« 1ᵉʳ », le bas
  d'une fourchette, la semaine de cinq jours et la quinzaine de dix) et
  appliquées. Ce que le vrai modèle recopie d'une dictée (« quinze jours » ou
  déjà « 15 jours ») : pas vérifiable ICI ; lui, `npm run verifier:ia` sur son
  espace, puis une dictée « quinze jours » qui doit donner deux semaines.
- ~~« Huit jours », qui se dit souvent pour une semaine : lu huit jours de
  travail. Lui : une semaine, ou huit (`TODO.md`, « à lui, 5 »).~~ Tranché
  le 20 décembre 2026, sa réponse : *« Quand il parle de jour c'est des jours
  travaillés donc 8 jours »*. Le calcul ne change pas ; `dureeDite` cite sa
  décision et `test-creneaux` la tient.
- Trois suites prennent encore le dernier chantier créé par une autre
  (`fiche-securite`, `travaux-a-faire`, `travaux-a-la-main`) et le laissent
  à aujourd'hui ou « Sans date ». Elles le déplacent désormais en entier ;
  elles le posent sur une journée, quelle que soit sa durée d'avant. Qu'elles
  dépendent de l'ordre des suites est leur façon d'éprouver le jeu de
  démonstration, gardée.
- Les chantiers déjà enregistrés par une dictée « quinze jours » gardent
  quinze jours : rien ne distingue, en base, la quinzaine dite de quinze jours
  de travail posés à la molette. Lui : les corriger à la main s'il en voit.
- L'affichage de « ᵉʳ » sur son téléphone : les polices de l'appli ne l'ont
  pas, le téléphone prend la sienne. Vu ici sur Chromium ; sur son iPhone, pas
  vérifiable ICI. Lui : un regard sur Réglages, Mon année (« Du 1ᵉʳ au … »).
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
- La seconde batterie entière, après la correction de l'écran Prix et ses
  décisions : lui, son « oui » ; le 20 décembre, il a dit « Ne lance pas de
  batterie » (`verifier-ce-qui-a-bouge` refuse le rattrapage au niveau 3).
  Rien de ce lot n'est donc sur `main`.

## La demande

> Mets le crayon aussi pour remplir la facture. Et fais-moi les petits défauts relevés. Tu me les fais maintenant. Tu me corriges tout ça. Pas de rustine, pas de doublon. Tu vérifies bien tout. C'est rien cassé ailleurs. Et une fois que tout ça, ça sera fait, on jouera une seule batterie pour l'ensemble.

Puis, avant la batterie :

> Corrige les défauts avant de lance des batterie

> Ça doit être une règles ça ! Rajoute la !

Puis, à la première de ses trois questions (« 1er » ou « 1ᵉʳ ») :

> 1 le 2eme

Puis, aux trois autres (le prix d'une fourchette, la semaine et la quinzaine,
les suites qui laissent des salariés) :

> Compte deux jours
> Une semaine c 5 jours et 15 jour ( 2 semaines ) c'est 10 jours
> Mais si il dit 10 jours de travail c'est 10 jours
> 4 corrigé maintenant
> Ne lance pas de batterie

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `{ git diff --name-only a0adb30ee; git ls-files --others --exclude-standard; } \| sort -u \| wc -l` | 51, ce document et sa page compris |
| écrans atteints (toute la branche) | `npm run niveau` | 87 adresses |
| suites navigateur qui posent deux salariés, et ce qu'elles rendent | ``grep -l "nombre_salaries = 2" scripts/*-e2e.ts`` puis ``grep -n 'nombre_salaries = \$' scripts/*-e2e.ts`` | 10 ; 3 rendent leur valeur d'avant (`apprentie-ecole`, `jours-dans-equipe`, `pas-la-ce-jour`), 2 rendent le nombre d'équipes (`absence-equipe:104`, `reste-equipes:56`), 5 ne rendent rien (`equipes-par-jour`, `ligne-planning`, `planning`, `planning-memoire`, `salarie-planning-lecture-seule`) ; `test-poignee-ferme-e2e` pose et rend désormais le sien |
| appels des lectures et règles touchées dans `src` | `git grep -nE "\b(lireLeNombreDeLigne\|lireLeNombreTape\|lireUnMontantAuCentime\|montantEcrivable\|decimalesTapees\|tauxTvaValide\|montantSaisi\|tauxSaisi\|quantiteTapee\|lireLaQuantiteTapee\|quantiteAdmise\|quantiteDuPartenaire\|refusDeLaLigneOuverte\|ligneOuverteAEcrire\|compteDuContrat\|useCaseQuiRefuse)\(" -- src \| grep -v "export function" \| wc -l` | 76, plus 2 de `facturesDuContrat.` |
| écritures de `achats_tva` | `git grep -nE "insert\(achatsTva\)\|update\(achatsTva\)" -- src` | 3 : la création, le retrait (`deleted_at`), la complétion d'un repas |
| écritures d'une ligne du devis depuis l'écran | `git grep -n "majLigneAction(" -- "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` | 2 : `persisterLigne` et `reprendreRappel` |
| appelants de `persisterLigne` sur le devis | `grep -c "persisterLigne(" "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` | 6 lignes, dont la définition : 5 appelants, chacun avec sa case (`frais`), aucun n'envoyait la ligne sans dire quelle case |
| suites base et unitaires qui importent un module touché | `grep -lE "lib/(montant-ecrivable\|reduction-devis\|achat-tva\|feuille-main-oeuvre\|contrats-entretien)\|termines/tva/actions\|devis-complet/(ChampsDuDevis\|actions)\|travaux-supplementaires\|repositories/(achats-tva\|lignes-prix\|factures\|contrats-entretien)\|chiffrage/main-oeuvre-choisie" scripts/*.ts \| grep -v -- "-e2e\." \| wc -l` (les modules du lot, et les dépôts qui lisent par eux ; `grep` et non `git grep`, qui ne voit pas la suite neuve du lot), puis, après la revue, `grep -lE "montant-ecrivable\|chiffre-saisi\|contrats-entretien\|feuille-main-oeuvre\|lire-ticket\|main-oeuvre-choisie\|contrat-pdf\|lignes-prix\|achat-tva\|informations/actions\|reduction-devis\|ajouter_ligne_prix" scripts/*.ts \| grep -v -- "-e2e" \| wc -l` | 138, puis 123 ; ensemble 152, dont 5 aides : 147 suites, toutes jouées, plus `test-ligne-ouverte-devis` et `test-ligne-ouverte-facture` (elles y passent par `ligne-ouverte-devis.ts`) : 149 |
| suites navigateur qui ouvrent un écran touché | `grep -lE 'devis-complet\|travaux-supplementaires\|/contrat\|termines/tva\|/prix\b\|/prix\?\|/prix`\|mo-quantite\|mo-partenaires\|Remplir la facture\|ajouter-travaux-supplementaires' scripts/*-e2e.ts \| wc -l` | 132 ; 45 rejouées à part (la liste ci-dessous), toutes dans la batterie |
| pluriels écrits en JSX sur un compte de liste | `git grep -nE '[^$]\{[^{}]*\.length[^{}]*\} [a-zà-ü]+s\b' -- 'src/*.tsx' \| wc -l` | 11 après la correction (12 avant) : 3 écrans réels laissés à sa décision, 3 maquettes, 5 qui n'écrivent jamais « 1 …s » : un accord déjà écrit (`ImportTarifs.tsx:198`), un mot qui n'est pas un pluriel (« devis », « sous », un style), deux adresses au moins par construction (`ImporterTableau.tsx:598`) |
| à la réouverture, fichiers touchés | `{ git diff --name-only eb2d1159a; git ls-files --others --exclude-standard; } \| sort -u \| wc -l` | 176, ce document et sa page compris, mesuré avant la refusion de `main` (qui ajoute ses six fichiers de planche au compte) ; puis la correction de l'écran Prix : deux fichiers de `src`, et le document du lot du prix négatif avec sa page |
| dates écrites par le navigateur (un jour et son mois) | `git grep -nE 'day: "numeric"\|dateStyle: "(long\|full\|medium)"' -- src ':!src/app/design' \| wc -l` | 19 sur `eb2d1159a`, 0 après |
| tables des mois | `git grep -l '"février"' -- src ':!src/app/design' \| wc -l` | 11 sur `eb2d1159a`, 1 après (`jour.ts`) |
| copies du quantième | `git grep -nE '=== ?1 \? "1er"' -- src ':!src/app/design' \| wc -l` | 10 sur `eb2d1159a`, 2 après (`jour.ts`, et « 1er trimestre » de `trimestre.ts`) |
| lectures de la table par une date | `git grep -nE 'MOIS_LONGS\[\s*Number\(' -- src \| wc -l` | 3 : `moisDuJour`, et les deux fichiers à sa décision (« 1ᵉʳ ») |
| copies de l'accord | `git grep -nE 'const pluriel = \(n: number' -- src \| wc -l` | 5 sur `eb2d1159a`, 0 après ; 44 appels de la règle (`grep -rnE "\b(nombreAccorde\|motAccorde)\(" src \| grep -v "^src/lib/accord.ts" \| wc -l`) |
| accords écrits en ligne | `git grep -nE '> ?1 \? "[a-z]*"' -- src ':!src/app/design' \| wc -l` | 126 sur `eb2d1159a`, 117 après, justes (`n > 1` sur un compte entier) |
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
| à sa décision « 1ᵉʳ » : copies du rang | `git grep -nP '===\s*[01]\s*\?\s*"(1er\|1ᵉʳ\|er\|ᵉʳ)"' -- src ':!src/app/design' \| wc -l` | 5 sur `0fa1a17ab`, 0 après : `rangEcrit` (`jour.ts`) écrit le rang sans ce motif |
| « 1er » dans un texte du code, commentaires exceptés | la garde « aucun « 1er » dans un texte du code » de `npx tsx scripts/test-premier-du-mois.ts`, rejouée sur les fichiers de `0fa1a17ab` | 12 dans 9 fichiers sur `0fa1a17ab`, 0 après |
| polices embarquées qui savent écrire « ᵉ » ou « ʳ » | `hasGlyphForCodePoint(0x1d49)` et `(0x2b3)` de `@cantoo/fontkit` sur `ls src/server/pdf/polices/*.ttf` (51 fichiers) | 0 sur 51 |
| PDF qui embarquent une police sans passer leur texte par le papier | `grep -L "pourLePapier\|texteDuPapier\|composerDocument\|policeSansExposants" $(grep -l "embedFont" src/server/pdf/*.ts)` | 1, `attestation-caisse-pdf.ts`, qui n'imprime aucune date (`grep -n "jour" src/lib/attestation-caisse.ts` : un commentaire) ; cinq passent par `policeSansExposants` (`grep -c "policeSansExposants(" src/server/pdf/*.ts`) |
| suites qui importent, de proche en proche, un fichier de `src` touché par sa décision et par le même défaut ailleurs | le graphe des imports sous ce tableau, sur ``git diff --name-only 0fa1a17ab -- src`` (52 fichiers) | 526 : 189 sans base, 236 avec base, 101 au navigateur ; toutes jouées (« Les chiffres des contrôles ») |
| scripts changés pour sa décision et le même défaut ailleurs | ``git diff --name-only 0fa1a17ab -- scripts \| wc -l`` | 36 fichiers : 27 attentes adaptées à « 1ᵉʳ » (dont « 1ᵉʳ déc. 2026 » de `test-documents-du-client`), 4 gardes ou cas neufs (`test-premier-du-mois`, `test-remise-de-fichier`, `test-jours-travailles`, `test-mon-annee`), 2 pour la fusion de `jourEnMots` (`test-pour-mon-comptable`, `test-dossiers-comptables-e2e`), la dette des doublons (`_doublons.mjs`), `test-pour-mon-comptable-e2e` adaptée à l'année d'un seul jour (« 2026, le 20 décembre »), et `test-pieces-importees-db` (cas neuf : la pièce sans numéro) |
| périodes en lettres recomposées, année comprise | ``git grep -nE '\$?\{(jourDeLettre\|jourComplet)\([^{}]*\)\}\s+au\s+\$?\{(jourDeLettre\|jourComplet)\(' <commit> -- src \| wc -l`` | 14 sur `0fa1a17ab` (le comptable, ses écrans, ses courriels, son PDF, l'arrêt du dossier, le contrat), 1 après (`jour.ts`) |
| périodes en lettres recomposées, sans année | ``git grep -nE 'du \$\{(jourEtMois\|jourEnMots)\([^{}]*\)\} au ' <commit> -- src \| wc -l`` | 3 sur `0fa1a17ab`, 1 après : l'Urssaf, gardée (« Fait autrement ») |
| dates en chiffres recomposées | ``git grep -nE 'slice\(8, ?10\)\}/\$\{\|split\("-"\)\.reverse\(\)\.join\("/"\)' <commit> -- src \| wc -l`` | 11 lignes sur `0fa1a17ab` (huit « 20/12/2026 », trois « 05/10 », et `jjmmaaaa` bâtie sur `jjmm`), 0 après |
| un quantième composé avec un mois tenu dans une variable | ``git grep -nE '\$\{Number\([^{}]*\)\}\s+\$\{' <commit> -- src \| wc -l`` | 1 sur `0fa1a17ab` (« 1 déc. 2026 », `documents-du-client.ts:176`), 0 après |
| suites qui importent un fichier touché par le même défaut ailleurs, de proche en proche | le même graphe, sur les 24 fichiers de cette passe et les 8 qui appellent `jourCourt`, plus les suites qui nomment une des fonctions | 380 : 61 sans base, 233 avec base, 86 au navigateur |
| à la revue de la décision : rangs écrits à la main | ``git grep -nP '\b1re\b\|["\s]2e\s' <commit> -- src ':!src/app/design' \| wc -l`` | 8 lignes sur `0fa1a17ab`, 3 après : deux de ses phrases, citées en commentaire (`FormulaireNouveauChantier.tsx:1427-1428`, `CalendrierPeriodes.tsx:19`) |
| dates et heures écrites par le navigateur ou le serveur | ``git grep -nE 'toLocale(Date\|Time)String\(' <commit> -- src ':!src/app/design' \| wc -l`` ; la garde « aucune date ni heure ne s'écrit par le navigateur » de `test-premier-du-mois`, qui lit aussi `weekday`, `DateTimeFormat` et un quantième recollé | 17 sur `0fa1a17ab`, 0 après ; la garde : 25 endroits, 0 après |
| la capitale en tête recopiée | ``git grep -nE '(charAt\(0\)\|\[0\])\.(toUpperCase\|toLocaleUpperCase)\([^)]*\)\s*\}?\s*(\+\|\$\{)' <commit> -- src ':!src/app/design' ':!src/lib/capitale.ts' \| wc -l`` | 42 sur `0fa1a17ab` (41 copies et `enCapitale` elle-même, alors dans `chantier-etat.ts`), 0 après |
| les fonctions `normaliser` | ``git grep -nE '^(export )?function normaliser\b' <commit> -- src \| wc -l`` | 8 sur `0fa1a17ab`, 5 après : les trois copies de « en mots » retirées ; les cinq qui restent sont des homonymes, une autre règle chacun (la dette des homonymes, `_doublons.mjs`) |
| un nom de fichier écrit hors de `enTetesDeRemise` | ``git grep -n 'filename=' <commit> -- src ':!src/lib/remise-de-fichier.ts' \| wc -l`` | 2 sur `0fa1a17ab`, 0 après |
| un script qui cherche Chromium sans `cheminDuNavigateur()` | ``git grep -lE 'executablePath\|pw-browsers' 0fa1a17ab -- 'scripts/*.ts' 'scripts/*.mts' 'scripts/*.mjs' ':!scripts/_navigateur.mjs' ':!scripts/test-navigateur.ts'``, puis ceux qui ne nomment pas `cheminDuNavigateur` ; après, la garde `npx tsx scripts/test-navigateur.ts`, qui retire les commentaires | 14 sur `0fa1a17ab`, dont un commentaire (`test-session-perimee-e2e.ts:237`, qui passe par `lancerNavigateur`) : 13 ; 0 après |
| suites qui importent, de proche en proche, un fichier touché par la revue | le graphe des imports sur ``{ git diff --name-only HEAD; git ls-files -o --exclude-standard; } \| grep -E '^(src\|scripts)/'`` (171 fichiers, tout ce qui a changé depuis `0fa1a17ab`), plus les suites changées | 561 : 223 sans base (`test-navigateur` en plus), 227 avec base, 111 au navigateur |
| ses décisions 2 et 3 : où ses mots entrent une durée | ``grep -rn "dureeDite(" src \| grep -v "export function"`` | 4 : la sortie du modèle (`extraction-service.ts:317`), la lecture mot à mot (`analyse-demande.ts:192`), la case « Durée » du brouillon (`informations/actions.ts:239`, trouvée par la revue), la durée que l'assistant propose (`informations/actions.ts:478`). La molette n'y passe pas : elle écrit « N jours » pour N jours de travail |
| ses décisions 2 et 3 : qui lit une durée | ``grep -rln "dureeDictee\|joursDictes\|dureeEnDemiJournees\|dureeDite\|UNITE_DITE\|LIEN_DE_FOURCHETTE" src \| wc -l`` | 13 fichiers, tous par `disponibilites.ts` ; l'unité, le lien d'une fourchette et « de travail » ne s'écrivent qu'à un endroit, repris par la lecture mot à mot (``grep -rln "UNITE_DITE\|LIEN_DE_FOURCHETTE\|DE_TRAVAIL" src`` : 2 fichiers) |
| suites sans navigateur qui lisent la durée ou la dictée | ``grep -lE "lib/disponibilites\|orchestrateur/analyse-demande\|services/extraction-service\|informations/actions\|lecture-litterale\|proposition-builder\|chiffrage/(service\|proposition-prix\|main-oeuvre-choisie)\|devis-depuis-dictee\|brouillon-service" scripts/*.ts \| grep -v -- "-e2e" \| grep -v "/_"`` | 74 |
| sa décision 4 : suites qui posent l'effectif par l'aide | ``grep -l "poserEffectif" scripts/test-*.ts \| wc -l`` | 11 |
| sa décision 4 : ce qui écrit encore l'effectif à la main | ``grep -n "UPDATE entreprises SET nombre_" scripts/*.ts`` | 3 : l'aide elle-même (`_effectif-e2e.ts:93`), et deux étapes « aucun salarié » au milieu d'une suite, voulues (`jours-dans-equipe:112`, `pas-la-ce-jour:343`), rendues par l'aide à la fin |
| sa décision 4 : suites qui écrivent des salariés (nom ou ligne) | ``grep -ln "INSERT INTO equipes\|nommerEquipe" scripts/*-e2e.ts`` | 7, toutes par l'aide, qui rend chaque ligne trouvée sans liste à déclarer ; et celles qui en créent par l'appli (une absence notée) : `absence-equipe`, `pas-la-ce-jour`, par l'aide aussi. Les quatre qui ouvrent l'écran Équipe sans l'aide n'écrivent aucun salarié (`acces-salarie`, `essai`, `nouveau-compte`, `roles-facturation`) |
| sa décision 4 : suites navigateur des écrans qui dépendent des salariés | ``{ grep -lE "/planning\|/reglages/equipe\|/reglages/organigramme\|/termines/comptable\|/export\|data-atlas=\"equipe\"\|equipes_du_chantier\|nombre_salaries\|nombre_equipes" scripts/*-e2e.ts; grep -l "poserEffectif" scripts/*-e2e.ts; } \| sort -u \| wc -l`` | 72, dont l'aide : 71 suites ; la seconde passe y ajoute les deux qui lisent une durée à l'écran (`test-informations-e2e`, `test-brouillon-e2e`, trouvées par la revue) : 73 |
| la fiche de sécurité : scripts qui datent un chantier par une requête | ``grep -lzE "UPDATE chantiers[[:space:]]+SET[^\`\"]*date_planifiee" scripts/*.ts scripts/*.mts`` | 21 avant : 3 scripts de capture (hors des suites, non joués, laissés), 9 suites qui datent un chantier neuf dans la requête de leur décor, 3 qui déplaçaient un chantier qu'elles n'avaient pas créé, 5 qui effaçaient ses créneaux à la main avant, `test-planning-e2e` (huit écritures). 15 après : l'aide, les 3 captures, les 9 suites au chantier neuf, `deplacer-sur-le-calendrier` (une pose aux créneaux choisis, écrits avec elle) et `test-planning-e2e` (trois écritures sur des chantiers « Sans date », sans créneau) |
| la fiche de sécurité : suites qui datent par l'aide | ``grep -l "daterLeChantier" scripts/test-*.ts \| wc -l`` | 9 |
| la fiche de sécurité : effacements de créneaux écrits à la main | ``grep -n "DELETE FROM creneaux_chantier" scripts/*.ts \| grep -v _dater`` | 11 avant, 2 après : une demi-journée retirée pour un décor (`bloquer-sans-devis`), et la pose aux créneaux choisis (`deplacer-sur-le-calendrier`) |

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

Les 526 suites qui importent, de proche en proche, un fichier de `src` touché
par le lot depuis `0fa1a17ab` (`jour.ts` y entre presque partout) :

```bash
git diff --name-only 0fa1a17ab -- src > modifies.lst
python3 - modifies.lst <<'EOF'
import os, re, subprocess, sys
fs = [f for f in subprocess.check_output(["git", "ls-files", "src", "scripts"], text=True).split() if re.search(r"\.(ts|tsx|mts|mjs)$", f)]
ens = set(fs); inv = {}
def res(de, spec):
    if spec.startswith("@/"): base = "src/" + spec[2:]
    elif spec.startswith("."): base = os.path.normpath(os.path.join(os.path.dirname(de), spec))
    else: return None
    return next((c for c in [base, base + ".ts", base + ".tsx", base + ".mts", base + ".mjs", base + "/index.ts", base + "/index.tsx"] if c in ens), None)
for f in fs:
    for m in re.finditer(r'''(?:from|import|require)\s*\(?\s*["']([^"']+)["']''', open(f, encoding="utf8").read()):
        r = res(f, m.group(1))
        if r: inv.setdefault(r, set()).add(f)
vus, pile = set(), [l.strip() for l in open(sys.argv[1]) if l.strip() in ens]
while pile:
    for y in inv.get(pile.pop(), ()):
        if y not in vus: vus.add(y); pile.append(y)
print(len([v for v in vus if v.startswith("scripts/test-")]))
EOF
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
| `montantEcrivable(saisi, ou)` lit par `lireLeNombreTape` et compte les décimales tapées (`montant-ecrivable.ts:70`) ; sa lecture d'un `number` retirée | `git grep -n "n'est pas un montant" -- src` : la phrase ne vit plus que dans des commentaires, dont celui de `PrixClient.tsx:185`, remis à jour | `git grep -n "montantEcrivable(" -- src \| grep -v "export function"` : 3, l'écran Prix (2, « sur une ligne ») et l'assistant (`informations/actions.ts:537`, « dans une case »), tous des textes | `test-case-du-prix`, `test-montant-ecrivable`, `test-remediation`, `test-ia-05-catalogue`, `test-ia-06-chiffrage`, `test-case-du-prix-e2e`, `test-prix-e2e`, `test-calcul-prix-e2e`, `test-prix-negatif-partout-e2e` |
| `chiffreCanonique` bâtie sur `nombreEcrit`, que `decimalesTapees` lit aussi (`chiffre-saisi.ts:48`) | une seule normalisation, partagée : aucune seconde lecture ; `git grep -nE "decimalPlaces\(\)" -- src` : 1, `main-oeuvre-dictee.ts:247`, sur un nombre déjà lu, pas un texte tapé | `git grep -n "chiffreCanonique(" -- src \| grep -v "export function" \| wc -l` : 11, sortie inchangée | `test-chiffre-saisi`, `test-montants-tapes-e2e`, et les 149 suites base de l'inventaire |
| le taux d'un ticket par `tauxSaisi`, borné à `TAUX_TVA_MAXIMAL` (`achat-tva.ts:94`, `reduction-devis.ts:101`) | `git grep -n "montantSaisi(" -- src \| grep -v "export function"` : 10, tous des montants (total, TVA) ; `git grep -nE "taux_tva.*numeric\(5, ?2\)" -- drizzle` : 8 colonnes, les taux de ligne bornés par `tauxTvaValide`, qui prend la même constante | `git grep -n "tauxSaisi(" -- src \| grep -v "export function"` : 6, la feuille d'achat (5) et l'action (1) | `test-achat-tva`, `test-achats-tva-repo`, `test-petits-defauts-db`, `test-reduction-devis`, `test-coins-du-ticket-e2e`, `test-tva-calculette-e2e`, `test-autoliquidation-e2e`, `test-tva-non-recuperable-e2e`, `test-achat-hors-periode-e2e` |
| `quantiteTapee` et `lireLaQuantiteTapee` par la lecture commune, bornées ; la case des heures sur `useCaseQuiRefuse` (`SaQuantite`) ; `quantiteAdmise` pour la case, le calcul et le serveur ; « Continuer » de la dictée éteint après un refus (`apresLeRefus`) | `git grep -nE 'replace\(/\[\^(0-9\|\\d)' -- src` : 11 ; restent des lecteurs à soi, hors de ce lot : `devis-du-plan.ts:55` (arrosage, cas 5 de `docs/doublons-et-rustines.md`), `vehicules.ts:180`, `document-vehicule-lu.ts:51` et `MonAnnee.tsx:633` (sa décision : « bénéfice faut pas y toucher ») ; les autres sont des téléphones ou des lectures du modèle | `git grep -n "quantiteTapee(\|lireLaQuantiteTapee\|quantiteAdmise\|SaQuantite\|QUANTITE_MAXIMALE" -- src` : la feuille, la carte de la dictée, et `ligneDuChoix` au serveur ; `git grep -n "useCaseQuiRefuse(" -- src \| grep -v "export function" \| wc -l` : 11 cases, dont une seule passe `apresLeRefus` | `test-feuille-main-oeuvre`, `test-main-oeuvre-partenaire-db`, `test-feuille-main-oeuvre-e2e`, `test-mo-dictee-partenaire-e2e`, `test-main-oeuvre-sur-une-ligne-e2e`, `test-main-oeuvre-barre-e2e`, `test-devis-depuis-dictee-e2e`, `test-questions-chiffrage-e2e`, `test-prix-negatif-partout-e2e` |
| une case du devis n'envoie qu'elle-même, telle que tapée (`persisterLigne`, `normaliser`) | `git grep -n "nombreSaisi(" -- src/app src/components` : 6, tous des calculs d'affichage (totaux, comparaison au prix d'achat), aucun n'écrit ; la facture envoyait déjà la seule case (`majLigneDeFactureAction(factureId, id, frais)`) | `grep -n "persisterLigne(" "src/app/chantiers/[id]/devis-complet/DevisCompletClient.tsx"` : 5 appelants, chacun avec sa case | `test-chiffre-saisi` (adapté à la règle, vu rouge sur l'ancien `normaliser`), `test-devis-repo`, `test-nombres-de-ligne-db`, et les 21 suites navigateur du devis de la liste |
| les questions de la ligne ouverte ne valent que tant qu'elle n'est pas née (`DevisCompletClient.tsx:968`, `TravauxSupplementairesClient.tsx:572`) | `git grep -n "ligneOuverteAEcrire(\|refusDeLaLigneOuverte(" -- src/app` : les deux écrans, tous deux corrigés | `git grep -ln "ligne-ouverte-devis" -- src` : le devis, la facture et leur règle | `test-ligne-ouverte-devis`, `test-ligne-ouverte-facture`, `test-ligne-ouverte-devis-e2e`, `test-ligne-ouverte-facture-e2e`, `test-ligne-perdue-par-chaque-porte-e2e`, `test-petits-defauts-e2e` |
| la migration 0240 : un déclencheur sur `total_ttc` | `git grep -nE "total_ttc" -- drizzle/0036_achats_tva.sql` : la colonne sans contrainte, quand `tva_ticket` et `tva_deductible` en ont une | `git grep -nE "insert\(achatsTva\)\|update\(achatsTva\)" -- src` : 3 écritures ; aucun script n'y écrit un total négatif (`grep -rn "total_ttc" scripts \| grep -- "-[0-9]"`) | `test-petits-defauts-db` (8 cas, dont la 0240 sur un schéma habité puis rejouée), `test-achats-tva-repo`, `test-achat-retenu-db`, `test-achats-autoliquides-db` |
| la lecture IA d'un ticket borne le taux par `TAUX_TVA_MAXIMAL` (`lire-ticket.ts:187`) | `git grep -nE "<= ?100\b" -- src \| wc -l` : 1, `acomptes-devis.ts`, un pourcentage d'acompte | `git grep -ln "ai/services/lire-ticket" -- src` : 1, `termines/tva/actions.ts`, la lecture d'un ticket photographié | `test-lecture-ticket`, `test-coins-du-ticket-e2e` |
| les trois comptes de l'import d'un tableau accordés (`ImporterTableau.tsx:176`, `:199`, `:370`) | `git grep -nE "nombre\([^)]*\)\} [a-zà-ü]+s\b\|\$\{[^}]*\} [a-zà-ü]+s\b" -- src/app/clients/importer/` : le reste s'accorde déjà ; ailleurs, `git grep -nE '[^$]\{[^{}]*\.length[^{}]*\} [a-zà-ü]+s\b' -- 'src/*.tsx'` : trois écrans laissés à sa décision (ci-dessus) | `git grep -ln "ImporterTableau" -- src` : 4, l'écran qui le monte (`ImporterPieces.tsx`), lui-même, et deux renvois écrits (`fiches-mode-emploi/fonctionnement.ts:294`, `ligne-du-client.ts:34`) | `test-importer-pieces-e2e` (deux cas neufs, rouges puis verts) ; une ligne : vue à l'écran, ci-dessous |
| à la réouverture, l'accord par `nombreAccorde` (`src/lib/accord.ts`) | `git grep -nE '> ?1 \? "[a-z]*"' -- src ':!src/app/design' \| wc -l` : 117 accords en ligne sur un compte entier, justes ; les « 1 …s » d'un compte qui peut valoir 1,5 sont passés par la règle | `grep -rnE "\b(nombreAccorde\|motAccorde)\(" src \| grep -v "^src/lib/accord.ts" \| wc -l` : 44 | `test-accord`, `test-contrats-entretien`, `test-contrat-signe-pdf`, `test-termines-par-mois`, `test-ajouts-dictes-db`, `test-main-oeuvre-dictee-db`, `test-importer-pieces-e2e`, et les 237 suites base |
| à la réouverture, une date en lettres par `jour.ts` (`moisDuJour` rend "" sur un mois illisible, comme `moisEtAnnee`) | `git grep -nE 'day: "numeric"\|dateStyle: "(long\|full\|medium)"' -- src ':!src/app/design' \| wc -l` : 0 ; `git grep -nE 'MOIS_LONGS\[\s*Number\(' -- src` : 3, `moisDuJour` et les deux fichiers à sa décision ; les jours d'un calendrier (`CarreDeDate`, `ValiderLesDates.tsx:83`) gardent leur chiffre seul, sous le mois, depuis la revue de la décision par `jourEnCarre` | `git grep -nE "\b(duJourAuJour\|moisEtAnnee\|moisEnTitre\|moisDuJour\|jourEtMois\|numeroDuJour\|jourSansAnnee)\(" -- src \| grep -v "^src/lib/jour.ts" \| wc -l` : 106 | `test-premier-du-mois`, `test-termines-par-mois`, `test-dates-du-mois`, `test-dates-du-mois-db`, `test-mon-annee`, `test-absences-equipe`, `test-jours-feries`, `test-abonnements`, `test-calendrier`, `test-periode`, `test-vehicules`, et les suites navigateur des écrans de dates (111 rejouées) |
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
| `rangEcrit`, et « 1ᵉʳ » au premier du mois (`jour.ts:31`) | `npx tsx scripts/test-premier-du-mois.ts` : 0 copie du rang, 0 « 1er » dans un texte | `grep -rlE "from \"(@/lib/jour\|\./jour\|\.\./jour\|\.\./src/lib/jour)\"" src scripts \| wc -l` : 268 fichiers, recomptés avant le commit (`git grep` en voit 267 : la suite neuve `test-exposants-du-papier` n'est pas encore suivie) ; 526 suites de proche en proche | toutes, dans les listes jouées : 268 sans base et 247 avec base (le graphe et les gardes qui lisent le texte de `src`), puis 61 et 233, puis 38 et 156 ; au navigateur, les 101 du graphe parmi 113 suites jouées (« Les chiffres des contrôles ») |
| le papier : `EXPOSANTS` dans `pourLePapier`, `policeSansExposants` sur les cinq PDF à Inter (`texte-pdf.ts:72`, `polices-embarquees.ts:127`) | les PDF qui embarquent une police sans le papier : 1, sans date (« Les inventaires ») ; les métadonnées d'un PDF (`setTitle`) gardent « 1ᵉʳ » : `pdf-lib` les écrit en UTF-16 | `git grep -n "pourLePapier(\|texteDuPapier(" -- src \| grep -v "export function" \| wc -l` et `grep -c "policeSansExposants(" src/server/pdf/*.ts` | `test-fiche-securite`, `test-attestation-fiscale`, `test-attestation-comptable`, `test-jours-travailles`, `test-dossier-comptable-pdf` (« 1er janvier 2026 au 31 octobre 2026 », lu dans le PDF), `test-polices-documents`, `test-mise-en-demeure`, `test-tous-les-pdf` |
| le nom de secours d'un fichier en NFKD (`remise-de-fichier.ts:105`), et les trois normalisations qui comparent ce qu'il tape à ce que l'appli écrit (`recherche-client.ts:38`, `:88`, et `normaliserEnMots`, `:62`, que le mode d'emploi emploie) | ``git grep -n 'normalize("NFD")' 0fa1a17ab -- src \| wc -l`` : 54 lignes dans 45 fichiers sur `0fa1a17ab` (53 de code et un commentaire), relues avec leurs appelants ; 49 dans 42 fichiers après. Un premier relevé, par le voisinage seul, les avait toutes déclarées sans date : faux pour la loupe (`recherche-piece.ts:74` lui passe `jourDeLettre`), vu en sondant « 1er octobre ». Les 49 qui restent : des noms (clients, fournisseurs, chantiers comparés à un nom de client), des codes (`codeDuTiers`), des clés de rapprochement de la banque, le texte qu'il dicte ou que l'IA rend, les réponses de l'Urssaf, le nom d'une sauvegarde (un jour ISO), la police du papier (`texte-pdf.ts:164`, après `EXPOSANTS`), l'encodage du FEC (`fec-import.ts:414`), qui ne reçoit aucune date en lettres | `git grep -n "enTetesDeRemise(" -- src \| grep -v "export function" \| wc -l` : 28 routes ; ``git grep -n "normaliserPourRecherche(\|normaliserCaractere(" -- src \| grep -v "export function" \| wc -l`` : 26 comparaisons, toutes faites à l'instant, aucune clé gardée en base | `test-remise-de-fichier`, `test-tous-les-pdf`, `test-dossier-du-client`, `test-tout-telecharger-client-e2e` ; pour la loupe, les 216 suites qui importent, de proche en proche, un des cinq fichiers de ces deux corrections (« Les chiffres des contrôles ») |
| les périodes par `duJourAuJour` : `duPremierAu` (Mon année), `resumeDuMois` (jours travaillés) | `git grep -n "Du 1er au" -- src \| wc -l` : 0 ; les « Du ${jourDeLettre(…)} au … » du comptable : la ligne suivante | `git grep -n "duPremierAu(\|resumeDuMois(" -- src \| grep -v "export function"` : l'écran Mon année (2), la page des jours travaillés | `test-mon-annee`, `test-mon-annee-db`, `test-mon-annee-e2e`, `test-jours-travailles`, `test-jours-dans-equipe-e2e` |
| `rangDuTrimestre` descendue à `src/lib/periode.ts` | `git grep -n "function rangDuTrimestre" -- src` : 1 | `git grep -n "rangDuTrimestre(" -- src \| grep -v "export function"` : 3, le comptable, la période de TVA, le relevé | `test-periode-tva`, `test-factures`, `test-pour-mon-comptable`, `test-couches`, `test-periodicite-tva-e2e` |
| la période d'un document par `duJourAuJourEnEntier` (`jour.ts:349`), `periodeDuDossier` et `periodeEnLettres` sur elle ; les deux périodes sans année par `duJourAuJour` (le PDF du dossier, la ligne de l'année du comptable) | les deux premiers inventaires des périodes : 1 et 1 (`jour.ts`, l'Urssaf gardée) ; un dossier d'un jour reste possible (`refusDArret`) | `git grep -n "duJourAuJourEnEntier(\|periodeDuDossier(\|periodeEnLettres(" -- src \| grep -v "export function" \| wc -l` : 21, le comptable (ses écrans, ses courriels, son PDF, l'arrêt), le contrat (l'écran, la page du client, le papier) | `test-premier-du-mois`, `test-acces-comptable`, `test-acces-comptables-db`, `test-attestation-comptable`, `test-attestation-comptable-db`, `test-retour-comptable`, `test-retour-comptable-db`, `test-dossier-comptable-pdf` (« Payées du 1er janvier au 31 octobre », lu dans le PDF), `test-dossiers-comptables-db`, `test-verification-comptable-db`, `test-pour-mon-comptable`, `test-contrats-entretien`, `test-contrats-entretien-db`, `test-contrat-signe-pdf` ; au navigateur les sept suites du comptable et `test-contrat-quitte-e2e` |
| les dates en chiffres et au mois abrégé par `jour.ts` : `dateAbregee`, `jourEtMoisEnChiffres`, `jourNumerique`, `jourCourt` sur les deux premières (`jour.ts:190`, `:249`, `:376`) | les trois derniers inventaires des dates : 0, 0 et 0 ; `git grep -n "function jourCourt" -- src` : 1 | `git grep -n "dateAbregee(\|jourEtMoisEnChiffres(\|jourNumerique(\|jourCourt(" -- src \| grep -v "export function" \| wc -l` : 65, la fiche d'un client, l'import d'un tableau, l'assistant, le comptable, le PDF du contrat et du dossier, la facture de l'abonnement, les fournisseurs, l'arrosage, la TVA | `test-documents-du-client`, `test-pieces-de-l-assistant`, `test-fiche-client-db`, `test-facture-atlas`, `test-devis-fournisseur-lu`, `test-fournisseurs-partenaires-rls`, `test-prix-du-plan`, `test-attestation-comptable`, `test-dossier-comptable-pdf`, `test-contrat-signe-pdf`, `test-pas-de-doublon` ; au navigateur `test-fiche-client-e2e`, `test-fiche-client-un-seul-visage-e2e`, `test-importer-pieces-e2e`, les suites du comptable et de la TVA |
| `jourEnMots` et `jourComplet` fondues dans `jourEtMois` et `jourDeLettre` | `git grep -n "jourEnMots\|jourComplet" -- src scripts \| wc -l` : 0 | ``git grep -n "jourEnMots(\|jourComplet(" 0fa1a17ab -- src \| grep -v "export function" \| grep -vc pour-mon-comptable.ts`` : 50 appels dans 14 fichiers (le comptable, ses écrans, son PDF, l'outil du relevé), et 3 dans le fichier même | `test-pour-mon-comptable`, `test-acces-comptable`, `test-dossiers-comptables-db`, les six suites navigateur du comptable |
| à la revue de la décision : `rangEcrit(n, "feminin")` et `rangDeLaProposition` (`EnvoiAuClient.tsx`) | l'inventaire des rangs écrits à la main, ``git grep -nP '\b1re\b\|["\s]2e\s' -- src ':!src/app/design'`` : 3 lignes, deux phrases de lui citées en commentaire | ``git grep -n "rangEcrit(\|rangDeLaProposition(" -- src \| grep -v "export function" \| wc -l`` : 7 | `test-premier-du-mois`, `test-mode-emploi` (39 sur 39) ; au navigateur, les suites de l'envoi au client parmi les 111 de la revue |
| `duJourAuJourEnEntier(premier, dernier, ecrireLeJour)` : le bilan de l'assistant, la facture de l'abonnement | la garde « aucune date ne se recompose » (`npx tsx scripts/test-premier-du-mois.ts`) : 0 hors de l'Urssaf, gardée | ``git grep -n "duJourAuJourEnEntier(" -- src \| grep -v "export function" \| wc -l`` : 11 | `test-premier-du-mois` (`pieceDuBilan` sur un jour et sur une année), `test-pieces-de-l-assistant`, `test-facture-atlas`, et les suites du comptable |
| `jourDeLaSemaine`, `jourEnCarre`, `heureDite` (`jour.ts`) et `demandeEnregistreeChez` (`arrosage/postes.ts`) | ``git grep -nE 'toLocale(Date\|Time)String\(' -- src ':!src/app/design'`` : 0 ; la garde de `test-premier-du-mois` : 0 | ``git grep -n "jourDeLaSemaine(\|jourEnCarre(\|heureDite(\|demandeEnregistreeChez(" -- src \| grep -v "export function" \| wc -l`` : 27 (l'accueil, la banque, la facture électronique, les retours, les jours travaillés, la validation des dates, l'abonnement, les terminés, la fiche de sécurité et son PDF, la fiche d'un chantier, l'arrosage, la banque en mots, les réglages) | `test-premier-du-mois`, `test-abonnements`, `test-changement-de-formule`, `test-fiche-securite`, `test-fiche-securite-db`, `test-polices-documents`, et les 560 suites du graphe de la revue |
| `enCapitale` descendue dans `src/lib/capitale.ts`, quarante et une copies remplacées | l'inventaire de la capitale (`npx tsx scripts/test-une-seule-capitale.ts`) : 0 | ``grep -rl "enCapitale(" src \| grep -v capitale.ts \| wc -l`` : 43 fichiers, 54 appels | `test-une-seule-capitale`, et les 561 suites du graphe de la revue |
| `normaliserEnMots` (`recherche-client.ts`) à la place de trois `normaliser` | l'inventaire des `normaliser` : 5 homonymes, chacun sa règle | ``git grep -n "normaliserEnMots(" -- src \| grep -v "export function" \| wc -l`` : 7 | `test-mode-emploi`, `test-retouches-devis`, `test-assistant-perimetre`, `test-recherche-client`, `test-premier-du-mois` |
| les devis des fournisseurs et « Mes données » par `enTetesDeRemise` | ``git grep -n 'filename=' -- src ':!src/lib/remise-de-fichier.ts'`` : 0 | ``git grep -n "enTetesDeRemise(" -- src \| grep -v "export function" \| wc -l`` : 30 | `test-remise-de-fichier` (garde neuve) ; au navigateur `test-fournisseurs-devis-e2e`, `test-mes-donnees-e2e` |
| `policeSansExposants` dans `polices-embarquees.ts` ; la trace de l'attestation fiscale par `exposantsEnLettres` | ``grep -L "pourLePapier\|texteDuPapier\|composerDocument\|policeSansExposants" $(grep -l "embedFont" src/server/pdf/*.ts)`` : 1, `attestation-caisse-pdf.ts`, sans date | ``grep -c "policeSansExposants(" src/server/pdf/*.ts`` : cinq PDF, 13 polices | `test-exposants-du-papier` (neuve), `test-attestation-fiscale-pdf` (cas neuf), `test-attestation-comptable`, `test-dossier-comptable-pdf`, `test-fiche-securite`, `test-tous-les-pdf`, `test-polices-documents` |
| `ouvrirFicheAction()` prend le jour du patron (`jourIso`, `paysage/fiche/actions.ts`) ; la page ne l'envoie plus (`OuvrirFiche.tsx`) | ``git grep -nE "jourIso\(new Date\(\)\)" -- 'src/app/**/*.tsx'`` : 41 lignes, des jours pris par un écran pour afficher ou comparer ; trois partent avec un geste, et aucun n'est le même défaut : la date d'un règlement reçu (`ReglementsRecus.tsx:137`) est proposée, il la corrige dans sa case (`:222`) ; « envoyé le » des dates du mois (`DatesDuMois.tsx:102`) et le jour de la signature (`FicheChantierClient.tsx:260`) s'affichent après l'envoi, sans aller à une action | ``git grep -n "ouvrirFicheAction(" -- src \| grep -v "export async"`` : 1, `OuvrirFiche` | `test-fiche-entretien-e2e`, `test-fiche-chantier-e2e` (au navigateur), `test-actions-gardees-db`, `test-acces-roles`, `test-mode-emploi` (ses preuves lisent `OuvrirFiche.tsx`) |
| les treize scripts passent par `cheminDuNavigateur()` (`scripts/_navigateur.mjs`) | la garde neuve de `test-navigateur` : 0 | les treize eux-mêmes ; deux suites (`test-motif-avoir-lisible`, `test-dessin-glisser-zone-lue`), les onze autres sont des captures et des vérifications de planches | `test-navigateur`, `test-motif-avoir-lisible`, `test-dessin-glisser-zone-lue` (par `tsx`, le lanceur ne les joue pas) ; lint des `.mts` et `.mjs` ; les onze captures et planches : pas jouées |
| `test-poignee-ferme-e2e` pose un salarié et le rend dans un `finally` | ``grep -l "nombre_salaries = 2" scripts/*-e2e.ts`` : 10 suites posent des salariés, 7 ne rendent pas ce qu'elles ont trouvé (« Ce qui reste ouvert ») | une suite, appelée par personne ; ce qu'elle rend (``psql … -c "select nombre_salaries …"`` après elle : 0, la valeur de l'amorçage) protège celles qui la suivent | `test-poignee-ferme-e2e` seule après l'amorçage : rouge avant (4 échecs), `1/1 suites réussies` deux fois après |
| la semaine dans la lecture unique d'une durée (`JOURS_PAR_SEMAINE`, `UNITE_DITE`, `disponibilites.ts`) | ``git grep -nE "semaines?" -- src/lib src/server \| grep -iE "duree\|jours"`` : aucune autre lecture d'une durée en semaines ; `jourOuvre` (`jours-d-ecole.ts:86`) fixe déjà cinq jours ouvrés par semaine | les 10 fichiers qui lisent une durée (« Les inventaires ») : le prix (`chiffrage/service.ts`, `proposition-prix.ts`, `main-oeuvre-choisie.ts`), la pose et l'envoi (`chantiers.ts`, `dates-du-mois.ts`, `envois-devis.ts`, `preparation-envoi.ts`, `devis.ts`), l'écran des informations | les 74 suites sans navigateur qui lisent la durée ou la dictée : 74/74 ; `test-creneaux` relit « N jours » à l'identique pour N de 1 à 400 (la molette) |
| « quinze jours » se résout là où ses mots entrent (`dureeDite`) | les quatre entrées, ``grep -rn "dureeDite(" src`` et ce qui écrit la durée, ``git grep -n dureePrevue -- src`` (« Les inventaires ») ; la molette écrit « 15 jours » pour quinze jours de travail, et une relecture changerait ses chantiers déjà posés : rien d'autre ne la résout | la sortie du modèle (`extraction-service.ts:317`), la lecture mot à mot (`analyse-demande.ts:192`) et ce qui la lit (`lecture-litterale.ts:102`, `proposition-builder.ts:50` : l'assistant annonce « Modifier la durée : 2 semaines »), la case « Durée » du brouillon et l'assistant (`informations/actions.ts`) | `test-lecture-dictee` (par `extraire` et `lireLitteralement`), `test-ia-03-propositions` (par `appliquerPropositionsAction`, vu rouge sans la correction de l'action ; par `enregistrerBrouillonAction` puis `confirmerBrouillonAction`, vu rouge avant) ; le vrai modèle : pas vérifiable ICI |
| `REGEX_DUREE` reprend l'unité, le lien d'une fourchette et « de travail » de `disponibilites.ts`, accepte « entre », et la découpe ne coupe plus le « et » d'une durée (`sansCoupure`, `analyse-demande.ts`) | « de travail » restait en prestation ; « entre 10 et 15 jours » laissait « entre 10 » en prestation (vus rouges dans `test-lecture-dictee`) ; aucune autre lecture mot à mot de la durée | `lireLitteralement`, `proposition-builder` et la dictée du devis | `test-lecture-dictee`, `test-analyse-dictee` (son invariant : rien de dicté ne se perd), les suites sans navigateur de la durée, `test-devis-depuis-dictee-e2e` et `test-brouillon-e2e` (seconde passe) |
| la consigne du modèle : recopier la durée avec ses mots (`extraction-service.ts`) | la seule consigne qui demande `dureePrevue` | l'extraction d'une dictée (``grep -rn "from \"./extraction-service\"\|services/extraction-service" src``) | les suites de l'extraction avec un fournisseur qui répond (74/74) ; ce que le vrai modèle en fait : pas vérifiable ICI (`npm run verifier:ia` chez lui) |
| `poserEffectif` (`scripts/_effectif-e2e.ts`) rend les compteurs et chaque ligne de salarié, toutes colonnes ; celles nées pendant la suite repartent | ``grep -n "UPDATE entreprises SET nombre_" scripts/*.ts``, ``grep -ln "INSERT INTO equipes\|nommerEquipe" scripts/*-e2e.ts`` et ``git grep -n "insert(equipes)" -- src/server`` : les 10 suites qui posaient deux salariés, la poignée, les 7 qui écrivent des salariés, et les 2 où l'appli en crée (« Les inventaires ») | ``grep -l poserEffectif scripts/test-*.ts`` : les 11 suites qui l'appellent ; les 73 suites navigateur des écrans qui dépendent des salariés ou d'une durée, jouées après elles | `npm run test:e2e -- --seulement` sur les 73 (`bash passe2.sh`), avec ce qui reste de salariés à la démonstration après chaque groupe (« Les chiffres des contrôles ») |
| `daterLeChantier` (`scripts/_dater-chantier-e2e.ts`) : la date et les créneaux posés écrits ensemble, dans neuf suites | ``grep -lzE "UPDATE chantiers[[:space:]]+SET[^`\"]*date_planifiee" scripts/*.ts scripts/*.mts`` : 15 après, et ce qui reste date un chantier neuf ou « Sans date », sans créneau ; ``grep -n "DELETE FROM creneaux_chantier" scripts/*.ts \| grep -v _dater`` : 2, une demi-journée retirée et la pose aux créneaux choisis (« Les inventaires ») | ``grep -l daterLeChantier scripts/test-*.ts`` : les neuf suites, et `test-equipes-par-jour-e2e` qui laisse « Huit jours » posé | `npm run test:e2e -- --seulement "test-equipes-par-jour-e2e,test-fiche-securite-e2e,test-travaux-a-faire-e2e,test-travaux-a-la-main-e2e"` `4/4` ; `--seulement "test-planning-e2e,test-poser-une-date-e2e"` `2/2` ; les six du retrait (`devis-expire`, `poser-a-sa-place`, `bloquer-sans-devis`, `deplacer-sur-le-calendrier`, `planning`, `poser-une-date`) `6/6`, avant la forme du bloc, qui ne touche parmi elles que les deux rejouées `2/2` ; la paire `test-equipes-par-jour-e2e,test-fiche-securite-e2e` `2/2`, après les quatre qui la contiennent (« Les chiffres des contrôles ») |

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

- **Sa décision « 1ᵉʳ » et le même défaut ailleurs, rouge d'abord** :
  `test-premier-du-mois`, ses gardes vues rouges sur le code d'avant (la copie
  du rang de l'envoi au client, un « 1er » dans un texte du code, puis cinq
  dates recomposées hors de `jour.ts`) ; `test-jours-travailles` et
  `test-remise-de-fichier`, un cas neuf rouge chacun ; les fonctions neuves
  (`duJourAuJourEnEntier`, `dateAbregee`, `jourEtMoisEnChiffres`) n'existent
  pas sur `0fa1a17ab`, leurs cas n'y compilent pas. Après l'écran regardé :
  `test-pieces-importees-db` 1 rouge (« le jour se redit sous le titre »),
  `test-documents-du-client` 2 rouges, `test-premier-du-mois` 1 rouge
  (« 1er octobre » ne trouvait pas la fiche du 1ᵉʳ octobre).
- **Vert après** : les 268 suites sans base et les 247 avec base de la
  décision (`ok=268 ko=0`, `ok=247 ko=0`) ; après le même défaut ailleurs, les
  61 sans base et les 233 avec base que ces fichiers touchent (`ok=61 ko=0`,
  `ok=233 ko=0`) ; après la fiche et la loupe, les 38 sans base et les 156
  avec base de leurs cinq fichiers (`ok=38 ko=0`, `ok=156 ko=0`). Les 425
  suites sans navigateur du graphe sur tout le lot sont dans ces listes
  (`comm -23` du graphe et des listes jouées : 0).
- **Au navigateur** : la passe de 96 suites (les 86 du même défaut ailleurs,
  les 22 de la décision) : `94/96 suites réussies`. Deux rouges, chacun
  rejoué seul deux fois : `test-pour-mon-comptable-e2e`, le changement voulu
  (son relevé ne commence qu'aujourd'hui, la ligne de l'année se lit « 2026,
  le 20 décembre »), suite adaptée, puis `2/2 suites réussies` deux fois avec
  `test-devis-qui-tarde-e2e`, vert seul les deux fois (« une carte ne peut pas
  se reposer à moitié coupée », rouge sous la charge de la passe, sans lien
  avec une date). Puis les 12 suites navigateur du graphe que la passe n'avait
  pas (le planning, les travaux, les véhicules, l'apprentie, la facture) :
  `12/12 suites réussies`. Puis les 30 de la fiche client et des loupes :
  `30/30 suites réussies`. Les 101 suites navigateur du graphe ont toutes
  tourné.
- Les gardes, rejouées après la dernière correction : `npx tsc --noEmit` 0
  erreur ; le lint des 88 fichiers du lot, 0 erreur (3 avertissements déjà
  là) ; `test-pas-de-doublon` (`jourCourt` et `jourNumerique` sortis de la dette ; elle compte 47 noms exportés en double et 46 copiés en local),
  `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`,
  `test-aucun-tiret`, `test-garde-doublons`, `test-todo-sans-titre-menteur`
  verts.

- **Après la revue de la décision « 1ᵉʳ »**, sur les 561 suites de son graphe
  (« Les inventaires ») :
  - sans base : les 222 (`ok=222 ko=0`) ; après la fiche d'entretien et les
    treize scripts, les suites qui les lisent : `test-navigateur` (son cas
    neuf vu rouge sur une copie d'avant), `test-motif-avoir-lisible` et
    `test-dessin-glisser-zone-lue` (par `tsx`), `test-mode-emploi` (39/39),
    `test-acces-roles`, `test-premier-du-mois`, `test-pas-de-code-mort`,
    toutes vertes ;
  - avec base : les 227, joués après la dernière correction (`ok=227 ko=0`) ;
  - au navigateur, les 64 suites des écrans touchés absentes des 111 :
    `33/33` et `30/31 suites réussies` ; la rouge, `test-poignee-ferme-e2e`
    (« waiting for locator('text=+ Noter une absence') »), corrigée puis
    `1/1 suites réussies` deux fois, seule après l'amorçage ;
  - au navigateur : les 111 en trois groupes, `35/36`, `36/36` et `37/37
    suites réussies` (le lanceur ne joue pas les deux suites autonomes,
    jouées par `tsx` ci-dessus). Le rouge, `test-devis-qui-tarde-e2e` (« une
    carte ne peut pas se reposer à moitié coupée »), est celui de la charge,
    déjà vu à la passe de la décision. Après la fiche : `test-fiche-entretien-e2e` et `test-fiche-chantier-e2e`, `2/2 suites réussies` ; `test-devis-qui-tarde-e2e` seule, `1/1 suites réussies` deux fois ;
  - les gardes, après la dernière correction : `npx tsc --noEmit` 0 erreur ;
    le lint des 336 fichiers `.ts` et `.tsx` du lot (335, puis la suite de la poignée) et des dix `.mts` et
    `.mjs` touchés, 0 erreur ; `test-pas-de-doublon` (« Aucun doublon neuf »,
    46 noms exportés en double, 45 copiés en local), `test-pas-de-pansement`,
    `test-couches`, `test-aucun-tiret`, `test-todo-sans-titre-menteur`,
    `verifier-memoire` verts.

- **Ses décisions 2, 3 et 4, puis leur revue** :
  - rouge d'abord : `test-creneaux` (les semaines, les fourchettes « deux ou
    trois jours » et « entre 10 et 15 jours », la quinzaine, `dureeDite`),
    `test-lecture-dictee` (« entre 10 et 15 jours », « deux ou trois jours »,
    « une quinzaine de jours »), `test-ia-03-propositions` (« 15 jours »
    tapé dans le brouillon s'enregistrait 15 jours), chacun vu rouge avant sa
    correction, vert après ; `test-ia-03-propositions` 10/10 ;
  - sans navigateur, les 74 suites qui lisent la durée ou la dictée
    (« Les inventaires ») : `ok=74 ko=0` ;
  - au navigateur, première passe, 71 suites des écrans qui dépendent des
    salariés et de la durée : `34/35` et `36/36 suites réussies`. La rouge,
    `test-fiche-securite-e2e`, attendait vingt secondes la ligne « Huit
    jours » ;
  - seconde passe, après la revue (73 suites, `test-informations-e2e` et
    `test-brouillon-e2e` ajoutées) : la fiche seule `1/1`, derrière
    `test-equipes-par-jour-e2e` `1/2` (le défaut, reproduit) ; les deux
    groupes `36/37` (la fiche, même cause) et `36/36 suites réussies`. Après
    chaque groupe, la démonstration compte 1 équipe, 0 salarié, 0 ligne de
    salarié (`equipes=1 salaries=0 lignes=0`) ;
  - la fiche de sécurité, après l'aide : un premier essai tout rouge, par mon
    script de passe qui ne chargeait pas l'environnement de l'atelier (le
    serveur sans `AUTH_SECRET`, lu dans son journal), rejoué avec lui. Puis
    `2/4` : « Huit jours » arrivait bien à aujourd'hui, et la fiche du jour
    portait ses six jours (six fiches de sécurité, six « Travaux à faire » où
    les suites en attendaient un) ; les six suites du retrait `6/6`. Après la
    forme du bloc (`pose`) : `equipes-par-jour`, `fiche-securite`,
    `travaux-a-faire`, `travaux-a-la-main` `4/4` ; `planning` et
    `poser-une-date` `2/2` ; la fiche seule `1/1` ; la paire `2/2`, son
    second vert ; à chaque fois `equipes=1 salaries=0 lignes=0` ;
  - `test-travaux-a-la-main-e2e`, derrière `test-equipes-par-jour-e2e`,
    rejouée pour son second vert : `2/2` ;
  - `npx tsc --noEmit` 0 erreur après la durée, après l'effectif, après l'aide,
    après la forme du bloc ;
  - les gardes, après la dernière correction : le lint des 351 fichiers du lot,
    0 erreur, 11 avertissements, tous antérieurs au lot (le seul dans un
    fichier touché, `Page` importé sans servir dans
    `test-bloquer-sans-devis-e2e.ts:3`, l'est déjà au point de départ
    ``git merge-base HEAD origin/main``, laissé hors périmètre) ;
    `test-pas-de-doublon` (« Aucun doublon neuf »), `test-pas-de-pansement`,
    `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`,
    `node scripts/verifier-memoire.mjs` (8 fichiers),
    `test-todo-sans-titre-menteur` : verts ;
  - sa réponse sur « huit jours » (huit jours de travail) : le cas neuf de
    `test-creneaux`, rouge sur une lecture faussée qui en faisait une semaine,
    vert sur le code ; `test-creneaux` et `test-lecture-dictee` (25 cas)
    verts ; `npx tsc --noEmit` 0 erreur ; le lint des deux fichiers, 0 ;
    `test-todo-sans-titre-menteur`, `test-aucun-tiret`,
    `test-pas-de-pansement`, `verifier-memoire` verts ;
  - aucune batterie : sa consigne du 20 décembre, « Ne lance pas de
    batterie ».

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
(`duJourAuJour`, `src/lib/jour.ts:326`). Ce fichier garde sa propre écriture
parce qu'il écrit « 1ᵉʳ » quand `jour.ts` écrit « 1er » : le passer par la règle
commune, c'est trancher à sa place. Il attendait donc sa réponse à la
décision 1 (`TODO.md`) : « 1ᵉʳ », le 20 décembre ; il passe désormais par
`duJourAuJour` (le tableau des points).

Après sa décision « 1ᵉʳ » et le même défaut ailleurs, sur le serveur bâti par
les passes navigateur (`next start`, base `atlas_test`, le compte de
démonstration, 390 × 844), le 20 décembre. Les pièces datées du 1ᵉʳ ont été
posées dans la base d'essai pour l'occasion, puis retirées :

| Écran | Ce que l'image ou le texte de l'écran montre |
|---|---|
| l'équipe, les jours travaillés | « Le 20 décembre, 0 jour ouvré sur 22, le 25 est férié. » (texte lu) : le défaut ci-dessus, corrigé |
| le dossier du comptable | « Dossier en cours depuis le 1ᵉʳ janvier 2026 » (texte lu) |
| Mon année | « Au 20 décembre 2026 » (photographié) ; le compte de démonstration n'a rien l'an dernier, la ligne « Du 1ᵉʳ au 20 décembre » ne paraît pas : son texte est lu par `test-mon-annee-e2e`, vert |
| les dossiers du comptable | aucun dossier sur le compte de démonstration : « Du 1ᵉʳ janvier 2024 au 31 décembre 2024 » et « Le dossier ira du 1ᵉʳ décembre 2024 au 31 décembre 2024. » sont lus par `test-dossiers-comptables-e2e`, vert |
| la fiche d'un client, un devis importé du 1ᵉʳ décembre dont le numéro n'a pas été lu | avant la correction : « Taille de haie », puis **« 1ᵉʳ déc. 2026, 1ᵉʳ déc. 2026 »** (photographié) ; après : « Taille de haie », « 1ᵉʳ déc. 2026 », 1 200,00 € (photographié) |
| la loupe de la même fiche, « 1er octobre » tapé, une fiche d'entretien du 1ᵉʳ octobre | une pièce trouvée : « 1ᵉʳ oct. 2026 », « Fiche 0 prestation » (photographié) ; avant la correction de la recherche, rien (la règle sondée : `piecesQuiRepondent`, « 1er octobre » rendait une liste vide) |
| un PDF au premier du mois | pas photographié : « Payées du 1er janvier au 31 octobre, facturées avant » est lu dans le PDF par `test-dossier-comptable-pdf`, vert |

Sur son iPhone, l'exposant de « 1ᵉʳ » vient de la police du téléphone : pas
vérifiable ICI.

**Après la revue de la décision « 1ᵉʳ »** (sa trouvaille 16), sur le même
serveur, rebâti par la passe de la fiche (`next start`, `atlas_test`, 390 ×
844), le 20 décembre. Les écrans sont les 32 dossiers de `src/app` que le lot
touche (``{ git diff --name-only 0fa1a17ab -- 'src/app/**/*.tsx' 'src/app/*.tsx'; git ls-files -o --exclude-standard -- src/app; } | sed 's#/[^/]*$##' | sort -u``).
Vingt-cinq s'ouvrent avec le compte de démonstration, sans panne (aucune
erreur de page, aucune réponse 500). Les pièces qui manquaient ont été créées
par leurs gestes (la fiche d'entretien, la facture, deux contrats) ou comme les
pose leur suite (le dossier du comptable), sur une base que la passe suivante
réamorce :

| Écran | Ce que l'image ou le texte de l'écran montre |
|---|---|
| l'accueil | le carré du chantier, « 20 DÉC. » (`jourEnCarre`, photographié) |
| l'envoi au client, « Vous proposez deux dates » allumé | « 1ʳᵉ PROPOSITION » au-dessus de « mardi 22 décembre », puis « Touchez son premier jour » (photographié) |
| la fiche d'entretien, ouverte par « Créer une fiche » | « Dimanche 20 décembre 2026 » : le jour que l'action prend désormais (photographié) |
| la facture en brouillon | « À régler avant le mardi 19 janvier 2027 », « Travaux réalisés le dimanche 20 décembre », « Règlements reçus », « Modifier la facture » au crayon (photographié) ; son PDF ouvert : « 20/12/2026 », « 19/01/2027 » (rendu en image) |
| le contrat d'entretien, puis sa page chez le client | « Du 1ᵉʳ janvier 2027 au 31 décembre 2027. », « 12 factures de 7,50 € HT, le 1ᵉʳ de chaque mois » (photographié) ; chez le client, « Du 1ᵉʳ janvier 2027 au 31 décembre 2027, reconduit à son terme. » |
| les dates du mois chez le client (un contrat de décembre accepté en signant, son passage posé par le planning) | « Vos passages de décembre », le carré « 29 DÉC. », « mardi 29 décembre » (photographié) |
| la page du comptable, par un jeton | « Envoyé le 20 décembre », « Du 1ᵉʳ décembre 2026 au 31 décembre 2026 » (photographié) ; le dossier d'essai retiré ensuite |
| le PDF des jours travaillés | « Le 20 décembre, 0 jour ouvré sur 22, le 25 est férié », « Préparé le 20 décembre 2026 » (texte lu dans le PDF) |
| la fiche de sécurité, l'abonnement, Mon année, Pour mon comptable | « en vigueur depuis le 1ᵉʳ mars 2022 », « Repart à zéro le 1ᵉʳ janvier. », « Au 20 décembre 2026 », « Dossier en cours depuis le 1ᵉʳ janvier 2026 » (texte lu) |
| les clients du comptable connecté | pas regardé à la main : il faut une session de comptable et un dossier arrêté. `test-acces-comptable-e2e` s'y connecte et l'ouvre, vert dans la passe des 111 |

Après la revue de ses décisions 2, 3 et 4 (trouvaille 8), sur le serveur bâti
(`next start`, base `atlas_test`, le compte de démonstration, 390 × 844), le
20 décembre, par son geste : un chantier neuf, la dictée « Taille de la haie
du fond, quinze jours, deux hommes » posée comme le fait l'écran Note vocale,
puis « Générer le brouillon ». Aucune panne (ni erreur de page, ni réponse
500).

| Écran et geste | Ce que l'image ou le texte de l'écran montre |
|---|---|
| le brouillon généré | « Durée » : « 2 semaines » (photographié) |
| « 15 jours » tapé dans la case, quittée, la page rechargée | « 2 semaines » (photographié) |
| « 15 jours de travail » tapé, quitté, la page rechargée | « 15 jours de travail » |
| « 15 jours » tapé, puis « Confirmer et ajouter au chantier » | en base, `duree_prevue` « 2 semaines » ; l'écran Informations, « Ce chantier prend » : « 10 jours » (photographié) |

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
| les commentaires des fichiers touchés (`git diff a0adb30ee -- src`, relu) | 12. périmés : `lignes-prix.ts:383`, `:408`, `:425` ; `DevisCompletClient.tsx:952`, `:983` ; la liste des cases de `useCaseQuiRefuse.ts` ; l'en-tête de la 0240 (« se retire et se remet » : `supprimerAchatTva` n'a pas d'inverse, `git grep -n "deletedAt: null" -- src/server/repositories/achats-tva.ts` : 0) | corrigé, chacun relu contre le code d'aujourd'hui : `lignes-prix.ts`, `DevisCompletClient.tsx`, `useCaseQuiRefuse.ts`, l'en-tête de `0240_total_d_un_achat_jamais_negatif.sql` |
| les renvois à une règle retirée (`git grep -n "amais de règle dupliquée" -- src`) | 13. `achat-tva.ts:144`, ouvert par ce lot, que `TODO.md` demandait de corriger au prochain lot qui l'ouvre | corrigé, et la ligne de `TODO.md` le dit ; les cinq autres restent pour les lots qui ouvriront leurs fichiers |
| l'accord, ailleurs (`ImporterTableau.tsx`, lu) | 14. l'import d'un tableau d'une ligne disait « 1 lignes lues » (`ImporterTableau.tsx:200`) | corrigé sur le modèle de la branche voisine, qui accordait déjà « document » ; le même écran en portait deux autres, trouvés après la revue et corrigés (le tableau des points) ; aucun outil d'accord commun n'existe dans `src/lib` (`acces-comptable.ts:240` en a un privé), en créer un : hors périmètre |
| sa demande, phrase par phrase (`grep -n "Petit défaut" TODO.md`) | 15. un relevé intitulé « Petit défaut » dans `TODO.md` (« du 1 au 5 mars », `libelleAbsence`) n'est pas traité | écarté, à sa décision : il n'était pas dans la liste qui lui a été donnée, et sa racine est la date (`jour.ts`), un autre sujet. Proposé dans la réponse |
| ce qu'elle n'a pas pu vérifier | `tsc`, les trouvailles 1 et 2 jouées, la trouvaille 4 au navigateur, la 0240 sur une base réelle, la page de ce document | la session : `npx tsc --noEmit` vert ; 1 et 2 jouées (`test-case-du-prix`, rouge puis vert) ; 4 jouée au navigateur (rouge puis vert) ; la 0240 jouée sur une table habitée (`test-petits-defauts-db`), sa base à lui : à son prochain allumage ; la page, écrite avant le commit |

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

### La revue de la décision « 1ᵉʳ »

Le même skill, un second agent, en lecture seule, sur tout ce que sa décision
du 20 décembre a changé, avant que ce document en parle. Seize trouvailles,
chacune relue dans le code : quinze corrigées, une regardée (les écrans) ;
aucune écartée. Ce que la correction a supprimé est dans chaque ligne.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| le même défaut ailleurs : les rangs (`git grep -nP '\b1re\b\|["\s]2e\s' -- src ':!src/app/design'`) | 1. la carte des propositions de l'envoi au client écrivait « 1re proposition » et « 2e proposition » sous « 1ᵉʳ jour » ; la fiche du mode d'emploi aussi | corrigé : `rangEcrit(n, "feminin")` (« 1ʳᵉ », `jour.ts`), `rangDeLaProposition` (`EnvoiAuClient.tsx`), la fiche `devis.ts`. La garde de `test-premier-du-mois` refuse désormais tout rang écrit à la main (« 1re », « 2e », « 3ème ») : sur les fichiers de `0fa1a17ab`, elle voit les deux |
| une période recomposée (`git grep -nE '[Dd]u \$\{[A-Za-z]+\([^}]*\)\}\s*au\s*\$\{' -- src ':!src/lib/jour.ts'`) | 2. « Bilan du 1ᵉʳ déc. 2026 au 1ᵉʳ déc. 2026 » pour un dossier d'un jour (`pieces-de-l-assistant.ts:210`) ; la ligne de la facture de l'abonnement (`facture-atlas.ts:130`) | corrigé : `duJourAuJourEnEntier(du, au, ecrireLeJour)`, qui prend désormais l'écriture du jour (`dateAbregee`, `jourNumerique`). La garde « aucune date ne se recompose » lit toute fonction recollée « du X au X » ; `pieceDuBilan` éprouvé sur un jour et sur une année. Reste une ligne, l'Urssaf (`branchement.ts:600`) : ses jours sont deux clés distinctes d'une table, jamais le même jour, et son texte est éprouvé tel quel (`test-urssaf-branchement`) |
| une copie de `jourDeLettre` (`git grep -nE 'jourEtMois\([^)]*\)\}?\s*\$?\{?[^}]*slice\(0, ?4\)' -- src`) | 3. `enClair` (`EnAttenteDePaiement.tsx`) et deux phrases du relevé (`lire-releve.ts`) recollaient l'année ; `lire-releve.ts` importait deux fois `jour.ts` | corrigé : `jourDeLettre` ; `enClair` supprimée ; un seul import. La garde refuse `jourEtMois(…)} ${…slice(0, 4)` |
| les dates en chiffres hors de `jour.ts` (`git grep -nE 'toLocaleDateString' -- src`) | 4. six endroits écrivaient la date par le navigateur ou le serveur (les fournisseurs, l'arrosage deux fois, Face ID, l'import d'une pièce, le fil de l'accueil) | corrigé, et cherché dans tout `src`, heures comprises : vingt-cinq endroits. Le jour de semaine (`jourDeLaSemaine`), le carré d'un jour (`jourEnCarre`, qui remplace `carreDeLEcheance` et les carrés de six écrans ; `carreDuJour` des terminés passe par elle), l'heure (`heureDite`, dans le fuseau du patron : `heure()`, `heureDeParis`, `heureDeLAtelier` et trois heures écrites sur place supprimées ; « Dernier essai » des réglages écrivait l'heure UTC), la date d'une demande d'arrosage (`demandeEnregistreeChez`, écrite une fois pour deux écrans) ; la fiche d'entretien, qui recevait le jour de la page, le prend dans l'action (`jourIso`, `paysage/fiche/actions.ts`). Garde neuve de `test-premier-du-mois`, « aucune date ni heure ne s'écrit par le navigateur » : rouge sur les vingt-cinq, verte après. Laissée : la case d'un calendrier (`FicheApprenti`), une grille et pas une date écrite |
| les appelants de `pdfDesJoursTravailles` (`grep -ln "pdfDesJoursTravailles" scripts/*.ts`) | 5. le PDF des jours travaillés changé, aucune suite ne le compose | corrigé : `scripts/test-exposants-du-papier.ts` compose le PDF et le relit par `pdfjs` : « 20 jours ouvrés, 1er et 11 fériés », « 1er » écrit et mesuré comme tel. Rouge sans `policeSansExposants`, verte avec ; elle sait échouer (une police sans conversion n'écrit pas « 1er ») |
| la trace de l'attestation fiscale (`sed -n 100,128p src/server/pdf/attestation-fiscale-pdf.ts`) | 6. la trace relevait « 1ᵉʳ » quand le papier porte « 1er » ; deux alias sans objet | corrigé : la trace relève `exposantsEnLettres(t)`, ce que la police écrit ; `propre` et `montant` supprimés. Cas neuf de `test-attestation-fiscale-pdf` (« 1er avril ») : rouge sans la correction |
| le code mort (`grep -n "droite = droite" src/server/pdf/*.ts`) | 7. `droite = droite;` (`attestation-comptable-pdf.ts:132`) | supprimé ; `grep -n "droite = droite" src/server/pdf/*.ts` : 0 |
| une copie de `texteDuPapier` (`git grep -nE 'const papier = ' -- src`) | 8. le cinquième `papier`, alias de `pourLePapier(s).texte` (`plan-arrosage-pdf.ts:98`) | supprimé ; ses seize appels passent par `texteDuPapier` |
| les commandes des inventaires, rejouées une à une (« Les inventaires », `docs/lot-petits-defauts.md`) | 9. « 3 et 1 » des périodes sans année : la commande en donnait 8 et 6 ; « 248 fichiers » ; « les quatre `papier()` » sans commande | corrigé : la commande des périodes vise « du X au » (3 et 1, rejouée) ; le nombre des importeurs de `jour.ts` recompté avant le commit, 268 (`grep -rlE … src scripts`, la suite neuve comprise) ; la commande des `papier()` (4) |
| la mémoire du dépôt (`git diff --stat 0fa1a17ab -- PROJECT_STATE.md`) | 10. `PROJECT_STATE.md` disait « 1er » et « Trois décisions » | corrigé : « 1ᵉʳ », deux décisions (`PROJECT_STATE.md:5`) |
| les commentaires (`grep -n "1er" src/lib/jour.ts`) | 11. les docstrings de `jour.ts` montraient « 1er » ; `ARCHITECTURE.md` plaçait `rangDuTrimestre` dans `src/server/trimestre.ts` | corrigé ; la note de `jourNumerique` (« 04/08/2026 »), posée au-dessus d'une autre fonction depuis `main`, remise sur la sienne. Restent deux « 1er » d'histoire : sa réponse citée, une date de sa planche |
| un doublon, par le calcul (`git grep -nE '^(export )?function normaliser\b' -- src`) | 12. trois `normaliser`, dont un passé en NFKD et deux restés en NFD | corrigé : `normaliserEnMots` (`recherche-client.ts`) ; les trois copies supprimées, la dette des doublons baissée (`_doublons.mjs`) |
| les noms de fichier hors de la règle (`git grep -ln "Content-Disposition" -- src \| xargs grep -L enTetesDeRemise`) | 13. deux routes écrivaient leur nom à côté de `enTetesDeRemise`, l'une en NFD | corrigé : les devis des fournisseurs et « Mes données » passent par `enTetesDeRemise`. Garde neuve de `test-remise-de-fichier` : aucun `filename=` hors de `remise-de-fichier.ts` ; elle voit les deux routes de `0fa1a17ab` |
| un doublon, par le calcul (`git grep -nE "const maj = \|export function enCapitale" -- src`) | 14. `maj` de Mon année, copie de `enCapitale` | corrigé, et cherché partout : quarante et une copies de la capitale en tête, dans trente-six fichiers (`maj`, trois `majuscule`, trois `capitale`, deux `enPhrase`, et des lignes recopiées). `enCapitale` descend dans `src/lib/capitale.ts` (`chantier-etat.ts` importe `jour.ts`, qui en a besoin). Suite neuve `scripts/test-une-seule-capitale.ts` : rouge sur les quarante et une, verte après. Garde sa règle à elle : `enPhrase` du dossier comptable, qui baisse d'abord un texte tout en capitales |
| les couches (`git grep -n "policeSansExposants(" -- src`) | 15. `policeSansExposants`, mécanique de `pdf-lib`, posée dans `src/lib/texte-pdf.ts` | corrigé : elle vit avec les polices (`src/server/pdf/polices-embarquees.ts`) ; `texte-pdf.ts` n'importe plus `pdf-lib` |
| après la revue, en jouant ses suites (`grep -lE "executablePath\|pw-browsers" scripts/*`) | treize scripts cherchaient Chromium à leur façon, contre `CLAUDE.md` §5 : six chemins `chromium-1194` en dur (qui n'existent plus), cinq `/opt/pw-browsers/chromium`, deux recherches dans le dossier ; dont deux suites que le lanceur ne joue pas (`test-motif-avoir-lisible`, `test-dessin-glisser-zone-lue`) | corrigé, ce qui clôt la tâche laissée le 5 novembre « au prochain lot qui joue une batterie » (`TODO.md`) : les treize passent par `cheminDuNavigateur()` ; `navigateurPreInstalle` et `pre()` supprimées. Cas neuf de `test-navigateur` : « aucun script ne cherche Chromium à sa façon », rouge sur une copie d'avant, vert après |
| un écran touché non regardé (``{ git diff --name-only 0fa1a17ab -- 'src/app/**/*.tsx' 'src/app/*.tsx'; git ls-files -o --exclude-standard -- src/app; } \| sed 's#/[^/]*$##' \| sort -u`` : 32 dossiers) | 16. dix écrans et cinq PDF ni regardés ni dits « pas vérifiable ici » | regardés : les vingt-cinq qui s'ouvrent au compte de démonstration, puis l'envoi au client, la fiche d'entretien, la facture, le contrat, les dates du mois et la page du comptable, leurs pièces créées par leurs gestes (« Les écrans regardés ») ; un seul non regardé à la main, les clients du comptable connecté, que `test-acces-comptable-e2e` ouvre. Les PDF : la facture et les jours travaillés ouverts ; les huit fichiers PDF touchés (`git diff --name-only 0fa1a17ab -- src/server/pdf`) sont composés et relus par leurs suites (`test-attestation-comptable`, `test-attestation-fiscale-pdf`, `test-contrat-signe-pdf`, `test-dossier-comptable-pdf`, `test-fiche-securite`, `test-exposants-du-papier`, `test-mise-en-demeure`, `test-pdf-du-plan-arrosage`), vertes dans les 222. Et en cherchant le même oubli : 64 suites navigateur ouvrent un écran touché sans être dans la passe des 111, jouées ensuite en deux groupes : `33/33` et `30/31 suites réussies`. La rouge, `test-poignee-ferme-e2e`, rouge préalable : aucune ligne de diff entre 0fa1a17ab et ici pour l'écran, l'amorçage et la suite (``git diff 0fa1a17ab -- src/app/reglages/AbsencesEquipe.tsx src/app/reglages/equipe/page.tsx src/server/db/seed.ts scripts/test-poignee-ferme-e2e.ts \| wc -l`` : 0). Elle supposait un salarié que la démonstration n'a pas, et que d'autres suites laissent derrière elles ; corrigée : elle le pose et le rend, rouge seule avant, verte seule deux fois après |
| ce qu'elle n'a pas pu vérifier | les SMS : « ᵉ » et « ʳ » sont hors de l'alphabet GSM-7 | mesuré (`composerMessageClient` et `composerMessageAccord`, chaque caractère comparé à l'alphabet GSM 03.38) : un 5 du mois, aucun caractère hors de l'alphabet ; un 1ᵉʳ, « ᵉ » et « ʳ ». Ce jour-là, le SMS part en morceaux de 70 caractères au lieu de 160. Sans effet avec un forfait SMS illimité, ni d'un iPhone à un iPhone (iMessage) ; à lui dire (`TODO.md`) |

### La revue de ses décisions 2, 3 et 4

Le même skill, un troisième agent, en lecture seule, après que ses réponses
du 20 décembre ont été appliquées. Onze trouvailles, chacune relue dans le
code : neuf corrigées, une jouée (la fiche de sécurité), une posée à lui
(« huit jours »), tranchée ensuite par lui.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| la mémoire du dépôt (`node scripts/verifier-memoire.mjs`) | 1. `ARCHITECTURE.md` citait `informations/actions.ts`, un chemin qui n'existe pas : le contrôle de la mémoire était rouge | corrigé : le chemin entier ; `node scripts/verifier-memoire.mjs` est vert (8 fichiers) |
| d'autres façons de dire une durée (``git grep -n -i quinzaine -- src``) | 2. « une quinzaine (de jours) » ne se lisait nulle part : ni prix, ni planning, et la consigne au modèle lui demande de la recopier | corrigé, rouge d'abord (`test-creneaux`, `test-lecture-dictee`) : la quinzaine est une unité de `UNITE_DITE`, dix jours (`joursParUnite`) ; elle se lit à la relecture, aucune molette ne l'écrivant |
| le lien d'une fourchette, écrit trois fois (`disponibilites.ts:675`, `:726`, `analyse-demande.ts:64`, lus avant la correction) | 3. trois listes différentes (`dureeDite`, `dureeDictee`, `REGEX_DUREE`) : « deux ou trois jours » comptait trois jours au prix ; « entre 10 et 15 jours » devenait « 15 jours » à la lecture mot à mot, puis « 2 semaines », et le planning réservait dix jours au lieu de quinze | corrigé à la racine, rouge d'abord : un seul lien (`LIEN_DE_FOURCHETTE`), une seule unité (`UNITE_DITE`), un seul « de travail » (`DE_TRAVAIL`), dans `disponibilites.ts` ; `REGEX_DUREE` les reprend et accepte « entre » ; la découpe de la dictée ne coupe plus le « et » d'une durée (`sansCoupure`), sans quoi « entre 10 » restait en prestation |
| ce qui écrit `dureePrevue` (``git grep -n dureePrevue -- src``) | 4. la case « Durée » du brouillon : « quinze jours » tapé là s'enregistrait quinze jours | corrigé, rouge d'abord (`test-ia-03-propositions`, « 15 jours » enregistré : 15 jours) : `enregistrerBrouillonAction` passe la durée par `dureeDite`, comme les trois autres entrées ; « 15 jours de travail » y reste quinze |
| les lignes de salariés que l'appli crée (``git grep -n "insert(equipes)" -- src/server``) | 5. noter une absence crée la ligne du salarié (`absences-equipe.ts:195`) : `absence-equipe` et `pas-la-ce-jour` la laissaient, faute de rang déclaré | corrigé à la racine : l'aide rend chaque ligne de salarié trouvée, toutes colonnes, et retire celles nées pendant la suite, sans liste à déclarer ; le paramètre `nommes` est retiré des sept suites |
| le rendu sur chaque chemin (`test-pas-la-ce-jour-e2e.ts:368`, `test-jours-dans-equipe-e2e.ts:47`, `test-apprentie-ecole-e2e.ts:71`, `test-reste-equipes-e2e.ts:224`, lus avant la correction) | 6. `pas-la-ce-jour` ne rendait pas dans son `catch` ; `jours-dans-equipe` et `apprentie-ecole` posaient leur décor avant leur `try` ; `reste-equipes` prenait une entreprise au hasard (`LIMIT 1` sans ordre) | corrigé : le rendu dans le `catch` ; le décor sous le `try` (le `finally` rend) ; l'entreprise de la démonstration |
| la mémoire du dépôt pour ses décisions (``grep -n "dureeDite\|poserEffectif" HANDOVER.md PROJECT_STATE.md``) | 7. `PROJECT_STATE.md` disait deux décisions ouvertes ; `HANDOVER.md` ne portait ni `dureeDite` ni `poserEffectif` | corrigé : les deux règles au relais, l'état à jour (`HANDOVER.md`, `PROJECT_STATE.md`) |
| les écrans regardés (``sed -n '/^## Les écrans regardés/,/^## La revue/p' docs/lot-petits-defauts.md \| grep -i "semaine\|quinze\|durée"``) | 8. l'écran Informations (« 3 semaines » sur la molette) et le brouillon (« 2 semaines ») n'avaient pas été regardés | regardés par son geste, sur le serveur bâti (« Les écrans regardés ») : le geste joué par un script de la session (`voir-duree.mts`, Playwright sur `next start`), qui lit la case « Durée » (`BrouillonSection.tsx:373`), `duree_prevue` en base, et la molette « Ce chantier prend » (`InformationsClient.tsx:196`) ; les images regardées : la dictée « quinze jours » donne « 2 semaines » au brouillon ; « 15 jours » tapé, quitté, la page rechargée, « 2 semaines » ; « 15 jours de travail » reste ; la molette dit « 10 jours » |
| les suites navigateur qui lisent une durée (``grep -l "dureePrevue\|Durée" scripts/*-e2e.ts``, comparé à la liste des 72) | 9. `test-informations-e2e` et `test-brouillon-e2e` n'étaient pas dans la passe | jouées dans la seconde passe, `npm run test:e2e -- --seulement` (« Les chiffres des contrôles ») |
| les nombres du document, rejoués (``git grep -nE '> ?1 \? "[a-z]*"' -- src``, ``grep -rnE "\b(nombreAccorde\|motAccorde)\(" src``) | 10. « 118 accords », « 46 appels », « 1 copie du rang » ne se retrouvaient sur aucun commit | corrigés : 117, 44, 0 (``git grep`` rejoué sur l'arbre, `7e8e94530`, `0fa1a17ab`, `8d4f0d232`) |
| sa décision, mot à mot (`disponibilites.ts:673` avant la correction, lu) | 11. « huit jours », qui se dit pour une semaine comme « quinze jours » pour deux, se lit huit jours | posée à lui (`TODO.md`, « à lui, 5 ») ; sa réponse : *« Quand il parle de jour c'est des jours travaillés donc 8 jours »*. Le calcul reste ; un cas de `test-creneaux` la tient (`dureeDite("huit jours")` reste « huit jours », 8 jours au prix, 16 demi-journées), vu rouge sur une lecture faussée qui en faisait une semaine (`disponibilites.ts:706`, « huit » ajouté puis retiré), vert sur le code |

Et la session, en jouant la première passe : `test-fiche-securite-e2e`
rouge. La suite prend le dernier chantier créé et ne déplace que sa date
(``UPDATE chantiers SET date_planifiee``), quand ses créneaux posés priment
(`creneauxPoses`, `disponibilites.ts`). Dans cette passe, le dernier créé
était « Huit jours » de `test-equipes-par-jour-e2e`, posé avec ses créneaux
deux mois plus loin. Reproduite dans la seconde passe (seule, puis derrière
`equipes-par-jour`), puis corrigée à la racine par `daterLeChantier` (« Ce qui
a été fait »).

## La mesure

- trouvé par la revue : 55 (la première : 15, dont 13 corrigées et 2
  écartées avec leur raison, toutes deux corrigées à la réouverture ; celle de
  la réouverture : 13, toutes corrigées ; celle de la décision « 1ᵉʳ » : 16,
  quinze corrigées et les écrans regardés ; celle de ses décisions 2, 3 et 4 :
  11, neuf corrigées, les deux suites jouées, « huit jours » posé à lui puis
  tranché par lui)
- trouvé par le patron après livraison : 0
- trouvé par la session en appliquant ses décisions 2, 3 et 4 : 3 (« de
  travail » qui finissait en prestation ; `test-ligne-planning-e2e` qui
  cochait le salarié de rang 1 d'une autre suite ; les noms de salariés que
  quatre suites laissaient) ; et, en jouant la première passe,
  `test-fiche-securite-e2e` qui prend le dernier chantier créé sans déplacer
  ses créneaux, corrigé, puis sa seconde moitié trouvée en le rejouant (la
  forme du bloc, que les trois suites ne posaient pas)
- trouvé par la session après la revue de la décision « 1ᵉʳ », en relisant ce
  document et en jouant les suites : 3 (`carreDuJour` dite retirée quand elle
  passe par `jourEnCarre` ; la fiche d'entretien qui recevait son jour de la
  page ; treize scripts qui cherchaient Chromium à leur façon, une tâche de
  `TODO.md` laissée le 5 novembre au prochain lot qui joue une batterie) ; et
  un compte faux de ce document, corrigé avant le commit (les rangs écrits à
  la main : « 7 et 2 » pour 8 et 3 lignes) ; puis, en cherchant les écrans
  non éprouvés : 2 (64 suites navigateur des écrans touchés hors de la passe
  des 111 ; `test-poignee-ferme-e2e`, verte dans la batterie par un salarié
  que d'autres suites laissent, rouge seule)
- trouvé par la session après la revue, en complétant ce document : 5 (les
  deux de l'écran d'import corrigés, les trois autres écrans laissés à sa
  décision, puis corrigés à la réouverture) ; après la revue de la
  réouverture, en cherchant le même défaut : les vingt et une lectures
  d'instants de `src`, les tables des mois abrégés, les dix-sept suites et
  scripts, et la suite mal posée de la passe navigateur
- trouvé par la session après sa décision « 1ᵉʳ », en l'appliquant, en
  cherchant le même défaut et en regardant l'écran : 9 (« Du 20 au 20
  décembre » des jours travaillés, « Du 1er au 1er décembre » de Mon année, le
  nom de secours d'un fichier, la période d'un dossier recomposée quatorze
  fois, « 1 déc. 2026 » sur la fiche d'un client, les dates en chiffres
  recomposées à côté de `jour.ts`, `jourDe` copie de `jourIso`, la pièce sans
  numéro qui disait son jour deux fois, et « 1er octobre » que la loupe ne
  trouvait plus) ; et un relevé faux de ce document, corrigé avant le commit
  (les normalisations NFD déclarées sans date)
