# Chantier fini : la planche du bouton (30 décembre 2026)

## La demande

Ma dernière ligne, à la fin du lot de la facture d'acompte pour tous (son
document de retour est sur la branche `claude/festive-fermi-ihaz9x`), mot pour
mot :

> **Ce que tu peux décider :** un bouton « chantier fini » quand la facture a
> été ouverte avant le dernier jour. Aujourd'hui, c'est l'envoi de la facture
> qui termine le chantier.

Ta réponse :

> Fait moi une planche avec le bouton chantier fini

## Ce qui est livré

Rien dans `src/`.

**La planche** `appli/soignee/chantier-fini.html`, en tête de « L'appli
soignée » dans `appli/essais.html`. Tous ses écrans sont les vrais, figés sur
un compte d'essai, servis par ta branche (ta A et ta 2 codées) : Mme Sophie
Garnier, particulière, son devis parti (3 000 € TTC), « Terrasse Garnier » posée
huit demi-journées du lundi 28 au jeudi 31 décembre. Aujourd'hui est mercredi
30, son troisième jour : le chantier est fini, un jour plus tôt. Sa facture a
été ouverte à l'écran comme tu le ferais (« Créer une facture », son nom,
« Facture d'acompte », 700, Virement).

| Étape | Variante | Ce qu'elle montre | Ce qui la fonde |
|---|---|---|---|
| Mercredi | Aujourd'hui | le planning, le chantier sur ses quatre jours ; sa feuille (« Le devis », « La fiche client ») ; Terminés vide ; sa facture : « Travaux réalisés le jeudi 31 décembre », l'acompte de 700 € déduit | les écrans figés, avant tout geste : la facture ouverte avant le dernier jour ne termine plus le chantier (ta 2, `laFactureOuverteLeTermine`, `factures.ts:866` sur la branche) ; sa feuille n'offre pas de facture tant que le chantier n'a pas eu lieu (`src/lib/portes-du-planning.ts:62` et `:83`) |
| Le bouton | Sur sa facture (A) | « Chantier fini », un interrupteur sous la date des travaux, et dessous « Jeudi 31 se libère au planning ». Touché : sa facture dit « mercredi 30 décembre » ; le planning, jeudi libre et le chantier sur trois jours ; Terminés, « Terrasse Garnier, à facturer ». Touché encore, l'état d'avant | l'interrupteur est celui de « Facture acquittée », le même dessin (`ReglementsRecus.tsx:606` sur la branche), posé à la main ; les écrans d'après sont les vrais, figés après ce que le bouton écrirait (`commeLeBouton`, `figer.mts`) |
| | Au planning (B) | la même ligne sur sa feuille, sous « La fiche client » : elle sert aussi un chantier dont la facture n'est pas ouverte. Touché : la feuille se ferme, jeudi se libère ; rouverte, la feuille porte « Créer la facture » et l'interrupteur allumé, qui défait le geste | les mêmes écrans d'après ; la ligne posée à la main au pas des portes |

Les scripts qui la refont : `appli/scripts/chantier-fini/figer.mts` (contre une
base locale montée et `next dev` sur la branche du lot, un mercredi ou un
jeudi), puis `composer.mjs` ; ses gestes, un par ligne : `gestes.txt`.

## Ce que la planche a trouvé

- **Dire le chantier fini ne libère pas ses jours à venir.** Un chantier
  commencé se peint sur tous ses jours, fini ou non : le calendrier garde la
  mémoire de ce qui a commencé avant aujourd'hui (`estAuCalendrier`,
  `src/lib/onglet-chantier.ts:216-217`). Écrire la fin seule laisserait donc
  jeudi pris. La planche montre jeudi libre : le bouton doit rendre les
  demi-journées qui suivent aujourd'hui. Pour que « touché encore » les rende
  à leur tour (ta règle du 24 décembre : *« Il faut pouvoir faire marche
  arrière à chaque fois »*), le lot de code les garde posées et ne compte plus
  celles d'après la fin d'un chantier fini, plutôt que de les effacer. Ceux
  qui lisent les demi-journées posées : `git grep -n 'from(creneauxChantier)' -- src`
  (branche), 5 (la lecture d'un chantier, l'occupation du planning, les jours
  travaillés, les rappels, l'export) ; le lot les reprend un par un.
- **Sa durée.** La ligne du planning dit « 3 jours » après le geste : la
  planche a réduit la durée demandée à ce qui a été occupé
  (`dureeDemiJournees`, 6). Le lot de code la tire des jours jusqu'à la fin,
  sans changer ce que le chantier demandait.
- **Rouverte après le geste, sa feuille dit « Créer la facture » alors que la
  facture est ouverte.** La feuille ne connaît que la facture envoyée
  (`c.factureEnvoyeeAt`, `src/lib/portes-du-planning.ts:69`) ; une facture en
  brouillon y reçoit le libellé d'une facture à faire (`:83`). Toucher la porte
  ouvre bien sa facture. Le même mot attend déjà, sans le bouton, un chantier
  passé dont la facture a été ouverte plus tôt (ta 2) : le lot de code dira
  « La facture ».
- **« Retirer », au planning, ne convient pas** : il retire le chantier de
  tous ses jours (`deplanifierChantierAction`,
  `src/app/planning/PlanningClient.tsx:1459`), qui revient dans « Sans date ».
  Aucun geste d'aujourd'hui ne rend seulement jeudi.
- **Terminés vide, enfin regardé.** Le document du lot de la facture d'acompte
  le disait « pas regardé » : la planche le montre, « Vos chantiers
  apparaîtront ici une fois leur dernier jour passé. »
  (`src/app/termines/ListeTermines.tsx:335` sur la branche). Le document de la
  branche le dit désormais.

## Fait autrement, ou écarté

- **Deux places, pas une.** A ne sert que si sa facture est ouverte (le bouton
  vit sur sa page) ; B sert aussi un chantier sans facture. Les deux ensemble
  restent possibles : à toi.
- **Le cadre doré** de « Facture acquittée » n'est pas repris : il repère les
  interrupteurs du bas de la pièce (`ReglementsRecus.tsx`, sa demande du
  3 octobre 2026) ; celui-ci vit dans le cadre de la date qu'il change.
- **Une phrase sous l'interrupteur allumé** : aucune. La date juste au dessus
  dit déjà mercredi 30.
- **Le moteur commun des planches entre sur un compte neuf.** Vingt scripts de
  planche recopiaient cette entrée, ses conditions acceptées et ses attentes
  d'une durée fixe (`git grep -l "documents-legaux|bienvenue" -- appli/scripts`).
  Celui-ci appelle `entrer`, `aller` et `auRepos`
  (`scripts/planche-figee/figer.mjs`), qui attendent la réponse du serveur et
  la fin des animations au lieu d'une durée. Les vingt restent, relevés dans
  `docs/doublons-et-rustines.md` : chacun fige son écran un jour donné, sur un
  serveur donné, et sa conversion ne se rejouerait pas.
- **Les mentions obligatoires de l'entreprise d'essai** : `main` arrête
  désormais la facture d'acompte d'une entreprise sans SIRET ni adresse ; le
  script la met en règle par `mettreEnRegle` (`scripts/_entreprise-en-regle.ts`),
  la pièce commune des suites.

## Les inventaires

Chaque commande rejouée dans le dossier du lot (parti de `origin/main`), sauf
celles marquées « branche », jouées dans le dossier de la branche du lot de la
facture d'acompte.

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 11 : la planche, ses trois scripts, `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, ce document et sa page, le moteur commun (`scripts/planche-figee/figer.mjs`), l'inventaire des doublons |
| états de la planche | `grep -o 'data-planche="[^"]*"' appli/soignee/chantier-fini.html \| sort -u \| wc -l` | 15 |
| gestes joués | `xargs -d '\n' -a appli/scripts/chantier-fini/gestes.txt node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/chantier-fini.html" <dossier>` | 45 (`wc -l < appli/scripts/chantier-fini/gestes.txt`) : chacun sur l'état attendu, « gestes sans mot ni réponse : 0 », « erreurs : aucune » |
| boutons grisés dans la planche | `grep -oE '<button[^>]* disabled=""[^>]*>' appli/soignee/chantier-fini.html`, lignes comptées ; `grep -c 'aria-disabled="true"' appli/soignee/chantier-fini.html` : 0 | 2 : « Mois suivant » de Terminés, dans ses deux états d'après ; grisé dans l'appli aussi, décembre étant le mois en cours |
| modules de `main` que le script de figeage importe | `grep -c 'from "../../../src' appli/scripts/chantier-fini/figer.mts` | 10, tous sur `main` |
| scripts de planche qui recopient l'entrée sur un compte neuf | `git grep -l "documents-legaux\|bienvenue" -- appli/scripts \| wc -l` | 20 |
| scripts de planche qui importent le moteur touché | `git grep -ln "planche-figee/figer.mjs" -- appli/scripts \| wc -l` | 96 |
| ce que le lot de code touchera : qui écrit la fin du chantier (branche) | `git grep -n 'direLeChantierFini(' -- src \| grep -v 'async function'` | 3 : la question restée ouverte (`factures.ts:583`), la naissance (`:866`), l'envoi (`:3004`) |
| ce que le lot de code touchera : qui décide qu'un chantier est peint (branche) | `git grep -n "estAuCalendrier(" -- src \| grep -v "export function"` | 1 : `src/app/planning/PlanningClient.tsx:437` |
| ce que le lot de code touchera : qui lit les demi-journées posées (branche) | `git grep -n 'from(creneauxChantier)' -- src` | 5 : `creneaux-poses.ts:47`, `export-entreprise.ts:528`, `jours-travailles.ts:139`, `occupation-chantiers.ts:171`, `rappels.ts:407` |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la planche neuve et ses scripts | `ls appli/scripts/chantier-fini/` : ses trois fichiers seulement | `grep -c "soignee/chantier-fini.html" appli/essais.html` : 1 lien | `xargs -d '\n' -a appli/scripts/chantier-fini/gestes.txt node scripts/planche-figee/parcourir.mjs …` : 45 gestes sur l'état attendu, 0 muet, 0 erreur |
| `figer.mts`, compilé (`**/*.mts` de `tsconfig.json`) : il n'importe que ce que `main` porte ; les gestes de ta A passent par l'écran, et son usage dit que le serveur sert la branche | `grep -c 'from "../../../src' appli/scripts/chantier-fini/figer.mts` : 10 modules, tous sur `main` | `npx tsc --noEmit` | `npx tsc --noEmit` : 0 erreur |
| trois fonctions ajoutées au moteur commun (`entrer`, `aller`, `auRepos`), rien de changé dans ce qu'il portait | `git grep -l "documents-legaux\|bienvenue" -- appli/scripts \| wc -l` : 20 copies, relevées | `git grep -ln "planche-figee/figer.mjs" -- appli/scripts \| wc -l` : 96 scripts, aucun n'emploie les trois noms neufs (`git grep -ln "import.*\(entrer\|aller\|auRepos\).*planche-figee/figer.mjs" -- appli/scripts` : ce script seul) | le figeage de cette planche, de bout en bout (huit écrans) ; `npx tsx scripts/test-planche-figee-barre.ts` |
| la ligne de la planche de ta 2 dans `appli/essais.html` : « Votre 2 est codée, pas encore livrée » | `grep -c "Rien n’est codé" appli/essais.html` relu sur les deux planches du lot de la facture d'acompte | `grep -c 'soignee/facture-avant-le-dernier-jour.html' appli/essais.html` : 1, la page d'index | pas vérifié à l'écran ; texte seul |
| `TODO.md`, une ligne dans la section de la facture d'acompte ; `CHANGELOG.md`, l'en-tête du 30 décembre ; `docs/doublons-et-rustines.md`, une ligne | `grep -c "^## 2026-12-30" CHANGELOG.md` : 1 | `node scripts/verifier-memoire.mjs` ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` | `node scripts/verifier-memoire.mjs` ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` |

## La revue indépendante

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A, B, les deux, ou rien | toi |
| Son code, une fois choisi : dans le lot de la facture d'acompte (branche `claude/festive-fermi-ihaz9x`), avant sa batterie, pour n'en jouer qu'une ; la fin écrite par `direLeChantierFini`, les demi-journées d'après la fin ni peintes ni comptées, la durée lue jusqu'à la fin, « La facture » sur la feuille quand elle est ouverte | la session, sur ton choix |
| Ton go pour la batterie et `main`, ensuite | toi |

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0
