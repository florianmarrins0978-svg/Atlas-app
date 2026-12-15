# Un dossier arrêté ne change plus

15 décembre 2026, le soir. Votre consigne : *« eh bien continue de faire ce qu'il reste à faire »*, à la suite de *« il faut qu'on n'ait aucun problème sur l'aspect comptable »*. Trois défauts, tous invisibles à l'écran, tous faux chez votre comptable. Aucun écran ne change.

## Ce qui est corrigé

| | Ce qui se passait | Ce qui se passe | Où |
|---|---|---|---|
| **Une ligne de banque d'un dossier arrêté** | elle se déliait, changeait de catégorie ou de justificatif après l'arrêt. Le lien de votre comptable aurait montré autre chose que le PDF qu'il a reçu, et rien n'entrait au dossier suivant | refusé : « Cette ligne est dans un dossier arrêté. Elle ne change plus, sauf si votre comptable la rejette. » | `ligneFigee`, `src/lib/pour-mon-comptable.ts` |
| **L'arrêt d'un FEC qui ne tombe pas juste** | rien ne le vérifiait au moment d'arrêter. 1 500 dossiers tirés au hasard n'en trouvent aucun, mais un dossier arrêté ne change plus | l'arrêt refuse, dit que l'erreur est celle de Cause et donne contact@cause.fr ; le journal du serveur garde l'écriture fautive | `refusDuDossierCompose` |
| **Un acompte noté sur une facture encore en brouillon** | noté avant un arrêt, la facture émise après : il n'entrait dans **aucun** FEC, ni sa TVA due à l'encaissement. Votre client restait débiteur de tout chez votre comptable | il entre au dossier où la facture est émise | `reglementSaisiLe` |

## Ce qui a été fait autrement que prévu, et pourquoi

| | Pourquoi |
|---|---|
| **La ligne rejetée par votre comptable reste modifiable** | ma première version figeait tout. Elle cassait la boucle voulue du lien privé : votre comptable rejette une ligne, vous la reprenez depuis Mes dossiers, elle lui revient « corrigée ». Deux suites l'ont attrapé avant la livraison. Vous pouvez la reprendre tant qu'il ne l'a pas revalidée |
| **L'acompte du brouillon n'était pas dans la liste** | trouvé en lisant les chemins qui retirent un règlement. Reproduit en base avant d'être corrigé |

## Ce qui a été dit et qui était faux

- Dans `TODO.md`, j'avais écrit qu'**aucun écran ne montre** une ligne d'un dossier arrêté. Faux : les cartes de rejet de Mes dossiers la montrent, et c'est voulu.
- J'avais rangé **la correction d'un acompte** (`majReglementRecu`) parmi les gestes dangereux après un arrêt. Faux : elle ne touche qu'un acompte de brouillon, et le troisième point ci-dessus le range désormais au bon dossier.

## Ce qui n'est pas gardé, faute de chemin

Effacer un ticket délierait la ligne qu'il justifie. Aucun écran n'appelle ce geste aujourd'hui : rien à garder.

## Comment c'est éprouvé

| Suite | Ce qu'elle tient |
|---|---|
| `test-dossiers-comptables-db.ts` | la ligne figée (délier, catégorie, motif refusés ; une ligne arrivée après l'arrêt se règle encore) ; l'acompte du brouillon au FEC du bon dossier. Les deux **rouges avant**, verts après |
| `test-verification-comptable-db.ts` | seule la ligne rejetée se reprend ; une ligne validée ou pas regardée reste figée. Vue rouge en faussant la règle |
| `test-retour-comptable-db.ts` | la correction demandée par votre comptable passe toujours |
| `test-pour-mon-comptable.ts` | les trois règles pures, dont le refus du FEC faux (rouge avant) |
| `test-fec-au-hasard.ts` | 1 500 dossiers, 0 écart |

**La batterie entière** (niveau 3, argent), le 15 décembre : types, lint, construction, mémoire du dépôt, **709 sur 709 suites base**, **244 sur 244 suites navigateur**, connexion réelle derrière un proxy, au vert. Puis la rencontre avec `main`, qui avait apporté le retrait de « (BROUILLON) » sur le papier, rejouée à part.

## Ce qui reste, et qui le tranche

| | Qui |
|---|---|
| **Un règlement retiré après l'arrêt du dossier qui l'a rangé** (la ligne barrée de Ma TVA, ou un « oui » défait sur un virement). Le FEC arrêté le garde, le suivant n'en sait rien. Deux voies : une écriture d'annulation au dossier suivant, datée du jour du retrait ; ou un refus qui dit pourquoi. **Ma recommandation : l'annulation.** Le refus vous empêcherait de corriger un « oui » donné à la mauvaise facture, et Cause continuerait de la croire payée | **vous** |
| **Un dossier peut passer la fin de votre exercice** (par exemple du 1er décembre au 15 janvier) : son FEC mélange alors deux exercices. Je le fais refuser côté serveur, avec la date de fin d'exercice dans le message | Cause, lot suivant |
| Une écriture commencée une seconde avant l'arrêt et validée juste après peut manquer aux deux dossiers. Fenêtre de quelques secondes ; la parade est connue (`TODO.md`) | Cause, plus tard |
| Le reste du lot B chez votre comptable (rangement par exercice et par mois, recherche, « Nouveau depuis votre passage », le mois en .zip, ouvrir une pièce depuis l'en cours) | Cause, votre planche du 8 décembre est déjà validée |
