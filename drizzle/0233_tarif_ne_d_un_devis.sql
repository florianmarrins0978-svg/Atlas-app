-- UN TARIF NÉ D'UN DEVIS — sa demande du 15 décembre 2026 :
-- *« À chaque fois qu'il y a une tâche qu'elle ne connaît pas, elle crée une
-- catégorie avec un prix. »*
--
-- Le prix qu'il écrit sur une ligne du devis devient un tarif de « Mes
-- tarifs » (`src/lib/tarif-depuis-devis.ts`). Un devis suivant corrige ce
-- tarif-là ; il ne touche JAMAIS un tarif qu'il a posé lui-même. La colonne
-- est ce qui les distingue :
--
--   'devis' : né d'un devis, il suit le dernier prix écrit ;
--   NULL    : posé par lui, ou d'avant cette migration. Le modifier à la main
--             le lui rend (`modifierTarif`).
--
-- **EXPAND SEUL** : une colonne nullable, aucune ligne réécrite, aucune
-- contrainte sur ce qui existe. Le code d'avant l'ignore.
ALTER TABLE "tarifs" ADD COLUMN IF NOT EXISTS "origine" text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarifs_origine_ck') THEN
    ALTER TABLE "tarifs" ADD CONSTRAINT "tarifs_origine_ck" CHECK ("origine" IS NULL OR "origine" = 'devis');
  END IF;
END $$;
