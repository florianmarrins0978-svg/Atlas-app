# La barre du bas en lettre A gras, l'onglet « Outils » : verdict du lot

7 et 8 décembre 2026. Ta remarque : *« le bandeau du menu du bas ne correspond pas à la typographie de l'application »*. Ta planche, puis ta réponse : *« code la A en gras, et à la place de Paysage écris Outils ; vérifie partout où il faut changer ça, sur le site, la visite guidée »*.

## En bref

| | |
|---|---|
| **La barre** | codée comme la A en gras de la planche. **Sur `main` le 8 décembre** |
| **« Outils »** | dans l'appli, l'aide de l'assistant, le site, la visite guidée, les démonstrations, les films et les images |
| **Batterie** | jouée sur ton « oui ». Un seul rouge venait du lot, et c'était un contrôle, pas l'appli |
| **Ce que j'attends de toi** | rien. Le micro : tu as choisi « comme aujourd'hui » sur sa planche (https://florianmarrins0978-svg.github.io/Atlas-app/soignee/micro-en-vue.html) |

## Point par point

| Ta demande | Verdict | Le fichier |
|---|---|---|
| La lettre A en gras | fait : 13 px, 600 au repos, 700 pour l'onglet où tu es, sans capitales ni écart. Avant : 8,5 px en capitales, le plus petit texte de l'appli | `src/components/atlas/AtlasBottomNav.tsx` |
| La même lettre sur ordinateur | fait : l'ordinateur posait 12 px, retiré | `src/app/globals.css` |
| « Outils » à la place de « Paysage » | fait dans la barre, en titre de l'écran (« Paysage » au-dessus, petit), dans ses sous-écrans (« Retour à Outils ») et sur la fiche de sécurité | `src/app/paysage/` |
| L'aide de l'assistant | fait : ses fiches disent « Outils » dans la barre du bas | `src/lib/fiches-mode-emploi/` |
| Le site | fait : la phrase de la page Outils, les démonstrations recompilées, les treize films de la page Outils retournés | `appli/vente/` |
| La visite guidée | fait : ses écrans figés gardent tout, seule leur barre est reprise ; parcourue sans défaut | `appli/visite-guidee.html` |
| Les images et les films de l'accueil du site | fait le 8 décembre, sans les retourner : la barre neuve est posée au cadrage de chaque image | `appli/scripts/barre-du-bas-les-mots/LISEZ-MOI.md` |

## Ce que j'ai décidé, et pourquoi

| | |
|---|---|
| **L'adresse reste `/paysage`** | personne ne la lit, et des liens gardés l'emploient ; la changer demandait une redirection pour rien |
| **Les images de l'accueil, sans les retourner** | leurs outils du 7 novembre ne sont pas dans le dépôt. La barre d'avant, rendue par l'appli, retombe sur chaque image d'origine à moins d'un niveau de gris : elle sert de mire, et la neuve se pose au même cadrage, zoom et voile compris |
| **Ce qui garde le mot « paysage »** | l'option payante « les outils de paysage » (conditions publiées, facturation), le barème « Paysage » des déplacements (la convention MSA), et le mot-clé des fiches d'aide, pour qu'une ancienne habitude trouve encore |
| **Ce qui garde l'ancienne barre** | les planches déjà montrées (elles racontent le chemin), et six images de vieilles pages de brouillon qu'aucune page en ligne ne montre |
| **La place, mesurée à 360 px** | « Chantiers », onglet courant, prend 62 px pour une part de 66,4. Ça tient, de peu : un onglet de plus ne tiendrait pas à cette taille |

## Ce qui s'est révélé en route

- **La barre neuve est plus haute** (51 px au lieu de 48). Les écrans figés publiaient encore 48 : la barre mordait de trois pixels sur la fin du contenu, et le film des dossiers l'a refusé. La hauteur est reprise avec les onglets.
- **Le rouge de la batterie venu du lot n'était pas l'appli.** Le contrôle du micro de dictée appuyait au centre du bouton « Envoyer », sur son mot, sous le disque. Sur un écran de 664 px, la barre plus haute recouvre ce point d'un pixel : le navigateur des tests faisait défiler, son second appui arrivait après la première seconde, et la note partait. Ton doigt retombe sur le disque, qui reste visible, et la protection contre le double appui tient. Le contrôle appuie maintenant où tombe le doigt : vert deux fois, et rouge dès que l'appui vient en retard.

## La batterie

| | |
|---|---|
| **Le 8 décembre, sur le lot** | types, lint, construction, mémoire, connexion derrière un proxy : verts. Suites base : 664 sur 665. Suites navigateur : 232 sur 233 |
| **Les deux rouges** | « une seule barre de recherche » : déjà rouge sur `main`, sans ce lot. Le micro de dictée : venu du lot, corrigé dans le contrôle (au-dessus) |
| **Après la fusion de `main`** | types, lint : verts. Suites base : 666 sur 667, le même rouge. Suites navigateur : 118 sur 118. Connexion : verte. Le rouge comparé sur la nouvelle base de `main` : même sort des deux côtés |

## Ce qui reste ouvert

| | Qui |
|---|---|
| Sur un écran de 664 px (Safari avec ses barres, un iPhone SE), le micro d'un chantier neuf arrive à moitié sous la barre (31 px sur 80, 27 avant). **J'avais écrit « sur un iPhone » : c'était faux.** Mesuré le 8 décembre, sur ton iPhone, appli installée, il est entier. Sur la planche « Le micro, toujours en vue », tu as choisi : **comme aujourd'hui** | tranché |
| « Une seule barre de recherche » rouge sur `main` : quatre planches d'une autre session (`ajouter-au-jour.html`, `duree-*.html`) | la session de ces planches, ou une autre |
| Les polices : ici Inter, chez toi San Francisco. La barre n'a pas été regardée sur ton iPhone | à regarder sur ton espace |
