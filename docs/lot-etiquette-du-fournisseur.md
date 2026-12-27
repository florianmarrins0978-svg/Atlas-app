# L'étiquette du photinia : pourquoi aucun prix, retirer un devis reçu, et la planche des prix d'un fournisseur

*Lot du 26 décembre 2026, complété le 27, branche `claude/blissful-galileo-6y17q0`. Niveau 3 (l'argent : devis) : la batterie `npm run verifier:avant-livraison` attend ton « oui », et `main` ton go.*

## Le verdict

| Ta demande | Verdict | Le fichier qui le fonde |
|---|---|---|
| Pourquoi l'étiquette n'a donné aucun prix | **Expliqué, et la cause se dit désormais à l'écran.** Ton étiquette n'imprime que « PV Public TTC », le prix de vente au public. La lecture ne prend qu'un prix d'achat hors taxes : elle l'a écarté, à bon droit. Mais une panne de lecture (crédit, clé) donnait la même phrase, parce que la raison était jetée en route. C'est corrigé : la prochaine photo dira pourquoi. Confiance : environ 55 % « prix TTC écarté », 40 % « lecture en panne ». Pas vérifiable ICI : le crédit OpenAI de cette session est épuisé, et les journaux de ton espace ne sont pas lisibles d'ici | `src/lib/devis-fournisseur-lu.ts` (`prixAProposer`), `src/app/reglages/fournisseurs/actions.ts` (`lireLeFichier`) |
| Supprimer les photos du bas | **Codé.** « Retirer » sous chaque devis reçu, « Annuler » pendant six secondes, comme pour une ligne de prix. Une facture ne se retire pas : ses totaux ont pu entrer dans Ma TVA. La planche le montre à côté de ta capture (« Les devis reçus », Aujourd'hui et Codé), sur l'onglet « Devis » figé après deux vrais dépôts | `src/app/reglages/fournisseurs/FournisseursPartenaires.tsx`, `src/server/repositories/fournisseurs-partenaires.ts` (`retirerDevisRecu`), `src/lib/achat-tva.ts` (`seRetire`) |
| Les devis supprimés n'enlèvent pas les lignes de prix ajoutées (27 décembre) | **Corrigé.** Un devis retiré emporte ses prix, et ceux qu'il avait remplacés reviennent ; « Annuler » rend tout. Un prix tapé après lui reste, sans son montant barré. Limite : un remplacement fait avant ce lot n'a pas de trace, son devis retiré part sans rien rendre | `src/server/repositories/fournisseurs-partenaires.ts` (`retirerDevisRecu`), `src/lib/prix-achat.ts` (`prixQuiRevient`, `prixAvantApresRetrait`), `drizzle/0262_un_devis_retire_emporte_ses_prix.sql` |
| Scanner les étiquettes en pépinière | **Dessiné, rien de codé.** Le prix d'une étiquette : **A**, ton choix du 27 décembre (« Je choisis la A ») : tu tapes le tien, le prix public reste en note | `appli/soignee/prix-du-fournisseur.html` |
| Le scan et « Importer un fichier » (photo, photothèque, PDF) là où l'on ajoute un prix | **Dessiné, rien de codé.** Sous « Ajouter ce prix » | même planche |
| Toucher une ligne pour changer son prix, retirer plusieurs lignes, augmenter tous les prix de 5, 10, 15 % ou d'un pourcentage tapé | **Dessiné, rien de codé.** La hausse reprend la feuille du pourcentage du devis (`FeuilleDuTaux`) | même planche |
| Vérifier qu'il n'y a ni doublon ni rustine, tout corriger à la racine, des essais en base réelle sur plusieurs situations (27 décembre) | **Fait.** Six défauts dans le code, corrigés à la racine : deux devis retirés au même instant faisaient revenir le prix d'un devis retiré ; « Annuler » disparaissait quand on changeait d'onglet ; l'écran décidait encore deux fois qu'une facture n'a pas de tiroir ; la marge du tiroir, écrasée d'un `!` sur neuf écrans ; deux règles en double (comparer deux prix, compter les lignes laissées de côté). Une suite neuve en base réelle joue douze situations, sous le rôle de l'appli | `src/server/repositories/fournisseurs-partenaires.ts` (`retirerDevisRecu`), `src/app/reglages/fournisseurs/FournisseursPartenaires.tsx`, `src/components/atlas/TiroirDesRetires.tsx`, `scripts/test-devis-retire-emporte-ses-prix-db.ts` |

## Ce qui se passait

Sur la fiche d'un fournisseur, une photo déposée était gardée, puis lue. Si la lecture ne rendait aucune ligne, l'écran disait « Devis gardé. Cause n'a pas pu en lire les prix : tapez-les dans « Prix » ». `lireLeFichier` rendait `null` dans trois cas différents : la lecture refusée par le fournisseur d'IA (crédit, clé, délai), une exception, ou un papier lu sans aucun prix hors taxes. La raison du refus était jetée (`return lu.ok ? lu.devis : null`).

Ta capture montre l'étiquette couchée. Agrandie, elle porte « PV Public TTC ». La consigne du lecteur dit « Jamais un prix TTC » et « Tu ne DEVINES jamais » : un prix public n'est pas ton prix d'achat (`TODO.md` l'avait déjà tranché : « ses prix à lui, pas des prix publics »).

## La correction

- `lireLeFichier` rend la `LectureDuDevis` entière : la raison d'un refus arrive à l'écran, et se journalise. Le type est descendu dans `src/lib/devis-fournisseur-lu.ts`.
- `prixAProposer` dit ce qui est proposé, et sinon pourquoi rien : la raison de la lecture, « Cause n'y a trouvé aucun article. », ou les lignes laissées de côté.
- `ecarteesEnMots` dit les lignes laissées de côté d'une seule façon, sur la fiche et sur le plan d'arrosage, qui les taisait. Le compte réunit les lignes sans nom, sans prix hors taxes et, sur un tableur, les doublons : la phrase les nomme toutes.
- « Retirer » sous chaque devis reçu (`retirerDevisRecuAction`, `retirerDevisRecu`, `useRetraits`). Le fichier reste au stockage et part dans ta sauvegarde.
- Ses prix partent avec lui, dans la même transaction. Un prix remplacé garde désormais la trace de la ligne qu'il remplace (`prix_achat.remplace_id`, migration 0262, clé double dans l'entreprise) ; au retrait, celle-ci revient (`prixQuiRevient`), en passant les prix des devis retirés. Un prix plus récent reste, et son prix barré prend celui d'avant le devis retiré (`prixAvantApresRetrait`, `prixBarre`).
- À l'écran, pendant « Annuler », les prix du devis se masquent avec lui (`prixEncoreLa`), et un document déposé dans ces six secondes ne les rapproche plus.
- Le tiroir des retraits garde une ligne écrite masquée jusqu'à ce que la page redemandée soit peinte (`useRetraits`, `ecrits`). Avant, elle reparaissait entre la réponse de l'écriture et ce retour : 48 ms en local pour les deux prix du devis retiré, davantage sur ton téléphone. Le défaut valait pour les dix-sept écrans qui retirent.
- Le tiroir des retraits contracte « de » : « Annuler le retrait du devis », plus « de le devis » ; et la remise du devis est féminine (`deLibelle`).
- Le 27 décembre, sur ta demande de tout vérifier :
  - **un retrait de devis à la fois par société** : `retirerDevisRecu` verrouille la ligne de la société avant de lire la chaîne des prix. Deux devis de la même chaîne retirés ensemble lisaient chacun la chaîne d'avant l'autre, et le prix d'un devis retiré revenait en vigueur ;
  - **les deux tiroirs de la fiche ne dépendent plus de l'onglet** : chacun se pose sous sa liste, et en bas de la fiche sur les autres onglets ;
  - **le tiroir des retraits n'impose plus de marge** : chaque écran pose la sienne (`className`), au lieu d'écraser celle du tiroir d'un `!` ; la garde des pansements dénonce désormais ce `!` dans une ligne ajoutée ;
  - **deux règles en double ramenées à une** : `memeValeur` (deux prix écrits sont-ils le même) descend dans `src/lib/euros.ts`, et le prix barré la lit ; `lignesLaisseesDeCote` écrit le compte des lignes laissées de côté pour l'import des tarifs et pour la fiche du fournisseur.

## Ce que la correction a supprimé

- La phrase « Cause n'a pas pu en lire les prix », à ses deux places, et le booléen `luRien` qui la commandait.
- Le `null` de `lireLeFichier` qui confondait trois causes, et son commentaire « Jamais d'échec : sans lecture, `null` ».
- Le type `LectureDuDevis` du service (`lire-devis-fournisseur.ts`), descendu dans `src/lib/`.
- La seconde formule des lignes écartées (« N lignes sans prix lisible, à taper. »), fausse pour un doublon et une ligne sans nom.
- La décision « une facture ne se retire pas » prise par l'écran (`!facture &&`) : l'écran lit `seRetire`.
- « le remise » dans le libellé du retrait de la remise.
- La phrase « comme les prix déjà pris de ce devis » (ici et dans `ARCHITECTURE.md` §773) : ils ne restent plus.
- Le calcul du prix barré écrit dans `remplacerPrixAchat` : il vit dans `prixBarre`, lu aussi au retrait.
- « pas mesuré » au sujet du rafraîchissement dans `ARCHITECTURE.md` (§ du tiroir) : mesuré et corrigé.
- Le 27 décembre :
  - la marge `mx-[26px]` imposée par `TiroirDesRetires`, et les dix `!` qui l'écrasaient (neuf écrans de `main`, plus le second tiroir de ce lot), avec leurs commentaires, dont celui de `ReglagesClient.tsx` qui disait à tort que `!mx-0` ne fait rien ;
  - les deux derniers `!facture &&` de la fiche (le tiroir des devis, le refus d'un retrait) ;
  - la seconde écriture du compte (« Une ligne laissée de côté ») et le pluriel écrit à la main dans `ImportTarifs.tsx` ;
  - `memeValeur` dans `src/lib/hausse-du-devis.ts` (déplacée, pas copiée) et la comparaison en chaîne du prix barré ;
  - dans `test-fournisseurs-devis-e2e.ts`, la seconde requête « ce devis est-il retiré ? », écrite deux fois.

## Ce qui a été fait autrement, ou refusé, et pourquoi

| Quoi | Pourquoi |
|---|---|
| Le prix TTC de l'étiquette n'est pas pris pour ton prix d'achat | Un prix inventé est interdit (`CLAUDE.md` §4). La planche proposait deux façons de le compter ; tu as choisi A le 27 décembre : tu tapes le tien |
| Une facture reçue ne se retire pas | Ses totaux ont pu entrer dans Ma TVA et au dossier de ta comptable : un retrait la laisserait sans pièce |
| Le fichier d'un devis retiré reste au stockage | Comme un véhicule retiré : ta sauvegarde emporte aussi les lignes retirées et leur fichier |
| « Retirer » codé sans planche | C'est le geste de tous les retraits de l'appli, à la même place que le « Retirer » d'une ligne de prix, avec le même tiroir. Rien de neuf à dessiner. Si tu le veux ailleurs, dis-le |
| Un remplacement d'avant ce lot ne rend rien au retrait de son devis | Il n'a laissé aucune trace de la ligne remplacée. La retrouver par le nom ou la date pourrait rendre le mauvais prix : `.claude/rules/migrations.md`, « jamais une valeur plausible ». Le geste « Annuler » protège pendant six secondes ; après, le prix se retape |
| La planche ne change pas pour les prix d'un devis retiré | Rien ne change à l'écran sauf ce qui disparaît : les prix partent avec la ligne du devis. La planche ne montre aucun prix lu sur ces deux photos, elle n'a donc rien à montrer qui part |
| La raison du fournisseur d'IA affichée telle quelle | C'est la phrase prévue pour l'écran dans toute l'appli : 17 lignes de 9 services la rendent ainsi (`grep -rn "raison: r.erreur.message" src`) |
| Le verrou est posé dans `retirerDevisRecu`, pas dans `remplacerPrixAchat` | Un remplacement retire l'ancien prix sous condition qu'il soit encore en vigueur : si un retrait l'a pris d'abord, le remplacement échoue et la ligne se compte refusée ; s'il passe d'abord, le retrait relit la chaîne après lui. Seuls deux retraits se gênaient |
| « 1 ligne laissée de côté », pas « Une ligne » | La phrase de l'import des tarifs, déjà sur `main`, est gardée ; celle de la fiche, neuve dans ce lot, s'y range |
| Les tiroirs de la fiche descendent en bas sur les autres onglets, au lieu de rester sous leur liste | Leur liste n'est pas montée sur un autre onglet ; le bas de la fiche est la place que le tiroir prend déjà sous une liste courte |

## La demande

> J'ai mis cette photo-là chez mon fournisseur. Ces deux photos, donc la photo d'une étiquette d'un Fotinia. Et je comprends pas pourquoi il n'a pas réussi à me l'intégrer dans l'application en me proposant du coup le prix. Comme on fait avec un devis. Et ce que j'aimerais aussi, c'est peut-être d'intégrer un scan chez les fournisseurs pour qu'ils puissent passer en pépinière, scanner les produits et que ça les intègre directement dans la catégorie fournisseur. Et je veux également pouvoir supprimer les photos qui est en bas. Parce que là, les deux, elles restent et si je veux les virer, je peux pas.

> D'ailleurs, quand je vais chez mon fournisseur et que je veux ajouter un prix à cet endroit-là, c'est là où il faudrait mettre le scan et la possibilité d'importer un fichier. Tu mets importer un fichier et en cliquant dessus, tu mets prendre une photo, la photothèque ou le PDF.

> Une fois que les prix seront établis, il faut sur chaque ligne de prix pouvoir cliquer et modifier le prix si admettons le prix change. Il faut pouvoir supprimer une ligne, ou plusieurs lignes d'ailleurs. Et en haut, j'aimerais la possibilité de rajouter un pourcentage comme on a fait sur le devis. Admettons si tous les ans, au lieu de changer à chaque fois les prix 1 à 1, on rajoute 5, 10, 15% en plus sur l'ensemble des prix. Donc tu fais comme pour le devis, la possibilité de choisir 5, 10, 15 ou de taper un pourcentage soi-même.

Le 27 décembre 2026 :

> les devis supprimés n'enlèvent pas les lignes de prix ajoutées. ?

> Je choisis la A

> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` (après le commit du 27 et la fusion de `main`) | 35 |
| écrans atteints | `npm run niveau` | 88 (le tiroir des retraits sert presque partout) |
| appelants de `deposerDevisRecuAction` | `grep -rl "deposerDevisRecuAction" src scripts` | 5 |
| lecteurs du compte des lignes écartées | `grep -rln "ecartees" src --include=*.ts --include=*.tsx` (hors import des tarifs, dictée et `ImportTarifs`) | 4 |
| écrans qui montent le tiroir des retraits | `grep -rl "TiroirDesRetires" src --include=*.tsx` | 17 |
| libellés passés au tiroir | `grep -rn "\.retirer(" src/app src/components --include=*.tsx` | 18 |
| suites qui visent le libellé du tiroir | `grep -rln "Annuler le retrait" scripts` | 9 (hors `test-accord.ts`) |
| suites navigateur qui ouvrent la fiche d'un fournisseur | `grep -ln "reglages/fournisseurs" scripts/*e2e*.ts` | 5 |
| écritures de `prix_achat` | `git grep -nE 'insert\(prixAchat\)\|update\(prixAchat\)' -- src` | 7, toutes dans `fournisseurs-partenaires.ts` |
| appelants de `remplacerPrixAchat` et `retirerDevisRecu` | `grep -rl remplacerPrixAchat src scripts`, `grep -rl retirerDevisRecu src scripts` | 4 et 6 |
| fichiers qui montent le tiroir des retraits | `git grep -l 'useRetraits(' -- src` | 18 (le crochet compris), 18 appels |
| suites navigateur qui jouent le tiroir | `grep -lE "Annuler le retrait\|aria-label\^=\"Annuler" scripts/*e2e*.ts`, plus celles dont le nom dit retrait, supprimer, retirer, glisser | 13 |
| gestes de la planche joués | `node scripts/planche-figee/parcourir.mjs appli/soignee/prix-du-fournisseur.html …` | 26 gestes, 0 sans réponse |
| `!important` Tailwind dans un `className`, sur `main` puis ici | la commande sous ce tableau, sur `origin/main` puis sur la branche | 9 sur `main`, tous sur le tiroir des retraits ; 0 ici |
| tiroirs des retraits posés | `git grep -n '<TiroirDesRetires' origin/main -- src \| wc -l` | 18 |
| appelants de `memeValeur` | `git grep -n "memeValeur(" -- src` | 6 lignes : sa définition, `prixBarre`, `DevisCompletClient.tsx` (2), `lignes-prix.ts` (2) |
| lecteurs du compte des lignes laissées de côté | `git grep -n "lignesLaisseesDeCote(" -- src`, `git grep -n "ecarteesEnMots(" -- src` | 2 (`ImportTarifs.tsx`, `ecarteesEnMots`) ; `ecarteesEnMots`, 3 lecteurs (la fiche, le plan d'arrosage, `prixAProposer`) |
| appelants de `retirerDevisRecu` dans `src` | `git grep -n "retirerDevisRecu(" -- src` | 1, `retirerDevisRecuAction` |
| effacements pour de bon d'une société, d'un devis, d'un prix ou d'une entreprise | `git grep -nE 'delete\((societesAchat\|entreprises\|prixAchat\|devisRecus)\)' -- src` | 0 : seule la cascade de la base efface |
| suites hors navigateur du lot | `grep -lE "memeValeur\|prixBarre\|lignesLaisseesDeCote\|ecarteesEnMots\|prixAProposer\|retirerDevisRecu\|accepterLignesDuDevisAction\|laissée\|prixAncien\|remplaceId\|remplace_id" scripts/test-*.ts`, hors `-e2e`, plus les suites des tarifs, du prix d'achat au devis, des liens, de la suite sans banque et les gardes | 47 |

Le compte des `!important` (le motif « important Tailwind » de `scripts/test-pas-de-pansement.ts`) :

```bash
git grep -nE 'className=[^\n]*?(["'"'"'` ]![a-z][a-z0-9-]*-|[a-z][a-z0-9-]*-[^ "'"'"'`]*!["'"'"'` ])' origin/main -- src
```

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `lireLeFichier` rend la raison de la lecture | `grep -rn "lu.ok ? lu.devis : null" src` : 0 ; le plan d'arrosage la rendait déjà (`actions-fournisseurs.ts:103`) | `grep -rl "deposerDevisRecuAction" src scripts` : 5 | `npx tsx scripts/test-grand-ticket-db.ts` (vert), `npx tsx scripts/test-sans-banque-la-suite-db.ts` (49/49), `npm run test:e2e -- --seulement "fournisseurs-devis,sans-banque-la-suite"` (vertes) |
| `prixAProposer` et `ecarteesEnMots` | `grep -rl "ecartees" src --include=*.tsx` : 2 écrans, dont le plan d'arrosage qui taisait les lignes écartées, corrigé | `grep -rln "ecarteesEnMots" src` : 3 | `npx tsx scripts/test-devis-fournisseur-lu.ts` (22/22) ; `test-fournisseurs-devis-e2e.ts` compte les lignes écartées et joue un tableur sans prix déposé depuis la liste |
| Les lignes écartées sur le plan d'arrosage (`DepuisUnDevis.tsx`) | `grep -rl "ecartees" src --include=*.tsx` : 2 | `npm run niveau` : `/paysage/arrosage` | pas vérifiable ICI : le plan ne lit un devis que par l'IA, et aucun fournisseur d'essai ne lit d'image. La règle est jouée par `test-devis-fournisseur-lu.ts` ; `npx tsc --noEmit` vert |
| `retirerDevisRecu`, `retirerDevisRecuAction`, `seRetire` | `grep -rn 'devisRecus.genre, "devis"' src` : 0 (la règle vit dans `achat-tva.ts`) | `grep -rl "retirerDevisRecu" src scripts` : 5 | `npx tsx scripts/test-fournisseurs-partenaires-rls.ts` sous `atlas_app` (19/19 ; rouge à 18/19 sans la borne du genre) ; `test-fournisseurs-devis-e2e.ts` : Retirer, Annuler, rien d'écrit avant la fermeture, rien qui revient, aucun Retirer sur une facture |
| `deLibelle` dans le tiroir des retraits | `grep -rn 'retrait de \${' src` : 0 | `grep -rl "TiroirDesRetires" src --include=*.tsx` : 17 | `npx tsx scripts/test-accord.ts` (vert) ; `npm run test:e2e -- --seulement "le-client-s-est-trompe,glisser-supprimer,retrait-ne-revient-pas,supprimer-du-planning,catalogue-mes-mots,informations,corriger-la-facture,prix"` (vertes) |
| « la remise » au retrait de la remise | `grep -rn "retirer(CLE_REDUCTION" src` : 1 | `npm run niveau` : le devis | `npm run test:e2e -- --seulement "reduction-devis"` (verte) |
| Migration 0262 (`remplace_id`, unicité et clé double) | `test-liens-dans-l-entreprise-db.ts` exige une clé double entre deux tables de l'entreprise : la première version (clé simple) y était dénoncée | `npm run db:migrate` au démarrage de ton espace | `npx tsx scripts/test-migration-0262-base-habitee.ts` (5/5, sous `atlas_owner`, deux entreprises, FORCE RLS) ; `test-liens-dans-l-entreprise-db.ts` (vert ; la clé simple remise, la requête la dénonce) |
| `retirerDevisRecu` emporte ses prix | `git grep -nE 'insert\(prixAchat\)\|update\(prixAchat\)' -- src` : 7, un seul fichier ; aucune autre table ne vise `prix_achat` (`grep -c prixAchatId src/server/db/schema.ts` : 0) | `grep -rl retirerDevisRecu src scripts` : 6 | `test-fournisseurs-partenaires-rls.ts` sous `atlas_app` (19/19 ; rouge « n'est pas revenu » sans le retour, rouge « garde son montant barré » sans le recalcul) ; `test-prix-achat.ts` (26/26) |
| `useRetraits` garde l'écrit masqué jusqu'à la page redemandée | `git grep -l "<TiroirDesRetires" -- src` : 18 tiroirs, tous nourris par le crochet (`TiroirDuBas.tsx:194` le reçoit de son parent) | `git grep -l 'useRetraits(' -- src` : 18 fichiers, le crochet compris | `test-fournisseurs-devis-e2e.ts` étape 7 ter : aucune ligne ne reparaît, rouge à `[0,2,0]` sur l'ancien crochet ; 26 suites navigateur des retraits (corriger-la-facture, glisser-ligne-facture, glisser-supprimer, glisser-une-ligne, ia-03, informations, le-client-s-est-trompe, prix, retirer-sans-casser-le-lien, retrait-differe, retrait-ne-revient-pas, supprimer-du-planning, catalogue-mes-mots, fiche-entretien, photos, marche-arriere, et celles que ces motifs prennent) : 26/26, 136 contrôles |
| `prixEncoreLa` et la lecture pendant « Annuler » (`connus`) | `grep -n "societe\.prix\b" FournisseursPartenaires.tsx` : 1, la source de `restants` | `/reglages/fournisseurs` | `npm run test:e2e -- --seulement "assistant-joint-le-devis,fournisseurs-devis,marche-arriere,prix-negatif-partout,sans-banque-la-suite"` (les 5 qui ouvrent la fiche d’un fournisseur) : 5/5 |
| La planche | les classes absentes de la feuille de l'appli : 2 (`bottom-4`, `h-[74px]`), passées en style | `appli/essais.html` : 1 lien | `node scripts/planche-figee/parcourir.mjs` : 26 gestes, 0 sans réponse, aucune erreur ; un contrôle des effets (changer, augmenter, retirer, annuler, étiquette B, puis retirer un devis, l'annuler, retirer les deux, six secondes) : 13/13, rouge à 3 échecs sur la planche d'avant la correction. Le téléphone du fournisseur d'essai est fictif (01 23 45 67 89) : la page est publique |
| Le verrou de la société dans `retirerDevisRecu` | `git grep -n '\.for("update"' -- src` : 45 lignes, celui-ci compris, même écriture ; un retrait de prix seul (`retirerPrixAchat`) ne lit aucune chaîne, il n'en a pas besoin | `git grep -n "retirerDevisRecu(" -- src` : 1, l'action | `npx tsx scripts/test-devis-retire-emporte-ses-prix-db.ts` sous `atlas_app` : 12/12, trois fois ; sans le verrou, rouge quatre fois sur quatre (5, 7, 9 et 5 chaînes fautives sur 16) ; `test-fournisseurs-partenaires-rls.ts` 19/19 |
| Les deux tiroirs de la fiche hors des onglets, et les deux `!facture &&` retirés | `git grep -n '!facture &&' -- src/app/reglages/fournisseurs` : 0 | `/reglages/fournisseurs` seul | `test-fournisseurs-devis-e2e.ts` : « Annuler » d'un devis touché sous « Prix », et d'un prix touché sous « Devis » ; rouge sur l'ancien écran (« Annuler le retrait du devis » introuvable), rouge quand seul le tiroir des prix reste lié à son onglet (« Annuler le retrait du prix » introuvable), vert corrigé. Écran regardé sur le jeu de démo : le tiroir est en bas de « Prix », « Annuler » rend le devis |
| La marge du tiroir posée par chaque écran | la commande sous les inventaires : 9 `!` sur `main`, 0 ici ; `scripts/test-pas-de-pansement.ts` les dénonce désormais (7 marqueurs), rouge sur une ligne neuve `className="mb-3 !mx-[26px]"` | `git grep -n '<TiroirDesRetires' origin/main -- src` : 18 | marges calculées avant et après pour les 18 tiroirs : 0 écart ; mesurées dans le navigateur sur 6 écrans, identiques (`/`, `/paysage/fiche`, prix, informations et devis du chantier, `/planning`) ; les 6 autres ne montent leur tiroir qu'après un geste, couverts par le seul calcul ; 50 suites navigateur des écrans touchés : 50/50 |
| `memeValeur` descendue dans `euros.ts`, lue par `prixBarre` | `git grep -nE "export function meme" -- src/lib` : 11, une seule sur les prix | `git grep -n "memeValeur(" -- src` : 6 lignes | `npx tsx scripts/test-hausse-du-devis.ts` (vert), `test-reprise-du-devis-db.ts` (12/12), `test-prix-achat.ts` (26/26) |
| `lignesLaisseesDeCote` | `git grep -n "laissée" -- src/app/reglages/ImportTarifs.tsx src/lib/devis-fournisseur-lu.ts` : la phrase n'est plus écrite qu'une fois | `ImportTarifs.tsx`, `ecarteesEnMots` (fiche, plan d'arrosage) | `test-import-tarifs.ts`, `test-import-tarifs-db.ts` (7/7), `test-devis-fournisseur-lu.ts` (22/22), suite navigateur `import-tarifs` (verte) ; la planche recomposée : une ligne change (« 1 ligne laissée de côté ») |

## La revue indépendante

Le skill `revue-des-oublis`, en lecture seule, sur le diff avant ce document : 13 trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `git status --porcelain docs/` | 1. pas de document de retour | corrigé : ce document, contrôlé par `manquesDuDocument` (`scripts/_document-de-retour.mjs`) |
| `sed -n 9,17p CHANGELOG.md` | 2. ni `CHANGELOG.md` ni `TODO.md` | corrigé : `CHANGELOG.md` sous le 26 décembre, `TODO.md` en tête |
| `git grep -n '\.ecartees' -- src/app/paysage` | 3. le plan d'arrosage taisait les lignes écartées (« 0 ligne lue » sans pourquoi) | corrigé : `DepuisUnDevis.tsx` dit `ecarteesEnMots`, compté sur les lignes lues |
| `sed -n 130,141p src/lib/devis-fournisseur-lu.ts` | 4. « sans prix hors taxes » accusait à tort une ligne sans nom ou un doublon de tableur | corrigé : `ecarteesEnMots` nomme toutes les causes ; joué par `test-devis-fournisseur-lu.ts` (un tableur avec un doublon, une ligne sans nom, une sans prix) |
| `git grep -n 'ecartees' -- src/app/reglages/fournisseurs` | 5. deux formules pour le même compte sur le même écran | corrigé : la fiche lit `ecarteesEnMots` (`data-atlas="lignes-ecartees"`), l'ancienne phrase est supprimée |
| `git grep -n 'lu-sans-prix' -- scripts` | 6. la phrase du devis déposé depuis la liste n'était jouée par aucune suite | corrigé : étape ajoutée à `test-fournisseurs-devis-e2e.ts`, un tableur sans prix, puis « Ne rien créer » n'écrit rien |
| `grep -c 'retirer-le-devis' appli/soignee/prix-du-fournisseur.html` | 7. « Retirer » codé sans planche (§3 bis) | écarté : c'est le geste existant (`useRetraits`, `TiroirDesRetires`), à la place du « Retirer » d'une ligne de prix (`FournisseursPartenaires.tsx:1053`), sur ta demande directe. Dit plus haut, à contester si tu veux |
| `git grep -n '!facture &&' -- src/app/reglages/fournisseurs` | 8. la règle « une facture ne se retire pas » décidée par l'écran | corrigé : `seRetire` et `GENRE_QUI_SE_RETIRE` dans `src/lib/achat-tva.ts`, lus par la page et le dépôt |
| `git grep -n 'pas pu en lire\|LectureDuDevis' -- '*.md' docs` | 9. `HANDOVER.md`, `ARCHITECTURE.md` et un renvoi périmés | corrigé : `HANDOVER.md:1253`, `ARCHITECTURE.md` §773, `docs/lot-ticket-coupe.md:18` ; `node scripts/verifier-memoire.mjs` cohérente |
| `sed -n 70,105p src/app/paysage/arrosage/actions-fournisseurs.ts` | 10. la raison brute du fournisseur d'IA arrive à l'écran | écarté : c'est la phrase prévue pour l'écran dans toute l'appli (`grep -rn "raison: r.erreur.message" src` : croquis, ticket, plan, calendrier d'école) ; le plan d'arrosage la rendait déjà ainsi |
| `git grep -n 'Annuler le retrait de le' -- scripts` | 11. « Annuler le retrait de le devis », et déjà « de le chantier », « de le mot » | corrigé à la racine : `deLibelle` dans `TiroirDesRetires.tsx`, joué par `test-accord.ts` ; les suites visent `/^Annuler le retrait /` ; « la remise » au lieu de « le remise » |
| `sed -n 159,170p scripts/test-fournisseurs-partenaires-rls.ts` | 12. le fichier du devis retiré n'était pas vérifié dans la sauvegarde | corrigé : la suite cherche `e.jpg` sous « Devis reçus » (19/19) |
| `git grep -n -E 'async function (attendre[A-Za-z]*)\(' -- scripts` | 13. une aide de sondage de plus (`attendreEnBase`) | corrigé : supprimée ; la suite attend la réponse de l'écriture (`waitForResponse`) |
| ce qu'elle n'a pas pu vérifier | la compilation, les suites, l'écran, la planche, tes vraies raisons d'IA, le retrait pendant une lecture ouverte | joués ici : `npx tsc --noEmit` vert ; les suites ci-dessous ; l'écran par `test-fournisseurs-devis-e2e.ts` ; la planche par `parcourir.mjs` et ses captures regardées. Pas vérifiable ICI : tes raisons d'IA (`npm run verifier:ia` sur ton espace). Le retrait pendant une lecture ouverte : `accepterLignesDuDevisAction` relit le devis par `getDevisRecu` (`actions.ts:528`), qui filtre `deleted_at` ; pas joué |

### Seconde revue, le 27 décembre, sur ce qui a été ajouté

Le skill `revue-des-oublis` sur le diff des prix d'un devis retiré : 12 trouvailles.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| `scripts/test-liens-dans-l-entreprise-db.ts:37-50` | 1. la clé de `remplace_id` sur l'id seul : la batterie l'aurait dénoncée | corrigé : unicité `(id, entreprise_id)` et clé double, `ON DELETE SET NULL ("remplace_id")` ; suite de base habitée neuve ; la clé simple remise, la requête la dénonce |
| `git grep -n 'comme les prix déjà pris' -- docs` | 2. ce document disait encore que les prix restent | corrigé : `git grep -n 'comme les prix déjà pris' -- docs ARCHITECTURE.md` ne rend plus que ce document, à la ligne qui dit l'avoir retirée et à cette revue |
| `git status --porcelain docs/` | 3. ce document ne parlait pas du 27 | corrigé : la demande du 27 recopiée, le verdict, les inventaires, ce que ça casse ; contrôlé par `manquesDuDocument` (`scripts/_document-de-retour.mjs`) |
| `git grep -l 'useRetraits(' -- src` | 4. les suites des écrans du tiroir jouées avant le changement du crochet | corrigé : `npm run test:e2e -- --seulement "corriger-la-facture,fournisseurs-devis,glisser-ligne-facture,glisser-supprimer,glisser-une-ligne,ia-03,informations,le-client-s-est-trompe,prix,retirer-sans-casser-le-lien,retrait-differe,retrait-ne-revient-pas,supprimer-du-planning,catalogue-mes-mots,fiche-entretien,photos,marche-arriere"` après le changement du crochet : 26/26 |
| `grep -n '^## 2026-12-27' CHANGELOG.md` | 5. pas d'entrée du jour | corrigé : `sed -n 9,11p CHANGELOG.md`, l'entrée sous le 27 décembre |
| `grep -n 'pas au-delà\|pas mesuré' ARCHITECTURE.md` | 6. `ARCHITECTURE.md` et `HANDOVER.md` disaient encore « pas mesuré » | corrigé : `ARCHITECTURE.md:42335` et `HANDOVER.md:191` renvoient à §773 ; `node scripts/verifier-memoire.mjs` cohérente |
| `origin/main:src/app/reglages/fournisseurs/actions.ts:483` | 7. les remplacements faits sur ta base avant ce lot n'ont pas de trace : leur devis retiré ne rend rien | écarté, dit plus haut : l'ancien est daté par l'horloge de Node (`fournisseurs-partenaires.ts:296`, `new Date()`), le nouveau par celle de la base (`schema.ts:5052`, `defaultNow()`) ; rien ne les apparie sûrement, et deviner est interdit (`.claude/rules/migrations.md`) ; « Annuler » protège |
| `fournisseurs-partenaires.ts:293` | 8. le prix barré d'un prix plus récent gardait le montant du devis retiré | corrigé : `prixAvantApresRetrait` ; `npx tsx scripts/test-fournisseurs-partenaires-rls.ts` rouge (18/19) sans le recalcul, vert (19/19) avec |
| `FournisseursPartenaires.tsx:1195` | 9. un document déposé pendant « Annuler » rapprochait encore les prix masqués | corrigé : la lecture reçoit `restants` (`FournisseursPartenaires.tsx:1194`) |
| `grep -o 'Lu sur [^<"]*' appli/soignee/prix-du-fournisseur.html` | 10. la planche disait ce qu'elle ne montre pas | corrigé : la planche reste telle que publiée ; le 27 au soir, une seule ligne y change, la phrase commune « 1 ligne laissée de côté » (`git diff origin/main -- appli/soignee/prix-du-fournisseur.html`) |
| `FournisseursPartenaires.tsx:874` | 11. la règle « un prix part avec son devis » écrite dans l'écran | corrigé : `prixEncoreLa`, `src/lib/prix-achat.ts`, jouée par `npx tsx scripts/test-prix-achat.ts` (26/26) |
| `git diff --name-only origin/main...HEAD \| wc -l` | 12. le nombre de fichiers du lot ne se retrouvait pas | corrigé : `git diff --name-only origin/main...HEAD \| wc -l` rend 35 après la fusion de `main` |

## Les tests

| Suite | Résultat |
|---|---|
| `npx tsx scripts/test-devis-fournisseur-lu.ts` | 22/22 ; rouge sans `prixAProposer` |
| `npx tsx scripts/test-accord.ts` | vert |
| `npx tsx scripts/test-fournisseurs-partenaires-rls.ts` (sous `atlas_app`) | 19/19 ; rouge à 18/19 sans la borne du genre, sans le retour des prix remplacés, sans le recalcul du prix barré |
| `npx tsx scripts/test-prix-achat.ts` | 26/26 |
| `npx tsx scripts/test-migration-0262-base-habitee.ts`, `test-liens-dans-l-entreprise-db.ts` | 5/5, vert |
| `test-grand-ticket-db`, `test-sans-banque-la-suite-db` (49/49), `test-ecritures-declarees`, `test-appel-fournisseurs-ia`, `test-regles-du-patron` (47) | verts |
| gardes : doublons, pansements, code mort, couches, flèches, nom Cause, chartes, toujours un retour, chiffre dans la case, une seule recherche, `TODO.md`, tirets | verts |
| `npx tsc --noEmit` | vert (rejoué après chaque changement du 27 au soir) |
| 19 suites navigateur : fournisseurs-devis, assistant-joint-le-devis, marche-arriere, prix-negatif-partout, sans-banque-la-suite, le-client-s-est-trompe, glisser-supprimer, retrait-ne-revient-pas, supprimer-du-planning, catalogue-mes-mots, reduction-devis, corriger-la-facture, informations, prix, calcul-prix, carte-vos-prix, case-du-prix, grille-prix, lecons-prix | 19/19, 128 contrôles |
| Le 27 décembre au soir, `npx tsx scripts/test-devis-retire-emporte-ses-prix-db.ts` (neuve, sous `atlas_app`, par les actions) | 12/12. Les situations : une chaîne de trois prix retirée par le milieu puis par la fin, et dans l'autre ordre ; deux lignes du même devis pour la même pièce ; une facture qui a remplacé un prix du devis (elle ne se retire pas, son prix reste, son prix barré se refait ou disparaît) ; un remplacement d'avant 0262 ; un prix retiré à la main avant son devis ; le même devis retiré deux fois ; seize chaînes retirées au même instant ; une autre entreprise ; la sauvegarde ; une société effacée pour de bon ; et, à la fin, la société témoin et les prix de B relus à l'identique |
| Les 47 suites hors navigateur du lot (la liste : sa commande dans les inventaires), contre la base montée | 47/47 |
| 50 suites navigateur des écrans touchés (`npm run test:e2e -- --seulement` sur 45 motifs : fournisseurs, tarifs, catalogue, photos, informations, prix, grille, fiche d'entretien, planning, réglages, idées, vocabulaire, retraits, glisser, reprise, accueil…) | 50/50, 274 contrôles |

## La batterie

Pas jouée : niveau 3, `npm run verifier:avant-livraison` attend ton « oui ».

## La mesure

- trouvé par la revue : 25 (13 le 26, dont 11 corrigées ; 12 le 27, dont 11 corrigées)
- trouvé par la session, sur ta demande du 27 de tout vérifier : 7 (deux retraits au même instant ; « Annuler » perdu en changeant d'onglet, pour un devis et pour un prix ; les deux derniers `!facture &&` ; la marge du tiroir écrasée d'un `!` ; deux règles en double ; une requête en double dans une suite)
- trouvé par le patron avant livraison : 1 (les prix d'un devis retiré restaient)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Quoi | Qui le tranche |
|---|---|
| Le prix d'une étiquette | **tranché : A**, le 27 décembre |
| L'étiquette scannée ne garde ni photo ni devis ; « PDF » couvre aussi Excel | toi |
| Le code de la planche (scanner, importer, changer, retirer plusieurs, augmenter) | la session suivante, après ton choix |
| La batterie, puis `main` | ton « oui », puis ton go |
| La raison exacte pour ton photinia | ta prochaine photo, une fois le lot sur `main` |
| Un prix du devis que tu retires à la main, puis le devis : aujourd'hui, le prix d'avant ne revient pas (ton geste sur la ligne compte) ; s'il doit revenir, dis-le | toi |
