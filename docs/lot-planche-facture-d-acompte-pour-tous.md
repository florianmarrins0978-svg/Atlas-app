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
sortent du vrai moteur des PDF.

| Sujet | Variante | Ce qu'elle montre | Ce qui la fonde |
|---|---|---|---|
| Sur sa facture | Aujourd'hui | « Remplir la facture », « Règlement reçu » : la feuille pose 3 000 €, il corrige à 700 € sur la ligne ; aucune facture d'acompte | les écrans figés : la page de la facture monte les règlements en lecture seule (`fige`, `src/app/chantiers/[id]/facture/FactureClient.tsx:1320`) ; « Règlement reçu » vit dans « Remplir la facture » (`fige={false}`, `ReglementsRecus.tsx:625`) |
| | **A**, son idée | « Facture d'acompte » sous « Règlements reçus », sur la page même de la facture ; sa feuille : le montant (700,00 sur 3 000,00 €), puis le moyen ; l'acompte est noté, « facture F2026-000002 » sous son nom, le toucher ouvre le papier | la pastille et la feuille sont des copies de celles de « Règlement reçu » ; le lien est celui qu'une facture d'acompte faite montre déjà (`data-atlas="facture-d-acompte-du-reglement"`) |
| | **B** | rien de neuf sur la facture ; dans « Remplir la facture », la feuille de « Règlement reçu » demande le montant et porte « Faire sa facture d'acompte », allumé | la vraie feuille, deux éléments ajoutés |
| Le papier | Sans devis | « FACTURE D'ACOMPTE n° F2026-000002 », « Acompte sur les travaux : Haie de photinias », 583,33 € HT, 116,67 € de TVA, 700,00 € TTC | `composerFactureDAcomptePdf`, sa TVA tirée des lignes de la facture (`categoriesDeLaFacture`, `src/lib/tva-par-taux.ts:39`) et partagée par `partsDeLAcompte` (`src/lib/exigibilite-tva.ts:338`) |
| | Avec un devis | « Acompte sur le devis n° D-2026-012 », comme aujourd'hui pour un client professionnel | `lignesDeLaFactureDAcompte`, `src/lib/facture-d-acompte.ts:77` |
| À la fin | La facture des travaux | toutes ses lignes ; « Acompte, facture F2026-000002 -700,00 € », « Net à payer 2 300,00 € » | `composerFacturePdf`, le règlement portant sa facture d'acompte |

Les scripts qui la refont : `appli/scripts/facture-d-acompte-pour-tous/figer.mts`
(contre une base locale montée et `next dev`) puis `composer.mjs`.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 8 : la planche, ses deux scripts, `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, ce document et sa page |
| états de la planche | `grep -o 'data-planche="[^"]*"' appli/soignee/facture-d-acompte-pour-tous.html \| sort -u \| wc -l` | 16 |
| gestes joués | `node scripts/planche-figee/parcourir.mjs …` (« La revue indépendante », contrôles) | 36 |
| boutons grisés sur l'écran figé, rendus au doigt | `node -e` qui compte les `button[disabled]` et `[aria-disabled="true"]` de la planche composée avant la retouche | 4 libellés (SMS, E-mail, WhatsApp, Envoyer la facture), dans 5 états |
| ce que le lot de code touchera : la règle et ses appelants | `grep -rln "veutSaFactureDAcompte\|offreLaFactureDAcompte\|refusDeLaFactureDAcompte" src \| wc -l` | 4 : `src/lib/facture-d-acompte.ts`, `src/server/repositories/factures-d-acompte.ts`, `src/server/repositories/paiements-facture.ts`, `src/app/planning/AcomptesDuChantier.tsx` |
| le moteur commun des planches touché | `git diff --name-only origin/main...HEAD \| grep -c planche-figee` | 0 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `appli/essais.html`, un lien de plus | `grep -c "facture-d-acompte-pour-tous.html" appli/essais.html` : 1 | `grep -l "essais.html" scripts/test-*.ts \| wc -l` : 4 suites | `test-assembler-site`, `test-garde-fusion-main`, `test-garde-tirets`, `test-pages-servies-reprise` : vertes |
| `TODO.md` : une section neuve, et la ligne du chantier qui bascule dans Terminés réécrite avec sa question | `grep -n "onglet-chantier.ts:56" TODO.md` : 2 renvois, les deux ajoutés ou réécrits ici | `grep -rln "TODO.md" scripts/test-*.ts \| wc -l` : 33 suites | `test-todo-sans-titre-menteur` : vert ; `node scripts/verifier-memoire.mjs` : vert une fois ce document écrit ; les 33 par `npm run verifier:avant-fusion` |
| `figer.mts`, neuf, que `tsc` compile (`npm run niveau` : niveau 2) | `ls appli/scripts/*/figer.mts` : il reprend le modèle de `appli/scripts/facture-d-acompte/figer.mts` | `grep -rln "facture-d-acompte-pour-tous" … \| grep -v node_modules` : hors de son dossier, seulement `TODO.md` et `appli/essais.html` ; aucun code ne l'appelle | `npx tsc --noEmit` : 0 erreur ; joué contre la base locale montée et `next dev` : 5 écrans et 3 papiers figés |
| `composer.mjs` et la planche, neufs | les styles en ligne : la feuille de style figée ne porte que les classes que l'appli emploie | aucun appelant | `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-chartes-lisibles`, `test-une-seule-recherche` (qui lisent `appli/`) : vertes |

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
- **« Créer une facture » crée un chantier neuf**, sans devis
  (`creerFactureSansDevisAction`). La planche part de cette facture-là : c'est
  son chemin. Retrouver un chantier déjà ouvert du même client, au lieu d'en
  créer un second, n'est pas dessiné (voir « Ce qui reste ouvert »).
- **Sur l'écran figé, l'envoi est grisé** : la fiche d'essai n'a ni e-mail ni
  téléphone. Grisé, il ne répondrait pas au doigt ; dans la planche, il dit
  pourquoi.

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
conversation, sur `origin/main...HEAD`. Ses trouvailles et ce que la session en
a fait sont ci-dessous.

<!-- REVUE -->

## La mesure

<!-- MESURE -->

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `node scripts/planche-figee/parcourir.mjs`, 36 gestes à 390 px | 0 état inattendu, 0 geste sans mot ni réponse, 0 erreur ; saboté une fois (un état faux attendu), il rougit : 1 « ATTENDU » |
| Regardé à l'écran | les trois variantes, la feuille de A et celle de B, A et B faites, le papier ouvert, la facture des travaux ; la date d'un règlement s'affiche au format du navigateur d'essai (anglais) : sur son téléphone, au sien |
| Les totaux des papiers, relus par `pdftotext` | facture d'acompte : 583,33 € HT, 700,00 € TTC ; facture des travaux : « Acompte, facture F2026-000002 -700,00 € », « Net à payer 2 300,00 € » |
| `npx tsc --noEmit` | 0 erreur |
| `test-aucun-tiret`, `test-garde-tirets`, `test-nom-cause`, `test-aucune-fleche`, `test-assembler-site`, `test-pages-servies-reprise`, `test-todo-sans-titre-menteur`, `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-une-seule-recherche`, `test-chartes-lisibles`, `test-garde-fusion-main` | 13 vertes |
| `npm run verifier:avant-fusion` (le niveau 2) | <!-- AVANT-FUSION --> |
| Batterie, suites base | **pas jouées** : aucune ligne de `src/` ne change |

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A ou B | lui |
| Le lot de code, une fois choisi : la facture d'acompte pour un particulier, sa TVA lue sur les lignes de la facture sans devis, le montant tapé dans la feuille, et le chantier de plusieurs jours rangé par son dernier jour réservé | nous, dans un seul lot (`TODO.md`) |
| « Créer une facture » au nom d'un client dont un chantier est ouvert : proposer ce chantier au lieu d'en créer un second ? | lui ; une planche d'abord s'il le veut |
| La facture d'acompte d'un particulier : la loi ne l'exige pas (CGI art. 289, I-1-c ne vise que les clients assujettis), elle est permise ; son papier porte les mêmes mentions que celui d'un professionnel | rien à trancher ; à confirmer par sa comptable s'il le souhaite |
