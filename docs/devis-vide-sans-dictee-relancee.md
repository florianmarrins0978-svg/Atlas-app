# La ligne du devis qui revenait

11 décembre 2026. Ta demande : *« Répare-moi ce problème. Corrige-le à la
racine. »* Il s'agit de la suite du devis par dictée qui tombait une fois sur
trois et retenait le lot de l'apprentie.

## Ce qui a été trouvé

Il y avait deux défauts. Le premier venait de la suite de test, le second du
devis.

| | Le défaut | Où |
|---|---|---|
| 1 | **La suite touchait deux fois la même croix.** Une ligne retirée reste dans la page tant que « Annuler » est affiché. La suite visait « la première croix », qui était donc encore celle de la ligne qu'elle venait de retirer. Deux touches tombaient sur la même ligne à 31 ms d'écart, et la sixième ligne n'était jamais touchée. Ton devis, lui, avait effacé tout ce qu'on lui avait demandé | `scripts/test-devis-dictee-videe-e2e.ts` |
| 2 | **Ton devis vidé relançait la dictée.** Il suffisait d'avoir passé les questions avec « Continuer sans répondre à tout ». Tu vidais le devis, tu revenais de l'aperçu, et « Avant de chiffrer » se rouvrait au-dessus de la feuille vide. Un « Continuer » de plus remettait les six lignes. C'est ta panne du 9 décembre, encore là dans ce cas précis | `src/lib/devis-a-preparer.ts` |

## Ce qui a été fait

1. **La suite vise chaque croix par sa ligne.** Elle fait enfin ton vrai
   geste : six lignes retirées en deux secondes, puis l'aperçu ouvert tout de
   suite. Les six effacements partent bien, six fois sur six.
2. **Le devis note le fait au lieu de le deviner.** Avant, l'application
   devinait que la dictée avait déjà fait son devis : brouillon confirmé et
   plus aucune question ouverte. Or une question passée reste ouverte pour
   toujours. Maintenant, la dictée note qu'elle a fait le devis au moment où
   elle l'écrit (migration 0228). Une nouvelle dictée efface cette note.
   L'ancienne façon de deviner est supprimée : il ne reste qu'une seule règle.
3. **Les dictées déjà sur ton espace** dont le devis a des lignes sont notées
   par la migration, entreprise par entreprise.

## Fait autrement, et pourquoi

- **Une dictée dont le devis est déjà vide n'est pas notée.** Rien en base ne
  dit si elle a écrit le devis avant que tu le vides, ou si elle s'est arrêtée
  à ses questions sans rien écrire. La noter cacherait ses questions pour
  toujours. Elle se relance donc comme avant.
- **Cette correction existait déjà.** Une autre session l'avait écrite le
  9 décembre. Elle a été écartée à la fusion pour ne pas garder deux règles.
  Elle revient à la place de l'autre.

## Ce qui a été vérifié

| | |
|---|---|
| La suite du devis vidé | **rouge** sur `main` d'avant (la dictée se relance), **verte 5 fois sur 5** avec la correction |
| La règle | 6 cas, dont un **vu rouge** quand on retire la règle |
| La migration sur une base déjà remplie | 5 cas, deux entreprises ; **vue rouge** quand on retire le contexte d'entreprise |
| La note vocale en base | 8 cas, dont : une nouvelle dictée remet la note à zéro, et une autre entreprise ne peut pas la poser |
| Les suites voisines | Madame Lucie, devis depuis la dictée, aperçu et retour, forfait, attente, réessayer : toutes vertes |
| L'écran | regardé après le retour de l'aperçu : plus de questions, et la ligne vide pour écrire, comme avec « Je rédige mon devis » |
| La batterie | **697 sur 697** en base, **239 sur 240** au navigateur. Le rouge, `test-main-oeuvre-sur-une-ligne-e2e`, a été rejoué par le garde-fou : vert sur `main`, vert sur le lot, donc il ne vient pas de ce lot |

## Ce qui s'est révélé faux

- J'avais écrit, le 10 décembre : *« ce n'est probablement que la suite qui
  clique trop vite »*. C'était à moitié vrai. Les échecs venaient bien de la
  suite. Mais, sans clé d'IA, cette suite ne pouvait pas voir la panne qu'elle
  devait garder : elle restait verte même sur le code sans aucune correction.
  C'est en la rendant bavarde qu'est sorti le vrai défaut.

## Ce qui reste

- **Sur ton espace, avec une vraie dictée** : dicter un devis, passer les
  questions, tout retirer, aperçu, retour. Les questions ne doivent pas
  revenir. C'est à toi de le faire, après la mise à jour.
