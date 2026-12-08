# Le zoom à deux doigts sur l'aperçu des PDF

**7 décembre 2026.** Sa capture de « Voir un exemple » : *« Dans voir un
exemple je peux pas zoomer »*. Puis *« Fais-moi une planche d'abord »*, *« sur
le PDF aussi, pareil »*, *« partout où il y a des factures ou des devis ou des
PDF »*, et sa précision : *« dans l'aperçu, hein, seulement. Ou sur le PDF »*.

Planche : https://florianmarrins0978-svg.github.io/Atlas-app/soignee/zoom-sur-la-facture.html

## En une ligne

**Tous les PDF de l'appli s'agrandissent à deux doigts**, jusqu'à quatre fois ;
l'en-tête et la barre du bas gardent leur taille. Les écrans où il rédige ne
s'agrandissent pas. **Sur `main` le 8 décembre 2026**, avec la case patron,
après leur batterie commune (`docs/lot-case-patron.md`).

## Ce qui change, point par point

| Point | Verdict | Où |
|---|---|---|
| « Voir un exemple » | deux doigts agrandissent la page seule, en gardant sous les doigts le point touché | `src/app/documents/pdf/VisionneusePdf.tsx` |
| Les autres PDF : devis (« Aperçu du PDF »), factures, avoirs, contrats, fiches, ce que « Ouvrir » affiche sur la fiche client, les pages envoyées au client | même geste : ils passent tous par la même visionneuse | `VisionneusePdf.tsx` |
| Un doigt sur la page agrandie | la fait glisser, de côté et en hauteur, comme le téléphone | `src/components/atlas/ZoomDuDocument.tsx` |
| Deux touches rapides | agrandissent ou ramènent ; pas sur l'aperçu d'un devis en préparation, où toucher une ligne la choisit | `ZoomDuDocument.tsx` (`doubleToucher`) |
| « Page entière » | paraît dès que la page est agrandie, la ramène | `ZoomDuDocument.tsx` |
| Le texte agrandi | reste net : la page se repeint à la taille posée | `src/lib/zoom-du-document.ts` (`definitionDeLaToile`) |
| Ctrl et la molette, sur l'ordinateur | même chose | `ZoomDuDocument.tsx` |
| Les écrans où il rédige un devis ou une facture | **inchangés**, à sa demande | |

## Ce qui a été fait autrement, et pourquoi

| Choix | Ce qu'il évite |
|---|---|
| le zoom du navigateur reste interdit, un composant agrandit le document seul | rendu, il ferait grandir l'en-tête et la barre du bas avec la page, et Safari zoomerait à chaque champ touché |
| la page se repeint, plafonnée à 8 millions de points | sans repeindre, le texte agrandi est flou ; au delà du plafond, un iPhone refuse la page et l'affiche blanche |

## Corrigé en route, noir sur blanc

- **Ma première version agrandissait aussi les écrans de rédaction** du devis
  et de la facture : j'avais lu « partout » au pied de la lettre. Sa précision
  les a retirés avant toute livraison ; ils sont revenus tels qu'ils sont sur
  `main`, et ce qui ne servait qu'à eux est parti avec.
- **Un défaut trouvé en chemin** : sur l'aperçu d'un devis en préparation,
  « Page entière » couvrait la barre « Nouvelle page » d'une ligne choisie. Il
  s'efface maintenant devant elle (`laisserLaPlace`).

## Les chiffres

| Contrôle | Résultat |
|---|---|
| `test-zoom-du-document` (les règles, sans base) | 8 / 8, vu rouge sur des règles cassées exprès |
| `test-zoom-du-document-e2e` (le pincement joué à deux points de contact) | 6 / 6 à son premier passage, dans la batterie commune |
| batterie commune de la session « 6 », suites navigateur | 232 / 232 |
| connexion derrière un proxy | verte |
| suites base | 663 / 664 ; le rouge restant (`test-une-seule-recherche`, planches d'une autre session) est aussi rouge sur `main` |

Chiffres de la batterie : `docs/lot-case-patron.md`. Après la fusion de
`main` du 8 décembre, la rencontre rejouée : base 666 / 667 (le même rouge),
navigateur 118 / 118, `test-zoom-du-document-e2e` 6 / 6 encore.

## Ce qui reste

| Quoi | Qui |
|---|---|
| ~~regarder l'aperçu pincé dans l'appli~~ regardé le 8 décembre sur ton « oui » : la facture d'exemple grandit, le texte reste net, « Page entière » apparaît ; le titre de l'écran défile avec la page | fait |
| ~~pousser sur `main`~~ | fait le 8 décembre |
| l'essayer sur ton téléphone | toi |

`ARCHITECTURE.md` §655.
