# Chantier fini : la planche du bouton (30 décembre 2026)

## La demande

Ma dernière ligne, à la fin du lot de la facture d'acompte pour tous (son
document de retour : `docs/lot-facture-d-acompte-pour-tous.md`), mot pour
mot :

> **Ce que tu peux décider :** un bouton « chantier fini » quand la facture a
> été ouverte avant le dernier jour. Aujourd'hui, c'est l'envoi de la facture
> qui termine le chantier.

Ta réponse :

> Fait moi une planche avec le bouton chantier fini

Ma ligne était incomplète : avec ta 2, un chantier fini plus tôt se termine
par l'envoi de sa facture, **ou** par son dernier jour passé
(`src/lib/onglet-chantier.ts:71-82`). Le bouton sert le
chantier fini avant son dernier jour, dont la facture ne part pas tout de
suite.

## Ce qui est livré

Rien dans `src/`.

**La planche** `appli/soignee/chantier-fini.html`, en tête de « L'appli
soignée » dans `appli/essais.html`. Tous ses écrans sont les vrais, figés sur
un compte d'essai, servis par la branche de ta A et de ta 2, les deux sur `main` depuis le
29 décembre (`docs/lot-batterie-commune-29-decembre.md`) : Mme Sophie
Garnier, particulière, son devis parti (3 000 € TTC), « Terrasse Garnier » posée
huit demi-journées du lundi 28 au jeudi 31 décembre. Aujourd'hui est mercredi
30, son troisième jour : le chantier est fini, un jour plus tôt. Sa facture a
été ouverte à l'écran comme tu le ferais (« Créer une facture », son nom,
« Facture d'acompte », 700, Virement).

| Étape | Variante | Ce qu'elle montre | Ce qui la fonde |
|---|---|---|---|
| Mercredi | Avec votre 2 | le planning, le chantier sur ses quatre jours ; sa feuille (« Le devis », « La fiche client ») ; Terminés vide ; sa facture : « Travaux réalisés le jeudi 31 décembre », l'acompte de 700 € déduit | les écrans figés, avant tout geste : la facture ouverte avant le dernier jour ne termine plus le chantier (ta 2, `laFactureOuverteLeTermine`, `factures.ts:871`) ; sa feuille n'offre pas de facture tant que le chantier n'a pas eu lieu (`src/lib/portes-du-planning.ts:62` et `:83`). La variante dit « codée le 28 décembre » : la 2, sur `main` depuis le 29 |
| Le bouton | Sur sa facture (A) | « Chantier fini », un interrupteur sous la date des travaux, et dessous « Jeudi 31 se libère au planning ». Touché : sa facture dit « mercredi 30 décembre » ; le planning, jeudi libre et le chantier sur trois jours ; Terminés, « Terrasse Garnier, à facturer ». Touché encore, l'état d'avant | l'interrupteur est celui de « Facture acquittée », le même dessin (`src/app/chantiers/[id]/facture/ReglementsRecus.tsx:603`), posé à la main ; les écrans d'après sont les vrais, figés dans l'état où le bouton les laisserait (`commeApresLeBouton`, `figer.mts`) |
| | Au planning (B) | la même ligne sur sa feuille, sous « La fiche client ». Touché : la feuille se ferme, jeudi se libère ; rouverte, la feuille porte « La facture » et l'interrupteur allumé, qui défait le geste | les mêmes écrans d'après ; la ligne posée à la main au pas des portes, et « La facture » à la place de « Créer la facture » (voir plus bas) |

Les scripts qui la refont : `appli/scripts/chantier-fini/figer.mts` (contre une
base locale montée et `next dev`, un mercredi ou un
jeudi), puis `composer.mjs` ; ses gestes, un par ligne : `gestes.txt`.

## Ce que la planche a trouvé

- **Le geste existe à moitié.** « Le chantier est réalisé ? », puis « Créer la
  facture », sur la page de sa facture, appelle
  `terminerChantier(…, { realise: true })` (`FactureClient.tsx:536`, puis
  `factures.ts:577-591`) : il termine le chantier et ramène la
  date des travaux à aujourd'hui, exactement ce que le bouton écrirait. Mais la
  page ne pose la question que tant qu'aucune facture n'existe
  (`FactureClient.tsx:703-732`, `if (!initialFacture)`) : une fois sa facture
  ouverte pour l'acompte, plus rien ne la pose. Le bouton reprendrait donc cette
  règle, sans en écrire une seconde.
- **Dire le chantier fini ne libère pas ses jours à venir.** Un chantier
  commencé se peint sur tous ses jours, fini ou non (`estAuCalendrier`,
  `src/lib/onglet-chantier.ts:216-217`). « Le chantier est réalisé ? » laisse
  donc lui aussi jeudi pris. La planche montre jeudi libre : le bouton doit
  cesser de peindre et de compter les demi-journées qui suivent la fin, sans
  les effacer, pour que « touché encore » les rende (ta règle du 24 décembre :
  *« Il faut pouvoir faire marche arrière à chaque fois »*). Ceux qui lisent
  les demi-journées posées, le rappel du retour d'intervention compris
  (`rappels.ts:407`) : 5, listés dans les inventaires.
- **Sa durée.** La ligne du planning dit « 3 jours » après le geste : pour
  figer cet écran avec le code d'aujourd'hui, le script retire les deux
  demi-journées de jeudi et ramène la durée à 6. Le lot de code ne les
  effacera pas : il lira la durée jusqu'à la fin.
- **Rouverte après le geste, sa feuille dirait « Créer la facture » alors que
  la facture est ouverte.** La feuille ne connaît que la facture envoyée
  (`c.factureEnvoyeeAt`, `src/lib/portes-du-planning.ts:69`) ; une facture en
  brouillon y reçoit le libellé d'une facture à faire (`:83`). La planche
  montre « La facture », posé à la main. Le même mot attend déjà, sans le
  bouton, un chantier passé dont la facture a été ouverte plus tôt (ta 2).
- **« Retirer », au planning, ne convient pas** : il retire le chantier de
  tous ses jours (`deplanifierChantierAction`,
  `src/app/planning/PlanningClient.tsx:1459`), qui revient dans « Sans date ».
  Aucun geste d'aujourd'hui ne rend seulement jeudi.
- **Le retour d'intervention du salarié ne termine pas un chantier** :
  `git grep -n "termineAt" -- src/server/repositories/retours-intervention.ts`
  ne rend rien ; seule la facture écrit la fin
  (`git grep -n "direLeChantierFini(" -- src`, 3 appels, tous dans
  `factures.ts`).
- **Terminés vide, enfin regardé, et faux sur `main`.** Le document du lot de
  la facture d'acompte le disait « pas regardé ». La planche, figée sur sa
  branche, montre « Vos chantiers apparaîtront ici une fois leur dernier jour
  passé. » ; `main` dit encore « une fois leur date d'intervention passée »
  (`src/app/termines/ListeTermines.tsx:335`). La fusion commune du 29 décembre
  a pris la branche avant sa dernière revue, et cette correction, avec
  d'autres, n'a pas suivi (`git merge-base --is-ancestor 7abdbb3f2 origin/main`
  : faux). La session 11, qui a fait la fusion, les reporte (`TODO.md`).

## Ce que la revue a fait corriger hors de la planche

- **L'index des planches disait faux sur 55 entrées.** « Rien n'est codé » ou
  « pas encore livré » d'un travail déjà sur `main`. Chacune a été relue :
  pour 46, un agent a lu le document du lot et je n'ai gardé de son rapport que
  ce que j'ai relu, le code cité présent sur `main` (35 repères et 9
  migrations) ; ses numéros de ligne tombaient souvent à côté, si bien que
  je n'ai repris ni ses dates ni ses lettres. Une phrase sans date en tient
  lieu : « Codé depuis », « En partie codé depuis », ou la lettre que j'ai lue
  moi même (la A de la méthode des taux, `docs/lot-dossier-dit-la-methode.md:1` ;
  la A de la TVA collectée, `docs/lot-tva-collectee-par-facture.md:3` ; la B
  du premier arrêt, `docs/lot-devis-le-premier-arret.md:95-97` ; la A des
  prix, `ARCHITECTURE.md:45294`). Les sept dernières, je les ai trouvées et
  relues seul : fournisseur (`TODO.md:2453`), mise en page
  (`src/lib/sauts-de-page.ts:3`), absence (`PasLaCeJour.tsx:129`), numéro RM
  (`schema.ts:145`), devis du chantier (`TODO.md:4985`). Les deux dernières
  sont celles de la facture d'acompte et de ta 2, livrées sur `main` pendant
  ce lot : « c'est codé », avec le jour de ta lettre. Restent 217 entrées
  « Rien n'est codé » dont le lot porte un autre nom que la planche : aucune
  commande ne les relie, `TODO.md` le porte.
- **Trois liens de l'index n'étaient pas fermés** (le métier, la TVA
  entreprise et mairie, l'acompte sur le devis) : le titre de la famille
  suivante ouvrait la planche d'au-dessus. Fermés.

## Ce que la correction a supprimé

- Dans le moteur des planches (`scripts/planche-figee/figer.mjs`), la
  connexion recopiée dans `ouvrir` : il appelle `entrer`.
- La boucle qui acceptait les conditions à l'écran, écrite d'abord dans
  `aller` : les conditions s'acceptent en base (`enregistrerAcceptations`),
  comme les suites (`scripts/_entreprise-d-essai.ts:51-52`), et `aller`
  refuse un compte que l'appli arrête encore à ses conditions.
- La pose du mot de passe recopiée dans `figer.mts` et dans `prouverIdentite` :
  une seule fonction, `poserLeMotDePasse` (`scripts/_test-db.ts`).
- Les copies locales `capitale`, `jourSeul`, `jourCourt` et `avant` du
  composeur : les mots des jours sont écrits par `src/lib` (`enCapitale`,
  `jourDeLaSemaine`, `numeroDuJour`, `ajouterJours`) dans `donnees.json`.
- Dans l'index, « sa facture ouverte ou non » (B) : aucun état ne le montrait.

## Fait autrement, ou écarté

- **Deux places, pas une.** A ne sert que si sa facture est ouverte (le bouton
  vit sur sa page) ; B servirait aussi un chantier sans facture, que la
  planche ne montre pas. Les deux ensemble restent possibles : à toi.
- **Le cadre doré** de « Facture acquittée » n'est pas repris : il repère les
  interrupteurs du bas de la pièce (`ReglementsRecus.tsx`, sa demande du
  3 octobre 2026) ; celui-ci vit dans le cadre de la date qu'il change.
- **Une phrase sous l'interrupteur allumé** : aucune. La date juste au dessus
  dit déjà mercredi 30.
- **Le compte d'essai** se crée par `creerEntreprise`, comme les suites, et non
  par la porte d'inscription (`creerSonCompte`) : celle ci pose un essai que la
  base d'essai jugeait fini, et toute écriture tombait en lecture seule
  (`LectureSeuleError`, `src/server/db/with-entreprise.ts:468`).
- **Les vingt scripts de planche qui passent les conditions par l'écran, et
  les dix qui posent leur propre mot de passe**, restent : chacun fige son
  écran un jour donné, sur un serveur donné, et sa conversion ne se rejouerait
  pas. Relevés dans `docs/doublons-et-rustines.md`, avec les cinq suites.
- **Les mentions obligatoires de l'entreprise d'essai** : `main` arrête
  la facture d'acompte d'une entreprise sans SIRET ni adresse ; le script la
  met en règle par `mettreEnRegle` (`scripts/_entreprise-en-regle.ts`).

## Les inventaires

Chaque commande rejouée dans le dossier du lot, refusionné avec `origin/main`
`7006f2a88`, qui porte la facture d'acompte et la 2. Une commande qui porte un tube est écrite sous le tableau,
numérotée, pour se copier telle quelle.

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 12 : la planche, ses trois scripts, `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, ce document et sa page, le moteur commun, `scripts/_test-db.ts`, l'inventaire des doublons |
| états de la planche | `appli/soignee/chantier-fini.html`, commande 1 | 15 |
| gestes joués | `appli/scripts/chantier-fini/gestes.txt`, commande 2 | 45 : chacun sur l'état attendu, « gestes sans mot ni réponse : 0 », « erreurs : aucune », deux passes |
| boutons grisés dans la planche | `grep -c 'aria-disabled="true"' appli/soignee/chantier-fini.html` : 0 ; les `disabled`, commande 3 | 2 : « Mois suivant » de Terminés, dans ses deux états d'après ; grisé dans l'appli aussi, décembre étant le mois en cours |
| modules de `main` que le script de figeage importe | `grep -c 'from "../../../src' appli/scripts/chantier-fini/figer.mts` | 13, tous sur `main` |
| scripts de planche qui passent les conditions par l'écran | `git grep -l -e 'url()' --and -e documents-legaux -- appli/scripts ':!appli/scripts/parcours-inscription'` | 20 |
| scripts de planche qui posent leur propre mot de passe | `git grep -l "UPDATE users SET password_hash" -- appli/scripts` | 10 |
| fichiers de `scripts/` qui écrivent le mot de passe | `git grep -l "UPDATE users SET password_hash" -- scripts` | 7 : `_test-db.ts` (la fonction commune), 2 suites qui éprouvent le refus d'`atlas_app`, 5 copies |
| scripts qui importent le moteur touché | `git grep -l "planche-figee/figer.mjs" -- appli/scripts`, commande 4 | 96 |
| scripts qui importent `ouvrir`, dont la connexion a changé | `git grep -l -e "import.*ouvrir.*planche-figee/figer.mjs" -- appli/scripts scripts`, commande 5 | 53 |
| fichiers qui appellent `prouverIdentite`, réécrite sur `poserLeMotDePasse` | `git grep -l prouverIdentite -- scripts`, commande 6 | 12 : `_test-db.ts` et 11 suites |
| entrées de l'index réécrites | `git diff --numstat origin/main -- appli/essais.html` ; les phrases, commande 7 | 55 phrases (« pas encore » : 26 sur `main`, 0 ici ; « Rien n'est codé » : 246 sur `main`, 218 ici), et 3 liens fermés ; 62 lignes ajoutées, 55 retirées |
| ce que le lot de code touchera : qui écrit la fin du chantier | `git grep -n "direLeChantierFini(" -- src` | 3 appels : la question restée ouverte (`factures.ts:584`), la naissance (`:871`), l'envoi (`:3009`) |
| ce que le lot de code touchera : qui appelle la règle de « réalisé » | `git grep -n "terminerChantier(" -- src`, commande 8 | 5 appels : la page de sa facture (`FactureClient.tsx:536`, par `actions.ts:99`), « Nouveau chantier » (`FormulaireNouveauChantier.tsx:877`), les informations (`informations/actions.ts:1049`), le contrat d'entretien (`contrats-entretien.ts:602`) |
| ce que le lot de code touchera : qui décide qu'un chantier est peint | `git grep -n "estAuCalendrier(" -- src`, commande 9 | 1 : `src/app/planning/PlanningClient.tsx:437` |
| ce que le lot de code touchera : qui lit les demi-journées posées | `git grep -n 'from(creneauxChantier)' -- src` | 9 : `chantiers.ts:684`, `creneaux-poses.ts:68`, `envois-devis.ts:966`, `export-entreprise.ts:528`, `factures.ts:813`, `heures-d-intervention.ts:121`, `jours-travailles.ts:139`, `occupation-chantiers.ts:171`, `rappels.ts:407` ; 5 sur la branche, où la dernière revue avait réuni les quatre copies d'une même lecture (`lireLesCreneaux`), correction qui n'a pas suivi la fusion commune |

Les commandes à tube, telles quelles :

```bash
# 1
grep -o 'data-planche="[^"]*"' appli/soignee/chantier-fini.html | sort -u | wc -l
# 2
xargs -d '\n' -a appli/scripts/chantier-fini/gestes.txt node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/chantier-fini.html" /tmp/parcours
# 3
grep -oE '<button[^>]* disabled=""[^>]*>' appli/soignee/chantier-fini.html | wc -l
# 4
git grep -l "planche-figee/figer.mjs" -- appli/scripts | wc -l
# 5
git grep -l -e "import.*ouvrir.*planche-figee/figer.mjs" -- appli/scripts scripts | wc -l
# 6
git grep -l prouverIdentite -- scripts | wc -l
# 7
export LC_ALL=C.UTF-8
grep -oE "pas encore (livr|dans votre|sur votre)" appli/essais.html | wc -l
git show origin/main:appli/essais.html | grep -oE "pas encore (livr|dans votre|sur votre)" | wc -l
grep -o "Rien n.est cod" appli/essais.html | wc -l
git show origin/main:appli/essais.html | grep -o "Rien n.est cod" | wc -l
# 8
git grep -n -e "terminerChantier(" -e "terminerChantierAction(" -- src | grep -v "export async function"
# 9
git grep -n "estAuCalendrier(" -- src | grep -v "export function"
```

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la planche neuve et ses scripts | `ls appli/scripts/chantier-fini/` : ses trois fichiers seulement | `grep -c "soignee/chantier-fini.html" appli/essais.html` : 1 lien | `node scripts/planche-figee/parcourir.mjs`, commande 2 : 45 gestes sur l'état attendu, 0 muet, 0 erreur, deux passes ; le figeage de bout en bout sur le moteur final (huit écrans), captures regardées |
| `figer.mts` : le compte par `creerEntreprise`, le mot de passe par `poserLeMotDePasse`, les mots des jours par `src/lib` | `grep -c 'from "../../../src' appli/scripts/chantier-fini/figer.mts` : 13 modules, tous sur `main` | `npx tsc --noEmit` (`**/*.mts` de `tsconfig.json`) | `npx tsc --noEmit` : 0 erreur ; le figeage, de bout en bout |
| `ouvrir` passe par `entrer` | `git grep -l -e "import.*ouvrir.*planche-figee/figer.mjs" -- appli/scripts scripts` : 53 scripts | les mêmes 53, `git grep -l -e "import.*ouvrir.*planche-figee/figer.mjs" -- appli/scripts scripts` | un essai de `ouvrir` sur le compte de démonstration (base remplie par `npm run db:seed`, `scripts/monter-base-locale.sh:124`) : arrivé sur `/` ; aucun des 53 rejoué |
| `aller` refuse un compte arrêté à ses conditions | `git grep -l -e 'url()' --and -e documents-legaux -- appli/scripts ':!appli/scripts/parcours-inscription'` : 20 copies qui les passent par l'écran | `git grep -n "import.*aller" -- appli/scripts` : ce script seul | un essai sur deux comptes neufs : sans conditions acceptées, refusé (« l'appli demande encore les conditions du compte (/documents-legaux) ») ; acceptées, entré sur `/planning`. Placé d'abord dans `entrer`, le contrôle ne pouvait pas échouer : l'accueil laisse entrer, l'écran suivant renvoie (`garde-etapes-du-compte.ts:174`) |
| `poserLeMotDePasse`, extraite de `prouverIdentite` (`scripts/_test-db.ts`) | `git grep -l "UPDATE users SET password_hash" -- appli/scripts scripts` : 10 planches et 5 suites, relevées | `git grep -l prouverIdentite -- scripts` : 11 suites | `npx tsx scripts/test-places-du-papier-db.ts`, `test-allure-de-la-facture-db.ts`, `test-facture-en-cases-db.ts` : 0 échec ; les 11, par `npm run verifier:avant-fusion` |
| l'index : 55 phrases d'état, 3 liens fermés, l'entrée de cette planche | commande 7 : 218 « Rien n'est codé » restent, non vérifiées (`TODO.md`) | `appli/essais.html` est la seule page qui les montre ; `pages.yml` en déduit les planches publiées | `npx tsx scripts/test-aucun-tiret.ts`, `test-une-seule-recherche.ts`, `test-nom-cause.ts`, `test-aucune-fleche.ts` : verts ; `node scripts/garde-tirets.mjs` : `{}` |
| `TODO.md`, une section et une ligne ; `CHANGELOG.md`, l'en-tête du 30 décembre ; `docs/doublons-et-rustines.md`, une ligne | `grep -c "^## 2026-12-30" CHANGELOG.md` : 1 | `node scripts/verifier-memoire.mjs` ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` | `node scripts/verifier-memoire.mjs` ; `npx tsx scripts/test-todo-sans-titre-menteur.ts` : verts |

## Les chiffres

- `npm run niveau` : niveau 2, `npm run verifier:avant-fusion`.
- `npm run verifier:avant-fusion`, sur l'arbre final : 822 suites sur 822, « Niveau 2 au vert », sur l'arbre refusionné avec `main` `7006f2a88`.
- Une première mesure, pendant que j'écrivais encore, est sans valeur
  (« des fichiers ont été écrits PENDANT la mesure ») : sa seule suite rouge,
  `test-places-du-papier-db.ts`, tombait sur `prouverIdentite` appelant une
  `poserLeMotDePasse` pas encore écrite ; rejouée seule ensuite : 0 échec.
- `npx tsc --noEmit` : 0 erreur.

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur le lot avant ces corrections.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| ce que B promet, relu dans `composer.mjs` et l'index | 1. « sa facture ouverte ou non » : aucun état ne montre un chantier sans facture | **corrigé** : retiré de la planche et de l'index ; « le bouton sans facture ouverte » reste au lot de code (`TODO.md`, la ligne « Chantier fini ») |
| la feuille rouverte, `src/lib/portes-du-planning.ts:69` et `:83` | 2. après le geste, la feuille dit « Créer la facture » d'une facture ouverte, sans que la planche le dise | **corrigé** : la planche montre « La facture », posé à la main (`composer.mjs`, la retouche qui le refuse s'il manque) ; l'index et `TODO.md` le disent |
| `appli/essais.html`, les deux planches du lot de la facture d'acompte | 3. « Aujourd'hui » montrait la branche, contredisait la planche de la 2 juste dessous, et ne le disait pas | **corrigé** : la variante s'appelle « Avec votre 2 » et dit « codée le 28 décembre », phrase qui restera vraie à la livraison (`appli/scripts/chantier-fini/composer.mjs`, l'étape « Mercredi » ; l'entrée de `appli/essais.html`) |
| `CHANGELOG.md:11` et l'en-tête de `figer.mts`, contre `src/lib/onglet-chantier.ts:71-82` | 4. « ne se termine que par l'envoi » : faux, le dernier jour passé le termine aussi | **corrigé** dans les deux, et dans « La demande » ci dessus ; relu à `src/lib/onglet-chantier.ts:71-82` |
| `commeLeBouton`, `figer.mts` | 5. la simulation efface les demi-journées et réduit la durée, ce que le bouton ne doit pas faire | **corrigé** : renommée `commeApresLeBouton`, son commentaire et ce document disent ce que le code d'aujourd'hui oblige à écrire et ce que le lot de code fera ; la fin et la date sont celles de `terminerChantier(…, { realise: true })` (`factures.ts:577-591`) |
| `scripts/planche-figee/figer.mjs` | 6. `ouvrir` et `entrer` recopient la même connexion | **corrigé** : `ouvrir` appelle `entrer` ; essayé sur le compte de démonstration |
| `git grep -l "UPDATE users SET password_hash"`, `scripts/_entreprise-d-essai.ts:51-52` | 7. le mot de passe posé à la main, recopié, non relevé ; les conditions peuvent s'accepter en base | **corrigé** : `poserLeMotDePasse` (`scripts/_test-db.ts`), conditions par `enregistrerAcceptations` ; les copies restantes relevées dans `docs/doublons-et-rustines.md` |
| `composer.mjs`, contre `src/lib/capitale.ts:14`, `src/lib/jour.ts:146`, `src/lib/disponibilites.ts:120` | 8. `capitale`, `jourSeul`, `avant` recopiaient `src/lib` ; `jourCourt` portait le nom d'une autre | **corrigé** : les mots viennent de `src/lib` par `donnees.json` ; les copies supprimées |
| `appli/essais.html`, trois entrées relues | 9. trois entrées disaient « Rien n'est codé » d'un travail sur `main` | **corrigé, et le même défaut ailleurs** : 55 phrases (voir « Ce que la revue a fait corriger hors de la planche ») ; 217 restent à relire (`TODO.md`) |
| `appli/essais.html` de la branche et de `main`, la section de la facture d'acompte de `TODO.md` | 10. « Votre 2 est codée, pas encore livrée » deviendra faux à la livraison, et rien ne le rappelle ; `TODO.md` de `main` disait encore la 2 « à lui » et « à coder » | **corrigé** : la session 11 l'a livré le 29 décembre ; les deux entrées disent maintenant « c'est codé », avec le jour de ta lettre (`TODO.md:65` et `:67` de la branche) ; le `TODO.md` de `main` est celui de la livraison (`npx tsx scripts/test-todo-sans-titre-menteur.ts` : vert) |
| `git grep -l "documents-legaux\|bienvenue"` dans le tableau du document | 11. copiée brute, elle rend 23 ; rendue, 20 | **corrigé** : des commandes sans tube dans les tableaux, les autres numérotées sous le tableau, identiques brutes et rendues ; le compte des copies, `git grep -l -e 'url()' --and -e documents-legaux -- appli/scripts ':!appli/scripts/parcours-inscription'` : 20 |
| ce qu'elle n'a pas pu vérifier | le parcours rejoué ; `test-aucun-tiret`, `test-une-seule-recherche`, `test-nom-cause` ; le « Fin de chantier » du salarié | rejoués et lus : 45 gestes en deux passes ; les trois suites, `npx tsx scripts/test-aucun-tiret.ts` et les deux autres, vertes ; `git grep -n "termineAt" -- src/server/repositories/retours-intervention.ts` : rien, le retour ne termine pas un chantier |

En corrigeant, trouvé de plus : les trois liens non fermés de l'index ; le
contrôle des conditions placé où il ne pouvait pas échouer ; la règle de
« réalisé » qui existe déjà et que le bouton reprendrait.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A, B, les deux, ou rien | toi |
| Son code, une fois choisi, dans un lot parti de `main` : la règle de « réalisé » reprise, les demi-journées d'après la fin ni peintes ni comptées, la durée lue jusqu'à la fin, le geste qui se défait, « La facture » sur la feuille quand elle est ouverte | la session, sur ton choix |
| Les 217 entrées « Rien n'est codé » de l'index à relire | une session (`TODO.md`) |
| Les corrections de la dernière revue de la facture d'acompte, perdues à la fusion commune : les reporter sur `main` | la session 11, qui l'a pris (son message du 30 décembre) |

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0
