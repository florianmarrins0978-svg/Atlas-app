# Le scan du ticket : remarche-t-il, et le scan automatique (20 et 21 décembre 2026)

## La demande

> Le scan des tickets ne fonctionnais pas il fonctionne maintenant ?
> Et j'aimerais bien avoir le scan automatique en plus de ce qu'on a déjà

Puis, pendant le lot :

> Oublie pas, je ne veux pas de rustine, pas de doublon et vérification en base
> réel à la fin voir si la correction n'a rien casser ailleurs et que tout
> fonctionne correctement

Puis, le 21 décembre, après avoir vu la première planche :

> Alors ouais, il faut que quand je clique sur le scan, on me propose les choses
> comme avant et en plus scan automatique. Comme ça je choisis par exemple hop,
> scan automatique, ça scanne. Et ensuite il faut aussi comme avant pouvoir
> régler les pointes pour ne prendre que le ticket et pouvoir supprimer par
> exemple mon doigt.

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

`CLAUDE.md` §3 bis : un geste neuf se dessine d'abord. La planche :
`appli/soignee/ticket-scan-automatique.html`, posée sur le **vrai écran Ma TVA
figé** (`appli/scripts/ticket-scan-automatique/figer.mjs`, données de
démonstration), composée par `composer.mjs`.

### Ce que sa réponse du 21 décembre suppose, corrigé

| Ce qu'il suppose | Ce qui est vrai | Ce que la planche fait |
|---|---|---|
| « On me propose les choses comme avant et en plus scan automatique » : une ligne de plus dans le menu de l'iPhone (Photothèque, Prendre une photo, Choisir le fichier) | Une page web ne peut rien ajouter à ce menu : c'est celui du système, ouvert par `<input type="file">` | Cause propose d'abord son propre choix : **« Scan automatique »** ou **« Photo ou fichier »**, qui ouvre le menu d'avant tel quel. L'ancien chemin coûte donc un appui de plus |
| « Comme avant pouvoir régler les pointes » | Aujourd'hui, les coins ne s'ouvrent que quand le téléphone doute ; sûr de lui, il ne demande rien (son choix du 29 novembre, `PriseDuTicket.tsx`, la prise sûre et nette part directement vers l'achat) | Après le scan automatique, **toujours** « Le ticket gardé », avec « Reprendre les coins ». Par « Photo ou fichier », sûr : rien, comme aujourd'hui (à trancher, plus bas) |
| « Pouvoir supprimer par exemple mon doigt » | Les coins coupent un doigt posé **au bord** du ticket. Un doigt posé **sur le texte** ne s'enlève pas : l'effacer reviendrait à inventer ce qu'il cache, sur une pièce comptable (`CLAUDE.md` §4) | Rien de neuf : le doigt au bord se coupe par les coins ; sur le texte, « Reprendre la photo » |

Vu en la jouant : déplacer **un seul** coin du bas pour couper un doigt penche le
ticket gardé (le redressement suit les quatre coins). Il faut remonter les
**deux** coins du bas, et la dernière ligne du ticket sous le doigt est perdue.

### Le parcours de la planche, depuis le 21 décembre

1. Ma TVA, « Scanner un ticket » : une feuille, **« Scan automatique »** (le
   bouton plein) ou **« Photo ou fichier »**.
2. « Scan automatique » : le viseur. Il cherche le ticket environ huit fois par
   seconde, contour pointillé blanc quand il doute, doré quand il est sûr ;
   « Montrez le ticket », « Plus près » (moins de 650 pixels de large,
   `LARGEUR_MIN`), « Ne bougez plus », puis l'anneau du déclencheur se remplit
   en 0,7 s et il se déclenche seul. Le déclencheur à la main reste.
3. Après le déclic : la **vraie** feuille « Le ticket gardé » de l'appli, figée,
   avec « Continuer » et « Reprendre les coins ». « Reprendre les coins » ouvre
   la **vraie** feuille des quatre coins, la loupe sous le doigt ; « Garder ce
   ticket » revient au ticket gardé, recoupé.
4. Une prise floue n'est **jamais** montrée en automatique : il la jette, dit
   « Plus de lumière », et attend la suivante. À la main : la vraie feuille
   « Photo floue ».
5. « Reprendre la photo » ramène d'où l'on vient : le viseur après un scan, le
   menu du téléphone après « Photo ou fichier ».
6. « Photo ou fichier » : le chemin d'aujourd'hui, inchangé (sûr et net : la
   feuille de l'achat directement ; doute : les coins ; floue : « Photo floue » ;
   un PDF part tel quel).
7. Sans caméra (ordinateur, accès refusé) : « Essayer avec un exemple » filme la
   photo `ticket-sur-le-genou.jpg` comme une main qui tremble et s'approche.

**Le calcul est le code de l'appli, assemblé depuis `src/` à chaque
composition** (`codeDeLAppli`, `composer.mjs`, par esbuild) : la recherche du
ticket et son redressement (`src/lib/redresser-ticket.ts`), la lecture de la
photo (`lirePhotoDuTicket`, `ticketSurSesCoins`, `src/components/atlas/nettoyer-photo.ts`),
la reconnaissance d'un PDF (`estUnPdf`) et les types acceptés
(`ACCEPT_PHOTOS_OU_PDF`). **Les feuilles sont les vraies**, figées par un vrai
geste dans l'appli (`figer.mjs` pose une photo de deux papiers sur Ma TVA, garde
la feuille des coins, puis « Le ticket gardé », puis une photo floue) ;
`feuilles.js` ne fait que les rendre vivantes.

**Recopies qui restent dans la planche, nommées en tête de leur fichier, et
partent au codage** (toucher `src/` avant son choix est interdit, `CLAUDE.md`
§3 bis) : `ANALYSE` (640) recopie `DETECTION` de `redresser-ticket.ts`, non
exportée (`viseur.js`) ; l'aiguillage d'`aiguiller` et `coinsParDefaut`
recopient ceux de `PriseDuTicket.tsx`, enfermés dans le crochet React ; les
gestes des coins et la loupe redessinent ceux de `CoinsAuDoigt` sur la feuille
figée (`feuilles.js`). Au codage, le viseur remet sa photo à la vraie prise :
aucune de ces recopies n'y entre.

### Les mesures du 21 décembre (Chromium sans écran, sur ce poste)

| Essai | Résultat |
|---|---|
| Le parcours entier, sans caméra (choix, viseur, exemple, ticket gardé, coins, loupe, Continuer, Reprendre la photo, Photo ou fichier avec un ticket net, deux papiers, une photo floue, un PDF, « Écrire à la main ») | **25 contrôles sur 25** ; déclic seul de l'exemple en 3,7 s ; un coin tiré change le ticket gardé (775 × 900 puis 715 × 900) ; aucune erreur dans la console |
| La fausse caméra Chromium, ticket net et immobile | « Le ticket gardé » après 1,4 s ; caméra éteinte ; image de 1080 × 1920, ticket cherché en 38 ms |
| **Contre-épreuve** : la même caméra, image floue | aucun déclic seul en 6 s ; « Plus de lumière » ; à la main, « Photo floue », dont « Reprendre la photo » rouvre le viseur |
| Gardes du dépôt sur la planche | `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-une-seule-recherche`, `test-planche-figee-barre`, `test-chartes-lisibles` (17 sur 17) : verts |

### La première planche, du 20 décembre (remplacée)

Un viseur qui s'ouvrait directement sur « Scanner un ticket », avec « Auto » ou
« Manuel », un bouton « Photos » pour la photothèque et le PDF, et son propre
aperçu du ticket pris. Ses mesures, gardées pour l'histoire :

| Essai | Résultat |
|---|---|
| L'exemple qui tremble et s'approche | déclic seul après 2,9 à 3,3 s ; indices vus : « Plus près », « Ne bougez plus » ; ticket cherché en 29 à 31 ms |
| Une fausse caméra Chromium qui filme le ticket immobile (`--use-file-for-fake-video-capture`) | déclic seul après 1,4 et 1,5 s ; caméra éteinte à la fermeture |
| **Contre-épreuve** : la même caméra, image floue (`gblur=sigma=6`) | aucun déclic seul en 8 s ; « Plus de lumière » ; à la main : « Photo floue » avec la phrase de l'appli |
| Chaque bouton (Reprendre, Continuer, Manuel, déclencheur, Photos avec un ticket, Photos avec deux papiers, un PDF, la croix, « Écrire à la main ») | chacun répond ; aucune erreur dans la console |
| Gardes du dépôt sur la planche | `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-une-seule-recherche`, `test-planche-figee-barre`, `test-chartes-lisibles` : verts |

### La vérification en base montée, à la fin (sa consigne)

Rejouée le 21 décembre, après la fusion de `main` (`e773ed0`), avec les mêmes
chiffres que le 20 : 12 sur 12, 2 sur 2 (11 contrôles), `tsc` 0 erreur.
`npm run niveau` : niveau 1, « rien qui s'exécute ».

Aucune ligne de `src/` n'a changé (`git status --short src` : 0 ligne) : rien
dans l'appli ne peut avoir cassé par ce lot. Ce qui est vérifié, c'est que le chemin du ticket, celui de sa première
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

Le 21 décembre, de la planche : l'interrupteur « Auto » ou « Manuel » (le choix
se fait désormais sur la feuille), le bouton « Photos » du viseur et son champ
de fichier (« Photo ou fichier » ouvre celui de l'écran), l'aperçu du ticket que
le viseur dessinait lui-même (remplacé par la vraie feuille « Le ticket gardé »),
et la lecture de la photo qu'il refaisait (il remet son fichier à
`window.Feuilles`, le même chemin qu'une photo choisie). `viseur.js` : 118 lignes
retirées, 19 ajoutées.

Le 20 décembre, sur sa remarque « pas de doublon », dans la première version de la planche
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
  « Photo ou fichier » restent). Demandé à la caméra : jusqu'à 3840 × 2160. Ce que son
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
| ~~Par « Photo ou fichier », quand le téléphone est sûr : rien, comme aujourd'hui, ou aussi « Le ticket gardé » et ses coins, comme après le scan~~ Tranché le 21 décembre : « Le ticket gardé » aussi | lui |
| Scanner un vrai ticket sur `app.cause.fr` et dire ce qui s'affiche | lui |
| La vérification en ligne de `pages.yml`, rouge depuis le 19 décembre au soir : une page au hasard répond 503, sans reprise, et la batterie contre le site en ligne est sautée depuis. La planche, elle, est publiée et répond 200 (déploiement réussi). Correction proposée dans `TODO.md` | ~~lui : « oui » ou « non » à la correction~~ tranché le 21 décembre (« 2 ok ») : `docs/lot-pages-reprise.md` |
| Le codage, une fois la planche choisie : le suivi en règle pure de `src/lib/` éprouvée seule, l'aiguillage sorti du crochet dans `nettoyer-photo.ts`, la feuille du choix, le viseur qui remet sa photo à `usePriseDuTicket` (Ma TVA et la carte du Check up), « Le ticket gardé » après chaque scan, la prise d'aujourd'hui si la caméra est refusée, une suite navigateur avec la fausse caméra de Chromium | ~~une session, après son choix~~ Codé le 21 décembre : `docs/lot-scan-automatique-code.md` ; la planche monte désormais le vrai code |

Tranché par lui le 21 décembre, et retiré de ce tableau : le scan automatique
est bien ce viseur ; le choix se propose d'abord (« Scan automatique » ou
l'ancien chemin) ; après le déclic, le ticket gardé et ses coins.
