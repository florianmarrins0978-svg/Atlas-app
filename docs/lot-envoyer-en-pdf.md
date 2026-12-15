# « Envoyer en PDF » : la facture partagée est une facture envoyée

15 décembre 2026. Ta planche : `appli/envoyer-par-whatsapp.html`. Ton choix :
*« Télécharger l'envoie d'abord »*.

## Ce qui change pour toi

| Où | Ce que tu vois |
|---|---|
| Facture pas encore envoyée, sous le Total TTC | « Envoyer en PDF » à la place de « Télécharger », au même endroit |
| Un appui | la facture est envoyée et rangée chez ton client, puis le partage du téléphone s'ouvre : WhatsApp, Mail, Fichiers |
| Juste après | « Envoyée le 15 déc. », « Il m'a payé », et « Renvoyer par SMS, e-mail ou WhatsApp » replié dessous |
| La pastille | redevient « Télécharger » |
| Fiche du client, Factures | la facture y est |
| Mairie | rien ne change : « Télécharger » en haut, « Télécharger pour Chorus Pro » en bas |
| Client inscrit à l'avance immédiate | rien ne change : sa facture part à l'Urssaf |

Comme « Envoyer la facture » : en l'envoyant, tu l'arrêtes. Une correction
passe ensuite par un avoir. La phrase sous le bouton le dit déjà.

## Ce que l'appli retient, et ce qu'elle n'invente pas

Elle retient **le jour** où la facture est partie en PDF. Elle ne sait pas si
tu as choisi WhatsApp, Mail ou Fichiers dans le partage du téléphone, donc elle
**n'écrit aucun canal** : écrire « SMS » par défaut aurait menti dans la fiche
du client.

Si tu fermes le partage sans rien choisir, la facture reste envoyée : c'est
le même risque que pour le devis, que tu as accepté (« au pire il le
supprimera »). Pour une facture, la correction est un avoir.

## Point par point

| Point | Verdict | Où |
|---|---|---|
| « Télécharger » devient « Envoyer en PDF » avant l'envoi | fait | `FactureClient.tsx` (`enPdf`) |
| L'appui envoie d'abord, puis partage | fait, par la même fonction que Chorus Pro (`arreterAvantLePdf`) | `FactureClient.tsx` |
| Rangée chez le client | fait : la fiche range toute facture envoyée | `fiche-client.ts` |
| L'écran dit « Envoyée le » | fait, aussi après rechargement | `page.tsx`, migration 0235 |
| « Votre client ne l'a pas encore reçue » | retiré quand elle est partie en PDF | `TransmettreLaFacture.tsx` |
| Fiche d'aide | « Envoyer la facture en PDF, par WhatsApp ou Mail » ajoutée | `fiches-mode-emploi/facture.ts` |

## Ce qui a été fait autrement que la planche

| | Pourquoi |
|---|---|
| Une colonne en base (migration 0235) | sans elle, la facture partagée se disait « Pas encore envoyée » et dépliait « Votre client ne l'a pas encore reçue ». Une facture envoyée ne se modifie plus : le jour s'écrit au moment même de l'envoi. Ajout seul, rien n'est réécrit |
| Mairie et avance immédiate gardent « Télécharger » | une mairie se facture sur Chorus Pro ; la facture d'un client inscrit à l'Urssaf part à l'Urssaf. « Envoyée en PDF » les aurait dites parties là où elles ne doivent pas aller |
| Pastille grisée quand la facture ne peut pas partir | comme « Envoyer la facture » (facture vide, par exemple) |
| Après « L'envoyer sans TVA » (plafond de la franchise) | la facture s'envoie, puis tu touches « Télécharger » pour la partager : le téléphone veut un appui frais pour ouvrir le partage, comme pour Chorus Pro |

## Ce qui a été trouvé en route

Le test de téléchargement prenait un chantier de démonstration. Depuis ce lot,
son premier appui envoie la facture, ce qui fait passer le chantier dans
« Terminés » : neuf autres tests empruntent ces chantiers et seraient tombés
dans la batterie. Il prend maintenant son propre chantier.

## L'écran, regardé

| Largeur | Avant l'appui | Après |
|---|---|---|
| 390 px (ton iPhone) | « Voir le PDF » et « Envoyer en PDF » sur une ligne, comme la planche | « Envoyée le 15 décembre », « Télécharger », « Il m'a payé », le renvoi replié |
| 360 px (petit Android) | « Envoyer en PDF » passe sous « Voir le PDF », centré, entier | les deux sur une ligne |

À 360 px, la rangée passe à la ligne : elle est faite pour ça, et rien n'est
coupé. Laissé tel quel : le mot et l'icône sont ceux de ta planche.

## Les tests

| Test | Ce qu'il tient | Résultat |
|---|---|---|
| `test-envoyer-en-pdf-e2e` (neuf) | « Envoyer en PDF », la facture arrêtée, son PDF sous son numéro, « Envoyée le » avant et après rechargement, aucun canal inventé, la fiche du client, la mairie qui garde « Télécharger » | rouge sur le code d'avant (5 cas sur 7 : « Télécharger », « -brouillon.pdf », « Brouillon », absente de la fiche du client), puis 7 sur 7 |
| `test-telecharger-document-e2e` | le fichier descend, et l'écran dit quand il ne descend pas | 4 sur 4 |
| Types, style, fiches d'aide, contrôles rapides | | au vert |
| Batterie (niveau 3, argent) | tout le reste de l'appli | au vert : 711 sur 711 suites base, 246 sur 246 navigateur, connexion derrière un proxy |

## Ce qui reste ouvert

| | Qui |
|---|---|
| La feuille de partage sur ton iPhone : une facture neuve, « Envoyer en PDF », choisir WhatsApp | toi, rien ne l'a ici |
