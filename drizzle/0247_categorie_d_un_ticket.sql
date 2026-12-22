-- LA CATÉGORIE DU COMPTABLE D'UN TICKET ENTRÉ SEUL — son choix du 21 décembre
-- 2026 (planche `appli/soignee/sans-banque-suite.html`, « Autre ») : sans
-- banque, un ticket se range d'un appui dans une catégorie, comme une ligne de
-- banque (`mouvements_bancaires.categorie_comptable`, 0200). Vide, il prend
-- celle que sa nature dit (`categorieProposee`) : un ticket « Autre » va
-- « À classer », au 471. Relue par `estCleCompta`, comme celle d'une ligne.
--
-- **EXPAND SEUL** : une colonne nullable, aucune ligne lue ni réécrite, donc
-- aucune question de RLS. Le code d'avant ne la lit pas.

ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "categorie_comptable" text;
