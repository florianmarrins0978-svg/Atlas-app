-- LIER DES LIGNES DU DEVIS EN UN FORFAIT.
--
-- Sa planche du 9 décembre 2026 (`appli/soignee/devis-lier-en-forfait.html`),
-- et son « ta planche me va » du même jour. Les lignes qu'il lie deviennent
-- une seule ligne, 1 forfait, au prix de leur somme ; « Délier » les rend.
--
-- `lignes_prix.lignes_du_forfait` garde, sur la ligne du forfait, les lignes
-- qu'elle a remplacées, entières (`LigneDuForfait`, `src/lib/lier-en-forfait.ts`).
-- Nul sur toute autre ligne. Une colonne plutôt qu'une table : elle vit et
-- meurt avec sa ligne, et la RLS de `lignes_prix` la couvre sans une
-- politique de plus.
--
-- **EXPAND SEUL** : une colonne nullable, sans défaut. Aucune ligne n'est lue
-- ni réécrite, donc rien d'existant ne peut changer le résultat, et aucune
-- épreuve sur base habitée n'est jouée ici (`.claude/rules/migrations.md`).
-- Le code d'avant l'ignore.

ALTER TABLE "lignes_prix" ADD COLUMN IF NOT EXISTS "lignes_du_forfait" jsonb;
