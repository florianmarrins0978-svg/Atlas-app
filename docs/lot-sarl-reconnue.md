# La SARL reconnue s'ouvre sur « Entreprise »

Sa capture du 29 décembre 2026 : un nouveau chantier, « SARL leroy » tapée,
reconnue (« Repris de sa fiche, 3 chantiers »), avec la pastille « Mr »
allumée et pas « Entreprise ».

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| une fiche de société **sans pastille**, reconnue en tapant | corrigé : elle s'ouvre sur « Entreprise », son SIRET repris, et la création écrit la pastille sur sa fiche | `src/server/repositories/clients.ts` (`reconnaitreLeClient` passe par `ficheAOuvrir`) ; `test-repartir-du-client-e2e` |
| une mairie sans pastille, reconnue | corrigé de même : « Public » | même suite |
| un « M. » resté dans le nom d'une fiche, proposée puis touchée | corrigé : « Mr » allumée, la case garde le nom seul, comme « Nouveau devis » | même suite |
| le « Mr » de **sa** capture | **sa fiche le portait**, confirmé par lui le 29 décembre (*« une fois enregistré en sarl la pastille s'allume quand on écrit sarl »*) : un choix enregistré passe avant le nom (`civilite.ts:603`), et ses papiers imprimaient « Mr. SARL leroy » (`avecCivilite("SARL leroy", "mr")`, joué) | `src/lib/civilite.ts:598-606` ; `src/lib/rapprochement-client.ts` (`nomRapproche` : « SARL leroy » ne reconnaît que « SARL leroy ») |
| l'écran | regardé : « SARL Leroy Démo », fiche sans pastille, s'ouvre sur « Entreprise » avec son SIRET | capture locale, base d'essai |

## Ce que la correction a supprimé

La lecture brute de la civilité et du nom dans `reconnaitreLeClient`
(`civilite: retrouve.civilite`, `nom: retrouve.nom`) : le client reconnu passe
désormais par la règle qui ouvre déjà la fiche, « Nouveau devis » et les
coordonnées d'un chantier (`ficheAOuvrir`). Aucune règle neuve.

## Ce qui a été fait autrement, et pourquoi

- **Un « Mr » enregistré sur une SARL n'est pas remplacé par le nom.** La règle
  dit qu'un choix explicite passe avant la détection (`civilite.ts`,
  `avecCivilite`) ; le renverser est une décision de métier, la sienne.

## La demande

Sa capture du 29 décembre 2026, sans texte : « SARL leroy » reconnue, « Repris
de sa fiche, 3 chantiers », la pastille « Mr » allumée.

## Les inventaires

Tirés sur le diff, avant le commit, depuis `74b1263b2`.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| appelants de `reconnaitreLeClient` | `git grep -n "reconnaitreLeClient(" -- src \| grep -v "export async" \| wc -l` | 1 (`chantiers/nouveau/actions.ts:291`) |
| lecteurs du nom et de la civilité reconnus | `git grep -n "lui\.nom\|lui\.civilite" -- src/app/chantiers/nouveau/FormulaireNouveauChantier.tsx \| wc -l` | 4 |
| montages du formulaire | `git grep -n "<FormulaireNouveauChantier" -- src \| wc -l` | 3 : l'accueil, `/chantiers/nouveau`, les coordonnées d'un chantier (la reconnaissance n'y tourne pas, `depart`) |
| appelants de `ficheAOuvrir` | `git grep -n "ficheAOuvrir(" -- src \| grep -v "export function" \| wc -l` | 4 |
| suites qui reconnaissent un client | `git grep -ln "reconnaitreLeClient\|clientsQuOnPeutReconnaitre\|client-reconnu" -- scripts \| wc -l` | 7, toutes jouées |
| écrans atteints | `npm run niveau` | 9 ; seul `/chantiers/nouveau` lance la reconnaissance, regardé |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| la civilité reconnue passe par `ficheAOuvrir` | `git grep -n "civilite as CiviliteClient\|civilite: c.civilite\|civilite: client.civilite" -- src/app src/server src/components` : 4, tous vers un papier ou un nom (`avecCivilite` lit le nom quand la civilité manque), aucune pastille | `FormulaireNouveauChantier.tsx:442`, puis la création écrit la pastille sur sa fiche (`clients.ts`, `completerLaFiche`) | `test-repartir-du-client-e2e` (la pastille lue en base après création, rouge sans la correction), `client-reconnu`, `nouveau-chantier`, `fiche-sans-pastille`, `choix-civilite` : verts |
| le nom reconnu passe par `ficheAOuvrir` | `git grep -n "ficheAOuvrir(" -- src` : les trois autres portes prennent déjà nom et civilité ensemble | `FormulaireNouveauChantier.tsx:522`, `:523`, `:1981` : le nom posé, la liste des propositions | `test-repartir-du-client-e2e` (cas proposé, rouge sans la correction), `client-reconnu`, `test-siret-du-client-db` : verts |
| les deux | les écrans qui importent `clients.ts` sans lire `reconnaitreLeClient` | `npm run niveau` : 9 écrans | `npx tsc --noEmit` : 0 ; 10 suites en base ; 11 suites navigateur |

## La revue indépendante

Jouée une fois par le skill `revue-des-oublis`, en lecture seule, sur le premier
diff. Chaque trouvaille relue dans le code avant d'être corrigée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa demande contre le diff (`ChoixCivilite.tsx:117`, `civilite.ts:603`) | le « Mr » de sa capture n'est pas expliqué : une fiche sans pastille n'allume rien | vrai : `nomRapproche` (`rapprochement-client.ts`) ne reconnaît « SARL leroy » que sous ce nom ; le « Mr » vient de sa fiche ou d'un toucher ; écrit au verdict |
| le même défaut ailleurs (`git grep -n "ficheAOuvrir(" -- src`) | `ficheAOuvrir` appliqué à moitié : le nom reste brut | vrai, corrigé (`clients.ts`, `ouverte.nom`) ; cas « proposé » ajouté, rouge sans la correction |
| les chemins (`git grep -l "client-reconnu\|reconnaitreLeClient" -- scripts`) | un seul chemin joué : ni mairie, ni proposition, ni l'écriture sur la fiche | vrai : trois cas ajoutés à `test-repartir-du-client-e2e`, les 7 suites qui reconnaissent un client jouées |
| le document (`git status --porcelain`) | pas de document de retour | vrai : celui-ci (`docs/lot-sarl-reconnue.md`) |
| la mémoire (`head -12 CHANGELOG.md`) | pas d'entrée au `CHANGELOG.md` | vrai : ajoutée sous le 29 décembre (`CHANGELOG.md`, `## 2026-12-29`) |
| les écrans (`npm run niveau`) | l'écran non regardé | vrai : regardé par un navigateur sur `/chantiers/nouveau`, base d'essai : « Entreprise » allumée et le SIRET repris (`aria-pressed` lu sur `[data-atlas="civilite-entreprise"]`) |
| ce qu'elle n'a pas pu vérifier | sa base ; les suites ; `tsc` ; un SIRET mal formé déjà en base, qui bloquerait la création | sa base, pas vérifiable ici ; suites et `tsc` joués ici ; le SIRET mal formé : pas vérifié |

## Les contrôles

- `npx tsc --noEmit` : 0
- `test-repartir-du-client-e2e` : vert ; la civilité brute remise, rouge sur 3 cas ; le nom brut remis, rouge sur le cas proposé
- suites en base : 10 sur 10 ; suites navigateur : 10 sur 10, plus `repartir-du-client`
- niveau 3 (rayon de 22 points d'entrée) : la batterie entière attend son « oui »

## Ce qui reste ouvert

- **Un « Mr » enregistré sur une société** : sa fiche « SARL leroy » est
  corrigée par lui. Qu'un nom en SARL, SAS ou EURL l'emporte sur un « Mr »
  enregistré (et n'imprime plus « Mr. SARL leroy ») est à lui de le dire.
- **La batterie, puis `main`** : sur son « oui ».

## La mesure

- trouvé par la revue : 6
- trouvé par le patron après livraison : 0
