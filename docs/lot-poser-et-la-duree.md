# Poser, et la durée : sa version codée

8 décembre 2026. Branche `claude/nifty-clarke-fq1w8z`, **pas sur `main`**.
Sa consigne : *« Très bien, code ça, pas de batterie ! Je veux que ce soit
corrigé à la racine, pas de code mort. »*

## Ce qui est fait, point par point

| Sa demande (planche `soignee/poser-et-la-duree.html`) | Verdict | Où |
|---|---|---|
| Toucher un client en attente le retient, avec « Changer » | fait | `src/app/planning/AjoutDunClient.tsx` (`client-retenu`) |
| « Durée du chantier » en lettre de titre | fait | `src/app/planning/CasesDuMoment.tsx` (`duree-lue`) |
| Une journée ou plus : les deux moitiés du jour touché cochées d'office | fait | `moitiesDOffice`, `src/lib/creneaux-chantier.ts` |
| Une demi-journée : la première moitié libre, le matin s'il l'est | fait | `moitiesDOffice` |
| Durée inconnue : rien de coché, les cases la disent | fait | `moitiesDOffice`, `dureeConnue` (`src/lib/disponibilites.ts`) |
| Une moitié décochée : « Une demi-journée reste à poser. » | fait | `ditLeResteAPoser`, bandeau `reste-a-poser` |
| « Poser » pose seulement les moitiés cochées de ce jour | fait | `poserLesMoities` (règle), `poserDesMoities` (`chantiers.ts`), `poserLesMoitiesAction` |
| Plusieurs jours : jour par jour, à la suite ou non (le 15 puis le 23) | fait | même règle ; un jour déjà posé se refuse |
| La durée à côté du nom dans la liste, « Choisir » à droite | fait | `ditLaDureeDeLaLigne`, `LigneAChoisir` (`duree-de-la-ligne`) |
| Le reste écrit en jours (« 2 jours à poser ») | fait | `ditCeQuiResteAPoser`, liste ET tiroir |

## À la racine, et sans code mort

- **Une seule règle** décide d'une pose, `poserLesMoities`. L'écran la lit
  pour cocher, refuser et dire le reste ; le serveur la relit avant d'écrire.
  Aucun refus n'est recopié dans l'écran.
- **Le chemin de la demi-journée rendue** (« Prendre » dans le tiroir) avait
  sa propre écriture. Il passe désormais par le même chemin. Retirés :
  `reposerDemiJournee`, `reposerDemiJourneeAction`, `avecLaDemi`, et la prise
  du morceau dans la carte (`onPrendreMorceau`).
- **« inconnue » n'est plus confondue avec « par défaut »** : sans
  `dureeConnue`, un chantier sans durée aurait eu ses deux cases cochées,
  parce que la durée par défaut est une journée.
- **Le rouge connu du lot** (`test-bloquer-sans-devis-e2e`, « un client
  CONNU », 45 s d'attente) venait de `aria-disabled` sur « Poser ». Il est
  retiré : le bouton répondait déjà en disant ce qui manque, et cet attribut
  le disait indisponible aux lecteurs d'écran. Il reste pâle tant qu'il manque
  quelque chose.
- **Aucune migration** : les créneaux posés sont déjà un ensemble (0085).

## Ce qui a été éprouvé, et ce qui ne l'a pas été

| | |
|---|---|
| `test-creneaux-chantier.ts` | **vu rouge** (14 échecs) avant le code, puis vert ; 12 cas nouveaux |
| types (`tsc`) | vert |
| lint | 0 erreur ; deux avertissements, déjà présents avant le lot |
| contrôles purs | verts : code mort, couches, tirets, flèches, chartes, pansements, nom Cause, boutons arrondis, actions serveur, recherche, TODO, mode d'emploi, chiffres dans les cases, créneaux, planning du jour |
| suites navigateur | **adaptées, pas jouées** : `test-planning-e2e`, `test-poser-une-date-e2e`, `test-bloquer-sans-devis-e2e`, `test-deplacer-sur-le-calendrier-e2e` |
| suites base | **pas jouées** (elles vident la base) : `test-salarie-planning-lecture-seule-db` nomme la nouvelle action |
| batterie | **pas jouée**, sa consigne |
| écran | **pas regardé ici** : il faut un serveur, donc son « oui » |

## Ce qui reste ouvert, et qui le tranche

- **Le nom touché dans le tiroir pose encore le bloc entier d'un coup.** Ce
  geste-là (`data-poser`, `TiroirDuBas.tsx`) n'était pas sur la planche, et je
  ne l'ai pas changé. Mais il fait deux façons de poser un chantier.
  Recommandation : le faire passer par la même règle, moitiés cochées
  d'office, une durée inconnue ouvrant les cases de la carte. **À lui de
  dire oui.**
- **La batterie** (niveau 3 : planning, actions, dépôt) et **les écrans à
  regarder** : seulement avec son « oui ». Sans elle, rien ne part sur
  `main`.
