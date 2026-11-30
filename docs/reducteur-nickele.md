# Le réducteur nickelé dans la nourrice en 3D : le retour

*30 novembre 2026. Ta demande du 29, avec quatre photos : « isole l'objet, et utilise-le pour l'ajouter à la nourrice d'arrosage à la place du réducteur de pression noir, c'est celui-là qu'on utilise par défaut. Mets-le en réaliste. » Puis, le 30 : « tu peux le nommer réducteur de pression PN15 en 3/4 de pouce ». Et ton oui : « J'ai vu la planche et elle me va. »*

**La planche :** `appli/arrosage-nourrice-3d-reducteur.html`
<https://florianmarrins0978-svg.github.io/Atlas-app/arrosage-nourrice-3d-reducteur.html>

**Dans l'appli depuis le 30 novembre** : l'écran du plan, le PDF, la page des outils du site et la liste des pièces montrent ta pièce. Le noir n'existe plus.

## Le verdict, point par point

| Ce que tu demandais | Verdict | Où le lire |
|---|---|---|
| Isoler l'objet | **fait** : tes quatre photos détourées | `appli/arrosage-photos/regulateur-ff34-*.png` |
| Le poser dans la nourrice à la place du noir | **fait, dans l'appli** : la 3D de l'écran du plan, de 1 à 6 voies, et la page des outils du site | `appli/nourrice-3d/pieces/vanne-regulateur.js` |
| Celui qu'on utilise par défaut | **fait et écrit dans tes règles** | `.claude/rules/arrosage.md` |
| En réaliste | **fait** : nickel grenu de fonderie, laiton nu, capuchon cannelé, vrais filets, flèche et marquages moulés | `appli/nourrice-3d/matieres.js` |
| Son nom | **fait** : « Réducteur de pression PN15 3/4" » au catalogue, et partout où l'ancien nom était recopié | `src/lib/arrosage/catalogue.js` |
| Sa photo dans la liste des pièces | **fait** : ta photo de profil, côté « 3/4 » et « PN15 » | `src/lib/arrosage/photos.ts` |
| Le dessin de secours (sans 3D) | **fait** : ta photo, redressée par ses deux bouches | `src/lib/arrosage/nourrice-eclatee.ts` |
| Les photos de la nourrice du PDF | **refaites** : les 27 | `public/arrosage-photos/nourrice-3d/` |

## Le défaut de la scène 3D : corrigé

Sur certains cadrages, la 3D redessinait sans fin, l'image immobile : un téléphone qui chauffe tant que l'écran du plan reste ouvert, et une image floue sur un appareil lent. **Corrigé à la racine** : la scène regarde elle-même si la vue a bougé, au lieu de croire ce que lui disent les commandes de three. Test rouge d'abord, sur ton cadrage (3 voies dont 1, éclatée, de face puis de biais) : **7 images en trois secondes au repos, zéro depuis**.

## Ce qui a été fait autrement, et pourquoi

1. **Le bouton « Noir » est retiré de la planche** : il n'a plus de pièce à montrer. L'en-tête de la planche le dit.
2. **La pièce garde la clé du noir** (`regulateur-ff34`) : des dossiers enregistrés la portent.
3. **Le dessin de secours la montre plus courte** que le noir : 34 au lieu de 44, à l'échelle de la vanne de purge (ses 62 mm contre 131 pour le noir).
4. **L'ancienne photo reste pour les planches d'avant**, figées avec elle ; l'appli ne la sert plus (sa copie sous `public/` est supprimée).
5. **Le script qui mesure les photos ne tournait pas ici** (il cherchait un navigateur absent) : corrigé.
6. **Un contrôle du calcul confondait ta pièce avec l'ancienne ligne générique** « Réducteur de pression », qu'il interdit : il vise maintenant une ligne qui n'est pas la tienne.

## Les contrôles

| | |
|---|---|
| la planche, 42 nourrices (1 à 6 voies, 1 à toutes en goutte-à-goutte), montées et éclatées | vissages justes, pire écart à l'axe 0,00002 mm, aucune erreur |
| la pièce seule, son nom, sans bouton « Noir » | vérifiés |
| l'écran du plan (la démonstration du site, compilée depuis l'appli) | la pièce 12 sur la voie de goutte-à-goutte, son nom, sa photo dans « Changer la pièce » |
| les suites de l'arrosage à la main | vertes |
| la batterie | voir plus bas |

Pas éprouvé : un iPhone (rendu logiciel ici).

## La batterie

Jouée le 30 novembre 2026 sur ton oui, niveau 3.

| | |
|---|---|
| types, style, mémoire, construction, connexion derrière un proxy | verts |
| suites base | **631 sur 632** : le rouge (`test-garde-fusion-main`) venait de ce lot, quatre vieux tirets entrés avec le nom (« Buse X — Rain Bird » dans les copies figées des planches) ; accordés au catalogue (« Buse X (Rain Bird) »), rejoué vert, 70 sur 70 |
| suites navigateur | **217 sur 219** : `test-anneau-dictee-e2e` vert au second passage, sur `main` comme ici ; `test-poser-une-date-e2e` (la fin de mois) rouge pareil sur `main`, pas ce lot |
| le garde-fou de `main` | fusion ouverte, sans rouge nouveau |

Hors batterie : `verifier-maquette-arrosage-plan` est rouge sur `main` aussi (la planche `arrosage-plan.html` n'a plus le dessin qu'il cherche), pas ce lot.

## Ce qui reste ouvert

| | Qui |
|---|---|
| ~~Les 32 mm sur plats du corps, au pied à coulisse~~ mesurés par toi le 30 novembre : 32 mm, la pièce ne change pas | fait |
| La branche de l'arrosage (`claude/laughing-wright-xxntzg`) se fusionnera avec deux conflits à résoudre : `CHANGELOG.md` et les quatre copies figées du calcul des planches (`appli/arrosage-*-calcul.js`). Aucun sur la scène 3D | la session qui la livrera |
