# Docoon : la réponse, et la fiche pour l'appel

*7 décembre 2026. Docoon (plateforme agréée) répond à son message et propose
un appel de 30 minutes. Super PDP reste le choix du 23 novembre
(`docs/facture-electronique-plateforme-comprise.md`) ; Docoon sert à comparer.*

## Sommaire

1. [Ce qu'il faut savoir avant tout](#ce-quil-faut-savoir-avant-tout)
2. [La réponse à envoyer](#la-réponse-à-envoyer)
3. [La fiche pour l'appel](#la-fiche-pour-lappel)
4. [Les questions à LUI poser](#les-questions-à-lui-poser)
5. [Ce qu'on ne promet pas pendant l'appel](#ce-quon-ne-promet-pas-pendant-lappel)
6. [Après l'appel](#après-lappel)

## Ce qu'il faut savoir avant tout

**Cet appel n'est pas un examen technique.** Il l'écrit lui-même : comprendre
ton fonctionnement, tes volumes, et te présenter ses prix. Ce sont des
questions de patron. Les questions de code se posent ensuite par écrit, et on
y répond ensemble.

**Une phrase de ton premier message est trop forte**, et il la reprend :
« avancé sur l'intégration de l'API AFNOR ». Ce qui est vrai :

| | état réel |
|---|---|
| les factures Factur-X EN 16931 | **faites**, Cause les fabrique (`src/server/pdf/facture-x-pdf.ts`) |
| l'envoi par la norme AFNOR (déposer, suivre l'état) | **écrit**, mais **jamais branché sur une vraie plateforme** : aucun accès d'essai n'a encore servi (`src/server/plateformes/api-commune.ts`) |
| Super PDP | choisi, contrat lu, **pas encore codé** |

Pendant l'appel, dis « le code d'envoi est écrit, il n'a pas encore été
éprouvé sur une plateforme réelle ». C'est exact et ça ne te dessert pas : c'est
précisément pour ça qu'on demande une sandbox.

## La réponse à envoyer

> **Objet : Re: Intégration de votre Plateforme Agréée dans Cause**
>
> Bonjour,
>
> Merci pour votre retour.
>
> Je suis volontiers disponible pour un premier échange de 30 minutes. Je vous
> propose :
>
> - [jour] [date] à [heure]
> - [jour] [date] à [heure]
> - [jour] [date] à [heure]
>
> Pour que l'échange soit utile, pourriez-vous m'envoyer avant l'appel votre
> grille tarifaire éditeur et le lien vers votre documentation API ? Et si vous
> avez des questions techniques précises sur Cause, n'hésitez pas à me les
> adresser par écrit : je vous répondrai en détail.
>
> Bonne journée,
>
> Florian Martins
> Cause
> 06 79 98 45 14

**Pourquoi demander les prix et les questions avant :** tu arrives en sachant
ce qu'il va proposer, et les questions techniques passent par écrit, où on
peut y répondre ensemble sans que tu improvises.

## La fiche pour l'appel

Les questions qu'il annonce, et ce que tu réponds.

| il demande | tu réponds |
|---|---|
| **c'est quoi Cause ?** | un logiciel de gestion pour artisans, sur téléphone et ordinateur : devis, chantiers, planning, factures. Vendu par abonnement |
| **qui l'a fait ?** | « je suis artisan paysagiste, j'ai conçu Cause et je le développe ; pour le détail technique, je vous répondrai par écrit » |
| **votre architecture ?** | une application web hébergée en France chez Scaleway. Chaque artisan a son compte, ses données sont isolées des autres. Cause fabrique lui-même la facture au format Factur-X EN 16931, avec son numéro et son PDF |
| **votre fonctionnement cible ?** | l'artisan fait sa facture dans Cause comme aujourd'hui. Cause l'envoie à la plateforme agréée pour lui. L'artisan ne crée rien ailleurs, il donne juste son accord une fois. **Cause paie la plateforme et l'inclut dans son abonnement** |
| **qui a la relation avec l'artisan ?** | Cause. Marque grise au départ (le nom de la plateforme peut apparaître à l'inscription), marque blanche plus tard si c'est possible |
| **combien d'artisans ?** | aujourd'hui une version bêta, éprouvée sur ma propre entreprise. Objectif : **à remplir par toi**, ex. « quelques dizaines la première année, quelques centaines ensuite » |
| **combien de factures ?** | un artisan fait environ 20 à 50 factures par mois. 100 artisans, c'est 2 000 à 5 000 par mois |
| **factures aux particuliers ?** | oui, beaucoup : les artisans travaillent surtout pour des particuliers. Elles doivent alimenter l'e-reporting |
| **réception des factures fournisseurs ?** | oui, on veut que l'artisan les reçoive sur ce même compte, et plus tard les lire dans Cause |
| **une question de code précise** | « je préfère vous répondre par écrit pour être exact, vous pouvez me l'envoyer par mail ? » |

## Les questions à LUI poser

Ce sont celles qui permettent de comparer avec Super PDP. Note ses réponses.

1. **Prix** : combien par facture émise, par facture reçue ? Un minimum par
   mois ou par an ? Des frais par artisan à l'inscription (vérification
   d'identité) ? *Super PDP : 0,01 € HT par facture, 2 € HT par artisan, aucun
   engagement.*
2. **Engagement** : durée du contrat, préavis, que se passe-t-il si on part ?
3. **Sandbox** : gratuite ? ouverte tout de suite ?
4. **La norme** : votre API suit-elle la norme AFNOR XP Z12-013 « Flow »
   version 1.3.0 ? (Cause est écrit pour elle.)
5. **Accord de l'artisan** : comment l'artisan donne-t-il son accord à Cause ?
   Un bouton qui ouvre Docoon (OAuth), ou autre chose ?
6. **Particuliers** : une facture à un particulier déposée par l'API
   remplit-elle l'e-reporting de l'artisan ?
7. **Marque blanche** : à partir de quand, à quel prix ? Accompagnez-vous un
   éditeur qui voudrait plus tard faire agréer son logiciel sur votre
   plateforme ?

## Ce qu'on ne promet pas pendant l'appel

- **Rien ne se signe à l'appel.** Tu dis : « je compare, je reviens vers vous ».
- **Pas de chiffre de volume ferme**, une fourchette.
- **Pas de date de mise en service.** Elle dépend de la sandbox, et des essais.

## Après l'appel

1. Envoie-moi ses réponses (une photo de tes notes suffit, ou son mail).
2. Je les mets face à Super PDP dans un tableau, et je te dis laquelle prendre
   et pourquoi.
3. S'il envoie des questions techniques par écrit, colle-les ici : je rédige
   les réponses, exactes, à partir du code.
