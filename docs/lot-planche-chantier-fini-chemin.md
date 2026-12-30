# Chantier fini : le chemin complet (30 décembre 2026)

## La demande

Devant la planche « Chantier fini » (`docs/lot-planche-chantier-fini.md`), qui
montrait des états à choisir, ta réponse, mot pour mot :

> Attends, mais fais-moi le chemin complet, le vrai chemin complet que je
> puisse essayer, parce que là je comprends rien.

## Ce qui est livré

Rien dans `src/`.

**La planche** `appli/soignee/chantier-fini-chemin.html`, juste sous « Chantier
fini » dans `appli/essais.html`. Tu pars du planning et tu touches toi même
chaque vrai bouton, cerclé d'or et qui bat ; le bandeau noir du haut dit lequel.
Un autre bouton redit ce qu'il faut toucher. « Retour », à chaque pas, ramène là
d'où tu viens, et le vrai retour de l'écran (la flèche, « Refermer ») fait de
même. Les écrans sont les vrais, figés sur un compte d'essai servi par `main` :
Mme Sophie Garnier, son devis parti (3 000 € TTC), « Terrasse Garnier » posée du
lundi 28 au jeudi 31 décembre ; aujourd'hui, mercredi 30.

| Moment | Les pas | Ce qui les fonde |
|---|---|---|
| Le matin, la facture d'acompte (10 pas) | le planning ; « Terminés » ; « Créer une facture » ; son nom (« Repris de sa fiche ») ; « Faire la facture » ; sa facture en brouillon ; « Facture d'acompte » ; le montant ; « Virement » ; sa facture, 700 € déduits, 2 300 € à payer ; son numéro ; sa pièce ; « Envoyer la facture d'acompte au client » ; « Lui envoyer par SMS » | chaque écran figé après le geste joué pour de vrai (`appli/scripts/chantier-fini/figer.mts`, l'étape 1) ; les montants lus sur sa facture (`data-atlas="total-ttc-facture"`, `"net-a-payer"`), pas recopiés |
| Le soir (1 pas) | « la terrasse est finie, un jour plus tôt ; jeudi 31 est encore pris au planning » ; A ou B | le planning figé avant tout bouton (`planning-avant`) |
| A, sur sa facture (10 pas) | « Terminés » ; « Créer une facture » ; son nom ; « Faire la facture » : sa facture se rouvre ; « Chantier fini », sous la date des travaux ; touché, elle dit mercredi 30 (touché encore, tout revient) ; « Planning » : jeudi libre ; « Terminés » : le chantier, à facturer ; sa ligne ; « Envoyer la facture » | le soir, sa facture rouverte par son nom sur la même adresse (`parSonNom`, qui refuse une autre facture) ; l'interrupteur posé à la main (`appli/scripts/chantier-fini/aides.mjs`) ; les écrans d'après figés comme le bouton les laisserait (`commeApresLeBouton`) |
| B, au planning (7 pas) | Terrasse Garnier ; sa feuille, « Chantier fini » ; touché : jeudi libre ; rouverte, « La facture » et l'interrupteur allumé ; « Terminés » ; sa ligne ; « Envoyer la facture » | les mêmes écrans d'après ; « La facture » posé à la place de « Créer la facture » (`portesDuPlanning` ne connaît que la facture envoyée, `src/lib/portes-du-planning.ts:69`) |

Rien ne part pour de vrai : au dernier geste, la bulle dit ce que l'appli
ferait (« elle s'arrête, et votre messagerie s'ouvre, le message prêt »), et
l'écran reste celui d'avant l'envoi.

Les scripts : `figer.mts` fige les écrans des deux planches en une fois ;
`chemin.mjs` compose celle ci, `composer.mjs` la première ; les gestes joués,
un par ligne : `gestes-chemin.txt`.

## Ce que la planche a trouvé

- **L'envoi d'une facture d'acompte prend deux gestes.** « Envoyer la facture
  d'acompte au client » ne fait que préparer le lien
  (`src/app/chantiers/[id]/facture/TransmettreLaFacture.tsx:239-256`, `envoyer`) ;
  « Lui envoyer par SMS » n'apparaît qu'ensuite (`:325-346`). La facture,
  elle, s'arrête et ouvre la messagerie d'un seul appui
  (`FactureClient.tsx:550-560`, ta demande du 22 août 2026 : *« ça fait
  beaucoup trop de clics »*), comme l'exemplaire acquitté
  (`TransmettreLaFacture.tsx:244-251`). La planche montre les deux gestes, tels
  qu'ils sont.
- **La page de la facture d'acompte n'affiche ses envois que sur une adresse du
  web.** Sur l'adresse de la machine, elle montre l'avertissement à la place
  (`ouvrableParLeClient`, `src/lib/adresse-du-client.ts:66`). Le serveur du
  figeage tourne donc avec `ATLAS_URL_PUBLIQUE`, comme la visite guidée
  (`appli/scripts/visite-guidee/histoire.mjs:156-159`) ; la recette le dit.

## Ce que la correction a supprimé

- Dans `chemin.mjs`, les montants écrits en dur (700, 3 000, 2 300) : ils sont
  lus sur sa facture au figeage et passent par `donnees.json`.
- Le « Lundi » écrit en dur dans le premier bandeau, que l'écran contredisait
  (le règlement y est daté du jour) : le bandeau dit « Ce mercredi », tiré du
  jour du figeage.
- Le `retour` fixe de chaque pas : « Retour » suit la pile des pas vus
  (`SCRIPT_RETOUR`, passé depuis dans `scripts/planche-figee/chemin.mjs`), et ramène de sa facture à la feuille
  rouverte quand on en vient.
- Les douze drapeaux `defiler` posés pas à pas, dont l'oubli laissait « Lui
  envoyer par SMS » sous le bas de l'écran : une règle, toute cible hors d'une
  barre ou d'une feuille fixe s'ouvre au centre.
- Les sélecteurs de l'onglet, de l'interrupteur et des lignes du chantier,
  écrits dans `chemin.mjs` et dans `aides.mjs` : chacun n'est plus écrit qu'une
  fois, dans `aides.mjs` (`leFini`, `lignesDe`) ou dans le moteur (`onglet`) ;
  les quatre `'[data-atlas="chantier-fini"]'` de `composer.mjs` passent par
  `leFini`.
- `un`, `tous`, `va`, `dit`, `onglet`, écrits dans `aides.mjs` : ils vivent dans
  le moteur des planches (`scripts/planche-figee/aides-de-la-page.mjs`), que
  `composer` passe à toute retouche.
- Dans `appli/scripts/facture-avant-le-dernier-jour/figer.mts`, la phrase
  « sur `main`, « Facture d'acompte » n'existe pas encore », fausse depuis le
  29 décembre, comme sa jumelle retirée de `chantier-fini/figer.mts`.
- L'écran « Chantiers » du soir, figé d'abord : le chemin n'y passe pas, et ses
  animations ne se posaient jamais (le figeage tombait sur `auRepos`).

## Fait autrement, ou écarté

- **Les vingt trois composeurs qui recopient `un`, `va`, `dit` ou `tous`**
  restent : leurs écrans figés n'existent plus, et un composeur qu'on ne peut
  pas recomposer ne prouve pas qu'il rend la même planche. La place commune
  existe désormais ; chacun y vient quand sa planche se refige. Relevé dans
  `docs/doublons-et-rustines.md`.
- **Les recettes des autres planches qui forcent le port ou la base** (94 et
  19 lignes, 90 fichiers) : la racine est dans l'outil des planches, dont
  l'adresse par défaut est fixe (`scripts/planche-figee/figer.mjs:31`) et qui
  ne sait pas tirer celle de l'atelier. Réécrire 90 recettes d'autres lots sans
  cette racine déplacerait la faute. Relevé, et confié à une session des
  planches (`TODO.md`). `tournage/serveur.sh` tient le port 3000 exprès, et
  refuse de démarrer s'il est pris (`:29`).
- **La première planche n'est pas republiée** : son composeur et le moteur ont
  changé, mais elle se recompose à l'octet près (commande 3) ; le fichier
  publié reste tel quel.
- **Le geste unique pour la facture d'acompte** n'est pas dessiné : c'est un
  changement de l'appli, pas du chemin. À toi (plus bas).

## Les inventaires

Chaque commande rejouée dans le dossier du lot, parti de `origin/main`
`4b554e08a`. Une commande qui porte un tube est écrite sous le tableau,
numérotée.

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only --cached origin/main` | 15 : la planche, ses trois scripts neufs (`aides.mjs`, `chemin.mjs`, `gestes-chemin.txt`), `figer.mts` et `composer.mjs` de `chantier-fini`, le moteur (`composer.mjs`, `aides-de-la-page.mjs`), la phrase de `facture-avant-le-dernier-jour/figer.mts`, `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, l'inventaire des doublons, ce document et sa page |
| pas de la planche | `grep -o 'data-planche="[a-z0-9-]*"' appli/soignee/chantier-fini-chemin.html` | 28 |
| gestes joués | `appli/scripts/chantier-fini/gestes-chemin.txt`, commande 2 | 49 : chacun sur le pas attendu, dont huit « Retour » (trois vrais retours de l'écran, cinq du bandeau, celui de sa facture vers la feuille rouverte compris) et trois touchers hors cible, qui redisent le bouton à toucher ; « gestes sans mot ni réponse : 0 », « erreurs : aucune » |
| boutons à toucher, cerclés | `grep -o chemin-cible appli/soignee/chantier-fini-chemin.html`, commande 4 | 26 : un par pas, sauf « Le soir » et les deux fins (un choix dans le bandeau), et deux au premier pas de B, où le chantier a deux lignes au planning |
| « Retour » | `grep -o 'data-retour=""' appli/soignee/chantier-fini-chemin.html` | 47 : 27 dans le bandeau (tous les pas sauf le premier), 20 retours de l'écran (la flèche, « Retour aux chantiers terminés », « Refermer ») |
| boutons grisés | `grep -oE '<button[^>]* disabled=""' appli/soignee/chantier-fini-chemin.html` | 8, grisés dans l'appli aussi, figés tels quels |
| montants lus sur sa facture | `grep -o "await lu(" appli/scripts/chantier-fini/figer.mts` | 2 : le total et le net à payer ; l'acompte est ce qu'il tape (`ACOMPTE`) |
| composeurs qui passent par le moteur touché | `git grep -l "planche-figee/composer.mjs" -- appli/scripts`, commande 7 | 88 |
| leurs retouches qui attendent un troisième argument | `git grep -n "retouches: (etat, d, page)" -- appli/scripts`, puis les commandes 8 et 9 | 2, les deux de ce lot ; aucune autre, et aucune ne lit `arguments` |
| composeurs qui recopient les aides de la page | `git grep -l -e 'const un = (' -e 'const va = (' -e 'const dit = (' -e 'const tous = (' -- appli/scripts` | 23 |
| recettes qui forcent un port | `git grep -n -e ' -p 300[0-9]' -e '--port 300[0-9]' -e 'localhost:300[0-9]' -e 'port 300[0-9]' -- appli/scripts ':!appli/scripts/tournage'` | 94 lignes hors `tournage/` |
| recettes qui forcent la base | `git grep -n "5432/atlas_test" -- appli/scripts` | 19 lignes |
| la phrase de branche périmée | `git grep -n "festive-fermi" -- appli/scripts` | 0 (2 lignes avant) |

Les commandes à tube, telles quelles :

```bash
# 1
grep -o 'data-planche="[^"]*"' appli/soignee/chantier-fini-chemin.html | sort -u | wc -l
# 2
mapfile -t G < appli/scripts/chantier-fini/gestes-chemin.txt
node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/chantier-fini-chemin.html" /tmp/parcours "${G[@]}"
# 3 : l'ancien moteur et l'ancien composeur de main, contre les nouveaux, sur le même figeage
node appli/scripts/chantier-fini/composer.mjs <figé> nouveau.html
cmp ancien.html nouveau.html
# 4
grep -oE 'class="[^"]*chemin-cible[^"]*"' appli/soignee/chantier-fini-chemin.html | wc -l
# 5
grep -o 'data-retour=""' appli/soignee/chantier-fini-chemin.html | wc -l
# 6
grep -oE '<button[^>]* disabled=""[^>]*>' appli/soignee/chantier-fini-chemin.html | wc -l
# 7
git grep -l "planche-figee/composer.mjs" -- appli/scripts | wc -l
# 8
git grep -h -o -E "retouches: *(async *)?(\([^)]*\)|[a-zA-Z_]+) *=>" -- appli/scripts | sed 's/ //g' | sort | uniq -c
# 9
git grep -h -o -E "(function retouches *\([^)]*\)|const retouches *= *(async *)?\([^)]*\))" -- appli/scripts | sort | uniq -c
git grep -l 'arguments\[' -- appli/scripts | wc -l
```

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la planche neuve, `chemin.mjs`, `gestes-chemin.txt` | `ls appli/scripts/chantier-fini/` : les fichiers de ce dossier seulement | `grep -c "soignee/chantier-fini-chemin.html" appli/essais.html` : 1 lien | `node scripts/planche-figee/parcourir.mjs`, commande 2 : 49 gestes sur le pas attendu, 0 muet, 0 erreur ; les captures de chaque pas regardées (le cercle, le bandeau, la feuille sous la tête) |
| `figer.mts` : le second geste d'envoi, les montants lus, `ACOMPTE`, la recette sans port forcé | `git grep -n -e ' -p 300[0-9]' -e '--port 300[0-9]' -e 'localhost:300[0-9]' -e 'port 300[0-9]' -- appli/scripts ':!appli/scripts/tournage'` et `git grep -n "5432/atlas_test" -- appli/scripts` : 94 et 19 lignes dans les autres recettes, relevées | `npx tsc --noEmit` (`**/*.mts`) ; les deux composeurs, qui lisent son dossier | `npx tsc --noEmit` : 0 erreur ; le figeage de bout en bout, 20 écrans, les montants `{"acompte":"700 €","total":"3 000 €","reste":"2 300 €"}` |
| le moteur passe `aidesDeLaPage` à toute retouche (`scripts/planche-figee/composer.mjs`) | `git grep -l -e 'const un = (' -e 'const va = (' -e 'const dit = (' -e 'const tous = (' -- appli/scripts` : 23 copies, relevées | `git grep -l "planche-figee/composer.mjs" -- appli/scripts` : 88 composeurs ; commandes 8 et 9 : aucun n'attend un troisième argument | commande 3 : la première planche, ancien moteur et ancien composeur de `main` contre les nouveaux, sur le même figeage : identiques à l'octet |
| `aides.mjs` réduit à ce que les deux planches posent ; `composer.mjs` de `chantier-fini` sur `leFini` | `grep -c 'data-atlas="chantier-fini"' appli/scripts/chantier-fini/composer.mjs` : 0 | `grep -l 'from "./aides.mjs"' appli/scripts/chantier-fini/composer.mjs appli/scripts/chantier-fini/chemin.mjs` : les deux | `node appli/scripts/chantier-fini/composer.mjs` puis `cmp`, commande 3 : identiques ; `node appli/scripts/chantier-fini/chemin.mjs`, puis le parcours de la commande 2 |
| la phrase corrigée de `facture-avant-le-dernier-jour/figer.mts` | `git grep -n "festive-fermi" -- appli/scripts` : 0 | `git grep -l "facture-avant-le-dernier-jour/figer.mts"` : le script lui même et le document de son lot ; un commentaire seul | `npx tsc --noEmit` : 0 erreur |
| `appli/essais.html`, une entrée ; `TODO.md`, un renvoi et une ligne ; `CHANGELOG.md` ; `docs/doublons-et-rustines.md`, deux lignes | `grep -c "^## 2026-12-30" CHANGELOG.md` : 1 | `pages.yml` publie `appli/` ; `node scripts/verifier-memoire.mjs` lit les renvois | `npx tsx scripts/test-aucun-tiret.ts`, `test-aucune-fleche.ts`, `test-toujours-un-retour.ts`, `test-nom-cause.ts`, `test-une-seule-recherche.ts`, `test-assembler-site.ts`, `test-pages-servies-reprise.ts`, `test-todo-sans-titre-menteur.ts`, `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts`, `test-pas-de-pansement.ts`, `test-chartes-lisibles.ts` : 12 verts |

## Les chiffres

- `npm run niveau` : niveau 2, `npm run verifier:avant-fusion`.
- `npm run verifier:avant-fusion`, sur le commit du lot, `main` `4b554e08a` sous lui : 823 suites sur 823, « Niveau 2 au vert ».
- `npx tsc --noEmit` : 0 erreur.

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le lot avant ces corrections et
avant ce document.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| la mémoire du dépôt, `node scripts/verifier-memoire.mjs` | 1. le document de retour manquait, alors que `CHANGELOG.md` et `TODO.md` y renvoient | **corrigé** : ce document et sa page ; `node scripts/verifier-memoire.mjs` vert |
| ce que sa demande voulait, contre `TransmettreLaFacture.tsx:239-256` et `:325-346` | 2. le chemin sautait « Lui envoyer par SMS », et disait la pièce partie | **corrigé** : l'écran du second geste est figé (`piece-acompte-prete`) et joué ; aucune bulle ne dit plus « partie », elles disent ce que l'appli ferait |
| les écrans figés, `grep` du règlement dans la planche | 3. « Lundi, Mme Garnier vous a versé » contre un règlement daté du jour, « Lundi » en dur | **corrigé** : « Ce mercredi », tiré du jour du figeage (`chemin.mjs`, le pas `m1`) |
| l'en-tête de `figer.mts`, les identifiants des deux planches | 4. « les deux composés par `composer.mjs` » : faux ; rien ne montrait la première recomposée sur ce figeage | **corrigé** : l'en-tête nomme `composer.mjs` et `chemin.mjs` ; la recomposition prouvée, commande 3 ; la première n'est pas republiée (voir « Fait autrement ») |
| `scripts/_atelier.ts`, la recette de `figer.mts` | 5. la recette forçait le port 3000, celui de la batterie | **corrigé** dans ce lot (« le port de son atelier ») ; **le même défaut ailleurs**, 94 et 19 lignes : relevé avec sa racine (`docs/doublons-et-rustines.md`, `TODO.md`), voir « Fait autrement » |
| la phrase de branche retirée, cherchée ailleurs par `git grep -n "festive-fermi" -- appli/scripts` | 6. `facture-avant-le-dernier-jour/figer.mts:20-22` la portait encore | **corrigé** : relue à `appli/scripts/facture-avant-le-dernier-jour/figer.mts:20-22`, réécrite ; `git grep -n "festive-fermi" -- appli/scripts` ne rend plus rien |
| les aides mises en commun, cherchées ailleurs par `git grep -l -e 'const un = (' -e 'const va = (' -e 'const dit = (' -e 'const tous = (' -- appli/scripts` | 7. les autres composeurs recopient `un`, `va`, `dit`, `tous` | **corrigé à la racine** : le moteur les passe à toute retouche (`aides-de-la-page.mjs`) ; les 23 copies relevées, avec la raison de les laisser |
| `chemin.mjs` contre `aides.mjs` | 8. trois sélecteurs écrits dans les deux | **corrigé** : chacun écrit une fois (`onglet`, `leFini`, `lignesDe`), et les quatre de `composer.mjs` aussi |
| les chiffres de `chemin.mjs` | 9. 700, 3 000, 2 300 en dur | **corrigé** : lus sur sa facture au figeage (`total-ttc-facture`, `net-a-payer`) |
| les « Retour » de `chemin.mjs` | 10. de sa facture ouverte depuis la feuille rouverte, « Retour » menait à Terminés | **corrigé** : « Retour » suit la pile des pas vus (`SCRIPT_RETOUR`, passé depuis dans `scripts/planche-figee/chemin.mjs`) ; joué par `gestes-chemin.txt` : sa facture, la feuille rouverte, le planning |
| ce qu'elle n'a pas pu vérifier | la recomposition à l'octet ; le parcours ; les feuilles m6, b2 et b-rouverte sous la tête ; `npx tsc --noEmit` ; l'adresse publiée | rejoués : commande 3, identiques ; commande 2, 49 gestes ; les captures regardées, la tête n'est plus voilée (`.planche-tete`, `z-index` au dessus du voile) et le cercle se voit ; `npx tsc --noEmit` : 0 ; l'adresse, après la poussée |

En corrigeant, trouvé de plus : « Lui envoyer par SMS » sous le bas de l'écran,
d'où la règle qui remplace les drapeaux `defiler`.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A, B, les deux, ou rien | toi |
| La facture d'acompte en un seul geste, comme la facture (« Envoyer » qui ouvre la messagerie) | toi |
| Les recettes des planches qui forcent le port ou la base : que l'outil des planches tire l'adresse de l'atelier | une session des planches (`TODO.md`) |
| Les 23 composeurs qui recopient les aides de la page : chacun quand sa planche se refige | la session qui la refige |

## La mesure

- trouvé par la revue : 10
- trouvé par le patron après livraison : 0
