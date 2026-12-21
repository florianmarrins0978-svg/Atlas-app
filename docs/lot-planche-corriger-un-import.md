# Corriger un import : la planche (21 décembre 2026)

## La demande

Sa question, sur le lot « Supprimer une pièce importée » :

> Si jamais il importe une facture qui n'est pas la facture de son entreprise, il s'est trompé, il peut pas la supprimer.

puis, aux trois choix laissés ouverts par ce lot (retirer une pièce avant de ranger, changer un nom lu, la fiche vide qui reste) :

> 1 oui / 2 oui / 3 rajouter un bouton cliquable supprimer le client en même temps

Un geste se dessine d'abord (`CLAUDE.md` §3 bis) : ce lot-ci est la planche, rien dans `src/`.

## Ce qui est livré

- `appli/soignee/corriger-un-import.html`, lien dans `appli/essais.html`. Les VRAIS écrans figés de la démonstration : l'import « Par client » de deux factures, la fiche d'un client né d'une facture étrangère, la feuille de sa pièce, la confirmation, Vos clients.
- **Geste 1, retirer une pièce avant de ranger.** Une croix devant chaque pièce lue, dans la marge sous l'initiale. Touchée, la pièce se barre, « Remettre » passe dessous, et les comptes du haut comme « Ranger N documents » suivent. Un client dont toutes les pièces sont retirées pâlit : il ne sera pas créé.
- **Geste 2, changer un nom lu.** Un crayon, de l'or de « Modifier ses coordonnées », au bout de chaque nom. Le nom devient un champ ; l'état suit ce qu'il tape (« Déjà client, ses pièces s'ajoutent » si c'est le nom d'une fiche, sinon « Nouveau client »), et les fiches qui ressemblent se proposent dessous. Sur la planche, « Mr. Bernardin » (mal lu) propose « M. Bernard », sa fiche de démonstration.
- **Geste 3, supprimer le client en même temps.** Dans la confirmation de la pièce, « Supprimer aussi Mr. Garnier », de la forme exacte de « J'ai sauvegardé ces documents ailleurs » (`FeuilleSuppressionClients.tsx`), décochée. Cochée, la phrase devient « Elle part avec sa fiche et ne compte plus dans Mon année. C'est définitif. », et « Supprimer » mène à Vos clients sans lui. Décochée, la fiche reste, vide (« Aucune facture émise »).
- Les scripts : `appli/scripts/corriger-un-import/figer.mjs` (importe par l'écran de l'appli, range, ouvre la pièce comme lui, fige) et `composer.mjs` (ajoute les trois gestes).

## Ce que le lot a supprimé

Rien : une planche ne touche pas `src/`, et aucun script de planche n'existait pour ces écrans.

## Ce qui a été fait autrement, et pourquoi

- **La croix à gauche, pas au bout de la ligne.** Au bout, elle repoussait « Facture n° F-OLF3-31 » sur deux lignes (vu sur la capture du parcours). La marge sous l'initiale est vide.
- **« Remettre » sous la pièce retirée, pas à la place de la croix.** À la place, ses huit lettres serraient encore le numéro.
- **La croix grise, pas rouge.** Rien n'est détruit avant « Ranger » : le rouge reste à ce qui est définitif.
- **Le geste 3 seulement quand la pièce est tout ce que la fiche porte.** Sinon, supprimer le client emporterait d'autres documents : c'est « Supprimer ce client », avec sa propre confirmation, qui le fait.
- **Le geste 3 décoché d'office.** Supprimer une fiche reste un geste du patron, jamais une suite automatique (`CLAUDE.md` §4).
- **Des noms proposés sous le champ.** Sur un téléphone, retaper exactement le nom d'une fiche est le moyen sûr de créer un doublon ; une fiche proposée se touche.
- **Constaté en figeant** : sur l'import de PDF, rien n'écarte aujourd'hui un envoi lu et pas rangé (« Choisir un autre fichier » n'existe que pour un tableau, `ImporterTableau.tsx:390`). Il revient à chaque ouverture et ne peut que se ranger. Le geste 1 répond à ce cas.
- **Le « Issue » du serveur de développement** sur les captures : l'avertissement `eval` du mode développement, absent de la planche.

## Les contrôles

- Parcours de la planche à 390 px (`node scripts/planche-figee/parcourir.mjs <planche> <dossier> '[data-atlas="client-lu"]:nth-of-type(2) [data-atlas="retirer-piece"]=>importe' '[data-atlas="changer-nom"]=>importe' '[data-atlas="nom-propose"]=>importe' '[data-atlas="ranger-tableau"]=>importe' '[data-atlas="client-lu"]:nth-of-type(2) [data-atlas="remettre-piece"]=>importe' '.planche-etapes [data-va="piece"]=>piece' '[data-va="fiche"]=>fiche' '[data-atlas="piece"]=>piece' '[data-atlas="supprimer-piece"]=>confirmer' 'button:text-is("Annuler")=>piece' '[data-atlas="supprimer-piece"]=>confirmer' '[data-atlas="confirmer-suppression"]=>apres'`) : chaque geste arrive où il doit, « gestes sans mot ni réponse : 0 », « erreurs : aucune ».
- Le même parcours avec la bascule cochée : `'[data-atlas="supprimer-aussi-le-client"]=>confirmer' '[data-atlas="confirmer-suppression"]=>liste'` dit « Mr. Garnier et sa facture sont supprimés. », et Vos clients compte 4 clients, sans lui.
- Regardé à l'écran, sur les captures du parcours : la pièce retirée barrée avec « Remettre » dessous, « 1 facture, 1 nouveau client, Ranger 1 document » ; après « M. Bernard » proposé, « Déjà client, ses pièces s'ajoutent » et « 1 déjà client » ; la confirmation cochée ; la fiche vide.

## Ce qui reste ouvert, et qui le tranche

- ~~Lui : les trois gestes, leur place, leurs mots.~~ Tranché le 21 décembre 2026 (*« 1 oui / 2 oui / 3 rajouter un bouton cliquable supprimer le client en même temps »*, puis *« il faut pouvoir modifier toute les infos nom adresse num etc »*) ; codé sur la branche du lot « Supprimer une pièce importée », dans la même batterie (`docs/lot-corriger-un-import.md`).
