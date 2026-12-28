# La facture ouverte avant le dernier jour : la planche de la 2 (28 décembre 2026)

## La demande

Ma question, à la fin du lot de la facture d'acompte pour tous
(`docs/lot-facture-d-acompte-pour-tous.md`, « Ce qui reste ouvert ») : un
chantier de quatre jours, au jour 1, tu ouvres sa facture pour sa facture
d'acompte ; la naissance de la facture déclare le chantier terminé. 1. « La
faire » sous chaque acompte noté ; 2. ouvrir la facture avant le dernier jour
ne termine plus le chantier ; 3. laisser ainsi. Ta réponse :

> Fait une planche pour le 2 mais je pense que c la bonne idée

## Ce qui est livré

Rien dans `src/`.

**La planche** `appli/soignee/facture-avant-le-dernier-jour.html`, en tête de
« L'appli soignée » dans `appli/essais.html`. Tous ses écrans sont les vrais,
figés sur un compte d'essai, avec ta A telle qu'elle est codée sur
`claude/festive-fermi-ihaz9x` : Mme Sophie Garnier, particulière, son devis
parti (2 000 € HT à 10 % et 666,67 € HT à 20 %, 3 000 € TTC), « Terrasse
Garnier » posée huit demi-journées à partir du lundi 28 décembre. Les gestes se
jouent à l'écran : « Créer une facture », son nom, « Faire la facture »,
« Facture d'acompte », 700, Virement.

| Étape | Variante | Ce qu'elle montre | Ce qui la fonde |
|---|---|---|---|
| Lundi | Jour 1 | le planning, le chantier sur ses quatre jours, et sa feuille (« Le devis », « La fiche client ») | l'écran figé ; la feuille ne propose aucune facture avant que le chantier ait eu lieu (`portesDuPlanning`, `src/lib/portes-du-planning.ts:80`) |
| Sa facture d'acompte | Votre geste | Terminés, « Créer une facture », sa fiche reprise, sa facture née du devis, la feuille avec 700 tapés, puis la ligne « Acompte, facture F2026-000002 » et 2 300 € à payer | les écrans figés de ta A (`ReglementsRecus.tsx`, branche du lot) |
| Ensuite | Aujourd'hui | le planning du 28 au 31 vide ; Terminés : « Terrasse Garnier, 3 000,00 € prévus, À facturer » | la facture née pose `termine_at` (`poserLaFactureBrouillon`, `src/server/repositories/factures.ts:806`) ; un chantier fini daté d'aujourd'hui ou après quitte le calendrier (`estAuCalendrier`, `src/lib/onglet-chantier.ts:213`) |
| | La 2 | le planning garde ses quatre jours ; sa feuille, la même ; Terminés vide ; sa facture : « Travaux réalisés le jeudi 31 décembre » | le même chantier, `termine_at` effacé, ce que la 2 écrirait ; la date est la seule retouche, sur le texte de la vraie page |
| Vendredi | La 2 | Terminés : la même ligne « À facturer », et sa facture, l'acompte déduit | le rangement par le dernier jour, codé dans le lot (`rangement`, `src/lib/onglet-chantier.ts`) ; l'écran est celui de lundi : le serveur ne se règle pas sur un autre jour, et la ligne se tire des mêmes données (sa date de pose, son montant prévu, sa facture à faire) |

Les scripts qui la refont : `appli/scripts/facture-avant-le-dernier-jour/figer.mts`
(contre une base locale montée et `next dev` sur la branche du lot, un lundi ou
un mardi), puis `composer.mjs` ; ses gestes, un par ligne : `gestes.txt`.

## Ce que la planche a trouvé

- **La date des travaux.** Sa facture ouverte lundi porte « Travaux réalisés le
  lundi 28 décembre » (`dateDesTravauxProposee`, `src/lib/creneaux-chantier.ts`
  sur la branche du lot : un chantier posé plus tard qu'aujourd'hui y est lu
  comme « fini en avance », et prend le jour de la facture). Avec la 2, ouvrir
  la facture ne veut plus dire « fini » : elle propose le dernier jour posé,
  jeudi 31. Envoyée avant (fini plus tôt), une date encore à venir prendrait le
  jour de l'envoi : une facture partie ne dit pas des travaux réalisés demain.
- **« Fin de chantier » n'est pas un bouton.** Ma question disait « l'envoi de
  la facture ou « Fin de chantier » le termine » : dans l'appli, terminer un
  chantier, c'est créer sa facture (« Créer la facture », `FactureClient.tsx:686`).
  Avec la 2, le chantier se termine par son dernier jour passé, ou par l'envoi
  de sa facture. `TODO.md` est corrigé.

## Fait autrement, ou écarté

- **Une porte « La facture » sur la feuille du chantier au planning** : écartée.
  Pendant les jours 2 à 4, ton chemin vers la facture reste celui que tu as
  demandé le 27 : « Créer une facture », son nom, et tu retombes dessus (codé
  dans le lot). Elle ajouterait une ligne à un écran que tu as déclaré fini
  (*« garde le planning tel quel, il est fini »*, `PortesDuChantier.tsx`).
- **Le vendredi figé un vendredi** : impossible ici, l'heure du serveur ne se
  règle pas ; l'écran de lundi le remplace, dit dans la planche.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main...HEAD` | 8 : la planche, ses trois scripts (`figer.mts`, `composer.mjs`, `gestes.txt`), `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, ce document et sa page (9 avec la page) |
| états de la planche | `grep -o 'data-planche="[^"]*"' appli/soignee/facture-avant-le-dernier-jour.html \| sort -u \| wc -l` | 16 |
| gestes joués | `xargs -d '\n' -a appli/scripts/facture-avant-le-dernier-jour/gestes.txt node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/facture-avant-le-dernier-jour.html" <dossier>` | 33 (`wc -l < appli/scripts/facture-avant-le-dernier-jour/gestes.txt`) : chacun sur l'état attendu, « gestes sans mot ni réponse : 0 », « erreurs : aucune » |
| boutons grisés dans la planche | `node -e 'const h=require("fs").readFileSync("appli/soignee/facture-avant-le-dernier-jour.html","utf8");console.log((h.match(/<button(?:\s[^>]*)?\s(?:disabled(?:=""\|\s\|>)\|aria-disabled="true")/g)\|\|[]).length)'` | 0 |
| ce que le lot de code touchera : qui fait naître une facture | `git grep -n "poserLaFactureBrouillon(" -- src \| grep -v "async function"` (branche du lot) | 3 : `terminerChantier` (`factures.ts:572`), `poserLaFactureDuPassage` (`:613`), `creerFactureSansDevis` (`:940`) |
| ce que le lot de code touchera : où la naissance termine le chantier | `git grep -n "termineAt: sql" -- src` | 1 : `src/server/repositories/factures.ts:806` |
| ce que le lot de code touchera : la date proposée et son envoi | `git grep -n "dateDesTravauxProposee(" -- src` ; `git grep -n "export async function emettreFacture" -- src` | 2 : `factures.ts:750` ; `emettreFacture`, `factures.ts:2633` (branche du lot) |
| le moteur commun des planches touché | `git diff --name-only origin/main...HEAD \| grep -c planche-figee` | 0 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| la planche neuve et ses scripts | `ls appli/scripts/facture-avant-le-dernier-jour/` : ses trois fichiers seulement | `grep -n "facture-avant-le-dernier-jour" appli/essais.html` : 1 lien | `xargs -d '\n' -a appli/scripts/facture-avant-le-dernier-jour/gestes.txt node scripts/planche-figee/parcourir.mjs …` : 33 gestes sur l'état attendu, 0 muet, 0 erreur |
| `figer.mts`, sous `**/*.mts` de `tsconfig.json` : il n'importe que ce que `main` porte (aucune fonction du lot de la facture d'acompte : ses gestes passent par l'écran) | `grep -n "from \"../../../src" appli/scripts/facture-avant-le-dernier-jour/figer.mts` : 8 modules, tous sur `main` | `npx tsc --noEmit` | `npx tsc --noEmit` dans le dossier du lot, parti de `origin/main` |
| la ligne de la planche du 27 dans `appli/essais.html` : « Votre A est codée, pas encore livrée » | `grep -n "Rien n’est codé" appli/essais.html \| grep -c acompte` : 0 après | la page d'index | pas vérifié à l'écran ; texte seul |
| `TODO.md`, la section de la facture d'acompte | `grep -n "Fin de chantier" TODO.md` : la phrase fausse retirée | `npx tsx scripts/test-todo-sans-titre-menteur.ts` | `npx tsx scripts/test-todo-sans-titre-menteur.ts` |

## La revue indépendante

RESULTAT_REVUE

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| La 2, sur la planche | toi |
| Son code, une fois la 2 confirmée, dans le lot de la facture d'acompte (branche `claude/festive-fermi-ihaz9x`) : la naissance de la facture ne pose `termine_at` que si le dernier jour posé est passé ; sa date des travaux propose ce dernier jour ; envoyée avant, une date à venir prend le jour de l'envoi | la session, sur ton « oui » |
| Ton go pour la batterie et `main`, ensuite | toi |

## La mesure

- trouvé par la revue : RESULTAT_MESURE
- trouvé par le patron après livraison : 0
