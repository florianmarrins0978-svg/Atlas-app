# Planche : les annulations sur le PDF du dossier (22 décembre 2026)

## La demande

> LE SUJET : le PDF du dossier comptable ne montre pas les annulations.
> Mon choix du 15 décembre : un règlement retiré après l'arrêt d'un dossier s'annule au dossier suivant (ARCHITECTURE.md §752, docs/lot-reglement-retire-apres-l-arret.md). Le FEC et l'Excel portent cette annulation, le PDF non. Vérifie-le dans le code avant de dessiner […]
> Le défaut : avant d'arrêter, l'aperçu ne me dit pas qu'un règlement déjà rangé a été retiré […]
> L'EXEMPLE : un acompte de 600,00 € payé par chèque, rangé dans le dossier de novembre, puis retiré en décembre. L'annulation va au compte des chèques à encaisser (5112), dans le dossier de décembre. […]
> CE QUE LA PLANCHE MONTRE, sur le VRAI PDF composé par le vrai chemin (composerDossierComptable), sur un compte fictif « Atelier Démo » : aucune donnée à moi, rien d'écrit dans la base.
> - Aujourd'hui : le PDF de décembre, sans trace de l'annulation.
> - A : l'annulation a sa ligne à la page de son compte (5112), qui dit d'où elle vient (« acompte retiré après le dossier de novembre »).
> - B : A, plus une ligne « Les annulations » au sommaire de la première page, avec sa page.
> Propose autre chose si le code montre mieux ; dis pourquoi.

Et : *« Une planche, aucun code dans src/, aucune batterie. »*

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le PDF ne reçoit pas l'annulation | **vrai** | `src/server/dossier-comptable.ts:443` : l'appel à `composerDossierComptable` ne porte aucune correction ; `:458` : `ecrituresDuDossier` reçoit `corrections: annulations` ; `grep -ci annul src/server/pdf/dossier-comptable-pdf.ts` : 0 |
| « la page de son compte (5112) » | **elle n'existe pas aujourd'hui** | une page naît d'une catégorie qui a une ligne (`dossier-comptable-pdf.ts`, `const cles`) ; aucune ligne ne prend le 5112 (`categorieProposee`, `src/lib/categories-comptables.ts`). Le chèque reçu n'a lui-même aucune ligne : le PDF n'en dit que « Payée le », au registre |
| la planche | **faite** | `appli/soignee/annulations-sur-le-pdf.html`, en tête de `appli/essais.html` |

| État | Ce qu'il montre | Comment il est composé |
|---|---|---|
| Aujourd'hui | aucune trace | le vrai `composerDossierComptable` |
| A | une page 5112 neuve, avec la ligne ; le compte entre aussi au sommaire, de lui-même | le même appel, une ligne de plus |
| B | A, et « Les annulations » au sommaire | une copie du même fichier, avec cette ligne ajoutée |
| C (ajouté) | « Les annulations » au sommaire, et un tableau sous le registre des ventes : facture, jour du retrait, client, compte, montant, reste dû | la même copie, avec cette ligne et ce tableau |

## Ce que je recommande : C

- **Une page du 5112 qui ne porte que l'annulation trompe.** Elle afficherait
  « TTC -600,00 € » sans montrer aucun chèque reçu : le comptable y lirait le
  mouvement du compte, qui est ailleurs.
- **A ouvre une page par moyen** : 5112, 530, 5115, 512, ou le 471 quand la
  banque avait apporté l'argent. C les réunit toutes, le compte en colonne.
- **B écrit deux fois 600,00 € au sommaire** : au 5112, puis aux annulations.
- **Le registre est l'endroit où le PDF parle déjà des paiements** (« Payée
  le », « Reste dû ») : C y dit ce que le client redoit.

Confiance haute sur le défaut de la page 5112, moyenne sur la préférence de
votre comptable : si elle pointe compte par compte, B lui parlera mieux.

## Ce que le code devra trancher

- **« Encaissé », en première page** : il reste à +1 200,00 € dans les quatre
  états. L'annulation n'y est pas retranchée (`encaisseDuDossier`,
  `src/lib/dossier-du-comptable.ts:316`) : additionnés, novembre et décembre
  comptent 600,00 € que le client n'a pas payés. Laissé tel quel ici : c'est
  votre choix, à dire avec A, B ou C.
- **Une annulation ne doit pas compter dans « Dépenses »** : passée au PDF comme
  une sortie ordinaire, elle ajouterait 600,00 € (`estUneDepense`). La planche
  l'en écarte ; le code aura besoin d'une donnée à part.
- **« Acompte » et « dossier de novembre » ne sont pas dans l'annulation**
  (`Correction`) : le premier se lit sur le règlement retiré (`nomAcompte`,
  `reglements_retires`), le second sur l'arrêt qui l'avait rangé. Un dossier qui
  n'est pas un mois plein dira ses dates.
- **La dernière phrase du registre** (« Chaque facture se retrouve sous son
  numéro dans l'onglet Ventes de l'Excel ») est fausse pour une facture d'avant,
  déjà aujourd'hui sous « facturées avant » : l'onglet ne porte que les ventes
  de la période. C en ajoute un cas ; la phrase est à corriger avec le code.
- **Au 471**, la ligne de A ou B partagerait la page « À classer » avec des
  lignes de banque : le signe du total s'y lit sur la première ligne.
- **Une annulation qui ne touche pas le client** (`reprise`) n'a pas de « Reste
  dû » qui change ; une facture sans registre ce mois-là devra l'ouvrir.

## Ce que la correction a supprimé

Rien : une planche, aucune ligne de `src/`.

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 13 |
| états de la planche | `grep -o '<div data-planche="' appli/soignee/annulations-sur-le-pdf.html \| wc -l` | 4 |
| comptes où une annulation peut aller | `grep -n 'compte: text("compte", { enum' src/server/db/schema.ts` | 5 |
| écrans atteints | `npm run niveau` | 0 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `appli/scripts/annulations-sur-le-pdf/`, trois fichiers neufs | `ls appli/scripts/apport-sur-le-pdf` : le modèle, qui réécrivait un texte par-dessus la page ; ici une copie du code, qui lève si un repère a disparu | `git grep -n "annulations-sur-le-pdf" -- scripts src` : aucun appelant | joués de bout en bout ; `npx tsc --noEmit` |
| `appli/scripts/_lignes-du-dossier-fictif.ts`, sorti de `apport-sur-le-pdf/exemple.ts` | `grep -ln "_lignes-du-dossier-fictif" appli/scripts/*/exemple.ts` : 2 | les deux `exemple.ts` | `apport-sur-le-pdf/exemple.ts` joué avant et après : même PDF « aujourd'hui ». Il s'arrête ensuite, avant comme après, sur « Le bandeau est introuvable » : son choix a été codé le 21 décembre, sa planche garde ses images |
| `appli/essais.html`, un lien de plus | `grep -c "annulations-sur-le-pdf" appli/essais.html` : 1 | `grep -l "essais.html" scripts/test-*.ts` | `npm run verifier:avant-fusion` |
| `TODO.md`, la ligne du PDF | `grep -n "ne liste pas les annulations" TODO.md` : 1 | `scripts/test-todo-sans-titre-menteur.ts` | `npm run verifier:avant-fusion` |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `node scripts/planche-figee/parcourir.mjs`, les quatre boutons à 390 px | 0 état inattendu, 0 geste muet, 0 erreur |
| Regardé | les pages entières de B et C ; les quatre états, au téléphone et en large |
| Le FEC du même exemple (`ecrituresDuDossier`, affiché par `exemple.ts`) | 411 débit 600,00, 5112 crédit 600,00, 44571 débit 100,00, 44574 crédit 100,00 |
| `npm run verifier:avant-fusion` | types, lint, mémoire et atelier verts ; 758 suites sur 759. La rouge, `test-fiche-pendant-relance.ts`, compte des publications en quelques secondes pendant qu'une machine chargée joue tout : rejouée seule, verte deux fois de suite ; aucun fichier du lot n'y entre. Puis `npx tsx scripts/verifier-ce-qui-a-bouge.ts` rejoue types, lint et toutes les suites : la poussée sur `main` n'a lieu que s'il est vert |
| Batterie, suites base | pas jouées, à votre demande : aucune ligne de `src/` ne change |

## La revue indépendante

Le skill `revue-des-oublis`, un agent en lecture seule qui ne voyait pas la
conversation. Cinq trouvailles, chacune relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| les chiffres : `sed -n 310,318p src/lib/dossier-du-comptable.ts` | 1. « Encaissé » reste à +1 200,00 € et la planche n'en dit rien | corrigé : A, B et C disent « Encaissé ne change pas » (`composer.mjs`) ; le choix est dans « Ce que le code devra trancher » |
| `grep -n "onglet Ventes de l'Excel" src/server/pdf/dossier-comptable-pdf.ts` | 2. la dernière phrase du registre est fausse pour la facture de novembre | écarté de la planche, qui montre la phrase du code ; inscrit dans « Ce que le code devra trancher » (`dossier-comptable.ts:460` : l'Excel reçoit `ventes.periode`) |
| `grep -n "planche" docs/lot-reglement-retire-apres-l-arret.md` | 3. le document du lot d'origine disait encore « une planche d'abord » | corrigé : ses deux lignes renvoient ici, sa page est réécrite |
| `grep -n '@@' docs/lot-planche-annulations-sur-le-pdf.md` | 4. des repères à remplir | corrigé : ce tableau, le contrôle et la mesure |
| `grep -n 'const base = ' appli/scripts/a*-sur-le-pdf/exemple.ts` | 5. trois définitions recopiées de la planche de l'apport | corrigé : `appli/scripts/_lignes-du-dossier-fictif.ts`, lu par les deux |
| ce qu'elle n'a pas pu vérifier | le 471 et la `reprise`, les contrôles, les boutons, l'adresse | lus : `annulationDuReglement` (`src/lib/ecritures-correctives.ts`), les deux cas sont dans « Ce que le code devra trancher » ; contrôles et boutons : voir « Les contrôles » ; l'adresse se vérifie après la poussée |

## La mesure

- trouvé par la revue : 5
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

- **C, votre choix du 22 décembre**, codé : `docs/lot-annulations-sur-le-pdf.md`.
- « Encaissé » : **« 1 ok »**, le 22 décembre, il baisse des annulations. Codé.
