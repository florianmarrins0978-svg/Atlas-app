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

| | 16 décembre, avant | après la vague 1 |
|---|---|---|
| noms de fonction exportés par plusieurs fichiers de `src/` | 56 noms, 127 fichiers | 53 noms, 120 fichiers |
| fonctions locales qui portent le nom d'une fonction exportée ailleurs | 55 noms, 104 copies | 54 noms, 103 copies |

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
| 1 | Le chiffrage proposé ne s'additionne pas | `src/server/chiffrage/moteur.ts` | HT, TVA et TTC arrondis chacun de leur côté : 292,64 + 58,53 = 351,17, TTC annoncé 351,16 (3 000 cas sur 10 001) | relevé |
| 2 | Un paiement reçu s'écrit en nombre à virgule | `src/server/repositories/paiements-facture.ts:306, 606, 653` | `Number(montant).toFixed(2)` : « 1,005 » s'écrit 1,00 quand la vérification le lit 1,01 | vérifié |
| 3 | Un prix tapé « 1 234,56 » dans une ligne de devis devient 0 | `ChampsDuDevis.tsx` (`normaliser`), `src/lib/chiffre-saisi.ts` | l'espace des milliers n'est pas lu ; l'écran des prix, lui, l'accepte | relevé |
| 4 | Un ticket d'achat tapé « 12/03 » vaut 1 203 € | `src/lib/achat-tva.ts:71` (`montantSaisi`) | tout ce qui n'est pas chiffre est retiré, puis les chiffres collés | relevé |
| 5 | Treize lectures d'un montant tapé, six d'un taux | `docs/doublons-et-rustines/inventaire-B.md`, A20 et A25 | « 20 % » refusé par quatre lecteurs de taux sur six ; le bouton TVA en attente refuse ce que le serveur accepte | relevé |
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
| un délai de paiement illisible s'imprime « à réception » | `informations/actions.ts:918-920` (`Number()` sans contrôle), `conditions-documents.ts:140-143` (`?? 0`) | « trente » donne 0 jour sur les devis et factures | vérifié |
| la TVA d'un HT écrite neuf fois, la TVA tirée d'un TTC deux fois | inventaire B, A12 | aucun écart mesuré sur des données réelles | relevé |
| euros vers centimes écrit neuf fois (`enCentimes` ×2, `centimes` ×4, `centimesDe`…) | inventaire B, A15 ; inventaire A | écart seulement sous le centime ; `dossier-du-comptable.ts:22` compte 0 pour un montant vide | relevé |
| moyenne des prix, prix unitaire appris | inventaire B | un centime dans 24 % et 4 % des cas essayés | relevé |
| un taux écrit deux fois (`tauxLisible`), et une troisième fois par `chiffreLisible` | `reduction-devis.ts:324`, `tva-par-taux.ts:154`, `chiffre-saisi.ts` | une seule arrondit ; aucun écart sur des taux de la base | vérifié |
| un montant écrit en euros par neuf formateurs locaux (`euros`) | `devis/[jeton]/page.tsx` (la page du client), `RepartirLaMainOeuvre.tsx` (« 12,5 € »), `pour-mon-comptable.ts` et `dossier-comptable-pdf.ts` (la même enveloppe deux fois)… | une même somme s'écrit de trois façons | vérifié |
| le PDF d'une facture absent du stockage, sans trace | `envois-factures.ts:360`, `envois-devis.ts:916`, quatre routes `api/…/pdf` | `catch` muets ; l'avoir, lui, journalise | relevé |
| le lien de facture rend le message brut d'une exception | `facture/actions.ts:304` | aucun journal, et un message interne peut atteindre l'écran | relevé |
| `\|\| 0` et `?? 0` sur des montants obligatoires | `bilan-periode.ts:57-69`, `acomptes-facture.ts:162, 167`, `acomptes-devis.ts:120`, `pour-mon-comptable.ts:400, 506` | morts aujourd'hui (colonnes non nulles) ; un vide compterait 0 | relevé |
| l'autoliquidation d'un chantier introuvable vaut « non » | `preparation-envoi.ts:402, 410` | facture sans la mention, au lieu d'un refus | relevé |
| des défauts de paramètres qui ne servent qu'aux suites | `sansTva = false`, `sousTraitance = false`, `alsaceMoselle = false`… | un appelant neuf qui les oublie facture avec TVA, sans erreur de type | relevé |
| la période de TVA écrite deux fois | `pour-mon-comptable.ts:467`, `periode-tva.ts:105` | « 1ᵉʳ trimestre » contre « 1er trimestre » | relevé |

### Sécurité

| Cas | Où | État |
|---|---|---|
| la garde du patron avale toute panne (23 fois) | `try { exigerProprietaire } catch { "Seul le patron…" }` dans les actions des Réglages : une panne de base se lit comme un refus de rôle | relevé |
| « devis prêt » rend 401 pour toute erreur, l'import rend 404 | `api/chantiers/[chantierId]/devis-pret/route.ts:83`, `src/server/import/garde.ts:15` | relevé |
| deux `ajouterPrestationAction` portent deux contrôles d'accès sous le même nom | `informations/actions.ts:65`, `paysage/fiche/composer/actions.ts:43` | relevé |
| l'adaptateur S3 lit et efface toute clé sans la contrôler, le local la borne | `src/server/storage/s3-storage.ts` | relevé |

### Dates

| Cas | Où | État |
|---|---|---|
| le jour et le mois de l'abonnement lus en UTC | `abonnements.ts:973, 983` contre `jour.ts`, `outils-du-planning.ts` : le prélèvement du 9 s'affiche le 8 près de minuit | relevé |
| la fiche de sécurité datée dans le fuseau du serveur, l'heure à Paris | `fiche-securite-pdf.ts:81` | relevé |
| le PDF du contrat d'entretien daté en UTC | inventaire B | relevé |
| `grilleDuMois(2026, 12)` : décembre dans un fichier, janvier 2027 dans l'autre | `calendrier.ts:54`, `mois.ts:47` | relevé |
| huit tables des mois, trois façons d'écrire le premier du mois (« 1 », « 1er », « 1ᵉʳ ») | `jour.ts:157` promet pourtant « une seule table » | relevé |

### Textes et imports

| Cas | Où | État |
|---|---|---|
| 39 fichiers font leur propre `normalize("NFD")` | `src/lib/` | relevé |
| deux `memeAdresse` qui ne disent pas la même chose | `adresses.ts:21`, `suggestions-adresse.ts:129` : « 10 rue X. » et « 10 rue X » | relevé |
| deux lectures d'un CSV, deux décodages d'un fichier | `import-tableau.ts`, `lire-csv.ts`, `decoder-texte.ts` : un guillemet au milieu d'une case avale le séparateur | relevé |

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
