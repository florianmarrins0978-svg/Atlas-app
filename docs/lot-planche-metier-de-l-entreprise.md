# Planche : le métier de votre entreprise (27 décembre 2026)

## La demande

> Faut la resserve au paysagiste et Elageur mais comment faire ?

Puis, aux deux questions posées (le jardinier d'entretien l'a-t-il aussi ? un compte qui n'a pas encore répondu garde-t-il la ligne ?) :

> Oui pour le jardinier 2 oui

« La », c'est la ligne « Ajouter son hivernage » sous son téléphone (« la B »), codée sur la branche `claude/laughing-gauss-tl77wv` (`docs/lot-porte-de-l-hivernage.md`), qui attend la batterie. Elle paraît sur la fiche de chaque client, chez tout artisan.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| l'appli sait-elle le métier d'une entreprise ? | **non** : aucune colonne ne le dit | `git grep -n -i "metier" -- src/server/db/schema.ts` : seulement `termes_metier`, le vocabulaire partagé ; `METIER_ATLAS` (`src/lib/metier-atlas.ts`) ne parle qu'aux IA |
| le module des outils de paysage peut-il en tenir lieu ? | **non** : c'est un abonnement, vide pendant l'essai ; s'en servir cacherait la ligne à un paysagiste qui essaie l'appli | `modulesChoisis`, `src/lib/abonnements.ts:243` |
| comment la réserver | **une question « Votre métier ? », dessinée sur les vrais écrans** : à la création du compte, juste après le nom de l'entreprise ; dans Mon entreprise, sous le nom ; sur ses fiches, la ligne ou rien | `appli/soignee/metier-de-l-entreprise.html`, en tête de `appli/essais.html` |
| le jardinier | **la ligne, comme le paysagiste et l'élagueur** (son « Oui pour le jardinier ») | la variante « Paysagiste, élagueur ou jardinier » |
| un compte qui n'a pas répondu | **la ligne reste**, comme aujourd'hui (son « 2 oui ») ; le sien compris, tant qu'il n'a rien coché | la variante « Rien de coché » |
| une demande d'apparence se dessine d'abord | **planche faite, rien dans `src/`** | `CLAUDE.md` §3 bis ; `git diff --stat origin/main -- src` : vide |

Ce que la planche a supprimé : rien. Elle ne touche que `appli/`, `docs/`, `CHANGELOG.md` et `TODO.md` ; le réglage se codera sur son accord.

## Ce que la planche montre

Figée par `appli/scripts/metier-de-l-entreprise/figer.mjs` sur trois vrais écrans, composée par `composer.mjs`.

| Étape | Ce qu'on voit |
|---|---|
| À la création du compte | « Votre métier ? », dans le chapitre « Votre entreprise », juste après le nom : Paysagiste, Élagueur, Jardinier, Autre métier, plusieurs réponses possibles ; « Continuer » dit ce qui est noté et si la ligne sera sur ses fiches ; « Passer » ne note rien. « Retour » mène au nom de l'entreprise, « Continuer » à la forme juridique. Les compteurs prennent la question de plus (« 5 sur 21 », « 6 sur 21 », « 7 sur 21 ») |
| Dans Mon entreprise | « Votre métier », sous le nom de l'entreprise dans « Qui vous êtes » : les mêmes quatre cases, rien de coché pour un compte d'aujourd'hui ; cocher dit que « Enregistrer » paraît en bas, comme pour tout champ de cet écran |
| Sur ses fiches | la fiche de M. Faucher : la ligne pour un paysagiste, un élagueur ou un jardinier (même avec « Autre métier ») ; rien pour « Autre métier » seul ; la ligne quand rien n'est coché |

Les écrans de la création du compte sont joués jusqu'aux moyens de paiement avec des réponses inventées (« Jean Moreau », « Moreau Paysage ») ; le compte n'est pas créé. Mon entreprise et la fiche sont ceux du compte de démonstration.

## Ce qui a été choisi, et pourquoi

| | Pourquoi |
|---|---|
| **plusieurs réponses** | une entreprise fait souvent le paysage ET l'élagage, la sienne la première (ses grilles d'abattage et de dessouchage, son arrosage) : une seule réponse serait fausse dès son compte. La création du compte n'a aujourd'hui que des questions à une réponse (`liste` et `LigneDeChoix`, `src/app/creer-un-compte/page.tsx`) : ce sera la première à plusieurs |
| **la pastille ronde dorée** | c'est la case que l'appli coche déjà (`CocheRonde`, `src/components/atlas/reglages/CocheRonde.tsx`, et la case « Arrosage automatique » de ses coordonnées) : aucun dessin neuf |
| **juste après le nom de l'entreprise** | le même chapitre « Votre entreprise », avant ce qui est administratif (forme, SIRET, TVA) |
| **« Passer », sans rappel à la fin** | sans réponse, la ligne reste (son « 2 oui ») : rien ne manque, il n'y a rien à réclamer |
| **seule la ligne est réservée** | un devis accepté qui dit « arrosage automatique » pose la question sur la fiche quel que soit le métier : c'est le devis qui le dit, pas une supposition |
| **pas de préremplissage par le code d'activité du SIRET** | le registre que l'appli interroge (`src/server/registre-entreprises.ts`) donne sans doute ce code, mais rien dans le dépôt ne le relève (`git grep -n "activite_principale"` : rien) ; et un paysagiste n'est pas toujours inscrit sous 81.30Z. Pas dessiné ; à vérifier si on le veut un jour |

**Ce que coûtera le code**, une fois la planche acceptée : une colonne neuve sur les entreprises, vide pour les comptes d'aujourd'hui (une migration, `.claude/rules/migrations.md` : rien n'est supposé de leur métier) ; une règle pure (la ligne pour qui a coché l'un des trois métiers verts, ou rien) ; la question de la création du compte, les cases de Mon entreprise. Niveau 3 à cause de la migration : la batterie se jouera une fois pour les trois lots (le devis accepté, la porte, le métier).

## Ce qui a été vérifié

| Contrôle | Résultat |
|---|---|
| chaque bouton de la planche répond | `node scripts/planche-figee/parcourir.mjs` : 31 gestes joués (chaque case cochée et décochée, « Continuer » avec un métier vert, avec « Autre métier » seul, sans rien, « Passer », chaque « Retour », la ligne des deux fiches), 0 état inattendu, 0 muet, 0 erreur, largeur 390 |
| la question se lit, « Continuer » et « Passer » en bas ; les cases de Mon entreprise ; la fiche sans la ligne | regardé sur les images du parcours, et l'écran de la question en entier |
| ni tiret entre deux mots, ni point médian | `tiretsDuLot` (`scripts/_tirets.mjs`) sur la planche, `essais.html`, les deux scripts, ce document, `CHANGELOG.md` et `TODO.md` : rien |
| aucune donnée réelle dans la page publiée | la base de démonstration (« Atelier Démo », « M. Faucher », « 07 11 22 33 44 ») et des réponses inventées (« Jean Moreau », « Moreau Paysage ») |
| la planche ne pèse pas plus qu'il ne faut | 337 Ko : chaque feuille de style n'est gardée qu'une fois (elle était recopiée treize fois, 3 Mo) |

## Ce qui reste ouvert

| | Qui |
|---|---|
| ~~la planche telle quelle, ou ce qu'il faut changer~~ : **répondu le 27 décembre 2026**, « Mets-le à la création du compte et mets un bandeau déroulant avec paysagiste, élagueur, jardinier et tu mets tous les autres métiers artisans. Tu les nommes tous. » La suite : `docs/lot-planche-metier-en-bandeau.md` | lui |
| ~~le code~~ : **codé le 27 décembre 2026** (`docs/lot-metier-de-l-entreprise.md`) ; reste la batterie des trois lots | la session, sur son « oui » |
