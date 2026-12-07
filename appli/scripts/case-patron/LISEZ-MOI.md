# Refaire la planche « La case patron »

`appli/soignee/case-patron.html` est posée sur les VRAIS écrans (`CLAUDE.md`
§3 bis, 2 quinquies) : Réglages, Équipe, et le planning du 9 décembre, la
liste du matin dépliée, Karim et Lucas cochés pour de vrai. Seuls s'y ajoutent
la ligne « Vous, sur les chantiers » (le rond de « Vous » d'Accès,
l'interrupteur de « Demander une preuve ») et le nom « Vous » en tête de la
liste à cocher.

Le serveur, la base et l'amorçage demandent son « oui » (`CLAUDE.md` §5). Sur
une base d'atelier neuve, créée pour l'occasion (l'amorçage vide la base) :

```bash
source scripts/monter-base-locale.sh
psql -h localhost -U postgres -c "CREATE DATABASE atlas_test_a7;"
psql -h localhost -U postgres -d atlas_test_a7 -f scripts/bootstrap-postgres-ci.sql
psql -h localhost -U postgres -c "ALTER DATABASE atlas_test_a7 OWNER TO atlas_owner;"
DATABASE_URL=postgresql://atlas_owner:atlas_owner_ci_pw@localhost:5432/atlas_test_a7 npm run db:migrate
DATABASE_URL=postgresql://postgres@localhost:5432/atlas_test_a7 npm run db:seed
psql -h localhost -U postgres -d atlas_test_a7 <<'SQL'
UPDATE entreprises SET nombre_equipes = 2, nombre_salaries = 2;
INSERT INTO equipes (entreprise_id, rang, nom) SELECT id, 1, 'Karim' FROM entreprises;
INSERT INTO equipes (entreprise_id, rang, nom) SELECT id, 2, 'Lucas' FROM entreprises;
UPDATE chantiers SET date_planifiee = '2026-12-09', creneau_debut = 'matin', duree_demi_journees = 2 WHERE nom = 'Reprise de toiture';
SQL
DATABASE_URL=postgresql://atlas_app:atlas_app_ci_pw@localhost:5432/atlas_test_a7 AUTH_SECRET=… npx next dev -p 3007
ATLAS_ADRESSE=http://localhost:3007 node appli/scripts/case-patron/figer.mjs /tmp/fige 2026-12-09
node appli/scripts/case-patron/composer.mjs /tmp/fige appli/soignee/case-patron.html
node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/case-patron.html" /tmp '[data-choix="0"]=>planning'
```

| | ce qu'il fait |
|---|---|
| `figer.mjs` | fige Équipe, puis le 9 décembre avec la liste du matin ouverte ; coche Karim et Lucas par l'appli (c'est elle qui peint « complet »), fige, et les décoche |
| `composer.mjs` | ajoute la ligne et le nom ; chaque coche repeint la pastille et la barre du 9 selon la règle validée (complet si les chantiers atteignent la capacité, ou si tout le monde est pris) ; l'interrupteur retire ou remet « Vous » de la liste |

La règle tient dans `scriptEnPlus`, avec ses trois chiffres en tête
(`CAPACITE`, `SALARIES`, `CHANTIERS`) : ce sont ceux de la base figée.
