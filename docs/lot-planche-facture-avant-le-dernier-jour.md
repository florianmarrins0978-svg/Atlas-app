# La facture ouverte avant le dernier jour : la planche de la 2 (28 décembre 2026)

## La demande

Ma question, à la fin du lot de la facture d'acompte pour tous (son document
de retour est sur la branche `claude/festive-fermi-ihaz9x`), mot pour mot :

> Un chantier de 4 jours avec devis, au jour 1 : pour la facture d'acompte, tu
> ouvres sa facture. Or ouvrir la facture déclare le chantier terminé (ta règle
> du 3 octobre). Il passe dans Terminés et ses 4 jours quittent le planning
> (vérifié dans le code, pas encore à l'écran).
> 1. « La faire » sous chaque acompte noté, particuliers compris : tu la fais
>    depuis le planning, le chantier reste en place.
> 2. Ouvrir la facture avant le dernier jour ne termine plus le chantier :
>    c'est l'envoi de la facture ou « Fin de chantier » qui le termine.
> 3. On laisse comme ça.

Ta réponse :

> Fait une planche pour le 2 mais je pense que c la bonne idée

## Ce qui est livré

Rien dans `src/`.

**La planche** `appli/soignee/facture-avant-le-dernier-jour.html`, en tête de
« L'appli soignée » dans `appli/essais.html`. Tous ses écrans sont les vrais,
figés sur un compte d'essai, avec ta A telle qu'elle est codée sur
`claude/festive-fermi-ihaz9x` : Mme Sophie Garnier, particulière, son devis
parti (2 000 € HT à 10 % et 666,67 € HT à 20 %, 3 000 € TTC), « Terrasse
Garnier » posée huit demi-journées à partir du lundi 28 décembre. Les gestes se
jouent à l'écran : « Créer une facture », son nom, « Faire la facture »,
« Facture d'acompte », 700, Virement.

| Étape | Variante | Ce qu'elle montre | Ce qui la fonde |
|---|---|---|---|
| Lundi | Jour 1 | le planning, le chantier sur ses quatre jours, et sa feuille (« Le devis », « La fiche client ») | l'écran figé ; la feuille ne propose aucune facture avant que le chantier ait eu lieu (`portesDuPlanning`, `src/lib/portes-du-planning.ts:80`) |
| Sa facture d'acompte | Votre geste | Terminés, « Créer une facture », sa fiche reprise, sa facture née du devis, la feuille avec 700 tapés, puis la ligne « Acompte, facture F2026-000002 » et 2 300 € à payer | les écrans figés de ta A (`ReglementsRecus.tsx`, branche du lot) |
| Ensuite | Aujourd'hui | le planning du 28 au 31 vide ; Terminés : « Terrasse Garnier, 3 000,00 € prévus, À facturer » | la facture née pose `termine_at` (`poserLaFactureBrouillon`, `src/server/repositories/factures.ts:806` sur la branche) ; un chantier fini dont le premier jour est aujourd'hui ou après quitte le calendrier (`estAuCalendrier`, `src/lib/onglet-chantier.ts:219`) ; dès le lendemain, son premier jour passé, le calendrier le repeint (`:220`, la mémoire des chantiers commencés ; `planifies`, `src/app/planning/PlanningClient.tsx:436`) : lu dans le code, pas vu à l'écran, l'heure du serveur ne se règle pas |
| | La 2 | le planning garde ses quatre jours ; sa feuille, la même ; Terminés vide ; sa facture : « Travaux réalisés le jeudi 31 décembre » | le même chantier, `termine_at` effacé, ce que la 2 écrirait ; la date est la seule retouche, sur le texte de la vraie page |
| Vendredi | La 2 | Terminés : la même ligne « À facturer », et sa facture, l'acompte déduit | le rangement par le dernier jour, codé dans le lot (`rangement`, `src/lib/onglet-chantier.ts`) ; l'écran est celui de lundi : le serveur ne se règle pas sur un autre jour, et la ligne se tire des mêmes données (sa date de pose, son montant prévu, sa facture à faire) |

Les scripts qui la refont : `appli/scripts/facture-avant-le-dernier-jour/figer.mts`
(contre une base locale montée et `next dev` sur la branche du lot, un lundi ou
un mardi), puis `composer.mjs` ; ses gestes, un par ligne : `gestes.txt`.

## Ce que la planche a trouvé

- **La date des travaux.** Sa facture ouverte lundi porte « Travaux réalisés le
  lundi 28 décembre » (`dateDesTravauxProposee`, `src/lib/creneaux-chantier.ts`
  sur la branche du lot : un chantier posé plus tard qu'aujourd'hui y est lu
  comme « fini en avance », et prend le jour de la facture). Avec la 2, ouvrir
  la facture ne veut plus dire « fini » : elle propose le dernier jour posé,
  jeudi 31. Envoyée avant (fini plus tôt), une date encore à venir prendrait le
  jour de l'envoi : une facture partie ne dit pas des travaux réalisés demain.
- **« Fin de chantier », précisé.** Ma question disait « l'envoi de la facture
  ou « Fin de chantier » le termine ». Dans l'appli, le geste qui déclare un
  chantier fini, c'est « Le chantier est réalisé ? » puis « Créer la facture »,
  sur la page de sa facture (`FactureClient.tsx:673` et `:686`) ; le planning
  ne l'offre qu'une fois le chantier passé (`portesDuPlanning`,
  `src/lib/portes-du-planning.ts:80`). Avant son dernier jour, le seul chemin
  vers sa facture est « Créer une facture » par son nom, qui ne pose pas la
  question. Avec la 2, un chantier fini plus tôt se termine donc par l'envoi de
  sa facture ; sinon par son dernier jour passé. La planche le dit (étape
  « Vendredi »), `TODO.md` aussi.
- **Ce que la règle d'aujourd'hui fait au planning, précisé par la revue.** Ouvrir
  la facture au jour 1 retire ses quatre jours du planning ce jour-là
  seulement : dès mardi, le calendrier les repeint. Ce qui dure, c'est Terminés
  (« À facturer » dès lundi) et la date des travaux. La planche et l'index le
  disent ainsi.
- **Le rappel « chantier fini, pas facturé », trouvé par la revue.** Il compte
  depuis `termine_at` (`src/server/repositories/rappels.ts:203`, trois jours par
  défaut). Aujourd'hui, une facture ouverte lundi le fait sonner jeudi, chantier
  en cours. Avec la 2, `termine_at` n'est plus écrit à la naissance, et personne
  d'autre ne l'écrit (`factures.ts:806`, son seul écrivain) : une facture
  ouverte tôt puis oubliée ne serait jamais rappelée. Le lot de code le fait
  compter depuis le dernier jour d'un chantier dont la facture attend, comme les
  autres lecteurs de `termine_at` (le statut « terminé », la fiche du client) ;
  noté dans `TODO.md`.

## Fait autrement, ou écarté

- **Une porte « La facture » sur la feuille du chantier au planning** : écartée.
  Pendant les jours 2 à 4, ton chemin vers la facture reste celui que tu as
  demandé le 27 : « Créer une facture », son nom, et tu retombes dessus (codé
  dans le lot). Elle ajouterait une ligne à un écran que tu as déclaré fini
  (*« garde le planning tel quel, il est fini »*, `PortesDuChantier.tsx`).
- **Le vendredi figé un vendredi** : impossible ici, l'heure du serveur ne se
  règle pas ; l'écran de lundi le remplace, dit dans ce document.
- **Le défilement de chaque état** : il vivait dans un script recopié dans le
  composeur de la planche du 27, avec un `setTimeout` d'attente ; il passe dans
  le moteur commun (`scripts/planche-figee/composer.mjs`, `montrer`), et les deux
  copies partent.

## Les inventaires

Chaque commande rejouée dans le dossier du lot (parti de `origin/main`), sauf
celles marquées « branche », jouées dans le dossier de la branche du lot de la
facture d'acompte (`git -C <dossier de la branche>`).

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 11 : la planche, ses trois scripts, `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, ce document et sa page, le moteur commun des planches (`scripts/planche-figee/composer.mjs`) et le composeur de la planche du 27 |
| états de la planche | `grep -o 'data-planche="[^"]*"' appli/soignee/facture-avant-le-dernier-jour.html \| sort -u \| wc -l` | 16 |
| gestes joués | `xargs -d '\n' -a appli/scripts/facture-avant-le-dernier-jour/gestes.txt node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/facture-avant-le-dernier-jour.html" <dossier>` | 33 (`wc -l < appli/scripts/facture-avant-le-dernier-jour/gestes.txt`) : chacun sur l'état attendu, « gestes sans mot ni réponse : 0 », « erreurs : aucune » |
| boutons grisés dans la planche | `grep -oE '<button[^>]* disabled=""[^>]*>' appli/soignee/facture-avant-le-dernier-jour.html`, lignes comptées ; `grep -c 'aria-disabled="true"' appli/soignee/facture-avant-le-dernier-jour.html` : 0 | 2 : « Mois suivant » de Terminés, dans deux états ; grisé dans l'appli aussi, décembre étant le mois en cours |
| ce que le lot de code touchera : qui fait naître une facture (branche) | `git grep -n "poserLaFactureBrouillon(" -- src \| grep -v "async function"` | 3 : `terminerChantier` (`factures.ts:572`), `poserLaFactureDuPassage` (`:613`), `creerFactureSansDevis` (`:940`) |
| ce que le lot de code touchera : qui écrit la fin du chantier (branche) | `git grep -n "termineAt: sql" -- src` | 1 : `src/server/repositories/factures.ts:806` |
| ce que le lot de code touchera : qui lit la fin du chantier (branche) | `git grep -ln "termineAt\b" -- src` | 9 fichiers, dont le rappel (`rappels.ts`), le statut (`chantier-etat.ts`), la fiche du client (`fiche-client.ts`), la fiche de chantier en PDF (`fiche-chantier-pdf.ts`), le rangement (`onglet-chantier.ts`) |
| ce que le lot de code touchera : la date proposée et l'envoi (branche) | `git grep -n "dateDesTravauxProposee(" -- src` ; `git grep -n "export async function emettreFacture" -- src` | 2 + 2 : sa définition (`creneaux-chantier.ts:463`) et son appel (`factures.ts:750`) ; `emettreFacture` (`factures.ts:2633`) et son action (`actions.ts:123`) |
| le moteur commun des planches touché | `git diff --name-only origin/main...HEAD \| grep -c planche-figee` | 1 : `scripts/planche-figee/composer.mjs` |
| les planches composées sur ce moteur | `git grep -ln "planche-figee/composer.mjs" -- appli/scripts \| wc -l` | 83, dont 2 posent la marque de défilement (`git grep -ln "dataset.defiler" -- appli/scripts`) : celle-ci et celle du 27 ; les 81 autres ne la portent pas, leur défilement ne change pas |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la planche neuve et ses scripts | `ls appli/scripts/facture-avant-le-dernier-jour/` : ses trois fichiers seulement | `grep -c "facture-avant-le-dernier-jour" appli/essais.html` : 1 lien | `xargs -d '\n' -a appli/scripts/facture-avant-le-dernier-jour/gestes.txt node scripts/planche-figee/parcourir.mjs …` : 33 gestes sur l'état attendu, 0 muet, 0 erreur |
| `figer.mts`, compilé (`**/*.mts` de `tsconfig.json`) : il n'importe que ce que `main` porte ; les gestes de ta A passent par l'écran, et son usage dit que le serveur sert la branche du lot | `grep -c 'from "../../../src' appli/scripts/facture-avant-le-dernier-jour/figer.mts` : 9 modules, tous sur `main` ; `git grep -l faire-une-facture-d-acompte -- src` : 0 sur `main`, d'où l'usage | `npm run niveau` : niveau 2 | `npm run verifier:avant-fusion` dans le dossier du lot (Types compris) : vert sur `36d171365` (Types, Lint, Mémoire du dépôt, Atelier, suites du dépôt 791 sur 791, « Niveau 2 au vert ») |
| le défilement passé au moteur commun (`montrer`) | `git grep -ln "dataset.defiler" -- appli/scripts` : 2, les deux copies retirées | `git grep -ln "planche-figee/composer.mjs" -- appli/scripts \| wc -l` : 83 planches | `npx tsx scripts/test-planche-figee-barre.ts` : vert ; le parcours de cette planche (33 gestes) ; la planche du 27 n'est pas recomposée, sa page publiée garde son propre script |
| la ligne de la planche du 27 dans `appli/essais.html` : « Votre A est codée, pas encore livrée » | `grep -c "Votre A est codée, pas encore livrée" appli/essais.html` : 1 | `grep -c 'soignee/facture-d-acompte-pour-tous.html' appli/essais.html` : 1, la page d'index | pas vérifié à l'écran ; texte seul |
| `TODO.md`, la section de la facture d'acompte, sans renvoi vers un fichier de la branche | `grep -n "Fin de chantier" TODO.md` dans la section : 0 | `node scripts/verifier-memoire.mjs` ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` | `node scripts/verifier-memoire.mjs` : « Mémoire du dépôt cohérente » ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` : vert |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le diff du lot (un commit, 9 fichiers à ce moment).

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le calendrier, `sed -n 213,221p src/lib/onglet-chantier.ts` (branche) | 1. « il quitte le planning dès lundi » est plus fort que le code : dès mardi, le calendrier repeint un chantier commencé | **corrigé** : la planche (« Ensuite », Aujourd'hui), l'index et le journal disent « ce lundi », et « dès mardi, le planning les repeint » ; lu à `src/lib/onglet-chantier.ts:219-220` et `PlanningClient.tsx:436` |
| `git grep -n "terminerChantierAction(\|terminerChantier(" -- src` (branche) | 2. la règle de la 2 toucherait aussi « Créer la facture » après « Le chantier est réalisé ? » ; ma question parlait de « Fin de chantier » | **précisé** : ce geste ne s'offre qu'une fois le chantier passé (`portesDuPlanning`, `src/lib/portes-du-planning.ts:80`), où la règle le laisse terminer ; avant, le seul chemin est « Créer une facture » par son nom, et l'envoi termine un chantier fini plus tôt ; « Ce que la planche a trouvé » le dit |
| `git grep -n "termineAt\|termine_at" -- src` (branche) | 3. le rappel « chantier fini, pas facturé », le statut et la fiche du client lisent `termine_at` : avec la 2, une facture ouverte tôt puis oubliée ne serait plus rappelée | **retenu pour le lot de code** : `TODO.md` et ce document le portent ; la liste des lecteurs : `git grep -ln "termineAt\b" -- src`, 9 fichiers |
| `grep -o 'date-travaux-facture[^>]*'` dans la planche | 4. la case de la date restait au 28 sous l'étiquette « jeudi 31 » | **corrigé** : la retouche pose aussi la valeur de la case (`composer.mjs`, « La case de la date ») ; recompté : 2 cases au 31, dans les deux états de la 2 |
| `node scripts/verifier-memoire.mjs` | 5. `TODO.md` renvoyait sur `main` vers des fichiers de la branche ; rouge | **corrigé** : la section de `main` nomme la branche sans chemin ; `node scripts/verifier-memoire.mjs` : « Mémoire du dépôt cohérente » |
| la commande des boutons grisés, sans `\|` échappé : `grep -oE '<button[^>]* disabled=""[^>]*>' appli/soignee/facture-avant-le-dernier-jour.html` | 6. 2 boutons grisés, pas 0 | **corrigé** : la même commande rejouée rend 2, « Mois suivant » (`data-atlas="mois-suivant"`), grisé dans l'appli aussi, décembre étant le mois en cours ; l'inventaire porte cette commande, sans barre verticale |
| chaque commande des inventaires, rejouée : `git diff --name-only origin/main...HEAD`, `grep -c 'from "../../../src' appli/scripts/facture-avant-le-dernier-jour/figer.mts`, `git grep -n "dateDesTravauxProposee(" -- src` | 7. plusieurs nombres faux (fichiers, imports, lignes de la branche citées sans le dire) | **corrigé** : chaque commande rejouée après les corrections, ses sorties recopiées (`git diff --name-only origin/main...HEAD` : 11 fichiers ; les imports : 9 modules ; `creneaux-chantier.ts:463` et `factures.ts:750`), et « (branche) » sur chaque ligne jouée dans le dossier de la branche |
| `git grep -l faire-une-facture-d-acompte -- src` | 8. refigé depuis `main`, le script s'arrête : l'usage ne disait pas qu'il faut la branche | **corrigé** : l'usage le dit (`figer.mts`, en tête) |
| `git grep -n "data-defiler\|const DEFILER" -- appli/scripts scripts` | 9. le script de défilement recopié d'une planche à l'autre, avec un `setTimeout` | **corrigé à la racine** : `montrer`, dans `scripts/planche-figee/composer.mjs`, défile vers la marque ; les deux copies retirées ; `npx tsx scripts/test-planche-figee-barre.ts` vert |
| ce qu'elle n'a pas pu vérifier | le mardi à l'écran ; la fusion de `TODO.md` et `CHANGELOG.md` avec la branche ; `verifier:avant-fusion` ; le parcours et la réponse 200 | **joué ou dit** : le mardi reste lu dans le code, pas vu (dit dans le tableau de la planche) ; la fusion se fait sur la branche juste après la poussée, ses conflits résolus là ; `verifier:avant-fusion` : vert sur `36d171365` (Types, Lint, Mémoire du dépôt, Atelier, suites du dépôt 791 sur 791, « Niveau 2 au vert ») ; le parcours : 33 gestes ; l'adresse : 200 une fois publiée |

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| La 2, sur la planche | toi |
| Son code, une fois la 2 confirmée, dans le lot de la facture d'acompte (branche `claude/festive-fermi-ihaz9x`) : la naissance de la facture ne pose `termine_at` que si le dernier jour posé est passé ; sa date des travaux propose ce dernier jour ; envoyée avant, une date à venir prend le jour de l'envoi | la session, sur ton « oui » |
| Ton go pour la batterie et `main`, ensuite | toi |

## La mesure

- trouvé par la revue : 9
- trouvé par le patron après livraison : 0
