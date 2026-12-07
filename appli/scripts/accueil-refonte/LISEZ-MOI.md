# Refaire la planche « Vos chantiers, refait en entier »

`appli/soignee/accueil-refonte.html` propose un accueil **entièrement
redessiné** : sa demande du 7 décembre 2026, après le refus de la première
planche (`accueil-professionnel.html`, qui ne changeait que l'habillage du même
écran). Rien n'est codé dans `src/`.

```bash
# l'écran figé de la base de démonstration (voir ../accueil-professionnel/LISEZ-MOI.md)
node appli/scripts/accueil-refonte/composer.mjs /tmp/fige.json "$PWD/appli/soignee/accueil-refonte.html"
node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/accueil-refonte.html" /tmp '.nv-autres=>proposition-deplie' '[data-vu]=>proposition-deplie'
```

Trois onglets : la proposition, la même en Nuit (les couleurs viennent de
`variablesCharte`, lues par `jetons.ts`), et l'écran d'aujourd'hui figé.

## Ce que la recherche a donné

| Ce qui se fait | Où on l'a lu | Ce que l'écran en reprend |
|---|---|---|
| L'accueil ouvre sur ce qui attend un geste, chaque ligne avec son action (devis acceptés à transformer, travaux à facturer, factures en retard) | [Jobber, l'écran d'accueil](https://help.getjobber.com/en/articles/home-in-the-jobber-app/), [sa refonte](https://productupdates.getjobber.com/71700-the-new-home-design-is-here-to-stay) | le tableau « À faire », un bouton par ligne |
| Trier par ce qui doit se passer ensuite, une boîte prioritaire en tête | [Linear, Priority inbox](https://linear.app/changelog/2026-09-03-priority-inbox), [Linear mobile](https://linear.app/mobile) | « À faire » au-dessus de « En cours » |
| Une action principale, en haut, et l'état de chaque dossier lisible d'un coup d'œil | [Toptal, tableaux de bord mobiles](https://www.toptal.com/designers/dashboard-design/mobile-dashboard-ui), [Software Advice, applis de terrain](https://www.softwareadvice.com/resources/field-service-management-mobile-apps-features-benefits/) | « Créer un devis » sous le titre ; la réglette |
| Un accueil fait de blocs cohérents plutôt que de cartes disparates | [Qonto, refonte de l'appli](https://www.presse-citron.net/la-neobanque-francaise-qonto-fait-peau-neuve-place-a-la-maturite/) | deux tableaux blancs au même dessin |

`mobbin.com` et `qonto.com` sont refusés par le réseau de cet environnement :
leurs pages n'ont été lues qu'à travers les résultats de recherche.

## Les choix, et pourquoi

- **La réglette** : Devis, Envoyé, Planifié, Facturé, les mots de
  `statutLabel` (`src/lib/chantier-etat.ts`). L'aimant se pose au milieu de la
  colonne de sa phase, d'après le statut, jamais à la main ; la ligne d'état dit
  le pas (brouillon, à vérifier, vérifié). Une correction demandée suppose un
  devis parti : « Envoyé ».
- **L'or de la ligne d'état reste**, à 2,9 de contraste : sa décision du
  6 septembre 2026 (`ListeChantiers.tsx`). Le reste du texte secondaire passe à
  l'encre douce.
- **La barre du bas** prend des icônes et des libellés de 11 px (8,5 aujourd'hui).
  Elle est commune à tous les écrans : la retenir, c'est la changer partout.
- **Les devis en attente gardent « J'ai vu »** et leur titre de l'appli, « Devis
  en attente depuis 134 jours ». Une première version écrivait « 134 jours sans
  devis » : faux, le devis existe, il n'est pas parti. La relecture indépendante
  l'a vu, avec cinq autres défauts, tous corrigés.
- **Les titres quittent la serif** pour la police du système, celle de la charte
  Brume moderne (`chartes.ts`).
