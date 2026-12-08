-- L'ACCESSOIRE ET LE TRAVAIL QU'IL SERT : sa capture du 8 décembre 2026.
--
-- « Évacuation des déchets de l'arrachage de l'olivier » rangée sous la haie
-- de cyprès : le découpage des lignes ne savait pas quel travail une
-- évacuation sert. Le modèle le dit en lisant la dictée ; cette colonne garde
-- le lien (`src/lib/accessoire-et-son-travail.ts`), et `lignes-vendables.ts`
-- le suit avant toute lecture du texte.
--
-- **EXPAND SEUL** (`.claude/rules/deployment-safety.md`) : une colonne vide
-- ajoutée, aucune ligne réécrite, donc rien à prouver sous FORCE RLS. L'ancien
-- code l'ignore. Les prestations d'avant restent NULL : leur lien ne s'est
-- jamais gardé, et il ne s'invente pas ; le découpage les range par leurs mots.
--
-- **Le renvoi porte l'entreprise**, comme celui de `lignes_prix_prestations` :
-- une évacuation ne peut pas viser le travail d'une autre société. Et
-- `SET NULL ("accompagne_id")` désigne la colonne : sans la liste, PostgreSQL
-- annulerait aussi `entreprise_id`, NOT NULL, et la suppression du travail
-- échouerait (même piège que `0056_diagnostic_vegetal.sql`). Le travail
-- supprimé, l'évacuation redevient un accessoire sans lien, jamais une perte.

ALTER TABLE "prestations" ADD COLUMN IF NOT EXISTS "accompagne_id" uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'prestations_accompagne_fk') THEN
    ALTER TABLE "prestations"
      ADD CONSTRAINT "prestations_accompagne_fk"
      FOREIGN KEY ("accompagne_id", "entreprise_id")
      REFERENCES "prestations"("id", "entreprise_id") ON DELETE SET NULL ("accompagne_id");
  END IF;
END $$;

ALTER TABLE "prestations" DROP CONSTRAINT IF EXISTS "prestations_accompagne_pas_soi_meme";
ALTER TABLE "prestations"
  ADD CONSTRAINT "prestations_accompagne_pas_soi_meme" CHECK ("accompagne_id" IS NULL OR "accompagne_id" <> "id");
