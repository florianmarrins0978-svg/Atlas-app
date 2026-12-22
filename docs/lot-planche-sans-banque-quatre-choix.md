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
| 1. Chez ta comptable | la colonne s'appelle « Ligne de banque » et la ligne d'un ticket ne dit que sa catégorie | **A** : « Paiement » en tête, « Payé par carte » sous la catégorie. **B** : « Paiement » en tête, « Ticket Point P, payé par carte » | `src/app/comptable/[jeton]/Verification.tsx:297` (l’en-tête), `:557` à `:561` (le nom et la catégorie) |
| 2. Facture illisible | « Terreau, chantier Moreau, Reçue le 22/12/2026 » : sans total, et aucun geste | « Totaux non lus », puis « Taper les totaux », qui ouvre la feuille d'un achat réduite au total TTC, au taux et à la TVA ; enregistrée, la facture se lit comme une facture lue | `FournisseursPartenaires.tsx:1225` à `:1228` ; « Ses deux totaux, ou rien » (`docs/lot-sans-banque-la-suite.md`) |
| 3. Sans facture | « Sans ticket » sous `VIR SEPA PEPINIERE DES COTEAUX`, dont le bouton dit pourtant « Joindre la facture » | « Sans facture » sous un virement ; « Sans ticket » reste sous une carte (`CB LE RELAIS`) | `src/app/termines/comptable/[periode]/page.tsx:171` |
| 4. En double | Ma TVA compte deux achats Pépinière des Coteaux de 1 250,00 € : 416,66 € déductibles au lieu de 208,33 € | **A** : sous la facture déposée, sur la fiche : « Déjà dans Ma TVA ? », « La même » ou « Une autre ». **B** : la même question dans Ma TVA, sur l'achat le plus récent | regardé sur l'écran figé `4-tva` (deux lignes, « 2 achats ») ; l'entrée aux achats au dépôt : `fournisseurs-partenaires.ts:199` à `:202` |

Les questions 10 et 11 :

| Question | Les deux réponses de Cause aujourd'hui | Ce qui le fonde |
|---|---|---|
| 10. Une facture payée d'un autre montant | 1 250,00 € TTC dont 208,33 € de TVA, réglée 1 237,50 € : le FEC déduit 206,25 € (au prorata du payé), Ma TVA 208,33 € (la pièce) | `src/lib/dossier-du-comptable.ts:115` (`auPaye`) |
| 11. La facture d'un partenaire | 600,00 € TTC dont 100,00 € de TVA : Ma TVA déduit les 100,00 €, le FEC écrit 600,00 € au 471 sans TVA | `src/lib/achat-tva.ts:86` (un partenaire est « autre »), `:410` (« autre » déduit tout) ; `src/lib/categories-comptables.ts:99` (`aClasser`, `tva: null`) |

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 7 (avec ce document et sa page) |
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
- **Le moyen montré chez sa comptable est « carte »** pour les deux tickets :
  ils sont saisis ainsi. Un ticket sans « Payé par » dirait « Paiement non
  dit », comme le PDF.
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

## La revue indépendante

À remplir par la revue.

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- **Lui** : A ou B pour les sujets 1 et 4 ; oui ou non pour les sujets 2 et 3.
- **Lui** : envoyer les questions 10 et 11 à sa comptable.
- **Lui** : le « go » pour pousser sur `main` (sa règle du 21 décembre) : la
  planche n'est publiée qu'avec `main`.
- **Ensuite** : les acomptes (vague 2), un lot à part, migration au-dessus de
  0252.
