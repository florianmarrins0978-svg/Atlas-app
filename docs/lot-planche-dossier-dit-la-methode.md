# Le dossier dit la méthode des taux : la planche (27 décembre 2026)

## La demande

> Pour la 2, tu peux me faire la planche.

« La 2 » : le dossier que Cause range pour sa comptable dit quand la TVA est
due, pas qu'il a choisi « d'abord le taux le plus haut ». Elle y verrait un
acompte tout à 20 % sans savoir pourquoi (le document de retour de la méthode,
sur la branche `claude/eager-thompson-3pcx0j`, pas encore sur `main`). Il
avait d'abord répondu « 2 pareille rien compris » ; réexpliqué avec Mme
Garnier, il a demandé la planche. Sa règle de `CLAUDE.md` § 3 bis : un papier
qui change se dessine d'abord.

Sur « la 1 » (la facture de solde qui reprendrait l'acompte à son taux), ses
mots du même jour : *« Et je pense qu'il n'y a pas besoin de ça, parce que ce
que les impôts vont voir, c'est que l'acompte de 30% de la somme totale du
devis a été payé à 513 €, et que à la fin, dans la TVA, s'il fait le calcul, il
va voir que les 513 € plus la facture acquittée sur l'ensemble, toute la TVA a
été payée. Donc je comprends pas pourquoi tu veux modifier ça. »* Rien n'est
changé ; c'est écrit dans le document de la méthode.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le vrai papier | **fait** | composé par le moteur des dossiers (`composerDossierComptable`, `src/server/pdf/dossier-comptable-pdf.ts`), sur un compte fictif ; A et B par une copie de ce code où leur retouche est posée (`appli/scripts/_copie-du-pdf.ts`), un repère disparu lève |
| « Sans » : la méthode choisie, le dossier tel qu'il est | **montré** | l'acompte de 513 € de Mme Garnier, tout à 20 % dans le registre des ventes, sans un mot ; ses chiffres sont écrits dans `appli/scripts/dossier-dit-la-methode/exemple.ts` tels que la méthode les donne (513 € tiennent dans les 720 € à 20 %) |
| A : une phrase en tête du registre des ventes | **dessinée** | sous celle qui dit quand la TVA est due : « Un acompte ou un règlement paie d'abord la part au taux le plus haut, puis la suivante. » |
| B : une ligne sur la couverture, sous l'entreprise | **dessinée** | « TVA : d'abord le taux le plus haut » |
| chaque état montre les deux pages | **fait** | la page qui change d'abord, l'autre ensuite : on compare A, B et « Sans » page à page |
| quand la phrase s'écrit | **dit sur la planche** | seulement si un acompte ou un règlement du dossier a payé d'abord le taux le plus haut ; à proportion, le dossier ne change pas |
| `src/` | **rien n'est codé** | le code suivra son choix, sur la branche de la méthode |

## Ce que la correction a supprimé

Trois copies, que la revue a trouvées, chacune remplacée par un outil commun
des planches du papier :

- la copie retouchée du code du PDF, écrite trois fois
  (`annulations-sur-le-pdf/exemple.ts`, `factures-d-acompte-au-dossier/exemple.ts`
  et la mienne) : `appli/scripts/_copie-du-pdf.ts` ;
- la figure d'un morceau de papier, trois fois (les trois `composer.mjs`) :
  `appli/scripts/_figure-du-papier.mjs` ;
- la découpe d'une page, quatre fois (les quatre `decouper.py`) :
  `appli/scripts/_coupe_du_papier.py`.

Les deux planches publiées qui les employaient ressortent identiques, octet
pour octet (la mesure plus bas). Sur les sept fichiers anciens : 71 lignes
retirées.

## Ce qui a été fait autrement, et pourquoi

| Ce qui était attendu | Ce qui a été fait | Pourquoi |
|---|---|---|
| la planche sur le vrai écran figé (`CLAUDE.md` § 3 bis) | le vrai PDF du dossier, mis en image | aucun écran ne change : c'est un papier ; modèle `appli/scripts/factures-d-acompte-au-dossier/` |
| lire la phrase sur l'image | la phrase écrite aussi au-dessus de l'image | à 390 px, le registre se fait glisser et sa ligne est coupée |
| « Aujourd'hui » comme premier bouton | « Sans », et « Avec la D » dans sa phrase | la méthode n'est pas sur `main` : aujourd'hui, l'acompte de Mme Garnier se partage à proportion (216 € à 20 %, 297 € à 10 %, la planche `appli/soignee/tva-acomptes-a-part.html`) ; « Aujourd'hui » l'aurait contredite |
| mettre en commun aussi la figure de `appli/scripts/sans-banque-suite/composer.mjs` | laissée | sa légende est centrée et ne dit pas « à faire glisser » ; sa planche se compose sur des écrans figés par `figer.mts`, qui vivent sur la branche du lot sans banque : impossible ici de prouver qu'elle ressortirait identique |

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only --cached origin/main \| wc -l` | 20 |
| copies du code du PDF qui restent | `git grep -n -F 'replace(/from "@\//g' -- appli scripts` | 1, l'outil commun |
| planches qui composent par cette copie | `grep -l '_copie-du-pdf' appli/scripts/*/exemple.ts \| wc -l` | 3 |
| figures en copie qui restent | `grep -l 'const figure' appli/scripts/*/composer.mjs \| wc -l` | 0 |
| planches qui emploient la figure commune | `grep -l '_figure-du-papier' appli/scripts/*/composer.mjs \| wc -l` | 3 |
| découpes en copie qui restent | `grep -l 'def coupe' appli/scripts/*/decouper.py \| wc -l` | 0 |
| planches qui emploient la découpe commune | `grep -l '_coupe_du_papier' appli/scripts/*/decouper.py \| wc -l` | 4 |
| le même calcul ailleurs (largeur lue dans le PNG) | `git grep -n "readUInt32BE(16)" -- appli scripts` | 3 : l'outil commun, `sans-banque-suite/composer.mjs` (laissé, plus haut), `tournage/mesurer-devis.cjs` (autre calcul : il lit les pixels) |
| repères des retouches dans le code du PDF, chacun une fois | `grep -c 'quand le client paie.\`' src/server/pdf/dossier-comptable-pdf.ts`, `grep -c 'SIRET \${d.entreprise.siret}' src/server/pdf/dossier-comptable-pdf.ts` | 1 et 1 |
| gestes de la planche | `grep -o 'data-va="[^"]*"' appli/soignee/dossier-dit-la-methode.html \| sort -u \| wc -l` | 3 |
| suites qui lisent `appli/essais.html` | `grep -l "essais.html" scripts/test-*.ts` | 4 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `appli/scripts/_copie-du-pdf.ts`, neuf, que `tsc` compile | `git grep -n -F 'replace(/from "@\//g' -- appli scripts` : plus aucune autre copie | `grep -l '_copie-du-pdf' appli/scripts/*/exemple.ts` : 3 | `npx tsc --noEmit` : 0 erreur ; les trois `exemple.ts` rejoués : leurs planches ressortent identiques (annulations, factures d'acompte au dossier) ou composées (la neuve) |
| `appli/scripts/_figure-du-papier.mjs`, neuf | `git grep -n "readUInt32BE(16)" -- appli scripts` : `sans-banque-suite` laissée, raison plus haut | `grep -l '_figure-du-papier' appli/scripts/*/composer.mjs` : 3 | `cmp` de la planche recomposée contre la publiée : `factures-d-acompte-au-dossier.html` identique ; `annulations-sur-le-pdf.html` identique à celle que son script rendait avant la mise en commun (la publiée diffère déjà, d'avant ce lot) |
| `appli/scripts/_coupe_du_papier.py`, neuf | `git grep -ln "\.crop(" -- appli scripts` : `barre-du-bas-les-mots/poser-barre.py` et `photo-reprend-le-logo/banc/` coupent des photos, pas des pages de PDF : autre calcul | `grep -l '_coupe_du_papier' appli/scripts/*/decouper.py` : 4 | `cmp` des morceaux : identiques pour les quatre planches ; pour `apport-sur-le-pdf`, sur « aujourd'hui » et A seulement : son `exemple.ts` lève sur B (« Le bandeau « Chaque ligne de la banque » est introuvable »), déjà sur `origin/main`, le code ayant changé depuis, ce qu'il doit dire en levant |
| `appli/scripts/dossier-dit-la-methode/`, neuf | le modèle `appli/scripts/factures-d-acompte-au-dossier/` | `grep -rn "dossier-dit-la-methode/" --include=*.ts --include=*.mjs --include=*.mts . \| grep -v node_modules` hors de son dossier : 0 appelant | `node scripts/planche-figee/parcourir.mjs` : départ et 3 gestes, 0 sans réponse, 0 erreur ; les trois états regardés |
| `appli/essais.html`, un lien de plus | `grep -c "dossier-dit-la-methode.html" appli/essais.html` : 1 | `grep -l "essais.html" scripts/test-*.ts` : 4 suites | `test-assembler-site.ts`, `test-garde-fusion-main.ts`, `test-garde-tirets.ts`, `test-pages-servies-reprise.ts` : verts |
| `CHANGELOG.md`, `TODO.md` | `grep -n "dossier-dit-la-methode" TODO.md` : 1 renvoi | `grep -rln "TODO.md" scripts/test-*.ts \| wc -l` : 33 suites le lisent | `npx tsx scripts/test-todo-sans-titre-menteur.ts`, `node scripts/verifier-memoire.mjs` : verts |

## La revue indépendante

Le skill `revue-des-oublis`, sur le dossier du lot (`/home/user/atlas-planche`,
rien de commité), une fois la demande, les inventaires et « ce que chaque
modification peut casser ailleurs » écrits. Six trouvailles, chacune relue :
cinq corrigées, une écartée avec sa raison. La commande est celle de son
rapport.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les écrans, et ce que montre déjà une autre planche (`git grep -c 'taux_haut\|partsDAbordLePlusHaut' origin/main -- src`, `appli/soignee/tva-acomptes-a-part.html`) | 1. « Aujourd'hui » montrait l'acompte tout à 20 %, ce que `main` ne fait pas ; la planche des acomptes le montre partagé, 216 € à 20 % et 297 € à 10 % | vrai, la commande ne rend rien sur `main` ; corrigé : le bouton devient « Sans » et sa phrase dit « Avec la D » (`appli/scripts/dossier-dit-la-methode/composer.mjs`, `ETATS`) ; l'en-tête de `exemple.ts` dit que les chiffres de l'acompte sont ceux de la méthode |
| la mémoire et les pages des documents (`git log --since=2026-12-26 --name-only --format= origin/main -- 'docs/lot-planche-*.md'`) | 2. la page du document de retour manquait ; les 13 documents de planche du 26 décembre ont la leur | vrai, `ls docs/lot-planche-dossier-dit-la-methode.*` ne rendait que le `.md` ; corrigé par `node scripts/md-en-page.mjs docs/lot-planche-dossier-dit-la-methode.md` |
| les écrans, morceau par morceau (`grep -n 'morceaux:' appli/scripts/dossier-dit-la-methode/composer.mjs`) | 3. « Aujourd'hui » ne montrait pas la couverture que B change, B ne montrait pas le registre où est l'acompte ; la couverture de « Aujourd'hui » était coupée sans servir | vrai ; corrigé : chaque état montre les deux pages, celle qui change d'abord (`composer.mjs`, `ETATS`) ; regardé à 390 px |
| le même défaut ailleurs (`sed -n 1006,1010p src/server/pdf/dossier-comptable-pdf.ts`) | 4. le repère de A ne vise que la phrase des encaissements ; aux débits, où va la phrase ? | écarté : la planche dit « sous la phrase qui dit quand la TVA est due », et cette phrase existe dans les deux régimes, lue à `src/server/pdf/dossier-comptable-pdf.ts:1009` (« quand le client paie ») et `:1010` (« dès la facture ») ; le code la posera sous l'une ou l'autre. Le compte fictif est aux encaissements, d'où le seul repère |
| les règles, les doublons par leur calcul (`git grep -n -F 'replace(/from "@\//g' -- appli scripts`, `grep -n 'const figure' appli/scripts/*/composer.mjs`, `grep -n 'def coupe' appli/scripts/*/decouper.py`) | 5. trois copies : le code du PDF retouché (3 fois), la figure (3 fois), la découpe (4 fois) | vrai, les trois commandes rendaient 3, 3 et 4 ; corrigé : `appli/scripts/_copie-du-pdf.ts`, `appli/scripts/_figure-du-papier.mjs`, `appli/scripts/_coupe_du_papier.py`, employés par les quatre planches ; elles rendent maintenant 1 (l'outil), 0 et 0 ; sorties comparées par `cmp`, identiques |
| sa demande, et ses mots sur « la 1 » (`git show origin/claude/eager-thompson-3pcx0j:docs/lot-tva-methode-d.md \| sed -n 20p`) | 6. le document lui prêtait une raison (« le taux est sur la facture d'acompte ») qui est celle de la session, pas la sienne | vrai, sa phrase parle de ce que voient les impôts ; corrigé : « La demande » cite ses mots à la lettre (`docs/lot-planche-dossier-dit-la-methode.md`) |
| ce qu'elle n'a pas pu vérifier | `npm run verifier:avant-fusion` ; `tsc` et le parcours ; la publication ; si « 2 pareille rien compris » visait la même « 2 » | joué : `tsc`, le parcours et `verifier:avant-fusion` (« Les contrôles ») ; la publication se vérifie à la réponse 200 de l'adresse ; « 2 pareille rien compris » visait bien le dossier qui ne dit pas la méthode, ce que « La demande » dit maintenant |

## Les contrôles, avec leurs chiffres

- `npx tsc --noEmit` : 0 erreur.
- `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts`,
  `garde-doublons.mjs` : verts.
- Les suites de `appli/essais.html` et des mots (`test-aucun-tiret.ts`,
  `test-nom-cause.ts`, `test-aucune-fleche.ts`) : 7 sur 7.
- Mise en commun, comparée octet pour octet (`cmp`) : 2 planches HTML et 4
  morceaux d'`apport-sur-le-pdf` identiques ; les PDF eux-mêmes diffèrent par
  leur date de création, même ceux que compose le vrai code sans copie.
- Parcours à 390 px : départ et 3 gestes, chacun répond ; les trois états
  regardés.
- `npm run niveau` : niveau 2 (un fichier que `tsc` compile). `npm run verifier:avant-fusion` : vert, code 0 ; types, lint, mémoire, base montée, suites du dépôt (786 sur 786) ; aucun écran atteint, donc aucune suite navigateur exigée. Un premier passage était tombé sur la base d'essai éteinte (« La base d'essai est INJOIGNABLE ») : base montée (`source scripts/monter-base-locale.sh`), rejoué.

## La mesure

- trouvé par la revue : 6
- trouvé par le patron après livraison : 0

## Après la livraison

Vu par la session en fusionnant `main` dans la branche de la méthode : le lot
avait commité `appli/scripts/__pycache__/_coupe_du_papier.cpython-313.pyc`,
le cache que Python dépose en important la découpe commune (`git add -A appli`
l'a pris), publié avec `appli/`. Retiré ; `.gitignore` écarte désormais tout
`__pycache__/` (`git check-ignore -v appli/scripts/__pycache__/x.pyc` répond
par sa ligne). Une découpe rejouée ensuite ne laisse rien à commiter
(`git status --porcelain`). Les « 20 fichiers du lot » comptaient ce cache :
19 en vérité.

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| ~~A ou B~~ | tranché : sa réponse « À », le 27 décembre 2026, codée sur la branche de la méthode (`docs/lot-dossier-dit-la-methode.md`) |
| le code, une fois choisi, sur la branche de la méthode des taux, puis sa batterie | lui : son « go » |
