# Lot : le quatrième acompte porte son mot, les acomptes notés ne dépassent pas le devis

**20 décembre 2026 : la batterie commune est jouée, verte (742 suites base, 262 suites navigateur), et ce lot est sur `main`** : `docs/lot-batterie-commune-20-decembre.md`.

20 décembre 2026, branche `lot/acomptes-notes`, sur les deux lots d'avant (`docs/lot-acomptes-notes.md`, `docs/lot-acquittee-brouillon.md`). Niveau 3 : il part avec eux, sur ton « oui » à la batterie. Rien n'est sur `main`.

## Sommaire

1. [Le verdict, point par point](#le-verdict-point-par-point)
2. [La demande](#la-demande)
3. [Ce que la correction a supprimé](#ce-que-la-correction-a-supprimé)
4. [Ce qui a été fait autrement, ou refusé](#ce-qui-a-été-fait-autrement-ou-refusé)
5. [Les inventaires](#les-inventaires)
6. [Ce que chaque modification peut casser ailleurs](#ce-que-chaque-modification-peut-casser-ailleurs)
7. [Les chiffres](#les-chiffres)
8. [La revue indépendante](#la-revue-indépendante)
9. [La mesure](#la-mesure)
10. [Ce qui reste ouvert](#ce-qui-reste-ouvert)

## Le verdict, point par point

| Ce que tu as dit | Verdict | Où |
|---|---|---|
| « La B » | **fait** : après le troisième, « Ajouter un acompte » reste offert ; sa feuille propose la moitié du chemin vers 100 (75 donne 90) et demande quand il est versé ; sans le mot, elle le dit et ne pose rien. Le mot s'imprime sur la ligne du devis, dans le mode de règlement, sur le PDF du devis, sur l'acompte à cocher et le PDF de la facture. Plus de borne au nombre d'acomptes | `src/lib/acomptes-devis.ts`, `FeuilleDuTaux.tsx`, `devis.ts` (`poserAcompteSuivant`), migration 0239 |
| « quand je note un accompte rien ne ce passe » | **la planche seule** : dans l'appli, le montant de l'acompte prévu est déjà écrit, et une tuile touchée sans montant dit « Le montant reçu doit être un nombre positif. » sous les tuiles, la feuille reste ouverte. La planche n'a pas été touchée, comme tu l'as demandé. Ton geste est maintenant joué par la suite navigateur | `AcomptesDuChantier.tsx:92`, `:250` ; `test-acomptes-notes-e2e`, cas « SON GESTE » |
| « le modifier la facture il doit y avoir le style maintenant » | **la planche seule** : sur « Modifier la facture », toucher la description d'une ligne montre le bandeau (Police, 9, G, I, S), regardé à l'écran. Planche non touchée | `test-ajouts-de-la-facture-e2e.ts:133` |
| « Je valide tu peux coder ça » | **codé** | ce document |
| « 2. Oui » | **fait** : la ligne d'un chantier dans Terminés mène à sa facture à créer, qui porte « Les acomptes », déplié, au-dessus de « Créer la facture » | `FactureClient.tsx:669`, `AcomptesDuChantier.tsx` (`deplieDAbord`) |
| « 3 les accompte ne doivent pas dépasser le devis ! » | **fait** à la note, à la correction et au « oui » de la banque : « Il ne reste que 1 180,00 € à recevoir sur le devis. », la feuille reste ouverte. Le montant écrit d'avance ne propose plus un acompte qui ne tient pas. **Un cas reste ouvert** : une version plus basse du devis envoyée après des acomptes notés (question 3 en bas) | `refusDeLAcompteNote` (`acomptes-facture.ts`), `ceQueLaNoteRegarde` (`paiements-facture.ts:884`), `montantDuProchainAcompte` (`acomptes-du-chantier.ts`) |
| « 4 . Oui » | **noté pour la vague 2** : tes clients pros reçoivent une facture d'acompte (CGI 289). Pas codé dans ce lot | `TODO.md`, section « LES ACOMPTES NOTÉS AU FIL DU CHANTIER » |
| « Pas de batterie ! » | **pas lancée** : le lot reste sur sa branche | `TODO.md` |

## La demande

Mot pour mot, ta réponse du 20 décembre 2026 à la planche `appli/soignee/acomptes-termines-et-quatrieme.html` :

> La B
> Pareil quand je note un accompte rien ne ce passe ( si c juste un pb sur la planche ne la modifie pas tant qu'une fois coder ça fonctionne )
> Et le modifier la facture il doit y avoir le style maintenant ( pareille si c juste une erreur sur la planche ne modifie pas la planche pour ça !
> Je valide tu peux coder ça
> 2. Oui
> 3 les accompte ne doivent pas dépasser le devis !
> 4 . Oui
>
> Pas de batterie !

## Ce que la correction a supprimé

- la borne de trois acomptes : `ACOMPTES_MAX`, son refus « Trois acomptes au maximum », le test qui vérifiait qu'aucun bouton n'apparaissait après le troisième, et la contrainte `rang <= 3` en base (remplacée par « rang 3 au plus, ou un mot », migration 0239) ;
- l'export de `refusDeLaSaisie`, que plus rien n'appelait du dehors ;
- trois lectures du devis qui fait foi, en double entre la note, la correction et la banque (`totalDuDevisQuiFaitFoi`, `refusDeLaNote`, `rangPourLeMontant`, `acomptesDuDevisQuiFaitFoi`) : une seule lecture, `promesseDuDevisQuiFaitFoi`, et ce que la note regarde, `ceQueLaNoteRegarde` ;
- sous le total du papier, le libellé écrit sans être mesuré (une seule ligne d'`ecrire` dans `document-commun.ts`) : il se plie maintenant dans sa colonne.

## Ce qui a été fait autrement, ou refusé

- **Tes deux remarques sur la planche** : la planche reste telle quelle, comme tu l'as dit. J'ai vérifié dans l'appli, et ajouté le test de ton geste.
- **Un libellé plié sous le total garde son montant en face de sa première ligne.** Seul un libellé plus large que sa colonne (la place entre la gauche des totaux et son montant, environ 170 points, une quarantaine de caractères) se plie : une ligne qui tenait sort identique, et celle qui se plie passait jusque-là sous le montant.
- **Les quatre tuiles du moyen rougissaient `test-boutons-arrondis`** depuis le lot des tuiles du 19 décembre (rayon de 16 px). Ta planche du 19 décembre les dessine ainsi : nommées en exception, comme les cartes de choix d'une planche (`scripts/test-boutons-arrondis.ts`).
- **La suite de la banque notait 450 € sur un devis où il n'en restait que 340** : le cas mesure la date, son montant est passé à 300 €, avec un commentaire.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git status --porcelain` avant le commit, plus ce document et sa page | 37 |
| lecteurs de l'échéancier, donc du mot | `git grep -n 'echeancierDevis(' -- src`, sans sa définition | 9 appels dans 6 fichiers |
| lectures de la table des acomptes du devis | `git grep -n 'acomptesDevis)' -- src` | 7 : 4 lisent ses acomptes (`banque.ts:476`, `devis.ts:548`, `factures.ts:2235`, l'export `select()`), 1 ne lit que le chantier (`banque.ts:651`), 1 effacement et 1 écriture (`ecrireAcomptes`) |
| portes d'un acompte noté | `git grep -n 'ceQueLaNoteRegarde(\|promesseDuDevisQuiFaitFoi(' -- src` | 7 : 2 définitions, la liste, la note, la correction, la banque, et l'appel de l'une par l'autre |
| refus d'un règlement au-delà | `git grep -n 'refusDuReglementRecu(' -- src` | 4 : sa définition, l'acompte noté, et deux portes de la facture |
| écrans qui montent « Les acomptes » | `git grep -n '<AcomptesDuChantier ' -- 'src/app/*.tsx'` | 2 : le planning, la facture à créer |
| papiers qui écrivent sous le total | `git grep -n 'apresTotal:' -- src/server/pdf` | 4 : devis, facture, avoir, contrat |
| suites qui composent un papier | `grep -lE "composerDevisPdf\|composerFacturePdf\|composerAvoirPdf\|composerDocument\|genererDevisPdf\|genererFacturePdf" scripts/test-*.ts`, plus les deux suites de l'avoir (`test-avoirs-db`, `test-dossiers-comptables-db`) | 30 |
| suites base jouées après la dernière correction | `grep -lE "paiements-facture\|acomptes-facture\|acomptes-du-chantier\|acomptes-devis\|document-commun" scripts/test-*.ts`, sans les suites navigateur | 51 |
| suites navigateur des écrans touchés (avant la revue) | `grep -lE "Créer la facture\|Le chantier est réalisé\|terminerChantierAction" scripts/test-*-e2e.ts` (11) et `grep -lE "feuille-acompte\|feuille-tva\|feuille-remise\|feuille-mo\|ajouter-acompte\|poser-prix-accorde\|Ajouter un acompte\|Ajouter une TVA" scripts/test-*-e2e.ts` (15), ensemble | 25 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| le mot du quatrième, lu en un point (`momentAcompte`) | `git grep -n 'MOMENTS_ACOMPTE' -- src` : 3 lignes, toutes dans `acomptes-devis.ts` (la liste, `acompteDemandeSonMot`, `momentAcompte`) | `git grep -n 'echeancierDevis(' -- src` : 9 appels, 6 fichiers | `test-acomptes-devis`, `test-acomptes-pdf`, `test-acomptes-nouvelle-version` (9/9), `test-papier-devis-facture` (cas neuf de l'acompte à cocher), `test-facture-pdf` (cas neuf du mode de règlement) ; chacun vu rouge quand `momentAcompte` ignore le mot |
| la colonne `moment` et sa contrainte (0239) | `git grep -n 'acomptesDevis)' -- src` : 4 lectures, toutes la portent | `lireAcomptes`, `ecrireAcomptes`, la banque, la facture, l'export | `test-migration-0239-base-habitee` (8/8, sur une base habitée), `test-export-entreprise` (12), `test-retention-effacement` (23), `test-fermeture-compte-db` (28) |
| le plafond au devis | `git grep -n 'refusDuReglementRecu(' -- src` : la facture refusait déjà au-delà de son total | `git grep -n 'ceQueLaNoteRegarde(' -- src` : la note, la correction, la banque | `test-acomptes-notes-db` (dont le cas neuf du montant proposé, vu rouge), `test-acompte-par-la-banque-db`, `test-papier-devis-facture`, `test-acomptes-notes-e2e` (cas « au-delà du devis », vu rouge) |
| « Les acomptes » sur la facture à créer | `git grep -n '<AcomptesDuChantier ' -- 'src/app/*.tsx'` : 2 écrans | la ligne de Terminés (`ListeTermines.tsx:823`) | `test-acomptes-notes-e2e`, deux cas neufs (Terminés, puis noté et repris par « Créer la facture »), vus rouges ; l'écran regardé |
| le libellé plié sous le total | `git grep -n 'enLignes(' -- src/server/pdf` : les autres textes longs du papier se plient déjà | `git grep -n 'apresTotal:' -- src/server/pdf` : 4 papiers | `test-libelle-sans-limite-pdf` (cas neuf, rouge : le libellé finissait à 651 sur un montant à 529), les 30 suites du papier, le rendu regardé |
| la fiche d'aide des acomptes | `git grep -n 'id: "planning-' -- src/lib/fiches-mode-emploi/planning.ts` : les autres fiches du planning ne parlent pas d'acompte | `git grep -n 'planning-acomptes' -- src scripts` : la fiche et deux questions de l'aide (`_questions-mode-emploi.ts:226`, `:227`) | `test-mode-emploi` (39) |
| tes deux remarques « planche seule » | `git grep -n 'role="alert"' -- src/app/planning/AcomptesDuChantier.tsx src/components/atlas/FeuilleDuTaux.tsx` : les deux feuilles disent leur refus | `git grep -n '<AcomptesDuChantier ' -- 'src/app/*.tsx'` : 2 écrans | `test-acomptes-notes-e2e`, cas « SON GESTE », vu rouge quand la feuille tait son refus (`AcomptesDuChantier.tsx:92`) |

## Les chiffres

- `npx tsc --noEmit` : 0 erreur ;
- les 51 suites base tirées par la commande des inventaires, sur le code final : **51/51**, code 0 et aucun ❌ ;
- les 19 suites base et fixes rejouées juste avant elles, code 0 et aucun ❌ : `test-acomptes-notes-db`, `test-acompte-par-la-banque-db`, `test-papier-devis-facture`, `test-fermeture-compte-db` (28), `test-acompte-coche-db`, `test-papier-facture-db`, `test-journal-des-paiements-db` (9), `test-retention-effacement` (23), `test-export-entreprise` (12), `test-travaux-supplementaires-db` (18), `test-facture-acquittee-db` (12), `test-pas-de-code-mort`, `test-pas-de-doublon`, `test-couches`, `test-pas-de-pansement`, `test-mode-emploi` (39), `test-aucune-fleche`, `test-chartes-lisibles` (17), `test-boutons-arrondis` ; `garde-doublons` vert ;
- plus, avant la revue : `test-acomptes-nouvelle-version` (9/9), `test-migration-0237` et `test-migration-0239` (8/8), `test-onglet-chantier`, `test-portes-du-planning`, `test-ecritures-declarees`, `test-acomptes-devis`, `test-acomptes-pdf` ;
- les 30 suites du papier : **30/30** après le pli sous le total ;
- suites navigateur, avant la revue : 3/3 du lot, puis les 22 autres des écrans touchés, **22/22**, 158 cas ;
- suites navigateur après la revue, sur le code final : **6/6**, 74 cas (`test-acomptes-notes-e2e`, `test-acomptes-devis-e2e`, `test-acomptes-remise-main-doeuvre-e2e`, `test-acompte-coche-e2e`, `test-papier-facture-e2e`, `test-devis-facture-a-l-encre-e2e`) ;
- vus rouges avant d'être verts : le montant proposé au-delà du reste (`test-acomptes-notes-db`, « le champ propose un acompte que la note refuserait ») ; le mot du quatrième sur la facture (deux cas, quand `momentAcompte` ignore le mot) ; le libellé sous le total (`test-libelle-sans-limite-pdf`) ; ton geste du montant effacé (3 rouges, dont une cascade, quand la feuille tait son refus) ; le plafond et Terminés (4 rouges quand le plafond et la porte sont retirés) ;
- regardé : la facture à créer depuis Terminés, « Les acomptes » déplié ; le refus sous les tuiles, au-delà du devis et montant effacé (`acomptes-notes-sans-montant.png`) ; la feuille du quatrième (« Versé », 90 %, 426,60 €) ; sa ligne sur le devis ; les conditions ; le bandeau de « Modifier la facture » ; le bas du PDF du devis avec un mot de 60 caractères, avant et après le pli.

## La revue indépendante

Jouée une fois sur le diff (`.claude/skills/revue-des-oublis`). Dix trouvailles et un point qu'elle n'a pas pu vérifier, relus dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `ls docs/lot-acomptes-quatrieme-et-plafond.md` | le journal renvoie à un document qui n'existe pas | vrai, `ls` ne trouvait rien : **corrigé**, ce document ; `node scripts/verifier-memoire.mjs` vert |
| `git grep -n 'lireDevisQuiFaitFoi' -- src/server/repositories/paiements-facture.ts` | une version du devis plus basse, envoyée après des notes, les laisse au-dessus du nouveau total ; la facture naît au-delà, et le journal promettait le contraire | vrai : l'envoi de la facture la refuse (`factures.ts:2702`, `refusDesReglementsAuDelaDuTotal`), mais la phrase du journal était fausse : **journal corrigé**, et **posé à toi** (question 3) |
| `git grep -n 'montantDuProchainAcompte' -- src` | le montant écrit d'avance ignorait le plafond : 360 € proposés, la tuile répondait « Il ne reste que 200,00 € » | vrai, `acomptes-du-chantier.ts:60` : **corrigé** par la même règle (`depasseLeReste`) ; cas neuf de `test-acomptes-notes-db` vu rouge puis vert |
| `sed -n 455,475p src/lib/fiches-mode-emploi/planning.ts` | l'aide ignorait la facture à créer et le plafond | vrai, `planning.ts:463`, `:470` : **corrigé**, deux preuves ajoutées ; `test-mode-emploi` 39/39 |
| `grep -n 'pose des fenêtres' scripts/test-papier-devis-facture.ts scripts/test-facture-pdf.ts` | aucune suite ne lisait le mot du quatrième sur l'acompte à cocher ni sur le PDF de la facture | vrai, `acomptes-facture.ts:227` et `facture-pdf.ts:153` non joués : **corrigé**, deux cas, vus rouges quand `momentAcompte` ignore le mot (`acomptes-devis.ts:93`), puis verts |
| `grep -n 'fill("")' scripts/test-acomptes-notes-e2e.ts` | une tuile touchée sans montant n'était jouée nulle part | vrai, aucun résultat avant le cas neuf : **corrigé**, cas « SON GESTE », vu rouge quand `AcomptesDuChantier.tsx:92` tait le refus, puis vert |
| `git grep -n 'lirePromesseDuDevis(' -- src/server/repositories/paiements-facture.ts` | la note et la correction relisaient le devis chacune de leur côté | vrai : **corrigé**, `ceQueLaNoteRegarde` (`paiements-facture.ts:884`) ; en écrivant l'architecture, la banque relisait aussi (`paiements-facture.ts:994`) : fondue dans `promesseDuDevisQuiFaitFoi` |
| `grep -n "dont tout lecteur passe" ARCHITECTURE.md CHANGELOG.md` | la liste des lecteurs sans sa commande ni son nombre, sans l'écran de la facture | vrai : **corrigé**, `git grep -n 'echeancierDevis(' -- src`, 9 appels dans 6 fichiers, l'acompte à cocher compris |
| `sed -n 22p docs/lot-acomptes-notes.md` | trois lignes (`:22`, `:202`, `:203`) disaient encore ouvert ce que ce lot a fait | vrai, relu : **corrigé**, barrées avec la date ; `node scripts/md-en-page.mjs docs/lot-acomptes-notes.md` |
| `git grep -n 'refusDeLaSaisie' -- src scripts` | exportée, appelée du dehors nulle part | vrai, seuls appels dans `acomptes-facture.ts` : **corrigé**, l'export retiré ; `test-pas-de-code-mort` vert |
| ce qu'elle n'a pas pu vérifier | un mot de 60 caractères sur le PDF du devis, écrit sans être mesuré (`document-commun.ts:2125`) | composé (`composerDevisPdf`) et regardé (`pdftoppm`) : le libellé passait sous le montant et sortait de la page, et le libellé d'un règlement de facture aussi : **corrigé à la racine**, il se plie dans sa colonne ; cas neuf de `test-libelle-sans-limite-pdf` vu rouge (fin à 651, montant à 529), 30 suites du papier vertes |

## La mesure

- trouvé par la revue : 11 (10 trouvailles et le point qu'elle n'a pas pu vérifier, tous vrais : 10 corrigés, 1 posé à toi)
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert

| Point | Qui tranche |
|---|---|
| 1. la batterie, puis `main`, pour les trois lots de la branche | **toi** : ton « oui » |
| ~~2. sur le devis à 390 px, un mot long passe à la ligne sous la croix de sa ligne : c'est la règle des autres acomptes ; la changer se dessine d'abord~~ | ta réponse du 20 décembre, après la photo de l'écran : « Non ». La ligne reste ainsi |
| ~~3. une version du devis envoyée plus basse APRÈS des acomptes notés : les notes dépassent le nouveau total, la facture naît au-delà et son envoi la refuse. Refuser l'envoi de cette version, ou laisser la facture le dire ?~~ | ta réponse du 20 décembre, « touche à rien » : l'envoi de la facture refuse, rien de plus |
| ~~4. sans devis envoyé, un acompte noté n'a pas de plafond (rien à quoi comparer) : le garder ainsi ?~~ | ta réponse du 20 décembre, « touche à rien » : gardé ainsi |
| 5. vague 2 : la TVA de l'acompte le mois où il est reçu, et la facture d'acompte de tes clients pros (ton « 4 . Oui ») | son comptable pour la TVA, puis nous |
| 6. un fichier de travail `/banque.sauf` est resté à la racine du conteneur de cette session, hors du dépôt ; son effacement a été refusé par un contrôle de sécurité. Il disparaît avec le conteneur | personne |
