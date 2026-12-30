# Doublons et rustines : l'inventaire (16 décembre 2026)

Sa demande : *« qu'il aille me chercher partout dans l'application où il y a des
doublons, des rustines, et qu'on corrige ça […] et qu'une fois qu'il les a
corrigés, qu'il fasse des tests pour voir si ça n'a pas cassé quelque chose
d'autre ailleurs. »*

Ce document porte **tout** ce qui a été trouvé, une ligne par cas. Il se met à
jour à chaque vague : une ligne corrigée se barre, avec sa date et ce que la
correction a supprimé. Les trois relevés bruts, tels que trois lectures
parallèles les ont rendus le 16 décembre, sont dans `docs/doublons-et-rustines/`
(`inventaire-A.md` : les noms exportés en double ; `inventaire-B.md` : la même
règle sous d'autres noms ; `inventaire-C.md` : les rustines). **Ce fichier-ci
fait foi** : une ligne n'y est dite « vérifiée » que lue dans le code par la
session qui l'écrit.

## Sa décision du 16 décembre : on corrige la cause, pas les données

*« Pour l'instant, l'application est en phase de test. Donc les utilisateurs,
c'est des utilisateurs fictifs. Donc l'idée, c'est de corriger tous les
problèmes, mais on n'est pas obligé de modifier ce qui est déjà en cours. Les
PDF qui gardent l'ancien montant avec 1 centime de moins, c'est pas grave. Ce
qui compte, c'est que les problèmes soient corrigés. »*

Aucune migration de données ne suit ces fusions : un montant déjà enregistré
reste ce qu'il est, seul ce qui s'écrit désormais est juste.

## Le compteur

Ce que `scripts/test-pas-de-doublon.ts` mesure, et qui ne peut que baisser
(`scripts/_doublons.mjs`) :

| | 16 décembre, avant | après la vague 1 | après la vague 2 (17 décembre) | après les petits défauts (19 décembre) |
|---|---|---|---|---|
| noms de fonction exportés par plusieurs fichiers de `src/` | 56 noms, 127 fichiers | 53 noms, 120 fichiers | 53 noms, 120 fichiers | 49 noms, 112 fichiers |
| fonctions locales qui portent le nom d'une fonction exportée ailleurs | 55 noms, 104 copies | 54 noms, 103 copies | 53 noms, 94 copies | 47 noms, 86 copies |

Le 19 décembre (`docs/lot-petits-defauts.md`) : `dateLongue`, `jourEnLettres` et
`jourEnMots` sortent des deux dettes. La date en lettres passe par
`src/lib/jour.ts`, l'accord d'un nom après un nombre par `src/lib/accord.ts`.
Avant la batterie, `nomDuMois` (le titre d'un mois) et `enChiffres` (les
nombres dits en lettres) en sortent aussi : `moisEnTitre`, `moisEtAnnee`, et la
lecture de `src/lib/nombres-dictes.ts`.

La vague 2 a fondu des règles écrites sous des noms DIFFÉRENTS (le chiffrage
et le devis, trois lectures d'un montant) : le compteur ne les voyait pas, il
ne pouvait donc pas baisser pour elles. Ce qu'il a perdu, c'est le nom
`nombre`, que l'écran du devis complet exportait : les neuf fonctions locales
du même nom ne copient plus une fonction exportée. Trois d'entre elles
(`lire-ticket.ts`, `lire-allure-devis.ts`, `lire-croquis.ts`) restent une
vraie copie l'une de l'autre, et sont inscrites plus bas (« Argent, suite »).

Ce que le compteur ne voit pas (une même règle sous deux noms, un calcul recopié
en ligne, un `?? 0` qui cache un manque) est relevé à la main plus bas.

## Déjà corrigé

| Cas | Ce que les copies faisaient de faux | La règle gardée | Ce que la correction a supprimé | Quand |
|---|---|---|---|---|
| ~~deux règles pour lire un prix~~ | le prix tapé prenait 0,00 € et refusait « 8 € » | `montantLu`, `src/lib/import-tarifs.ts` | `lirePrixHt` et `nombreLu` (`src/lib/prix-achat.ts`) | lot fournisseurs, 16 décembre |
| ~~un plafond de pages par défaut que les appelants contredisaient~~ | le devis de 5 pages d'un fournisseur refusé | `refusDuPdfDepose(octets, pagesMax)`, sans valeur d'office | la valeur d'office (4 pages) | lot fournisseurs, 16 décembre |
| ~~le montant d'une ligne écrit quatre fois~~ | un centime faux, 8 231 fois sur 660 231 paires (tableau plus bas) | `montantDeLaLigne`, `src/lib/montant-de-ligne.ts` | trois copies : `ChampsDuDevis.tsx` (l'écran du devis complet), la fonction locale de `devis-complet/actions.ts` (la dictée), `reprise-des-prix.ts` (qui ÉCRIVAIT en base) | vague 1, 16 décembre |
| ~~la lecture d'un montant écrit, deux fois sous le même nom~~ | les pièces importées exigeaient deux décimales : un devis imprimé « 1 250 € » ou lu « 12,5 » par l'IA arrivait sans total. Les tarifs, eux, refusaient « 1.250,00 » | `montantLu`, `src/lib/import-tarifs.ts`, qui lit désormais le point des milliers quand la virgule suit, et refuse ce qu'aucune colonne ne peut tenir (100 000 000 € et plus) | la copie de `src/lib/import-pieces.ts` | vague 1, 16 décembre |
| ~~la ville d'une adresse, lue trois fois~~ | la lettre de relance et l'attestation fiscale perdaient la ville d'une adresse finie par « , France » (« Le 27 octobre » sous une adresse à Nantes) ; Factur-X et les jours travaillés gardaient « France » dans la ville quand il suivait un retour à la ligne | `adresseEnParties`, déménagée de `facture-x.ts` dans `src/lib/adresses.ts` ; « Roissy-en-France » garde son nom | `villeDeLAdresse` de `src/lib/mise-en-demeure.ts`, et l'expression de `src/lib/zones-deplacement.ts` qui coupait l'adresse à sa façon | vague 1, 16 décembre |
| ~~l'acompte du réglage calculé deux fois~~ | sous les notes d'un devis sans échéancier posé, l'acompte se recalculait en nombres à virgule : 307,30 € pour 30 % de 1 024,35 €, quand l'échéancier disait 307,31 € (6 040 écarts sur 705 534 couples) | `echeancierDevis`, `src/lib/acomptes-devis.ts` ; le total voyage en chaîne décimale | le calcul flottant de `lignesConditionsDevis` (`src/lib/conditions-documents.ts`) et ses deux conversions en nombre (`devis-pdf.ts`, l'écran du devis complet) | vague 1, 16 décembre |
| ~~la phrase de l'acompte écrite deux fois~~ | la phrase du réglage avait sa rédaction : « à la commande » contre « à la signature », « 33.33 % » contre « 33,33 % », un solde de 0,00 € sur un devis réglé à 100 % | `phrasesDuReglage`, `src/lib/acomptes-devis.ts`, sur les phrases de l'échéancier ; sa décision, « à la signature » | les deux phrases écrites à la main dans `conditions-documents.ts` (devis, facture sans devis) | vague 1, 16 décembre |
| ~~le chiffrage proposé qui ne s'additionne pas~~ | le moteur arrondissait HT, TVA et TTC chacun de son côté, et additionnait la marge au sous-total sans arrondir : 1,5 j × 150,08 € à 12,5 % de marge annonçait 292,64 + 58,53 = 351,16. Sur 64 960 chiffrages balayés, 27 718 ne s'additionnaient pas (le TTC 18 810 fois, le HT 13 600 fois) | `totauxAvecReduction`, `src/lib/reduction-devis.ts` : le chiffrage compte sa TVA comme le devis qu'il prépare | le calcul de la TVA et du TTC recopié dans `src/server/chiffrage/moteur.ts` | vague 2, 17 décembre |
| ~~un paiement reçu lu d'une façon, écrit d'une autre~~ | le refus lisait le montant en décimal, l'écriture en nombre à virgule : « 1,005 » accepté pour 1,01 et écrit 1,00 ; pire, « 1e3 » et « 0x10 » passaient le refus et s'écrivaient 1 000 € et 16 € | `montantLu`, `src/lib/import-tarifs.ts`, pour le refus ET l'écriture | la lecture des deux refus (`refusDuPaiement`, `refusDuReglementRecu`), la copie en ligne et `montantPropre` de `paiements-facture.ts`, les trois `Number(montant).toFixed(2)`, la lecture de l'écran du paiement | vague 2, 17 décembre |
| ~~un nombre tapé lu de deux façons~~ | « 1 234,56 » tapé dans le prix d'une ligne de devis devenait 0, quand l'écran des prix l'acceptait ; « 1.234,56 » et « 8 € » aussi | `chiffreCanonique`, `src/lib/chiffre-saisi.ts`, qui lit désormais les espaces et le point des milliers, l'euro, HT et TTC, et refuse « 1e3 » et « 0x10 » ; `montantLu` s'écrit dessus | la lecture propre de `montantLu` (unités, milliers, motif) ; `nombre` exporté par `ChampsDuDevis.tsx`, qui ne faisait qu'appeler `nombreSaisi` | vague 2, 17 décembre |
| ~~un ticket « 12/03 » qui vaut 1 203 €~~ | `montantSaisi` retirait tout ce qui n'est pas chiffre puis collait le reste : « 12/03 » 1 203 €, « 1e3 » 13 €, « 45,90 (2 articles) » 45,90 €, « 1,005 » 1,00 € | `chiffreCanonique` ; « 20 % » reste lu 20 dans le champ du taux, en attendant la règle des taux (cas 5) | le tri des caractères et l'arrondi `Math.round(n * 100) / 100` de `src/lib/achat-tva.ts` | vague 2, 17 décembre |
| ~~deux prix écrits comparés par une lecture à part~~ | `memeValeur` lisait le nombre à sa façon : « 1.234,56 » n'égalait pas 1 234,56, « 12 50 » valait 1 250 ; le prix barré d'un fournisseur la prenait | `memeValeur`, descendue dans `src/lib/euros.ts`, qui lit par `chiffreCanonique` ; le prix barré (`prixBarre`) la lit | sa lecture propre (`replace(/\s/g, "")`, son motif) et la comparaison en chaîne du prix barré | revue des oublis du lot de l'étiquette, 27 décembre |
| ~~le compte des lignes laissées de côté écrit deux fois~~ | l'import des tarifs écrivait « 1 ligne », la fiche d'un fournisseur « Une ligne » | `lignesLaisseesDeCote`, `src/lib/import-tarifs.ts` | la phrase de `devis-fournisseur-lu.ts` et le pluriel écrit à la main dans `ImportTarifs.tsx` | lot de l'étiquette, 27 décembre |
| ~~la marge du tiroir des retraits écrasée d'un `!`~~ | `TiroirDesRetires` imposait 26 px de marge ; neuf écrans l'écrasaient d'un `!important` Tailwind, et un commentaire disait à tort que le préfixe `!mx-0` ne fait rien | la marge est celle de l'écran qui pose le tiroir (`className`) ; `scripts/test-pas-de-pansement.ts` dénonce le `!` dans un `className` ajouté | la marge du tiroir, les dix `!` et leurs commentaires | lot de l'étiquette, 27 décembre |
| ~~le bouton « en attente de paiement » qui refusait ce que le serveur accepte~~ | « 1 234,56 » grisait le bouton de Ma TVA, accepté par le serveur ; « 1e3 » l'allumait, refusé par le serveur (« 12/03 », écrit ici d'abord, était déjà grisé : corrigé le 17 décembre par la relecture) | `montantLu`, lu une fois par écran pour le bouton, « Tout le reste » et le plafond des espèces | `Number(montant.replace(",", "."))` dans `EnAttenteDePaiement.tsx` (inventaire B, A23, venu avec le paiement) | vague 2, 17 décembre |

### Le montant d'une ligne : l'écart mesuré

Les quatre versions, mêmes entrées (les cas qui divergeaient sont désormais dans
`test-reprise-des-prix.ts` et `test-montant-de-ligne.ts`) :

| quantité × prix | la règle (décimal) | la reprise | l'écran du devis complet | la dictée (enregistrée) |
|---|---|---|---|---|
| 12,50 × 17,33 | 216,63 | 216,63 | **216,62** | **216,62** |
| 0,57 × 35,50 | 20,24 | **20,23** | 20,24 | 20,24 |
| 0,01 × 35,50 | 0,36 | 0,36 | **0,35** | **0,35** |
| « 2,5 » × 100 | 250,00 | **0,00** | 250,00 | **0,00** |
| 12,5 × −17,33 (une remise) | −216,63 | **−216,62** | **−216,62** | **−216,62** |

Sur 660 231 paires à deux décimales (la précision de la base) : l'écran et la
dictée se trompaient d'un centime **8 231 fois**, la reprise **379 fois**.

Le PDF et les totaux du devis lisent le montant ENREGISTRÉ de chaque ligne. Une
ligne ajoutée à la dictée, ou reprise des prix, sur un demi-centime, était
enregistrée un centime à côté : elle le reste (sa décision plus haut), et ce qui
s'enregistre désormais est juste.

## Les dix premiers cas qui restent, argent d'abord

« Vérifié » : lu dans le code par cette session. « Relevé » : mesuré par une
lecture parallèle, à confronter au code avant d'y toucher.

| | Cas | Où | Ce qui est faux | État |
|---|---|---|---|---|
| ~~1~~ | ~~Le chiffrage proposé ne s'additionne pas~~ | `src/server/chiffrage/moteur.ts` | ~~HT, TVA et TTC arrondis chacun de leur côté~~ | **vrai, et plus large : corrigé le 17 décembre** (vague 2) ; le HT lui-même ne valait pas sous-total plus marge |
| ~~2~~ | ~~Un paiement reçu s'écrit en nombre à virgule~~ | `src/server/repositories/paiements-facture.ts` | ~~`Number(montant).toFixed(2)`~~ | **vrai, et pire : corrigé le 17 décembre** (vague 2) ; « 1e3 » s'écrivait 1 000 € |
| ~~3~~ | ~~Un prix tapé « 1 234,56 » dans une ligne de devis devient 0~~ | `src/lib/chiffre-saisi.ts` | ~~l'espace des milliers n'est pas lu~~ | **vrai : corrigé le 17 décembre** (vague 2) pour ce qui se lit. **À moitié tenu** (revue des oublis du 17 décembre) : ce qui ne se lit pas (« 12/03 ») vaut encore 0 sans un mot, à l'écran ; un refus visible change l'écran, donc une planche d'abord (ligne « un prix ou une quantité illisible… » ci-dessous) |
| ~~4~~ | ~~Un ticket d'achat tapé « 12/03 » vaut 1 203 €~~ | `src/lib/achat-tva.ts` (`montantSaisi`) | ~~les chiffres collés~~ | **vrai : corrigé le 17 décembre** (vague 2) |
| 5 | Des lectures d'un montant tapé encore à part : neuf qui portent un nom exporté (`git grep -nE "export function (montantEcrivable\|lireMontant\|lireEurosSaisis\|montantDuTableau\|enCentimes\|capitalEnBase\|montantDicte\|montantMainDoeuvreValide\|memeValeur)\(" -- src` : 9 le 17 décembre, 8 le 18), et des copies locales nommées ci-contre ; six d'un taux ; quatorze d'une quantité | `docs/doublons-et-rustines/inventaire-B.md`, A20, A24, A25 et A26 | la vague 2 a ramené `montantLu`, `montantSaisi`, les deux écrans de paiement, le contrôle d'une ligne de devis (`nombreDeLigneLu`, ex-`nombreDeLigneAdmis`) et la ligne ouverte d'un devis vide (`ligneOuverteAEcrire`) sur `chiffreCanonique` ; et, après la revue des oublis du 17 décembre, sur `montantLu` : le prix dicté (`prixLu`), la grille de prix (A18, serveur et écran) et le prix du jour de la feuille de main d'œuvre (« 12/03 » y valait 1 203 € le jour). Restent `montantEcrivable`, `lireEurosSaisis`, `montantDuTableau`, `enCentimes` (rapprochement), `capitalEnBase`, `montantDicte` et les trois `nombre` de l'IA (A24) ; les quatorze lecteurs d'une quantité (A26 ; ~~`quantiteTapee` de la feuille de main d'œuvre : « 1/2 » vaut 12~~, ramenée le 19 décembre) ; et les six lecteurs de taux, dont « 20 % » refusé par quatre. **Trouvés par la relecture du 17 décembre, absents de cette liste jusque-là** : ~~`montantMainDoeuvreValide` (`src/lib/main-doeuvre-devis.ts`, « 1.234,56 » vide la case sans un mot, « 12 50 » vaut 1 250), la saisie de `src/components/atlas/RepartirLaMainOeuvre.tsx` (tout ce qui n'est pas chiffre retiré : « 12,50 » vaut 1 250 €)~~ **ramenées le 17 décembre au soir** (le lot du prix négatif hors des lignes, `docs/lot-prix-negatif-autres-ecrans.md`) : la première lit par `montantLu` et ne garde que son plafond au brut HT, la seconde par `lireLeNombreTape` ; et `PLAFOND_D_UN_MONTANT`, recopie du plafond d'une ligne dans `montantLu`, est retiré. Le 18 décembre, `lireMontant` de l'avoir est retiré : l'avoir lit par `lireUnMontantTape`, comme le paiement de la facture (sa réponse « Oui un nombre négatif ne doit pas passer », même document). Restent `quantiteLue` du devis d'arrosage (`src/lib/arrosage/devis-du-plan.ts`, « 12/03 » vaut 1 203), ~~`memeValeur` (`src/lib/hausse-du-devis.ts`)~~ (ramenée le 27 décembre, `src/lib/euros.ts`) et `d()` (`src/lib/exigibilite-tva.ts`). Le 19 décembre (`docs/lot-petits-defauts.md`, `ARCHITECTURE.md` §731), trois de plus lisent par la lecture commune, avec leur borne : `montantEcrivable` (l'écran Prix et l'assistant ; sa lecture d'un `number`, que plus personne n'appelait, est retirée, et ses décimales se comptent telles que tapées, `decimalesTapees`), `quantiteTapee` de la feuille de main d'œuvre (« -5 » valait 5) et le taux d'un ticket (`tauxSaisi`, borné à `TAUX_TVA_MAXIMAL`, quand « 1000 » faisait tomber l'écriture). Trop large pour une vague de cinq : la suivante | relevé, en partie fait |
| 6 | La main d'œuvre dictée se répartit à la dizaine | `src/lib/main-oeuvre-dictee.ts` | 1 000 € sur une grille à 333,33 s'écrivent 330 et 670 | relevé |
| 7 | Une date de règlement impossible passe | dates de règlement et d'échéance | « 2026-02-30 » accepté, alors que `estUnJourValide` le refuse | relevé |
| 8 | Le compteur des connexions ratées se tait s'il ne peut plus écrire | `src/server/repositories/tentatives-connexion.ts:138` (et `:72`, `:155`) | un `catch` muet : si la table refuse, la protection contre les essais en rafale est coupée sans un mot | vérifié |
| 9 | Le droit de facturer est accordé par défaut | `src/server/repositories/contrats-entretien.ts:526-531` | `peutFacturer = true` : un appelant qui oublie le cinquième argument fait facturer un salarié | vérifié |
| 10 | Une facture peut se figer sans émetteur | `src/server/repositories/factures.ts:359` (`identiteDeLEmetteur`) | `e?.nom ?? ""` : entreprise introuvable, facture émise sans nom ni SIRET au lieu d'un refus ; même repli sur le FEC et l'attestation de caisse | vérifié |

## Le reste, par domaine (les vagues suivantes)

Une vague, un domaine, trois à cinq corrections, chacune avec son test rouge.

### Argent, suite

| Cas | Où | Écart | État |
|---|---|---|---|
| le nombre rendu par l'IA, trois copies identiques (`nombre` local) | `lire-ticket.ts`, `lire-allure-devis.ts`, `lire-croquis.ts` (inventaire B, A24) | « 12/03 » rendu par le modèle donne 1 203 € sur le ticket, « 1e3 » 13. Le compteur ne les voit plus depuis que `nombre` n'est plus exporté (vague 2) : cette ligne les tient | vérifié |
| un prix ou une quantité illisible dans une ligne de devis vaut 0 sans un mot | `normaliser` (`ChampsDuDevis.tsx`) par `nombreSaisi` | « 12/03 » tapé dans un prix devient 0 ; l'inventaire B (A21) propose un refus visible, qui demande une planche d'abord | vérifié |
| un délai de paiement illisible s'imprime « à réception » | `informations/actions.ts:918-920` (`Number()` sans contrôle), `conditions-documents.ts:140-143` (`?? 0`) | « trente » donne 0 jour sur les devis et factures | vérifié |
| la TVA d'un HT écrite neuf fois, la TVA tirée d'un TTC deux fois | inventaire B, A12 | aucun écart mesuré sur des données réelles | relevé |
| euros vers centimes écrit neuf fois (`enCentimes` ×2, `centimes` ×4, `centimesDe`…) | inventaire B, A15 ; inventaire A | écart seulement sous le centime ; `dossier-du-comptable.ts:22` compte 0 pour un montant vide | relevé |
| moyenne des prix, ~~prix unitaire appris~~ | inventaire B (A8) | un centime dans 24 % et 4 % des cas essayés. Le prix au mètre et à la tonne appris d'un devis se divise en décimal depuis le 17 décembre (`apprendre-grille.ts`, revue des oublis de la vague 2 : 1,13 € pour 2 m s'apprenait 0,56 €) | relevé ; le prix appris corrigé |
| un taux écrit deux fois (`tauxLisible`), et une troisième fois par `chiffreLisible` | `reduction-devis.ts:324`, `tva-par-taux.ts:356`, `chiffre-saisi.ts` | une seule arrondit ; aucun écart sur des taux de la base | vérifié |
| un montant écrit en euros par neuf formateurs locaux (`euros`) | `devis/[jeton]/page.tsx` (la page du client), `RepartirLaMainOeuvre.tsx` (« 12,5 € »), `pour-mon-comptable.ts` et `dossier-comptable-pdf.ts` (la même enveloppe deux fois)… | une même somme s'écrit de trois façons | vérifié |
| le PDF d'une facture absent du stockage, sans trace | `envois-factures.ts:360`, `envois-devis.ts:916`, quatre routes `api/…/pdf` | `catch` muets ; l'avoir, lui, journalise | relevé |
| le lien de facture rend le message brut d'une exception | `facture/actions.ts:304` | aucun journal, et un message interne peut atteindre l'écran | relevé |
| `\|\| 0` et `?? 0` sur des montants obligatoires | `bilan-periode.ts:57-69`, `acomptes-facture.ts:162, 167`, `acomptes-devis.ts:120`, `pour-mon-comptable.ts:400, 506` | morts aujourd'hui (colonnes non nulles) ; un vide compterait 0 | relevé |
| ~~une ligne de facture corrigée accepte un nombre négatif ou démesuré~~ | `src/server/repositories/factures.ts`, `lire` de la correction d'une ligne | **corrigé le 17 décembre** sur sa réponse (le refuser) : lu par `lireLeNombreTape`, la règle du devis, le négatif et le démesuré se refusent avec leur phrase (`ARCHITECTURE.md` §726 et §729). Le même prix négatif hors des lignes (achats, grille, tarifs, main d'œuvre) : `TODO.md` | corrigé |
| l'autoliquidation d'un chantier introuvable vaut « non » | `preparation-envoi.ts:402, 410` | facture sans la mention, au lieu d'un refus | relevé |
| des défauts de paramètres qui ne servent qu'aux suites | `sansTva = false`, `sousTraitance = false`, `alsaceMoselle = false`… | un appelant neuf qui les oublie facture avec TVA, sans erreur de type | relevé |
| la période de TVA écrite deux fois | `pour-mon-comptable.ts:467`, `periode-tva.ts:95` | « 1ᵉʳ trimestre » contre « 1er trimestre » | corrigé le 20 décembre 2026 : `rangDuTrimestre` (`src/lib/periode.ts`), que les deux emploient, écrit « 1ᵉʳ trimestre » (sa décision) |
| une somme décimale écrite en ligne (`reduce((s, x) => s.plus(…), new Decimal(0))`), que `sommeDesMontants` (`src/lib/euros.ts`) fait | `git grep -n -E 'reduce\(\(\w+, \w+\) => \w+\.plus\(' -- src` : 34 hors de `euros.ts` (`proposition-prix.ts`, `reduction-devis.ts`, `tva-par-taux.ts`, `factures.ts:3307`…), relevé le 28 décembre 2026 par la revue du lot de la facture en cases | aucun écart mesuré ; beaucoup gardent un `Decimal` pour la suite du calcul, ou arrondissent autrement (`toFixed()` sans centimes) : chacune demande ses suites. Les trois du lot (`devis-pdf.ts`, `facture-pdf.ts`, `totalRecu`) passent par `sommeDesMontants` | relevé |

### Sécurité

| Cas | Où | État |
|---|---|---|
| la garde du patron avale toute panne (23 fois) | `try { exigerProprietaire } catch { "Seul le patron…" }` dans les actions des Réglages : une panne de base se lit comme un refus de rôle | relevé |
| « devis prêt » rend 401 pour toute erreur, l'import rend 404 | `api/chantiers/[chantierId]/devis-pret/route.ts:83`, `src/server/import/garde.ts:15` | relevé |
| deux `ajouterPrestationAction` portent deux contrôles d'accès sous le même nom | `informations/actions.ts:65`, `paysage/fiche/composer/actions.ts:43` | relevé |
| l'adaptateur S3 lit et efface toute clé sans la contrôler, le local la borne | `src/server/storage/s3-storage.ts` | relevé |
| la forme d'un identifiant recopiée, sous deux formes (stricte, et « trente six signes » qui laisse passer `------…`) | `git grep -nE '\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}\|\[0-9a-f-\]\{36\}' -- src ':!src/lib/identifiant.ts'` : 29 lignes, 28 fichiers avant le 21 décembre 2026 ; 4 lignes, 4 fichiers après | fondu le 21 décembre 2026 (lot « sans banque, la suite ») : 24 fichiers appellent `estUnIdentifiant` (`src/lib/identifiant.ts`). Les 4 lignes restantes extraient un identifiant d'un texte plus long (adresse, nom de clé, repère de ligne) : un autre calcul, laissé |

### Dates

| Cas | Où | État |
|---|---|---|
| ~~le jour et le mois de l'abonnement lus en UTC~~ | `jourEnLettres`, `jourEtMoisEnLettres` et le carré de l'échéance (`carreDeLEcheance`, une fois pour la ligne et pour le changement de formule) lisent l'instant par `jourIso` ; la table des mois abrégés n'est plus que dans `jour.ts` (`moisAbrege` retirée) | corrigé le 20 décembre |
| ~~des dates et des heures écrites par le navigateur ou le serveur, à côté de `jour.ts`~~ | le jour de semaine, le carré d'un jour (`carreDeLEcheance` et six écrans ; `carreDuJour` des terminés passe par la règle), l'heure (`heure()`, `heureDeParis`, `heureDeLAtelier`, trois heures écrites sur place ; « Dernier essai » des réglages écrivait l'heure UTC), cinq dates en chiffres par `toLocaleDateString` | **corrigé le 20 décembre 2026** : `jourDeLaSemaine`, `jourEnCarre`, `heureDite` (`jour.ts`) ; la garde « aucune date ni heure ne s'écrit par le navigateur » de `test-premier-du-mois` |
| ~~la fiche de sécurité datée dans le fuseau du serveur, l'heure à Paris~~ | `fiche-securite-pdf.ts`, sa fiche à l'écran et la liste des fiches : le jour se lit à Paris (`jourIso`), comme l'heure | corrigé le 19 décembre |
| ~~le PDF du contrat d'entretien daté en UTC~~ | `repositories/contrats-entretien.ts` : son `jourIso` à lui retiré pour celui de `jour.ts` ; vingt autres instants coupés en UTC dans `src`, et dix-sept suites et scripts, passent par le jour du patron (`scripts/test-jour-du-patron.ts` les compte) | corrigé le 20 décembre |
| ~~les demi-journées d'un seul chantier relues à la main ; la pose du même chantier, encore recopiée ; leur règle réécrite~~ | les demi-journées : `factures.ts`, `creneaux-poses.ts`, `heures-d-intervention.ts` et `chantiers.ts` lisent `lireLesCreneaux` (`creneaux-poses.ts`), `envois-devis.ts` par `lireCeQuIlOccupe`, à côté de leur écrivain `ecrireLesCreneaux` (le retrait du planning les efface seul, `deplanifierDansLaTransaction`) ; `git grep -n "from(creneauxChantier)" -- src` : 3 (celle-là, la lecture groupée `creneauxParChantier` de `occupation-chantiers.ts`, l'export de l'entreprise). La pose d'UN chantier : `lireLaPose` (`git grep -n "lireLaPose(" -- src`, 1 définition et 6 appels, dont poser une moitié, déplacer et les équipes), qui écarte le supprimé ; ce qu'il occupe : `lireCeQuIlOccupe` (3 appels). La règle : `creneauxOccupes` partout, `heures-d-intervention.ts` et `jours-travailles.ts` la réécrivaient ; `rappels.ts` recopiait `creneauxParChantier` | **corrigé le 30 décembre 2026** (`docs/lot-batterie-commune-29-decembre.md`) : quatre lectures de la pose fondues (`lirePose` de `chantiers.ts` retirée), trois compositions « pose puis règle » fondues, deux règles réécrites et une lecture groupée recopiée retirées. Les deux lectures qui ne disaient pas la même chose d'un chantier supprimé (`factures.ts`, l'écrivain) suivent `lireLaPose` : aucune porte ne fait revenir un chantier supprimé (`git grep -n "deletedAt: null" -- src/server` ne touche que les fournisseurs). Le tri des « demi » inconnus (cinq, dans `occupation-chantiers.ts` deux fois, `jours-travailles.ts`, `zones-deplacement.ts`, `rangerParDemi`) est retiré : la colonne est typée `Moment` (`schema.ts`), comme la base la contraint (migrations 0058 et 0085). Le départ aussi : `creneau_debut` est typée `Moment` (le CHECK de la 0019), et sa règle du vide (le matin) n'est plus écrite qu'une fois, `departDuChantier` (`disponibilites.ts`) ; `git grep -nE 'creneauDebut === "apres_midi" \?' -- src` : 0 (6 avant), et la copie morte de `planning-jour.ts` part. Les copies de `creneauxOccupes` sous `src/app`, `src/components` et `src/lib` (`outils-du-planning.ts`, `useOccupation.ts`, `hivernage.ts`) l'appellent ; `git grep -n "creneauxPoses(" -- src` : 2 appels, la règle et l'occupation. Les absences (`equipe-absente.ts`) jugeaient le bloc recalculé d'un chantier morcelé : elles lisent ses morceaux, au planning comme au serveur |
| ~~le jour d'après écrit quatre fois : `lendemain`~~ ; la veille deux fois, et onze autres décalages d'un jour écrits à la main | `lendemain` dans `dates-du-mois.ts`, `jours-d-ecole.ts`, `pour-mon-comptable.ts`, `absences-equipe.ts` ; `ajouterUnJour` (`agenda-externe.ts`) ; `veille` dans `absences-equipe.ts` et `ma-banque-en-mots.ts` ; `plusDeJours` (`PlanningClient.tsx`), `decaler` (`jours-feries.ts`), `seuilMemoireCalendrier`, `debutDesTickets`, la marge et `jourSuivantOuvre` (`disponibilites.ts`), `plusDesJours` (`relances-facture-cause.ts`), `envois-devis.ts`, `preparation-envoi.ts` ; puis la revue en a trouvé dix de plus : `jourPlus` (`urssaf/branchement.ts`), le lendemain de `mon-annee.ts`, `finDuDelai` (`accord-avant-le-delai.ts`), l'échéance la plus lointaine (`FactureClient.tsx`), l'échéance qui suit l'envoi et son plafond (`echeance-facture.ts`), `dansDelaiRetractation` (`jour.ts`), `lundiDe` (`PlanningClient.tsx`), et le jour zéro d'Excel écrit deux fois (`import-tableau.ts`, `xlsx.ts`) ; cinq suites gardaient le leur | **corrigé le 30 décembre 2026** : une seule écriture, `jourDecale` (`src/lib/jour.ts`), que `lendemain` et `veille` nomment ; `git grep -nE "function (lendemain\|veille\|ajouterUnJour\|plusDeJours\|decaler)\b" -- src` : 2 (`lendemain`, `veille` de `jour.ts`) et le `decaler` géométrique de l'arrosage, qui n'est pas un jour. La dette de `scripts/_doublons.mjs` a perdu `lendemain` (3 exportés, 1 local) ; `scripts/test-jour-du-patron.ts` compte dix coupes en UTC de moins. Restent hors de cette règle les boucles sur un `Date` (`calendrier.ts`, `mois.ts`, `jours-travailles.ts`) et les instants (`rappels.ts`, `retours-intervention.ts`, `midiDuPatron`) : elles ne décalent pas un jour écrit |
| `grilleDuMois(2026, 12)` : décembre dans un fichier, janvier 2027 dans l'autre | `calendrier.ts:54`, `mois.ts:47` | relevé |
| des tables des mois, trois façons d'écrire le premier du mois (« 1 », « 1er », « 1ᵉʳ ») | Le 19 décembre, « 1 » est parti : dix-neuf `toLocaleDateString` et cinq dates recomposées écrivaient « 1 août », elles passent par `jour.ts`. Puis, avant la batterie : la table des mois n'existe plus que dans `jour.ts` (`MOIS_LONGS` ; `git grep -nE '"janvier", *"février"' -- src ':!src/app/design'` : 1, 7 le matin), les copies du quantième « 1er » (`MonAnnee.tsx`, `PlanningClient.tsx`, `ContratClient.tsx`) sont retirées, « du … au … » s'écrit une fois (`duJourAuJour`), le titre d'un mois aussi (`moisEtAnnee`, `moisEnTitre`), « 1er trimestre » aussi (`rangDuTrimestre`). `scripts/test-premier-du-mois.ts` refuse le retour de chacune. Reste « 1ᵉʳ » (`pour-mon-comptable.ts`, `jours-travailles.ts`, et l'accès du comptable par `jourComplet`) : laquelle garder est sa décision ; ces deux copies se fondent ensuite | « 1 », les tables et les copies de « 1er » corrigés ; puis, le 20 décembre 2026, sa décision « 1ᵉʳ » : le rang s'écrit une fois (`rangEcrit`, `src/lib/jour.ts`), `jourEnMots` et `jourComplet` retirées, le papier écrit « 1er » par `pourLePapier` et `policeSansExposants` |
| ~~la période d'un dossier ou d'un contrat recomposée quatorze fois ; « 20/12/2026 » neuf fois, « 05/10 » trois fois ; « 1 déc. 2026 » sur la fiche d'un client~~ | `acces-comptable.ts`, `attestation-comptable.ts`, `retour-comptable.ts`, `dossier-comptable-pdf.ts`, `contrats-entretien.ts`, les écrans du comptable ; `documents-du-client.ts` ; huit fichiers pour la date en chiffres | un dossier d'un jour se lisait « du 1ᵉʳ décembre 2026 au 1ᵉʳ décembre 2026 » ; la fiche écrivait « 1 déc. » | **corrigé le 20 décembre 2026** : `duJourAuJourEnEntier`, `dateAbregee`, `jourEtMoisEnChiffres`, `jourNumerique` (`jour.ts`) ; la garde « aucune date ne se recompose hors de jour.ts » de `test-premier-du-mois` |

### Textes et imports

| Cas | Où | État |
|---|---|---|
| 39 fichiers font leur propre `normalize("NFD")` | `src/lib/` | relevé |
| vingt scripts de planche passent les conditions d'un compte neuf par l'écran au lieu de les accepter en base comme les suites (`enregistrerAcceptations`, `scripts/_entreprise-d-essai.ts`), avec des attentes d'une durée fixe ; dix scripts de planche et cinq suites posent le mot de passe d'un compte d'essai par leur propre `UPDATE` | `git grep -l -e 'url()' --and -e documents-legaux -- appli/scripts ':!appli/scripts/parcours-inscription'` : 20 ; `git grep -l "UPDATE users SET password_hash" -- appli/scripts` : 10 ; dans `scripts/`, 7 fichiers, dont `_test-db.ts` (la fonction commune) et deux suites qui éprouvent le refus d'`atlas_app` (`test-secret-authentification-db.ts`, `test-mot-de-passe-oublie-db.ts:229`), donc 5 copies. Depuis le 30 décembre 2026, le moteur commun entre et attend sans durée fixe (`entrer`, `aller`, `auRepos`, `scripts/planche-figee/figer.mjs`) et `poserLeMotDePasse` (`scripts/_test-db.ts`) pose le mot de passe : une planche neuve les appelle. Les copies restent : chaque planche fige son écran un jour donné, sur un serveur donné, et sa conversion ne se rejouerait pas ; les suites se convertiront quand leur lot les touchera | relevé le 30 décembre 2026 |
| deux mises en groupes du SIRET | `siretLu` (`src/lib/siren.ts:22`, la règle de toute pièce et de l'e-mail du registre) ; `siretLisible` (`src/lib/recapitulatif-compte.ts:67`), qui rend le texte tapé quand il n'a pas quatorze chiffres, là où `siretLu` rend `null`. Vu le 28 décembre 2026, au neuvième temps du lot « Ce que vous facturez », hors de son périmètre | relevé |
| ~~trois copies de « en mots » (`normaliser`), quarante et une de la capitale en tête~~ | `mode-emploi.ts`, `perimetre-assistant.ts`, `retouches-devis.ts` ; la capitale dans trente-six fichiers de `src/lib`, `src/server` et des écrans (`maj`, `majuscule`, `capitale`, `enPhrase` et des lignes recopiées) | **corrigé le 20 décembre 2026** : `normaliserEnMots` (`recherche-client.ts`), `enCapitale` (`src/lib/capitale.ts`, `scripts/test-une-seule-capitale.ts`) |
| ~~deux routes écrivaient le nom d'un fichier remis à côté de `enTetesDeRemise`~~ | `fournisseurs/devis/[id]/route.ts`, `api/mes-donnees/route.ts` | **corrigé le 20 décembre 2026** ; la garde de `test-remise-de-fichier` refuse un `filename=` hors de `remise-de-fichier.ts` |
| ~~treize scripts cherchaient Chromium à leur façon, à côté de `cheminDuNavigateur()`~~ | six chemins `chromium-1194` en dur (la version n'existe plus), cinq `/opt/pw-browsers/chromium`, `navigateurPreInstalle` (`test-motif-avoir-lisible.ts`) et `pre()` (`capture-facture-sans-devis.mts`) | **corrigé le 20 décembre 2026** ; `scripts/test-navigateur.ts` refuse `executablePath:` sans `cheminDuNavigateur` et tout chemin `pw-browsers` dans le code |
| deux `memeAdresse` qui ne disent pas la même chose | `adresses.ts:21`, `suggestions-adresse.ts:129` : « 10 rue X. » et « 10 rue X » | relevé |
| deux lectures d'un CSV, deux décodages d'un fichier | `import-tableau.ts`, `lire-csv.ts`, `decoder-texte.ts` : un guillemet au milieu d'une case avale le séparateur | relevé |
| l'accord d'un nom après un nombre, écrit en ligne | Le 19 décembre, la règle (« le pluriel commence à deux ») vit dans `src/lib/accord.ts` ; ses cinq copies `pluriel` et `compteDuContrat` sont retirées (`scripts/test-accord.ts` refuse leur forme), et les phrases qui l’oubliaient la suivent (leur liste : `docs/lot-petits-defauts.md`) (« Paiement à 1 jour », « 1 photo au plus à la fois », « 1,50 € noté », « 1,5 jour »). Restent des conditions en ligne `> 1 ? "s"` (`git grep -nE '> ?1 \? "[a-z]*"' -- src`, hors maquettes : 118 lignes le 19 décembre) : lues une à une, elles portent sur des nombres entiers, où « > 1 » et « < 2 » disent la même chose. Les fondre est une vague à elle | règle unique ; les conditions en ligne relevées |
| les nombres dits en lettres, lus par six tables | Le 19 décembre, avant la batterie : une seule lecture, `enChiffres` et `SUITE_DE_MOTS_NOMBRES` (`src/lib/nombres-dictes.ts`), où deux nombres voisins restent deux nombres. Les tables de `parse.ts` (retiré), de `dureeDictee`, de `quantiteDictee`, de `mesures-arbre.ts` et du motif de l'analyse d'une demande sont retirées (`git grep -lP 'deux: ?2\b\|\\\\?bdeux\\\\?b\|[\|]deux[\|]' -- src ':!src/app/design'`: 1 fichier, 6 le matin). Elles s'arrêtaient à trois ou à dix (« quatre sacs » comptait un sac, « douze jours » une journée), et celle des mesures additionnait (« quinze-vingt mètres » faisait 35 m) | corrigé |
| deux listes des mots d'une voie, qui ne portent pas les mêmes mots | `import-pieces.ts` (`VOIES`, reprise par la photo d'un devis le 17 décembre), `commune-adresse.ts` (`EST_UNE_VOIE` : « ruelle », « villa », « zac »… que l'autre n'a pas). `import-tableau.ts` tient une table des abréviations, autre contrat | relevé le 17 décembre (`docs/lot-photo-d-un-devis.md`) |
| le test « est un objet » écrit en ligne ou en petite fonction locale, à côté de `objet` (`src/lib/logo-de-la-photo.ts`) | `git grep -n -E 'typeof [a-zA-Z_.]+ === "object"' -- src` : 32 lignes le 27 décembre 2026, dont quatre `estObjet` privés (`arrosage/plan-enregistre.ts`, `fiche-securite.ts`, `recaler-sur-la-base.ts`, `paiement/stripe.ts`). Le service de la photo s'y est rangé ce jour-là ; `places-du-papier.ts` ne peut pas l'importer (`logo-de-la-photo.ts` l'importe) : la règle doit descendre dans un module plus bas | relevé le 27 décembre 2026 (`docs/lot-ce-qui-manquait.md`) |
| « a, b et c » écrit en ligne une douzaine de fois | Le 27 décembre 2026 (méthode des taux), une écriture partagée, `enListe` (`src/lib/en-liste.ts`), que `attestation-fiscale.ts` et `methode-des-taux.ts` prennent. Restent les copies de `git grep -n 'slice(0, -1).join(", ")' -- src` (11 lignes ce jour hors `en-liste.ts`, dont `jour.ts`, `jours-feries.ts`, `contrats-entretien.ts`, `FeuilleAchat.tsx` ; une dit « ou » : pas la même phrase) | règle unique ; les copies relevées |
| deux règles du téléphone français | `coordonnees-dictees.ts` (`TELEPHONE`, reprise par la photo d'un devis), `import-pieces.ts` (la sienne, plus stricte, avec des groupes pour le réécrire). Les unir change ce que l'import de ses anciennes pièces accepte | relevé le 17 décembre (même lot) |
| les rangées à pastille d'un réglage, écrites en ligne | `ChoixEnPhrases` (`src/components/atlas/reglages/`) tient « Je reverse ma TVA aux impôts », « Un acompte ou un règlement paie » et « Vous facturez » ; `ChoixEnRangees`, la même pièce écrite par le lot « Ce que vous facturez », est retirée à la fusion du 28 décembre 2026. Restent des copies au dessin voisin, titre en 18 px ou marges à elles (`git grep -ln 'absolute left-\[34px\]' -- src ':!src/components/atlas/reglages/ChoixEnPhrases.tsx'` : 5 fichiers le 28 décembre, `ZonesDeDeplacement.tsx`, `ConditionsClient.tsx`, `NumeroClient.tsx`, `Organigramme.tsx`, `ImporterTableau.tsx`). Les fondre change le dessin de cinq écrans : une vague à elle, planche d'abord | relevé le 27 décembre (`docs/lot-ce-que-vous-facturez.md`) |
| sept copies du nettoyage d'un champ rendu par un modèle (« null » ou vide vaut rien) | `git grep -n '=== "null"' -- src` : `attestation-lue.ts:47`, `document-vehicule-lu.ts:45`, `ticket-imprime.ts:32`, `lire-allure-devis.ts:243`, `lire-croquis.ts:226`, `lire-ticket.ts:204`, `observation.ts:222`. Le 27 décembre 2026, la règle commune est née (`champDuModele`, `src/lib/json-du-modele.ts`), lue par le devis d'un fournisseur et l'étiquette ; les sept autres diffèrent (borne de longueur, espaces resserrés ou non, nombre accepté ou non) : les fondre change ce que lisent l'attestation, le ticket, le croquis et le diagnostic | relevé |
| ~~trois « Cause lit le devis » et quatre « Annuler » sous une feuille, recopiés~~ | la fiche d'un fournisseur (3 lignes), `FeuilleDuTaux.tsx`, `FeuilleMainDoeuvre.tsx` et la fiche (2) | **corrigé le 27 décembre 2026** : `CauseLit` (dans la fiche), `AnnulerLaFeuille` (`src/components/atlas/AnnulerLaFeuille.tsx`) |
| ~~trois phrases pour refuser la même hausse, et trois nettoyages du nom d'un prix~~ | `RepriseDuDevis.tsx` et `devis-complet/actions.ts` (« Entre 0,1 et 100 %. »), `lireUneHausse` (une autre) ; `ajouterPrixAction`, `prendreLesLignes`, `lignesDuTableau` | **corrigé le 27 décembre 2026** : `HAUSSE_REFUSEE` (`src/lib/hausse-du-devis.ts`), `nomDuPrix` (`src/lib/prix-achat.ts`) |
| ~~ce que la saisie porte pour la fiche d'un client, lu deux fois~~ | la reprise d'un chantier tenait sa copie de l'e-mail, du canal et de l'adresse, et ne passait à la porte de la fiche que ses numéros | `ceQuiVaSurSaFiche`, `src/lib/saisie-fiche-client.ts` | la copie de `reprendreChantierAction` (`src/app/chantiers/[id]/coordonnees/actions.ts`) | batterie commune, 28 décembre |

### Les homonymes qui ne sont pas la même règle (32 noms)

Ils ne trompent pas un calcul : ils trompent celui qui lit. La correction est de
renommer la copie qui a le moins d'appelants (liste et noms proposés :
`inventaire-A.md`, sections 2 et 4). Trois d'entre eux forcent déjà un alias à
l'import (`ajouterPrestationEntretien`, `ceQueLaFicheDitDeLUrssaf`,
`tauxEnMots`).

### Rustines écrites et toujours vivantes

| Cas | Où | État |
|---|---|---|
| huit `<img>` assumés, quand `TODO.md` en compte sept | `src/app/paysage/arrosage/` | relevé |
| un « pansement » sans la formule exacte, donc invisible au contrôle | `src/server/ai/tools/chantier-vise.ts:50` | relevé |
| un `setTimeout(…, 0)` qui contourne une règle de lint | `AnnonceTransmission.tsx:36` | relevé |
| un import jamais appelé | `tauxLisible` dans `src/server/pdf/document-commun.ts:37` | vérifié |
