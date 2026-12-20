# Le scan du ticket : remarche-t-il, et le scan automatique (20 décembre 2026)

## La demande

> Le scan des tickets ne fonctionnais pas il fonctionne maintenant ?
> Et j'aimerais bien avoir le scan automatique en plus de ce qu'on a déjà

Puis, pendant le lot :

> Oublie pas, je ne veux pas de rustine, pas de doublon et vérification en base
> réel à la fin voir si la correction n'a rien casser ailleurs et que tout
> fonctionne correctement

## 1. Le scan du ticket remarche-t-il ?

**Verdict : corrigé et servi en production ; pas encore vu marcher chez lui.**

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| La cause trouvée le 16 décembre (la photo rangée par S3 sous `entreprises_<id>_tickets/…`, l'achat qui attendait `entreprises/<id>/tickets/…`, d'où « Cette photo de ticket n'est pas reconnue. ») | corrigée | `src/lib/cle-de-stockage.ts`, commit `93bc969`, `ARCHITECTURE.md` §709 |
| La correction est sur `main` | oui | `git merge-base --is-ancestor 93bc969 origin/main` : vrai |
| La correction est servie sur `app.cause.fr` | oui | dernier passage réussi de `deployer-scaleway.yml` : `822828d`, le 20 décembre à 19 h 36 (UTC), qui contient `93bc969` |
| Le contrôle de la correction, rejoué ici | vert | `npx tsx scripts/test-cle-de-stockage.ts` : 0 échec, l'adaptateur S3 joué pour de vrai |
| Le crédit du compte Anthropic qui lit les photos en production | **pas vérifiable ici** | `TODO.md`, tableau « à lui », point 3. S'il est vide, l'écran le dit désormais en clair (« Cause IA est en pause… », §708) au lieu de « Erreur du fournisseur (400). » |
| Un vrai ticket scanné sur `app.cause.fr` après la correction | **pas vérifié** | aucune session n'a la main sur la production ; à faire par lui |

Confiance que le défaut du 16 décembre ne revient pas : forte (la clé a une
seule fabrique, son contrôle joue l'adaptateur S3). Ce qui la ferait tomber : un
refus qui ne serait pas « Cette photo de ticket n'est pas reconnue. ». Il dit
alors la phrase exacte.

## 2. Le scan automatique : une planche, rien de codé

**Lecture de sa demande, à lui confirmer :** « le scan automatique », c'est le
viseur des applis de scan : l'appareil photo s'ouvre DANS Cause, trouve le
ticket en direct, et se déclenche seul quand le ticket est net et immobile.
« En plus de ce qu'on a déjà » : le déclencheur à la main, la photothèque et le
PDF restent.

`CLAUDE.md` §3 bis : un geste neuf se dessine d'abord. La planche :
`appli/soignee/ticket-scan-automatique.html`, posée sur le **vrai écran Ma TVA
figé** (`appli/scripts/ticket-scan-automatique/figer.mjs`, données de
démonstration), composée par `composer.mjs`.

**Le calcul est le code de l'appli, assemblé depuis `src/` à chaque
composition** (`codeDeLAppli`, `composer.mjs`, par esbuild) : la recherche du
ticket et son redressement (`src/lib/redresser-ticket.ts`), la lecture de la
photo (`lirePhotoDuTicket`, `ticketSurSesCoins`, `src/components/atlas/nettoyer-photo.ts`)
et la reconnaissance d'un PDF (`estUnPdf`). La photo du viseur devient un
fichier et prend le chemin d'une photo d'aujourd'hui. Seuls le suivi d'une image
à l'autre et le déclic sont propres à la planche (`viseur.js`) : ils rejoindront
`src/` au codage.

**Deux recopies restent dans la planche, nommées en tête de `viseur.js`, et
partent au codage** (toucher `src/` avant son choix est interdit, `CLAUDE.md`
§3 bis) : `ANALYSE` (640) recopie `DETECTION` de `redresser-ticket.ts`, qui
n'est pas exportée ; l'aiguillage d'`aiguiller` (sûr et net, flou ou trop loin,
doute) recopie celui de `prendre` (`PriseDuTicket.tsx`), enfermé dans un crochet
React. Au codage, il devient une fonction de `nettoyer-photo.ts` que le viseur et
la prise d'aujourd'hui appellent.

Ce que fait le viseur :

- il cherche le ticket environ huit fois par seconde, sur une image de 640 pixels ;
- un contour pointillé blanc quand il doute, doré quand il est sûr ;
- « Montrez le ticket », « Plus près » (moins de 650 pixels de large, la règle
  `LARGEUR_MIN` de l'appli), « Ne bougez plus », puis l'anneau du déclencheur se
  remplit en 0,7 s et il se déclenche ;
- une prise floue n'est **jamais** montrée en automatique : il la jette, dit
  « Plus de lumière », et attend la suivante ;
- le déclencheur à la main suit la prise d'aujourd'hui (floue : « Photo floue » ;
  il doute : la feuille des quatre coins) ;
- « Photos » : la photothèque et le PDF, comme aujourd'hui ;
- « Auto » ou « Manuel », gardé dans le téléphone ;
- sans caméra (ordinateur, accès refusé) : « Essayer avec un exemple » filme la
  photo `ticket-sur-le-genou.jpg` comme une main qui tremble et s'approche.

### Les mesures (Chromium sans écran, sur ce poste)

| Essai | Résultat |
|---|---|
| L'exemple qui tremble et s'approche | déclic seul après 2,9 à 3,3 s ; indices vus : « Plus près », « Ne bougez plus » ; ticket cherché en 29 à 31 ms |
| Une fausse caméra Chromium qui filme le ticket immobile (`--use-file-for-fake-video-capture`) | déclic seul après 1,4 et 1,5 s ; caméra éteinte à la fermeture |
| **Contre-épreuve** : la même caméra, image floue (`gblur=sigma=6`) | aucun déclic seul en 8 s ; « Plus de lumière » ; à la main : « Photo floue » avec la phrase de l'appli |
| Chaque bouton (Reprendre, Continuer, Manuel, déclencheur, Photos avec un ticket, Photos avec deux papiers, un PDF, la croix, « Écrire à la main ») | chacun répond ; aucune erreur dans la console |
| Gardes du dépôt sur la planche | `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-une-seule-recherche`, `test-planche-figee-barre`, `test-chartes-lisibles` : verts |

### La vérification en base montée, à la fin (sa consigne)

Aucune ligne de `src/` n'a changé : rien dans l'appli ne peut avoir cassé par ce
lot. Ce qui est vérifié, c'est que le chemin du ticket, celui de sa première
question, marche de bout en bout sur une base PostgreSQL montée
(`source scripts/monter-base-locale.sh`, base `atlas_test`).

La liste, tirée par commande :
`ls scripts | grep -E -i "ticket|achat|cle-de-stockage|stockage" | grep -E "^test-"` : **14 suites**.

| Suites | Résultat |
|---|---|
| Les 12 sans navigateur (`test-achat-retenu-db`, `test-achat-tva`, `test-achats-autoliquides-db`, `test-achats-tva-repo`, `test-cle-de-stockage`, `test-devis-prix-achat-db`, `test-lecture-ticket`, `test-prix-achat`, `test-redresser-ticket`, `test-stockage-banc`, `test-ticket-en-pdf`, `test-ticket-imprime`) | **12 sur 12 vertes**, aucun échec |
| Les 2 navigateur, sur l'appli construite (`npm run test:e2e -- --seulement "test-achat-hors-periode-e2e,test-coins-du-ticket-e2e"`) | **2 sur 2 vertes**, 11 contrôles : le ticket pris sur Ma TVA, rangé dans sa période, le doute aux coins, la photo floue, le PDF de « Fichiers » |
| `npx tsc --noEmit` | 0 erreur |

Ce n'est pas la batterie (non demandée, `CLAUDE.md` §5). **Pas vérifiable ici** :
la lecture d'un vrai ticket par l'IA de production (Anthropic, dont la clé n'est
pas sur ce poste) et le stockage S3 de production autrement que par
`test-cle-de-stockage`, qui joue l'adaptateur.

### Un défaut trouvé en la jouant, corrigé

Après un premier déclic, l'éclair blanc restait posé sur la scène, invisible, et
prenait les appuis : « Essayer avec un exemple » ne répondait plus. Racine : la
classe de l'éclair n'était jamais retirée. Elle l'est à la fin de l'animation, et
l'éclair ne prend plus aucun appui.

### Ce que la correction a supprimé

Sur sa remarque « pas de doublon », dans la première version de la planche
(poussée sur `main` en `0100975`) : la lecture de la photo recopiée à la main
dans `viseur.js` (`traiter`, `versToile`, la réduction à 4 000 pixels `COTE_LU`,
le décodage par `createImageBitmap`, le test du PDF par son extension). Elles
sont remplacées par les fonctions de l'appli, assemblées. La planche ne charge
plus `redresser-ticket.js`, qui reste celui des deux autres planches du ticket.
Rien dans `src/` : aucune ligne de l'appli n'a changé.

**Contre-épreuve que la planche suit bien `src/`** : `SEUIL_NETTETE` passé de 6 à
600 dans `src/lib/redresser-ticket.ts`, planche recomposée à part, la fausse
caméra sur le ticket NET : aucun déclic seul, « Plus de lumière », et à la main
« Photo floue ». Le seuil remis à 6 ; `git status src` vide.

### Ce qui n'a pas été vérifié, et pourquoi

- **Son iPhone.** La caméra en direct dans Safari, et surtout depuis l'icône
  Cause sur l'écran d'accueil, ne se joue pas ici. La planche le mesure chez lui :
  la ligne sous « À trancher » dit l'image que le téléphone donne et le temps de
  recherche.
- **La finesse de l'image.** Un viseur lit la vidéo, pas une photo de 12
  mégapixels. En 1080 × 1920, le ticket doit couvrir 60 % de la largeur : un
  ticket plus de trois fois plus long que large ne peut pas tenir entier ET
  assez large, il resterait sur « Plus près » (le déclencheur à la main et
  « Photos » restent). Demandé à la caméra : jusqu'à 3840 × 2160. Ce que son
  iPhone donne réellement : inconnu, confiance moyenne qu'il donne au moins
  1920 × 1080.

### Fait autrement ou laissé de côté

- Pas de lampe : non demandée, et son allumage depuis une page web n'est pas
  sûr sur iPhone.
- Pas de rafale (plusieurs tickets à la suite) : non demandée.

## Ce qui reste, et qui le tranche

| Quoi | Qui |
|---|---|
| Essayer la planche sur son iPhone, et dire la ligne de mesure | lui |
| A : « Scanner un ticket » ouvre le viseur, la photothèque et le PDF passent par « Photos » ; B : un troisième bouton à côté des deux d'aujourd'hui | lui |
| Après le déclic : l'aperçu du ticket pris, ou la feuille de l'achat tout de suite | lui |
| Confirmer que « scan automatique » voulait dire ce viseur | lui |
| Scanner un vrai ticket sur `app.cause.fr` et dire ce qui s'affiche | lui |
| La vérification en ligne de `pages.yml`, rouge depuis le 19 décembre au soir : une page au hasard répond 503, sans reprise, et la batterie contre le site en ligne est sautée depuis. La planche, elle, est publiée et répond 200 (déploiement réussi). Correction proposée dans `TODO.md` | lui : « oui » ou « non » à la correction |
| Le codage, une fois la planche choisie : le suivi en règle pure de `src/lib/` éprouvée seule, le viseur qui remet sa photo à `usePriseDuTicket` (Ma TVA et la carte du Check up), la prise d'aujourd'hui si la caméra est refusée, une suite navigateur avec la fausse caméra de Chromium | une session, après son choix |
