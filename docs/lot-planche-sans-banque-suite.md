# Sans banque, la suite : la planche (21 décembre 2026)

## La demande

Ses réponses aux quatre questions laissées par le lot « dossier sans banque » :

> 1 ok
> 2 ok
> 3 non
> 4 ok elle changera si besoin tout est modifiable
>
> On corrige ça d'abord pas de batterie

« 2 ok » : dessiner les quatre sujets restés ouverts. Puis, à la question d'une
cinquième planche pour l'apport sur le PDF :

> 1 oui

## Ce qui est livré

Une planche, rien dans `src/` : `appli/soignee/sans-banque-suite.html`, avec son
lien en tête de « L'appli soignée » dans `appli/essais.html`. Cinq sujets en
tête de page ; chacun montre l'écran d'aujourd'hui, puis ce qui est proposé.

« Aujourd'hui » veut dire : avec le code du lot « dossier sans banque », qui
n'est pas encore sur `main` (branche locale `lot/dossier-sans-banque`, en
attente de son « oui » pour la batterie). Les quatre premiers sujets n'existent
qu'avec lui : « Payé par », le ticket qui entre au dossier, le verdict de la
comptable sur un ticket.

| Sujet | Aujourd'hui | Proposé | Ce qui le fonde |
|---|---|---|---|
| 1. « Payé par » sur un ticket déjà enregistré | la rangée de Ma TVA est figée : un ticket saisi sans son moyen ne se complète plus | **A** : les quatre boutons verts sous le ticket qui ne le dit pas. **B** : la rangée dit « Paiement non dit » ; la toucher rouvre sa feuille, « Corriger un achat », avec « Payé par » | `src/app/termines/tva/page.tsx:454` (la rangée `ligne-achat`, sans geste) ; la grille vient de `FeuilleAchat.tsx:412` |
| 2. Un ticket « Autre », sans banque | il reste « À classer, 471 » au relevé : rien ne permet de le ranger | toucher le ticket ouvre les catégories, comme une ligne de banque ; la catégorie choisie s'écrit sur la rangée | `src/app/termines/comptable/[periode]/page.tsx:157` : `modifiable` ne vaut que pour une ligne de banque |
| 3. La facture d'un fournisseur, sans banque | elle vit sur la fiche du fournisseur (« Reçue le 21/12/2026, 1 250,00 € TTC ») et n'entre pas au dossier | **A** : « Payé par » sur sa fiche. **B** : elle rejoint aussi vos achats de Ma TVA (3 achats deviennent 4, la TVA déductible passe de 39,35 € à 247,68 €). **A ou B** : elle entre au dossier de sa date, au 601, « Payé par virement » | `FournisseursPartenaires.tsx:1227` ; `devis_recus` n'a ni TVA ni moyen (`src/server/db/schema.ts:4784`) |
| 4. Un ticket rejeté par la comptable, dans Mes dossiers | la carte propose « Un ticket du même montant » : le ticket rejeté lui-même, et « Ce n'est pas lui » | « Prendre le ticket en photo », ou « Corriger le ticket », qui rouvre sa feuille avec la raison du rejet en rouge (« Il manque la photo du ticket ») | `src/app/termines/comptable/dossiers/page.tsx:102` (code du lot) |
| 5. L'apport sur le PDF | 380,00 € payés en espèces quand la caisse n'avait que 362,00 € : la ligne dit « Payé en espèces », le PDF tait les 18,00 € d'apport | **A** : la ligne dit « Payé en espèces, dont un apport personnel de 18,00 € ». **B** : la même ligne, et l'apport a sa propre ligne au 108, dans le sommaire et sa section | trois PDF composés par le vrai compositeur (`composerDossierComptable`), un compte inventé |

Chaque sujet est posé sur ses écrans figés du code du lot, avec deux comptes
d'essai neufs sur la base locale (« Atelier Démo », sans banque, et
« Atelier Banque », pour la feuille des catégories) ; rien n'a été effacé. Les
achats, les fournisseurs et les montants sont inventés.

## Ce que le lot a supprimé

Rien : aucune ligne de `src/` ne change, et aucune planche existante n'est
touchée. Les gestes de la planche passent par le compositeur commun
(`scripts/planche-figee/composer.mjs`) sans le modifier.

## Ce qui a été fait autrement, et pourquoi

- **Les générateurs sont coupés en deux.** `figer.mts` (les écrans figés) et
  `apport-sur-le-pdf/exemple.ts` (les trois PDF) appellent ce que seul le lot a
  (le moyen d'un achat, le verdict sur un ticket, `sansLigne`) : sur `main`,
  `tsc` refuserait le dépôt entier. Ils sont commités sur
  `lot/dossier-sans-banque` et rejoindront `main` avec lui. Le compositeur et
  `decouper.py`, qui n'en lisent rien, sont ici ; le compositeur le dit en tête.
- **Le bandeau des PDF A et B est réécrit par-dessus.** Le PDF est celui du vrai
  compositeur ; seul le bandeau de la première page est recouvert, avec le fond
  et la police du PDF, parce que son nouveau texte est une proposition (voir
  plus bas, le premier défaut trouvé).
- **B, pour l'apport, écrit une ligne que le FEC a déjà** : l'opération diverse
  401 contre 108 (4551 pour une société) existe depuis le lot ; le PDF seul ne
  la montrait pas.

## Trouvé en figeant

1. **Le bandeau du PDF parle de la banque quand il n'y en a pas** : « Chaque
   ligne de la banque a son justificatif, ou sa mention de ticket perdu. »
   s'imprime aussi sans banque reliée (`src/server/pdf/dossier-comptable-pdf.ts:868`
   sur `main`, `:875` sur le lot). Proposé sur la planche 5 : « Chaque achat a
   son justificatif. Aucune banque n'est reliée. » Il se corrige avec le sujet 5.
2. **La carte d'un ticket rejeté se propose de le relier à lui-même** : le
   ticket rejeté passe comme candidat de sa propre ligne
   (`dossiers/page.tsx:102`, code du lot). C'est la planche 4.
3. **Préexistant : les factures de fournisseurs ne comptent pas dans la TVA
   déductible, banque reliée ou non.** `devis_recus` porte le hors taxe et le
   TTC, ni la TVA ni le moyen. C'est ce que B corrige au sujet 3.
4. **Lu, pas éprouvé : un ticket corrigé après l'arrêt de son dossier.** Le
   dossier arrêté est figé ; la correction d'un ticket rejeté doit le rejoindre
   par le même chemin que la ligne de banque corrigée depuis un rejet. Confiance
   moyenne ; le codage du sujet 4 le vérifie par une suite base.

## Ce que je recommande

- **Sujet 1 : B.** La feuille « Corriger un achat » sert aussi le sujet 4 : un
  seul formulaire pour compléter et pour corriger. A ajouterait un second
  endroit où l'on choisit le moyen.
- **Sujet 3 : B.** Une facture écrite au dossier avec sa TVA déductible doit
  compter aussi dans Ma TVA ; avec A, les deux chiffres diraient deux choses.
- **Sujet 5 : B.** Le FEC écrit déjà l'apport sur sa ligne ; le PDF que lit la
  comptable doit dire la même chose. A suffit pour comprendre, pas pour
  retrouver l'écriture. Confiance moyenne : c'est elle qui lit le PDF, son avis
  peut trancher autrement.

## Les contrôles

| Contrôle | Résultat |
|---|---|
| Parcours de chaque geste (Playwright, 390 px, état par état) | 18 états, 362 gestes touchés, 0 muet, 0 erreur ; 56 sous une feuille ou un voile, où le doigt tombe sur le voile |
| Regardé à l'écran | chaque état, en haut et en bas de page ; les trois PDF, pages 1, 3 et 5 |
| `npx tsc --noEmit` sur le lot, générateurs compris | 0 erreur |
| `npm run niveau` sur ce lot, parti de `origin/main` | niveau 1, « rien qui s'exécute » |
| `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-chartes-lisibles`, `test-une-seule-recherche`, `test-pas-de-pansement`, `test-pas-de-doublon`, `test-pas-de-code-mort`, `test-todo-sans-titre-menteur`, `garde-tirets` | verts |
| Batterie, suites base, suites navigateur | **pas jouées** : sa consigne ; aucune ligne de `src/` ne change |

## Ce qui reste ouvert, et qui le tranche

- **Lui** : A ou B pour les sujets 1, 3 et 5 ; oui ou non pour les sujets 2 et 4.
- **Lui** : le « oui » de la batterie du lot « dossier sans banque », et sa
  sauvegarde sur GitHub (la branche n'existe que dans cette session).
- **Ensuite** : le code des sujets choisis, sur la branche du lot, dans la même
  batterie.
