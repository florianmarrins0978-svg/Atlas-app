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

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| La planche `appli/vente/pour-votre-comptable.html`, neuve | les affirmations relues une à une contre le code (`grep -n` sur chaque source citée dans l'en-tête de la page, lignes 40 à 75) | `grep -rln "pour-votre-comptable" appli/ scripts/`, hors la page et son script : `appli/essais.html` (et le cache local du détecteur, hors dépôt) ; ni `assembler-site.mjs` ni `cause-2-visite.html` | `regarder.cjs` (390 et 1280 px) et `toucher.cjs` : aucune erreur, 14 liens, 0 mort ; `npx tsx scripts/test-aucun-tiret.ts`, `test-aucune-fleche.ts`, `test-nom-cause.ts`, `test-toujours-un-retour.ts` : verts |
| Une entrée dans `appli/essais.html` | `grep -c 'pour-votre-comptable' appli/essais.html` : 1 entrée, pas de doublon | `grep -l essais.html scripts/*.ts` : `test-assembler-site.ts`, `test-pages-servies-reprise.ts`, `test-garde-tirets.ts`, `test-garde-fusion-main.ts` | `npx tsx scripts/test-assembler-site.ts`, `test-pages-servies-reprise.ts`, `test-garde-tirets.ts` : verts |
| Le script `appli/scripts/pour-votre-comptable/capturer.mts`, neuf | `grep -rn "catch(() => {})" appli/scripts/pour-votre-comptable/` : 0 ; le port vient de `BASE` (`scripts/planche-figee/figer.mjs`) | `grep -n "mts" tsconfig.json` : compilé par `tsc` ; appelé par personne d'autre | `npx tsc --noEmit` : aucune erreur ; deux passes sur base vidée, 19 images sur 21 identiques au pixel, les 2 autres corrigées entre les passes |
| 21 images `appli/vente/images/compta-*.jpg`, neuves | `comm -3` entre les images de la page et le dossier : 0 écart | `grep -rl "compta-" appli/vente/*.html` : la seule page qui les emploie | `regarder.cjs` : 21 images chargées, aucune 404 |
| `.impeccable/config.json` : six relevés écartés, pour ce seul fichier | les mêmes relevés déjà écartés pour `cause-2-visite.html` et `qui-sommes-nous.html` (`impeccable ignores list`) | `impeccable ignores list` : le détecteur de style seul le lit | `impeccable detect appli/vente/pour-votre-comptable.html` : aucun relevé ; `python3 -c "import json;json.load(open('.impeccable/config.json'))"` : le fichier se lit |
| `CHANGELOG.md`, `TODO.md` : une entrée chacun | `grep -c "^## 2026-12-27" CHANGELOG.md` : 1 en-tête | `grep -n "LE SITE DE VENTE, POUR VOTRE COMPTABLE" TODO.md` : 1 rubrique | `npx tsx scripts/test-todo-sans-titre-menteur.ts` : vert |

## La revue indépendante

Le skill `revue-des-oublis`, sur le lot avant sa correction. Douze trouvailles, toutes relues dans le code, toutes retenues.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| Ce qui, dans la page, dépend de la banque : `src/app/termines/comptable/DossierEnCours.tsx` lu | « Sans banque, tout marche déjà » est faux : le Check up vient des lignes de banque (`DossierEnCours.tsx:124`) | **corrigé** : « Avec la banque reliée » sur chaque passage qui en vient, la note réécrite (`pour-votre-comptable.html:621`), un plan « Sans banque » avec son écran (`:624`) |
| Les images de la scène TVA contre le dossier de la page : `grep -n "nov-" appli/vente/pour-votre-comptable.html` | elles venaient d'un autre compte et contredisaient les chiffres du dossier | **corrigé** : `compta-facture.jpg` et `compta-tva-avant.jpg` du même compte (`:1152`), la position du montant imprimée par le script (`:1137`) ; `grep -c "nov-"` : 0 |
| Le renouvellement de l'accord : `src/app/reglages/banque/page.tsx` lu | « Un toucher le renouvelle » est faux, le même bouton repart chez la banque (`page.tsx:469`) | **corrigé** : « vous redonnez votre accord chez votre banque » (`pour-votre-comptable.html:638`) |
| La TVA de la facture et de l'acompte : `src/lib/fec-import.ts`, `src/lib/facture-d-acompte.ts` lus | « à la facture la TVA attend » ne vaut qu'aux encaissements ; la facture d'acompte est refusée pour un particulier (`facture-d-acompte.ts:42`) | **corrigé** : « Ici, TVA sur les encaissements » (`:753`) ; « Pour un client professionnel » (`:588`), et le jeu d'essai le fait pour la SCI du Moulin |
| Le rythme de lecture de la banque : `src/server/banque/lecture.ts` lu | lue au plus toutes les 30 minutes (`lecture.ts:25`), pas « à chaque ouverture » | **corrigé** : « au plus toutes les demi-heures » (`pour-votre-comptable.html:642`) |
| Ce qui justifie une ligne : `src/lib/categories-comptables.ts` lu | « une pièce pour chaque ligne » oubliait le prêt et les cotisations, justifiés par leur nature | **corrigé** : « ou la raison de son absence : un prêt, une cotisation, un ticket perdu » (`:564`) |
| L'Excel de la page contre le .xlsx : `openpyxl` sur le fichier du dossier | « case par case », mais des colonnes manquaient | **corrigé** : les quatre feuilles recopiées par script, toutes leurs colonnes (`:703`) ; le FEC dit « extrait », 6 colonnes sur 18 (`:38`) |
| La mémoire du dépôt : `git status --short CHANGELOG.md TODO.md docs/` | ni CHANGELOG, ni TODO, ni document de retour | **corrigé** : `CHANGELOG.md:9`, `TODO.md:5`, ce document |
| Les points de la demande sans image : `grep -o 'images/[a-z-]*\.jpg' appli/vente/pour-votre-comptable.html` | l'acompte et la voie sans banque n'avaient pas d'image | **corrigé** : `compta-facture-acompte.jpg` (`:599`) et `compta-sans-banque-rempli.jpg` (`:625`) |
| La navigation : `grep -n 'href="#' appli/vente/pour-votre-comptable.html` | « Vos dépenses » manquait | **corrigé** : barre, menu et pied (`:504`, `:521`, `:903`) ; la barre tient sur une ligne à 1100 px (`scene.cjs` : liens de 142 à 900 px) |
| Les pansements du script : `grep -n "catch\|3001\|tmp" appli/scripts/pour-votre-comptable/capturer.mts` | un `.catch(() => {})`, un port forcé, un dossier temporaire laissé | **corrigé** : `grep -c "catch(() => {})"` : 0 ; l'adresse vient de `BASE` (`capturer.mts:52`) ; le dossier se supprime (`capturer.mts:397`) |
| Les textes de remplacement contre les images : `grep -o 'alt="[^"]*"' appli/vente/pour-votre-comptable.html`, chaque capture ouverte | celui de la vérification d'une ligne décrivait un ticket absent de l'image | **corrigé** : il décrit la pièce, la TVA, la catégorie et le compte (`:808`) |
| ce qu'elle n'a pas pu vérifier | les deux écrans pris chez la banque (son choix, l'accord) ne se capturent pas ici ; la facture électronique déposée chez une plateforme agréée n'existe pas encore | **écarté avec sa raison** : la page les dit en mots, et une note de planche signale ce qui n'est pas vrai (`grep -c 'class="note-planche"'` : 3) |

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

## Après la publication : sa correction du 27 décembre 2026

> Modifie ligne à ligne par : ligne par ligne

- **Fait** dans la page : le titre « Vérifier ligne par ligne. » et la question « Mon comptable ne veut pas d'accès. » (« se vérifie ligne par ligne ») ; dans `appli/essais.html`, la description de la planche.
- **Laissé, avec sa raison** : le texte de remplacement de la capture de la porte cite le bouton tel que l'image le montre, « Vérifier ligne à ligne ». C'est le libellé de l'appli (`src/app/comptable/clients/[acces]/page.tsx:166`, et le titre de l'écran, `src/app/comptable/clients/[acces]/[dossier]/verifier/page.tsx:13`). Changer l'appli, puis reprendre la capture : à lui de le dire.
- C'est un choix de mots, pas un oubli du lot : la mesure ci-dessous ne bouge pas.

## Après la publication : sa question sur la facture électronique, le 27 décembre 2026

> Pourquoi pour la facture électronique, tu dis le client la reçoit sur sa plateforme à lui, alors que mes clients sont des particuliers? Donc ils sont censés la recevoir. Enfin, c'est Cause qui est censé l'envoyer. La facture via le lien. C'est bien ce qui se passe, non?

- **Il avait raison, la planche se trompait** : ses trois étapes (Cause fait la facture, une plateforme agréée la transmet, le client la reçoit sur sa plateforme) ne valent que pour un client professionnel. La réforme ne vaut qu'entre entreprises ; un particulier reçoit sa facture comme aujourd'hui, et la vente se déclare aux impôts par la plateforme agréée (l'e-reporting, `docs/facture-electronique-plateforme-comprise.md`).
- **Ce que fait Cause aujourd'hui** : la facture part chez le particulier par un lien, par SMS, e-mail ou WhatsApp (`src/app/chantiers/[id]/facture/TransmettreLaFacture.tsx:46`, `:59`, `:70`) ; le lien ouvre sa page (`src/app/factures/[jeton]/page.tsx`).
- **Corrigé à la même place** : le chapeau (« vos factures aux entreprises passent en électronique. Vos clients particuliers reçoivent la leur comme aujourd'hui ») ; les étapes 2 et 3 deviennent les deux chemins, « Un particulier la reçoit par un lien » et « Une entreprise la reçoit sur sa plateforme » ; la source, dans l'en-tête de la page.
- **Supprimé** : « Votre client la reçoit. Sur sa plateforme à lui. », vrai pour une entreprise seulement.
- La note de planche ne change pas : la déclaration des ventes aux particuliers n'est pas codée.
- Regardé : la section à 390 et 1280 px, aucune erreur.

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 1 (la facture électronique décrite pour un client professionnel seulement)
