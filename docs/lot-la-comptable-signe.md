# Votre comptable signe depuis son espace, et voit vos corrections

Vos réponses du 16 décembre : *« il faut qu'elle puisse signer l'attestation depuis son espace »*, et *« afficher une ligne corrigée depuis votre rejet, fais-le aussi »*.

## « Une ligne corrigée depuis votre rejet », en une phrase

Quand votre comptable rejette une ligne et que vous la corrigez (vous ajoutez le ticket, par exemple), son espace lui affiche « 1 ligne corrigée depuis votre rejet. » à sa visite suivante, pour qu'elle sache qu'elle doit revenir la regarder.

## Ce qui change

| Chez qui | Avant | Maintenant |
|---|---|---|
| **Votre comptable**, dans « Vérifier ligne à ligne » | elle validait et rejetait, mais signait l'attestation par le lien d'un e-mail | **Terminer et signer** paraît dès que chaque ligne est vue ; son adresse est déjà tapée ; elle signe au doigt, comme sur le lien |
| **Votre comptable**, après la signature | rien dans son espace | « Conforme, signée le … », et le PDF se télécharge d'un appui |
| **Vous** | l'attestation arrivait par le lien | elle arrive pareil, par e-mail et dans Mes dossiers, d'où qu'elle soit signée |
| **Votre comptable**, en haut de la page d'un client | « Nouveau » disait le mois en cours et les dossiers arrêtés | il dit aussi « 1 ligne corrigée depuis votre rejet. » ; un appui l'emmène sur la ligne, à revoir |

La ligne corrigée disparaît de « Nouveau » dès qu'elle l'a revue (validée ou rejetée à nouveau).

## Ce qui a été décidé sans vous, et pourquoi

| Décision | Ce qu'elle évite |
|---|---|
| **Le lien et son espace signent par le même code** | deux signatures qui finiraient par ranger deux PDF différents pour le même dossier |
| **« Corrigée » veut dire exactement ce que dit déjà sa page de vérification** (« 1 ligne corrigée, à revoir ») | que « Nouveau » annonce une ligne que sa page ne montre pas, ou l'inverse |
| **N'est annoncée que la correction faite depuis sa dernière visite** | une annonce qui ne s'effacerait jamais ; la ligne reste de toute façon marquée « à revoir » sur sa page tant qu'elle ne l'a pas revue |
| **Une ligne dont vous avez retiré la pièce n'est pas annoncée** | rien ne dit quand elle a bougé ; elle reste « à revoir » sur sa page, où elle la trouvera |
| **Aucune migration** | les règles d'isolation de la base suivent déjà le client que sa connexion ouvre |

## Comment c'est éprouvé

| Suite | Ce qu'elle tient | Résultat |
|---|---|---|
| `test-acces-comptables-db.ts` | elle signe depuis son espace : refusé tant qu'une ligne attend, refusé par l'accès d'un autre client, accepté ensuite ; la copie part à son adresse ; vous lisez l'attestation ; son PDF ne s'ouvre qu'à elle, et plus du tout après un retrait. Puis la ligne corrigée : elle rejette, vous corrigez, sa visite suivante l'annonce (sa liste et la page du client disent le même compte), elle revoit, l'annonce disparaît | 33 sur 33 |
| les mêmes, cassées exprès | trois erreurs glissées dans le code (la signature passe par la mauvaise porte, le PDF s'ouvre sans revérifier l'accès, le serveur oublie les lignes corrigées) : chacune fait rougir la suite | rouges, comme il faut |
| `test-passage-du-comptable.ts` | la règle seule : corrigée depuis sa visite oui, corrigée avant non, encore rejetée non, pièce retirée non, le plus récent d'abord, « 1 ligne » et « 2 lignes » | 9 sur 9, rouge avant le code |
| `test-attestation-comptable.ts` | la signature se relit pareil aux deux portes : un dessin en PNG, borné en taille, sinon « Signez à nouveau » | 11 sur 11 |
| `test-verification-comptable-db.ts`, `test-retour-comptable-db.ts`, `test-attestation-comptable-db.ts`, `test-actions-gardees-db.ts` | le lien n'a pas bougé ; sa nouvelle action dit quelle garde la tient (sa connexion, relue à chaque appui) | 13, 7, 8 sur autant, vert |
| `test-acces-comptable-e2e.ts` | dans un vrai navigateur, sur un écran de téléphone : elle rejette, signe depuis son espace, télécharge le PDF, vous le lisez dans Mes dossiers ; puis « 1 ligne corrigée depuis votre rejet. » mène à sa vérification, où la ligne attend en tête | 16 sur 16 |
| les quatre autres suites navigateur de la comptable (le lien, l'attestation par le lien, le renvoi, Mes dossiers) | rien n'a bougé pour qui passe par le lien | 7, 10, 8 et 15 sur autant |

Ces suites ont été jouées sur votre demande du 16 décembre (*« fais-moi des tests dans un vrai navigateur »*), sur la base d'essai de mon espace de travail : 56 essais sur 56, du premier coup. Les six écrans touchés ont été photographiés pendant le parcours et regardés : rien ne déborde, rien n'est coupé.

La batterie complète (toute l'application) n'a pas encore été jouée : elle attend votre accord.

## Ce qui a été dit et qui était faux

Le document du 15 décembre (`docs/lot-la-comptable-rejette.md`) disait que l'attestation ne se signait que sur le lien, et que la porter dans son espace restait à décider avec vous. C'était l'état du 15 ; vous avez tranché le 16, et c'est fait. Les deux lignes y sont barrées.

## Ce qui reste ouvert

| Point | Qui |
|---|---|
| « Le dossier de clôture » dans « À traiter » chez elle | attend que Cause prépare une clôture |
| La batterie complète de l'application, puis `main` | votre accord |
