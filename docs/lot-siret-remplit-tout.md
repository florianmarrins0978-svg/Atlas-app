# Le SIRET d'un client remplit sa fiche, sans geste, avec « Annuler »

*Lot du 30 décembre 2026, branche `claude/friendly-wright-xn3y45`, parti de `main` `4b554e08a`.*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Au quatorzième chiffre, la fiche se remplit sans toucher de bouton | **Fait** : nom, adresse, et pour une mairie son téléphone et son e-mail ; le n° TVA confirmé suit | `useFicheDuClient`, `src/components/atlas/RegistreSousLeSiret.tsx` ; `remplirDepuisLeSiret`, `src/lib/reprise-du-registre.ts` |
| Le nom et l'adresse arrivent vite | **Fait** : 0,6 à 1,6 s sur le vrai registre ; le n° TVA ensuite, 4 à 6 s (VIES) | `ficheDuRegistrePourUnClient` et `numeroTvaConfirme`, `src/server/registre-entreprises.ts` |
| Ce qu'il a déjà tapé reste | **Fait** : seules les cases vides se remplissent, par la règle de la dictée et du client retrouvé | `champsARemplir`, `src/lib/coordonnees-dictees.ts` |
| Un retour à chaque fois | **Fait** : « Annuler » rend chaque case, le n° TVA venu après compris ; un autre SIRET défait d'abord le premier | `annulerLeRemplissage`, `fusionnerLesRemplissages` |
| Le téléphone et l'e-mail d'une mairie | **Fait** : l'annuaire de service-public.fr, à son SIRET exact | `src/server/annuaire-administration.ts` |
| Le téléphone d'une entreprise | **Impossible** : aucun registre public ne le publie | `src/lib/registre-entreprises.ts` (le registre ne rend ni téléphone ni e-mail) |
| Le code service d'une administration | **Impossible** : aucun registre ne le donne, il vient sur sa commande | la case dit « Sur la commande » |
| Le n° TVA d'une entreprise | **Fait** : seulement s'il est confirmé par VIES (une entreprise en franchise n'en a pas) | `numeroTvaConfirme` |
| L'envoi d'une mairie | **Corrigé** : son standard est un fixe, l'envoi part par e-mail, plus par SMS | `canalDevine`, bâti sur `canalPourJoindre`, `src/lib/message-client.ts` |
| Jamais VIES pour une administration | **Tenu au serveur** : la page de confidentialité le promet ; seul l'écran le tenait | `numeroTvaConfirme`, `src/server/registre-entreprises.ts` |
| Le n° TVA tiré du SIREN dans Réglages | **Corrigé** : il s'écrivait « FRNaN384 560 942 » ; la migration 0282 répare ceux déjà écrits ; celui d'un autre SIREN se récrit à « Reprendre », même un autre jour | `numeroTvaFrancais`, `numeroTvaAReecrire`, `src/lib/autoliquidation.ts` ; `drizzle/0282_tva_tiree_sans_nan.sql` |

## Ce qui se passait

Sous le SIRET d'un client, une carte montrait la fiche du registre et attendait « Reprendre ces informations ». Le n° TVA ne se posait jamais en vrai : VIES répondait en 4,7 à 6,2 s et le code le coupait à 4 s ; il répondait aussi « occupé » une fois sur deux à cinq fois sur six. Aucune mairie ne recevait son téléphone. Et dans Réglages, le n° TVA tiré du SIREN s'écrivait « FRNaN… » : le SIREN y est montré espacé, et la clé se calculait sur `Number("384 560 942")`.

## La correction

- La carte et son geste partent des deux écrans du client (la fiche de création, sa feuille sur l'accueil, « Ses coordonnées ») ; Réglages garde les siens.
- La fiche arrive sans le n° TVA, qui suit par une seconde question à la même route (`?tva`). Chacune écrit dans l'écran tel qu'il est à son arrivée.
- Les cases vides seules se remplissent. Deux corrections restent : une mairie passe sur Public, « Entreprise » allumée par le nom se fige.
- VIES : dix secondes en tout, redemandé tout de suite tant qu'il répond « occupé », quatre demandes au plus.
- Le n° TVA ne se demande à VIES ni pour une administration ni pour un SIRET que le registre ne connaît pas : le serveur redemande le registre.
- `canalDevine`, bâti sur la règle de l'envoi (`canalPourJoindre`), et `genreDuNumero` remplacent quatre copies de « un téléphone, donc SMS » et les deux copies de la règle du portable de l'Urssaf.
- Réglages : le n° TVA juste d'un autre SIREN se récrit à « Reprendre » (`numeroTvaAReecrire`), lu sur le numéro lui-même, plus sur une mémoire de l'écran ouvert.
- `numeroTvaFrancais` lit les chiffres seuls ; la migration 0282 recalcule les « FRNaN » déjà en base, de leurs propres chiffres.
- La page de confidentialité nomme l'annuaire (version 0.3).

## Ce que la correction a supprimé

- La carte « Reprendre ces informations » sous le SIRET d'un client, avec `repriseDuRegistre`, `ligneDeLaFiche`, `phraseDeLaReprise` et le type `RepriseDuRegistre` (`git diff 4b554e08a -- src | grep '^-export'`).
- Quatre copies de « un téléphone, donc SMS » (`git grep -n '? "sms" :' 4b554e08a -- src` : 4 ; aujourd'hui 0) et les deux copies de la règle du portable de l'Urssaf, `branchement.ts` et `avance-immediate.ts` (`git grep -nE '\[67\]|\[6-7\]' 4b554e08a -- src` : 2 ; aujourd'hui 0 hors du commentaire de `genreDuNumero`, qui cite le motif officiel).
- La seconde règle du canal que la première version du lot avait écrite dans `canal-client.ts` (`git diff 4b554e08a -- src/lib/canal-client.ts` : vide) : `canalDevine` ne calcule plus que le cas où `canalPourJoindre` laisse choisir.
- La décision « pas de VIES pour une administration » dans l'écran (`lireLaTvaDuClient`), et la mémoire de séance qui décidait, dans Réglages, quel n° TVA récrire.
- Des chiffres sans commande dans les commentaires (« 742 fiches relevées », « trois sur six », « deux sur trois ») : remplacés par ceux que donnent les commandes des inventaires.
- La fiche qui attendait VIES (`Promise.all` avec `tvaConfirmee`), la coupure de VIES à quatre secondes, et dans ce lot même l'attente d'une seconde entre deux demandes (un `setTimeout` que rien ne justifiait).
- Le remplacement du nom et de l'adresse tapés, que la première version du lot faisait encore.
- La copie de « a, b et c » que la phrase de la ligne verte portait depuis l'ancienne carte (`phraseDeLaReprise` sur `main`) : elle prend `enListe` (`src/lib/en-liste.ts`), trouvée le 2 janvier 2027 en recherchant le calcul de chaque fonction du lot, sur sa question « Pas de doublon ? ».

## Ce qui a été fait autrement, et pourquoi

- **Le nom et l'adresse qu'il a tapés restent.** Sans geste, remplacer ce qu'il a écrit lui reprendrait sa main ; la variante B de sa planche du 28 décembre, la seule sans geste, le promettait : *« B ne remplace jamais une case déjà tapée »*. S'il veut que le nom du registre remplace le sien, c'est à lui de le dire (`TODO.md`).
- **Réglages garde sa carte et son bouton** : c'est sa propre fiche, et sa planche du 4 décembre 2026 (§640) ; il n'a pas demandé d'y toucher.
- **Une entreprise ne reçoit ni téléphone ni e-mail** : le registre des entreprises ne les publie pas, et rien ne s'invente (`CLAUDE.md` §4).
- **Les pièces déjà émises avec « FRNaN » ne changent pas** : leur en-tête est figé, comme la loi le veut. Combien il y en a chez lui : pas vérifiable ici (`TODO.md`).
- **Aucun signe d'attente sous le SIRET** : la fiche arrive en 0,6 à 1,6 s, le n° TVA ensuite en silence ; un écran qui ne change rien de sa place (`CLAUDE.md` §3).

## La demande

> avec le siret, on peut pas avoir le numéro de téléphone?

> Et le numéro de tva si il y en as un il s'affiche lorsque lon tape le siret ?

> En gros, ce que j'aimerais, c'est qu'à partir du moment où je tape le siret, toutes les informations de la fiche qui peuvent être remplies automatiquement, qu'elles se remplissent. J'ai pas besoin de planche pour ça.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only $(git merge-base origin/main HEAD) HEAD \| wc -l`, après la fusion de `origin/main` | 37 |
| écrans atteints | `npm run niveau` (ligne « Écrans atteints ») | 90 |
| les écrans qui lisent le registre sous un SIRET | `git grep -n 'useFicheDuRegistre<\|useFicheDuRegistre(\|useFicheDuClient(' -- src \| grep -v 'export function'` | 4 (Réglages, `useFicheDuClient`, la fiche de création, « Ses coordonnées ») |
| les copies de « a, b et c » écrites en ligne | `git grep -n 'slice(0, -1).join(", ")' -- src \| grep -v en-liste.ts` | 11, aucune dans les fichiers du lot (celle de `reprise-du-registre.ts` retirée le 2 janvier 2027) ; les autres sont la dette inventoriée dans `docs/doublons-et-rustines.md` |
| les fonctions que le lot exporte, chacune cherchée par son nom et par son calcul | `git diff $(git merge-base origin/main HEAD) HEAD -- src \| grep -E '^\+export'` | 21 ; aucun nom en double (`git grep -nE "export (async )?(function\|const\|type) <nom>\b" -- src` : 1 chacun) ; un calcul en double, la liste ci-dessus |
| ceux qui remplissent le vide d'une fiche | `git grep -n 'champsARemplir(' -- src \| grep -v 'export function'` | 3 (la reconnaissance, la dictée, le SIRET) |
| les copies de « un téléphone, donc SMS » | `git grep -n '? "sms" :' 4b554e08a -- src`, puis sans `4b554e08a` | 4 sur `main`, 0 après |
| les règles qui devinent le canal des coordonnées | `git grep -nE 'canalPourJoindre\(\|canalDevine\(' -- src \| grep -v 'export function'` | 2 fonctions dans `message-client.ts`, `canalDevine` appelle `canalPourJoindre` ; 6 écrans lisent la première, 3 la seconde |
| la règle du portable écrite en dur | `git grep -nE '\[67\]\|\[6-7\]' 4b554e08a -- src`, puis sans `4b554e08a` | 2 sur `main` (`branchement.ts:388`, `avance-immediate.ts:134`), 0 après hors du commentaire qui cite le motif officiel |
| ceux qui calculent la clé du n° TVA | `git grep -n 'numeroTvaFrancais(' -- src \| grep -v 'export function'` | 5 ; un seul lui passait un SIREN espacé (`IdentiteClient.tsx`, par `sirenDepuisSiret`, `src/lib/siren.ts:12`) |
| la formule de la clé | `git grep -nE '12 \+ 3' -- src drizzle` | 4 lignes : le calcul dans le code (`autoliquidation.ts:160`) et dans la migration (ligne 45), chacun cité par un commentaire (`autoliquidation.ts:120`, migration ligne 14) ; la migration ne peut pas appeler le code, sa suite compare les deux |
| les pièces qui figent un n° TVA tiré de la fiche de l'entreprise | `git grep -n 'entrepriseNumeroTva\|acheteurNumeroTva' -- src/server/db/schema.ts src/server/repositories` et `grep -n numero_tva drizzle/0264*.sql` | 4 : `devis` et `factures` (`entreprise_numero_tva`), l'en-tête figé du contrat d'entretien (`contrats_entretien.en_tete_fige`), les factures de Cause à l'artisan (`factures_atlas.acheteur_numero_tva`) ; la première version de ce document en comptait 2 (trouvé par la seconde revue) |
| la table réparée, sous FORCE RLS | `grep -rn 'FORCE ROW LEVEL SECURITY' drizzle/ \| grep -c entreprises` | 1 |
| ceux qui demandent à VIES | `git grep -n 'demanderAVies(' -- src \| grep -v 'export async function'` | 1 (`numeroTvaConfirme`, qui redemande d'abord le registre) |
| les mairies de l'annuaire, avec SIRET, téléphone, e-mail | `U=https://api-lannuaire.service-public.fr/api/explore/v2.1/catalog/datasets/api-lannuaire-administration/records; M='pivot like "\"type_service_local\": \"mairie\""'; for w in "$M" "$M and siret is not null" "$M and telephone is not null" "$M and adresse_courriel is not null"; do curl -s -G "$U" --data-urlencode limit=0 --data-urlencode "where=$w"; done` (lire `total_count`) | 35 812 mairies ; 35 808 avec SIRET, 35 781 avec téléphone, 35 376 avec e-mail |
| les SIRET que tapent les suites navigateur | `grep -ohE "\"[0-9]{14}\"\|'[0-9]{14}'" scripts/test-*-e2e.ts \| sort -u` | 12, dans 6 suites ; hors de la suite de ce lot (dont la route est simulée), aucun n'est connu du vrai registre : 4 mal formés, 4 bien formés que le registre ne connaît pas, et `21440001200016` que Cause pose sans qu'il soit tapé (vérifié par `curl https://recherche-entreprises.api.gouv.fr/search?q=<siret>` pour chacun) |
| la durée de VIES | `for n in 49384560942 59542051180 78211802335; do for i in $(seq 1 8); do curl -s -o v.json -w '%{time_total} ' "https://ec.europa.eu/taxation_customs/vies/rest-api/ms/FR/vat/$n"; <lire isValid, userError>; done; done` | 24 demandes : 8 « valide » en 4,7 à 6,2 s, 3 « invalide » (la mairie) en 4,9 à 5,1 s, 13 « occupé » en 0,35 à 2,5 s |
| la règle du code contre le vrai VIES | un script de quatre lignes : `import { demanderAVies } from "./src/server/tva-europeenne"` puis, N fois, `await demanderAVies(i % 2 ? "FR59542051180" : "FR49384560942")`, lancé par `NODE_USE_ENV_PROXY=1 npx tsx` | 18 essais : une seule redemande, 7 « valide » sur 8 (l'échec : deux « occupé » en 0,5 s) ; quatre demandes au plus, 10 sur 10, en 3,9 à 5,0 s |
| la durée de l'annuaire | `for i in 1 2 3 4 5; do curl -s -o /dev/null -w '%{time_total}\n' 'https://api-lannuaire.service-public.fr/api/explore/v2.1/catalog/datasets/api-lannuaire-administration/records?where=siret%3D%2221180233500011%22&select=siret,telephone,adresse_courriel&limit=5'; done` | 0,51 à 0,72 s |
| la durée du registre | `for i in 1 2 3 4 5; do curl -s -o /dev/null -w '%{time_total}\n' 'https://recherche-entreprises.api.gouv.fr/search?q=38456094200045'; done` | 0,39 à 0,77 s |
| les écrans regardés | `npx tsx voir-siret.mts`, `voir-reglages.mts`, `voir-ecrans.mts`, `voir-facture.mts` (scripts Playwright de la session, hors du dépôt : un serveur à elle, les vrais services), puis l'image lue | 6 : la fiche de création, Réglages, la page de confidentialité, « Ses coordonnées », la facture d'un chantier, la fiche d'un passage (le détail plus bas) ; la création de compte, pas jusqu'à sa question du n° TVA (la raison plus bas) |

Les 90 écrans atteints le sont par le rayon de `src/lib/reprise-du-registre.ts`, `src/lib/tva-europeenne.ts` et `src/lib/annuaire-administration.ts` (188 points d'entrée) : ce qu'ils y lisent et qui change, c'est la fiche du registre (trois écrans), le canal deviné (la fiche de création, la facture, la fiche d'un passage) et le n° TVA tiré du SIREN (Réglages ; la création de compte lui passe déjà des chiffres seuls, `src/lib/creation-compte.ts:475`, son résultat ne change pas). Les six écrans qui lisent `canalPourJoindre` (le devis complet, l'export, l'acompte, l'avoir, le contrat, les dates du mois) ne changent pas : la fonction est la même qu'à `main` (`git diff 4b554e08a -- src/lib/message-client.ts` n'ajoute que `canalDevine`, son import et deux lignes de commentaire). Les autres ne lisent rien de ce qui a bougé : pas regardés un à un.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la fiche remplit sans geste, le vide seul (`remplirDepuisLeSiret`) | `git grep -n 'champsARemplir(' -- src` : 3, la même règle | `git grep -n 'remplirDepuisLeSiret(' -- src` : la fiche de création, sa feuille, « Ses coordonnées » | `test-reprise-du-registre.ts` (29 cas) ; `test-registre-sous-le-siret-e2e.ts` (25 cas) ; `test-client-reconnu-e2e`, `test-fiche-sans-pastille-e2e`, `test-repartir-du-client-e2e`, `test-modifier-client-e2e` |
| le n° TVA suit la fiche (`numeroTvaConfirme`, `?tva`, `useFicheDuClient`) ; le serveur refuse VIES à une administration et à un SIRET inconnu | `git grep -n 'useFicheDuRegistre' -- src` : Réglages n'a pas de suite, son chemin est inchangé (`complete` vrai d'office) | `git grep -n 'useFicheDuRegistre\|useFicheDuClient\|numeroTvaConfirme' -- src` : les mêmes, et Réglages par le crochet commun | les deux suites ci-dessus ; Réglages joué contre le vrai registre et le vrai VIES (`voir-reglages.mts`) : la reprise, les mêmes chiffres retapés sans redemande, un autre SIRET |
| VIES : dix secondes en tout, quatre demandes au plus | `git grep -n 'AbortSignal.timeout' -- src/server` : chaque service a son délai, aucun ne redemande | `numeroTvaConfirme` seul | `test-reprise-du-registre.ts` : faux VIES valide, invalide, en panne, muet, occupé une fois, toujours occupé, occupé puis muet ; le vrai VIES, 10 sur 10 |
| `canalDevine`, bâti sur `canalPourJoindre` ; `genreDuNumero` | `git grep -n '? "sms" :' -- src` : 0 ; `git grep -nE '\[67\]\|\[6-7\]' -- src` : 0 hors commentaire | la fiche de création, la facture, la fiche d'un passage (deux endroits), l'inscription à l'avance immédiate (`branchement.ts`, `avance-immediate.ts`) ; les six écrans de `canalPourJoindre`, inchangée | `test-canal-client.ts` (dont « deviner ne contredit jamais la règle de l'envoi », rouge sur un mutant), `test-numero-telephone.ts`, `test-urssaf-branchement.ts`, `test-urssaf-avance-immediate.ts`, `test-urssaf-client.ts`, `test-avance-immediate-db.ts` (16) ; `test-envoyer-la-facture-e2e`, `test-facture-au-client-e2e`, `test-envoi-whatsapp-e2e`, `test-fiche-chantier-e2e`, `test-facture-x-de-l-ecran-e2e`, `test-facture-sans-devis-e2e`, `test-siret-facture-cause-e2e`, `test-ligne-planning-e2e`, `test-planning-memoire-e2e` |
| `numeroTvaFrancais` sur les chiffres seuls ; `numeroTvaAReecrire` | `git grep -n 'numeroTvaFrancais(' -- src` : 5, un seul passait des espaces ; la création de compte lui passe déjà des chiffres (`creation-compte.ts:475`) | `git grep -n 'numeroTvaFrancais(\|numeroTvaAReecrire(' -- src` : Réglages, la création de compte, l'autoliquidation, la fiche du registre | `test-documents-en-regle.ts` (42, dont la règle de récriture, rouge sur un mutant), `test-creation-compte.ts` (25), `test-creer-son-compte-e2e`, `test-entreprises-et-sous-traitance-e2e` ; Réglages joué : FR49384560942, l'écran rechargé, puis FR78211802335 (avec l'ancienne règle, FR49384560942 restait) |
| la migration 0282 | `grep -rn 'FORCE ROW LEVEL SECURITY' drizzle/ \| grep -c entreprises` : 1 ; sous FORCE RLS, boucle par entreprise et compte de chaque écriture ; `git grep -n 'FRNaN' -- src` : un commentaire seul (`autoliquidation.ts:157`) | `entreprises.numero_tva`, lu par l'en-tête des pièces | `test-migration-0282-base-habitee.ts` (5 cas, rouge sans le contexte par entreprise) ; appliquée à la base locale sous le rôle propriétaire |
| la page de confidentialité 0.3 | `test-confidentialite-suit-le-registre.ts` | la page publique, sa copie de l'appli, `docs/RGPD.md`, `versions.ts` | `test-confidentialite-suit-le-registre`, `test-pages-legales-uniques` ; la page ouverte et la ligne de l'annuaire lue |

`npx tsc --noEmit` : vert. `npx eslint` sur les fichiers du lot : 0. Suites en base, sur la base montée : `test-siret-au-registre-db` (3), `test-factures-atlas-db` (22), `test-relances-facture-cause-db` (15), `test-facture-d-acompte-db` (51) : 0 rouge. Navigateur, sur l'état fusionné avec `origin/main` : 17 suites sur 17 (les seize du lot et `test-coordonnees-depuis-accueil-e2e`).

## Les écrans regardés

- La fiche de création, vraie, contre le vrai registre, le vrai annuaire et le vrai VIES : une mairie (`21180233500011`) passe sur Public avec « 02 48 54 02 61 » et son e-mail, l'envoi sur E-mail, « Annuler » rend tout ; une entreprise (`38456094200045`) : son nom et son adresse en 1,6 s, son n° TVA FR49384560942 à 6,6 s.
- Réglages, identité : le SIRET A puis le SIRET B, chacun repris, et le n° TVA tiré juste (FR49384560942, puis FR78211802335 : celui du second remplace celui du premier).
- La page de confidentialité : la ligne de l'annuaire, et la version 0.3.
- « Ses coordonnées », vraie, contre les vrais services : un client sous Entreprise sans téléphone ni e-mail, le SIRET d'une mairie tapé ; la ligne dit « Repris du SIRET : adresse, téléphone et e-mail. Client public. », le téléphone 02 48 54 02 61 et l'e-mail de la mairie posés, Public allumé ; « Annuler » rend les cases vides et Entreprise.
- La facture d'un chantier dont le client a un fixe et un e-mail, sans canal convenu : « E-mail » choisi, « À accueil@exemple.fr » (la base de la session, pas la sienne).
- La fiche d'un passage, ce même client nommé : « Envoyé par » sur E-mail.
- La création de compte : pas regardée jusqu'à sa question du n° TVA (une question par page, une dizaine avant elle) ; elle passe déjà des chiffres seuls à la clé (`src/lib/creation-compte.ts:475`), son résultat ne change donc pas ; `test-creation-compte.ts` (25) et `test-creer-son-compte-e2e` sont verts.

## La revue indépendante

Deux revues, chacune par un agent qui ne voyait que la demande, le diff et les trois premières sections.

**La première** (sur la première version du lot) a rendu 13 trouvailles :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce que sa demande voulait : `git diff 4b554e08a -- src/lib/reprise-du-registre.ts` | 1. le nom et l'adresse tapés étaient remplacés sans geste | corrigé : le vide seul (`grep -n champsARemplir src/lib/reprise-du-registre.ts`) |
| un doublon, le nom et le calcul : `git grep -n 'champsARemplir' -- src` | 2. une seconde règle « remplir le vide » | corrigé : la règle de la dictée sert (`git grep -n 'champsARemplir(' -- src` : 3) |
| le même défaut ailleurs : `git grep -n '? "sms" :' -- src` | 3. le standard d'une mairie recevait les devis par SMS | corrigé : `canalDevine` ; `git grep -n '? "sms" :' -- src` : 0 |
| la mémoire du dépôt : `ls docs/lot-*.md` | 4. pas de document de retour | ce document, `docs/lot-siret-remplit-tout.md` |
| la mémoire du dépôt : `grep -n AuRegistre HANDOVER.md` | 5. `HANDOVER.md` disait encore la carte sous le SIRET d'un client | corrigé : `HANDOVER.md:814` ne la dit plus qu'à l'inscription et dans Réglages |
| les appelants non joués : `scripts/test-registre-sous-le-siret-e2e.ts` lu | 6. aucun cas de frappe pendant l'attente, ni de réponse tardive | corrigé : des cas à route retardée (`grep -n retardsDeTva scripts/test-registre-sous-le-siret-e2e.ts` : 10 lignes), rouges sans la garde |
| les écrans non regardés : `npm run niveau` | 7. Réglages n'a pas de suite, et les écrans vus n'étaient pas inventoriés | Réglages joué contre les vrais services (`voir-reglages.mts`, script de la session) ; la suite permanente reste dans `TODO.md` |
| le même défaut ailleurs : `src/app/reglages/identite/IdentiteClient.tsx` lu | 8. Réglages gardait le n° TVA du premier SIREN | corrigé, d'abord par `tvaTiree`, puis, sur la seconde revue, par `numeroTvaAReecrire` (`src/lib/autoliquidation.ts`) |
| ce que le retour défait : `src/app/chantiers/nouveau/FormulaireNouveauChantier.tsx` lu | 9. « Annuler » perdait la marque d'une case posée par Cause | corrigé : `marquesOteesParLeSiret` ; un cas navigateur, rouge sans |
| ce que sa demande voulait : `src/lib/registre-entreprises.ts` lu | 10. le code service ne se remplit pas | écarté : le registre n'en publie pas (`grep -c 'code_service\|codeService' src/lib/registre-entreprises.ts` : 0) ; la case dit « Sur la commande » |
| une rustine : `git grep -n setTimeout -- src/server/tva-europeenne.ts` | 11. une attente d'une seconde entre deux demandes à VIES | supprimée : redemande immédiate (`git grep -c setTimeout -- src/server/tva-europeenne.ts` : 0) |
| la mémoire du dépôt : `src/app/clients/[id]/coordonnees/SesCoordonnees.tsx` lu | 12. un commentaire périmé dans « Ses coordonnées » | corrigé (`SesCoordonnees.tsx`, le commentaire de `casesDuSiret`) |
| une liste sans sa commande : `docs/lot-siret-remplit-tout.md` lu | 13. des mesures sans leur commande | les commandes sont dans « Les inventaires » de `docs/lot-siret-remplit-tout.md`, une par liste |

En jouant Réglages, la session a trouvé de plus « FRNaN » (corrigé à la racine, et la migration 0282) ; en remesurant VIES pour ce document, que ses réponses allaient jusqu'à 6,2 s (coupées à 6) et qu'elles retenaient le nom et l'adresse : séparés, dix secondes en tout, quatre demandes au plus.

**La seconde** (sur l'état d'avant la fusion, n° TVA séparé compris) a rendu 13 trouvailles :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| un doublon, le calcul et non le nom : `git grep -n 'canalPourJoindre\|canalDevine' -- src` | 1. `canalPourJoindre` (`message-client.ts`) devinait déjà le canal pour six écrans ; `canalDevine` était une seconde règle, et les deux divergeaient pour un portable et un e-mail | corrigé : `canalDevine` vit à côté et appelle `canalPourJoindre`, ne tranchant que là où elle laisse choisir (`src/lib/message-client.ts`) ; un cas éprouve l'accord sur 15 couples (`scripts/test-canal-client.ts`), rouge sur un mutant |
| une règle de `CLAUDE.md`, « un écran ne décide de rien » : `git show 4b554e08a:src/server/registre-entreprises.ts \| grep -n administration` | 2. « jamais VIES pour une administration » ne vivait plus que dans l'écran ; la route `?tva` demandait à VIES pour n'importe quel SIRET bien formé | corrigé : `numeroTvaConfirme` redemande le registre et refuse une administration ou un SIRET inconnu ; la ligne de l'écran supprimée ; cas dans `scripts/test-reprise-du-registre.ts`, rouge sur un mutant |
| une liste sans sa commande juste : `git grep -n 'entrepriseNumeroTva\|acheteurNumeroTva' -- src/server` | 3. les pièces qui figent un n° TVA : 4, pas 2 (le contrat d'entretien envoyé, les factures de Cause à l'artisan) | corrigé : l'inventaire, l'en-tête de `drizzle/0282_tva_tiree_sans_nan.sql` et `TODO.md` les nomment toutes |
| le même défaut ailleurs : `git grep -nE '\[6-7\]\|\[67\]' -- src` | 4. la règle du portable restait écrite dans `avance-immediate.ts` (`[6-7]`) | corrigé : `particulierPourUrssaf` lit `genreDuNumero`, dont le commentaire cite le motif officiel de l'Urssaf qu'elle reproduit à l'identique ; `scripts/test-urssaf-avance-immediate.ts` vert |
| le même défaut ailleurs : `grep -n tvaTiree src/app/reglages/identite/IdentiteClient.tsx` | 5. la correction de Réglages (`tvaTiree`) ne tenait que l'écran ouvert : rouvert, le n° du premier SIREN restait | corrigé : `numeroTvaAReecrire`, lu sur le numéro lui-même ; Réglages rejoué (`voir-reglages.mts`), écran rechargé entre les deux SIRET : FR78211802335 ; avec l'ancienne règle, FR49384560942 restait |
| un écran touché non regardé : `npm run niveau` comparé à « Les écrans regardés » | 6. « Ses coordonnées », la facture, la fiche d'un passage, la création de compte | trois regardés contre les vrais services (`voir-ecrans.mts`, `voir-facture.mts`, scripts de la session) ; la création de compte non : elle passe déjà des chiffres seuls (`src/lib/creation-compte.ts:475`) |
| la mémoire du dépôt : `sed -n 100,106p 'src/app/clients/[id]/coordonnees/SesCoordonnees.tsx'` | 7. un commentaire de « Ses coordonnées » disait que le registre remplace l'adresse | corrigé (`SesCoordonnees.tsx`, le commentaire de `casesDuSiret`) |
| la mémoire du dépôt : `grep -n 'remplirDepuisLeSiret\|ficheDuRegistrePourUnClient' ARCHITECTURE.md` | 8. `ARCHITECTURE.md` §783 disait encore « le nom et l'adresse remplacent », la carte, et VIES dans `ficheDuRegistrePourUnClient` | corrigé (`ARCHITECTURE.md` §783) |
| une liste sans sa commande : `grep -n '12 + 3' drizzle/0282_tva_tiree_sans_nan.sql` | 9. des chiffres sans commande (742 fiches, trois sur six, deux sur trois, cinq sur six) ; la formule de la clé mal comptée | corrigé : remesurés par commande (l'annuaire, `src/lib/annuaire-administration.ts`) ou remplacés par ceux des inventaires (VIES, `src/server/tva-europeenne.ts`, `src/lib/tva-europeenne.ts`) ; la formule comptée ligne par ligne |
| la mémoire du dépôt : `git status --porcelain` | 10. la migration, sa suite et ce document hors de git ; `origin/main` avancé de deux commits | corrigé : commités, `origin/main` refusionné (le conflit de `CHANGELOG.md` résolu en gardant les deux entrées), les suites rejouées sur l'état fusionné |
| une rustine : `git grep -n 'canalDevine(' -- src/app` | 11. `canalDevine(...) ?? "email"` dans trois lignes d'écran | écarté : le défaut existait sur `main` (`telephone ? "sms" : "email"`, `git show 4b554e08a:src/app/chantiers/[id]/facture/FactureClient.tsx`) ; sans aucune coordonnée, la facture et la fiche d'un passage ouvrent la case de l'e-mail à remplir, la fiche de création n'en choisit aucune ; le changer change deux écrans qu'il n'a pas demandé de changer (§0.5) |
| la mémoire du dépôt : `grep -n 'article 12\|pas de suite navigateur' TODO.md` | 12. `TODO.md` parlait encore de la version 0.2, et le point « Réglages sans suite navigateur » y était trois fois | corrigé : 0.2 et 0.3 ; la ligne de ce lot retirée de `TODO.md`, celle du 28 décembre reste |
| un doublon : `FormulaireNouveauChantier.tsx`, lignes 375 à 395 et 580 à 590, lues | 13. deux retours sur la fiche de création : `posesParAtlas` (« Ce n'est pas lui ») et le remplissage (« Annuler »), recollés par `marquesOteesParLeSiret` | écarté : deux sources, deux retours qui ne font pas la même chose (le premier vide ce que la reconnaissance a posé, le second rend ce qui était là avant le SIRET) ; les fondre réécrirait la reconnaissance, hors du lot ; la colle tient en trois lignes de `FormulaireNouveauChantier.tsx`, et un cas de `scripts/test-registre-sous-le-siret-e2e.ts` la tient |
| ce qu'elle n'a pas pu vérifier | le code service par l'annuaire de Chorus Pro ; la case du n° TVA coupée à 390 px sur `main` ; si les gardes attrapent le doublon 1 ; les pièces « FRNaN » chez lui ; la migration et sa suite ; la fusion | le code service et la case à 390 px restent dans `TODO.md` ; les gardes n'ont pas attrapé le doublon 1 (`test-pas-de-doublon.ts` vert avant la correction : les deux fonctions n'avaient ni le même nom ni la même forme) ; les pièces chez lui restent à compter ; la migration et sa suite sont jouées (0282 appliquée, 5 cas verts, rouge sans le contexte par entreprise) ; la fusion est faite et rejouée |

**Le 2 janvier 2027**, sur sa question (« Pas de doublon de rustine ? »), la session a repassé chaque ligne de code que le lot ajoute sous `src/` : les `??`, les `catch`, et le calcul de chacune des 21 fonctions exportées. Une copie trouvée et retirée (« a, b et c », ci-dessus) ; les deux `catch` sont des pannes de réseau ou une forme illisible, journalisées (`src/server/annuaire-administration.ts:45`, `src/lib/annuaire-administration.ts:43`) ; le `?? ""` de l'adresse ne peut pas jouer (`src/lib/reprise-du-registre.ts:103`) ; seul reste le `?? "email"` des écrans, qui existait sur `main` (trouvaille 11 ci-dessus).

Pas de troisième revue : `CLAUDE.md` en demande une par lot, et celle-ci a été traitée trouvaille par trouvaille ; ses corrections sont tenues par des suites vues rouges sur leur mutant.

## Les tests

| Suite | Résultat |
|---|---|
| `scripts/test-reprise-du-registre.ts` | 29 cas, 0 échec |
| `scripts/test-registre-sous-le-siret-e2e.ts` | 25 cas, 0 échec |
| `scripts/test-canal-client.ts` | 0 échec, dont l'accord des deux règles du canal |
| `scripts/test-migration-0282-base-habitee.ts` | 5 cas, 0 échec |
| les suites pures touchées (canal, téléphone, documents en règle, Urssaf, création de compte, registre) | 0 échec |
| les suites en base | 0 rouge |
| 17 suites navigateur des écrans touchés, sur l'état fusionné | 17 sur 17, rejouées le 2 janvier 2027 après la seconde fusion de `origin/main` |
| les situations contre les vrais services (registre, annuaire, VIES), le 2 janvier 2027 | la création : une mairie (téléphone, e-mail, adresse, Public, puis « Annuler » qui rend tout), une entreprise (nom et adresse en 1,5 s, n° TVA à 6,1 s) ; « Ses coordonnées » : la mairie, puis « Annuler » ; Réglages : SIRET A, écran rechargé, SIRET B, son n° TVA ; la facture et la fiche d'un passage : E-mail pour un fixe et un e-mail |
| les gardes du dépôt (code mort, doublons, couches, pansements, chartes, nom Cause, flèches, retour, recherche, chiffres, confidentialité, pages légales, TODO) et les deux crochets | verts |

Vus rouges avant d'être verts (chaque mutation remise ensuite) : un autre SIRET sans défaire le premier ; les mêmes chiffres redemandés ; la marque non rendue par « Annuler » ; la garde d'une réponse tardive ; la fiche sans sa suite redemandée ; les deux gardes d'un n° TVA tardif ; le délai de VIES recommencé à chaque demande ; deux demandes au lieu de quatre ; le canal d'un fixe ; la clé sur un SIREN espacé ; la migration sans le contexte par entreprise ; `canalDevine` sans sa garde (deux échecs) ; `numeroTvaConfirme` sans le registre ; `numeroTvaAReecrire` qui récrit aussi une faute de frappe ; et, à l'écran, l'ancienne règle de Réglages (le n° du premier SIREN resté).

## La batterie

Niveau 3 (`npm run niveau` : « une migration : son impact vit dans les données » ; 90 écrans atteints) : `npm run verifier:avant-livraison`, sur son « oui ». Pas jouée.

## La mesure

- trouvé par la revue : 26 (deux revues de 13 : à la première, 12 corrigées et 1 écartée ; à la seconde, 11 corrigées et 2 écartées) ; et 1 par la session le 2 janvier 2027, sur sa question (la copie de « a, b et c »)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Quoi | Qui |
|---|---|
| son « oui » pour la batterie, puis `main` | lui |
| le nom tapé reste : s'il préfère que le nom du registre le remplace, le dire | lui |
| les pièces déjà émises avec « FRNaN » (devis, factures, contrats envoyés, factures de Cause) : les compter sur son espace ; une facture de Cause fausse se corrige par un avoir | une session lancée sur son espace ; l'avoir, lui |
| une suite navigateur pour Réglages (un faux registre servi par la batterie) | une session |
| la case du n° TVA coupe son dernier chiffre à 390 px : sans doute déjà sur `main` (ce lot ne touche aucune mise en page), pas vérifié sur `main` | lui, s'il veut le dessiner |
