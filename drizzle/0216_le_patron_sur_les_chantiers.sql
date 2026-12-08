-- LE PATRON SUR LES CHANTIERS (sa demande du 7 décembre 2026).
--
-- Son collègue, qui part lui-même sur ses chantiers, n'avait aucune case pour
-- se cocher : il s'était ajouté comme salarié, et l'effectif de 3 faussait le
-- planning. *« Il n'y a pas la case patron. »* La planche
-- `appli/soignee/case-patron.html` est choisie (« La planche me va »).
--
-- **Deux colonnes, et aucune ligne écrite.**
--
-- 1. `entreprises.patron_sur_les_chantiers` : le réglage « Vous, sur les
--    chantiers ». ÉTEINT par défaut, donc chaque compte existant garde
--    exactement le planning d'avant : son effectif ne bouge que le jour où il
--    l'allume lui-même.
--
-- 2. `equipes_du_chantier.equipe_id` perd son NOT NULL : une coche sans salarié
--    est celle du patron, qui n'a pas de ligne dans `equipes` (cette table
--    porte des SALARIÉS, numérotés de 1 à 20). Lui en créer une au rang 0 l'y
--    aurait fait compter partout où l'on compte les salariés : jours
--    travaillés, absences, organigramme, numéros d'intervenant.
--
--    **Ce que NULL ne peut pas vouloir dire d'autre** : une ligne vise toujours
--    quelqu'un. Un salarié effacé efface ses coches (ON DELETE CASCADE, sur les
--    deux clés), il ne les laisse jamais à NULL. Et la contrainte d'unicité est
--    NULLS NOT DISTINCT depuis 0093 : le patron ne se coche qu'une fois par
--    demi-journée et par jour, comme un salarié.
--
-- **Rien n'est relu ni écrit** : un ADD COLUMN à défaut constant et un DROP
-- NOT NULL ne dépendent d'aucune ligne, et rien n'est à voir sous FORCE RLS
-- (`.claude/rules/migrations.md`). L'ancien code tourne tel quel sur ce
-- schéma : il ne connaît ni la colonne neuve ni de coche sans salarié, et ses
-- jointures sur `equipes` les écartent d'elles-mêmes.

ALTER TABLE "entreprises"
  ADD COLUMN "patron_sur_les_chantiers" boolean NOT NULL DEFAULT false;

ALTER TABLE "equipes_du_chantier"
  ALTER COLUMN "equipe_id" DROP NOT NULL;
