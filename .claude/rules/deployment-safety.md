# Livrer sans casser

Importé par `CLAUDE.md` (invariants 8 et 9).

- **Un code n'est compatible que si le schéma qu'il suppose est en base** :
  sinon des écrans tombent, au hasard de la colonne qu'ils touchent.
  `scripts/etat-de-la-base.ts` compare le code à la base ; la fiche de son
  espace et l'écran Réglages le disent ; le démarrage de son espace applique les
  migrations à chaque allumage. Une mesure impossible le dit, jamais « à jour ».
- **Un changement de schéma incompatible se fait en deux temps** : étendre (la
  colonne ou la table, nullable), déployer le code qui l'emploie, transiter les
  données, puis contracter (`DROP COLUMN`, `NOT NULL`) dans un déploiement
  ultérieur, jamais dans le lot qui introduit le code.
