# La facture d'acompte, pour tous ses clients : la planche (27 décembre 2026)

## La demande

Sa question, avec la capture de sa facture F2026-000004 en brouillon :

> Ok, donc tu vas prendre le relais. Dis-moi si c'est une bonne idée à partir
> de là. Donc une fois que tu as terminé, que je clique sur le client à
> facturer, il faudrait que du coup, quand j'arrive sur cette page-là, je
> puisse cliquer sur faire une facture d'acompte. Et dans ce cas-là, ça veut
> dire que je vais par exemple supprimer les lignes que je n'ai pas encore
> faites sur ma facture pour conserver que celles que j'ai déjà faites et
> pouvoir envoyer cette facture-là, mais sans que donc je vais l'envoyer en
> facture acquittée, mais sans que l'appli pense que l'entièreté de la
> facture, sans que l'appli pense que les lignes que j'ai supprimées sont des
> travaux que je n'ai pas fait. Étant donné que j'ai cliqué sur facture
> d'acompte, il faut qu'elle comprenne que les lignes que j'ai supprimées
> restent à faire. Et du coup, ce décompte de ma facture d'acompte.
> Maintenant, j'ai une question. Si j'ai un chantier qui dure 4 jours, est-ce
> qu'à partir du premier jour, il passe dans terminé ou pas? Sinon, est-ce
> qu'en cliquant sur créer une facture, en rentrant le nom du coup de mon
> client dont le chantier n'est pas fini, il faudrait que je puisse retomber
> sur la facture et pouvoir sélectionner facture d'acompte.

Puis, après la réponse (sa méthode déconseillée, la facture d'acompte qui
existe proposée à sa place, une planche d'abord) :

> Ok, bah fais-moi la planche et envoie-moi le lien.

Le cas de départ, sa première question du jour : un client lui verse 700 € sur
3 000 € et veut une facture d'acompte. Aujourd'hui l'appli la refuse à un
particulier (`refusDeLaFactureDAcompte`, `src/lib/facture-d-acompte.ts:42` :
« Un particulier n'en a pas besoin : la facture des travaux suffit. »), et
demande un devis parti pour en tirer la TVA (`lireTvaDuDevisQuiFaitFoi`,
`src/server/repositories/devis.ts:623`).

## Ce qui est livré

Rien dans `src/`.

**La planche** `appli/soignee/facture-d-acompte-pour-tous.html`, en tête de
« L'appli soignée » dans `appli/essais.html`. Tous ses écrans sont les vrais,
figés sur un compte d'essai : une facture née sans devis par
`creerFactureSansDevis` (le chemin de « Créer une facture »), cliente
« Mme Claire Durand », particulière, 2 500 € HT, 3 000 € TTC. Tous ses papiers
sortent du vrai moteur des PDF. Les écrans « faite » aussi : la facture
d'acompte s'écrit en base comme `faireLaFactureDAcompte` l'écrit (son numéro
pris par `attribuerNumero`, son papier, sa ligne), sans le refus opposé à un
particulier, que la planche propose de lever ; sur la page, « devis … »
devient le nom des travaux.

| Sujet | Variante | Ce qu'elle montre | Ce qui la fonde |
|---|---|---|---|
| Sur sa facture | Aujourd'hui | « Remplir la facture », « Règlement reçu » : la feuille pose 3 000 €, il corrige à 700 € sur la ligne ; aucune facture d'acompte | les écrans figés : la page de la facture monte les règlements en lecture seule (`fige`, `src/app/chantiers/[id]/facture/FactureClient.tsx:1320`) ; « Règlement reçu » vit dans « Remplir la facture » (`fige={false}`, `ReglementsRecus.tsx:625`) |
| | **A**, son bouton | « Facture d'acompte » sous « Règlements reçus », sur la page même de la facture ; sa feuille : le montant (700,00 sur 3 000,00 €), puis le moyen ; l'acompte est noté, « facture F2026-000002 » sous son nom ; le toucher ouvre la page de la facture d'acompte : « Voir la facture » et son envoi | la pastille et la feuille sont des copies de celles de « Règlement reçu » ; l'écran « faite » et la page sont les vrais (`src/app/chantiers/[id]/facture/acompte/[factureDAcompteId]/page.tsx`) |
| | **B** | rien de neuf sur la facture ; dans « Remplir la facture », la feuille de « Règlement reçu » demande le montant et porte « Faire sa facture d'acompte », allumé ; puis la même page | la vraie feuille, deux éléments ajoutés |
| Le papier | Sans devis | « FACTURE D'ACOMPTE n° F2026-000002 », « Acompte sur les travaux : Haie de photinias », 583,33 € HT, 116,67 € de TVA, 700,00 € TTC | `composerFactureDAcomptePdf`, sa TVA tirée des lignes de la facture (`categoriesDeLaFacture`, `src/lib/tva-par-taux.ts:39`) et partagée par `partsDeLAcompte` (`src/lib/exigibilite-tva.ts:338`) |
| | Avec un devis | « Acompte sur le devis n° D-2026-012 », comme aujourd'hui pour un client professionnel | `lignesDeLaFactureDAcompte`, `src/lib/facture-d-acompte.ts:77` |
| À la fin | La facture des travaux | toutes ses lignes ; « Acompte, facture F2026-000002 -700,00 € », « Net à payer 2 300,00 € » | `composerFacturePdf`, le règlement portant sa facture d'acompte |

Les scripts qui la refont : `appli/scripts/facture-d-acompte-pour-tous/figer.mts`
(contre une base locale montée et `next dev`), puis `composer.mjs` ; ses gestes,
un par ligne : `gestes.txt`.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 9 : la planche, ses trois scripts (`figer.mts`, `composer.mjs`, `gestes.txt`), `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, ce document et sa page |
| états de la planche | `grep -o 'data-planche="[^"]*"' appli/soignee/facture-d-acompte-pour-tous.html \| sort -u \| wc -l` | 18 |
| gestes joués | `xargs -d '\n' -a appli/scripts/facture-d-acompte-pour-tous/gestes.txt node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/facture-d-acompte-pour-tous.html" <dossier>` | 41 (`wc -l < appli/scripts/facture-d-acompte-pour-tous/gestes.txt`) |
| boutons grisés dans la planche | `node -e 'const h=require("fs").readFileSync("appli/soignee/facture-d-acompte-pour-tous.html","utf8");console.log((h.match(/<button(?:\s[^>]*)?\s(?:disabled(?:=""\|\s\|>)\|aria-disabled="true")/g)\|\|[]).length)'` | 0 : la fiche d'essai a son téléphone et son e-mail |
| ce que le lot de code touchera : la règle et ses appelants | `grep -rln "veutSaFactureDAcompte\|offreLaFactureDAcompte\|refusDeLaFactureDAcompte" src \| wc -l` | 4 : `src/lib/facture-d-acompte.ts`, `src/server/repositories/factures-d-acompte.ts`, `src/server/repositories/paiements-facture.ts`, `src/app/planning/AcomptesDuChantier.tsx` |
| ce que le lot de code touchera : ce qui suppose un devis | `git grep -n "devis_numero" -- drizzle src` ; `grep -n "type TvaDeLAcompte" src/lib/exigibilite-tva.ts` ; `grep -n "function tvaAuJourRecu" src/server/repositories/paiements-facture.ts` | 3 : la colonne `NOT NULL` (`drizzle/0256_facture_d_acompte.sql:31`, `schema.ts:3192`), le type `{ devis: string; … }` (`exigibilite-tva.ts:43`), la TVA figée au jour reçu qui rend `null` sans devis (`paiements-facture.ts:961`) |
| ce que le lot de code touchera : les lignes qui écrivent le devis d'une facture d'acompte | `git grep -n 'f\.devis\b\|r\.devis\b\|{ devis: f\.devis\|numeroDevis: tva\.devis\|tva\.devis\|devisNumero' -- src \| wc -l` | 18 : sa page, son message (`message-client.ts:514`), le dossier, l'Excel, la porte du comptable, le FEC |
| ce que le lot de code touchera : les écrans | `git grep -ln 'feuille-du-moyen' -- src` ; `grep -n "export async function chantierDuClientAFacturer" src/server/repositories/factures.ts` | 5 : `ReglementsRecus.tsx` et `AcomptesDuChantier.tsx` (la feuille), `FactureClient.tsx` (le bouton de A), `src/lib/onglet-chantier.ts:56` (Terminés), `factures.ts:823` (« Créer une facture ») |
| le moteur commun des planches touché | `git diff --name-only origin/main...HEAD \| grep -c planche-figee` | 0 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `appli/essais.html`, un lien de plus | `grep -c "facture-d-acompte-pour-tous.html" appli/essais.html` : 1 | `grep -l "essais.html" scripts/test-*.ts \| wc -l` : 4 suites | `test-assembler-site`, `test-garde-fusion-main`, `test-garde-tirets`, `test-pages-servies-reprise` : vertes |
| `TODO.md` : une section neuve, et la ligne du chantier qui bascule dans Terminés réécrite avec sa question | `grep -n "onglet-chantier.ts:56" TODO.md` : 2 renvois, les deux ajoutés ou réécrits ici | `grep -rln "TODO.md" scripts/test-*.ts \| wc -l` : 33 suites | `test-todo-sans-titre-menteur` : vert ; `node scripts/verifier-memoire.mjs` : vert une fois ce document écrit ; les 33 par `npm run verifier:avant-fusion` |
| `figer.mts`, neuf, que `tsc` compile (`npm run niveau` : niveau 2) | `git grep -n 'D-2026-0' -- appli/scripts` : le même numéro de devis mal écrit dans `appli/scripts/facture-d-acompte/figer.mts:74` (revue, trouvaille 9) | `git grep -ln "facture-d-acompte-pour-tous" \| grep -v "^appli/scripts/facture-d-acompte-pour-tous/"` : `CHANGELOG.md`, `TODO.md`, `appli/essais.html`, ce document et sa page ; aucun code ne l'appelle | `npx tsc --noEmit` : 0 erreur ; joué contre la base locale montée et `next dev` : 7 écrans et 3 papiers figés, la facture d'acompte écrite en base d'essai |
| `composer.mjs`, `gestes.txt` et la planche, neufs | `git grep -n "data-envoyer-papier\|retour au chantier" -- appli/scripts` : 0, les deux défauts de la revue (trouvailles 6 et 10) ne restent nulle part | `git grep -ln "facture-d-acompte-pour-tous/composer\|gestes.txt" -- scripts src` : 0 appelant | `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-chartes-lisibles`, `test-une-seule-recherche` (qui lisent `appli/`) : vertes ; le composeur refuse de finir si la marque `SANS_DEVIS` reste dans la planche |

## Ce qui a été fait autrement, et pourquoi

- **Sa méthode (retirer les lignes pas faites, envoyer la facture acquittée)
  n'est pas dessinée.** Un chantier n'a qu'une facture (`factures_chantier_uk`,
  `src/server/db/schema.ts:3004`), et une facture partie ne bouge plus : les
  lignes retirées ne reviendraient pas, et le reste des travaux n'aurait plus
  de facture. La facture d'acompte couvre l'argent reçu sans toucher aux
  lignes, et se déduit à la fin. La planche le montre : « Les lignes ne bougent
  pas ».
- **La TVA d'une facture sans devis se lit sur ses lignes.** Aujourd'hui il
  faut un devis parti. Sur une facture née de « Créer une facture », il n'y en
  a pas ; ses lignes portent leurs taux, comme celles d'un devis
  (`categoriesDeLaFacture`, déjà employée pour le devis :
  `src/server/repositories/devis.ts:638`). Le papier « Sans devis » est tiré
  ainsi.
- **Le montant se tape avant le moyen, en A comme en B.** Aujourd'hui la
  feuille pose tout ce qui reste à recevoir (3 000 €) et il corrige après :
  une facture d'acompte ne peut pas partir sur un montant à corriger. Dans la
  planche, la case montre 700,00 pour l'exemple.
- **Le chantier de quatre jours n'est pas dessiné.** Il bascule dans Terminés
  dès le lendemain de son premier jour : `rangement` ne lit que la date
  planifiée (`src/lib/onglet-chantier.ts:56`), pas ses demi-journées
  réservées. C'est une règle à corriger, pas un écran à choisir : écrite dans
  `TODO.md`, à faire dans le lot de code.
- **« Créer une facture » au nom d'un client** retombe déjà sur son chantier
  quand un devis y est parti, et ouvre sa facture
  (`chantierDuClientAFacturer`, `src/server/repositories/factures.ts:823`, sa
  remarque du 3 octobre). Sans devis, il crée un second chantier et une seconde
  facture vide : c'est son cas, celui de la planche. Ce n'est pas un écran à
  choisir, c'est le même défaut que le 3 octobre : écrit dans `TODO.md`, à
  corriger dans le lot de code (un chantier du client dont la facture est en
  brouillon devient un candidat).
- **Les numéros sont ceux de l'appli** : la facture d'acompte prend le sien
  dans la suite des factures (`attribuerNumero`), le devis du papier « avec un
  devis » s'écrit par `ecrireNumero` (2026-000012, sans lettre).

## Ce que je recommande

**A**. Il est sur la page de la facture quand il en a besoin ; un geste, le
montant, le moyen. B la cache deux écrans plus loin et, interrupteur allumé,
ferait une facture d'acompte pour chaque règlement reçu avant la fin, même
quand personne n'en veut. Ce que A coûte : une deuxième porte vers le même
enregistrement (un règlement reçu), servie par les mêmes fonctions
(`poserReglementRecu`, `faireLaFactureDAcompte`), donc aucun code en double.
Confiance : moyenne, c'est une affaire de geste ; elle changerait s'il note
d'habitude ses règlements depuis « Remplir la facture ».

## La revue indépendante

Le skill `revue-des-oublis`, un agent en lecture seule qui ne voyait pas la
conversation, sur `origin/main...HEAD`. Dix trouvailles, chacune relue dans le
code, puis corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa demande, phrase par phrase ; `sed -n 822,842p src/server/repositories/factures.ts` | 1. sa phrase « en cliquant sur créer une facture […] il faudrait que je puisse retomber sur la facture » n'était tenue nulle part : sans devis, « Créer une facture » crée un second chantier | corrigé : relu `chantierDuClientAFacturer` (`factures.ts:823`, il ne prend que les chantiers dont un devis est parti) et `chantier-a-facturer.ts:43` ; écrit dans `TODO.md` (à coder dans le lot) et dans « Ce qui a été fait autrement » |
| `grep -o 'data-phrase="[^"]*"' appli/soignee/facture-d-acompte-pour-tous.html` | 2. la planche et `essais.html` appelaient A « votre idée » sans dire pourquoi la moitié de son idée (retirer les lignes) n'y est pas | corrigé : A dit « votre bouton », et pourquoi les lignes restent (une facture partie ne se change plus) ; mêmes mots dans `essais.html` (`grep -c "votre bouton" appli/essais.html` : 1) |
| `git grep -n "sans toucher aux lignes"` | 3. le commentaire de `composer.mjs` lui prêtait une phrase entre guillemets qu'il n'a pas dite | corrigé : le commentaire dit ce qui n'est pas dessiné et pourquoi, sans citation (`git grep -c "il a choisi" -- appli/scripts/facture-d-acompte-pour-tous` : 0) |
| `grep -n "^\| à regarder \| un chantier commencé" TODO.md` | 4. `TODO.md` renvoyait à la ligne « à regarder », que le même diff venait de renommer | corrigé : le renvoi nomme « à corriger avec la facture d'acompte pour tous » (`grep -c "la ligne « à corriger avec la facture d'acompte pour tous »" TODO.md` : 1) |
| `git grep -n "devis_numero" -- drizzle` ; `git grep -n "tva\.devis\|f\.devis\|r\.devis" -- src` | 5. l'inventaire du lot de code oubliait la colonne `devis_numero NOT NULL`, le type `TvaDeLAcompte`, la TVA figée qui rend `null` sans devis, et les écrans | corrigé : quatre lignes d'inventaire avec leurs commandes (`drizzle/0256_facture_d_acompte.sql:31`, `exigibilite-tva.ts:43`, `paiements-facture.ts:961`), et `TODO.md` les nomme |
| `sed -n 48,56p "src/app/chantiers/[id]/facture/acompte/[factureDAcompteId]/page.tsx"` ; `sed -n 501,516p src/lib/message-client.ts` | 6. les écrans qui écrivent « devis … » (la page de la facture d'acompte, son message, le dossier, l'Excel) n'étaient ni dessinés ni nommés ; le numéro sautait droit au papier, quand l'appli ouvre la page | corrigé : la vraie page est figée (`figer.mts`, « 4. Sa facture d'acompte faite ») et posée dans la planche : « facture F2026-000002 » y mène, « Voir la facture » ouvre le papier, son envoi est le vrai ; les 18 lignes qui écrivent le devis sont comptées dans les inventaires et `TODO.md` |
| `git grep -ln "facture-d-acompte-pour-tous" \| grep -v "^appli/scripts/facture-d-acompte-pour-tous/"` | 7. trois commandes d'inventaire tronquées ou absentes (les gestes, les boutons grisés, la recherche des renvois) | corrigé : les gestes vivent dans `gestes.txt` (`wc -l` : 41), joués par une commande entière ; les boutons grisés se comptent sur la planche publiée (0) ; la recherche des renvois est écrite entière, avec ses 5 fichiers |
| `sed -n 70,86p src/lib/facture-d-acompte.ts` ; `sed -n 199,205p src/lib/reduction-devis.ts` | 8. `figer.mts` recopiait `lignesDeLaFactureDAcompte` et refaisait les totaux en nombres à virgule | corrigé : les lignes viennent de `lignesDeLaFactureDAcompte` (sans devis, seul le libellé change), les totaux de `totauxAvecReduction`, le calcul de l'appli (`factures.ts:1762`) ; `grep -c "reduce(" appli/scripts/facture-d-acompte-pour-tous/figer.mts` : 0 |
| `git grep -n 'D-2026-0' -- appli/scripts` ; `sed -n 108,143p src/lib/numero-documents.ts` | 9. un numéro de devis au mauvais format (`D-2026-012`), un `?? "F-2026-004"` qui masquait une absence, le numéro de la facture d'acompte écrit en dur avec l'année | corrigé : `ecrireNumero` écrit le devis (`numero-documents.ts:131`), une facture sans numéro arrête le script, la facture d'acompte prend le sien par `attribuerNumero`. Le même numéro mal écrit dans `appli/scripts/facture-d-acompte/figer.mts:74` est écarté : cette planche, choisie le 22 décembre, est codée depuis ; la refigeer montrerait le code d'aujourd'hui dans ses « Aujourd'hui », et une planche choisie raconte le chemin (`CLAUDE.md` §3 bis) |
| `grep -oP '<a[^>]*aria-label="Retour"[^>]*>' appli/soignee/facture-d-acompte-pour-tous.html` | 10. la flèche de la facture disait « retour au chantier », quand elle revient à l'écran d'avant | corrigé : « revient à l'écran d'avant », comme `src/components/atlas/FlecheRetour.tsx:18` le fait |
| ce qu'elle n'a pas pu vérifier | les 41 gestes, les images des papiers, les contrôles, la publication | les gestes et les images, joués et regardés par la session (« Les contrôles », `gestes.txt`) ; la publication suit `main` |

## La mesure

- trouvé par la revue : 10
- trouvé par le patron après livraison : 0

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `parcourir.mjs`, les 41 gestes de `gestes.txt` à 390 px | 0 état inattendu, 0 geste sans mot ni réponse, 0 erreur ; saboté une fois (un état faux attendu), il rougit : 1 « ATTENDU » |
| Regardé à l'écran | les trois variantes, la feuille de A et celle de B, A et B faites, la page de la facture d'acompte (« Haie de photinias » à la place du devis), le papier ouvert, le papier avec devis (2026-000012), la facture des travaux ; la date d'un règlement s'affiche au format du navigateur d'essai (anglais) : sur son téléphone, au sien |
| Les totaux des papiers, relus par `pdftotext` | facture d'acompte : 583,33 € HT, 700,00 € TTC ; facture des travaux : « Acompte, facture F2026-000002 -700,00 € », « Net à payer 2 300,00 € » |
| `npx tsc --noEmit` | 0 erreur |
| `test-aucun-tiret`, `test-garde-tirets`, `test-nom-cause`, `test-aucune-fleche`, `test-assembler-site`, `test-pages-servies-reprise`, `test-todo-sans-titre-menteur`, `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-une-seule-recherche`, `test-chartes-lisibles`, `test-garde-fusion-main` | 13 vertes |
| `npm run verifier:avant-fusion` (le niveau 2) | vert sur `bb7229efb` : Types, Lint, Mémoire du dépôt, Atelier, suites du dépôt 786 sur 786, « Niveau 2 au vert » ; aucune suite navigateur, aucun écran de `src/` n'est touché |
| Batterie, suites base | **pas jouées** : aucune ligne de `src/` ne change |

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A ou B | lui |
| Le lot de code, une fois choisi : la facture d'acompte pour un particulier, sa TVA lue sur les lignes de la facture sans devis (la colonne `devis_numero` étendue, nullable), les travaux nommés là où le devis l'est, le montant tapé dans la feuille, « Créer une facture » qui retombe sur le chantier dont la facture est en brouillon, et le chantier de plusieurs jours rangé par son dernier jour réservé | nous, dans un seul lot (`TODO.md`) |
| La facture d'acompte d'un particulier : la loi ne l'exige pas (CGI art. 289, I-1-c ne vise que les clients assujettis), elle est permise ; son papier porte les mêmes mentions que celui d'un professionnel | rien à trancher ; à confirmer par sa comptable s'il le souhaite |
