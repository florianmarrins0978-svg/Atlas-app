# Le prix de l'étiquette se touche, et la case dit « € HT »

29 décembre 2026. Branche `claude/intelligent-bell-53zc8t`. Niveau 3 (une migration) : la batterie et `main` attendent ton « oui ».

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| La case de l'étiquette dit « € HT » | fait | `signe="€ HT"`, `src/app/reglages/fournisseurs/FournisseursPartenaires.tsx:1831` ; vu sur la capture de la feuille |
| Toucher « Sur l'étiquette : 35,90 € TTC, prix public. » le met en prix | fait | `prixAPrendre`, `src/components/atlas/FeuilleDuTaux.tsx` ; joué au doigt, section 9 de `scripts/eprouver-etiquette-importee.mts` |
| À 10 %, la case prend 32,64 € HT, et dessous « Vous payez 35,90 € TTC » | fait | `prixDonneTtc`, `src/lib/prix-achat.ts` ; vu et relu en base (32.64, 35.90, 10.00) |
| Sans TVA touchée, la case attend et le dit | fait | « Sa TVA, et le prix de l’étiquette se pose hors taxes : un toucher. » (`ceQuIlPaieraEnMots`) ; « Ajouter » reste éteint |
| 10,50 € TTC restent 10,50 €, pas 10,51 € | fait | colonne `prix_achat.prix_ttc`, migration 0281 ; relu en base et sur la ligne (« 10,50 € TTC ») |
| Changer seulement la TVA ne barre pas le prix, même gardé TTC | fait | `changerPrixAchat`, `src/server/repositories/fournisseurs-partenaires.ts` : sur place, la source « Étiquette scannée » gardée |
| Taper son prix, ou augmenter, lâche le TTC de l'étiquette | fait | `prixEnvoye`, `apresLaHausse`, `src/lib/feuilles-du-taux.ts` |

## La demande

> Il faut la À mais faut aussi que la case le dise explicitement que c  ht

Sa demande d'origine, sur la capture de la feuille du photinia :

> Ça serait bien de pouvoir cliquer sur le prix, là, 35,90, prix sur l'étiquette, si jamais c'est le prix qu'on a envie d'afficher. On clique dessus et il s'affiche. Enfin, il se met en tant que prix.

## Ce que tu verras

Scanne une étiquette : la case est vide, avec « € HT » dedans. Sous les pastilles de TVA, « Sur l'étiquette : 35,90 € TTC, prix public. Prendre ce prix ». Touche-le, puis 10 % : la case dit 32,64 € HT, dessous « Vous payez 35,90 € TTC, TVA 10 % comprise. », et le cadre dit « Pris ». Une autre TVA repose la case depuis les mêmes 35,90 €. Tape un chiffre : c'est ton hors taxes qui compte, et « Prendre ce prix » revient. Sur la fiche, la ligne dit « 32,64 € HT », puis « 35,90 € TTC ».

## Ce qui a été fait autrement que prévu, et pourquoi

- **Une colonne pour le TTC.** À 10 %, un TTC sur onze n'a aucun hors taxes au centime qui le redonne : 10,50 € TTC donne 9,55 € HT, qui redonne 10,51 €. Le TTC que tu as touché est donc gardé à côté du hors taxes (`prix_ttc`), et ce que tu paies se lit dessus. Écarté : passer le hors taxes à quatre décimales (toutes ses lectures, le catalogue, les PDF) ou accepter un centime d'écart sur le prix que tu as sous les yeux.
- **Pas encore de garde dans la base.** La revue a montré qu'une contrainte de cohérence, posée avec la colonne, aurait refusé au code d'aujourd'hui (celui d'un retour arrière) de changer seulement la TVA d'un prix gardé TTC. C'est une contraction : elle vient dans une migration à part, plus tard (`TODO.md`). D'ici là, le code tient la cohérence, et la suite base la relit sur tout ce qu'elle écrit.
- **« € HT » seulement dans la case de l'étiquette.** La feuille d'une ligne dit déjà « Son prix hors taxes, par pièce » au-dessus de sa case : y remettre « HT » répéterait.
- **Ta phrase « mais faut aussi que la case le dise »** : la planche A montrait déjà « € HT » dans la case. Le code fait exactement ça. Ta réponse du 2 janvier 2027 : *« Ht suffit »*.

## La TVA d'un ticket, au centime exact (ta réponse : « Faut faire ce qu'il y a de mieux »)

Quand un ticket ne montre que son total et son taux, Cause calcule la TVA. Ce calcul se faisait en nombres « à virgule flottante », qui ne savent pas écrire exactement 0,15 ou 0,025. Résultat : une TVA qui tombait pile sur un demi centime s'arrondissait tantôt vers le haut, tantôt vers le bas. À 20 %, 0,09 € donnait bien 0,02 € de TVA, mais 0,15 € donnait 0,02 € au lieu de 0,03 €. Mesuré : 42 357 totaux sur 400 000 (de 0,01 à 4 000 €) perdaient un centime à 20 % ; aucun à 2,1, 5,5, 8,5, 10 et 13 %.

Le mieux, et ce qui est fait : la règle de la caisse qui imprime le ticket, la TVA au centime le plus proche, la moitié vers le haut, calculée en décimal exact (`tvaDepuisTtc`, `src/lib/achat-tva.ts`). Écarté : la tirer du hors taxes arrondi (`htAuTaux`), qui aurait arrondi ces mêmes demi centimes vers le bas, à l'inverse de la caisse. Les tickets déjà notés gardent leur TVA : rien ne dit, en base, si elle a été lue sur le papier ou calculée, et une TVA lue ne se réécrit pas. La part récupérable d'un carburant (80 %) ne tombe jamais sur un demi centime : mesuré, 0 écart sur 400 001 TVA.

Éprouvé par `npx tsx scripts/test-achat-tva.ts` : rouge avant (0,03 € à 20 % donnait 0), vert après, à chaque centime de 0,01 à 4 000 € à six taux, contre le calcul en centimes entiers.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| Les appels qui écrivent un prix d'achat | `git grep -n -E '(ajouterPrixAchat\|remplacerPrixAchat\|changerPrixAchat\|augmenterLesPrix\|[^e]prendreLesLignes)\(' -- src \| grep -v -E 'export async function\|async function prendreLesLignes'` | 7 appels, chacun relu : un TTC n'y arrive qu'avec son taux (`lirePrixEtTva`, `prendreLesLignes`), un hors taxes seul arrive sans TTC |
| Les écritures sur place dans `prix_achat` | `git grep -n 'update(prixAchat)' -- src` | 6 : quatre retraits ou remises en place (la ligne entière, TTC compris), `prixAvant` seul, et `changerPrixAchat` (taux, hors taxes et TTC ensemble) |
| Les écrans qui montent la feuille du taux | `git grep -n "<FeuilleDuTaux" -- src` | 6 : trois chez les fournisseurs, le devis en cases, la TVA, la remise ; seule l'étiquette reçoit `prixAPrendre` |
| Le hors taxes tiré d'un TTC, écrit à la main | `git grep -n -E 'times\(100\)\.dividedBy\(\|/ \(1 \+ [a-zA-Z.]+ ?/ ?100\)' -- src` | 1 : `htAuTaux` ; sur `origin/main`, 3 (`ventilerTtc`, `factureRepasExigee`, et `tvaDepuisTtc`, qui tire maintenant la TVA d'un ticket en décimal exact, plus bas) |
| Les fichiers qui emploient une règle touchée | `git grep -l -E '\b(prixDonneTtc\|lirePrixEtTva\|prixEnvoye\|ceQuIlPaieraEnMots\|tvaDuPrixEnMots\|coutDAchat\|htAuTaux\|ventilerTtc\|factureRepasExigee\|apresLaHausse\|changerPrixAction\|ajouterLEtiquetteAction\|accepterLignesDuDevisAction\|changerPrixAchat)\b' -- src scripts` | 24 |
| Les écrans que le lot atteint | `npm run niveau` | 90 : `/reglages/fournisseurs` regardé (captures de la section 9) ; les 89 autres ne le sont qu'à travers `htAuTaux`, `factureRepasExigee` et `tvaDepuisTtc`. Les deux premiers rendent le même résultat (plus bas) ; le troisième change, d'un centime sur 42 357 totaux sur 400 000, et `FeuilleAchat` le monte (`/termines/tva`, `/termines/comptable`, `git grep -n 'tvaDepuisTtc(' -- src`) : pas regardé par `npm run voir`, ouvert dans Chromium à la batterie commune du 29 décembre 2026 par `test-montants-tapes-e2e`, `test-tva-calculette-e2e`, `test-achat-hors-periode-e2e`, verts (`docs/lot-batterie-commune-29-decembre.md`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Où ailleurs le même défaut | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `tvaDepuisTtc` en décimal exact (`src/lib/achat-tva.ts`) | `git grep -n -E 'Math.round\(.*\* 100\) / 100' -- src/lib/achat-tva.ts` : `recuperation` et `tvaDuTotal` (la part de 80 %), mesurés sans écart | `git grep -n "tvaDepuisTtc" -- src` : la lecture d'un ticket (`lire-ticket.ts`), la feuille d'un achat (`FeuilleAchat.tsx`), `saisieDepuisLaLecture`, `tvaDuTotal` | `npx tsx scripts/test-achat-tva.ts`, `npx tsx scripts/test-lecture-ticket.ts`, `npx tsx scripts/test-observation-diagnostic.ts`, `npx tsx scripts/test-metier-atlas.ts`, `npx tsx scripts/test-sans-banque-la-suite-db.ts` (49), `npx tsx scripts/test-prix-negatif-partout-db.ts` verts ; `npm run test:e2e -- --seulement "<les 8 suites de Ma TVA>"` : 8 sur 8 |
| `htAuTaux`, la seule écriture du hors taxes d'un TTC (`src/lib/reduction-devis.ts`) ; `ventilerTtc` et `factureRepasExigee` y passent | `git grep -n -E 'times\(100\)\.dividedBy\(\|/ \(1 \+ [a-zA-Z.]+ ?/ ?100\)' -- src` : `htAuTaux` seul | `git grep -n "ventilerTtc\|factureRepasExigee\|htAuTaux" -- src` : l'avoir, la note de restaurant (`PreuvesRepas.tsx`, `FeuilleAchat.tsx`), l'étiquette | `npx tsx scripts/test-avoir.ts`, `npx tsx scripts/test-motif-avoir-lisible.ts`, `npx tsx scripts/test-achat-tva.ts` verts ; l'ancien et le nouveau `factureRepasExigee` comparés sur 2 400 000 tickets (0,01 à 4 000 €, six taux) : 0 verdict différent ; `npm run test:e2e -- --seulement "test-tva-non-recuperable-e2e"` |
| `FeuilleDuTaux` : `signe` « € HT », `prixAPrendre`, le TTC tenu | `git grep -n "<FeuilleDuTaux" -- src` : 6 montages | le devis en cases, la remise, la TVA du devis : sans `prixAPrendre` ni TTC tenu, rien ne change pour eux | `npm run test:e2e -- --seulement "test-feuilles-du-devis-e2e,test-acomptes-remise-main-doeuvre-e2e,test-devis-tva-et-main-d-oeuvre-e2e,test-feuille-main-oeuvre-e2e,test-devis-complet-e2e"` : 5 vertes |
| `prix_ttc` (migration 0281), `prixDonneTtc`, `lirePrixEtTva`, `prixEnvoye` | `git grep -n 'update(prixAchat)' -- src` et la liste des écrivains (inventaires) | `changerPrixAction`, `ajouterLEtiquetteAction`, `accepterLignesDuDevisAction`, la page des fournisseurs (`page.tsx`), l'export (`select()` entier) | `npx tsx scripts/test-prix-achat.ts` (44), `npx tsx scripts/test-feuilles-du-taux.ts`, `npx tsx scripts/test-gestes-des-prix-db.ts` (51, sous `atlas_app`), `npx tsx scripts/test-migration-0281-base-habitee.ts`, `npx tsx scripts/eprouver-etiquette-importee.mts` (45, deux fois) |
| `changerPrixAchat` : le même TTC à une autre TVA s'écrit sur place | `git grep -n "remplacerDans(" -- src` : la hausse et le devis remplacent toujours (un autre montant) | `git grep -n "changerPrixAchat(" -- src` : `changerPrixAction` seul, la feuille du prix d'une ligne | `npx tsx scripts/test-gestes-des-prix-db.ts` (rouge sans la correction, vert avec) ; section 9 d'`eprouver-etiquette-importee.mts` ; `npm run test:e2e -- --seulement "test-gestes-des-prix-e2e,test-fournisseurs-devis-e2e"` |
| Le mode d'emploi, `etiquette-lue.ts`, `HANDOVER.md`, `ARCHITECTURE.md` (les textes que le lot rendait faux) | `git grep -n "s'affiche en note\|reste une note\|Seule la TVA s'écrit sur place"` | `git grep -n '"fournisseur-prix"' -- src` : la fiche « Noter le prix d'achat » | `npx tsx scripts/test-mode-emploi.ts` (39) |

## Ce que le lot a supprimé

- La formule du hors taxes dans `ventilerTtc` (`src/lib/avoir.ts`) et dans `factureRepasExigee` (`src/lib/achat-tva.ts`, en flottant) : les deux passent par `htAuTaux`.
- Dans `FournisseursPartenaires.tsx`, la note « Sur l'étiquette : … » de la feuille, qui ne faisait que s'afficher : elle devient le bouton qui prend le prix.
- Le refus d'une TVA inconnue, recopié dans `changerPrixAction` et `ajouterLEtiquetteAction` (`actions.ts:247` et `:341` sur `origin/main`), et l'import de `TVA_A_CHOISIR` qui le tenait : les deux actions lisent prix et TVA par `lirePrixEtTva`.

## La revue indépendante

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait |
|---|---|---|
| Le mode d'emploi et `HANDOVER.md` contre le code (`src/lib/fiches-mode-emploi/entreprise.ts:298`, `HANDOVER.md:342`) | « Changer seulement la TVA ne barre pas le prix » devenait faux pour un prix gardé TTC | Corrigé à la racine dans le code, pas dans le texte : `changerPrixAchat` écrit sur place le hors taxes qu'un TTC gardé donne à la nouvelle TVA. Le test rougit sans la correction (`npx tsx scripts/test-gestes-des-prix-db.ts`, 50 réussis et 1 échec) et passe avec (51). `HANDOVER.md` dit désormais ce cas |
| La source d'un prix d'étiquette après une TVA changée (`fournisseurs-partenaires.ts:440`) | « Étiquette scannée » devenait « Tapé », l'ancien barré | Corrigé par la même correction ; la ligne relue à l'écran : « Étiquette scannée le …, TVA 20 % » (section 9 d'`eprouver-etiquette-importee.mts`) |
| Le mode d'emploi (`entreprise.ts:254`) | « Prendre ce prix » absent | Ajouté, avec ses preuves (`signe="€ HT"`, `prixAPrendre=`, « Prendre ce prix ») ; `npx tsx scripts/test-mode-emploi.ts` vert |
| `src/lib/etiquette-lue.ts:14-17` et `ARCHITECTURE.md:45304` | « le prix public reste une note » | Corrigé, d'après le code : la case s'ouvre vide (rien ne se pose sans son geste), et le prix se prend d'un toucher (`FournisseursPartenaires.tsx:1836`, `prixAPrendre=`) |
| `node scripts/verifier-memoire.mjs` | le document du lot manquait | Écrit (celui-ci) ; `node scripts/verifier-memoire.mjs` : « Mémoire du dépôt cohérente » |
| `git show 399b0f9d0:src/server/repositories/fournisseurs-partenaires.ts` (le code d'un retour arrière) | la contrainte de 0281 aurait refusé son « TVA seule » sur un prix gardé TTC : une contraction sans plancher | Corrigé : 0281 ne fait qu'ajouter la colonne. `npx tsx scripts/test-migration-0281-base-habitee.ts` prouve que le code d'avant y tourne encore, et rougit si l'on remet la contrainte. La contrainte et son plancher vont dans `TODO.md` |
| `git grep -n -E 'totalTtc / \(1 \+ tauxPourCent / 100\)' -- src` | `factureRepasExigee` et `tvaDepuisTtc` refont le hors taxes en flottant | `factureRepasExigee` passe par `htAuTaux` : 0 verdict différent sur 2 400 000 tickets. `tvaDepuisTtc` d'abord écarté, puis corrigé sur ta réponse (« Faut faire ce qu'il y a de mieux », plus bas) |
| `sed -n 1938,1943p appli/soignee/prix-de-l-etiquette.html` | la planche A montrait déjà « € HT » : sa phrase « mais faut aussi » peut vouloir plus | Tranché par toi le 2 janvier 2027 (*« Ht suffit »*) : rien à changer, le code peint la même chose que la planche (`FournisseursPartenaires.tsx:1831`, `signe="€ HT"`) |
| `grep -n "nouveau: .*{ ttc" scripts/test-gestes-des-prix-db.ts` | aucune suite pour le prix touché chez un nouveau fournisseur depuis la liste | Ajouté : 32,64 € HT, 35,90 € TTC chez « Jardins du Talus », et le refus sans TVA ne crée aucune société ; `npx tsx scripts/test-gestes-des-prix-db.ts` : 51 réussis |
| `ARCHITECTURE.md` §792, la liste des écrivains | sans sa commande ; `ajouterPrixAction` et la remise en place de `retirerDevisRecu` oubliés | Les deux relus (`actions.ts:212` : un hors taxes tapé, sans TTC ; `fournisseurs-partenaires.ts:237` : la ligne entière revient, TTC compris). La liste et sa commande sont dans « Les inventaires » |
| ce qu'elle n'a pas pu vérifier | rien de joué (lecture seule) ; l'arrondi de Postgres confronté seulement sur 35,90 € et 10,50 € | La session l'a joué : la relecture en base de chaque prix gardé TTC que la suite écrit (`round()` de Postgres contre `htAuTaux`). Elle rougit sur un écrivain dégradé (arrondi vers le bas : 6 échecs) |

## Les contrôles

- `npx tsc --noEmit` : vert.
- `npx tsx scripts/test-prix-achat.ts` : 44 réussis. Chaque centime de 0,01 € à 200 €, à chaque taux d'achat, tombe sur le calcul entier.
- `npx tsx scripts/test-gestes-des-prix-db.ts` : 51 réussis, sous `atlas_app`, par les actions.
- `npx tsx scripts/test-migration-0281-base-habitee.ts` : 0 échec.
- `npx tsx scripts/eprouver-etiquette-importee.mts` : 45 vérifications, deux passes vertes. Un rouge de cette épreuve (la ligne lue avant le rafraîchissement de l'écran, préexistant à ce lot) est corrigé : elle relit l'écran jusqu'à ce qu'il réponde, comme elle relit la base.
- `npm run test:e2e -- --seulement "<les 12 suites>"` : 12 sur 12 ; après les corrections de la revue, `test-gestes-des-prix-e2e`, `test-fournisseurs-devis-e2e` et `test-tva-non-recuperable-e2e` rejouées : 3 sur 3.
- Gardes : `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-chartes-lisibles`, `test-couches`, `test-aucune-fleche`, `test-aucun-tiret`, `test-todo-sans-titre-menteur`, `test-chiffre-dans-la-case`, `test-nom-cause`, `test-toujours-un-retour`, `test-une-seule-recherche`, `garde-doublons` : vertes.
- La batterie : jouée en commun avec les lots 9 et 11 sur ton « oui » donné à la session 11 (`git show -s 7006f2a88` : « La batterie commune des lots 9, 10 et 11 : sa mesure finale, verte ») ; son seul rouge chez ce lot, « Prendre ce prix » sans exception dans `scripts/test-boutons-arrondis.ts`, y est corrigé. Le lot est sur `main` depuis ce commit.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| ~~Le « oui » pour la batterie, puis `main`~~ : fait, `7006f2a88` | toi |
| ~~« € HT » dans la case te suffit-il ?~~ : oui, le 2 janvier 2027 (*« Ht suffit »*) | toi |
| La contrainte en base, une fois ce lot servi chez toi (le second temps, avec son plancher) | une session (`TODO.md`) |
| Ce que le vrai modèle lit comme prix public sur une vraie étiquette | toi, sur ton téléphone après le déploiement |

## La mesure

- trouvé par la revue : 10
- trouvé par le patron après livraison : 0
