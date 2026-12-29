# Les conditions générales disent Cause, leur version 7, et un retour qui mène quelque part

28 décembre 2026. Ta demande de corriger la page des conditions générales par une version nouvelle.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| « ATLAS » en tête | **corrigé** : « CAUSE », comme la page de confidentialité | le vieux nom | `appli/conditions-utilisation.html:127`, son double dans `public/` |
| « l'éditeur n'existe pas encore » dans le bandeau | **corrigé** : la raison est partie, « Trois raisons » devient « Deux raisons » ; les deux autres restent, elles sont vraies (le contrat de sous-traitance est en [À COMPLÉTER], la purge ne tourne pas) | la ligne de l'éditeur | `appli/conditions-utilisation.html:138` (la ligne retirée suivait) |
| le pied vers `essais.html` | **corrigé** : « Retour » vers `./`, en tête et au pied, comme la page de confidentialité | le lien vers les maquettes | `appli/conditions-utilisation.html:125`, `:478` |
| le numéro et la date | **corrigé** : « Version 7, brouillon du 15 décembre 2026 », en tête et au pied ; la page disait « Version 0.1, brouillon du 8 septembre 2026 » pendant que la porte faisait accepter la version 7 | la date de septembre | `versions.ts:1938` (le 15 décembre, la ligne de l’hébergeur) |
| une version nouvelle | **refusée, et c'est le point à retenir** : les trois défauts sont dans l'en-tête, le bandeau et le pied, que `texteDeLaPage` retire avant de fabriquer une version (« des aides de lecture »). Le texte accepté ne change pas d'un caractère : la page dit mot pour mot la version 7. Une version 8 identique ferait réaccepter à chacun le même texte, et partir un e-mail de préavis pour un changement qui n'existe pas | rien : aucune version n'est posée | `scripts/_texte-page-legale.ts:19` |
| ce qui laissait passer l'écart | **corrigé à la racine** : `generer-version-cgu.ts` (devenu `generer-version-legale.ts` le 29 décembre 2026, quand la politique de confidentialité l'a rejoint) disait que `test-pages-legales-uniques` refuse tout écart avec la version ; il ne comparait que `appli/` et `public/`. Il compare maintenant le texte de la page à la dernière version, le numéro annoncé à celui qu'on fait accepter, et chaque lien à une page servie | la phrase fausse de `generer-version-cgu.ts` | `scripts/test-pages-legales-uniques.ts` |
| le vieux nom, que rien ne voyait | **corrigé à la racine** : `test-nom-cause` ne lisait que `src/` ; il lit aussi les pages de `public/`, que la porte sert | | `scripts/test-nom-cause.ts` |

## Ce qui a été fait autrement, et pourquoi

- **Pas de version 8.** Tu as écrit : *« C'est un texte accepté : une version publiée ne change jamais »*. C'est vrai du texte qu'on accepte, et il ne change pas : `texteDeLaPage(page)` rend exactement `VERSIONS_DOCUMENTS` cgu 7 (comparé avant et après, `===` vrai). La session précédente l'avait cru dans le texte accepté (`docs/lot-confidentialite-destinataires.md`) ; c'était faux, et ce document le corrige. Si tu veux tout de même une version 8, c'est une commande, mais elle ne changerait que son numéro.
- **La lecture de la page part dans un module** (`scripts/_texte-page-legale.ts`) : `generer-version-cgu.ts` (aujourd'hui `generer-version-legale.ts`) est un script d'entrée, qui ne s'importe pas (`test-scripts-entree-non-importes.ts`), et le contrôle doit lire la page par la même règle que celle qui fabrique une version.
- **La batterie entière n'est pas jouée** : le lot est de niveau 2 (`npm run niveau`), son contrôle est `npm run verifier:avant-fusion` et six suites navigateur.

## La demande

> 2. Après, dans un lot à part : corrige mes conditions générales par une version nouvelle.
>    - La page appli/conditions-utilisation.html (et son double dans public/) a trois défauts. Elle dit « ATLAS » en tête (ligne 125). Elle dit « l'éditeur n'existe pas encore » dans son bandeau (ligne 138), alors que son article 1 le nomme. Et son pied renvoie à essais.html (ligne 477), que l'appli ne sert pas.
>    - C'est un texte accepté : une version publiée ne change jamais.
>    - Lis d'abord scripts/generer-version-cgu.ts, la dernière version cgu de src/server/documents-legaux/versions.ts (ligne 1950) et src/server/repositories/preavis-documents.ts.
>    - Corrige la page sur le modèle de appli/confidentialite.html : le nom Cause, un retour ./ en tête et au pied, le numéro et la date de version. Puis pose la version neuve par le script.
>    - Vérifie qu'elle est présentée à la connexion et acceptée par un geste : test-acceptation-documents, test-documents-legaux sur une base montée, test-porte-bienvenue, test-pages-legales-uniques.
>    - Comme tout lot : son document de retour, sa revue indépendante, puis la batterie et main.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot (code) | `git diff --name-only origin/main...HEAD` | 6 |
| écrans atteints | `npm run niveau` | 1 (`/bienvenue`) |
| pages que l'appli sert hors de `src/` | `ls public/*.html` | 2 |
| liens de la page des conditions, hors ancres | `grep -o 'href="[^"]*"' public/conditions-utilisation.html \| grep -v 'href="#'` | 7 (`./` deux fois, `confidentialite.html` cinq fois) |
| versions cgu déclarées | `grep -c 'type: "cgu"' src/server/documents-legaux/versions.ts` | 7, la dernière est la 7 |
| pages de `public/` qui disent encore Atlas | `grep -lw "ATLAS\|Atlas" public/*.html` | 0 (1 avant) |
| ce qui lit la page par `texteDeLaPage` | `git grep -ln texteDeLaPage` | 3 : le module, le script, le contrôle |
| ce qui emploie la page | `git grep -n "conditions-utilisation" -- 'src/*' 'scripts/*'` | 4 hors du lot : `bienvenue/page.tsx:100`, `test-porte-bienvenue.ts`, `test-essai-avec-carte.ts`, `capture-documents-legaux.mts` |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| l'en-tête, le bandeau et le pied de la page | `grep -lw "ATLAS\|Atlas" public/*.html` : 0 ; `grep -rn "essais.html" public/` : 0 ; `grep -rln "Version 0\.1" public/ appli/*.html` : 0 | `npm run niveau` : 1 écran (`/bienvenue`, qui y renvoie) | `test-pages-legales-uniques.ts`, `test-porte-bienvenue.ts` 8 sur 8, `test-essai-avec-carte.ts`, `test-garde-tirets.ts`, `test-toujours-un-retour.ts`, `test-aucune-fleche.ts` : verts ; la page regardée à 390 px, claire et sombre, sans débord ; ses deux « Retour » et son lien de confidentialité touchés : 200 |
| le texte accepté | `npx tsx scripts/generer-version-cgu.ts --ecrire <f>` (aujourd'hui `npx tsx scripts/generer-version-legale.ts conditions-utilisation --ecrire <f>`) puis comparé à la version 7 : identique | `git grep -n "documentsEnVigueur\|VERSIONS_DOCUMENTS" -- src` : la porte, le préavis, l'acceptation | `test-acceptation-documents.ts` 17 cas, `test-documents-legaux.ts` 12 sur 12 sur une base montée ; `npm run test:e2e -- --seulement "creer-son-compte,marche-arriere,garde-des-pages,accueil-vide-porte,session-perimee"` : 5 sur 5 |
| `texteDeLaPage` déplacée | `git grep -n "export function texteDeLaPage"` : 1 | `git grep -ln texteDeLaPage` : 3 | `npx tsx scripts/generer-version-cgu.ts` : 19 articles, 1 case à compléter, comme avant ; `test-scripts-entree-non-importes.ts`, `test-pas-de-code-mort.ts`, `test-pas-de-doublon.ts` : verts |
| `test-pages-legales-uniques` compare à la version | `git grep -ln "pages-legales-uniques" -- scripts` : le contrôle, et `generer-version-cgu.ts` qui le cite | `ls scripts/test-*.ts`, lu par la batterie | `npx tsx scripts/test-pages-legales-uniques.ts` **sait échouer** : sur l’ancienne page, rouge deux fois (« annonce 0.1, 0.1 », « renvoie à essais.html ») ; un mot changé dans l'article 19, rouge avec sa ligne ; la page neuve, vert |
| `test-nom-cause` lit `public/` | `ls public/*.html` : 2 | `ls scripts/test-*.ts`, lu par la batterie | `npx tsx scripts/test-nom-cause.ts` **sait échouer** : sur l’ancienne page, rouge sur `public/conditions-utilisation.html:125` ; la page neuve, vert (330 893 lignes lues) |

## La revue indépendante

Jouée une fois (skill `revue-des-oublis`), sur le diff et les trois premières sections. Sept trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ta demande phrase par phrase, et `git diff f3abf58 -- src/server/documents-legaux/versions.ts` | 1. « pose la version neuve par le script » n'est pas tenu : `versions.ts` n'a pas bougé | écarté, c'est le choix exposé plus haut : `texteDeLaPage(page) === cgu 7` (`test-pages-legales-uniques.ts`, « dit mot pour mot la version 7 ») ; une version 8 ne changerait que son numéro. Il te revient de la vouloir malgré tout |
| la mémoire du dépôt, `git diff f3abf58 --stat` | 2. `TODO.md:1310` gardait ouverte la tâche que ce lot règle | vrai, `sed -n 1310p TODO.md` : barrée ; la ligne 22 aussi, et `docs/lot-confidentialite-destinataires.md` (lignes 49 et 145), qui portait la fausse prémisse |
| la mémoire du dépôt, `git diff f3abf58 --stat -- CHANGELOG.md` | 3. aucune entrée dans `CHANGELOG.md` | vrai, la commande ne rendait rien : ajoutée sous `## 2026-12-28` (`sed -n 11p CHANGELOG.md`) |
| la mémoire du dépôt, `git status --porcelain` et `ls docs/lot-conditions-version-7.*` | 4. le document n'était ni commité ni mis en page | vrai, la revue passe avant le commit : commité avec sa page (`ls docs/lot-conditions-version-7.*` : `.md` et `.html`) |
| les écrans atteints (`npm run niveau`) | 5. les six suites navigateur exigées par le niveau n'étaient pas jouées | vrai : `npm run test:e2e -- --seulement "mot-de-passe-au-relancement,pages-publiques-sans-navigation,porte-plein-ecran,se-deconnecter,sur-ordinateur,voir-un-ecran"` : 6 sur 6 |
| les règles de `CLAUDE.md` (commentaires qui disent pourquoi), `sed -n 52,60p scripts/test-pages-legales-uniques.ts` | 6. le commentaire de l'assertion « mesure de zéro » séparé d'elle par le bloc neuf | vrai, `sed -n 52,60p scripts/test-pages-legales-uniques.ts` : remis au-dessus de son assertion |
| les règles de `CLAUDE.md`, `sed -n 20,27p;140,148p scripts/test-pages-legales-uniques.ts` | 7. l'en-tête du contrôle et son message final ne disaient que la copie entre `appli/` et `public/` | vrai, lu à `scripts/test-pages-legales-uniques.ts:28` et `:151` : l’en-tête nomme les trois contrôles neufs, le message donne le remède de chacun |
| ce qu'elle n'a pas pu vérifier | que `sansCommentaires` ignore un commentaire HTML ; que le texte de la page neuve soit celui de la version 7 ; que les suites du niveau aient tourné | lu et joué : l'assertion `<!-- Atlas, hier -->` de `test-nom-cause.ts` passe (vert) ; `test-pages-legales-uniques.ts` dit « mot pour mot la version 7 » ; les six suites, 6 sur 6 |

## La mesure

- trouvé par la revue : 7
- trouvé par le patron après livraison : 0

| Contrôle | Résultat |
|---|---|
| le texte accepté | identique à la version 7, avant et après |
| suites que tu as nommées | `test-acceptation-documents.ts` 17 cas, `test-documents-legaux.ts` 12 sur 12 (base montée), `test-porte-bienvenue.ts` 8 sur 8, `test-pages-legales-uniques.ts` vert |
| suites navigateur | 5 sur 5 (la porte, la création de compte et son acceptation) ; les six du niveau, 6 sur 6 |
| types | `npx tsc --noEmit` : code 0 |
| contrôle du niveau 2 | `npm run verifier:avant-fusion` : types, lint, mémoire du dépôt verts ; suites du dépôt 800 sur 800 ; écrans atteints 6 sur 6 : « Niveau 2 au vert » |

## Ce qui reste ouvert

| | Qui |
|---|---|
| une version 8, si tu la veux malgré tout : elle ne changerait que le numéro | toi |
| le bandeau garde « Brouillon, à faire relire par un juriste » : le contrat de sous-traitance et la purge planifiée manquent toujours (`docs/A-FAIRE.md` point 2) | un juriste, puis toi |
