# Le ticket de caisse se lit jusqu'au bout (22 décembre 2026)

## Le verdict

**La photo était bonne. C'est Cause qui coupait la réponse de l'IA avant la
fin, et perdait tout, le total compris.** Corrigé, éprouvé, batterie complète
verte, sur `main` le 22 décembre 2026.

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Ton ticket de gazole | lu en entier, trois fois sur trois, par la vraie IA d'OpenAI : 10,00 €, TVA 1,67 €, 21/12/2026, carburant, garage reconnu | ta photo rejouée le 22 décembre avec le code du lot ; avec celui de `main`, la phrase de ta capture |
| La cause | trouvée, corrigée à la racine | `src/server/ai/providers/llm/interface.ts` (`OptionsVision`) : chaque lecture dit la place de sa réponse. Elle avait 512 jetons, ton ticket en demande 561 |
| **Chez Anthropic, l'IA qui lit tes tickets en ligne** | **pas vérifié** : aucune clé ici. Même plafond de 512, même correction, éprouvée contre un faux serveur qui coupe comme le vrai | `src/server/env.ts` (les deux clés posées : Anthropic) ; `scripts/test-appel-fournisseurs-ia.ts` |
| Un ticket très long | **ce document disait « garde son total », c'était faux** : à 180 lignes, 3 760,80 € lus pour 3 760,00 €, sans que je compare. Corrigé le jour même : `docs/lot-grand-ticket.md` | `src/server/morceaux-a-lire.ts` |
| Une facture fournisseur de plus d'une soixantaine de lignes | même défaut, corrigé : 90 lignes lues sur 90, total juste | `src/server/ai/services/lire-devis-fournisseur.ts` (`PLACE_DU_DEVIS`) |
| Un document montré à l'assistant, une longue dictée par OpenAI | même défaut, corrigé | `src/server/ai/services/regarder-photo.ts` ; `src/server/ai/providers/appel-fournisseur.ts` (`MAX_TOKENS_TEXTE`) |
| Croquis, végétal, allure du devis, calendrier d'école, pièce importée | une lecture coupée se dit coupée, au lieu d'accuser la photo | `src/server/ai/providers/appel-fournisseur.ts` (`lectureDImage`) ; les onze lecteurs suivis par la même suite |
| « Reprenez la photo, bien à plat » sur le devis du plan d'arrosage | ne se dit plus que si la photo est en cause | `src/server/ai/services/lire-devis-fournisseur.ts` (`LectureDuDevis`, dans `src/lib/devis-fournisseur-lu.ts` depuis le 26 décembre 2026) |
| Sur `app.cause.fr` | **pas vérifié** : pas encore en ligne | ton prochain scan |

## La demande

> Pourquoi les ticket ne fonctionne toujours pas ?

Avec deux images : la feuille d'achat de Ma TVA, qui dit « La lecture n'a rien
rendu d'exploitable. Gardez le papier, la photo ne le remplace pas. », et la
photo du ticket, un plein de gazole de 10,00 €.

## Ce qui se passait

L'IA écrit sa réponse dans une place qu'on lui donne. Pour une photo, cette
place était fixée une fois pour toutes, du temps où un ticket rendait cinq
informations. Depuis octobre, pour ta comptable, Cause demande de recopier
chaque ligne imprimée. La réponse s'arrêtait au milieu d'une ligne, devenait
illisible, et l'écran s'en prenait à la photo.

Le 21 octobre, ton croquis d'arrosage était tombé pour la même raison. Il avait
été corrigé seul ; la place fixée pour tout le monde était restée.

**Le bilan du 16 décembre s'était arrêté trop tôt.** Il avait trouvé une cause,
vraie (la photo refusée à l'enregistrement), sans voir que la lecture elle-même
tombait avant. Il est complété (`docs/bilan-production-scaleway.md`).

## Les inventaires

Comptés dans le code de ce lot (`2a4c57b7a`) ; le suivant, `docs/lot-grand-ticket.md`, en a changé quelques-uns.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| lectures d'image de l'application | `git grep -n "\.lireImages(" -- src` | 11 : ticket, document montré à l'assistant, devis fournisseur, croquis, calendrier d'école, véhicule, facture hors de Cause, attestation, allure, végétal, pièce importée |
| celles qui passaient par le raccourci à 512 | `git grep -n "\.lireImage(" origin/main -- src` | 2 : le ticket, le document montré à l'assistant |
| ce qui nomme encore le raccourci | `git grep -n "lireImage\b" -- src scripts` | 3 : la phrase de `llm/interface.ts` qui dit pourquoi il n'existe plus, et deux lignes de `test-assistant-voix-et-photo.ts` qui refusent ce mot à l'écran |
| appels qui donnent un plafond au fournisseur | `git grep -nE "^\s+max_tokens:" -- src` | 6 : texte, conversation et image, chez les deux |
| fins de réponse lues | `git grep -nE "(finDeReponse\|lectureDImage)\(" -- src/server/ai/providers/llm` | 6 : une par appel |
| écrans et actions qui lisent un ticket, un devis fournisseur ou un document montré | `git grep -nE "(rangerTicketAction\|lireDevisFournisseur\|regarderPhoto)\(" -- src/app` | 6 lignes, dont la déclaration de l'action : le ticket depuis Ma TVA et depuis le relevé (`CarteARegarder.tsx`), le devis depuis le plan d'arrosage et la fiche d'un fournisseur, le document depuis l'assistant |
| phrases « rien d'exploitable » | `git grep -nE "raison: .*rien rendu" -- src` | 9 : ticket, allure, croquis, végétal, et la discussion du plan, qui est du texte ; dites seulement devant une réponse entière et illisible |
| points d'entrée atteints | `npm run niveau` | 178 : niveau 3, toute l'application passe par le compteur de l'IA |
| écrans regardés | `npm run voir -- /paysage/arrosage` (puis `/reglages/fournisseurs`, `/termines/comptable`) ; Ma TVA et l'assistant joués au doigt avec ta photo et la vraie IA d'OpenAI | 5 : dans Ma TVA, « Scanner un ticket », « Photo ou fichier », et la feuille s'ouvre en 5 secondes avec le garage, la date, carburant, 10,00, 20 %, 1,67 ; un ticket inventé de 180 lignes disait ses lignes manquantes (son total, faux de 80 centimes, n'avait pas été comparé : `docs/lot-grand-ticket.md`) ; l'assistant dit « Photo lue ». Le végétal, l'école, le véhicule et l'import : par leurs suites navigateur, sans vraie IA |

## Ce que chaque lecture demande

Mesuré chez OpenAI le 22 décembre 2026, en laissant l'IA finir sa réponse :

| Lecture | Besoin mesuré | Avant | Maintenant |
|---|---|---|---|
| ticket | 561 jetons pour 20 lignes, environ 27 par ligne | 512 | 2 400 |
| devis ou facture fournisseur | environ 69 par ligne | 4 096 | 8 192 |
| document montré à l'assistant | le document recopié | 512 | 4 096 |
| pièce importée, champs longs | 200 | 400 | 1 024 |
| calendrier d'école de 86 jours | 780 | 3 000 | inchangé |
| allure, véhicule, attestation, facture hors de Cause | 164, 98, 33, 22 | 1 024, 512, 256, 512 | inchangé |
| croquis, végétal | pas mesuré | 4 096, 1 500 | inchangé |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `lireImage` supprimé, `maxTokens` obligatoire | `git grep -n "\.lireImage(" origin/main -- src` : 2, passés à `lireImages` avec leur place | `git grep -n "\.lireImages(" -- src` : 11 ; le compilateur refuse celle qui ne dit pas sa place | `npx tsc --noEmit` : 0 |
| Une lecture d'image coupée devient un échec (`lectureDImage`) | `git grep -nE "^\s+max_tokens:" -- src` : 6 appels, 6 fins lues | `git grep -n "\.lireImages(" -- src` : les 11 lecteurs, et `git grep -n "coutDuTexte(" -- src` : le compteur | `npx tsx scripts/test-appel-fournisseurs-ia.ts` (la coupure suivie chez les onze, chez les deux fournisseurs) ; `npx tsx scripts/test-credits-ia-db.ts` |
| Le ticket : sa place, son total gardé | `git grep -nE "raison: .*rien rendu" -- src` : 9 | `git grep -n "rangerTicketAction(" -- src/app` : Ma TVA et le relevé | `npx tsx scripts/test-lecture-ticket.ts` ; `npm run test:e2e -- --seulement "coins-du-ticket,scan-automatique,achat-hors-periode,tva-non-recuperable,sans-banque-la-suite"` |
| La feuille d'une facture autoliquidée dit aussi ce qui n'a pas été lu (`FeuilleAchat.tsx`) | `git grep -n "depart.lecture" -- src` : la seule feuille qui montre cette phrase | `git grep -ln "FeuilleAchat" -- src/app` : Ma TVA, le relevé | `npm run test:e2e -- --seulement "autoliquidation"` ; la phrase ajoutée, dans ce cas précis : pas vérifiée à l'écran |
| `lireDevisFournisseur` rend sa raison au lieu de `null` | `git grep -n "Reprenez la photo" -- src` : 1, devant une réponse illisible | `git grep -n "lireDevisFournisseur(" -- src/app` : 2, le plan d'arrosage (il la montre) et la fiche d'un fournisseur (inchangée) | `npx tsx scripts/test-appel-fournisseurs-ia.ts` ; `npm run test:e2e -- --seulement "fournisseurs-devis,arrosage"` |
| L'assistant : document lu en partie, réponse coupée, chacun le dit | `git grep -nE "fin === .tronque." -- src` : la dictée et l'assistant | `git grep -n "genererAvecOutils(" -- src/server/ai/services` : 1, `assistant-service.ts` | `npx tsx scripts/test-assistant-se-corrige.ts` ; `npx tsx scripts/test-assistant-voix-et-photo.ts` ; `npm run test:e2e -- --seulement "assistant,ia-0"` |
| Le délai d'une image, 55 secondes ; 30 avant chez OpenAI, 45 chez Anthropic | `git grep -n "30_000" -- src/server/ai/providers` : texte, conversation et dictée gardent 30 | `git grep -n "DELAI_LECTURE_IMAGE_MS" -- src` : les deux fournisseurs, donc les 11 lectures | `npx tsx scripts/test-appel-fournisseurs-ia.ts` (« une attente coupée par notre délai ») ; les écrans du végétal, de l'école, du véhicule, de l'import et de l'allure par `npm run test:e2e -- --seulement "diagnostic,ecole,vehicule,import,allure-de-mes-devis"`, sans vraie IA |

Les suites base qui touchent l'IA, la TVA, les fournisseurs, l'assistant,
l'import et l'arrosage : 83 jouées, 83 vertes. L'une,
`test-petits-defauts-db`, ne se joue que sur la base d'essai elle-même : la
copie lui refuse un droit, sur `main` aussi. Les suites navigateur : 22 sur 22, puis 26 sur 26 avec le code final (les onze de la première série les plus proches du ticket, de l'assistant et des fournisseurs comprises).
Cinq sabotages dans une copie, cinq rouges au bon endroit : le plafond remis à
512, la coupure rendue réussie, le compteur qui l'oublie, l'assistant qui se
tait, la mention d'autoliquidation perdue.

## Ce que la correction a supprimé

Le raccourci `lireImage` des deux fournisseurs et celui du compteur, la place
par défaut de 1 024, la copie du plafond du texte chez Anthropic, la garde du
croquis coupé, qui n'avait jamais pu jouer, le `null` muet de la lecture d'un
devis, et onze commentaires qui disaient ces lectures impossibles à essayer ici.

## Ce qui a été fait autrement, et pourquoi

- **Relever la place à 4 096 et s'arrêter là**, la correction du croquis en
  octobre : refusé. Le ticket suivant, plus long, serait retombé pareil.
- **Demander à chaque lecteur s'il a été coupé** : fait d'abord, retiré après la
  revue. Sept lecteurs sur onze ne le demandaient pas. Une lecture coupée est
  maintenant un échec, et plus personne n'a à y penser.
- **La place du ticket s'arrête à 2 400** : au-delà, la réponse risque de
  dépasser le temps d'attente, et un ticket trop lent perd tout quand un ticket
  coupé garde son total.
- **Demander à l'IA d'écrire plus serré** : essayé, retiré. Elle sautait
  l'en-tête du ticket, 12 lignes rendues au lieu de 21.
- **Ton ticket n'est pas dans le dépôt**, qui est public : les suites emploient
  un garage inventé, avec les mêmes lignes.

## La revue indépendante

Jouée une fois (le skill `revue-des-oublis`), sur le lot entier avant son
commit. Quinze trouvailles, toutes relues dans le code : quatorze corrigées, une
écartée en partie.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce que sa demande voulait : sa phrase et ses deux images, contre `lire-ticket.ts`, `openai.ts`, `anthropic.ts`, `env.ts` | 1. ses tickets passent par Anthropic, que rien n'a joué ; le lot l'écrivait avec un « si » | vrai, lu dans `src/server/env.ts:423` (Anthropic quand sa clé est là et que `LLM_PROVIDER` manque) et par `grep -c LLM_PROVIDER docs/scaleway-a-transmettre.md` (0). Écrit comme un fait ici, dans `ARCHITECTURE.md` et `TODO.md` ; place du ticket ramenée de 3 000 à 2 400, pour tenir dans le délai d'une IA plus lente |
| le même défaut ailleurs : `git grep -n "\.lireImages(" -- src`, les 11 lectures ouvertes une à une ; `git grep -n "rien rendu d.exploitable" -- src` | 2, 3, 4. végétal, calendrier et pièce importée ne regardent pas la coupure ; 7. le ticket non plus, et une réponse mal écrite se dit « trop longue » | vrai pour les quatre, lu dans `src/server/diagnostic/observation.ts`, `lire-calendrier-ecole.ts`, `src/server/import/lire-piece.ts` et `lire-ticket.ts`. Repris à la racine : une lecture coupée est un échec (`lectureDImage`), suivi chez les onze ; `objetDuTicket` garde le total dans les deux cas, sans dire le ticket trop long |
| la même coupure dans la conversation : `git grep -n "genererTexte(\\|genererAvecOutils(" -- src` | 5. l'assistant coupé s'affiche comme entier | vrai, lu dans `src/server/ai/providers/llm/anthropic.ts` (la fin lue, puis jetée) : elle est rendue, et l'assistant le dit |
| les écrans qui affichent la raison (`FeuilleAchat.tsx`, `FournisseursPartenaires.tsx`, `DepuisUnDevis.tsx`) | 6. une facture autoliquidée perd ses lignes sans le dire, et la mention qu'elles portaient | vrai, lu dans `src/app/termines/tva/FeuilleAchat.tsx:508` : la phrase s'affiche aussi dans ce cas, et la mention se cherche dans les lignes coupées |
| les mêmes écrans : `sed -n 301,310p src/app/reglages/fournisseurs/actions.ts` | 8. la fiche d'un fournisseur ne dit pas pourquoi le devis n'a pas été lu | écarté, lu dans `src/app/reglages/fournisseurs/FournisseursPartenaires.tsx:1164` et `:1633` : « Cause n'a pas pu en lire les prix : tapez-les » n'accuse pas la photo et donne le bon geste, le devis est gardé. Y ajouter la raison changerait deux écrans choisis par toi |
| les appelants : `git grep -n "rangerTicketAction" -- src` | 9. le relevé lit aussi des tickets | vrai, lu dans `src/app/termines/comptable/CarteARegarder.tsx:157` : ajouté, l'écran ouvert, sa suite `sans-banque-la-suite` jouée |
| une liste sans sa commande : les 8 inventaires de `docs/lot-ticket-coupe.md` rejoués | 10. une commande rendait 0 au lieu de 6 | vrai, `git grep -nE "^\S+\s+max_tokens:" -- src` rend 0 ; remplacée par `git grep -nE "^\s+max_tokens:" -- src` (6), et chaque commande rejouée |
| un écran touché non regardé : `npm run niveau`, `grep -n "npm run voir" docs/lot-ticket-coupe.md` | 11, 12. aucun écran dit regardé, des résultats « en cours », des écrans non joués | vrai, `grep -n "en cours" docs/lot-ticket-coupe.md` les rendait : cinq écrans ouverts, 26 suites navigateur jouées, chiffres écrits |
| la mémoire du dépôt : `node scripts/verifier-memoire.mjs`, `git grep -n "aucune clé"`, les `.md` du lot | 13, 14. un renvoi aux « 512 d'un ticket » périmé, et des phrases qui disent encore « aucune clé ici » ; 15. les pages des documents manquaient | vrai, `git grep -n "512 d'un ticket" -- src` et `git grep -n "aucune clé" -- src PROJECT_STATE.md` les rendaient : corrigés, `CLAUDE.md` §1 ter compris ; pages refaites |
| ce qu'elle n'a pas pu vérifier | le fournisseur réellement servi, le temps d'Anthropic, une réponse mal formée, les mesures du croquis et du végétal | la réponse mal formée a maintenant son cas dans `scripts/test-lecture-ticket.ts`. Le reste n'est pas vérifiable ici : il y faut une clé Anthropic ou un vrai croquis ; le fournisseur est déduit de `docs/scaleway-a-transmettre.md:98` |

## La mesure

- trouvé par la revue : 15
- trouvé par le patron après livraison : 1 (un grand ticket ne se lisait pas en entier : `docs/lot-grand-ticket.md`)

Ta question vient d'un oubli plus ancien : le 16 décembre, « le ticket de gasoil :
la cause trouvée » n'en avait trouvé qu'une sur deux. Ce bilan-là n'a pas de
ligne de mesure à corriger ; il est complété.

## Ce qui reste ouvert, et qui le tranche

| Quoi | Qui |
|---|---|
| ~~La batterie (niveau 3), puis `main`~~ | seconde batterie commune verte le 22 décembre 2026 (764 base, 266 navigateur, la connexion ; `docs/lot-grand-ticket.md`, « La batterie commune »), sur `main` |
| Rescanner ce ticket sur `app.cause.fr`, une fois en ligne : c'est ce qui dira pour Anthropic | toi |
| Une facture fournisseur d'une cinquantaine de lignes lue par Anthropic peut dépasser les 55 secondes ; l'écran dit alors qu'il n'a pas répondu à temps | à mesurer avec une vraie clé |
| Vu en mesurant, sans rapport avec la coupure : sur deux documents inventés, de basse qualité, OpenAI a lu 5 880 € au lieu de 5 580 € (une facture scannée) et pris deux jours d'école isolés pour une semaine | à étudier à part ; l'import et le calendrier montrent ce qui a été lu avant de l'enregistrer |
