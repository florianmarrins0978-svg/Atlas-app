-- LA MISE EN FORME QU'IL DICTE, GARDÉE AVEC LA PRESTATION.
--
-- Sa demande du 12 décembre 2026 : *« si je dis remise en état, tu me le
-- surlignes, tu me le mets en gras, police 20 »*. La dictée d'un chantier
-- passe par ses prestations avant d'arriver au devis : sans cette colonne, le
-- gras et la taille qu'il a dictés se perdaient entre les deux.
--
-- `prestations.mise_en_forme` garde la forme du libellé, dans le format des
-- lignes du devis (`src/lib/mise-en-forme.ts`, migration 0220), relue contre
-- son texte avant d'être appliquée. Nul sur toute prestation sans forme ; la
-- RLS de `prestations` la couvre sans politique de plus.
--
-- **EXPAND SEUL** : une colonne nullable, sans défaut. Aucune ligne n'est lue
-- ni réécrite, donc rien d'existant ne peut changer le résultat, et aucune
-- épreuve sur base habitée n'est jouée ici (`.claude/rules/migrations.md`).
-- Le code d'avant l'ignore.

ALTER TABLE "prestations" ADD COLUMN IF NOT EXISTS "mise_en_forme" jsonb;
