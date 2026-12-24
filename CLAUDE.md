# Règles permanentes du dépôt

Lues au début de chaque session. Une règle s'écrit **une seule fois**, en une à
trois lignes ; son histoire vit dans git et `CHANGELOG.md`. Ce qui n'est écrit
ni ici ni dans les fichiers importés ci-dessous n'existe pas.

@AGENTS.md
@.claude/rules/testing.md
@.claude/rules/migrations.md
@.claude/rules/deployment-safety.md
@.claude/rules/regarder-l-ecran.md

## LA PREMIÈRE RÈGLE : pas de doublon, pas de rustine, la racine, et chaque modification vérifiée ailleurs

Elle passe avant tout le reste, qu'il l'écrive ou non.

1. **Pas de doublon.** Avant d'écrire une règle, une fonction ou un contrôle,
   chercher s'il existe (le nom ET le calcul). Tenue par
   `scripts/test-pas-de-doublon.ts` et `scripts/garde-doublons.mjs` ;
   l'inventaire : `docs/doublons-et-rustines.md`.
2. **Pas de rustine : la racine** (§4 quater).
3. **Chaque modification est suivie de la vérification de ce qu'elle casse
   ailleurs** : ses appelants (`npm run niveau`, la recherche des appelants),
   leurs vraies suites contre une base MONTÉE (`source
   scripts/monter-base-locale.sh` ; une base absente se monte), les suites
   navigateur des écrans touchés (`npm run test:e2e -- --seulement "<motifs>"`),
   puis `npx tsc --noEmit`. Sans lui demander. Le résultat se dit avec ses
   chiffres, rouge compris ; ce qui n'a pas été vérifié se dit « pas vérifié ».
4. **Une liste de ce qu'on vérifie se tire du code par une commande**, écrite
   avec son résultat. **Et toute vérification se fait en LISANT le code** : ce
   qui s'affirme cite `fichier:ligne` ou la commande et sa sortie ; un nom, un
   commentaire, un souvenir ne prouvent rien. Vaut aussi pour le rapport d'un
   agent à qui l'on délègue.
5. **Avant de dire « fini », une revue indépendante** : le skill
   `revue-des-oublis` (`.claude/skills/revue-des-oublis/SKILL.md`), une par lot
   de code. Chaque trouvaille se relit dans le code, puis se corrige ou s'écarte
   avec sa raison, dans le document de retour (§2 bis).

## 0. Les invariants

1. **Compiler n'est pas fonctionner** : rien n'est fini tant que son parcours
   n'a pas été joué.
2. **Une régression donne un test** : reproduire, test rouge, correction
   minimale, test vert, et le test reste.
3. **Le niveau d'épreuve se calcule sur le diff** (`npm run niveau`), il ne se
   déclare pas. Le détail : `.claude/rules/testing.md`.
4. **Le garde-fou de `main` ne se contourne pas**
   (`scripts/garde-fusion-main.mjs`).
5. **Rien hors périmètre** : aucun refactoring, nettoyage ou amélioration non
   demandé.
6. **Une migration de données s'éprouve sur une base habitée**
   (`.claude/rules/migrations.md`).
7. **Une migration qui écrit sous FORCE RLS prouve qu'elle voit les lignes**
   (même fichier).
8. **Un code n'est compatible que si le schéma qu'il suppose est en base**
   (`.claude/rules/deployment-safety.md`).
9. **Un changement de schéma incompatible se fait en deux temps** : étendre,
   puis contracter plus tard (même fichier).
10. **On regarde l'écran avant d'affirmer quoi que ce soit dessus**
    (`.claude/rules/regarder-l-ecran.md`).

## 0 bis. Son entreprise

Ses coordonnées sont dans la mémoire de Claude Code (la note `entreprise-cause`),
hors du dépôt ; l'éditeur imprimé sur ses documents : `EDITEUR`,
`src/lib/attestation-caisse.ts`.

## 1. Reprendre le travail

- Si la documentation et le code divergent, le code fait foi et la documentation
  se corrige : une documentation périmée est pire qu'absente.
- **Une planche qu'on s'apprête à lui redemander se vérifie d'abord dans le
  code** : son repère dans `src/`, et l'écran qui la monte. Un titre de
  `TODO.md` ne prouve rien (`scripts/test-todo-sans-titre-menteur.ts`).
- **Sur son PC, un dossier par session** : `npm run session` (ou
  `npm run session 2`) prend un dossier libre (`scripts/ouvrir-session.mjs`).
  Vérifier où l'on est (`git rev-parse --show-toplevel`) ; dans un dossier
  partagé, ni `git stash` sans chemins, ni `checkout`, ni `merge` ou `pull`.

## 1 bis. « Ça ne marche pas » : lire sa machine avant de lui parler

Son espace publie son état sur une fiche GitHub (`scripts/rapporter-espace.mjs`),
réécrite tous les quarts d'heure par le veilleur. Devant une plainte : lire la
fiche d'abord (sa date : plus de vingt minutes sans réécriture, l'espace est
arrêté ; le commit servi ; l'espace qui l'a écrite), puis seulement avancer une
hypothèse, dite comme telle. Un geste nécessaire chez lui : lui faire lancer
`claude` dans son espace plutôt que dicter des commandes. Aucune session
n'exécute de commande chez lui : le canal est à sens unique. Rappel automatique :
`scripts/rappel-panne.mjs`.

## 1 ter. L'IA est branchée chez lui

Ses clés (Anthropic, OpenAI) sont posées sur son espace : dictée, devis, photos
marchent. C'est le poste de l'agent qui n'en a pas, sauf une session distante qui
atteint OpenAI (l'essayer : `HANDOVER.md`). Jamais « impossible, pas de clé » :
« pas vérifiable ICI ; à jouer sur ton espace » (`npm run verifier:ia`).
La batterie coupe les clés exprès (`SANS_CLES_IA`).

## 2. La mémoire du dépôt

- Ce qu'une nouvelle session devrait savoir pour ne pas mal décider s'écrit dans
  le dépôt avant de continuer.
- Après chaque lot : une entrée dans `CHANGELOG.md`, sous l'en-tête du jour
  (une seule par date), et `TODO.md` dès qu'une tâche naît ou meurt.
- `docs/QUESTIONS.md` et `docs/A-FAIRE.md` sont tenus pour lui (`AGENTS.md`).

## 2 bis. Le document de retour

**LE DOCUMENT DE RETOUR SE FAIT TOUT SEUL, À LA FIN DE CHAQUE LOT.** Sa
consigne du 26 août 2026 :
*« je veux ça à chaque fois sans avoir besoin de te le demander »*.

- `docs/lot-<nom>.md`, commité avec le code, sa page
  (`node scripts/md-en-page.mjs docs/lot-<nom>.md`), et le fichier lui est
  envoyé. La conversation n'en donne que cinq lignes et le chemin.
- Il porte un verdict par point et le fichier qui le fonde, **ce que la
  correction a supprimé** (vide : dire pourquoi), ce qui a été fait autrement ou
  refusé et pourquoi, les chiffres des contrôles, ce qui reste ouvert et qui le
  tranche.
- Un lot de code (niveau 2 ou 3) porte cinq sections, que
  `scripts/garde-fusion-main.mjs` contrôle à la poussée
  (`scripts/_document-de-retour.mjs`) : « La demande » (mot pour mot), « Les
  inventaires » (chaque liste avec sa commande et son nombre), « Ce que chaque
  modification peut casser ailleurs », « La revue indépendante », « La mesure »
  (« trouvé par la revue : N » et « trouvé par le patron après livraison : N »,
  la seconde remplie par la session qui corrige un oubli signalé sur un lot
  livré, dans le document de CE lot). Modèle : `docs/lot-aucun-oubli.md`.
- Si « trouvé par le patron » ne tombe pas à zéro en trois lots, le lui dire :
  `grep -H "trouvé par le patron après livraison" docs/lot-*.md`.

## 3. Le code

- Le français partout : noms, tables, commentaires, messages.
- Les commentaires disent pourquoi, jamais quoi.
- Aucune fonction de dépôt n'appelle `db` directement : tout passe par
  `withEntreprise(utilisateurId, entrepriseId, fn)`, sans quoi la requête ne
  renvoie rien, en silence.
- L'appli sert tous les artisans : une règle qui dépend de la situation
  (déclaré ou non, salariés, TVA ou franchise) devient un réglage, jamais un
  choix fait sur son cas.
- Les règles métier vivent dans des fonctions pures de `src/lib/` ; un écran ne
  décide de rien.
- Aucune couleur en clair dans un écran (sept chartes, dont deux sombres) :
  `surPlein`, `voile(colors.ink, α)`, les jetons
  (`scripts/test-chartes-lisibles.ts`).
- Un chiffre de la base dans une case passe par `ChampChiffre`
  (`scripts/test-chiffre-dans-la-case.ts`).
- Aucun écran propre à l'ordinateur : au-delà de 1024 px seul le cadre change
  (`.atlas-colonne-fixe`, `.atlas-feuille`).

**À l'écran :**

- Le moins de mots possible : un écran montre, il n'explique pas.
- Une demande d'affichage change le texte, jamais la place ; si une répétition
  apparaît, c'est le mot en trop qui part.
- Ni point médian ni tiret entre deux mots : des phrases
  (`scripts/garde-tirets.mjs`). Les conditions générales publiées ne changent
  qu'avec une nouvelle version.
- L'application s'appelle **Cause** dans tout ce qu'il lit, noms des fichiers
  qu'il télécharge compris ; les noms internes gardent `atlas`
  (`scripts/test-nom-cause.ts`).
- Pas de flèche décorative au bout d'un libellé (`scripts/test-aucune-fleche.ts`).
- **Toujours un retour** (sa règle du 24 décembre 2026 : *« Il faut pouvoir
  faire marche arrière à chaque fois »*) : un fichier s'ouvre dans la
  visionneuse ou se range par `BoutonTelechargerDocument`, jamais par un lien
  nu (`scripts/test-toujours-un-retour.ts`).
- Une seule barre de recherche : `ChampRecherche` dans l'appli,
  `.champ-recherche` dans une planche (`scripts/test-une-seule-recherche.ts`).

## 3 bis. Les maquettes

- Une demande d'apparence ou de geste se dessine d'abord ; `src/` ne se touche
  qu'une fois la maquette choisie. Une maquette écartée reste : elle raconte le
  chemin.
- Une planche à regarder vit dans `appli/`, avec son lien dans
  `appli/essais.html` : seul `appli/` est publié.
- Lui donner l'adresse entière
  (`https://florianmarrins0978-svg.github.io/Atlas-app/<la-planche>.html`), et
  seulement quand elle répond 200, publication finie. Grouper les poussées :
  chacune annule le déploiement précédent.
- Jamais une capture d'une maquette : l'adresse. Une capture, c'est pour un
  écran de l'appli.
- Chaque bouton d'une planche fait quelque chose ; tout toucher avant de donner
  l'adresse (modèle : `appli/soignee/credit-d-impot.html`).
- Une planche qui change un écran existant se pose sur le vrai écran figé
  (`scripts/planche-figee/figer.mjs`) ; seul le changement s'y ajoute.

## 3 ter. Lui répondre court

Il lit sur un téléphone : ce qui est fait, ce qui reste, ce qu'il doit décider,
en quelques lignes. Aucun mécanisme ; devant une panne, réparer et dire le geste
à faire. Le raisonnement va dans le dépôt.

## 4. Ce qu'on ne fait jamais

- Affaiblir la RLS. Une maintenance sans contexte d'entreprise passe par une
  file qui porte l'entreprise (`audios_a_purger`).
- Inventer un prix, une donnée client, une prestation (`docs/AGENT.md` §3) : un
  champ sans source reste vide et signalé.
- Envoyer, valider ou facturer sans un geste du patron.

## 4 bis et 4 ter. L'arrosage

Ses règles vivent dans `.claude/rules/arrosage.md`, mot pour mot. Il se charge
dès qu'un fichier d'arrosage est ouvert, et `scripts/rappel-arrosage.mjs` le
fait lire quand il en parle.

## 4 quater. Pas de pansement : on corrige à la racine

On corrige là où le défaut part, pas là où il se voit, et l'on retire ce qui
compensait : une correction qui n'enlève rien dit pourquoi. Sont des pansements
un `catch` qui avale, un `??` qui masque une absence, un cas particulier à côté
de la règle, une correction dans l'appelant, un style qui en écrase un autre, un
`setTimeout` d'attente, un chiffre remis en dur. Racine hors d'atteinte :
`pansement assumé : <la raison>` (vingt caractères au moins) et une entrée dans
`TODO.md`. Tenue par `scripts/test-pas-de-pansement.ts` et
`scripts/rappel-racine.mjs`.

## 4 quinquies. Pas de code mort

Ce qui ne sert plus se supprime, avec ce qui le tenait en vie (sa suite, son
exception, ses renvois). `scripts/test-pas-de-code-mort.ts` ; sa liste
d'exceptions reste vide.

## 4 sexies. Un seul sens

`src/lib/` (règles pures), puis `src/server/` (base, IA, PDF), puis
`src/components/`, puis `src/app/` (écrans) : une flèche ne remonte jamais, les
`import type` exceptés (`scripts/test-couches.ts`). Devant une remontée, c'est
la règle qui descend.

## 4 septies. Jamais lui proposer un geste qui peut effacer ses données

Ni reconstruire le conteneur, ni supprimer l'espace, ni rejouer le seed, ni
`db:push --force`, ni vider la base. Chercher d'abord le geste sûr (rallumer
l'espace ne détruit rien) ; vérifier dans le code ce qu'un geste détruit ; une
sauvegarde n'est pas une permission (`scripts/test-verdict-port.ts`).

## 5. Vérifier

- **Aucune batterie entière sans son « oui » explicite**, en le prévenant avant ;
  un silence n'est pas un oui. Monter la base et jouer les suites du lot n'en
  demandent pas.
- **Pas de batterie tant qu'un défaut trouvé reste ouvert** (ses règles des 19
  et 21 décembre 2026) : ce que le lot, sa revue ou ses recherches trouvent, le
  même défaut ailleurs compris, se corrige avant, sans lui demander s'il faut le
  corriger ; seul attend un choix qui est le sien. Puis une batterie, puis `main`.
- Pendant une batterie, le dossier est verrouillé (`scripts/garde-batterie.mjs` ;
  `node scripts/verrou-batterie.mjs etat` en cas de doute), et rien ne se joue à
  la main à côté : une suite base vide la base.
- Un script qui lance Chromium appelle `cheminDuNavigateur()`
  (`scripts/_navigateur.mjs`), jamais un chemin à lui.
- Chaque session a son atelier (port, base, coin de Redis :
  `scripts/_atelier.ts`) : jamais le port ou la base forcés à la main.
- Un rouge connu se rejoue seul (`npm run test:e2e -- --seulement "a,b"`,
  `npx tsx scripts/verifier-ce-qui-a-bouge.ts`), jamais toute la batterie. Un
  rouge redevenu vert se rejoue deux fois avant d'y croire.
- Un chemin public par jeton (devis, facture, PDF) s'éprouve aussi par une suite
  base sous `atlas_app` : les suites navigateur traversent la RLS.
- Un contrôle doit savoir échouer (le voir rouge sur l'état dégradé), accuser
  le bon coupable, et refuser de conclure sur une mesure de zéro.
- Migrer toujours sous le rôle propriétaire
  (`DATABASE_URL="$DATABASE_ADMIN_URL" npm run db:migrate`), jamais sous
  `postgres`.

## 5 bis. Un contrôle fixe la règle, pas le libellé

Viser un identifiant, une adresse, un compte en base. Quand un libellé qu'il a
fait retirer fait rougir une suite, on adapte la suite, on ne remet pas le
libellé.

## 5 ter. Chercher avant de dire « impossible »

Chercher qui, dans le dépôt, fait déjà quelque chose d'approchant. Dans les deux
sens : ne pas déclarer impossible ce qu'on n'a pas cherché, ni absent ce qu'on
n'a pas regardé.

## 5 quater. Éprouver son geste, par la porte d'entrée

Un contrôle part d'où il part, lui (une phrase dite, un bouton touché), pas de
la fonction qu'on vient d'écrire.

## 6. Git

- La branche : celle que la conversation désigne. Messages de commit en
  français, qui disent pourquoi.
- La session décide de ce qui est utile, et dit ses refus. Ce qui est
  irréversible ou sort du code (une autre branche, une pull request, effacer
  des données) se demande à lui.
- **Sa permission du 21 octobre 2026** : contrôle de son niveau vert et
  garde-fou d'accord, on pousse sur `main` sans lui redemander. Un rouge que le
  garde-fou refuse : on ne pousse pas, et on le lui dit.
- **Rien n'est livré tant que ce n'est pas sur `main`** : son espace ne suit
  que `main`. Ce qu'il sert : l'écran Réglages (la version servie) et la ligne
  « Branche suivie » de sa fiche.
- **Une tâche, un lot isolé** : parti de `origin/main`, mesuré sur son seul
  diff, poussé depuis son dossier (`git -C <dossier> push origin HEAD:main`),
  ses dépendances liées fichier à fichier (`cp -al`). Exception : trois à cinq
  corrections d'un même sujet se groupent en une vague, une seule batterie.
- **Plusieurs sessions écrivent sur `main`** : jamais de poussée forcée ;
  `git fetch origin main` et refusionner juste avant de pousser, puis pousser
  dans la minute ; ne jamais fusionner la branche d'une autre session.
- Avant d'ouvrir un lot, regarder les autres branches
  (`git branch -r --sort=-committerdate`) ; prendre un numéro de migration
  au-dessus de ceux de `main` et des branches actives.
- `ARCHITECTURE.md` : un paragraphe neuf s'ajoute à la fin ; à la fusion,
  renuméroter le sien, garder la place de `main`, relire chaque renvoi touché.
- On ne tue jamais par motif (`pkill`, `killall`) : on regarde (`pgrep -af`),
  on vise son propre processus par son numéro.
