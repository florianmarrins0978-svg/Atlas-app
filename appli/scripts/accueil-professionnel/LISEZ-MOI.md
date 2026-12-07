# Refaire la planche « Vos chantiers, plus professionnel »

`appli/soignee/accueil-professionnel.html` est posée sur le VRAI accueil
(`src/app/page.tsx`, `EcranChantiers.tsx`), figé sur la base de démonstration.
Monter le serveur demande son « oui » (`CLAUDE.md` §5, 5 novembre 2026), même
dans un conteneur du nuage.

```bash
source scripts/monter-base-locale.sh
DATABASE_URL=postgresql://postgres@localhost:5432/atlas_test npm run db:seed
npx next dev -p 3000                        # dans une tâche suivie
npm run voir -- /                           # franchit l'acceptation des documents une fois
ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/accueil-professionnel/figer.mjs /tmp/fige.json
node appli/scripts/accueil-professionnel/composer.mjs /tmp/fige.json "$PWD/appli/soignee/accueil-professionnel.html"
node scripts/planche-figee/parcourir.mjs "$PWD/appli/soignee/accueil-professionnel.html" /tmp 'button[data-va="b"]=>b' '.pa-plus=>b-deplie'
```

Les trois propositions sont des feuilles de style (`STYLE`, en tête de
`composer.mjs`) posées sur le même DOM figé : aucun mot, aucune place ne
change. Ce qui faisait enfantin, et ce qui ne bouge pas, est écrit en tête du
même fichier.
