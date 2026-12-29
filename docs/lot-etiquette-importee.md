# Une étiquette importée se lit comme scannée

*28 décembre 2026. Branche `claude/intelligent-bell-53zc8t`, partie de `main` `5337e50` (le commit que Scaleway sert depuis 11 h 24 UTC). `ARCHITECTURE.md` §790 (§783 avant la fusion avec `main`).*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Pourquoi sa photo « n'a pas fonctionné » | **trouvé** : elle était dans sa photothèque, il l'a donc déposée par « Importer un fichier », puis « Photothèque ». Ce chemin lit toute photo comme un devis. « Scanner une étiquette » n'ouvre que l'appareil | `FournisseursPartenaires.tsx` : « Devis gardé. » ne s'écrit que dans `deposer` (`setLuRien(propose.pourquoi)`), jamais par la lecture d'une étiquette ; le champ du scan porte `capture="environment"` |
| Pourquoi « 1 ligne laissée de côté » | la lecture du devis cherche un prix **hors taxes** ; son étiquette n'imprime que « Prix Public TTC : 35.90 ». La ligne du photinia est écartée, à bon droit | `lireReponseDevisFournisseur` (`src/lib/devis-fournisseur-lu.ts`), la consigne de `lire-devis-fournisseur.ts` |
| Un devis vide gardé sous « Devis » | contraire à son choix A du 27 décembre (« ni photo ni devis ne se gardent ») : **corrigé**, une étiquette reconnue ne garde rien | `deposerDevisRecuAction` lit avant de ranger |
| Sa photo lue comme une étiquette, son prix tapé | **corrigé** : la lecture du devis dit « étiquette », le dépôt passe la photo au lecteur d'étiquette, la feuille du scan s'ouvre | `estUneEtiquette`, `lireLaPhotoDeLEtiquette`, `deposer` reçoit `{ etiquette }` |
| « Ajouter, étiquette suivante » après une photothèque | **corrigé** : rouvre la photothèque, plus l'appareil | `etiquette.porte` |
| La même photo déposée depuis la liste des fournisseurs (trouvé par la revue) | **corrigé** : elle devenait un devis vide chez un fournisseur créé de son passeport ; elle dit maintenant « C’est une étiquette : elle se lit sur la fiche de son fournisseur. » | `lireUnDevisSansSocieteAction`, `seLitCommeUneEtiquette` |
| « Peux importe par quelle porte je passe » : le scan | **corrigé** : « Scanner une étiquette » dépose comme les autres portes ; un devis photographié par là se garde, ses lignes lues, au lieu de devenir le nom d'une plante | `deposerDevisRecuAction` (sa porte, `porte=scan`), `lireCeQuiArrive` (`src/app/reglages/fournisseurs/actions.ts:466`) |
| Le scan sans lecture du devis | **la porte décide** : le scan ne garde rien (vingt étiquettes à la file feraient vingt devis vides), une autre porte garde le document comme avant | `seLitCommeUneEtiquette`, son quatrième argument (`src/lib/etiquette-lue.ts`) |
| Le même geste depuis la liste des fournisseurs | **dessiné, pas codé dans ce lot** : l'enregistrer demande de choisir chez qui, un geste neuf ; la planche le propose. Codé le même jour, sur sa réponse « Parfait code ça » (`docs/lot-tva-du-prix-d-achat.md`) | `appli/soignee/tva-du-prix-d-achat.html`, « Une étiquette depuis la liste » ; `lireUnDevisSansSocieteAction` (`actions.ts:732`) |
| Le vrai modèle reconnaît-il son étiquette ? | **pas vérifiable ICI** : le crédit OpenAI de cette session est épuisé (429 `insufficient_quota`, relevé à 13 h 36 UTC), et ta production lit par Anthropic, que cette session n'atteint pas. **À jouer sur ton téléphone** | — |

## La demande

> J'ai mis la photo de l'étiquette du Fautigna, ça n'a pas fonctionné.

Sa capture : la fiche d'un fournisseur, partie « Prix », « Devis gardé. 1 ligne laissée de côté : sans nom ou sans prix hors taxes. Tapez les prix ci-dessus. » Puis, pendant le lot :

> C ça la photo que je lui ais donner

Sa photo : le passeport d'un photinia tenu à la main, « A - PHOTINIA fraseri Red robin C 10 L 100/125 », un code-barres, « Prix Public TTC : 35.90 ». « Fautigna » est photinia, tel que sa dictée l'entend (`TODO.md`, essai du 16 décembre). La photo reste hors du dépôt, qui est public.

Puis, le même jour :

> Peux importe par quelle porte je passe il doit pouvoir reconnaître et enregistrer un devis une étiquette

## Ce qui se passait

Le 26 décembre, la même étiquette déposée sous « Devis » avait donné « Cause n'a pas pu en lire les prix » (`docs/lot-etiquette-du-fournisseur.md`). Le 27, « Scanner une étiquette » et « Importer un fichier » ont été codés (`docs/lot-gestes-des-prix-du-fournisseur.md`). Mais le scan n'ouvre que l'appareil : une photo déjà prise, dans sa photothèque, n'a qu'une porte, « Importer un fichier », qui dépose tout comme un devis (`deposerDevisRecuAction`). La lecture du devis ne connaît pas les étiquettes : elle range le document, puis cherche un prix hors taxes ligne à ligne.

## La correction

- **La lecture qui reçoit la photo dit ce qu'elle a vu.** La consigne du devis porte un champ `etiquette` (`lire-devis-fournisseur.ts`), relu `estUneEtiquette` par `lireReponseDevisFournisseur` : seul un `true` du modèle compte. `reunirLesPages` ne le dit que si toutes les pages le disent ; un tableur n'en est jamais une (`lignesDuTableau`).
- **Le dépôt lit avant de ranger** (`deposerDevisRecuAction`). Une photo reconnue, chez un fournisseur, passe au lecteur d'étiquette et rien ne se garde ; sinon le document se range comme avant, lu ou non. Sous « Factures » aussi : une étiquette n'est pas une facture, et une facture ne se retire pas.
- **La règle s'écrit une fois** (`seLitCommeUneEtiquette`, `src/lib/etiquette-lue.ts`) : une photo chez un fournisseur (`peutEtreUneEtiquette`), et une lecture qui dit « étiquette ». Une lecture qui ne dit pas ce qu'est la photo (une panne, ou ni étiquette, ni ligne, ni total) laisse décider la porte. Le dépôt de la fiche et celui de la liste la lisent ; depuis la liste, sans fournisseur, l'étiquette se refuse en disant où elle se lit (`ETIQUETTE_HORS_DE_SA_FICHE`).
- **Une seule lecture d'étiquette** : `lireLaPhotoDeLEtiquette`, appelée par `lireCeQuiArrive` seulement (`grep -rn "lireLaPhotoDeLEtiquette(" src \| grep -v "async function"` : 1).
- **Le scan est une porte comme les autres** (sa règle du même jour) : son champ dépose par `deposer`, qui ajoute `porte=scan` (`FournisseursPartenaires.tsx:913`). `lireCeQuiArrive` lit ce qui arrive : par le scan, l'étiquette est l'attendue et ses deux lectures partent ensemble, pour qu'une étiquette n'attende pas deux lectures à la file ; par une autre porte, le devis est l'attendu et l'étiquette ne se lit que reconnue, un devis ne coûte qu'une lecture. Pendant la lecture, l'écran dit « Cause lit l’étiquette » après le scan, « Cause lit le devis » ailleurs.
- **L'écran ne décide de rien** : `deposer` reçoit `{ etiquette }` et ouvre la feuille du scan, qui garde la porte d'où l'étiquette vient.
- La fiche du mode d'emploi dit « Une étiquette, scannée ou importée en photo, ne garde ni photo ni document. », et, pour le scan, « un devis photographié par là se lit comme un devis ».

**Ce que la correction a supprimé** : le rangement du document **avant** sa lecture (`garderLeFichier` venait avant `lireLeFichier`) : c'est lui qui gardait l'étiquette. Puis, pour la règle des portes, **l'action propre au scan, `lireUneEtiquetteAction`, entière** (`grep -rn "lireUneEtiquetteAction" src scripts` : 0), avec ce qui la tenait en vie : à l'écran sa transition (`lectureEtiquette`), sa fonction `lireLEtiquette` et le repère `appareil-etiquette` qu'aucune suite ne lisait ; ses deux cas dans `test-gestes-des-prix-db` et sa ligne dans `test-ecritures-declarees`. C'est elle qui faisait d'un devis scanné le nom d'une plante. Rien d'autre ne compensait le défaut : aucun message ni contrôle n'existait pour une étiquette déposée.

## Ce qui a été fait autrement, et pourquoi

| Écarté | Pourquoi |
|---|---|
| Ouvrir aussi la photothèque depuis « Scanner une étiquette » (retirer `capture`) | change le geste qu'il a choisi en pépinière (un toucher, l'appareil s'ouvre ; « étiquette suivante » dans le même toucher), et laisse le piège entier : une étiquette importée resterait un devis |
| Deviner l'étiquette sans le modèle (toutes les lignes écartées, aucun total) | un cas particulier à côté de la règle (`CLAUDE.md` §4 quater) : un devis illisible lui ressemble |
| Reconnaître l'étiquette dans l'import du plan d'arrosage (seconde revue, trouvaille 11) | le plan n'enregistre ni devis ni étiquette chez un fournisseur ; il dit déjà la ligne laissée de côté. À lui de le demander s'il le veut |
| Lire chaque photo deux fois (devis et étiquette ensemble), par toutes les portes | double le coût de chaque devis. Gardé pour le scan seul, où l'étiquette est l'attendue : sinon chaque étiquette scannée attendrait deux lectures l'une après l'autre. Par les autres portes, la seconde lecture ne part que pour une étiquette (`test-gestes-des-prix-db` : un devis importé n'est lu qu'une fois). Une première version les lançait ensemble partout : la session l'a vu en relisant ce tableau, l'a fait échouer par un test, puis corrigé |
| Enregistrer tout de suite une étiquette déposée depuis la liste | il faut savoir chez quel fournisseur la poser : un geste neuf, qui se dessine d'abord (`CLAUDE.md` §3 bis) ; la planche le propose |
| Garder puis effacer le devis d'une étiquette | écrire pour défaire : la lecture passe avant le rangement |
| Rendre les lignes vides quand c'est une étiquette | le plan d'arrosage lit par la même consigne et dit ce qu'il a laissé de côté ; il ne change pas |
| Retirer pour toi le devis vide gardé ce matin | une donnée à toi : il se retire par « Retirer » sous « Devis » |

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| ce qui écrit « Devis gardé. … » | `grep -rn "setLuRien(" src` | 3 : un seul pose la phrase (`deposer`), deux l'effacent |
| les appels du dépôt | `grep -rn "deposerDevisRecuAction(" src scripts \| grep -v "export async function"` | 5 dans 4 fichiers : l'écran (`deposer`, qui sert aussi le scan), `test-gestes-des-prix-db` (2), `test-grand-ticket-db`, `test-sans-banque-la-suite-db` |
| les appels de la lecture du devis | `grep -rn "lireDevisFournisseur(" src scripts \| grep -v "export async function"` | 6 : `lireLeFichier`, le plan d'arrosage (`lireLeDevisDuPlanAction`), quatre dans `test-appel-fournisseurs-ia` |
| les dépôts qui passent par `lireLeFichier` | `grep -rn "lireLeFichier(" src \| grep -v "async function"` | 3 : deux dans `lireCeQuiArrive` (le scan, les autres portes), qui sert `deposerDevisRecuAction` (la fiche), et `lireUnDevisSansSocieteAction` (la liste) ; chacun lit `seLitCommeUneEtiquette` (`grep -rn "seLitCommeUneEtiquette(" src \| grep -v "export function"`, 3) |
| les champs de fichier qui déposent sur la fiche | `grep -n "champ(appareil\|champ(photos\|champ(fichiers\|champ(documents" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` | 5, le scan compris (`champ(appareilEtiquette, …)`) : chacun passe sa porte à `deposer` (`deposer(f, ref)`) |
| les appels du lecteur d'étiquette | `grep -rn "lireEtiquette(" src \| grep -v "export async"` | 1 : `lireLaPhotoDeLEtiquette`, elle-même appelée par `lireCeQuiArrive` seulement (1) |
| ce qui envoie la porte du scan | `grep -rn '"porte"' src` | 2 dans le lot : l'écran la pose (`FournisseursPartenaires.tsx:913`), l'action la lit (`actions.ts:535`) ; les deux autres lignes sont `lancement-sans-cookie.ts`, sans rapport |
| ce qui restait de l'action du scan | `grep -rn "lireUneEtiquetteAction" src scripts` | 0 |
| ce qui rouvre une porte après une étiquette | `grep -n "appareilEtiquette.current\|porte.current" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` | 2 : le bouton du scan, « étiquette suivante » |
| les écrans atteints | `npm run niveau` | 6 : `/reglages/fournisseurs`, `/paysage/arrosage`, `/paysage/dossiers-arrosage`, `/termines/comptable`, `/termines/comptable/dossiers`, `/termines/tva` |
| les suites navigateur de la fiche fournisseur | `grep -rln "reglages/fournisseurs\|fiche-societe" scripts/*-e2e.ts` | 6 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le champ `estUneEtiquette` de `DevisLu` | `git grep -n "totalTtc: null" -- src scripts` : chaque `DevisLu` écrit à la main, complété | `npx tsc --noEmit` relit chaque `DevisLu` construit : 0 erreur | `npx tsx scripts/test-devis-fournisseur-lu.ts` 24 sur 24 |
| la consigne du devis (`lire-devis-fournisseur.ts:29`) | `grep -rn "lireDevisFournisseur(" src` : 2, le dépôt et le plan d'arrosage | `grep -rn "lireLeDevisDuPlanAction" src` : le plan ne lit que `lignes` et `ecartees`, inchangés | `npx tsx scripts/test-appel-fournisseurs-ia.ts` 0 échec (plafond, appel) ; **pas vérifié** par le vrai modèle : crédit OpenAI de la session épuisé, Anthropic hors d'atteinte |
| le dépôt qui lit avant de ranger, et son retour `{ etiquette }` | `grep -rn "lireLeFichier(" src` : 2 dépôts, la fiche et la liste ; la liste avait le même défaut (trouvé par la revue), corrigé | `grep -rn "deposerDevisRecuAction(" src scripts` : 4 | `npx tsx scripts/test-gestes-des-prix-db.ts` 30 sur 30 ; `test-grand-ticket-db` 0 échec ; `test-sans-banque-la-suite-db` 49 sur 49 ; ces deux suites resserrent le retour (`"lecture" in r`, `"devisId" in r`) ; rejouées après l'extension (le dépôt passe par `lireCeQuiArrive`) : 0 échec, 49 sur 49 |
| `seLitCommeUneEtiquette` et le refus depuis la liste | `grep -rn "seLitCommeUneEtiquette(" src \| grep -v "export function"` : 3, deux dans `lireCeQuiArrive` (la fiche) et un pour la liste | `grep -n "lireUnDevisSansSocieteAction" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : l'écran de la liste, son refus par `setRefus` | `npx tsx scripts/test-etiquette-lue.ts` 0 échec ; `test-gestes-des-prix-db.ts` (le refus, un devis lu, un partenaire inchangé, rien de rangé) ; `npx tsx scripts/eprouver-etiquette-importee.mts` (le refus à l'écran) |
| `lireLaPhotoDeLEtiquette`, sortie de `lireUneEtiquetteAction` | `grep -rn "lireEtiquette(" src` : 1, elle | `grep -rn "lireLaPhotoDeLEtiquette(" src \| grep -v "async function"` : 1, `lireCeQuiArrive`, qui sert le scan et les autres portes | `test-gestes-des-prix-db.ts` : le scan et l'import, par la même action (les deux cas de l'action du scan, supprimée avec elle, réécrits) |
| la porte de l'étiquette à l'écran (`etiquette.porte`) | `grep -n "appareilEtiquette.current\|porte.current" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : 2 | `grep -n "champ(appareil\|champ(photos\|champ(fichiers\|champ(documents" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : 4 champs, chacun `deposer(f, ref)` | `npx tsx scripts/eprouver-etiquette-importee.mts` 12 contrôles, 0 échec : la photothèque de l'import, le scan, « Prendre un devis en photo » sous « Devis », la liste. **Pas joués** : « Prendre une photo » de l'import et « PDF, photo ou Excel » sous « Devis », les mêmes `champ(ref, …)` (au premier passage ; depuis, 5 champs, lignes 1051 à 1055, le scan compris, joué par l'étape 4 bis). `npm run test:e2e -- --seulement "gestes-des-prix,fournisseurs-devis,sans-banque-la-suite,marche-arriere,prix-negatif-partout,assistant-joint-le-devis"` : 6 sur 6 |
| la fiche du mode d'emploi (`entreprise.ts:254` et `:262`) | `grep -rn "Une étiquette scannée ne garde" src scripts` : 0 ; le scan qui lit un devis : `grep -rn "un devis photographié par là" src` : 1 (et un commentaire d'`actions.ts`) | `npx tsx scripts/test-mode-emploi.ts` lit chaque fiche | `test-mode-emploi` 39 sur 39, après la phrase du scan |
| le scan qui dépose (`deposer` avec `porte=scan`, l'indicateur de lecture), et la suppression de `lireUneEtiquetteAction` | `grep -rn "lireUneEtiquetteAction" src scripts` : 0 ; `grep -rln "appareil-etiquette\|lecture-etiquette\|scanner-une-etiquette" scripts src` : l'écran, `eprouver-etiquette-importee`, `test-gestes-des-prix-e2e` (qui touche `scanner-une-etiquette`, inchangé) | `grep -n "champ(appareilEtiquette" src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : son champ, le seul qui pose la porte | `npx tsx scripts/eprouver-etiquette-importee.mts` : un devis par le scan, ses lignes à l'écran, gardé, lu deux fois, « Cause lit l’étiquette » qui s'efface ; suites navigateur de la fiche (6, `--seulement`) : 6 sur 6, deux fois après l'extension (avant et après la correction de la seconde revue) |
| `lireCeQuiArrive` : deux lectures par le scan, une seule ailleurs | `grep -rn "lireLeFichier(" src` : la liste ne passe pas par elle et ne lit pas l'étiquette (son refus) | `grep -rn "lireCeQuiArrive(" src` : 1, `deposerDevisRecuAction` | `test-gestes-des-prix-db.ts` 31 sur 31 : ce que chaque porte lit (`consignes`), rouge (2) sur la première version qui lisait deux fois partout |
| `peutEtreUneEtiquette`, sortie de `seLitCommeUneEtiquette` (trouvé par la revue : un doublon dans `lireCeQuiArrive`) | `grep -rn '=== "photo" && seScanneUneEtiquette' src` : 1, elle | `grep -rn "peutEtreUneEtiquette(" src` : 2 appels, la règle et `lireCeQuiArrive` | `test-etiquette-lue.ts`, `test-gestes-des-prix-db.ts` ; `test-pas-de-doublon`, `garde-doublons` verts |
| `seLitCommeUneEtiquette`, son quatrième argument, et la lecture qui ne dit rien (trouvé par la revue) | `grep -rn "seLitCommeUneEtiquette(" src` : 3 appels, la liste passe `false` : pour elle et pour l'import, une lecture qui ne dit rien garde le document, comme avant | `npx tsc --noEmit` : 0 erreur | `test-etiquette-lue.ts` 0 échec : chaque porte, lecture faite, manquée ou vide, rouge avant la correction ; `test-gestes-des-prix-db.ts` : l'étiquette sans drapeau, par le scan et par l'import, rouge avant |
| §782 et le commentaire de `ceQuiEstLu` (trouvé par la revue) | `grep -n "Rien n'est gardé" ARCHITECTURE.md` : le §782 dit maintenant qu'un devis scanné se garde | `sed -n 1007,1008p src/app/reglages/fournisseurs/FournisseursPartenaires.tsx` : « ou le scan » | relu |
| `ARCHITECTURE.md` §782 et §783 | `grep -n "§783" ARCHITECTURE.md` : les deux renvois de §782 | `grep -n "rouvre l'appareil" ARCHITECTURE.md TODO.md` : plus rien de faux | `node scripts/verifier-memoire.mjs` (lu par la revue : cohérente) |

## La revue indépendante

Le skill `revue-des-oublis`, deux fois : sur le premier passage (au-dessus de `5337e50`), puis sur l'extension aux portes (au-dessus de `1314178`). Chaque trouvaille relue dans le code.

**La première revue**, neuf trouvailles :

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

**La seconde revue**, sur l'extension aux portes, onze trouvailles. Elle dit n'avoir pas été tout à fait à l'aveugle : le diff du document lui a montré des lignes qu'elle ne devait pas lire.

| # | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| 1 | par le scan, l'étiquette lue en même temps était jetée dès que la lecture du devis réussissait sans dire « étiquette » : son photinia redevenait un devis vide par la porte qui marchait, sur le seul drapeau du modèle | vrai (`seLitCommeUneEtiquette` rendait `lecture.devis.estUneEtiquette`). Corrigé à la racine : une lecture qui n'y trouve ni étiquette, ni ligne, ni total ne dit pas ce qu'est la photo, la porte décide (`src/lib/etiquette-lue.ts:86`). Rouge avant dans `test-etiquette-lue` et `test-gestes-des-prix-db` (« l'étiquette lue a été jetée »), vert après. Pour l'import et la liste, rien ne change : le document se garde comme avant |
| 2 | depuis la liste, l'étiquette est reconnue puis refusée : sa phrase n'est tenue qu'à moitié | vrai, et connu : l'enregistrer demande le fournisseur, un geste neuf ; dessiné, à son choix (`appli/soignee/tva-du-prix-d-achat.html`), puis codé le même jour (`docs/lot-tva-du-prix-d-achat.md`) |
| 3 | `TODO.md:60` : ce qu'il doit jouer sur son téléphone ne citait pas le scan | vrai ; ajouté : scanner le photinia, et un vrai devis par le scan |
| 4 | la page `.html` du document pas refaite | vrai ; refaite par `node scripts/md-en-page.mjs` à la fin |
| 5 | le résultat des suites navigateur pas écrit, et `test-grand-ticket-db`, `test-sans-banque-la-suite-db` pas dits rejoués | vrai ; rejouées après l'extension (0 échec, 49 sur 49), les chiffres écrits |
| 6 | des lignes laissées fausses : les cas du scan « inchangés », 2 appels de la règle, 4 champs, une commande qui rend 2 lignes pour 1 appel | vrai ; corrigées, chaque commande rejouée |
| 7 | la fiche du mode d'emploi (`entreprise.ts:254`) enseignait un scan qui ne lit que l'étiquette | vrai ; elle dit maintenant qu'un devis photographié par là se lit comme un devis ; `test-mode-emploi` 39 sur 39 |
| 8 | §782 (« Rien n'est gardé ») et le commentaire de `ceQuiEstLu` devenus faux | vrai ; corrigés |
| 9 | un doublon : « une photo chez un fournisseur » recalculé dans `lireCeQuiArrive` | vrai ; la règle sort une fois, `peutEtreUneEtiquette` (`etiquette-lue.ts:103`), lue par `seLitCommeUneEtiquette` et `lireCeQuiArrive` |
| 10 | l'état neuf (un devis passé par le scan) dit regardé nulle part | vrai ; sa capture regardée (« Les écrans regardés ») |
| 11 | l'import d'un devis du plan d'arrosage ne regarde pas le drapeau : sa phrase couvre-t-elle cette porte ? | écarté du code : le plan lit les pièces d'arrosage d'un devis pour chiffrer son plan, il n'enregistre ni devis ni étiquette chez un fournisseur ; une étiquette de plante y est une ligne laissée de côté, et le dit. S'il veut qu'elle s'y reconnaisse aussi, c'est à lui de le dire |

## Les tests

| Suite | Avant (sur `5337e50`) | Après |
|---|---|---|
| `test-devis-fournisseur-lu` | le cas neuf rouge (« l'étiquette n'est pas reconnue ») | 24 sur 24 |
| `test-etiquette-lue` | (le cas de `seLitCommeUneEtiquette` naît avec la règle) ; pour l'extension, rouge sur la lecture qui ne dit rien (« un scan garderait un devis vide ») | 0 échec |
| `test-gestes-des-prix-db`, sous `atlas_app` | 3 rouges : l'étiquette importée, l'étiquette illisible, l'étiquette depuis la liste. Pour l'extension : rouge sur l'ancienne action (« sans lecture »), puis 2 rouges sur la première version de `lireCeQuiArrive` (un devis importé lu deux fois), puis 1 sur l'étiquette sans drapeau par le scan | 31 sur 31 |
| `test-grand-ticket-db`, `test-sans-banque-la-suite-db`, `test-appel-fournisseurs-ia`, `test-ecritures-declarees` | — | 0 échec, 49 sur 49, 0 échec, vert |
| `test-grand-ticket-db`, `test-sans-banque-la-suite-db`, `test-mode-emploi`, rejoués après l'extension | — | 0 échec, 49 sur 49, 39 sur 39 |
| `test-mode-emploi`, `test-couches`, `test-pas-de-code-mort`, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-toujours-un-retour`, `garde-tirets`, `garde-doublons` | — | tous verts |
| suites navigateur de la fiche (6, `--seulement`) | — | 6 sur 6, deux fois : avant et après la seconde correction (celle de la liste) ; puis 6 sur 6 deux fois après l'extension aux portes |
| `scripts/eprouver-etiquette-importee.mts` (serveur de développement, faux modèle) | — | 12 contrôles, 0 échec ; après l'extension, 16 contrôles, 0 échec (un devis par le scan, ses lignes, gardé, lu deux fois ; un devis importé lu une fois ; « Cause lit l’étiquette » qui s'efface). Ce que la page a dit en rouge : l'avertissement de React sur `eval()` en mode développement, trois fois, étranger au lot |
| `npx tsc --noEmit` | — | 0 erreur |

**Les écrans regardés** : la feuille de l'étiquette ouverte depuis la photothèque, puis depuis « Devis », et le refus sous la liste (captures du geste au doigt) ; après l'extension, la fiche après un devis passé par le scan : « Charme commun 125/150, 6,50 € par pièce » sous « Ajouter ce prix », plus de « Cause lit l’étiquette » (capture `-devis-scanne.png` du même geste). La pastille « 1 Issue » du coin est celle du serveur de développement (l'avertissement `eval()`), étrangère au lot. **Pas regardés** : `/paysage/arrosage`, `/paysage/dossiers-arrosage` et les trois écrans de `/termines` : le lot n'y change rien d'affiché (le plan ne lit que `lignes` et `ecartees` ; une facture déposée suit le même chemin qu'avant), et leurs suites sont vertes.

**Le niveau** : 3 (l'argent : devis). `npm run verifier:avant-livraison` attend son « oui ».

## La mesure

- trouvé par la revue : 20 (la première, 9 : 8 corrigées, 1 écartée du code avec sa raison ; la seconde, 11 : 9 corrigées, 2 écartées avec leur raison). Et 1 par la session en relisant ce document : la double lecture de chaque photo, par toutes les portes, que le lot précédent avait écartée pour son coût
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| | Qui |
|---|---|
| le vrai modèle (Anthropic chez toi) reconnaît-il ton étiquette, et lit-il toujours un vrai devis en entier ? | toi, sur ton téléphone, une fois sur `main` : réimporter la photo du photinia par « Importer un fichier », puis « Photothèque » ; et un vrai devis en photo |
| le scan, par le vrai modèle : ton photinia scanné ouvre la feuille de l'étiquette ; un vrai devis par « Scanner une étiquette » se garde sous « Devis », ses lignes lues | toi, sur ton téléphone, une fois sur `main` |
| l'étiquette déposée depuis la liste : chez quel fournisseur, puis son prix | ~~toi, sur la planche `appli/soignee/tva-du-prix-d-achat.html` ; puis la session la code~~ choisie (« Parfait code ça ») et codée le même jour (`docs/lot-tva-du-prix-d-achat.md`) |
| le devis vide gardé ce matin sous « Devis » | toi : « Retirer » sous ce devis |
| la batterie `verifier:avant-livraison` (niveau 3) et la poussée sur `main` | ton « oui » |
