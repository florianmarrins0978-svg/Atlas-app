# Bilan de la production Scaleway (16 décembre 2026)

**Sa demande :** *« depuis qu'on a déplacé l'application sur l'hébergeur
Scaleway, on a plein de problèmes qu'on n'avait pas avant. Au niveau du devis,
des factures, du planning. Là, j'ai essayé de scanner un ticket de gasoil, ça ne
fonctionne plus. Fais un check-up complet, refais des tests de tout, corrige
chaque bug et revérifie. »* Puis : *« vérifie que tu corriges tout à la racine,
et qu'il n'y ait pas d'empilement de code qui crée des failles »*.

`ARCHITECTURE.md` §708, §709, §710. Aucune migration.

---

## Le ticket de gasoil : la cause trouvée

**Complété le 22 décembre 2026 : il y en avait deux.** Celle-ci était vraie,
et venait après l'autre : la lecture elle-même était coupée avant la fin sur
un ticket d'une vingtaine de lignes, et ce bilan ne l'avait pas vue
(`docs/lot-ticket-coupe.md`).

Sur Scaleway, les fichiers vont dans un compartiment S3 ; sur son ancien
espace, sur le disque. Les deux rangeaient la photo sous un nom différent :

| | le nom de la photo |
|---|---|
| sur le disque | `entreprises/<son entreprise>/tickets/<numéro>.jpg` |
| sur Scaleway | `entreprises_<son entreprise>_tickets/<numéro>.jpg` |

L'enregistrement de l'achat vérifie que la photo est bien à lui, en regardant
le nom, et il attendait la première forme. Sur Scaleway, le ticket était donc
photographié, rangé, lu par l'IA, puis **refusé au moment d'enregistrer** :
« Cette photo de ticket n'est pas reconnue. »

Même chute, pour la même raison, sur deux autres gestes : **ranger un papier de
véhicule** et **joindre une facture faite hors de Cause** à une ligne de la
banque.

Aucun test ne pouvait le voir : la batterie range sur le disque, jamais dans un
compartiment S3. Le test neuf fait tourner le vrai rangement S3.

**Confiance : forte que c'était ça**, pas certaine. Ce qui le confirmera : un
ticket scanné et enregistré sur `app.cause.fr` une fois ce lot en ligne. Si
l'écran dit alors autre chose, c'est l'IA (crédit, plafond), et le message dit
laquelle.

## Ce qui a été regardé, et comment

Cette session n'a pas accès à `app.cause.fr` en tant qu'utilisateur, ni aux
journaux de Scaleway. Une **copie de la production** a donc été montée ici :
l'application construite comme en production, le stockage S3 sur un émulateur
avec verrou d'objet (comme `cause-fichiers`), sans Redis, une base aux 243
migrations. Puis un audit de sécurité ciblé sur ce que Scaleway change.

| Point | Verdict |
|---|---|
| `app.cause.fr` répond, base et stockage « ok », dernière version servie | oui |
| La connexion derrière Scaleway (origine et hôte) | oui |
| Les écrans (devis, factures, planning, Terminés, TVA, Réglages…) | 35 ouverts, tous sans erreur, sur la copie |
| Une photo rangée dans le compartiment S3, puis relue | oui |
| Le scan d'un ticket | lu par l'IA, puis **refusé à l'enregistrement** (ci-dessus) |
| La CI de `main` | rouge à chaque poussée depuis le matin, corrigée |

## Ce qui a été corrigé

| Défaut | Ce qu'il voyait | Maintenant |
|---|---|---|
| **Le nom de la photo sur Scaleway** | ticket, papier de véhicule, facture faite ailleurs : refusés | une seule façon de nommer un fichier, pour le disque et pour Scaleway |
| Un compte Anthropic sans crédit | « Erreur du fournisseur (400). » | « Cause IA est en pause : le crédit Anthropic de Cause est épuisé. » |
| Un compte OpenAI sans crédit | « Quota OpenAI dépassé. », comme une limite d'une minute | « Cause IA est en pause : le crédit OpenAI de Cause est épuisé. » |
| Un refus du fournisseur d'IA | compté au plafond IA de l'artisan, à chaque essai | n'est plus compté ; ce qui a pu être facturé, si |
| **Face ID** | le jeton du geste pouvait être fabriqué à la main, et une réponse volée rejouée | le jeton est scellé par le serveur et meurt en cinq minutes |
| `test-personne-db` | CI rouge à chaque poussée | corrigé |

Chaque défaut a d'abord eu son test rouge, puis sa correction, puis son vert.

## La vérification à la racine

Sa question : est-ce que des couches de code empilées créent des failles ? Trois
endroits en avaient, et c'est chaque fois la même forme : **une même décision
écrite plusieurs fois, et les copies qui divergent** quand la production change.

| Où | Combien de copies | Ce qu'elles faisaient | Maintenant |
|---|---|---|---|
| Le nom d'un fichier rangé | 2 façons de le fabriquer, 4 de le vérifier | le disque et Scaleway ne nommaient pas pareil ; une des 4 vérifications oubliait un contrôle de sécurité (`..`) | 1 et 1 (§709) |
| L'appel aux fournisseurs d'IA | 5 copies | deux copies avaient vieilli : un délai dépassé appelé « panne », une réponse payée non comptée | 1 (§708) |
| « Est-ce que l'artisan paie ce refus ? » | 2 listes | elles ne disaient pas la même chose | 1 (§708) |

Ce qui a été regardé et **laissé**, avec la raison :

| Point | Pourquoi pas maintenant |
|---|---|
| L'adresse IP écrite sur une preuve (devis accepté, facture reçue) se lit autrement que celle du limiteur : un client peut la choisir | elle accompagne une preuve sans la fonder ; la corriger avant de mesurer ce que Scaleway pose devant Cause pourrait écrire l'adresse de Scaleway pour tout le monde. À faire après la mesure (`TODO.md`, ligne 7) |
| Auth.js lit son adresse dans l'en-tête transmis, l'appli dans `ATLAS_URL_PUBLIQUE` | se règle dans les variables du conteneur (`AUTH_URL`), pas d'ici : une connexion cassée en production se répare mal depuis un téléphone (`TODO.md`, ligne 8) |
| Les gardes d'écran laissent passer quand la base ne répond pas | choix écrit, l'écran relit la base derrière et tombe ; l'audit n'a trouvé aucune porte (`TODO.md`, ligne 9) |
| `/api/health/diagnostic` montre ses propres en-têtes à qui l'appelle | c'est l'outil qui mesurera la ligne 7 ; rien d'une entreprise n'y passe |

## Corrigé noir sur blanc

- **J'ai d'abord écrit « c'est l'IA qui refuse, pas Scaleway ».** C'était
  incomplet : sur la copie, le scan allait jusqu'à l'IA, et je n'ai pas joué
  l'enregistrement. C'est l'audit qui a trouvé le refus du nom de la photo,
  propre à Scaleway.
- **J'ai d'abord cru que la production n'avait plus de crédit OpenAI.** C'est la
  clé de cette session qui est vide (473 lectures du banc « la photo reprend le
  logo », le même jour) ; celle de la production n'est pas lisible d'ici.

## Ce qui n'a pas pu être vérifié ici

| Point | Ce qui le dira |
|---|---|
| Son ticket enregistré sur `app.cause.fr` | un scan, une fois ce lot en ligne |
| Le crédit de ses comptes Anthropic et OpenAI | ses consoles, ou le message à l'écran |
| Les autres « bugs à droite, à gauche » : aucun ne s'est montré sur la copie | une capture de chaque message, ou la clé de lecture des journaux Scaleway (`docs/A-FAIRE.md` §20) |

## Ce qui attend sa décision ou son geste

| Ordre | Quoi | Qui |
|---|---|---|
| 1 | **Son essai gratuit sur `app.cause.fr` finit vers le 21 décembre**, et rien ne permet de s'abonner (pas de paiement branché sur Scaleway) : son entreprise passera en lecture seule | lui décide |
| 2 | **Son plafond IA en production : 5 € par mois.** Sur son banc, une variable l'en sortait ; elle n'existe pas sur Scaleway | lui décide |
| 3 | Le crédit de ses comptes Anthropic et OpenAI | lui |
| 4 | `ATLAS_EDITEUR_EMAIL` : l'adresse de son compte, dans les variables du conteneur `cause` (ouvre Idées reçues et Vocabulaire) | lui, sur Scaleway |
| 5 | Les rappels, les purges et les avis des conditions ne partent jamais : rien n'appelle les tâches planifiées sur Scaleway | à faire, sur son accord |
| 6 | Les clés des notifications (VAPID) | lui, déjà transmises |

Pour 1 et 2, la proposition : reconnaître **son** entreprise par l'adresse de
son compte, comme l'éditeur de Cause. Elle n'aurait ni essai qui finit, ni
plafond IA. Rien n'est codé sans son « oui ».

Pour 5, Scaleway sait appeler une adresse à heure fixe avec un en-tête secret
(déclencheur CRON du conteneur, `x-cron-secret`). Pas vérifié d'ici : la
console de Scaleway ne s'ouvre pas depuis cette session.

## La batterie

Niveau 3 (rayon de 175 points d'entrée, le devis, la connexion). Batterie
complète jouée le 16 décembre 2026 sur `93bc969`.

| Étape | Résultat |
|---|---|
| Types, style, mémoire du dépôt | verts |
| Suites du dépôt | vertes |
| Suites navigateur | **245 sur 246** |
| Connexion derrière un proxy | verte |

**Le seul rouge ne venait pas de ce lot.** `test-le-client-s-est-trompe-e2e`
choisit sur la page du client un jour tiré quarante-cinq jours plus loin. Ce
16 décembre, ce jour était le lundi 1er février 2027, et la page l'écrit
« le lundi 1er février 2027 », ce qui est juste. La suite n'attendait qu'un
nombre (« 1 », jamais « 1er ») : elle tombait chaque fois que son jour tombait
un 1er du mois. Rejouée sur `main` (`0137d8a4`), elle y est rouge de la même
façon ; corrigée (elle accepte « 1er »), elle est verte sur ce lot. Le produit
n'y est pour rien : le client voit et choisit bien sa date.

## En production

**Servi sur `app.cause.fr` depuis le 16 décembre 2026 au soir** (`baea1db`,
vérifié : la page de santé répond, et annonce ce commit).

Le premier déploiement a été refusé : les deux clés des notifications ont été
enregistrées dans la console Scaleway quarante secondes après la bascule, et
le formulaire de la console a remis l'image qu'il avait lue. La vérification
n'a donc jamais vu la nouvelle version, et l'image d'avant a été remise toute
seule : rien n'a été cassé ni perdu. La même version, construite ici comme
dans l'image, démarre en un dixième de seconde. Le déploiement relancé tel
quel est passé.

**Ce qu'il reste à faire de ton côté** : scanner un ticket de gasoil sur
`app.cause.fr`, et me dire ce que l'écran répond. C'est la seule preuve que
ce poste ne peut pas apporter.
