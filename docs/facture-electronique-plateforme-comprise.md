# La facture électronique comprise dans Cause

*Sa décision du 23 novembre 2026 : « il faut faire C ». Cause paie une
plateforme agréée et la met dans son prix ; l'artisan n'ouvre rien ailleurs.
Recherche faite le même soir, sur les sites des plateformes et sur la liste
officielle des impôts.*

## Sommaire

1. [Le verdict](#le-verdict)
2. [Ce que ça coûte](#ce-que-ça-coûte)
3. [Ce qui a été vérifié, et où](#ce-qui-a-été-vérifié-et-où)
   - [Revérifié le 26 décembre 2026](#revérifié-le-26-décembre-2026)
   - [Le bac à sable, pas à pas](#le-bac-à-sable-pas-à-pas)
   - [La Factur-X de Cause devant les règles françaises](#la-factur-x-de-cause-devant-les-règles-françaises)
   - [Le cadre de facturation, lu dans la norme](#le-cadre-de-facturation-lu-dans-la-norme)
4. [Les autres](#les-autres)
5. [Ce qui reste à toi, dans l'ordre](#ce-qui-reste-à-toi-dans-lordre)
6. [Ce qui change dans Cause, pour nous](#ce-qui-change-dans-cause-pour-nous)
7. [Ce que je ne sais pas](#ce-que-je-ne-sais-pas)
8. [Ce qui a été dit et se révèle faux](#ce-qui-a-été-dit-et-se-révèle-faux)
9. [Ce qui reste ouvert, et qui le tranche](#ce-qui-reste-ouvert-et-qui-le-tranche)

## Le verdict

**Super PDP**, avec Iopole en solution de secours.

| | Super PDP |
|---|---|
| immatriculée | oui, le 22 décembre 2025 (liste officielle de la DGFiP, page mise à jour le 23 novembre 2026) |
| prix publics | 0,01 € HT par facture jusqu'à 10 000 par mois, 0,005 € jusqu'à 100 000, 0,0025 € au-delà ; vérification d'identité 2 € HT ; minimum 10 € HT par an |
| pour un éditeur | « marque grise » : Cause paie le tarif de gros et refacture comme il veut ; le nom Super PDP apparaît à l'inscription de l'artisan ; marque blanche sur demande |
| la norme commune | oui : l'API AFNOR XP Z12-013 « Flow » en version 1.3.0, celle sur laquelle le branchement de Cause a été écrit |
| plusieurs artisans | chaque artisan donne son accord sur Super PDP (OAuth), Cause agit ensuite pour lui |
| ce qu'elle fait | émission, réception, statuts, e-reporting (dont les ventes aux particuliers), annuaire, archivage 10 ans |
| où | hébergée en France, ISO 27001, certifiée Peppol |

## Ce que ça coûte

| | par mois |
|---|---|
| un artisan qui fait 40 factures, chez Super PDP payé par Cause | **0,40 € HT**, plus 2 € HT une seule fois |
| le même artisan avec Pennylane Essentiel et une clé collée | **24 €**, payés par lui |

À ce prix, la plateforme se met dans l'abonnement de Cause sans le changer.

## Ce qui a été vérifié, et où

| fait | source | sûr ? |
|---|---|---|
| immatriculation de Super PDP, Iopole, B2Brouter, Pennylane, Seqino, Docoon, Serensia, Cecurity | fichier officiel `liste_pa_attente_rapport_audit.xlsx`, impots.gouv.fr | oui |
| prix, marque grise, marque blanche sur demande | superpdp.tech/tarifs | oui, lu le 23 novembre ; un prix peut changer |
| la norme AFNOR 1.3.0, adresse `https://api.superpdp.tech/afnor-flow`, jeton `https://api.superpdp.tech/oauth2/token` | contrat OpenAPI publié par Super PDP | oui |
| mêmes chemins que Cause : `/v1/healthcheck`, `/v1/flows`, `/v1/flows/{id}` | ce contrat, comparé à `src/server/plateformes/api-commune.ts` | oui |
| accès refusé (403) tant que la vérification de l'artisan n'est pas finie | leur documentation, rubrique « sessions » | oui |
| e-reporting des particuliers rempli à partir des factures B2C | leurs notes de version (1.26.0) | oui |
| un environnement d'essai (« sandbox ») existe | leur API le nomme ; gratuit en créant un compte (leur « Démarrage rapide », relu le 26 décembre) | oui |

### Revérifié le 26 décembre 2026

Sa demande : *« Va regarder et explique moi pas à pq comment on fait […] Et va
surtout regarde que c'est bien une entreprise agréé pas d'arnaque pas le droit
à l'erreur »*.

| fait | source | sûr ? |
|---|---|---|
| SUPER PDP (ancien nom SUPER G), SAS, SIREN 853 322 915, active, créée le 1er septembre 2019, siège 6 rue de la Dhuis, 75020 Paris, un établissement, 6 à 9 salariés | registre officiel : `recherche-entreprises.api.gouv.fr` (INSEE et RNE) | oui |
| président Martin Ottenwaelter, directeur général Tristan Pontet (celui qui a répondu le 26 novembre) | le même registre | oui |
| leurs mentions légales disent le même SIREN, le même siège, un capital de 50 000 € | `superpdp.tech/legal/17` | oui (le capital : leur parole) |
| `www.superpdp.tech` est bien leur site | le lien « Site internet » de leur fiche sur francenum.gouv.fr | oui |
| immatriculée sous réserve le 29 septembre 2025, définitivement le 22 décembre 2025 ; ISO 27001 le 1er septembre 2025 | leurs actualités et leur page Fonctionnalités | leur parole |
| immatriculée le 22 décembre 2025 | annuaires tiers concordants ; un seul la dit « sous réserve » | probable |
| présente dans le fichier officiel de la DGFiP | lu le 23 novembre 2026 (tableau du dessus) ; **pas relu le 26 décembre** : impots.gouv.fr en maintenance, l'archive du web refusée par le réseau d'ici | à relire par lui |
| aucune procédure collective | **pas vérifiable ici** : annuaire-entreprises.data.gouv.fr et data.inpi.fr refusent les robots | à relire par lui |
| tarifs : l'offre API n'a pas bougé ; une offre « Compte », gratuite jusqu'à 1 000 factures par mois, sert l'entreprise qui travaille dans leur site | `superpdp.tech/tarifs` | oui, lu le 26 décembre |
| recevoir, c'est une ligne d'annuaire ; une ligne déjà tenue ailleurs part en portabilité : courriel de confirmation, l'ancienne plateforme a 5 jours, puis les factures arrivent chez Super PDP. Une entreprise qui reçoit chez Pennylane et ouvre la réception chez Super PDP ne reçoit donc plus chez Pennylane ; le retour se fait par la même portabilité | leur documentation, « Annuaire » | oui |
| récupérer les factures reçues : `GET /v1.beta/invoices?starting_after_id=…` et `GET /v1.beta/invoice_events`, numéros strictement croissants, `has_after` pour la suite ; l'API AFNOR et la leur partagent les mêmes données | leur documentation, « Synchronisation » et « API AFNOR » | oui |
| le bac à sable ne touche ni la production ni les annuaires ; la clé décide du mode | leur documentation, « Introduction » | oui |

Écart relevé, sans effet sur l'agrément : leur page « À propos » date SUPER G
de 2021, le registre date la société de 2019.

### Le bac à sable, pas à pas

1. **Les deux vérifications qui restent, sur son téléphone** : sur
   impots.gouv.fr, la liste des plateformes agréées, la ligne SUPER PDP, son
   numéro et son statut (définitif) ; sur
   `annuaire-entreprises.data.gouv.fr/entreprise/853322915`, l'onglet des
   annonces, aucune procédure collective.
2. **Créer le compte** sur `www.superpdp.tech` (Connexion, puis Créer un
   compte), en regardant que l'adresse est bien celle-là.
3. Le compte arrive avec deux entreprises fictives, Burger Queen et Tricatel.
   **Ni sa vraie entreprise, ni son SIREN, ni « recevoir mes factures »** :
   en production, la réception partirait de Pennylane (portabilité, tableau
   du dessus). Aucun paiement, aucune vérification d'identité à ce stade.
4. Applications, Nouvelle application, Burger Queen, Créer : `client_id` et
   `client_secret`, montrés une seule fois. Recommencer avec Tricatel.
5. Les identifiants ne passent jamais par la conversation : ils se posent par
   la fiche sécurisée de l'environnement, au début du lot.

### La Factur-X de Cause devant les règles françaises

Jouée le 26 décembre 2026 : une facture d'entreprise fictive fabriquée par
`xmlFactureX` (`src/lib/facture-x.ts`), envoyée au validateur public de Super
PDP (`POST https://api.superpdp.tech/v1.beta/validation_reports`, multipart,
sans identifiant ; les fichiers de règles qu'il cite sont ceux de la FNFE).

| jeu de règles | contrôles | échecs |
|---|---|---|
| schéma CII D22B | 1 | 0 |
| EN 16931 | 64 | 0 |
| règles françaises (`BR-FR-Flux2-Schematron-CII`) | 56 | **5** |

| règle | ce qui manque | ce que Cause a déjà | qui tranche |
|---|---|---|---|
| BR-FR-05, code PMD | la note des pénalités de retard | la phrase, fondue dans une seule mention (`mentionLegaleFacture`) | **corrigé le 26 décembre** : trois notes codées, la phrase imprimée inchangée (`src/lib/mention-de-la-facture.ts`, `docs/lot-notes-codees-factur-x.md`) |
| BR-FR-05, code PMT | la note des 40 € de frais de recouvrement | la même phrase | **corrigé le 26 décembre** |
| BR-FR-05, code AAB | la note de l'escompte | la même phrase | **corrigé le 26 décembre** |
| BR-FR-08, BT-23 | le cadre de facturation : sa lettre dit la catégorie (B biens, S services, M les deux), son chiffre la situation de la facture (table lue le 26 décembre, section suivante) | rien : aucune trace de la catégorie de l'opération dans `src/` | **codé le 27 décembre** (ses choix sur la planche : le réglage « Vous facturez » de Mon entreprise, sans réponse d'office, la facture l'attend ; « Cette facture » chez qui fait les deux ; `src/lib/cadre-de-facturation.ts`, `docs/lot-ce-que-vous-facturez.md`). **Tranché le 26 décembre** : *« Le choix, c'est seulement des prestations ou des ventes de biens. Ou les deux »*, la loi dit les mêmes trois ; planche d'abord. Répondu le même jour : une facture sans fourniture porte S, des fournitures posées aussi ; chez qui répond « les deux », chaque facture le dit (section « Le cadre de facturation, lu dans la norme ») |
| BR-FR-12, BT-49 | l'adresse électronique de l'acheteur | le SIRET du client, d'où se tire le SIREN | **tranché le 26 décembre** (*« Décision 2 ok pour la A »*), **codé le même jour** : à l'émission, Cause lit l'annuaire de sa plateforme par le SIREN du client et prend l'adresse telle que l'annuaire la rend, celle de l'établissement facturé, sinon celle de l'entreprise (`src/lib/annuaire-facture.ts`, `adresseDuClientPourLaPlateforme`). Sans SIRET, ou sans ligne active, la facture reste en brouillon avec la phrase. **Pas éprouvé contre son vrai annuaire** : Super PDP n'entre au catalogue qu'avec sa liaison par bouton OAuth ; au bac à sable, l'adresse de Tricatel n'est pas un SIREN (`315143296_…`), ce que la règle prend tel quel |

Conséquence : une plateforme qui applique ces règles refuserait toute facture
de Cause aujourd'hui. Après la correction des notes, rejouée le même jour sur
trois factures (assujettie, franchise, sous-traitance) : BR-FR-05 ne sort plus,
la note sans code de la franchise et de l'autoliquidation passe, restent
BR-FR-08 et BR-FR-12. Le commentaire de tête de `facture-x.ts` disait ces
règles « pas publiques ici » : elles le sont, par ce validateur et par les
fichiers de la FNFE, que `scripts/_outils-facture-x.ts` pose depuis le même jour
à côté de ceux de l'EN 16931 : `scripts/test-facture-x.ts` les joue, et rend le
même verdict que le validateur.

### Le cadre de facturation, lu dans la norme

Sa question du 26 décembre 2026 : *« Est-ce que tu es sûr et certain qu'il
existe que ces deux prestations, vente de biens ou prestations, et rien
d'autre ? [...] Et que doit porter une facture qui n'a aucune fourniture ? »*

**Lu** : l'article 242 nonies A de l'annexe II du CGI, rédaction du décret
n° 2024-1195 du 21 décembre 2024, dans le code consolidé de codes.droit.org
(édition du 9 décembre 2026, Légifrance refusant les robots) ; XP Z12-012,
annexe A, version 1.5 (`XP_Z12-012_Annexe_A_2026_V1.5_VF.xlsx`, feuille
« BR-France CTC », règle BR-FR-08), du paquet
`FR_and_ENG_XP_Z12-012_Annexes_A_et_B_EXEMPLES_V1.5.zip` de fnfe-mpe.org ; et le
cas d'usage n°31 de XP Z12-014 tel que LégiFiscal le résume (article 257 ter,
II du CGI).

**La loi : trois réponses, pas une de plus.** L'article 242 nonies A, I, 8° bis,
mot pour mot : *« L'information selon laquelle les opérations donnant lieu à
facture sont constituées exclusivement de livraisons de biens ou exclusivement
de prestations de services ou sont constituées de ces deux catégories
d'opérations »*. C'est une mention de **chaque** facture, comme la date ou le
numéro.

**Le même article en ajoute trois qui le touchent**, les « 4 mentions neuves »
que `docs/check-up-legal-documents.md` datait déjà du **1er septembre 2027**
pour émettre (ordonnance 2021-1190, décret 2022-1299) : 1° le numéro SIREN **du
client**, à côté du sien ; 7° bis l'adresse de livraison des biens si elle
diffère de celle du client ; 11° bis, s'il a opté pour la TVA sur les débits,
la mention *« Option pour le paiement de la taxe d'après les débits »*. Cause
connaît l'option (`src/app/reglages/ExigibiliteTva.tsx`) ; elle l'imprime depuis
le 27 décembre, quand la facture porte de la TVA et des prestations : l'option
ne vaut pas pour une vente de biens (`mentionsDeTva`). Le SIREN du client,
elle l'exige au **1er septembre 2027** (`JOUR_DU_SIRET_DU_CLIENT`,
`src/lib/mentions-manquantes.ts`) : c'est la date d'une PME ou d'une
micro-entreprise, celle d'une grande entreprise ou d'une ETI étant le 1er
septembre 2026 (article dans la rédaction du décret 2024-1195 ; loi 2023-1322,
art. 91 ; Service-Public, « Mentions obligatoires sur une facture », vérifiée
le 11 août 2026). Recherche du 27 décembre 2026, faite à sa demande (*« je sais
pa va te renseigner »*). Une entreprise à
l'étranger n'a pas de SIRET : la case « À l'étranger » de sa fiche le dit, et sa
facture part en PDF (`recoitLaFactureElectronique`). Elle imprime le
lieu des travaux : pour des plantes livrées sur le chantier, c'est l'adresse de
livraison, à confirmer quand le lot se fera.

**La norme : les mêmes trois.** Les vingt codes autorisés commencent
tous par B (biens), S (services) ou M (une facture « double » : biens et
services **qui ne sont pas accessoires l'un de l'autre**). Le chiffre dit la
situation de la facture :

| chiffre | ce qu'il dit | ce que Cause sait déjà |
|---|---|---|
| 1 | dépôt d'une facture | le cas ordinaire |
| 2 | facture déjà payée (alors le net à payer est nul et l'échéance est la date du paiement, BR-FR-CO-09) | les règlements de la facture |
| 3 | demande de paiement de sous-traitance avec paiement direct, public seulement | ne le concerne pas aujourd'hui |
| 4 | facture définitive après acompte | les factures d'acompte du devis |
| 5 | facture d'un sous-traitant | la sous-traitance du bâtiment (`autoliquidation`) : à vérifier qu'elle suffit |
| 6 | facture d'un cotraitant | **rien** : Cause ne sait pas qu'un chantier est en cotraitance |
| 7 | facture déjà passée en e-reporting | une vente à un particulier, pas une facture électronique |
| 8, 9 | multi-vendeurs, bidirectionnelle | ne le concernent pas |

**Une facture sans fourniture porte S.** Et une facture dont les fournitures
sont posées porte S aussi : la fourniture est l'accessoire du travail, et c'est
l'opération principale qui fixe la catégorie (257 ter, II du CGI). M ne vaut que
pour une vente qui ne fait pas partie du travail, sur la même facture qu'un
travail (des sacs de terreau vendus en plus d'une tonte). L'enjeu n'est pas de
forme : les données de paiement ne se déclarent que pour les services, une
catégorie fausse donne une déclaration manquante ou superflue. **La même
qualification touche son taux** : « plantes fournies et plantées, 10 ou
20 % » reste ouvert pour son comptable (`docs/check-up-legal-documents.md`,
mention 9). Ce document ne la tranche pas pour la TVA.

**Ce que ça change à sa décision 1.** « Prestations » donne toujours S,
« ventes de biens » toujours B. « Les deux » ne fixe rien : chaque facture doit
le dire. Proposition, à dessiner : une question sur la facture, seulement chez
celui qui a répondu « les deux », préremplie sur « travaux ». Confiance : haute
sur les trois réponses (la loi et la norme, lues) ; moyenne à haute sur « une
fourniture posée est accessoire » (une fiche de cas d'usage lue, pas la
doctrine du BOFiP : le site des impôts était en maintenance le 26 décembre).

## Les autres

| | ce qu'elle est | pourquoi pas en premier |
|---|---|---|
| **Iopole** | plateforme pour éditeurs | prix sur devis ; paliers pensés pour 5 000 et 10 000 factures par mois ; marque blanche au plus haut palier seulement. **Le secours** |
| **B2Brouter** | plateforme, offre API pour éditeurs | prix sur devis |
| **FactPulse** | une couche entre le logiciel et une plateforme | fabrique la Factur-X, ce que Cause fait déjà, et passe quand même par une plateforme ; 29 €/mois pour 500 factures. Écartée |
| **Pennylane** | plateforme, et logiciel de comptabilité | son API ne s'ouvre qu'en Essentiel. Gardée pour plus tard, pour l'artisan déjà chez Pennylane |
| **Cecurity** | plateforme, API pour logiciels, marque blanche ou grise | seule à afficher un prix : 30 € par an et par entreprise cliente, pour 500 clients, quel que soit le nombre de factures. Plus cher que Super PDP au départ |
| **Seqino** | plateforme certifiée ISO 27001, marque grise, ou blanche avec agrément du logiciel sur une instance hébergée SecNumCloud | prix non publiés ; la piste la plus nette pour l'agrément de Cause, avec Iopole |
| **Docoon** | plateforme, API pour éditeurs en marque blanche ou grise | prix non publiés |
| Serensia | plateforme, marque blanche par API | non regardée en détail |

*Lu le 26 novembre 2026 sur leurs pages pour éditeurs. Aucune des quatre ne publie de sandbox ni ne dit suivre la norme AFNOR XP Z12-013 sur ces pages (B2Brouter parle d'une sandbox ; Docoon cite la norme une fois) : à leur demander.*

## Ce qui reste à toi, dans l'ordre

*Mis à jour le 2 janvier 2027, sur sa photo : le compte d'essai est créé,
bac à sable allumé, avec Burger Queen et Tricatel ; il est sur « Nouvelle
application ».*

1. ~~**Écrire à Super PDP**~~ : réponse reçue le 26 novembre (`TODO.md`,
   entrée Super PDP).
2. ~~**Créer le compte d'essai**~~ : fait (pas à pas, point 3).
3. ~~**Les deux applications**~~ : faites le 2 janvier 2027, vues sur sa
   photo de la page Applications (Burger Queen et Tricatel, « Bac à sable »).
   Pour mémoire (pas à pas, point 4), une pour Burger Queen, une
   pour Tricatel. Leur formulaire : Entreprise, la fictive ; URLs de
   redirection, vide pour l'instant (l'adresse de retour de Cause n'existe
   qu'avec le bouton) ; format de conversion AFNOR, vide ; type
   d'application, **confidentielle** (le secret reste sur le serveur de
   Cause, RFC 6749). Le `client_id` et le `client_secret` se montrent une
   seule fois : les ranger, jamais dans la conversation.
4. **Écrire à Iopole**, contact@iopole.com, pour un devis de secours.
5. Me dire « go » : planche de la liaison par bouton, puis le lot (niveau 3).
   Les identifiants se posent par la fiche sécurisée de l'environnement, au
   début du lot.

Sa réception reste chez Pennylane : ni sa vraie entreprise ni « recevoir
mes factures » sur Super PDP, la portabilité l'y déplacerait (tableau
« Revérifié le 26 décembre 2026 »).

### Le message pour Super PDP

*Réécrit le 23 novembre, à sa demande : l'objet, et la question de
l'agrément de Cause en marque blanche (`docs/faire-agreer-cause.md`).*

> **Objet : Intégration de SUPER PDP dans un logiciel pour artisans (marque grise)**
>
> Bonjour,
>
> Je suis artisan et je développe Cause, un logiciel de gestion pour artisans
> (devis, chantiers, factures). Je souhaite proposer à mes utilisateurs la
> facture électronique avec SUPER PDP, en marque grise : chaque artisan
> ouvrirait son compte SUPER PDP depuis Cause par votre flux OAuth, et Cause
> paierait le service au tarif de gros.
>
> Côté technique, Cause fabrique déjà des Factur-X au profil EN 16931 et parle
> l'API AFNOR XP Z12-013 Flow 1.3.0, que j'ai vue dans votre documentation.
>
> J'aurais quelques questions :
>
> 1. Pouvez-vous m'ouvrir un accès sandbox et enregistrer une application
>    OAuth pour Cause ?
> 2. Le tarif de gros est-il celui de votre page Tarifs (0,01 € HT par facture
>    jusqu'à 10 000 par mois) ? La vérification KYC/KYB à 2 € HT est-elle
>    facturée à Cause ou à l'artisan ?
> 3. Quel contrat signons-nous ensemble, et quelles conditions l'artisan
>    accepte-t-il de son côté ?
> 4. Les factures aux particuliers déposées par l'API (processingRule B2C)
>    alimentent-elles bien l'e-reporting de l'artisan ?
> 5. L'artisan reçoit-il ses factures fournisseurs sur ce même compte, et
>    Cause peut-il les lire par l'API ?
> 6. À quelles conditions proposez-vous la marque blanche ? Et accompagnez-vous
>    un éditeur qui voudrait, plus tard, demander sa propre immatriculation en
>    s'appuyant sur votre plateforme ?
>
> Je suis disponible pour un appel si c'est plus simple.
>
> Merci d'avance,
>
> [Prénom Nom]
> [Téléphone]

### Le message pour Iopole

> Bonjour,
>
> Je développe Cause, un logiciel de gestion pour artisans, qui fabrique déjà
> des Factur-X EN 16931 et parle l'API AFNOR XP Z12-013. Je cherche une
> plateforme agréée en marque grise ou blanche, payée par Cause pour ses
> clients. Au départ, quelques centaines de factures par mois.
>
> Pouvez-vous m'envoyer un devis pour ce volume, et m'ouvrir votre sandbox ?
> Votre API suit-elle la norme XP Z12-013 Flow 1.3.0 ?
>
> Merci.

## Ce qui change dans Cause, pour nous

Rien n'est codé. Une fois l'accès d'essai obtenu :

| | |
|---|---|
| le catalogue | Super PDP remplace Pennylane en tête (`catalogue.ts`), avec ses deux adresses |
| relier | un bouton qui ouvre Super PDP à la place des deux cases à remplir ; l'accord revient à Cause, le jeton est gardé chiffré |
| l'attente | un état « vérification en cours » tant que Super PDP vérifie l'identité de l'artisan |
| les particuliers | le dépôt part aujourd'hui en B2B seulement ; les factures aux particuliers pourront partir en B2C pour l'e-reporting (obligatoire pour les petites entreprises en septembre 2027). À trancher au moment de coder |
| la réception | obligatoire depuis le 1er septembre 2026 : les factures fournisseurs arrivent sur le compte Super PDP de l'artisan ; les montrer dans Cause est un lot à part |
| l'écran | Réglages, Facture électronique change : **planche d'abord** (`CLAUDE.md` §3 bis) |
| le niveau | 3 : argent, secret, migration ; batterie complète avec ton oui |

## Ce que je ne sais pas

- ~~les conditions du contrat éditeur~~ : leurs conditions générales,
  réponse du 26 novembre (`TODO.md`, entrée Super PDP) ;
- ~~si le tarif de gros est exactement la grille publique~~ : oui, même
  réponse ;
- ~~l'accès à leur environnement d'essai~~ : gratuit en créant un compte
  (relu le 26 décembre).

**Ce qui protège si Super PDP disparaît** : un artisan peut changer de
plateforme quand il veut (règle de la réforme), et le branchement de Cause
suit la norme commune. Passer à Iopole ou à B2Brouter, ce serait un nouveau
contrat et deux adresses à changer, sans tout recoder.

## Ce qui a été dit et se révèle faux

- Ce soir, j'ai d'abord écrit que le cadenas de « Connectivité » fermait la
  page. Ta seconde capture montre que la page s'ouvre, mais sans l'onglet
  Développeurs. La conclusion tenait (pas de clé sur ta formule), la raison
  était mal dite.
- `ARCHITECTURE.md` §424 prévoyait « un connecteur par outil ». Avec une
  plateforme qui suit la norme commune, un seul branchement sert pour toutes
  celles qui la suivent.

## Ce qui reste ouvert, et qui le tranche

| | qui |
|---|---|
| ~~la réponse de Super PDP (contrat, sandbox, prix de gros)~~ reçue le 26 novembre | Super PDP |
| la liste officielle et les annonces légales, relues à la source | toi, sur ton téléphone (pas à pas, point 1) |
| un devis de secours | Iopole |
| B2C pour l'e-reporting, et les factures reçues dans Cause | toi, au moment de coder |
| l'artisan déjà chez Pennylane ou une autre plateforme (sa réception part chez Super PDP s'il l'y ouvre) | plus tard |
