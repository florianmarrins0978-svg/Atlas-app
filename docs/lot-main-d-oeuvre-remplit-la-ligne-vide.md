# « Ajouter une TVA » puis « Main d’œuvre » : la main d'œuvre se met juste sous la TVA

Le 30 décembre 2026. Branche `claude/beautiful-lovelace-t2vxc8`, **pas sur `main`** :
niveau 3 (l'argent : devis et facture), la batterie attend son « oui ».

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Sa capture : TVA ajoutée, puis Main d'œuvre, une ligne vide reste entre les deux | **corrigé** : la ligne vide se remplit, à sa place | `src/server/repositories/lignes-prix.ts` (`ajouterALaLigneDeMainDoeuvre`, `insererLigne` avec `aRemplir`) ; vu à l'écran (capture ci-dessous) |
| Le même défaut sur la facture | **corrigé** | `src/server/repositories/factures.ts` (`poserUneLigne` avec `aRemplir`) |
| Le même défaut sur un devis ou une facture neufs (la première ligne ouverte, vide, restait au-dessus) | **corrigé** : la ligne ouverte jamais écrite s'efface | `DevisCompletClient.tsx`, `TravauxSupplementairesClient.tsx` (`ouverteQuiSEfface`) |
| Devis neuf, « Ajouter une TVA » puis Main d'œuvre dans la première TVA (trouvé par la revue) | **corrigé** : la ligne déjà écrite se remplit, et la feuille rouverte la reconnaît comme SA ligne | `DevisCompletClient.tsx` (`saLigneDeMainOeuvre` accepte la ligne ouverte, `idEnBase`) |
| Retirer une TVA effaçait un forfait dont la description était effacée, avec ses lignes liées (trouvé en cherchant) | **corrigé** | `retirerCategorieTva`, `estUneLigneARemplir` |
| Une ligne DÉPLACÉE ou GLISSÉE dans la TVA neuve se range encore sous la ligne vide | **ouvert, à lui** | `deplacerVers`, `poserLaLigne` : voir « Ce qui reste ouvert » |

## Ce qui se passait

« Ajouter une TVA » ouvre sa catégorie avec une ligne vide : une catégorie
n'existe que par ses lignes (`ARCHITECTURE.md`, « Conséquence assumée »). La
feuille « Main d’œuvre » posait ensuite une ligne NEUVE, à la fin : la ligne
vide restait entre la bande « TVA 10 % » et la main d'œuvre.

## La correction

- **Une règle, `laLigneVide`** (`src/lib/ligne-ouverte-devis.ts`) : la
  première ligne de la TVA où rien n'est écrit, par la question qui existait
  déjà (`ligneOuverteAEcrire`). Un forfait n'est jamais vide
  (`estUneLigneARemplir`).
- **L'écran désigne la ligne vide au moment de l'appui** sur « Main d’œuvre »,
  le serveur **la relit** dans la même écriture : remplie seulement si elle est
  encore vide, de ce chantier ou de cette facture, et pas une ligne du devis.
  Sinon la main d'œuvre se pose après, comme avant.
- **Ce qu'une ligne neuve porte s'écrit une fois** : la ligne remplie reçoit les
  mêmes valeurs qu'une ligne insérée (`insererLigne`, `poserUneLigne`), forfait,
  reprise, forme et référence remis à rien. Elle garde son identifiant et son
  rang.
- **La ligne ouverte d'un devis neuf qui n'est pas encore en base s'efface** au
  lieu d'être écrite pour être remplie : un refus de la feuille aurait laissé la
  ligne vide en base que `ligne-ouverte-devis.ts` existe pour ne pas écrire.

## Ce que la correction a supprimé

La pose à la fin, sans condition, dans les deux dépôts ; la liste des colonnes
d'une ligne neuve écrite DEUX fois dans `factures.ts` (insertion) que le
remplissage aurait triplée ; dans `DevisCompletClient.tsx`, l'exclusion de la
ligne ouverte de `saLigneDeMainOeuvre`, devenue fausse depuis qu'elle peut être
une main d'œuvre.

## Ce qui a été fait autrement, et pourquoi

- **Remplir plutôt que supprimer la ligne vide puis insérer** : une ligne neuve
  prend `ordre = nombre de lignes` (`insererLigne`) ; des égalités de rang
  existent, et la ligne recréée aurait pu passer au-dessus ou au-dessous d'une
  voisine. Remplir garde le rang exact.
- **« + Ajouter une ligne » n'est pas touché** : le geste veut une ligne de plus.

## La demande

> J'ai cliqué sur ajouter une TVA, ensuite ajouter une main d'œuvre, et en fait la main d'œuvre ne se met pas juste en dessous de la TVA. Tu vois, il y a une ligne qui s'est créée. C'est pas bon ça.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main` | 19 |
| appels des fonctions touchées | `git grep -n "poserLaMainDoeuvreDeLaFeuille(\|ajouterALaLigneDeMainDoeuvre(\|ajouterMainDoeuvreDeFacture(\|ajouterMainDoeuvreChoisieAction(\|ajouterMainDoeuvreDeFactureAction(\|poserUneLigne(\|insererLigne(" -- src scripts appli` (définitions et commentaires ôtés) | 29, dans 10 fichiers |
| boutons « Main d’œuvre » de l'appli | `git grep -n 'repere="poser-main-doeuvre"' -- src` | 2 écrans (devis, facture ; la 3e ligne est la fiche de mode d'emploi) |
| suites navigateur qui touchent ce bouton | `git grep -l "poser-main-doeuvre" -- scripts` | 9, toutes jouées |
| écrans atteints | `npm run niveau` (ligne « Écrans atteints ») | 90, niveau 3, « l'argent » |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `ajouterALaLigneDeMainDoeuvre` remplit la ligne vide | facture : `poserUneLigne`, corrigé ; déplacer et glisser : ouvert | `git grep` ci-dessus : l'action du devis seule | `test-main-oeuvre-s-additionne-db.ts` 12/12 (2 cas neufs, rouges sans la correction) |
| `insererLigne` prend `aRemplir` | `git grep -n "insererLigne(" src` : 4 appels, seule la main d'œuvre remplit | `git grep -n "insererLigne(" src` : « Ajouter une ligne », main d'œuvre, lier en forfait (2) | `test-lier-en-forfait-db.ts`, `test-ordre-des-lignes-du-devis-db.ts` verts |
| `poserUneLigne` remplit, une seule liste de valeurs | `git grep -n "\.insert(lignesFacture)" -- src` : 5 ; les deux de `factures.ts:846` et `:1157` recopient le devis, les deux de `:1663` et `:1708` posent ou délient un forfait, aucune n'ajoute une ligne dans une TVA | `git grep -n "poserUneLigne(" -- src` : `ajouterLigneDeFacture`, `ajouterMainDoeuvreDeFacture` | `test-ajouts-de-la-facture-db.ts` vert (2 cas neufs, rouges sans la correction), `test-lier-en-forfait-facture-db.ts` vert |
| écrans devis et facture (`ligneARemplir`, `ouverteQuiSEfface`, `saLigneDeMainOeuvre`) | `git grep -n 'repere="poser-main-doeuvre"' -- src` : les 2 écrans corrigés ; la ligne ouverte d'un devis neuf : corrigée | `npm run niveau` : niveau 3 | 9 suites navigateur : `test-devis-tva-et-main-d-oeuvre-e2e`, `test-ajouts-de-la-facture-e2e`, `test-feuille-main-oeuvre-e2e` (cas neufs rouges sans la correction), `test-planche-b-devis-e2e`, `test-montants-tapes-e2e`, `test-papier-facture-e2e`, `test-tva-seule-garde-ses-lignes-e2e`, `test-acomptes-remise-main-doeuvre-e2e`, `test-prix-negatif-partout-e2e` : 9/9 |
| `retirerCategorieTva` garde un forfait | `git grep -n "ligneOuverteAEcrire(" -- src` : 5 ; les 4 des écrans décident si la ligne ouverte s'écrit ou se lie, aucune n'efface | `git grep -n "retirerCategorieTva(" -- src` : 1, `retirerCategorieTvaAction` | `test-tva-multiple-db.ts` (1 cas neuf) |
| `estUneLigneARemplir` | `git grep -n "laLigneVide(" -- src` : 4, les deux boutons et les deux feuilles | `git grep -n "estUneLigneARemplir(" -- src` : 3 (devis, facture, retrait d'une TVA) | `test-ligne-ouverte-devis.ts` vert |

Contrôles statiques : `npx tsc --noEmit` 0 erreur ; `test-pas-de-doublon`,
`test-pas-de-pansement`, `test-couches`, `test-pas-de-code-mort`,
`test-chartes-lisibles`, `test-aucune-fleche`, `garde-doublons`,
`garde-tirets` : verts.

**Vu à l'écran** (`npm run voir`, base d'essai, devis « Élagage d'un tilleul »
2 320 € à 20 %, puis TVA 10 % et main d'œuvre 1 jour à 400 €) : la bande
« TVA 10 % », puis directement « Main d’œuvre, 1 jour/homme, 400,00 € » ; total
HT 2 720 €, « dont main d’œuvre HT 400 € ». Le badge « 1 Issue » du mode
développement est le refus d'`eval` par la politique de sécurité du site
(console lue), sans rapport avec ce lot.

**Pas vérifiable ICI** : l'appli installée sur son iPhone.

## La revue indépendante

Skill `revue-des-oublis`, sur le diff avant ses corrections.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa séquence sur un devis neuf, `DevisCompletClient.tsx` l.540-555 (`idEnBase`) et `ajouterUneTva` lus | 1. « Ajouter une TVA » écrit la première ligne vide ; la main d'œuvre dans la première TVA ne la remplissait pas | corrigé : la ligne écrite se remplit par `idEnBase`, et `saLigneDeMainOeuvre` accepte la ligne ouverte ; cas e2e neuf « devis neuf, Ajouter une TVA… » rouge sur l'écran d'avant (`[{"libelle":"",…},{"libelle":"",…,"taux":"10.00"},{"libelle":"Main d’œuvre",…}]`), vert après, plus « rouverte, la feuille reconnaît cette ligne remplie » |
| `sed -n 204,252p src/server/repositories/lignes-prix.ts` contre le remplissage | 2. le remplissage du devis réécrivait une liste de colonnes plus courte qu'`insererLigne` (forfait, reprise, parts restaient) | corrigé : `insererLigne(…, aRemplir)` emploie les mêmes valeurs (`lignes-prix.ts`, `const valeurs`) ; les prestations rattachées à la ligne vide sont détachées |
| `sed -n 1340,1360p src/server/repositories/factures.ts` | 3. même oubli côté facture (`lignesDuForfait`) | corrigé : `poserUneLigne`, `const valeurs` partagé par l'insertion et le remplissage |
| `grep -n "const categories =\|lignesVisibles =\|estRetire" DevisCompletClient.tsx` | 4. la ligne vide se cherchait aussi parmi les lignes retirées | corrigé : `categorie.lignes.filter((l) => !retraits.estRetire(l.id))` à l'appui |
| `sed -n 1322,1336p DevisCompletClient.tsx` (`deplacerVers`) | 5. déplacer ou glisser une ligne dans la TVA neuve la range sous la ligne vide | écarté de ce lot : un geste différent, dont le résultat (où va la ligne glissée par rapport à la ligne vide) est son choix ; posé dans `TODO.md` et ci-dessous |
| `git diff --stat` : aucun `.md` | 6. ni document de retour, ni `CHANGELOG.md`, et `ARCHITECTURE.md` l.20604 incomplet | corrigé : ce document, l'entrée du 30 décembre de `CHANGELOG.md`, une phrase ajoutée sous « Conséquence assumée » (`grep -n "laLigneVide" ARCHITECTURE.md`) |
| `npm run niveau` | 7. aucun écran regardé | corrigé : `npm run voir` sur le devis, capture lue (ci-dessus) |
| ce qu'elle n'a pas pu vérifier | les suites (interdites à la revue) ; le taux de la ligne désignée n'est pas revérifié au serveur ; les liens de prestations de la ligne remplie | les suites sont jouées (chiffres ci-dessus). Le taux : la ligne remplie reçoit le taux demandé (`tauxTva` de la feuille, dans `valeurs`), donc un écran vieilli ne peut pas mettre la main d'œuvre dans une autre TVA que celle où il a appuyé ; au pire elle change de rang. Les liens : détachés au remplissage (`tx.delete(lignesPrixPrestations)` dans `insererLigne`) |

## La mesure

- trouvé par la revue : 7
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Qui | Quoi |
|---|---|
| lui | son « oui » pour la batterie (niveau 3), puis son go pour `main` |
| lui | une ligne DÉPLACÉE (appui long, « Déplacer ») ou GLISSÉE dans une TVA qui vient d'être ajoutée se range sous sa ligne vide. Doit-elle aussi prendre la place de la ligne vide ? |
