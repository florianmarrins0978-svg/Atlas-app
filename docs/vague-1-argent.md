# Doublons et rustines, vague 1 (argent) : fait, et ce qui a été fait autrement

**Le 16 décembre 2026.** En réponse au prompt de reprise de la session
précédente (`docs/prompt-doublons-et-rustines.md`). Chaque affirmation porte le
fichier qui la fonde.

**État : sur la branche `claude/awesome-noether-pg2wkx`, pas sur `main`.** Avec
le lot des devis reçus d'un fournisseur, que la même branche porte. Niveau 3
(argent). **Aucune batterie, aucune suite base ni navigateur n'a été jouée** :
sa consigne, *« ne lance pas de batterie »*, et aucun « oui » depuis. Joué ici :
types (`tsc`), lint, et les suites sans base listées en §6.

---

## 1. Verdicts sur le prompt

| Étape | Verdict | Ce qui a été fait |
|---|---|---|
| 0. Reprendre le lot | fait | la branche de la session précédente reprise en avance rapide. §711 unique, une seule date du 16 décembre dans `CHANGELOG.md`. **Une erreur du lot corrigée** : « treize étapes » pour la suite navigateur des fournisseurs, il y en a onze (1 à 10, et 4 bis) |
| 1.1 Le contrôle des doublons | fait, **et plus** | `scripts/test-pas-de-doublon.ts`, dans `npm test`. Il lit aussi les copies LOCALES (une fonction non exportée qui porte le nom d'une fonction exportée ailleurs) : c'était la forme exacte de la copie de la dictée, qu'un contrôle des seuls exports n'aurait pas vue. Vu rouge sur un doublon planté, puis sur une dette pas baissée |
| 1.2 Le garde d'écriture | fait | `scripts/garde-doublons.mjs`, branché après chaque écriture (`PostToolUse`). Il avertit et ne bloque pas. Dix cas dans `test-garde-doublons.ts` |
| 1.3 Le message de `test-pas-de-pansement.ts` | fait | il dit désormais ce qu'il a lu (six marqueurs), plus « ce lot corrige à la racine » |
| 1.4 Le rappel de la racine | fait | `rappel-racine.mjs` parle sans le mot « corrige » : 22 tournures relevées dans ses messages, 11 phrases où il doit se taire, rouge d'abord. Il rappelle de chercher la règle existante, le nom ET le calcul |
| 1.5 `CLAUDE.md` | fait | invariant 11, et la colonne « ce que la correction a supprimé » du document de retour |
| 2. L'inventaire | fait | trois lectures parallèles (noms en double, même règle sous d'autres noms, rustines), puis ce qui touche l'argent et la sécurité confronté au code. `docs/doublons-et-rustines.md`, qui fait foi ; les relevés bruts dans `docs/doublons-et-rustines/` |
| 3. La vague 1 | fait, **quatre fusions** | §2 |
| 4. La batterie | **pas jouée** | elle attend son « oui » (§7) |

## 2. Les quatre fusions

Chacune : un test rouge d'abord, une seule version gardée dans `src/lib/`, les
autres supprimées, la dette baissée dans le même geste, le test gardé.

| Ce qui était faux | La règle gardée | Ce que la correction a supprimé | Le test rouge, puis vert |
|---|---|---|---|
| **Le montant d'une ligne** : l'écran du devis complet et la dictée en nombres à virgule (12,50 × 17,33 € affichés 216,62 € au lieu de 216,63 €), la reprise des prix en centimes à virgule (0,57 × 35,50 € écrits 20,23 € au lieu de 20,24 €). 8 231 erreurs sur 660 231 paires, et deux des copies ÉCRIVAIENT en base | `montantDeLaLigne`, `src/lib/montant-de-ligne.ts` (décimal) | trois copies : `ChampsDuDevis.tsx`, la fonction locale de `devis-complet/actions.ts`, celle de `reprise-des-prix.ts` | `test-reprise-des-prix.ts` |
| **La lecture d'un montant écrit** : les pièces importées exigeaient deux décimales, donc un devis imprimé « 1 250 € » ou lu « 12,5 » par l'IA arrivait sans total ; les tarifs refusaient « 1.250,00 » | `montantLu`, `src/lib/import-tarifs.ts`, qui apprend de la copie supprimée le point des milliers (seulement suivi de la virgule des centimes : « 0.125 » reste le prix d'une pièce), et refuse ce qu'aucune colonne ne tient (100 000 000 € et plus, au lieu d'une erreur de base) | la copie de `src/lib/import-pieces.ts` | `test-import-pieces.ts`, `test-import-tarifs.ts` |
| **La ville d'une adresse** : la lettre de relance et l'attestation fiscale perdaient la ville d'une adresse finie par « , France » (« Le 27 octobre » sous une adresse à Nantes) ; Factur-X et les jours travaillés gardaient « France » dans la ville quand il suivait un retour à la ligne | `adresseEnParties`, déménagée de `facture-x.ts` dans `src/lib/adresses.ts` ; « Roissy-en-France » garde son nom | `villeDeLAdresse` de `mise-en-demeure.ts` ; l'expression de `zones-deplacement.ts` qui coupait l'adresse à sa façon (sa fonction d'affichage s'appuie désormais sur la règle) | `test-mise-en-demeure.ts`, `test-attestation-fiscale.ts`, `test-facture-x.ts`, `test-jours-travailles.ts` |
| **L'acompte du réglage** : sous les notes d'un devis sans échéancier posé, l'acompte se recalculait en nombres à virgule. 30 % de 1 024,35 € imprimés 307,30 € sur le PDF, quand l'échéancier et la ligne des totaux disaient 307,31 € (6 040 écarts sur 705 534 couples) | `echeancierDevis`, `src/lib/acomptes-devis.ts` ; le total voyage en chaîne décimale | le calcul flottant de `lignesConditionsDevis` (`conditions-documents.ts`), et les deux conversions en nombre qui le nourrissaient (`devis-pdf.ts`, l'écran du devis complet) | `test-acomptes-devis.ts` |

**Sa décision du 16 décembre, qui s'applique aux quatre** : *« l'application est
en phase de test […] on n'est pas obligé de modifier ce qui est déjà en cours.
Les PDF qui gardent l'ancien montant avec 1 centime de moins, c'est pas grave.
Ce qui compte, c'est que les problèmes soient corrigés. »* Aucun montant déjà
enregistré n'est réécrit.

## 3. Fait autrement que le prompt, et pourquoi

- **Le choix des fusions.** La liste de départ citait le taux de TVA écrit deux
  fois (`tauxLisible`) et les centimes (`enCentimes`). Mesurées, leurs copies ne
  divergent sur **aucune** donnée de la base (taux et montants y ont deux
  décimales) : elles restent des doublons, pas des erreurs. La ville d'une
  adresse et l'acompte du réglage, eux, **imprimaient** du faux. « L'argent
  d'abord » a été lu comme « ce qui est faux d'abord » ; les deux autres sont
  dans l'inventaire, pour la vague suivante.
- **La ville n'est pas de l'argent pur** : c'est la lettre de relance d'une
  facture impayée et l'attestation fiscale du crédit d'impôt, deux documents
  qu'on produit devant un juge ou les impôts. Elle est entrée dans la vague pour
  cette raison.
- **La règle gardée a grandi.** La lecture d'un montant prend à la copie
  supprimée ce qu'elle savait faire (le point des milliers) et gagne une borne :
  une fusion qui n'aurait gardé que la plus pauvre des deux versions aurait
  cassé l'import des pièces.
- **L'arrêt demandé devant un document existant** (« un document envoyé ne
  change jamais de montant ») n'a pas eu à jouer : sa décision le rend sans
  objet en phase de test, et aucune fusion ne réécrit une ligne enregistrée.

## 4. Laissé, et pourquoi

- **« à la commande » contre « à la signature »**. La phrase du réglage dit
  « 30 % à la commande », celle de l'échéancier « 30 % à la signature » : deux
  rédactions du même moment. Ce n'est pas un calcul, c'est un mot qu'il a
  choisi (le réglage s'appelle « Acompte à la commande », les conditions
  générales publiées le disent aussi). À lui de trancher.
- **Un import jamais appelé** (`tauxLisible` dans
  `src/server/pdf/document-commun.ts:37`) : hors de ce lot, inscrit à
  l'inventaire.

## 5. Ce qui a été dit et se révèle faux

- **« Treize étapes »** (le lot des devis reçus, `CHANGELOG.md`,
  `PROJECT_STATE.md`, le document du lot) : il y en a onze. Corrigé.
- **Les trois lectures parallèles écrivent qu'« une autre session modifiait
  l'arbre »** : c'était cette session, en train de fondre le montant d'une
  ligne. Retiré des relevés gardés.

## 6. Les chiffres

| | |
|---|---|
| noms exportés en double | 56 noms et 127 fichiers le matin, **53 et 120** le soir |
| copies locales | 55 noms et 104 copies le matin, **54 et 103** le soir |
| `tsc --noEmit` | vert |
| lint des fichiers touchés | vert |
| suites sans base, toutes vertes | `test-pas-de-doublon`, `test-garde-doublons`, `test-rappel-racine`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-montant-de-ligne`, `test-reprise-des-prix`, `test-import-tarifs`, `test-import-pieces`, `test-prix-achat`, `test-devis-fournisseur-lu`, `test-facture-hors-atlas-lue`, `test-adresses`, `test-facture-x`, `test-facture-atlas`, `test-mise-en-demeure`, `test-attestation-fiscale`, `test-attestation-fiscale-pdf`, `test-jours-travailles`, `test-acomptes-devis`, `test-ce-que-le-devis-dira`, `test-conditions-sur-le-devis`, `test-documents-en-regle`, `test-papier-devis-facture`, `test-planche-b-devis`, `test-resume-devis-et-factures` |
| suites base, suites navigateur, batterie | **pas jouées** |

## 7. Ce qui reste ouvert, et qui le tranche

| | Qui |
|---|---|
| la batterie : d'abord `npm run test:e2e -- --seulement "fournisseurs-devis"`, puis `npm run verifier:avant-livraison`. Les écrans touchés (le devis complet, la fiche d'un fournisseur, l'import des pièces, la lettre de relance, l'attestation fiscale) ne se regardent qu'avec un serveur : pas vérifiable ici sans son « oui » | **lui** (son « oui ») |
| « à la commande » ou « à la signature » | **lui** |
| la vague 2 : les dix premiers cas de `docs/doublons-et-rustines.md` | la session suivante |
| les restes du lot des devis reçus : la planche du zoom des photos, le plafond de pages du calendrier et des véhicules | **lui**, puis la session |
