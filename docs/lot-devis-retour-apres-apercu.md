# Le devis revient de l'aperçu tel que tu l'as laissé

16 décembre 2026. Ta remarque : *« Quand je clique sur aperçu et que je
reviens en arrière, le gras souligné du devis a disparu. Pareil, une batterie
de tests pour ça, que tu vérifies et corriges à chaque étape. »*

## Le verdict, point par point

| Ta demande | Verdict | Où |
|---|---|---|
| Le gras souligné disparaît au retour de l'aperçu | **Reproduit, puis corrigé à la racine** | `src/server/le-chantier-a-change.ts` (renommé le même jour, voir le lot de la facture) |
| Ce que le défaut faisait aussi | **Corrigé avec** : le gras effacé en base au geste suivant, un prix ou une ligne de la visite absents au retour, un saut de page retiré dans l'aperçu qui revenait | même endroit |
| Une batterie de tests | **Faite** : une suite au doigt de 6 cas, et une règle qui refuse la prochaine écriture du devis qui l'oublierait | liste plus bas |

## Ce qui se passait

Au retour, l'appli ressortait ton devis **tel qu'il était au moment où tu
l'avais ouvert**, et non tel que tu l'avais laissé. Aucune de tes saisies ne
lui disait « le devis a changé » : vingt-deux sur vingt-cinq ne le faisaient
pas.

Le plus grave n'était pas l'écran. **Le geste suivant réécrivait en base ce que
l'écran montrait.** Mesuré sur ton cas : le gras était bien enregistré avant
l'aperçu ; au retour, tu touches la description puis le prix, et le gras
était effacé pour de bon.

Même chose, trouvée en testant :

| Pendant la visite | Au retour, avant |
|---|---|
| un prix changé | l'ancien prix affiché |
| une ligne ajoutée | la ligne absente de l'écran (la base l'avait) |
| un saut de page posé dans l'aperçu | absent de l'écran du devis |
| un saut de page retiré dans l'aperçu | encore affiché, et sa croix le **remettait** |

**Une piste pour ta ligne perdue de ce matin** (la TVA à 10 %) : si tu étais
passé par l'aperçu entre l'écriture de la ligne et la TVA, c'est exactement ce
défaut. Il est corrigé ; je ne peux pas l'affirmer sans tes gestes.

## La correction

Un seul endroit : chaque saisie du devis, et chaque geste de mise en page de
l'aperçu, dit maintenant « le devis a changé ». Au retour, l'appli relit ton
devis. Rien ne bouge pendant que tu écris.

## Une erreur du 9 décembre, corrigée ici

Le 9 décembre, pour ta panne « aperçu puis retour, mes anciennes lignes sont
revenues », une session avait écrit que **cette cause était écartée**, parce que
son test passait. **C'était faux.** Son test passait pour une raison sans
rapport : il retirait une ligne juste avant de partir, et ce retrait forçait la
relecture au retour. Sans ce retrait, le défaut était là.

## Les tests

| Suite | Ce qu'elle tient | Vue rouge |
|---|---|---|
| `test-devis-retour-apres-apercu-e2e.ts` (neuve) | au doigt, par la flèche de l'aperçu et par le retour du téléphone : gras et souligné, texte et prix, ligne ajoutée, titre, saut de page posé puis retiré. Pour chacun : l'écran au retour, **et la base après que tu as retouché la ligne** | oui : 5 cas sur 6 rouges sans la correction |
| `test-chantier-declare-ses-ecritures.ts` (neuve, renommée le même jour) | toute nouvelle saisie du devis doit dire « le devis a changé », sinon les contrôles rougissent | oui : elle aurait désigné les vingt-deux |

Suites voisines rejouées ici sur le code corrigé : **45 sur 46 vertes**, toutes
celles qui touchent l'écran du devis (lignes, TVA, glisser, main d'œuvre,
acomptes, remise, forfait, note, aperçu et mise en page, dictée, envoi, facture
papier…). La 46ᵉ (`test-devis-a-la-main-e2e`) tombe sur l'écran Réglages, à une
ligne « Version » qui ne s'affiche qu'en mode banc d'essai : mon serveur de
test ne l'est pas, celui de la batterie l'est. Sans rapport avec ce lot.

**Ce que la correction coûte** : chaque saisie du devis renvoie la page à
jour. Mesuré ici (serveur de développement, plus lent que le tien) : une saisie
passe de 91 ms à environ 270 ms. Elle part en arrière-plan : tu ne l'attends
pas en tapant.

**Pas encore jouée : la batterie complète.** Le devis, c'est l'argent :
niveau 3. Elle attend ton « oui », avec le lot TVA de ce matin ; rien ne part
sur `main` avant.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| La facture a le même montage (« Voir le PDF », puis retour) : pas encore vérifié à l'écran, pas corrigé | à faire, avec ton accord |
| Revenir de l'envoi du devis par le retour pourrait montrer le devis encore en brouillon : pas vérifié | à faire, avec ton accord |
| La batterie complète, pour ce lot et celui de ce matin | toi |
