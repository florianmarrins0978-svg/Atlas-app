# Planche : la case SIRET d'une société ou d'une collectivité sans pastille

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Une fiche nommée « SARL Les Tilleuls », sans pastille, est une entreprise pour ses pièces | **vrai** | `siretDuClient` et `attendUnSiret` lisent la catégorie (`categorieDuClient`, `src/lib/civilite.ts:142`) : son SIRET part sur le devis et la facture |
| Une fiche nommée « Collège Jules Verne », sans pastille, est un client public pour ses pièces | **vrai** (trouvaille 2 de la quatrième revue du lot « Ce que vous facturez ») | `estUnClientPublic` lit `MARQUEURS_PUBLICS` (`src/lib/civilite.ts`), « collège » en est |
| Leur fiche, elle, ne montre pas la case SIRET | **vrai** | `SesCoordonnees.tsx:79` : `casesDuClient(civilite, aLEtranger)`, la civilité seule ; sans pastille, ni SIRET, ni n° TVA, ni code service |
| Au 1er septembre 2027, leur facture demandera ce SIRET | **vrai** (codé sur la branche `claude/relaxed-noether-61oz7k`) | `siretDuClientManque` (`src/lib/mentions-manquantes.ts:136`) ; « Compléter » menait au formulaire du chantier, qui n'enregistre pas le SIRET et n'en montre pas la case (`FormulaireNouveauChantier.tsx:341`). Corrigé avec la A : il ouvre leur fiche (`porteDuManque`) |
| La planche : deux façons d'ouvrir la case, sur le vrai écran figé, pour la société et pour le collège | **faite** | `appli/soignee/societe-sans-pastille.html` ; A, la pastille que le nom dit (« Entreprise », « Public ») allumée d'office, ses cases ouvertes ; B, ses cases ouvertes sans pastille allumée. « Mr » touché les cache |

## La demande

> 3 ok

En réponse à : *« Je dessine une planche pour une société sans pastille (la case SIRET cachée sur la fiche, mais imprimée sur ses pièces) ? »* La revue du lot a trouvé le même cul-de-sac pour une collectivité nommée sans pastille : la planche le montre aussi, pour que son choix vaille pour les deux.

## Ce qui est vrai, ce qui est inventé

Chaque état est le vrai « Ses coordonnées », figé par `appli/scripts/societe-sans-pastille/figer.mjs` : pour chaque client, la fiche sans pastille, puis sa pastille touchée (« Entreprise », « Public »), puis « Mr » touché, trois gestes joués sur la vraie page. A n'ajoute rien : c'est l'écran de la pastille tel quel, ouvert d'office. B pose, sous le nom, les cases de cet écran (pour la société, les numéros puis « À l'étranger » ; pour le collège, le SIRET et le code service), sans pastille allumée. Les deux clients, leurs téléphones et leurs adresses sont inventés (`poser-le-cas.mjs`). Refaire la planche : `bash appli/scripts/societe-sans-pastille/fabriquer.sh <dossier>`, sur une base de démonstration (`npm run db:seed` sous le rôle propriétaire) et `npm run dev`.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur la planche : 38 gestes (les pastilles dans chaque variante des deux sujets, « À l'étranger », « Mme », l'arrosage, « Enregistrer », le retour, chaque variante et chaque sujet), chaque état attendu atteint, « gestes sans mot ni réponse : 0 », aucune erreur ; Aujourd'hui, A et B regardés à 390 px pour la société et pour le collège.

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

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code. Sa seconde version remplace la première, publiée le même jour avec la société seule.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| ~~A ou B, pour la société et pour le collège~~ | tranché le 27 décembre 2026 : *« Ok pour la A »* |
| ~~Puis le code~~ | codé sur la branche `claude/relaxed-noether-61oz7k` (`ficheAOuvrir`, `src/lib/civilite.ts`), avec le lot « Ce que vous facturez » : `docs/lot-ce-que-vous-facturez.md`, cinquième temps |

## La mesure

- trouvé par la revue : 1 (la collectivité, trouvée par la revue du lot qui l'a demandée)
- trouvé par le patron après livraison : 0
