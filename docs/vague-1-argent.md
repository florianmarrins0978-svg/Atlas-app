# Doublons et rustines, vague 1 (argent) : fait, et ce qui a été fait autrement

**Le 16 décembre 2026.** En réponse au prompt de reprise de la session
précédente (`docs/prompt-doublons-et-rustines.md`). Chaque affirmation porte le
fichier qui la fonde.

**État : batterie verte, poussé sur `main` le 16 décembre**, avec le lot des
devis reçus d'un fournisseur, que la même branche porte. Niveau 3 (argent).
Son « oui » : *« si tout a été corrigé à la racine et qu'il n'y a pas de
rustine […] oui, tu peux jouer la batterie »*. Les chiffres en §6.

---

## 1. Verdicts sur le prompt

| Étape | Verdict | Ce qui a été fait |
|---|---|---|
| 0. Reprendre le lot | fait | la branche de la session précédente reprise en avance rapide. §711 unique (devenu §714 à la fusion du soir : `main` avait pris §711 à §713), une seule date du 16 décembre dans `CHANGELOG.md`. **Une erreur du lot corrigée** : « treize étapes » pour la suite navigateur des fournisseurs, il y en a onze (1 à 10, et 4 bis) |
| 1.1 Le contrôle des doublons | fait, **et plus** | `scripts/test-pas-de-doublon.ts`, dans `npm test`. Il lit aussi les copies LOCALES (une fonction non exportée qui porte le nom d'une fonction exportée ailleurs) : c'était la forme exacte de la copie de la dictée, qu'un contrôle des seuls exports n'aurait pas vue. Vu rouge sur un doublon planté, puis sur une dette pas baissée |
| 1.2 Le garde d'écriture | fait | `scripts/garde-doublons.mjs`, branché après chaque écriture (`PostToolUse`). Il avertit et ne bloque pas. Dix cas dans `test-garde-doublons.ts` |
| 1.3 Le message de `test-pas-de-pansement.ts` | fait | il dit désormais ce qu'il a lu (six marqueurs), plus « ce lot corrige à la racine » |
| 1.4 Le rappel de la racine | fait | `rappel-racine.mjs` parle sans le mot « corrige » : 22 tournures relevées dans ses messages, 11 phrases où il doit se taire, rouge d'abord. Il rappelle de chercher la règle existante, le nom ET le calcul |
| 1.5 `CLAUDE.md` | fait | invariant 11, et la colonne « ce que la correction a supprimé » du document de retour |
| 2. L'inventaire | fait | trois lectures parallèles (noms en double, même règle sous d'autres noms, rustines), puis ce qui touche l'argent et la sécurité confronté au code. `docs/doublons-et-rustines.md`, qui fait foi ; les relevés bruts dans `docs/doublons-et-rustines/` |
| 3. La vague 1 | fait, **cinq fusions** | §2 |
| 4. La batterie | **verte** | d'abord la suite des fournisseurs seule (ses 15 contrôles verts), puis la batterie entière ; un seul rouge, rejoué vert sur `main` comme sur le lot (§6) |

## 2. Les cinq fusions

Chacune : un test rouge d'abord, une seule version gardée dans `src/lib/`, les
autres supprimées, la dette baissée dans le même geste, le test gardé.

| Ce qui était faux | La règle gardée | Ce que la correction a supprimé | Le test rouge, puis vert |
|---|---|---|---|
| **Le montant d'une ligne** : l'écran du devis complet et la dictée en nombres à virgule (12,50 × 17,33 € affichés 216,62 € au lieu de 216,63 €), la reprise des prix en centimes à virgule (0,57 × 35,50 € écrits 20,23 € au lieu de 20,24 €). 8 231 erreurs sur 660 231 paires, et deux des copies ÉCRIVAIENT en base | `montantDeLaLigne`, `src/lib/montant-de-ligne.ts` (décimal) | trois copies : `ChampsDuDevis.tsx`, la fonction locale de `devis-complet/actions.ts`, celle de `reprise-des-prix.ts` | `test-reprise-des-prix.ts` |
| **La lecture d'un montant écrit** : les pièces importées exigeaient deux décimales, donc un devis imprimé « 1 250 € » ou lu « 12,5 » par l'IA arrivait sans total ; les tarifs refusaient « 1.250,00 » | `montantLu`, `src/lib/import-tarifs.ts`, qui apprend de la copie supprimée le point des milliers (seulement suivi de la virgule des centimes : « 0.125 » reste le prix d'une pièce), et refuse ce qu'aucune colonne ne tient (100 000 000 € et plus, au lieu d'une erreur de base) | la copie de `src/lib/import-pieces.ts` | `test-import-pieces.ts`, `test-import-tarifs.ts` |
| **La ville d'une adresse** : la lettre de relance et l'attestation fiscale perdaient la ville d'une adresse finie par « , France » (« Le 27 octobre » sous une adresse à Nantes) ; Factur-X et les jours travaillés gardaient « France » dans la ville quand il suivait un retour à la ligne | `adresseEnParties`, déménagée de `facture-x.ts` dans `src/lib/adresses.ts` ; « Roissy-en-France » garde son nom | `villeDeLAdresse` de `mise-en-demeure.ts` ; l'expression de `zones-deplacement.ts` qui coupait l'adresse à sa façon (sa fonction d'affichage s'appuie désormais sur la règle) | `test-mise-en-demeure.ts`, `test-attestation-fiscale.ts`, `test-facture-x.ts`, `test-jours-travailles.ts` |
| **L'acompte du réglage** : sous les notes d'un devis sans échéancier posé, l'acompte se recalculait en nombres à virgule. 30 % de 1 024,35 € imprimés 307,30 € sur le PDF, quand l'échéancier et la ligne des totaux disaient 307,31 € (6 040 écarts sur 705 534 couples) | `echeancierDevis`, `src/lib/acomptes-devis.ts` ; le total voyage en chaîne décimale | le calcul flottant de `lignesConditionsDevis` (`conditions-documents.ts`), et les deux conversions en nombre qui le nourrissaient (`devis-pdf.ts`, l'écran du devis complet) | `test-acomptes-devis.ts` |
| **La phrase de l'acompte du réglage** : elle avait sa propre rédaction. « 30 % à la commande » quand l'échéancier disait « 30 % à la signature », « 33.33 % » au lieu de « 33,33 % », et un solde de 0,00 € réclamé sur un devis réglé à 100 %. **Sa décision : « on garde à la signature »** | `phrasesDuReglage`, `src/lib/acomptes-devis.ts` : les phrases de l'échéancier, d'un acompte au taux du réglage. Sans total (l'aperçu des Réglages), le mode seul ; le solde se lit sur le taux, plus sur un reste de 0,00 € qui l'effaçait | les deux phrases écrites à la main dans `conditions-documents.ts` (devis et facture née sans devis) ; « à la commande » dans le nom du réglage, qui s'appelle « Acompte » (le champ dit déjà « à la signature ») | `test-acomptes-devis.ts` (deux cas neufs), `test-ce-que-le-devis-dira.ts`, `test-papier-devis-facture.ts` |

**Sa décision du 16 décembre, qui s'applique aux cinq** : *« l'application est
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

- **« Acompte à la commande » dans les conditions générales d'origine**
  (`src/lib/conditions-generales.ts`). C'est un texte juridique : il se
  compare mot pour mot à celui que l'artisan a gardé, et le reformuler change
  la pièce de tous ceux qui ne l'ont pas touchée. « À la commande » y dit la
  même chose (la commande est le devis signé). **Sa réponse du
  17 décembre 2026 : non**, le texte reste tel quel.
- **Les planches déjà publiées dans `appli/`** qui montrent « Acompte à la
  commande » : ce sont des images d'un jour, pas l'appli.
- **Un import jamais appelé** (`tauxLisible` dans
  `src/server/pdf/document-commun.ts:37`) : hors de ce lot, inscrit à
  l'inventaire.

## 5. Ce qui a été dit et se révèle faux

- **« Treize étapes »** (le lot des devis reçus, `CHANGELOG.md`,
  `PROJECT_STATE.md`, le document du lot) : il y en a onze. Corrigé.
- **Les trois lectures parallèles écrivent qu'« une autre session modifiait
  l'arbre »** : c'était cette session, en train de fondre le montant d'une
  ligne. Retiré des relevés gardés.
- **« Le lot a changé »**, disait le contrôle après la deuxième fusion de
  `main` : faux. La part du lot était la même, ligne pour ligne ; c'est
  `main` qui avait touché trois de ses fichiers ailleurs. J'ai relancé la
  batterie entière sur ce mot, et tu l'as arrêtée. Le contrôle est corrigé à la
  racine : il compare désormais la part du lot dans chaque fichier
  (`cheminsOuLeLotABouge`, `ARCHITECTURE.md` §716), et la seconde
  fusion s'est rejouée en petite batterie.

## 6. Les chiffres

| | |
|---|---|
| noms exportés en double | 56 noms et 127 fichiers le matin, **53 et 120** le soir |
| copies locales | 55 noms et 104 copies le matin, **54 et 103** le soir |
| `tsc --noEmit` | vert |
| lint des fichiers touchés | vert |
| suites sans base, toutes vertes | `test-pas-de-doublon`, `test-garde-doublons`, `test-rappel-racine`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-montant-de-ligne`, `test-reprise-des-prix`, `test-import-tarifs`, `test-import-pieces`, `test-prix-achat`, `test-devis-fournisseur-lu`, `test-facture-hors-atlas-lue`, `test-adresses`, `test-facture-x`, `test-facture-atlas`, `test-mise-en-demeure`, `test-attestation-fiscale`, `test-attestation-fiscale-pdf`, `test-jours-travailles`, `test-acomptes-devis`, `test-ce-que-le-devis-dira`, `test-conditions-sur-le-devis`, `test-documents-en-regle`, `test-papier-devis-facture`, `test-planche-b-devis`, `test-resume-devis-et-factures` |
| `test-fournisseurs-devis-e2e.ts` seule, d'abord | **1/1**, ses 15 contrôles verts |
| `npm run verifier:avant-livraison` | types, lint, atelier, construction, mémoire du dépôt, fournisseurs d'IA : verts. **Suites base : 722/722.** Données de démonstration : vertes. **Suites navigateur : 246/247.** Connexion derrière un proxy : verte |
| le seul rouge | `test-placer-mon-logo-e2e.ts`, un cas (« une photo couchée par son téléphone se range debout » : la photo n'était pas en base à temps). Ce lot ne touche ni au logo ni aux photos. Rejoué par `verifier-rouge-prealable.ts` : **vert sur `main`, vert sur le lot**. Pas une régression de ce lot ; intermittent, inscrit dans `TODO.md` |
| `main` a avancé deux fois sous le lot | rejoué par `verifier-ce-qui-a-bouge.ts`, jamais la batterie entière. La première fois : suites base **722/722**, navigateur **44/44**. La seconde : suites base **724/724**, navigateur **129/130** |
| le rouge de la seconde | `test-dossiers-comptables-e2e.ts`, un cas (« arrêté au jour même ») : la suite compte ses jours en UTC, le produit au jour de Paris, et il était 0 h 27 à Paris. Rejouée par `verifier-rouge-prealable.ts` : **rouge sur `main`, rouge sur le lot**. Pas une régression de ce lot ; inscrite dans `TODO.md` |
| écrans regardés (`npm run voir`) | Réglages, « Ce qui s'imprime » : le réglage s'appelle « Acompte », « 30 % à la signature », et l'aperçu dit « Mode de règlement : 30 % à la signature, solde à réception de la facture. » Le devis complet s'ouvre. La fiche d'un fournisseur et l'import des pièces sont parcourus par leur suite navigateur |

## 7. Ce qui reste ouvert, et qui le tranche

| | Qui |
|---|---|
| ~~la batterie~~ | **verte le 16 décembre, poussé sur `main`** (§6) |
| la lettre de relance et l'attestation fiscale en PDF : leurs suites sont vertes, mais je n'ai pas ouvert un PDF de chaque à l'œil | la session suivante, ou une capture de lui |
| le cas du logo qui rougit une fois sur une batterie chargée (§6) | la session suivante |
| la suite des dossiers comptables, qui rougit entre minuit et une heure (§6) | la session suivante |
| ~~« à la commande » ou « à la signature »~~ | **tranché le 16 décembre : « à la signature »**, codé |
| ~~le mot des conditions générales d'origine (§4)~~ | **tranché le 17 décembre : on n'y touche pas** |
| la vague 2 : les dix premiers cas de `docs/doublons-et-rustines.md` | la session suivante |
| les restes du lot des devis reçus : la planche du zoom des photos, le plafond de pages du calendrier et des véhicules | **lui**, puis la session |
