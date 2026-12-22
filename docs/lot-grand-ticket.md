# Un grand ticket se lit en entier (22 décembre 2026)

## Le verdict

**Un ticket de 160 lignes scanné dans Ma TVA entre maintenant en base en entier,
avec le bon total, la bonne TVA et la bonne date.** Avant ce lot, il perdait
toutes ses lignes, et souvent la photo était refusée comme « trop loin ».
Éprouvé en base et avec la vraie IA d'OpenAI ; batterie complète verte, sur
`main` le 22 décembre 2026.

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Un grand ticket | lu en entier : 156 lignes sur 156 pour 160 articles et leurs lignes de tête et de pied, total 4 039,51 €, TVA 673,25 €. De 40 à 200 lignes, total, TVA et date justes à chaque fois | `src/lib/bandes-du-ticket.ts`, `src/server/morceaux-a-lire.ts` ; joué dans Ma TVA, la ligne relue dans `achats_tva` |
| Ton ticket de gazole | toujours juste : 10,00 €, 1,67 €, 21/12/2026, en 5 secondes | ta photo rejouée avec ce code |
| **Un total inventé** | trouvé et fermé. Avec « Garder la photo entière » sur un très long ticket, l'IA rendait 173,78 € au lieu de 4 039,51 €, ou un magasin et 482,70 € qui n'existaient pas. Un total que Cause ne retrouve sur aucune ligne du ticket n'est plus proposé : « Ce papier ne se lit pas avec certitude ». Aucun des 22 papiers bien pris n'est refusé à tort | `lireReponseTicket`, `src/server/ai/services/lire-ticket.ts` |
| « Ticket trop loin » sur un ticket pris en entier | ne se dit plus jusqu'à 160 lignes environ | `LARGEUR_MIN`, `src/lib/redresser-ticket.ts` |
| Le conseil « prenez un long ticket en deux fois » | retiré : Cause en aurait fait deux achats, donc deux fois la TVA | `src/components/atlas/PriseDuTicket.tsx` |
| Une facture de fournisseur de plusieurs pages | même défaut, corrigé. 130 lignes sur trois pages : échec avant, 130 prix justes sur 130 maintenant, en 17 secondes | `src/server/ai/services/lire-devis-fournisseur.ts` |
| Les prix cochés au-delà de 200 | étaient oubliés sans le dire. Ils entrent jusqu'à 1 200 ; au-delà, l'écran refuse et dit de déposer en plusieurs fois | `LIGNES_DU_DEVIS_MAX`, `src/lib/devis-fournisseur-lu.ts` |
| Un document de plusieurs pages montré à l'assistant | même défaut, corrigé. Il n'en rendait que 23 références sur 130 sans le dire ; les 130 maintenant, en 9 secondes | `src/server/ai/services/regarder-photo.ts` |
| Une photo très floue | **pas parfait** : total juste, 100 lignes sur 126, et la feuille prévient que la photo est floue | mesuré sur un ticket inventé flouté exprès |
| **Chez Anthropic, l'IA qui lit tes tickets en ligne** | **pas vérifié** : aucune clé ici | `src/server/env.ts` |
| De vrais grands tickets photographiés | **pas vérifié** : je n'en ai pas. Mes tickets d'essai sont dessinés, avec table, biais, courbure et flou | ton prochain grand ticket |

**Une phrase à corriger de ma part.** Ce matin, j'ai écrit qu'un ticket de 180
lignes gardait « son total juste ». C'était faux : 3 760,80 € au lieu de
3 760,00 €. Je n'avais pas comparé. Il est juste maintenant, et corrigé dans les
documents.

## La demande

> Alors fait des teste réel en base pour reproduire et corriger le problème ou
> les problème éventuelle qu'on pourrait rencontrer, pas de rustine pas de
> doublon corrigé à la racine et surtout je veux que ça fonctionne, si je scanne
> un grand ticket faut que ça fonctionne aussi
>
> Vérifie que tout passe correctement et que ça ne casse rien ailleurs

## Ce qui se passait

Une IA réduit une grande image avant de la regarder. Un ticket est haut et
étroit : réduit pour tenir en hauteur, son texte devient trop petit pour être lu.
Et recopier 160 lignes d'un coup prend plus de place et de temps que ce qu'on
lui donne. Le lot de ce matin sauvait le total ; les lignes restaient perdues.

Le ticket redressé se coupe maintenant **entre deux lignes**, en bandes que l'IA
voit à leur taille. Chaque bande se recopie seule, toutes en même temps, et le
total se demande à part, sur le ticket entier. Une facture en PDF se coupe entre
deux pages, par la même règle.

Les deux lectures se contrôlent : un total qui n'est écrit sur aucune ligne ne
vient pas du papier, et ne se propose pas.

## Ce qui a été mesuré avec la vraie IA (OpenAI, le 22 décembre 2026)

Tickets et factures inventés, photographiés de synthèse. Total, TVA et date
justes partout.

| Papier | Lignes exactes |
|---|---|
| 30 et 40 lignes | toutes |
| 80 lignes | 74 sur 76 |
| 120 lignes | 116 sur 116 |
| 160 lignes | 156 sur 156 |
| 180 lignes | 160 sur 176 |
| 200 lignes | 188 sur 196 |
| 150 lignes, penché et flou | 144 sur 146 |
| 90 lignes, trois taux de TVA | 88 sur 88 |
| 130 lignes, très flou | 100 sur 126, « photo floue » affiché |
| six factures A4 en photo | 202 sur 204 |
| facture PDF de trois pages, scannée comme ticket | 130 sur 130 |
| la même, déposée chez un fournisseur | 130 prix sur 130, dans l'ordre |
| la même, montrée à l'assistant | 130 références sur 130 |

Un grand ticket demande 6 à 9 secondes, contre 17 à 20 avant.

**Et la photo gardée entière**, quand le téléphone ne trouve pas les bords du
ticket : le total est juste jusqu'à 80 lignes. À 90, 100, 120, 160, 180 et 200
lignes, la lecture est refusée, sans montant. Entre 60 et 80 lignes, le total
entre et la feuille dit que les lignes n'ont pas pu être recopiées. Au-dessous,
elles se gardent, avec des erreurs : 43 justes sur 56 à 60 lignes, 35 sur 36 à 40.

**Ce que ça coûte.** Chaque bande part deux fois à l'IA, une pour le total, une
pour ses lignes. Par la règle de ton compteur (`src/lib/credits-ia.ts`), estimé :
2,4 centimes pour un petit ticket (1,7 avant), 8,5 pour 80 lignes, 15 pour 160.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| lectures d'image de l'application | `git grep -nE "maxTokens: [A-Z0-9]" -- src` | 12 : onze lecteurs, le ticket en demande deux (le total, les lignes) |
| qui recopie un papier entier | `git grep -nE "(lireTicket\|lireDevisFournisseur\|regarderPhoto)\(" -- src` | 7 : trois fonctions, quatre appelants (Ma TVA et le relevé par la même action, la fiche d'un fournisseur, le plan d'arrosage, l'assistant) |
| qui coupe une pièce en morceaux | `git grep -n "morceauxALire(" -- src` | 5 : la fonction et ces quatre appelants |
| qui redresse un ticket | `git grep -nE "\bredresser\(" -- src` | 2 : la fonction et `nettoyer-photo.ts` |
| qui juge la largeur | `git grep -nw "LARGEUR_MIN" -- src` | 5 : `redresser-ticket.ts` (la photo) et `viseur-du-ticket.ts` (le scan automatique) |
| la place d'un ticket dans l'ancien code | `git grep -nE "objetDuTicket\|PLACE_DU_TICKET\|COTE_GARDE" -- src scripts` | 0 |
| points d'entrée atteints | `npm run niveau` | 178 : niveau 3, l'argent, et toute l'application par le compteur de l'IA |
| suites base et pures jouées | `ls scripts/test-*.ts \| grep -v e2e \| xargs grep -lE "ticket\|achats?-?tva\|appel-fournisseur\|lire-ticket\|compteur\|credits\|ai/services\|ai/providers\|dossier-comptable\|pour-mon-comptable\|document-a-lire\|lire-piece\|erreurIA\|nettoyer-photo\|viseur\|verification-comptable"` | 165 |
| les mêmes, pour l'assistant et les prix d'un fournisseur | `ls scripts/test-*.ts \| grep -v e2e \| xargs grep -lE "assistant\|fournisseurs/actions\|reglages/fournisseurs\|prixDeLaSociete\|devis-fournisseur-lu"` | 27 de plus |
| suites navigateur jouées | `grep -lE "usePriseDuTicket\|termines/tva\|scanner\|photo-ou-fichier\|ticket-garde\|coins-du-ticket\|reglages/fournisseurs\|depuis-un-devis\|DepuisUnDevis\|devis-recu\|fournisseur-depuis\|CarteARegarder\|termines/comptable\|lignes_imprimees\|placer-mon-logo" scripts/test-*-e2e.ts` | 31, et 8 pour l'assistant |
| écrans ouverts, avec la vraie IA | `npm run voir -- /termines/comptable`, et de même `/paysage/arrosage`, `/reglages/fournisseurs`, `/termines/tva` | 4 : dans Ma TVA, des tickets de 40 et 160 lignes, celui de 160 ajouté aux achats et relu en base, et la feuille « Ticket trop loin » ; chez un fournisseur, la facture de trois pages déposée au doigt, lue en 22 secondes, ses prix pris ; les deux autres s'ouvrent sans erreur |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| Le ticket se lit en bandes (`bandes-du-ticket.ts`, `morceaux-a-lire.ts`) | `git grep -nE "maxTokens: [A-Z0-9]" -- src` : 12, ouvertes une à une ; la facture d'un fournisseur, le devis du plan d'arrosage, le document montré à l'assistant : corrigés par la même fonction. La pièce importée ne rend que quatre champs ; le croquis, l'allure, l'école ne recopient pas un long papier | `git grep -n "morceauxALire(" -- src` : 4 appelants | `npx tsx scripts/test-bandes-du-ticket.ts` ; `npx tsx scripts/test-grand-ticket-db.ts` ; `npx tsx scripts/test-lecture-ticket.ts` |
| Le total et les lignes se demandent à part (`lire-ticket.ts`) | `git grep -n "rangerTicketAction(" -- src/app` : Ma TVA et le relevé, même action | `git grep -ln "lignesImprimees" -- src` : 8 fichiers, la feuille d'achat, la base et le dossier du comptable, qui reçoivent la même forme qu'avant | `npx tsx scripts/test-grand-ticket-db.ts` (jusqu'au PDF du comptable) ; `npm run test:e2e -- --seulement "sans-banque-la-suite,achat-hors-periode,tva-non-recuperable,autoliquidation"` |
| Un total écrit sur aucune ligne est refusé (`lire-ticket.ts`, `montantImprime`) | `git grep -n "total_ttc\|total_ht" -- src/server/ai/services` : le devis et la facture hors de Cause montrent leur lecture avant de l'enregistrer, et viennent surtout d'un PDF net ; pas étendu | `git grep -n "montantImprime(" -- src` : 1, le ticket | `npx tsx scripts/test-ticket-imprime.ts` (seize façons d'imprimer un montant) ; `npx tsx scripts/test-lecture-ticket.ts` ; 22 papiers et 10 photos entières chez OpenAI |
| Le document montré à l'assistant se lit page par page, et se recopie avant de se décrire (`regarder-photo.ts`) | `git grep -n "quelques lignes" -- src/server/ai/services` : 1, qui parle du planning, pas d'un document | `git grep -n "regarderPhoto(" -- src` : 1 appelant, l'assistant | `npx tsx scripts/test-assistant-voix-et-photo.ts` ; `npx tsx scripts/test-grand-ticket-db.ts` (cinq pages) ; `npm run test:e2e -- --seulement "assistant,fil-assistant,test-ia-0"` |
| Le devis d'un fournisseur se lit page par page | `git grep -n "lireDevisFournisseur(" -- src` : 2 appelants | la même commande : la fiche d'un fournisseur et « Prendre un devis en photo » du plan d'arrosage ; `git grep -n "LIGNES_DU_DEVIS_MAX" -- src` pour la limite | `npx tsx scripts/test-appel-fournisseurs-ia.ts` ; `npx tsx scripts/test-grand-ticket-db.ts` (300 lignes) ; `npm run test:e2e -- --seulement "fournisseurs-devis,assistant-joint-le-devis"` |
| Le ticket gardé à sa finesse (`SURFACE_GARDEE`), la largeur minimale abaissée (`LARGEUR_MIN`) | `git grep -nw "LARGEUR_MIN" -- src` : la photo et le viseur, une seule règle | `git grep -ln "redresser-ticket\"" -- src` : 8 fichiers ; le scan automatique se déclenche aussi sur un ticket plus étroit, la photo du devis et celle du logo n'en prennent ni la largeur ni la finesse, seules changées | `npx tsx scripts/test-redresser-ticket.ts` ; `npx tsx scripts/test-viseur-du-ticket.ts` ; `npm run test:e2e -- --seulement "coins-du-ticket,scan-automatique,photo-du-check-up"` |
| Mille lignes gardées par achat, au lieu de 200 (`ticket-imprime.ts`) | les prix d'un devis coupés à 200 (`reglages/fournisseurs/actions.ts`) : corrigé | `git grep -n "ligneDuTotal(" -- src` : le dossier du comptable et sa page de vérification | `npx tsx scripts/test-ticket-imprime.ts` ; les neuf pages du PDF regardées |
| `sharp` déclaré par l'application | `npm ls sharp` : une seule version, celle que Next installait déjà | `git grep -n "from .sharp" -- src` : 1, `morceaux-a-lire.ts` ; l'image de production | `npx tsx scripts/test-coherence-dependances.ts` ; `npx tsx scripts/test-image-complete.ts` ; l'image elle-même : pas vérifié, elle se bâtit sur GitHub |

## Les contrôles

Le code (`npx tsc --noEmit`), son style et les dix gardes du dépôt : verts.
Les 192 suites base et pures : 192 vertes. Une était rouge à cause du lot
(`test-sans-banque-la-suite-db`, qui comptait un appel à l'IA par ticket : il y
en a maintenant deux au moins) ; quatre autres ne se jouent que sur la base
d'essai elle-même, mes copies leur refusant un droit. Les 39 suites navigateur
(31, et 8 pour l'assistant) : 39 vertes.

Quatorze sabotages, quatorze rouges au bon endroit : le ticket d'un bloc, la
coupe droite, la bande laissée de travers, le PDF d'un bloc, les prix coupés à
200, le ticket réduit, l'ancienne largeur minimale ; puis le total sans source
accepté, les lignes trop petites gardées, le PDF coupé pris pour une photo
illisible et l'inverse, l'assistant lisant d'un bloc, le document démesuré
accepté, les bandes sans plafond.

## Ce que la correction a supprimé

- `objetDuTicket`, qui repêchait le total dans une réponse coupée : le total a
  maintenant sa propre réponse, courte ;
- la place de 2 400 jetons et la phrase « les lignes n'ont pas pu être
  recopiées » pour un ticket seulement trop long ;
- la réduction du ticket à 2 400 pixels de haut, qui lui ôtait la moitié de sa
  finesse ;
- le conseil de prendre un long ticket en deux fois ;
- la lecture d'un bloc des factures de plusieurs pages et des documents montrés à
  l'assistant, et la coupe à 200 prix ;
- la réserve « le total lu n'est écrit sur aucune ligne », posée puis remplacée
  par un refus : un montant faux déjà dans la case s'ajoute d'un appui.

## Ce qui a été fait autrement, et pourquoi

- **Augmenter encore la place de la réponse** : refusé, c'est la rustine. À 160
  lignes l'IA ne voit plus le texte, quelle que soit la place.
- **Couper la photo à hauteur fixe** : essayé, retiré. Sur un ticket penché, un
  prix tombait dans la bande de l'article voisin.
- **Réunir deux photos d'un même ticket** : pas fait. C'est un geste neuf, il lui
  faut une maquette.

## La revue indépendante

Jouée une fois (le skill `revue-des-oublis`), sur le lot entier avant son commit.
Onze trouvailles, toutes relues dans le code et corrigées.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce que la demande voulait, contre `src/server/ai/services/lire-ticket.ts` | 1. un papier en un seul morceau, coupé en route, perd son total et accuse la photo | vrai pour un PDF, dont le texte est toujours net : il garde son total (`src/server/ai/services/lire-ticket.ts:328`). Sur une image, le refus est voulu : 188 lignes écrites, deux vraies. En le mesurant, un défaut plus grave est sorti : un total inventé passait avec une simple réserve ; il est refusé |
| la mémoire du dépôt : `git grep -n "sharp" -- ARCHITECTURE.md` | 2. le §737 avait écarté `sharp` dans `src/`, renversé sans le dire | vrai, lu dans `ARCHITECTURE.md:43225` : dit au §737 et au §758, avec la raison |
| la place de chaque lecture : `git grep -nE "maxTokens: [A-Z0-9]" -- src` | 3. dès onze pages, deux pages d'un devis se partagent la place d'une | vrai, lu dans `src/server/morceaux-a-lire.ts` : une page par morceau jusqu'à la vingtième |
| les bornes : `git grep -n "MORCEAUX_MAX" -- src` | 4. le plafond de morceaux ne vaut que pour un PDF, pas pour les bandes | vrai, lu dans `src/lib/bandes-du-ticket.ts` : `bandesDuTicket` reçoit le même plafond, avec son cas dans `scripts/test-bandes-du-ticket.ts` |
| le même défaut ailleurs : `git grep -n "\.lireImages(" -- src` | 5. le document montré à l'assistant se lit encore d'un bloc | vrai, lu dans `src/server/ai/services/regarder-photo.ts` : page par page, par la même fonction. Joué avec la vraie IA : sa consigne le faisait aussi résumer, 23 références sur 130 ; corrigée, 130 sur 130 |
| les pages des documents : `ls docs/lot-*.html` | 6. la page de ce lot manque, celle du précédent est périmée | vrai : les deux refaites par `node scripts/md-en-page.mjs docs/lot-grand-ticket.md`, et de même pour `docs/lot-ticket-coupe.md` |
| un écran touché non regardé : `npm run niveau` | 7. la fiche d'un fournisseur, le plan d'arrosage, l'écran du comptable et « Ticket trop loin » n'ont pas été ouverts | vrai : les quatre ouverts, la facture de trois pages déposée au doigt chez un fournisseur, ses 130 prix relus en base (`psql`, table `prix_achat`) |
| la mémoire du dépôt : `git grep -n "650 px" -- TODO.md` | 8. `TODO.md` dit encore 650 pixels et « trois fois plus long » | vrai, lu dans `TODO.md:120` : 450, et quatre fois (1 920 divisé par 450) |
| la même : `git grep -n "2 400 pixels" -- ARCHITECTURE.md` | 9. « finesse gardée jusqu'à 2 400 pixels » n'est plus vrai | vrai, lu dans `ARCHITECTURE.md:38464` : corrigé |
| la même : `git grep -n "debut" -- src/server/ai` | 10. le ticket ne lit plus le début d'une réponse coupée, deux phrases le disent encore | vrai, lu dans `src/server/ai/providers/llm/interface.ts:20` : les deux corrigées |
| les listes et leurs commandes : celles de `docs/lot-ticket-coupe.md` rejouées | 11. deux nombres du lot précédent ne se retrouvent plus | vrai, `git grep -n "\.lireImages(" 2a4c57b7a -- src` rend bien 11, et 8 aujourd'hui : le document dit maintenant sur quel code il a compté |
| ce qu'elle n'a pas pu vérifier | Anthropic, l'image de production, de vrais longs tickets | pas vérifiable ICI non plus : dit dans le verdict et dans ce qui reste ouvert ; la planche `appli/soignee/ticket-scan-automatique.html` porte encore l'ancien conseil, une planche déjà codée raconte le chemin (`CLAUDE.md` §3 bis) |

## La batterie commune du 22 décembre 2026

Ta demande : *« Prend la session mise en page et la 6 avec toi et joue la
batterie »*. Ce lot, celui du ticket coupé, « La même chose pour la facture »
(`docs/lot-la-meme-chose-pour-la-facture.md`) et « Quatre choix sans banque »
(`docs/lot-quatre-choix-sans-banque.md`), réunis avec le `main` du jour. Aucun
conflit dans le code ; deux chapitres d'`ARCHITECTURE.md` portaient le numéro
756, celui de la session 6 est devenu le §759.

`npm run verifier:avant-livraison` : 764 suites base sur 764, **263 suites
navigateur sur 266**, tout le reste vert, la connexion comprise. Les trois rouges
sont dans les contrôles, aucun dans l'application :

| Le rouge | La cause, et ce qui la prouve | Ce qui a été corrigé |
|---|---|---|
| `test-entreprises-et-sous-traitance-e2e` : « le SIRET manque au PDF » | la suite de l'allure, jouée avant, laissait la facture en Merriweather dans la base commune à toutes les suites, et ce contrôle ne sait pas lire une police embarquée. Rejouées à deux, rouge à chaque fois ; le même PDF relu par `pdf.js` porte le SIRET et le code service | `sansAllure` (`scripts/_allures-e2e.ts`) remet l'allure du jour en entrant et en sortant des deux suites qui la règlent |
| `test-placer-mon-logo-e2e` : « Faites d'abord une facture » n'apparaît pas | la suite supposait un compte sans facture ; en batterie, une autre en a déjà fait une | la réponse « aucune facture » du serveur se pose dans la suite ; que le serveur la rende, `test-allure-de-la-facture-db.ts` le tient |
| `test-reprise-chantier-e2e` : un chantier neuf se rouvre sur la fiche du client | `creerPuisFiche` rendait la main sur « Chargement… », avant que le devis existe : mesuré 6 fois sur 6, 0 fois sur 6 après | elle attend le devis (`scripts/_creer-chantier-e2e.ts`), pour les 104 suites qui l'emploient |

Le même défaut ailleurs : `git grep -n "waitForURL(.*devis-complet" -- 'scripts/*e2e.ts'`
rend 42 attentes ; celles qui lisent la base juste après n'y cherchent jamais un
devis. `git grep -ln "documents/allure" -- 'scripts/*e2e*'` : quatre suites
ouvrent l'allure, deux la règlent.

Rejouées dans l'ordre de la batterie, les quatre suites concernées sont vertes.
Les 107 suites que ces corrections touchent, rejouées ensemble : 107 sur 107.

`npx tsx scripts/verifier-ce-qui-a-bouge.ts` refuse le rattrapage (« ce que le lot
a changé atteint le niveau 3 » : une suite corrigée porte « devis » dans son nom).
Une seconde batterie était donc due avant `main` : jouée sur ton « Oui » du
22 décembre, **verte en entier** : 764 suites base sur 764, 266 suites navigateur
sur 266, la connexion derrière un proxy. Les trois rouges de la première y passent.

## Ce qui reste ouvert

| Quoi | Qui |
|---|---|
| ~~la seconde batterie, puis `main`~~ | verte, sur `main` le 22 décembre 2026 |
| un vrai grand ticket sur `app.cause.fr`, lu par Anthropic | toi, une fois en ligne |
| réunir deux photos d'un même ticket de plus de 200 lignes | ta réponse ; une maquette d'abord |

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0
