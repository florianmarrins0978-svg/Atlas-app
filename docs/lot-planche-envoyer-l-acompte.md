# Envoyer la facture d’acompte : Aujourd’hui, A ou B (30 décembre 2026)

## La demande

Son constat, en jouant « Chantier fini, le chemin complet », capture de sa
facture à l’appui :

> Là, si je clique sur envoyer la facture, ça envoie pas la facture d'acompte.
> Il faut absolument que je clique sur ce que tu m'as encadré.

Ma proposition : A, dès « Virement », sa facture d’acompte s’ouvre toute seule,
avec un seul bouton « Envoyer la facture d’acompte » ; B, il reste sur la
facture des travaux, et un bouton « Envoyer la facture d’acompte » apparaît sous
la ligne de l’acompte ; avec A ou B, l’envoi en un appui au lieu de deux. Sa
réponse, mot pour mot :

> Oui, fais-moi la planche A et B avec les vrais écrans.

## Ce qui est livré

`appli/soignee/envoyer-la-facture-d-acompte.html`, une planche qui se joue, en
18 pas, sur les vrais écrans figés par `appli/scripts/chantier-fini/figer.mts`
(le code de `src/` n’a pas bougé depuis ce figeage :
`git diff --stat 4b554e08a origin/main -- src drizzle` ne rend rien). Les trois
chemins partent de sa facture ouverte, en brouillon : « Facture d’acompte », 700,
Virement.

| Chemin | Ce qu’il montre |
|---|---|
| Aujourd’hui | Sa facture d’acompte ne s’ouvre que par son numéro, sous « Acompte » ; puis « Envoyer la facture d’acompte au client », qui ne fait que préparer le message, puis « Lui envoyer par SMS ». Sur sa facture, « Envoyer en PDF » et le bouton vert disent ce qu’ils feraient : arrêter la facture des travaux, 2 300 € à payer, et dire le chantier fini |
| A : elle s’ouvre | Dès Virement, sa pièce s’ouvre ; « Envoyer la facture d’acompte » part d’un appui. « Par e-mail » et « Par WhatsApp » changent le bouton, comme aujourd’hui. La flèche de sa pièce ramène à sa facture des travaux, où le numéro la rouvre |
| B : sous l’acompte | Il reste sur sa facture ; sous la ligne de l’acompte, « Envoyer la facture d’acompte », un appui, par le canal choisi en bas de sa facture. « Envoyer en PDF » et le bouton vert restent ceux de la facture des travaux |

Le bandeau du haut nomme le bouton à toucher, cerclé ; tout autre bouton redit
lequel ; « Retour » est sur chaque pas, le premier compris. Seuls les deux
boutons proposés sont posés à la main ; les montants sont lus sur sa facture au
figeage. Rien de l’appli n’est codé.

Le reste du lot :

- `scripts/planche-figee/chemin.mjs` (neuf) : la mécanique d’une planche qui se
  joue (bandeau, cercle, rappel, « Retour » par la pile des pas vus, la vérif
  que chaque `data-va` nomme un pas), sortie de
  `appli/scripts/chantier-fini/chemin.mjs`, où elle était écrite pour une seule
  planche ; avec `avec`, `pour`, `FIN` et `figeLu`.
- `appli/scripts/chantier-fini/gestes-de-l-acompte.mjs` (neuf) : les gestes de
  la facture d’acompte, communs aux deux planches de ce figeage.
- `appli/soignee/chantier-fini-chemin.html`, recomposée sur le moteur :
  identique, sauf « Retour » au premier pas (trouvaille 7) et le script de la
  pile qui le fait parler.
- `appli/scripts/chantier-fini/figer.mts` : son en-tête nomme la troisième
  planche et les six écrans qu’elle prend.
- `appli/essais.html`, `CHANGELOG.md`, `TODO.md` ; deux renvois de
  `docs/lot-planche-chantier-fini-chemin.md` vers le moteur, et sa page.

## Ce que la planche a trouvé

1. **Deux boutons, pas un, arrêtent la facture des travaux en plein chantier.**
   « Envoyer en PDF » (`FactureClient.tsx:1318-1320`, `avant={enPdf ? () =>
   arreterAvantLePdf("pdf") …}`) appelle `emettreFactureAction(…, geste ===
   "pdf")` (`FactureClient.tsx:593`), qui passe `enPdf` à `emettreFacture`
   (`src/app/chantiers/[id]/facture/actions.ts:164`), qui dit le chantier fini
   (`src/server/repositories/factures.ts:2995`). Il est plus haut que le vert,
   plus près de la ligne de l’acompte. `enPdf` vaut vrai pour toute facture non
   partie d’un client qui n’est ni public ni à l’Urssaf
   (`FactureClient.tsx:806`).
2. **L’appui unique existe déjà**, pour l’exemplaire acquitté : « L'exemplaire
   acquitté part dans le même appui » (`TransmettreLaFacture.tsx:244-252`,
   `if (pret && acquittee && destinataire)`). A et B l’étendent ; ils n’ont pas
   à écrire un second chemin d’envoi.
3. **Une seconde porte, au planning, pour un client professionnel ou public** :
   `ouvrir-la-facture-d-acompte` (`src/app/planning/AcomptesDuChantier.tsx:183-190`),
   montrée si `veutSaFactureDAcompte(client)`
   (`src/server/repositories/paiements-facture.ts:1534`,
   `src/lib/facture-d-acompte.ts:29`), donc pas pour Mme Garnier, particulière.
   Le choix de A ou B devra valoir là aussi.

## Ce que la correction a supprimé

- Dans `appli/scripts/chantier-fini/chemin.mjs` : son `STYLE`, son
  `SCRIPT_RETOUR`, sa boucle de retouche et ses aides `avec`, `pour`, `FIN`,
  `lire`, qui vivent désormais dans le moteur ; ses six sélecteurs de l’acompte
  et sa phrase de messagerie, désormais dans `gestes-de-l-acompte.mjs`.
- Dans le moteur, la règle « le premier pas n’a pas de Retour » (`if (i > 0)`,
  deux fois), qui laissait sans retour un pas où l’on revient par
  « Recommencer ».
- Dans la nouvelle planche, la phrase « Sa facture d’acompte est faite, et
  s’ouvre aussitôt » sur Virement, qui cachait le bouton à toucher de A ; et le
  renvoi de sa flèche à la feuille encore ouverte.

## Fait autrement, ou écarté

- **Pas de nouveau figeage** : les six écrans dont elle a besoin sont ceux de
  `figer.mts`, figés sur `4b554e08a`, et `src/` est le même sur `823795212`.
- **B prend le bouton de l’appli** (« Facture d’acompte », `PastilleAjout`)
  cloné, à l’encre plutôt qu’à l’or, pour ne pas le confondre avec lui ; aucune
  couleur neuve.
- **« Retour » du bandeau remonte d’un pas de la planche** ; la flèche de
  l’écran fait ce que fait l’appli. Dans A, l’un ramène à Virement, l’autre à
  sa facture des travaux.
- **Les pièges ne parlent que sur la facture où l’acompte est fait** (j4,
  a-facture, b4, b-fin) : avant, sur les écrans qui mènent à Virement, ces deux
  boutons redisent le bouton à toucher.
- **Écarté : changer le bouton vert ou « Envoyer en PDF »**. Envoyer la facture
  termine le chantier par sa 2 du 28 décembre ; la demande porte sur l’envoi de
  la facture d’acompte.

## Les inventaires

Chaque commande rejouée dans le dossier du lot, parti de `origin/main`
`823795212`.

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --cached --name-only origin/main` | 16 : la planche neuve et ses deux scripts (`acompte-envoi/chemin.mjs`, `gestes.txt`), le moteur (`scripts/planche-figee/chemin.mjs`), les gestes communs (`gestes-de-l-acompte.mjs`), `chantier-fini/chemin.mjs`, `figer.mts`, `gestes-chemin.txt`, `chantier-fini-chemin.html` recomposée, `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, le document du lot précédent et sa page, ce document et sa page |
| pas de la planche | `grep -o 'data-planche="[a-z0-9-]*"' appli/soignee/envoyer-la-facture-d-acompte.html` | 18, tous distincts |
| boutons à toucher, cerclés | `grep -o chemin-cible appli/soignee/envoyer-la-facture-d-acompte.html` | 17 : 15 pas qui ont une cible (tous sauf les trois fins) et deux règles de la feuille de style |
| « Retour » | `grep -o 'data-retour=""' appli/soignee/envoyer-la-facture-d-acompte.html` | 40 : 18 dans le bandeau (`grep -o 'class="chemin-retour" data-retour=""'`), 22 retours de l’écran |
| boutons posés à la main | `grep -o 'data-chemin="envoyer-l-acompte"' appli/soignee/envoyer-la-facture-d-acompte.html` | 4 : a4, a-fin, b4, b-fin |
| boutons qui arrêtent la facture des travaux, et qui le disent | `grep -oE 'data-atlas="(envoyer-la-facture\|telecharger-facture)"' appli/soignee/envoyer-la-facture-d-acompte.html` | 26, dont 8 le disent (`data-dit="Ce bouton`) : les deux, sur les quatre pas où l’acompte est fait |
| gestes joués | `wc -l appli/scripts/acompte-envoi/gestes.txt` | 58 : chacun sur le pas attendu ; 16 « Retour » (12 du bandeau, dont celui du premier pas, 3 flèches, 1 « Refermer ») ; les 9 choix et les 3 boutons du haut ; 10 touchers hors cible, qui disent le piège ou redisent le bouton |
| planches sur le moteur du chemin | `git grep -l "planche-figee/chemin.mjs" -- appli/scripts` | 2 : les deux de ce figeage |
| copies de la mécanique hors du moteur | `git grep -l -e "chemin-barre" -e "SCRIPT_RETOUR" -- appli/scripts scripts` | 1 : le moteur lui même |
| copies de `avec`, `pour`, `FIN` du chemin | `git grep -n -e 'const pour = ' -e 'const FIN = ' -e 'const avec = ' -- appli/scripts` | 0 du chemin : les 4 `const avec` trouvés sont d’autres calculs (`exemple.ts:125`, `facture-acompte-a-cocher/composer.mjs:196`, `logo-a-sa-place/composer.mjs:120` et `:789`) |
| repères de l’acompte écrits hors de `gestes-de-l-acompte.mjs` | `git grep -n -e 'faire-une-facture-d-acompte"' -e 'Montant reçu"' -e 'data-moyen="virement"' -e 'facture-d-acompte-du-reglement"' -- appli/scripts/chantier-fini/chemin.mjs appli/scripts/acompte-envoi/chemin.mjs` | 0 (2 avant, dans la pose de B) |
| qui lit `gestes-de-l-acompte.mjs` | `git grep -l "gestes-de-l-acompte.mjs" -- appli/scripts` | 3 : les deux planches et l’en-tête de `figer.mts` |
| composeurs sur `composer.mjs`, que le moteur appelle | `git grep -l "planche-figee/composer.mjs" -- appli/scripts` | 88, inchangés : `composer.mjs` n’est pas touché |

Le parcours, tel quel :

```bash
mapfile -t G < appli/scripts/acompte-envoi/gestes.txt
node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/envoyer-la-facture-d-acompte.html" /tmp/parcours "${G[@]}"
```

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la planche neuve, `acompte-envoi/chemin.mjs`, `gestes.txt` | `git grep -n "envoyer-la-facture\"\|telecharger-facture\"" -- appli/scripts/acompte-envoi` : les deux pièges nommés | `grep -c "soignee/envoyer-la-facture-d-acompte.html" appli/essais.html` : 1 lien | `node scripts/planche-figee/parcourir.mjs` sur `gestes.txt` : 58 gestes sur le pas attendu, « gestes sans mot ni réponse : 0 », « erreurs : aucune » ; les captures regardées (le piège du PDF, A et sa flèche, B et son canal, les fins) |
| le moteur `scripts/planche-figee/chemin.mjs`, « Retour » au premier pas compris | `git grep -l -e "chemin-barre" -e "SCRIPT_RETOUR" -- appli/scripts scripts` : le moteur seul | `git grep -l "planche-figee/chemin.mjs" -- appli/scripts` : les deux planches | `node appli/scripts/chantier-fini/chemin.mjs` : ne change que « Retour » au premier pas et le script de la pile (diff relu) ; `node scripts/planche-figee/parcourir.mjs` sur `gestes-chemin.txt`, 50 gestes, le premier « Retour » compris : 0 muet, 0 erreur |
| `chantier-fini/chemin.mjs` sur le moteur et sur `gestes-de-l-acompte.mjs` | `git grep -n -e 'const pour = ' -e 'const FIN = ' -e 'const avec = ' -- appli/scripts` : aucune copie du chemin | `git grep -l "chantier-fini/chemin.mjs"` : lui même et le document de son lot | sa recomposition, juste avant le « Retour » du premier pas : `cmp` identique à la planche publiée ; puis le parcours ci dessus |
| `gestes-de-l-acompte.mjs` | `git grep -n -e 'faire-une-facture-d-acompte"' -e 'Montant reçu"' -e 'data-moyen="virement"' -e 'facture-d-acompte-du-reglement"' -- appli/scripts/chantier-fini/chemin.mjs appli/scripts/acompte-envoi/chemin.mjs` : 0 | `git grep -l "gestes-de-l-acompte.mjs" -- appli/scripts` : 3 | les deux parcours ci dessus ; la nouvelle planche, repères passés par les données, `cmp` identique à sa composition d’avant |
| l’en-tête de `figer.mts` | `npx tsc --noEmit` (`**/*.mts`) | `git grep -l "figer.mts" -- appli/scripts/chantier-fini appli/scripts/acompte-envoi` : 5 : les composeurs des trois planches (`composer.mjs`, les deux `chemin.mjs`), qui lisent son dossier, les gestes communs, qui le nomment, et lui même | `npx tsc --noEmit` : 0 erreur |
| `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, les deux renvois du document précédent | `git grep -n "SCRIPT_RETOUR" -- docs` : les deux, réécrits | `node scripts/verifier-memoire.mjs` lit les renvois ; `pages.yml` publie `appli/` | `npx tsx scripts/test-aucun-tiret.ts`, `test-aucune-fleche.ts`, `test-toujours-un-retour.ts`, `test-nom-cause.ts`, `test-une-seule-recherche.ts`, `test-assembler-site.ts`, `test-pages-servies-reprise.ts`, `test-todo-sans-titre-menteur.ts`, `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts`, `test-pas-de-pansement.ts`, `test-chartes-lisibles.ts` : 12 verts |

## Les chiffres

- `npm run niveau` : niveau 2 (l’outillage), `npm run verifier:avant-fusion`
  exigé.
- `npx tsc --noEmit` : 0 erreur.
- Les 12 contrôles du dépôt ci dessus : 12 verts.
- Le parcours de la planche neuve : 58 gestes sur 58 ; celui du chemin
  complet : 50 sur 50.
- `npm run verifier:avant-fusion`, sur le commit du lot, `main` `823795212` sous lui : 823 suites sur 823, « Niveau 2 au vert ».

## La revue indépendante

Le skill `revue-des-oublis`, sur le diff indexé, avant ce document : 11
trouvailles, chacune relue dans le code.

| Ce qu’elle a cherché | Ce qu’elle a trouvé | Décision |
|---|---|---|
| les boutons de sa facture qui l’arrêtent, par `sed -n 585,595p "src/app/chantiers/[id]/facture/FactureClient.tsx"` | 1. « Envoyer en PDF » arrête aussi la facture des travaux, et la planche n’en disait rien | **corrigé** : relu à `FactureClient.tsx:593`, `actions.ts:164`, `factures.ts:2995` ; dit sur j4, a-facture, b4 et b-fin (`PIEGES`, `appli/scripts/acompte-envoi/chemin.mjs`) ; joué par `gestes.txt` |
| la flèche de sa pièce, par `grep -o '<a [^>]*aria-label="Retour"[^>]*' appli/soignee/envoyer-la-facture-d-acompte.html` | 2. dans A, elle menait à la feuille encore ouverte, un état qui n’existe plus | **corrigé** : elle mène au pas `a-facture` (`acompte-faite`), comme l’appli ; joué : `[aria-label="Retour"]=>a-facture`, deux fois |
| les autres canaux, par `grep` de `data-bascule-canal` et `envoi-canal` dans la planche | 3. l’appui unique n’était montré que pour le SMS | **corrigé** : relu à `TransmettreLaFacture.tsx:440-447` (`basculer`) ; dans A, « Par e-mail » et « Par WhatsApp » disent qu’ils changent le bouton ; dans B, les canaux de sa facture disent qu’ils valent pour le bouton sous l’acompte ; joués |
| les copies entre les deux composeurs, par `git grep -n "const pour = \|const FIN = \|const avec = " -- appli/scripts` | 4. `avec`, `pour`, `FIN`, `lire` et les gestes de l’acompte recopiés | **corrigé** : les aides dans le moteur, les gestes dans `gestes-de-l-acompte.mjs` ; `git grep` rend 0 copie du chemin et 0 repère de l’acompte hors du module |
| la règle d’un appui, par `sed -n 239,260p "src/app/chantiers/[id]/facture/TransmettreLaFacture.tsx"` | 5. l’appui unique existe pour l’acquittée, ni le TODO ni le script ne le nommaient | **corrigé** : relu à `TransmettreLaFacture.tsx:244-252` ; nommé dans `TODO.md` (à étendre) et dans l’en-tête de `acompte-envoi/chemin.mjs` |
| les portes de sa pièce, par `git grep -n "facture/acompte/" -- src` | 6. une seconde porte au planning ; « ne s’ouvre que par son numéro » était trop large | **corrigé** : relu à `AcomptesDuChantier.tsx:183-190` et `paiements-facture.ts:1534` (pour un client professionnel ou public seulement) ; « sur sa facture » dans les quatre textes ; la porte nommée dans `TODO.md` |
| le premier pas, par `grep -o '<a [^>]*aria-label="Retour"[^>]*' appli/soignee/envoyer-la-facture-d-acompte.html` | 7. pas de « Retour » au premier pas, où l’on revient par « Recommencer » ; même défaut dans le chemin complet | **corrigé à la racine** : le moteur (`scripts/planche-figee/chemin.mjs`) le pose sur chaque pas, et dit « Vous êtes au début du chemin. » pile vide ; les deux planches recomposées ; joué : `.chemin-retour=>j1` et `.chemin-retour=>m1` |
| l’en-tête du figeage, par `git grep -n "acompte-envoi" -- appli/scripts/chantier-fini/figer.mts` | 8. il ne nommait pas la troisième planche | **corrigé** : `appli/scripts/chantier-fini/figer.mts:1-8` nomme la planche et ses six écrans |
| les gestes, par `grep -c "planche-etapes\|Recommencer" appli/scripts/acompte-envoi/gestes.txt` | 9. les trois boutons du haut et six des neuf choix n’étaient pas touchés | **corrigé** : `gestes.txt` touche les 3 boutons du haut et les 9 choix (`grep -c "chemin-choix"` : 9, `grep -c "planche-etapes"` : 3), « Retour » rejoué après chacun |
| la mémoire du dépôt, par `node scripts/verifier-memoire.mjs` | 10. deux renvois vers ce document, absent | **corrigé** : ce document ; `node scripts/verifier-memoire.mjs` rejoué après lui |
| le renvoi au script de la pile, par `git grep -n "SCRIPT_RETOUR"` | 11. `docs/lot-planche-chantier-fini-chemin.md:64` et `:184` renvoyaient à un fichier qui ne l’a plus | **corrigé** : les deux renvoient au moteur ; sa page refaite par `node scripts/md-en-page.mjs docs/lot-planche-chantier-fini-chemin.md` |
| ce qu’elle n’a pas pu vérifier | la recomposition à l’octet (Chromium interdit en revue), l’appui unique sur iPhone, l’aspect à 390 px | la recomposition : rejouée ici, `cmp` identique avant le « Retour » du premier pas, puis le diff relu ; l’aspect : les captures du parcours regardées ; l’iPhone : pas vérifiable ICI, la règle de l’acquittée (`TransmettreLaFacture.tsx:247-252`) passe déjà par `window.location.assign` après l’attente |

## Ce qui reste ouvert, et qui le tranche

- **A, B, ou rien** : lui (`TODO.md`).
- **Pour un client professionnel, la porte du planning** suit le même choix :
  la session qui codera, une fois qu’il aura choisi.
- **Si l’appui unique ouvre la messagerie sur son iPhone** : à jouer sur son
  téléphone, une fois codé.

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0
