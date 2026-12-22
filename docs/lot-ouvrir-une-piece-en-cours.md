# Chez votre comptable, chaque pièce du dossier en cours s'ouvre

15 décembre 2026. Votre consigne : *« continue de faire ce qu'il reste à faire »*. Votre planche du 8 décembre (`appli/soignee/comptable-acces.html`) le prévoyait : une ligne se touche et montre sa pièce. Jusqu'ici, dans le dossier en cours, votre comptable voyait les lignes sans pouvoir les ouvrir.

## Ce qui change chez elle

| Elle touche | Elle voit |
|---|---|
| une facture ou un avoir, dans Ventes | le PDF émis, celui que votre client a reçu |
| un ticket ou une facture de fournisseur, dans Achats et frais | la photo ou le PDF que vous avez joint |
| une ligne de banque justifiée | sa pièce ; le virement d'un client montre la facture qu'il paie, même émise avant le dossier |
| une ligne sans pièce | rien : la ligne ne se touche pas |

La pièce s'ouvre à côté, dans un nouvel onglet. Rien d'autre ne bouge à l'écran : les mêmes lignes, aux mêmes places.

## Ce qui la protège

| | Pourquoi |
|---|---|
| **Seul un rang de sa liste s'ouvre** | la page et l'adresse de la pièce lisent la même règle (`pieceDuRang`). Une ligne d'un autre client, d'un dossier déjà arrêté, ou un numéro inventé rendent « introuvable », sans dire ce qui existe |
| **« Les dossiers arrêtés seulement » ferme aussi les pièces** | votre réglage ne laisse rien passer par l'adresse tapée à la main |
| **Rien ne s'écrit à votre journal** | le journal dit ce qu'elle a **téléchargé** ; ici elle regarde, et le dossier en cours ne se télécharge pas |

## Ce qui a été décidé sans vous, et pourquoi

| Décision | Ce qu'elle évite |
|---|---|
| Une facture reçue en tableur ne s'ouvre pas | elle n'a pas de fichier à montrer ; une ligne qui aurait l'air de s'ouvrir sans rien ouvrir serait pire qu'une ligne qui ne promet rien |
| Pas de ligne au journal pour une pièce regardée | il aurait fallu une migration de la base pour une ligne que vous ne lisez pas |

## Comment c'est éprouvé

| Suite | Ce qu'elle tient |
|---|---|
| `test-acces-comptable.ts` | ce que chaque rang ouvre, et qu'un rang hors de la liste n'ouvre rien. **Rouge avant** |
| `test-acces-comptables-db.ts` | le ticket et la facture s'ouvrent ; une ligne sans pièce, un numéro inventé, le ticket de l'autre client par votre accès, le réglage « arrêtés seulement », un autre comptable, une session inventée, un accès retiré : rien. **Rouge** quand on retire la garde du réglage |
| `test-acces-comptable-e2e.ts` | dans un vrai navigateur : elle touche le ticket, la photo s'ouvre à côté ; une ligne « sans pièce » n'est pas un lien ; le patron, sans sa session, n'ouvre rien |

**La batterie entière**, le 15 décembre (niveau 3 : l'accès de votre comptable) : 709 suites base sur 709, 244 suites navigateur sur 244, la connexion derrière un proxy, au vert. Sur `main` le jour même.

## Ce qui reste, et qui le tranche

| | Qui |
|---|---|
| **Un règlement retiré après l'arrêt du dossier qui l'a rangé** : une écriture d'annulation au dossier suivant (ma recommandation), ou un refus. Toujours en attente de votre choix (`docs/lot-dossier-arrete-fige.md`) | **vous** |
| Le reste du lot B chez votre comptable : « Nouveau depuis votre passage », le dossier en .zip, le dossier de clôture (la recherche d'une pièce : faite le même jour, `docs/lot-chercher-une-piece.md`) | Cause, votre planche du 8 décembre est déjà validée |
