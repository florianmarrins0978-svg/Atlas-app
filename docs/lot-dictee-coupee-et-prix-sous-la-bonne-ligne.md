# La dictée coupée par la veille part, le prix du sapin va sous la plantation, et le détail ne redit plus la liste

28 décembre 2026. Trois défauts vus sur son téléphone le même jour, un seul lot.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Envoyer » tourne sans fin après la mise en veille | **défaut corrigé à la racine** : l'arrêt subi de l'enregistrement est entendu dès le départ, `arreter` ne l'attend plus une seconde fois | `src/app/chantiers/[id]/magnetophone.ts` ; reproduit avant correction (`test-dictee-coupee-e2e.ts` sur l'ancien code : « Jeter Envoyer 1:07 », 60 s sans partir) |
| le téléphone se met en veille pendant qu'il dicte | **corrigé** : l'écran reste allumé tant qu'un micro écoute, sur les quatre micros de l'appli | `src/components/atlas/useEcranAllume.ts` (neuf), appelé par `magnetophone.ts`, `DicterDansLeDevis.tsx`, `DicterCoordonnees.tsx`, `AssistantSidebar.tsx` |
| les sapins du GAEC sous la ligne du chêne | **défaut corrigé** (son choix A) : un prix d'achat ne se propose que si la ligne dit le premier mot qui compte du nom de l'article | `src/lib/prix-achat.ts` (`articleDuPrix`, `prixAchatsProposes`) ; la ligne du chêne disait « bois **coupé** », l'article « NORDMAN **COUPE** » |
| rien sous « Plantation de Norman » | **corrigé en amont** : la dictée écoute désormais le mot de chacun de ses articles fournisseurs (« Nordman ») | `src/server/ai/indice-dictee.ts` |
| le détail en double sous « Chêne face à la maison » | **corrigé**, vérifié contre le vrai modèle : 0 redite sur 4 des 5 passages, voir « Contre le vrai modèle » | `src/server/ai/services/extraction-service.ts` (la règle « "detail" ne redit jamais ce que "libelle" dit déjà ») |
| un lien avec le crédit vide ou le nouvel essai | **aucun** : les trois défauts tiennent au code, pas à la panne de crédit | lecture de `devis-depuis-dictee.ts` : un essai repris ne double aucune ligne (`devisAPreparer`, `marquerDevisPrepare`) |

## Ce qui se passait

1. **La veille.** Sur un téléphone, la mise en veille coupe le micro : sa piste se termine et le navigateur arrête l'enregistrement de lui-même. Son seul événement de fin passait sans personne pour l'entendre. À l'appui sur l'avion, `arreter` posait alors un `onstop` et appelait `stop()` sur un enregistrement déjà arrêté, qui ne rend plus jamais d'événement : la promesse attendait pour toujours, le chrono continuait, et ce qu'il disait après la réouverture n'était capté par rien.
2. **Le prix d'achat.** `lesMieuxNommees` retenait tout article qui partage UN mot avec la ligne. « Bois coupé en 50 cm » partageait « coupe » avec « NORDMAN COUPE 150/175 ». Sous la plantation, la transcription avait écrit « Norman » : aucun mot commun avec « Nordman », donc rien.
3. **Le détail.** Sa liste dictée « deux points » donne un seul libellé à plusieurs lignes. Le modèle a mis dans `detail` une phrase qui redit ces mêmes travaux en d'autres mots, et `libelleAvecDetail` la recolle sous la liste : sa garde ne reconnaît qu'un détail qui reprend un nom mot pour mot.

## La correction

- `magnetophone.ts` : la fin de l'enregistrement s'écoute dès `demarrer` (une promesse, `finRef`). Un arrêt qui ne vient ni d'`arreter` ni de `jeter` est subi : le chrono s'arrête sur le son gardé, et l'écran le dit (« Le micro s'est coupé. Envoyez ce qui a été dit, ou jetez. »). L'avion envoie alors ce qui a été capté avant la coupure.
- `useEcranAllume` : le verrou de l'écran (Screen Wake Lock), pris pendant la dictée, repris au retour de la page, rendu à l'arrêt. Refusé ou inconnu du navigateur, rien d'autre ne change.
- `articleDuPrix` : le premier mot qui compte du nom d'un prix (« Nordman », « Terreau », « Gravier »). `prixAchatsProposes` ne garde que les articles dont la ligne dit ce mot ; le reste du nom et celui du fournisseur ne font plus que départager. La même fonction donne à la dictée les mots de ses articles : une seule règle pour les deux.
- La consigne d'extraction : « "detail" ne redit jamais ce que "libelle" dit déjà », avec l'exemple de sa liste du chêne.

## Ce que la correction a supprimé

- dans `magnetophone.ts`, l'attente sur un `onstop` posé au moment d'arrêter : c'était elle qui tournait sans fin ;
- dans `prixAchatsProposes`, la porte d'entrée « un mot commun suffit » pour les prix d'achat.

Rien n'a été supprimé pour le détail : la consigne manquait d'une règle, aucune couche ne compensait. `libelleAvecDetail` garde sa garde mot pour mot, qui sert aux autres cas (« Évacuation »).

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| l'enregistrement coupé n'est pas repris tout seul au retour de la page | deux enregistrements ne se recollent pas en un fichier valable (le second écraserait le premier : le piège écrit dans `magnetophone.ts`). La coupure se dit, et le son gardé part. |
| les trois autres micros ne passent pas sur `magnetophone.ts` | ils ne tournent pas sans fin : leur `onstop` est posé au départ et envoie ce qui a été capté. Leur doublon avec le magnétophone est une dette ancienne, inscrite dans `TODO.md` ; seul le verrou de l'écran leur est donné ici. |
| la règle A ne touche pas aux tarifs de vente | sa question portait sur les prix d'achat ; ses tarifs gardent leur rapprochement (`prixDUneLigneDictee`). |

## La demande

*« Est ce un bug ? J'ai envoyer la dictée mais j'avais plus de crédit j'ai recharger plus j'ai réessayer et une partie il me la écrit en double. Ensuite le normand aurais du être sur la même ligne que la plantation »*

Puis, devant les deux règles proposées pour les prix d'achat (A ou B) : *« Oui et un autre problème j'ai dictée mon téléphone c'est mis en veille Pask j'ai pas toucher lexran pendant la dictée je l'ai réouvert j'ai continué à dictée mais impossible d'envoyer la dictée elle continuais à tourner sans pouvoir l'envoyer »*

Le « Oui » a été lu comme la recommandation, la règle A ; c'est ce qui lui a été répondu.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git status --short` | 14 (11 modifiés, dont `TODO.md` et `CHANGELOG.md` ; 3 neufs : `useEcranAllume.ts`, `test-dictee-coupee-e2e.ts`, ce document) |
| ce qui appelle la règle des prix d'achat | `git grep -l "prixAchatsProposes\|prixAchatCorrespondant" -- src` | 2 : `PrixDAchatDeLaLigne.tsx`, `prix-achat.ts` (`prixDUneLigneDictee`) |
| ce qui appelle `prixDUneLigneDictee`, donc la règle A (trouvé par la revue) | `git grep -l "prixDUneLigneDictee(" -- src` | 4 : l'outil de l'assistant `rechercher-tarifs-compatibles.ts`, `ajouts-dictes.ts`, `proposition-prix.ts`, et `prix-achat.ts` lui-même |
| les suites de ces appelants | `grep -rlE "rechercher-tarifs-compatibles\|ajouts-dictes\|proposition-prix\|prixDUneLigneDictee" scripts --include=*.ts \| grep -v -- -e2e.ts` | 15 |
| les micros de l'appli | `git grep -l "new MediaRecorder" -- src` | 4 : `magnetophone.ts`, `DicterDansLeDevis.tsx`, `DicterCoordonnees.tsx`, `AssistantSidebar.tsx` |
| ce qui emploie le magnétophone | `git grep -l "useMagnetophone" -- src` | 2 écrans : `AnneauNoteVocale.tsx`, `UneIdee.tsx` |
| ce qui souffle l'indice de dictée | `git grep -l "indicePourDictee" -- src` | 7 fichiers : sa définition (`indice-dictee.ts`), un commentaire (`prix-achat.ts`), et 5 appelants : `transcription-service.ts`, `retouches-devis-service.ts`, les actions du devis, de l'assistant, de l'idée |
| les suites qui jouent les fonctions touchées | `grep -rlE "prixAchatCorrespondant\|prixAchatsProposes\|ajouterPrixAchat\|indicePourDictee" scripts` | 10 |
| l'écran touché, regardé | `scripts/test-dictee-coupee-e2e.ts`, sa capture `/tmp/atlas-vu/dictee-coupee.png` | 1 : l'anneau de la fiche client, coupé (le chrono figé à 0:02, la phrase sous l'avion). Le devis tapé, l'idée, les coordonnées, l'assistant : leur geste n'a pas changé d'apparence, joués par leurs suites navigateur, pas regardés |
| le niveau du lot | `npm run niveau` | 3 (l'argent : `src/lib/prix-achat.ts`, 182 points d'entrée) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| l'arrêt subi du magnétophone | `git grep -n "\.onstop\s*=" -- src` : les trois autres micros posent `onstop` au départ, ils envoient ce qui a été capté au lieu de tourner | `git grep -l "useMagnetophone" -- src` : l'anneau, la dictée d'une idée | `test-dictee-coupee-e2e.ts` (neuf) : rouge sur l'ancien code, vert ; `test-anneau-dictee-e2e.ts`, `test-idees-e2e.ts` : verts |
| le verrou de l'écran | `git grep -l "new MediaRecorder" -- src` : les quatre micros le prennent | `git grep -l "useEcranAllume" -- src` : les quatre | `test-dictee-coupee-e2e.ts` : rouge sans l'appel, vert avec ; `test-dicter-dans-le-devis-e2e.ts`, `test-coordonnees-depuis-accueil-e2e.ts`, `test-assistant-en-tete-e2e.ts`, `test-assistant-joint-le-devis-e2e.ts`, `test-fil-assistant-e2e.ts` : verts |
| la règle A des prix d'achat | `git grep -n "lesMieuxNommees(" -- src` : l'autre appel sert les tarifs de vente, laissés tels quels | `git grep -l "prixDUneLigneDictee(" -- src` : la liste sous la ligne, le devis dicté, les ajouts dictés au devis, l'outil de l'assistant | `test-prix-achat.ts` : un cas neuf, rouge sur l'ancienne règle, vert ; `test-devis-prix-achat-db.ts`, `test-gestes-des-prix-db.ts`, `test-devis-retire-emporte-ses-prix-db.ts`, `test-fournisseurs-partenaires-rls.ts`, `test-jour-d-une-piece-recue-db.ts`, `test-main-oeuvre-dictee-db.ts`, `test-main-oeuvre-partenaire-db.ts`, `test-main-oeuvre-s-additionne-db.ts`, `test-tarif-depuis-devis.ts` : verts ; `test-gestes-des-prix-e2e.ts`, `test-devis-depuis-dictee-e2e.ts` : verts ; et les 15 suites des appelants (`test-ajouts-dictes-db.ts`, `test-tarif-vide-assistant-db.ts`, `test-proposition-prix.ts`, `test-prix-dicte-db.ts`…) : vertes |
| les articles dans l'indice de dictée | `git grep -n "construireIndiceDictee(" -- src` : l'indice ne se compose qu'ici | `git grep -l "indicePourDictee" -- src` : cinq appelants | `test-vocabulaire-dictee.ts` : un cas neuf sous `atlas_app`, rouge sur l'ancien code, vert ; `test-retouches-indice.ts` : vert |
| la consigne du détail | `git grep -n '"detail"' -- src/server/ai/services` : la règle ne vit que dans l'extraction | `git grep -l "extraction-service" -- src` : le brouillon de la dictée | `test-metier-atlas.ts`, `test-forme-dictee.ts`, `test-rediger-un-libelle.ts`, `test-observation-diagnostic.ts`, `test-detail-de-la-ligne.ts` : verts. Contre le vrai modèle : `scripts/eprouver-detail-de-la-liste.mts`, 0 redite |

Et partout : `npx tsc --noEmit` à 0, ESLint à 0 sur les fichiers touchés, `test-pas-de-pansement.ts`, `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts`, `test-chartes-lisibles.ts`, `garde-tirets.mjs` : verts.

## Contre le vrai modèle (ajout du 28 décembre, la clé rouverte)

`scripts/eprouver-detail-de-la-liste.mts` : sept dictées avec liste « deux points » et façon de faire (chêne, laurier, cerisier, massif, platane, tilleul) et une sans liste (frêne), qui ne sont pas celle de l'exemple.

| Consigne | Passages | Éléments de liste redits dans le détail |
|---|---|---|
| l'ancienne (`git show 116a421^:src/server/ai/services/extraction-service.ts`) | 1 | 0, parce que le modèle cassait les listes en lignes séparées (« Taille de mise en sécurité du chêne » puis « Broyage sur place ») et redisait la liste dans le détail : « Suppression du gros bois mort, réduction de la hauteur… » |
| la nouvelle | 5 | 1 au premier passage (« arrachage des ronces avec leurs racines » : une précision, pas une redite), 0 aux quatre suivants |

Trouvé en route : la nouvelle consigne jetait « le bois est coupé en 50 » (detail null sous le chêne). Corrigé dans l'exemple : une mesure dite va dans "description" ; vérifié : « bois coupé en 50 », « Branches coupées en un mètre » gardés. Le platane : nacelle et balisage vont parfois au matériel, parfois au détail, jamais perdus. Le script sait échouer : sans accès au modèle, il rend « ÉCHEC : le modèle n'a pas lu » et code 1.

## Un article neuf chez le fournisseur (sa question du 28 décembre)

Joué sur sept noms neufs (`articleDuPrix`, `prixAchatsProposes`) : « BIG BAG terre végétale » garde « Terre », « SAC de gravier 25kg » garde « Gravier » (l'emballage ne compte pas), « Laurier palme 125/150 » garde « Laurier ». Trouvé : « copeau » dicté ne trouvait pas « Copeaux de bois », seul le s du pluriel tombait. Corrigé à la racine (`racine`, `src/lib/prix-achat.ts`), test rouge sur l'ancienne règle puis vert (`scripts/test-prix-achat.ts`, 28/28) ; `racine` sert aussi les tarifs de vente : les 17 suites de leurs appelants rejouées, vertes. L'autre pluriel en s (`normaliserUnite`, `natures-prestation.ts:370`) laissé : aucune unité ne prend un x.

Ce que la règle A ne sait pas : « Haie de laurier : taille » reçoit encore le prix du plant de laurier, et « Évacuation de la terre » celui de la terre végétale. Le mot de l'article y est ; seul le sens (planter ou tailler, apporter ou évacuer) les sépare. Ouvert, à lui de dire si ça le gêne.

## Une mesure dite au détour d'une phrase (sa demande du 28 décembre, « oui rejoue »)

`scripts/eprouver-quantite-noyee.mts`, huit phrases (« il y en a sur 20 mètres », « dans les 35 mètres de long »…) contre le vrai modèle : 3 mesures perdues sur 24 avant, 0 sur 40 après. La cause, lue dans la consigne (`extraction-service.ts`) : la longueur d'une haie allait « dans description, jamais dans quantite », et l'exemple du photinia la mettait dans quantite. Corrigé à la racine : la longueur et la surface sont la quantité ; hauteur, diamètre et fût restent dans la description (vérifié : « 2 mètres de haut », « 40 cm au pied, 12 mètres de haut », « souches de 60 »). Ce que la correction supprime : la longueur dans la liste des dimensions qui ne vont jamais dans quantite. Suites relues de la consigne, 18, vertes (`test-metier-atlas.ts`, `test-lecture-dictee.ts`, `test-haie-par-essence-db.ts`…).

Son prix dicté ressert au chantier suivant, joué de la phrase au devis (`scripts/eprouver-prix-dicte-retenu.mts`) : haie de laurier 18 € le ml puis 20 m : 360 € ; pose de pavés 5 € le m² puis 30 m² : 150 €, deux fois chacun.

**Le prix dit sans quantité : laissé tel quel, sa décision du 28 décembre (« Pas de maquette laisse comme ça »).** Le prix unitaire se perd à la lecture (`structureDeLaPrestation`, `src/lib/prestation-structuree.ts:192` : sans quantité, pas de prix). Le garder change l'écran : une ligne à 18 € dont la quantité est vide. Or l'écran calcule le montant (quantité × prix) et ne bloque l'envoi que sur un montant nul (`ligneAttendSonPrix`, `src/lib/preparation-devis.ts:163`) : poser 18 € sur une quantité 1 laisserait partir un devis à 18 €. Il faudrait une quantité « à dire », donc une maquette d'abord (`CLAUDE.md` §3 bis) : il n'en veut pas. Un prix dit sans quantité reste perdu ; la ligne sort à chiffrer.

## La revue indépendante

Le skill `revue-des-oublis`, sur l'arbre non commité. Douze trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| `git grep -n "secondes < 1" -- src` | coupée avant la première seconde, l'écran disait « Envoyez » et l'avion ne faisait rien (`AnneauNoteVocale.tsx:363`) | corrigé : avant la première seconde, « Le micro s'est coupé. Jetez, puis redictez. » (`magnetophone.ts`, `secondesRef`) ; cas neuf dans `test-dictee-coupee-e2e.ts`, vert |
| `git grep -n "magnetophone\.coupe" -- src/app` | `coupe` rendu par le magnétophone, lu par personne | corrigé : il n'est plus rendu, il ne sert qu'au chrono et au verrou (`magnetophone.ts`, le `return`) |
| `grep -n "quatre sources" HANDOVER.md` | l'indice a cinq sources | corrigé : `HANDOVER.md:87` |
| `sed -n 43868,43880p ARCHITECTURE.md` | les articles fournisseurs absents de l'indice décrit | corrigé : `grep -n "articleDuPrix" ARCHITECTURE.md` le trouve dans le passage, et §783 neuf (§784 depuis la batterie commune du 28 décembre : la session 7 tenait §783 ; §786 depuis la seconde fusion, `main` ayant pris §783 et §784) |
| `sed -n 35330,35342p ARCHITECTURE.md` ; `grep -n prixAchatsProposes ARCHITECTURE.md` | la règle A absente, « la même règle de mots » devenue fausse | corrigé : `grep -n "§783" ARCHITECTURE.md` le trouvait dans les deux passages (§784 depuis la batterie commune du 28 décembre, §786 depuis la seconde fusion) |
| `sed -n 293,322p src/lib/prix-achat.ts` | deux commentaires décrivaient l'ancienne règle | corrigé : `lesMieuxNommees` et `prixAchatCorrespondant` disent la porte de l'article |
| `git grep -n "prixDUneLigneDictee(" -- src` | les appelants de `prixDUneLigneDictee` ni comptés ni joués | corrigé : inventaire ajouté, 15 suites jouées, vertes (`test-ajouts-dictes-db.ts`, `test-tarif-vide-assistant-db.ts`…) |
| `grep -rlE "…" scripts \| wc -l` | 10 suites, pas 11 | corrigé dans l'inventaire, la commande rejouée : `grep -rlE "prixAchatCorrespondant\|prixAchatsProposes\|ajouterPrixAchat\|indicePourDictee" scripts \| wc -l` rend 10 |
| `git grep -l "indicePourDictee" -- src` | 7 fichiers, pas 5 | corrigé dans l'inventaire, la commande rejouée : `git grep -l "indicePourDictee" -- src` rend 7 fichiers |
| `npm run niveau` ; `grep -n goto scripts/test-dictee-coupee-e2e.ts` | aucun écran regardé ; la coupure de l'idée et le verrou des trois autres micros pas éprouvés | corrigé en partie : l'anneau coupé regardé (`/tmp/atlas-vu/dictee-coupee.png`). L'idée passe par le même `magnetophone.ts` que l'anneau ; le verrou des trois autres : pas vérifié, leurs suites (`test-dicter-dans-le-devis-e2e.ts`…) vertes sans le mesurer |
| lecture de `magnetophone.ts`, `demarrer` et `arreter` | ce qu'il dit après la réouverture est perdu | écarté avec sa raison : deux enregistrements ne se recollent pas en un fichier (le piège écrit dans `magnetophone.ts`) ; le verrou empêche la coupure, et la coupure se dit. Écrit dans « Ce qui reste ouvert » |
| `prix-achat.ts:355` | « Norman » mal entendu ne reçoit toujours rien | écarté avec sa raison : la règle A exige le mot de l'article ; l'indice (`indice-dictee.ts`) fait entendre « Nordman ». Écrit dans « Ce qui reste ouvert » |
| ce qu'elle n'a pas pu vérifier | la cause du double (l'essai sans crédit aurait-il écrit un premier brouillon ?), le sens de « sur la même ligne », son devis actuel, le comportement réel d'iOS en veille | la cause du double relue : sans crédit la transcription échoue avant tout brouillon (`devis-depuis-dictee.ts`, `transcrite?.transcriptionStatut === "echouee"`), et la lecture mot à mot n'écrit aucun détail (`git grep -n "detail" -- src/server/ai/lecture-litterale.ts` : rien) : le double vient du modèle. Le reste : pas vérifié, sur son téléphone |

## Les tests

| Suite | Résultat |
|---|---|
| `test-dictee-coupee-e2e.ts` (neuf) | 4 cas verts, dont la coupure avant la première seconde ; sur l’ancien magnétophone, 2 rouges (la coupure jamais dite, l’avion 60 s sans partir) ; sans le verrou, 1 rouge |
| `test-prix-achat.ts` | 27 sur 27 ; le cas neuf rouge sur l'ancienne règle |
| `test-vocabulaire-dictee.ts` | 6 sur 6 sous `atlas_app` ; le cas en base rouge sur l'ancien indice |
| suites base liées (13) | toutes vertes, chiffres plus haut |
| suites navigateur liées (12) | toutes vertes |

**Un piège trouvé en écrivant la suite** : une fonction passée à `addInitScript` depuis un fichier joué par `tsx` y arrive enrobée de `__name(…)`, qui n'existe pas dans la page ; le faux verrou levait sans bruit. Il est écrit en texte, et la suite dit pourquoi.

## La batterie

Pas jouée : niveau 3, elle attend son « oui » (`CLAUDE.md` §5).

## La mesure

- trouvé par la revue : 12
- trouvé par le patron après livraison : 0

Les trois défauts de ce lot ont été trouvés par lui, sur des lots livrés avant que la mesure existe (le magnétophone du 11 août, le prix d'une pièce du 20 novembre, le détail sous la ligne du 4 novembre) : aucun document de ces lots ne porte la ligne à faire monter.

## Ce qui reste ouvert

| | Qui |
|---|---|
| la consigne du détail, à éprouver contre le vrai modèle : redicter sa liste du chêne et regarder le devis | lui, sur son espace ; ou une session dont la clé OpenAI n'est pas plafonnée |
| la règle A perd un article nommé d'abord par sa marque (« Fertiligène gazon » ne répond plus à « engrais gazon ») | son choix, accepté ; à revoir s'il le signale |
| les trois micros qui ne passent pas par `magnetophone.ts` | `TODO.md` |
| sur iPhone, que la veille respecte le verrou de l'écran dans l'appli installée | pas vérifiable ICI ; à jouer sur son téléphone : dicter une minute sans toucher l'écran |
| ce qu'il dit après une coupure est perdu : la dictée ne se reprend pas, elle s'envoie ou se jette | limite assumée ; le verrou de l'écran rend la coupure rare |
| « Norman » mal entendu ne reçoit aucun prix : la règle A veut le mot de l'article | l'indice de dictée doit le faire entendre ; à regarder sur sa prochaine dictée |
| le prix du sapin déjà posé sous son chêne (s'il l'a touché) reste sur ce devis | lui : le retirer de la ligne |
