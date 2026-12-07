---
version: 1
slug: "appli-soignee-accueil-refonte-html"
primary_target: "appli/soignee/accueil-refonte.html"
related_targets: []
---

## Direction contract

THESIS: the home is the artisan's planning board. What waits on him sits on top, each item with its own button; below it, every chantier on one rail (Devis, Envoyé, Planifié, Facturé, the app's own status words) with a magnet set in the column of its phase. Refuses the category default of greeting header, stacked cards and floating create button, and today's centred poster with gold confetti.

OWN-WORLD: the magnetic planning board of a workshop office. White boards with hairline rules on the charte's ground; system grotesque (San Francisco on iPhone) at three sizes, 28, 16, 14 (tab labels 11), with tabular figures; buttons at least 44 px; ink for primary actions, one gold magnet per chantier, alert colour only for what blocks. Column heads printed once per board, ink on a tinted strip. Every colour is a charte token, so Nuit inverts.

STORY: in three seconds he reads what waits on him, acts on the first item without opening anything, and sees where each chantier stands. Créer un devis is one thumb away at the top.

FIRST VIEWPORT (390 x 844): title « Chantiers » 28 px left, assistant 44 px round right; action row, Créer un devis (52 px, plein) beside Clients (52 px, outlined); board « À faire 4 », first item Reprise de toiture with the client's words and two buttons, second Pose de clôture with Faire le devis, then « 2 autres »; board « En cours » heads at the fold; tab bar of five icons with 11 px labels.

FORM: Operate. Direction 4 of 7 on the ordered list (1 cahier de chantier, 2 devis papier à en-tête, 3 panneau de chantier, 4 tableau de planning d'atelier, 5 catalogue fournisseur, 6 mètre pliant, 7 tableau de bord de l'utilitaire). seed:d877bbf15b6b8a66. Signature move: la réglette, a four-cell rail per chantier with its magnet centred in its phase column under the printed head; the état line gives the step inside the phase. Motion: magnets slide to their place on load, 240 ms ease-out-quart; none under reduced motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

REVIEW (7 décembre 2026): finish review returned six material fixes (false « sans devis » wording, lost « J'ai vu », magnet read as a slider, inactive tab contrast, 40 px buttons, 15 and 12 px sizes); all six applied. DESIGN.md is owed only once he picks this direction and it is coded in src/: a proposal planche documents nothing yet.
