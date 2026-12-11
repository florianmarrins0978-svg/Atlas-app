-- LIER DES TRAVAUX EN PLUS DE LA FACTURE EN UN FORFAIT.
--
-- Sa planche du 11 décembre 2026 (`appli/soignee/facture-lier-en-forfait.html`),
-- et son « oui ça me va » du même jour : le geste du devis (migration 0225),
-- sur les travaux en plus de la facture et sur la facture faite sans devis.
--
-- `lignes_facture.lignes_du_forfait` garde, sur la ligne du forfait, les
-- lignes qu'elle a remplacées (`LigneDeFactureDuForfait`,
-- `src/lib/lier-en-forfait.ts`), pour que « Délier » les rende. Nul sur toute
-- autre ligne ; la RLS de `lignes_facture` la couvre sans politique de plus.
--
-- **EXPAND SEUL** : une colonne nullable, sans défaut. Aucune ligne n'est lue
-- ni réécrite, donc rien d'existant ne peut changer le résultat, et aucune
-- épreuve sur base habitée n'est jouée ici (`.claude/rules/migrations.md`).
-- Le code d'avant l'ignore.

ALTER TABLE "lignes_facture" ADD COLUMN IF NOT EXISTS "lignes_du_forfait" jsonb;
