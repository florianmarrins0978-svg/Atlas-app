# Planches : sa référence sur la ligne, et la facture en cases

*28 décembre 2026. Deux planches sur les vrais écrans figés, publiées sur `main` ; le code qu'elles proposent attend son choix. Le devis en cases qu'elles montrent est celui des lots 1 à 3 (branche `claude/pensive-noether-enq6ik`), pas encore sur `main`.*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Une ligne tapée ne peut pas porter de référence | **vrai** | la référence ne vient que d'un prix fournisseur choisi sous la ligne (`ceQueLAchatLaisse`, `src/lib/prix-achat.ts:143`, branche) ; l'écran du devis ne la montre nulle part (`git grep -n "reference" -- "src/app/chantiers/[id]/devis-complet/"` : aucune lecture) |
| Le tableau tout prêt de l'appli n'a pas de colonne Réf. | **vrai** | `COLONNES_DE_L_APPLI`, `formeDeLAppli`, `src/lib/tableau-en-cases.ts:300` (branche) ; la colonne vient de sa photo, ou d'« Ajouter une colonne » sur « Votre tableau » |
| La planche de la référence | **faite** | `appli/soignee/sa-reference-sur-la-ligne.html` : « Aujourd'hui », A (une case Réf. sur chaque ligne, faite de la rangée Qté de l'écran), B (la référence sous la ligne, qui devient sa case quand on la touche), puis la vraie page de son client avant et après |
| La facture garde la forme Cause quand le devis est en cases | **vrai** | `repriseParLaFacture`, `src/lib/reglages-du-papier.ts` (branche) : « La même chose pour la facture » prend tout sauf la forme |
| La planche de la facture en cases | **faite** | `appli/soignee/la-facture-en-cases.html` : « Aujourd'hui », A (la facture prend le tableau du devis), B (elle a le sien), chacune avec ses onglets Devis et Facture |
| L'écran dit « Le devis et la facture sont pareils » alors que leurs pages diffèrent | **vrai**, trouvé en figeant | `factureCommeLeDevis` ignore la forme (`src/lib/reglages-du-papier.ts`, branche) ; montré tel quel dans « Aujourd'hui » ; la correction dépend de A ou B |

## La demande

> C'est bien par contre si la réf il y a un numéro comment on fait ?

Sa question du 27 décembre sur la planche du devis repris, puis *« Eh bien, fais ce que tu n'as pas fait. »* : les deux points que le lot du tableau en cases laissait à dessiner d'abord (`docs/lot-tableau-en-cases.md`, « Ce qui reste ouvert »).

## Ce qui est vrai, ce qui est inventé

Chaque état est un vrai écran, figé sur la base de démonstration par `appli/scripts/reference-sur-la-ligne/figer.mjs` et `appli/scripts/facture-en-cases/figer.mjs` : le devis de « Pose de clôture » tapé ligne à ligne, le prix du fournisseur choisi sous la ligne comme il le fait, la page de son client ouverte par « Aperçu du PDF » ; « L'allure de mes devis », son tableau validé par « Valider le devis ». Inventés : le fournisseur « Négoce du Valois », son poteau à 18,40 € HT et sa référence PG-150, la référence CL-25R écrite en base pour la page « après », une marge de 1,30 sur le matériel (la démo n'en a pas, et sans elle le prix d'un fournisseur ne se pose pas), et la colonne Réf. posée en tête du tableau de la démo, comme la lecture la rend d'un devis qui en a une. Ajouté à la main : les cases A et B, la carte « Le tableau » de la facture, et l'aperçu de la facture, qui est celui que l'appli dessine pour le devis en cases, aux mots d'une facture (« Échéance », « Date des travaux », « Acompte », « Net à payer »).

## Les contrôles

- `node appli/scripts/reference-sur-la-ligne/parcourir.mjs` : les cinq étapes ; 14, 14, 14, 12 et 12 boutons touchés un à un ; la case A tapée ; la mention B touchée, tapée, validée, vidée, et celle du fournisseur rouverte avec PG-150 ; « muets : 0 | erreurs : aucune ». Hors d'atteinte : le « Annuler » d'une ligne retirée, caché sous la feuille du devis dans l'appli aussi.
- `node appli/scripts/facture-en-cases/parcourir.mjs` : les trois étapes, les onglets Devis et Facture dans chacune, 40 à 43 boutons touchés par état, six états ; « muets : 0 | erreurs : aucune », aucun bouton couvert.
- `appli/scripts/_toucher-tout.mjs`, la fonction qui touche chaque bouton, partagée par les deux parcours : vue rouge sur une planche altérée d'un bouton sans mot (« muets: ["aujourdhui : "] »).
- `npm run niveau` : niveau 1, « rien qui s'exécute », relire le rendu suffit.
- `npx tsx scripts/<nom>.ts`, tous code 0 : `test-assembler-site` (« Le site de cause.fr est complet. »), `test-pages-servies-reprise` (0 échec), `test-aucune-fleche`, `test-nom-cause`, `test-garde-tirets`, `test-todo-sans-titre-menteur`, `test-toujours-un-retour` (558 écrans), `test-une-seule-recherche` (0 échec) ; `scripts/garde-tirets.mjs` et `scripts/garde-doublons.mjs` sur les dix fichiers écrits : rien de relevé.
- Les écrans regardés : la case A tapée, la mention B tapée, la page avant et après (PG-150 et CL-25R dans la colonne Réf.), la facture A et B au téléphone.

## Ce que le lot a supprimé

Dans les deux parcours, la boucle qui touchait chaque bouton, écrite deux fois : `appli/scripts/_toucher-tout.mjs` la porte une fois. Rien d'autre : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| La référence : A (une case Réf.) ou B (sous la ligne) | lui |
| La facture en cases : A (le tableau du devis) ou B (le sien) | lui |
| Le mot « pareils » quand le devis est en cases et la facture non : se corrige avec son choix (A le rend vrai ; B demande de comparer la forme) | la session, après son choix |

## La mesure

- trouvé par la revue : 0 (lot de niveau 1, sans revue)
- trouvé par le patron après livraison : 0
