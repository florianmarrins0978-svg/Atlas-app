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
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 12 : les 8 de la planche et du moteur, ce document, sa page, `CHANGELOG.md`, et le commentaire de `appli/scripts/dossier-sans-banque/composer.mjs` (trouvaille 5) |
| planches qui composent par le moteur commun | `grep -rln "planche-figee/composer.mjs" appli scripts \| wc -l` | 61 (le contrôle de la barre compris) |
| planches qui emploient la nouvelle option | `grep -rln "sujets:" appli/scripts \| wc -l` | 2 : celle-ci et celle des quatre choix |
| gestes joués sur la planche | `node scripts/planche-figee/parcourir.mjs …` (« Les contrôles ») | 20 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| l'option `sujets` du moteur commun (`scripts/planche-figee/composer.mjs`) | `git grep -ln "const caler" -- appli/scripts` : 7 planches gardent leur copie du calage, écrites dans `TODO.md` (revue, trouvaille 4) | `grep -rln "planche-figee/composer.mjs" appli scripts \| wc -l` : 61 ; `grep -rln "sujets:" appli/scripts \| wc -l` : 2 l'emploient | `npx tsx scripts/test-planche-figee-barre.ts` : vert ; les 59 autres planches ne sont pas recomposées : elle ne s'active que si `sujets` est donné, leurs pages ne changent pas (pas vérifié en les recomposant) |
| la planche des quatre choix sans son code de variantes | `git grep -n "planche-variantes" -- appli/scripts` : sa copie partie, reste celle de `sans-banque-suite` (revue, trouvaille 4) | `grep -rn "sans-banque-quatre-choix/composer" --include=*.mjs --include=*.ts . \| grep -v node_modules` : aucun appelant | recomposée sur ses écrans figés ; `data-va` identiques (`diff`, vide) ; `parcourir.mjs`, 14 gestes : 0 inattendu, 0 muet, 0 erreur ; la variante allumée et sa phrase relues sur 4 gestes |
| `appli/essais.html`, un lien de plus | `grep -c "facture-d-acompte.html" appli/essais.html` : 1 | `grep -l "essais.html" scripts/test-*.ts \| wc -l` : 4 suites | `npx tsx scripts/test-assembler-site.ts`, `test-aucun-tiret.ts`, `test-nom-cause.ts` : verts |
| `TODO.md`, deux lignes | `grep -n "facture-d-acompte.html" TODO.md` : 1 renvoi | `grep -rln "TODO.md" scripts/test-*.ts \| wc -l` : 33 suites le lisent | `npx tsx scripts/test-todo-sans-titre-menteur.ts`, `node scripts/verifier-memoire.mjs` : verts ; les 33 jouées par `npm run verifier:avant-fusion` : vert |
| `appli/scripts/facture-d-acompte/figer.mts`, neuf, que `tsc` compile (`npm run niveau`) | `ls appli/scripts/*/figer.mts` : le modèle `sans-banque-quatre-choix`, dont il reprend la connexion | `grep -rn "facture-d-acompte/figer" --include=*.ts --include=*.mjs --include=*.mts . \| grep -v node_modules` hors de son dossier : 0 appelant | `npx tsc --noEmit` : 0 erreur ; joué contre la base locale montée et `next dev` : 1 écran et 3 papiers figés |
| le commentaire de `appli/scripts/dossier-sans-banque/composer.mjs` | `grep -c "pansement assumé" appli/scripts/*/composer.mjs` : 2 planches en portent | `grep -rn "dossier-sans-banque/composer" --include=*.mjs --include=*.ts . \| grep -v node_modules` : 1 ligne, son propre « Usage », aucun appelant ; un commentaire, le HTML de la planche n'est pas recomposé | `npx tsx scripts/test-pas-de-pansement.ts` : vert |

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
| `npm run verifier:avant-fusion` (le niveau 2 : `scripts/planche-figee/composer.mjs` est de l'outillage) | vert : 759 suites du dépôt sur 759, « Niveau 2 au vert » ; joué avant les corrections de la revue, qui ne touchent que des documents et un commentaire |
| Batterie, suites base | **pas jouées** : aucune ligne de `src/` ne change |

## La revue indépendante

Le skill `revue-des-oublis`, un agent en lecture seule qui ne voyait pas la
conversation, sur `origin/main...HEAD`. Six trouvailles, chacune relue dans le
code puis corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `git diff --name-only origin/main...HEAD \| wc -l` | 1. l'inventaire annonçait 11 fichiers, la commande en rendait 9 | corrigé : le `CHANGELOG.md` et la page sont venus (trouvailles 2 et 3) ; l'inventaire dit le nombre rejoué après eux |
| `git grep -n "facture d.acompte" -- CHANGELOG.md` | 2. aucune entrée au `CHANGELOG.md` | corrigé : l'entrée en tête du 22 décembre, relue par `grep -n "La facture d'acompte" CHANGELOG.md` |
| `ls docs/lot-planche-facture-d-acompte.*` | 3. la page de ce document manquait | corrigé : `node scripts/md-en-page.mjs docs/lot-planche-facture-d-acompte.md` |
| `git grep -n "data-sujet\|planche-variantes" -- appli/scripts scripts` | 4. `appli/scripts/sans-banque-suite/composer.mjs` garde une copie entière de ce que l'option `sujets` porte | écarté : la recomposer veut la figer à nouveau, et ses états « Aujourd'hui » montreraient le code d'aujourd'hui, où ses choix sont codés depuis ; une planche choisie raconte le chemin (`CLAUDE.md` §3 bis). Écrit dans `TODO.md` (la ligne du calage), avec les six autres copies |
| `git grep -ln "const caler" -- appli/scripts scripts` | 5. la ligne du `TODO.md` sur le calage ne disait ni qu'il est remonté pour les planches neuves, ni les vraies copies (`notifications-telephone` n'en a pas) ; le commentaire de `dossier-sans-banque/composer.mjs` renvoyait encore « au prochain lot de niveau 2 » | corrigé : la ligne dit ce qui est remonté, les sept copies que la commande rend, et pourquoi elles restent ; le commentaire renvoie au composeur et au `TODO.md` (le HTML de cette planche n'est pas recomposé : seul un commentaire change) |
| `npm run niveau` | 6. aucune ligne pour `figer.mts`, que `tsc` compile | corrigé : la ligne est ajoutée plus haut ; `npx tsc --noEmit`, 0 erreur |
| ce qu'elle n'a pas pu vérifier | les types de `figer.mts`, la publication, le fond du papier, les 20 gestes | `npx tsc --noEmit` : 0 erreur ; la publication suit `main`, pas encore ; le fond du papier (les mentions de la facture d'acompte, CGI ann. II art. 242 nonies A, et la reprise de la TVA déjà facturée sur la facture des travaux) va à sa comptable, voir « Ce qui reste ouvert » ; les 20 gestes joués par la session (« Les contrôles ») |

## La mesure

- trouvé par la revue : 6
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| ~~A ou B~~ | **sa réponse du 22 décembre : la B**, et la facture d'acompte s'envoie par le même chemin qu'une facture (« Envoyer à… ») |
| Le 19 décembre il avait répondu « non » à une facture d'acompte « pour le comptable » (`TODO.md:116`) ; le 20, « 4. Oui » pour ses clients professionnels. La planche suit la seconde réponse | lui, s'il la voulait autrement |
| La mention de chaque facture d'acompte sur la facture des travaux, les mentions de la facture d'acompte (CGI ann. II art. 242 nonies A), et si la facture des travaux reprend la TVA déjà facturée plutôt que de déduire l'acompte sous le total | sa comptable, à confirmer |
| La poussée sur `main`, qui publie la planche | lui : son go (sa règle du 21 décembre) |
| Le code de la vague 2 (la TVA de l'acompte au relevé du mois reçu, la ligne de banque justifiée par l'acompte, la facture d'acompte) | nous, une fois la planche choisie ; migration au-dessus de 0252 |
