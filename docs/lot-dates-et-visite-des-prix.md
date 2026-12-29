# Les anciennes dates retirées, et la visite guidée sur la fiche d'aujourd'hui

28 décembre 2026. Ta demande, après le lot des gestes des prix : retirer la date redite des prix déjà écrits, et refaire la visite guidée.

> **Le même jour, plus tard** : sur ton « 1 Oui », toute la visite a été refaite par un seul script, `histoire.mjs`, la facture comprise. `figer-neufs.mjs`, `composer-neufs.mjs` et `fournisseurs.mjs`, que ce document nomme, sont retirés. La suite : `docs/lot-visite-sur-main.md`.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Les prix déjà lus disent leur date deux fois | **Corrigé dans ta base au prochain démarrage** (une migration) : « Lu sur le devis « Devis du 26/12/2026 » du 26/12/2026 » devient « Lu sur le devis « Devis du 26/12/2026 » ». La règle est celle du code depuis le 27 : la date part quand le nom la porte déjà | le « du 26/12/2026 » redit, dans chaque prix concerné, retirés compris (« Annuler » et le retrait d'un devis peuvent les rendre) | `drizzle/0275_une_date_dite_une_fois.sql` |
| La visite guidée montrait la fiche du 21 novembre | **Refaite** sur l'écran de `main` : la liste, la fiche de la Pépinière des Saules (toucher un prix, « Augmenter les prix », « Choisir »), la hausse à 10 %, puis le bas de la fiche (« Scanner une étiquette », « Importer un fichier ») | l'ancienne fiche figée (« Retirer » sur chaque prix, rien d'autre) et sa phrase « Ajoutez-en, ou prenez son devis en photo » | `appli/visite-guidee.html`, `appli/scripts/visite-guidee/fournisseurs.mjs` |
| Ses écrans sont-ils fidèles ? | **Oui, au pixel** : la liste et la fiche de la visite, guide masqué, comparées à l'appli : 0 pixel différent sur 258 960 | | `/tmp` (comparaison faite ici, voir « Les écrans regardés ») |
| Les styles recopiés dans la visite | **Corrigé à la racine** (trouvé en la faisant) : la comparaison ne rendait plus aucune règle sous le Chromium d'aujourd'hui, et sinon elle recopiait toute la feuille de l'appli, dont `body`, `.atlas-ligne`, `.atlas-ecran`, qu'aucun écran posé n'emploie et qui touchaient les écrans figés en novembre. Elle garde désormais les seules règles employées, dans les seuls écrans de son passage | la copie du code de pose dans `composer-neufs.mjs` et `figer-neufs.mjs`, et la seconde copie de la connexion dans `figer-neufs.mjs` | `appli/scripts/visite-guidee/_poser.mjs`, `scripts/planche-figee/figer.mjs` |
| Un guillemet seul en bout de ligne dans le guide | **Corrigé dans le guide** (vu à l'écran) : « Choisir » se coupait de son « | les espaces simples autour des guillemets, du « ? », du « : » et du « % » à l'affichage | `appli/visite-guidee.html` (`lie`) |

## Ce que la correction a supprimé

- Dans ta base, au démarrage : la date redite à la fin de chaque source « Lu sur le devis « … » du … » ou « Lu sur la facture « … » du … » dont le nom porte déjà cette date. Rien d'autre ne bouge : ni le montant, ni le jour, ni le devis, ni le prix barré, ni le retrait (`scripts/test-migration-0275-base-habitee.ts`, cas « rien d'autre ne bouge »).
- Dans la visite : l'ancienne fiche du fournisseur et sa phrase. L'écran « bas de la fiche » que le premier passage avait figé était la copie exacte de la fiche, car elle défile dans sa feuille et non dans la fenêtre : il est retiré avant d'arriver sur `main`, et les deux étapes montrent la même fiche.
- Dans les scripts de la visite : le code qui fige une page et pose ses écrans, écrit dans `composer-neufs.mjs` et `figer-neufs.mjs`, vit une fois dans `_poser.mjs`. La connexion du compte de démonstration, recopiée dans `figer-neufs.mjs`, passe par `ouvrir()`, qui prend la densité de l'écran.
- Dans la mémoire du dépôt : la tâche « La visite guidée fige encore l'ancienne partie Prix » (`TODO.md`), la phrase « Les prix déjà écrits gardent leur phrase » (`ARCHITECTURE.md`), « 89 étapes » et « 95 écrans » sans script, et deux lignes « ce qui reste ouvert » du lot précédent, barrées avec leur réponse.

## Ce qui a été fait autrement, ou refusé, et pourquoi

- **La facture de la visite n'est pas refaite.** La visite fige encore la facture d'avant (« Travaux en plus », `TODO.md`, tâche « à refaire »). Ta demande répondait à la ligne du lot précédent « La visite guidée montre encore l'ancienne partie Prix » : ce lot refait les fournisseurs. Refaire la facture demande de rejouer toute la procédure de `figer-neufs.mjs` (une trentaine d'écrans) : à toi de dire si tu la veux.
- **« Changer » et « Choisir » sont dits, pas joués.** La fiche nomme les deux gestes. Les montrer feuille ouverte ajouterait deux étapes à une visite qui en compte déjà 91 (ta question ouverte sur sa longueur, `docs/visite-guidee.md`).
- **La maquette du 19 novembre garde sa date redite** (`appli/fournisseur-depuis-son-devis.html`, trois fois « « Devis du 19/11/2026 » du 19/11/2026 »). Une maquette raconte le chemin et ne se réécrit pas (`CLAUDE.md` §3 bis). Ce ne sont pas tes données.
- **La feuille de styles `neufs` de la visite (471 Ko) reste celle d'avant.** Elle a été posée sous un Chromium plus ancien, sans le filtre. La refaire demande de rejouer `figer-neufs.mjs` et `composer-neufs.mjs`, sur une base neuve. La visite entière est verte avec elle (`parcourir.mjs`).

## La demande

> Retire moi les ancien date et corrige la visite guidée

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot, hors ce document et sa page | `git diff --cached --name-only \| grep -vc lot-dates-et-visite-des-prix` | 18 |
| phrases de source qui portent la date du document | `git grep -n 'Lu sur le devis «\|Lu sur la facture «' -- src/lib \| grep -c 'return'` | 2 (`sourceDuDevisLu`, `sourceDeLaFactureLue`) |
| colonnes où cette phrase est rangée | `git grep -n 'source: text("source")' -- src/server/db/schema.ts \| wc -l` | 1 (`prix_achat.source`, `schema.ts:5111`) |
| lecteurs de cette colonne à l'écran | `git grep -n '{p.source}' -- src` | 2 ; `FournisseursPartenaires.tsx:1259` la lit, `prix-achat.ts:506` lit le texte que `prixDepuisAchat` compose, pas la colonne |
| verrous FORCE RLS de `prix_achat` | `grep -rn 'FORCE ROW LEVEL SECURITY' drizzle/ \| grep -c prix_achat` | 3 ; la migration passe par NO FORCE, puis FORCE rendu, et compte (`GET DIAGNOSTICS`) |
| plus haut numéro de migration, `main` et les 25 branches récentes | `for b in origin/main $(git branch -r --sort=-committerdate \| head -25); do git ls-tree --name-only $b drizzle/; done \| grep -o '^drizzle/[0-9]*' \| sort -u \| tail -1` | 0274 ; ce lot prend 0275 |
| la phrase redite ailleurs dans le dépôt | `git grep -n -o -P '« [^»]{0,60}(\d{2}/\d{2}/\d{4})[^»]{0,20} » du \1' -- appli src scripts ':!appli/visite-guidee.html'` | 7 lignes : 3 dans la maquette du 19 novembre (gardée), 4 dans des suites qui posent l'ancienne phrase ou vérifient qu'elle n'est plus dite |
| écrans des fournisseurs dans la visite | `grep -o 'data-ecran="r-fournisseurs[^"]*"' appli/visite-guidee.html \| wc -l` | 3 (`r-fournisseurs`, `r-fournisseurs-fiche`, `r-fournisseurs-hausse`) |
| étapes de la visite | `node -e 'const s=require("fs").readFileSync("appli/visite-guidee.html","utf8");const i=s.indexOf("  const C = ");console.log(JSON.parse(s.slice(i+12,s.indexOf("\n",i)).replace(/;$/,"")).etapes.length)'` | 91 (89 sur `main`) |
| règles de style ajoutées pour ces écrans | `grep -o '<style data-visite="fournisseurs">[^<]*' appli/visite-guidee.html \| tr '\n' '\a' \| tr -cd '\a' \| wc -c` (une règle par ligne) | 3 (`after:inset-0`, `.atlas-nav-onglet` au-delà de 1024 points, le texte d'exemple de la recherche) |
| scripts qui prennent `_poser.mjs` | `git grep -n 'from "./_poser.mjs"' -- appli \| wc -l` | 3 (`composer-neufs.mjs`, `figer-neufs.mjs`, `fournisseurs.mjs`) |
| scripts qui appellent `ouvrir()` | `git grep -nE 'import \{[^}]*\bouvrir\b' -- scripts appli \| grep -c figer` | 53 ; deux passent `densite` (`git grep -n densite -- appli/scripts`), les 51 autres gardent 1 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `drizzle/0275_une_date_dite_une_fois.sql` | `git grep -n 'source: text("source")' -- src/server/db/schema.ts` : `prix_achat` seule range cette phrase ; les lignes de devis composent la leur (`prixDepuisAchat`, `src/lib/prix-achat.ts:362`) | `git grep -n '{p.source}' -- src` : la fiche du fournisseur (`FournisseursPartenaires.tsx:1259`) | `npx tsx scripts/test-migration-0275-base-habitee.ts` (6 cas, 0 échec ; rouge sur deux mutations : sans la condition du nom, sans FORCE rendu) ; à l'écran, avant et après la migration jouée sur la base de démonstration (« Les écrans regardés ») ; `npx tsx scripts/test-gestes-des-prix-db.ts` (26), `test-devis-retire-emporte-ses-prix-db` (12), `test-fournisseurs-partenaires-rls` (19), `test-devis-prix-achat-db` (8), `test-devis-fournisseur-lu` (23), `test-prix-achat` (26), `test-migration-0273-base-habitee` (6) : 0 échec |
| `_poser.mjs` : la comparaison des styles | `git grep -n 'cssRules' -- '*.mjs' '*.js' '*.ts'` : aucune autre descente de feuille | `git grep -n 'from "./_poser.mjs"' -- appli` : les trois scripts de la visite | `node appli/scripts/visite-guidee/fournisseurs.mjs` (3 règles, toutes employées) ; `composer-neufs.mjs` joué sur une copie, avec un écran figé synthétique : il n'ajoute que la règle employée, ni la classe absente ni `body`, puis la visite rendue (`cmp` identique). **Pas vérifié** : un passage complet de `figer-neufs.mjs` et `composer-neufs.mjs`, qui demande toute la procédure du `LISEZ-MOI.md` |
| `ouvrir({ densite })` dans `scripts/planche-figee/figer.mjs` | `git grep -n 'demo1234' -- appli/scripts/visite-guidee scripts/planche-figee` : la connexion n'est plus écrite qu'une fois | `git grep -nE 'import \{[^}]*\bouvrir\b' -- scripts appli \| grep figer` : 53 scripts, dont 51 sans `densite` (défaut 1, inchangé) | `node appli/scripts/visite-guidee/fournisseurs.mjs` (connexion et figeage à la densité 3) ; **pas vérifié** : `figer-neufs.mjs` (même appel, pas rejoué) |
| `appli/visite-guidee.html` : écrans, étapes, `lie` | `grep -c '« ' ` sur les étapes : 8 guillemets à espace simple, tous liés par `lie` à l'affichage | `src/app/visite-guidee/route.ts` (la sert), `scripts/assembler-site.mjs` (la publie), `appli/scripts/visite-guidee/parcourir.mjs` | `node appli/scripts/visite-guidee/parcourir.mjs` : 4 largeurs, 38 portes, 304 boutons, aucun défaut ; son contrôle « quitter » rougit sans la lecture de l'espace liée (3 défauts) ; `npm run test:e2e -- --seulement "carte-visite,gestes-des-prix"` (voir « Les tests ») ; `/visite-guidee` servie par l'appli : 200, la hausse à l'écran |
| `donnees.ts fournisseurs` | `git grep -n 'Pépinière des Saules' -- src` : 0, les données n'existent que dans ce script | `fournisseurs.mjs` | joué deux fois sur la base de démonstration locale ; `npx tsc --noEmit` : 0 erreur |
| `TODO.md`, `ARCHITECTURE.md`, `docs/visite-guidee.md`, `docs/lot-gestes-des-prix-du-fournisseur.md`, `LISEZ-MOI.md` | `git grep -n 'gardent leur phrase\|ancienne partie « Prix »\|89 étapes'` : 0 hors des lignes barrées | `node scripts/verifier-memoire.mjs` : la mémoire que lit la session suivante, 8 fichiers | `npx tsx scripts/test-todo-sans-titre-menteur.ts` (vert) ; `node scripts/verifier-memoire.mjs` : « Mémoire du dépôt cohérente » |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le diff indexé au-dessus de `5337e5062`, avant ce document. Treize trouvailles, chacune relue dans le code :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le document de retour (`git diff --cached --name-only`) | absent, et `TODO.md:61` y renvoie | écrit : ce document, contrôlé par `manquesDuDocument` (`scripts/_document-de-retour.mjs:156`) : 0 manque |
| sa demande phrase par phrase (`git show :appli/visite-guidee.html \| grep -o 'Travaux en plus' \| wc -l`) | la facture de la visite est encore celle d'avant (11 « Travaux en plus ») | écarté, et dit : sa demande répondait à la ligne « La visite guidée montre encore l'ancienne partie « Prix » » (`docs/lot-gestes-des-prix-du-fournisseur.md`, « Ce qui reste ouvert ») ; la facture lui est posée |
| les gestes du 27 décembre dans les étapes (`C.etapes` 82 à 85) | « Choisir » nommé nulle part | corrigé : la fiche dit « Touchez-en un pour le changer, « Choisir » en retire plusieurs » (`fournisseurs.mjs`) |
| le défilement figé (`_poser.mjs:23`, `BottomSheet.tsx:28`) | `r-fournisseurs-fiche-bas` copie exacte de la fiche : elle défile dans sa feuille | corrigé : un seul écran, deux étapes, le guide descend par `regard` ; refigé depuis la visite de `main` (`grep -o 'data-ecran="r-fournisseurs[^"]*"'` : 3) |
| la mémoire (`git grep -n 'gardent leur phrase' ARCHITECTURE.md`) | la phrase dit l'inverse de 0275 | corrigé (`ARCHITECTURE.md`, paragraphe « Une date se dit une fois ») |
| le journal (`git diff --cached --stat`) | pas d'entrée dans `CHANGELOG.md` | ajoutée sous `## 2026-12-28` |
| les nombres de la mémoire (`git grep -n '89 étapes\|95 écrans'`) | 89 étapes, 95 écrans, deux lignes ouvertes du lot précédent | corrigés (`docs/visite-guidee.md`, `TODO.md`, `LISEZ-MOI.md`, `docs/lot-gestes-des-prix-du-fournisseur.md`) |
| les doublons (`git grep -n 'demo1234' -- appli/scripts/visite-guidee scripts/planche-figee`) | une troisième copie de la connexion | corrigé : `ouvrir({ densite })`, une seule copie (`figer.mjs:28`) |
| les rustines (`sed -n 50,69p appli/scripts/visite-guidee/_poser.mjs`) | un `catch` qui avale : un sélecteur rendu illisible faisait tomber sa règle sans un mot | corrigé : une négation vidée (`:not()`) part, tout autre sélecteur illisible arrête le passage et se nomme |
| les appelants rejoués (`grep -c 'data-visite-feuille="neufs"'`) | `composer-neufs.mjs` et `figer-neufs.mjs` changés sans être rejoués | `composer-neufs.mjs` joué sur une copie avec un écran synthétique ; le passage complet est écrit « pas vérifié » (tableau du dessus) |
| les écrans regardés (`npm run voir`, `route.ts`) | aucun regard écrit sur `/visite-guidee` ni sur la fiche après la migration | regardés (« Les écrans regardés ») : `/visite-guidee` répond 200 par `src/app/visite-guidee/route.ts`, et `npm run test:e2e -- --seulement "carte-visite,gestes-des-prix"` : 2 sur 2 |
| le même défaut ailleurs (`git grep -n -o -P '« [^»]{0,60}(\d{2}/\d{2}/\d{4})[^»]{0,20} » du \1'`) | la maquette du 19 novembre | écarté : une maquette raconte le chemin (`CLAUDE.md` §3 bis), ce ne sont pas ses données |
| les restes (`git grep -n reglesQuiManquent -- appli scripts`) | un export sans appelant, `donnees.ts` sans la phase `fournisseurs` en tête, une ligne du tableau du `LISEZ-MOI.md` détachée | corrigés tous les trois : `git grep -n 'export async function reglesQuiManquent'` rend 0, `sed -n 13,14p appli/scripts/visite-guidee/donnees.ts` dit la phase, la ligne `_poser.mjs` suit celle de `composer-neufs.mjs` |
| ce qu'elle n'a pas pu vérifier | le rendu des écrans (une variable de thème neuve aurait pu manquer), les suites, les formes de source d'avant le 16 décembre (dépôt superficiel) | le rendu : comparé au pixel, 0 différence ; les suites : jouées (« Les tests ») ; les formes anciennes : une phrase qui ne suit pas exactement la forme n'est pas touchée, le motif étant ancré au début et à la fin (`drizzle/0275_une_date_dite_une_fois.sql`, `regexp_match` en `^…$`), et `scripts/test-migration-0275-base-habitee.ts` le prouve avec « Tapé le … », « Augmenté de … » et une source suffixée « , corrigé » |

## Les tests

| Ce qui a été joué | Résultat |
|---|---|
| `npx tsx scripts/test-migration-0275-base-habitee.ts` | 6 cas, 0 échec : sans NO FORCE la réécriture ne voit aucune ligne ; appliquée, 8 sources (4 par entreprise) ; chaque phrase égale celle du code d'aujourd'hui ; rien d'autre ne bouge ; rejouée, 0 ; RLS et FORCE rendues |
| la même, mutée | sans `position(...) > 0` : 2 échecs ; sans le FORCE final : 3 échecs |
| suites base des prix et de la visite (9) | 0 échec : 0273 (6), gestes des prix (26), retrait d'un devis (12), RLS des fournisseurs (19), prix d'achat des devis (8), lecture d'un devis (23), prix d'achat (26), carte de la visite (4) |
| `node appli/scripts/visite-guidee/parcourir.mjs` | 320, 390, 1024, 1280 points : aucun défaut ; 38 portes, 304 boutons, guide en 257 ms au plus (processeur ralenti quatre fois) |
| `npm run test:e2e -- --seulement "carte-visite,gestes-des-prix"` | 2 suites sur 2 : la carte de la visite (2 cas : « Faire la visite » ouvre la visite servie, « Quitter » ramène) et les gestes des prix (7 cas : importer, changer, Choisir, Augmenter, la hausse sous une recherche, l'étiquette sans lecteur ici, le partenaire) |
| gardes | `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour`, `test-garde-fusion-main`, `test-todo-sans-titre-menteur`, `test-aucun-tiret` : verts ; `npx tsc --noEmit` : 0 erreur ; `eslint` sur les fichiers du lot : 0 erreur |

## Les écrans regardés

- Les six étapes des fournisseurs dans la visite, à 390 points, puis à 1280 : la liste, la fiche (« Augmenter les prix » cerné), la hausse à 10 % (guide en haut, la feuille entière visible), le bas de la fiche (« Scanner une étiquette » cerné).
- La même hausse dans l'appli : identique, police du bouton comprise (celle de l'appli).
- La liste et la fiche de la visite, guide masqué, contre l'appli à 390 × 664 : 0 pixel différent sur 258 960, pour chacune.
- `/visite-guidee` servie par l'appli (`route.ts`) : 200, la hausse à l'étape 85.
- La fiche de la Quincaillerie du Port, avec un prix posé à l'ancienne phrase : « Lu sur le devis « Devis du 26/12/2026 » du 26/12/2026 » avant ; la migration jouée (« Sources dont la date redite part : 1 ») ; « Lu sur le devis « Devis du 26/12/2026 » » après, FORCE rendu.

## La batterie

Pas jouée. `npm run niveau` : niveau 3 (« une migration : son impact vit dans les données »), donc `npm run verifier:avant-livraison`, sur ton « oui ».

## La mesure

- trouvé par la revue : 13
- trouvé par la session en l'éprouvant : 4 (la comparaison des styles qui ne rendait rien ; les règles d'aujourd'hui qui touchaient les écrans de novembre ; la feuille de la hausse cachée par le guide ; le guillemet seul en bout de ligne)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui le tranche |
|---|---|
| La batterie (niveau 3), puis `main` | ton « oui », puis ton go |
| ~~La facture de la visite guidée, encore celle d'avant (« Travaux en plus »)~~ | tranché le 28 décembre 2026 (« 1 Oui ») : refaite (`docs/lot-visite-sur-main.md`) |
| ~~Un prix changé ou augmenté reste quand son devis part (ta question 1)~~ | tranché le 28 décembre 2026 (« ok ») : il reste |
| L'adresse de la visite publiée, une fois sur `main` | la session, quand elle répondra 200 |
