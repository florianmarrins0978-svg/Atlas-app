# Mes questions

Les questions posées en cours de route, avec leur réponse. Écrit en langage
courant, pas en jargon — c'est fait pour être relu dans six mois sans avoir à
tout redécouvrir.

**Document modifiable.** Corrigez, complétez, supprimez ce qui ne sert plus.
Une réponse qui a vieilli vaut moins que pas de réponse du tout : si un prix ou
une règle change, rayez l'ancienne plutôt que de la laisser traîner.

**Comment ce document est tenu** (règles inscrites dans `AGENTS.md`, donc
relues à chaque session) :

- Une question déjà traitée ici reçoit **le passage existant, cité tel quel** —
  pas une réponse reformulée de mémoire, qui risquerait de dire autre chose que
  la première fois.
- Une nouvelle question n'est ajoutée **qu'après accord explicite**. Elle n'y
  entre jamais toute seule.
- Si une réponse a changé, elle est corrigée ici et le changement est signalé.

---

## Sommaire

1. [Le compte développeur Apple : qui paie, et combien de temps ?](#1-le-compte-développeur-apple--qui-paie-et-combien-de-temps-)
2. [Faut-il une clé API pour que l'e-mail du client se remplisse ?](#2-faut-il-une-clé-api-pour-que-le-mail-du-client-se-remplisse-)
3. [Pourquoi l'adresse du client ne se met pas toute seule dans le mail ?](#3-pourquoi-ladresse-du-client-ne-se-met-pas-toute-seule-dans-le-mail-)
4. [Si l'application se fait pirater, qu'est-ce que je risque ?](#4-si-lapplication-se-fait-pirater-quest-ce-que-je-risque-)
5. [Comment faire signer un contrat à tous les utilisateurs ?](#5-comment-faire-signer-un-contrat-à-tous-les-utilisateurs-)
6. [Le dépôt est public : n'importe qui peut-il voler notre travail ?](#6-le-dépôt-est-public--nimporte-qui-peut-il-voler-notre-travail-)
7. [Concrètement, quels problèmes pose le dépôt public ?](#7-concrètement-quels-problèmes-pose-le-dépôt-public-)
8. [Faut-il héberger l'application pour pouvoir l'essayer en entier ?](#8-faut-il-héberger-lapplication-pour-pouvoir-lessayer-en-entier-)
9. [Ce que je vois là, est-ce le design final ?](#9-ce-que-je-vois-là-est-ce-le-design-final-)
10. [Qui voit quoi : moi, mes clients, leurs salariés ?](#10-qui-voit-quoi--moi-mes-clients-leurs-salariés-)
11. [Qu'est-ce qu'Atlas doit faire sur la plateforme de facturation ?](#11-quest-ce-quatlas-doit-faire-sur-la-plateforme-de-facturation-)
12. [L'agenda Google : mes artisans auront-ils des identifiants à saisir ?](#12-lagenda-google--mes-artisans-auront-ils-des-identifiants-à-saisir-)
13. [Pourquoi tous les boutons ont-ils la même forme ?](#13-pourquoi-tous-les-boutons-ont-ils-la-même-forme-)
14. [Le Calendrier d'Apple : puis-je le relier comme l'agenda Google ?](#14-le-calendrier-dapple--puis-je-le-relier-comme-lagenda-google-)
15. [Ma TVA, je la déclare tous les mois ou tous les trimestres ?](#15-ma-tva-je-la-déclare-tous-les-mois-ou-tous-les-trimestres-)
16. [L'IA se sert-elle de mes réglages pour faire les devis ?](#16-lia-se-sert-elle-de-mes-réglages-pour-faire-les-devis-)
17. [Le « deuxième cerveau » : ce qui apprend déjà, et ce qui ne retient rien](#17-le--deuxième-cerveau---ce-qui-apprend-déjà-et-ce-qui-ne-retient-rien)
18. [À quoi sert le catalogue, et pourquoi je ne peux rien y écrire ?](#18-à-quoi-sert-le-catalogue-et-pourquoi-je-ne-peux-rien-y-écrire-)
18 bis. [Le catalogue s'écrit maintenant — et non, il ne s'autoalimente pas](#18-bis-le-catalogue-sécrit-maintenant--et-non-il-ne-sautoalimente-pas)
19. [Une équipe part cinq jours en déplacement : comment on gère ça ?](#19-une-équipe-part-cinq-jours-en-déplacement--comment-on-gère-ça-)
20. [Si un client ne me paie pas, la TVA part quand même ?](#20-si-un-client-ne-me-paie-pas-la-tva-part-quand-même-)
21. [Quelle est la différence entre « Planning » et « Équipe » dans les réglages ?](#21-quelle-est-la-différence-entre--planning--et--équipe--dans-les-réglages-)
22. [Mes outils de calcul, on les range où dans l'application ?](#22-mes-outils-de-calcul-on-les-range-où-dans-lapplication-)
23. [L'application est-elle trop compliquée pour un artisan pressé ?](#23-lapplication-est-elle-trop-compliquée-pour-un-artisan-pressé-)
24. [Faut-il une licence pour se servir des données de l'INRAE ?](#24-faut-il-une-licence-pour-se-servir-des-données-de-linrae-)
25. [Peut-on ouvrir Atlas avec Face ID, au lieu d'un mot de passe ?](#25-peut-on-ouvrir-atlas-avec-face-id-au-lieu-dun-mot-de-passe-)
26. [Combien d'heures avons-nous passé à créer Atlas ?](#26-combien-dheures-avons-nous-passé-à-créer-atlas-)
27. [Le format de mes numéros de facture, c'est obligatoire ?](#27-le-format-de-mes-numéros-de-facture-cest-obligatoire-)
28. [Pourquoi la page que reçoit mon client n'a pas les couleurs de mon devis ?](#28-pourquoi-la-page-que-reçoit-mon-client-na-pas-les-couleurs-de-mon-devis-)
29. [Mon client peut-il modifier le devis ou la facture qu'il reçoit ?](#29-mon-client-peut-il-modifier-le-devis-ou-la-facture-quil-reçoit-)
30. [Combien de temps dois-je garder mes factures, et Atlas les garde-t-il ?](#30-combien-de-temps-dois-je-garder-mes-factures-et-atlas-les-garde-t-il-)
31. [Si je facture une entreprise ou une mairie, la TVA disparaît-elle de la facture ?](#31-si-je-facture-une-entreprise-ou-une-mairie-la-tva-disparaît-elle-de-la-facture-)
32. [Si je supprime un client, où reste sa facture ?](#32-si-je-supprime-un-client-où-reste-sa-facture-)
33. [Si un artisan supprime son compte, Atlas peut-il garder ses factures ?](#33-si-un-artisan-supprime-son-compte-atlas-peut-il-garder-ses-factures-)
34. [Que se passe-t-il quand je rattache un diagnostic à un chantier ?](#34-que-se-passe-t-il-quand-je-rattache-un-diagnostic-à-un-chantier-)
35. [Si l'abonnement se prend dans l'appli iPhone, combien Apple prend-il ?](#35-si-labonnement-se-prend-dans-lappli-iphone-combien-apple-prend-il-)
36. [Quand un client me paie, faut-il photographier un justificatif ?](#36-quand-un-client-me-paie-faut-il-photographier-un-justificatif-)
37. [Combien me coûte un client qui utilise Cause ?](#37-combien-me-coûte-un-client-qui-utilise-cause-)
38. [Faut-il un code SMS quand mon client accepte un devis ?](#38-faut-il-un-code-sms-quand-mon-client-accepte-un-devis-)
39. [Les copies toutes les heures vont-elles remplir la place chez Scaleway, ou ralentir l'appli ?](#39-les-copies-toutes-les-heures-vont-elles-remplir-la-place-chez-scaleway-ou-ralentir-lappli-)

---

## 1. Le compte développeur Apple : qui paie, et combien de temps ?

### Qui a besoin du compte ?

**Vous seul.** Une seule fois, pour votre entreprise.

Vos artisans ne paient rien et n'ont aucun compte à créer. Ils vont sur l'App
Store, ils téléchargent Atlas, ils s'en servent — exactement comme ils
téléchargent WhatsApp.

Le compte développeur, c'est **le droit de déposer une application sur l'App
Store**. Rien d'autre. Il ne concerne que celui qui publie.

### Une fois, ou tout le temps ?

**Tout le temps — 99 $ par an.**

Ce n'est pas un achat, c'est un abonnement. Tant que vous le payez, votre
application reste sur l'App Store et vous pouvez la mettre à jour. **Si vous
arrêtez de payer, elle est retirée du magasin.** Ceux qui l'ont déjà installée
la gardent, mais plus personne ne peut la télécharger.

Pour Android, c'est plus simple : **25 $ une seule fois**, à vie.

### Et l'automatisation du mail, elle coûte quoi ?

**Rien de plus.** Elle utilise l'application Mail déjà présente sur l'iPhone de
l'artisan.

Le web n'a pas le droit d'y toucher ; une vraie application, si. Le problème
disparaît parce qu'on n'est plus dans un navigateur, pas parce qu'on paie
quelque chose.

### En résumé

| | Qui paie | Combien | Quand |
|---|---|---|---|
| Compte Apple | Vous | 99 $ | Chaque année |
| Compte Google | Vous | 25 $ | Une seule fois |
| Vos artisans | Personne | 0 | — |
| Le mail pré-rempli | Personne | 0 | — |

**À prévoir en plus : un Mac.** Apple n'autorise la publication iOS que depuis
un Mac, et personne ne peut le faire à votre place — c'est votre compte et votre
identité qui engagent l'application.

---

## 2. Faut-il une clé API pour que l'e-mail du client se remplisse ?

**Non**, pas pour ce problème-là. Une clé ne peut pas remplir un champ qui
n'existe pas dans la fonction employée.

Il y a trois niveaux, et deux règlent la question sans rien payer :

**Aujourd'hui, sur le web — gratuit.** Le PDF est joint automatiquement, et
l'adresse du client est copiée dans le presse-papier : il ne reste qu'à la
coller dans « À : ».

**Dans l'application iOS/Android — gratuit aussi.** Le composeur de mail natif
accepte destinataire, objet *et* pièce jointe. Tout serait rempli d'un coup.
Aucune clé, aucun serveur : juste un module natif à ajouter au moment du vrai
build (voir question 1 pour le compte développeur).

**L'envoi vraiment automatique — là, oui.** Si le devis doit partir sans que
personne ne touche à rien, il faut un service d'envoi (Brevo, Postmark,
Resend…), donc une clé API, un compte, et un serveur pour garder cette clé au
secret. Une clé placée dans une page publique est une clé perdue.

---

## 3. Pourquoi l'adresse du client ne se met pas toute seule dans le mail ?

Parce que **le partage d'iOS n'a pas de champ destinataire**. Ce n'est pas une
erreur de programmation : ce partage peut envoyer vers Mail, WhatsApp ou
Messages, où « À : » n'aurait aucun sens. C'est aussi pour ça que l'objet reste
vide.

Sur ordinateur, l'adresse *est* remplie automatiquement — parce qu'on y emprunte
une autre voie.

### Le choix qu'il a fallu faire

Les deux voies s'excluent, et aucune ne fait les deux :

| | Destinataire rempli | PDF joint |
|---|---|---|
| Partage natif | non | **oui** |
| Lien `mailto:` | **oui** | non |

**Version retenue : le partage natif**, donc le PDF joint d'office, avec
l'adresse copiée dans le presse-papier pour n'avoir qu'à la coller.

> Une version « mail pré-rempli » a été essayée puis abandonnée : elle obligeait
> à joindre le devis à la main, ce qui est plus pénible sur un téléphone que de
> coller une adresse.

Ce compromis disparaît dans l'application native (question 2).

### Mise à jour du 2026-08-03 : dans Atlas, l'arbitrage s'inverse

Ce qui précède valait pour le site Arborea, où **le PDF était la livraison**.
Dans Atlas, la livraison est **la page du client** — c'est là qu'il choisit sa
date, et ce choix fait tourner la planification et la facture.

Le tableau ci-dessus reste exact, mais la case qui compte a changé : **c'est le
destinataire prérempli qu'on garde**, et le PDF voyage au bout du lien. Le
patron a tranché en ce sens : *« il faut que ça préremplisse automatiquement
soit le numéro de téléphone du client, soit l'adresse e-mail. »*

Et joindre le PDF serait désormais **nuisible** : le client le lirait et
répondrait « c'est bon » par retour de message, sans ouvrir la page — donc sans
date choisie et sans trace d'acceptation. Détail dans `ARCHITECTURE.md` §13.

---

## 4. Si l'application se fait pirater, qu'est-ce que je risque ?

> Ce qui suit n'est pas un avis juridique. Le détail est dans
> [`RGPD.md`](RGPD.md), et le contrat doit être écrit par un juriste.

### D'abord : détenir ces données est légal

Ce n'est pas interdit, c'est **encadré**. Le problème n'est jamais de détenir —
c'est de détenir sans le cadre.

### Votre position exacte

- Pour **vos abonnés artisans** → vous êtes responsable de traitement.
- Pour **les clients de vos artisans** → vous êtes **sous-traitant**, et
  l'artisan est le responsable.

Cette seconde relation impose un **contrat** (article 28 du RGPD). Sans lui,
vous êtes en tort *avant même* tout piratage.

### Ce que vous encourez en cas de fuite

- **Amende administrative (CNIL)** : jusqu'à 10 M€ ou 2 % du chiffre d'affaires
  mondial. En pratique, la CNIL commence souvent par une mise en demeure — mais
  l'absence totale de documentation fait basculer vers la sanction.
- **Pénal** : l'article 226-17 du Code pénal punit le défaut de sécurité de
  5 ans de prison et 300 000 € d'amende. Pour une société, le montant est
  quintuplé (1,5 M€). C'est le point que la plupart des gens ignorent.
- **Civil** : les personnes concernées peuvent réclamer des dommages.
- **Contractuel** : vos artisans peuvent se retourner contre vous.
- **Obligation immédiate** : vous devez alerter l'artisan **sans délai**. C'est
  *lui* qui a ensuite 72 heures pour prévenir la CNIL. Réagir en trois jours lui
  fait manquer son délai.

### Ce qui réduit vraiment le risque

| Levier | Effet |
|---|---|
| **Créer une société** plutôt qu'exercer en nom propre | Sépare votre patrimoine personnel. Le plus gros levier, et le moins cher |
| **Assurance cyber / RC pro** | Absorbe l'essentiel du coût d'une fuite |
| **Contrat de sous-traitance** | Obligatoire, et répartit les responsabilités |
| **Hébergement en Europe, chiffrement** | Réduit la faute retenue contre vous |
| **Ne pas garder ce qui ne sert plus** | Ce qu'on ne détient pas ne peut pas fuir |

---

## 5. Comment faire signer un contrat à tous les utilisateurs ?

**Les conditions générales suffisent.** L'article 28.9 accepte l'écrit « y
compris sous forme électronique » : pas de signature manuscrite, pas de papier.
Une case cochée en ligne est valable — c'est ce que font tous les services de ce
type.

Trois conditions pour que ça tienne :

1. **Un document distinct**, annexé aux conditions générales et non dilué
   dedans. Noyé dans vingt pages, un contrôleur peut estimer que l'artisan n'en
   a jamais eu vraiment connaissance.
2. **Une case non pré-cochée**, distincte de celle des conditions générales,
   avec le texte accessible **avant** de cocher.
3. **Une preuve conservée** : qui, quand, quelle version. C'est le point qu'on
   oublie — sans cette trace, l'acceptation est invérifiable le jour exact où
   elle compte.

> **Déjà construit.** Le mécanisme existe dans l'application : documents
> versionnés, cases jamais pré-cochées, et preuve conservée jusqu'à l'empreinte
> du texte exact accepté. **Les textes juridiques, eux, restent à écrire par un
> juriste** — ce sont des canevas sans valeur en l'état.

Dernier point : quand vous changerez de fournisseur d'IA, vous devrez **prévenir
les artisans à l'avance** et leur laisser la possibilité de s'y opposer.

---

## 6. Le dépôt est public : n'importe qui peut-il voler notre travail ?

### Ce que ça n'autorise pas

**Le code est protégé par le droit d'auteur dès son écriture.** Aucun dépôt à
faire, aucune formalité : il est à vous automatiquement.

Public ne veut pas dire libre de droits. Sans licence — et il n'y en a aucune
dans le dépôt aujourd'hui — personne n'a le droit de reprendre ce code, de le
modifier ou de le vendre. C'est « tous droits réservés » par défaut.

### Ce que ça permet quand même

**Lire, et copier dans les faits.** Un dépôt public peut être forké par
n'importe quel utilisateur GitHub — c'est accepté en le rendant public.

Surtout : la loi protège, mais elle ne défend pas toute seule. Poursuivre
quelqu'un qui copie coûte cher, prend des mois, et suppose de le retrouver.

### Ce qui compte vraiment

**La valeur n'est pas dans le code.** Un concurrent qui copierait tout n'aurait
ni les artisans, ni leurs grilles de tarifs, ni leur confiance, ni le service
qui va avec. Le code est reproductible ; la relation ne l'est pas.

**Le vrai risque du public n'est pas le vol, c'est la sécurité.** Un attaquant
peut étudier le code à loisir pour y chercher une faille : comment les jetons
sont fabriqués, où sont les vérifications, ce qui n'est pas contrôlé. Ça, c'est
concret.

### Les deux options, le jour où

| Option | Coût | Ce que ça règle |
|---|---|---|
| **Fichier LICENSE** « tous droits réservés » | 0 | Rend la position explicite au lieu d'implicite. Ne change pas qui peut lire |
| **GitHub Pro** | ~4 $/mois | Dépôt privé **et** site toujours en ligne : règle d'un coup le code, l'analyse RGPD et les documents internes |

> **Décision au 2026-08-01 : on laisse public.** Rien n'est déplacé, aucune
> licence ajoutée. À rouvrir si l'exposition devient gênante — l'option GitHub
> Pro reste de loin la moins chère.

---

## 7. Concrètement, quels problèmes pose le dépôt public ?

Complément de la question 6, qui répondait « le vol n'est pas le vrai risque »
sans dire lequel l'est.

### Les trois problèmes

**1. Le code serveur est lisible par tous.** Le plus concret. Un attaquant peut
l'étudier tranquillement pour chercher une faille : comment les jetons sont
fabriqués, où sont les vérifications, ce qui n'est *pas* contrôlé. Il n'a pas à
deviner, il lit.

**2. L'analyse RGPD est publique** — détaillée plus bas, c'est le point le moins
évident.

**3. Les documents internes sont publics.** Les coûts, l'exposition juridique,
les arbitrages. Et `AGENT.md`, qui expose la stratégie produit : ce qui est
construit, ce qui manque, où l'on va. Un concurrent y trouve une feuille de
route toute faite.

S'y ajoutent la configuration d'intégration continue et `.env.example`, qui
révèle quels fournisseurs sont utilisés.

### Ce qu'un dépôt privé ne protégerait PAS

Précision importante : dire que le privé « règle le code » est inexact.

L'appli statique publiée sur `github.io/Atlas-app/` est un site web. Son HTML et
son JavaScript sont lisibles par quiconque l'ouvre, dépôt privé ou non. C'est
inhérent au web, et aucun abonnement n'y change quoi que ce soit.

| | Dépôt public | Dépôt privé |
|---|---|---|
| Site en ligne | oui | **oui, même adresse** |
| Code serveur Next.js | lisible | **privé** |
| Documents internes | lisibles | **privés** |
| Analyse RGPD | lisible | **privée** |
| Appli statique dans le navigateur | lisible | lisible *(inévitable)* |

### Pourquoi l'analyse RGPD publique est gênante

`docs/RGPD.md` relève trois manques et l'écrit tel quel : **« État actuel : non
conforme »**.

**Avoir écrit ça est une bonne chose.** Devant la CNIL, un dossier qui recense
ses propres manques et le plan pour les combler vaut bien mieux que rien : ça
prouve une démarche, et c'est ce que le règlement attend. L'effacer serait une
erreur.

Le problème n'est pas le document, c'est sa visibilité. Comparaison : un carnet
d'entretien de camion où l'on note honnêtement « plaquettes à changer », c'est
exactement ce qu'il faut faire — mais on ne le scotche pas sur le pare-brise.

Trois choses échappent alors :

- **La maîtrise du moment.** Ce document se présente normalement quand on le
  demande, avec les corrections déjà en cours. Public, il se trouve à n'importe
  quel moment, y compris le pire.
- **Le choix du lecteur.** Pas seulement un contrôleur : un artisan qui hésite à
  confier son fichier clients, un concurrent qui cherche un argument, un client
  mécontent qui cherche un levier.
- **La nuance.** Le document dit aussi ce qui est déjà solide et ce qui est en
  cours. Celui qui tombe dessus retient trois mots.

**C'est temporaire.** Quand les trois écarts seront comblés, le document dira le
contraire et la gêne disparaîtra d'elle-même. La question n'est donc pas
« faut-il cacher quelque chose », mais « faut-il laisser ça lisible par tout le
monde pendant les quelques semaines où c'est encore vrai ».

---

## 8. Faut-il héberger l'application pour pouvoir l'essayer en entier ?

*Posée le 2026-08-01.*

**Non.** Vous pouvez essayer l'application entière, et la finir, sans l'héberger
nulle part. L'hébergement sert à **sortir** le produit, pas à le terminer.

### La confusion à dissiper d'abord

Deux choses portent le même mot et n'ont rien à voir :

| | Ce que c'est | Ce qu'il faut |
|---|---|---|
| **Un banc d'essai** | Un ordinateur qui monte pour vous dans le navigateur, le temps de vos essais | Votre compte GitHub, rien d'autre |
| **Un hébergement** | Une adresse permanente, ouverte à d'autres que vous | Un fournisseur, un contrat, 30 à 50 € par mois |

Le premier s'ouvre en cinq gestes — voir [`ESSAYER.md`](ESSAYER.md). Le second
est le point 3 du document [`A-FAIRE.md`](A-FAIRE.md).

### Ce que vous pouvez éprouver sans rien héberger

Tout ce qui fait le produit : le parcours du début à la fin, chaque écran,
chaque mot, chaque bouton, et les règles métier — les jours libres proposés au
client, les deux dates au maximum, le refus de facturer un devis jamais envoyé,
la reprise d'un devis retourné.

**Y compris la page du client, sur un vrai téléphone.** Dans l'espace de
travail, l'adresse est **publique dès la création** : le lien du devis est
ouvrable par n'importe qui. Vous l'envoyez à un proche, il choisit sa date depuis
son téléphone, et vous voyez le chantier se planifier. C'était auparavant un
réglage à faire à la main, impossible à viser sur un écran de téléphone — d'où
trois pages blanches d'affilée le 2026-08-01. **En contrepartie, n'y saisissez
que des données inventées** : l'adresse est ouverte à qui la possède, et le mot
de passe de démonstration est écrit dans ce dépôt public.

C'est là que se fait l'essentiel du travail de finition. Les six défauts trouvés
le 2026-08-01 l'ont tous été en regardant des écrans, jamais par un test vert.

### Les quatre choses qui échappent au banc d'essai

Aucune ne change ce que vous voyez à l'écran. Elles décident si le produit tient
dans la durée, pas s'il est juste.

| | Pourquoi cela ne se voit qu'hébergé |
|---|---|
| **La durabilité des fichiers** | Photos et enregistrements vont sur le disque du banc d'essai. En production ce mode est refusé au démarrage : c'est un autre code qui s'exécute |
| **Plusieurs machines à la fois** | La limite de connexions est partagée entre elles précisément pour cela. Avec une seule machine, le défaut ne peut pas apparaître |
| **Sauvegardes et restauration** | Ce sont des fonctions du fournisseur de base de données |
| **La charge réelle** | Un banc d'essai ne dit rien de dix artisans en même temps |

### Ce que l'hébergement apporte vraiment

Trois choses, et aucune ne s'appelle « essayer » :

1. **Une adresse permanente** — le banc d'essai s'arrête après trente minutes
   sans activité.
2. **D'autres utilisateurs que vous** — un artisan n'ouvrira pas un espace de
   développement.
3. **Le droit de confier de vraies données** — chiffrement, sauvegardes, et un
   contrat qui les garantit.

### Dans quel ordre s'y prendre

D'abord essayer, longuement. Il en sortira une liste de corrections — cela a été
le cas à chaque fois. Les traiter. Recommencer.

Quand plus rien ne gêne, l'hébergement devient utile : il ne servira plus à
finir le produit, mais à le sortir.

### La réserve qui vaut dans les deux cas

**Le devis part de votre messagerie, pas de l'application** — ni depuis le banc
d'essai ni depuis un hébergement. Le bouton ouvre votre SMS ou votre e-mail avec
le destinataire et le texte déjà remplis, et vous appuyez sur Envoyer. Décidé le
2026-08-03 ; le détail est au point 5 de [`A-FAIRE.md`](A-FAIRE.md), et cela ne
se règle pas non plus en hébergeant.

---

## 9. Ce que je vois là, est-ce le design final ?

*Posée le 2026-08-01.*

**Oui.** Même code, mêmes écrans, mêmes couleurs, mêmes polices. Ce que vous
avez sous les yeux n'est pas une approximation : c'est l'application. Rien ne
sera redessiné pour la publication.

### Trois choses changeront, toutes en mieux

| | Pendant les essais | Une fois installée |
|---|---|---|
| La barre d'adresse du navigateur | Présente, en haut | **Disparue** — plein écran |
| La vitesse | Chaque écran se compile à la volée | Instantané |
| Le badge noir « N » en bas à gauche | Présent | Disparu — c'est un outil de développement |

### La partie inattendue : deux chemins, pas un

Ce qui était relié à l'outil de fabrication iOS, c'étaient **les cinq maquettes
d'Arborea**, pas l'application. Publier en l'état aurait mis les maquettes sur
l'App Store. Le chemin existe, mais il restait à construire.

**Chemin A — l'App Store.** Une coque native qui affiche l'application
hébergée. Environ une journée de travail, mais elle suppose l'hébergement
d'abord, plus le compte Apple à 99 $ par an, plus un Mac, plus la validation
d'Apple à chaque mise à jour (voir question 1).

**Chemin B — sans App Store.** L'artisan ouvre l'adresse dans Safari, puis
« Ajouter à l'écran d'accueil ». Une icône apparaît, et l'application s'ouvre
**en plein écran, sans barre d'adresse — visuellement identique à une
application téléchargée**.

Coût : **zéro**. Pas de compte Apple, pas de Mac, pas de validation, et vos
corrections arrivent chez l'artisan immédiatement au lieu d'attendre Apple.

Ce que vous perdez : la vitrine de l'App Store. Pour un outil vendu par
abonnement à des artisans que vous démarchez, ce n'est pas là qu'ils vous
trouveront.

**Le chemin B est prêt** depuis le 2026-08-01 : icône, nom, ouverture en plein
écran. Il ne manque que l'hébergement, qui sert les deux chemins.

### Deux défauts corrigés à cette occasion

Ils ne se voyaient **que** sur un téléphone, une fois l'application installée —
jamais dans un navigateur d'ordinateur, jamais dans un test :

- **La barre d'état recouvrait le haut du contenu.** Le titre « VOS CHANTIERS »
  passait sous l'heure et la batterie.
- **L'indicateur d'accueil mangeait le bas de la navigation.** Les libellés
  « Chantiers / Planning / Terminés / Tarifs » se retrouvaient dessous.

Vérifiés en simulant un iPhone à encoche, pas en relisant le code.

### L'icône est provisoire

Un « A » en forme de chevron de charpente, dans les couleurs de l'application.
Volontairement simple : une icône provisoire qui chercherait à bien faire donne
l'illusion d'une décision prise, et personne ne la remplace jamais.

Pour la changer : remplacer `public/icone-source.svg` et lancer `npm run icones`.
Toutes les tailles se régénèrent d'un trait — un jeu d'icônes retouché taille
par taille finit toujours par diverger.

---

## 10. Qui voit quoi : moi, mes clients, leurs salariés ?

*Question posée le 7 août 2026, en construisant la page « Le vocabulaire de mon
métier ».*

### Le point de départ

> *« Est-ce que les utilisateurs auront accès à cette page ? Moi c'est ça que je
> ne veux pas. Je veux qu'il y ait mon application avec mon compte à moi, et
> ensuite qu'on crée un profil entreprise — c'est ce profil-là qu'on va vendre.
> Et il faut aussi que les entrepreneurs, au sein de leur profil entreprise,
> puissent avoir des profils pour leurs salariés : par exemple juste le planning
> et les devis, mais sans les prix. »*

### Trois niveaux, et pas deux

| Qui | Ce qu'il voit |
|---|---|
| **Vous, l'éditeur** | Tout, **plus** le vocabulaire du métier — qui sert à tous vos clients sans qu'ils y touchent |
| **Le patron d'une entreprise** — *ce qui se vend* | Toute son entreprise : chantiers, planning, devis, prix, factures, TVA, réglages, ses tarifs |
| **Le salarié** | Le planning et les chantiers, les devis **sans aucun montant** |

### Ce qui appartient au produit, et ce qui appartient au client

C'est la distinction qui commande tout le reste.

**Va avec l'application, chez tous vos clients :**

- **le vocabulaire du métier** — « charpentière champignonnée », « fendre en
  50 », « taille de cohabitation ». Ce sont des mots, pas des données de client :
  aucun nom, aucune adresse, aucun prix. C'est ce qui les rend partageables sans
  le moindre risque ;
- **vos règles de chiffrage**, dont celle-ci, que vous avez décidé de faire
  partir avec l'application (7 août 2026) :

  > *Chaque ligne doit pouvoir se vendre seule. Une prestation détachable — la
  > fente, l'évacuation, le dessouchage — porte son propre déplacement et sa
  > mise en œuvre, jamais son seul coût marginal. Ne pas ventiler au prorata du
  > temps : alléger la ligne principale, charger la détachable.*

  Le pourquoi, dans vos mots : *« si le client ne veut pas la fente, il va
  trouver le reste cher ; et s'il fait faire le reste par un autre artisan et
  nous prend juste pour la fente, 100 € ce n'est pas assez. »*

**Reste chez chaque client, et ne se partage jamais :**

- **la mémoire de ses corrections** — ce qu'il avait dicté, ce qu'il a
  finalement écrit sur son devis. C'est fait de ses chantiers, de ses libellés
  et de ses prix ;
- ses tarifs, ses clients, ses documents. Rien de tout cela ne traverse d'une
  entreprise à l'autre : c'est ce que garantit l'isolation posée en base
  (`ARCHITECTURE.md` §1).

### « Sans les prix » ne peut pas être un masquage à l'écran

Le point sur lequel il ne faut pas transiger. Cacher un montant dans la page ne
le retire pas de ce que la page a reçu : un salarié qui ouvre l'adresse du PDF,
ou qui regarde ce que son téléphone a téléchargé, verrait tout.

**Les montants ne doivent pas sortir du serveur** pour qui n'a pas le droit de
les voir — ni dans la page, ni dans le PDF, ni dans une réponse d'API. C'est
plus de travail qu'un test dans l'affichage, et c'est la seule version honnête :
un salarié qui découvre votre marge parce qu'il a su regarder, c'est pire que
pas de restriction du tout, puisque vous vous croyiez protégé.

### Tranché le 13 août 2026 : quatre rôles, et une portée qui se règle par personne

**Le salarié voit-il le planning de toute l'entreprise, ou seulement ses
chantiers à lui ?** Question posée le 7 août, réponse remise (*« attends, fais
déjà tout le reste, on en reparle après »*), puis donnée le 13 août :

> *« Accès à tout, mais le patron choisira s'il a accès qu'à ses chantiers ou à
> tout. »*

**Ce n'est ni l'une ni l'autre des deux options proposées.** C'est un réglage
**par personne**, posé sous le rôle du salarié : deux salariés peuvent ne pas
voir la même chose. Et **le défaut est « tout »** — un salarié invité ce matin
voit le planning entier tant que son patron n'a rien restreint. Restreindre est
un geste, pas un état de départ.

**Un quatrième rôle est ajouté le même jour : le commercial.** Il vend, il
n'engage pas.

| Qui | Ce qu'il voit |
|---|---|
| **Vous, l'éditeur** | Tout, **plus** le vocabulaire du métier |
| **Le patron** — *ce qui se vend* | Toute son entreprise, sans exception |
| **Le commercial** | Les chantiers, le planning, les devis **et les prix** — il en a besoin pour vendre. Ni les factures, ni la TVA, ni l'IBAN, ni les accès, ni l'abonnement. Il lit les tarifs, il ne les change pas |
| **Le salarié** | Le planning et ses chantiers, les devis **sans aucun montant**. Le patron choisit s'il voit tout le planning ou ses seuls chantiers |

### Le 30 août 2026 : un cinquième niveau, et une règle enfin appliquée

**Ce qui est AJOUTÉ : le rôle « Facturation ».** Une entreprise a souvent
plusieurs personnes au service administratif, chacune avec son compte. Elles
tiennent les clients, les devis et les factures — le relevé de TVA, les
paiements, les achats — et rien d'autre : ni les tarifs, ni l'IBAN, ni les
accès. Elles voient le planning, en lecture, pour savoir quand un chantier a eu
lieu avant de le facturer.

**Ce qui est CORRIGÉ, et c'est plus important.** La ligne « ni les factures, ni
la TVA » du tableau ci-dessus n'avait **jamais été appliquée** : jusqu'à cette
date, un commercial pouvait émettre une facture, la porter au relevé de TVA et
noter un paiement. Pire, l'écran qui donne les accès lui promettait « Les
factures et le relevé de TVA » — le patron lisait donc l'inverse de sa propre
décision au moment de la prendre.

**Ce que cela coûte, en une phrase :** un commercial ne peut plus clôturer un
chantier, parce que le bouton « Créer la facture » crée pour de bon la facture.

| Qui | Les factures | Le planning | Les devis |
|---|---|---|---|
| **Le patron** | oui | écriture | oui |
| **La facturation** | oui | **lecture seule** | oui |
| **Le commercial** | **non** | écriture, suppression comprise | oui |
| **Le salarié** | non | **lecture seule** | sa feuille, sans un prix |

Le détail est dans `docs/modele-des-roles.md`.

**Attention à un mot qui trompe :** dans Atlas, une « équipe » n'est pas un
groupe de personnes, c'est une **file du planning** — combien de chantiers
partent en même temps. « Équipe B » peut désigner deux ouvriers qui n'ouvriront
jamais l'application ; un commercial a un compte et ne conduit aucun chantier.
Les réglages tiennent donc **deux listes séparées** : *qui a accès*, et *vos
équipes*.

### Précisé le 23 août 2026 : le commercial s'élargit, le salarié se resserre

Question posée en corrigeant la sécurité des prix. Votre réponse :

> *« Si le salarié a accès au devis, c'est que c'est un commercial, et donc il
> aura accès au prix. Néanmoins, les salariés qui n'auront pas accès au prix
> seront ceux qui auront pour seul accès le planning. C'est pour ça que je t'ai
> demandé de mettre le PDF du devis sans les prix au planning. Les commerciaux
> auront accès à l'entièreté de l'application, sauf aux réglages pour modifier
> la mise en page des devis et aux informations liées à l'entreprise. Et les
> salariés, eux, auront accès qu'à la catégorie planning. »*

**Deux choses bougent par rapport au 13 août**, et il faut les dire plutôt que
de laisser les deux versions cohabiter :

| | Le 13 août | Le 23 août |
|---|---|---|
| **Le commercial** | chantiers, planning, devis et prix — *ni factures, ni TVA, ni IBAN, ni accès, ni abonnement* | **toute l'application**, sauf la mise en page des devis et les informations de l'entreprise |
| **Le salarié** | le planning et ses chantiers, les devis sans montant | **le planning, et rien d'autre** |

**Ce qui NE bouge pas, et qui répond à la question des prix :** *« il lit les
tarifs, il ne les change pas »* (13 août). Un commercial se sert des prix pour
chiffrer ; il ne redessine pas vos grilles. C'est exactement ce qui a été codé
le 23 août — l'écran « Mes prix » et l'action qui y pose un montant sont
réservés au patron, côté serveur et plus seulement à l'affichage.

**Et le PDF sans les prix prend enfin tout son sens.** Si le salarié ne voit que
le planning, c'est là — et nulle part ailleurs — qu'il ouvre la feuille de son
chantier. Le document sans montants n'est pas un confort : c'est **le seul**
document qu'il verra jamais.

### Fait le 25 août 2026 — ce paragraphe disait le contraire jusque-là

**Ce qui suit remplace un paragraphe devenu faux**, et c'est pour cela qu'il est
réécrit plutôt que complété : il disait *« rien de ce tableau n'est en place »*,
et s'y fier aujourd'hui ferait redemander un travail déjà livré.

Le 25 août, vous avez redemandé la même chose dans vos mots — *« il faut qu'il
leur crée un compte salarié […] chaque utilisateur possède son propre compte et
sa propre session »*, et *« les restrictions doivent être appliquées côté
serveur, et pas uniquement en masquant des boutons ou des pages »*. C'est
exactement ce qui a été codé.

**Où ça se passe :** Réglages → Équipe → « Qui a accès ». Vous y créez un
compte — un nom, une adresse, un mot de passe que vous lui dites —, vous
choisissez son rôle, et vous le retirez quand il part. Deux listes sur cet
écran, jamais mélangées : *qui a accès* (des comptes) et *vos équipes* (des
files du planning).

| | Ce qu'il atteint |
|---|---|
| **Patron** | tout Atlas |
| **Commercial** | toute l'application, sauf la mise en page des devis, l'identité de l'entreprise, les accès, l'abonnement et l'export |
| **Salarié** | le planning, sa feuille de chantier sans un seul montant, et ses propres réglages |

**Et « sans les prix » n'est plus un masquage.** Un salarié qui taperait
l'adresse d'un devis, de son PDF ou d'une facture est refusé **par le serveur** :
la page n'est pas rendue, le fichier n'est pas produit. C'est ce que ce
paragraphe-ci exigeait depuis le 7 août, et c'est tenu.

**Ce que le patron voit du planning d'un salarié :** tout, ou les seuls
chantiers de son équipe — un réglage **par personne**, comme vous l'aviez
demandé. Le défaut est « tout ».

**Ce qui reste ouvert, et il faut le dire :** un commercial ne LIT pas encore
vos tarifs, alors que votre règle du 13 août dit qu'il les lit sans les changer.
Cet écran-là doit être dessiné avant d'être codé — un prix qu'on ne peut pas
toucher, ça se montre. Il est noté dans `TODO.md`.

---

## 11. Qu'est-ce qu'Atlas doit faire sur la plateforme de facturation ?

*Question posée le 8 août 2026, après que j'ai demandé si une plateforme de
facturation électronique était en vue.*

### La réponse courte : rien, et c'est une décision, pas un oubli

Elle a été prise le 31 juillet 2026 et elle tient. `AGENT.md` §6, mot pour mot :

> La facturation électronique conforme (numérotation inviolable, archivage,
> Factur-X/UBL/CII, obligations 2026/2027) est un projet à part et un risque
> juridique. On s'y branche par **API** sur un outil existant (Pennylane,
> Evoliz, Tiime, Sellsy, Abby…).

Et la ligne qui suit, qui est la vraie règle :

> **Le rôle de l'agent est donc de préparer, pas d'émettre.**

Atlas rassemble les lignes, le client, les taux, la période. L'outil comptable
émet le document légal **et en porte la responsabilité**. C'est inscrit comme
définitif dans `MVP.md` — « hors périmètre définitivement, pas *pas encore* ».

**Pourquoi on ne le recode pas.** Une facture non conforme n'est pas un défaut
d'affichage, c'est un risque légal pour l'artisan. Et une numérotation cassée
ne se rattrape pas après coup : elle se traîne sur tout un exercice.

### Ce que je dois faire, alors

Une seule chose, et c'est le point 6 de la liste de `AGENT.md` §9 : **brancher
l'outil comptable par API**. Concrètement, le jour où vous en avez un — envoyer
vers lui ce qu'Atlas a déjà préparé, récupérer le numéro et le document qu'il a
émis.

C'est un lot de travail ordinaire, quelques jours. Il ne peut pas commencer
avant que l'outil soit choisi : chacun a son API.

### Ce qui existe déjà dans Atlas

| | |
|---|---|
| Facture pré-remplie depuis le devis | fait — c'est l'arrêt 3, un appui si rien n'a bougé |
| Numérotation `F2026-0001`, continue, sans trou | fait — un compteur par entreprise, incrémenté d'un seul coup en base |
| PDF de la facture | fait |
| Relevé de TVA collectée | fait — calculé à partir des factures émises |

### Ce qui n'existe pas, et qu'il ne faut pas croire acquis

- **Aucun format d'échange** : ni Factur-X, ni UBL. Le PDF d'Atlas est un PDF,
  pas une facture électronique au sens de la réforme.
- **Aucun archivage à valeur probante.** La numérotation est continue, ce qui
  est le minimum, mais rien ne prouve qu'un enregistrement n'a pas été modifié
  après coup.
- **Aucun raccordement** à une plateforme agréée, ni à l'annuaire des
  destinataires.

### Le point qui a une date — et qui vous concerne vous, pas Atlas

La réforme oblige d'abord à **recevoir** ses factures fournisseurs par une
plateforme agréée, puis, plus tard, à **émettre** les siennes. Les échéances
annoncées sont **septembre 2026** pour la réception et **septembre 2027** pour
l'émission des petites entreprises.

Deux réserves, posées franchement :

1. **Ce calendrier a déjà été décalé deux fois**, et je ne peux pas le vérifier
   depuis l'environnement de développement — son mandataire réseau refuse les
   sites publics. **À confirmer par un comptable**, pas par moi.
2. **Cela vous concerne comme entreprise, pas comme éditeur.** Eden Nature
   devra passer par une plateforme agréée pour ses propres factures, qu'Atlas
   existe ou non. Et chaque artisan qui utilisera Atlas aussi.

C'est une raison de plus de brancher un outil comptable plutôt que d'en
réécrire un : l'outil, lui, sera à jour de la réforme — c'est son métier, et
c'est ce que vous lui payez.

### Où ça en est

**La réponse a changé le 26 septembre 2026.** Ce qui suit, écrit le 8 août,
supposait qu'Atlas choisirait UN outil pour tous. Votre décision : *« Pennylane
et toutes les applis compatibles avec la nôtre. L'utilisateur connecte son
compte de facturation à notre appli, et après elles communiquent entre elles
lors de l'envoi de la facture. »*

Chaque artisan branche donc **son propre compte**, une fois, dans Réglages ; à
l'envoi d'une facture, Atlas la transmet et c'est son outil qui l'émet.
Pennylane d'abord, les autres ensuite, un par un. Ce qu'il vous reste à faire
est au point 6 de [`A-FAIRE.md`](A-FAIRE.md).

*Le 8 août :* **vous n'aviez aucun logiciel de comptabilité** ; la question
était alors « lequel prendre ».

**Ce que ça ne bloque pas** : ni l'essai d'Atlas, ni sa finition. Comme les
autres points de `A-FAIRE.md`, cela bloque le fait de le confier à un vrai
artisan avec de vrais clients.

---

## 12. L'agenda Google : mes artisans auront-ils des identifiants à saisir ?

*Posée le 9 août 2026 :* « une fois que j'aurai créé la clé API pour l'agenda
Google, les utilisateurs, quand je vais commercialiser l'application, eux, ils
auront juste à rentrer leurs identifiants, c'est tout ? »

### Non — et c'est plus simple que ça pour eux

Il y a **deux choses différentes** derrière le mot « identifiants », et les
confondre fait imaginer un parcours invendable.

| | Ce que c'est | Qui s'en occupe |
|---|---|---|
| **Les identifiants de l'application** (client ID + secret) | L'identité d'Atlas auprès de Google. Ce n'est pas un compte utilisateur | **Vous, une seule fois, pour tous** |
| **Le compte Google de l'artisan** | Son agenda à lui | **Lui** — mais il n'a rien à taper |

Concrètement, pour un artisan qui achète Atlas : il ouvre son planning, appuie
sur « Relier mon agenda Google », l'écran de Google s'ouvre, il se connecte
comme partout ailleurs, il accepte. **Fin.** Aucun projet Google à créer, aucun
mot à comprendre.

**Alors à quoi servent les trois cases dans « Mon agenda » ?** À vous,
aujourd'hui, tant qu'aucune configuration n'est posée sur le serveur — et plus
tard à l'artisan qui voudrait son propre projet Google. L'application regarde
d'abord ce que l'entreprise a saisi, et retombe sur votre configuration sinon.
Vos artisans ne verront jamais ces cases.

### Ce que ça coûte

**Rien en argent.** Le projet Google est gratuit, l'API Agenda est gratuite, et
son quota libre est très au-delà de ce qu'une centaine d'artisans
consommeraient.

### Le vrai obstacle, et il n'est pas technique

**Tant que Google n'a pas validé l'application, l'accès est limité à une
centaine de comptes que vous inscrivez à la main.** Suffisant pour vous et vos
premiers artisans ; bloquant au cent-unième.

Pour aller au-delà, Google demande une vérification :

| Ce qu'il faut | Remarque |
|---|---|
| Un nom de domaine dont vous prouvez la propriété | Il vous en faudra un de toute façon |
| Une politique de confidentialité **en ligne** | Le contenu existe déjà (`docs/RGPD.md`), il faut la publier |
| Une page d'accueil publique | Idem |
| Une vidéo montrant l'usage que vous faites de l'agenda | Quelques minutes d'écran |
| **Plusieurs semaines de délai** | C'est le vrai coût |

**Une réserve, écrite parce qu'elle compte.** À ma connaissance, l'agenda relève
des permissions dites « sensibles » — vérification gratuite mais longue — et non
des « restreintes », qui exigent en plus un audit de sécurité payant. **Je n'ai
pas pu le confirmer** : le réseau de l'environnement de développement refuse les
pages de Google. À vérifier avant d'annoncer une date de lancement.

### Ce qu'il faut en retenir pour le calendrier

**Lancez la demande de vérification tôt**, pas la semaine où vous voulez vendre.
C'est le genre de délai qui ne se rattrape pas.

---

## 13. Pourquoi tous les boutons ont-ils la même forme ?

*Posée le 11 août 2026 :* « comment ça ce bouton est sur vingt-sept écrans ? tu
peux m'expliquer » — puis, le lendemain, en voyant sur la feuille d'envoi de son
devis un bouton carré à côté d'une capsule : « remplace tous les boutons
rectangulaires par les boutons arrondis ».

### La réponse courte

**Parce qu'une forme est une phrase.** Dans Atlas, la capsule pleine, en vert
pin, veut dire exactement une chose : *appuie ici, c'est l'action de cet écran*.
Si deux écrans la disent avec deux dessins différents, il faut la réapprendre à
chaque fois — et surtout, on doute : *est-ce que celui-là fait vraiment la même
chose ?*

C'est aussi pour cela que **les champs et les cartes gardent leurs coins presque
droits** (4 px). Le rayon n'est pas une décoration, c'est un panneau : arrondi
plein = on touche, presque droit = on lit. Tout arrondir aurait effacé la
distinction.

### Une correction, parce que je vous ai donné un faux chiffre

**« Vingt-sept écrans » était faux, et c'est moi qui l'ai écrit.** J'avais compté
les fichiers, pas les écrans — les huit maquettes de travail (`/design/…`), qui
ne sont pas votre application, étaient dans le tas.

Le vrai décompte, au 12 août 2026 :

| | Combien |
|---|---|
| Écrans du produit qui portent le bouton partagé | **8** (11 boutons) |
| Écrans d'erreur, qui le prennent par une pièce commune | **9** (1 bouton) |
| Maquettes de travail, hors application | 8 |
| **Total réel dans votre application** | **17 écrans** |

Le code ne porte plus le chiffre, il porte **la commande pour le recompter** —
un nombre écrit à la main dans un commentaire est faux le mois suivant, et
personne ne le vérifie.

### Pourquoi la capsule, et pas autre chose

Vous avez choisi la cinquième de huit propositions dessinées le 11 août
(maquette 28). Le bouton d'avant pesait par **trois** choses à la fois, et vous
n'en avez nommé qu'une — « trop gros, carré, pas esthétique » :

| Ce qui pesait | Avant | La capsule |
|---|---|---|
| La hauteur | 58 px, près d'un dixième de votre écran | 43 px |
| La largeur | il touchait les deux marges, donc rien ne le contenait | juste la largeur du mot |
| La forme | presque droite, 5 px de rayon | pleinement arrondie |

Elle est **plus petite que ce qu'elle remplace**, alors qu'elle a l'air plus
présente : c'est la largeur libre qui fait ça, pas la taille.

**Une chose à savoir sur la comparaison que je vous avais montrée d'abord :
elle mentait.** J'avais découpé chaque bouton au ras, et deux boutons de
largeurs différentes affichés dans deux colonnes de même largeur donnent
l'impression inverse de la vérité — la capsule paraissait plus grosse. La
planche a été refaite en photographiant l'écran entier.

### Ce qui empêche que ça reparte dans tous les sens

Le 12 août, trois écrans dessinaient encore leur bouton à la main : ils avaient
été écrits avant la capsule et ne l'avaient jamais su. **C'est vous qui l'avez
vu, pas nous** — d'où un contrôle automatique
(`scripts/test-boutons-arrondis.ts`) qui refuse désormais tout bouton
rectangulaire ajouté dans l'application. Il tourne à chaque livraison.

Il ne regarde que **la forme**, volontairement : deux boutons (la connexion, les
documents légaux) doivent rester des boutons de formulaire, et les forcer à
passer par la pièce commune casserait leur envoi. La forme, elle, est la même
pour tous.

### Ce que ça vous coûte quand vous changez d'avis

**Un seul fichier à toucher**, `src/components/atlas/PrimaryButton.tsx` : les 17
écrans suivent. C'est tout l'intérêt d'avoir une pièce commune plutôt que
dix-sept dessins — le jour où la capsule ne vous plaît plus, ce n'est pas
dix-sept corrections, c'en est une.

---

## 14. Le Calendrier d'Apple : puis-je le relier comme l'agenda Google ?

*Posée le 12 août 2026*, capture du Calendrier d'Apple à l'appui : « je peux
connecter ce calendrier à mon appli ? »

### Oui — mais ce n'est pas le même travail que Google

**D'abord, une distinction qui change tout : le Calendrier d'Apple n'est qu'une
vitrine.** Il affiche aussi bien un compte iCloud qu'un compte Gmail ou un compte
professionnel. Ce n'est donc pas « le Calendrier » qu'on relie, c'est le compte
qui est derrière.

| Ce qu'il y a derrière la vitrine | Ce que ça coûte |
|---|---|
| Un compte **Google** | **Rien à écrire.** Le code existe déjà ; il reste vos identifiants Google ([A-FAIRE §7](A-FAIRE.md)) |
| **iCloud** | Un fournisseur en plus, et un parcours moins confortable — voir ci-dessous |
| **Outlook / Exchange** | Un troisième raccordement, encore différent |

**Vous avez répondu iCloud**, et vous voulez **les deux sens** : qu'Atlas lise
vos rendez-vous, et qu'il y écrive vos chantiers.

### Pourquoi Apple demande plus de gestes que Google

Chez Google, l'artisan appuie sur un bouton, l'écran de Google s'ouvre, il
accepte, c'est fini — il n'a rien à taper (voir question 12).

**Apple n'offre pas d'équivalent pour l'agenda.** Le bouton « Se connecter avec
Apple » existe, mais il ne donne accès qu'à une identité, jamais au calendrier.
Le seul chemin praticable est le protocole *CalDAV*, avec un **mot de passe
spécifique à l'application** que vous générez sur votre compte Apple.

| | Google | iCloud |
|---|---|---|
| Ce que l'artisan fait | Il appuie, il accepte | Il va sur son compte Apple, génère un mot de passe de 16 caractères, le recopie dans Atlas |
| Ce qu'Apple exige | — | La double authentification activée sur le compte |
| Écrire dans l'agenda | Possible, permission à part | Possible, sans permission supplémentaire |
| Portée de l'accès | **L'agenda seul** | **Tout l'iCloud** — mail, contacts, fichiers |

### Les trois réserves, écrites parce qu'elles comptent

**1. Le mot de passe ouvre tout l'iCloud, pas seulement l'agenda.** Apple ne
sait pas restreindre un mot de passe spécifique à un seul service. Atlas le
chiffre au repos comme il chiffre les jetons Google
(`src/server/agenda/secret-au-repos.ts`), mais le chiffrement protège d'une
sauvegarde recopiée, pas de l'étendue de ce que la clé ouvre. C'est la vraie
différence avec Google, et elle ne se corrige pas côté Atlas.

**2. Apple ne documente pas publiquement ce canal.** Il fonctionne depuis des
années et de nombreux logiciels s'en servent, mais il n'y a **aucun engagement**
d'Apple : cela peut cesser du jour au lendemain, sans préavis. Le raccordement
Google, lui, repose sur une interface publique et versionnée.

**3. Écrire est un geste qui ne se reprend pas tout seul.** Atlas posera des
rendez-vous dans votre agenda personnel. Il ne touchera **jamais** ce qui ne
vient pas de lui, et ce qu'il a posé se retire d'un geste — mais c'est une
décision, pas un réglage par défaut.

### Ce que ça coûte en argent : rien

Et sur ce point, **Apple est moins cher que Google** : pas de compte
développeur, pas d'écran de consentement à faire valider, pas de plafond de cent
comptes de test, **pas de semaines d'attente**. Là où Google impose une
vérification avant de commercialiser ([A-FAIRE §8](A-FAIRE.md)), iCloud ne
demande la permission de personne.

### Ce que je n'ai pas pu vérifier d'ici

**Le réseau de l'environnement de développement refuse `caldav.icloud.com`** —
essayé le 12 août 2026, connexion refusée. Tout ce qui touche au comportement
réel d'Apple devra donc être éprouvé **sur votre banc d'essai**, pas ici. C'est
la même situation que pour Google, et elle se traite pareil : la logique qui
décide vit dans un module qui ne parle à personne et qui, lui, s'éprouve
entièrement ici.

### Ce qui a été fait le jour même

Vous avez répondu *« code pour qu'on puisse lire et écrire dans cet agenda »* —
c'est écrit. Vous collez votre adresse iCloud et le mot de passe pour les apps ;
Atlas trouve vos agendas, cesse de proposer les demi-journées déjà prises, et —
**si vous l'allumez** — pose vos chantiers dans le calendrier que vous désignez.
Débrancher les retire.

**Ce qui n'a PAS pu être vérifié, et qu'il faut lire comme tel :** aucun échange
réel avec iCloud n'a eu lieu ici — le réseau de l'environnement de
développement le refuse. Les contrôles couvrent tout ce qui *décide* ; ce qui
reste à éprouver, c'est le dialogue avec Apple lui-même, et cela demande votre
compte. **Attendez-vous à un premier essai qui échoue** : ce sera dit à l'écran,
avec la phrase d'Apple telle quelle.

### Ce que ça ne change pas

Ce qui décide quelles demi-journées sont prises, et comment elles se fondent
dans votre planning, est **commun à tous les agendas** et ne bouge pas d'une
ligne (`src/lib/agenda-externe.ts`). Le nouveau code n'ajoute qu'une chose : la
manière d'aller chercher les rendez-vous. Deux fournisseurs, une seule règle —
c'est ce qui évite que le planning finisse par répondre différemment selon le
calendrier branché.

## 15. Ma TVA, je la déclare tous les mois ou tous les trimestres ?

*Posée le 2026-08-12.* Vous aviez raison de le demander : l'écran était découpé
en trimestres, et personne n'avait écrit pourquoi.

### La réponse courte

**Tous les mois, par défaut.** La déclaration de TVA au régime réel normal —
le formulaire CA3 — est mensuelle. Le trimestre n'est pas un choix libre : c'est
une **option**, ouverte seulement si votre TVA due de l'année précédente est
**inférieure à 4 000 €**. Au-dessus, on revient au mois.

### Ce qui change en 2027, et qui vous concerne

Il existe encore aujourd'hui un troisième cas : le **régime réel simplifié**,
une déclaration annuelle avec deux acomptes en juillet et décembre. **Il
disparaît au 1er janvier 2027** — voté à l'article 38 de la loi de finances pour
2025 (loi n° 2025-127 du 14 février 2025), ses modalités ajustées par celle pour
2026. Toutes les entreprises basculent alors au réel normal : mensuel ou
trimestriel.

Autrement dit, **la question « mois ou trimestre » sera la seule qui se pose**.
C'est pour cela que l'application ne propose que ces deux-là.

### Ce qu'Atlas ne vous dira jamais, et pourquoi

**Lequel des deux vous concerne.** Le seuil des 4 000 € porte sur la TVA
**due** : ce que vous avez collecté *moins* ce que vous déduisez sur vos achats.
Atlas ne connaît que la première — il ne voit ni votre gazole, ni votre
tronçonneuse, ni votre assurance.

Il ne peut donc pas calculer si vous avez droit au trimestre, et il ne doit pas
le laisser croire. C'est la même règle que pour les prix : sans source fiable,
on n'écrit pas. **Votre comptable tranche ; l'application obéit.**

### Où ça se règle

**Réglages → Votre TVA**, deux boutons : « Tous les mois » ou « Tous les
trimestres ». Le mois est coché d'avance, puisque c'est le défaut légal. L'écran
de TVA et son calendrier suivent votre choix — douze mois d'un côté, quatre
trimestres de l'autre.

---

## 16. L'IA se sert-elle de mes réglages pour faire les devis ?

*Question posée le 13 août 2026, en dessinant l'écran des tarifs.*

### Oui — et dans un ordre précis, qui ne laisse aucune place à l'invention

Quand Cause doit mettre un prix sur une ligne du devis dicté, il fait toujours
la même chose, dans cet ordre (mis à jour le 15 décembre 2026) :

| | Ce qu'il fait |
|---|---|
| **1** | Le prix que vous avez **dicté** pour ce chantier passe avant tout |
| **2** | Puis **vos grilles** (Réglages, Mes prix), puis **vos tarifs**. Un seul tarif répond : il le prend, tel quel |
| **3** | Plusieurs tarifs répondent : il prend **celui que la ligne nomme en entier, le plus précis**. Une ligne « Pose de pavé granit » prend « Pose de pavé granit » ; une ligne « Pose de pavé » prend « Pose de pavé », même si le granit existe. Si la ligne n'en nomme aucun en entier, ou deux qui ne vont pas ensemble, **il ne choisit pas** : il vous les montre |
| **4** | Aucun tarif : **votre prix d'achat** chez un fournisseur, plus votre marge |
| **5** | Rien de tout cela : la ligne reste **« à chiffrer »**, jamais à zéro |

Le code le dit dans ces mots : *« jamais de prix inventé, jamais de choix
arbitraire »*. Le point 3 a changé le 15 décembre 2026, avec votre accord :
avant, deux tarifs proches (« Élagage » et « Élagage haute tige ») vous
laissaient toujours choisir, même sur une ligne qui disait juste « élagage ».

### Vos tarifs s'apprennent de vos devis (15 décembre 2026)

Le prix écrit sur une ligne d'un devis devient un tarif de **Mes tarifs** quand
la tâche n'en a pas encore : « Pose de pavé, 50 € le m² ». Que le devis soit
le vôtre ou celui de votre commercial.

| | Ce qui se passe |
|---|---|
| un tarif né d'un devis | il suit le dernier prix écrit |
| un tarif que vous avez posé ou retouché | **il ne bouge jamais**, quel que soit le devis |
| un tarif que vous avez supprimé | il ne revient pas |
| une haie | son prix va dans votre grille, par essence (« Photinia, 15 € ») |

### Ce qui ne part JAMAIS chez un fournisseur d'IA

**Votre identité — nom, adresse, SIRET, IBAN — n'est jamais envoyée au modèle.**
Elle est recopiée dans le document au moment où il est créé, c'est tout. Ce qui
identifie votre entreprise et votre banque ne sort pas de chez vous.

Ce qui sert au modèle, en revanche : **le vocabulaire du métier** (les mots, pour
comprendre votre dictée) et **ce que vous avez chiffré par le passé**.

### Le problème que cette question a fait apparaître

Le calcul du point 3 s'appuie sur **cinq chiffres enregistrés pour votre
entreprise** :

| | Valeur posée aujourd'hui |
|---|---|
| Un ouvrier, à la journée | 200 € |
| Un chef d'équipe, à la journée | 280 € |
| Déplacement, au forfait | 35 € |
| Votre marge | 20 % |
| TVA par défaut | 20 % |

**Aucun écran ne permet de les changer.** Ils décident pourtant du prix proposé
chaque fois qu'aucun tarif ne correspond. Un artisan dont l'ouvrier coûte 260 €
par jour verra donc des prix trop bas — **sans jamais savoir d'où ils viennent**.

C'est pire qu'un réglage absent : c'est un réglage qui existe, qui agit, et qu'on
ne peut pas voir. L'écran est dessiné
(`maquettes/atlas-reglages-tarifs.html`) ; il reste à le coder.

**Depuis le 6 décembre 2026, le devis dicté ne tire plus aucun prix de ces cinq
chiffres** : ce qui n'a ni prix dicté, ni grille, ni tarif, ni prix d'achat
reste « à chiffrer ».

---

## 17. Le « deuxième cerveau » : ce qui apprend déjà, et ce qui ne retient rien

*Direction posée par le patron le 13 août 2026 :*

> *« L'idée, c'est de créer un deuxième cerveau au sein de l'application, pour
> qu'elle s'utilise comme un assistant de gestion / devis, facture, planning.
> Elle doit apprendre, enregistrer, s'améliorer, s'auto-alimenter. »*

C'est la suite d'une phrase plus ancienne, et il faut les lire ensemble :
*« si l'appli n'a aucune mémoire, comment l'IA va enregistrer et se souvenir ?
Pour s'améliorer, elle a besoin de mémoire. »*

### Le piège déjà payé une fois, et qu'il ne faut pas refaire

Une table `historique_prix` existait. Le chiffrage la **lisait**. Et
**l'application ne l'écrivait jamais**. Une mémoire que personne n'alimente n'est
pas une mémoire — c'est du décor.

**La bonne question n'est donc pas « avons-nous une base pour retenir ? », mais
« qui l'écrit, et quand ? »** Chaque fois qu'on parlera d'apprentissage, c'est
cette question-là qu'il faudra poser en premier.

### Ce qui apprend vraiment aujourd'hui

| Ce qui apprend | Ce qu'il retient | Alimenté ? |
|---|---|---|
| **La mémoire des prix** | Ce que vous avez **réellement** facturé sur un chantier comparable — rappelé sur le suivant | **oui** |
| **Les cinq grilles** | Abattage, fendage, dessouchage, haie, grumes : elles se remplissent de vos devis | **oui** |
| **La base documentaire** | Des fragments de texte indexés, réutilisables par l'agent | **oui** |

Un point de méthode important : le prix retenu est présenté comme un **rappel**,
jamais comme un calcul. *« Vous aviez facturé 180 € »* se vérifie d'un coup
d'œil ; *« ça fait 180 € »* demande qu'on fasse confiance.

### Ce qui ne retient rien, et qui manque au deuxième cerveau

- **Vos coûts** (question 15) : figés à des valeurs d'usine, ni réglables ni
  apprises.
- **Le temps réel des chantiers.** Rien n'enregistre combien de temps un chantier
  a *vraiment* pris. Atlas ne peut donc pas savoir si ses estimations de durée
  sont justes — or c'est la durée qui fait le prix au point 3. **C'est le manque
  le plus lourd**, et le plus facile à combler : une question à la clôture d'un
  chantier suffirait.
- **Les délais de paiement.** Rien ne retient qu'un client règle à 45 jours quand
  il en a promis 30.
- **Ce que le client refuse.** Un devis corrigé ou refusé porte une information
  de prix ; elle n'est pas retenue.

### Ce que ça veut dire concrètement

Le deuxième cerveau **existe déjà en partie** : les prix, les grilles, les
documents. Ce qui lui manque, ce ne sont pas des idées, ce sont **des moments où
l'application demande** : à la fin d'un chantier, à la réception d'un paiement,
au refus d'un devis. Chaque moment est un lot de quelques jours ; chacun rend
l'agent plus juste sur le devis suivant.

---

## 18. À quoi sert le catalogue, et pourquoi je ne peux rien y écrire ?

*Question posée le 14 août 2026, capture de l'écran « Catalogue » à l'appui.*

### Ce que c'est

**Le vocabulaire du métier, partagé par toutes les entreprises qui utilisent
Atlas.** Chaque entrée porte un nom officiel et tous les mots qui veulent dire la
même chose : « Élagage » y traîne derrière lui *abattage*, *démontage*,
*dessouchage*, et les variantes *sapin*, *arbre*, *conifère*.

### À quoi ça sert, concrètement

À **comprendre ce que vous dictez**. Quand vous dites *« faut me démonter le
sapin du fond »*, aucun mot de la phrase n'est « élagage » — c'est le catalogue
qui fait le rapprochement. Sans lui, la dictée ne se rattache à rien et l'agent
ne sait pas quelle prestation écrire sur le devis.

**Il ne porte aucun prix**, et c'est voulu. Vos prix vivent ailleurs :

| Où | Ce qu'on y trouve |
|---|---|
| **Mes tarifs** | Ce que vous tapez à la main : un intitulé, un montant, une unité |
| **Mes prix** | Les cinq grilles du métier — abattage, fendage, dessouchage, haie, grumes |
| **La mémoire des prix** | Ce que vous avez réellement facturé, rappelé sur le chantier suivant (question 17) |
| **Le catalogue** | Des **mots**, rien d'autre |

### Pourquoi vous ne pouvez rien y écrire

Parce qu'il est **commun à tout le monde**. Une ligne ajoutée depuis votre
téléphone changerait le vocabulaire de tous les autres artisans, sans qu'ils
l'aient demandé ni qu'ils puissent la corriger. Aujourd'hui, il n'est donc rempli
que par Atlas.

Ce n'est pas un refus définitif : on peut très bien lui ajouter **vos** mots à
vous, visibles de vous seul, par-dessus le vocabulaire commun. Ça n'existe pas
encore, personne ne l'a demandé jusqu'ici.

### Deux défauts que la capture a révélés, le même jour

| Défaut | La vérité |
|---|---|
| **Pas de flèche de retour** | Simple oubli. L'en-tête de l'écran sait afficher la flèche — la page ne la lui a jamais demandée. On y arrive depuis *Tarifs & catalogue*, et on en repart par la barre du bas. |
| **« Aucun prix encore constaté par votre entreprise »** | **Cette phrase ne changera jamais**, quoi que vous fassiez. |

La seconde mérite d'être expliquée, parce qu'elle est exactement le piège décrit
en question 17 — et qu'il traîne encore ici.

**Il y a eu deux mémoires des prix.** La première (`historique_prix`) n'était
jamais écrite : le fameux décor. Elle a été remplacée par une seconde
(`lecons_prix`), celle qui marche vraiment, qui retient ce que vous facturez et
vous le rappelle sur le chantier d'après.

**L'écran du catalogue, lui, est resté branché sur l'ancienne.** Il interroge une
mémoire vide, et annonce donc fidèlement qu'elle est vide. Vos prix sont bien
retenus — c'est cet écran-là qui regarde au mauvais endroit.

**Ce qui a été fait le 17 août :** la flèche est revenue, et la phrase est
partie. Aucun prix ne l'a remplacée — voir « ce qui reste ouvert », plus bas.

---

## 18 bis. Le catalogue s'écrit maintenant — et non, il ne s'autoalimente pas

*Vous avez reposé la même question le 17 août 2026, même écran, même capture :
« À quoi sert cette page ?? On peut rien modifier rajouter ». Un écran qu'il faut
expliquer deux fois n'est pas mal compris : il ne dit pas ce qu'il fait.*

### Ce que vous pouvez faire, depuis le 17 août

| Le geste | Ce qui se passe |
|---|---|
| **« + mon mot »** sur une carte | votre mot s'ajoute **en doré** à celle d'Atlas — « écime » sous « Élagage » |
| **« + Nouvelle prestation »** | une entrée qui n'existe que chez vous |
| **la croix** à côté d'un de vos mots | il s'en va (un mot d'Atlas, lui, ne se retire pas) |

**Vos mots ne partent chez personne.** Ils sont à vous seul, rangés à part du
vocabulaire commun. C'est toute la raison pour laquelle cet écran ne s'écrivait
pas jusque-là : une ligne ajoutée depuis votre téléphone aurait changé le
vocabulaire de tous les autres artisans.

**Écrivez le mot COURT, comme vous le dites.** Atlas rapproche en cherchant
votre mot dans la phrase dictée : « écime » attrape *« écime-moi le tilleul »*,
« écimage » ne l'attrape pas. L'écran vous le rappelle dans le champ.

### Est-ce que ça s'autoalimente ?

**Votre question, le 17 août :** *« ça veut dire que le document s'autoalimente à
chaque fois qu'on rajoute un nouveau mot dans un devis et qu'il comprend ce que
c'est, il le rajoute automatiquement ? »*

**Non — et jamais dans le vocabulaire d'Atlas.** Celui-là est commun à toutes les
entreprises : personne ne peut l'enrichir depuis son téléphone, sinon les mots
d'un artisan changeraient les devis d'un autre.

**Dans VOS mots, en revanche, oui — c'est fait le 17 août.** Quand une dictée
contient un mot qu'Atlas ne connaît pas *et* qu'il sait à quoi il se rapporte —
votre condition, mot pour mot —, une carte apparaît en haut du catalogue :

> **« écime »** — dans votre dictée : « faut m'écimer le tilleul du fond »
> Le retenir comme un mot pour **Élagage** ?  **[Oui, retenir]  [Non]**

**Il ne s'ajoute rien tout seul.** Vous répondez, et c'est tout. Si vous dites
non, la proposition ne revient jamais — mais vous pouvez toujours écrire le mot
à la main plus tard si vous changez d'avis.

**Rien n'est proposé quand Atlas ne comprend pas de quoi parlait la dictée.**
C'était votre condition : sans savoir à quoi rattacher le mot, le retenir
n'apprendrait rien à personne.

### Ce qui reste ouvert, et qui attend votre décision

**Faut-il remettre un prix sur ces cartes ?** La mémoire des prix range ses
montants **par nature de chantier** (un abattage, un démontage avec rétention,
un diamètre de 70), pas par mot de catalogue. Afficher « la dernière fois :
450 € » sous « Élagage » alors que la mémoire porte un abattage serait pire que
l'ancienne phrase, qui au moins n'inventait rien. Deux réponses possibles : rien
du tout — c'est l'état actuel —, ou la ligne **uniquement** quand la nature
correspond exactement.

---

## 19. Une équipe part cinq jours en déplacement : comment on gère ça ?

**Votre question, le 14 août 2026 :** *« Comment on fait si jamais il y a une
équipe qui doit partir en déplacement pour cinq jours ? Est-ce qu'il y a un
moyen de l'ajouter au planning ? »*

### La réponse courte

**Si toute l'entreprise part : c'est déjà possible aujourd'hui.** Vous créez
l'événement dans votre agenda Google relié, et les cinq jours se bloquent —
Atlas ne proposera plus aucune date à un client sur cette période. Une période
de plusieurs jours occupe toutes les demi-journées qu'elle traverse, week-ends
compris.

**Si une seule équipe part : rien ne convient.** Et il vaut mieux le savoir
avant de compter dessus.

### Pourquoi l'agenda ne suffit pas dans ce cas

Une période occupée dans votre agenda bloque **tout le monde**, pas une équipe.
C'est un choix délibéré, pas un oubli : Atlas ne peut pas deviner si une équipe
sait partir sans vous. Avec deux équipes dont une seule en déplacement, vous
perdriez cinq jours de celle qui reste.

L'autre levier — le nombre d'équipes, dans Réglages → Équipe — est **un nombre
sans dates**. Le passer de 2 à 1 marche, jusqu'au jour où l'on oublie de le
remonter.

### Un point qui surprend, et qu'il vaut mieux connaître

**L'équipe inscrite sur un chantier est une étiquette, pas une contrainte.**
Atlas compte les chantiers par demi-journée et compare ce compte au nombre
d'équipes ; il ne vérifie pas *laquelle* est libre. Deux chantiers le même
matin, tous les deux sur « Équipe 1 » : Atlas les accepte.

Cela ne gêne pas tant que vous répartissez vous-même. Cela devient faux le jour
où une équipe est absente — d'où la question.

### Les deux façons de le régler, et ce qu'elles coûtent

| | Ce que ça fait | Ce que ça coûte |
|---|---|---|
| **A — L'absence datée** | « Équipe 1 absente du 8 au 12 septembre ». Atlas la retire du compte ces jours-là, et tout revient normal le 13 sans rien défaire | Petit : une table, une règle, un écran dans Réglages → Équipe |
| **B — L'occupation par équipe** | Atlas sait qui est où, et refuse deux chantiers sur la même équipe au même moment | Gros : il faudrait choisir l'équipe **avant** de proposer une date au client, donc toucher au parcours du devis |

**Recommandation : A d'abord.** B seulement si le télescopage de deux chantiers
sur une même équipe se produit vraiment — sinon, c'est du travail dont on ne
verra jamais l'effet.

---

## 20. Si un client ne me paie pas, la TVA part quand même ?

*Question posée le 14 août 2026 : « à partir du moment où j'envoie la facture à
mon client, elle rentre automatiquement dans mon relevé de TVA. Sauf que s'il
décide de ne pas me payer, je vais avoir des problèmes. »*

### La réponse courte

**Votre inquiétude est fondée, et la loi est de votre côté.** Pour une
**prestation de services** — ce que vous vendez —, la TVA est exigible **quand
vous êtes payé**, pas quand vous facturez. C'est le régime par défaut
(article 269-2-c du code général des impôts).

Encaisser la TVA sur un chantier qu'on ne vous a pas réglé, ça n'existe pas :
tant que l'argent n'est pas rentré, l'État n'attend rien.

### Alors pourquoi Atlas la compte à l'émission ?

Parce qu'il a été écrit ainsi, et **c'est à corriger**. Aujourd'hui le relevé
prend toutes les factures marquées « émise », à leur date d'émission. C'est le
régime **des débits** — qui existe, mais qui est une **option** : on la demande
expressément à l'administration, on ne l'a pas par hasard.

| Régime | La TVA est due… | Qui l'a |
|---|---|---|
| **Encaissements** | le jour où le client vous paie | tous les prestataires de services, **par défaut** |
| **Débits** | le jour où vous émettez la facture | ceux qui en ont fait la demande |

### Les deux nuances qui comptent

**Si vous vendez aussi du bois**, c'est une marchandise et non un service : cette
partie-là reste due à la livraison, quel que soit votre régime. Un chantier qui
mélange les deux se sépare en deux lignes.

**Sous le régime des débits, une facture jamais payée n'est pas perdue non
plus** : la TVA se récupère au titre des « créances irrécouvrables », mais
seulement après avoir prouvé que le recouvrement a échoué. C'est plus long, et
c'est de l'argent avancé entre-temps.

### Ce que ça change dans Atlas

Rien n'est encore codé. Ce qu'il faudra :

1. une **date de paiement** sur chaque facture, acomptes compris ;
2. le relevé calculé sur cette date-là, et non sur la date d'émission ;
3. un réglage **encaissements / débits**, parce que les deux existent.

### « Mais comment Atlas saura que j'ai été payé ? »

*Votre question, dans la foulée — et c'est la bonne.* **Atlas ne le sait pas.**
Il n'a aucun accès à votre compte en banque. Trois façons, et elles se
combinent :

| | Comment | Ce que ça coûte |
|---|---|---|
| **1** | **Vous le dites** — au moment où vous voyez le virement | Rien à brancher. Mais si vous oubliez, vous **sous-déclarez** — et c'est pire que déclarer trop tôt |
| **2** | **Atlas vous le demande** — en fin de trimestre, il liste les factures en attente | Un geste par trimestre au lieu d'un par facture. C'est ce qui rend le 1 sûr |
| **3** | **Votre banque** — Atlas lit vos virements reçus et propose le rapprochement | Un prestataire agréé, un contrat, un coût mensuel |

**Vous avez choisi le 3**, le 14 août 2026. Deux choses en découlent, et elles
ne se négocient pas :

- **un relevé bancaire ne porte pas de numéro de facture** — seulement une date,
  un montant et un libellé (« VIR M BERNARD »). Atlas ne peut donc que
  **proposer** ; c'est votre doigt qui confirme. Quand le montant ne tombe pas
  juste — un acompte, deux factures en un virement —, il dira qu'il ne sait pas
  au lieu de deviner ;
- **l'accès se renouvelle tous les 90 jours**, règle européenne. Vous serez
  prévenu une semaine avant, et les paiements se noteront à la main pendant ce
  temps-là.

Le dessin : `maquettes/atlas-banque-rapprochement.html`. Le prestataire reste à
choisir — [`A-FAIRE.md`](A-FAIRE.md) §13.

### Ce que je ne peux pas décider à votre place

**Sous quel régime vous êtes.** Votre comptable le sait en une phrase, ou c'est
écrit sur votre dernière déclaration. Le point est inscrit dans
[`A-FAIRE.md`](A-FAIRE.md) §12.

---

## 21. Quelle est la différence entre « Planning » et « Équipe » dans les réglages ?

*Votre question du 16 août 2026, capture de l'écran « Réglages ▸ Planning » à
l'appui.*

**Aucune. Et c'était un défaut, pas une subtilité.**

| La rubrique | Ce qu'on y réglait vraiment |
|---|---|
| **Planning** | Combien partent en même temps · leurs noms |
| **Équipe** | **La même chose**, plus les absences (« Julien part cinq jours ») |

Les deux écrans affichaient **le même bloc**. « Planning » promettait « horaires,
équipes et disponibilités » : les horaires ne se règlent pas — le planning
raisonne en demi-journées, et chaque jour est libre ou porte le nom de son
chantier —, et les disponibilités, ce sont les absences, qui vivent dans
« Équipe ».

**Ce qui a été fait, le jour même :** la rubrique « Planning » est supprimée.
Tout est dans **« Équipe »** — combien partent en même temps, leurs noms, leurs
absences. Une seule porte.

**Attention à un mot qui trompe, et il vaut la peine d'être redit** : dans Atlas,
une « équipe » n'est pas un groupe de personnes, c'est une **file du planning** —
combien de chantiers partent en même temps. « Équipe B » peut désigner deux
ouvriers qui n'ouvriront jamais l'application. Le jour où des gens auront un
compte, ce sera une **autre** liste (voir §11).

**Si les horaires viennent un jour** — « on commence à 8 h, on finit à 17 h » —,
ils iront dans « Équipe » eux aussi, ou dans une rubrique qui ne parle QUE
d'horaires. Recréer une rubrique « Planning » qui montre à nouveau les équipes,
c'est rouvrir exactement ce qui vient d'être refermé.

---

## 22. Mes outils de calcul, on les range où dans l'application ?

*Votre question du 17 août 2026 :* **« L'idée, c'est de créer des outils comme
celui-là pour les paysagistes ; après je ferai la même chose pour les terrasses
bois. Pour toi le mieux, c'est de créer une nouvelle catégorie paysage ? Ou
alors on range ça dans les réglages, sous une catégorie paysage ? »**

**Votre décision : un cinquième onglet, « Paysage ».** Voici pourquoi les deux
autres pistes ont été écartées, pour ne pas les rouvrir dans trois mois.

| Où | Pourquoi non |
|---|---|
| **Dans les Réglages** | On y règle ce qui vaut **une fois pour toutes** : vos tarifs, votre équipe, votre TVA. Un plan d'arrosage se refait à **chaque client**, comme un devis. Rangé là, il serait mal nommé et enterré sous quinze rubriques |
| **Une rubrique dans les Réglages, sous « Paysage »** | Même raison que ci-dessus : c'est l'endroit qui ne va pas, pas le mot. Le mot « Paysage », lui, vous l'avez finalement gardé pour l'onglet — voir plus bas |
| **Attaché au chantier** *(ce que je proposais)* | Un plan est toujours fait pour quelqu'un, et rangé là on le retrouve six mois plus tard chez le bon client. **Mais** un outil qui exige un chantier ne sert pas en visite de devis, quand le client n'existe pas encore. Votre objection l'emporte |

**Ce que le cinquième onglet a coûté, et ce n'est pas rien.** La barre du bas
en portait quatre. À cinq, chaque colonne perd un cinquième de sa largeur — et
sur un téléphone de 360 pixels, **le mot « CHANTIERS » ne rentrait plus** : il
débordait de 12 pixels. Resserrer un peu les lettres ne suffisait pas non plus
— il débordait encore de 4. Vous avez choisi de **réduire la taille des
lettres** (8,5 px au lieu de 9,5), qui laisse un peu plus de 6 pixels de marge.

Le dessin des cinq variantes, avec les mesures :
`docs/maquettes/76-le-cinquieme-onglet.html`. Et un contrôle mesure désormais
la barre à 360 pixels avant chaque mise en ligne — ce genre de défaut ne se
voit pas sur un grand écran, seulement sur le vôtre.

**Deux choses restent ouvertes**, et elles se décideront à l'usage :

- l'onglet s'appelle **« Paysage »**. Vous aviez d'abord retenu « Outils », et
  j'avais écarté « Paysage » en disant que c'était votre métier entier, donc
  que ça ne distinguait rien. **Vous êtes revenu dessus, et votre choix se
  défend mieux que mon objection** : l'onglet porte le nom du MÉTIER qu'il
  sert. Le jour où un menuisier utilisera Atlas, il aura un onglet
  « Menuiserie » à côté — et ça se lira mieux que deux listes d'« outils »
  qu'il faudrait départager en entrant. Ce qui reste vrai : l'onglet porte une
  LISTE, donc il ne s'appelle pas « Arrosage » — sinon il faudrait le renommer
  à la terrasse bois ;
- un plan fait **en visite de devis** doit pouvoir rejoindre son chantier
  ensuite. C'est le revers de l'accès sans chantier que vous avez voulu : sans
  ce rattachement, on cherchera le plan six mois plus tard.

---

## 23. L'application est-elle trop compliquée pour un artisan pressé ?

**Votre question, le 19 août 2026 :** *« j'ai l'impression que l'application va
être trop compliquée à utiliser, il y a beaucoup trop de mots dans tous les
sens. […] J'ai voulu créer une application luxe, mais au final j'ai
l'impression que je me suis perdu. […] Des entrepreneurs qui n'ont pas de
temps : s'ils passent quinze minutes à essayer de comprendre comment elle
marche, ils ne vont juste pas l'utiliser. Il ne faut pas oublier qu'il y a des
boomers dessus qui ont déjà du mal à utiliser leur téléphone. »*

### La réponse courte : oui, et voilà où

Trois écrans ont été regardés à la taille de votre téléphone, et leurs mots
comptés.

| Écran | Mots aujourd'hui | En retirant ce qui ne sert à rien |
|---|---|---|
| La fiche client | 39 | **19** |
| L'accueil | 35 | **21** |
| Les réglages | 89 | **26** |

### Ce qui est bon, et qu'il ne faut pas casser

**Le nombre de gestes.** De l'ouverture au devis, il en faut huit, et c'est déjà
le minimum : votre client vous donne son nom, son numéro et son adresse, vous
appuyez sur « J'écris mon devis ». On ne peut pas faire moins sans deviner à
votre place. **Le problème n'est pas le nombre de gestes — c'est le nombre de
mots entre deux gestes.**

### Là où je ne suis pas d'accord avec vous

Vous dites : *« j'ai voulu faire luxe et je me suis perdu »*. **Le luxe n'est
pas le coupable — le luxe, c'est le vide.** Les polices, les couleurs, les
capsules vertes, les blancs : rien de tout cela ne vous encombre.

Ce qui encombre, ce sont **les phrases qui expliquent**. Trois exemples réels,
relevés à l'écran :

- sur la **fiche client**, le mot *« (facultatif) »* est écrit **cinq fois** —
  et **tous** les champs le sont. Un mot qui vaut pour tout ne distingue rien ;
- sur l'**accueil**, le nombre de chantiers est écrit **deux fois** à trois
  centimètres d'intervalle, et l'ancienneté du devis **deux fois** aussi
  (« 28 jours », puis la phrase qui le redit) ;
- dans les **réglages**, chaque rubrique porte dessous une phrase qui énumère
  ce qu'elle contient — treize phrases, et il faut défiler deux fois pour
  changer un prix.

**Un écran qui a besoin de se justifier est un écran qui n'est pas clair.** La
phrase d'explication ne répare jamais un mauvais titre : elle le cache.

### Ce qui compte le plus, et qui n'est pas dans les chiffres

**C'est la troisième fois que vous le dites.**

| Quand | Vos mots | Ce qu'on a fait |
|---|---|---|
| 11 août | *« informations, prix, devis peuvent disparaître »* | trois étapes retirées d'un écran |
| 17 août | *« l'utilisateur a besoin d'aller à l'essentiel constamment »* | deux maquettes jetées, une refaite |
| 19 août | ci-dessus | la planche 82 |

Trois fois, un écran a été corrigé — et la gêne est revenue ailleurs. **Le
défaut n'est donc pas dans un écran : rien n'empêche l'application de
regrossir.** Chaque décision juste ajoute une ligne, une phrase, un écran, et
personne n'en retire jamais.

Le jour où vous direz oui à ces trois écrans, il faudra donc **quelque chose qui
compte les mots et qui bloque quand un écran en gagne** — comme il existe déjà
des contrôles qui bloquent sur un prix mal calculé. Sans ça, il y aura une
quatrième fois.

### Ce que ça coûte, et ce que vous devez décider

**Rien n'est codé.** La maquette **« Moins de mots »** est Atlas dépouillé, et
**elle se sert** : appuyez sur « Créer un devis », tapez le nom de votre client,
arrivez au devis, envoyez-le. Les cinq onglets marchent. Un bouton « Avant » en
haut remet l'écran d'aujourd'hui, pour comparer dans le même geste. Elle s'ouvre
depuis votre page habituelle, **« À essayer »** — c'est le premier lien.

- les **trois écrans** : deux à trois jours ;
- le **compteur de mots** qui empêche de regrossir : une journée ;
- la **relecture des autres écrans** : elle n'est pas proposée, et c'est
  volontaire. La faire au jugé, c'est exactement l'erreur qu'on cherche à
  arrêter.

**La seule chose à me dire : ces trois écrans vous vont-ils ?** Si un seul vous
va, on ne fait que celui-là.

### Ce qui a été décidé — 6 septembre 2026

**Cette question est restée sans réponse dix-sept jours**, et le 5 septembre
vous avez demandé qu'elle soit tranchée plutôt que reposée une troisième fois,
avec cette consigne : *« imagine que la plupart des patrons qui vont utiliser
l'app sont des vieux qui ont du mal à se servir de leur téléphone »*.

**Verdict : oui pour les réglages, et c'est codé.** Les douze phrases sous les
titres sont parties. Le motif était déjà dans votre question du 19 août — une
phrase d'explication ne répare jamais un mauvais titre, elle le cache : on a
donc corrigé les titres, puis retiré les phrases.

Quatre titres ont changé parce qu'ils **mentaient**, pas parce qu'ils sonnaient
mal :

| Avant | Après | Ce qu'il promettait de faux |
|---|---|---|
| Intégrations | **Mon agenda** | « calendrier, comptabilité et services connectés » — les deux derniers n'existent pas, et l'écran derrière s'appelle « Mon agenda » |
| Sécurité & données | **Mes données** | aucune sécurité ne s'y règle : on y télécharge un fichier |
| Connexion | **Mot de passe** | nomme un mécanisme, pas ce qu'on vient y faire |
| Apparence | **Couleurs** | plus large que l'écran : on n'y choisit que des couleurs |

**Ce qui n'a pas été touché :** « Tarifs & catalogue » et « Devis & factures ».
Ce sont vos mots, ils sont justes, et neuf contrôles les lisent.

**Mesuré sur votre écran**, à 390 × 664 : 1 310 px de haut → **1 145**, six
rubriques atteintes sans défiler → **huit**, 89 mots → **30**. L'écran ne tient
toujours pas en une seule fenêtre, et il ne le tiendra pas — douze rubriques à
56 px de haut, plus la version en bas, font davantage que 664. Serrer les
lignes rendrait au pouce ce qu'on gagnerait à l'œil.

**Les deux autres écrans de la maquette « Moins de mots » — la fiche client et
l'accueil — ne sont pas faits.** Ils appartiennent à des zones reprises entre
le 2 et le 5 septembre par d'autres lots ; les refaire au jugé serait
exactement l'erreur que cette question cherchait à arrêter.

**Et le compteur de mots qui empêche de regrossir n'existe toujours pas.**
C'était la vraie réponse à « il y aura une quatrième fois ». Il reste à écrire.

Détail complet : `docs/lot-sommaire-des-reglages.md`.
Planche : `https://florianmarrins0978-svg.github.io/Atlas-app/sommaire-des-reglages.html`

---

## 24. Faut-il une licence pour se servir des données de l'INRAE ?

**Votre question, le 20 août 2026 :** *« On a besoin d'une licence pour utiliser
leur donnée ? »* — à propos d'Ephytia, la base de l'INRAE sur les maladies des
arbres, dont Atlas a besoin pour son module de diagnostic végétal.

### La réponse courte

**Ça dépend de ce qu'on en fait.** Trois cas, et un seul pose vraiment question.

| Ce qu'on fait | Licence nécessaire ? |
|---|---|
| Recopier leur texte dans le dépôt d'Atlas | **Oui.** C'est pour cela que ça n'a pas été fait : leur texte n'est pas rapatrié tant que la licence n'est pas établie |
| Écrire **nos** fiches à partir des faits, en citant l'INRAE et l'adresse consultée | **Non.** Un fait — « feutrage blanc sur la feuille » — n'appartient à personne |
| Refaire **toute leur base** de cette façon, des centaines de fiches | **À demander.** Le droit protège aussi les bases de données contre l'extraction massive, même quand chaque fait pris isolément est libre |

### Ce que ça veut dire concrètement

Pour **quelques dizaines de fiches** écrites de notre côté, avec la source citée :
rien à demander. C'est ce que fait n'importe quel professionnel qui consulte une
référence puis écrit sa propre note.

Pour aller vers **plusieurs centaines** en s'appuyant surtout sur eux : oui, il
faut leur écrire. Ce n'est pas une formalité coûteuse — l'INRAE est un institut
de recherche public, et le courriel est prêt dans `docs/courriel-inrae.md`.

### Les documents de l'État ne posent, eux, aucune question

Tout ce que publient le **ministère de l'Agriculture**, le **Département de la
santé des forêts** et les **DRAAF** est sous *Licence Ouverte 2.0* : réutilisation
libre, **y compris commerciale**, à condition de citer la source et sa date de
mise à jour.

C'est de là que vient la première fiche d'Atlas — le fomès des résineux, écrite
d'après une plaquette du DSF de 2013. Aucune autorisation n'a été nécessaire.

**La limite de ces documents-là**, et c'est pour cela qu'on regarde du côté de
l'INRAE : ce sont surtout des bilans régionaux. Ils nomment les problèmes et
disent leur importance, mais décrivent rarement les symptômes assez précisément
pour qu'Atlas puisse les reconnaître sur une photo. Ephytia, lui, est fait de
fiches descriptives — exactement ce qu'il faut.

### Ce qui n'est pas de l'avis d'un juriste

Ce qui précède est une lecture raisonnable du droit français et européen, pas
une consultation. Si le module devient un argument commercial d'Atlas, la
question mérite d'être posée une fois à un professionnel — en même temps que le
contrat de sous-traitance, qui attend déjà (`docs/A-FAIRE.md`).

---

## 25. Peut-on ouvrir Atlas avec Face ID, au lieu d'un mot de passe ?

*Question posée le 23 août 2026, en corrigeant la sécurité des mots de passe.*

### Oui — et c'est mieux qu'un mot de passe, pas seulement plus pratique

Le nom technique est **passkey**. Sur iPhone, elle s'ouvre avec Face ID ; sur
Android, avec l'empreinte. Rien à retenir, rien à taper, rien à noter sur un
carnet de chantier.

**Ce que ça règle vraiment.** Un mot de passe se devine : on en essaie des
milliers jusqu'à tomber juste. C'est tout le travail fait le 23 août pour
ramener ça de 28 800 essais par jour à une centaine. Une passkey, elle, **ne se
devine pas du tout** — il n'y a rien à essayer. Le secret ne quitte jamais le
téléphone, et Atlas n'en garde qu'une moitié qui ne sert à rien toute seule.

Autrement dit : le durcissement des mots de passe protège ceux qui en gardent
un ; la passkey supprime le problème pour ceux qui l'activent.

### C'est fait — le 24 août 2026

Vous avez choisi la **proposition B** sur la planche : votre écran de connexion
n'a pas bougé, une ligne « Ouvrir avec Face ID » s'est ajoutée au-dessus.

Comment ça se passe chez vous : vous entrez une fois avec votre mot de passe,
puis **Réglages › Connexion › Enregistrer cet appareil**. La fois suivante, un
doigt sur la ligne, votre visage, et vous êtes dedans — sans même taper votre
adresse.

**Une correction à ce qui était écrit ici le 23 août, et elle a compté.** Cette
réponse disait *« la brique est déjà là — Atlas s'appuie sur Auth.js, qui sait
faire les passkeys, et les tables nécessaires existent déjà »*. **C'était
faux.** Le module tout fait d'Auth.js exige de changer la façon dont Atlas
retient votre session — donc de remettre en jeu la connexion de tout le monde,
pour un bouton. Il a été écarté, et le raccourci passe par un chemin qui ne
touche à rien de l'existant.

Ce qu'il reste, et qui ne dépend pas de nous : **l'essayer sur votre iPhone**.
Ici, le parcours entier est joué avec le capteur simulé du navigateur — mais
personne ne peut vérifier votre visage à votre place.

### Ce que ça demandait

Deux exigences qui ne se négocient pas :

- **Le mot de passe reste en secours.** Un téléphone perdu, cassé, ou changé ne
  doit jamais vous enfermer dehors de votre propre application. La passkey
  s'ajoute, elle ne remplace pas.
- **Plusieurs appareils.** Le téléphone et l'ordinateur du bureau enregistrent
  chacun le leur — sans quoi il faut ressortir le mot de passe à chaque fois, et
  la passkey ne sert plus à rien.

### Ce qui peut être éprouvé, et ce qui ne le sera pas

Le navigateur d'essai sait **simuler** un capteur biométrique : le parcours
entier — enregistrer, se déconnecter, revenir, ouvrir sans mot de passe — a été
joué ici, au vert, avant de vous être donné. Y compris le jour où ça rate : un
appareil retiré qui insiste ne peut pas ouvrir la porte, **et ne bloque pas
votre compte** pour autant.

Ce qui ne se vérifie que chez vous : que Face ID s'ouvre bien sur **votre**
iPhone, avec **votre** visage. Aucun banc d'essai ne peut le dire à votre place.

### Le lien avec la double authentification

L'audit du 23 août réclamait une double authentification. La passkey y répond
mieux qu'un code à six chiffres reçu par SMS : elle vaut **à elle seule** deux
facteurs — le téléphone qu'on possède, et le visage qui l'ouvre. Sans code à
recopier sur un chantier, les mains sales.

---

## 26. Combien d'heures avons-nous passé à créer Atlas ?

**Environ 150 à 200 heures**, en un peu moins d'un mois — du 31 juillet au
25 août 2026.

La fourchette est large, et c'est honnête : une partie du travail n'a pas laissé
de trace datée. Le détail est plus bas.

### Ce qui est mesuré, et ce qui est estimé

| Période | Ce qu'on en sait | Temps |
|---|---|---|
| 10 → 25 août | 652 enregistrements horodatés, à la minute près | **122 h** |
| 31 juillet → 10 août | aucune trace horodatée : l'historique a été remis à plat le 10 août | **31 à 76 h** |

Le 10 août, tout le travail existant a été réenregistré **en un seul bloc** —
684 fichiers d'un coup. Les dates des onze jours précédents ont disparu à cette
occasion. Ce n'est pas une perte de code : l'application entière était là. C'est
une perte de **chronomètre**.

### Comment les 31 à 76 heures sont estimées

Trois façons de compter, qui ne donnent pas la même réponse :

| On compare | Ce que ça donne |
|---|---|
| le **code déjà écrit** au 10 août (76 000 lignes) à celui écrit depuis | 74 h |
| le nombre de **jours travaillés** avant et après | 76 h |
| le nombre de **lots de travail** notés au journal, avant et après | 31 h |

Les deux premières se rejoignent ; la troisième est plus basse, parce qu'au
début le journal notait des lots plus gros. La vérité est probablement du côté
haut — les onze premiers jours ont produit l'application entière.

### Le chiffre se recalcule tout seul

Il vieillit à chaque enregistrement. Plutôt que de le recopier ici et de le
laisser se périmer, une commande le refait :

```
node scripts/compter-heures.mjs
```

### Ce qui n'est PAS compté

**Arborea.** Atlas en est la reprise — écrans, calculs et tests repris le
31 juillet. Le temps passé sur Arborea n'existe dans aucun fichier de ce dépôt,
donc il n'est pas dans ces chiffres.

Et ces heures sont du **temps écoulé**, pas de l'effort cumulé : plusieurs
sessions travaillent souvent en parallèle sur des parties différentes. Une
soirée de trois heures avec quatre sessions reste trois heures dans ce compte.

---

## 27. Le format de mes numéros de facture, c'est obligatoire ?

*Question posée le 26 août 2026, capture d'une autre application à l'appui :
« dans la catégorie facture il faut rajouter le format de numéro, c'est
obligatoire il me semble ».*

### Réponse courte : à moitié

**Le format ne l'est pas. La suite, oui.**

| | Obligatoire ? |
|---|---|
| Que vos factures se suivent **sans trou ni doublon** | **oui**, c'est la loi |
| Qu'elles portent l'année, un « F », six chiffres plutôt que quatre | **non**, vous choisissez |

Ce que le fisc demande, c'est de pouvoir vérifier qu'aucune facture n'a été
retirée : les numéros doivent se suivre, dans l'ordre où les factures sont
émises. Un `F2026-000012` et un `147` sont aussi valables l'un que l'autre —
pourvu que le suivant soit `F2026-000013` et `148`.

### Ce qu'Atlas faisait déjà, et ce qui manquait

La suite était tenue depuis le début : un compteur par entreprise, incrémenté
au moment même où le document est créé. Deux factures émises à la même seconde
ne peuvent pas prendre le même numéro.

Ce qui manquait, c'était **le choix de l'habillage** — et, dessous, un défaut :
l'année était écrite en dur dans le programme. **En janvier 2027, vos factures
auraient encore dit 2026.** Personne ne l'aurait vu avant, puisque tant qu'on
est en 2026 le chiffre tombe juste. Corrigé le même jour.

### Ce que vous choisissez, dans Réglages › Devis & factures

| Format | Un devis | Une facture |
|---|---|---|
| Année et 4 chiffres | 2026-0012 | F2026-0012 |
| **Année et 6 chiffres** *(votre choix, par défaut)* | 2026-000012 | F2026-000012 |
| Année courte | 26-0012 | F26-0012 |
| Année, mois, numéro | 2026-08-012 | F2026-08-012 |
| Une suite sans année | 0012 | F0012 |

### Deux choses qui ne se règlent pas, et pourquoi

**Le compteur repart à 1 le 1ᵉʳ janvier** — votre décision. Mais seulement si
l'année figure dans le numéro. Sur « une suite sans année », repartir à 1
donnerait deux factures numérotées `0001` à un an d'écart : un doublon, ce que
la loi interdit précisément. L'application le fait donc toute seule là où c'est
possible, et le dit là où ça ne l'est pas.

**Changer de format ne renumérote rien.** Vos factures déjà émises gardent leur
numéro. Les réécrire creuserait un trou dans la suite — exactement ce qu'on
cherche à éviter.

---

## 28. Pourquoi la page que reçoit mon client n'a pas les couleurs de mon devis ?

**Parce que vous l'avez décidé ainsi, le 4 septembre 2026** — *« non, garde les
couleurs d'origine »*.

### Ce qui vous avait été signalé

Votre client reçoit deux choses, à une minute d'intervalle : **la page** qu'il
ouvre depuis son SMS, puis **le PDF** qu'il télécharge depuis cette page.

Le PDF suit le papier et la couleur d'accent que vous réglez dans « Devis &
factures ». La page, non : ses couleurs sont fixées dans le code. Les deux ne se
ressemblent donc pas tout à fait, et le fond que vous choisissez n'atteint pas
cet écran-là.

### Ce que vous avez répondu, et ce que ça veut dire

On ne touche à rien. Les deux identités cohabitent, et c'est assumé.

| | |
|---|---|
| votre **PDF** | suit l'allure que vous réglez |
| la **page** de votre client | garde ses couleurs, quoi que vous régliez |

### Ce qui n'a jamais été en cause

**Votre charte de couleurs à vous ne part pas chez le client, et n'a jamais
risqué de partir.** Si vous mettez Atlas en « Nuit », votre devis ne devient pas
noir chez lui : l'application coupe délibérément la charte sur les deux pages
que votre client reçoit. C'est vérifié, et ce n'est pas ce dont il s'agissait
ici.

### Si vous changez d'avis

C'est une demi-journée, pas plus : la page passerait par le même endroit que le
PDF. Mais tant que vous ne le demandez pas, **personne ne doit le faire « pour
faire propre »** — c'est écrit dans le dépôt (`ARCHITECTURE.md` §248), pour
qu'une session ne défasse pas votre choix en croyant bien faire.

---

## 29. Mon client peut-il modifier le devis ou la facture qu'il reçoit ?

**Posée le 11 septembre 2026**, juste après le correctif du téléchargement :
*« mais si on ouvre le PDF avec un logiciel, on ne peut pas le modifier ? »*

### La réponse courte : non, pas avec un lecteur ordinaire

Vos documents sortent **chiffrés**. Le lecteur les ouvre sans rien demander,
mais ses outils d'écriture sont éteints — Acrobat affiche « SÉCURISÉ » en haut.

| Ce que votre client peut faire | Ce qu'il ne peut plus |
|---|---|
| ouvrir, lire, faire défiler | **modifier un montant, un texte** |
| imprimer, même en pleine définition | **annoter, surligner, écrire par-dessus** |
| recopier une adresse, un numéro | **remplir un champ** |
| | **retirer une page** |

Il n'a **aucun mot de passe à taper** : c'est voulu. Un mot de passe d'ouverture
coûterait un coup de fil par devis, et la moitié des chantiers.

### Ce que ça ne fait pas, et je préfère l'écrire

**Ce n'est pas un coffre-fort.** Le format PDF est public : un outil spécialisé
réécrit n'importe quel fichier, quoi qu'on y mette. Aucun format au monde ne
tient cette promesse-là, et vous la vendre serait mentir.

Ce que ça garantit, c'est l'essentiel au quotidien : **personne ne change un
montant d'un doigt, par mégarde ou par facilité.** Et la pièce qui fait foi
reste celle qu'Atlas archive au moment de l'envoi — c'est elle qu'on ressort en
cas de litige, pas le fichier qui traîne dans les téléchargements d'un client.

### Sur quoi ça vaut

Les trois documents, par un seul endroit du code : **le devis, la facture, et la
feuille de chantier**. Un document oublié ne se verrait pas — on l'apprendrait
chez le client.

Vérifié le 11 septembre 2026 sur la version en ligne
(`scripts/test-devis-non-modifiable.ts`, six contrôles) : le chiffrement est
réel, pas une simple étiquette, et le contrôle le prouve sur le devis **et** sur
la facture.

---

## 30. Combien de temps dois-je garder mes factures, et Atlas les garde-t-il ?

*Question du 26 septembre 2026, en remontant sa TVA aux années précédentes.*

### Ce que dit la loi (France)

| Quoi | Combien de temps | Texte |
|---|---|---|
| Factures et pièces comptables, tickets d'achat compris | **10 ans** | Code de commerce, L123-22 |
| Ce que le fisc peut vous demander de montrer | **6 ans** | Livre des procédures fiscales, L102 B |
| Période pendant laquelle le fisc peut corriger votre TVA | **3 ans** : l'année en cours et les 3 précédentes | Livre des procédures fiscales, L169 et L176 |

Ce sont les délais ordinaires. En cas de fraude ou d'activité non déclarée, ils
s'allongent. La règle simple : **tout garder 10 ans**. Votre comptable confirme
pour votre cas.

### Ce que le code d'Atlas fait (vérifié le 26 septembre 2026)

| | Verdict | Où |
|---|---|---|
| Une facture émise ne se supprime pas | tenu : aucun chemin du code n'efface une facture | `src/server/repositories/factures.ts` |
| Une facture émise ne se modifie plus | tenu : ses lignes ne se retirent qu'en brouillon ; une erreur se corrige par un avoir | idem, `factureEncoreEnBrouillon` |
| Le PDF de la facture reste celui envoyé | tenu : il est archivé à l'émission, jamais reconstruit, avec l'identité de l'entreprise figée ce jour là | idem |
| Un achat supprimé (TVA déductible) | tenu : il est masqué, pas effacé, et sa photo reste | `src/server/repositories/achats-tva.ts` |
| Effacer un client (RGPD) | tenu : ses factures et devis acceptés restent, et l'écran le dit. **Complété le 2 novembre 2026** : les contrats d'entretien acceptés et les factures en brouillon restent aussi (voir la question 32) | `src/server/retention.ts`, `donnees-client.ts` |
| Rien ne s'efface tout seul avec le temps | tenu : les purges automatiques ne visent que l'audio des dictées, les photos de diagnostic et les fichiers orphelins | `src/server/retention.ts` |
| Remonter aux années précédentes à l'écran | tenu : le calendrier de la TVA recule sans limite (sur iPhone, il ne s'ouvrait pas avant le correctif du 26 septembre) | `CalendrierPeriodes.tsx` |

**Un point faible, corrigé le 26 septembre 2026 :** la petite croix d'un
acompte (écran TVA) l'effaçait pour de bon, et la TVA d'un mois déjà déclaré
baissait sans trace. Désormais la ligne reste, barrée et datée, aussi dans la
TVA collectée du mois, et « Remettre » la rend (sa planche, la B). La
correction attend la batterie pour arriver chez vous.

### Là où ce n'est PAS tenu : l'endroit où vivent les données

Le code garde tout. **Mais les données vivent aujourd'hui dans votre espace de
travail GitHub, et il n'existe aucune sauvegarde automatique.** Un espace
supprimé (par vous, ou par GitHub : par défaut, un espace arrêté et inutilisé
pendant 30 jours est effacé) emporte toutes les factures avec lui.

Donc, tant qu'Atlas n'est pas hébergé (Scaleway, décidé, voir
`docs/lot-sauvegarde-cloture.md`) :

1. **ne pas y mettre de vraies factures comme seule copie** ;
2. si c'est déjà le cas : **Réglages, Télécharger mes données**, après chaque
   série de factures, et ranger le fichier ailleurs (il contient les tables et
   les fichiers joints, PDF et tickets compris) ;
3. sur `github.com/settings/codespaces`, régler la durée de conservation des
   espaces inutilisés au maximum (30 jours) et ouvrir l'espace au moins une
   fois par mois.

La sauvegarde automatique est le point 0 de `TODO.md` et figure dans
`docs/A-FAIRE.md` : elle attend l'hébergement.

## 31. Si je facture une entreprise ou une mairie, la TVA disparaît-elle de la facture ?

*Question du 28 septembre 2026 : « si je facture une entreprise, il ne paie pas
la TVA, donc elle ne doit pas apparaître sur la facture ; et vérifier pour les
mairies ».*

**Non.** Une entreprise **paie** la TVA que vous lui facturez, puis elle la
récupère sur sa propre déclaration. C'est pour ça que, pour elle, seul le HT
compte, et que l'on entend souvent « une entreprise ne paie pas la TVA ». Sur
votre facture, la TVA figure bien, et vous la reversez.

| Votre client | TVA sur la facture | Ce qui change |
|---|---|---|
| Un particulier | oui | rien |
| Une entreprise | **oui, 20 %** | son numéro SIREN doit figurer sur la facture |
| Une mairie | **oui, 20 %** | elle ne la récupère pas (l'État lui en rembourse une partie plus tard). La facture se dépose sur **Chorus Pro**, avec le SIRET de la mairie et le numéro d'engagement de la commande. Délai de paiement : 30 jours au plus |

**Les deux seuls cas où la TVA disparaît de la facture :**

| Le cas | Ce qui s'écrit à la place |
|---|---|
| Vous êtes en franchise (auto-entrepreneur sous le seuil) | « TVA non applicable, art. 293 B du CGI » (dès 2027 : « art. L. 233-3 du CIBS »). Ni TVA ni « TTC » sur la pièce, le total s'appelle « Total à payer ». **L'appli le fait depuis le 7 décembre 2026** |
| Vous êtes **sous-traitant** d'une autre entreprise du bâtiment, sur un chantier lié à un bâtiment ou un terrain | la facture est en HT, avec la mention « Autoliquidation ». C'est l'entreprise principale qui déclare la TVA (art. 283-2 nonies du CGI). **L'appli le fait depuis le 3 octobre 2026** : le bouton « Sous-traitance, sans TVA » de la facture |

*Corrigé le 7 décembre 2026. Ce tableau disait « Atlas le fait déjà » pour la
franchise : c'était faux. L'appli imprimait la phrase sous une TVA à 20 %, et
une TVA écrite sur une facture est due, même en franchise (BOFiP
BOI-TVA-DECLA-40-10-20 § 60). Il disait aussi que la sous-traitance ne se
faisait pas : elle se faisait depuis le 3 octobre.*

Le taux de 10 % sur les travaux ne vaut que pour les logements : jamais pour
une mairie.

**Une société peut-elle facturer sans TVA, ou seulement un auto-entrepreneur ?**
*Sa question du même jour, « faut être sûr à 100 % ».* Les deux cas ne
concernent pas les mêmes :

| Le cas | Qui | Les conditions |
|---|---|---|
| Franchise (293 B) | les petites entreprises sous le seuil, surtout les auto-entrepreneurs | sous le seuil de chiffre d'affaires |
| Autoliquidation | **toute entreprise assujettie à la TVA, quelle que soit sa forme** : SARL, SAS, EURL, entreprise individuelle | vous êtes **sous-traitant**, votre donneur d'ordre est **assujetti**, et ce sont des **travaux liés à un bien immobilier** (construction, réparation, aménagement, entretien) |

Deux conséquences :

- un auto-entrepreneur **en franchise** n'autoliquide jamais : sa facture
  porte seulement « TVA non applicable, article 293 B du CGI ». Dans
  l'appli, le bouton « Sous-traitance, sans TVA » ne s'affiche donc pas
  pour un compte en franchise ;
- si vous travaillez **directement** pour une entreprise ou une mairie (vous
  n'êtes le sous-traitant de personne), la TVA est normale.

**Comment ça a été vérifié, et ce qui ne l'a pas été.** Les sites officiels
(impots.gouv.fr, BOFiP, Légifrance, service-public) sont bloqués depuis
l'environnement de travail de l'assistant : la réponse repose sur leurs
extraits via un moteur de recherche (fiche service-public F31983) et sur des
cabinets comptables concordants. Règle de base : confiance très élevée.

**Le seul point incertain, et c'est le vôtre : l'entretien régulier
d'espaces verts** (tonte, taille) en sous-traitance. L'aménagement (création,
plantations) est concerné ; pour l'entretien, une source l'exclut, les
autres ne tranchent pas. Pour en être sûr :

1. le demander à votre comptable, en citant l'article 283-2 nonies du CGI et
   le BOFiP BOI-TVA-DECLA-10-10-20 ;
2. s'il hésite, une **demande de rescrit** depuis votre espace professionnel
   impots.gouv.fr : la réponse écrite engage l'administration.

**Tranché depuis (vérifié le 29 novembre 2026).** Le rescrit
BOI-RES-TVA-000269 du 9 septembre 2026 et le Conseil d'État (24 février
2026, n° 497507) : l'entretien **seul**, dans un contrat à part, n'est pas
concerné ; dans **le même contrat** que des travaux (aménagement,
terrassement, clôture), il l'est, et tout le contrat s'autoliquide. L'élagage
seul ne l'est pas. Le détail : `docs/coins-du-ticket-et-fec.md`.

**À savoir aussi :** la facture électronique entre entreprises devient
obligatoire à l'émission pour les petites entreprises le 1er septembre 2027.
Depuis le 1er septembre 2026, toutes doivent déjà savoir en recevoir.

**Ce qu'Atlas ne fait pas encore (vérifié le 28 septembre 2026) :** la fiche
client ne distingue pas particulier, entreprise et mairie, et ne porte pas de
SIRET (`src/server/db/schema.ts`, table `clients`) ; aucune mention
d'autoliquidation ; pas d'envoi vers Chorus Pro. La maquette
`appli/tva-entreprise-et-mairie.html` propose de quoi le faire, sur vos vrais
écrans. **Votre décision du 2 octobre 2026** : un seul bouton sur la facture,
« Sous-traitance, sans TVA », sans rien changer à la fiche client. En attendant, une mairie se facture dans Atlas à 20 %, et le PDF
se dépose à la main sur chorus-pro.gouv.fr.

---

## 32. Si je supprime un client, où reste sa facture ?

*Votre question du 2 novembre 2026, après avoir demandé que la suppression
aboutisse dès que la case « J'ai sauvegardé ces documents ailleurs » est
cochée.*

### La réponse courte

La facture ne bouge pas. Elle reste dans Atlas, intacte, avec son numéro et
le nom du client. La base refuse même de l'effacer : la loi oblige à la
garder dix ans (question 30).

### Ce qui part, ce qui reste

| Ce qui part | Ce qui reste |
|---|---|
| le client dans « Vos clients » | la facture, avec son numéro et le nom du client |
| son téléphone, son e-mail, son adresse | le chantier qui la porte |
| ses devis jamais acceptés, ses photos, ses notes | ses devis acceptés et ses contrats d'entretien acceptés |

### Où vous la retrouvez

Dans **Terminés**, sur son chantier, avec le nom du client. Le PDF s'ouvre de
là. Elle part aussi dans l'export complet de votre entreprise, et la fiche du
client reste ouverte derrière elle.

### Le cas de la facture en brouillon

Un chantier terminé mais pas encore facturé porte une facture en brouillon.
Dans Atlas, elle reçoit son numéro dès sa création. L'effacer laisserait un
trou dans la suite de vos numéros de facture, et c'est ce qu'un contrôle
fiscal regarde. Elle reste donc, comme une facture émise, et la feuille de
suppression le dit sous « Conservé par la loi ».

### Ce qui n'est pas encore vérifié

Ce qui précède a été lu dans le code, pas regardé à l'écran. Et ces
corrections ne sont pas encore chez vous : elles attendent la batterie avant
d'aller sur `main`. Une fois livrées, le geste qui le prouve : supprimer un
client qui a une facture, vérifier qu'il quitte « Vos clients », puis ouvrir
sa facture depuis Terminés.

---

## 33. Si un artisan supprime son compte, Atlas peut-il garder ses factures ?

*Votre question du 5 novembre 2026, en préparant l'hébergement.*

### La réponse courte

Oui, **si les conditions générales le disent et qu'il les a acceptées.**
L'obligation de garder les factures dix ans pèse sur l'artisan, pas sur
Atlas : Atlas ne peut donc pas s'appuyer sur la loi seule. Ce qui rend la
conservation légale, c'est **son instruction**, donnée en acceptant le
contrat (article 13), et le fait qu'il garde l'accès à ses pièces.

**Corrigé le jour même.** J'avais d'abord écrit que les garder « contre sa
demande » n'était pas légal, et qu'il fallait lui faire choisir au moment de
fermer. C'était trop fort : le choix peut se faire à l'inscription, par le
contrat, et c'est ce que l'article 13 fait déjà.

### Pourquoi

| | Qui est responsable | Ce que dit le texte |
|---|---|---|
| Les factures et les clients de l'artisan | l'artisan. Atlas ne fait que les garder pour lui (« sous-traitant ») | En fin de contrat, Atlas efface ou rend les données, **au choix de l'artisan**, sauf si une loi impose de les garder (RGPD, article 28.3.g) |
| L'obligation de garder ses factures 10 ans | l'artisan | Code de commerce, L123-22 |
| Les factures d'abonnement qu'Atlas adresse à l'artisan | Atlas | Atlas doit les garder 10 ans lui-même : là, la loi le permet même contre sa demande (RGPD, article 17.3.b) |

Garder ses factures sans son accord ferait d'Atlas le responsable d'un
fichier qu'il n'a aucune raison légale de tenir. C'est le point qui serait
attaquable.

### Ce que vous avez tranché le 5 novembre 2026

Trois versions dans la même journée ; **c'est la dernière qui vaut** :
*« dans tous les cas, garder les documents dix ans dans l'application, c'est
plus simple »*.

| | |
|---|---|
| ce qui reste 10 ans, dans tous les cas | factures, avoirs, devis acceptés, contrats d'entretien acceptés, et leurs PDF |
| comment il y accède | une connexion en **lecture seule** : il voit et télécharge, il ne crée plus rien |
| ce qui s'efface après 30 jours | tout le reste : clients sans facture, **devis jamais acceptés**, photos, notes, dictées |
| au bout des 10 ans | l'archive s'efface à son tour |
| à la fermeture | « Télécharger mes données » est proposé, pas obligatoire, et l'écran dit ce qui reste et jusqu'à quand |

**Un seul geste : fermer** (sa réponse du même soir, « la A »). Pas de
pause. Revenir cinq ans après, c'est retrouver ses factures, avoirs, devis
acceptés, contrats acceptés et leurs PDF, les clients et chantiers qui les
portent, et ses réglages, puis rouvrir dessus.

**Tranché** : il a écrit « on garde les devis et les factures 10 ans ».
Les devis **jamais acceptés** n'ont aucune raison légale d'être gardés 10 ans
(ils portent le nom et l'adresse de quelqu'un qui n'est pas devenu client).
**Sa réponse, le 5 novembre : les effacer à la fermeture.**

**Et fermer avant la fin du mois payé** (sa réponse sur la planche
`fermer-mon-compte.html`, le même jour, « A ») : le compte reste ouvert
jusqu'à la fin de ce qui est payé, puis se ferme.

Écartées le même jour : le choix à la fermeture, et « télécharger, puis tout
effacer ».

### Ce qui reste à faire

- **les conditions générales** : l'article 13 dit déjà que les pièces
  comptables sont gardées dix ans. Il manque qu'il y garde l'accès en lecture
  seule. L'ajouter demande une nouvelle version et une nouvelle acceptation
  de chacun : c'est votre décision ;
- **le code** : la fermeture du compte n'existe pas encore (vérifié le
  5 novembre 2026). Une suppression brutale de l'entreprise échouerait de
  toute façon : la base refuse d'effacer une facture émise ou un devis
  envoyé ;
- **un avis d'avocat** avant l'ouverture au public : ce qui précède est une
  lecture des textes, pas une consultation.

---

## 34. Que se passe-t-il quand je rattache un diagnostic à un chantier ?

*Votre question du 19 novembre 2026, devant « Rattacher à un chantier », en bas
de la fiche de diagnostic.*

### La réponse courte

Aujourd'hui, rattacher sert surtout à **garder les photos**. Rien ne s'affiche
du côté du chantier.

### Ce qui se passe

| | |
|---|---|
| le diagnostic est noté sur le chantier | l'écran dit « Déjà rattaché » puis « Rattaché. » |
| ses photos sont gardées tant que le chantier existe | sans chantier, elles s'effacent au bout de 90 jours |
| l'assistant le retrouve | quand vous lui parlez de ce chantier |
| le chantier est supprimé | le diagnostic reste, et redevient libre |

### Ce qui ne se passe pas

- **Rien n'apparaît sur le chantier.** Le geste a été joué le 19 novembre :
  un diagnostic rattaché à « Terrasse bois », puis ce chantier ouvert. Aucune
  trace. Le code ne le montre sur aucun autre écran : seuls l'écran du
  diagnostic, l'assistant et l'export de vos données lisent ce lien.
- **On ne retrouve plus la fiche une fois sortie.** Aucun écran ne liste les
  anciens diagnostics, seul l'assistant peut les retrouver.

### Ce qui pourrait changer

Montrer le diagnostic sur la fiche du chantier, ou une liste des diagnostics
passés. Rien n'est décidé : une planche sur le vrai écran d'abord, si vous le
voulez.

---

## 35. Si l'abonnement se prend dans l'appli iPhone, combien Apple prend-il ?

*Votre question du 7 décembre 2026 : « si les gens prennent l'abonnement dans
l'application, Apple me prend 30 %, c'est bien ça ? Et si on met un bouton
"Modifier mon abonnement" qui renvoie vers notre site ? »* Les textes d'Apple
ont été lus ce jour-là, en vigueur en France depuis le 1er octobre 2026.

### La réponse courte

Aujourd'hui, **Apple ne prend rien** : Cause s'installe depuis Safari, sans
passer par l'App Store. Le jour où Cause sera sur l'App Store, la solution qui
ne coûte rien est que **l'appli iPhone ne vende rien du tout** : l'abonnement
se prend et se change sur le site. Le bouton vers le site coûte 10 %, et il est
déconseillé.

### Ce qu'Apple prend, selon la façon de payer

| Comment l'artisan paie | Ce qu'Apple prend |
|---|---|
| il installe Cause depuis Safari (aujourd'hui) | **0 %** : Apple n'y est pour rien |
| dans l'appli de l'App Store, par le paiement d'Apple | **15 %** pour vous (moins d'un million de dollars par an), 26 % au-delà. Les 30 % sont l'ancien tarif |
| par Stripe, dans l'appli de l'App Store | **refusé** : Apple ne publie pas l'appli (règle 3.1.1) |
| un bouton « Modifier mon abonnement » qui ouvre le site | **10 %** de ce qui est payé dans les 7 jours qui suivent le toucher |

### Pourquoi le bouton vers le site est déconseillé

Il est permis en France, mais Apple y met trois conditions :

- proposer **aussi** un paiement dans l'appli, sur le même écran que le bouton ;
- déclarer à Apple chaque mois toutes les transactions ;
- garder ce choix pendant 12 mois.

Pour 5 points de moins que le paiement d'Apple, il faudrait donc construire les
deux systèmes et tenir une déclaration mensuelle.

### Ce qui ne coûte rien

L'appli iPhone ne vend rien, ne montre aucun prix et ne dit pas où payer. Même
une phrase sans lien, du genre « rendez-vous sur cause.fr », compte pour Apple
comme une offre de paiement. L'artisan prend et modifie son abonnement sur
app.cause.fr dans son navigateur, et on peut le lui écrire **par e-mail** : ça,
Apple l'autorise (règle 3.1.3).

C'est ce que font vos concurrents. Leurs fiches App Store ont été lues le
7 décembre 2026 : **Obat, Batappli, Tiime, Henrri et Extrabat** n'ont ni achat
dans l'appli, ni lien vers un achat extérieur.

### Ce que cela demandera le jour de l'App Store

Cacher, dans l'appli iPhone seulement : l'écran Abonnement, les crédits IA
payants et la carte bancaire demandée à l'inscription. C'est noté dans
`TODO.md`, au paragraphe de la coque iPhone.

### Ce qui reste incertain

Aucune règle d'Apple ne décrit ce cas mot pour mot. Les concurrents directs ont
été acceptés ainsi, donc la confiance est bonne (environ 85 %), sans être une
garantie : Apple décide à la soumission, et s'il refuse, il dit quelle règle
bloque.

**Sources :** les règles de l'App Store
(developer.apple.com/app-store/review/guidelines, règles 3.1.1 et 3.1.3), la
page d'Apple sur les paiements en Europe
(developer.apple.com/support/payment-options-on-the-app-store-in-the-eu) et
l'annonce d'Apple du 18 août 2026.

---

## 36. Quand un client me paie, faut-il photographier un justificatif ?

*Votre question du 14 décembre 2026, pendant que votre patron se sert de
Cause : « une fois qu'un client l'a payé, comment il peut faire pour prendre
le justificatif en photo et qu'il s'ajoute au dossier comptable ? »* Vérifié
le soir même à l'écran, sur la version de `main`, avec une facture de
démonstration de 1 440 € payée par chèque.

### La réponse courte

**Rien à photographier.** Pour une facture faite dans Cause, la pièce que le
comptable attend, c'est la facture elle-même, et elle est déjà dans le
dossier. Le paiement se note sur la facture, et il part dans le dossier tout
seul.

### Le geste

1. Le chantier, puis la facture.
2. « Il m'a payé ».
3. Virement, Chèque, Espèces ou Carte ; le numéro du chèque (facultatif) ; la
   date ; le montant ; « C'est noté ».

L'écran ne prend pas de photo. Le comptable s'appuie sur le relevé de la
banque, et pour un chèque sur le bordereau de remise que donne la banque. Une
photo de chèque montre le numéro de compte et la signature du client : mieux
vaut ne pas la garder.

### Où le paiement arrive

| Où | Ce qu'on y lit |
|---|---|
| Ma TVA | « Règlement encaissé », et sa TVA comptée dans la TVA à payer du mois |
| le PDF du dossier, registre des ventes | payée le 14/12, reste dû 0,00 € |
| l'Excel du dossier, onglet Ventes | payée le 14/12/2026, reste dû 0,00 |
| le FEC, et l'onglet Comptes de l'Excel | **rien**, sauf pour des espèces (voir plus bas) |

### Ce qui n'est pas encore tenu

**Un chèque ou un virement noté à la main n'entre pas dans le FEC tant que la
banque n'est pas reliée.** Le FEC n'écrit un paiement que depuis deux
sources : une ligne de la banque, ou des espèces notées (elles passent par la
caisse, lu dans le code et non rejoué ce soir-là). Sans banque reliée, la
facture payée de l'essai donnait :

- le client toujours débiteur de 1 440 € au compte 411 ;
- la TVA toujours « en attente » au 44574, alors que Ma TVA la compte à payer
  ce mois-ci ;
- en première page du PDF, « Encaissé 0,00 € » à côté de « Reste dû 0,00 € ».

Aujourd'hui, seul vous pouvez relier une banque : pour les autres artisans, il
faut d'abord le contrat avec le prestataire bancaire (`A-FAIRE.md` §13). Ce
trou touche donc tous les autres comptes, celui de votre patron compris. La
correction demande votre choix sur la façon d'écrire ces paiements dans le
FEC ; elle est notée dans `TODO.md`.

---

## 37. Combien me coûte un client qui utilise Cause ?

*Votre question du 21 décembre 2026 : « un artisan seul qui fait un devis par
jour, une facture par jour, 20 croquis dans le mois ; vérifie s'il ne manque
pas des prix additionnels ; combien va me coûter un client, en tout et pour
tout ».* Ce que chaque geste envoie à l'IA a été pesé ce jour-là sur le code,
avec un faux fournisseur, sans un appel payant.

### La réponse courte

| | par mois, HT |
|---|---|
| **ce qu'un client vous coûte** | **environ 8 €** |
| le même, s'il ne se sert pas de l'assistant | environ 5 € |
| **le pire possible** (l'IA coupée à son plafond de 10 €) | **environ 12 €** |
| ce qu'il vous paie (Artisan 39 € et outils de paysage 6 €, nécessaires aux croquis) | 45 € |
| **ce qu'il vous reste**, avant l'hébergement | **environ 37 €** |

**Le poste le plus cher est l'assistant**, pas les croquis ni les devis.

### Le client imaginé

| | dans le mois |
|---|---|
| jours travaillés | 22 |
| devis dictés, avec deux retouches à la voix chacun | 22 |
| factures, tirées du devis | 22 |
| nouveaux clients, dictés | 15 |
| croquis d'arrosage | 20 |
| tickets de caisse photographiés | 15 |
| diagnostics végétaux (deux photos chacun) | 4 |
| questions à l'assistant | 2 par jour, soit 44 |

### Ce que coûte chaque geste

| Le geste | Coût | Pourquoi |
|---|---|---|
| un devis dicté | 4,1 centimes | 1 min 30 de dictée, puis une consigne de 16 000 caractères pour en faire des lignes |
| une retouche dictée du devis | 1,7 centime | une consigne de 9 000 caractères, plus le devis en cours |
| **un devis complet, avec deux retouches** | **7,5 centimes** | |
| un client dicté | 0,6 centime | une consigne courte |
| une facture | 0 | elle se tire du devis, sans IA |
| **un croquis d'arrosage** | **2,9 centimes**, 7,2 au plus | une photo et une consigne de 7 000 caractères |
| un ticket de caisse | 0,9 centime | une photo, une consigne courte |
| un diagnostic végétal | 2,1 centimes | deux photos |
| **une question à l'assistant** | **3 à 11 centimes** | il renvoie 30 000 caractères de consignes et de descriptions d'outils à chaque aller-retour, et une question en demande souvent trois |

### Le mois de ce client

| | par mois |
|---|---|
| 22 devis complets | 1,65 € |
| 15 clients dictés | 0,09 € |
| 20 croquis | 0,58 € (1,45 € au plus) |
| 15 tickets | 0,13 € |
| 4 diagnostics | 0,08 € |
| 44 questions à l'assistant | 3,52 € |
| **IA, en tout** | **6,05 €** (2,53 € sans l'assistant) |
| Stripe, pour prélever ses 54 € TTC (1,5 % plus 0,25 €, et 0,7 % d'abonnement) | 1,44 € |
| la plateforme de facture électronique (Super PDP : 1 centime par facture, 22 émises et une dizaine reçues, plus 2 € une seule fois pour vérifier son identité, étalés sur un an) | 0,49 € |
| les courriels (devis, factures, relances) | 0 à 0,25 €, gratuits tant que tous vos clients ensemble restent sous 300 par jour chez Brevo |
| le stockage des photos et des PDF | moins de 0,05 € |
| **en tout** | **environ 8,30 €** (4,80 € sans l'assistant) |

**Le pire est borné.** L'appli coupe l'IA à 10 € par mois pour la formule
Artisan (20 € Entreprise, 60 € Illimité ; `src/lib/credits-ia.ts`). Un client
Artisan ne peut donc pas vous coûter plus d'environ 12 € par mois.

### Ce qui est fixe, et se partage entre vos clients

| | |
|---|---|
| Scaleway : la base, les conteneurs, les sauvegardes, le registre | le vrai montant est sur votre facture Scaleway, menu Facturation |
| le forfait Brevo, si les courriels dépassent 300 par jour | quelques euros à quelques dizaines d'euros par mois selon le volume |
| le nom de domaine | quelques euros par mois |
| le compte développeur Apple, le jour où Cause sera sur l'App Store | 99 dollars par an (question 1) |
| la liaison bancaire (Bridge ou Powens), si un jour elle est branchée | plusieurs centaines d'euros par mois, d'après leurs premières réponses |

La règle : le montant fixe divisé par le nombre de clients. Avec 50 € de fixe
par mois, 10 clients en paient 5 € chacun, 100 clients 0,50 €. Apple ne prend
rien aujourd'hui sur l'abonnement (question 35).

### Ce qui ferait baisser la note

**L'assistant pèse plus que tout le reste réuni.** À chaque aller-retour, il
renvoie les mêmes 30 000 caractères. Anthropic propose de garder ce bloc en
mémoire de son côté pendant cinq minutes (la mise en cache) : le premier envoi
coûte un quart de plus, chaque renvoi dix fois moins.

| la question | aujourd'hui | en cache |
|---|---|---|
| un aller-retour, seul depuis cinq minutes | 3 centimes | 3,7 centimes |
| trois allers-retours | 8,9 centimes | 4,3 centimes |
| une autre question dans les cinq minutes | 3 centimes par aller-retour | 0,3 centime par aller-retour |

Soit **environ la moitié de l'assistant en moins**, confiance moyenne. Rien
n'est codé, c'est noté dans `TODO.md`. **Corrigé le lendemain** : je l'avais
annoncé à 70 % de moins, en oubliant que le premier envoi coûte plus cher.

### Ce qui reste incertain

| | |
|---|---|
| la confiance | **moyenne** : le bon ordre de grandeur, à 50 % près dans un sens ou dans l'autre |
| ce qui est mesuré | la taille de ce que chaque geste envoie à l'IA |
| ce qui est estimé | la longueur des réponses, la durée des dictées, et surtout combien de questions il pose à l'assistant |
| les prix | ceux que l'appli emploie pour son plafond : 3 dollars le million de jetons envoyés, 15 dollars le million reçus, 0,6 centime la minute de dictée. Un dollar est compté pour un euro, ce qui surestime d'environ 10 % |
| ce qui le changerait | sa vraie consommation : l'appli compte la dépense de chaque entreprise, chaque mois ; au bout d'un mois de vrai client, ce chiffre remplace celui-ci |
| la facture électronique aux particuliers | compter 1 centime par facture est une hypothèse : Super PDP n'a pas encore dit si une facture à un particulier se paie pareil |

**Corrigé le jour même** : un croquis d'arrosage avait d'abord été annoncé à
4 à 8 centimes. Mesuré, c'est environ 3 centimes, et 7 au plus.

### Pour vérifier en vrai

1. La console d'Anthropic (console.anthropic.com), page de l'usage : ce que
   l'appli a dépensé ce mois-ci. Vous en êtes aujourd'hui le seul vrai
   utilisateur, c'est donc le coût d'un artisan qui s'en sert beaucoup.
2. Votre facture Scaleway du mois : le coût fixe à partager.
3. Au premier vrai client, son compteur d'IA du mois, que l'appli tient déjà.

---

## 38. Faut-il un code SMS quand mon client accepte un devis ?

*Votre question du 26 décembre 2026 : « Le code SMS au client quand il accepte
un devis. Est-ce que tu penses que c'est nécessaire ou pas ? Est-ce que la
manière dont on procède aujourd'hui n'est pas suffisante ? »* Votre réponse à
la proposition ci-dessous, le même jour : *« Ok »*.

### La réponse courte

**Non, pas de code SMS.** La façon dont le client accepte aujourd'hui suffit.
C'est votre décision du 26 décembre 2026.

### Ce que fait déjà l'acceptation

- Le client reçoit un lien qui n'est qu'à lui, par SMS ou par e-mail.
- Il signe au doigt ; le serveur vérifie que le trait est vraiment dessiné
  (`src/lib/signature-au-doigt.ts:34`).
- On garde l'empreinte du devis exact qu'il a accepté, l'heure, l'adresse de sa
  connexion, l'appareil dont il s'est servi, le canal et sa signature
  (`src/server/db/schema.ts`, la table `envois_devis`, lignes 2544 à 2645).
- S'il veut que vous commenciez avant la fin des 14 jours de rétractation, il
  coche une case à part (`src/app/devis/[jeton]/actions.ts:234`).

### Ce qu'un code ajouterait, et ce qu'il coûterait

Il prouverait une seule chose : que celui qui accepte a le téléphone du client
en main. Le lien est déjà arrivé sur ce téléphone ou sur cette adresse, c'est
donc la même preuve une seconde fois. Il ne protège que de deux cas : un lien
transféré à quelqu'un d'autre, et un client qui dirait que vous avez signé à sa
place (vous voyez aussi son lien dans l'appli).

En face :

- **un client sur deux n'a pas de portable** (votre constat du 10 août 2026) :
  il ne pourrait plus accepter, sauf à ajouter un second code par e-mail ;
- une étape de plus, et un SMS qui n'arrive pas laisse le devis sans signature ;
- quelques centimes par SMS (le prix exact chez Brevo n'a pas été vérifié).

### Ce que dit la loi

Une signature électronique simple vaut signature (Code civil, articles 1366 et
1367) : rien n'oblige à un code. Confiance élevée sur ce point ; moyenne sur le
poids exact qu'un juge donnerait à la seule signature au doigt. Dans un
désaccord, ce qui prouve le mieux l'accord reste **l'acompte payé et le
chantier fait** en présence du client.

### Ce qui ferait rouvrir la question

Un client qui conteste un jour avoir signé, ou des devis de gros montants. Ce
serait alors un réglage que chaque artisan coche s'il le veut, jamais une
étape imposée à tous.

## 39. Les copies toutes les heures vont-elles remplir la place chez Scaleway, ou ralentir l'appli ?

*Votre question du 26 décembre 2026 : « Les fopie toute les heures ne vont pas
me bouffer toute la memoir disponible chez scaleway ? Ou rendre lappli plus
lente ? »* Votre réponse, le même jour : *« Ok, je te fais confiance, donc
vas-y, go. »*

### La réponse courte

**Non, ni l'un ni l'autre.** Les copies prennent peu de place et se mesurent,
et l'appli ne les sent pas. La copie horaire est codée depuis le 26 décembre
2026 ; elle tourne une fois branchée chez Scaleway
(`docs/scaleway-a-transmettre.md`, partie D bis).

### La place

- **Chaque copie est gardée 30 jours, pas moins.** Le compartiment
  `cause-sauvegardes` est verrouillé en Conformité pour 30 jours depuis le
  5 décembre 2026 : personne ne peut effacer une copie avant, pas même vous.
  C'est ce verrou qui protège vos copies d'un effacement volontaire.
- Une copie par heure pendant 30 jours fait environ 720 copies. Une base d'essai
  de 17,8 Mo donne une copie compressée de 96 Ko
  (`scripts/test-copie-horaire-db.ts`) : moins de 100 Mo en tout, quelques
  centimes par mois. C'est une estimation, confiance moyenne : votre base n'a
  pas les mêmes lignes, et elle grandira.
- Chaque heure, le guetteur écrit le nombre de copies et leur poids réel ; il
  vous alerte si la plus vieille dépasse 32 jours, c'est-à-dire si les copies
  ne s'effacent plus (`scripts/guetter-sauvegarde.mjs`).

### La lenteur

- La copie tourne dans son propre conteneur, pas dans celui de l'appli.
- Elle ne fait que lire la base : 0,47 seconde par copie sur la base d'essai,
  une fois par heure. Chaque copie dit sa durée dans son journal (`duree_ms`).

### Ce qui ferait rouvrir la question

Un poids réel bien au-dessus de l'estimation, ou une durée de lecture qui se
compte en minutes : le guetteur et le journal de la copie le diront.
