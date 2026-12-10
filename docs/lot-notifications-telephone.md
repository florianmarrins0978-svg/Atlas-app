# Les notifications sur le téléphone : le lot

*9 décembre 2026. Ta demande : « Très bien, tu peux coder ça, ne lance pas de batterie. » Et ta décision du même jour : « il faut mettre qu'un bouton pour notification, pas pour SMS. Je veux pas qu'ils reçoivent des SMS. »*

**Où il en est** : codé sur la branche `claude/magical-cerf-2e30xe`, par-dessus les lots « devis sans date » et « accord avant le délai ». **Pas sur `main`** : le lot touche à la base (migration 0223), à la page publique de ton client, et ajoute un service worker. C'est le niveau 3, donc une batterie, et tu as dit de ne pas la lancer. Une seule batterie suffira pour les trois lots.

La planche : `https://florianmarrins0978-svg.github.io/Atlas-app/soignee/notifications-telephone.html`

**Aucun SMS, nulle part.** Ni interrupteur, ni envoi, ni frais. Un contrôle refuse le mot à l'écran et dans les types.

## Point par point, ce que la planche montrait

| Écran | Ce qui est codé | Où |
|---|---|---|
| Réglages, Notifications, la phrase du haut | « Ces rappels s'affichent sur votre écran d'accueil, et sur votre téléphone si vous le choisissez. » Les mots changent, la place reste | `NotificationsClient.tsx` |
| « Sur ce téléphone », avant « Ce que vous réglez » | la cloche, « Notifications », un interrupteur, « Elles arrivent même Cause fermé. » | `SurCeTelephone.tsx` |
| Tu allumes | l'iPhone pose sa question, une seule fois. « Autoriser » : « Activé sur ce téléphone. » et « M'envoyer un essai » | `SurCeTelephone.tsx` |
| « M'envoyer un essai » | la notification « Essai », « Les réponses de vos clients arriveront ainsi. » ; à l'écran, « Envoyé. » | `notifications-telephone.ts` (règle) |
| Tu refuses | « Refusé sur ce téléphone. Pour le rétablir : Réglages de l'iPhone, Notifications, Cause. » L'iPhone ne redemande jamais | `notifications-telephone.ts` (règle) |
| Dans Safari, sur iPhone | l'interrupteur grisé, et « Ajoutez d'abord Cause à l'écran d'accueil : dans Safari, Partager, puis Sur l'écran d'accueil. » | `notifications-telephone.ts` (règle) |
| « Sur l'écran verrouillé » | l'aperçu : « Correction demandée », le chantier et le client | `SurCeTelephone.tsx` |
| Sous chaque type, « Sur le téléphone » | un seul interrupteur, « Notification ». Grisé tant que ce téléphone n'a pas dit oui, caché quand le rappel est coupé | `SurCeTelephone.tsx` |
| Par défaut | seule « Réponse à un devis » est allumée | migration 0223 |
| La notification d'un client | le titre de la carte de l'accueil, puis le chantier et le client. **Jamais le message du client** | `notifications-telephone.ts` (règle) |
| Tu la touches | l'accueil s'ouvre, la carte en haut | `public/sw.js` |

## Ce qui sonne, et quand

| | Quand |
|---|---|
| **une réponse de client** : accepté, correction, autre date, retourné | dès qu'il répond sur sa page, sans le faire attendre |
| **sa réponse à l'accord avant le délai** : « Date confirmée », « Préfère attendre » | pareil, sous « Réponse à un devis » |
| **les rappels** que tu allumes (devis sans réponse, chantier sans devis, non facturé, facture impayée, devis caduc) | une tournée passe toutes les heures, **entre 8 h et 20 h**. Chaque rappel sonne **une fois**, quand il apparaît. La facture impayée se redit au rythme que tu as réglé. Plusieurs rappels à la fois font **une** notification : « 3 rappels », puis les deux premiers chantiers |

Le réglage « ce téléphone dit oui » vaut pour l'appareil (ton ordinateur a le sien). Le choix des types vaut pour l'entreprise.

## Décidé sans toi

| | |
|---|---|
| **la réponse à l'accord sonne sous « Réponse à un devis »** | c'est une réponse de ton client sur sa page, comme les quatre autres. Un interrupteur de plus aurait coupé l'écran en deux pour rien |
| **« Retour pas reçu » ne sonne pas** | il n'était pas sur la planche, et il se règle avec les envois |
| **dix appareils au plus par entreprise** | les plus anciens partent. Un téléphone remplacé ne laisse pas une adresse morte pour toujours |
| **rien la nuit** | un rappel né à 23 h sonne à la première tournée après 8 h. Les réponses de clients, elles, sonnent à toute heure : c'est toi qui attends |

## Fait autrement que la planche, et pourquoi

| | |
|---|---|
| **l'aperçu dit « Le chantier » et « le client »** | la planche montrait « Reprise de toiture, M. Faucher. », pris dans les données d'essai. À l'écran, ce serait inventer un client que tu n'as pas. Le titre, lui, est le vrai : « Correction demandée » |
| **la question de l'iPhone part avant tout le reste** | l'iPhone n'accepte la question que pendant le toucher même. Posée une seconde plus tard, il la refuse sans rien montrer |
| **un téléphone déjà autorisé se réinscrit tout seul** en ouvrant Réglages | s'il a été oublié côté serveur (abonnement expiré chez Apple, onzième appareil), tu n'as pas à couper puis rallumer |

## Un défaut trouvé en route, avant qu'il te coûte

La tournée lisait l'heure de Paris écrite en français, « 08 h ». Transformée en nombre, elle ne valait rien, et **la tournée se serait crue hors des heures à toute heure : aucun rappel n'aurait jamais sonné**, sans une erreur nulle part. Le contrôle neuf l'a vu rougir ; l'heure se lit maintenant autrement, et le contrôle reste.

## Ce qui protège tes clients et toi

| | |
|---|---|
| l'écran verrouillé ne montre jamais le message du client | il se lit par-dessus ton épaule |
| le serveur n'envoie qu'aux services d'Apple, Google, Mozilla et Windows | l'adresse vient du téléphone, donc de n'importe qui : sans cette liste, Cause enverrait des requêtes où on lui dit |
| chaque appareil est rangé sous l'isolation des entreprises | un artisan ne peut ni voir ni faire sonner le téléphone d'un autre |
| ta page de client n'attend jamais Apple | la notification part après sa réponse ; si elle échoue, la carte de l'accueil est là quand même |
| sans clés, Cause démarre quand même | l'interrupteur dit « Pas encore en service sur Cause. » |

## Ce qui reste à faire en dehors du code

| | Qui |
|---|---|
| **sur ton espace** : rien à régler. Les clés se créent au premier allumage, à côté de ta clé de session, et la tournée part avec le serveur | personne |
| **en production** : une paire de clés faite une fois (`node scripts/cles-notifications.mjs`) et gardée, et un appel toutes les heures sur `/api/cron/notifications`. Écrit dans `docs/DEPLOYMENT.md` | le jour du déploiement |

**Ne jamais refaire la paire de clés** : tous les téléphones déjà abonnés deviendraient muets, sans un message.

## Ce qui n'est PAS prouvé

| | Pourquoi |
|---|---|
| **la réception sur un vrai iPhone** | pas vérifiable ICI. À essayer sur ton espace une fois sur `main` : Cause posée sur l'écran d'accueil, allumer, « M'envoyer un essai », puis une vraie réponse de client, Cause fermé |
| **l'écran Réglages, regardé** | le regarder prend le port 3000 et un serveur ; tu as dit de ne rien lancer |
| **la suite base** `test-notifications-telephone-db.ts` | écrite, pas jouée : elle vide la base. Elle couvre l'abonnement sous le rôle de l'appli, l'isolation, le plafond de dix, une réponse poussée puis déchiffrée comme le ferait le téléphone, l'appareil effacé chez Apple oublié, la tournée de nuit, du matin, et sans répétition |
| **la batterie** | pas lancée, à ta demande |

## Joué ici, sans batterie

| Contrôle | Résultat |
|---|---|
| `test-notifications-telephone.ts` | 14 sur 14 (l'heure vue rouge d'abord) |
| `test-web-push.ts` | 7 sur 7 (chiffré par Cause, déchiffré comme le téléphone) |
| `test-env.ts` | 39 sur 39 (la paire de clés ou rien, vue rouge d'abord) |
| `test-mode-emploi.ts` | 32 sur 32 (une fiche et une question neuves) |
| types, lint | verts (0 erreur) |
| couches, code mort, pansement, tirets, flèches, chartes, couleurs, nom Cause, chiffre dans la case, recherche, TODO | verts |

## Ce que j'aimerais faire ensuite, avec ton « oui »

1. jouer les trois suites base des lots en attente (`test-notifications-telephone-db`, `test-accord-avant-le-delai-db`, `test-actions-gardees-db`) ;
2. regarder les écrans touchés (Réglages, Notifications ; le planning ; la page du client ; l'accueil) ;
3. une seule batterie pour les trois lots, puis `main`.
