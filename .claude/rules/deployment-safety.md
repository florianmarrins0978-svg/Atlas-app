# Livrer sans casser

Importé par `CLAUDE.md` (invariants 8 et 9).

- Sans le schéma en base, des écrans tombent, au hasard de la colonne qu'ils
  touchent. `scripts/etat-de-la-base.ts` compare le code à la base ; la fiche
  de son espace et l'écran Réglages le disent ; le démarrage de son espace
  applique les migrations à chaque allumage. Une mesure impossible le dit,
  jamais « à jour ».
- Les deux temps : étendre (la colonne ou la table, nullable), déployer le code
  qui l'emploie, transiter les données, puis contracter (`DROP COLUMN`,
  `NOT NULL`) dans un déploiement ultérieur, jamais dans le lot qui introduit le
  code.
- Une migration qui contracte écrit son plancher, la ligne `-- Plancher du
  code : <migration>.sql` (la première dont le code a besoin) : le retour
  arrière manuel de Scaleway refuse un commit qui ne l'a pas
  (`scripts/plancher-du-retour.mjs`).
