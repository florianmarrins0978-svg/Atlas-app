# Planche : les factures Cause, et leurs relances

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « La facture que je vais envoyer pour les utilisateurs qui prennent l'abonnement » | **oui**, c'est elle : la facture d'abonnement que Cause adresse à chaque abonné, à chaque prélèvement | `emettreLaFactureDAbonnement` (`src/server/repositories/factures-atlas.ts`), appelée par le crochet du paiement (`src/app/api/paiement/route.ts`) |
| « Elles iront où ? » aujourd'hui | **à l'abonné seul** : un e-mail à chaque patron de l'abonné, le PDF joint ; elle reste dans la base, sous la RLS de l'abonné. Aucun écran ne lit `factures_atlas`, seul l'export de Mes données de l'abonné ; rien ne vous en revient. Stripe ne montre que les paiements | `envoyerAuxPatrons` (`src/server/repositories/factures-atlas.ts`) ; `git grep -l "facturesAtlas\b" -- src/app` : aucun écran |
| Voir celles qui attendent | **aujourd'hui, nulle part** : la file (`factures_atlas_en_attente`) n'est lue que par son départ ; l'abonné seul voit la ligne de l'accueil | lot « Ce que vous facturez », branche `claude/relaxed-noether-61oz7k` |
| Les relances | **aucune aujourd'hui** ; le registre n'est redemandé qu'aux gestes de l'abonné (Mon entreprise, l'envoi d'un devis ou d'une facture) | `reconfirmerLeSiret`, ses cinq appelants |
| La planche | **faite** : « Où vous les voyez » (A, une porte pour vous seul dans Réglages, à côté des idées reçues ; B, par e-mail dans votre boîte) et « Les relances » (A, trois jours, une semaine, puis chaque mois ; B, chaque lundi), avec l'e-mail du registre qui ne connaît pas le SIRET | `appli/soignee/factures-cause.html` |

## La demande

> 2 tu parle de la facture que je vais envoyer pour les utilisateur qui prenne l'abonnement ? Dans ce cas ok retire, et il faudrais un endroit où je range les facture de mes client du coup elle iront ou ?
> Et les facture en attente pas partie il faut que je puisse les voir, et qu'on crée des relance
> J'aimerais que tout soit automatisé

## Ce qui a été fait autrement que prévu, et pourquoi

- **La porte de A est à côté des idées reçues**, parce que c'est la seule porte de l'appli réservée à l'éditeur (`src/server/editeur.ts`, `ATLAS_EDITEUR_EMAIL`) ; son écran reprend celui des idées reçues (ses onglets, ses cartes, `IdeesRecues.tsx`) au lieu d'un dessin neuf. Lire les factures de tous les abonnés demandera une politique de plus sur les deux tables, ouverte par l'éditeur seul, comme celle des idées (`withEditeur`, migration 0170) : jamais une RLS affaiblie.
- **Le registre est redemandé chaque jour sans e-mail**, dans les deux variantes : l'abonné n'a rien à faire quand le registre tarde. Un e-mail ne part que si le registre répond qu'il ne connaît pas le SIRET : là, il y a une faute de frappe à corriger.
- **« Pour votre comptable »** sous les factures émises : la liste de l'année et ses PDF. En micro-entreprise, vous tenez un livre des recettes (confiance haute, 85 % : l'obligation est connue, le texte n'a pas été relu ici, Légifrance refusant ce poste) ; la liste des factures Cause en est la part qui vient des abonnements.
- **Pas de bouton « Relancer maintenant »** : il demande tout automatique ; un bouton est un geste de plus.

## Ce qui est vrai, ce qui est inventé

Les Réglages et l'écran des idées reçues sont les vrais, figés par `appli/scripts/factures-cause/figer.mjs` sur le compte de démonstration, déclaré éditeur pour l'occasion. A ajoute au-dessus des idées reçues une porte du même dessin ; son écran est celui des idées, ses deux onglets « En attente » et « Émises », ses cartes du même dessin. Les e-mails se dessinent comme sur la planche de l'essai avec la carte : un e-mail part aujourd'hui en texte brut, et son lien s'y lit en entier (`htmlDuCourriel`) ; la planche le montre en mots. Les abonnés, les numéros, les dates et les montants sont inventés. Refaire la planche : `bash appli/scripts/factures-cause/fabriquer.sh <dossier>`.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur la planche : 20 gestes (la porte, chaque carte, les deux onglets, le mois de novembre, « Pour votre comptable », la flèche, chaque variante, chaque lien d'e-mail, l'aller et le retour de l'e-mail du registre), chaque état attendu atteint, « gestes sans mot ni réponse : 0 », aucune erreur. Chaque état regardé à 390 px.
- Un état partagé par A et B (l'e-mail du registre) allumait les deux variantes à la fois : il est devenu deux états, un par variante.
- Les gardes qui lisent `appli` (`grep -l "appli" scripts/test-*.ts | grep -v -E "e2e|-db\.ts"`, 303) : 301 vertes. Les deux rouges, `test-amorcer-base-scaleway` et `test-export-entreprise`, tombent sur la table `factures_atlas_en_attente` : le code de `main` y était joué contre la base locale du lot « Ce que vous facturez », qui la porte (migration 0273, pas encore sur `main`). Rejouées sur la branche du lot, contre la même base : 14 sur 14 et vertes.

## Ce que le lot a supprimé

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| Où vous les voyez : A ou B | lui |
| Les relances : A ou B | lui |
| La facture Cause qui a attendu : un délai au bout duquel elle partirait sans, l'abonné résilié qui ne les donne jamais (et donc la fin des relances) | sa comptable (question 17), puis lui |
| Puis le code des variantes choisies, après le lot « Ce que vous facturez » (la file vit dans sa migration 0279) | la session, une fois son choix fait |

## La mesure

- trouvé par la revue : 0 (une planche ne passe pas la revue de code ; ses gestes sont joués par `parcourir.mjs`)
- trouvé par le patron après livraison : 0
