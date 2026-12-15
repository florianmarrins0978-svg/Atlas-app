-- CE QUE VOTRE COMPTABLE VOIT (sa planche `appli/soignee/comptable-acces.html`,
-- son « oui » du 8 décembre 2026, puis le 15 : *« ce qui serait bien, c'est
-- qu'il puisse avoir accès en temps réel au dossier comptable et voir
-- l'évolution, pas seulement au dossier arrêté »*).
--
-- | | |
-- |---|---|
-- | `entreprises.comptable_voit_en_cours` | vrai : son comptable regarde aussi le dossier en cours, en lecture ; faux : les dossiers arrêtés seulement |
--
-- Vrai par défaut : son choix du 8 décembre (« au fil des jours »). Le réglage
-- existe pour l'artisan qui préfère ne rien montrer avant l'arrêt
-- (`CLAUDE.md` §3, « l'appli sert tous les artisans »).
--
-- **EXPAND SEUL** : une colonne au défaut constant, que PostgreSQL pose sans
-- réécrire la table. Aucune ligne n'est lue ni réécrite, donc rien à voir sous
-- FORCE RLS (`.claude/rules/migrations.md`). Les droits de la table couvrent
-- la colonne. L'ancien code l'ignore, et le comptable n'y voit que ses
-- dossiers arrêtés, comme avant.

ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "comptable_voit_en_cours" boolean NOT NULL DEFAULT true;
