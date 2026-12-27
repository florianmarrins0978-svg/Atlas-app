-- LES TRAVAUX EN PLUS DU DEVIS — sa règle du 26 décembre 2026 : « quand on
-- ajoute un client, dans tous les cas, que l'on puisse ajouter un travail et
-- que ce travail-là apparaisse dans les travaux à faire sur la fiche du
-- client. Mais en aucun cas que ça ne rajoute un travail sur le devis. Un
-- devis envoyé, on ne doit pas pouvoir le modifier. »
--
-- Une colonne à part, et non `travaux_a_la_main` : celle-là garde, sans être
-- lue, les travaux qu'un devis parti a remplacés (0126, son choix 1 du
-- 7 octobre). Y écrire les travaux ajoutés à côté du devis les ferait revenir
-- tous à l'écran, à côté du devis qui les a remplacés.
-- Les lignes du devis, elles, ne bougent pas : un devis envoyé est figé en base
-- (`trg_lignes_devis_immuable`, 0001).
--
-- Expand seul : une colonne à valeur par défaut vide, aucune ligne réécrite.
-- L'ancien code l'ignore ; le code neuf servi sans elle tomberait, d'où son
-- arrivée avant lui (`.claude/rules/deployment-safety.md`).
--
-- Aucun `UPDATE`, donc rien à prouver sous FORCE RLS.
--
-- Bornée à 100 travaux, comme sa voisine : la fiche entière en porte cent au
-- plus (`TRAVAUX_MAX`), la longueur de chacun (200) se tient dans le code.
ALTER TABLE chantiers
  ADD COLUMN IF NOT EXISTS travaux_en_plus text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE chantiers
  DROP CONSTRAINT IF EXISTS chantiers_travaux_en_plus_bornes;
ALTER TABLE chantiers
  ADD CONSTRAINT chantiers_travaux_en_plus_bornes CHECK (cardinality(travaux_en_plus) <= 100);
