Ce texte vient de la session Claude qui a fait la vague 1 des doublons (16 et 17 décembre 2026). Il sert à CHAQUE vague suivante, jusqu'à ce que l'inventaire soit vide. Vérifie chaque affirmation dans le code avant d'agir (CLAUDE.md §2 bis) ; ce qui est faux, corrige-le et dis-le.

## Sa demande, dans ses mots

« Je veux du code propre pour chaque élément. » Et le 16 décembre : « qu'il aille me chercher partout dans l'application où il y a des doublons, des rustines, et qu'on corrige ça […] et qu'une fois qu'il les a corrigés, qu'il fasse des tests pour voir si ça n'a pas cassé quelque chose d'autre ailleurs. »

## Où on en est

Tout est sur `main`. Rien à fusionner d'une autre branche.

- Le robinet est fermé : `scripts/test-pas-de-doublon.ts` refuse un nom de fonction exporté deux fois dans `src/` (et une copie locale d'une fonction exportée ailleurs). Sa dette, dans `scripts/_doublons.mjs`, ne peut que baisser. `scripts/garde-doublons.mjs` avertit à l'écriture. CLAUDE.md, la première règle : depuis le 17 décembre, une vague se termine par le skill `revue-des-oublis` et un document `docs/lot-<nom>.md` à cinq sections, dont la poussée sur `main` contrôle la forme (`docs/lot-aucun-oubli.md`).
- **Corrigé** : 7 cas (2 au lot fournisseurs, 5 à la vague 1, argent). Le tableau « Déjà corrigé » de `docs/doublons-et-rustines.md` dit ce que chaque correction a supprimé.
- **Reste** :
  - le compteur : **53 noms exportés en double dans 120 fichiers, 54 copies locales (103 copies)** ;
  - les « dix premiers cas » de `docs/doublons-et-rustines.md`, puis les tableaux par domaine (argent suite, sécurité, dates, textes et imports), puis les 32 homonymes, puis les rustines écrites.
- Les relevés bruts des trois lectures du 16 décembre : `docs/doublons-et-rustines/inventaire-A.md`, `-B.md`, `-C.md`. **`docs/doublons-et-rustines.md` fait foi.** Une ligne « relevé » n'a été lue que par une lecture parallèle ; confronte-la au code avant d'y toucher. Deux de ces lectures se sont déjà trompées.

## Ses décisions, déjà données : ne pas les lui redemander

| | |
|---|---|
| les données existantes | on corrige la cause, on ne migre rien. « Les PDF qui gardent l'ancien montant avec 1 centime de moins, c'est pas grave. Ce qui compte, c'est que les problèmes soient corrigés. » (16 décembre) |
| l'acompte | « 30 % à la signature », jamais « à la commande » (16 décembre, codé) |
| le texte des conditions générales d'origine (« Acompte à la commande », `src/lib/conditions-generales.ts`) | **non**, on n'y touche pas (17 décembre) |
| après que `main` a avancé | « Tu rejoues seulement les modifications. Une petite batterie. » Jamais la batterie entière parce qu'une autre session a fusionné (17 décembre, il a arrêté celle que je relançais) |

## Ta vague : la prochaine, et une seule à la fois

1. Prends les **3 à 5 premières lignes non barrées d'un même domaine**, dans l'ordre du fichier : les dix premiers cas d'abord, l'argent d'abord. La vague 2, c'est donc les cas 1 à 4 (le chiffrage qui ne s'additionne pas, le paiement écrit par `toFixed`, le prix « 1 234,56 » qui devient 0, le ticket « 12/03 » qui vaut 1 203 €), et le 5 s'il tient dans la même vague. Deux sujets sans rapport ne se groupent pas (CLAUDE.md §6).
2. Pour chaque cas, dans cet ordre :
   - **le lire dans le code** ; s'il est faux, barre-le avec la raison ;
   - **un test ROUGE** : les mêmes entrées à toutes les versions (0, vide, « 1 234,56 », « 8 € », le demi-centime, une remise négative, une grande quantité), et l'on note où elles divergent ;
   - **une seule version, pure, dans `src/lib/`** (decimal.js pour l'argent). Tous les appelants s'y branchent, **les autres versions sont SUPPRIMÉES** ;
   - le test passe au **vert** et **reste** ;
   - **SA RÈGLE : chaque correction a son test de vérification que rien n'a cassé ailleurs, AVANT de passer à la correction suivante.** Le test rouge puis vert prouve la règle gardée ; il ne dit rien de ceux qui s'en servaient. Donc, pour chaque correction :
     1. la liste de **tous** ceux qui employaient une version supprimée ou la version gardée : `grep -rln "<le nom>" src/`, plus une recherche du calcul lui-même (le concept, pas seulement le nom) ;
     2. pour chacun, **les suites qui l'éprouvent** : `grep -ln "<le fichier ou la fonction>" scripts/test-*.ts`. Un appelant qu'aucune suite n'éprouve : tu lui en écris une, ou tu le dis noir sur blanc ;
     3. tu les **joues toutes**, plus `tsc`, le lint et les gardes (`test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`) ;
     4. les suites navigateur des écrans de ces appelants (`npm run test:e2e -- --seulement "<motifs>"`) se jouent aussi, contre la base montée, sans lui demander : sa règle du 17 décembre 2026, *« que tu montes une base et que tu me fasses de vrais tests »* (CLAUDE.md, la première règle, point 3). Seule la batterie de fin de vague garde son « oui » ;
     5. dans le document de retour, la section **« Ce que chaque modification peut casser ailleurs »** (CLAUDE.md §2 bis) : correction par correction, le même défaut ailleurs, qui l'emploie, chacun avec sa commande, et les suites jouées avec leur résultat ;
   - la dette de `scripts/_doublons.mjs` baisse du nombre exact de noms disparus ;
   - si un chiffre change sur un document déjà envoyé, c'est accepté (sa décision plus haut), mais dis-le dans le document de retour.
3. Une correction qui ne supprime rien dit pourquoi, dans le commit et dans le document. Une correction qui résiste sort de la vague, elle ne retient pas les autres.
4. À la fin de la vague, avant la batterie, tout ensemble encore une fois : les suites de chaque correction (point 2), et `npm run niveau` pour le niveau. Restent verts : `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `tsc`, le lint, `verifier:memoire`.

## La batterie

- **Son « oui » d'abord**, une ligne pour le demander, puis tu attends, le travail commité sur ta branche (CLAUDE.md §5).
- En tâche suivie (`run_in_background`, sortie vers un fichier), jamais `nohup … &`, jamais par `tail`.
- **Pas entre minuit et une heure à Paris** : `test-dossiers-comptables-e2e` compte ses jours en UTC et y rougit à coup sûr (inscrit dans `TODO.md`). `test-placer-mon-logo-e2e` rougissait parfois : une autre session en a trouvé la cause le 17 décembre (la bibliothèque des PDF lisait mal une petite photo JPEG) et la corrige ; lis son entrée dans `TODO.md` pour savoir si c'est sur `main`.
- Un rouge : `npx tsx scripts/verifier-rouge-prealable.ts` (avec l'environnement de la batterie : `DATABASE_URL` du rôle `postgres`, `REDIS_URL`, `AUTH_SECRET`, `CRON_SECRET`, `LLM_PROVIDER=dev`). Rouge aussi sur `main` : pas le tien.
- Un rouge corrigé, ou `main` qui avance sous ton lot : `npx tsx scripts/verifier-ce-qui-a-bouge.ts`, **jamais** la batterie entière. Depuis le 16 décembre, le garde-fou juge sur la PART du lot dans un fichier, et non sur son seul nom (`ARCHITECTURE.md` §716) : un fichier que `main` a touché ailleurs ne redemande plus la batterie.
- Les écrans touchés se regardent (`npm run voir -- <écran>`).
- Vert et `git push origin HEAD:main` accepté par le garde-fou (il se juge à la poussée) : c'est livré. Ne pas écrire « poussé sur `main` » dans les documents avant que ce soit vrai.

## Ce que tu ne touches pas

Rien hors des cas de ta vague (CLAUDE.md §0, point 5). Ni les noms internes (`data-atlas`, `atlas_*`), ni le texte des conditions générales.

## Ce qu'on lui rend

- `docs/lot-vague-<n>-<domaine>.md` (le nom compte : la poussée sur `main` ne lit que `docs/lot-*.md`) et sa page (`node scripts/md-en-page.mjs`), **envoyé**. Un verdict par cas, le fichier qui le fonde, **ce que la correction a supprimé**, ce qui a été fait autrement, les chiffres de la batterie, ce qui reste, et les cinq sections de CLAUDE.md §2 bis : la demande, les inventaires, ce que chaque modification peut casser ailleurs, la revue indépendante (le skill `revue-des-oublis`, lancé une fois les trois premières écrites), la mesure. Modèles : `docs/vague-1-argent.md` pour le verdict, `docs/lot-aucun-oubli.md` pour les sections.
- `docs/doublons-et-rustines.md` : les lignes barrées avec leur date, le compteur mis à jour.
- À lui, cinq lignes : ce qui est fait, ce qui reste, le compteur avant et après.

Puis, si la vague est sur `main` et qu'il le veut, la suivante, de la même façon. « Plus aucun doublon » se fera en plusieurs vagues ; le compteur dit où on en est.
