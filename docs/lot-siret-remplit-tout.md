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
| L'envoi d'une mairie | **Corrigé** : son standard est un fixe, l'envoi part par e-mail, plus par SMS | `canalDevine`, `src/lib/canal-client.ts` |
| Le n° TVA tiré du SIREN dans Réglages | **Corrigé** : il s'écrivait « FRNaN384 560 942 » ; la migration 0282 répare ceux déjà écrits | `numeroTvaFrancais`, `src/lib/autoliquidation.ts` ; `drizzle/0282_tva_tiree_sans_nan.sql` |

## Ce qui se passait

Sous le SIRET d'un client, une carte montrait la fiche du registre et attendait « Reprendre ces informations ». Le n° TVA ne se posait jamais en vrai : VIES répondait en 4,7 à 6,2 s et le code le coupait à 4 s ; il répondait aussi « occupé » une fois sur deux à cinq fois sur six. Aucune mairie ne recevait son téléphone. Et dans Réglages, le n° TVA tiré du SIREN s'écrivait « FRNaN… » : le SIREN y est montré espacé, et la clé se calculait sur `Number("384 560 942")`.

## La correction

- La carte et son geste partent des deux écrans du client (la fiche de création, sa feuille sur l'accueil, « Ses coordonnées ») ; Réglages garde les siens.
- La fiche arrive sans le n° TVA, qui suit par une seconde question à la même route (`?tva`). Chacune écrit dans l'écran tel qu'il est à son arrivée.
- Les cases vides seules se remplissent. Deux corrections restent : une mairie passe sur Public, « Entreprise » allumée par le nom se fige.
- VIES : dix secondes en tout, redemandé tout de suite tant qu'il répond « occupé », quatre demandes au plus.
- `canalDevine` et `genreDuNumero` remplacent quatre copies de « un téléphone, donc SMS » et la règle du portable de l'Urssaf.
- `numeroTvaFrancais` lit les chiffres seuls ; la migration 0282 recalcule les « FRNaN » déjà en base, de leurs propres chiffres.
- La page de confidentialité nomme l'annuaire (version 0.3).

## Ce que la correction a supprimé

- La carte « Reprendre ces informations » sous le SIRET d'un client, avec `repriseDuRegistre`, `ligneDeLaFiche`, `phraseDeLaReprise` et le type `RepriseDuRegistre` (`git diff 4b554e08a -- src | grep '^-export'`).
- Quatre copies de « un téléphone, donc SMS » (`git grep -n '? "sms" :' 4b554e08a -- src` : 4 ; aujourd'hui 1, dans `canalDevine`) et la règle du portable écrite dans `branchement.ts` (`git grep -nE '\[67\]' 4b554e08a -- src` : 1 ; aujourd'hui 0).
- La fiche qui attendait VIES (`Promise.all` avec `tvaConfirmee`), la coupure de VIES à quatre secondes, et dans ce lot même l'attente d'une seconde entre deux demandes (un `setTimeout` que rien ne justifiait).
- Le remplacement du nom et de l'adresse tapés, que la première version du lot faisait encore.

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
| fichiers du lot | `(git diff --name-only $(git merge-base origin/main HEAD); git ls-files --others --exclude-standard) \| sort -u` | 36 |
| écrans atteints | `npm run niveau` (ligne « Écrans atteints ») | 90 |
| les écrans qui lisent le registre sous un SIRET | `git grep -n 'useFicheDuRegistre<\|useFicheDuRegistre(\|useFicheDuClient(' -- src \| grep -v 'export function'` | 4 (Réglages, `useFicheDuClient`, la fiche de création, « Ses coordonnées ») |
| ceux qui remplissent le vide d'une fiche | `git grep -n 'champsARemplir(' -- src \| grep -v 'export function'` | 3 (la reconnaissance, la dictée, le SIRET) |
| les copies de « un téléphone, donc SMS » | `git grep -n '? "sms" :' 4b554e08a -- src` | 4 sur `main`, 1 après (la règle elle-même) |
| la règle du portable écrite en dur | `git grep -nE '\[67\]' 4b554e08a -- src` | 1 sur `main`, 0 après |
| ceux qui calculent la clé du n° TVA | `git grep -n 'numeroTvaFrancais(' -- src \| grep -v 'export function'` | 5 ; un seul lui passait un SIREN espacé (`IdentiteClient.tsx`, par `sirenDepuisSiret`, `src/lib/siren.ts:12`) |
| la formule de la clé | `git grep -nE '12 \+ 3 \*' -- src` et `grep -n '12 + 3' drizzle/0282_tva_tiree_sans_nan.sql` | 1 dans le code, 1 dans la migration (qui ne peut pas appeler le code ; sa suite les compare) |
| les pièces qui figent le n° TVA de l'entreprise | `grep -n 'entreprise_numero_tva' src/server/db/schema.ts` | 2 (`devis`, `factures`) |
| la table réparée, sous FORCE RLS | `grep -rn 'FORCE ROW LEVEL SECURITY' drizzle/ \| grep -c entreprises` | 1 |
| ceux qui demandent à VIES | `git grep -n 'demanderAVies(' -- src \| grep -v 'export async function'` | 1 (`numeroTvaConfirme`) |
| les SIRET que tapent les suites navigateur | `grep -ohE "\"[0-9]{14}\"\|'[0-9]{14}'" scripts/test-*-e2e.ts \| sort -u` | 12, dans 6 suites ; hors de la suite de ce lot (dont la route est simulée), aucun n'est connu du vrai registre : 4 mal formés, 4 bien formés que le registre ne connaît pas, et `21440001200016` que Cause pose sans qu'il soit tapé (vérifié par `curl https://recherche-entreprises.api.gouv.fr/search?q=<siret>` pour chacun) |
| la durée de VIES | `for n in 49384560942 59542051180 78211802335; do for i in $(seq 1 8); do curl -s -o v.json -w '%{time_total} ' "https://ec.europa.eu/taxation_customs/vies/rest-api/ms/FR/vat/$n"; <lire isValid, userError>; done; done` | 24 demandes : 8 « valide » en 4,7 à 6,2 s, 3 « invalide » (la mairie) en 4,9 à 5,1 s, 13 « occupé » en 0,35 à 2,5 s |
| la règle du code contre le vrai VIES | `NODE_USE_ENV_PROXY=1 npx tsx <script qui appelle demanderAVies 8 puis 10 fois>` | une seule redemande : 7 sur 8 (l'échec : deux « occupé » en 0,5 s) ; quatre demandes au plus : 10 sur 10 |
| la durée de l'annuaire | `for i in 1 2 3 4 5; do curl -s -o /dev/null -w '%{time_total}\n' 'https://api-lannuaire.service-public.fr/api/explore/v2.1/catalog/datasets/api-lannuaire-administration/records?where=siret%3D%2221180233500011%22&select=siret,telephone,adresse_courriel&limit=5'; done` | 0,51 à 0,72 s |
| la durée du registre | `for i in 1 2 3 4 5; do curl -s -o /dev/null -w '%{time_total}\n' 'https://recherche-entreprises.api.gouv.fr/search?q=38456094200045'; done` | 0,39 à 0,77 s |
| les écrans regardés | ouverts par un script Playwright contre le vrai serveur et les vrais services (`voir-siret.mts`, `voir-reglages.mts`), puis l'image lue | 3 : la fiche de création (une mairie, une entreprise, « Annuler »), Réglages (SIRET A puis B), la page de confidentialité |

Les 90 écrans atteints le sont par le rayon de `src/lib/reprise-du-registre.ts`, `src/lib/tva-europeenne.ts` et `src/lib/annuaire-administration.ts` (188 points d'entrée) : ce qu'ils y lisent et qui change, c'est la fiche du registre (trois écrans), le canal deviné (la fiche de création, la facture, la fiche d'un passage) et le n° TVA tiré du SIREN (Réglages, la création de compte, l'autoliquidation). Les autres ne lisent rien de ce qui a bougé : pas regardés un à un.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la fiche remplit sans geste, le vide seul (`remplirDepuisLeSiret`) | `git grep -n 'champsARemplir(' -- src` : 3, la même règle | la fiche de création, sa feuille, « Ses coordonnées » | `test-reprise-du-registre.ts` (29 cas) ; `test-registre-sous-le-siret-e2e.ts` (25 cas) ; `test-client-reconnu-e2e`, `test-fiche-sans-pastille-e2e`, `test-repartir-du-client-e2e`, `test-modifier-client-e2e` |
| le n° TVA suit la fiche (`numeroTvaConfirme`, `?tva`, `useFicheDuClient`) | `git grep -n 'useFicheDuRegistre' -- src` : Réglages n'a pas de suite, son chemin est inchangé (`complete` vrai d'office) | les mêmes, et Réglages par le crochet commun | les deux suites ci-dessus ; Réglages joué contre le vrai registre et le vrai VIES (`voir-reglages.mts`) : la reprise, les mêmes chiffres retapés sans redemande, un autre SIRET |
| VIES : dix secondes en tout, quatre demandes au plus | `git grep -n 'AbortSignal.timeout' -- src/server` : chaque service a son délai, aucun ne redemande | `numeroTvaConfirme` seul | `test-reprise-du-registre.ts` : faux VIES valide, invalide, en panne, muet, occupé une fois, toujours occupé, occupé puis muet ; le vrai VIES, 10 sur 10 |
| `canalDevine`, `genreDuNumero` | `git grep -n '? "sms" :' -- src` : 1 (la règle) | la fiche de création, la facture, la fiche d'un passage (deux endroits), l'Urssaf | `test-canal-client.ts`, `test-numero-telephone.ts`, `test-urssaf-branchement.ts` ; `test-envoyer-la-facture-e2e`, `test-facture-au-client-e2e`, `test-envoi-whatsapp-e2e`, `test-fiche-chantier-e2e`, `test-facture-x-de-l-ecran-e2e`, `test-facture-sans-devis-e2e`, `test-siret-facture-cause-e2e`, `test-ligne-planning-e2e`, `test-planning-memoire-e2e` |
| `numeroTvaFrancais` sur les chiffres seuls | `git grep -n 'numeroTvaFrancais(' -- src` : 5, un seul passait des espaces | Réglages, la création de compte, l'autoliquidation, la fiche du registre | `test-documents-en-regle.ts` (41), `test-creation-compte.ts` (25), `test-creer-son-compte-e2e`, `test-entreprises-et-sous-traitance-e2e` ; Réglages vu : FR49384560942 puis FR78211802335 |
| la migration 0282 | sous FORCE RLS : boucle par entreprise, compte de chaque écriture | `entreprises.numero_tva`, lu par l'en-tête des pièces | `test-migration-0282-base-habitee.ts` (5 cas, rouge sans le contexte par entreprise) ; appliquée à la base locale sous le rôle propriétaire |
| la page de confidentialité 0.3 | `test-confidentialite-suit-le-registre.ts` | la page publique, sa copie de l'appli, `docs/RGPD.md`, `versions.ts` | `test-confidentialite-suit-le-registre`, `test-pages-legales-uniques` ; la page ouverte et la ligne de l'annuaire lue |

`npx tsc --noEmit` : vert. `npx eslint` sur les fichiers du lot : 0. Suites en base, sur la base montée : `test-siret-au-registre-db` (3), `test-factures-atlas-db` (22), `test-relances-facture-cause-db` (15), `test-facture-d-acompte-db` (51) : 0 rouge. Navigateur : 16 suites sur 16.

## Les écrans regardés

- La fiche de création, vraie, contre le vrai registre, le vrai annuaire et le vrai VIES : une mairie (`21180233500011`) passe sur Public avec « 02 48 54 02 61 » et son e-mail, l'envoi sur E-mail, « Annuler » rend tout ; une entreprise (`38456094200045`) : son nom et son adresse en 1,6 s, son n° TVA FR49384560942 à 6,6 s.
- Réglages, identité : le SIRET A puis le SIRET B, chacun repris, et le n° TVA tiré juste (FR49384560942, puis FR78211802335 : celui du second remplace celui du premier).
- La page de confidentialité : la ligne de l'annuaire, et la version 0.3.

## La revue indépendante

Deux revues, chacune par un agent qui ne voyait que la demande, le diff et les trois premières sections.

**La première** (sur la première version du lot) a rendu 13 trouvailles :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce que sa demande voulait | 1. le nom et l'adresse tapés étaient remplacés sans geste | corrigé : le vide seul (`remplirDepuisLeSiret` appelle `champsARemplir`) |
| un doublon | 2. une seconde règle « remplir le vide » | corrigé : la règle de la dictée sert (`git grep -n 'champsARemplir(' -- src` : 3) |
| le même défaut ailleurs | 3. le standard d'une mairie recevait les devis par SMS | corrigé : `canalDevine` ; quatre copies remplacées |
| la mémoire du dépôt | 4. pas de document de retour | ce document |
| la mémoire du dépôt | 5. `HANDOVER.md` disait encore la carte sous le SIRET d'un client | corrigé (`HANDOVER.md`, la ligne de `AuRegistre`) |
| les appelants non joués | 6. aucun cas de frappe pendant l'attente, ni de réponse tardive | corrigé : quatre cas à route retardée, rouges sans la garde |
| les écrans non regardés | 7. Réglages n'a pas de suite, et les écrans vus n'étaient pas inventoriés | joué à la main contre les vrais services (ci-dessus) ; la suite permanente reste dans `TODO.md` |
| le même défaut ailleurs | 8. Réglages gardait le n° TVA du premier SIREN | corrigé : `tvaTiree`, `IdentiteClient.tsx` |
| ce que le retour défait | 9. « Annuler » perdait la marque d'une case posée par Cause | corrigé : `marquesOteesParLeSiret` ; un cas navigateur, rouge sans |
| ce que sa demande voulait | 10. le code service ne se remplit pas | écarté : aucun registre ne le publie ; la case dit « Sur la commande » |
| une rustine | 11. une attente d'une seconde entre deux demandes à VIES | supprimée : redemande immédiate |
| la mémoire du dépôt | 12. un commentaire périmé dans « Ses coordonnées » | corrigé |
| une liste sans sa commande | 13. des mesures sans leur commande | les commandes sont dans « Les inventaires » |

En jouant Réglages, la session a trouvé de plus « FRNaN » (corrigé à la racine, et la migration 0282) ; en remesurant VIES pour ce document, que ses réponses allaient jusqu'à 6,2 s (coupées à 6) et qu'elles retenaient le nom et l'adresse : séparés, dix secondes en tout, quatre demandes au plus.

**La seconde** (sur l'état final) :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| à remplir | | |
| ce qu'elle n'a pas pu vérifier | | |

## Les tests

| Suite | Résultat |
|---|---|
| `scripts/test-reprise-du-registre.ts` | 29 cas, 0 échec |
| `scripts/test-registre-sous-le-siret-e2e.ts` | 25 cas, 0 échec |
| `scripts/test-migration-0282-base-habitee.ts` | 5 cas, 0 échec |
| les suites pures touchées (canal, téléphone, documents en règle, Urssaf, création de compte, registre) | 0 échec |
| les suites en base | 0 rouge |
| 16 suites navigateur des écrans touchés | 16 sur 16 |
| les gardes du dépôt (code mort, doublons, couches, pansements, chartes, nom Cause, flèches, retour, recherche, chiffres, confidentialité, pages légales, TODO) et les deux crochets | verts |

Vus rouges avant d'être verts (chaque mutation remise ensuite) : un autre SIRET sans défaire le premier ; les mêmes chiffres redemandés ; la marque non rendue par « Annuler » ; la garde d'une réponse tardive ; la fiche sans sa suite redemandée ; les deux gardes d'un n° TVA tardif ; le délai de VIES recommencé à chaque demande ; deux demandes au lieu de quatre ; le canal d'un fixe ; la clé sur un SIREN espacé ; la migration sans le contexte par entreprise.

## La batterie

Niveau 3 (`npm run niveau` : une route d'API, l'argent, un rayon de 188 points d'entrée) : `npm run verifier:avant-livraison`, sur son « oui ». Pas jouée.

## La mesure

- trouvé par la revue : 13
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Quoi | Qui |
|---|---|
| son « oui » pour la batterie, puis `main` | lui |
| le nom tapé reste : s'il préfère que le nom du registre le remplace, le dire | lui |
| les pièces déjà émises avec « FRNaN » : les compter sur son espace | une session lancée sur son espace |
| une suite navigateur pour Réglages (un faux registre servi par la batterie) | une session |
| la case du n° TVA coupe son dernier chiffre à 390 px, déjà sur `main` | lui, s'il veut le dessiner |
