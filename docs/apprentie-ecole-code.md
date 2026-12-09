# Une apprentie dans l'équipe : la planche codée

9 décembre 2026. Ta demande : *« Code ça pas de batterie »*, sur la planche
`https://florianmarrins0978-svg.github.io/Atlas-app/soignee/apprentie-ecole.html`.

**Où c'est** : sur la branche `claude/loving-rubin-w9ivtx`, **pas sur `main`**.
Le lot touche la base (migration 0224) : il est de niveau 3, et rien ne part sur
`main` sans la batterie. Elle attend ton « oui ».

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

## Ce qui a été vérifié, et ce qui ne l'a pas été

| | |
|---|---|
| Types (`tsc`) | vert |
| Lint, sur les fichiers du lot | vert (un avertissement, déjà là avant le lot) |
| Contrôles sans base | 21 verts, dont les jours d'école (14 cas ; celui du week-end vu rougir quand on retire sa règle), la nature des absences, la lecture du calendrier, les tirets, les flèches, le nom Cause, les couches, le code mort, les chartes |
| La migration 0224 | appliquée sur une base locale déjà remplie : les colonnes et les deux contraintes sont là, une couleur mal écrite est refusée |
| La batterie | **pas jouée**, à ta demande |
| Les écrans | **pas ouverts ici** : il fallait un serveur, donc ton accord |
| La lecture d'un calendrier par l'IA | **pas vérifiable ICI** (aucune clé sur ce poste) : à essayer sur ton espace, avec le calendrier de ton CFA |

## Ce qui reste, et qui décide

1. **La batterie**, puis `main` : ton « oui ».
2. **Regarder les deux écrans** (Équipe et Planning) avec un salarié allumé,
   juste après la batterie : moi.
3. **Importer un vrai calendrier de CFA**, en photo et en PDF : toi, sur ton
   espace, une fois sur `main`.
