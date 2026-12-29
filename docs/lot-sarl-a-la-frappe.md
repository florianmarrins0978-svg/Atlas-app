# « SARL » écrit allume « Entreprise », Mr ou Mme touché reste

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| il écrit « SARL » : « Entreprise » s'allume, la case SIRET s'ouvre | fait, au nouveau chantier et sur sa fiche | `src/lib/civilite.ts` (`pastilleVue`) ; `test-choix-civilite-e2e`, `test-repartir-du-client-e2e` |
| il touche Mr ou Mme : la pastille change et s'enregistre | fait | mêmes suites (base lue après création et après « Enregistrer ») |
| une fiche reconnue enregistrée en « Mr » (son cas d'origine) ne remet plus « Mr » sur « SARL » tapée | fait : le vide se juge à l'écran | `FormulaireNouveauChantier.tsx` (`champsARemplir` reçoit la pastille vue) ; `test-repartir-du-client-e2e` |
| « Sa », « M », « Ville » n'allument rien pendant la frappe | fait : le dernier mot compte une fois fermé | `pastilleVue` ; `test-civilite`, `test-choix-civilite-e2e` (lettre à lettre) |
| « Reprendre » le registre garde « Entreprise » et le SIRET | fait | `src/lib/reprise-du-registre.ts` ; `test-reprise-du-registre`, `test-registre-sous-le-siret-e2e` |
| une fiche déjà enregistrée en « Mr » avec SARL dans le nom, ouverte par « Nouveau devis » ou sa fiche | reste sur « Mr » : un choix enregistré peut être le sien | `src/lib/civilite.ts:603` ; à lui de dire s'il veut les repasser une fois en Entreprise |
| les écrans | regardés : « Sa » rien, « SARL Dubois » Entreprise et SIRET, Mme touchée, sa fiche « SARL Petit » Entreprise | navigateur sur la base d'essai |

## Ce que la correction a supprimé

La lecture brute de la pastille dans les deux écrans : la pastille montrée, les
cases ouvertes, ce qui s'enregistre, ce que la reconnaissance et la dictée
jugent vide passent tous par `pastilleVue`, qui s'appuie sur `ficheAOuvrir`.
Aucune règle de détection neuve : les marqueurs de société restent ceux de
`estUneEntreprise`.

## Ce qui a été fait autrement, et pourquoi

- **Le « oui » lu avec sa condition** : « SARL » écrit l'emporte sur la pastille
  d'une fiche reconnue (son cas d'origine), mais un « Mr » enregistré reste
  quand la fiche s'ouvre sans qu'il tape son nom. Faire gagner le nom à
  l'ouverture aurait défait à chaque fois le Mr qu'il aurait choisi, ce que sa
  condition demande de garder.
- **La pastille allumée par le nom ne s'éteint pas d'un appui** : une SARL sans
  pastille est une entreprise sur ses pièces (`categorieDuClient`) ; Mr ou Mme la
  remplace.
- **La dictée qui dit « monsieur » ne remplace plus « Entreprise » allumée par le
  nom** : elle ne remplit que le vide, jugé à l'écran.

## La demande

« Enfaite oui à condition que si il écrit sarl que la pastille s'allume en
entreprise mais s'il veut la passer sur mr ou mme qu'il puissent »

## Les inventaires

Tirés sur le diff, depuis `e297215b6`.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| appelants de `pastilleVue` | `git grep -n "pastilleVue(" -- src \| grep -v "export function" \| wc -l` | 5 (4 dans les deux écrans, 1 dans la reconnaissance) |
| appelants de `champsARemplir` | `git grep -n "champsARemplir(" -- src \| grep -v "export function"` | 2 : la reconnaissance et la dictée, les deux sur la pastille vue |
| montages de `ChoixCivilite` | `git grep -n "<ChoixCivilite" -- src \| wc -l` | 3 lignes, 2 écrans (le nouveau chantier, sa fiche) |
| appelants de `repriseDuRegistre` | `git grep -n "repriseDuRegistre(" -- src \| grep -v "export function" \| wc -l` | 2 |
| suites navigateur qui lisent les pastilles | `git grep -lE 'data-atlas="civilite-\|civilite-\$\{' -- 'scripts/*e2e*' \| wc -l` | 9, toutes jouées |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `pastilleVue` dans les deux écrans | `git grep -n "casesDuClient(" -- src` : les autres lisent une fiche enregistrée, pas une frappe | `FormulaireNouveauChantier.tsx`, monté à l'accueil, au nouveau chantier, aux coordonnées d'un chantier (`git grep -n "<FormulaireNouveauChantier" -- src`) ; `SesCoordonnees.tsx` | `test-choix-civilite-e2e`, `test-repartir-du-client-e2e`, `test-nouveau-chantier-e2e`, `test-coordonnees-depuis-accueil-e2e`, `test-reprise-chantier-e2e`, `test-modifier-client-e2e` : verts |
| le vide jugé à l'écran (`champsARemplir`) | `git grep -n "champsARemplir(" -- src` : les 2 appelants changés | `git grep -n "champsARemplir(" -- src` : la reconnaissance (`FormulaireNouveauChantier.tsx:450`), la dictée (`:573`) | `test-client-reconnu-e2e`, `test-repartir-du-client-e2e` (rouge sans), `test-coordonnees-dictees` : verts |
| la reprise du registre fige « Entreprise » | `git grep -n "repriseDuRegistre(" -- src` : 2 écrans, les deux passent la pastille vue | `RegistreSousLeSiret` (la phrase ne lit que « public ») | `test-reprise-du-registre`, `test-registre-sous-le-siret-e2e` (rouge sans) : verts |
| la SARL créée naît sur « Entreprise » | `git grep -n "factureNeuve(" -- scripts` : les suites qui créent une SARL par l'écran | `test-fiche-sans-pastille-e2e` (son cas du 1er septembre 2027 refait la fiche d'avant en base) | pas vérifiable avant le 1er septembre 2027 : le cas est daté ; `test-facture-x-de-l-ecran-e2e`, `test-fiche-sans-pastille-e2e` aujourd'hui : verts |

## La revue indépendante

Jouée une fois par le skill `revue-des-oublis`, sur le premier diff. Chaque
trouvaille relue dans le code avant d'être corrigée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa demande contre le diff (`civilite.ts:603`, `FormulaireNouveauChantier.tsx:446`) | son cas d'origine se reproduit : la fiche reconnue en « Mr » remet « Mr » sur « SARL » tapée | vrai, corrigé : le vide se juge à l'écran (`champsARemplir` reçoit `pastilleVue`) ; cas ajouté, rouge sans la correction |
| la reprise du registre (`reprise-du-registre.ts:52`) | « Reprendre » éteint « Entreprise » et jette le SIRET | vrai, corrigé dans `repriseDuRegistre` ; cas unitaire et écran, rouges sans |
| les suites en sommeil (`test-fiche-sans-pastille-e2e.ts:177`) | le cas du 1er septembre 2027 ne peut plus créer une SARL sans pastille | vrai : la fiche d'avant se refait en base (`UPDATE … SET civilite = NULL`) ; commentaire de `test-facture-x-de-l-ecran-e2e` corrigé |
| `ChoixCivilite.tsx:128`, `ARCHITECTURE.md:6272` | une pastille allumée par le nom ne s'éteint pas d'un appui ; deux textes et un commentaire de `test-client-reconnu-e2e` le contredisent | vrai : gardé, une SARL sans pastille est une entreprise (`categorieDuClient`, `src/lib/civilite.ts`) ; `ChoixCivilite.tsx` et `ARCHITECTURE.md` le disent, `test-client-reconnu-e2e` lit la pastille au lieu de la toucher |
| `FormulaireNouveauChantier.tsx:557` | la dictée remplace « Entreprise » allumée par le nom | vrai, corrigé avec la trouvaille 1 (même règle) : `appliquerDictee` passe la pastille vue (`FormulaireNouveauChantier.tsx:573`) ; `test-coordonnees-dictees` vert |
| `civilite.ts:270`, `:214` | « Sa », « Ville », « Asso », « M » allument une pastille sous ses doigts | vrai, vu au navigateur (« M » allumait « Mr ») ; corrigé dans `pastilleVue` ; cas lettre à lettre, rouge sans |
| `git status --porcelain` | ni document, ni `CHANGELOG.md` | vrai : ce document (`docs/lot-sarl-a-la-frappe.md`), l'entrée du 29 décembre |
| `git grep -n "<FormulaireNouveauChantier" -- src` | deux montages non joués, écrans non regardés | vrai : `test-coordonnees-depuis-accueil-e2e` et `test-reprise-chantier-e2e` joués, les deux écrans regardés |
| ce qu'elle n'a pas pu vérifier | les suites ; le nom du vrai registre ; une course dans `test-choix-civilite-e2e` ; le saut de rangée à l'écran | suites jouées ici ; le vrai registre : pas vérifié ; la course : `pressee` lit après `pressSequentially` et `fill`, vert trois fois ; le saut : regardé, « Sa » n'ouvre plus rien |

## Les contrôles

- `npx tsc --noEmit` : 0 ; lint des fichiers touchés : 0 erreur
- suites en base : 13 sur 13 ; suites navigateur : 14 sur 14, dont les 9 qui lisent les pastilles
- mutations : le mot en cours compté, rouge (unitaire et lettre à lettre) ; le vide jugé sur l'état brut, rouge ; la reprise sans « Entreprise », rouge (unitaire et écran)
- la batterie entière (`npm run verifier:avant-livraison`), sur `main` fusionné (52 commits d'autres sessions, aucun sur ces fichiers) : verte, de 13 h 39 à 15 h 15 ; suites en base 819 sur 819, suites navigateur 290 sur 290, connexion derrière un proxy réussie

## Ce qui reste ouvert

- **Les fiches déjà enregistrées en « Mr » ou « Mme » avec SARL, SAS ou EURL
  dans le nom** : elles s'ouvrent encore en Mr depuis « Nouveau devis » ou leur
  fiche, et leurs pièces disent « Mr. SARL … ». Les repasser une fois en
  Entreprise est à lui de le dire.
- **Le cas daté de `test-fiche-sans-pastille-e2e`** : joué à partir du
  1er septembre 2027.

## La mesure

- trouvé par la revue : 8
- trouvé par le patron après livraison : 0
