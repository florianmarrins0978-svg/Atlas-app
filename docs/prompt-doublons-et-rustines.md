Ce texte vient d'une autre session Claude de ce dépôt (16 décembre 2026), transmis par le patron. Vérifie chaque affirmation dans le code avant d'agir (CLAUDE.md §2 bis). Ce qui est faux, corrige-le et dis-le.

## Sa demande, dans ses mots

« Ce que je veux réellement, c'est qu'il aille me chercher partout dans l'application où il y a des doublons, des rustines, et qu'on corrige ça pour qu'il n'y ait plus de doublons et de rustines, mais qu'également, une fois qu'il les a corrigés, qu'il fasse des tests pour voir si ça n'a pas cassé quelque chose d'autre ailleurs. Et ensuite, je veux que la règle pas de doublons et pas de rustines passe en priorité. Pour que chaque session, à chaque fois que je demande de corriger quelque chose, même si je n'écris pas de corriger à la racine, que ça soit une règle stricte. »

## Pourquoi (constat du 16 décembre)

Une journée de corrections sur la partie fournisseurs : 6 causes, dont 4 étaient des doublons ou des rustines.

- La limite de 4 pages des attestations, héritée par défaut par tout PDF déposé (`refusDuPdfDepose`). Déjà « réparée » le 24 octobre par une exception pour le comptable, elle est revenue deux fois.
- Deux règles pour lire un prix (`lirePrixHt` et `montantLu`).
- Une seconde façon d'afficher un document reçu, à côté de la visionneuse qui existait.
- Une règle du journal de navigation appliquée à la lecture au lieu de l'enregistrement.

La règle existe déjà en prose (CLAUDE.md §3 « jamais de règle dupliquée », §4 quater) et `scripts/rappel-racine.mjs` la rappelle dès qu'il écrit « corrige ». Elle a quand même été violée, rappel sous les yeux. Plus de prose ne suffira donc pas : ce qui tient, c'est un contrôle mécanique.

Et le contrôle actuel ment. `scripts/test-pas-de-pansement.ts` ne lit que 6 marqueurs (catch vide, @ts-ignore, @ts-expect-error, eslint-disable, as any, !important) puis affiche « ce lot corrige à la racine ». Il l'a affiché sur un lot qui portait deux rustines.

## Étape 1 : fermer le robinet, AVANT l'audit

Plusieurs sessions tournent en parallèle. Sans ce verrou, des doublons neufs arrivent pendant que tu enlèves les anciens. C'est un lot à part (outillage et règles).

1. `scripts/test-pas-de-doublon.ts`, joué par `npm test` : il refuse un nom de fonction exportée de `src/` qui existe déjà dans un autre fichier de `src/`. Exclure les conventions Next (GET, POST, PUT, PATCH, DELETE, default, metadata, generateMetadata, dynamic, revalidate, et ce que tu trouveras d'autre de cet ordre). Les doublons actuels (56 sur `main` le 16 décembre) vont dans une liste de dette écrite dans le test, qui ne peut que baisser : un nom qui disparaît doit en sortir, sinon rouge. Le voir rougir sur un doublon planté avant de le croire.
2. Un garde à l'écriture, sur le modèle de `scripts/garde-tirets.mjs` : quand une session écrit une fonction exportée dont le nom existe ailleurs dans `src/`, il le lui dit. Il AVERTIT et ne bloque pas : déplacer une fonction crée un doublon le temps du geste, et un garde qui refuse à tort se fait contourner. Le refus, c'est le point 1.
3. `test-pas-de-pansement.ts` : son message final dit ce qu'il a vérifié (« aucun des six marqueurs »), et plus jamais « ce lot corrige à la racine ».
4. `scripts/rappel-racine.mjs` :
   - ses tournures ne couvrent que « corrige », « répare », « bug » et quelques autres. Ajoute celles par lesquelles il demande une réparation sans ces mots, relevées dans ses vrais messages (CHANGELOG, docs, citations de CLAUDE.md), jamais inventées. Test rouge d'abord dans `scripts/test-rappel-racine.ts`, avec autant de phrases qui doivent le laisser muet que de phrases qui doivent le faire parler ;
   - son rappel ajoute : avant d'écrire une règle, chercher si elle existe déjà (le nom ET le concept, donc un grep du calcul et pas seulement du mot) ; une seconde version d'une règle est une rustine ; une correction qui ne supprime rien dit pourquoi.
5. `CLAUDE.md` §0 : un invariant 11, « Toute correction se fait à la racine et sans doublon, qu'il écrive « à la racine » ou non », qui renvoie aux contrôles. Et au §2 bis, le document de retour gagne une colonne « ce que la correction a supprimé ».

## Étape 2 : l'inventaire, sans rien corriger

`docs/doublons-et-rustines.md` : une ligne par cas, avec les fichiers, le domaine, s'il touche l'argent ou la sécurité, l'écart visible (mesuré, pas supposé) et la correction proposée. Où chercher :

- les noms exportés en double (la liste de l'étape 1). Un même nom ne veut pas toujours dire une même règle : `moisDuJour` ×4 et `dansLaPeriode` ×4 ont des contrats différents, `montantLu` aussi (`import-tarifs.ts` contre `import-pieces.ts`). Ceux-là sont un problème de nom, à classer à part ;
- les fonctions locales en double, non exportées (exemple : `montantDeLaLigne` dans `devis-complet/actions.ts`) ;
- la même règle sous deux noms : `npx jscpd src --min-tokens 50` si le paquet s'installe, plus des recherches par concept : calcul d'argent hors decimal.js (`Number(`, `parseFloat`, `* 100`, `toFixed` sur un montant), lecture d'un montant ou d'une date tapés, normalisation de texte (`normalize("NFD")`), dates (`lendemain` ×3) ;
- les rustines que le contrôle ne voit pas : un `?? 0`, `|| 0` ou `?? ""` devant une valeur qui ne devrait jamais manquer ; un `catch` qui rend null ou [] sans journaliser ; un paramètre par défaut que des appelants contredisent (le cas `pagesMax`) ; un `setTimeout` qui attend l'autre bout ; les « pansement assumé » existants et leur entrée dans TODO ; les commentaires « contournement », « en attendant », « temporaire ».

Montre-lui les dix premiers, l'argent d'abord, en tableau court. Le fichier porte le reste.

## Étape 3 : corriger, un lot par domaine, l'argent d'abord

Premier cas connu : `montantDeLaLigne` existe 4 fois sur `main` :

- `src/app/chantiers/[id]/devis-complet/ChampsDuDevis.tsx:30`, en nombres à virgule ;
- `src/app/chantiers/[id]/devis-complet/actions.ts:642`, locale ;
- `src/lib/montant-de-ligne.ts:36`, en decimal.js ;
- `src/lib/reprise-des-prix.ts:143`.

L'écart visible n'a pas été mesuré.

Pour chaque fusion, dans cet ordre :

1. un test différentiel ROUGE : les mêmes entrées à toutes les versions (0, vide, « 1 234,56 », « 8 € », arrondis au demi-centime, grandes quantités), et l'on note où elles divergent ;
2. garder UNE version, pure, dans `src/lib/` (decimal.js pour l'argent), y brancher tous les appelants, SUPPRIMER les autres. `test-pas-de-code-mort.ts` et `test-couches.ts` restent verts ;
3. si la fusion change un chiffre qu'il voit sur un document EXISTANT (devis envoyé, facture émise, PDF), tu t'arrêtes et tu lui demandes : un document envoyé ne change jamais de montant. Vérifie d'abord si le total est stocké ou recalculé ;
4. le test reste pour toujours, et la dette du test de l'étape 1 baisse.

3 à 5 corrections d'un même domaine se groupent en une vague, avec une seule batterie à la fin (CLAUDE.md §6). Deux domaines sans rapport ne se groupent jamais.

## Étape 4 : prouver que rien d'autre n'a cassé

- Pendant l'écriture : les suites pures du domaine ET celles des fichiers qui importent ce que tu as fusionné. `npm run niveau` donne le niveau et le rayon.
- Avant `main` : le contrôle du niveau du lot (argent, donc niveau 3, donc `npm run verifier:avant-livraison`). AUCUNE batterie, suite base, suite navigateur, seed ou serveur de développement sans son « oui » explicite (CLAUDE.md §5). Une ligne pour le demander, puis tu attends, le lot commité sur ta branche.
- Un rouge : `npx tsx scripts/verifier-rouge-prealable.ts` dit s'il était déjà rouge sur `main` ou s'il est nouveau. Un rouge corrigé : `npx tsx scripts/verifier-ce-qui-a-bouge.ts`, pas la batterie entière.
- Les écrans touchés se regardent (`npm run voir -- <écran>`), une fois son « oui » donné pour le serveur.
- Batterie verte et `garde-fusion-main.mjs` d'accord : tu pousses sur `main` (sa permission du 21 octobre).

## Ce que tu ne touches pas

- Une autre session a déjà unifié la lecture des prix (`lirePrixHt` supprimé, `montantLu` de `src/lib/import-tarifs.ts` seule règle) et retiré la limite de pages par défaut de `refusDuPdfDepose`. C'est sur la branche `claude/festive-cray-7oeqsj`, pas encore sur `main` : sa batterie attend. Ne touche ni `src/lib/prix-achat.ts`, `import-tarifs.ts`, `devis-fournisseur-lu.ts`, `facture-hors-atlas-lue.ts`, `src/server/pdf/attestation-deposee.ts` et leurs appelants, ni `src/app/reglages/fournisseurs/`, tant que `git log origin/main -- src/lib/prix-achat.ts` ne montre pas ce lot. Ne fusionne jamais cette branche.
- Rien d'autre que les doublons et les rustines : aucun nettoyage annexe (CLAUDE.md §0, point 5).
- Les noms internes (`data-atlas`, `atlas_*`) et le texte des conditions générales publiées.

## Ce qu'on lui rend

À chaque lot : `docs/<nom-du-lot>.md` et sa page (`node scripts/md-en-page.mjs`), envoyé, avec pour chaque correction ce qu'elle a supprimé. À lui, cinq lignes. « Plus aucun doublon » ne se fera pas en une fois : le compteur de dette du test est la mesure, et il le voit baisser lot après lot.
