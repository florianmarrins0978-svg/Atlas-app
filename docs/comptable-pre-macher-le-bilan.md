# Prémâcher le bilan du comptable : ce que Cause peut faire, et ce qui lui reste

*8 décembre 2026. Ta demande, avec la plaquette du bilan qu'un cabinet a remise à
ton patron : « est-ce qu'il est possible pour nous de lui prémâcher le travail ?
Il y a des pages qu'on ne pourra pas faire, mais il y en a peut-être certaines
qu'on peut déjà lui faire. »*

La planche : `appli/soignee/comptable-cloture.html`.

**La plaquette reçue n'entre pas dans le dépôt** : elle appartient à une autre
entreprise, et ce dépôt est public. Aucun nom, aucun chiffre n'en est repris
ici ni dans la planche ; seuls la structure du document et les numéros de case
des formulaires officiels le sont.

---

## 1. Le verdict

| | |
|---|---|
| **Les 32 pages** | aucune ne vaut d'être faite par Cause : le logiciel du cabinet les imprime toutes seules, en une minute, une fois ses comptes arrêtés |
| **Ce qui lui coûte vraiment** | les **travaux de fin d'exercice** : aller chercher, au jour de la clôture, ce que les clients doivent, les travaux faits et pas facturés, ce qui a été facturé ou encaissé d'avance, le matériel acheté, le prêt, le stock |
| **Ce que Cause sait déjà** | la plupart de ces faits : factures, paiements, planning, devis et acomptes, banque |
| **La proposition** | un **dossier de clôture** : 8 pages préparées par Cause, chacune avec la case du bilan qu'elle remplit, et 6 questions pour ce que toi seul sais |
| **Rien n'est codé** | la planche attend ton choix (CLAUDE.md §3 bis) |

---

## 2. Deux prémisses à corriger

**« Les comptables utilisent Pennylane. »** En partie seulement. Cette plaquette
a été produite avec **Cegid**, qui reste le premier éditeur des cabinets.
Pennylane annonce entre 6 000 et 7 500 cabinets clients selon ses pages, ACD
environ 3 500, pour environ 19 500 établissements d'expertise comptable en
France. Pennylane équiperait donc au plus un cabinet sur trois, et ces chiffres
viennent des éditeurs eux-mêmes. **Confiance : moyenne** ; une enquête
indépendante récente la ferait bouger.

Conséquence : bâtir pour Pennylane seul laisserait de côté la majorité des
comptables. Le format que **tous** lisent est le FEC, avec un PDF et un tableur.
Cause les produit déjà (§4).

**« On peut lui faire certaines pages. »** Les pages de la plaquette sortent
toutes de la même balance, une fois les travaux de fin d'exercice passés : le
bilan, le compte de résultat, l'annexe, les soldes de gestion et la liasse fiscale
sont des impressions de cette balance. Refaire une page dans Cause ne lui fait
gagner aucune minute, et risquerait d'afficher un bilan faux tant que ses
écritures de clôture ne sont pas passées. **Confiance : haute.**

Ce qui lui fait gagner du temps, ce sont les **faits** qu'il doit aller chercher
avant d'imprimer. C'est ce que la planche propose.

---

## 3. La plaquette, page par page

| Pages | Ce que c'est | Qui le fabrique | Ce que Cause peut lui donner |
|---|---|---|---|
| 1 à 3 | couverture, attestation de l'expert-comptable, sommaire | son logiciel ; l'attestation engage sa signature | rien : l'attestation est un acte de sa profession |
| 4 à 6 | bilan et compte de résultat | son logiciel, depuis la balance | les faits de clôture qui manquent à sa balance (§5) |
| 7 à 11 | bilan et compte de résultat détaillés, compte par compte | son logiciel | le FEC de l'exercice, déjà fait, avec les numéros de compte que tu as réglés |
| 12 à 15 | annexe : règles et méthodes, notes, faits caractéristiques | lui, texte en partie type | les faits marquants que Cause voit : un prêt, un gros achat, un client perdu |
| 16 | produits à recevoir et charges constatées d'avance | lui, après inventaire | **page 4 et page 8 de la planche** |
| 17 | composition du capital | lui, depuis les statuts | rien |
| 18 | produits constatés d'avance | lui, après inventaire | **page 5 de la planche** |
| 19 | charges à payer | lui, après inventaire | **question 3 de la planche** |
| 20 à 21 | capacité d'autofinancement, soldes intermédiaires de gestion | son logiciel | rien de plus que la balance |
| 22 à 23 | déclaration d'impôt sur les sociétés (2065 et annexe) | son logiciel | rien |
| 24 à 32 | liasse du régime simplifié, 2033-A à 2033-G | son logiciel | **chaque page de la planche dit sur quelle case elle va** |

Les numéros de case de la planche ont été relus sur les formulaires 2025 de la
plaquette :

| Page de la planche | Case |
|---|---|
| Ventes par taux de TVA | 2033-B case 218 (production vendue de services) |
| TVA de l'exercice | 2033-D case 374 (TVA collectée) et 378 (TVA déductible hors immobilisations) |
| Ce que vos clients vous doivent, travaux pas encore facturés | 2033-A case 068 (clients et comptes rattachés) |
| Facturé d'avance | 2033-A case 174 (produits constatés d'avance) |
| Acomptes reçus sur un devis | 2033-A case 164 (avances et acomptes reçus) |
| Matériel acheté | 2033-C cases 442 (matériel et outillage) et 462 (matériel de transport), colonne des augmentations |
| Le prêt | 2033-A case 156 (emprunts) ; intérêts, 2033-B case 294 |
| Stock | 2033-A case 050 |
| Payé d'avance | 2033-A case 092 (charges constatées d'avance) |
| Facture de fournisseur pas reçue | 2033-A case 166 (fournisseurs et comptes rattachés) |

Ce que la case 374 doit contenir exactement sous la TVA aux encaissements
(la TVA devenue due sur l'exercice, ou celle facturée) se vérifie dans la notice
2033-NOT avant de coder. **Confiance : moyenne** sur ce seul point.

---

## 4. Ce que Cause fait déjà pour le comptable

| | Où |
|---|---|
| le dossier en PDF, en Excel et en FEC d'import, chaque pièce au même numéro | `src/server/dossier-comptable.ts`, ARCHITECTURE §611 |
| ses numéros de compte, repris de son propre FEC | Réglages, ARCHITECTURE §625 |
| le Check up avant l'arrêt, l'aperçu, le dossier arrêté gardé dix ans | §494, §495, §631 |
| son lien de vérification, ligne par ligne, sans compte | `/comptable/[jeton]`, §496 |
| son renvoi à corriger, son attestation signée | §523, §524 |
| la TVA aux encaissements : 44574 à la facture, 44571 au paiement | `src/lib/fec-import.ts` |

C'est déjà la moitié « collecte et justification » de ce que Pennylane vend aux
cabinets. Il manque la fin d'exercice.

---

## 5. Ce qui manque, par ordre de valeur

### 5.1 Le dossier de clôture (la planche)

Une carte « Clôture de l'exercice » dans Pour mon comptable, ouverte à la fin de
l'exercice.

**Préparé par Cause, sans rien te demander :**

| Page | Ce qu'il y a | D'où Cause le tient |
|---|---|---|
| 2 | les ventes par taux de TVA, la TVA de l'exercice rapprochée de ce qui attend le paiement | factures, avoirs, paiements |
| 3 | chaque facture pas encore payée au jour de la clôture, depuis combien de jours, et sa TVA pas encore due | factures, paiements |
| 4 | les travaux faits et pas encore facturés, au prorata des jours du planning | planning, devis, factures émises après la clôture |
| 5 | ce qui a été facturé d'avance (un contrat d'entretien annuel), et **les acomptes reçus sur un devis pas encore facturé** | factures, planning, paiements sur devis |
| 6 | le matériel acheté dans l'exercice, avec sa pièce | dossiers arrêtés, catégorie « investissement » |
| 7 | les échéances du prêt payées dans l'exercice | banque |
| 8 | les lignes encore à classer | banque |

**Six questions, pour ce que toi seul sais** : du stock ; du matériel vendu,
donné ou jeté ; une facture de fournisseur pas encore reçue ; un client qui ne
paiera pas ; le tableau du prêt en photo (il sépare capital et intérêts) ; ce
qui a été payé d'avance (assurance, loyer). Chaque réponse s'écrit dans le PDF,
et une question sans réponse s'y lit en rouge : le comptable sait ce qui manque.

**Ce que ça lui économise** : la liste de questions qu'il t'envoie chaque année,
et les allers-retours qui suivent. **Confiance : haute** sur le besoin (c'est le
cœur des travaux d'inventaire d'une petite entreprise) ; **moyenne** sur le temps
gagné, que seul un comptable peut chiffrer.

### 5.2 L'exercice qui ne finit pas le 31 décembre

**Un vrai trou, trouvé en lisant le code.** La fin d'exercice se règle dans
Identité (`entreprises.mois_fin_exercice`, `src/lib/exercice.ts`), mais Pour mon
comptable l'ignore : le premier dossier commence au 1er janvier
(`periodeDuDossierEnCours`, `src/lib/pour-mon-comptable.ts`), et le dossier
« année » va du 1er janvier au 31 décembre (`bornesDePeriode`). Pour une société
qui clôt au 31 mars, comme beaucoup, le dossier annuel coupe l'exercice en deux.

La planche le prend en compte : le dossier de clôture suit l'exercice réglé.
**Confiance : haute** (code lu) ; ce qui reste à voir à l'écran, c'est comment
la carte « année » le dit aujourd'hui.

### 5.3 Les ventes par taux de TVA

Le FEC range toutes les ventes sur un seul compte 706. Beaucoup de cabinets en
ouvrent un par taux, pour rapprocher les ventes des déclarations de TVA. Rien ne
l'oblige. **Ta décision** (question 3 de la planche).

### 5.4 Un accès permanent pour le comptable

Aujourd'hui, un lien par dossier. D'après le code de sa page, seule l'attestation
s'y télécharge ; le PDF, l'Excel et le FEC partent de ton côté. *Pas vérifié à
l'écran ici.*

Un espace du comptable (un seul accès, tous les dossiers de l'entreprise, les
trois fichiers à télécharger) lui servirait chaque mois. C'est un chantier de
**niveau 3** : connexion, rôles, isolation entre entreprises. Les garde-fous à
poser : lecture seule, invité par toi, retiré par toi d'un geste, limité à ton
entreprise, chaque consultation tracée. Une planche à part, posée sur les vrais
écrans, si tu veux l'ouvrir.

### 5.5 Un branchement vers Pennylane

L'API v2 de Pennylane permet d'y envoyer des factures (le PDF d'abord, puis
l'import) et des écritures, après l'accord du cabinet. Elle ne sert que les
cabinets sous Pennylane, et le FEC le fait déjà pour tous. **À garder pour
plus tard**, quand un comptable réel le demandera.

### 5.6 Ce que la facture électronique va changer

Depuis le 1er septembre 2026, toute entreprise doit pouvoir recevoir des
factures électroniques ; les petites devront les émettre au 1er septembre 2027.
Ventes et achats arriveront alors chez le comptable par la plateforme agréée,
sans Cause. **Ce que la plateforme ne transportera jamais**, c'est ce que le
dossier de clôture prépare : le planning, l'avancement des chantiers, les
acomptes sur devis, les contrats d'entretien. C'est là que Cause gardera sa
valeur pour le comptable. **Confiance : moyenne à haute.**

---

## 6. Ce qui reste au comptable, et pourquoi Cause ne doit pas le faire

Le bilan, le compte de résultat, l'annexe, les amortissements (leur durée est un
choix), les provisions, l'impôt, la liasse, et son attestation. Pour un client,
tenir et présenter ses comptes est réservé aux experts-comptables. Pour toi-même,
un logiciel qui imprimerait un « bilan » avant ses écritures de clôture
afficherait un résultat faux avec l'air d'un vrai. **Valeur faible, risque
élevé.**

---

## 7. Corrigé en route, noir sur blanc

- **Les acomptes.** Le premier jet de la planche montrait un acompte comme une
  facture faite d'avance. Dans Cause, un acompte est un paiement reçu sur un
  **devis** (`src/lib/acomptes-devis.ts`) : la facture ne naît qu'à la fin du
  chantier et le déduit. Au jour de la clôture, c'est une avance du client
  (case 164), et sa TVA est déjà due. La planche le range à part et l'ajoute à la
  TVA de l'exercice.
- **Les cases du bilan** ont toutes été relues sur les formulaires 2025, pas
  citées de mémoire.

---

## 8. Ce que tu dois décider

1. **Ces 8 pages et ces 6 questions te vont-elles ?**
2. **Le prorata** : pour un chantier à cheval sur la clôture, un contrat
   d'entretien, une assurance, Cause propose une part calculée (jours du planning,
   passages, mois), ou donne seulement les faits et laisse le calcul au comptable ?
3. **Les ventes** : un compte par taux de TVA, ou un seul ?
4. **L'accès permanent du comptable** (§5.4) : je dessine sa planche ?

Pour poser la carte « Clôture de l'exercice » sur le vrai écran Pour mon
comptable, il faut lancer le serveur de l'appli ici : je ne le fais pas sans ton
accord.

---

## Sources

- Formulaires 2033-A à 2033-G (millésime 2025) et 2065-SD, relus sur la plaquette reçue.
- Facturation électronique, calendrier : [impots.gouv.fr, FAQ](https://www.impots.gouv.fr/foire-aux-questions-je-decouvre-la-facturation-electronique) ; [Pennylane, dates clés](https://www.pennylane.com/fr/fiches-pratiques/facture-electronique/facturation-electronique-dates-cles-et-calendrier).
- Missions de l'expert-comptable : [BOFiP, BOI-DJC-EXPC](https://bofip.impots.gouv.fr/doctrine/pgp/6146-PGP).
- Nombre de cabinets et d'experts-comptables : [Option Finance](https://www.optionfinance.fr/entreprise-finance/experts-comptables-un-marche-en-mutation.html) ; [Le Francilien n° 127, Ordre de Paris](https://www.oec-paris.fr/wp-content/uploads/2026/07/francilien-127.pdf).
- Pennylane et les cabinets : [Pennylane, expert-comptable](https://www.pennylane.com/fr/expert-comptable/charte) ; [avis relevé en novembre 2026](https://les-experts-comptables.fr/avis-pennylane) ; [Comptapolis, logiciels des cabinets](https://www.comptapolis.fr/logiciel-comptabilite/pour/cabinets).
- API Pennylane v2 : [référence des écritures](https://pennylane.readme.io/v2.0/reference/getledgerentries) ; [changements 2026](https://pennylane.readme.io/docs/2026-api-changes-guide) ; [guide d'intégration Apideck](https://radar.apideck.com/blog/how-to-integrate-with-the-pennylane-api).
- Ce qu'un comptable attend à la clôture : [Cegid, clôture comptable](https://www.cegid.com/fr/blog/cloture-comptable-comment-faciliter-le-travail-de-votre-expert-comptable/).
