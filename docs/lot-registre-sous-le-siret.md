# Le SIRET d'un client montre sa fiche du registre

28 décembre 2026. Branche `claude/friendly-wright-xn3y45`, par-dessus le lot de la SARL qui garde son SIRET (`docs/lot-sarl-garde-son-siret.md`). Niveau 3 (`npm run niveau`). **Pas sur `main`** : la batterie attend ton oui.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| tu tapes le SIRET d'un client : sa fiche du registre s'affiche sous la case, comme dans Réglages, et rien ne s'écrit sans « Reprendre ces informations » | fait (ta A) | `src/components/atlas/RegistreSousLeSiret.tsx`, branché dans `FormulaireNouveauChantier.tsx` (l'écran et la feuille de l'accueil) et `SesCoordonnees.tsx` |
| « Reprendre » pose le nom et l'adresse ; le n° TVA seulement si tu n'en as pas tapé | fait | `repriseDuRegistre`, `src/lib/reprise-du-registre.ts` |
| le n° TVA n'est montré et posé que si le registre européen (VIES) le confirme | fait, vérifié contre le vrai VIES | `ficheDuRegistrePourUnClient`, `src/server/registre-entreprises.ts` ; sur le vrai service : un grand compte connu « valide », un numéro inventé « invalide » |
| une mairie tapée sous Entreprise : la fiche dit « Client public », et « Reprendre » passe la pastille sur Public (ton oui) | fait | `estUneAdministration`, `src/lib/registre-entreprises.ts` (le registre le dit : `complements.est_administration`) |
| Public : le nom et l'adresse, jamais de n° TVA | fait | `casesDuClient` dans `repriseDuRegistre` et `ligneDeLaFiche` |
| l'adresse du chantier déjà tapée reste : celle du registre va dans l'adresse du client | fait | `ouVaLAdresseDuRegistre` |
| un SIRET repris de sa fiche, ou posé par la reconnaissance, ne fait rien apparaître | fait | `taperLeSiret` n'est branché que sur la frappe |
| la case SIRET coupait son dernier chiffre tapé avec ses espaces | corrigé | `partDuSiret`, `src/lib/design-tokens.ts`, sur les deux écrans |
| « Ses coordonnées » écrivait un n° TVA caché par une pastille quittée sur un client public | corrigé (trouvé par la revue) | `src/app/clients/[id]/coordonnees/actions.ts`, `casesDuClient` |

## Ce qui a été fait

- **Une carte, celle de Réglages** : `AuRegistre` porte maintenant son bouton (`onReprendre`) et sa ligne verte (`ReprisDuRegistre`). Réglages et la fiche d'un client la montrent de la même façon.
- **Une mécanique, pour les trois écrans** (`useFicheDuRegistre`) : quand demander (un SIRET bien formé, tapé), pour quels chiffres, et quelle réponse jeter. Réglages en avait sa copie.
- **Une route** (`/api/clients/registre`), gardée par `exigerOuverture` et comptée par personne : le registre, puis la Base Adresse Nationale pour écrire l'adresse, puis VIES pour une entreprise.
- **La règle du geste**, pure, dans `src/lib/reprise-du-registre.ts` : ce qui se reprend, où va l'adresse, ce que dit la fiche, la phrase après le geste.

## Ce que la correction a supprimé

- Dans Réglages : son état de la fiche et `demanderLaFiche` (remplacés par `useFicheDuRegistre`), le bouton « Reprendre » et la ligne verte dessinés à la main (dans `AuRegistre`), son type `FicheDuRegistre` recopié champ par champ (il nomme `FicheLueAuRegistre`).
- Dans `ficheDuRegistreAction` : la réécriture de l'adresse par la BAN, montée dans `ficheDuRegistre` pour servir aux deux écrans.
- Dans la route : la recopie champ par champ de la fiche.

## Ce qui a été fait autrement, et pourquoi

- **Une route plutôt qu'une action serveur**, pour la fiche d'un client : elle part pendant la frappe, et une suite navigateur peut la simuler (`page.route`), comme `/api/adresses`. Réglages garde son action, réservée au propriétaire.
- **Pas d'« Annuler » après « Reprendre »** : ta planche A n'en a pas (B en avait). Les cases restent modifiables, et rien n'est enregistré avant que tu valides.
- **Une entreprise tapée sous Public ne passe pas sur Entreprise** : un office HLM ou une société publique peut être « Public » pour Chorus Pro sans être une administration au registre. Elle reçoit le nom et l'adresse, pas de n° TVA.
- **La page de confidentialité** : laissée par ce lot, puis corrigée sur ta demande du 28 décembre (*« Corrige la page de Confidentialité »*), version 0.2 : `docs/lot-confidentialite-destinataires.md`. Elle n'est pas acceptée à l'entrée, comme je l'avais écrit : la porte fait accepter les conditions et renvoie à elle (`src/app/bienvenue/page.tsx:92`). Le registre interne (`docs/RGPD.md` §3) nomme le registre des entreprises et VIES.

## La demande

*« Quand je tape le siret de l'entreprise ça serait bien qu'il remplisse automatiquement les infos qu'il connaît c'est possible ? Et pour public aussi non ? »*

Puis, sur la planche `appli/soignee/siret-remplit-la-fiche-client.html` : *« La À / Et oui »* (la A ; la mairie tapée sous Entreprise passe sur Public).

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only HEAD` (après `git add -N .`) | 25 : 22 de code, de suites et de mémoire du dépôt, puis ce document, sa page et `CHANGELOG.md` |
| écrans atteints (avec le lot de la SARL) | `npm run niveau` | 95 |
| écrans qui montrent la carte du registre | `git grep -l "\bAuRegistre\b" -- src` | 4 : `AuRegistre.tsx`, la création de compte, Réglages, `RegistreSousLeSiret.tsx` |
| écrans qui demandent par la même mécanique | `git grep -l "\buseFicheDuRegistre\b" -- src` | 4 : sa définition, la fiche de création, « Ses coordonnées », Réglages |
| montages de la fiche de création | `git grep -l "<FormulaireNouveauChantier" -- src` | 3 : `/chantiers/nouveau`, la feuille de l'accueil (`EcranChantiers.tsx`), et la reprise d'un chantier (`/chantiers/[id]/coordonnees`), où les cases SIRET ne s'ouvrent pas (`cases`, `FormulaireNouveauChantier.tsx:394`) |
| lecteurs de la réponse du registre (champ `administration` ajouté) | `git grep -l "lireLeRegistre\|ReponseDuRegistre\|demanderAuRegistre" -- src scripts` | 8 |
| portes qui lisent les cases d'une civilité | `git grep -l "\bcasesDuClient\b" -- src` | 6 |
| appelants de l'enregistrement de « Ses coordonnées » | `git grep -l "\benregistrerSesCoordonneesAction\b" -- src scripts` | 2 : l'action, son écran |
| rangées où le SIRET partage sa ligne | `git grep -n "\bpartDuSiret\b" -- src` | 2 écrans (et sa définition) ; celle de Réglages est pleine largeur |
| suites navigateur des écrans touchés, jouées | `npm run test:e2e -- --seulement "<10 suites>"` | 10 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `AuRegistre` porte le bouton et la ligne verte ; `forme` devient `detail` | `git grep -n "Reprendre ces informations" -- src` : un seul bouton, dans `AuRegistre.tsx` ; la fiche du mode d'emploi de Réglages le citait comme preuve dans `IdentiteClient.tsx` : `test-mode-emploi.ts` rouge, vu, la preuve citée là où elle vit (`ailleurs`) | `git grep -l "\bAuRegistre\b" -- src` : 4 ; la création de compte ne passe que `nom` et `adresse` | Réglages joué à la main sur un serveur pointé vers un faux registre (carte, « Reprendre », ligne verte, captures) ; `test-registre-sous-le-siret-e2e.ts` ; la création de compte : pas vérifié par une suite (elle ne change pas de props), `npx tsc --noEmit` |
| `useFicheDuRegistre` remplace la copie de Réglages | `git grep -n "siretBienForme(saisi)" -- src/app` : plus aucune | `git grep -l "\buseFicheDuRegistre\b" -- src` : 4 | `test-registre-sous-le-siret-e2e.ts` (16 cas) ; Réglages à la main, comme ci-dessus |
| `ficheDuRegistre` réécrit l'adresse pour les deux écrans | `git grep -n "adresseEcriteCommeLaBan" -- src` : une seule réécriture, dans `ficheDuRegistre` | `git grep -l "\bficheDuRegistre\b" -- src` : 2 | `test-reprise-du-registre.ts` (le chemin serveur entier, BAN muette) ; Réglages à la main |
| `administration` ajouté à la réponse du registre | `git grep -n "est_administration" -- src` : une seule lecture | `git grep -l "lireLeRegistre\|ReponseDuRegistre\|demanderAuRegistre" -- src scripts` : 8 | `test-registre-entreprises.ts` (attentes mises à jour), `test-siret-au-registre-db.ts`, `test-reprise-du-registre.ts` |
| la route `/api/clients/registre` (neuve) | `git grep -n "exigerOuverture" -- src/app/api/adresses/route.ts` : la même garde que l'adresse | `git grep -l "api/clients/registre" -- src` : l'écran qui la lit | `test-acces-routes-gardees.ts`, `test-corps-borne.ts` ; `test-registre-sous-le-siret-e2e.ts` (sans compte : refusée ; connecté, SIRET mal formé : rien) |
| VIES (neuf) | `git grep -n "ec.europa.eu" -- src` : une seule base | `git grep -l "\bdemanderAVies\b" -- src` : 2 | `test-reprise-du-registre.ts` (faux VIES : confirme, refuse, tombe, se tait) ; le vrai VIES, par `demanderAVies` et `ficheDuRegistrePourUnClient`, `ec.europa.eu` ouvert au réseau de la session |
| « Ses coordonnées » n'écrit que les cases ouvertes | `git grep -n "casesDuClient" -- src/server/repositories/clients.ts src/app/chantiers/nouveau/actions.ts` : la création et la reprise filtraient déjà (`completerSaFicheDeLaSaisie`) | `git grep -l "\benregistrerSesCoordonneesAction\b" -- src` : 2 | `test-registre-sous-le-siret-e2e.ts` (mairie reprise : rouge sans la correction, vu) ; `test-modifier-client-e2e.ts`, `test-entreprises-et-sous-traitance-e2e.ts` |
| `partDuSiret` sur les deux rangées | `git grep -n "flex-\[1.12\]" -- src` : plus aucune en dur | `git grep -n "\bpartDuSiret\b" -- src` : 2 écrans | `test-registre-sous-le-siret-e2e.ts` mesure la case (rouge avant, vu), à l'écran, dans la feuille, sous Public et sur « Ses coordonnées » |
| la frappe du SIRET demande la fiche (`taperLeSiret`) | `git grep -n "onChange={parLui(\"siret\"" -- src` : une seule case | `git grep -n "poserCeQuAtlasSait" -- src` : la reconnaissance pose par `setSiret`, sans demander | `test-registre-sous-le-siret-e2e.ts` (sa fiche reconnue ne fait rien demander : rouge par mutation, vu) ; `test-client-reconnu-e2e.ts` |

Et partout : `npx tsc --noEmit`, `test-couches.ts`, `test-pas-de-doublon.ts`, `test-pas-de-pansement.ts`, `test-pas-de-code-mort.ts`, `test-aucun-tiret.ts`, `test-chartes-lisibles.ts`, `test-chiffre-dans-la-case.ts`, `test-toujours-un-retour.ts`, `test-une-seule-recherche.ts`, `test-ecritures-declarees.ts` (les résultats dans « La mesure »).

## La revue indépendante

Jouée une fois (skill `revue-des-oublis`), sur le lot avant ses corrections. Chaque trouvaille relue dans le code avant d'être corrigée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ta demande phrase par phrase, « Public » (lu : `src/lib/reprise-du-registre.ts`, `src/lib/civilite.ts:97`) | une entreprise tapée sous Public recevait un n° TVA caché, que « Ses coordonnées » écrivait sur sa fiche | vrai, lu dans `repriseDuRegistre` (aucune condition de case) et `src/app/clients/[id]/coordonnees/actions.ts` (tout écrit) : `casesDuClient` dans la règle, et l'enregistrement n'écrit que les cases ouvertes ; 2 cas unitaires et 2 cas navigateur neufs, le second rouge sans la correction |
| la mémoire du dépôt (`git status --porcelain`) | ni document de retour | vrai, `git status --porcelain -- docs/` ne rendait rien : ce document et sa page |
| `TODO.md`, `CHANGELOG.md`, `ARCHITECTURE.md`, `HANDOVER.md` (`git diff --stat 45baa69 -- '*.md'`) | rien de tenu : le TODO disait « à lui de choisir » | vrai : TODO réécrit, l'entrée du jour, `ARCHITECTURE.md` §783, HANDOVER (la carte sert quatre écrans) |
| le même calcul ailleurs (`sed -n '280,293p' src/app/reglages/identite/IdentiteClient.tsx`) | Réglages avait sa copie de la mécanique, sans garde contre une réponse en retard | vrai, lu dans `IdentiteClient.tsx` : Réglages passe par `useFicheDuRegistre`, sa copie supprimée |
| les écrans touchés et leurs suites (`git grep -n 'reprendre-le-registre' -- scripts`) | Réglages et `ficheDuRegistreAction` touchés, joués par rien | vrai : joué à la main sur un serveur et un faux registre (la carte, « Reprendre », la ligne verte), pas de suite navigateur possible tant que la batterie n'a pas de faux registre (`TODO.md`, déjà noté le 4 décembre) |
| les montages de l'écran (`git grep -n 'FormulaireNouveauChantier' -- src/app/EcranChantiers.tsx`) | la feuille de l'accueil n'était pas jouée | vrai, `grep -n "goto" scripts/test-registre-sous-le-siret-e2e.ts` n'ouvrait que `/chantiers/nouveau` et « Ses coordonnées » : un cas neuf, la feuille, sa fiche, sa case SIRET mesurée |
| les destinataires des données (`grep -n -i 'registre\|VIES' docs/RGPD.md`) | ni le registre des entreprises ni VIES n'y figurent | vrai, la commande ne rendait rien : deux lignes dans `docs/RGPD.md` §3. La page de confidentialité (`appli/confidentialite.html`, datée par version, ligne 377) : laissée, puis corrigée sur ta demande (`docs/lot-confidentialite-destinataires.md`) |
| les petits doublons (`sed -n '74,77p' src/lib/siren.ts`) | le SIREN recalculé à la main ; deux types recopiés ; la route qui recopie la fiche | vrai : `sirenDeLEssai` (qui refuse aussi un SIRET impossible avant de demander), `FicheLueAuRegistre` nommé par Réglages, la fiche rendue telle quelle |
| les rustines (`git grep -n '\.catch(() => undefined)' -- src/components/atlas/RegistreSousLeSiret.tsx`) | un `catch` qui avalait | vrai, lu dans `RegistreSousLeSiret.tsx` (`.catch(() => undefined)`) : l'échec oublie la demande, pour que le même numéro retapé la refasse ; le registre et VIES en panne se journalisent au serveur |
| la ligne verte après le geste (`sed -n '53,60p;72,76p' src/components/atlas/RegistreSousLeSiret.tsx`) | « Client public » restait si tu repassais la pastille sur Entreprise | vrai : la phrase suit la pastille du moment (`phraseDeLaReprise`), un cas neuf |
| ce qu'elle n'a pas pu vérifier | le vrai VIES et sa forme ; le champ du registre pour une vraie commune ; la case SIRET sur iPhone ; les suites | VIES : **vérifié**, une fois `ec.europa.eu` ouvert au réseau de la session (sa réponse a la forme lue par `lireLaReponseDeVies` ; « valide » et « invalide » rendus par le code). La commune : relevée sur le vrai registre le 28 décembre (commune de Nantes, `est_administration: true`). L'iPhone : pas vérifiable ICI, mesurée dans Chromium. Les suites : jouées par cette session (« La mesure ») |

## La mesure

- trouvé par la revue : 10
- trouvé par le patron après livraison : 0

| Contrôle | Résultat |
|---|---|
| savoir échouer | la case SIRET coupée : rouge avant `partDuSiret` ; un n° TVA tapé remplacé (règle cassée exprès) : rouge ; la fiche demandée pour un SIRET posé par Cause (règle cassée exprès) : rouge ; le n° TVA caché écrit par « Ses coordonnées » (correction retirée) : rouge. Chaque fois le bon cas, et seul |
| suites unitaires | `test-reprise-du-registre.ts` 16 cas, `test-registre-entreprises.ts` : 0 échec |
| suites navigateur, sur un serveur de développement | `test-registre-sous-le-siret-e2e.ts` : 16 sur 16 |
| suites navigateur des écrans touchés, par le lanceur | `npm run test:e2e -- --seulement "<10 suites>"` : 10 sur 10 (`test-registre-sous-le-siret-e2e`, `test-client-reconnu-e2e`, `test-entreprises-et-sous-traitance-e2e`, `test-facture-sans-devis-e2e`, `test-modifier-client-e2e`, `test-fiche-client-un-seul-visage-e2e`, `test-nouveau-chantier-e2e`, `test-forme-juridique-e2e`, `test-barre-enregistrer-e2e`, `test-adresse-suggestions-e2e`) |
| le vrai registre et le vrai VIES | par le code (`NODE_USE_ENV_PROXY=1`) : une commune rend `administration: true` et aucun n° TVA ; un grand compte, son nom, son adresse et son n° TVA confirmé par VIES ; un numéro inventé, « invalide » |
| suites base (base montée) | `test-siret-au-registre-db.ts`, `test-nouveau-chantier-action.ts`, `test-rapprochement-client-db.ts`, `test-facture-sans-devis-db.ts` : 0 échec |
| suites qui lisent ou balaient les fichiers touchés | `git grep -lE "IdentiteClient\|AuRegistre\|SesCoordonnees\|…" -- 'scripts/test-*.ts'`, et celles qui parcourent `src/` : 72 sur 72 |
| contrôles du dépôt | `test-acces-routes-gardees.ts`, `test-corps-borne.ts`, `test-diagnostic-sans-secret.ts`, `test-types-perimes.ts`, `test-couches.ts`, `test-pas-de-doublon.ts`, `test-pas-de-pansement.ts`, `test-pas-de-code-mort.ts`, `test-aucun-tiret.ts`, `test-chartes-lisibles.ts`, `test-chiffre-dans-la-case.ts`, `test-nom-cause.ts`, `test-aucune-fleche.ts`, `test-toujours-un-retour.ts`, `test-une-seule-recherche.ts`, `test-ecritures-declarees.ts`, `test-coordonnees-dictees.ts`, `test-saisie-fiche-client.ts`, `test-todo-sans-titre-menteur.ts` , `test-mode-emploi.ts` : 22 sur 22, après les dernières retouches |
| types | `npx tsc --noEmit` : code 0, après les dernières retouches |
| l'écran | regardé : la fiche, « Reprendre », la mairie sous Entreprise puis Public, « Ses coordonnées », Réglages |
| batterie (`npm run verifier:avant-livraison`), sur ton oui du 28 décembre 2026, les trois lots ensemble et `main` fusionnée | première : suites base 799 sur 800, navigateur 279 sur 280, lint rouge. Le rouge base est de ce lot : `test-une-seule-capitale.ts`, `src/lib/reprise-du-registre.ts:98` recopiait la capitale en ligne ; il prend `enCapitale` (`src/lib/capitale.ts:14`), la copie est partie. Le lint est du lot de la SARL (`docs/lot-sarl-garde-son-siret.md`). Le rouge navigateur, `test-bloquer-sans-devis-e2e` (un délai d'attente sur le planning), n'ouvre aucun écran de ce lot : vert deux fois rejoué seul |

## Ce qui reste ouvert

| Quoi | Qui le tranche |
|---|---|
| VIES depuis ton serveur : pas vérifié ici. Il passe par le même `fetch` que le registre ; sans réponse, la fiche ne montre aucun n° TVA, le reste marche | rien à faire de ton côté |
| ~~la page de confidentialité ne nomme ni le registre des entreprises ni VIES~~ | corrigée le 28 décembre 2026, sur ta demande : `docs/lot-confidentialite-destinataires.md` |
| une suite navigateur pour la fiche du registre de Réglages | à faire quand la batterie servira un faux registre (`TODO.md`, 4 décembre) |
| la batterie et `main` | ton oui |
