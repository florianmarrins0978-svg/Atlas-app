# Refaire la planche « La porte de vos clients »

`appli/soignee/porte-vos-clients.html` : sa demande du 7 décembre 2026, après
la refonte complète de l'accueil (`accueil-refonte.html`), qu'il n'a pas
retenue : *« garde-moi la page comme aujourd'hui et modifie-moi juste la porte
d'entrée pour nos clients. Propose-moi plusieurs styles […] en doré. »*

Posée sur le vrai accueil figé (le même JSON que
`../accueil-professionnel/figer.mjs`). Seul `a[href="/clients"]` change, à sa
place : même hauteur de cible (44 px), mêmes marges, « Créer un devis » ne
bouge pas d'un pixel dans les quatre (mesuré).

```bash
node appli/scripts/porte-vos-clients/composer.mjs /tmp/fige.json "$PWD/appli/soignee/porte-vos-clients.html"
node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/porte-vos-clients.html" /tmp 'button[data-va="b"]=>b' '.pv-bascule=>b'
```

| | la porte | ses couleurs |
|---|---|---|
| A | pastille au trait doré, client, mot, chevron | `--atlas-or` |
| B | pastille pleine | la carte ambre des réponses du client (`carteAmbreFond`, `carteAmbreTexte`) |
| C | rond d'or plein, le client dedans, puis le mot | `--atlas-or`, le dessin en `--atlas-card` comme l'assistant sur son vert |
| D | toute la largeur, entre deux filets dorés | `--atlas-or` voilé à 45 % |
| E | **sans le titre « Vos chantiers »** : la pastille de A monte sur la ligne de l'assistant | `--atlas-or` |
| F | **sans le titre** : la porte en grand, rond d'or et mot, jusqu'à l'assistant | `--atlas-or` |

E et F répondent à sa seconde demande du même soir : *« une case où il n'y a
pas le mot vos chantiers en gros en haut, et du coup agence-moi la page avec
vos clients différemment »*. Là, « Créer un devis » monte (le titre part) :
c'est voulu. Les classes de l'écran figé se changent (`items-start` en
`items-center`, la marge de l'assistant retirée), elles ne s'écrasent pas.

« Voir en Nuit » pose les couleurs de Nuit (lues par `../accueil-refonte/jetons.ts`)
sur la RACINE, comme `layout.tsx` : `--ink` se résout sur `:root`, et une
charte posée plus bas laissait « Créer un devis » noir sur noir, un défaut de
la planche, pas de l'appli.

**Aujourd'hui et À encaisser, sur E et F seulement.** Sa question du soir,
*« est-ce qu'on peut pas rajouter autre chose ? »*, puis son « oui » au
conseil : les chantiers du jour et le total des factures non payées. Ils se
glissent juste avant « En cours » (rien ne bouge au-dessus) et en prennent le
dessin : le titre de section, puis la ligne d'un chantier (nom en serif,
adresse, « Ce matin » en or). Le montant prend la place du compte, et la ligne
entière mène à Non payées (`/termines/non-payees`). Les titres forcent la
police du corps : un `h2` de l'appli prend la serif. Données de démonstration,
le jeu figé n'ayant ni planning ni facture.

Le chevron des variantes est dessiné (SVG), et non le caractère « › » : à
porter dans `EcranChantiers.tsx`, il quitterait la liste d'exceptions de
`scripts/test-aucune-fleche.ts`.
