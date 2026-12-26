# L'Urssaf calculée par Cause : ce que font les autres, et comment faire mieux

**19 décembre 2026.** Lot de recherche, sans code. Rien de `src/` n'a bougé.

## La demande

> J'ai vu que certaine appli faisait le calcule automatique pour l'Urssaf je
> suppose que c'est seulement pour les auto va te renseigner comment elle font
> il faut qu'on fasse mieux que eux je te donne accès à tout les site que tu
> souhaites

## Le verdict, en cinq lignes

1. **Ta supposition est à moitié juste.** Déclarer et payer à la place de
   l'artisan, par l'API de l'Urssaf : seulement pour les auto-entrepreneurs.
   Calculer : possible pour tous les indépendants (micro, EI au réel, EURL,
   SASU), avec le modèle de calcul que l'Urssaf publie elle-même. Les salariés
   relèvent de la paie (la DSN), un autre métier : hors sujet ici.
2. **Le meilleur sur le marché, Abby**, se connecte à l'Urssaf, tire le chiffre
   d'affaires des factures encaissées, déclare et paie sans quitter l'appli, et
   rappelle les échéances. À partir de 9 € HT par mois (offre Start),
   auto-entrepreneurs seulement.
3. **Les logiciels du bâtiment (Obat, Tolteck, Batappli) ne font rien
   d'Urssaf** sur leurs pages, et **Indy exclut les entreprises individuelles
   au réel en BIC**, c'est-à-dire les artisans au réel.
4. **Où Cause peut battre Abby** : un artisan qui fournit les matériaux a une
   activité mixte ; la fourniture se déclare en vente (12,3 %), la pose en
   service (21,2 %). Pour un paysagiste à 4 000 € de main d'œuvre et 1 500 € de
   fournitures par mois, tout déclarer en service coûte **137 € de plus par
   mois, 1 644 € par an** (calcul officiel, plus bas). Aucun concurrent lu ne
   ventile la fourniture et la pose d'une même ligne.
5. **Déclarer et payer à sa place demande une habilitation de Cause par
   l'Urssaf** (API gratuite, sur dossier). Ça, c'est ton geste ; le reste se code.

## Ce que font les autres

| Appli | Calcule | Déclare et paie | D'où vient le chiffre | Activité mixte | Qui | Prix | Source | Confiance |
|---|---|---|---|---|---|---|---|---|
| **Abby** | oui | **oui** : « Connecté directement à l'URSSAF : télédéclaration intégrée », « Paiement des cotisations directement depuis Abby » | « À partir de vos factures encaissées, Abby calcule automatiquement le chiffre d'affaires à déclarer » | « Distinction automatique des catégories d'activité » ; leur page artisan montre un « Devis pose + fourniture » sans dire comment il se ventile | auto-entrepreneurs | estimation gratuite ; « Déclaration Urssaf » dans l'offre Start, 9 € HT par mois | abby.fr/declarations-urssaf-tva, abby.fr/pour-qui/artisan, abby.fr/tarifs, lus le 19 décembre 2026 | haute sur ce qu'ils annoncent ; leur méthode de ventilation n'est pas décrite |
| **Indy** | « une estimation de vos charges sociales en temps réel » | **non** : leur guide renvoie à autoentrepreneur.urssaf.fr ; « Notification à chaque échéance » | banque synchronisée | non décrit | micro, EI en BNC, sociétés ; **« entreprises individuelles en BIC au régime réel » exclues** | à partir de 0 € | indy.fr et trois guides, lus le 19 décembre 2026 | haute |
| **Tiime** | non lu | « reste à faire vous-même », selon le comparatif d'Abby | | | | | abby.fr/comparatifs (concurrent) | basse |
| **Freebe** | CA encaissé et cotisations calculés, la déclaration pré-remplie que l'utilisateur valide (selon un test de presse) | non établi | | | freelances | | leptidigital.fr ; leur centre d'aide répond 404 | basse |
| **Obat, Tolteck, Batappli** | rien trouvé | rien trouvé | | | | | pages d'accueil (Obat : sa page micro-entreprise) : aucune occurrence de « Urssaf » ni de « cotisation » | moyenne : seules leurs pages publiques ont été lues |
| **L'Urssaf** (son propre site et son appli) | oui, à la saisie | oui | l'artisan tape son chiffre | une ligne par activité | tous les auto-entrepreneurs | gratuit | autoentrepreneur.urssaf.fr | haute |

**Le mécanisme d'Abby** porte un nom : l'**API Tierce Déclaration
auto-entrepreneur** de l'Urssaf. Elle « facilite l'accès aux éditeurs de
logiciels, aux plateformes collaboratives et de services en ligne » ; elle est
« gratuite avec un accès restreint », en OAuth2 (client credentials) ; l'accès
se demande par un formulaire, « Une fois le dossier validé, un accès API bac à
sable puis un accès API production sont fournis ». Ses opérations : savoir si
un compte est éligible et sa périodicité, enregistrer le mandat de l'artisan,
**estimer** les cotisations sur un chiffre donné, **déclarer** le chiffre
(retour : les cotisations dues), **payer** par télépaiement SEPA, gérer les
mandats SEPA (data.gouv.fr, fiche de l'API). Contact :
contact.tiercedeclaration@urssaf.fr. « Un auto-entrepreneur ne peut avoir
qu'un seul tiers déclarant actif (une seule plateforme) pour le moment »
(autoentrepreneur.urssaf.fr, questions fréquentes), et il garde la main : il
ajoute lui-même sur le site de l'Urssaf ce que le tiers ne connaît pas
(« informations tierce déclaration »).

## Les règles de 2026, relues à la source

Toutes sur autoentrepreneur.urssaf.fr, « L'essentiel du statut », lu le
19 décembre 2026, sauf mention contraire.

| Règle | Valeur | Confiance |
|---|---|---|
| Ce qui se déclare | « le CA correspond au total des factures encaissées sur la période », **hors taxe** ; le bénéfice ne compte pas | haute |
| Une déclaration, plusieurs lignes | « vous devez ventiler vos chiffres d'affaires en autant de lignes que vous exercez d'activités » (questions fréquentes) | haute |
| Taux, vente de marchandises (BIC) | **12,3 %** | haute |
| Taux, prestations de services commerciales et artisanales (BIC) | **21,2 %** | haute |
| Taux, autres prestations (BNC) | 25,6 % | haute |
| Acre | services BIC : **10,6 %** pour un début avant le 30 juin 2026, **15,9 %** à compter du 1er juillet 2026 ; vente : 6,2 % puis 9,3 % ; « jusqu'à la fin du 3ème trimestre civil suivant la date d'inscription » | haute |
| Formation professionnelle (CFP) | artisans **0,3 %**, commerçants 0,1 %, libéraux 0,2 % | haute |
| Taxe de la chambre de métiers (TFC) | services artisanaux **0,480 %** (Alsace 0,650 %, Moselle 0,830 %) ; achat revente d'un artisan 0,220 % (0,290 %, 0,370 %) ; « à compter de la deuxième année d'activité », et « pas due si le chiffre d'affaires de l'avant dernière année est inférieur à 5 000 € » | haute |
| Versement libératoire de l'impôt | vente 1 %, services BIC 1,7 %, BNC 2,2 % | haute |
| Plafonds de la micro-entreprise | vente **203 100 €**, services **83 600 €** ; activité mixte : total sous 203 100 € **et** services sous 83 600 € ; proratisés la première année ; dépassés deux années de suite, on sort du régime | haute |
| Échéances | déclaration mensuelle ou trimestrielle, **même à zéro** ; reportée au jour ouvré suivant un samedi, un dimanche ou un férié | haute |
| Le bâtiment qui fournit les matériaux | activité mixte : la règle « s'applique notamment aux entrepreneurs du secteur du bâtiment qui fournissent non seulement la main-d'œuvre, mais aussi les matériaux ou matières premières entrant à titre principal dans l'ouvrage » ; qui « ne fournit que les produits accessoires » reste en service (BOFiP, BOI-BIC-DECLA-10-10-20, § 130 et 140) | haute pour l'impôt ; **moyenne** pour le report sur la déclaration Urssaf, que les guides affirment mais qu'aucun texte de l'Urssaf lu ne dit en ces termes |

## Le calcul officiel, essayé ici

L'Urssaf publie les règles de son simulateur (mon-entreprise.urssaf.fr) en
paquet npm : **`modele-social`, licence MIT, version 12.0.0 publiée le
18 décembre 2026** (registry.npmjs.org), à lancer avec `publicodes`. Essayé
dans un dossier de travail, hors du dépôt :

```
npm install publicodes modele-social@12.0.0
```

Le cas : auto-entrepreneur artisan, activité mixte, 4 000 € de services et
1 500 € de ventes encaissés par mois, en décembre 2026.

| Ligne | Modèle officiel | Refait à la main |
|---|---|---|
| taux services, taux vente | 21,2 %, 12,3 % | la table de l'Urssaf |
| cotisations | 1 033 € | 4 000 × 21,2 % + 1 500 × 12,3 % = 1 032,50 |
| CFP | 16,50 € | 5 500 × 0,3 % |
| TFC | 22 € | 4 000 × 0,48 % + 1 500 × 0,22 % = 22,50, arrondi ligne par ligne |
| **total du mois** | **1 071,50 €** | |
| le même chiffre, tout en services | **1 208,50 €** | **137 € de plus par mois, 1 644 € par an** |
| Acre, entreprise créée le 1er septembre 2026 | taux services 15,9 %, total 812,50 € | 21,2 × 75 % |
| versement libératoire | 996 € par an | 48 000 × 1,7 % + 18 000 × 1 % |
| plafonds | 203 100 € et 83 600 € | la page de l'Urssaf |
| EI au réel, artisan, 80 000 € de chiffre et 30 000 € de charges par an | 15 667 € de cotisations, 34 333 € de revenu net | non refait à la main |

**Le modèle n'est pas parfait** : il compte la TFC dès la première année
(22 € pour une entreprise créée le 1er septembre 2026), quand la page de
l'Urssaf dit « à compter de la deuxième année ». Deux conséquences : Cause
éprouve le modèle contre la page de l'Urssaf, cas par cas ; et, une fois
habilité, il demande à l'Urssaf elle-même son estimation (l'opération
« Estimer » de l'API) avant d'afficher un montant à payer.

## Ce que Cause sait déjà, et ce qui lui manque

| Ce qu'il faut | Dans Cause | Fichier |
|---|---|---|
| les encaissements, datés | oui : la date, le montant, le moyen (dont « avance immédiate »), l'origine (saisi, reprise, banque) | `src/server/db/schema.ts:3049`, `:3051`, `:3072` |
| le hors taxe de ce qui est encaissé | à calculer : un paiement est un montant reçu ; son HT se tire de sa facture | même table |
| la main d'œuvre d'une facture | **un seul total par facture**, « dont main d'œuvre HT », recopié du devis et retouchable en brouillon | `src/server/db/schema.ts:2894` |
| la main d'œuvre ligne par ligne | sur le **devis** seulement (le drapeau et la part répartie) ; les lignes de **facture** ne la portent pas | `src/server/db/schema.ts:1915`, `:1917` ; `lignesFacture` à `:3182` |
| la fourniture ligne par ligne | **nulle part** ; le code le dit lui-même : « L'appli ne sait pas quelle ligne est une vente et laquelle un service » | `src/lib/franchise-plafond.ts:34` |
| le statut (micro ou réel), la nature (artisanale ou commerciale), l'Acre, le versement libératoire, la périodicité, l'Alsace ou la Moselle | **rien** : la forme juridique est un texte libre imprimé sur les pièces ; seul le régime de TVA est un réglage | `src/server/db/schema.ts:146`, `:211` |
| le bénéfice (pour l'EI au réel) | une estimation sur la banque reliée ; sans banque, rien | `src/lib/mon-annee.ts:388` |
| une liaison OAuth2 avec l'Urssaf | oui, pour l'avance immédiate : jeton « client credentials », refus rendus en valeur, adresses surchargeables pour le bac à sable | `src/server/urssaf/tiers-de-prestation.ts:17` |

**Le point à ne pas se raconter** : `HT moins main d'œuvre` ne donne pas la
fourniture. Ce reste contient aussi le déplacement, l'évacuation des déchets,
la location d'engin, qui sont des services. Le compter en vente ferait
sous-déclarer : redressement. Seule une ligne **marquée fourniture** passe en
vente ; une ligne sans marque reste en service, le côté qui ne coûte jamais de
redressement (`CLAUDE.md` §4 : un champ sans source reste vide et signalé).

## Faire mieux qu'eux : le plan, dans l'ordre

| # | Quoi | En quoi c'est mieux | Ce que ça demande | Qui |
|---|---|---|---|---|
| 1 | **Les réglages de la situation** : micro ou réel, artisanale ou commerciale, date de début (pour l'Acre et la TFC), Acre oui ou non, versement libératoire, mensuel ou trimestriel, Alsace ou Moselle | sans eux, aucun chiffre juste ; une règle qui dépend de la situation est un réglage (`CLAUDE.md` §3) | une migration (colonnes nullables) et un écran dans Mon entreprise ; la date de début et la nature se lisent aussi chez l'État (`recherche-entreprises.api.gouv.fr`) | session |
| 2 | **Le calcul, par le modèle de l'Urssaf** : une fonction pure dans `src/lib/` qui prend les encaissements HT ventilés et la situation, et rend cotisations, CFP, TFC, versement libératoire, pour la période | les taux changent chaque année : un paquet tenu par l'Urssaf, mis à jour en changeant de version, plutôt que des taux recopiés à la main ; éprouvé contre la page de l'Urssaf (la TFC de la première année d'abord) | ajouter `publicodes` et `modele-social` ; un test par ligne de la table ci-dessus | session |
| 3 | **La ventilation fourniture et pose** : une marque « fourniture » sur la ligne (celle de la grille de prix, recopiée au devis puis à la facture, comme la main d'œuvre l'est déjà) ; une ligne « fourniture et pose » se coupe par sa part de main d'œuvre | **c'est l'avantage** : 1 644 € par an sur le cas ci-dessus, que ni Abby ni personne de lu ne promet pour une ligne mixte | une migration sur trois tables de lignes ; la feuille de main d'œuvre du devis sait déjà répartir | session, après sa planche |
| 4 | **Le montant à mettre de côté, au moment où l'argent arrive** : « sur ces 1 200 €, 214 € sont à l'Urssaf », et le total de la période en cours avec sa date limite | Abby et Indy rappellent l'échéance ; personne de lu ne le dit au paiement reçu | se pose sur le paiement reçu et sur Terminés | session, après sa planche |
| 5 | **Le contrôle par la banque** : un virement reçu sur la banque reliée sans facture en face, c'est du chiffre oublié ; un prélèvement de l'Urssaf reconnu, c'est la période payée | Abby ne part que des factures | la lecture de la banque existe déjà | session |
| 6 | **Les plafonds de la micro** (203 100 € et 83 600 €, la première année proratisée, deux années de suite), à côté de celui de la franchise de TVA qui existe déjà | un artisan qui vend beaucoup de végétaux voit enfin le bon plafond | la ventilation du point 3 | session |
| 7 | **Déclarer et payer depuis Cause**, par l'API Tierce Déclaration | à égalité avec Abby, pas mieux ; mais c'est ce qui évite à l'artisan d'ouvrir le site de l'Urssaf | **la souscription de Cause à l'API**, sur dossier : contrat, bac à sable, puis production | **toi** : la demande de souscription sur portailapi.urssaf.fr, au nom de ton entreprise |
| 8 | **L'EI au réel** : l'estimation de l'année sur le bénéfice de la banque, face à ce que l'Urssaf prélève, et l'écart à mettre de côté avant la régularisation | Indy exclut l'EI en BIC au réel, Abby ne sert que les micros | le modèle le calcule déjà (essai ci-dessus) ; une banque reliée | session, plus tard |

**Ce qui ne se fait pas** : les cotisations des salariés (la paie et la DSN,
un logiciel à part), et toute déclaration envoyée sans un geste de l'artisan
(`CLAUDE.md` §4).

## Ce que tu dois trancher

1. **Lancer la demande d'habilitation à l'API Tierce Déclaration** (point 7) ?
   C'est un contrat entre ton entreprise et l'Urssaf ; aucune session ne le
   signe à ta place. Le reste du plan avance sans elle, avec les points 1 à 6.
2. **Par quoi commencer** : je recommande 1, 2, 3 et 4 ensemble, dessinés
   d'abord sur une planche (`CLAUDE.md` §3 bis) : c'est là que Cause dépasse
   Abby. Le 7 ne fait que le rattraper.
3. **Où ça vit à l'écran** : dans Mon année, sur Terminés à côté de la ligne de
   la franchise, ou une rubrique « Urssaf » dans Mon entreprise. La planche
   montrera les trois.

## La demande d'accès, commencée le 26 décembre 2026

La demande passe par **DataPass** (`datapass.api.gouv.fr/demandes/api_declaration_auto_entrepreneur/nouveau`),
où mène la carte de l'API dans le catalogue du portail de l'Urssaf (« Accès
restreint »). Sa photo de 19 h 55, page « Vérifier votre éligibilité », case
« Une entreprise ou une association », dit mot pour mot :

- « Si vous êtes éditeur application mobile/éditeur de service web et agissez
  ou comptez agir pour le compte de vos clients en qualité de tiers déclarant,
  vous pouvez remplir une demande d'habilitation à l'API vous-même pour
  l'entité que vous représentez » ;
- « Si vous êtes tiers déclarant, vous êtes éligible. Pour remplir votre
  demande, vous aurez besoin de votre attestation fiscale et de votre
  attestation sociale » ;
- refusés : « Les éditeurs de logiciel de paie » et « Les auto-entrepreneurs
  […] Même si l'API Tierce Déclaration concerne les auto-entrepreneurs, elle
  ne vous est pas directement destinée ».

Les deux pièces : l'attestation de régularité fiscale (pour une
micro-entreprise, elle ne se télécharge pas : la délivrance en ligne est
réservée aux entreprises à l'IS et à la TVA, page « L'offre de services » de
impots.gouv.fr ; elle se demande au service des impôts des entreprises par la
messagerie sécurisée de l'espace professionnel, formulaire n° 3666-SD) et l'attestation de vigilance (son espace sur
autoentrepreneur.urssaf.fr). Le texte de présentation du projet qui lui a été
proposé dit : logiciel de gestion pour artisans ; déclaration et paiement sur
mandat explicite et révocable ; chiffre d'affaires tiré des encaissements,
ventilé par activité ; chaque déclaration vue et validée avant l'envoi ;
opérations utilisées : éligibilité et périodicité, mandat, estimation,
déclaration, télépaiement.

**Ce que le dossier engage, et que le code devra tenir** (étape 2 de
DataPass, « Le traitement des données personnelles », réponses qui lui ont été
proposées le 26 décembre) :

- destinataire des données : l'artisan concerné, seul, dans son propre espace ;
  Cause n'y accède que pour faire fonctionner et dépanner le service ; ni
  revente, ni cession, ni transmission à d'autres tiers ;
- durée de conservation : **48 mois**, parce que les cotisations se
  prescrivent par trois ans à compter de la fin de l'année civile où elles
  sont dues (art. L244-3 du code de la sécurité sociale) : la dernière
  déclaration d'une année reste contrôlable près de quatre ans. Le code devra
  effacer ce que l'API a rendu au-delà.

## La maquette du projet, le 26 décembre 2026

**Sa demande, mot pour mot** : « Prépare-moi une maquette. » (la case
« Maquette du projet » de l'étape « Mon projet » sur DataPass : PDF, 10 Mo au
plus, facultative).

**Ce qui a été fait** :

| quoi | fichier | verdict |
|---|---|---|
| la planche, deux écrans et leurs états | `appli/soignee/urssaf-declaration.html`, lien dans `appli/essais.html` | faite ; chaque bouton touché par un script (onze gestes, chacun change l'écran ou dit ce qu'il ferait), aucune erreur de la page |
| le PDF du dossier, 5 pages A4 en paysage, 0,9 Mo | `docs/urssaf-maquette-du-projet.pdf` | fait ; tiré de treize captures de la planche, relu page par page en image |

Ce que la maquette montre à l'Urssaf : l'autorisation donnée une fois dans
Mon entreprise, sans aucun code à taper par l'artisan ; son retrait d'un geste ;
le cas d'une autre application déjà tiers déclarant (« un seul tiers déclarant
actif », FAQ de l'Urssaf) ; la déclaration du trimestre, tirée des
encaissements et partagée entre services et ventes, avec le détail de chaque
encaissement ; les cotisations calculées par l'Urssaf ; l'envoi qui attend la
confirmation ; le suivi ; le trimestre à zéro. Chaque page du PDF nomme les
opérations de l'API qu'elle emploie, en mots (vérification du compte, mandat,
mandat de prélèvement SEPA, estimation, déclaration, paiement).

Les montants d'exemple suivent les taux 2026 d'un artisan, calculés à la main :
services 9 600 € × 21,2 % = 2 035,20 € ; ventes 3 200 € × 12,3 % = 393,60 € ;
cotisations sociales 2 428,80 € ; formation 12 800 € × 0,3 % = 38,40 € ;
chambre de métiers 9 600 € × 0,48 % + 3 200 € × 0,22 % = 46,08 € + 7,04 € =
53,12 € ; total 2 520,32 €. Les six encaissements font 12 800 €, dont 3 200 €
de fournitures.

**Sa remarque, mot pour mot** : « précise peut-être que les données sont
fictives, les noms et les chiffres. » La couverture du PDF le dit dans un
encadré (« Données fictives. Les noms des clients, les chiffres, l'IBAN et les
dates de ces écrans sont inventés pour la maquette »), chaque page le porte en
haut à droite et dans son pied, et la planche dit « fictifs ».

**Fait autrement, et pourquoi** : la planche est dessinée avec le kit de
l'appli soignée, pas posée sur l'écran figé de Mon entreprise
(`CLAUDE.md` §3 bis) : c'est une pièce du dossier de l'Urssaf, pas encore un
choix pour `src/`. Quand il choisira, la rubrique se posera sur le vrai écran.
Les deux réglages « Statut » et « Activité » ne s'y ouvrent pas : ils disent ce
qu'ils proposeraient.

**Ce que ce lot a supprimé** : rien. Il ajoute une planche et un PDF ; aucun
écran ni aucune règle n'existait pour la déclaration.

**Les contrôles** : `npm run niveau`, niveau 1, « rien qui s'exécute » ;
`npx tsx scripts/test-aucun-tiret.ts`, vert ; `npx tsx
scripts/test-une-seule-recherche.ts`, 0 échec. Le crochet de dessin a signalé
trois contrastes faibles (le titre de rubrique en or, le bouton plein, le
bouton texte en or) : ce sont les styles du kit, communs à toutes les
planches, laissés tels quels.

**Ce qui reste ouvert** : la planche n'est pas publiée, faute de poussée sur
`main` (sa règle du 21 décembre : son feu vert d'abord) ; le PDF lui est envoyé
directement. Les choix de la planche (où vit la déclaration, la marque
« fourniture » sur chaque ligne) restent les siens.

## Ce qui reste ouvert

| Point | Pourquoi | Qui le tranche |
|---|---|---|
| ~~un **éditeur de logiciel** comme Cause est-il accepté au même titre qu'une plateforme ?~~ **Oui, d'après la page d'éligibilité** (26 décembre, ci-dessous). Reste : une micro-entreprise éditrice passe-t-elle l'instruction ? | la même page écarte « les auto-entrepreneurs », en visant celui qui voudrait déclarer pour lui-même ; Cause est éditeur ET micro-entreprise | l'Urssaf, à l'instruction du dossier |
| la fourniture d'un paysagiste (végétaux, pavés, gravier) se déclare-t-elle en vente **à l'Urssaf** ? | le BOFiP le dit pour l'impôt ; les guides l'étendent à l'Urssaf ; aucun texte de l'Urssaf lu ne le dit en ces termes | une question écrite à l'Urssaf avant de coder le point 3 |
| un artisan qui travaille aussi par une plateforme (qui prélève ses cotisations depuis le 1er janvier 2027) peut-il avoir Cause comme tiers déclarant ? | « un seul tiers déclarant actif » | l'Urssaf, à la souscription |
| la méthode exacte d'Abby pour ventiler | leur page dit « distinction automatique » sans la décrire | un essai de leur offre (14 jours gratuits), si tu veux le savoir |
| Freebe et Tiime | pages de Freebe introuvables (404), Tiime lu seulement chez son concurrent | non bloquant |

## Ce que ce lot a supprimé

Rien : lot de recherche, aucun code touché. Les fichiers téléchargés et les
essais du modèle sont restés dans le dossier de travail de la session, hors du
dépôt.

## Sources

- autoentrepreneur.urssaf.fr, « L'essentiel du statut » ; « Questions fréquentes » ; « Informations tierce déclaration » (lus le 19 décembre 2026)
- data.gouv.fr, « API Tierce Déclaration auto-entrepreneur » (lu le 19 décembre 2026)
- BOFiP, BOI-BIC-DECLA-10-10-20, § 130 et 140 (bofip.impots.gouv.fr)
- registry.npmjs.org, paquet `modele-social` 12.0.0 ; github.com/betagouv/mon-entreprise (README)
- abby.fr : declarations-urssaf-tva, pour-qui/artisan, tarifs (lus le 19 décembre 2026)
- indy.fr : accueil, guides « déclaration Urssaf », « provision Urssaf », « calcul des cotisations » (lus le 19 décembre 2026)
- obat.fr/micro-entreprise, tolteck.com, batappli.fr (lus le 19 décembre 2026)
