# La facture comme le devis : glisser une ligne (17 décembre 2026)

## La demande

> Correction à faire pour la facture, on doit comme pour un devis pouvoir écrire en gras souligner ect le même bandeau que pour le devis, et pouvoir déplacer les cases en restant appuyer dessus, enfaite il faut faire exactement la même chose que pour les devis tout pareil
> Et le liens envoyer par email n'ai pas cliquable photo à l'appuie
> Et tu fais les même règle pas de rustine Correction à la racine, vérification obligatoire dans une base de teste réel et correction à chaque pb et vérification qu'il n'y a pas de casse ailleurs

Sa photo : le courriel « Votre facture F2026-000003 acquittée, Cause », envoyé depuis Outlook pour iOS, lu dans la messagerie de La Poste. L'adresse `https://app.cause.fr/factures/…` y est en noir, coupée au bord droit, et ne se touche pas.

## Le verdict, point par point

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| 1. Le bandeau (gras, souligné…) sur la facture | **Il existe déjà**, sur « Modifier la facture », pour toutes les lignes : les travaux en plus depuis le 9 décembre, les lignes du devis depuis le lot du 17 décembre (servi sur app.cause.fr à 21 h 38, avant son courriel). Vu à l'écran ici : une description touchée ouvre le bandeau (Police, taille, G, I, S…), le même que sur le devis. Sur l'écran de la facture qu'on voit avant « Modifier la facture » (les deux s'appellent « Facture »), les lignes sont du texte : il n'y a rien à mettre en forme. **Rien n'a été changé** : la question lui est posée | `TravauxSupplementairesClient.tsx`, `<DescriptionMiseEnForme … fige={false}>` dans `rangee()` ; `DescriptionMiseEnForme.tsx` (le bandeau `data-fs-bandeau`) |
| 2. Déplacer une ligne en restant appuyé | **Fait**, sur « Modifier la facture » : le geste, le dessin et la règle du devis, posés bloc par bloc | ci-dessous |
| 3. Le lien du courriel ne se touche pas | **Cause trouvée, et la racine est déjà décidée** : il a choisi le 20 septembre 2026 que le devis parte de Cause, par Brevo, avec un vrai bouton (`docs/A-FAIRE.md` §16). Le seul blocage écrit était le nom de domaine ; cause.fr est authentifié chez Brevo depuis le 4 décembre (`TODO.md`, « Courriel, fait le 4 décembre 2026 »). C'est le lot suivant : il change ce que fait le bouton « E-mail », donc une planche d'abord (`CLAUDE.md` §3 bis). Rien n'est changé dans ce lot-ci | ci-dessous, « Ce qui reste ouvert » |

### Le glissé : ce qui a été fait

| | |
|---|---|
| la règle | `poserLaLigneSurLaFacture` et `placeSurLaFacture` (`src/lib/glisser-une-ligne.ts`) : la règle du devis (`poserLaLigneGlissee`) appliquée au seul bloc de la ligne. Une ligne du devis reste au devis, à son taux ; un travail en plus (ou toute ligne d'une facture sans devis) va jusque dans l'autre TVA et en prend le taux ; sans TVA, la ligne change de place, jamais de taux |
| la base | `glisserLigneSurLaFacture` (`src/server/repositories/factures.ts`) : relit les lignes, rejoue la même règle, renumérote les rangs ; la garde est celle de tous les gestes de la facture (`factureEncoreEnBrouillon`) |
| l'action | `glisserLigneDeFactureAction` (`src/app/chantiers/[id]/facture/actions.ts`) : le taux relu par `tauxTvaValide`, un refus rendu en mots |
| l'écran | `TravauxSupplementairesClient.tsx` : le crochet du devis (`useGlisserLesLignes`), une fois par bloc (« Le devis », « En plus ») ; la ligne passée dans l'autre TVA s'éclaire (`useArrivee`), comme sur le devis |
| l'état du geste | `useGlisserLesLignes` le porte désormais lui-même (la ligne en main, celle sous le doigt, le recalage après chaque rendu) : l'écran ne dit que `actif` et `onPoser` |
| l'écriture | `ecrituresDuGlisse` (`src/lib/glisser-une-ligne.ts`) : quelle ligne change de rang, et laquelle de taux. Les deux dépôts (devis, facture) l'appellent |
| le dessin | `dessinDuGlisse` (`src/components/atlas/useGlisserLesLignes.ts`) : la place teintée, la carte en l'air, le retour de l'appui. Il vivait dans l'écran du devis ; les deux écrans l'appellent |
| le mode d'emploi | la fiche `facture-ligne-deplacer`, et deux questions qui doivent la trouver |

### Ce que la correction a supprimé

| Supprimé | Pourquoi |
|---|---|
| le dessin de la ligne en l'air écrit dans `DevisCompletClient.tsx` (la place, la carte, son ombre, le retour de l'appui) | recopié sur la facture, il aurait divergé à la première retouche : `dessinDuGlisse` le porte pour les deux |
| le retour « cochée pour un forfait » écrit à la main dans `rangee()` de la facture | c'est le même retour que celui de l'appui : `dessinDuGlisse(…).ligne` |
| l'ordre brut des rangs dans le bloc « Le devis » de l'écran | le papier et l'écran « Facture » rangent ce bloc TVA par TVA (`lignesParBloc`) ; l'éditeur le rangeait autrement, et une ligne glissée se serait posée ailleurs que là où il la voyait |
| la boucle d'écriture après un glissé, écrite dans `lignes-prix.ts` (le devis) | trouvée par la revue : la facture la recopiait. Elle vit dans `ecrituresDuGlisse`, que les deux dépôts appellent |
| les deux états du geste, ses six rappels et son recalage, écrits dans `DevisCompletClient.tsx` | trouvés par la revue : la facture les recopiait. Ils vivent dans le crochet ; l'écran du devis perd aussi son `useLayoutEffect` |
| le numéro lu à voix haute compté TVA par TVA dans le bloc « En plus » | trouvé par la revue : il repartait de 1 à chaque taux (deux « Description du travail supplémentaire 1 »). Les deux blocs comptent par `numeroDansLeBloc` |

Rien d'autre n'avait à partir : le glissé n'existait pas sur la facture, il n'y avait pas d'ancien geste à retirer.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 19 (17 au moment de la revue, plus `lignes-prix.ts` et la page du document, venus avec ses corrections) |
| écrans atteints | `npm run niveau` | 33 |
| écrans qui emploient le crochet du glissé | `grep -rln "useGlisserLesLignes(" src/app` | 2 |
| fichiers qui importent la règle du glissé | `grep -rln "glisser-une-ligne\"" src` | 5 |
| écrans qui éditent des lignes de pièce (le même manque ailleurs) | `grep -rln "ChampsDuDevis\"" src/app \| grep Client` | 2 |
| suites navigateur qui ouvrent « Modifier la facture » | `grep -ln "travaux-supplementaires\|ajouter-travaux-supplementaires" scripts/*-e2e.ts` | 14 |
| suites navigateur qui ouvrent le devis complet | `grep -ln "devis-complet" scripts/*-e2e.ts` | 98 |
| fichiers qui importent le dépôt des factures | `grep -rln "repositories/factures\"" src` | 17 |
| fichiers qui ouvrent la messagerie par `lienTransmission` (le lien du courriel, pour le lot suivant) | `git grep -ln "lienTransmission(" -- src` | 10 (9 écrans et la règle) |
| autres `mailto:` qui portent un lien | `git grep -n "mailto:" -- src` puis lu | 1 : le dossier au comptable (`MesDossiers.tsx:422`). L'autre message au comptable (`dossiers/page.tsx:131`) ne porte pas de lien (`messageAuComptable`, `retour-comptable.ts:73`, lu) |
| lecteurs du rang que le glissé réécrit | `grep -n "lignesFacture.ordre" src/server/repositories/*.ts` | 11, dont l'avoir (`avoirs.ts:90`, `:230`) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `placeSurLaFacture`, `poserLaLigneSurLaFacture` (`glisser-une-ligne.ts`) | `grep -rln "ChampsDuDevis\"" src/app \| grep Client` : 2 éditeurs de lignes, le devis (qui glisse déjà) et la facture | `grep -rln "glisser-une-ligne\"" src` : 5 (le devis, la facture, le crochet, `factures.ts`, `lignes-prix.ts`) | `test-glisser-une-ligne.ts` 21 cas, rouge d'abord (9 cas manquants) puis vert ; `test-ordre-des-lignes-du-devis-db.ts` 3 cas vert |
| `glisserLigneSurLaFacture` (`factures.ts`) | `grep -n "lignesFacture.ordre" src/server/repositories/*.ts` : 11 lectures de l'ordre ; le papier trie par `ordre` (`donneesFacture`), l'avoir aussi : des rangs tous différents après le glissé | `npm run niveau` : 33 écrans ; `grep -rln "repositories/factures\"" src` : 17 | `test-glisser-ligne-facture-db.ts` 10 cas vert, vu rouge en remplaçant la règle par celle du devis seul (1 cas : la ligne du devis passait chez les travaux en plus) ; vert aussi : `test-lier-en-forfait-facture-db` 11, `test-travaux-supplementaires-db` 18, `test-facture-sans-devis-db` 21, `test-ajouts-de-la-facture-db` 8, `test-reprise-du-devis-db` 12, `test-facture-reprend-le-devis-db` 23, `test-remise-facture-db` 5, `test-papier-facture-db` 12, `test-facture-jeton-rls` 6 |
| `glisserLigneDeFactureAction` (`facture/actions.ts`) | `grep -n "exigerFacturation" "src/app/chantiers/[id]/facture/actions.ts"` : chaque action de la facture pose la même garde, celle-ci aussi | `grep -rln "glisserLigneDeFactureAction" src` : l'éditeur seul | `test-glisser-ligne-facture-e2e.ts` (le geste passe par l'action) |
| `dessinDuGlisse` (`useGlisserLesLignes.ts`) et son emploi dans `DevisCompletClient.tsx` | `grep -rn "0 22px 44px -14px" src` : plus qu'une écriture, dans `dessinDuGlisse` | `grep -rln "dessinDuGlisse" src` : 3 (le crochet, le devis, la facture) | `test-glisser-une-ligne-e2e.ts` 8 cas vert (le devis, souris et doigt) ; `test-lier-en-forfait-e2e.ts` (le retour « cochée » du devis) : voir la batterie de rouges ci-dessous |
| l'écran « Modifier la facture » (`TravauxSupplementairesClient.tsx`) | le bloc « Le devis » rangé par TVA comme le papier : `grep -n "lignesParBloc" "src/app/chantiers/[id]/facture/FactureClient.tsx"` | sa page seule ; `grep -ln "travaux-supplementaires\|ajouter-travaux-supplementaires" scripts/*-e2e.ts` : 14 suites | les 14 suites rejouées contre la base montée (chiffres ci-dessous) ; `test-glisser-ligne-facture-e2e.ts` 9 cas vert, vu rouge (8 sur 9) sur l'écran d'avant |
| la fiche `facture-ligne-deplacer` | `grep -n "devis-ligne-changer-tva" scripts/_questions-mode-emploi.ts` : la question du devis trouve toujours la fiche du devis | l'assistant (`src/lib/mode-emploi.ts`) | `test-mode-emploi.ts` 39 cas vert, rouge d'abord (« Aucune question ne vise : facture-ligne-deplacer ») |
| `ecrituresDuGlisse` (`glisser-une-ligne.ts`), appelée par `lignes-prix.ts` et `factures.ts` (revue, trouvaille 8) | `git grep -n 'pose.lignes.entries()' -- src` : plus rien | `grep -rln "ecrituresDuGlisse" src` : 3 (la règle, les deux dépôts) ; le glissé du devis n'a pas de suite base (`grep -ln "glisserLigneDuDevis" scripts/*.ts` : aucune), sa suite navigateur l'écrit et relit au rechargement | `test-glisser-une-ligne.ts` 25 cas, rouge d'abord (4 cas) ; `test-glisser-ligne-facture-db.ts` vert, et rouge (3 cas) quand la règle n'écrit plus le taux ; `test-ordre-des-lignes-du-devis-db` vert ; `test-glisser-une-ligne-e2e.ts` (le devis, rechargé) vert |
| l'état du geste dans `useGlisserLesLignes` (revue, trouvailles 9 et 13) | `grep -n "onSoulever\|onPlacer\|onRelacher" src/app -r` : plus rien dans les écrans | `grep -rln "useGlisserLesLignes" src` : les deux écrans, le crochet, et les deux fiches du mode d'emploi qui citent son appel | `test-glisser-une-ligne-e2e.ts` (devis, souris et doigt) et `test-glisser-ligne-facture-e2e.ts` (facture, souris et doigt) verts ; `test-mode-emploi.ts` 39 cas vert (les preuves des deux fiches tiennent) ; `test-lier-en-forfait-e2e.ts` (le choix d'un forfait désarme le geste) vert |
| `numeroDansLeBloc` et la phrase d'échec du glissé (revue, trouvailles 10 et 12) | `grep -n "rangee(l, " "src/app/chantiers/[id]/facture/travaux-supplementaires/TravauxSupplementairesClient.tsx"` : les deux blocs comptent pareil | les suites qui lisent ces numéros : `grep -ln "travail supplémentaire [0-9]\|de la ligne [0-9]" scripts/*-e2e.ts` (3) | les trois vertes (`test-corriger-la-facture-e2e`, `test-facture-retour-apres-pdf-e2e`, `test-lier-en-forfait-facture-e2e`) |
| garde-fous de la forme | ils lisent tout `src/` (`npx tsx scripts/test-pas-de-doublon.ts`, `npx tsx scripts/test-couches.ts`…) | `npm run niveau` : 33 écrans | vert : `test-couches`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-aucun-tiret`, `test-aucune-fleche`, `test-pas-de-pansement`, `test-chartes-lisibles`, `test-nom-cause`, `test-chiffre-dans-la-case`, `test-une-seule-recherche`, `test-ligne-ouverte-facture`, `test-facture-face-au-devis`, `test-factures` ; `npx tsc --noEmit` et `eslint` sur les fichiers du lot |

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| **lâchée sans avoir bougé, rien ne s'ouvre** | sur le devis, la ligne tenue sans glisser ouvre la feuille « Déplacer cette ligne ». Elle n'existe pas sur la facture, et la porter demandait de sortir cette feuille de l'écran du devis. Le glissé ne fait qu'une partie de ce qu'elle fait : il mène aux TVA déjà ouvertes, la feuille ouvrait aussi une TVA nouvelle (ici, « Ajouter une TVA » l'ouvre avec une ligne neuve, puis la ligne s'y glisse : `ajouterUneLigne(taux)`). Écrit d'abord « le glissé fait ce qu'elle fait » : c'était faux, la revue l'a vu (`DevisCompletClient.tsx`, `deplacerVers(tauxNeuf)`) |
| **un geste par bloc** | une ligne du devis ne devient pas un travail en plus en glissant : le client l'a acceptée, le papier la range dans « Le devis ». Chaque bloc borne la ligne en l'air à lui-même |
| **une ligne du devis ne change pas de TVA** | dans le bloc « Le devis », aucune TVA ne se nomme ni ne se règle ; la ligne y reste à son taux |

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| **Le lien du courriel : le lot suivant, déjà décidé.** Le bouton « E-mail » ouvre sa messagerie par une adresse `mailto:` (`lienTransmission`, `src/lib/message-client.ts:666`) : elle ne porte que du texte. Outlook pour iOS a posé ce texte sans en faire un lien. Le lien est déjà seul sur sa ligne (10 août 2026) ; aucune écriture du message n'y change rien, le constat du 20 septembre le disait déjà (`docs/A-FAIRE.md` §16). Sa décision de ce jour-là : que la pièce parte de Cause, par Brevo, avec un vrai bouton, son nom d'entreprise en expéditeur et les réponses vers son adresse. Bloquée par le nom de domaine, débloquée le 4 décembre (cause.fr authentifié chez Brevo, expéditeur « Cause <contact@cause.fr> » vérifié). J'avais d'abord écrit qu'il fallait la lui redemander, en lisant sa décision du 3 août (`docs/A-FAIRE.md` §5) : c'était faux, la revue l'a vu. Ce lot-là change ce que fait le bouton « E-mail » : une planche d'abord. Il porte aussi les autres messages partis par `mailto:` (inventaire ci-dessus), dont le dossier au comptable, où le lien suit la phrase sans ligne vide (`MesDossiers.tsx:422`, contre la règle du 10 août) | moi, la planche ; lui, son choix sur la planche |
| **Le bandeau sur l'écran « Facture ».** Il est sur « Modifier la facture », vu à l'écran (ci-dessous). S'il le veut aussi sur l'écran d'avant (où les lignes ne se modifient pas), c'est un changement d'écran : une planche d'abord (`CLAUDE.md` §3 bis) | lui |
| la feuille « Déplacer cette ligne » à l'appui long sans glisser, et la TVA nouvelle qu'elle ouvre | lui |
| **une ligne du devis ne change pas de TVA sur la facture**, alors qu'elle en change sur le devis (`placeSurLaFacture`, `glisser-une-ligne.ts`) : le bloc « Le devis » de la facture ne règle aucune TVA. S'il le veut, c'est le taux d'un prix que le client a accepté qui change | lui |
| **l'avoir liste les lignes dans l'ordre brut des rangs** (`avoirs.ts:230`, `AvoirClient.tsx:100`), pas dans celui du papier (`lignesParBloc`). Antérieur au lot : le glissé n'y ajoute rien (il garde les places de chaque bloc et range le sien comme le papier, `poserLaLigneSurLaFacture`), et les suites de l'avoir restent vertes | hors de ce lot, inscrit dans `TODO.md` |

## Les écrans regardés

| Écran | Commande | Ce qui s'y voit |
|---|---|---|
| l'éditeur de la facture (« Modifier la facture », titré « Facture »), une description touchée | `node outils/regarder.mjs /chantiers/<id>/facture/travaux-supplementaires …` (Playwright, 390 px, le compte de démonstration ; il touche la première `[data-fs-zone]` et compte `[data-fs-bandeau]`) | « cases mises en forme : 6 », « bandeau : 1 » ; la capture montre le bandeau du devis en bas (Police, taille, G, I, S) |
| le même éditeur, au repos | `npm run voir -- /chantiers/<id>/facture/travaux-supplementaires --large` | les deux blocs comme avant le lot ; le bloc « Le devis » rangé TVA par TVA |
| l'écran de la facture, avant « Modifier la facture » | `npm run voir -- /chantiers/<id>/facture` | les lignes en texte : rien à y mettre en forme |
| le devis, après que l'état du geste est passé dans le crochet | `npm run voir -- /chantiers/<id>/devis-complet` | l'écran se peint comme avant ; son glissé est joué par `test-glisser-une-ligne-e2e` (vert) |

## Les suites jouées, et la batterie

Toutes contre une base montée ici (PostgreSQL et Redis, `source scripts/monter-base-locale.sh`), sans son « oui » : c'est sa règle du 17 décembre.

| | |
|---|---|
| suites base, sous `atlas_app` | après les corrections de la revue : `test-glisser-une-ligne` 25 cas, `test-glisser-ligne-facture-db` 10, `test-avoirs-db` 9, `test-avoir` 16, `test-ordre-des-lignes-du-devis-db` 3, `test-travaux-supplementaires-db` 18, `test-lier-en-forfait-facture-db` 11 : toutes vertes. Avant la revue, vertes aussi : `test-facture-sans-devis-db` 21, `test-ajouts-de-la-facture-db` 8, `test-reprise-du-devis-db` 12, `test-facture-reprend-le-devis-db` 23, `test-remise-facture-db` 5, `test-papier-facture-db` 12, `test-facture-jeton-rls` 6 |
| suites navigateur, par le lanceur officiel (version bâtie, base amorcée) | `npm run test:e2e -- --seulement "<20 motifs>"` : **20 sur 20 vertes** après la revue (les 14 qui ouvrent l'éditeur de la facture, `test-facture-e2e`, `test-facture-impayee-e2e`, les 3 du devis qui touchent le glissé, l'avoir). Avant la revue, 19 sur 19 |
| un rouge en route, et sa cause | joué d'abord contre un serveur de développement monté à la main, `test-facture-e2e` et `test-facture-impayee-e2e` ont rougi : l'envoi du devis menait à `/export` au lieu de l'accueil. La cause était mon serveur, pas le lot : il n'avait pas `ATLAS_URL_PUBLIQUE`, que le lanceur pose (`run-e2e-tests.ts:438`), et une adresse locale envoie à `/export` (`DevisCompletClient.tsx`, motif `adresse-locale`). Par le lanceur officiel, les deux sont vertes |
| garde-fous | `test-couches`, `test-pas-de-doublon` (dette inchangée : 53), `test-pas-de-code-mort`, `test-aucun-tiret`, `test-aucune-fleche`, `test-pas-de-pansement`, `test-chartes-lisibles`, `test-nom-cause`, `test-chiffre-dans-la-case`, `test-mode-emploi` 39, `verifier:memoire` : verts ; `npx tsc --noEmit` et `eslint` sur les fichiers du lot : propres |
| la batterie | niveau 3 (l'argent, 33 écrans). Son « oui » du 18 décembre (*« Une fois que toutes les corrections ont été faites, testées et approuvées, tu peux lancer la batterie »*) : jouée sur une vague, ce lot et celui de l'encre (`docs/lot-devis-facture-a-l-encre.md`) posés ensemble sur `main` (`ee613e3bc`). Première fois : tout vert sauf les suites navigateur, 256/258. Les deux rouges, rejoués sur `main` (`npx tsx scripts/verifier-rouge-prealable.ts`) : l'un déjà rouge sur `main` (`test-message-sans-autre-date-e2e`, le « 1er », `TODO.md`) ; l'autre, `test-devis-ouvert-suit-la-base-e2e`, une course de la suite elle-même, mesurée sur `main` aussi, et corrigée dans la suite (le détail, avec ses mesures : « Les suites jouées » du document de l'encre). Seconde fois, avec ce correctif : tout vert sauf les suites navigateur, 257/258 ; le seul rouge, `test-message-sans-autre-date-e2e` (le « 1er » : « jusqu'au lundi 1er février 2027 »), rejoué sur `main` (`npx tsx scripts/verifier-rouge-prealable.ts`) : « Aucune régression nouvelle. Même sort des deux côtés ». `test-devis-ouvert-suit-la-base-e2e` (ses quatre cas) et `test-devis-facture-a-l-encre-e2e` verts ; la connexion derrière un proxy verte |

## La revue indépendante

Jouée une fois, sur le lot commité (`87d8b2257`), par le skill `revue-des-oublis` : un second agent qui n'a vu que sa demande, le diff et les trois premières sections de ce document. Treize trouvailles, toutes relues dans le code : toutes vraies.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| ce que sa demande voulait, phrase par phrase, contre la mémoire du dépôt (`sed -n 1148,1186p docs/A-FAIRE.md`, `sed -n 1,11p src/lib/contact-cause.ts`) | 1. la racine du lien était déjà décidée le 20 septembre (§16 d'`A-FAIRE.md`), et le seul blocage écrit, le domaine, est levé ; le lot s'apprêtait à lui redemander | vrai, lu dans `docs/A-FAIRE.md` §16 (« Que le devis parte d'Atlas lui-même, par Brevo […] C'est ce qui a été décidé le 20 septembre ») et `TODO.md` (« Courriel, fait le 4 décembre 2026 » : expéditeur « Cause <contact@cause.fr> » vérifié) : la question est retirée, le lien devient le lot suivant, déjà décidé, planche d'abord ; `ARCHITECTURE.md` §727, `TODO.md`, `PROJECT_STATE.md`, `CHANGELOG.md` corrigés |
| une liste écrite sans sa commande (`git grep -n 'mailto:' -- src`, `git grep -n '^export function composerMessage'`) | 2. « devis, facture, avoir, entretien, contrat » écrit de mémoire, et incomplet (les dates du mois, l'accord, le dossier au comptable) | vrai, rejoué : `git grep -ln "lienTransmission(" -- src` rend 10 fichiers (9 écrans et la règle) ; la liste est remplacée par cette commande dans `TODO.md` et dans les inventaires |
| le même défaut ailleurs : un lien collé sous sa phrase (`sed -n 420,423p src/app/termines/comptable/dossiers/MesDossiers.tsx`) | 3. le message au comptable colle le lien sous la phrase, contre la règle du 10 août | vrai, lu à `MesDossiers.tsx:422` (`…ligne par ligne :\n${lien}`) ; il part par `mailto:` comme le reste, donc il entre dans le lot du lien (inscrit dans `TODO.md`). L'autre message au comptable ne porte pas de lien (`retour-comptable.ts:73`, lu) |
| « tout pareil » contre le devis (`sed -n 1309,1316p` et `sed -n 2785,2795p` de `DevisCompletClient.tsx`, `sed -n 120,130p src/lib/glisser-une-ligne.ts`) | 4. (a) la feuille « Déplacer cette ligne » n'est pas portée ; (b) le commentaire « le glissé fait ce qu'elle fait » est faux : la feuille ouvre aussi une TVA nouvelle ; (c) une ligne du devis ne change pas de TVA sur la facture | vrai, lu (`deplacerVers(tauxNeuf)` côté devis ; `categoriesPendantLeGlisse` rend tout inchangé vers une TVA absente). (a) et (c) sont des choix inscrits pour lui (`TODO.md`) ; (b) le commentaire de `TravauxSupplementairesClient.tsx` et la ligne du document sont corrigés (« Ajouter une TVA » l'ouvre avec une ligne neuve, `ajouterUneLigne(taux)`, lu) |
| le bandeau, contre le diff (`git show <base>:…TravauxSupplementairesClient.tsx \| grep -n DescriptionMiseEnForme`) | 5. aucune ligne du diff ne le tient, et « vu à l'écran » n'avait pas sa commande | vrai : le bandeau existait avant le lot (`TravauxSupplementairesClient.tsx:954`, `<DescriptionMiseEnForme`, déjà dans la base du lot), et rien n'y change. Regardé de nouveau, avec sa commande, dans « Les écrans regardés » |
| les nombres des inventaires, rejoués (`git diff --name-only origin/main...HEAD \| wc -l`) | 6. « fichiers du lot : 13 », la commande rend 17 | vrai, rejoué : `git diff --name-only origin/main...HEAD` rend 17 lignes, corrigé |
| un écran touché non regardé (`grep -n "npm run voir"` dans le document) | 7. aucun écran noté regardé, avec sa commande | vrai : « Les écrans regardés » est ajoutée, avec les commandes (`npm run voir -- /chantiers/<id>/facture`, et les trois autres) |
| un calcul écrit deux fois (`git grep -n 'pose.lignes.entries()' -- src`) | 8. la boucle d'écriture après un glissé, dans `lignes-prix.ts` et `factures.ts` | vrai, lu aux deux endroits, mot pour mot : `ecrituresDuGlisse` (`src/lib/glisser-une-ligne.ts`), rouge d'abord (4 cas), puis les deux dépôts l'appellent ; `git grep -n 'pose.lignes.entries()' -- src` ne rend plus rien |
| l'état du geste recopié (`grep -n "onSoulever\|onPlacer\|onRelacher"` sur les deux écrans) | 9. les deux états, les six rappels et le recalage, recopiés du devis dans la facture | vrai, lu : ils vivent dans `useGlisserLesLignes`, qui rend `{ glisse, ligneSaisie }` ; l'écran ne dit que `actif` et `onPoser`. Les deux écrans perdent leurs rappels et leur `useLayoutEffect` |
| le même défaut dans l'autre bloc (`sed -n 1165,1172p` de `TravauxSupplementairesClient.tsx`) | 10. le numéro lu à voix haute repart de 1 à chaque TVA du bloc « En plus » | vrai, lu (`rangee(l, i, …)` par catégorie) : les deux blocs comptent par `numeroDansLeBloc`. Les suites qui lisent ces numéros (`grep -n "travail supplémentaire [0-9]\|de la ligne [0-9]" scripts/*-e2e.ts`) n'ont qu'une TVA par bloc : inchangées, et vertes |
| les lecteurs du rang réécrit (`grep -n "lignesFacture.ordre" src/server/repositories/avoirs.ts`) | 11. le choix des lignes de l'avoir suit l'ordre brut, et aucune suite d'avoir n'avait été jouée | vrai, lu (`avoirs.ts:230`, `AvoirClient.tsx:100`) ; antérieur au lot, et le glissé n'y ajoute rien (il garde les places de chaque bloc, `poserLaLigneSurLaFacture`, lu). Inscrit dans `TODO.md` ; joués : `test-avoirs-db` et `test-avoir` verts, `test-avoir-et-non-payee-e2e` vert |
| un refus qui ment (`sed -n 760,787p` du même écran, `sed -n 126,137p src/lib/ligne-ouverte-devis.ts`) | 12. l'échec du glissé disait « La première ligne n'a pas pu être enregistrée » | vrai : la ligne ouverte d'avance n'existe que sur une facture sans ligne (`ligne-ouverte-devis.ts:126`, `ligneOuverteAPoserSurLaFacture`), donc seule, et ne glisse jamais ; la phrase dit désormais « La ligne n'a pas pu être déplacée. Réessayez. » |
| la mémoire et les commentaires (`sed -n 8p;111p src/components/atlas/useGlisserLesLignes.ts`) | 13. l'en-tête du crochet ne parlait que du devis | vrai : l'en-tête et `actif` disent la facture |
| ce qu'elle n'a pas pu vérifier | les écrans peints ; le modèle de message qu'il a écrit lui-même (s'il colle `[lien]` à une phrase) ; les variables Brevo de la production ; les chiffres des suites ; l'ordre de l'avoir avec ses données | les écrans : regardés ici (« Les écrans regardés ») ; les suites : jouées, chiffres ci-dessous ; son modèle de message et les variables de la production : pas vérifiable ICI (sa base, sa configuration Scaleway), sans effet sur la racine du lien, qui ne dépend pas de l'écriture du message (`docs/A-FAIRE.md` §16) ; l'ordre de l'avoir : lu dans le code, pas joué avec deux TVA en alternance (inscrit dans `TODO.md`) |

## La mesure

- trouvé par la revue : 13
- trouvé par le patron après livraison : 0
