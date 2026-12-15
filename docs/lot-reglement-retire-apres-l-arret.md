# Un règlement retiré après l'arrêt s'annule au dossier suivant

15 décembre 2026. Votre décision : *« Oui, on suit ta recommandation »*. Le choix était entre refuser le retrait d'un règlement déjà rangé dans un dossier arrêté, ou l'annuler au dossier suivant. C'est l'annulation.

## Ce qui change pour vous

Rien à l'écran. Vous retirez un règlement comme avant : la croix de Ma TVA, ou « Annuler » sur un virement. Ce qui change, c'est ce que reçoit votre comptable.

| Vous retirez | Le dossier arrêté | Le dossier suivant, au jour du retrait |
|---|---|---|
| **des espèces** | ne bouge pas | la caisse les rend, le client les redoit : « Annulation du règlement en espèces du 20/10/2026, Mme Rendu » |
| **un virement** relié à une facture | ne bouge pas | le virement quitte le client pour le compte d'attente : « Virement du 20/10/2026 retiré de la facture F-2026-012, Mme Rendu » |
| **puis vous redonnez ce virement à la bonne facture** | ne bouge pas | il sort du compte d'attente pour le bon client : « Virement du 20/10/2026 noté sur la facture F-2026-013, M. Juste » |
| **un chèque ou une carte notés à la main** | ne bouge pas | rien : c'est leur ligne de banque qui écrit, et elle ne change pas |

La TVA suit le règlement, comme au dossier qui l'avait rangé : si vous déclarez aux encaissements, celle qu'il rendait due repasse en attente quand il part, et redevient due quand il revient.

## Les écritures, pour votre comptable

| | Journal | Débit | Crédit |
|---|---|---|---|
| Espèces annulées | CA | 411 (le client) | 530 (caisse) |
| Virement retiré | OD | 411 (le client de la facture) | 471 (compte d'attente) |
| Virement noté ailleurs | OD | 471 (compte d'attente) | 411 (le client de la bonne facture) |
| TVA, aux encaissements | même pièce | 44571 ou 44574 | l'autre |

Aucune n'est lettrée : la vente qu'elles touchent est dans un autre fichier. Le compte d'attente se vide dès que le virement est redonné à sa facture.

## Deux défauts trouvés en chemin, corrigés à la racine

| Le défaut | Ce qu'il faisait | Maintenant |
|---|---|---|
| **La croix de Ma TVA sur un règlement venu d'un virement** | le règlement partait, mais le virement disait encore « Noté sur une facture » qu'il ne payait plus. Impossible de le redonner à la bonne | le virement redevient une question sur l'accueil, comme avec « Annuler » |
| **Un règlement retiré avant un arrêt, puis remis après** | il gardait l'heure de sa première saisie : le dossier arrêté ne l'avait plus, le suivant le croyait déjà rangé. Il manquait aux deux | il entre au dossier ouvert |

## Ce qui a été décidé sans vous, et pourquoi

| Décision | Ce qu'elle évite |
|---|---|
| **Un virement retiré va au compte d'attente 471, pas à la banque** | l'argent est bien arrivé, le relevé le dit ; ce qui ne se sait plus, c'est ce qu'il paie |
| **« Remettre » un règlement dont le virement a reçu une autre réponse depuis : refusé** | que le même argent paie deux factures |
| **Un « oui » sur la ligne d'un dossier arrêté se refuse, sauf si son virement attend au compte d'attente** | un chemin que le lot du 15 décembre avait oublié : un virement rangé par un motif (« remboursement »), puis « Annuler » et « oui » après l'arrêt, le donnait à une facture pendant que le dossier arrêté le gardait en remboursement. Refusé, il dit pourquoi : « Cette ligne est dans un dossier arrêté. Elle ne change plus, sauf si votre comptable la rejette. » |
| **La caisse du dossier suivant repart des espèces qu'elle a vraiment** | sans cela, elle perdait deux fois les espèces annulées, et un dépôt juste pouvait se faire refuser |
| **Le PDF du dossier ne montre pas encore ces écritures** | un changement visible se dessine d'abord (votre règle) ; le fichier pour son logiciel et l'Excel les portent déjà |

## Comment c'est éprouvé

| Suite | Ce qu'elle tient |
|---|---|
| `test-dossiers-comptables-db.ts` | sous le rôle de l'application, de bout en bout : des espèces retirées après l'arrêt s'annulent au dossier suivant et sa caisse en repart ; retirées avant l'arrêt et remises après, elles entrent au dossier suivant sans annulation ; un virement retiré, remis, retiré encore puis redonné à la bonne facture : le compte d'attente revient à zéro, Mme Erreur redoit 50, M. Juste a payé 50, chaque écriture tombe juste ; un virement rangé par un motif dans un dossier arrêté ne se donne plus à une facture. **Les quatre rouges avant la correction, chacun pour la bonne raison.** 27 sur 27 |
| `test-ecritures-correctives.ts` (nouvelle) | sans base : les trois libellés ; une correction entre au dossier où elle est saisie ; ce que la caisse reprend ; quand un virement attend sa facture ; les écritures, équilibrées ; aux débits ou en franchise, la TVA ne bouge pas. **Rouge sur quatre erreurs plantées exprès**, une par règle. 8 sur 8 |
| suites voisines | paiements (20), banque (13), trois fichiers du dossier (22), 1 500 dossiers au hasard sans un écart, Pour mon comptable (26 et 56), retour du comptable (7), journal des paiements (9), accès comptable (29), PDF du dossier (26), sauvegarde de l'entreprise (12, la table neuve y est), migrations sous RLS, contexte vide : toutes vertes |

**Les écrans** : pas regardés ici, aucun serveur n'est lancé sans votre accord. Rien n'y change à la vue ; ce qui change se voit sur l'accueil (un virement délié redevient une question). Les suites navigateur de la batterie commune les ouvriront.

**La batterie entière** : pas encore jouée. Votre consigne du 15 décembre (*« ne jouez qu'une seule batterie pour vous 3 »*) : ce lot attend la même batterie que les trois autres de la branche.

## Ce que j'ai cru, et qui était faux

J'ai d'abord pensé que ce refus du « oui » fermait une porte que vous utilisiez : répondre après l'arrêt à un virement resté sans réponse. Le test écrit pour le prouver est tombé sur l'arrêt lui-même, qui refuse un dossier tant qu'une ligne reçue n'a pas de réponse. Ce cas n'existe donc pas : le refus ne touche que les lignes rangées par un motif, où le « oui » était faux.

## Ce qui reste, et qui le tranche

| | Qui |
|---|---|
| Montrer ces écritures dans le PDF du dossier et dans la vue « en cours » de votre comptable : une planche d'abord | **vous** |
| Un virement délié auquel vous répondez « Non » reste au compte d'attente. C'est vrai (l'argent est arrivé), mais c'est à votre comptable de le solder | **votre comptable**, si ça arrive |
| Ma TVA range le retrait au mois du règlement d'origine ; le fichier de la comptable l'écrit au jour du retrait. Les deux sont justes chacun de leur côté, mais ne tombent pas le même mois | personne : à savoir |
| La TVA d'une correction se recalcule le jour du retrait. Si un autre règlement de la même facture a changé entre l'arrêt et le retrait, elle peut différer de quelques centimes de ce que l'arrêté avait écrit | moi, avec la table d'appartenance déjà inscrite (`TODO.md`) |
| Un « oui » donné à la mauvaise facture qui la solde n'a pas de croix dans Ma TVA (elle n'est plus « en attente ») ; seul « Annuler », juste après la réponse, le défait | **vous**, si vous voulez une porte de plus |
| Les règlements retirés avant ce lot ne savent pas de quel virement ils venaient : « Remettre » les remet sans relier le virement | personne : ce qui est neuf le sait |
