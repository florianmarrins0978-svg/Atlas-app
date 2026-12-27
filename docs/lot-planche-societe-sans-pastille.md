# Planche : la case SIRET d'une société sans pastille

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Une fiche nommée « SARL Les Tilleuls », sans pastille, est une entreprise pour ses pièces | **vrai** | `siretDuClient` et `attendUnSiret` lisent la catégorie (`categorieDuClient`, `src/lib/civilite.ts:142`) : son SIRET part sur le devis et la facture |
| Sa fiche, elle, ne montre pas la case SIRET | **vrai** | `SesCoordonnees.tsx:76` : `casesDuClient(civilite, aLEtranger)`, la civilité seule ; sans pastille, ni SIRET ni n° TVA |
| Au 1er septembre 2027, sa facture demandera ce SIRET | **vrai** (codé sur la branche `claude/relaxed-noether-61oz7k`) | `siretDuClientManque` (`src/lib/mentions-manquantes.ts:112`) ; « Compléter » mène à sa fiche, où la case n'apparaît qu'en touchant « Entreprise » |
| La planche : deux façons d'ouvrir la case, sur le vrai écran figé | **faite** | `appli/soignee/societe-sans-pastille.html` ; A, « Entreprise » allumée d'office, ses cases ouvertes ; B, ses cases ouvertes sans pastille allumée. « Mr » touché les cache |

## La demande

> 3 ok

En réponse à : *« Je dessine une planche pour une société sans pastille (la case SIRET cachée sur la fiche, mais imprimée sur ses pièces) ? »*

## Ce qui est vrai, ce qui est inventé

Chaque état est le vrai « Ses coordonnées », figé par `appli/scripts/societe-sans-pastille/figer.mjs` : la fiche sans pastille, puis « Entreprise » touché, puis « Mr » touché, trois gestes joués sur la vraie page. A n'ajoute rien : c'est l'écran « Entreprise » tel quel, ouvert d'office. B pose, sous le nom, les cases de l'écran « Entreprise » (les numéros, puis « À l'étranger »), sans pastille allumée. SARL Les Tilleuls, son téléphone et son adresse sont inventés (`poser-le-cas.mjs`). Refaire la planche : `bash appli/scripts/societe-sans-pastille/fabriquer.sh <dossier>`, sur une base de démonstration (`npm run db:seed` sous le rôle propriétaire) et `npm run dev`.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur la planche : 21 gestes (les trois pastilles dans chaque variante, « À l'étranger », « Mme », « Public », l'arrosage, « Enregistrer », le retour, chaque variante), chaque état attendu atteint, « gestes sans mot ni réponse : 0 », aucune erreur ; Aujourd'hui, A et B regardés à 390 px.

## Les chiffres

`npx tsx scripts/<nom>.ts`, joués le 27 décembre 2026, tous code 0 :

| Contrôle | Résultat |
|---|---|
| `test-assembler-site` | « Le site de cause.fr est complet. » |
| `test-pages-servies-reprise` | 0 échec |
| `test-aucune-fleche` | vert |
| `test-nom-cause` | vert |
| `test-garde-tirets` | vert |
| `test-todo-sans-titre-menteur` | « Aucun titre ne contredit son corps. » |
| `test-toujours-un-retour` | 557 écrans lus, aucun fichier sans retour |
| `test-une-seule-recherche` | 0 échec |

## Ce que le lot a supprimé

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A ou B | lui |
| Puis le code : la fiche d'une société sans pastille montre sa case SIRET, et « Enregistrer » écrit « Entreprise » (A) ou rien (B) | la session, une fois son choix fait |

## La mesure

- trouvé par la revue : 0 (lot de niveau 1, sans revue)
- trouvé par le patron après livraison : 0
