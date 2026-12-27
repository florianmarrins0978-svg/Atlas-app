# Planches : ce que vous facturez, et les mots du devis

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le réglage « Vous facturez » dans Mon entreprise, sous « Votre TVA » | **dessiné** : A, « Des prestations » coché d'office ; B, rien de coché, la première facture le demande | `appli/soignee/ce-que-vous-facturez.html`, sujet « Vous facturez », posé sur le vrai écran figé |
| Chez qui répond « Les deux », la question sur chaque facture | **dessiné** : A, une carte « Cette facture » sous les lignes ; B, une ligne « Prestations » sous la date, qui s'ouvre sur les trois choix | sujet « Les deux », sur la vraie facture figée ; le sélecteur est celui de « À quel rythme vous la déclarez » |
| Le papier | **rendu par le vrai moteur PDF** : « Opérations : Prestations de services » dans les références en haut à droite, et *« Option pour le paiement de la taxe d'après les débits »* en bas, avec les autres mentions de TVA | sujet « Le papier » ; `appli/scripts/ce-que-vous-facturez/papier-propose.diff`, posé le temps du rendu puis retiré (`fabriquer.sh`) |
| Une facture d'entreprise sans SIRET | **dessiné** : elle attend le SIRET, comme l'adresse, par la liste de ce qui manque | sujet « Client sans SIRET », sur la vraie facture figée après « Envoyer en PDF » |
| Les mots des pénalités sur le devis | **dessiné** : aujourd'hui, ou la phrase de la facture mot pour mot | `appli/soignee/les-mots-du-devis.html`, sur le vrai devis complet figé |

Rien dans `src/`.

## La demande

> Écoute, on fait tout avant de jouer une batterie. Donc faisons toutes les corrections et les planches.

Et sa décision du 26 décembre 2026, que la première planche dessine : *« Le choix, c'est seulement des prestations ou des ventes de biens. Ou les deux. Il n'y a pas d'autre choix possible. »*

## Ce qui fonde les propositions

- **Trois réponses, pas une de plus** : l'article 242 nonies A, I, 8° bis de l'annexe II du CGI demande sur chaque facture si elle porte *« exclusivement des livraisons de biens »*, *« exclusivement des prestations de services »*, ou *« ces deux catégories »*. La norme de la facture électronique (XP Z12-012, règle BR-FR-08) a les mêmes trois lettres, B, S et M.
- **« Des prestations » couvre les fournitures posées** : c'est l'opération principale qui fixe la catégorie (article 257 ter, II du CGI). D'où la phrase sous le choix.
- **La mention des débits** : 242 nonies A, I, 11° bis. Elle ne s'imprime que chez qui a choisi « Le mois où j'envoie la facture » dans Mon entreprise.
- **Le SIREN du client** : 242 nonies A, I, 1°. La pièce imprime déjà le SIRET du client, qui le contient ; ce qui manque, c'est d'arrêter une facture d'entreprise qui n'en a pas. Ces mentions s'imposent à l'émission au 1er septembre 2027 (`docs/check-up-legal-documents.md`).

## Ce qui est vrai, ce qui est inventé

Les écrans sont les vrais, figés (`scripts/planche-figee/figer.mjs`) ; seules les rangées neuves y sont ajoutées. Le papier est le vrai PDF de l'aperçu. Jardins Tardifs, Paysages Lemoine et leurs montants sont inventés (`appli/scripts/ce-que-vous-facturez/poser-le-cas.mjs`). Le tout se refait d'une commande : `bash appli/scripts/ce-que-vous-facturez/fabriquer.sh <dossier>`, sur une base de démonstration fraîche, le serveur lancé.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur chaque planche régénérée par `fabriquer.sh` : 17 gestes sur la première, 2 sur la seconde, chacun mène à l'état attendu ; gestes sans mot ni réponse : 0 ; erreurs : aucune. Aucune ressource manquante au chargement.
- `npx tsx scripts/test-assembler-site.ts`, `test-pages-servies-reprise.ts`, `test-aucune-fleche.ts`, `test-nom-cause.ts`, `test-garde-tirets.ts` : verts.
- `node scripts/dire-le-niveau.mjs` : niveau 1, rien qui s'exécute.

## Ce que le lot a supprimé

Rien : un lot de planches ajoute des pages à regarder, il ne remplace rien.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| Vous facturez | **B**, rien de coché, la première facture le demande (ses mots du 27 décembre 2026 : *« Vous facture la B »*) |
| Les deux | **A**, une carte sous les lignes, « Prestations » d'office (*« Les deux la A »*) |
| Le papier | **proposé** (*« Le papier et client je choisis proposé »*) |
| Client sans SIRET | **proposé** : la facture attend le SIRET, comme l'adresse. Reste à lui : dès aujourd'hui, ou au 1er septembre 2027. Et une entreprise établie à l'étranger n'a pas de SIRET : elle ne doit pas être arrêtée (sa réponse du 27 décembre, *« ça peut arriver »* ; planche `appli/soignee/entreprise-a-l-etranger.html`) |
| Les mots du devis | **comme la facture** (*« La planche rappel des pénalité me vas »*) |
| Une vente de biens rend la TVA exigible à la livraison, pas à l'encaissement : un artisan qui coche « Des ventes de biens » ne devrait plus pouvoir choisir « Le mois où mon client me paie ». À trancher dans le lot de code, avec son comptable si besoin | la session, puis lui |
| Puis le lot de code : le réglage, la question, le code BT-23 de la Factur-X, les mentions du papier | la session |

## La mesure

- trouvé par la revue : 0 (lot de niveau 1, sans revue)
- trouvé par le patron après livraison : 0
