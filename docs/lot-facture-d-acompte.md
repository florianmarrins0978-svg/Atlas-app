# La facture d'acompte, faite sous l'acompte (lot 3 de la vague 2, 22 décembre 2026)

## La demande

> Fait tout ce qu'il reste à faire avant de me proposer de jouer une batterie, même les correction.

Ce qui restait : le lot 3 de `docs/plan-acomptes-vague-2.md`, sur ses mots du
22 décembre 2026, devant la planche `appli/soignee/facture-d-acompte.html` :

> Ou elle ce fait la B mais il faut pouvoir les voyer aussi par le meme chemin qu'une facture normal
>
> Et pour facture des travaux les accompte nomme leur facture d'acompte seulement si on a créé des facture daccompte ?

Puis *« Oui ça me vas »* (pas de TVA d'acompte sans devis envoyé), *« 1 »*
(le FEC en 4191 et 44571) et *« Pas de batterie »*.

## Verdict, point par point

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « La faire » sous chaque acompte d'un client professionnel ou public, au planning (la B) | fait | `src/app/planning/AcomptesDuChantier.tsx` (`faire-la-facture-d-acompte`), `veutSaFactureDAcompte`, `src/lib/facture-d-acompte.ts` ; un particulier n'a rien (`test-facture-d-acompte-e2e.ts`, premier cas) |
| Une pièce numérotée dans la suite des factures, avec la TVA que l'acompte a figée | fait | `faireLaFactureDAcompte`, `src/server/repositories/factures-d-acompte.ts` (`attribuerNumero(…, "facture")`, `p.tvaDeLAcompte`) ; migration `drizzle/0256_facture_d_acompte.sql` |
| Son papier « FACTURE D'ACOMPTE », acquitté au jour reçu | fait | `composerFactureDAcomptePdf`, `src/server/pdf/facture-pdf.ts` ; test « son papier est titré… » |
| Envoyée par le même chemin qu'une facture | fait | `TransmettreLaFacture` (prop `factureDAcompte`), `preparerLienFactureDAcompte`, la page du client `src/app/factures/acompte/[jeton]/page.tsx` ; le PDF par jeton sous `atlas_app` |
| La facture des travaux nomme la facture d'acompte, seulement si elle existe | fait | `nomSurLaFacture`, `src/lib/acomptes-facture.ts` ; le papier (`facture-pdf.ts`) et l'écran (`ReglementsRecus.tsx`) ; un acompte sans elle garde son nom (test « un acompte sans facture d'acompte se dit comme avant ») |
| L'acompte facturé est tenu | fait | `retirerPaiementDans` refuse (`refusDeToucherUnAcompteFacture`), et toutes ses portes rendent le refus (`banque.ts`, `termines/tva/actions.ts`, `paiements-facture.ts`) ; la clé sans cascade et le déclencheur immuable en base ; seul le nom se change, et garde la TVA figée |
| Pas de TVA d'acompte sans devis envoyé (« Oui ça me vas ») | déjà au lot 1 | `refusDeLaFactureDAcompte` refuse un acompte sans TVA figée |
| Elle se garde dix ans, part avec ses données, et s'efface avec le compte | fait | `cequiDoitRester` (`donnees-client.ts`), `derniere_echeance_de_l_archive` redéfinie en 0256, `export-entreprise.ts` et `objets-stockes.ts`, `fermeture-compte.ts` (`FICHIERS_PAR_TABLE`) |
| Après la revue : elle se rouvre depuis la facture des travaux, la fiche du client et son dossier, et les gestes refusés ne s'offrent plus | corrigé | voir « La revue indépendante » |

## Ce que la correction a supprimé

- `seulSonNom`, règle écrite dans le dépôt (`paiements-facture.ts`) : elle
  descend dans `src/lib/facture-d-acompte.ts` (`seulSonNomChange`), à côté de
  `reglementTenu`, que l'écran lisait en ligne.
- Le petit texte « facture F… » de `ReglementsRecus.tsx`, qui ne s'ouvrait
  pas : c'est maintenant le lien vers la pièce.
- Le cas e2e « revenu au planning, l'acompte facturé ne se retire plus », qui
  touchait une feuille que l'écran n'ouvre plus : il vérifie que la note est
  éteinte, et le refus du serveur reste fixé par la suite base.
- L'export `nouveauJeton` d'`envois-factures.ts`, un instant ajouté : c'était
  un doublon de `genererJeton` (`envois-devis.ts`), repris à sa place.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot, non commités | `git status --porcelain \| wc -l` ; `git diff --stat \| tail -1` | 47 entrées : 10 nouvelles (dont 3 dossiers de routes, ce document et sa page) et 37 fichiers modifiés, 581 lignes ajoutées et 63 retirées |
| les portes du retrait d'un règlement | `git grep -n "retirerPaiement\(Dans\)\?(" -- src` | 9 lignes : la définition, son enveloppe, et 7 appels, tous lisent le refus |
| les lecteurs de la table neuve | `git grep -ln "facturesDAcompte" -- src` | 7 fichiers (schéma, dépôt neuf, paiements, export, fiche client, dossier client, donnees-client) |
| les adresses de son écran | `git grep -n "facture/acompte/" -- src` | 2 : le planning et la facture des travaux |
| les tables portant une entreprise, exportées ou exclues | `npx tsx scripts/test-export-entreprise.ts` | 0 oubliée (rouge avant : les deux tables neuves) |
| les colonnes de clé d'objet | `npx tsx scripts/test-objets-stockes.ts` | 0 oubliée (rouge avant : `factures_d_acompte.pdf_storage_key`) |
| les suites (hors navigateur) qui importent un module touché | `grep -lE "<les modules du lot>" scripts/test-*.ts \| grep -v -- -e2e` | 166 à la première passe ; 68 rejouées après les corrections de la revue |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `retirerPaiement` et `retirerPaiementDans` rendent un refus | `git grep -n "retirerPaiement\(Dans\)\?(" -- src` : 7 appels, chacun lit le refus | la banque (`defaireReponse`), Ma TVA (`retirerPaiementAction`), la facture (retirer, « Facture acquittée » brouillon et émise), le planning | `test-facture-d-acompte-db.ts` (trois portes refusées) et les 166 suites : vertes |
| `majReglementRecu` refuse tout sauf le nom, qui garde la TVA figée | `corrigerAcompteDuChantier` refuse aussi | `git grep -n "majReglementRecu(\|corrigerAcompteDuChantier(" -- src` : 4 lignes, la feuille de la facture et du planning | `test-facture-d-acompte-db.ts` (une marque posée sur la TVA reste après le renommage) : vert ; sabotée : rouge |
| `ReglementRecu.factureDAcompte`, `ReglementEnregistre.factureDAcompteId` | `npx tsc --noEmit` exige le champ partout où un règlement se construit | le papier de la facture et ses aides de test (`test-facture-pdf.ts`, `test-libelle-sans-limite-pdf.ts`, `test-papier-devis-facture.ts`, `appli/scripts/facture-d-acompte/figer.mts`) | `tsc` : 0 erreur ; `test-acompte-coche-e2e.ts` : vert (rouge un temps : le rond éteint sur toute facture arrêtée, corrigé) |
| `PaiementEnregistre.factureDAcompte` (Ma TVA) | même lecture que `lireReglements` | `EnAttenteDePaiement.tsx`, `ventes-du-dossier.ts` (ne la lit pas) | `test-facture-d-acompte-db.ts` (« Ma TVA la nomme ») : vert ; sabotée : rouge |
| la fiche du client range la facture d'acompte avec ses factures | son dossier téléchargé lit ses sources par registre (`sourcesDuDossier`) : corrigé aussi | `chargerFicheClient` : la fiche, Vos clients, l'assistant (`lire-dossier-client.ts`), le dossier `.zip` | `test-facture-d-acompte-db.ts` (fiche et dossier) : vert ; les deux sabotés : rouges ; `test-fiche-client-e2e.ts` : vert |
| `derniere_echeance_de_l_archive` redéfinie | `grep -n "FROM " drizzle/0256_facture_d_acompte.sql` : la fonction relit toutes les pièces datées de 0210, plus la neuve | `grep -rln "derniere_echeance_de_l_archive" drizzle src` : 3 fichiers (0210, 0256, `fermeture-compte.ts:495`) | `test-facture-d-acompte-db.ts` (2037-12-31) : vert ; la fonction sans la table : rouge (2035-12-31) |
| le déclencheur immuable laisse passer la porte de 0209 | `grep -ln "effacement_du_compte_autorise(OLD" drizzle/*.sql` : 2 fichiers, celui de l'avoir et 0256 | `grep -n "factures_d_acompte" src/server/repositories/fermeture-compte.ts` : la purge table par table | `test-fermeture-compte-db.ts` : vert ; la porte fermée : rouge |
| les routes neuves, fermées au commercial | `grep -n "FACTURE_DU_CHANTIER" src/lib/acces-roles.ts` : `:153` et `:359`, le motif de la facture couvre `/chantiers/<id>/facture/acompte` | `git grep -n "FACTURE_DU_CHANTIER" -- src \| wc -l` : la garde des pages et des routes | `npx tsx scripts/test-acces-roles.ts` : vert après la mise à jour de sa liste |
| `donnees-client.ts`, `export-entreprise.ts`, `objets-stockes.ts`, `fermeture-compte.ts` | `npx tsx scripts/test-export-entreprise.ts` et `test-objets-stockes.ts` cherchent toute table oubliée : 0 | `git grep -ln "cequiDoitRester\|FICHIERS_PAR_TABLE\|OBJETS_STOCKES\|exporterEntreprise" -- src` : 5 fichiers, l'effacement, la sauvegarde, la cohérence des fichiers | `test-export-entreprise.ts`, `test-objets-stockes.ts`, `test-fermeture-compte-db.ts`, `test-rangement-sauvegarde.ts` : verts |

## Ce qui a été fait autrement, et pourquoi

- **« La faire » aussi sur la facture des travaux**, sur son « oui » du
  22 décembre au soir : le planning ne montre plus les acomptes une fois la
  facture née. Le même bouton que la planche B, sous le nom de l'acompte
  (`ReglementsRecus.tsx`, `faire-la-facture-d-acompte-sur-la-facture`), sans
  planche neuve : c'est l'élément de la B, posé où il l'a demandé. **Tant que
  la facture des travaux n'est pas partie** : faite après, la facture
  d'acompte facturerait une seconde fois la somme que la facture des travaux
  déduit déjà ; le serveur le refuse (`refusDeLaFactureDAcompte`,
  `travauxPartis`). Le planning et la facture lisent la même règle
  (`offreLaFactureDAcompte`), qui ne l'offre plus sous un acompte sans devis
  parti (il était offert, puis refusé).
- **La flèche de retour de son écran** dit « Retour au planning » : ce n'est
  que le repli. Elle ramène d'abord à la page d'avant
  (`src/components/atlas/FlecheRetour.tsx:83`), planning ou facture.
- **Le FEC la nomme, sur sa réponse du 22 décembre au soir** (*« Met le
  numéro que tu penses être le bon elle pourra le changer dans tout les
  cas »*) : l'écriture de l'acompte reste au jour reçu, où la TVA est due, et
  prend pour pièce le numéro et la date de sa facture d'acompte quand elle
  existe (`EntreeDuFec.facturesDAcompte`, `piecesDesAcomptes`) ; sans elle, le
  devis, comme avant. Vu dans un FEC composé : `4191 … F2026-000001 20261222`.
  **La liste des factures du dossier** ne la montre toujours pas : l'y ajouter
  compterait deux fois la vente que la facture des travaux porte ; c'est la
  seconde moitié de la question 14 à sa
  comptable (`appli/soignee/questions-au-comptable.html#q14`), pas décidé ici.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npx tsc --noEmit` | 0 erreur |
| `scripts/test-facture-d-acompte-db.ts`, base montée, sous `atlas_app` | 27 sur 27 |
| suites qui importent un module du lot | 166 à la première passe (5 rouges, toutes du lot, corrigées : `acces-roles`, `acomptes-notes-db`, `export-entreprise`, `objets-stockes`, l'archive) ; 68 rejouées après la revue : 68 sur 68 |
| suites navigateur | `facture-d-acompte`, `acomptes-notes`, `facture-au-client`, `transmission`, `message-au-client`, `acompte-coche`, `papier-facture`, `devis-facture-a-l-encre`, `retour-apres-ecriture`, `garder-ses-factures`, `acces-comptable`, `pour-mon-comptable` : 10 sur 12, puis les deux rouges corrigés (le rond éteint, `innerText` sur un numéro coupé exprès) ; après la revue, `facture-d-acompte` (9 cas), `acompte-coche`, `acomptes-notes`, `fiche-client` : 4 sur 4, deux fois pour `facture-d-acompte` |
| gardes | `pas-de-pansement`, `pas-de-code-mort`, `couches`, `chartes-lisibles`, `nom-cause`, `aucune-fleche`, `chiffre-dans-la-case`, `une-seule-recherche`, `pas-de-doublon`, `acces-roles`, `mode-emploi` (rouge, puis la page du client citée dans sa fiche), `todo-sans-titre-menteur` : verts ; `garde-doublons` et `garde-tirets` : `{}` |
| sabotages | 12, tous rouges puis rendus : le verrou, le particulier, le `set_config` du jeton, l'expiration, `nomSurLaFacture`, l'aperçu, la TVA au renommage, l'archive, la porte d'effacement, la fiche client, le dossier, Ma TVA |
| écrans regardés | au planning, « Pas de facture d’acompte » et « La faire » ; son écran (« F2026-000005 », « 360,00 €, devis 2026-000006, le 22/12/2026 », « Voir la facture », « Envoyer la facture d’acompte au client ») ; la page de son client (« FACTURE D’ACOMPTE », « Télécharger ma facture ») ; la facture des travaux (« Acompte 30 % », « facture F2026-000003 » souligné, « Net à payer 840,00 € ») ; après la revue, la fiche du client (`npm run voir -- "/clients/<id>?registre=factures"` : « Facture d’acompte, 360,00 €, n° F2026-000001, 22 déc. 2026 » sous la facture des travaux) et Ma TVA (`npm run voir -- /termines/tva --large` : « Acompte payé le 22/12/2026 par chèque, 360,00 € », sans croix) |
| « La faire » sur la facture (après son oui) | `test-facture-d-acompte-db.ts` : 30 sur 30 (trois cas neufs : faite depuis la facture, refusée la facture partie, pas offerte sans devis) ; trois sabotages rouges puis rendus ; `test-acomptes-notes-db`, `test-acompte-coche-db`, `test-paiements-facture-db` : verts ; suites navigateur `facture-d-acompte` (10 cas, dont « La faire » sur la facture), `acomptes-notes`, `acompte-coche` : 3 sur 3 ; regardé : sous « Acompte 30 % », « Pas de facture d’acompte » et « La faire », puis « facture F2026-000010 » souligné à sa place |
| La pièce au FEC (après sa réponse) | `npx tsx scripts/test-fec-acomptes.ts` : 7 sur 7 (un cas neuf), saboté : rouge ; `test-facture-d-acompte-db.ts` (`piecesDesAcomptes`, sous `atlas_app`, une autre entreprise ne lit rien) ; `test-dossiers-comptables-db`, `test-acompte-par-la-banque-db`, `test-tva-d-un-acompte-db`, `test-dossier-trois-fichiers`, `test-fec-au-hasard`, `test-ecritures-correctives`, `test-achats-par-la-piece` : verts ; le FEC d'un dossier composé sur la base de démonstration : la ligne 4191 porte `F2026-000001` |
| Batterie | **pas jouée** : « Ne lance pas la batterie » |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le dossier non commité. Neuf
trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `node scripts/verifier-memoire.mjs`, `ls docs/lot-facture-d-acompte.md` | 1. ce document manquait | écrit ici ; `node scripts/verifier-memoire.mjs` : « Mémoire du dépôt cohérente » |
| `git grep -n "facture/acompte/" -- src` | 2. la facture des travaux née, la pièce ne se rouvrait ni ne s'envoyait plus | corrigé : « facture F… » sous l'acompte ouvre son écran (`ReglementsRecus.tsx`, `ReglementEnregistre.factureDAcompteId`) ; cas e2e « la facture des travaux née, son numéro sous l'acompte rouvre la facture d'acompte » |
| `sed -n 50,56p 'src/app/api/clients/[id]/dossier/route.ts'` | 3. absente de la fiche du client et de son dossier | corrigé : `chargerFicheClient` la range avec les factures (`facturesDAcompteDesChantiers`, réemployée), `sourcesDuDossier` lit son papier ; test et deux sabotages |
| `grep -n "factureDAcompte" src/app/planning/AcomptesDuChantier.tsx src/app/termines/tva/EnAttenteDePaiement.tsx` | 4. la note du planning et la croix de Ma TVA s'offraient, puis le serveur refusait | corrigé : la note est éteinte, la croix n'est plus posée (`PaiementEnregistre.factureDAcompte`) ; test base et cas e2e |
| `git grep -n -i "facture d.acompte" -- src/lib/fiches-mode-emploi` | 5. le mode d'emploi n'en disait rien | corrigé (`npx tsx scripts/test-mode-emploi.ts` : 39 sur 39) : la fiche « planning-acomptes » (« La faire » en preuve) et celle de la page du client |
| `git grep -n "<AcomptesDuChantier" -- src` | 6. « Retour au planning » depuis la facture à créer | écarté : la flèche ramène à la page d'avant, le libellé n'est que le repli (`FlecheRetour.tsx:83`) |
| `grep -n "export function refus" src/lib/facture-d-acompte.ts` | 7. deux renvois faux (l'adresse du PDF, le nom du refus) | corrigés (`factures-d-acompte.ts`, `0256_facture_d_acompte.sql`) |
| `sed -n 95,130p src/server/repositories/factures-d-acompte.ts` | 8. le papier imprimait le nom du client du jour, la ligne celui que l'acompte a figé | corrigé : un seul `nomDuClient`, le nom figé |
| `git grep -n "seulSonNom\|const tenu" -- src` | 9. deux règles hors de `src/lib/` | corrigé : `seulSonNomChange` et `reglementTenu`, `src/lib/facture-d-acompte.ts` |
| ce qu'elle n'a pas pu vérifier | `tsc`, les suites, la migration habitée, l'effacement du compte | joués : `npx tsc --noEmit` (0 erreur), `npx tsx scripts/test-fermeture-compte-db.ts` (29 sur 29), « Les contrôles » ; 0256 n'écrit sur aucune ligne existante (deux tables neuves et une fonction redéfinie) |

## La mesure

- trouvé par la revue : 8 (les trouvailles 1 à 5 et 7 à 9 ; la sixième écartée)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| Question 14 : la pièce choisie au FEC lui convient-elle, et veut-elle les factures d'acompte dans la liste des factures du dossier | sa comptable |
| La batterie (`npm run verifier:avant-livraison`, niveau 3), puis `main` : il a dit « Ne lance pas la batterie » le 22 décembre au soir | lui |
