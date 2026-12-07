# La franchise de TVA : la A codée

**6 décembre 2026.** Sa question : *« si on est en franchise de TVA, normalement
ça doit être des prix hors taxe qui partent, c'est ça ? »*. Puis son choix, la A
de la planche, corrigée par la recherche, et : *« Si ça y est tu peux coder »*.

Planche : https://florianmarrins0978-svg.github.io/Atlas-app/soignee/franchise-de-tva.html
La loi : `docs/franchise-tva-ce-que-dit-la-loi.md`

## En une ligne

**En franchise, plus aucune TVA ne part** : ni à l'écran, ni sur le papier, ni
dans les totaux. **Sur `main` le 7 décembre 2026**, batterie verte.

## Ce qui change, point par point

| Point | Verdict | Où |
|---|---|---|
| Un devis, une facture, un contrat qui naît en franchise | sans TVA, à la source (taux zéro en base) | `src/lib/franchise-tva.ts` (`sansTva`), `devis.ts`, `factures.ts`, `contrats-entretien.ts` |
| Ses prix par catégorie (10 %, 20 %) | gardés dans ses réglages : ils reviennent s'il sort de la franchise | `lignesDeLaPiece` |
| Il passe en franchise, ou en sort | les factures et contrats en préparation suivent ; les devis en préparation se refont à l'ouverture | `src/server/repositories/pieces-sans-tva.ts` (`suivreLeRegime`) |
| Une facture partie | ne bouge pas | |
| Une facture en franchise qui porterait encore une TVA | l'envoi s'arrête, la remet sans TVA, et lui dit de relire le total | `FactureAvecTvaEnFranchiseError` |
| Ce qui était en préparation avant | remis sans TVA, une fois, entreprise par entreprise | `drizzle/0215_franchise_sans_tva.sql` |
| Écrans du devis, de la facture, des travaux en plus, du contrat | « TVA non applicable, art. 293 B du CGI » à 0,00 €, « Total à payer », plus de bouton « Ajouter une TVA » | les écrans de `src/app/` |
| Pages que le client ouvre (devis, contrat) | la phrase à la place de « 0 € de TVA à 0 % », « Total à payer » | `src/app/devis/[jeton]`, `src/app/contrat/[jeton]` |
| Le papier du devis, de la facture, de l'avoir, du contrat | plus de colonnes « TVA % » ni « TOTAL TTC » ; « P.U. HT », « TOTAL HT », « Total HT » et la phrase de la loi restent ; « Total à payer » | `document-commun.ts` (`sansColonnesDeTva`) |
| Plus de « TTC » nulle part en franchise | mensualités du contrat, main d'œuvre de la facture, avoir | `contrat-pdf.ts`, `facture-pdf.ts`, `avoir-pdf.ts` |
| La phrase sous le bouton d'envoi | « elle ne se modifie plus. » (elle disait « elle entre dans votre TVA ») | `FactureClient.tsx` |
| Une entreprise assujettie, une sous-traitance | **inchangées** | éprouvé |

## Fait autrement que prévu, et pourquoi

| | Pourquoi |
|---|---|
| **Les écrans du contrat et des travaux en plus** ont été faits aussi, alors que la planche ne montrait que le devis et la facture | les deux écrivaient « 0 € de TVA à 0 % » et « Total TTC » sur une pièce qui n'en porte plus ; les laisser aurait montré deux règles pour une |
| **La phrase de 2027 à l'écran est courte** : « TVA non applicable, art. L. 233-3 du CIBS » ; le papier garde la phrase entière | la phrase entière fait deux lignes sur une ligne de total ; le papier, lui, porte la mention que la loi demande |
| **La migration 0215** n'était pas dans la planche | sans elle, les factures déjà en préparation d'un compte en franchise partaient encore avec 20 % |

## Ce qui a été dit et qui était faux

- **Le dépôt disait que la franchise retirait la TVA** (`appli/soignee/franchise-plafond.html`, un commentaire de l'écran de la facture). C'était faux jusqu'à ce lot : seule la mention s'imprimait, sous une TVA à 20 %. Corrigé.
- **Mon propre code avait un défaut, trouvé par la suite base** : un devis en préparation passé en franchise gardait « 20 % » écrit sur l'en-tête, avec des totaux à zéro. Le taux décidé n'était écrit qu'à la création, pas en refaisant le brouillon. Corrigé dans `getOuCreerDevisBrouillon` (`devis.ts`).
- **`docs/QUESTIONS.md` écrivait « Atlas le fait déjà »** pour la franchise. C'était faux ; corrigé le 7 décembre sur son accord (question 31), avec la sous-traitance qu'il disait impossible alors qu'elle se fait depuis le 3 octobre.

## Les épreuves

| Contrôle | Résultat |
|---|---|
| `scripts/test-papier-franchise.ts` (sans base) | **rouge sur l'ancien code (3 cas sur 5)**, vert sur le nouveau (5 sur 5) |
| Les 29 suites du papier existantes, sans base | 29 vertes |
| Types, lint, tirets, couches, code mort, pansements, mention de la franchise | verts |
| Le papier regardé en image (devis, facture, facture 2027, avoir, contrat, facture assujettie) | conforme à la A |
| `scripts/test-franchise-sans-tva-db.ts` | **rouge sur l'ancien code (9 cas sur 11)** ; sur le nouveau, 2 rouges (le devis en préparation, voir plus haut), puis 11 sur 11 après correction |
| `scripts/test-migration-0215-base-habitee.ts` | 10 sur 10 |
| Les suites base voisines (sous-traitance, contrats, plafond, TVA par taux, mairie, documents en règle, rôles, facture d'exemple, numéro de TVA, achats) | 11 vertes |
| Les écrans regardés dans l'appli, à 390 px (facture, devis, travaux en plus, contrat, page du devis du client) | conformes à la A ; la phrase de la loi passe sur deux lignes à cette largeur |
| La batterie (niveau 3, l'argent), lancée à 0 h 49 | 229/229 suites navigateur, connexion derrière un proxy, **658/659 suites base** |
| La seule rouge : `test-fermeture-compte-db.ts` | **un défaut d'horloge de la suite, pas de ce lot** : elle date le règlement en UTC et la facture à Paris ; entre minuit et une heure, deux jours différents. Prouvé sur les fonctions pures (refusé à 23 h 55 UTC, accepté à 0 h 55). Rejouée ensuite : verte |
| Les 659 suites base rejouées (`verifier-ce-qui-a-bouge.ts`) | **659/659** |

## Ce qui reste ouvert, et qui tranche

| | Qui |
|---|---|
| Corriger l'horloge de `test-fermeture-compte-db.ts` (dans la suite seule, `TODO.md`) | une session, lot à part |
| **Les factures déjà parties à 20 % en franchise** : la TVA écrite y est due ; seul un avoir la corrige | son comptable, compte par compte |
| **Un contrat signé à 20 % avant la franchise** : ses passages partent désormais au prix HT, moins cher que ce qui a été annoncé | lui : reprendre le contrat, ou non |
| Terminés, « prévu TTC » d'un passage ou d'un devis d'avant la franchise : compte encore la TVA (affichage seulement) | à coder plus tard |
| Une facture en sous-traitance d'avant la franchise garde la mention de la sous-traitance | cas rare, à trancher s'il arrive |
| Ajouter « HT ou TTC en franchise ? » à `docs/QUESTIONS.md` | lui : un « oui » |
