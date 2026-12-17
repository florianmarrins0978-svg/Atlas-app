# La facture comme le devis : glisser une ligne (17 décembre 2026)

## La demande

> Correction à faire pour la facture, on doit comme pour un devis pouvoir écrire en gras souligner ect le même bandeau que pour le devis, et pouvoir déplacer les cases en restant appuyer dessus, enfaite il faut faire exactement la même chose que pour les devis tout pareil
> Et le liens envoyer par email n'ai pas cliquable photo à l'appuie
> Et tu fais les même règle pas de rustine Correction à la racine, vérification obligatoire dans une base de teste réel et correction à chaque pb et vérification qu'il n'y a pas de casse ailleurs

Sa photo : le courriel « Votre facture F2026-000003 acquittée, Cause », envoyé depuis Outlook pour iOS, lu dans la messagerie de La Poste. L'adresse `https://app.cause.fr/factures/…` y est en noir, coupée au bord droit, et ne se touche pas.

## Le verdict, point par point

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| 1. Le bandeau (gras, souligné…) sur la facture | **Il existe déjà**, sur « Modifier la facture », pour toutes les lignes : les travaux en plus depuis le 9 décembre, les lignes du devis depuis le lot du 17 décembre (servi sur app.cause.fr à 21 h 38, avant son courriel). Vu à l'écran ici : une description touchée ouvre le bandeau (Police, taille, G, I, S…), le même que sur le devis. Sur l'écran « Facture » (celui d'avant « Modifier la facture »), les lignes sont du texte : il n'y a rien à mettre en forme. **Rien n'a été changé** : la question lui est posée | `TravauxSupplementairesClient.tsx`, `<DescriptionMiseEnForme … fige={false}>` dans `rangee()` ; `DescriptionMiseEnForme.tsx` (le bandeau `data-fs-bandeau`) |
| 2. Déplacer une ligne en restant appuyé | **Fait**, sur « Modifier la facture » : le geste, le dessin et la règle du devis, posés bloc par bloc | ci-dessous |
| 3. Le lien du courriel ne se touche pas | **Cause trouvée, la racine est sa décision** : rien n'est changé | ci-dessous, « Ce qui reste ouvert » |

### Le glissé : ce qui a été fait

| | |
|---|---|
| la règle | `poserLaLigneSurLaFacture` et `placeSurLaFacture` (`src/lib/glisser-une-ligne.ts`) : la règle du devis (`poserLaLigneGlissee`) appliquée au seul bloc de la ligne. Une ligne du devis reste au devis, à son taux ; un travail en plus (ou toute ligne d'une facture sans devis) va jusque dans l'autre TVA et en prend le taux ; sans TVA, la ligne change de place, jamais de taux |
| la base | `glisserLigneSurLaFacture` (`src/server/repositories/factures.ts`) : relit les lignes, rejoue la même règle, renumérote les rangs ; la garde est celle de tous les gestes de la facture (`factureEncoreEnBrouillon`) |
| l'action | `glisserLigneDeFactureAction` (`src/app/chantiers/[id]/facture/actions.ts`) : le taux relu par `tauxTvaValide`, un refus rendu en mots |
| l'écran | `TravauxSupplementairesClient.tsx` : le crochet du devis (`useGlisserLesLignes`), une fois par bloc (« Le devis », « En plus ») ; la ligne passée dans l'autre TVA s'éclaire (`useArrivee`), comme sur le devis |
| le dessin | `dessinDuGlisse` (`src/components/atlas/useGlisserLesLignes.ts`) : la place teintée, la carte en l'air, le retour de l'appui. Il vivait dans l'écran du devis ; les deux écrans l'appellent |
| le mode d'emploi | la fiche `facture-ligne-deplacer`, et deux questions qui doivent la trouver |

### Ce que la correction a supprimé

| Supprimé | Pourquoi |
|---|---|
| le dessin de la ligne en l'air écrit dans `DevisCompletClient.tsx` (la place, la carte, son ombre, le retour de l'appui) | recopié sur la facture, il aurait divergé à la première retouche : `dessinDuGlisse` le porte pour les deux |
| le retour « cochée pour un forfait » écrit à la main dans `rangee()` de la facture | c'est le même retour que celui de l'appui : `dessinDuGlisse(…).ligne` |
| l'ordre brut des rangs dans le bloc « Le devis » de l'écran | le papier et l'écran « Facture » rangent ce bloc TVA par TVA (`lignesParBloc`) ; l'éditeur le rangeait autrement, et une ligne glissée se serait posée ailleurs que là où il la voyait |

Rien d'autre n'avait à partir : le glissé n'existait pas sur la facture, il n'y avait pas d'ancien geste à retirer.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 13 |
| écrans atteints | `npm run niveau` | 33 |
| écrans qui emploient le crochet du glissé | `grep -rln "useGlisserLesLignes(" src/app` | 2 |
| fichiers qui importent la règle du glissé | `grep -rln "glisser-une-ligne\"" src` | 5 |
| écrans qui éditent des lignes de pièce (le même manque ailleurs) | `grep -rln "ChampsDuDevis\"" src/app \| grep Client` | 2 |
| suites navigateur qui ouvrent « Modifier la facture » | `grep -ln "travaux-supplementaires\|ajouter-travaux-supplementaires" scripts/*-e2e.ts` | 14 |
| suites navigateur qui ouvrent le devis complet | `grep -ln "devis-complet" scripts/*-e2e.ts` | 98 |
| fichiers qui importent le dépôt des factures | `grep -rln "repositories/factures\"" src` | 17 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `placeSurLaFacture`, `poserLaLigneSurLaFacture` (`glisser-une-ligne.ts`) | `grep -rln "ChampsDuDevis\"" src/app \| grep Client` : 2 éditeurs de lignes, le devis (qui glisse déjà) et la facture | `grep -rln "glisser-une-ligne\"" src` : 5 (le devis, la facture, le crochet, `factures.ts`, `lignes-prix.ts`) | `test-glisser-une-ligne.ts` 21 cas, rouge d'abord (9 cas manquants) puis vert ; `test-ordre-des-lignes-du-devis-db.ts` 3 cas vert |
| `glisserLigneSurLaFacture` (`factures.ts`) | `grep -n "lignesFacture.ordre" src/server/repositories/*.ts` : 11 lectures de l'ordre ; le papier trie par `ordre` (`donneesFacture`), l'avoir aussi : des rangs tous différents après le glissé | `npm run niveau` : 33 écrans ; `grep -rln "repositories/factures\"" src` : 17 | `test-glisser-ligne-facture-db.ts` 10 cas vert, vu rouge en remplaçant la règle par celle du devis seul (1 cas : la ligne du devis passait chez les travaux en plus) ; vert aussi : `test-lier-en-forfait-facture-db` 11, `test-travaux-supplementaires-db` 18, `test-facture-sans-devis-db` 21, `test-ajouts-de-la-facture-db` 8, `test-reprise-du-devis-db` 12, `test-facture-reprend-le-devis-db` 23, `test-remise-facture-db` 5, `test-papier-facture-db` 12, `test-facture-jeton-rls` 6 |
| `glisserLigneDeFactureAction` (`facture/actions.ts`) | `grep -n "exigerFacturation" "src/app/chantiers/[id]/facture/actions.ts"` : chaque action de la facture pose la même garde, celle-ci aussi | `grep -rln "glisserLigneDeFactureAction" src` : l'éditeur seul | `test-glisser-ligne-facture-e2e.ts` (le geste passe par l'action) |
| `dessinDuGlisse` (`useGlisserLesLignes.ts`) et son emploi dans `DevisCompletClient.tsx` | `grep -rn "0 22px 44px -14px" src` : plus qu'une écriture, dans `dessinDuGlisse` | `grep -rln "dessinDuGlisse" src` : 3 (le crochet, le devis, la facture) | `test-glisser-une-ligne-e2e.ts` 8 cas vert (le devis, souris et doigt) ; `test-lier-en-forfait-e2e.ts` (le retour « cochée » du devis) : voir la batterie de rouges ci-dessous |
| l'écran « Modifier la facture » (`TravauxSupplementairesClient.tsx`) | le bloc « Le devis » rangé par TVA comme le papier : `grep -n "lignesParBloc" "src/app/chantiers/[id]/facture/FactureClient.tsx"` | sa page seule ; `grep -ln "travaux-supplementaires\|ajouter-travaux-supplementaires" scripts/*-e2e.ts` : 14 suites | les 14 suites rejouées contre la base montée (chiffres ci-dessous) ; `test-glisser-ligne-facture-e2e.ts` 9 cas vert, vu rouge (8 sur 9) sur l'écran d'avant |
| la fiche `facture-ligne-deplacer` | `grep -n "devis-ligne-changer-tva" scripts/_questions-mode-emploi.ts` : la question du devis trouve toujours la fiche du devis | l'assistant (`src/lib/mode-emploi.ts`) | `test-mode-emploi.ts` 39 cas vert, rouge d'abord (« Aucune question ne vise : facture-ligne-deplacer ») |
| garde-fous de la forme | | | vert : `test-couches`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-aucun-tiret`, `test-aucune-fleche`, `test-pas-de-pansement`, `test-chartes-lisibles`, `test-nom-cause`, `test-chiffre-dans-la-case`, `test-une-seule-recherche`, `test-ligne-ouverte-facture`, `test-facture-face-au-devis`, `test-factures` ; `npx tsc --noEmit` et `eslint` sur les fichiers du lot |

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| **lâchée sans avoir bougé, rien ne s'ouvre** | sur le devis, la ligne tenue sans glisser ouvre la feuille « Déplacer cette ligne ». Elle n'existe pas sur la facture, et la porter demandait de sortir cette feuille de l'écran du devis : le glissé fait déjà ce qu'elle fait (changer de TVA). Si l'appui long sans bouger doit l'ouvrir aussi ici, c'est un lot de plus |
| **un geste par bloc** | une ligne du devis ne devient pas un travail en plus en glissant : le client l'a acceptée, le papier la range dans « Le devis ». Chaque bloc borne la ligne en l'air à lui-même |
| **une ligne du devis ne change pas de TVA** | dans le bloc « Le devis », aucune TVA ne se nomme ni ne se règle ; la ligne y reste à son taux |

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| **Le lien du courriel.** Le bouton « E-mail » ouvre sa messagerie par une adresse `mailto:` (`lienTransmission`, `src/lib/message-client.ts`) : elle ne porte que du texte brut. Outlook pour iOS a posé ce texte dans un courriel sans en faire un lien, et la messagerie de La Poste l'affiche en noir. Le lien est déjà seul sur sa ligne (10 août 2026) : rien, côté Cause, ne peut faire d'un `mailto:` un lien qui se touche à coup sûr. La seule racine : que Cause envoie le courriel lui-même, en HTML, comme il le fait pour les codes du compte (`htmlDuCourriel`, Brevo). C'est revenir sur sa décision du 3 août 2026 (`docs/A-FAIRE.md` §5 : les pièces partent de SA messagerie, aucune donnée client chez un prestataire d'envoi). Le même défaut touche tous les messages au client envoyés par e-mail : devis, facture, avoir, entretien, contrat | lui |
| **Le bandeau sur l'écran « Facture ».** S'il le veut sur l'écran d'avant « Modifier la facture » (où les lignes ne se modifient pas), c'est un changement d'écran : une planche d'abord (`CLAUDE.md` §3 bis) | lui |
| la feuille « Déplacer cette ligne » à l'appui long sans glisser | lui |

## La batterie

À compléter.

## La revue indépendante

À compléter.

## La mesure

- trouvé par la revue : À compléter
- trouvé par le patron après livraison : 0
