# Une étiquette importée se lit comme scannée

*28 décembre 2026. Branche `claude/intelligent-bell-53zc8t`, partie de `main` `5337e50` (le commit que Scaleway sert depuis 11 h 24 UTC). `ARCHITECTURE.md` §783.*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Pourquoi sa photo « n'a pas fonctionné » | **trouvé** : elle était dans sa photothèque, il l'a donc déposée par « Importer un fichier », puis « Photothèque ». Ce chemin lit toute photo comme un devis. « Scanner une étiquette » n'ouvre que l'appareil | `FournisseursPartenaires.tsx` : « Devis gardé. » ne s'écrit que dans `deposer` (`setLuRien(propose.pourquoi)`), jamais par la lecture d'une étiquette ; le champ du scan porte `capture="environment"` |
| Pourquoi « 1 ligne laissée de côté » | la lecture du devis cherche un prix **hors taxes** ; son étiquette n'imprime que « Prix Public TTC : 35.90 ». La ligne du photinia est écartée, à bon droit | `lireReponseDevisFournisseur` (`src/lib/devis-fournisseur-lu.ts`), la consigne de `lire-devis-fournisseur.ts` |
| Un devis vide gardé sous « Devis » | contraire à son choix A du 27 décembre (« ni photo ni devis ne se gardent ») : **corrigé**, une étiquette reconnue ne garde rien | `deposerDevisRecuAction` lit avant de ranger |
| Sa photo lue comme une étiquette, son prix tapé | **corrigé** : la lecture du devis dit « étiquette », le dépôt passe la photo au lecteur d'étiquette, la feuille du scan s'ouvre | `estUneEtiquette`, `lireLaPhotoDeLEtiquette`, `deposer` reçoit `{ etiquette }` |
| « Ajouter, étiquette suivante » après une photothèque | **corrigé** : rouvre la photothèque, plus l'appareil | `etiquette.porte` |
| La même photo déposée depuis la liste des fournisseurs (trouvé par la revue) | **corrigé** : elle devenait un devis vide chez un fournisseur créé de son passeport ; elle dit maintenant « C’est une étiquette : elle se lit sur la fiche de son fournisseur. » | `lireUnDevisSansSocieteAction`, `seLitCommeUneEtiquette` |
| Le vrai modèle reconnaît-il son étiquette ? | **pas vérifiable ICI** : le crédit OpenAI de cette session est épuisé (429 `insufficient_quota`, relevé à 13 h 36 UTC), et ta production lit par Anthropic, que cette session n'atteint pas. **À jouer sur ton téléphone** | — |

## La demande

> J'ai mis la photo de l'étiquette du Fautigna, ça n'a pas fonctionné.

Sa capture : la fiche d'un fournisseur, partie « Prix », « Devis gardé. 1 ligne laissée de côté : sans nom ou sans prix hors taxes. Tapez les prix ci-dessus. » Puis, pendant le lot :

> C ça la photo que je lui ais donner

Sa photo : le passeport d'un photinia tenu à la main, « A - PHOTINIA fraseri Red robin C 10 L 100/125 », un code-barres, « Prix Public TTC : 35.90 ». « Fautigna » est photinia, tel que sa dictée l'entend (`TODO.md`, essai du 16 décembre). La photo reste hors du dépôt, qui est public.

## Ce qui se passait

Le 26 décembre, la même étiquette déposée sous « Devis » avait donné « Cause n'a pas pu en lire les prix » (`docs/lot-etiquette-du-fournisseur.md`). Le 27, « Scanner une étiquette » et « Importer un fichier » ont été codés (`docs/lot-gestes-des-prix-du-fournisseur.md`). Mais le scan n'ouvre que l'appareil : une photo déjà prise, dans sa photothèque, n'a qu'une porte, « Importer un fichier », qui dépose tout comme un devis (`deposerDevisRecuAction`). La lecture du devis ne connaît pas les étiquettes : elle range le document, puis cherche un prix hors taxes ligne à ligne.

## La correction

- **La lecture qui reçoit la photo dit ce qu'elle a vu.** La consigne du devis porte un champ `etiquette` (`lire-devis-fournisseur.ts`), relu `estUneEtiquette` par `lireReponseDevisFournisseur` : seul un `true` du modèle compte. `reunirLesPages` ne le dit que si toutes les pages le disent ; un tableur n'en est jamais une (`lignesDuTableau`).
- **Le dépôt lit avant de ranger** (`deposerDevisRecuAction`). Une photo reconnue, chez un fournisseur, passe au lecteur d'étiquette et rien ne se garde ; sinon le document se range comme avant, lu ou non. Sous « Factures » aussi : une étiquette n'est pas une facture, et une facture ne se retire pas.
- **La règle s'écrit une fois** (`seLitCommeUneEtiquette`, `src/lib/etiquette-lue.ts`) : une photo, une lecture qui dit « étiquette », un fournisseur (`seScanneUneEtiquette`). Le dépôt de la fiche et celui de la liste la lisent ; depuis la liste, sans fournisseur, l'étiquette se refuse en disant où elle se lit (`ETIQUETTE_HORS_DE_SA_FICHE`).
- **Une seule lecture d'étiquette** : `lireLaPhotoDeLEtiquette` sert le scan et le dépôt.
- **L'écran ne décide de rien** : `deposer` reçoit `{ etiquette }` et ouvre la feuille du scan, qui garde la porte d'où l'étiquette vient.
- La fiche du mode d'emploi dit « Une étiquette, scannée ou importée en photo, ne garde ni photo ni document. »

**Ce que la correction a supprimé** : le rangement du document **avant** sa lecture (`garderLeFichier` venait avant `lireLeFichier`) : c'est lui qui gardait l'étiquette. Et, dans `lireUneEtiquetteAction`, ses trois lignes de lecture, passées dans `lireLaPhotoDeLEtiquette` pour servir aussi le dépôt. Rien d'autre ne compensait le défaut : aucun message ni contrôle n'existait pour une étiquette déposée.

## Ce qui a été fait autrement, et pourquoi

| Écarté | Pourquoi |
|---|---|
| Ouvrir aussi la photothèque depuis « Scanner une étiquette » (retirer `capture`) | change le geste qu'il a choisi en pépinière (un toucher, l'appareil s'ouvre ; « étiquette suivante » dans le même toucher), et laisse le piège entier : une étiquette importée resterait un devis |
| Deviner l'étiquette sans le modèle (toutes les lignes écartées, aucun total) | un cas particulier à côté de la règle (`CLAUDE.md` §4 quater) : un devis illisible lui ressemble |
| Lire chaque photo deux fois (devis et étiquette ensemble) | double le coût de chaque devis ; la seconde lecture ne part que pour une étiquette |
| Garder puis effacer le devis d'une étiquette | écrire pour défaire : la lecture passe avant le rangement |
| Rendre les lignes vides quand c'est une étiquette | le plan d'arrosage lit par la même consigne et dit ce qu'il a laissé de côté ; il ne change pas |
| Retirer pour toi le devis vide gardé ce matin | une donnée à toi : il se retire par « Retirer » sous « Devis » |

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| ce qui écrit « Devis gardé. … » | `grep -rn "setLuRien(" src` | 3 : un seul pose la phrase (`deposer`), deux l'effacent |
| les appels du dépôt | `grep -rn "deposerDevisRecuAction(" src scripts \| grep -v "export async function"` | 4 : l'écran, `test-gestes-des-prix-db`, `test-grand-ticket-db`, `test-sans-banque-la-suite-db` |
| les appels de la lecture du devis | `grep -rn "lireDevisFournisseur(" src scripts \| grep -v "export async function"` | 6 : `lireLeFichier`, le plan d'arrosage (`lireLeDevisDuPlanAction`), quatre dans `test-appel-fournisseurs-ia` |
| les dépôts qui passent par `lireLeFichier` | `grep -rn "lireLeFichier(" src` | 2 (et sa définition) : `deposerDevisRecuAction` (la fiche) et `lireUnDevisSansSocieteAction` (la liste) ; les deux lisent `seLitCommeUneEtiquette` (`grep -rn "seLitCommeUneEtiquette(" src`, 2) |
| les champs de fichier qui déposent sur la fiche | `grep -n "champ(appareil\|champ(photos\|champ(fichiers\|champ(documents" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` | 4 : chacun passe sa porte à `deposer` (`deposer(f, ref)`) |
| les appels du lecteur d'étiquette | `grep -rn "lireEtiquette(" src \| grep -v "export async"` | 1 : `lireLaPhotoDeLEtiquette` |
| ce qui rouvre une porte après une étiquette | `grep -n "appareilEtiquette.current\|porte.current" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` | 2 : le bouton du scan, « étiquette suivante » |
| les écrans atteints | `npm run niveau` | 6 : `/reglages/fournisseurs`, `/paysage/arrosage`, `/paysage/dossiers-arrosage`, `/termines/comptable`, `/termines/comptable/dossiers`, `/termines/tva` |
| les suites navigateur de la fiche fournisseur | `grep -rln "reglages/fournisseurs\|fiche-societe" scripts/*-e2e.ts` | 6 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le champ `estUneEtiquette` de `DevisLu` | `git grep -n "totalTtc: null" -- src scripts` : chaque `DevisLu` écrit à la main, complété | `npx tsc --noEmit` relit chaque `DevisLu` construit : 0 erreur | `npx tsx scripts/test-devis-fournisseur-lu.ts` 24 sur 24 |
| la consigne du devis (`lire-devis-fournisseur.ts:29`) | `grep -rn "lireDevisFournisseur(" src` : 2, le dépôt et le plan d'arrosage | `grep -rn "lireLeDevisDuPlanAction" src` : le plan ne lit que `lignes` et `ecartees`, inchangés | `npx tsx scripts/test-appel-fournisseurs-ia.ts` 0 échec (plafond, appel) ; **pas vérifié** par le vrai modèle : crédit OpenAI de la session épuisé, Anthropic hors d'atteinte |
| le dépôt qui lit avant de ranger, et son retour `{ etiquette }` | `grep -rn "lireLeFichier(" src` : 2 dépôts, la fiche et la liste ; la liste avait le même défaut (trouvé par la revue), corrigé | `grep -rn "deposerDevisRecuAction(" src scripts` : 4 | `npx tsx scripts/test-gestes-des-prix-db.ts` 30 sur 30 ; `test-grand-ticket-db` 0 échec ; `test-sans-banque-la-suite-db` 49 sur 49 ; ces deux suites resserrent le retour (`"lecture" in r`, `"devisId" in r`) |
| `seLitCommeUneEtiquette` et le refus depuis la liste | `grep -rn "seLitCommeUneEtiquette(" src` : 2, les deux dépôts | `grep -n "lireUnDevisSansSocieteAction" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : l'écran de la liste, son refus par `setRefus` | `npx tsx scripts/test-etiquette-lue.ts` 0 échec ; `test-gestes-des-prix-db.ts` (le refus, un devis lu, un partenaire inchangé, rien de rangé) ; `npx tsx scripts/eprouver-etiquette-importee.mts` (le refus à l'écran) |
| `lireLaPhotoDeLEtiquette`, sortie de `lireUneEtiquetteAction` | `grep -rn "lireEtiquette(" src` : 1, elle | `grep -rn "lireLaPhotoDeLEtiquette(" src` : le scan et le dépôt | `test-gestes-des-prix-db.ts` : le scan (deux cas d'avant, inchangés) et l'import (trois cas neufs) |
| la porte de l'étiquette à l'écran (`etiquette.porte`) | `grep -n "appareilEtiquette.current\|porte.current" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : 2 | `grep -n "champ(appareil\|champ(photos\|champ(fichiers\|champ(documents" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : 4 champs, chacun `deposer(f, ref)` | `npx tsx scripts/eprouver-etiquette-importee.mts` 12 contrôles, 0 échec : la photothèque de l'import, le scan, « Prendre un devis en photo » sous « Devis », la liste. **Pas joués** : « Prendre une photo » de l'import et « PDF, photo ou Excel » sous « Devis », les mêmes `champ(ref, …)` (lignes 1060 à 1063). `npm run test:e2e -- --seulement "gestes-des-prix,fournisseurs-devis,sans-banque-la-suite,marche-arriere,prix-negatif-partout,assistant-joint-le-devis"` : 6 sur 6 |
| la fiche du mode d'emploi (`entreprise.ts:262`) | `grep -rn "Une étiquette scannée ne garde" src scripts` : 0 | `npx tsx scripts/test-mode-emploi.ts` lit chaque fiche | `test-mode-emploi` 39 sur 39 |
| `ARCHITECTURE.md` §782 et §783 | `grep -n "§783" ARCHITECTURE.md` : les deux renvois de §782 | `grep -n "rouvre l'appareil" ARCHITECTURE.md TODO.md` : plus rien de faux | `node scripts/verifier-memoire.mjs` (lu par la revue : cohérente) |

## La revue indépendante

Le skill `revue-des-oublis`, une fois, sur l'arbre non commité au-dessus de `5337e50`. Neuf trouvailles, chacune relue dans le code :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut ailleurs : `git grep -n "lireLeFichier(\|garderLeFichier\|ajouterDevisRecu(" -- src` | le dépôt depuis la liste (`lireUnDevisSansSocieteAction`) lit par la même consigne et rangerait l'étiquette en devis vide | vrai (`actions.ts:715`, `rangerLeDevisLuAction` garde le fichier) ; corrigé : une règle pour les deux dépôts, `seLitCommeUneEtiquette` (`src/lib/etiquette-lue.ts:74`), lue à `actions.ts:521` et `:718`, le refus `ETIQUETTE_HORS_DE_SA_FICHE` (`etiquette-lue.ts:82`) ; `test-gestes-des-prix-db.ts` rouge sur l'ancienne action, vert sur la nouvelle |
| les contrôles de la suite base : `grep -n "étiquette d'une plante" src/server/ai/services/lire-devis-fournisseur.ts src/server/ai/services/lire-etiquette.ts` | `assert.match(consignes[1], /étiquette d'une plante/)` ne distingue plus les deux consignes | vrai ; chaque consigne se reconnaît à sa première phrase (`scripts/test-gestes-des-prix-db.ts:404-405`) |
| les portes jouées : `grep -n "data-atlas" scripts/eprouver-etiquette-importee.mts` | le geste au doigt ne jouait qu'une porte | vrai ; il joue aussi « Prendre un devis en photo » sous « Devis » et la liste (`scripts/eprouver-etiquette-importee.mts`, étapes 5 et 6), 12 contrôles, 0 échec ; les deux portes restantes sont dites non jouées |
| les écrans atteints : `npm run niveau`, et `grep -n "npm run voir" docs/lot-etiquette-importee.md` | aucun écran dit regardé, les suites navigateur sans chiffre | vrai ; trois captures regardées, faites par `npx tsx scripts/eprouver-etiquette-importee.mts`, les autres écrans dits non regardés avec leur raison, les chiffres écrits (« Les tests ») |
| la mémoire du dépôt : `git status --porcelain CHANGELOG.md` | pas d'entrée dans `CHANGELOG.md` | vrai ; écrite (`CHANGELOG.md:11`) |
| `sed -n '58,59p' TODO.md` | `TODO.md` disait « rouvre l'appareil », et la tâche née du lot manquait | vrai ; corrigé, et la tâche écrite (`TODO.md:59-60`) |
| `ls docs/lot-etiquette-importee.*` | les pages `.html` des deux documents | vrai ; `node scripts/md-en-page.mjs` sur les deux ; `grep -o "trouvé par le patron après livraison : [0-9]" docs/lot-gestes-des-prix-du-fournisseur.html` : 1 |
| `sed -n '1007,1012p' src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` | le commentaire de `ajouterLEtiquette` disait « rouvre l'appareil » | vrai ; corrigé (`FournisseursPartenaires.tsx:1008`) |
| ce que sa demande voulait : `git diff 5337e50 --stat` | le devis vide que son essai a gardé reste sur sa fiche | vrai ; écarté du code : c'est sa donnée (`CLAUDE.md` §4 septies). Il se retire par « Retirer » sous « Devis » (`src/lib/fiches-mode-emploi/entreprise.ts`, « Un devis gardé par erreur se retire ») ; la conversation le lui dit |
| ce qu'elle n'a pas pu vérifier | le vrai modèle ; un faux positif (un devis ou une facture pris pour une étiquette) ; la fiche de son espace (§1 bis) ; le « A - » de son passeport dans le nom | le vrai modèle : **pas vérifiable ICI** (`lire-pour-de-vrai`, 429 `insufficient_quota` à 13 h 36 UTC), ouvert, à jouer par lui. Un faux positif : seul un `true` compte (`devis-fournisseur-lu.ts:183`), la consigne dit « et non un devis, une facture ou un tarif » (`lire-devis-fournisseur.ts:29`) ; s'il arrivait, la feuille d'une étiquette s'ouvre à la place, rien ne se garde ni ne passe en silence. §1 bis : la fiche numéro 47 lue (`gh api repos/florianmarrins0978-svg/Atlas-app/issues/47`), écrite le 26 décembre à 20 h 21 ; sa production, Scaleway, sert `5337e50` depuis 11 h 24 UTC (`gh api …/deployer-scaleway.yml/runs`). Le « A - » : consigne de l'étiquette non retouchée sans pouvoir la rejouer (`HANDOVER.md:28`), ouvert |

## Les tests

| Suite | Avant (sur `5337e50`) | Après |
|---|---|---|
| `test-devis-fournisseur-lu` | le cas neuf rouge (« l'étiquette n'est pas reconnue ») | 24 sur 24 |
| `test-etiquette-lue` | (le cas de `seLitCommeUneEtiquette` naît avec la règle) | 0 échec |
| `test-gestes-des-prix-db`, sous `atlas_app` | 3 rouges : l'étiquette importée, l'étiquette illisible, l'étiquette depuis la liste | 30 sur 30 |
| `test-grand-ticket-db`, `test-sans-banque-la-suite-db`, `test-appel-fournisseurs-ia`, `test-ecritures-declarees` | — | 0 échec, 49 sur 49, 0 échec, vert |
| `test-mode-emploi`, `test-couches`, `test-pas-de-code-mort`, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-toujours-un-retour`, `garde-tirets`, `garde-doublons` | — | tous verts |
| suites navigateur de la fiche (6, `--seulement`) | — | 6 sur 6 avant la seconde correction ; le second passage est dit dans la conversation |
| `scripts/eprouver-etiquette-importee.mts` (serveur de développement, faux modèle) | — | 12 contrôles, 0 échec. Ce que la page a dit en rouge : l'avertissement de React sur `eval()` en mode développement, trois fois, étranger au lot |
| `npx tsc --noEmit` | — | 0 erreur |

**Les écrans regardés** : la feuille de l'étiquette ouverte depuis la photothèque, puis depuis « Devis », et le refus sous la liste (captures du geste au doigt). **Pas regardés** : `/paysage/arrosage`, `/paysage/dossiers-arrosage` et les trois écrans de `/termines` : le lot n'y change rien d'affiché (le plan ne lit que `lignes` et `ecartees` ; une facture déposée suit le même chemin qu'avant), et leurs suites sont vertes.

**Le niveau** : 3 (l'argent : devis). `npm run verifier:avant-livraison` attend son « oui ».

## La mesure

- trouvé par la revue : 9 (8 corrigées, 1 écartée du code avec sa raison)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui |
|---|---|
| le vrai modèle (Anthropic chez toi) reconnaît-il ton étiquette, et lit-il toujours un vrai devis en entier ? | toi, sur ton téléphone, une fois sur `main` : réimporter la photo du photinia par « Importer un fichier », puis « Photothèque » ; et un vrai devis en photo |
| le devis vide gardé ce matin sous « Devis » | toi : « Retirer » sous ce devis |
| la batterie `verifier:avant-livraison` (niveau 3) et la poussée sur `main` | ton « oui » |
