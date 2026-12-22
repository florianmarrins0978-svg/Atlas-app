# La facture d'acompte : la planche (22 décembre 2026)

## La demande

> Ok
> Et dessine l'autre planche aussi

« L'autre planche » : celle que la réponse précédente annonçait, la facture
d'acompte d'un client professionnel, que la vague 2 des acomptes doit coder
(`TODO.md`, « LES ACOMPTES NOTÉS AU FIL DU CHANTIER »). Sa réponse « 4. Oui »
du 20 décembre : il a des clients professionnels, et à eux la loi veut une
facture pour chaque acompte reçu (CGI art. 289, I-1-c). Sa règle de
`CLAUDE.md` §3 bis : une planche d'abord, il choisit, puis le code.

Le « Ok » a été pris pour la poussée sur `main` de la planche des quatre choix,
faite avant ce lot (`20e49b53f`).

## Ce qui est livré

Rien dans `src/`.

1. **La planche** `appli/soignee/facture-d-acompte.html`, en tête de
   « L'appli soignée » dans `appli/essais.html`. Trois sujets :

| Sujet | Aujourd'hui | Proposé | Ce qui le fonde |
|---|---|---|---|
| 1. Où elle se fait | « Les acomptes » du chantier (la feuille du planning) : la date, le moyen, le montant ; aucune facture | **A** : noter l'acompte fait sa facture d'acompte, son numéro sous la ligne ; le toucher ouvre le papier. **B** : sous chaque acompte, « Pas de facture d'acompte » et « La faire » | l'écran figé : `src/app/planning/AcomptesDuChantier.tsx:145` ; la note d'un acompte : `src/server/repositories/paiements-facture.ts:1121` |
| 2. Le papier | n'existe pas | « FACTURE D'ACOMPTE n° F-2026-031 » : le devis qu'elle acompte, son HT, sa TVA, son TTC, acquittée le jour reçu | tiré du vrai moteur des PDF (`composerDocument`), seul le titre change : la facture écrit `"FACTURE"` (`src/server/pdf/facture-pdf.ts:206`) |
| 3. La facture des travaux | sous le total, chaque acompte dit « Acompte » | « Acompte, facture F-2026-031 » | tirée de `composerFacturePdf` elle-même : le libellé d'un règlement passe avant tout (`src/lib/acomptes-facture.ts:166`) |

2. **Le moteur commun des planches** (`scripts/planche-figee/composer.mjs`)
   prend une option `sujets` : chaque sujet en étape, ses variantes dessous,
   la phrase de celle qui est vue, une feuille de l'appli calée sous la tête.
   Ce code vivait dans la planche des quatre choix ; il y aurait été recopié.
   La planche des quatre choix le prend dans le moteur, et ses 14 gestes
   répondent comme avant.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 11 : les 8 de la planche et du moteur, ce document, sa page, `CHANGELOG.md` |
| planches qui composent par le moteur commun | `grep -rln "planche-figee/composer.mjs" appli scripts \| wc -l` | 61 (le contrôle de la barre compris) |
| planches qui emploient la nouvelle option | `grep -rln "sujets:" appli/scripts \| wc -l` | 2 : celle-ci et celle des quatre choix |
| gestes joués sur la planche | `node scripts/planche-figee/parcourir.mjs …` (« Les contrôles ») | 20 |

## Ce que chaque modification peut casser ailleurs

| Modification | Ce qu'elle peut casser | Vérifié par |
|---|---|---|
| l'option `sujets` du moteur commun | les 59 autres planches | elle ne s'active que si `sujets` est donné : les autres reçoivent la même page qu'avant. `npx tsx scripts/test-planche-figee-barre.ts`, vert |
| la planche des quatre choix sans son code de variantes | ses états et ses gestes | recomposée sur ses écrans figés ; mêmes `data-va` qu'avant (`diff` des listes, vide) ; ses 14 gestes rejoués : 0 inattendu, 0 muet ; la variante allumée et sa phrase relues sur 4 gestes |
| `appli/essais.html` | la page des essais, son assemblage | `npx tsx scripts/test-assembler-site.ts`, vert |
| `TODO.md` | le contrôle des titres | `npx tsx scripts/test-todo-sans-titre-menteur.ts`, vert |

## Ce qui a été fait autrement, et pourquoi

- **Le papier est un vrai PDF**, sorti du moteur des factures puis mis en image
  (`pdftoppm`), et non un dessin. Seul le titre change sur la facture
  d'acompte ; seuls les libellés sous le total changent sur la facture des
  travaux, par le champ que l'appli lit déjà.
- **Seulement pour un client professionnel.** Un particulier ne change pas :
  la loi n'y oblige pas, et son « 4. Oui » portait sur ses clients
  professionnels. L'appli sait déjà les reconnaître (`estUneEntreprise`,
  `src/lib/civilite.ts:289`).
- **Le numéro suit celui des factures** (F-2026-031, puis F-2026-039) : une
  seule suite, sans trou. La planche le dit ; ce n'est pas proposé comme un
  choix.
- **« Créer la facture » apparaît en haut de la feuille** : c'est l'écran
  d'aujourd'hui pour un chantier commencé depuis deux jours
  (`src/lib/portes-du-planning.ts:62`), le défaut déjà noté dans `TODO.md`
  (« un chantier commencé bascule en "fini" dès le lendemain »). La planche ne
  le corrige pas.
- **La facture d'acompte F-2026-039 n'a pas de papier figé** : la planche n'en
  montre qu'un ; toucher la seconde le dit.

## Ce que je recommande

**A**. Pour un client professionnel, la facture d'acompte n'est pas un choix :
la loi la veut à chaque acompte reçu. Un bouton à toucher (B) laisse partir un
acompte sans sa facture. Confiance : forte sur l'obligation (CGI 289, I-1-c) ;
moyenne sur la mention attendue sur la facture des travaux (le numéro de
chaque facture d'acompte déduite), à confirmer par sa comptable.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `node scripts/planche-figee/parcourir.mjs`, 20 gestes à 390 px | 0 état inattendu, 0 geste muet, 0 erreur ; saboté une fois (un état faux attendu), il rougit : 1 « ATTENDU » |
| Regardé à l'écran | les états A et B de la feuille, le papier ouvert, les deux factures des travaux (le bas de page, à pleine taille) |
| La planche des quatre choix, recomposée | 14 gestes : 0 inattendu, 0 muet, 0 erreur |
| `npx tsc --noEmit` | 0 erreur |
| `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-chartes-lisibles`, `test-une-seule-recherche`, `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-todo-sans-titre-menteur`, `test-assembler-site`, `test-couches`, `test-planche-figee-barre` | 12 vertes |
| `npm run verifier:avant-fusion` (le niveau 2 : `scripts/planche-figee/composer.mjs` est de l'outillage) | VERDICT_AVANT_FUSION |
| Batterie, suites base | **pas jouées** : aucune ligne de `src/` ne change |

## La revue indépendante

À remplir par la revue.

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A ou B | lui |
| Le 19 décembre il avait répondu « non » à une facture d'acompte « pour le comptable » (`TODO.md:116`) ; le 20, « 4. Oui » pour ses clients professionnels. La planche suit la seconde réponse | lui, s'il la voulait autrement |
| La mention de chaque facture d'acompte sur la facture des travaux | sa comptable, à confirmer |
| La poussée sur `main`, qui publie la planche | lui : son go (sa règle du 21 décembre) |
| Le code de la vague 2 (la TVA de l'acompte au relevé du mois reçu, la ligne de banque justifiée par l'acompte, la facture d'acompte) | nous, une fois la planche choisie ; migration au-dessus de 0252 |
