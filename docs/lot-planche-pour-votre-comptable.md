# Planche : le site de vente, pour votre comptable

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Une rubrique du site pour le comptable, dans son style | **dessiné** : une page sœur de `outils.html`, même feuille de style, même mécanique, sa navigation à six entrées | `appli/vente/pour-votre-comptable.html` |
| « Développée en collaboration avec des comptables, des cabinets d'experts comptables » | **écrit, à confirmer** : le dépôt ne parle que de *sa* comptable ; une note de planche le dit | section « Pensé avec des comptables » |
| Les factures et les acomptes entrent au dossier par la TVA | **montré** : la facture de M. Lemaire, payée le 16 novembre, vole dans Ma TVA (92,40 € de l'acompte, puis 236,10 €) ; la facture d'acompte de la SCI du Moulin, faite le jour du virement | `src/app/termines/tva/page.tsx`, `src/lib/exigibilite-tva.ts`, `src/lib/facture-d-acompte.ts` |
| La banque reliée, ou à la main | **montré** : deux voies, puis « Sans banque » (2 achats, 1 règlement), puis « Relier sa banque, pas à pas » en trois plans | `src/app/reglages/banque/page.tsx`, `src/server/banque/lecture.ts`, `src/app/termines/comptable/page.tsx` |
| Les achats et les dépenses lus | **montré** : Check up, ce qui reste à justifier, la TVA déductible de décembre (215,60 €, 22,90 €, 192,70 €) | `src/app/termines/comptable/DossierEnCours.tsx` |
| Le FEC, l'Excel, le PDF | **montré** : trois extraits du vrai PDF ; l'Excel recopié en entier (quatre feuilles, toutes leurs colonnes, onglets qui se touchent) ; un extrait du FEC (trois écritures entières) | les fichiers rangés par `arreterLeDossier` sur le compte d'essai |
| La porte du comptable, « son accès illimité même que vous lui donnez » | **montré, écrit autrement** : « aussi longtemps que vous le voulez. Seule la comptabilité s'ouvre. » Cinq plans, de l'invitation à la vérification ligne à ligne | `src/server/repositories/pour-mon-comptable.ts` |
| La facture électronique, « opérationnelle pour les normes de 2027 » | **écrit, pas encore vrai** : une note de planche le dit, et cache la phrase quand on retire les notes | section « La facture électronique » |
| D'autres choses utiles | **ajouté** : « Une correction se voit », « Vous savez ce qui a été pris », « Retirer l'accès », une foire aux questions | section « La porte du comptable » et « Vos questions » |

Rien dans `src/`. La page n'est pas dans le site (`scripts/assembler-site.mjs`) : c'est une planche.

## La demande

> J'aimerais qu'on rajoute une catégorie sur le site internet qui sera la catégorie pour mon comptable. Et que là on explique du coup qu'on a travaillé et développé l'application en collaboration avec des comptables, des cabinets d'experts comptables pour répondre au mieux à leurs attentes. Et que du coup, et on explique comment fonctionne l'application. Que lorsque vous rentrez les factures, les acomptes, que ça rentre dans le document comptable via la TVA. On explique aussi que l'utilisateur se connecte à sa banque, qui peut donc soit se connecter à sa banque, soit le faire manuellement. Et on explique du coup tout le processus de comment ça se passe s'il se connecte à sa banque, avec des images détaillées et simples, toujours très simples, pour qu'ils comprennent rapidement. Que tous ces achats et toutes ces dépenses du coup vont être lus et vont rentrer dans le document comptable, et que pour le comptable il y a le FEC, l'Excel, le PDF, la porte aussi pour le comptable pour qu'il puisse rentrer dans l'application et gérer votre partie comptable, donc avec son accès illimité même que vous lui donnez, voilà. Si tu penses à d'autres choses, n'hésite pas à le mettre. Pour l'instant, on fait une planche. Et ce que je veux, c'est que ça soit factuel, très simple à comprendre, et en même temps qu'on explique bien toute la marche à suivre, la procédure, et avec des belles illustrations. Et que ça, bien évidemment, que ça respecte le style déjà existant du site internet, pardon.

> Il faut aussi également leur expliquer qu'il y a la facture électronique qui est disponible dans l'application. Donc l'application d'elle-même n'est pas agréée, mais elle passe par des agréments, par des sociétés agréées, et que du coup elle est complètement opérationnelle pour les normes de 2027.

## Ce qui est vrai, ce qui est inventé

- **Les images sont de vrais écrans de l'appli**, toutes prises par `appli/scripts/pour-votre-comptable/capturer.mts` sur UN SEUL compte d'essai, pour que leurs chiffres se tiennent d'une image à l'autre : Les Jardins de Valmorin (novembre arrêté, décembre en cours), Élagage Moreau sans banque, Paysages du Coteau vide, un cabinet invité par les trois. Les noms, les adresses et les montants sont inventés ; aucun n'est le sien.
- **L'Excel** de la page est recopié du .xlsx du dossier par un script (feuille par feuille, colonne par colonne, les totaux recalculés depuis les formules du fichier). **Le FEC** est un extrait : 6 colonnes sur 18, 10 lignes sur 26.
- **Ni prix, ni témoignage, ni chiffre de clientèle.**
- **Deux écrans ne se capturent pas ici** : le choix de la banque et l'accord chez elle se passent sur le site de la banque. La page les dit en mots, sur l'encart « Sur ce compte » de Cause.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| Images de la page, et images sur le disque | `comm -3 <(grep -o 'images/compta-[a-z-]*\.jpg' appli/vente/pour-votre-comptable.html \| sort -u \| sed 's#images/##') <(ls appli/vente/images/ \| grep '^compta-' \| sort)` | 21 et 21, aucun écart |
| Captures reproductibles | deux passes du script sur base vidée, comparées au pixel (`numpy`, écart > 40) | 19 identiques à 0,000 % ; 2 différentes (les extraits du PDF, corrigés entre les deux passes, voir plus bas) |
| Feuilles et colonnes de l'Excel | `openpyxl` sur le .xlsx (`tables.py`, dans le carnet de la session) | 4 feuilles : Ventes 10 colonnes, Achats 13, Banque 7, Comptes 6 ; toutes recopiées ; les deux passes donnent le même tableau (`diff` vide) |
| Lignes du FEC | même script, écritures `VT202611010001`, `BQ202611010004`, `BQ202611010005` | 10 lignes sur 26, 6 colonnes sur 18 |
| Notes de planche | `grep -c 'class="note-planche"' appli/vente/pour-votre-comptable.html` | 3 |
| Liens et boutons | `toucher.cjs` (Playwright, 390 et 1280 px) : onglets de l'Excel, bouton des notes, menu, Échap, liens d'ancre | 14 liens, 0 mort ; 4 onglets sur 4 ; erreurs : aucune |
| Les écrans regardés | `regarder.cjs`, la page entière par tranches | 33 tranches à 390 px, 30 à 1280 px ; erreurs : aucune ; débordement : aucun |

## Ce que chaque modification peut casser ailleurs

- **`appli/essais.html`** : une entrée de plus en tête de « Vendre Atlas ». Suites qui le lisent : `test-assembler-site.ts`, `test-pages-servies-reprise.ts`, `test-garde-tirets.ts` (`grep -l essais.html scripts/*.ts`) : vertes.
- **Le site en ligne** (`cause-2-visite.html`) : rien ne change, la page n'est ni dans `assembler-site.mjs` ni dans sa navigation.
- **`appli/scripts/pour-votre-comptable/capturer.mts`** : compilé par `tsconfig.json` (`**/*.mts`) ; `npx tsc --noEmit` sans erreur. Il n'écrit que dans la base d'essai et la vide d'abord (`nettoyerBase`) ; son dossier temporaire se supprime à la fin.
- **`src/`** : rien.

## La revue indépendante

Le skill `revue-des-oublis`, sur le lot avant sa correction. Douze trouvailles, toutes relues dans le code, toutes retenues.

| # | Trouvaille | Verdict |
|---|---|---|
| 1 | Ce qui dépend de la banque n'était pas marqué, et « Sans banque, tout marche déjà » est faux : le Check up, les lignes à justifier et la question du virement viennent des lignes de banque (`DossierEnCours.tsx:124`) | **corrigé** : chaque passage le dit (« Avec la banque reliée »), la note dit ce qui marche sans elle et ce qui l'attend, et un plan « Sans banque » montre le dossier rempli de tickets et d'un règlement |
| 2 | La scène TVA venait d'un autre compte (images `nov-*`) et contredisait le dossier de la page | **corrigé** : ses deux captures sortent du même compte que le reste ; ses mesures sont refaites (le script imprime la position du montant sur la facture) |
| 3 | « Un toucher le renouvelle » : faux, l'accord se redonne chez la banque (`reglages/banque/page.tsx:469`) | **corrigé** : « vous redonnez votre accord chez votre banque » |
| 4 | « À la facture la TVA attend » ne vaut qu'aux encaissements (un réglage), et la facture d'acompte n'existe que pour un client professionnel (`facture-d-acompte.ts:42`) | **corrigé** : le texte du FEC dit « Ici, TVA sur les encaissements » ; l'acompte dit « Pour un client professionnel, Cause fait sa facture d'acompte », et le jeu d'essai le fait pour la SCI du Moulin |
| 5 | « À chaque ouverture » : la banque est lue au plus toutes les 30 minutes (`lecture.ts:25`) | **corrigé** |
| 6 | « Une pièce pour chaque ligne » oubliait les lignes justifiées par leur nature | **corrigé** : « ou la raison de son absence : un prêt, une cotisation, un ticket perdu » |
| 7 | L'Excel était annoncé « case par case » alors que des colonnes manquaient | **corrigé** : l'Excel est recopié en entier par un script ; le FEC est dit « extrait » avec ses nombres |
| 8 | CHANGELOG, TODO et document de retour manquaient | **corrigé** : ce document, son entrée du 27 décembre, sa rubrique dans `TODO.md` |
| 9 | L'acompte et la voie sans banque n'avaient pas d'image | **corrigé** : la facture d'acompte et l'écran « Sans banque » rempli |
| 10 | « Vos dépenses » manquait à la navigation | **corrigé** : barre, menu et pied ; la barre tient sur une ligne à 1100 px (liens de 142 à 900 px, bouton à 967 px) |
| 11 | Le script avalait une erreur (`.catch(() => {})`), forçait un port, laissait un dossier temporaire | **corrigé** : plus de `catch`, l'adresse vient de `ATLAS_ADRESSE`, le dossier se supprime dans le `finally` |
| 12 | Le texte de remplacement de la vérification d'une ligne décrivait un ticket absent de l'image | **corrigé** : il décrit ce que montre l'image |

**Trouvé après la revue, en regardant l'écran** : les extraits du PDF étaient pris par numéro de page. L'acompte ajoute une rubrique au dossier, et les numéros ont glissé : « une page du PDF : la dépense, son compte, son ticket » montrait la page des acomptes, et la page des photos montrait « À classer ». Le script trouve maintenant une page par son titre, et refuse de continuer s'il ne la trouve pas.

**Trouvé ensuite par le contrôle de style** (le détecteur `impeccable`, à la fin du tour) : 8 relevés, dont deux vrais défauts de cette page, corrigés :

- **Le titre du FEC était coupé**, à 390 comme à 1280 px (`white-space:nowrap` et points de suspension) : on ne lisait pas « l'acompte de la SCI du Moulin ». Il passe à la ligne, interligne 1,4 (le relevé « tight-leading » tombe avec).
- **Le titre des notes de planche** (or sur fond or pâle) était à 4,4:1, sous le seuil de 4,5:1. Le fond passe de 12 % à 8 % d'or : 4,52:1.

Les six autres sont écartés, chacun avec sa raison, dans `.impeccable/config.json` (voir « Écarts volontaires »). Le détecteur, relancé : aucun relevé.

## Les contrôles

- `npx tsc --noEmit` : aucune erreur.
- `test-aucun-tiret`, `test-une-seule-recherche`, `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour` (555 écrans), `test-pas-de-code-mort`, `test-pas-de-pansement`, `test-pas-de-doublon`, `test-todo-sans-titre-menteur`, `test-assembler-site`, `test-pages-servies-reprise`, `test-garde-tirets` : verts.
- `npm run niveau` : niveau 1, « rien qui s'exécute », aucun contrôle exigé.
- Le détecteur de style `impeccable` : 8 relevés, 2 corrigés, 6 écartés avec leur raison ; relancé, aucun relevé.
- La scène TVA, image par image à 390 et 1280 px : la facture, sa rangée TVA surlignée, le montant qui sort, Ma TVA à 92,40 €, le montant qui y entre, 236,10 €.

## Ce que le lot a supprimé

- Dans cette page : les images `nov-*` de la scène TVA (elles restent à `cause-2-visite.html`, qui les emploie) et leurs mesures.
- `compta-dossier.jpg`, prise par une passe précédente et employée nulle part.
- Dans le script : le `.catch(() => {})`, le port forcé, le dossier temporaire laissé derrière lui, les numéros de page du PDF écrits en dur.
- Dans le texte : « Sans banque, tout marche déjà », « Un toucher le renouvelle », « À chaque ouverture de Cause », « case par case ».
- Dans le style : la coupure du titre du FEC (`white-space:nowrap`, `text-overflow:ellipsis`).

## Écarts volontaires

Écartés dans `.impeccable/config.json`, pour cette page seulement :

- **La charte du site**, reprise telle quelle de `outils.html` et `cause-2-visite.html`, où les mêmes relevés sont déjà écartés : l'ombre dorée des boutons sur fond sombre (`dark-glow`), le fond crème (`cream-palette`), le grand titre en italique (`italic-serif-display`), la police Instrument Serif (`overused-font`). Sa demande : *« que ça respecte le style déjà existant du site »*.
- **La barre d'onglets du classeur** (`cramped-padding`) : faux positif ; chaque onglet est un bouton de 42 px de haut, son texte centré et rentré de 14 px.
- **Le classeur et le FEC posés sur leur scène** (`nested-cards`) : la même composition que le téléphone et les pages du PDF dans le reste de la page ; la scène n'a pas d'ombre, la fenêtre est l'objet montré.
- **Non traité** : sur téléphone, le FEC défile de côté pour montrer le débit et le crédit (six colonnes ne tiennent pas en 326 px). C'est le geste d'un tableur ; à lui de dire s'il veut deux colonnes de moins sur téléphone.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| « Opérationnelle pour les normes de 2027 » : faux aujourd'hui. Cause fait la Factur-X mais ne la dépose sur aucune plateforme agréée (l'appli le dit : « Aucune plateforme ne se relie encore à Cause ») ; Super PDP n'est pas codée ; les ventes aux particuliers ne partent pas | lui : publier quand c'est branché, ou retirer la phrase |
| La banque reliée n'est ouverte qu'à ses propres comptes : sans contrat avec un agrégateur bancaire, ses clients n'ont que la voie sans banque (`docs/A-FAIRE.md` §13) | lui |
| « Des cabinets d'experts comptables » : le dépôt ne parle que de sa comptable. Si c'est une seule personne : « construit avec une experte-comptable » | lui |
| « Accès illimité » : écrit « aussi longtemps que vous le voulez », et seule la comptabilité s'ouvre (le comptable ne voit ni devis, ni chantiers, ni fiches clients) | lui, s'il veut d'autres mots |
| Après son accord : la mettre dans `assembler-site.mjs` et dans la navigation de `cause-2-visite.html` | la session suivante |
| Défaut de l'appli vu en capturant : une ligne URSSAF rangée par « Impôts, cotisations » part au 635 ; ses cotisations à lui vont au 646 | la session suivante, dans son propre lot (`TODO.md`) |
| Défaut de l'appli vu en capturant : une ligne dont un seul ticket correspond affiche « Aucun ticket ne correspond » (`CarteARegarder.tsx:603`) alors que le Check up le reliera | la session suivante, dans son propre lot (`TODO.md`) |

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 0
