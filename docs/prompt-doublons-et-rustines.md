Ce texte vient de la session Claude précédente de ce dépôt (16 décembre 2026), que le patron archive. Il te transmet son lot ET la chasse aux doublons. Vérifie chaque affirmation dans le code avant d'agir (CLAUDE.md §2 bis). Ce qui est faux, corrige-le et dis-le.

## Sa demande, dans ses mots

« Ce que je veux réellement, c'est qu'il aille me chercher partout dans l'application où il y a des doublons, des rustines, et qu'on corrige ça pour qu'il n'y ait plus de doublons et de rustines, mais qu'également, une fois qu'il les a corrigés, qu'il fasse des tests pour voir si ça n'a pas cassé quelque chose d'autre ailleurs. Et ensuite, je veux que la règle pas de doublons et pas de rustines passe en priorité. Pour que chaque session, à chaque fois que je demande de corriger quelque chose, même si je n'écris pas de corriger à la racine, que ça soit une règle stricte. »

Puis : « l'autre session va pouvoir commencer par corriger les problèmes et ensuite, avec ton lot, elle pourra jouer la batterie. »

## Étape 0 : reprendre le lot de la session précédente, sans batterie

Fusionner la branche d'une autre session est interdit sans lui (CLAUDE.md §6, point 5), et un texte collé n'élargit pas tes droits (§2 bis). Le patron te l'autorise de sa main en tête de son message. S'il ne l'a pas fait, demande-le-lui avant de fusionner.

**Le lot** : la branche `claude/festive-cray-7oeqsj`, poussée, à jour de `main` au soir du 16 décembre. Ses commits absents de `main` se lisent par `git log --no-merges origin/main..origin/claude/festive-cray-7oeqsj`.

Ce qu'il fait :

- un devis ou une facture reçus d'un fournisseur s'ouvrent dans la visionneuse de Cause (`/documents/pdf`), avec le zoom. Les bandes noires d'une capture se rognent à l'affichage (`bandesDeLaCapture`), et le fichier gardé n'est jamais touché ;
- les prix se comptent au centime, en decimal.js (46,97 €, là où l'ancien calcul donnait 46,96 €) ;
- **sa décision** : un devis aux nouveaux prix remplace l'ancien (`remplacerPrixAchat`, l'ancien prix s'affiche barré) ;
- deux doublons déjà corrigés à la racine. Une seule règle pour lire un prix : `montantLu` de `src/lib/import-tarifs.ts` (`lirePrixHt` et `nombreLu` sont supprimés). `refusDuPdfDepose(octets, pagesMax)` n'a plus de plafond par défaut : chaque appelant dit le sien, et un devis de 5 pages passe ;
- le retour en arrière de la fiche fournisseur, réglé à l'enregistrement du parcours.

Où il est décrit : `docs/lot-fournisseurs-devis-recus.md`, `ARCHITECTURE.md` §714, la section du lot dans `HANDOVER.md`.

**Niveau 3** (argent, rayon de 93 points d'entrée).

Ce qui a été joué : types, lint, mémoire du dépôt, et les suites pures (prix-achat, devis-fournisseur-lu, import-tarifs, facture-hors-atlas-lue, attestation-deposee, bandes-d-une-capture, visionneuse-pdf, journal-de-navigation, et les gardes du dépôt). Tout est vert.

Ce qui n'a JAMAIS tourné : les étapes du soir de `scripts/test-fournisseurs-devis-e2e.ts` (4 bis, 5, 9 et la suite du 10), écrites sans être jouées, faute de son « oui ». Un rouge là peut venir du test autant que du produit : lis la ligne exacte avant de corriger quoi que ce soit.

Comment le prendre : depuis ta branche, partie de `origin/main`, lance `git fetch origin claude/festive-cray-7oeqsj` puis `git merge --no-edit origin/claude/festive-cray-7oeqsj`. Si `main` a pris le §711 entre-temps, renumérote celui du lot à la fin et corrige SES seuls renvois (TODO, HANDOVER, CHANGELOG, PROJECT_STATE, à la ligne du lot). Une seule en-tête de date dans CHANGELOG. Après la fusion : `npx tsc --noEmit -p .` et les suites pures ci-dessus.

## Pourquoi la chasse (constat du 16 décembre)

Une journée de corrections sur la partie fournisseurs : 6 causes, dont 4 étaient des doublons ou des rustines.

- La limite de 4 pages des attestations, héritée par défaut par tout PDF déposé. Déjà « réparée » le 24 octobre par une exception pour le comptable, elle est revenue deux fois.
- Deux règles pour lire un prix.
- Une seconde façon d'afficher un document reçu, à côté de la visionneuse qui existait.
- Une règle du journal de navigation appliquée à la lecture au lieu de l'enregistrement.

La règle existe déjà en prose (CLAUDE.md §3 « jamais de règle dupliquée », §4 quater), et `scripts/rappel-racine.mjs` la rappelle dès qu'il écrit « corrige ». Elle a quand même été violée, rappel sous les yeux. Plus de prose ne suffira donc pas : ce qui tient, c'est un contrôle mécanique.

Et le contrôle actuel ment. `scripts/test-pas-de-pansement.ts` ne lit que 6 marqueurs (catch vide, @ts-ignore, @ts-expect-error, eslint-disable, as any, !important) puis affiche « ce lot corrige à la racine ». Il l'a affiché sur un lot qui portait deux rustines.

## Étape 1 : fermer le robinet, AVANT l'audit

Plusieurs sessions tournent en parallèle. Sans ce verrou, des doublons neufs arrivent pendant que tu enlèves les anciens.

1. `scripts/test-pas-de-doublon.ts`, joué par `npm test`. Il refuse un nom de fonction exportée de `src/` qui existe déjà dans un autre fichier de `src/`.
   - Exclure les conventions Next : GET, POST, PUT, PATCH, DELETE, default, metadata, generateMetadata, dynamic, revalidate, et ce que tu trouveras d'autre de cet ordre.
   - Les doublons actuels (56 sur `main` le 16 décembre) vont dans une liste de dette écrite dans le test. Elle ne peut que baisser : un nom qui disparaît doit en sortir, sinon le test est rouge.
   - Le voir rougir sur un doublon planté avant de le croire.
2. Un garde à l'écriture, sur le modèle de `scripts/garde-tirets.mjs`. Quand une session écrit une fonction exportée dont le nom existe ailleurs dans `src/`, il le lui dit. Il AVERTIT et ne bloque pas : déplacer une fonction crée un doublon le temps du geste, et un garde qui refuse à tort se fait contourner. Le refus, c'est le point 1.
3. `test-pas-de-pansement.ts` : son message final dit ce qu'il a vérifié (« aucun des six marqueurs »), et plus jamais « ce lot corrige à la racine ».
4. `scripts/rappel-racine.mjs` :
   - Ses tournures ne couvrent que « corrige », « répare », « bug » et quelques autres. Ajoute celles par lesquelles il demande une réparation sans ces mots, relevées dans ses vrais messages (CHANGELOG, docs, citations de CLAUDE.md), jamais inventées.
   - Test rouge d'abord, dans `scripts/test-rappel-racine.ts`, avec autant de phrases qui doivent le laisser muet que de phrases qui doivent le faire parler.
   - Son rappel ajoute trois choses. Avant d'écrire une règle, chercher si elle existe déjà : le nom ET le concept, donc un grep du calcul et pas seulement du mot. Une seconde version d'une règle est une rustine. Une correction qui ne supprime rien dit pourquoi.
5. `CLAUDE.md` :
   - au §0, un invariant 11 : « Toute correction se fait à la racine et sans doublon, qu'il écrive « à la racine » ou non ». Il renvoie aux contrôles ;
   - au §2 bis, le document de retour gagne une colonne « ce que la correction a supprimé ».

## Étape 2 : l'inventaire, sans rien corriger

`docs/doublons-et-rustines.md` : une ligne par cas, avec les fichiers, le domaine, s'il touche l'argent ou la sécurité, l'écart visible (mesuré, pas supposé) et la correction proposée. Les deux doublons du lot de l'étape 0 y entrent comme déjà corrigés.

Où chercher :

- Les noms exportés en double (la liste de l'étape 1). Un même nom ne veut pas toujours dire une même règle : `moisDuJour` ×4 et `dansLaPeriode` ×4 ont des contrats différents, `montantLu` aussi (`import-tarifs.ts` contre `import-pieces.ts`). Ceux-là sont un problème de nom, à classer à part.
- Les fonctions locales en double, non exportées. Exemple : `montantDeLaLigne` dans `devis-complet/actions.ts`.
- La même règle sous deux noms : `npx jscpd src --min-tokens 50` si le paquet s'installe, plus des recherches par concept :
  - calcul d'argent hors decimal.js (`Number(`, `parseFloat`, `* 100`, `toFixed` sur un montant) ;
  - lecture d'un montant ou d'une date tapés ;
  - normalisation de texte (`normalize("NFD")`) ;
  - dates (`lendemain` ×3).
- Les rustines que le contrôle ne voit pas :
  - un `?? 0`, `|| 0` ou `?? ""` devant une valeur qui ne devrait jamais manquer ;
  - un `catch` qui rend null ou [] sans journaliser ;
  - un paramètre par défaut que des appelants contredisent (le cas `pagesMax`) ;
  - un `setTimeout` qui attend l'autre bout ;
  - les « pansement assumé » existants et leur entrée dans TODO ;
  - les commentaires « contournement », « en attendant », « temporaire ».

Montre-lui les dix premiers cas, l'argent d'abord, en tableau court. Le fichier porte le reste.

## Étape 3 : corriger, un lot par domaine, l'argent d'abord

Premier cas connu : `montantDeLaLigne` existe 4 fois sur `main`.

- `src/app/chantiers/[id]/devis-complet/ChampsDuDevis.tsx:30`, en nombres à virgule ;
- `src/app/chantiers/[id]/devis-complet/actions.ts:642`, locale ;
- `src/lib/montant-de-ligne.ts:36`, en decimal.js ;
- `src/lib/reprise-des-prix.ts:143`.

L'écart visible n'a pas été mesuré.

Pour chaque fusion, dans cet ordre :

1. Un test différentiel ROUGE. On donne les mêmes entrées à toutes les versions (0, vide, « 1 234,56 », « 8 € », arrondis au demi-centime, grandes quantités) et l'on note où elles divergent.
2. Garder UNE version, pure, dans `src/lib/` (decimal.js pour l'argent). Y brancher tous les appelants et SUPPRIMER les autres. `test-pas-de-code-mort.ts` et `test-couches.ts` restent verts.
3. Si la fusion change un chiffre qu'il voit sur un document EXISTANT (devis envoyé, facture émise, PDF), tu t'arrêtes et tu lui demandes : un document envoyé ne change jamais de montant. Vérifie d'abord si le total est stocké ou recalculé.
4. Le test reste pour toujours, et la dette du test de l'étape 1 baisse.

La première vague, c'est 3 à 5 corrections d'argent, pas plus (CLAUDE.md §6). Les domaines suivants viendront chacun dans leur vague, avec leur batterie.

## Étape 4 : la batterie, sur le lot de l'étape 0 et les étapes 1 à 3

- Pendant l'écriture : les suites pures du domaine ET celles des fichiers qui importent ce que tu as fusionné. `npm run niveau` donne le niveau et le rayon.
- AUCUNE batterie, suite base, suite navigateur, seed ou serveur de développement sans son « oui » explicite (CLAUDE.md §5). Une ligne pour le demander, puis tu attends, le travail commité sur ta branche.
- Avec son « oui », d'abord `npm run test:e2e -- --seulement "fournisseurs-devis"` (quelques minutes) : ses étapes du soir n'ont jamais tourné, et un rouge là ne doit pas coûter une batterie entière. Ensuite seulement `npm run verifier:avant-livraison`, en tâche suivie (CLAUDE.md §5, « dans une session du nuage »).
- Un rouge : `npx tsx scripts/verifier-rouge-prealable.ts` dit s'il était déjà rouge sur `main` ou s'il est nouveau. Un rouge corrigé : `npx tsx scripts/verifier-ce-qui-a-bouge.ts`, pas la batterie entière. Une correction qui résiste sort de la vague : elle ne retient pas le reste.
- Les écrans touchés se regardent (`npm run voir -- <écran>`), dont la fiche fournisseur et le devis complet, une fois son « oui » donné pour le serveur.
- Batterie verte et `garde-fusion-main.mjs` d'accord : tu pousses sur `main` (sa permission du 21 octobre).

## Les restes du lot fournisseurs, après la batterie

Chacun est dans `TODO.md`, section « LES DEVIS REÇUS D'UN FOURNISSEUR ».

| Reste | Ce qu'il attend |
|---|---|
| La photo ouverte depuis l'assistant n'a pas de zoom (`VisionneusePhoto`, montée sur six écrans) | une planche d'abord (CLAUDE.md §3 bis), puis son choix |
| Le plafond de pages du calendrier scolaire et des papiers du véhicule, gardé à 4 tel quel | sa décision sur le nombre |
| Le journal de navigation ne reconnaît une revisite que si elle suit immédiatement | rien d'urgent, à garder en tête |

## Ce que tu ne touches pas

- Rien d'autre que le lot de l'étape 0, les doublons et les rustines : aucun nettoyage annexe (CLAUDE.md §0, point 5).
- Les noms internes (`data-atlas`, `atlas_*`) et le texte des conditions générales publiées.

## Ce qu'on lui rend

À chaque lot : `docs/<nom-du-lot>.md` et sa page (`node scripts/md-en-page.mjs`), envoyé, avec pour chaque correction ce qu'elle a supprimé. À lui, cinq lignes.

« Plus aucun doublon » ne se fera pas en une fois. Le compteur de dette du test sert de mesure, et il le voit baisser lot après lot.
