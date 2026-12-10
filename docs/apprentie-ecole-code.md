# Une apprentie dans l'équipe : la planche codée

9 décembre 2026. Ta demande : *« Code ça pas de batterie »*, sur la planche
`https://florianmarrins0978-svg.github.io/Atlas-app/soignee/apprentie-ecole.html`.

**Où c'est** : **pas encore sur `main`**. Le lot attend sur sa branche,
`claude/loving-rubin-w9ivtx`. Le garde-fou de `main` le retient à cause d'une
suite du devis qui tombe aussi sans lui (plus bas). Les batteries ont tourné
seules, dans le conteneur de cette session : ni ta machine ni les autres
batteries n'avaient rien en commun avec elles.

## Ce que la planche montrait, et ce qui est codé

| | Verdict | Où |
|---|---|---|
| Équipe : l'interrupteur « En apprentissage » sur chaque salarié | codé | `src/app/reglages/VosSalaries.tsx` |
| Allumé : toute la ligne ouvre la fiche, « À l'école du 14 au 18 décembre » ou « Ajouter ses jours d'école » dessous | codé | `VosSalaries.tsx`, `phraseDesJoursDEcole` |
| La fiche : le nom sous le rond, « À l'école », « Par périodes » et « Sur le calendrier » | codé | `src/app/reglages/FicheApprenti.tsx` |
| Les périodes : Du, Au, la croix, « Ajouter une période » | codé | `FicheApprenti.tsx` |
| Le calendrier dans la fiche : un jour touché change les périodes, week-ends et fériés intouchables, douze mois | codé | `FicheApprenti.tsx`, `basculerUnJour` |
| « Valider » : une période sans ses deux dates, ou à l'envers, refusée en une phrase | codé | `relirePeriodesDEcole`, relue aussi par le serveur |
| L'import : photo, photothèque, PDF, « Cause a lu N périodes », une croix par période | codé | `lireCalendrierEcoleAction`, `src/server/ai/services/lire-calendrier-ecole.ts` |
| Le mois : la case à la couleur de l'apprenti, en bandes s'ils sont plusieurs | codé | `src/components/atlas/MoisCharge.tsx` |
| La légende : « 14 Léa », « 16 Jean » | codé | `MoisCharge.tsx`, `premiersJoursDEcole` |
| Le jour : la pastille « Léa à l'école » à côté de la date | codé | `src/components/atlas/PastilleEcole.tsx` |
| Les cases à cocher : « à l'école » à côté du nom grisé | codé | `src/app/planning/CarteDuJour.tsx` |
| « Couleurs » : une ligne par apprenti, quatre teintes et le nuancier, une couleur déjà prise refusée | codé | `src/app/planning/CouleursDuPlanning.tsx` |
| Un jour d'école retire l'apprenti des dates proposées et libère ses chantiers | codé | les jours d'école sont des absences « École » |

## Ce qui a été fait autrement que la planche

- **Le document importé n'est pas gardé.** La planche le rangeait à côté de la
  fiche. Seules les périodes que tu valides s'enregistrent. Le garder
  demandait un rangement de plus, sous isolation, pour un papier que tu as déjà
  chez toi. Si tu le veux gardé, c'est un lot de plus.
- **L'écran d'envoi au client ne montre pas les jours d'école.** Ils ne
  regardent que toi : le client voit les dates qu'on lui propose, et elles en
  tiennent déjà compte.

## Décidé sans toi

- **Le temps au CFA compte comme travaillé**, comme une formation (article
  L6222-24 du Code du travail) : ses jours d'école entrent dans ses jours
  travaillés.
- **Éteindre l'apprentissage efface ses jours d'école à venir** et garde les
  passés, pour ses jours travaillés.
- **« École » ne se choisit pas dans les absences ordinaires** : elle n'entre
  que par la fiche de l'apprenti, sans quoi une absence d'école existerait sans
  couleur.

## Ce qui a été trouvé en regardant, et corrigé

La batterie était verte, mais elle n'ouvrait aucun apprenti. En regardant le
planning avant de pousser, la fiche du jour disait **« Absent Léa, journée »,
avec sa croix, juste sous la pastille « Léa à l'école »**. Ses jours d'école
sont des absences, et la liste des absents les prenait pour des congés. Ta
planche n'en montrait aucune.

Corrigé : la liste des absences d'Équipe et la feuille « Salarié absent ? » du
planning ne montrent plus l'école, qui se règle dans la fiche de l'apprenti.
Une suite navigateur neuve (`test-apprentie-ecole-e2e`) l'a vu rouge avant la
correction, et verte après ; elle tient aussi la ligne d'Équipe, la case
partagée et les pastilles.

## Ce qui a été vérifié, et ce qui ne l'a pas été

| | |
|---|---|
| Types (`tsc`) | vert |
| Lint, sur les fichiers du lot | vert (un avertissement, déjà là avant le lot) |
| Contrôles sans base | 21 verts, dont les jours d'école (14 cas ; celui du week-end vu rougir quand on retire sa règle), la nature des absences, la lecture du calendrier, les tirets, les flèches, le nom Cause, les couches, le code mort, les chartes |
| La migration 0224 | appliquée sur une base locale déjà remplie : les colonnes et les deux contraintes sont là, une couleur mal écrite est refusée |
| La batterie | jouée trois fois (`main` a bougé, puis la fiche du jour a été corrigée) : 696 suites base sur 696, types, lint, construction et connexion verts ; à la troisième, 238 suites navigateur sur 240, dont `test-apprentie-ecole-e2e` verte |
| Rouge 1 | `test-main-oeuvre-sur-une-ligne-e2e`, sur le devis : rouge les trois fois dans l'ordre de la batterie, même sort sur `main`. Pas une régression de ce lot |
| Rouge 2, celui qui retient le lot | `test-devis-dictee-videe-e2e` : le garde-fou l'a vue verte sur `main` en une seule comparaison, donc « régression nouvelle ». Rejouée seule trois fois de chaque côté : sur `main` sans le lot, verte, verte, **rouge** ; avec le lot, verte, rouge, rouge. Chaque fois une seule ligne reste après qu'on les a toutes retirées. Elle tombe donc sans ce lot, et aucun fichier du lot n'est sur le chemin du devis |
| Les écrans | regardés avant `main` : Équipe, la fiche de l'apprentie (périodes, calendrier, import), le planning et la fiche du jour |
| La lecture d'un calendrier par l'IA | **pas vérifiable ICI** (aucune clé sur ce poste) : à essayer sur ton espace, avec le calendrier de ton CFA |

## Ce qui reste, et qui décide

1. **Importer un vrai calendrier de CFA**, en photo et en PDF : toi, sur ton
   espace.
2. **Mettre le lot sur `main`** : le garde-fou ne s'ouvrira pas tant que
   `test-devis-dictee-videe-e2e` tombe à pile ou face. La réparer est un lot à
   part (sa suite, ou une croix réellement perdue sous un doigt rapide) : toi,
   pour le « oui » de son contrôle. Je ne force pas le garde-fou.
3. **La suite de la main d'œuvre qui tombe dans la batterie** : à chercher
   dans la suite qui la précède, un lot à part.
