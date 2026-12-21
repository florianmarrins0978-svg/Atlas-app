# Les heures des rappels, codées

21 décembre 2026. Ta planche `appli/heures-des-rappels.html`, ta décision du 20 (aucune limite), puis ton « tu peux coder pas de batterie ».

> **21 décembre 2026 : fusionné.** Ce lot a été pris tel quel dans la branche
> `claude/hopeful-lovelace-852ypw`, avec ceux des sessions 2 et 3, pour une seule
> batterie, sur ta demande (*« tu vas d'abord fusionner avec la session 8 et la
> session 3 […] tu joues une seule batterie pour vous trois »*) : ses 1 702
> lignes s'y retrouvent toutes. Sa migration garde le numéro 0244. La batterie et
> la livraison sur `main` : `docs/lot-fusion-sessions-2-3-8.md`.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| « Heures des rappels » dans Réglages, Notifications | **Codé comme la planche** : la dernière ligne de « Ce que vous réglez », pastille dorée au réveil, « Sur le téléphone », puis « De 8 h à 20 h » en deux capsules moins et plus, et la phrase « Hors de ces heures, ils attendent 8 h. » Regardé à l'écran, à côté de la planche : même dessin | rien à l'écran : la ligne est neuve | `src/app/reglages/notifications/NotificationsClient.tsx` |
| Aucune limite (ta décision du 20) | **Codé** : chaque heure fait le tour du cadran, 23 h puis 0 h ; aucun bouton ne se grise ; une fin avant le début franchit minuit ; une fin égale au début dit « Toute la journée. » | les deux constantes `HEURE_DE_DEBUT` et `HEURE_DE_FIN` | `src/lib/notifications-telephone.ts` |
| 8 h à 20 h par défaut (ta demande du 16) | **Codé** : deux colonnes de l'entreprise, 8 et 20 par défaut, posées sur toutes les entreprises existantes par la migration | | `drizzle/0244_heures_des_rappels.sql` |
| La tournée qui sonne | **Chaque entreprise à ses heures** : la tournée horaire lit les heures de chacune et laisse attendre celles dont ce n'est pas l'heure ; un rappel né la nuit sonne à l'heure de début | le contrôle de l'heure unique en tête de la tournée | `src/server/repositories/notifications-telephone.ts` |
| Quand la ligne paraît | **Comme la planche, plus un cas qu'elle ne montrait pas** : dès qu'un rappel allumé a sa Notification, et aussi quand seul « Lien de devis expiré » sonne, parce qu'il passe par la même tournée et attend les mêmes heures. Gardé par toi le 21 : *« Laisse la »* | | `src/lib/notifications-telephone.ts` (`laTourneeSonne`) |
| Des touches rapides perdaient des pas | **Trouvé en regardant l'écran, corrigé à la racine** : douze « Finir une heure plus tard » rapides menaient de 20 h à 0 h au lieu de 8 h ; douze « Un jour de plus » à 12 jours au lieu de 19. Chaque réponse du serveur reposait la valeur de son geste, déjà dépassée, et la touche suivante partait d'elle. Seule la réponse du dernier geste touche désormais l'écran | le retour en arrière écrit à la main du délai des rappels, remplacé par la dernière valeur acceptée par le serveur | `src/lib/file-d-ecritures.ts` (`suiviDesEcritures`), `NotificationsClient.tsx`, `SurCeTelephone.tsx` |
| Le même défaut dans Réglages, Équipe | **Trouvé par la revue, corrigé du même geste** : douze « Une équipe de plus » menaient à 5 au lieu de 13, douze « Un salarié de plus » à 5 au lieu de 12, à l'écran et en base | rien : ces deux compteurs reposaient la réponse sans garde | `src/app/reglages/VosEquipes.tsx`, `VosSalaries.tsx` |
| L'assistant | **Il sait expliquer le réglage** : une fiche « Choisir à quelles heures les rappels sonnent sur le téléphone » (trouvé par la revue) | | `src/lib/fiches-mode-emploi/reglages.ts` |
| Le fuseau du patron | **Un seul nom** : la règle des heures le lit dans `FUSEAU_DU_PATRON`, et les deux doubles de même sens trouvés par la revue sont partis | `FUSEAU_ARTISAN`, `FUSEAU_PAR_DEFAUT` | `src/lib/jour.ts`, `agenda-externe.ts`, `ics.ts` |
| La planche | **Son commentaire corrigé** : il disait que les deux alertes d'en bas sonnent à toute heure ; seule la réponse d'un client le fait | la phrase fausse | `appli/scripts/heures-des-rappels/composer.mjs` |
| `main` | **Fusionné le 21 décembre** dans `claude/hopeful-lovelace-852ypw`, pour la batterie commune des trois sessions (le niveau 3 l'exige) ; sa livraison suit celle de la fusion | | `docs/lot-fusion-sessions-2-3-8.md` |

## Ce qui se passait

Deux constantes, 8 et 20, vivaient dans `src/lib/notifications-telephone.ts`, et la tournée horaire s'arrêtait en tête pour tout le monde hors de ces heures. Personne ne pouvait les changer.

En lisant la tournée, un point que la planche ne montrait pas : « Lien de devis expiré », rangé dans « Ce qui vous est toujours signalé », ne sonne pas à l'instant. Il passe par la même tournée que les rappels (`tourneeDeLEntreprise`, `envoisCaducs`), donc il obéissait déjà aux 8 h à 20 h. Seule la réponse d'un client sonne à toute heure.

## La correction

- **La règle** (`src/lib/notifications-telephone.ts`) : `HeuresDesRappels`, `HEURES_DES_RAPPELS_PAR_DEFAUT` (8, 20), `heureDePousserLesRappels(maintenant, heures)` en une seule formule (le cas « toute la journée » tombe dans la branche qui franchit minuit), `sonnentToutLeJour` (aucune heure fermée, lu dans la règle même, heure par heure), `heuresRecevables` (entières, de 0 à 23, sinon refusées), `heureVoisine` (le tour du cadran), `laTourneeSonne` (la ligne paraît-elle).
- **La base** : `rappels_heure_debut` et `rappels_heure_fin`, `smallint` de 0 à 23, 8 et 20 par défaut, chacune bornée par un `CHECK`. Ajout seul, défaut constant.
- **Le dépôt** : `lireEtatTelephone` rend aussi les heures ; `ecrireHeuresDesRappels` les écrit sous `withEntreprise`, ou refuse ; la tournée lit les heures dans la requête qui liste les entreprises, et son bilan compte celles qui attendent (`horsHeures`).
- **L'action** : `ecrireHeuresDesRappelsAction`, réservée au patron, qui rend un refus en valeur, comme les autres de l'écran.
- **L'écran** : la ligne, bâtie avec les pièces de l'écran (`PastilleIcone`, `BoutonPas`, la capsule du délai devenue `Capsule`, le petit titre « Sur le téléphone » devenu `SurLeTelephone`), et l'état des heures tenu à côté du choix (`useCeTelephone`), écrit tout de suite et rendu si le serveur refuse. « Toute la journée. » se demande à la règle (`sonnentToutLeJour`), l'écran ne la récrit pas.
- **Seule la réponse du dernier geste touche l'écran** (`suiviDesEcritures`, `src/lib/file-d-ecritures.ts`, à côté de la file qui ordonne les écritures) : chaque écriture prend un numéro, et sa réponse ne s'affiche que si aucune n'est partie depuis. Un refus du dernier geste remet la dernière valeur acceptée. Next envoie déjà les actions une à une (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md:28`), donc la base suivait ; seul l'écran se trompait. Branché sur les quatre pas à pas qui restent touchables pendant leur écriture : délais des rappels, heures, nombre d'équipes, nombre de salariés.
- **Un seul tableau du genre au délai** : `CHAMP_DU_GENRE` (`src/lib/rappels.ts`) couvre désormais les quatre rappels ; `delaiDuRappel` et l'écran (`reglable(genre)`) le lisent ; le type `GenreReglable` remplace sa copie écrite dans l'écran.
- **Un seul fuseau du patron** : `FUSEAU_DU_PATRON` (`jour.ts`), lu par la règle des heures, l'agenda extérieur, l'iCalendar et l'agenda iCloud.
- **Les suites ralentissent le réseau comme un téléphone** (`scripts/_reseau-du-telephone-e2e.ts`) : réponses retardées de 300 ms, puis attente qu'aucune écriture ne soit en route. Le banc, sur la même machine, répond trop vite pour montrer le défaut.

## Ce qui a été fait autrement, et pourquoi

| | Pourquoi |
|---|---|
| **la ligne paraît aussi pour le seul lien expiré**, ce que la planche ne montrait pas | sans cela, un patron qui ne fait sonner que ce lien serait tenu par des heures qu'il ne voit pas et ne peut pas changer. Tu l'as gardé le 21 : *« Laisse la »*. `TODO.md`, `ARCHITECTURE.md` §743 et le commentaire de `laTourneeSonne` le disent |
| **le choix des types se pose en base dans la suite navigateur**, au lieu de l'interrupteur « Notification » | le banc des suites n'a pas de clés de notification, et cet interrupteur y reste grisé, comme sur un serveur sans clés. Ce que ce lot ajoute, les heures et l'apparition de leur ligne, se joue entièrement par l'écran |
| **pas de cas à part pour « toute la journée » dans la règle** | une fin égale au début rend déjà vrai à toute heure dans la branche qui franchit minuit. Le cas à part se testait vert sans servir : la mutation qui le retirait restait verte |
| **une heure hors du cadran est refusée, jamais ramenée** | l'écran n'en envoie pas ; une telle valeur vient d'une page trafiquée, et rien de ce que tu n'as pas choisi ne s'enregistre |
| **le choix de ce qui sonne garde son écriture d'avant** | son interrupteur reste grisé tant que son écriture est en route (`SurCeTelephone.tsx:324`) : deux réponses n'y sont jamais en attente. Une première version du lot l'avait passé par `suiviDesEcritures` sans raison, la revue l'a vu |

## La demande

Le 16 décembre : *« je veux bien un réglage heure des rappels dans réglage notification, comme ça eux ils choisiront. Sinon par défaut tu peux laisser 20h 8h »*.

Le 20 décembre, devant la planche : *« Je veux pas de limite de temps pour les rappelle les utilisateur choisirons d'eux même »*.

Le 21 décembre : *« Tu peux coder pas de batterie »*.

Puis, sur la ligne qui paraît pour le seul lien expiré : *« Laisse la »*. Et sur la batterie : *« Pas de batterie »*.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD \| wc -l` | 36 |
| écrans atteints | `npm run niveau` (la ligne « Écrans atteints », comptée) | 87 : le schéma touché atteint tout ; deux écrans changent, `/reglages/notifications` et `/reglages/equipe` |
| écrans regardés | `npm run voir -- /reglages/notifications --large`, puis la ligne capturée à côté de la planche figée | 1 : `/reglages/notifications`, même dessin que la planche ; `/reglages/equipe` ne change pas d'aspect, il n'a pas été regardé, ses suites l'ont joué |
| appels de la règle des heures | `git grep -n "heureDePousserLesRappels" -- src scripts` | 22 : la tournée, sa définition, l'import, un commentaire, et les lignes de sa suite |
| lecteurs de « toute la journée » | `git grep -n "sonnentToutLeJour" -- src scripts` | 7 : la règle, l'écran (import et emploi), sa suite |
| lecteurs du bilan de la tournée | `git grep -n "horsHeures" -- src scripts` | 4 : le type, ses deux retours, la suite base ; la route le journalise tel quel |
| ce qui appelle la tournée | `git grep -ln "tourneeDesNotifications" -- src scripts` | 3 : le dépôt, la route du planificateur, la suite base |
| ce qui lit l'état du téléphone | `git grep -ln "lireEtatTelephone" -- src scripts` | 3 : le dépôt, la page, la suite base |
| ce qui emploie le tableau du genre au délai | `git grep -n "CHAMP_DU_GENRE" -- src scripts` | 6 : `rappels.ts` (3), l'écran (3) |
| copies du type des quatre rappels | `git grep -n 'Exclude<GenreRappel, "retour-pas-recu">' -- src scripts` | 1 après le lot (la définition) ; 2 avant (l'écran en portait une) |
| pas à pas de l'appli qui écrivent au serveur | `git grep -n -E "[a-zA-Z.]+ [+-] 1\)" -- 'src/app/**/*.tsx' 'src/components/**/*.tsx'`, chaque ligne lue | 5 : les délais et les heures (Notifications), `CompteurRond` sous `VosEquipes` et `VosSalaries` (défaut, corrigés), `JoursTravailles.tsx` (la réponse ne repose rien, `enregistrer`, ligne 179) ; les autres sont un état local (`ContratClient.tsx`, `FeuilleMainDoeuvre.tsx`, la fiche de sécurité) ou une navigation |
| écritures qui reposent la réponse du serveur | `git grep -n -A3 -E "await \w+Action\(" -- 'src/app/**/*.tsx' 'src/components/**/*.tsx' \| grep -E "set[A-Z]\w*\(r\.\w+\)"` | 135, dont 12 reposent une valeur après le lot (14 avant : les deux compteurs de l'équipe) ; aucun n'est un pas à pas, ce sont des choix d'une valeur absolue (`PeriodiciteTva.tsx`, `RythmeTva.tsx`, un interrupteur, une date) : la dernière réponse est celle du dernier choix, rien ne se perd |
| utilisateurs de `suiviDesEcritures` | `git grep -n "suiviDesEcritures(" -- src scripts` | 4 dans `src` (Notifications : délais, heures ; Équipe : équipes, salariés) et 5 dans sa suite |
| suites navigateur qui ouvrent les deux écrans | `grep -ln "reglages/equipe\|reglages/notifications" scripts/*-e2e.ts` | 12, dont 2 neuves (`test-heures-des-rappels-e2e`, `test-compteurs-de-l-equipe-e2e`), plus `test-reste-equipes-e2e` qui touche les compteurs par leur nom : 13 jouées |
| documents qui disaient l'heure fixe | `git grep -ln "entre 8 h et 20 h\|de 8 h à 20 h\|20 h et 8 h\|de 20 h à 8 h\|avant 8 h" -- . ':!CHANGELOG.md' ':!docs/lot-*' ':!docs/prompt-*'` | 7 restants, tous justes : le défaut (deux index de planches, deux suites, la fiche de l'assistant), `restrictions-d-eau.html` (l'arrosage) et `test-ics.ts` (un rendez-vous) ; corrigés : `ARCHITECTURE.md`, `PROJECT_STATE.md`, `docs/DEPLOYMENT.md`, `scripts/banc.mjs`, la route, `TODO.md` (deux lignes), `docs/scaleway-a-transmettre.md` |
| le fuseau du patron écrit en clair | `git grep -n '"Europe/Paris"' -- src \| grep -v TZID` | 1 après le lot (`jour.ts:420`) ; 4 avant |
| export « Mes données » de l'entreprise | `git grep -n "from(entreprises)" -- src/server/repositories/export-entreprise.ts` | 1 : `select()` sans liste, les heures partent avec l'entreprise |
| fiches de l'assistant pour l'écran Notifications | `grep -n 'ecran: "Notifications"' src/lib/fiches-mode-emploi/reglages.ts` | 5 avec la neuve |
| numéros de migration pris ailleurs | `for b in $(git branch -r --sort=-committerdate \| head -25); do git ls-tree --name-only $b drizzle/ \| grep -E '^drizzle/[0-9]{4}' \| sort \| tail -1; done` | 0243 au plus haut (`hopeful-lovelace`), 0242 (`charming-cori`) : ce lot prend 0244 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| la règle des heures, avec la plage de l'entreprise | `git grep -n '"Europe/Paris"' -- src` : le fuseau avait deux autres doubles (`agenda-externe.ts`, `ics.ts`), partis | `git grep -n "heureDePousserLesRappels" -- src scripts` : la tournée et sa suite | `npx tsx scripts/test-notifications-telephone.ts` : 20 sur 20 ; vu rouge sur trois mutations (sans le passage de minuit, le lien expiré oublié, « toute la journée » à 23 heures) |
| le fuseau unique | `git grep -n "FUSEAU_ARTISAN\|FUSEAU_PAR_DEFAUT" -- src scripts` : 0 après | `npm run niveau` : `agenda-externe.ts` et `ics.ts`, rayon de 27 points d'entrée chacun | `npx tsx scripts/test-agenda-externe.ts`, `test-ics.ts`, `test-caldav.ts`, `test-agenda-apple-base.ts` : 0 échec ; `npm run test:e2e -- --seulement "agenda-reglages"` : vert |
| la tournée, par entreprise, et son bilan | `git grep -n "horsHeures" -- src scripts` : aucun autre lecteur ; la route journalise le bilan tel quel (`src/app/api/cron/notifications/route.ts:25`) et `scripts/banc.mjs` n'en lit que le statut | `git grep -ln "tourneeDesNotifications" -- src scripts` : la route, la suite base | `npx tsx scripts/test-notifications-telephone-db.ts` sous `atlas_app` : 9 sur 9, dont le cas neuf ; rouge quand la tournée ignore les heures enregistrées |
| la migration 0244 | `grep -rn "FORCE ROW LEVEL SECURITY" drizzle/ \| grep entreprises` : `entreprises` n'est pas sous FORCE RLS, et la migration n'écrit aucune ligne (défaut constant) | `npm run db:migrate` sous `atlas_owner` | appliquée sur `atlas_test` (« 1 migration(s) appliquée(s) ») puis rejouée à la main par `psql -f`, sans erreur ; les deux `CHECK` lus par `\d entreprises` |
| l'état du téléphone, avec les heures | `git grep -n "EtatTelephone" -- src` : la page le passe entier à l'écran, qui en prend le type | `git grep -ln "lireEtatTelephone" -- src scripts` : la page, la suite base | `npx tsx scripts/test-notifications-telephone-db.ts` : le défaut lu (8, 20) et les heures écrites relues ; `npx tsc --noEmit` : 0 |
| l'action des heures | `git grep -n "exigerProprietaire" -- src/app/reglages/notifications/actions.ts` : la même porte que les quatre autres actions de l'écran | `git grep -n "ecrireHeuresDesRappelsAction" -- src` : `SurCeTelephone.tsx` | `npx tsx scripts/test-ecritures-declarees.ts` : vert ; chaque pas écrit en base par `test-heures-des-rappels-e2e.ts` ; le refus d'un non-patron : pas vérifié par une suite, lu dans `actions.ts` (même forme que `ecrireChoixTelephoneAction`) |
| la ligne à l'écran, et la capsule et le petit titre mis en commun | `git grep -n "inset 0 0 0 1px" -- src/app/reglages/notifications` : la capsule n'est plus écrite qu'une fois ; `git grep -n "Sur le téléphone" -- src` : le petit titre, une fois | `git grep -n "<NotificationDuType\|<Capsule\|<SurLeTelephone" -- src` : les six interrupteurs de type, le délai des quatre rappels, la ligne des heures | `npm run test:e2e -- --seulement "heures-des-rappels,devis-qui-tarde,facture-impayee"` : vert ; la neuve rouge quand la ligne s'affiche toujours ; `npm run voir -- /reglages/notifications --large` |
| le tableau du genre au délai, élargi à l'impayé, lu par l'écran | `git grep -n 'Exclude<GenreRappel, "retour-pas-recu">' -- src` : la copie de l'écran remplacée par `GenreReglable` ; `git grep -n 'genre="' -- src/app/reglages/notifications` : plus aucune paire écrite à la main | `git grep -n "CHAMP_DU_GENRE\|delaiDuRappel" -- src` : le dépôt des rappels, la règle de visibilité, l'écran | `npx tsx scripts/test-rappels.ts` : 0 échec ; `npx tsx scripts/test-rappels-db.ts` sous `atlas_app` : 0 échec ; `test-devis-qui-tarde-e2e`, `test-facture-impayee-e2e` : verts |
| la réponse du dernier geste seule à l'écran (`suiviDesEcritures`) | `git grep -n -E "[a-zA-Z.]+ [+-] 1\)" -- 'src/app/**/*.tsx' 'src/components/**/*.tsx'` : les deux compteurs de l'équipe avaient le défaut, corrigés ; les autres pas à pas ne reposent pas la réponse (inventaire ci-dessus) | `git grep -n "suiviDesEcritures(" -- src scripts` : les quatre pas à pas et sa suite | `npx tsx scripts/test-ecritures-a-la-suite.ts` : 9 sur 9, rouge sur la mutation qui retire la garde ; `test-heures-des-rappels-e2e.ts` rouge sur l'écran d'avant (4 h au lieu de 11 h, 12 jours au lieu de 19) ; `test-compteurs-de-l-equipe-e2e.ts` rouge sur l'écran d'avant (5 au lieu de 13 et de 12) ; vertes après, puis rejouées deux fois |
| les deux compteurs de l'équipe | `git grep -n "setNombre(r\." -- src/app/reglages` : 0 après | `grep -ln "reglages/equipe" scripts/*-e2e.ts` : 9 suites | `npm run test:e2e -- --seulement "absence-equipe,acces-salarie,apprentie-ecole,compteurs-de-l-equipe,essai,jours-dans-equipe,nouveau-compte,poignee-ferme,roles-facturation,reste-equipes,…"` : 13 sur 13 |
| la fiche de l'assistant | `grep -n -i "heure" src/lib/fiches-mode-emploi/reglages.ts` : aucune fiche ne parlait des heures des rappels | `npx tsx scripts/test-mode-emploi.ts` : les questions retrouvent leur fiche | `npx tsx scripts/test-mode-emploi.ts` : 39 sur 39 ; rouge tant que la fiche n'avait pas sa question |
| les documents qui disaient 8 h à 20 h fixes | `git grep -ln "de 20 h à 8 h\|avant 8 h\|HEURE_DE_DEBUT" -- . ':!CHANGELOG.md' ':!docs/lot-*'` : il reste `docs/prompt-planche-heures-des-rappels.md`, ton énoncé recopié, daté d'avant le lot | `node scripts/verifier-memoire.mjs` : les fichiers de mémoire que les sessions lisent | `node scripts/verifier-memoire.mjs` : cohérente |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés, et les gardes pures du dépôt vertes (`test-pas-de-doublon`, `test-pas-de-code-mort`, `test-couches`, `test-pas-de-pansement`, `test-chiffre-dans-la-case`, `test-chartes-lisibles`, `test-aucune-fleche`, `test-nom-cause`, `test-aucun-tiret`, `test-une-seule-recherche`, `test-ecritures-declarees`, `test-todo-sans-titre-menteur`, `garde-tirets`, `garde-doublons`).

## La revue indépendante

Le skill `revue-des-oublis`, en lecture seule, sur l'arbre de travail avant le commit. Douze trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut ailleurs : `git grep -n -E "\(\w+ [+-] 1\)" -- 'src/app/**/*.tsx'`, `CompteurRond.tsx` | `VosEquipes.tsx:47` et `VosSalaries.tsx:142` reposent la réponse ; des touches rapides perdent des pas | **corrigé** : lu `CompteurRond.tsx:49,68` (le pas part du chiffre affiché, le bouton ne se grise qu'aux bornes) ; `scripts/test-compteurs-de-l-equipe-e2e.ts` rouge d'abord (5 au lieu de 13 et de 12), vert après `suiviDesEcritures`, rejoué deux fois |
| la planche contre le code : `appli/scripts/heures-des-rappels/composer.mjs:62-66`, `notifications-telephone.ts` (`laTourneeSonne`) | la ligne paraît pour le seul lien expiré, la planche non ; `TODO.md:747` disait encore la règle de la planche | **gardé, et dit** : l'écart était décidé et écrit dans « fait autrement » ; tu l'as gardé (*« Laisse la »*). `TODO.md:747` le dit désormais |
| les modifications sans preuve : `grep -n "notification-du-type" scripts/*-e2e.ts`, `SurCeTelephone.tsx:324` | `choisir` modifié sans raison : son interrupteur est grisé pendant l'écriture, et le commentaire affirmait un défaut qui n'existait pas | **corrigé** : `choisir` rendu à son code d'avant (le diff n'y montre plus rien), le commentaire de `src/lib/file-d-ecritures.ts` dit pourquoi un interrupteur grisé n'en a pas besoin |
| les noms retirés : `git grep -n "HEURE_DE_DEBUT" -- src TODO.md` | `TODO.md:747` citait les deux constantes supprimées | **corrigé** : `TODO.md:747` dit qu'elles étaient fixes avant le lot ; `git grep -n "HEURE_DE_DEBUT" -- src TODO.md` : 0 |
| les nombres du document : `git diff --name-only origin/main...HEAD \| wc -l` | 26 annoncés, 0 rendus (rien n'était commité), 24 réels | **corrigé** : `git diff --name-only origin/main...HEAD \| wc -l` rejoué après le commit : 36 |
| les écrans regardés : `grep -c "npm run voir" docs/lot-heures-des-rappels.md` | aucun écran n'était noté comme regardé | **corrigé** : la ligne « écrans regardés » des inventaires ; l'écran avait été ouvert (`npm run voir -- /reglages/notifications --large`) et comparé à la planche, sans être écrit |
| l'assistant : `grep -n -i "heure\|nuit" src/lib/fiches-mode-emploi/reglages.ts` | aucune fiche ne parle des heures des rappels | **corrigé** : fiche `reglages-heures-des-rappels` et deux questions ; `npx tsx scripts/test-mode-emploi.ts` rouge sans question, puis 39 sur 39 |
| les phrases de l'heure fixe : `git grep -n "de 20 h à 8 h\|avant 8 h"` | `docs/scaleway-a-transmettre.md:118` et `TODO.md:746` | **corrigé** : `TODO.md:746` et `docs/scaleway-a-transmettre.md:118` disent l'heure de début des rappels, 8 h par défaut ; la même commande ne rend plus que `test-ics.ts:64`, qui parle d'un rendez-vous |
| le fuseau : `git grep -n '"Europe/Paris"' -- src` | `FUSEAU_ARTISAN` (`agenda-externe.ts:87`) et `FUSEAU_PAR_DEFAUT` (`ics.ts:32`), même valeur et même sens que `FUSEAU_DU_PATRON` | **corrigé** : lu les deux commentaires (le fuseau de l'artisan, l'un et l'autre) ; remplacés par `FUSEAU_DU_PATRON`, aucun cycle (`jour.ts` n'importe que `./capitale`) ; suites agenda, iCalendar, CalDAV, iCloud vertes |
| l'écran qui décide : `NotificationsClient.tsx:505` | `heures.debut === heures.fin` récrivait la règle dans l'écran | **corrigé** : `sonnentToutLeJour`, lue heure par heure dans la règle ; son cas compare les 576 réglages à la tournée, rouge sur une mutation |
| le code mort : `git grep -n "refusee\|IssueDEcriture" -- src` | le champ `refusee` n'était lu par aucun appelant ; `IssueDEcriture` exporté sans lecteur | **corrigé** : `refusee` retiré, le type n'est plus exporté ; `npx tsx scripts/test-pas-de-code-mort.ts` vert |
| la table du genre : `NotificationsClient.tsx:162-188` | l'écran appariait encore chaque genre à sa clé à la main, à côté de `CHAMP_DU_GENRE` | **corrigé** : `reglable(genre)` lit la table ; `git grep -n 'genre="' -- src/app/reglages/notifications` : 0 |
| ce qu'elle n'a pas pu vérifier | les pas perdus sur Équipe (établis par lecture) ; le gris de l'interrupteur pendant l'écriture ; l'écran ; la planche dans un navigateur ; les chiffres des suites ; le geste qui fait paraître la ligne par l'interrupteur | **joué ici** : les pas perdus (`test-compteurs-de-l-equipe-e2e.ts`, rouge puis vert), l'écran (`npm run voir`), les suites. **Pas vérifié** : le gris de l'interrupteur dans un navigateur (lu dans `SurCeTelephone.tsx:324`, qu'un `useTransition` met à jour avant le geste suivant) ; la ligne paraissant par l'interrupteur « Notification », qui exige des clés que le banc n'a pas |

## Les tests

| Test | Ce qu'il tient | Vu rouge d'abord |
|---|---|---|
| `test-notifications-telephone.ts`, 7 cas neufs | le défaut 8 h à 20 h, été comme hiver ; minuit franchi ; toute la journée à chaque heure ; « Toute la journée. » pour les 576 réglages, contre la tournée ; une heure refusée hors du cadran ou mal typée ; le tour du cadran ; la migration et le code d'accord ; quand la ligne paraît | oui : la migration absente, puis trois mutations de la règle |
| `test-notifications-telephone-db.ts`, 1 cas neuf et 2 changés | deux entreprises, l'une de 22 h à 6 h, l'autre toute la journée : le matin seule la seconde sonne, à 3 h seule la première ; une heure hors du cadran ne s'écrit pas et ne change rien ; le défaut lu ; la nuit, l'entreprise ordinaire attend | oui, quand la tournée ignore les heures enregistrées |
| `test-heures-des-rappels-e2e.ts` (neuve), 8 cas | par l'écran : pas de ligne par défaut ; la ligne en dernier, 8 h à 20 h, et sa phrase ; neuf « plus tôt » font 23 h, en base aussi ; le rechargement garde ; « Toute la journée. » ; douze touches rapides sur les heures et sur un délai, réseau ralenti ; le rappel coupé, la ligne s'efface | oui : la ligne toujours affichée ; sur l'écran d'avant, 4 h et 12 jours |
| `test-compteurs-de-l-equipe-e2e.ts` (neuve), 2 cas | douze « Une équipe de plus » de 1 à 13, douze « Un salarié de plus » de 0 à 12, à l'écran et en base, réseau ralenti | oui, sur l'écran d'avant : 5 et 5 |
| `test-ecritures-a-la-suite.ts`, 5 cas neufs | seule la réponse du dernier geste s'affiche ; le témoin du défaut ; la valeur ramenée par le serveur ; le refus remet la dernière valeur acceptée ; un refus ancien ne fait rien | oui, quand la garde du dernier geste est retirée |
| `test-mode-emploi.ts`, 2 questions neuves | « je ne veux plus que les rappels sonnent la nuit », « à quelle heure les rappels arrivent » trouvent la fiche | oui : la fiche sans question rougit le contrôle des orphelines |

## La batterie

**Jouée avec la fusion du 21 décembre**, sur ton « oui » à une seule batterie pour les trois sessions : ses suites y sont vertes (`docs/lot-fusion-sessions-2-3-8.md`). Avant cela, **pas jouée** : tu l'avais exclue deux fois (« pas de batterie », puis « Pas de batterie » quand je te l'ai redemandée). Le niveau du lot est 3 (`npm run niveau` : une migration, le schéma, une route d'API), et `main` exige alors `npm run verifier:avant-livraison`. Le lot reste donc sur la branche `claude/zen-johnson-74d5i5`.

Joué à la place, contre PostgreSQL et Redis montés dans ce conteneur : les suites pures et base du lot (sous `atlas_app` pour les suites base), les suites qui emploient ce qui a changé, et 14 suites navigateur, celles des deux écrans touchés et celle de l'agenda, avec la commande que `scripts/monter-base-locale.sh:122` donne. Une tentative sous `atlas_app` pour les suites navigateur a échoué au montage : leurs propres requêtes lisent à travers les entreprises, elles ne sont pas faites pour ce rôle ; la RLS du lot est tenue par les suites base sous `atlas_app`.

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui |
|---|---|
| ~~la batterie~~ jouée le 21 décembre avec la fusion des trois sessions, ses suites vertes ; ~~`main`~~ : la seconde batterie de la fusion, verte, puis la poussée, le 21 décembre (`docs/lot-fusion-sessions-2-3-8.md`) | ~~toi, le oui à la seconde batterie ; puis Claude, la poussée~~ : fait |
| sur ton iPhone : régler une heure, puis voir un rappel sonner à l'heure de début | toi, une fois sur `main` ; pas vérifiable ICI |
