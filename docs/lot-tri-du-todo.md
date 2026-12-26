# Le tri de TODO.md : ce qui est encore à faire, ce qui est parti

26 décembre 2026.

## La demande

Ta question : *« Quelle sont les truc todo a faire dans l'ordre ? »*, puis, à ma
proposition de remettre `TODO.md` à jour : *« Dans ce cas là va déjà vérifier
lesquelles sont d'actualité et lesquelles on peux supprimer ensuite on fera ce
qu'il faut faire »*.

## Le verdict

| | Verdict | Fondé sur |
|---|---|---|
| Chaque entrée vérifiée | **879 entrées lues une par une** (830 titres et les 49 puces de l'ancienne liste « Terminé ») ; chacune porte une preuve : un commit sur `main`, un endroit du code lu, ou une recherche et ce qu'elle rend | huit vérifications en parallèle, une par tranche, puis mon recontrôle (« Les inventaires ») |
| Ce qui est parti | **363 entrées** : 254 faites, 72 dépassées (remplacées par un écran refait ou une décision plus récente), 36 tenues par une autre entrée, et 1 tranchée par moi (« le haut de l'appli sous le flou », livrée : `ccd868f47`) | `git show 553f026:TODO.md` les garde telles qu'elles étaient |
| Ce qui reste | **516 entrées**, de 22 617 lignes à 16 134 : 249 encore ouvertes, 47 vieux essais à te faire trancher, 12 réglées dont la leçon est à recopier ailleurs, et **208 gardées par prudence** | l'annexe, par qui doit agir |
| Pourquoi 208 par prudence | le tri en voulait 572 ; **une contre-vérification indépendante de 40 suppressions en a trouvé 4 parties à tort** (un essai à faire, une décision de toi, une question à rouvrir, un geste avant de supprimer une icône). J'ai cherché ce qu'elles avaient en commun, et le filtre qui en sort les attrape toutes les quatre : il garde toute entrée qui porte, hors du texte barré, une tâche (« à essayer », « à rouvrir », une case `- [ ]`…) ou une phrase de toi écrite nulle part ailleurs dans le dépôt | `reste-possible.py` ; « Les inventaires » |
| Les titres | **47 titres réécrits** parmi les entrées encore ouvertes (par exemple « CODÉ, PAS SUR `main` » pour un lot qui y est depuis le 25 décembre) ; **six lignes** qui disaient encore « batterie puis `main` à faire », **barrées** avec leur preuve ; les 208 gardées par prudence portent en tête **« [tri du 26 décembre 2026 : réglé, sauf un reste à relire] »**, leurs titres ne sont pas relus | `scripts/test-todo-sans-titre-menteur.ts` vert |
| Ce que la correction a supprimé | les 363 entrées ; l'ancienne liste « Terminé », qui mêlait des points ouverts aux points finis, devient « Ce qui reste de l'ancienne liste Terminé » | |

## Ce qui reste, par gravité

Vérifié dans le code par moi, après les agents. L'ordre : données, argent,
sécurité, puis le reste.

| | Le point | La preuve | Qui |
|---|---|---|---|
| 1 | **Aucune copie de la base hors de Scaleway, et aucune restauration essayée** : ni copie horaire (SCW-16), ni alerte d'échec (SCW-21), ni copie extérieure (SCW-24 à 26) | `docs/scaleway-a-transmettre.md:21` ; aucun workflow de sauvegarde dans `.github/workflows` | toi, la clé Scaleway en lecture seule (`docs/A-FAIRE.md` §20), puis moi |
| 2 | **Stripe ne sépare pas le test du réel** : ton abonnement pris en test le 21 décembre resterait « actif » en base une fois la vraie clé posée, sans jamais être payé (déduit du code, pas joué) | aucune occurrence de `livemode`, `sk_test`, `sk_live` dans `src/` | moi, avant ta clé `sk_live_` |
| 3 | **Le module Paysage : 60 € à l'année dans le code et dans les conditions générales publiées, 72 € sur le site** ; ta décision du 20 novembre dit 72 (*« il n'y a pas 2 mois offerts. C'est 6 euros par mois sur 12 mois »*) | `src/lib/abonnements.ts:288` ; `src/server/documents-legaux/versions.ts:1484` ; `appli/vente/outils.html:1107` ; `docs/abonnement-module-paysage.md:14` | moi, avec une nouvelle version des conditions (une version publiée ne se modifie pas) |
| 4 | **Un paiement refusé n'est pas traité** : seul `invoice.paid` est lu, Stripe décide seul de couper | `src/app/api/paiement/route.ts:107` | moi |
| 5 | **Les codes de secours meurent avec `AUTH_SECRET`** : changer ce secret bloque pour de bon un compte à double vérification | `src/server/repositories/double-verification.ts:64` | moi |
| 6 | **36 contraintes posées `NOT VALID` et jamais validées**, pour la plupart les clés « même entreprise » qui tiennent l'isolation (`drizzle/0149_liens_dans_l_entreprise.sql` : 27) : les lignes d'avant n'ont jamais été contrôlées | `git grep -c 'NOT VALID' -- drizzle` : 36 ; `git grep -l 'VALIDATE CONSTRAINT' -- drizzle` : aucun | moi, une migration à part, éprouvée sur base habitée |
| 7 | **La table `entreprises` n'a aucune politique RLS** : chaque lecture la filtre à la main, et `ARCHITECTURE.md:8625` dit à tort que `users` est la seule | aucune `ENABLE ROW LEVEL SECURITY` sur `entreprises` dans `drizzle/` ; `docs/audit-securite-2026-10-27-redteam.html:82` | moi |
| 8 | **La politique de confidentialité, acceptée à l'entrée, dit encore « Atlas est édité par [À COMPLÉTER] »** | `public/confidentialite.html:158` | toi, avec le juriste (`docs/A-FAIRE.md` §2) |
| 9 | **`src/middleware.ts` porte un nom que Next 16 déclare périmé** (renommé `proxy`) : le jour où il sera ignoré, la garde de session tombera sans erreur | `node_modules/next/dist/docs` : *« The `middleware` file convention is deprecated and has been renamed to `proxy` »* | moi |
| 10 | **« Tout télécharger » d'un client oublie ses pièces importées** : elles finissent dans « A lire.txt » comme absentes | `src/server/repositories/dossier-client.ts:3` ne lit pas les pièces importées | moi |
| 11 | **Le site promet « Un message vous prévient » avant la fin de l'essai** ; aucun envoi de ce genre trouvé dans `src/` (Stripe peut l'envoyer par un réglage de son tableau de bord : pas vérifiable ici) | `appli/vente/cause-2-visite.html:1524` | toi ou moi |

Les points de ma réponse d'avant (la TVA de Cause, la clé `sk_live_`, la mise
en cache de l'assistant, la pièce à tourner) restent vrais et sont dans
l'annexe.

## Ce que tu dois trancher, ou faire

1. **Les 47 vieux essais** (annexe, « À toi de dire ») : des « à essayer sur
   ton iPhone » d'août à décembre, sans trace que tu l'as fait, et sans preuve
   que l'écran a été refait depuis. Je propose de les supprimer tous, sauf ceux
   que tu nommes.
2. **Un geste, avant de supprimer l'ancienne icône grise de ton écran
   d'accueil** : l'ouvrir, et envoyer la note dictée qu'elle garderait encore
   (sur iPhone, chaque icône a sa propre mémoire). Retrouvé par la
   contre-vérification dans l'entrée du 6 décembre, que le tri avait retirée.
3. **Le code SMS à l'acceptation d'un devis** : écarté parce que tu n'avais
   aucun fournisseur d'envoi, *« à rouvrir seulement si un fournisseur est un
   jour souscrit »*. Brevo l'est depuis le 14 septembre
   (`src/server/courriel/index.ts:8`) : veux-tu qu'on en reparle ?
4. **La poussée sur `main`** : ce lot ne touche que `TODO.md`, `CHANGELOG.md` et
   ce document (niveau 1, « rien qui s'exécute »), mais ta règle du
   21 décembre veut ton go avant `main`.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| Les entrées | `git show 553f026:TODO.md \| grep -c -E '^#{2,3} '`, plus les puces de « Terminé » | 830 titres + 49 puces = 879 |
| Les preuves du tri | `node controler-tri.mjs` (le scratchpad) : chaque titre a son verdict, chaque commit cité est sur `main` (`git merge-base --is-ancestor`), chaque chemin cité existe | 0 problème |
| La première contre-vérification | un agent qui ne voyait pas ce travail, chargé de prouver que 40 suppressions tirées au hasard (15 dépassées, 10 doublons, 15 faites) n'auraient pas dû partir | 36 tiennent, **4 non** (les points 2 et 3 ci-dessus, une décision de toi du 3 novembre sur la réécoute d'une note, un essai de devis fournisseur sur ton espace) ; et 6 suppressions justes dont la preuve citée ne disait pas ce qu'on lui faisait dire |
| Le filtre qui en sort | `python3 reste-possible.py`, sur les 572 suppressions du tri | 209 signalées (136 par une tâche non barrée, 113 par une phrase de toi écrite nulle part ailleurs) ; il attrape les 4 erreurs, et signale aussi 13 des 36 suppressions justes : il garde trop, jamais trop peu dans l'échantillon |
| La seconde contre-vérification | le même genre d'agent, la même consigne, sur 39 des 363 suppressions qui restent après le filtre | **39 tiennent, 0 non** ; et 6 dont la preuve citée était fausse, la suppression tenant par une autre que l'agent a lue. Ce que ça mesure : sur les 336 suppressions qu'aucune revue n'a lues, l'erreur reste sous 8 % avec 95 % de confiance (0 sur 39) ; si elle existe, elle est faible, et ce qui serait perdu se relit par `git show 553f026:TODO.md` |
| Un échantillon relu par moi | douze suppressions (1540, 8129, 10530, 19504, puis huit tirées au hasard : 2480, 5113, 7977, 9735, 13035, 16915, 18744, 22228) et les onze points graves ci-dessus | tous tiennent ; un douzième point grave (l'effacement d'un client) sorti du tableau, faute de l'avoir lu en entier |
| Les renvois « tenu à la ligne N » | `python3 chaines.py` : chaque suppression qui renvoie à une autre entrée, suivie de proche en proche | 50 renvois ; 0 qui finit sur une entrée partie sans être faite |
| Les renvois vers `TODO.md` depuis les autres fichiers | `node renvois.mjs` (titres cités entre guillemets, dans les documents de mémoire, `src/`, `scripts/`, `.claude/`) | 23 ; 2 sans cible après le tri (`HANDOVER.md:6166`, `scripts/banc.mjs:1086`, deux entrées faites), 4 l'étaient déjà |
| Les renvois par numéro depuis `src/` | `git grep -n 'TODO\.md' -- src \| grep '§'` | 8 ; 6 visent une section retirée, écrits dans `TODO.md` (« Vu pendant le tri ») |
| Les pansements assumés | `git grep -n -i 'pansement assumé' -- src` | 10 lignes, 3 sujets ; chacun garde son entrée (`next/image` : 1 renvoi avant, 1 après ; `montantSaisi` : 3 et 3 ; `test-regles-du-patron` : 8 et 8) |
| La reproductibilité | `node appliquer-tri.mjs` depuis `553f026`, puis les six retouches de `retouches.json` | le résultat est identique au `TODO.md` posé |

## Ce que chaque modification peut casser ailleurs

| Modification | Ce qui la lit | Joué |
|---|---|---|
| 363 entrées retirées, 47 titres réécrits, 208 marqués | les contrôles qui lisent `TODO.md` : `test-pas-de-pansement.ts`, `test-todo-sans-titre-menteur.ts`, `scripts/verifier-memoire.mjs` | les trois verts |
| des renvois sans cible | 2 par titre, environ 40 par numéro dans `ARCHITECTURE.md`, `HANDOVER.md`, `PROJECT_STATE.md` (souvent déjà sans cible), et quelques « plus haut » dans des lignes déjà barrées | une ligne en tête de `TODO.md` renvoie à `git show 553f026:TODO.md`, où chacun retrouve sa cible ; les six de `src/` sont écrits dans `TODO.md` |
| les autres sessions qui écrivent `TODO.md` | une session qui modifie une entrée retirée aura un conflit à la fusion | à la poussée : `git fetch origin main`, refusion, poussée dans la minute |
| le niveau du lot | `npm run niveau` | niveau 1, « rien qui s'exécute » : aucune batterie |

## La revue indépendante

Ce lot ne touche pas de code (niveau 1) : la revue des oublis, faite pour un
lot de code, n'a pas été jouée. À sa place, deux contre-vérifications par un
agent qui ne voyait pas ce travail, chargé de prouver que les suppressions
étaient fausses (« Les inventaires »). La première a changé le lot : 572
suppressions sont devenues 363.

## La mesure

- trouvé par la revue : 4 (la première contre-vérification : quatre suppressions fausses, rendues à `TODO.md`) ; 0 à la seconde
- trouvé par le patron après livraison : 0

## Fait autrement, ou laissé

| | Pourquoi |
|---|---|
| **L'entrée « Cause : ce qui attend après le changement de nom » (17 novembre) reste entière** | je l'avais retirée moi-même, la croyant tenue ailleurs ; le filtre y a trouvé trois phrases de toi sur la TVA de Cause, écrites nulle part ailleurs (*« Laisse le numéro de TVA de côté pour l'instant »*). Je me suis trompé, elle revient |
| **12 entrées réglées restent**, parce qu'une leçon y est écrite et nulle part ailleurs (par exemple ta décision « Non » sur la sortie libre du robinet, ou une batterie tombée à 41 sur 217 quand Redis s'arrête) | les recopier touche `.claude/rules/arrosage.md` (tes règles, mot pour mot), `HANDOVER.md` ou `ARCHITECTURE.md` ; elles sont listées dans l'annexe |
| **Les 208 gardées par prudence ne sont pas relues** | dans l'échantillon, 4 sur 17 cachaient vraiment un reste ; les relire une à une, et recopier chaque décision à sa place, est le prochain tri |
| **Le corps des entrées gardées n'est pas réécrit** | seuls les titres et six lignes ; réécrire 516 entrées aurait changé ce qu'elles prouvent sans nouvelle vérification |
| **L'ordre du fichier ne change pas** | le réordonner ferait un conflit à chaque session qui écrit `TODO.md` ; l'ordre de gravité vit dans ce document |
| **Les six commentaires de `src/` ne sont pas repointés** | essayé, puis défait : `npm run niveau` fait passer le lot au niveau 3 dès qu'un fichier de `src/` bouge, commentaire compris (« une route d'API », « l'argent »), soit une batterie entière sur ton oui pour six commentaires. La correction est écrite dans `TODO.md` pour le prochain lot qui ouvre ces fichiers |

## Vu en passant

Écrit dans `TODO.md`, en tête : trois fonctions que seule leur suite appelle
(`versFicheClient`, `libelleOccupation`, `propositionsPourDemiJournee`), que
`scripts/test-pas-de-code-mort.ts` ne voit pas ; deux en-têtes du même jour dans
`CHANGELOG.md` (le 5 et le 30 novembre) ; les six renvois de `src/`.

## Annexe : les 516 entrées qui restent

### À toi : une décision, un geste ou un essai (92)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| ⏳ DU, AU : UN SEUL CALENDRIER, PLUSIEURS PÉRIODES D'UN COUP (25 décembre 2026) : SUR `main`, BATTERIE COMMUNE ; À LUI DE DIRE POUR LA SUITE (l. 3) | À lui de dire s'il veut la fenêtre de douze mois du calendrier et le même geste pour les absences d'Équipe (planche d'abord) ; la batterie et main sont faits. |
| ⏳ LA DICTÉE ENTEND SES MOTS (16 décembre 2026) : CODÉ, BATTERIE UNIQUE VERTE, SUR `main` (l. 105) | Son oui pour brancher gpt-4o-transcribe (rejouer ses vraies dictées, prix, niveau 3) ; l'aac brut non vérifié ; une dictée de photinia et bouleau avec sa vraie voix. |
| ⏳ TOURNER UNE PIÈCE IMPORTÉE (sa demande du 21 décembre 2026) : PLANCHE PUBLIÉE, À LUI DE CHOISIR, P (l. 141) | Lui : choisir sur la planche appli/soignee/tourner-une-piece.html ; puis Claude code le PDF réécrit tourné. |
| ⏳ LE CRAYON DE LA FACTURE ET LES PETITS DÉFAUTS (19 décembre 2026) : CODÉ, SES DÉCISIONS APPLIQUÉES, (l. 213) | Lui : dire si le SMS du 1er du mois doit écrire « 1er » (morceaux de 70 caractères) ; dette : homonymes moisDuJour, jourIso, enChiffres dans _doublons.mjs, et une dictée « quinze jours » à jouer chez lui. |
| ⏳ L'URSSAF CALCULÉE PAR CAUSE (19 décembre 2026) : RECHERCHE FAITE, TROIS DÉCISIONS À LUI (l. 229) | Lui : demander l'accès à l'API Tierce Déclaration, l'ordre et la place à l'écran ; deux questions à l'Urssaf ; rien n'est codé. |
| ⏳ LE DEVIS ET LA FACTURE S'ÉCRIVENT À L'ENCRE (17 décembre 2026) : BATTERIE JOUÉE, POUSSÉ SUR `main` (l. 250) | Lui : la barre du bas à l'encre sur la pièce ? les jours pâles de la feuille d'envoi (MoisCharge) ? l'onglet de ChoixCanal ; Claude, à trier dans son lot : les lectures d'écran juste après un geste et les networkidle des suites. |
| ✅ LE MÊME PRIX NÉGATIF SUR D'AUTRES ÉCRANS (17 décembre 2026) : CORRIGÉ LE SOIR MÊME, BATTERIE VERTE (l. 326) | Lui : regarder et retirer depuis l'écran les achats négatifs déjà enregistrés avant la migration 0240 (lecture seule possible par la requête donnée). |
| ⏳ TOUTE SA MAIN D'ŒUVRE S'ADDITIONNE, SUR UNE SEULE LIGNE (25 décembre 2026) : SUR `main`, BATTERIE COMMUNE ; UNE QUESTION À LUI (l. 442) | Lui : un devis d'avant à deux lignes de main d'œuvre, « Ajouter » doit-il fondre les autres lignes de la même TVA ? La batterie commune et main sont faites. |
| ⏳ LE DEVIS : TVA ET MAIN D'ŒUVRE DES PARTENAIRES (16 décembre 2026) : SUR `main` ; UNE QUESTION À LUI (l. 451) | Lui : la marge tapée dans la feuille devient-elle sa marge de main d'œuvre quand il n'en a aucune ? (et confirmer s'il était passé par l'aperçu). |
| ⏳ BILAN DE LA PRODUCTION SCALEWAY (16 décembre 2026) : CE QUI ATTEND SA DÉCISION OU SON GESTE (l. 489) | Lui : plafond IA de production, crédit des comptes IA, purge planifiée, journaux du conteneur, AUTH_URL, nombre de mandataires (avec Claude) ; Claude : dix scripts qui recopient l'adresse du super-utilisateur ; à trancher : les gardes d'écran sur une panne de base. |
| ⏳ LES DEVIS REÇUS D'UN FOURNISSEUR (16 décembre 2026) : SUR `main`, TROIS RESTES (l. 526) | Lui : le plafond de pages du calendrier d'école et des véhicules (src le renvoie ici) et la planche du zoom de VisionneusePhoto ; Claude : journalJusquACetEcran prend la première jumelle. |
| ⏳ PHOTOGRAPHIER UN DOCUMENT REPREND LE LOGO, SA PLACE ET LE FOND (16 décembre 2026) : BATTERIE VERTE (l. 539) | Lui : trancher la feuille sur une table claire (surface sombre demandée, ou coins à la main) ; et vérifier si une ancienne photo a remplacé son bas de page. |
| ⏳ UN PAIEMENT NOTÉ ENTRE PARTOUT : CE QUI RESTE APRÈS LA CORRECTION DU 16 DÉCEMBRE 2026 (l. 739) | Planches à lui : une remise de plusieurs chèques en une ligne, la remise ambiguë d'une facture soldée ; la commission de carte (627) ; avec sa comptable : le rattrapage des dossiers arrêtés avant la correction, le 5115, les 60 jours. |
| ⏳ UNE PLANCHE À CHOISIR (8 décembre 2026) : le dossier de clôture (l. 966) | Lui : la planche comptable-cloture (8 pages, 6 questions) ; sa comptable : les questions du §9 (logiciel, FEC ou TRA, extournes) ; à regarder : le premier dossier part du 1er janvier quel que soit mois_fin_exercice. |
| ⏳ L'ACCÈS PERMANENT DU COMPTABLE (8 décembre 2026) : LOTS A ET B SUR `main` ; RESTENT L'AVIS PAR E-MAIL ET LA CLÔTURE (l. 1007) | Lui : prévenir le comptable par e-mail quand un dossier est arrêté (pas codé) ; et « Le dossier de clôture » dans « À traiter », qui attend la planche de clôture. |
| ⏳ LE LOGO À SA PLACE (planche du 8 décembre 2026) : LOT 1 SUR `main` LE 9 DÉCEMBRE ; LOTS 2 ET 3 SUR (l. 1079) | Lui : l'écran du devis ne montre que son premier logo (les autres seulement sur le PDF et l'allure) ; les y montrer tous, planche d'abord. |
| ~~JOURS TRAVAILLÉS : DE L'INSCRIPTION À AUJOURD'HUI~~ LIVRÉ SUR `main` LE 8 DÉCEMBRE 2026, BATTERIE (l. 1177) | Lui : un jour sans chantier compte travaillé ; veut-il que seul le planning compte (autre calcul, à dessiner) ? La date d'entrée et de sortie d'un salarié est tenue plus bas (TODO.md:4859). |
| ⏳ À REGARDER PAR LUI (7 décembre 2026) : la porte de vos clients (l. 1292) | Lui : choisir A à F sur appli/soignee/porte-vos-clients.html, et garder ou non « Aujourd'hui » et « À encaisser » ; puis une session code le lien de EcranChantiers. |
| ~~LE COMPTE NEUF SANS PRIX INVENTÉ, LA CARTE « VOS PRIX », LE CAMION HORS DU DEVIS~~ LIVRÉS LE 6 DÉC (l. 1387) | Lui : où entre un tarif « Camion » posé dans ses prix (il ne se compte plus nulle part) ; « Plus tard » de la carte « Vos prix » ; et npm run verifier:chaine-dictee sur son espace. |
| ⏳ LE CODE DE CRÉATION DE COMPTE EN PRODUCTION (5 décembre 2026) : LA PANNE EST RÉGLÉE ; RESTE LE BLOCAGE DES ADRESSES DE BREVO, À RÉACTIVER (l. 1474) | Lui, avant les premiers clients nombreux : une adresse de sortie fixe chez Scaleway (passerelle publique), puis le blocage des adresses IP de Brevo réactivé ; la panne elle-même est réglée (blocage désactivé le 5 décembre). |
| LES CGU VERSION 6 PARTENT SUR `main` INCOMPLÈTES, SUR SA DÉCISION (4 décembre 2026) (l. 1507) | Lui : dire ce qui manque aux conditions générales (« pas mal de choses »), à reprendre avec la version qui ajoutera la facturation électronique. |
| LE LIMITEUR DANS POSTGRESQL (4 décembre 2026) : BATTERIE VERTE, LIVRÉ SUR `main` (l. 1511) | Lui : retirer le service Redis de son espace (sur son accord) ; Claude : mesurer le débit du limiteur sur la base Scaleway ; REDIS_URL est déjà retiré de la batterie. |
| ⏳ CE QUI BLOQUE ENCORE LE LANCEMENT (30 novembre 2026) : LE JURISTE, LA TVA DE CAUSE, LES SAUVEGARDES, LE PAIEMENT REFUSÉ (l. 1657) | Bloque le lancement : contrat de sous-traitance et politique de confidentialité (un juriste, docs/A-FAIRE.md §2), option TVA et numéro valide dans VIES (lui) ; Claude : sauvegardes et restauration de production, invoice.payment_failed non traité, préavis par e-mail, attestation de caisse (A-FAIRE §19). |
| ⏳ GARDER SES FACTURES AU DÉPART (1er décembre 2026) : SUR `main` (0209 ET 0210) ; RESTE L'APPEL PLANIFIÉ DE LA PURGE, À LUI (l. 1677) | Lui : brancher l'appel planifié de /api/cron/purge-fichiers (sans lui, ni les trente jours ni l'effacement n'ont lieu) ; avec le juriste : la ligne entreprises après « effacer » ; reste aussi l'essai sans carte qui ne ferme rien. |
| ⏳ UNE PLANCHE À REGARDER : QUI SOMMES-NOUS, EN SIX FORMES (24 et 29 novembre 2026) (l. 1828) | Lui : choisir une forme parmi les six, ses photos, ses mots sur les phrases écrites pour lui ; la 3D à regarder d'abord sur son iPhone. |
| ⚠️ LES LOTS ÉGARÉS : CODÉS SUR UNE BRANCHE, JAMAIS ARRIVÉS SUR `main` (relevé le 24 novembre 2026) (l. 2175) | Lui : dire si servent encore la nourrice vue du dessus (upbeat-pascal, jamais sur main) et les six branches anciennes (filtre au mois, unités dictées, travaux en plus, forme juridique et n° de TVA sur le devis, envoi plus visible, établi de qualification) ; le module Paysage et l'arrosage sont arrivés sur main. |
| ⏳ CHANGER DE FORMULE (23 novembre 2026) : SUR `main` ; RESTENT SES ESSAIS CONTRE STRIPE (l. 2276) | Lui, sur son espace avec sa clé de test : refaire la montée Entreprise vers Illimité, puis la descente, le passage à l'année, la carte refusée, la banque qui confirme (3D Secure), « Refuser » avec remboursement ; et déclarer le crochet chez Stripe à la version 2026-11-18.endive. Argent. |
| LE MANUEL RAIN BIRD : LES TURBINES CODÉES LE 22 NOVEMBRE 2026, CE QUI RESTE (l. 2481) | Lui, demandé le 22 novembre sans réponse : compter le dénivelé (rien dans le calcul), le réseau alimenté par le milieu (perte surestimée), la vitesse de 1,5 m/s (le commentaire de calcul.js dit encore ce plafond « le nôtre »). |
| LE ROBINET EN 3D : SES NEUF COMBINAISONS, ET L'ÉCRAN DU PLAN AU ROBINET (22 et 23 novembre 2026) (l. 2497) | Lui : proposer ou non le Rain Bird et le Buddy dans le plan (le plan ne connaît que le Solem BL-NR) ; et regarder l'écran du plan au robinet, sur un iPhone. |
| ⚠️ GITHUB SIGNALE CINQ ALERTES SUR LES DÉPENDANCES, DONT UNE GRAVE (vu le 21 novembre 2026, non lu) (l. 2566) | Lui : ouvrir la page Sécurité, Dependabot (ou en envoyer une capture) pour nommer l'alerte grave ; les failles connues sont tenues à la ligne 1618. |
| LES DOSSIERS DU PLAN D'ARROSAGE : CODÉS LE 21 NOVEMBRE 2026, CE QUI RESTE (l. 2585) | Lui et son juriste : la clause des conditions générales pour le calcul d'un dossier oublié gardé 5 ans ; à regarder : « lu 2 m, corrigé par vous » à l'écran, le PDF sur son iPhone ; le script de la maquette qui plante est tenu à la ligne 1775. |
| ⏳ UNE PLANCHE À REGARDER : LA VISITE GUIDÉE DU SITE (20 novembre 2026) (l. 2739) | Lui : la visite telle quelle ou des étapes en moins, puis le bouton « Visiter » sur le site ; les retours d'intervention sur la fiche du client ; et l'exemple « 06 12 34 56 78 », encore dans trois écrans, à passer en 06 39 98 00 00. |
| ⏳ UNE PLANCHE À REGARDER : LA FICHE DE DIAGNOSTIC SOIGNÉE (19 novembre 2026) (l. 2940) | L'écran de main montre encore « Probable · essence » et le bloc « Gravité » : la fiche soignée n'est codée que sur la branche égarée claude/vigilant-ramanujan-kxr0np (tenu aussi à la ligne 2195) ; à lui de dire si elle entre, puis une session la porte (migration, niveau 3), avec le point en double de PhotosDeReference. |
| ⏳ CAUSE : CE QUI ATTEND APRÈS LE CHANGEMENT DE NOM (17 novembre 2026) (l. 3185) | Fait depuis : CGU version 4 à 7 avec Cause et « Qui édite », icône, courriel contact@cause.fr en production, téléphone de Scaleway tranché (sans) ; reste à lui : l'option TVA et VIES (tenu ligne 1668, ATLAS_VENDEUR_TVA vide), la clé sk_live et le crochet réel (docs/lot-paiement-production.md), et, nulle part ailleurs, DMARC en quarantine, désactiver DNSSEC avant de quitter la zone OVH, renouvellement de cause.fr au 4 décembre 2029. Le corps porte encore ses coordonnées personnelles, sorties de CLAUDE.md vers la mémoire. |
| ✅ LIVRÉ SUR `main` : SIGNER SON DEVIS DEPUIS LE LIEN (17 novembre 2026) (l. 3239) | Seul reste son texte : les conditions générales par défaut des artisans disent encore « retourné daté et signé avec la mention bon pour accord », alors que le devis s'accepte et se signe en ligne ; à lui de dire la phrase, puis une session la change. |
| ⏳ À TRANCHER : QUATRE VERTS DE BOUTON ENTRE L'APPLI, LES PLANCHES ET LE SITE (17 novembre 2026) (l. 3408) | À lui de trancher trois choses : le vert du bouton du site (#1d7a3c toujours), les boutons de choix des planches en vert pin, et les 18 planches encore au vert #6f8a5f ; aucune réponse trouvée. |
| ✅ CHOISIR SA FORMULE SUR LE SITE : posé dans le site le 23 novembre 2026, sur son « c'est validé » (l. 3702) | Le site promet « Un message vous prévient » avant la fin de l'essai, et rien dans le code ne l'envoie : un réglage de rappel chez Stripe (lui, pas vérifiable ici) ou un e-mail de Cause (une session). Le reste est codé : carte de la visite (0194), essai par SIREN et registre (0195, 0196), essai avec la carte (0199), article 14.2 réécrit. |
| 🔜 LA CARTE DE VISITE À QR CODE (son idée du 2 décembre 2026) : CAUSE.FR ET SCALEWAY SONT LÀ ; LA MAQUETTE EST À LUI REPROPOSER (l. 3879) | Les deux conditions sont remplies (cause.fr accordé le 4 décembre, l'appli en ligne sur app.cause.fr le 5) : lui reproposer la maquette recto verso, après avoir vérifié que https://cause.fr répond (partie H de docs/scaleway-a-transmettre.md). Le tableau des conditions est périmé. |
| ⏳ LE SITE DE VENTE, C'EST `appli/vente/cause-2-visite.html` (sa décision du 22 novembre 2026, son ad (l. 3917) | Le site est codé (§641) ; restent à lui les gestes de la partie H (conteneur cause-site, www.cause.fr, redirection du domaine nu, deux variables GitHub, pas vérifiable ici) ; à une session, passer la formule choisie à /creer-un-compte (le lien n'en porte aucune) ; à lui de dire s'il fait corriger les trois points vus au tournage (filet du PDF signé, bouton sur deux lignes, bouton qui se rallume : setEnvoi avant setOuvert). |
| CODÉ LE 6 NOVEMBRE, SUR main LE 7 NOVEMBRE (batterie commune) : hiverner l'arrosage (B) (l. 4970) | À lui de trancher : la date de départ réglable (Nice, le Jura), la remise en route au printemps, l'arrosage dans les familles du contrat d'entretien (absent), la goutte qui partirait seule ; et les écrans de l'hivernage n'ont jamais été regardés. |
| CODÉ LE 6 NOVEMBRE, SUR main LE 7 NOVEMBRE (batterie commune) : une note sans réseau (B) (l. 5007) | La ligne « 1 note à envoyer » sur l'accueil attend sa planche (lui) ; src/lib/note-gardee.ts renvoie à cette entrée ; la fiche neuve fermée avant l'envoi et la page vieillie restent des limites dites. |
| ~~⏳ UNE PLANCHE À REGARDER~~ MISE EN ATTENTE LE 5 NOVEMBRE : le prix TTC de l'abonnement (l. 5479) | À lui reposer quand la grille est arrêtée : l'écran Abonnement dit-il le TTC (seule la feuille du changement de formule le dit) ; dépend aussi de l'option TVA de Cause. |
| ~~⏳ À CHOISIR PAR LUI (5 novembre 2026) : relier sa plateforme de facture électronique~~ TRANCHÉ LE (l. 5492) | Tranché C (Super PDP) ; rien n'est codé. À lui : le go et l'accès d'essai Super PDP, les questions au courtier (assurance valable jusqu'au 23 février 2027) et à la DGFiP ; à nous ensuite : la planche de la liaison, puis le lot (niveau 3), avant l'émission obligatoire de septembre 2027. |
| DEUX QUESTIONS POSÉES LE 31 OCTOBRE, SANS RÉPONSE (l. 5678) | Ses deux réponses manquent : l'assistant doit-il créer des devis lui-même, et l'en-tête « Vos clients » du relevé ; à lui. |
| L'IMPORT APRÈS UN RANGEMENT PARTIEL (3 novembre 2026) (l. 5716) | Sa question (un geste pour mettre de côté les pièces non rangées ?) et ses trois devis sans nom à regarder sur son espace ; à lui. |
| L'ATTESTATION DU COMPTABLE : SUR `main` LE 28 OCTOBRE, CE QUI RESTE À TRANCHER (l. 5752) | Deux points de la planche à trancher par lui : ce que l'attestation vaut, et être prévenu d'un rejet en cours de route. |
| ⏳ AUDIT DE SÉCURITÉ (25 octobre 2026) : CLOS LE 26 OCTOBRE ; RESTENT LA RESTAURATION, LA COPIE HORS MACHINE, LE TEST D'INTRUSION ET LES CLÉS (l. 5915) | Hors du code : restauration chez l'hébergeur, copie hors machine, test d'intrusion, ia:sans-plafond sur son vrai compte (lui) ; dans le code : valider les 26 clés E10 et poser min-release-age (session). |
| ⏳ MA BANQUE (24 octobre 2026) : SUR `main` ; RESTE LE CONTRAT AVEC ENABLE BANKING, À LUI (l. 6108) | Le contrat avec Enable Banking pour ses clients (A-FAIRE §13), sur quel compte ses clients le paient, une clé .pem neuve ; à lui. |
| ⏳ ARROSAGE : PRIX DES FOURNISSEURS ET IMPORT D'UN DEVIS (19 octobre 2026) : SUR `main` ; RESTE OÙ GARDER LE PLAN, À LUI (l. 6159) | Où garder le plan tiré d'un devis importé (il ne s'enregistre pas encore) est à lui de dire, et ses essais sur son espace. |
| ✅ LES CONDITIONS, LE REFUS ET LA RÉSILIATION : SUR `main` LE 21 OCTOBRE 2026 (l. 6273) | Un vrai remboursement Stripe de test à jouer sur son espace, l'effacement à trente jours et l'e-mail d'une nouvelle version suspendus au nom de domaine (A-FAIRE §16) ; lui. |
| ⏳ ARROSAGE : PLUS AUCUNE LIGNE PROVISOIRE, ET SON GOUTTE-À-GOUTTE (16 octobre 2026) (l. 6328) | Le marquage de son tube Toro (Classic ou PC) et son accord sur le découpage des 350 m de goutte-à-goutte ; à lui. |
| ⏳ ARROSAGE : 141 BUSES RELEVÉES DANS AQUA PLUS, À TRANCHER AVANT D'ENTRER (16 octobre 2026) (l. 6490) | Les 141 buses relevées n'entrent pas au catalogue avant ses réponses (lettres d'angle, six chiffres douteux) ; à lui. |
| 🔜 CE QUI RESTE DE LA CAMPAGNE QA (14 octobre 2026) (l. 6714) | Son rapport de vérification (la branche qa/campagne n'existe pas), l'hébergement, le test d'intrusion, la bêta et la facture électronique ; à lui et son comptable. La réserve sur simplewebauthn est dépassée (13.x). |
| ⏳ LE CRÉDIT D'IMPÔT DE SES CLIENTS : LOTS 1, 2 ET 3 CODÉS LE 8 NOVEMBRE 2026, SUR main LE 8 NOVEMBRE (l. 6828) | Rien ne s'essaie avant les codes de l'Urssaf et son bac à sable ; les inconnues de la documentation et les choix tranchés seul sont à lui dire. |
| ✅ POSER À SA PLACE : SA RÉPONSE « B », CODÉE LE 7 OCTOBRE 2026 (7 octobre 2026) (l. 7400) | Deux comportements laissés ouverts : un refus sur le lien laisse le chantier posé, un lien expiré renvoyé repart avec des dates proposées ; à lui de dire s'ils se corrigent. |
| ✅ RETIRER PAR UNE CROIX : sa réponse « A », codée par une autre session (3 octobre 2026) (l. 7529) | La croix sur les autres écrans qui retirent par glissement (informations, prix, note vocale, planning, tarifs) n'est pas posée ; à lui de dire s'il la veut. |
| 🔜 BRANCHER PENNYLANE : CHAQUE ARTISAN CONNECTE SON COMPTE (26 septembre 2026) (l. 7844) | La réponse de Pennylane à son message du 14 décembre, avant tout code ; lui. |
| Site de vente : l'adresse de contact et le nom (27 septembre 2026) (l. 7905) | La vraie adresse de contact est à lui ; le site écrit encore « Atlas » au lieu de « Cause » (session). |
| Sauvegardes : la copie hors de Scaleway (26 septembre 2026) (l. 7912) | Le script de copie hors de Scaleway et sa restauration le jour de l'infrastructure, l'archive comptable de dix ans plus tard ; lui et une session. |
| ⏳ VOIR UN EXEMPLE DE FACTURE (26 septembre 2026) : SUR `main` ; L'EXEMPLE DU DEVIS RESTE À LUI PROPOSER (l. 7963) | L'exemple du devis (son propre chemin, devis-pdf.ts) reste à lui proposer. |
| ⏳ LE RAPPEL DU RETOUR (26 septembre 2026) : SUR `main` (0104) ; UN MOT À LUI FAIRE CHOISIR (l. 8006) | « N autres devis à regarder » compte aussi les factures et les retours : le mot est à lui poser. |
| LES TIRETS QUI RESTENT, ET POURQUOI (22 septembre 2026) (l. 8404) | Le tiret de « ARTICLE 1 — » part avec la prochaine version des conditions, dont la rédaction est à lui. |
| ~~UNE PLANCHE À REGARDER — LA FICHE DE SÉCURITÉ (DÉCRET 2021-1833) SUR LA FICHE DU JOUR~~ — CODÉE LE (l. 8539) | Lui : le numéro du cerfa de la découverte fortuite, s'il le connaît (aujourd'hui renvoi au guichet unique) ; le nombre de travailleurs se compte désormais sur les personnes cochées (§654) ; le reste est l'histoire de la planche |
| LE SECOND ANNEAU DE L'ACCUEIL — « Créer une facture » — RESTE À FAIRE (l. 9443) | Lui : veut-il encore le second anneau « Créer une facture » sur l'accueil, qui vit dans Terminés depuis le 13 septembre et attend la planche accueil-refonte (ligne 1301) ? Le blocage en base est levé (factures.devis_id facultatif) |
| ~~UNE PLANCHE À REGARDER — REMISE, MAIN D’ŒUVRE, CONDITIONS DU DEVIS~~ — CODÉE LE 13 SEPTEMBRE 2026 (l. 10150) | Lui : deux mentions du devis proposées et jamais tranchées, « devis gratuit ou payant » et le taux horaire TTC de main d'œuvre ; décennale, médiateur, rétractation et début des travaux sont faits |
| ⏳ DIAGNOSTIC VÉGÉTAL — CE QUI ATTEND SON BANC, ET LUI (12 septembre 2026) (l. 10216) | Lui : le premier vrai diagnostic sur une vraie photo (une capture), la licence INRAE (courriel prêt), la durée de conservation des photos ; les seuils attendent de vraies photos |
| ⏳ LES CLÉS DE GOOGLE ET D'APPLE — la porte les attend (10 septembre 2026) (l. 10553) | Lui : créer l'identifiant OAuth chez Google (et Apple, 99 €/an) s'il veut ces boutons ; tenu aussi dans docs/scaleway-a-transmettre.md:103 ; le corps se trompe, les deux boutons se dessinent toujours et disent « pas encore branché » |
| ⏳ DEUX MOTS À TRANCHER — LA RÉCEPTION D’UNE FACTURE (9 septembre 2026) (l. 11094) | Lui : le mot de la case (« J'ai bien reçu cette facture » ou sa formule) et la même ligne sur l'écran de la facture ; les notifications du téléphone sont faites (ligne 911) |
| ⏳ LA PORTE EN PLEIN AIR — CODÉE ; trois points attendent encore sa réponse (l. 11475) | points 3 à 5 sans réponse ; la politique de confidentialité publique dit encore « Atlas est édité par [À COMPLÉTER] » et contact [À COMPLÉTER] ; le contrat article 28 reste un canevas non juridique ; plafonds à voir avec un juriste |
| Le lot qui reste sur les Réglages, et la décision Google (l. 12119) | Google en production : tenu à la ligne 91 ; la suite du programme des Réglages est à lui |
| ⏳ LA FEUILLE « ENVOYER À … » (4 septembre 2026) : FAITE ; RESTE LE BOUTON ÉTEINT ÉCRIT EN GRIS (l. 12602) | un bouton éteint reste écrit en gris sur trait |
| LA LACUNE À COMBLER, ET ELLE SE DÉCIDE AVANT DE CODER (l. 12975) | un témoin de la mort du serveur : surSortie sort sans en laisser |
| EN ATTENTE DE SA RÉPONSE : le compte « tous mois » sous un mois précis (2 sept. 2026) (l. 12993) | le compte du mois compte encore tous les mois |
| ⏳ LA FICHE DU CHANTIER (1er septembre 2026) : RETIRÉE LE 4 SEPTEMBRE ; RESTE SA QUESTION SUR LA PORTE VERS LE CLIENT (l. 13108) | aucune porte du chantier vers /clients/[id] ; sa réponse attendue |
| ⏳ LA FORCE DU GESTE DES BOUTONS (31 août 2026) : RÉPONDUE ; RESTE LA VIBRATION SUR IPHONE (l. 13539) | l interrupteur Vibration, le réglage iOS Retour haptique, l haptique par Capacitor |
| Le délai avant une date proposée n'est réglable nulle part (31 août 2026) (l. 13581) | DELAI_MINIMAL_JOURS = 2 en dur ; un réglage selon CLAUDE.md §3 |
| ⏰ À LUI RAPPELER : la liste complète des travaux qu'il vend (l. 14687) | lui redemander la liste complète des travaux qu'il vend (plantation et clôture sont déjà dans natures-prestation.ts, le corps de l'entrée le dit à tort absentes) ; le rappel armé vit aussi dans HANDOVER.md |
| ✅ La correction complète est faite — 27 août 2026 (l. 14712) | à lui : les unités de comptage (« deux souches » au prix de grille d'une seule ?) et la planche corriger-une-mesure.html, dont l'action serveur n'a aucun appelant ; la branche catalogue est dépassée (la dictée ne passe plus par chiffrerChantier) |
| ⚠ « La cliente ne peut pas proposer de jour » — NON REPRODUIT (23 août 2026) (l. 15811) | planche à lui montrer : après l'envoi, dire ce que sa cliente pourra faire (proposer un autre jour ou non) ; seule « Envoyé sans date » le dit aujourd'hui |
| Arrosage : ce que le lot du 11 septembre laisse ouvert, et à qui (11 septembre 2026) (l. 16111) | à lui, après avoir vu l'écran : retirer appli/arrosage.html, ses deux scripts et le comptage par rangées de listeMateriel qui ne sert qu'à eux |
| ~~Le temps passé, montré ou non~~ — **CODÉ le 23 août 2026** (l. 16308) | à lui, s'il le veut : chaque fiche part-elle masquée (défaut de temps_visible) ; pouvoir ne rien saisir (la molette revient à « — ») |
| Le planning codé : trois choses que la planche ne portait pas (l. 16547) | à lui, sans presser : revoir ses rendez-vous extérieurs et le chantier voisin au planning ? (la facture est revenue par la feuille du chevron le 4 septembre) |
| 🔴 TROIS MIGRATIONS PASSÉES N'ONT RIEN REPRIS — trouvé le 21 août 2026 (l. 16566) | lui demander « des factures émises avant la migration 0045 ne comptent pas dans le relevé de TVA à l'encaissement : je répare ? », puis une session écrit la migration de réparation (boucle par entreprise, WHERE NOT EXISTS), niveau 3 |
| 🌿 Diagnostic végétal — le module tourne, il lui manque des FICHES (l. 16744) | à lui : trancher la licence d'Ephytia (INRAE) et du CNPF ; puis une session écrit les quelque 47 fiches qui manquent et règle les seuils sur ses vraies photos |
| Sa demande du 19 août, et la planche 84 (l. 16917) | à lui : que deviennent les prix écrits dans un libellé (« forfait 350 € ») sur la feuille du salarié ; Paul posé sur deux chantiers d'une même demi-journée, barrer ou signaler. Le reste de la planche 84 est codé |
| 0 duotricies ter. Reconstruire tout seul quand du code neuf arrive (l. 17632) | à lui : un bouton qui coupe l'application pour reconstruire sans veilleur, ou un bouton qui prévient ; aucune réponse trouvée |
| 0 quinquadragies. L'AVOIR — codé le 24 septembre 2026, lots 1 à 3, **sur `main` le 25 septembre (l. 17655) | à lui : pour un client professionnel la lettre ne réclame ni les pénalités de L441-10 ni les 40 € ; plus la réserve connue (avoir après acompte sur une ligne d'un autre taux), non corrigée |
| 0 septvicies. La fiche d'entretien : codée ; reste le bouton « J'ai bien reçu », à lui (l. 19229) | seul reste le bouton « J'ai bien reçu » sur la page du compte rendu (il existe pour la facture) : à lui de dire s'il le veut |
| ~~0 tricies octies. Marquer une facture PAYÉE~~ — **FAIT les 15 et 16 août 2026** (l. 19724) | à lui : veut-il les deux alertes restées de la planche Notifications (avant l'échéance, client à relancer) ; aucune n'est codée |
| 0 tervicies. ~~Apparier deux demi-journées par la proximité~~ — **CODÉ le 16 août 2026, par la (l. 19773) | le bandeau a quitté l'écran le 21 août et propositionsPourDemiJournee n'a plus d'appelant hors d'une suite : à lui de dire s'il veut retrouver les propositions (la 4 comprise), sinon c'est du code mort à retirer |
| 0 octovicies. Mon compte et Connexion : codés le 14 août 2026 ; reste le changement d'adresse e-mail, à lui (l. 19913) | Lui demander s'il veut pouvoir changer son adresse e-mail : le commentaire qui l'interdit dit qu'aucun canal n'existe, or Brevo existe depuis le 14 septembre. |
| 0 octovicies bis. ~~L'écran du catalogue~~ — CODÉ le 17 août 2026 (l. 20273) | Sa question « remettre un prix sur ces cartes ? » n'a pas de réponse ; l'écran a été refait le 30 novembre et son lien dit « Sans prix. ». |

### À ta comptable (6)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| ⏳ SANS BANQUE, LA SUITE (ses choix du 21 décembre 2026) : CODÉ, BATTERIE UNIQUE VERTE, SUR `main` (l. 119) | Lui : envoyer à sa comptable les questions 10 et 11 (facture d'un autre montant, facture de partenaire au 471) ; limites : date d'une facture = date de dépôt. |
| ⏳ LES ACOMPTES NOTÉS AU FIL DU CHANTIER (19 décembre 2026) : SUR `main`, VAGUE 2 COMPRISE ; RESTENT UNE QUESTION À SA COMPTABLE ET DEUX DÉFA (l. 180) | Question 13 à sa comptable (avoir sur facture couverte par acomptes figés) ; Claude : la remise reliée à un règlement de facture qui ouvre les tuiles pour rien, et la note « Virement reçu : » d'une remise de chèque ; à regarder : onglet-chantier qui bascule un chantier commencé en fini. |
| ⏳ LA TVA QUI NE SE RÉCUPÈRE PAS (13 octobre 2026) : SUR `main` DEPUIS LE 14 OCTOBRE ; RESTENT TROIS QUESTIONS À SA COMPTABLE (l. 6733) | L'alcool d'un repas, le repas pris seul et le gazole non routier sont à son comptable ; la lecture d'un vrai ticket à jouer sur son espace. |
| ✅ LA FACTURE ET LE DEVIS EN RÈGLE : SUR `main` LE 6 OCTOBRE 2026 (3 octobre 2026) (l. 7438) | Une facture et un devis d'essai relus par son comptable, les plantes à 10 % plantées ; l'autoliquidation au relevé et les mentions des factures de contrat à trancher avec lui. |
| 0 novovicies. ~~La TVA au PAIEMENT~~ — **CODÉE le 16 août 2026** (l. 19624) | confirmer son régime (encaissements ou débits) auprès de sa comptable, docs/A-FAIRE.md §12 non barré ; le rapprochement bancaire est tenu à la ligne 6130 |
| **FACTURER UNE MAIRIE : CODÉ LE 22 OCTOBRE 2026, SUR `main` LE 23 OCTOBRE 2026 (batterie commune)** (l. 22613) | La phrase des retards pour un acheteur public (BCE majoré de 8 points, 40 €) est à faire confirmer par son comptable : l'article R2192-31 n'a pas été lu. |

### À coder (95)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| ⏳ LA COMPTABLE CORRIGE UNE LIGNE, ET CE QUI CHANGE APRÈS L'ARRÊT S'ÉCRIT AU SUIVANT (23 décembre 202 (l. 21) | Claude, au prochain lot de niveau 3 : remettre « 1 facture d'acompte » exact et retirer la phrase sur la RLS dans test-factures-d-acompte-chez-la-comptable-e2e.ts ; lui : essayer la correction par sa comptable, et trancher deux propositions (Ma TVA après l'arrêt, correction seulement dans un dossier arrêté). |
| ⏳ LE PAIEMENT EN PRODUCTION (21 décembre 2026) : CLÉ DE TEST POSÉE, LE RESTE À LUI (l. 81) | Claude : séparer test et réel des abonnements Stripe (aucun livemode), codes de secours qui meurent avec AUTH_SECRET, page de santé des réglages absents ; lui : clé sk_live, webhook réel, numéro de TVA de Cause (ou TVA de Cause en réglage). |
| ⏳ L'ASSISTANT COÛTE LE PLUS (22 décembre 2026) : LA MISE EN CACHE, À CODER (l. 94) | Claude, niveau 3 sur son oui : cache_control sur la consigne et le dernier outil de genererAvecOutils, et le compteur credits-ia qui doit compter la part en cache. |
| ⏳ LA FACTURE COMME LE DEVIS (17 décembre 2026) : LE GLISSÉ POUSSÉ SUR `main` ; LE LIEN DU COURRIEL E (l. 266) | Claude : le lien du courriel par Brevo (planche d'abord, décision du 20 septembre, ne pas la lui redemander) ; l'avoir range ses lignes par ordre brut au lieu de lignesParBloc. |
| LES RÈGLES DU DÉPÔT ALLÉGÉES (17 décembre 2026) (l. 280) | Claude : cinq commentaires de src/ et un de scripts/ citent encore « jamais de règle dupliquée » ; lui : le démarrage qui sert le code neuf malgré une migration échouée, et le verrou de batterie unique. |
| DEUX RESTES DU LOT OUTILLAGE DU 17 DÉCEMBRE 2026 (`docs/lot-outillage-voir-et-pages.md`) (l. 292) | Claude, outillage : capture-documents-legaux.mts finit en succès sans rien photographier ; les tableaux sans en-tête des documents. |
| L'APOSTROPHE DE SON TÉLÉPHONE DANS LES RAPPELS (17 décembre 2026) : À FAIRE (l. 374) | Claude : une seule aplatir qui ramène ’ à ', employée par les trois rappels, un cas ’ rouge d'abord. |
| ✅ UN PRIX DICTÉ FAIT CE QUE FAIT UN PRIX ÉCRIT (15 décembre 2026) : SUR `main`, BATTERIE VERTE (l. 650) | Claude : un prix à l'unité dit sans quantité ne crée pas de tarif (colonne prestations.prix_unitaire_dicte absente) ; lui : npm run verifier:chaine-dictee sur son espace. |
| ⏳ L'APPLI EST LENTE : 5 À 10 S À L'OUVERTURE, UNE DEMI-SECONDE À CHAQUE ÉCRAN (trouvé le 7 décembre (l. 836) | Claude : les préchargements (jusqu'à 11 par écran, chacun relit la session) puis Chantiers (110 allers) ; lui, plus tard : une instance toujours allumée. |
| Le rattrapage d'après fusion compte comme « du lot » ce que `main` a changé dans un fichier du lot ( (l. 886) | Claude, outillage niveau 2 : ne compter comme « du lot » que ce qui a changé dans le diff du lot, fichier par fichier. |
| COMMENCER AVANT LA FIN DU DÉLAI (8 décembre 2026) : SUR `main` LE 9 DÉCEMBRE, BATTERIE VERTE ; ÉCRAN (l. 939) | Claude : regarder enfin les écrans de l'accord (planning, page /devis/<jeton>, accueil), jamais regardés d'après le dépôt ; le refus de pose muet est corrigé depuis. |
| L'e-mail d'invitation du comptable corrigé (14 décembre 2026) : sur `main`, batterie au vert (l. 983) | Claude : l'invitation du comptable n'applique pas ouvrableParLeClient (un lien localhost partirait), refuser avant de poser l'invitation. |
| ~~GLISSER UNE LIGNE DU DEVIS~~ LIVRÉE SUR `main` LE 7 DÉCEMBRE 2026, BATTERIE VERTE (l. 1203) | Claude : reordonnerLignesPrix n'a aucun appelant dans src/ (seulement deux suites) : du code mort à retirer avec ses suites (CLAUDE.md §4 quinquies) ; le glissé lui-même est livré. |
| ⏳ CE QUE LE LOT DU COMPTE NEUF A TROUVÉ ET N'A PAS TOUCHÉ (6 décembre 2026) (l. 1417) | Claude : « Élagage » à majuscule accentuée n'est pas reconnu (le \b avant É) ; lui : l'outil calculer-chiffrage propose encore un prix tiré des paramètres par défaut, à trancher ; le panneau sans prix, planche d'abord. |
| ⏳ LA MISE EN LIGNE AUTOMATIQUE SUR SCALEWAY (4 décembre 2026) : SUR `main`, L'AMORÇAGE AUSSI ; RESTENT LES COPIES DE LA BASE (l. 1495) | Claude, avant le premier client : la copie horaire de la base (SCW-16), l'alerte d'échec (SCW-21), les copies hors de Scaleway (SCW-24 à 26) ; lui : le retour à Paris, la clé qui expire le 4 décembre 2027, et le ménage du registre plus tard. |
| ✅ LE SIRET QUI REPREND L'ENTREPRISE DU REGISTRE (4 décembre 2026) : SUR `main` LE 5 DÉCEMBRE (l. 1520) | Claude : regarder l'écran (jamais fait) et une suite navigateur avec un faux registre ; la suite base en a déjà un. |
| ⏳ FAILLES DES DÉPENDANCES (2 décembre 2026) : TROIS CORRIGÉES SUR `main`, DEUX ATTENDENT UNE VERSION MAJEURE (l. 1618) | Claude : l'empreinte des sources ne surveille que src, scripts et drizzle (un lot qui ne touche que package-lock passe pour « rien n'a bougé ») ; en attente d'une version : drizzle-kit sans @esbuild-kit, @sentry/nextjs 11, tar 8 dans appli/. |
| ⏳ L'ABONNEMENT TIENT LES CGU (1er décembre 2026) : SUR `main` ; RESTENT UNE SUITE BASE ET L'APPEL PLANIFIÉ DE LA PURGE (l. 1641) | Claude : une suite base du préavis (prevenirDesNouvellesVersions, faux Brevo), la phrase quand un SIREN déjà essayé arrête l'essai (planche d'abord) ; lui : brancher l'appel planifié de la purge ; plus tard : la hausse de prix notifiée, la vue des impayés. |
| ⏳ MES PRIX ET LE CATALOGUE DANS LA GRAMMAIRE DE MES TARIFS (30 novembre 2026) : SUR `main` ; RESTE UNE COPIE DU CHAMP DANS MES TARIFS (l. 1719) | Claude : ReglagesClient (Mes tarifs) porte encore sa propre copie du champ au trait doré, à faire passer par LignesSoignees ; lui dire la décision prise pour ses deux questions (« Retirer » au bout du titre, la ligne gardée). |
| ⏳ L'ESSAI AVEC LA CARTE (LE MODÈLE A) : BATTERIE VERTE LE 29 NOVEMBRE 2026, PART SUR `main` SANS ATT (l. 1741) | Claude : l'e-mail de rappel trois jours avant le premier prélèvement (absent), une suite navigateur de /essai avec le faux prestataire ; lui : un vrai paiement avec une clé de test Stripe ; à trancher avec lui : un SIRET tapé après la carte ne raccourcit pas l'essai. |
| ⏳ LE PLAN D'ARROSAGE : LES CORRECTIONS ET LES AJOUTS DE NOVEMBRE 2026 SONT SUR `main` ; RESTENT UN SCRIPT QUI PLANTE ET UN TUYAU NON DESSINÉ (l. 1775) | Claude : scripts/verifier-maquette-arrosage-plan.mjs cherche #pelouse polygon, absent de la planche (il plante) ; reste aussi le tuyau du té au second regard, non dessiné sur les cartes. |
| ✅ LE FEC, DEUX CAS : LES ESPÈCES (29 novembre 2026) ET L'AUTOLIQUIDATION (30 novembre 2026) CODÉES, (l. 1937) | Pas codé : les espèces gardées pour soi (compte 108), faute d'un geste pour le dire (planche d'abord) ; le logiciel de caisse trouvé en chemin est tenu à la ligne 1870. |
| ~~UN RÈGLEMENT REÇU PERD UN CHAMP CHANGÉ JUSTE AVANT UN AUTRE~~ (vu le 22 novembre 2026) **CORRIGÉ L (l. 2542) | Claude : les autres écrans qui enregistrent champ par champ n'ont pas été revus (même perte silencieuse possible sur un chantier mal couvert). |
| ⚠️ ARROSAGE : « LES PIÈCES DES RÉSEAUX » DIT PEHD Ø25 APRÈS LE CHOIX DU Ø32 (vu le 20 novembre 2026, (l. 2620) | Claude : le libellé est toujours écrit en dur, lire le diamètre de la pièce du réseau (r.pe), avec une suite qui rougit sur un réseau en Ø32 ; puis retourner les films du plan. |
| ⚠️ VISITE GUIDÉE : CE QUI RESTE À RÉPARER DANS SES ÉCRANS FIGÉS (vu le 21 novembre 2026) (l. 2700) | Claude : le script qui refait les 95 écrans d'origine n'existe pas (à réécrire sur une base neuve, son « oui ») ; l'image préchargée /images/devis-note-chez-le-client.jpg manque sur le site des planches ; les chantiers datés de juillet ; à regarder sur son espace : les crans de la liste de l'accueil. |
| SES RÉPONSES À LA GRILLE DANS LEURS CASES, PLUS DANS LE NOM DU TRAVAIL : SUR `main` SAUF LE CONTRACT (l. 3053) | Le temps « contract » reste à coder par une session (niveau 3, argent) : retirer debutsDUnLibelleEnrichi et l'effacement des réponses dans libelleClient ; 0192 est bien plus ancienne que les migrations déjà passées (0259), la condition est sans doute levée, à confirmer sur la fiche de son espace. |
| ⏳ UNE PLANCHE À REGARDER : LES OUTILS DE PAYSAGE SUR LE SITE (20 novembre 2026) (l. 3450) | Argent : le module se vend 60 € HT à l'année dans le code et dans les CGU 4 à 7, alors que sa correction du 20 novembre et le site disent 72 € ; à aligner (code et nouvelle version des CGU, sur son accord). À lui aussi : le site promet à Artisan « Vos salariés ont accès au planning » et « Vos salariés ne comptent jamais » (Artisan est un seul compte) et « L'essai ouvre tout » ; la photo CC BY ou une à lui ; la planche des dossiers (lot égaré). Hors lot : « INRAE — Ephytia » s'affiche avec un tiret. La reprise des 5xx et le déploiement en deux jobs sont faits. |
| ⏳ LA MAIN D'ŒUVRE « SUR UNE LIGNE » (9 novembre 2026) : SUR `main`, LA CROIX AUSSI ; RESTE LE FRÊNE INVENTÉ (l. 4092) | La croix est faite. Reste le frêne inventé : la consigne d'extraction ne dit toujours rien du libellé (nom savant, variété, parenthèse) ; lire d'abord sa transcription sur son espace, puis une session pose la règle et joue npm run verifier:dictee chez lui. Et « La dernière fois, pour Taille de haie… » sous la ligne de main d'œuvre, cause non cherchée. |
| LES FÉRIÉS, LE MOTIF, LES JOURS TRAVAILLÉS ET LES ZONES : CODÉS LE 6 NOVEMBRE, SUR main LE 6 NOVEMBR (l. 4821) | Une session écrit la suite navigateur des zones et de l'avertissement du férié (Jours travaillés en a une) ; les deux barèmes (MSA, accord régional) restent à vérifier sur les textes, pas joignables ici. |
| CODÉ LE 6 NOVEMBRE, SUR main LE 7 NOVEMBRE (batterie commune) : le plafond de la franchise (A et B) (l. 5057) | Aucune suite navigateur ne joue l'arrêt de la facture ni la ligne de Terminés (une session) ; à lui ou son comptable : le passage en Assujettie sans numéro de TVA, le taux des lignes du brouillon après ce passage. Le régime lu par Terminés est tenu ligne 4943. |
| FERMER UN COMPTE, ET LES FACTURES D'ABONNEMENT D'ATLAS (5 novembre 2026) (l. 5361) | L'effacement à dix ans est codé depuis (0210) et la fin de compte est tenue ligne 1677. Restent : l'artisan ne voit pas les factures de Cause dans Réglages, Abonnement (une planche), une facture refusée ne se refait pas, ATLAS_VENDEUR_TVA vide (lui) ; en septembre 2027 la facture de Cause par une plateforme agréée. |
| LES AJOUTS DU DEVIS SUR LA FACTURE : CE QUI RESTE (4 novembre 2026) (l. 5699) | La ligne de facture ne porte aucune marque de main d'œuvre, donc « dont main d'œuvre » ne suit pas du devis à la facture (session) ; deux choix à lui. |
| LE NOM DU CLIENT SUR SES ANCIENS DEVIS : CE QUI RESTE (3 novembre 2026) (l. 5722) | La fusion des lectures prend encore le nom lu par l'IA avant celui du texte ; à corriger (session), le PDF Sanchez attendu de lui. |
| SUPPRIMER UN CLIENT : CE QUI RESTE (1er novembre 2026) (l. 5738) | Retirer les vingt-six anciens liens à une colonne après la validation E10 (session), et vérifier sur son espace qu'un client supprimé quitte la liste (lui). |
| L'ASSISTANT JOINT LES DOCUMENTS : CE QUI RESTE (27 octobre 2026) (l. 5761) | Les pièces jointes du fil se perdent au rechargement (aucune colonne pieces), à coder ; la citation des clés par le vrai modèle à regarder sur son espace. |
| ⏳ L'APPLI SOIGNÉE, ÉCRAN PAR ÉCRAN (25 octobre 2026) : EN GRANDE PARTIE CODÉE ; RESTE UNE LISTE DE DÉFAUTS (l. 5766) | Restent à coder les Fondations, le montant coupé de l'écran Prix, les gardes des planches PRETES et du focus, la phrase cassée de la feuille de pièce, le libellé doublé de la haie et les autres points non barrés ; session, quelques choix à lui. |
| IMPORTER UN TABLEAU DE DEVIS ET FACTURES : SUR `main` LE 29 OCTOBRE 2026 (l. 5887) | Le .xls reste refusé faute de bibliothèque, et l'écran « Dix ans » de la planche n'est pas codé ; session. |
| `mesurer-porte-accueil-vide.mts` NE SAIT PLUS S'EFFACER (25 octobre 2026) (l. 5911) | Le script efface toujours son compte de mesure sous atlas_app, refusé depuis 0147 ; le faire effacer par le propriétaire avec le contexte (session). |
| ⏳ POUR MON COMPTABLE SOIGNÉ (26 octobre 2026) : 0150 SUR `main` ; RESTE À VALIDER SA CONTRAINTE (l. 5941) | Valider la contrainte de 0150 sur sa base par une migration à part (session), la lecture du total d'une facture hors d'Atlas à jouer sur son espace (lui). |
| ⏳ POUR MON COMPTABLE : SES CHOIX DU 23 OCTOBRE 2026 SONT SUR `main` (0142 À 0146) ; RESTENT QUELQUES POINTS (l. 5969) | Restent l'attente fixe de test-tva-au-paiement, le refus du PDF des véhicules et de l'attestation (à lui de trancher), les fichiers non suivis dans le calcul du niveau, les soldes et l'effacement à dix ans ; session et lui. |
| ⏳ ARROSAGE : LE TUBE DE CHAQUE ARTISAN — son oui du 16 octobre 2026, planche à faire (l. 6267) | Le tube propre à chaque artisan n'est pas codé (le catalogue renvoie à TODO.md) ; planche puis code, session. |
| ⏳ ARROSAGE : PLUS DE PLAFOND DE VITESSE, LA PRESSION AU BOUT DÉCIDE — sa décision du 16 octobre 2026 (l. 6404) | La règle d'arrosage écrit encore le critère de vitesse que le code a retiré, et le seau et le manomètre ne se demandent pas au compteur (session) ; la buse n° 5 à lui. |
| 🔜 L'OUTIL DE COMPARAISON AVEC MAIN SE TROMPE SUR CE PC (11 octobre 2026) (l. 6762) | Le témoin emprunte toujours le node_modules de la racine sans le renouveler, test-recherche-client vise 127.0.0.1:3000 en dur, la gravité se lit au nom d'un script ; session. |
| ⏳ LA DOUBLE VÉRIFICATION (7 octobre 2026) : SUR `main` (0125) ; RESTENT LA RÉGÉNÉRATION DES CODES DE SECOURS ET L'E-MAIL D'AVIS (l. 7362) | Régénérer les codes de secours et l'e-mail d'avis à coder (session) ; « tout perdu » et la correction de QUESTIONS §25 à décider avec lui. |
| ✅ SUR ORDINATEUR : CODÉ LE 3 OCTOBRE 2026 (`ARCHITECTURE.md` §447) (l. 7552) | La coque iPhone n'ouvre pas l'adresse hébergée (pas de server.url) et doit masquer l'abonnement avant l'App Store ; session. |
| ✅ RAPPELS PAR RÔLE ET ORGANIGRAMME : SUR `main` LE 28 SEPTEMBRE 2026 (l. 7739) | Retirer une personne du milieu de la liste : les équipes se lisent par rang, aucune colonne retire_le ; lot à part (session). |
| 🔜 LES DATES DU MOIS, VALIDÉES PAR LE CLIENT : SUR `main` LE 27 SEPTEMBRE 2026 (l. 7758) | Un contrat dans le jeu de démonstration et le rappel du 20 à coder, le trait pointillé s'il le veut, la notification au patron à trancher par lui, l'envoi réel à essayer chez lui. |
| 🔜 CONTRAT D'ENTRETIEN : LOTS 1 ET 2 SUR `main` (26 et 27 septembre 2026) (l. 7793) | Lot 3 : aucune facture mensuelle ne se crée (formule A), la carte d'état sur la fiche client, les passages regroupés ; le message modifiable à lui demander. |
| ⏳ « DERNIER DEVIS » CHANGE LES PRIX SANS LE DIRE (26 septembre 2026) : SUR `main` ; RESTE LE DEVIS EXPIRÉ REPRIS (l. 7935) | « Reprendre le devis » sur un devis expiré n'a pas la bande « Votre grille a changé » (pas regardé à l'écran ici) ; session. |
| PRÉVENIR QUAND UNE ADRESSE DE LA FICHE MEURT (22 septembre 2026) (l. 8381) | Aucun contrôle ne surveille les adresses de la loi de la fiche (MSA) ; un workflow à écrire (session). |
| LE GARDE-FOU DES TIRETS NE VOIT PAS CE QUI PASSE PAR LE TERMINAL (23 septembre 2026) (l. 8391) | Le garde-fou des tirets ne lit toujours pas les commandes du terminal ; session. |
| ⏳ « Trop d'essais depuis cet appareil » ment encore à la CRÉATION DE COMPTE (l. 8809) | Nous : le refus de la création de compte dit encore « depuis cet appareil » sur un seuil compté par adresse IP seule ; corriger le libellé, et trancher s'il faut rendre la place d'une création réussie |
| LES AUTRES ÉCRANS D'ARGENT N'ONT PAS ENCORE L'ENVELOPPE DE LA PANNE DE BASE (l. 9404) | Nous : l'émission d'une facture, l'envoi d'un devis, les avoirs et les acomptes du brouillon laissent encore sortir l'exception sur une panne de base ; seuls la création de compte et Ma TVA la rendent en valeur ; lui dit si cela vaut un lot |
| ~~LA FACTURE : « 2,50 », L'UNITÉ, « REM. % », « u » PAR DÉFAUT~~ — CODÉ ET ÉPROUVÉ LE 15 SEPTEMBRE 2 (l. 9465) | Nous : écrire la suite navigateur qui tape « 2,50 » et « ml » sur une ligne de facture, vue rouge d'abord ; le PDF du devis sans unité n'est pas reproduit et attend sa capture |
| ⏳ Le seuil de rayon se règle sur des mesures, pas sur une intuition (l. 9614) | Nous : chronométrer un niveau 2 ciblé, puis régler RAYON_MAXIMAL_DU_NIVEAU_2, toujours à sa valeur de départ (10) |
| ⏳ LE LANCEUR NE VOIT PAS UNE SESSION OUVERTE DEPUIS L'ÉDITEUR (11 septembre 2026) (l. 10305) | Nous : ouvrir-session ne tient un dossier pour pris que par son propre jeton ; une session ouverte depuis VS Code ou par un claude tapé à la main reste invisible |
| ⚠️ CINQ NUMÉROS D'`ARCHITECTURE.md` SONT PRIS DEUX FOIS (constaté le 11 sept. 2026) (l. 10457) | Nous, d'un coup, en relisant chaque renvoi : §134, §135, §136, §164, §165 sont toujours doubles, et §364 et §639 le sont devenus |
| ⏳ LE VERROU DE LA BATTERIE IGNORE LES ATELIERS (9 septembre 2026) (l. 10835) | Nous : le verrou est un seul fichier par dossier, pas par atelier, et garde-batterie lit le verrou du dossier de la session au lieu du dossier visé par l'écriture |
| ⏳ RETIRER LA MOITIÉ DEVENUE REDONDANTE DES RÈGLES `?de=` (9 septembre 2026) (l. 10945) | Nous : retirer retourDepuisLePlanning (export, facture), la branche planning de retourDuDevis et le ?de= de retourFicheClient, le journal du retour tenant depuis septembre |
| ✅ FAIT LE 9 SEPTEMBRE 2026 — Atlas dit qui il a reconnu (proposition C) (l. 11250) | Nous : vérifier que la reconnaissance joue sur /chantiers/[id]/coordonnees quand un client y est saisi pour la première fois (elle se tait si depart) ; les homonymes sans coordonnée, à lui s'il les rencontre |
| 🧹 `tsconfig.json` GROSSIT D'UNE LIGNE PAR ATELIER — à replier en un motif (l. 11394) | replier les lignes .next-* de include en un motif |
| ⏳ LA FICHE D'INTERVENTION DU SALARIÉ (8 septembre 2026) : CODÉE ; AUCUNE SUITE OÙ UN SALARIÉ ÉCRIT SON RETOUR (l. 11601) | aucune suite navigateur où un salarié écrit un retour : la suite se connecte en patron |
| ✅ ~~UNE RÉPONSE ATTENDUE — le texte secondaire est-il assez gros ?~~ — **OUI, le 6 septembre 2026** (l. 11911) | passer le texte secondaire au gris lisible hors Réglages, écran par écran |
| GÉNÉRALISER LE CONTRÔLE DES COULEURS EN CLAIR (5 sept. 2026) (l. 12278) | test-aucune-couleur-en-clair tient encore une liste SURVEILLES écrite à la main, 31 fichiers de src/app portent du #hex ou du rgba |
| À DÉCIDER : la chaîne `verifier:maquette` n'est jouée par PERSONNE (5 sept. 2026) (l. 12315) | la chaîne verifier:maquette n est appelée par rien |
| LES SUITES NAVIGATEUR EN PARALLÈLE — à faire LA NUIT, sa décision du 5 septembre 2026 (l. 12390) | les suites navigateur tournent encore une à une ; l obstacle du port est levé |
| `docs/maquettes/index.html` PORTE UN BLOC ORPHELIN (4 sept. 2026) (l. 12679) | retirer le span orphelin après la planche 91 |
| ⏳ LE PLANNING GARDE LES JOURS PASSÉS (31 août 2026) : FAIT ; RESTE UN CALCUL EN DOUBLE AVEC `useOccupation` (l. 13675) | PlanningClient recalcule parCreneau, absentesParCreneau, occupationDe, nomEquipe que porte useOccupation |
| Ce que le lot de clôture du 30 août 2026 laisse ouvert (l. 13875) | en-tête : se garde tant que 13945 reste |
| Ce que l'audit du 29 août 2026 laisse ouvert (l. 13955) | en-tête : se garde tant que 13977, 13999 et 14026 restent |
| 2. Ce que l'effacement d'un client oublie (l. 13977) | le compte rendu d entretien reste avec le nom figé et un jeton sans échéance ; les PDF de devis supprimés ne vont pas en file de purge ; les jetons des envois de facture restent ; la photo d un ticket retiré ne va jamais en file ; le contrôle qui balaie jetons et clés reste à écrire |
| 3. L'export d'un client se dit exhaustif, ne l'est pas, et aucun écran ne l'appelle (l. 13999) | exporterClient ne rend que le client et ses chantiers (ni passages, factures, paiements, envois, diagnostics) et aucun écran ne l appelle |
| 5. Défense en profondeur, quand il y aura le temps (l. 14026) | entreprises sans RLS ; CSP script-src unsafe-inline ; src/middleware.ts à renommer en proxy (Next 16.4.6) |
| Une écriture refusée pendant un gel ne dit rien de compréhensible (27 août 2026) (l. 14067) | le gel pose default_transaction_read_only sur le rôle ; withEntreprise ne traduit le 25006 que dans sa propre branche de lecture seule, ailleurs le message du moteur remonte |
| Huit numéros de paragraphe en double dans `ARCHITECTURE.md` (l. 14490) | une session, lot seul un soir calme : renuméroter les huit paragraphes en double (idiome bis/ter) et leurs renvois, puis raccourcir DOUBLONS_CONNUS |
| Renommer `equipes` en `salaries` — la dette du lot du 26 août (l. 14533) | une session, lot seul (niveau 3, batterie avant et après sur son oui) : renommer la table equipes, ses contraintes et ses colonnes equipe_id en salaries |
| ⏳ Le même piège de bouton radio dort sur le choix des tarifs ambigus (l. 14641) | une session : rendre le choix du tarif ambigu décochable (un onClick qui vide tarifChoisi), après avoir vérifié que « aucun tarif retenu » tient pour le bouton qui applique le prix |
| L'agent : ce qu'il ne sait pas encore faire (l. 15011) | une session : deux gestes manquent à l'assistant (lancer un plan d'arrosage, créer un client sans chantier) ; unifier nom, motCle et question dans les schémas des outils au lieu des alias |
| Un commercial doit LIRE les tarifs sans pouvoir les changer (l. 15202) | une session, planche d'abord puis code sur son choix : /reglages/tarifs et /reglages/prix lisibles sans être modifiables pour le commercial (aujourd'hui fermés en lecture) |
| Le mode d'emploi de l'assistant : le tenir vivant (l. 15270) | une session : « Appuyez à nouveau pour arrêter » alors que le micro est remplacé par Jeter et Envoyer pendant la dictée ; ?saisie=manuelle qu'aucun lien ne produit (code mort probable) ; gestes manquants (retirer une ligne de travaux supplémentaires, retrouver un diagnostic passé). Faits : mot de passe oublié, fiche de l'avoir |
| Les suites qui lisent l'heure doivent lire CELLE DU SERVEUR (26 août 2026) (l. 15426) | une session : balayer les suites qui calculent « aujourd'hui » en UTC et les passer à jourIso (25 suites portent encore toISOString en date, pas toutes pour aujourd'hui : mesurer d'abord) |
| Défense en profondeur (l. 15755) | à lui proposer avant le premier artisan, puis une session : aucun journal d'audit (connexions réussies, changements de rôle, exports, effacements) et la table users sans RLS ; M12 fait, le condensat fermé depuis 0064 |
| ⚠ La planche 90 a DÉRIVÉ de l'écran « Terminés » qu'elle référence (23 août 2026) (l. 16283) | une session : retirer de page.tsx « la planche reste la référence » (une planche se pose désormais sur l'écran figé, CLAUDE.md §3 bis), ou remettre la planche 90 à niveau |
| ~~La fiche client allégée~~ — **TRANCHÉE ET CODÉE le 20 août 2026** (l. 17164) | photos de chantier : ni compression à l'envoi ni effacement à deux ans (sa décision du 17 août, appli/clients-recherche.html), à coder par une session ; et à lui : le reste dû revient-il sur la fiche client |
| 0 quatervicies. Des suites navigateur tombent en batterie et passent seules (l. 19807) | Une suite lance encore son propre serveur de développement en batterie avec une limite de 180 s ; le sujet général des rouges qui tombent en batterie reste ouvert. |
| 0 quatervicies. Les réglages : les dix rubriques sont codées ; les coûts de chiffrage n'ont pas d'écran (l. 20470) | Les coûts de chiffrage (parametres_chiffrage) n'ont aucun écran et nourrissent l'outil de prix de l'assistant avec des valeurs par défaut ; restent aussi « Votre entreprise » en repli à l'export et la famille des tarifs. |
| 0 octies. Les actions principales encore dessinées à la main (l. 21212) | Deux écrans peignent encore leur action principale à la main au lieu de PrimaryButton (la forme est juste, le doublon reste). |
| 0 quaterdecies. Deux maquettes `/design` décrivent un écran supprimé (l. 21305) | Deux maquettes /design décrivent un écran supprimé et le hub garde un lien mort vers /chantiers/1/photos : à retirer (pas de code mort). |
| 0. Le banc d'essai tient debout — ~~à faire~~ **fait le 9 août 2026** (l. 21619) | Le banc d'essai de la CI se bâtit à neuf : le passage d'une base habitée à la version neuve, le PDF et la dictée n'y sont pas mesurés. |
| 0 bis. L'agent qui apprend — LA SUITE, demandée explicitement (l. 22046) | Sa demande explicite du 6 août : l'entretien de départ, l'écart devis/facture, les photos liées au seul chantier et le ratio des techniques ne sont pas faits. |
| ⏳ CE QUI RESTE DE L'ANCIENNE LISTE « TERMINÉ » (octobre 2026) (l. 22526) | À garder seulement tant que des puces ouvertes restent dessous (PDF reproductible, pièces importées, phrase des retards, sécurité auth(), outillage). |
| [ ] **Rendre la composition d'un PDF reproductible.** `pdf-lib` grave l'instant (l. 22594) | Le moteur PDF commun ne fixe pas la date de création, si bien que deux compositions du même document diffèrent et que le test doit geler l'horloge. |
| **IMPORTER SON ANCIENNE APPLI** : codé le 22 octobre 2026, sur `main`. Décidé sans lui, et dit dans `docs/importer-devis-factures.md` : les  (l. 22604) | « Tout télécharger » liste les pièces importées mais ne les met pas dans le dossier (elles tombent dans « A lire.txt ») ; le zip de 1 Go sur iPhone et la lecture d'un scan par l'IA restent à éprouver chez lui. |
| **SÉCURITÉ, reste du 23 octobre : huit lectures d’`auth()` ne passent pas par `getCurrentCtx`** (`Ga (l. 22616) | Huit lectures de session (garde des étapes du compte, charte, documents légaux, vérification de l'adresse) passent par auth() sans lire la coupure ni la fermeture ; les noms GardeDocumentsLegaux et GardeVerificationEmail sont devenus src/server/garde-etapes-du-compte.ts. |
| **OUTILLAGE : `verifier-ce-qui-a-bouge.ts` ne sait pas rattraper un verdict de niveau 2** (trouvé le (l. 22617) | Un rouge « Écrans atteints (…) » du niveau 2 devient une étape inconnue de verifier-ce-qui-a-bouge, qui renvoie alors à la batterie entière. |

### Défauts connus, pas encore corrigés (43)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| ⏳ « TOUT TÉLÉCHARGER » NE REMPLACE PLUS L'APPLI (24 décembre 2026) : SUR `main`, BATTERIE VERTE ; À ESSAYER PAR LUI (l. 9) | Claude : scripts/capture-facture.mts lit encore l'attribut download d'un lien devenu bouton ; lui : essayer « Tout télécharger » dans l'appli installée et « Télécharger mes données » sur une grosse entreprise. |
| ⏳ « PAS ENCORE PAYÉ » (23 décembre 2026) : SUR `main`, BATTERIE VERTE, À ESSAYER PAR LUI (l. 33) | Limites : une facture autoliquidée se note au jour du paiement, un paiement noté par erreur ne se défait pas sans rejet de la comptable, Ma TVA déduit à la date de facture même pour une prestation payée plus tard ; à lui d'essayer. |
| ⏳ LE MÊME TICKET DEUX FOIS, ET « PAYÉ PAR » OBLIGATOIRE (22 décembre 2026) : SUR `main`, BATTERIE VE (l. 41) | Aucun écran ne supprime ni ne corrige un achat ordinaire (supprimerAchatAction sans appelant) : planche à lui proposer ; plus les limites du doublon (deux dates, même total à deux jours) ; à lui d'essayer « En double ? ». |
| ⏳ LE DOSSIER COMPTABLE SE REMPLIT SANS BANQUE (sa règle du 20 décembre 2026) : CODÉ, BATTERIE UNIQUE (l. 151) | Limites : banque déliée (retrait compté avec l'achat au relevé), lien rejeté puis relié après l'arrêt (pas éprouvé), transition ; et les copies de « const caler » dans sept planches, qui partent si l'une est redessinée. |
| ⏳ L'ACOMPTE SE COCHE QUAND IL EST REÇU (19 décembre 2026) : BATTERIE VERTE, SUR `main` (20 décembre (l. 200) | Avec un avoir, le solde noté laisse l'interrupteur éteint (estAcquittee sans les avoirs) ; dette : « le devis qui fait foi » recopié hors de devis.ts. |
| LA LECTURE DU JPEG CORRIGÉE DANS LA BIBLIOTHÈQUE : `pdf-lib` EST SA REPRISE MAINTENUE (17 décembre 2 (l. 299) | Ouverts : le poids des PDF (setFont à chaque drawText), le texte sous la signature mesuré avant surLePapier, refusDuPdfDepose qui compte les pages hors de son try. |
| ✅ AVANT L'ENVOI, TOUTE LIGNE DE LA FACTURE SE RETIRE ET SON PRIX SE CHANGE (17 décembre 2026) : SUR (l. 356) | « dont main d'œuvre » ne suit pas une ligne de main d'œuvre retirée (aucun drapeau sur lignes_facture, une migration) ; la visite guidée fige encore la facture d'avant, à refaire sur son oui. |
| ✅ LE FOND, SUR QUELLES PAGES (16 décembre 2026) : SUR `main`, BATTERIE VERTE SAUF UN ROUGE DE `main` (l. 623) | Claude : la franchise et Mon année comptent une facture importée encore à ranger (aucun filtre de statut) ; instrumentation.ts à la racine (Sentry serveur peut-être muet en production) ; le niveau qui ne voit pas les photos de public/ nommées à l'exécution ; la CI de test-toucher-une-notification. |
| ⏳ LA PAGE DES OUTILS DU SITE DE VENTE FAIT TOMBER LA PUBLICATION, AU HASARD (relevé le 15 décembre 2 (l. 710) | Claude, outillage : rendre les mesures au temps de appli/vente/outils.html indépendantes de la vitesse de la machine de GitHub ; en attendant, relancer les étapes tombées. |
| ⏳ VU PENDANT LES BATTERIES DU LOGO (10 décembre 2026) ET DE L'APPRENTIE (11 décembre 2026) (l. 773) | test-connexion-service-en-panne-e2e arrête PostgreSQL pour toute la machine : deux mesures en même temps sur un poste ne sont pas sûres (cause de l'arrêt non établie) ; le reste est réglé. |
| ⏳ UN DEVIS, UN LOGO ET UN TICKET EN PDF (8 décembre 2026) : sur `main` le 9 décembre, batterie verte (l. 804) | Claude : un fichier de plus de 15 Mo tombe sur une erreur opaque (refus au téléphone à poser) ; le croquis d'arrosage (à décider avec lui) et le fond du croquis de la fiche de sécurité restent fermés au PDF. |
| ⏳ CE QUI SE RETOUCHE APRÈS UN ARRÊT (trouvé le 15 décembre 2026) : le règlement retiré, TRANCHÉ PAR (l. 1024) | Deux réserves : la TVA d'une annulation avec un avoir d'un autre taux émis entre l'arrêt et le retrait (pas vérifié), et une écriture commencée avant l'arrêt et validée après ses lectures (fenêtre de secondes) ; racine : une table d'appartenance. |
| ⏳ LA MISE EN FORME D'UNE LIGNE, COMME WORD : SUR `main` LE 9 DÉCEMBRE 2026, BATTERIE VERTE ; RESTE À (l. 1103) | Claude : Vert pin et Bordeaux sont des couleurs écrites, leur contraste sur Nuit et Sylve à regarder ; lui : le bandeau au-dessus du clavier sur son iPhone. |
| ~~LA FRANCHISE DE TVA : LA A~~ LIVRÉE LE 7 DÉCEMBRE 2026, BATTERIE VERTE (l. 1399) | Restes d'argent : le « prévu TTC » de Terminés compte encore la TVA d'un devis d'avant la franchise ; une facture en sous-traitance d'avant ; un contrat signé à 20 % facturé au HT (à lui) ; les factures déjà parties à 20 % (avoir, à son comptable). |
| ⏳ LE LOGICIEL DE CAISSE (30 novembre 2026) : FAIT ET SIGNÉ ; RESTE L'ANNÉE SANS PAIEMENT SUIVANT, QUI NE SE CLÔT PAS (l. 1870) | Les quatre points sont faits et le volet 1 signé ; reste qu'une année sans paiement après elle ne se clôt qu'au paiement suivant (aucune tâche ne la clôt). Le reste du titre ment. |
| LES FAILLES DES DÉPENDANCES : RIEN D'ATTEIGNABLE, DEUX CHOSES À SURVEILLER (18 novembre 2026) (l. 3169) | Une session surveille : prendre picomatch corrigé quand il sort, et retirer la dérogation de package.json quand next-auth accepte @simplewebauthn 13 ; Face ID reste à essayer sur son téléphone (lui). |
| ⚠️ `test-double-verification-db` ROUGIT PAR HASARD À LA LIMITE DES 30 SECONDES (vu le 16 novembre 20 (l. 4272) | Une session corrige la suite, test rouge d'abord : activer calcule toujours le code de la tranche précédente, refusé si la limite des 30 secondes tombe entre le calcul et la vérification. |
| CODÉ LE 6 NOVEMBRE, SUR main LE 6 NOVEMBRE (batterie commune) : la mention de la franchise bascule s (l. 4754) | Codé et sur main. Reste : l'écran Conditions dit « la franchise de l'article 293 B » et le dira encore après le 1er janvier 2027, quand les pièces écriront L. 233-3 (une session, niveau 1) ; la confirmation du comptable est tenue par docs/A-FAIRE.md §18. |
| ~~⏳ À CHOISIR PAR LUI (5 novembre 2026) : cinq planches, A ou B~~ TRANCHÉ LE 6 NOVEMBRE : HIVERNAGE (l. 4862) | Deux trouvailles toujours vraies : « Ma TVA à déclarer » s'affiche sur Terminés sans regarder le régime, donc en franchise aussi (à regarder à l'écran) ; rien ne charge les fiches phyto dans son espace ni en production (importer-fiches-phyto.ts n'est lancé qu'en vérification par la CI). Les décisions et planches sont tranchées ; les autres constats sont réglés. |
| LA FACTURE D'UN CLIENT SUPPRIMÉ : CE QUI RESTE (4 novembre 2026) (l. 5690) | Renvoyer la facture d'un client supprimé ne passe toujours que par un client présent (session), et l'adresse partie reste à lui dire. |
| ARROSAGE : LES PLANCHES DES 21 ET 22 OCTOBRE, CODÉES ET SUR `main` (l. 6134) | test-reste-equipes-e2e rouge sans cause trouvée (session), la lecture de sa photo à jouer sur son espace (lui). |
| 🔜 UNE PAGE OUVERTE AVANT UNE BASCULE RESTE VIEILLIE — 17 octobre 2026 (l. 6289) | Un remède commun au refus d'une page vieillie reste à concevoir (session). |
| ⏳ ARROSAGE : CE QUE LA CORRECTION DE LA PRESSION DE CHOIX LAISSE OUVERT — 16 octobre 2026 (l. 6301) | Débits jusqu'à 5 % sous le réel et coût du calcul à chaque frappe, à regarder par nous. |
| ✅ LES DEVIS EXPIRÉS : SUR `main` LE 8 OCTOBRE 2026 (8 octobre 2026) (l. 7320) | L'écran du devis parti dit encore « Le client choisit sa date » quand le lien ne montre qu'un jour posé par lui ; session. |
| ⚠️ « + AJOUTER UNE LIGNE » ÉCRIT ENCORE LA LIGNE VIDE SUR LA FEUILLE (29 septembre 2026) (l. 7646) | « + Ajouter une ligne » écrit toujours une ligne vide en base ; la faire vivre dans l'écran jusqu'au premier mot, lot de niveau 3 (session). |
| FAIT : MA TVA À LA CALCULETTE, SUR `main` (25 septembre 2026) (l. 8180) | Aux encaissements, un avoir émis après un acompte déplace les parts par taux de cet acompte déjà déclaré ; session, niveau 3. |
| LE GESTE « RETOUR » DU NAVIGATEUR SUR LA FICHE CLIENT PERD LA SAISIE (22 septembre 2026) (l. 8242) | Le geste retour du navigateur sur la fiche client en page perd encore la saisie ; session. |
| ⏳ LES PLANCHES ARCHIVÉES GARDENT LEURS POINTS, ET LEURS GÉNÉRATEURS AUSSI (23 septembre 2026) (l. 8436) | Sept générateurs écrivent encore des points dans leurs planches : à corriger quand l'une repart chez lui (session). |
| LES SUITES NAVIGATEUR TRAVERSENT LA RLS — ce qu'elles ne peuvent pas mesurer (l. 8923) | Nous : les suites navigateur tournent sous postgres et traversent la RLS ; un second serveur sous atlas_app reste à peser (deux ports, deux constructions) ; la compensation est écrite dans CLAUDE.md §5 |
| ⏳ UN RETOUR SERT L'ÉCRAN DEPUIS LA RÉSERVE — mesuré le 9 septembre 2026 (l. 10970) | Nous, seulement s'il signale un écran qui ment au retour : un retour sert la réserve de Next ; vérifier que chaque action revalide l'écran d'où l'on vient |
| ROUGE : `verifier-maquette-logo.mjs` fait planter la page (5 sept. 2026) (l. 12349) | verifier-maquette-logo.mjs reste hors chaîne, défaut non repris |
| `test-aucun-texte-coupe-e2e` EST ROUGE SUR `main` — pas un lot (1ᵉʳ sept. 2026) (l. 13019) | la suite attend un devis non envoyé que le seed ne pose pas : verte en batterie, rouge jouée seule |
| Cinq suites tombent le dernier jour du mois (31 août 2026) (l. 13494) | rejouer les cinq suites le 31 décembre ; deux n ont aucune date à elles |
| ⚠ Les deux suites du veilleur rougissent quand un `next build` traîne — DIAGNOSTIQUÉ, non corrigé (2 (l. 14182) | une session, lot à part : donner au veilleur un motif détournable pour sa recherche de « next build » (comme ATLAS_TEMOIN_ECHEC et ATLAS_MOTIF_SERVEUR), ou la borner à son groupe ; tant que non, ses deux suites rougissent dès qu'un next build tourne sur la machine |
| ⚠ L'effacement d'un client ne balaie pas tout le fil de l'assistant (l. 14907) | lui faire trancher, puis une session code : l'effacement d'un client cherche-t-il aussi son nom dans le texte des messages de l'assistant ? Aujourd'hui seuls ceux attachés à ses chantiers partent |
| ⚠ Une proposition ne revient pas après un rechargement (l. 14989) | une session : relier une proposition à son message (propositions_ia.message_id et utilisateur_id, migration) pour que les cases reviennent après un rechargement |
| Mode nuit : ce que le lot du 22 août ne couvre PAS (22 août 2026) (l. 16084) | une session : aucune suite ne rejoue en Nuit la pastille à deux équipes ni les feuilles ouvertes au doigt ; test-aucune-couleur-en-clair.ts ne lit qu'une liste d'écrans |
| ⏳ « L'application est lente » — 20 août 2026 au soir : ce n'est PAS le produit (l. 17334) | pourquoi le veilleur meurt reste inconnu et rien n'écrit sa trace d'agonie ; une session peut poser le trap ; le mode lent pendant la construction est remplacé depuis le 31 août (relais-version-batie.mjs) |
| À surveiller — non reproduit (l. 17484) | en-tête de section : ne reste dessous que l'entrée 17526 |
| `test-devis-doublon-e2e.ts` est tombé une fois, et une seule — 18 août (l. 17526) | la suite emprunte encore le tarif « Dépose carrelage » du jeu commun au lieu de semer le sien ; une session, si elle retombe |
| 0 triquadragies bis. `test-fiche-chantier-e2e` tombe SOUS CHARGE, comme les autres (l. 18632) | « Cocher tient » attend 900 ms fixes puis lit la base une seule fois ; relire en boucle, par la session qui touche cette fiche |
| 0 triquadragies. `test-facture-impayee-e2e` tombe SOUS CHARGE, pas seule (l. 18654) | « J'ai vu » (ex « Plus tard ») attend 800 ms fixes puis lit la base une fois ; relire en boucle |
| 0 trigies sexies. Deux suites navigateur rougissent encore sous charge — **CONSTATÉ le 24 août 2 (l. 19091) | test-tva-au-paiement attend encore l'écran par waitForFunction, test-periodicite-tva recharge trois fois ; test-planning-vers-facture (relevé de TVA) rouge sur main le 31 août, état actuel pas vérifié ici ; relire la base en boucle |

### Pansements assumés encore dans `src/` (4)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| ⏳ DOUBLONS ET RUSTINES DANS TOUTE L'APPLI (16 décembre 2026) : CONTRÔLE POSÉ, VAGUES 1 ET 2 (ARGENT) (l. 510) | Claude : le cas 5 (lecteurs d'un montant et d'un taux), qui retire le pansement de montantSaisi ; puis sécurité, dates, textes, imports et les homonymes. |
| ⚠️ LA BARRE DU BAS FIGÉE SUR LES PLANCHES (23 novembre 2026) : LA RACINE EST CORRIGÉE LE 16 DÉCEMBRE ; RESTE LE PANSEMENT DE LA PLANCHE « CH (l. 2249) | Claude : la racine est corrigée dans l'outil partagé (styleDeLaRacine, 16 décembre), mais la planche Changer de formule garde son pansement assumé, à retirer ; et les planches figées avant se recomposent. |
| ⏳ ARROSAGE : CE QUE LE LOT DES SORTIES DU GOUTTE-À-GOUTTE LAISSE OUVERT (21 octobre 2026) (l. 6186) | Le pansement de pieces.ts reste tant que test-regles-du-patron.ts passe les sorties du calcul, et seul le patron réécrit cette suite ; à lui. |
| ⏳ ARROSAGE : L'ÉCRAN DU PLAN EST CODÉ (18 octobre 2026), voici ce qui reste (l. 6226) | Les img de l'arrosage portent leur pansement assumé, le passage en pointillés mesuré n'est pas codé (session), les photos de sa nourrice attendues (lui). |

### Pas vérifiable ici (la production, ton téléphone, un compte extérieur) (9)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| ⏳ LA PHOTO D'UN DEVIS PEUT POSER L'IDENTITÉ D'UNE AUTRE ENTREPRISE SUR LES SIENS (16 décembre 2026) (l. 589) | Lui : regarder sur son écran des conditions si une ancienne photo a déjà écrit l'IBAN ou l'adresse d'un autre ; la lecture avec Claude, à rejouer sur son espace. |
| ⏳ SA PANNE SUR L'IPHONE : À SURVEILLER, LA CAUSE N'EST PAS CONNUE (6 décembre 2026) (l. 1441) | Si la page anglaise revient sur son iPhone : sa capture du bloc « Détail », puis la racine avec un test rouge. |
| LE PORT QUE LE RELAIS PERD — UNE HYPOTHÈSE À TRANCHER À LA RÉCIDIVE (13 septembre 2026) (l. 10095) | Lui, sur son espace : l'hypothèse du port détecté se tranche à la récidive ; aucune perte notée dans le dépôt depuis le 13 septembre ; l'entrée du 31 août (ligne 13812) porte le même sujet |
| POURQUOI LE RELAIS PERD SON PORT 3000 — inexpliqué (31 août 2026) (l. 13812) | inexpliqué ; se lit sur son espace |
| 5. IA — ce qui n'a pas pu être éprouvé ici (l. 13945) | à jouer sur son espace : npm run verifier:ia et une dictée réelle |
| ⏳ POURQUOI la construction du démarrage tombe sur le verrou — TOUJOURS non reproduit (l. 16785) | à la prochaine plainte sur son espace : lire « verrou tenu par » dans le témoin d'échec avant toute hypothèse ; aucune occurrence écrite depuis le 21 août |
| ⏳ « Les belles phrases » ne sont pas encore prouvées — 20 août 2026 (l. 17237) | jouer npm run verifier:dictee sur son espace (ses clés) ou depuis une session qui atteint l'IA ; aucune trace d'un vert dans le dépôt |
| 0 duodetricies bis. La dernière semaine du planning déborde de onze pixels sous la barre (l. 19960) | Mesurer à l'écran si la dernière semaine du planning déborde encore sous la barre : le planning a été refait plusieurs fois depuis. |
| 6. Rien ne mène le patron d'un écran au suivant (l. 22516) | Trop vague pour se vérifier dans le code : à regarder à l'écran, parcours par parcours. |

### À toi de dire : les vieux essais sans trace (je les supprime ?) (47)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| ⏳ LE TICKET COUPÉ, PUIS LE GRAND TICKET (22 décembre 2026) : SUR `main`, BATTERIE VERTE, À ESSAYER P (l. 51) | Lui : rescanner son ticket puis un vrai grand ticket sur app.cause.fr ; à étudier à part : OpenAI a lu 5 880 € au lieu de 5 580 € sur une facture scannée de basse qualité. |
| ⏳ LA MÊME CHOSE POUR LA FACTURE (22 décembre 2026) : SUR `main`, BATTERIE VERTE, À REGARDER SUR SON (l. 63) | Lui : régler l'allure de sa facture sur son iPhone avec une vraie photo. |
| ⏳ UNE REQUÊTE À LA FOIS SUR UNE CONNEXION (sa réponse du 21 décembre 2026) : SUR `main`, BATTERIE VE (l. 72) | Lui (ou la fiche de son espace) : le journal ne doit plus dire « already executing a query » en ouvrant l'import. |
| ⏳ LE SCAN AUTOMATIQUE DU TICKET (ses demandes des 20 et 21 décembre 2026) : CODÉ, BATTERIE UNIQUE VE (l. 166) | Lui : l'essayer sur son iPhone depuis l'icône, et vérifier le crédit Anthropic de la production ; limite connue : un ticket plus de quatre fois plus long que large reste sur « Plus près ». |
| ⏳ LE DEVIS REVIENT DE L'APERÇU TEL QU'IL L'A LAISSÉ (16 décembre 2026) : SUR `main`, LE MÊME DÉFAUT AILLEURS CORRIGÉ ; RESTE SON ESSAI SUR I (l. 426) | Lui : sur iPhone, « Enregistrer et ouvrir » de la facture ouvre-t-il bien la messagerie (sinon l'écran de secours) ; le « même défaut ailleurs » est corrigé (§717). |
| ⏳ LA PHOTO REPREND LA POLICE : DIX-SEPT DES DIX-NEUF FAMILLES DANS « L'ALLURE » (16 décembre 2026) : (l. 573) | Lui, sur son espace : voir si la lecture d'une photo nomme une police (jamais vu ici, crédits épuisés) ; la disposition ne se reprend pas, à lui dire. |
| ✅ L'ASSISTANT : CENT FICHES NEUVES (15 décembre 2026) : SUR `main`, BATTERIE VERTE (l. 661) | Lui : regarder sur son espace trois réponses de l'assistant (banque, dossier au comptable, crédit d'impôt) ; le contrat de sous-traitance est tenu par docs/A-FAIRE.md §2. |
| ✅ LE CANAL WHATSAPP (15 décembre 2026) : SUR `main`, BATTERIE VERTE (l. 681) | Lui : l'ouverture réelle de WhatsApp sur son iPhone (un client « WhatsApp », « Envoyer le devis »). |
| ✅ « ENVOYER EN PDF » (15 décembre 2026) : SUR `main`, BATTERIE VERTE (l. 695) | Lui : la feuille de partage d'iOS (une facture pas encore envoyée, « Envoyer en PDF », puis WhatsApp). |
| ⏳ « PLACER MON LOGO » SUR SON VRAI DEVIS, ET LA PAGE NOIRE (9 décembre 2026) : sur `main` le 10 déce (l. 781) | Lui : sa réponse à la planche logo-sur-le-vrai-devis, et le point : le dernier devis envoyé garde l'en-tête du jour où il est parti. |
| ⏳ LA PAGE INERTE AU RETOUR APRÈS CINQ MINUTES (7 décembre 2026) : SUR `main` DEPUIS LE 9 DÉCEMBRE ; À LUI DE DIRE SI ELLE SE FIGE ENCORE (l. 815) | Lui : la page se fige-t-elle encore au retour sur son iPhone ? (une action serveur sans réponse n'est pas couverte). |
| ⏳ APRÈS AVOIR FERMÉ L'APPLI D'ÉCRAN D'ACCUEIL, IL RETAPE SON MOT DE PASSE (7 décembre 2026) : LA PARADE EST SUR `main` DEPUIS LE 9 DÉCEMBRE  (l. 830) | Lui : retape-t-il encore son mot de passe ? Si oui, son navigateur par défaut. (La fiche n° 47 est réécrite depuis : 21 décembre.) |
| ⏳ UNE APPRENTIE DANS L'ÉQUIPE : SUR `main` LE 11 DÉCEMBRE 2026, BATTERIE SANS RÉGRESSION ; RESTE UN (l. 890) | Lui : importer un vrai calendrier de CFA, en photo et en PDF, sur son espace. |
| ⏳ LES NOTIFICATIONS SUR LE TÉLÉPHONE, SANS SMS (8 décembre 2026) : SUR `main`, ESSAYÉES SUR SON IPHONE LE 16 DÉCEMBRE ; RESTENT DEUX CONSTAT (l. 911) | Lui : une vraie réponse de client qui doit ouvrir l'accueil, et constater qu'un rappel sonne après l'heure de début ; l'écran et l'essai sur iPhone sont faits, les heures des rappels codées. |
| ~~L'ÉVACUATION AU BON TRAVAIL ET LES LIBELLÉS RÉDIGÉS~~ LIVRÉS SUR `main` LE 8 DÉCEMBRE 2026, BATTER (l. 1174) | Lui : juger en dictant sur son espace l'accessoire rangé sous son travail et les libellés rédigés. |
| ~~LA SIGNATURE DU CLIENT SUR L'ÉCRAN DU DEVIS : CODÉE, PAS EN LIGNE~~ SUR `main` LE 7 DÉCEMBRE 2026 (l. 1363) | Lui : voir sur son espace un devis signé, le cadre « Bon pour accord » rempli. |
| ~~UNE PLANCHE À REGARDER : ZOOMER SUR LA FACTURE~~ CHOISIE ET CODÉE LE 7 DÉCEMBRE 2026, BATTERIE VER (l. 1423) | Lui : pincer une facture dans la visionneuse sur un vrai téléphone. |
| ⏳ LA DOUBLE VÉRIFICATION SUR SON IPHONE : LE BOUTON N'A RIEN OUVERT (6 décembre 2026, non vérifié) (l. 1455) | Lui : le lien otpauth ouvre-t-il l'appli Mots de passe depuis l'appli installée ? Et la phrase cite encore Google Authenticator alors que Mots de passe suffit. |
| LA NOURRICE EN 3D DANS L'APPLI (22 novembre 2026) : CE QUI RESTE (l. 2517) | Lui : l'essayer sur un iPhone dans l'écran du plan (fluidité, et le glissé qui tourne la nourrice au lieu de faire défiler) ; la pièce supprimée est grisée depuis le 29 novembre. |
| ✅ LA VISITE GUIDÉE EST SUR LE SITE, À SES TROIS PLACES (posée le 23 novembre 2026) (l. 3682) | Lui demander si la bande « Voyez l'appli en vrai. » sert encore à côté des deux cartes ; sans réponse elle reste. |
| ~~⏳ À REGARDER PAR LUI (9 novembre 2026) : la fiche de chantier, soignée, D ET B~~ TRANCHÉ LE 9 NOVE (l. 4285) | Qu'il regarde la liste des fiches de chantier (Composer, Créer une fiche, En cours, Rapports envoyés) sur son appli ; aucune trace qu'il l'ait fait. |
| ~~⏳ À REGARDER PAR LUI (8 novembre 2026) : le compteur de jours dans Équipe~~ TRANCHÉ LE 8 NOVEMBRE (l. 4358) | Qu'il regarde Jours travaillés dans Équipe ; la mesure de situerQuelquesChantiers est devenue moins urgente : il ne tourne plus qu'avec un réglage de zones. |
| Mon année : CHOISIE ET CODÉE LE 8 NOVEMBRE 2026, SUR main LE 8 NOVEMBRE (batterie commune) (l. 4508) | Qu'il regarde Mon année sur son appli (le seul reste écrit) ; le détail est dans docs/mon-annee.md. |
| LA FICHE TRAVAUX : QUE LES TRAVAUX, SUR main LE 7 NOVEMBRE (batterie commune) (l. 4707) | Qu'il regarde la fiche travaux sur un chantier à devis (seul reste écrit : « pas regardée dans l'appli »). |
| ~~⏳ À CHOISIR PAR LUI (6 novembre 2026) : la fiche de sécurité soignée, l'écran et le PDF~~ TRANCHÉ (l. 4785) | Qu'il regarde la fiche de sécurité soignée (écran et PDF) sur son iPhone ; la carte IGN n'a jamais été vue. |
| « J'AI VU » SUR LES CONTRÔLES DES VÉHICULES : CE QUI RESTE (3 novembre 2026) (l. 5708) | Le geste « J'ai vu » sur les rappels des véhicules n'a été joué que dans Chromium ; à lui de dire s'il marche sur son iPhone. |
| ✅ SUPPRIMER PLUSIEURS CLIENTS : CODÉ LE 23 OCTOBRE 2026 (l. 6092) | L'appui long qui coche plusieurs clients n'a été joué que dans un navigateur ; à lui de l'essayer sur son téléphone. |
| LA FACTURE ACQUITTÉE APRÈS L'ENVOI : CODÉE LE 23 OCTOBRE 2026, SUR `main` LE 24 OCTOBRE 2026 (l. 6101) | La facture acquittée après l'envoi est sur main, rien ne dit qu'il l'a essayée ; à lui de dire. |
| ⏳ ARROSAGE : SON CROQUIS DU 27 OCTOBRE, CE QUI RESTE (27 octobre 2026) (l. 6202) | La lecture de son croquis du 27 octobre ne se joue qu'avec ses clés : npm run verifier:croquis sur son espace, à lui. |
| ⏳ ARROSAGE : LA LECTURE QUI DÉDUIT LES COTES, À ÉPROUVER SUR SA PHOTO (21 octobre 2026) (l. 6217) | La lecture qui déduit les cotes n'a pas été jouée sur sa photo ; à lui de la jouer sur son espace. |
| ✅ LA FICHE DE SÉCURITÉ COMPLÈTE ET LA CARTE GPS : SUR `main` LE 15 OCTOBRE 2026 (l. 6628) | La carte IGN, l'adresse au point et « Relever ici » sur un vrai téléphone, à regarder sur son espace ; à lui. |
| SUR `main` LE 15 OCTOBRE 2026 : LES VÉHICULES DE L'ENTREPRISE (14 octobre 2026) (l. 6634) | La lecture des papiers du véhicule par l'IA et les trois champs de fichier sur iPhone n'ont jamais été joués ; à lui de les essayer sur son espace. |
| Éprouver sur son espace la lecture de l'attestation décennale (7 octobre 2026) (l. 7333) | Déposer une vraie attestation décennale puis une photo quelconque dans Réglages, sur son espace ; à lui. |
| ⏳ LA FENTE AU FÛT : SES PRIX DE FENTE À REVOIR (30 septembre 2026) (l. 7419) | Lui dire que ses prix de fente sont désormais lus par hauteur de fût, et qu'il les revoie. |
| ✅ PAS DE TRADUCTION AUTOMATIQUE : sur `main` le 6 octobre 2026 (4 octobre 2026) (l. 7501) | Vérifier sur le téléphone Android de son amie que le devis n'est plus traduit ; à lui. |
| ⏳ L'ASSISTANT DÉBRIDÉ (26 septembre 2026) : SUR `main` ; À ESSAYER PAR LUI (l. 8021) | Une vraie conversation avec l'assistant débridé (« qui me doit de l'argent »…) à essayer chez lui. |
| ⏳ UNE PLANCHE À REGARDER — FICHE 6, LA CHALAROSE DU FRÊNE (25 septembre 2026) (l. 8080) | La fiche 6 (chalarose du frêne) attend son oui et sa photo avant d'entrer ; à lui. |
| ⏳ DEUX PLANCHES À REGARDER — FICHE 3 A LE CHÊNE, FICHE 3 B LE HÊTRE (25 septembre 2026) (l. 8288) | Les fiches 3 A et 3 B attendent son oui ; la 003 n'est pas séparée en deux ; à lui. |
| À REGARDER SUR SON IPHONE — LES DEUX HEURES DE LA FICHE (22 septembre 2026) (l. 8373) | Une capture de l'écran 1 de la fiche de sécurité sur son iPhone (les deux encarts de l'heure) ; à lui. |
| ⏳ UNE PLANCHE À REGARDER — FICHE 4, LA BRUNISSURE DES FEUILLES DE PEUPLIER (22 septembre 2026) (l. 8458) | La fiche 4 (brunissure du peuplier) attend son oui, Vigilance ou Faible, et la photo ; à lui. |
| ⏳ DEUX CHOSES RESTENT OUVERTES SUR LA FACTURE BLANCHE (11 septembre 2026) (l. 10376) | Lui : dire si les deux factures témoins du 11 septembre (avant et après /Length1) s'ouvrent sur son iPhone ; le point 2 est tranché, les factures arrêtées restent telles quelles |
| ⏳ LA MATIÈRE DE LA NOTE VOCALE SUR LES BOUTONS VERTS (3 septembre 2026) : CODÉE ; RESTE LE CONTRASTE DES LETTRES, À SA MAIN (l. 12826) | crème sur #7d9a6d : 2,97 pour 4,5 requis ; les lettres à l encre (5,46) sont à sa main |
| Rien n'est proposé au client après un refus ou une correction (31 août 2026) (l. 13568) | Télécharger mon devis sur l écran accepté et l en-tête seulement ; rien après un refus ou une correction |
| LA PROMESSE DE FACE ID N'EST PLUS À L'ÉCRAN — à trancher avec lui (31 août 2026) (l. 13595) | la promesse de Face ID : à trancher avec lui |
| 0 trigies octies. ~~Le brouillon confirmé ne se corrigeait plus~~ — **RÉPARÉ le 25 août 2026** (l. 19032) | à regarder sur son espace à la première dictée : des réserves de six mots au plus (la consigne le dit, rien ne l'a joué faute de clé) |
| 0 sexvicies. Faire confirmer par le patron que le numéro n'est plus un lien d'appel (l. 20455) | Rouvrir un de ses devis depuis son SMS sur l'iPhone et dire si le numéro est encore un lien d'appel. |
| 0 unvicies. ~~Relier l'agenda iCloud~~ — **codé le 12 août 2026**, reste à éprouver chez lui (l. 21069) | Relier son agenda iCloud depuis son espace et dire si ses chantiers y apparaissent : aucune trace d'un essai réel. |

### Réglées, mais gardées : une leçon à recopier ailleurs d'abord (12)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| ~~TRANCHÉ : CHANGER DE FORMULE (23 novembre 2026), À CODER~~ **CODÉ LE 23 NOVEMBRE 2026, sur `main` (l. 2443) | Tenu à la ligne 2276 ; à recopier dans docs/A-FAIRE.md (juriste) : faire relire la clause qui fait payer la montée en entier (Code de commerce, L442-1). |
| TRANCHÉ : LA DOUBLE SORTIE DU ROBINET RESTE UN INTERRUPTEUR (22 novembre 2026) (l. 2480) | Un titre seul ; sa décision (« Non », ne pas reproposer la question de la sortie libre) n'est écrite que sous l'entrée suivante, ligne 2494 : à recopier dans .claude/rules/arrosage.md. |
| ⏳ UNE PLANCHE À REGARDER : LA NOURRICE EN 3D RÉALISTE (22 novembre 2026) (l. 2523) | Remplacée par la nourrice 3D entrée dans l'appli (§601) ; l'essai sur iPhone est tenu à la ligne 2517, la cote de 32 mm mesurée par lui (ligne 1797) ; à recopier dans l'entrée de la ligne 2517 : la photo à plat du Plasson 25 x 1" qui remplacerait l'estimation. |
| « MAIN D'ŒUVRE » DU DEVIS CHANGE LA LIGNE DE SON ÉQUIPE : SUR `main` (20 novembre 2026) (l. 3021) | à recopier dans HANDOVER.md : une batterie tombée à 41/217 quand Redis s'arrête pendant la mesure (signe : « Redis n'était pas là au départ », test-connexion-service-en-panne-e2e.ts:99) ; l'hypothèse de minuit est close (la suite range le virement au jour de la facture). |
| ~~⏳ À CHOISIR PAR LUI (8 novembre 2026) : sur ordinateur, la largeur de la colonne~~ TRANCHÉ LE 8 NO (l. 4472) | à recopier si on y tient : la liste de Paysage dépasse le titre de 10 px (mx-4 contre mx-[26px]), vu en passant, proposé sans réponse. |
| ~~« LA TVA À 10 N'APPARAÎT PAS SUR L'APERÇU PDF »~~ — SANS OBJET (17 septembre 2026) (l. 8773) | à recopier dans CHANGELOG.md (17 septembre) si le tableau des huit gestes TVA doit survivre ; aucun défaut, clos par sa capture |
| ✅ ~~Coder « Quand je reverse la TVA »~~ — fait le 26 août 2026 (l. 14476) | à recopier dans ARCHITECTURE.md §195 : l'extension aux mois précédents, non demandée |
| ✅ ~~Le format des numéros de devis et de factures~~ — fait le 26 août 2026 (l. 14894) | à recopier dans ARCHITECTURE.md §188 : reprendre une suite existante (0148) serait une colonne de départ sur entreprise_compteurs, pas un format |
| ⚠ La lecture d'une photo par l'assistant n'a pas été vue sur un VRAI fournisseur (l. 14970) | à recopier dans ARCHITECTURE.md : le fil ne garde pas la lecture d'une photo, délibérément (plafond de trente messages) |
| ⚠ `ss` ne rend RIEN dans cet environnement — un port se mesure autrement (23 août 2026) (l. 15635) | à recopier dans HANDOVER.md : ss ne rend rien ici, un port se mesure par fuser et curl |
| ~~Une équipe SANS NOM fait déborder sa ligne de quatre pixels~~ — **TRANCHÉ le 22 août 2026 : on ne (l. 16480) | à recopier dans CHANGELOG.md ou ARCHITECTURE.md : ne rouvrir ni l'étiquette de repli ni la mise à l'échelle (sa décision du 22 août) |
| 🔴 SA PAGE DE CONNEXION NE SURVIT PAS À SON BANC — reproduit le 20 août 2026 (l. 17285) | tenu à la ligne 6289 ; à recopier là : la piste de la version servie (src/server/version-executee.ts) et le script scripts/eprouver-connexion-page-vieillie.mts, jamais rejoué depuis |

### Gardées par prudence : le tri les croit réglées, un reste est à relire (marquées « [tri du 26 décembre 2026 : réglé, sauf un reste à relire] ») (208)

| Entrée de `TODO.md` (ligne d'avant le tri) | Ce qui reste |
|---|---|
| QU'AUCUNE CORRECTION NE REPARTE AVEC UN OUBLI (17 décembre 2026) : FAIT (l. 384) | le filtre a vu : à trancher |
| ⏳ LE DEVIS DE DICTÉE VIDÉ SE REMPLISSAIT TOUT SEUL : CORRIGÉ ET PROUVÉ LE 9 DÉCEMBRE 2026, LA BATTER (l. 791) | le filtre a vu : lui demander ; « j'ai écrit un devis par la dictée, j'ai supprimé des cases, j'en ai éc » |
| ⏳ LE BOUTON DE LA FEUILLE « MAIN D'ŒUVRE » HORS DE L'ÉCRAN : CORRIGÉ LE 9 DÉCEMBRE 2026, LA BATTERIE (l. 882) | le filtre a vu : « quand je clique sur Main d'œuvre, la main d'œuvre s'affiche avec les j » |
| ~~⏳ UNE PLANCHE À REGARDER (8 décembre 2026) : Poser, et la durée~~ CODÉE LE 8 DÉCEMBRE 2026, SUR `m (l. 1047) | le filtre a vu : en attente d' ; à trancher ; « si j'ai envie de poser le 15 et le 23, il faut que ça soit possible au » ; « on clique sur une journée, on lui met matin, après-midi, on valide, on » |
| La planche, telle qu'elle était posée (l. 1127) | le filtre a vu : « la même capacité que dans Word : souligner, changer la typographie, la » |
| ⏳ DEUX LOTS SORTIS DE LA VAGUE DU 8 DÉCEMBRE 2026 : ROUGES À CORRIGER SUR LEUR BRANCHE (l. 1143) | le filtre a vu : « des sessions attendent de jouer une batterie, fusionne avec celles que » |
| ~~⏳ UNE PLANCHE À CHOISIR (8 décembre 2026) : le micro, toujours en vue~~ TRANCHÉ LE 8 DÉCEMBRE 2026 (l. 1154) | le filtre a vu : sur son iphone |
| ~~UNE PLANCHE À CHOISIR (7 décembre 2026) : salarié absent, en cases dorées~~ TRANCHÉ LE 7 DÉCEMBRE (l. 1183) | le filtre a vu : « je change rien pour absent. On laisse comme c'est déjà dans l'appli » ; « Fais-moi une planche pour salarié absent. Ne code rien pour salarié ab » |
| ~~⏳ UN ROUGE SUR `main` (vu le 7 décembre 2026) : quatre planches et la barre de recherche~~ CORRIGÉ (l. 1193) | le filtre a vu : à trancher |
| ✅ SUR `main` LE 8 DÉCEMBRE 2026 : la barre du bas en lettre A gras, l'onglet « Outils » (l. 1221) | le filtre a vu : sur son iphone |
| ⏳ AJOUTER AU JOUR, LA DURÉE ET LES SALARIÉS : CODÉS LE 7 DÉCEMBRE 2026, ÉCRANS ET BATTERIE EN ATTENT (l. 1272) | le filtre a vu : en attente de ; « Je valide les dorer » |
| ~~« COMPLET » ALORS QU'IL RESTE QUELQU'UN~~ RÈGLE ET CASE PATRON : BATTERIE VERTE, ÉCRANS REGARDÉS L (l. 1326) | le filtre a vu : « La planche me va. Les cas me vont aussi. » |
| ~~« 2 JOURS N'Y TIENT PAS » À L'ÉCRAN D'ENVOI~~ CORRIGÉ LE 7 DÉCEMBRE 2026, AVEC LA RÈGLE DU COMPLET (l. 1367) | le filtre a vu : « je veux bien que tu corriges la faute sur l'écran » |
| ~~UNE PLANCHE À REGARDER : LES VERTS DE L'APPLI~~ TRANCHÉ LE 6 DÉCEMBRE 2026 : ON GARDE TOUT (l. 1431) | le filtre a vu : « les boutons, on n'y touche pas en fait, on laisse comme c'est » |
| ⏳ LE BANDEAU « ESSAI GRATUIT » FLOUTÉ PAR L'IPHONE, SOUS L'HEURE (6 décembre 2026) (l. 1447) | le filtre a vu : sur son iphone |
| ⏳ À FAIRE DEMAIN, 6 DÉCEMBRE 2026 (sa demande : « si je te demande qu'est-ce qu'il y a à faire demai (l. 1465) | le filtre a vu : sur son iphone ; sur son téléphone ; reste à l'essayer |
| ⏳ L'ICÔNE RESTE LE C POINT : IL FAUT QU'ELLE ARRIVE SUR SON IPHONE (5 décembre 2026) (l. 1540) | le filtre a vu : sur son iphone ; pas vérifiable ici ; « Non, j'aime pas en fait. Il faut vraiment que ça soit le C point comme » |
| ~~⏳ UNE PLANCHE À REGARDER : AUSE SORT DU C (5 décembre 2026)~~ écartée le 5 décembre, il garde le C (l. 1551) | le filtre a vu : « garde le C blanc sur fond noir, ouvre un petit peu plus le C, pas beau » |
| ~~⏳ UNE PLANCHE À REGARDER : LE C GRIS, EN COULEURS (5 décembre 2026)~~ écartée le 5 décembre, il ga (l. 1557) | le filtre a vu : « le C, gris, en vrai, je l'aime bien. Juste, garde-moi le C comme ça. E » |
| ⏳ L'ICÔNE DE CAUSE : TOUTES LES VERSIONS SUR UNE PAGE (5 décembre 2026) (l. 1565) | le filtre a vu : « Ressors-moi la planche avec toutes les versions de la miniature de l'a » |
| ⏳ LA PLANCHE D'AVANT : L'ICÔNE DE CAUSE, LE C ET LE S SE REGARDENT (3 décembre 2026) (l. 1581) | le filtre a vu : « Essaye en mieux et plus jolie, avec le C et le S pas seulement au-dess » |
| ⏳ LES CONDITIONS GÉNÉRALES, VERSION 5 : RÉDIGÉE LE 1er DÉCEMBRE 2026, LA BATTERIE À JOUER, PUIS CE Q (l. 1640) | le filtre a vu : à jouer |
| ✅ LES DEUX REGARDS : VALIDÉE ET CODÉE SUR LA BRANCHE DE L'ARROSAGE (30 novembre 2026) (l. 1807) | le filtre a vu : reste à lui |
| ✅ LES NUMÉROS DE SON COMPTABLE : VALIDÉE ET CODÉE (30 novembre 2026), EN ATTENTE DE LA BATTERIE COMM (l. 1849) | le filtre a vu : en attente de |
| ✅ VOIR LE DOSSIER AVANT DE L'ARRÊTER : CODÉ LE 1er DÉCEMBRE 2026, SUR LA BRANCHE (batterie pas encor (l. 1905) | le filtre a vu : pas encore joué ; à jouer |
| ✅ LE DOSSIER DU COMPTABLE EN TROIS FICHIERS : CODÉ (25 novembre 2026), SUR `main` (29 novembre) (l. 1997) | le filtre a vu : à trancher |
| ✅ LE TICKET LISIBLE : B CHOISI LE 24, CODÉ LE 25 NOVEMBRE 2026 (l. 2031) | le filtre a vu : à trancher ; « quand je prenais un ticket en photo et que tu le recréais dans l'appli » ; « garder seulement le ticket, c'est faisable ? Beaucoup de tickets vont » |
| ✅ LE DOSSIER DU COMPTABLE EN TROIS FICHIERS, RANGÉ PAR CATÉGORIE : CODÉ LE 25 NOVEMBRE 2026 (l. 2084) | le filtre a vu : à trancher ; « va vérifier dans le document comptable qu'on a déjà ; pareil, tout ce » ; « est-ce que tu es sûr d'avoir tous les numéros, qu'il manque rien ? Loy » |
| ✅ LE ROBINET SANS PROGRAMMATEUR : C'EST LE ROBINET AVEC REGARD (24 novembre 2026) (l. 2158) | le filtre a vu : en attente de |
| ✅ LE GOUTTE-À-GOUTTE EN GAG SUR LA NOURRICE EN 3D : CHOISI, CODÉ AVEC LES DEUX NOURRICES (23 novembr (l. 2224) | le filtre a vu : « tu les mets en escalier [...] tu mets une goutte à goutte et l'autre G » ; « pareil pour 12 vannes : une goutte à goutte et le reste GAG » |
| La planche et ses décisions (pour mémoire) (l. 2359) | le filtre a vu : à trancher ; pas vérifiable ici ; à jouer ; sur son espace ; « s'il veut passer d'Entreprise à Artisan avec des salariés, faut lui di » |
| ⏳ DEUX LOTS RÉUNIS POUR UNE SEULE BATTERIE : LA PILE DU ROBINET EN 3D ET LES ÉCARTEMENTS DE RAIN BIR (l. 2435) | le filtre a vu : « Regarde les sessions qui attendent de jouer une batterie et fusionne a » ; « Oui, une batterie » |
| LE PRIX D'UNE PIÈCE : CODÉ LE 20 NOVEMBRE 2026, SUR `main` (l. 2636) | le filtre a vu : « 4e planche parfait tu peux coder tout, pas de batterie » |
| ✅ LE DÉBUT DE LA VISITE GUIDÉE : LA PREMIÈRE PROPOSITION, PORTÉE SUR TOUTE LA VISITE (21 novembre 20 (l. 2644) | le filtre a vu : sur son iphone |
| LE FOURNISSEUR DEPUIS SON DEVIS : LES DEUX PLANCHES CODÉES (19 et 20 novembre 2026) (l. 2883) | le filtre a vu : « le compte commercial, qu'il a accès au prix, ça a du sens » |
| ~~`npm ci` REFUSÉ SUR `main` DEPUIS FACE ID 13.3.3~~ RÉPARÉ LE 18 NOVEMBRE 2026 (l. 3153) | le filtre a vu : à trancher |
| ✅ LIVRÉ SUR `main` : FAIRE SIGNER LA FICHE D'ENTRETIEN (17 novembre 2026) (l. 3198) | le filtre a vu : « « la signature se met dans l'encadré où il doit signer » ; « NON ! Je parlais pour le devis » |
| ✅ LIVRÉE SUR `main` : LA SIGNATURE DU DEVIS DANS UNE FEUILLE, OPTION B (18 novembre 2026) (l. 3222) | le filtre a vu : pas encore codé ; « fais-moi une planche pour la B » |
| ~~⏳ UNE PLANCHE À REGARDER : L'ICÔNE DE CAUSE, EN DESSIN (17 novembre 2026)~~ TRANCHÉ LE 18 NOVEMBRE (l. 3312) | le filtre a vu : sur son iphone ; sur son téléphone ; « J'ai besoin que tu me fasses une planche pour l'icône de l'application » |
| ~~⏳ À REGARDER PAR LUI (9 novembre 2026, refaite le 17) : jeter la dictée, en clair~~ TRANCHÉ LE 17 (l. 4198) | le filtre a vu : « ça va me supprimer aussi le nom […] du client. Ça, il faut pas » |
| ~~⏳ À REGARDER PAR LUI (9 novembre 2026) : la fiche ouverte et Composer ma fiche, soignées~~ TRANCHÉ (l. 4231) | le filtre a vu : « ensuite, tu t'attelles à ce qui se passe quand on clique sur créer une » |
| BATTERIE COMMUNE DU 8 NOVEMBRE : VERTE, SUR main LE 8 NOVEMBRE (l. 4377) | le filtre a vu : sur son espace |
| ~~⏳ À REGARDER PAR LUI (8 novembre 2026) : importer un devis depuis la fiche d'un client~~ TRANCHÉ L (l. 4389) | le filtre a vu : « c'est pas ce que je voulais ; j'étais avant sur une autre application » |
| ~~⏳ À REGARDER PAR LUI (8 novembre 2026) : vos entrées et sorties, deux cases, et l'assistant~~ TRAN (l. 4416) | le filtre a vu : « fais une maquette d'abord » |
| ~~⏳ À REGARDER PAR LUI (8 novembre 2026) : « Autre chose », en entier~~ TRANCHÉ LE 8 NOVEMBRE : « 1, (l. 4447) | le filtre a vu : à trancher |
| ~~La fiche de l'espace ne dit pas QUEL espace l'a écrite (8 novembre 2026)~~ CODÉ LE 8 NOVEMBRE, à s (l. 4496) | le filtre a vu : à jouer |
| BATTERIE COMMUNE DU 6 NOVEMBRE AU SOIR : VERTE, SUR main LE 7 NOVEMBRE (l. 4631) | le filtre a vu : sur son espace |
| LE « ≤ » DU PDF DE LA FICHE DE SÉCURITÉ : CORRIGÉ LE 6 NOVEMBRE 2026, SUR main LE 7 NOVEMBRE (l. 4674) | le filtre a vu : « Oui corrige le maintenant. Pas de batterie » |
| UNE IDÉE POUR L'APPLI, CODÉE LE 5 NOVEMBRE : SUR main LE 6 NOVEMBRE (batterie commune) (l. 5109) | le filtre a vu : à trancher ; « si c'est obligatoire, on le fait » ; « j'en ai pas besoin en vrai, on laisse comme ça, pas de pastille » |
| L'historique de la planche (l. 5113) | le filtre a vu : sur son espace ; « un petit espace, pas vraiment contact, pour que l'utilisateur puisse à » ; « à la voix ou écrit, on s'en fout de marquer ça ; l'heure, ça sert à ri » |
| ~~⏳ À REGARDER PAR LUI (5 novembre 2026) : les zones de déplacement, et le motif d'une absence~~ COD (l. 5185) | le filtre a vu : à vérifier sur ; « oui, avec celle pour la MSA et pour le bâtiment, avec possibilité de s » ; « si l'utilisateur dit dans Équipe qu'il travaille par zone avec la MSA, » |
| ~~⏳ À CHOISIR PAR LUI (5 novembre 2026) : la couleur des jours fériés sur le planning~~ TRANCHÉ LE 5 (l. 5264) | le filtre a vu : à trancher ; « bleue pour les jours fériés » ; « oui le calendrier doit connaître les jours fériés, on doit quand même » |
| ~~⏳ À CHOISIR PAR LUI (5 novembre 2026) : les jours travaillés de chaque salarié~~ TRANCHÉ LE 5 NOVE (l. 5296) | le filtre a vu : à trancher ; « des conventions travaillent avec les zones, 1, 2, 3, 4 ; est-ce toutes » ; « pour le bilan comptable, même pour faire les payes, ils sont obligés d » |
| ~~⏳ À CHOISIR PAR LUI (4 novembre 2026) : « Mes partenaires » sur la question de la main d'œuvre dic (l. 5683) | le filtre a vu : pas vérifiable ici ; sur son iphone |
| ~~LE DÉTAIL SOUS LA LIGNE DU DEVIS : PLANCHE, À TRANCHER PAR LUI (3 novembre 2026)~~ CODÉ LE 4 NOVEM (l. 5734) | le filtre a vu : « s'il y a des mais ou des mots qui servent un peu à rien, il faut la tr » |
| LA FICHE D'UN CLIENT : TITRE, MONTANT, PREMIÈRE TÂCHE ET LOUPE : SUR `main` LE 29 OCTOBRE 2026 (l. 5900) | le filtre a vu : à jouer |
| ~~UN VIREMENT REÇU SANS FACTURE D'ATLAS BLOQUE LE DOSSIER POUR TOUJOURS~~ CODÉ LE 26 OCTOBRE 2026 (s (l. 5949) | le filtre a vu : à trancher ; « le dernier ticket, je peux pas le valider parce que je dois le valider » |
| ~~UNE FACTURE OU UN TICKET D'UN AUTRE MONTANT SE JOINT SANS RIEN DIRE~~ CODÉ LE 26 OCTOBRE 2026 (sig (l. 5959) | le filtre a vu : à jouer ; à trancher ; « je pouvais valider une facture qui n'était pas du montant de la factur » |
| ⏳ FOURNISSEURS ET PARTENAIRES : CODÉ, À ÉPROUVER ET À LIVRER (19 octobre 2026) (l. 6168) | le filtre a vu : à éprouver ; - [ ] ; sur son espace |
| ✅ LES PAIEMENTS OUBLIÉS : SA RÉPONSE « B », CODÉE LE 20 OCTOBRE 2026 (l. 6247) | le filtre a vu : à lui demander |
| ⏳ ARROSAGE : CE QUE LE CATALOGUE AQUA PLUS LAISSE AU CALCUL (16 octobre 2026) (l. 6312) | le filtre a vu : « en option, si l'utilisateur coche oui on la rajoute dans la liste » ; « corrige-les simplement, rien ne doit être inventé » |
| ⏳ ARROSAGE : LE Ø32 QUAND LE Ø25 NE PASSE PAS — sa règle du 16 octobre 2026 (l. 6454) | le filtre a vu : « La règle est bonne ! » ; « un bandeau déroulant, diam 25 ou diam 32 » |
| ⏳ ARROSAGE : LA VUE ÉCLATÉE, SES PHOTOS, ET LE DEVIS D'UN FOURNISSEUR (17 octobre 2026) (l. 6504) | le filtre a vu : « je te ferai ça plus tard » ; « va les chercher sur Internet, sur fond blanc, et tu me montres ; à cha » |
| ✅ LE PLANNING ÉPURÉ ET LA FICHE DU JOUR : SUR `main` LE 15 OCTOBRE 2026 (l. 6587) | le filtre a vu : « tu peux coder ces deux planches, et ne lance pas de batterie » |
| ✅ LE BOUTON « CRÉER UN DEVIS » : LA B, CODÉE LE 6 OCTOBRE 2026 (5 octobre 2026) (l. 7426) | le filtre a vu : « le bouton "Créer un devis" de l'écran Chantiers manque de style » ; « je veux la deuxième, c'est la B signature » |
| ✅ LA CROIX DU DEVIS PLUS À DROITE, ET PLUS DE GLISSEMENT : CODÉ LE 16 OCTOBRE 2026 (l. 7517) | le filtre a vu : « mets-la un peu au-dessus du chiffre » |
| ⏳ UNE PLANCHE À REGARDER : LE MODÈLE DE FICHE DÉJÀ LÀ (29 septembre 2026) (l. 7635) | le filtre a vu : reste à jouer |
| ✅ DIRE QUE LE MICRO RÉDIGE LE DEVIS : « LA A », CODÉE LE 3 OCTOBRE 2026, SUR `main` LE 6 (l. 7659) | le filtre a vu : « sur la fiche client on comprend pas que la note vocale permet de rédig » |
| ✅ LE CONTRAT QUITTÉ, ET RETIRER SANS COUPER LE LIEN : codé le 29 septembre 2026, SUR `main` LE 30 SE (l. 7780) | le filtre a vu : à jouer |
| La photo de chaque personne : CODÉE le 27 septembre 2026, reste à livrer (l. 7882) | le filtre a vu : reste à livrer |
| MON AGENDA, EN SIMPLE : A ET C CODÉES, PAS SUR `main` (26 septembre 2026) (l. 7977) | à recopier dans rien : la panne invalid_grant est tenue par docs/A-FAIRE.md §8 |
| ⏳ À LIVRER — FERMER L'ASSISTANT, « LA A » (26 septembre 2026) (l. 8042) | le filtre a vu : à lui demander |
| LA MAIN D'ŒUVRE QUI S'ADDITIONNE, DANS CHAQUE TVA : SA RÉPONSE A, SUR `main` LE 14 OCTOBRE 2026 (l. 8051) | le filtre a vu : à trancher |
| La demande d'origine (l. 8129) | le filtre a vu : à trancher |
| FAIT : MA TVA, OUVRIR LA FACTURE DEPUIS LE CLIENT, SUR `main` (24 septembre 2026) (l. 8221) | le filtre a vu : reste à jouer |
| LA BASE COMMUNE DES PLANCHES DE MALADIES (22 septembre 2026) (l. 8343) | le filtre a vu : « garde cette planche, elle est finie, avance sur les autres planches en » |
| ⏳ LES POINTS : RETIRÉS ET TENUS — LA BATTERIE RESTE À JOUER (23 septembre 2026) (l. 8414) | le filtre a vu : reste à jouer ; à jouer |
| LE COMPLÉMENT COMPTE UNE RENUMÉROTATION DE `.md` COMME « UN AUTRE LOT » (l. 8942) | le filtre a vu : « le lot lui-même a changé — ce n'est plus le même lot » |
| ~~UNE PLANCHE À REGARDER — LE MOIS ENTIER AU-DESSUS PENDANT UN DÉPLACEMENT~~ — CHOISIE ET CODÉE LE J (l. 9014) | le filtre a vu : « il dit toucher le jour au-dessus mais le planning apparaît en-dessous. » ; « fait une planche ! code rien » |
| ~~⏳ LA FICHE D'INTERVENTION : LA DEUXIÈME OU LA TROISIÈME~~ — CODÉ LE 20 SEPTEMBRE 2026 (l. 9032) | le filtre a vu : « conserve celle-là [la deuxième] et essaye de m'en créer une troisième » ; « j'aime bien l'idée de la troisième, garde les deux pour l'instant » |
| ✅ CODÉE LE 19 SEPTEMBRE 2026 — la fiche du jour sans un bouton, d'après `planning-tout-ensemble-en-m (l. 9115) | le filtre a vu : reste à lui |
| ~~⏳ LA PLANCHE D'ENSEMBLE ATTEND SON OUI — PUIS ON CODE (17 septembre 2026)~~ — codée le 19 (l. 9123) | le filtre a vu : « propose mieux : plus joli et facile d'utilisation » ; « le C, pas d'Annuler » |
| ⏳ SA RÉPONSE EST DONNÉE — LE NOM SEUL, SANS CONTOUR (17 septembre 2026) (l. 9255) | le filtre a vu : « au lieu du "Poser" entouré, pour poser le client le mieux serait qu'on » ; « montre-moi ce que ça donnerait avec 4 chantiers en attente » |
| LA NOTIFICATION POUSSÉE — ATLAS FERMÉ, RIEN NE SONNE (l. 9421) | le filtre a vu : à trancher |
| LES DEUX GARDE-FOUS NE CONNAISSENT PAS LES DOSSIERS DE SESSION — 14 septembre 2026 (l. 9502) | le filtre a vu : « prend un autre dossier et un autre port ! » |
| ~~UNE PLANCHE À REGARDER — LE BOUTON « PAYÉE » DES FACTURES EN ATTENTE~~ — CHOISIE ET CODÉE LE JOUR (l. 9556) | le filtre a vu : « Il faut rendre cette page plus compréhensible pour les utilisateurs. I » |
| ~~UNE PLANCHE À REGARDER — LE PDF SANS LES PRIX AU PLANNING~~ — CHOISIE ET CODÉE LE 15 SEPTEMBRE 202 (l. 9589) | le filtre a vu : pas vérifiable ici |
| ~~À TRANCHER PAR LUI — VÉRIFIER L'ADRESSE E-MAIL À LA CRÉATION DU COMPTE~~ — CODÉ LE JOUR MÊME (14 s (l. 9629) | le filtre a vu : reste à lui ; à rouvrir |
| ~~LES GARDES NE SE REJOUENT PAS QUAND ON SE DÉPLACE DANS L'APPLI — et le template ne suffit pas~~ co (l. 9703) | le filtre a vu : à éprouver |
| ~~UNE PLANCHE À REGARDER — LA NOTE VOCALE À PLAT, SUR LA FICHE CLIENT~~ — CHOISI ET CODÉ LE 16 SEPTE (l. 9748) | le filtre a vu : « fais-moi la même planche avec un cercle doré et deux comme on a déjà » ; « mais le doré de l'appli » |
| ~~UNE PLANCHE À REGARDER — MAIN D’ŒUVRE ET RÈGLEMENTS SUR LA FACTURE~~ — CODÉE LE 14 SEPTEMBRE 2026 (l. 9775) | le filtre a vu : « utilise le skill impeccable pour rendre la facture et le devis élégant » ; « une option quand il va pour envoyer la facture, ou un bouton on/off su » |
| ~~CHOISIE, À CODER — L'ACOMPTE SUR LE DEVIS, la B~~ — CODÉE LE SOIR MÊME (12 septembre 2026) (l. 9866) | le filtre a vu : reste à lui ; « dans notes et conditions, retire les — avant soit » ; « chez le client, marquer reste à régler après acompte et le montant » |
| ~~DIX-HUIT SUITES NAVIGATEUR SONT ROUGES SUR `main`~~ — ÉTEINTES le 14 septembre 2026 (l. 10330) | le filtre a vu : à jouer ; sur son espace ; à trancher |
| ~~SEIZE SUITES NAVIGATEUR SONT ROUGES SUR `main`~~ — ÉTEINTES le 14 septembre 2026 (l. 10404) | le filtre a vu : reste à trancher |
| ⏳ LA FACTURE SANS DEVIS, À ESSAYER CHEZ LUI (11 septembre 2026) (l. 10530) | le filtre a vu : à essayer ; sur son espace |
| ⏳ UNE BATTERIE À JOUER — « Se déconnecter » est codé (9 septembre 2026) (l. 10589) | le filtre a vu : à jouer |
| ⏳ DEUX DEMANDES POSÉES SUR PLANCHE, EN ATTENTE DE SON CHOIX (10 septembre 2026) (l. 10644) | le filtre a vu : en attente de ; à trancher |
| ~~« DÉPLACER » AGIT SUR UN JOUR QU'IL NE REGARDE PAS~~ — RÉGLÉ LE 10 SEPTEMBRE 2026 (l. 10684) | le filtre a vu : à rouvrir ; « la 1, laisser comme c'est aujourd'hui » |
| ~~LE GESTE D'ABSENCE PASSE SOUS LE TIROIR DU BAS~~ — RÉGLÉ LE 11 SEPTEMBRE 2026 (l. 10764) | le filtre a vu : « corrige la 2, laisse la 1 » |
| 🔴 Deux rouges restants, au lot du prix (l. 10823) | le filtre a vu : « le total de la ligne 3 × 250 € ne s'affiche pas » |
| 1. Le premier essai avec une vraie clé — POUR LUI, puis pour nous (l. 11001) | le filtre a vu : sur son espace |
| ~~3. La durée de l'essai gratuit n'est pas décidée~~ — DÉCIDÉE ET CODÉE (10 → 13 septembre 2026) (l. 11028) | le filtre a vu : reste à lui |
| ~~UNE PLANCHE À REGARDER — « Me déconnecter »~~ — CODÉE, et ce titre mentait (l. 11050) | le filtre a vu : reste à faire |
| ~~UNE PLANCHE À REGARDER~~ — « Aujourd'hui » EN TÊTE EST CODÉ (une seule question reste) (l. 11115) | le filtre a vu : reste à trancher ; « mets en tête, et la B — mais avec la vraie couleur dorée de l'appli » ; « la journée d'hier en bas risque de porter à confusion ? » |
| ❌ LOT 3 ABANDONNÉ LE 9 SEPTEMBRE 2026 — le client n'a pas à être informé (l. 11220) | le filtre a vu : à trancher |
| Remesuré le 11 septembre 2026 — 353/353 base, 126/143 navigateur (l. 11291) | le filtre a vu : reste à faire |
| ✅ FAIT LE 8 SEPTEMBRE 2026 — prévenir des factures parties avec l'ancien IBAN (l. 11336) | le filtre a vu : en attente de |
| ⏳ LE PORT NE SUIT QU'À MOITIÉ — 120 suites l'écrivent en dur (l. 11630) | le filtre a vu : « maintenant chaque session a son dossier et son port pour ne pas vous b » |
| ⚠ QUINZE SUITES ROUGES SUR `main` — recomptées le 8 septembre 2026 (l. 11718) | le filtre a vu : à jouer |
| ✅ ~~La visionneuse PDF exige une API très récente~~ — **CORRIGÉ le 13 septembre 2026** (l. 11791) | le filtre a vu : reste à lui |
| ⚠ DEUX ROUGES SUR LES MONTANTS D'UN DEVIS — relevés le 12 septembre 2026 (l. 11803) | le filtre a vu : « Faire se suivre les écritures d'une même donnée » |
| ⏳ SUR SON IPHONE : la feuille de partage range-t-elle le fichier ? (l. 11829) | le filtre a vu : sur son iphone ; sur son téléphone |
| La fusion du 6 septembre, et ce qu'elle a demandé de faire au travail d'à côté (l. 11990) | le filtre a vu : « si vous savez qu'il y a plusieurs sessions qui tournent, organisez-vou » |
| IL A RÉPONDU — « on coupe » Devis & factures (7 septembre 2026) (l. 12035) | le filtre a vu : « On coupe fait une maquette » |
| Ses trois remarques du 7 septembre, portées sur la planche (l. 12053) | le filtre a vu : à ne pas oublier |
| `test-garde-travail-non-enregistre` NE PEUT PAS ÊTRE VERTE EN BATTERIE (5 sept. 2026) (l. 12158) | le filtre a vu : « ce cas ne peut rien mesurer » |
| ~~À TRANCHER PAR LE PATRON : écouter sa note depuis la fiche client ?~~ Tranché le 3 novembre 2026 : (l. 12207) | le filtre a vu : à ne pas perdre |
| L'ÉCRAN DES PRIX — codé le 5 septembre, la batterie et les captures restent dues (l. 12416) | le filtre a vu : à trancher |
| HUIT SUITES NAVIGATEUR SONT ROUGES SUR CE POSTE, ET LE PRODUIT N'Y EST POUR RIEN (4 sept. 2026) (l. 12617) | le filtre a vu : « Sans clé, l'écran doit annoncer le mode déterministe. Écran : Atlas IA » |
| « AVANT DE COMMENCER » N'EST PAS ENCORE TOUT À FAIT DANS LA CHARTE (4 sept. 2026) (l. 12718) | le filtre a vu : en attente d' |
| ~~Le planning : la journée dans le mois~~ — CODÉ le 3 septembre 2026 (l. 12759) | le filtre a vu : à éprouver ; sur son téléphone |
| SA NOTE VOCALE N'ATTEINT PAS LE DEVIS — l'impasse est fermée (3 sept. 2026) (l. 13035) | le filtre a vu : sur son espace |
| LA BATTERIE E2E COMPLÈTE NE TIENT PAS DANS LE CONTENEUR (1ᵉʳ sept. 2026) (l. 13099) | le filtre a vu : à jouer |
| EN ATTENTE DE SA RÉPONSE : l'aplatissement de la touche d'envoi (31 août 2026) (l. 13213) | le filtre a vu : en attente de |
| ~~La date du chantier dans « Terminés »~~ — FAIT le 31 août 2026 (l. 13238) | le filtre a vu : à trancher ; « comment ils se sont retrouvés dans les chantiers à facturer s'ils ne s » ; « c'est pas plutôt des chantiers que j'ai ajoutés sur le planning sans e » |
| ~~Un chantier terminé SANS DATE n'appartient à aucun mois~~ — CODÉ LE 21 SEPTEMBRE 2026 (l. 13325) | le filtre a vu : « Pq Julien n'a pas de date ? » |
| EN ATTENTE DE SA DÉCISION : les travaux supplémentaires sur la facture (31 août 2026) (l. 13366) | le filtre a vu : en attente de ; à essayer ; « oui, le devis ne se réécrit pas, seulement la case travaux supplémenta » ; « oublie ces deux planches, je ne les aime pas » |
| ~~L'allure de la dictée~~ — TRANCHÉ ET CODÉ le 31 août 2026 (l. 13481) | le filtre a vu : reste à lui |
| ✅ ~~LA CI TUE SON RUNNER~~ — **trouvé et corrigé le 8 septembre 2026** (l. 13729) | le filtre a vu : « la feuille de chantier en PDF met 45 à 50 s à se compiler la première » |
| ✅ ~~LA PORTE : A, B OU C ?~~ — **tranché le 8 septembre 2026 : ni l'un ni l'autre** (l. 13790) | le filtre a vu : restent à trancher |
| ✅ LA NOTE VOCALE EST CODÉE — ses trois choix, dans l'application (30 août 2026) (l. 13834) | le filtre a vu : à lui demander ; « Très bien, code exactement ça ! Réfère-toi à cette page une fois que t » |
| 0. Le modèle des rôles est FIGÉ — ce qui en découle (l. 13880) | le filtre a vu : reste à coder |
| ⚠ `test-poignee-ferme-e2e` conduit une feuille qui a DÉMÉNAGÉ (l. 14366) | le filtre a vu : « waiting for getByLabel('Refermer') » |
| Le plan ajusté après cartographie (26 août 2026) (l. 14779) | le filtre a vu : à trancher ; « ne modifie ni Whisper ni les paramètres de transcription dans ce lot » |
| ⚠ « Ça ne marche pas la dictée » — NON REPRODUIT ici (l. 14950) | le filtre a vu : sur son espace ; lui demander |
| ⏳ `test-envoi-client-e2e.ts` — deux cas rouges, et ce n'est PAS une régression (l. 15092) | le filtre a vu : reste à faire ; « depuis la fiche d'un jour, "Ajouter un chantier" le pose » ; « et il quitte Sans date » |
| ~~Photographier son devis / sa facture pour en reprendre l'allure~~ — FAIT le 25 août 2026 (l. 15312) | le filtre a vu : sur son espace ; pas vérifiable ici ; à jouer ; « faut également que l'utilisateur puisse prendre la photo de son devis » ; « on comprend rien, trop compliqué pour modifier, faut simplifier tout ç » |
| ~~Supprimer une fiche en cours, et retrouver où la fiche se compose~~ (fait le 24 août 2026) (l. 15596) | le filtre a vu : « que doit lire le client qui rouvre son SMS ? » |
| ⚠ `ARCHITECTURE.md` porte SIX paragraphes pour trois numéros (23 août 2026) (l. 15609) | le filtre a vu : « son numéro n'est pas réservé » |
| Face ID — ~~à coder~~ **fait le 24 août 2026** (planche 94, réponse **B**) (l. 15661) | le filtre a vu : sur son iphone |
| ~~Arrosage : l'interface pour discuter le plan~~ — **FAIT le 23 août 2026** (`ARCHITECTURE.md` §167) (l. 15793) | le filtre a vu : reste à trancher |
| ~~Une note sur la feuille de chantier~~ — **TRANCHÉ le 23 août 2026 : A, codée** (l. 15854) | le filtre a vu : « oui prends A » ; « non, elle peut rester là, car les salariés auront accès au planning ; » |
| ~~L'anneau doré d'aujourd'hui~~ — **TRANCHÉ le 23 août 2026 : on garde** (l. 15871) | le filtre a vu : « je ne comprends pas pourquoi le vingt-deux reste sélectionné, ce n'est » ; « ah, je n'avais pas compris que c'était le jour qu'on est. Peut-être le » |
| ~~CINQ RÉGLAGES DE DOCUMENTS N'ATTEIGNENT PAS LE DEVIS~~ — **BRANCHÉS le 25 août 2026** (l. 15891) | le filtre a vu : à trancher |
| LES SUITES NAVIGATEUR SONT INSTABLES SOUS LA CHARGE DE LA BATTERIE (25 août 2026) (l. 15942) | le filtre a vu : reste à éprouver |
| 1. `test-date-lointaine-e2e.ts` — le contrôle a vieilli, pas l'écran (l. 16022) | le filtre a vu : « lundi 1er mars 2027 » ; « le premier du mois est le seul ordinal en français : 1er août, jamais » |
| 2. `test-deux-dates-calendrier-e2e.ts` — son garde-fou parle (l. 16034) | le filtre a vu : « Le calendrier n'offre que 2 jour(s) : trop peu pour éprouver. » |
| Arrosage : deux calculs manquent encore, et il ne les a pas commandés (22 août 2026) (l. 16125) | le filtre a vu : « quel calcul utilisent-ils pour savoir cela ? » |
| Les suites du devis « à la main » lâchent sous charge (22 août 2026) (l. 16143) | le filtre a vu : « le total n'est pas montré avant l'envoi. Vu : […] TOTAL HT 0,00 € » ; « l'écran affiche "Aucune coordonnée reconnue dans ce que vous avez dit" » |
| ⚠ `CHANGELOG.md` porte DEUX en-têtes « 2026-08-24 » (25 août 2026) (l. 16221) | le filtre a vu : « une entrée neuve se glisse sous l'en-tête du jour qui existe déjà ; on » |
| ⚠ EN ATTENTE DE SA RÉPONSE — un devis accepté, invisible (22 août 2026) (l. 16373) | le filtre a vu : en attente de |
| ~~⚠ CONSIGNE — « Terminés » : MAQUETTE SEULEMENT~~ — **LEVÉE le 22 août 2026** (l. 16417) | le filtre a vu : sur son téléphone ; « ne code rien, je veux des maquettes dynamiques que je puisse essayer » |
| ~~⚠ CONSIGNE — le planning : MAQUETTE SEULEMENT~~ — **LEVÉE le 21 août 2026** (l. 16433) | le filtre a vu : sur son téléphone ; « ne code rien, je veux qu'on finisse toute la page ensemble en maquette » |
| Les planifiés : trois corrections dessinées, EN ATTENTE DE SA RÉPONSE (l. 16452) | le filtre a vu : en attente de ; « À la place de matin, je pense qu'il doit y avoir écrit la durée du cha » ; « Supprime-moi la notion un chantier en gris. On n'a pas besoin de cette » |
| Bloqué par une décision du patron (l. 16598) | le filtre a vu : sur son espace |
| ⏸ « Trop compliquée » — sa plainte du 19 août 2026, RIEN n'est tranché (l. 16824) | le filtre a vu : à essayer |
| En attente d'une réponse — le planning (l. 16915) | le filtre a vu : en attente d' |
| ~~Deux maquettes que le patron ne peut pas ouvrir~~ — **RÉGLÉ le 20 août 2026** (l. 17056) | le filtre a vu : ne pas perdre |
| Le plan DESSINÉ — **maquette à valider, 21 août 2026** (l. 17120) | le filtre a vu : reste à coder |
| ~~Le quinconce~~ — **FAIT le 18 août 2026** (l. 17219) | le filtre a vu : lui demander |
| Ce qu'il faut faire, et ce qu'il ne faut pas faire (l. 17316) | le filtre a vu : à éprouver |
| ⏸ La fiche client qui dicte le devis — **dessinée le 21 août, il tranche avant qu'on code** (l. 17379) | le filtre a vu : reste à trancher ; « la création de la facture se fera dans la catégorie planning ou termin » ; « on n'a pas besoin de réécouter la note dictée » |
| 0 duodetricies. `test-fiche-pendant-relance` rougit — sur `main` NU (l. 17554) | le filtre a vu : reste à faire |
| ~~0 quadragies bis. « Adresse non renseignée » ouvre l'écran du chantier~~ — **FAIT le 17 aoû (l. 17802) | le filtre a vu : « je ne suis pas sûr que tu aies bien compris […] rien de plus, rien de » |
| 0 quaterquadragies AB. Où vivent les outils métier — TRANCHÉ le 17 août (l. 17827) | le filtre a vu : reste à faire ; « L'idée c'est de créer des outils comme celui-là pour les paysagistes ; » |
| 0 quaterquadragies AA. Le parcours COMPLET, dicté par lui le 17 août 2026 (l. 17875) | le filtre a vu : reste à trancher ; « ne prends pas en > compte la pluviométrie » |
| 0 quaterquadragies. Le plan d'arrosage — **DEUX CHOIX TRANCHÉS, une maquette essayable** (l. 18130) | le filtre a vu : à essayer ; à ne pas oublier ; lui demander ; reste à trancher ; « 80 % minimum entre chaque arroseur. Portée 5 m : distance ~5,50 m, 6 m » ; « La R-VAN s'utilise lorsqu'on a moins de débit/pression que recommandé » |
| 0 quinvicies octies. ~~Ses maquettes étaient HORS LIGNE depuis dix heures~~ — **RÉPARÉ le 23 ao (l. 18836) | le filtre a vu : lui demander ; « aucune vanne ne mélange deux pluviométries » |
| 0 quinvicies septies. Son message au client et l'allure de ses devis — **LES DEUX SONT CODÉS** (2 (l. 18866) | le filtre a vu : « Voici votre devis… choisir votre date d'intervention » |
| 0 trigies septies. Deux suites de calendrier tombent EN FIN DE MOIS — **CONSTATÉ le 25 août 2026 (l. 19045) | le filtre a vu : à trancher ; « lundi 1er mars 2027 » ; « une date validée à l'envoi puis refusée à la lecture, parce que la fen » |
| 0 trigies quinquies. ~~Cinq suites du devis rougissaient une batterie sur deux~~ — **RÉPARÉES le (l. 19155) | le filtre a vu : « est-ce la charge ? » ; « rougit-elle jouée seule ? » |
| 0 septvicies. La fiche d'entretien — **DEUX MAQUETTES POSÉES, sa décision attendue** (l. 19354) | le filtre a vu : reste à faire ; à trancher ; reste à trancher ; « Planche 2, la molette, mais avec d'un côté les heures qu'on peut bouge » |
| 0 quadragies ter. ~~« Le nouveau chantier fait le plus gros et en gras »~~ — **CODÉ le 16 août (l. 19439) | le filtre a vu : « Le nouveau chantier fait le plus gros et en gras. » |
| 0 quadragies bis. ~~La fiche du banc se figeait quand le veilleur travaillait~~ — **CORRIGÉ le 16 (l. 19471) | le filtre a vu : reste à faire |
| 0 quadragies quater. ~~POURQUOI sa construction échoue~~ — **TROUVÉ le 16 août 2026** (l. 19487) | le filtre a vu : « elle est rapide » |
| 0 quadragies ter. Une PAGE BLANCHE sur son banc n'est presque jamais une panne (l. 19504) | le filtre a vu : reste à faire |
| 0 quadragies. ~~La réduction accordée au client~~ — **CODÉE le 16 août 2026 (B + « Prix accor (l. 19531) | le filtre a vu : lui demander |
| 0 undetricies. L'absence d'une équipe — DESSINÉE le 14 août 2026, en attente de son choix (l. 19675) | le filtre a vu : en attente de |
| 0 tricies nonies bis. Deviner une cause coûte plus cher que la regarder (l. 19707) | le filtre a vu : à trancher |
| ~~0 duodetricies ter (d'origine). Apparence : le mode sombre OU l'accent, à trancher~~ (l. 19760) | le filtre a vu : à éprouver |
| 0 undetricies ter. ~~La page « toutes les maquettes » a pris du retard, en silence~~ — **le contrôle (l. 19878) | le filtre a vu : « un contrôle qui refuse une planche présente sur le disque et absente d » |
| 0 trigies. ~~Dicter dans le devis~~ — **CODÉ le 15 août 2026 (proposition A)** (l. 19972) | le filtre a vu : « rajoute-moi un petit dictaphone en haut à droite comme il y a pour les » |
| 0 novemvicies bis. ~~La ligne du planning disait « matin » quoi qu'il arrive~~ — **CODÉ le 2026-08-1 (l. 20058) | le filtre a vu : reste à lui ; « matin, après-midi ou les deux, mais pas la date » ; « Je veux journée et du 21 au 25 » |
| 0 novemvicies quater. Trois noms proposés — Gunzi, Goonzi, Gunzy (l. 20118) | le filtre a vu : « Oublie le mot Gunzy, on s'en fout pour l'instant, on verra ça plus tar » |
| 0 novemvicies quinquies. ~~« Le nombre de jour en doré »~~ — **CODÉ le 15 août 2026** (l. 20188) | le filtre a vu : à ne pas perdre |
| 0 quinvicies bis. Faire ARRIVER les conditions jusqu'au devis (l. 20302) | le filtre a vu : « dans les réglages, lorsqu'on coche le bouton on/off pour les formalité » |
| 0 tricies. ~~Les trois points de la dictée~~ — **CODÉ le 13 août 2026 (proposition C)** (l. 20601) | le filtre a vu : « juste des points que je puisse cliquer dessus […] pour voir comment ça » |
| 0 septvicies. Cinq boutons carrés, hors des écrans du patron — à trancher (l. 20843) | le filtre a vu : à trancher |
| 0 quinvicies. Deux migrations portent le même numéro — à ranger avant que ça morde (l. 20869) | le filtre a vu : reste à faire |
| ~~0 duovicies. La civilité du client~~ — **tranchée et codée le 13 août 2026** (l. 20941) | le filtre a vu : à rouvrir |
| 0 unvicies. La feuille d'envoi montre deux boutons pleins à la fois (l. 21043) | le filtre a vu : en attente de ; « Il faut qu'il y ait juste qu'un seul bouton. » |
| 0 quaterdecies bis. ~~Un chantier sans adresse n'a plus de chemin pour la saisir~~ — **réglé le 13 a (l. 21151) | le filtre a vu : « ça, c'est au cas où la fiche entière n'a pas été rentrée. Dans ce cas- » |
| 0 nonies. ~~L'écran de connexion est resté dans l'ancienne identité~~ **fait le 12 août 2026** (l. 21161) | le filtre a vu : en attente de |
| ~~0 bis. Si le fil accroche ENCORE chez le patron : le masque, sur iOS~~ — **close le 2026-08-11 par (l. 21484) | le filtre a vu : sur son iphone ; sur son téléphone |
| ~~0 quater. Le bandeau d'alerte est coupé en haut, à l'arrivée sur l'accueil~~ — **tranché le 2026-0 (l. 21550) | le filtre a vu : « Dans ce cas-là, laisse tel quel. » |
| 0 ter. L'agent demande ce qui coûte de l'argent — ~~à faire~~ **fait le 6 août 2026** (l. 21684) | le filtre a vu : « Les questions qui coûtent de l'argent. » |
| 0 quinquies. Lignes vendables et grille de fendage — ~~à faire~~ **fait le 8 août 2026** (l. 21751) | le filtre a vu : lui demander ; « je fais plein de devis et dans un mois tu sauras les remplir tout seul » |
| 0 sexies. Le PDF d'une liste de prix — à trancher avec le patron (l. 21779) | le filtre a vu : à trancher |
| 0 septies. Du planning à la facture — ~~à faire~~ **fait le 8 août 2026** (l. 21836) | le filtre a vu : lui demander |
| 0 decies. La nouvelle direction graphique — en attente de son choix (l. 21859) | le filtre a vu : en attente de |
| ~~0 terdecies. L'action « Nouveau chantier »~~ — **close le 2026-08-11, codée et éprouvée** (l. 21915) | le filtre a vu : à ne pas oublier ; à ne pas perdre |
| 2. Code SMS en renfort de l'acceptation (l. 22146) | le filtre a vu : à rouvrir |
| 7 bis. ~~Le retrait, partout~~ — fait le 10 août 2026 (l. 22228) | le filtre a vu : à essayer |
| ~~9. La ligne sous le nom, dans la liste des chantiers~~ — **tranché et codé le 13 août 2026 : le D, (l. 22277) | le filtre a vu : en attente de |
| 8. L'écran Facture — trois manques signalés par le patron le 10 août 2026 (l. 22317) | le filtre a vu : sur son téléphone ; « plusieurs versions cliquables et dynamiques […] une appli hyper luxe e » |
| [ ] **Le calendrier manque de jours libres sur une base fraîche — la racine (l. 22572) | le filtre a vu : - [ ] |
| [ ] **La batterie rougit sur des suites DIFFÉRENTES à chaque exécution**, et (l. 22582) | le filtre a vu : - [ ] |
| **⏳ UNE PLANCHE À REGARDER : tout télécharger d'un client** (`appli/telecharger-un-client.html`, 22 (l. 22602) | le filtre a vu : à trancher |

