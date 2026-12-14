# L'accès de votre comptable, lot A

14 décembre 2026. Sa demande : *« Tu peux coder la planche aussi. »* La planche : `appli/soignee/comptable-acces.html`.

## Ce qui est codé

| | Verdict | Où |
|---|---|---|
| La porte « Votre comptable », sous « Mes dossiers justifiés » | codée, au patron seul | `src/app/termines/comptable/DossierEnCours.tsx`, `page.tsx` |
| Inviter : son e-mail, son nom | codé, trois personnes au plus | `src/app/termines/comptable/votre-comptable/` |
| Renvoyer, annuler l'invitation | codé | idem |
| Retirer l'accès, avec sa feuille de confirmation | codé, coupe tout de suite | idem |
| Ce qui a été téléchargé | codé : chaque fichier, qui, quel jour | `journal_comptable` |
| La connexion du comptable | codée : un code par e-mail la première fois, puis **connectée sans limite** (votre décision du 14 décembre) | `src/app/comptable/connexion/` |
| Ses clients, sous une seule connexion | codé | `src/app/comptable/clients/` |
| Les dossiers arrêtés en PDF, Excel, FEC | codé | `src/app/comptable/clients/[acces]/` |
| La base | quatre tables, toutes sous FORCE RLS | `drizzle/0231_acces_du_comptable.sql` |

## Ce qui a été fait autrement que la planche, et pourquoi

| | Pourquoi |
|---|---|
| **La page de connexion prend la porte sombre de Cause**, celle de la connexion et du mot de passe oublié, au lieu du crème de la planche | la saisie du code existe déjà (six cases, le code lu dans Mail sur un iPhone) ; la redessiner en ferait deux |
| **La recherche d'un client ne paraît qu'à partir de six clients** | en dessous, la liste tient dans l'écran |
| **La porte ne dit jamais si une adresse a été invitée**. La planche disait « Aucun artisan n'a invité cette adresse » | cette phrase aurait permis à n'importe qui de tester des adresses. Une adresse non invitée ne reçoit simplement aucun code ; la page le dit d'avance : « Pour les comptables qu'un artisan a invités. » |
| **Inviter demande votre mot de passe une seule fois**, au moment d'inviter, et seulement si vous ne l'avez pas tapé depuis dix minutes ; ensuite plus rien | une session volée qui inviterait sa propre adresse garderait une porte ouverte même après un changement de mot de passe. Retirer, non : c'est le geste qu'on fait vite |
| **« Ce que l'accès ouvre » ne cite que les dossiers arrêtés** | les mois en cours viennent au lot B ; l'écran ne promet que ce qui marche |
| **Elle reste connectée sans limite**, votre réponse du 14 décembre | sa session n'a pas de fin ; son navigateur garde la connexion 400 jours au plus, et chaque fichier téléchargé la prolonge. Elle ne retape un code que si elle se déconnecte ou change d'ordinateur. Ce qui protège : retirer l'accès coupe tout de suite |

## Ce qui n'est pas dans le lot A (lot B)

Les mois en cours et le réglage « Ce que votre comptable voit », le rangement par exercice et par mois (Ventes, Achats et frais, Banque), la recherche d'une pièce, « Nouveau depuis votre passage », le mois en .zip, le dossier de clôture.

## Ce qui protège

- Le comptable n'est pas un membre de votre entreprise : il ne voit ni devis, ni chantiers, ni clients. Il ne lit que les dossiers que vous avez arrêtés.
- Tout ce qu'il lit passe par une transaction en lecture seule : la base refuse toute écriture.
- L'entreprise qu'il lit se déduit de son accès, jamais de ce que son navigateur envoie. Un identifiant d'un autre cabinet rend une page introuvable.
- Chaque lecture de ses accès redit son adresse et le retrait dans la requête, en plus du mur de la base. **Trouvé par le parcours dans le navigateur** : son serveur d'essai traverse ce mur, et une adresse jamais invitée y recevait un code. Chez vous le mur tenait (la suite base le prouve) ; la règle ne dépend plus de lui seul.
- Un code : six chiffres, un quart d'heure, cinq essais, trois envois par quart d'heure, et une limite par machine à la porte.

## Les chiffres

| Contrôle | Résultat |
|---|---|
| `test-acces-comptable.ts` (règles, sans base) | 12 réussis, 0 échec |
| `test-acces-comptables-db.ts` (base, sous le rôle de l'appli) | 20 réussis, 0 échec ; rouge avant la migration ; une politique affaiblie exprès (sans le retrait) l'a fait rougir |
| Types, lint du lot | verts |
| Aucun tiret, aucune flèche, une seule recherche, pas de code mort, les couches, pas de pansement, chartes, nom Cause, chiffres dans la case | verts |
| `test-acces-comptable-e2e.ts` (le parcours des deux côtés, dans un navigateur) | 7 réussis, 0 échec, après deux rouges (ci-dessous) |
| Les écrans regardés | treize, des deux côtés, sur le téléphone et sur un ordinateur : ils suivent la planche, rien à reprendre |
| Batterie (niveau 3 : migration, sécurité), première | navigateur 244 sur 244, connexion derrière un proxy verte ; suites base 700 sur 703, les trois rouges venaient du lot, corrigés |
| Batterie rejouée après correction | suites base 703 sur 703, navigateur 244 sur 244, connexion derrière un proxy verte, aucun rouge. Sur `main` le 14 décembre |

## Ce que les contrôles ont trouvé

| Le rouge | Ce que c'était | La correction |
|---|---|---|
| Le parcours dans le navigateur, première fois | la suite cherchait la case du mot de passe au mauvais endroit | la suite, pas l'appli |
| Le parcours, deuxième fois | **un vrai défaut** : une adresse jamais invitée recevait un code sur le serveur d'essai | chaque lecture redit l'adresse et le retrait (plus haut, « Ce qui protège ») |
| « Mes données » | la sauvegarde que vous téléchargez oubliait les personnes invitées et ce qu'elles ont ouvert | elles y sont |
| Les actions sans rôle | les trois gestes de la porte du comptable n'avaient pas de garde de rôle, et c'est voulu : elle n'a pas de compte Cause | écrit noir sur blanc, avec la raison, là où le contrôle le demande |
| Qui atteint quoi | la page « Votre comptable » est fermée au commercial, et la liste ne le disait pas | ajoutée à la liste |

## Ce qui reste ouvert

| | Qui |
|---|---|
| Le lot B : les mois en cours, le rangement par exercice et par mois, la recherche d'une pièce, « Nouveau depuis votre passage », le mois en .zip, le dossier de clôture | à coder, sur votre « oui » |
| Prévenir le comptable par e-mail quand un dossier est arrêté | vous : pas codé |
| L'essai pour de vrai, avec votre comptable | sur votre espace, une fois mis à jour : Pour mon comptable, puis Votre comptable |
