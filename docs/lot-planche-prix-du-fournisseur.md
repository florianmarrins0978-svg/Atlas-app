# Planche : les prix d'un fournisseur (26 décembre 2026)

## La demande

> J'ai mis cette photo-là chez mon fournisseur. Ces deux photos, donc la photo d'une étiquette d'un Fotinia. Et je comprends pas pourquoi il n'a pas réussi à me l'intégrer dans l'application en me proposant du coup le prix. Comme on fait avec un devis. Et ce que j'aimerais aussi, c'est peut-être d'intégrer un scan chez les fournisseurs pour qu'ils puissent passer en pépinière, scanner les produits et que ça les intègre directement dans la catégorie fournisseur. Et je veux également pouvoir supprimer les photos qui est en bas. Parce que là, les deux, elles restent et si je veux les virer, je peux pas.

> D'ailleurs, quand je vais chez mon fournisseur et que je veux ajouter un prix à cet endroit-là, c'est là où il faudrait mettre le scan et la possibilité d'importer un fichier. Tu mets importer un fichier et en cliquant dessus, tu mets prendre une photo, la photothèque ou le PDF.

> Une fois que les prix seront établis, il faut sur chaque ligne de prix pouvoir cliquer et modifier le prix si admettons le prix change. Il faut pouvoir supprimer une ligne, ou plusieurs lignes d'ailleurs. Et en haut, j'aimerais la possibilité de rajouter un pourcentage comme on a fait sur le devis. Admettons si tous les ans, au lieu de changer à chaque fois les prix 1 à 1, on rajoute 5, 10, 15% en plus sur l'ensemble des prix. Donc tu fais comme pour le devis, la possibilité de choisir 5, 10, 15 ou de taper un pourcentage soi-même.

> Envoie-moi le lien de la planche avec tout ce que je t'ai demandé.

Le code de ce qui ne demandait pas de dessin (la phrase qui dit pourquoi aucun prix, « Retirer » sous un devis reçu) est un lot à part, sur la branche `claude/blissful-galileo-6y17q0`, avec son document de retour : `docs/lot-etiquette-du-fournisseur.md`. Il attend la batterie.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| pourquoi l'étiquette n'a donné aucun prix | **l'étiquette n'imprime qu'un prix public TTC**, que le lecteur écarte à bon droit (« Jamais un prix TTC », « Tu ne DEVINES jamais ») ; et l'écran disait la même phrase pour une panne de lecture. Confiance : environ 55 % « prix TTC écarté », 40 % « lecture en panne » | `src/server/ai/services/lire-devis-fournisseur.ts` (la consigne) ; `src/app/reglages/fournisseurs/FournisseursPartenaires.tsx:1172` (la phrase unique) |
| supprimer les photos du bas | **dessiné ici, codé sur la branche** : « Retirer » sous chaque devis reçu, « Annuler » pendant six secondes | sujet « Les devis reçus » de la planche |
| scanner les étiquettes en pépinière | **dessiné, deux façons de compter le prix** (A ou B) ; il a choisi A le 27 décembre 2026, **codé sur la branche** (`docs/lot-gestes-des-prix-du-fournisseur.md`) | sujet « Le prix d'une étiquette » |
| « Importer un fichier » (photo, photothèque, PDF) là où l'on ajoute un prix | **dessiné, puis codé sur la branche**, sous « Ajouter ce prix », avec « Scanner une étiquette » | sujet « La partie Prix », Proposé |
| toucher une ligne pour changer son prix ; en retirer une ou plusieurs | **dessiné, puis codé sur la branche** : la ligne ouvre sa feuille, l'ancien prix se lit barré ; « Choisir », puis « Retirer », « Annuler » les rend | même sujet |
| une hausse de tous les prix, 5, 10, 15 % ou tapée, « comme pour le devis » | **dessiné, puis codé sur la branche**, avec un « Annuler » que la planche n'avait pas, avec la feuille du pourcentage du devis (`FeuilleDuTaux.tsx`), reposée avec ses classes | même sujet |
| une demande d'apparence se dessine d'abord | **planche faite, rien dans `src/` à sa publication** ; le code a suivi son choix du 27 décembre 2026 | `CLAUDE.md` §3 bis ; `git diff --stat origin/main -- src` : vide |

Ce que la planche a supprimé : rien. Elle ne touche que `appli/` ; le scan, l'import, la hausse et le retrait de plusieurs prix se sont codés sur son choix, dans leur propre lot (`docs/lot-gestes-des-prix-du-fournisseur.md`).

## Ce que la planche montre

Figée sur la vraie fiche d'un fournisseur d'essai (« Pépinière du Val », base de démonstration, effacé après) par `appli/scripts/prix-du-fournisseur/figer.mjs` : la partie « Prix » avec cinq prix inventés, puis l'onglet « Devis » après deux vrais dépôts de photos. Composée par `composer.mjs`.

| Sujet | État | Ce qu'on voit |
|---|---|---|
| La partie Prix | Aujourd'hui | la fiche telle qu'elle est : un prix se tape à la main |
| | Proposé | une ligne touchée ouvre sa feuille ; « Choisir » coche, « Retirer » les ôte, « Annuler » les rend ; « Augmenter les prix » ouvre 5, 10, 15 % ou un pourcentage tapé, et la liste change ; « Scanner une étiquette » et « Importer un fichier » (Prendre une photo, Photothèque, PDF) sous « Ajouter ce prix » |
| Le prix d'une étiquette | A | l'étiquette lue donne le nom, le pot, la taille, la référence ; il tape son prix ; le prix public reste en note |
| | B | le prix public sans la TVA des végétaux (10 %), moins sa remise chez ce fournisseur, réglée une fois sur la fiche |
| Les devis reçus | Aujourd'hui | sa capture : deux photos, aucun moyen de les enlever, « Cause n'a pas pu en lire les prix » |
| | Codé | la phrase qui dit pourquoi ; « Retirer » sous chaque photo ; le tiroir « Annuler » ; les deux retirées, « Aucun devis reçu » |

## Ce que je recommande

Son choix, le 27 décembre 2026 : « Je choisis la A ».

- **A**, confiance moyenne : l'étiquette ne porte que le prix public, et sa remise réelle peut changer d'un article ou d'une saison à l'autre ; avec A, aucun prix n'entre sans qu'il l'ait lu. Le scan lui épargne déjà le nom, le pot, la taille et la référence.
- Ce qui me ferait changer d'avis : si ce fournisseur lui accorde une seule remise sur tout son prix public, B lui épargne aussi la saisie du prix, sans risque.

## Ce qui a été vérifié

| Contrôle | Résultat |
|---|---|
| chaque bouton de la planche répond | `node scripts/planche-figee/parcourir.mjs appli/soignee/prix-du-fournisseur.html …` : 26 gestes joués, 0 muet, 0 erreur, largeur 390 |
| chaque geste change l'écran, pas seulement un message | un contrôle des effets (changer un prix, augmenter de 10 %, retirer deux prix, les rendre, ajouter l'étiquette B, retirer un devis, l'annuler, retirer les deux, attendre six secondes) : 13/13 ; rouge à 3 échecs sur une première version où « Retirer » et « Augmenter » ne touchaient pas la liste |
| les phrases des devis reçus sont celles du code | « Aujourd'hui » : `git show origin/main:src/app/reglages/fournisseurs/FournisseursPartenaires.tsx`, ligne 1172 ; « Codé » : `prixAProposer`, `src/lib/devis-fournisseur-lu.ts` (branche) |
| ni tiret entre deux mots, ni point médian | `decider` de `scripts/garde-tirets.mjs` sur la planche, ses deux scripts et `essais.html` : rien |
| aucune donnée réelle dans la page publiée | aucune adresse mail ; un seul téléphone, fictif (01 23 45 67 89) ; l'étiquette est une image fabriquée, au passeport fictif |
| regardé | les captures du parcours, dont les trois écrans des devis reçus |

## Ce qui reste ouvert

| | Qui |
|---|---|
| A ou B pour le prix d'une étiquette | **tranché : A**, son choix du 27 décembre 2026 (« Je choisis la A ») |
| l'étiquette scannée ne garde ni photo ni devis ; « PDF » couvre aussi Excel | lui, en choisissant |
| la batterie et `main` pour le lot de code (`claude/blissful-galileo-6y17q0`) | son go |
| la phrase « Codé » suppose que la lecture rend la ligne de l'étiquette sans prix ; si elle n'en rend aucune, l'écran dira « Cause n'y a trouvé aucun article. » | sa prochaine photo, sur son espace |
