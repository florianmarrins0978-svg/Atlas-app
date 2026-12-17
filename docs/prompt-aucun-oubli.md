# Prompt : qu'aucune correction ne reparte avec un oubli

Ce texte vient de la session Claude du 17 décembre 2026. Vérifie chaque affirmation dans le code avant d'agir (CLAUDE.md §2 bis) ; ce qui est faux, corrige-le et dis-le.

## Ma demande

*« J'ai l'impression qu'à chaque fois, il y a beaucoup d'oublis. Comment on peut faire pour être sûr que lorsque je demande une correction puis une vérification, qu'il n'y ait aucun oubli ? »*

Et la première règle de CLAUDE.md, posée le même jour : pas de doublon, pas de rustine, la racine, et après chaque modification la vérification de ce qu'elle peut casser ailleurs.

Fais que cela ne dépende plus de la mémoire d'une session, ni de moi qui demande « t'es sûr ? ». Applique toi-même la première règle à ce lot : rien en double de ce qui existe déjà.

Contrôle : tu as mon oui pour `npm run verifier:avant-fusion` si `npm run niveau` dit 2, et pour pousser sur `main` s'il est vert. S'il dit 3, demande-moi.

## Pourquoi il y a eu des oublis le 17 décembre

1. **Les listes étaient faites de mémoire.** Le prompt de la lecture du JPEG a listé 8 PDF, puis 24 ; le code en sortait davantage (mise en demeure, rapport d'entretien, facture d'abonnement de Cause, papier du logo…).
2. **On vérifie ce qu'on a corrigé, pas ce qui emploie ce qu'on a touché.**
3. **La relecture critique n'arrive que quand je demande « t'es sûr ? ».** Les deux fois, c'est ma question qui a trouvé les oublis.

## Ce qu'il faut obtenir : trois parades et une mesure

| Cause | Parade |
|---|---|
| listes de mémoire | dans le document de retour, chaque liste (fichiers, écrans, PDF, appelants) porte la commande qui l'a sortie du code, et son nombre |
| ce qui emploie la correction | pour chaque correction, deux réponses écrites, chacune avec sa commande : **où ailleurs le même défaut** (la même forme, cherchée) ; **qui emploie ce qui a été touché** (`npm run niveau` donne les points d'entrée et les écrans) et ce qui y a été joué |
| mon « t'es sûr ? » | avant de dire « fini », une **revue indépendante** : un second agent qui reçoit ma demande telle que je l'ai écrite et le diff du lot, **pas** les conclusions de la session. Sa seule mission : trouver ce qui a été oublié. La session vérifie chaque trouvaille (un relecteur se trompe aussi), la corrige ou l'écarte en disant pourquoi, et l'écrit dans le document |

**La mesure** : chaque document de retour porte deux lignes, « trouvé par la revue » et « trouvé par le patron après livraison ». La seconde se remplit par la session qui corrige un oubli que j'ai signalé sur un lot déjà livré, dans le document de CE lot. Si elle ne tombe pas à zéro en trois lots, la parade ne marche pas : dis-le-moi.

## Ce qui existe déjà (vérifié le 17 décembre) : à réemployer, jamais à doubler

| | |
|---|---|
| les documents de retour | `docs/<nom-du-lot>.md` (CLAUDE.md §2 bis) : 117 `docs/lot-*.md` le 17 décembre. Modèle : `docs/lot-page-du-logo.md` |
| `scripts/rappel-dossier-chatgpt.mjs` | branché sur `Stop`. Il regarde `docs/pour-chatgpt/NN-*.md`, une convention plus ancienne (19 dossiers, le dernier ajouté le 9 décembre) : il parle donc sur chaque lot de code même quand son document de retour existe. Et il sort avec le code 0 en écrivant sur la sortie d'erreur ; d'après ce que je sais de Claude Code, ce message n'arrive alors jamais à la session (seul un code 2, ou une décision `block`, lui revient). **À vérifier dans la documentation de Claude Code** avant de t'y fier : si c'est confirmé, ce rappel est muet depuis sa création |
| `scripts/garde-fusion-main.mjs` | lit déjà les fichiers du lot avant son niveau (`tiretsDuLot`, règle dans `scripts/_tirets.mjs`) et refuse la poussée : c'est le moment de la livraison, et le précédent pour contrôler le document de retour |
| `npm run niveau` | `scripts/dire-le-niveau.mjs` et `evaluerLeLot` (`scripts/_niveau-de-risque.mjs`) rendent déjà `pointsAtteints` et `routes` : c'est la réponse à « qui emploie ce que j'ai touché », à ne pas recalculer ailleurs |
| le graphe d'imports | `construireLeGraphe` et `pointsAtteints` (`scripts/_rayon-impact.mjs`) : ce qui a sorti la vraie liste des PDF |
| `scripts/rappel-racine.mjs` | branché sur chaque message, rappelle la racine et les doublons ; il renvoie à l'invariant 11, devenu un renvoi vers la première règle |
| `.claude/skills/atlas-code-health` | un skill en lecture seule (`context: fork`, `agent: Explore`) : le modèle d'une revue qui ne touche à rien. `.claude/skills/verification-before-completion` existe aussi |
| `.claude/agents/` | n'existe pas |

## Les contraintes

- **Un garde-fou qui parle à tort s'apprend à être ignoré** (CLAUDE.md §1 bis). Le contrôle se tait sur un lot de documents seuls (niveau 1). Il ne bloque pas une fin de tour au milieu d'un lot : une session s'arrête pour me poser une question, elle ne doit pas être forcée d'écrire un document à moitié. Le moment qui compte est la poussée sur `main`.
- Ne contrôler que le document du lot (diff contre `main`), jamais les 117 anciens.
- Le contrôle mécanique ne voit que la forme : les sections présentes, chaque liste avec sa commande et son nombre, une revue qui dit ce qu'elle a cherché (« rien trouvé » sans ce qui a été cherché est refusé). Il ne juge pas la qualité : dis-le dans le document.
- La consigne de la revue vit à **un seul endroit** du dépôt (un skill ou un agent de projet), jamais recopiée dans chaque prompt.
- Une revue par lot, à la fin, pas une par modification : elle coûte.
- Un lot qui se pousse en plusieurs fois, ou une poussée de documents seuls après un lot de code : regarde comment `garde-fusion-main.mjs` découpe déjà un lot (`cheminsDuLot`) avant de décider.

## Comment faire

1. Un lot isolé, depuis `origin/main` propre (CLAUDE.md §6).
2. Lis la documentation de Claude Code sur les crochets (`Stop`, `PreToolUse`, codes de sortie, `stop_hook_active`) et sur les skills et agents de projet. Écris dans le document de retour ce qu'elle dit, avec la source.
3. Décide sur les faits ce que devient `rappel-dossier-chatgpt.mjs` : le réaligner sur `docs/<lot>.md`, ou le retirer si le contrôle de la poussée le couvre. Deux mécanismes pour une même règle, c'est un doublon. `scripts/verifier-memoire.mjs` exige aussi l'index de `docs/pour-chatgpt/` : regarde ce qu'il devient.
4. **Rouge d'abord**, dans `scripts/test-garde-fusion-main.ts` ou sa voisine : un lot de code sans document de retour complet est refusé ; un lot de documents seuls passe ; un lot complet passe ; un document ancien, hors du lot, n'est jamais lu.
5. Le contrôle : le plus probable, dans `garde-fusion-main.mjs` à côté de `tiretsDuLot`, avec sa règle pure dans un module à part comme `_tirets.mjs`. Son refus dit quoi écrire.
6. La consigne de la revue, à un seul endroit. Elle reçoit ma demande telle que je l'ai écrite, le diff, et les inventaires du document ; **pas** les conclusions. Elle cherche :
   - le même défaut ailleurs ;
   - les appelants et les écrans atteints non vérifiés ;
   - une liste sans sa commande ;
   - un écran touché qui n'a pas été regardé (`npm run voir`) ;
   - la mémoire du dépôt non tenue (CLAUDE.md §2) ;
   - une règle de CLAUDE.md enfreinte : doublon, rustine, code mort, couches, tirets ;
   - ce que ma demande voulait et que le diff ne fait pas.

   Lecture seule. Chaque trouvaille : le fichier, la ligne, pourquoi, et comment le vérifier.
7. `scripts/rappel-racine.mjs` et `scripts/_doublons.mjs` renvoient à l'invariant 11 : fais-les renvoyer à la première règle, et adapte `scripts/test-rappel-racine.ts` (il exige aujourd'hui la ligne « 11. **Toute correction se fait à la racine et sans doublon » dans CLAUDE.md : c'est pour lui que cette ligne a été gardée).
8. Après chaque modification, la première règle : `npm run niveau`, les appelants, leurs suites. Puis éprouve le parcours entier sur un faux lot : une correction, la revue, le document, la poussée refusée puis acceptée. Un contrôle jamais vu rouge ne prouve rien.
9. Applique-le à ce lot lui-même : son document de retour, `docs/lot-aucun-oubli.md`, est le premier à porter les sections, revue comprise.
10. Mets à jour la première règle de CLAUDE.md (« Ce qui ne la tient PAS encore » devient ce qui la tient), `ARCHITECTURE.md`, `TODO.md`, `CHANGELOG.md`, `HANDOVER.md`.
11. `npm run niveau`, son contrôle, `main`, et envoie-moi le document de retour et sa page (CLAUDE.md §2 bis).

## Ce que je ne veux pas

- Un mécanisme de plus à côté de ceux qui existent.
- Un contrôle qui me ralentit sans rien attraper : s'il bloque un lot légitime, il se corrige à la racine, pas avec une exception.
- Qu'on me dise « aucun oubli garanti ». Ce qui se garantit, c'est que chaque oubli soit cherché avec une méthode. Ce qui ne se voit que sur mon téléphone, avec mes données, reste à moi de le trouver.
