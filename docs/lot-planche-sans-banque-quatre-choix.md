# Sans banque, quatre choix : la planche, et deux questions pour ta comptable (22 décembre 2026)

## La demande

> 4. Mes choix en attente. Pour chacun, une planche d'abord, je choisis, puis tu codes :
>    - chez la comptable, la colonne « Ligne de banque » d'un ticket sans banque, qui ne dit pas comment il a été payé (Verification.tsx) ;
>    - un geste pour taper les totaux d'une facture illisible ;
>    - « Sans ticket » ou « Sans facture » sous un virement ;
>    - un avertissement quand une même facture est déposée sur la fiche ET photographiée dans Ma TVA.
>    Les questions pour ma comptable (la TVA d'une facture payée d'un autre montant, celle d'un partenaire) : rédige-les pour moi, ne tranche pas.

Puis, quand la session « 6 » a pris les lots de la comptable : *« Fait ce que tu
peux »*, *« Sans la gêner »*. Les planches et les questions ne touchent que
`appli/` ; les acomptes (vague 2) attendaient sa poussée, arrivée sur `main` le
22 décembre (`675311206`).

## Ce qui est livré

Rien dans `src/`.

1. **La planche** `appli/soignee/sans-banque-quatre-choix.html`, en tête de
   « L'appli soignée » dans `appli/essais.html`. Quatre sujets ; chacun montre
   l'écran d'aujourd'hui (le code de `main` à `675311206`), puis ce qui est
   proposé.
2. **Deux questions de plus** dans le document des questions pour le
   comptable, `appli/soignee/questions-au-comptable.html` (questions 10 et 11),
   au lieu d'un second document.

| Sujet | Aujourd'hui | Proposé | Ce qui le fonde |
|---|---|---|---|
| 1. Chez ta comptable | la colonne s'appelle « Ligne de banque » et la ligne d'un ticket ne dit que sa catégorie | **A** : « Paiement » en tête, « Payé par carte » (ou « Paiement non dit ») sous la catégorie. **B** : « Paiement » en tête, « Ticket Point P, payé par carte » | `src/app/comptable/[jeton]/Verification.tsx:297` (l’en-tête), `:557` à `:561` (le nom et la catégorie) |
| 2. Facture illisible | « Terreau, chantier Moreau, Reçue le 22/12/2026 » : sans total, et aucun geste | « Totaux non lus », puis « Taper les totaux », qui ouvre la feuille d'un achat réduite au total TTC, au taux et à la TVA ; enregistrée, la facture se lit comme une facture lue | `FournisseursPartenaires.tsx:1225` à `:1228` ; « Ses deux totaux, ou rien » (`docs/lot-sans-banque-la-suite.md`) |
| 3. Sans facture | « Sans ticket » sous `VIR SEPA PEPINIERE DES COTEAUX`, dont le bouton dit pourtant « Joindre la facture » | « Sans facture » sous un virement ; « Sans ticket » reste sous une carte (`CB LE RELAIS`) | `src/app/termines/comptable/[periode]/page.tsx:171` |
| 4. En double | pris en photo le 3, déposé le 22 : Ma TVA compte deux achats Pépinière des Coteaux de 1 250,00 € : 416,66 € déductibles au lieu de 208,33 € | **A** : sous la facture déposée, sur la fiche : « Déjà dans Ma TVA ? », « La même » ou « Une autre ». **B** : la même question dans Ma TVA, sur l'achat le plus récent | regardé sur l'écran figé `4-tva` (deux lignes, « 2 achats ») ; l'entrée aux achats au dépôt : `fournisseurs-partenaires.ts:199` à `:202` |

Les questions 10 et 11 :

| Question | Les deux réponses de Cause aujourd'hui | Ce qui le fonde |
|---|---|---|
| 10. Une facture payée d'un autre montant | 1 250,00 € TTC dont 208,33 € de TVA, réglée 1 237,50 € : le FEC déduit 206,25 € (au prorata du payé), Ma TVA 208,33 € (la pièce) | `src/lib/dossier-du-comptable.ts:115` (`auPaye`) |
| 11. La facture d'un partenaire | 600,00 € TTC dont 100,00 € de TVA : Ma TVA déduit les 100,00 €, le FEC écrit 600,00 € au 471 sans TVA | `src/lib/achat-tva.ts:86` (un partenaire est « autre »), `:410` (« autre » déduit tout) ; `src/lib/categories-comptables.ts:99` (`aClasser`, `tva: null`) |

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 11 : avec ce document, sa page, `CHANGELOG.md` et le document du lot sans banque et sa page |
| points restés ouverts du lot sans banque, barrés exceptés | `awk '/^## Ce qui reste ouvert/,0' docs/lot-sans-banque-la-suite.md \| grep '^\| ' \| grep -v '^\| quoi\|^\|---' \| grep -vc '~~'` | 8 : 4 dessinés ici, 2 rédigés ici, la date imprimée (non demandée), la batterie (faite) |
| états de la planche | `grep -c 'data-planche="' appli/soignee/sans-banque-quatre-choix.html` | 13 |
| questions du document de la comptable | `grep -c 'class="question" id="q' appli/soignee/questions-au-comptable.html` | 11 (9 avant) |
| écrans atteints | `npm run niveau` | 0 : niveau 2 pour `figer.mts`, que `tsc` compile, aucun écran |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `appli/soignee/questions-au-comptable.html`, questions 10 et 11 et leur sommaire | `grep -c 'href="#q' appli/soignee/questions-au-comptable.html` : 11 liens, 11 ancres | `grep -l "questions-au-comptable" appli/scripts/*.cjs` : le script des photos, qui ne réécrit que les images | `npx tsx scripts/test-aucun-tiret.ts`, `test-aucune-fleche.ts`, `test-nom-cause.ts` : verts |
| `appli/essais.html`, un lien de plus | `grep -c "sans-banque-quatre-choix" appli/essais.html` : 1 | `grep -l "essais.html" scripts/test-*.ts` : 4 suites | `npx tsx scripts/test-assembler-site.ts`, `test-garde-tirets.ts` : verts |
| `appli/scripts/sans-banque-quatre-choix/figer.mts`, neuf | `ls appli/scripts/*/figer.mts` : le modèle `sans-banque-suite`, dont il reprend la connexion et l'ouverture | `grep -rn "sans-banque-quatre-choix/figer" --include=*.ts --include=*.mjs .` : aucun appelant | `npx tsc --noEmit` : 0 erreur ; joué contre la base locale montée et `next dev` : 13 états figés |
| `appli/scripts/sans-banque-quatre-choix/composer.mjs` et la planche | `scripts/planche-figee/composer.mjs` n'est pas modifié (`git diff --stat origin/main...HEAD -- scripts/`) | `node scripts/planche-figee/parcourir.mjs` | 14 gestes joués, 0 état inattendu, 0 geste muet, 0 erreur ; saboté une fois (une cible renommée), il dit « ATTENDU totaux-feuille », puis le fichier rendu |
| `TODO.md`, trois cases de « SANS BANQUE, LA SUITE » | `grep -n "sans-banque-quatre-choix" TODO.md` | `npx tsx scripts/test-todo-sans-titre-menteur.ts` | vert |

Contrôles du dépôt joués aussi, verts : `test-chartes-lisibles`,
`test-une-seule-recherche`, `test-pas-de-pansement`, `test-pas-de-doublon`,
`test-pas-de-code-mort`, `test-couches`.

## Ce qui a été fait autrement, et pourquoi

- **Le sujet 1 entre en image.** Le tableau de sa comptable n'a ses en-têtes
  qu'au-delà de 768 px (`Verification.tsx:295`, `hidden md:table-header-group`) :
  figé, il se replierait sur un téléphone, sans la colonne en question. La
  planche montre la vraie page à 1 180 px, prise dans le navigateur et
  retouchée sur place, qu'on fait glisser.
- **Le moyen montré chez sa comptable** est celui de chaque ticket : « Payé
  par carte » pour deux, « Paiement non dit » pour celui qui ne l'a pas dit,
  le mot du PDF.
- **Les totaux tapés reprennent la feuille d'un achat**, réduite à son total,
  son taux et sa TVA : la règle qui calcule la TVA depuis le total et le taux
  existe (`tvaDuTicket`, `src/lib/achat-tva.ts:248`). Un second formulaire
  « hors taxe, TTC » la doublerait. Le taux couvre aussi une facture sans TVA.
- **« La même » garde la facture et retire l'achat écrit à la main** : la
  facture est la pièce du fournisseur. Lu, pas tranché : si l'achat du 3 est
  dans un dossier déjà arrêté, il ne peut plus se retirer ; le code le dira.

## Ce que je recommande

- **Sujet 1 : A.** La catégorie et le moyen sont deux informations ; les
  mettre dans le nom l'allonge sur toutes les lignes. Confiance moyenne.
- **Sujet 4 : A et B ensemble.** La facture peut arriver dans les deux ordres
  (déposée puis photographiée, ou l'inverse) : la question se pose là où arrive
  la seconde. Confiance haute sur le besoin, moyenne sur le geste.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `node scripts/planche-figee/parcourir.mjs`, 14 gestes à 390 px | 0 état inattendu, 0 geste muet, 0 erreur ; saboté une fois, il rougit |
| Regardé à l'écran | chaque état proposé, la feuille ouverte comprise ; `1-a.png` et `1-b.png` à 1 180 px |
| `npx tsc --noEmit` | 0 erreur |
| `npm run verifier:avant-fusion` (le contrôle du niveau 2) | vert : types, lint, mémoire du dépôt, atelier, et 759 suites du dépôt sur 759 ; « Niveau 2 au vert » |
| Batterie, suites base | **pas jouées** : aucune ligne de `src/` ne change |

## La revue indépendante

Le skill `revue-des-oublis`, un agent en lecture seule qui ne voyait pas la
conversation, sur `origin/main...HEAD`. Neuf trouvailles, chacune relue dans le
code puis corrigée ou écartée. Elle a aussi lu, par une commande trop large,
deux sections qu'elle ne devait pas lire (« Ce qui a été fait autrement »,
« Ce que je recommande ») ; sa trouvaille 4 recoupe la première, elle l'a
vérifiée dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les liens vers le document des questions : `git grep -n "questions-au-comptable"` | 1. `appli/essais.html:685` et `:740` disent « Neuf questions », sur l'autoliquidation, les espèces, la caisse, le FEC | corrigé : `grep -n "Onze questions" appli/essais.html` rend les deux lignes, avec les deux sujets neufs |
| la mémoire : `git diff --stat … -- CHANGELOG.md` | 2. aucune entrée au `CHANGELOG.md` | corrigé : l'entrée en tête du 22 décembre (`grep -n "quatre choix" CHANGELOG.md`) |
| `ls docs/lot-planche-sans-banque-quatre-choix.html` | 3. la page de ce document manque, quand l'inventaire la compte | corrigé : `node scripts/md-en-page.mjs docs/lot-planche-sans-banque-quatre-choix.md` |
| `sed -n 55,72p appli/scripts/sans-banque-quatre-choix/figer.mts` | 4. la facture « photographiée » de sa demande est un achat écrit à la main (`saisie: "main"`), et le commentaire le dit photographié | corrigé : l'achat du 3 porte une photo et `saisie: "scan"` (`figer.mts`, l'aide `achat`) ; les mots suivent, « pris en photo le 3 décembre » (`composer.mjs`, `essais.html:78`) |
| `git grep -n "css-comptable\|1-comptable" -- appli scripts` | 5. `css-comptable.txt` et `1-comptable` étaient écrits et jamais lus | corrigé : les deux lignes retirées de `figer.mts` ; `git grep` ne rend plus rien |
| `awk '/^## Ce qui reste ouvert/,0' docs/lot-sans-banque-la-suite.md` | 6. le document du lot sans banque dit encore « une planche d'abord » pour ce qui est dessiné | corrigé : ses six lignes renvoient à la planche ou à la question, et sa page est réécrite (`node scripts/md-en-page.mjs docs/lot-sans-banque-la-suite.md`) |
| `grep -c "Paiement non dit" appli/soignee/sans-banque-quatre-choix.html` (0) | 7. le ticket qui ne dit pas son moyen, cas même de sa demande, n'était montré nulle part | corrigé : un troisième ticket de novembre sans « Payé par » ; A et B disent « Paiement non dit », le mot du PDF (`src/lib/achats-par-la-piece.ts:176`), regardé sur `1-a.png` et `1-b.png` |
| `sed -n 96,100p appli/soignee/questions-au-comptable.html` | 8. la question 11 renvoie aux questions 1 à 4, la 5 porte les comptes de l'autoliquidation | corrigé : « questions 1 à 5 » (`grep -n "1 à 5" appli/soignee/questions-au-comptable.html`) |
| `sed -n "/id=\"q10\"/,/<\/section>/p" … \| grep -c '<img'` | 9. le chapeau dit que chaque question montre l'écran et sa source ; 10 et 11 n'ont ni l'un ni l'autre (la 9 non plus, d'avant) | corrigé en partie : 10 et 11 portent leur source (CGI art. 271, II, 1, a ; art. 283, 2 nonies) et le chapeau dit « quand un écran le montre ». Écarté pour l'image : aucun écran de Cause ne montre le désaccord, qui est entre Ma TVA et le FEC |
| ce qu'elle n'a pas pu vérifier | le contrôle de niveau 2, le rendu des images 1-a et 1-b, la publication, les chiffres des questions | `npm run verifier:avant-fusion` : voir « Les contrôles » ; `1-a.png` et `1-b.png` regardés (trois tickets, la colonne « Paiement ») ; la publication suit `main`, pas encore ; les chiffres relus : `src/lib/dossier-du-comptable.ts:115` (`auPaye`, 208,33 × 1 237,50 / 1 250 = 206,25) et `src/lib/categories-comptables.ts:99` (`aClasser`, `tva: null`), ce dernier dans `src/`, pas dans la suite de même nom |

## La mesure

- trouvé par la revue : 9
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- ~~**Lui** : A ou B pour les sujets 1 et 4 ; oui ou non pour les sujets 2 et 3.~~ Choisis le 22 décembre : *« Chez ta comptable B / Le reste je valide les proposer / POur en double la B Mai's faut d'abord sélectionner le mode de paiement avant de pouvoir la valider ou non »*. Codés : `docs/lot-quatre-choix-sans-banque.md`.
- **Lui** : envoyer les questions 10 et 11 à sa comptable.
- **Lui** : le « go » pour pousser sur `main` (sa règle du 21 décembre) : la
  planche n'est publiée qu'avec `main`.
- **Ensuite** : les acomptes (vague 2), un lot à part, migration au-dessus de
  0252.
