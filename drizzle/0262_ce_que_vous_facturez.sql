-- CE QUE L'ARTISAN FACTURE — sa décision du 26 décembre 2026 : *« Le choix,
-- c'est seulement des prestations ou des ventes de biens. Ou les deux. »* ;
-- ses choix du 27 décembre sur la planche `appli/soignee/ce-que-vous-facturez.html`.
-- La loi en fait une mention de chaque facture (CGI, ann. II, art. 242 nonies
-- A, I-8° bis), la norme le cadre de facturation (BT-23) ; et l'option pour la
-- TVA sur les débits s'imprime aussi (même article, 11° bis).
--
--   · `entreprises.ce_que_vous_facturez` : son réglage. NUL : pas encore dit,
--     et sa première facture le demande (son choix B : rien de coché d'office) ;
--   · `factures.entreprise_ce_que_vous_facturez` et
--     `factures.entreprise_tva_sur_les_debits` : le réglage et l'option, figés
--     sur la facture comme le régime de TVA (0039). NULS sur les factures
--     d'avant : émises, donc immuables, rien ne s'imprime de plus sur elles ;
--   · `factures.categorie_operations` : chez qui fait les deux, ce que CETTE
--     facture porte (son choix A : « Prestations » d'office). NUL : rien
--     touché.
--
-- **ÉTENDRE SEUL** (`.claude/rules/deployment-safety.md`) : trois colonnes
-- nullables, aucun UPDATE, donc aucune question de RLS. Le code d'avant les
-- ignore et ses insertions les laissent nulles.
ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "ce_que_vous_facturez" text;
ALTER TABLE "factures" ADD COLUMN IF NOT EXISTS "entreprise_ce_que_vous_facturez" text;
ALTER TABLE "factures" ADD COLUMN IF NOT EXISTS "entreprise_tva_sur_les_debits" boolean;
ALTER TABLE "factures" ADD COLUMN IF NOT EXISTS "categorie_operations" text;

DO $$
BEGIN
  -- Trois réponses, pas une de plus : la loi n'en connaît pas d'autre.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entreprises_ce_que_vous_facturez_ck' AND conrelid = '"entreprises"'::regclass) THEN
    ALTER TABLE "entreprises"
      ADD CONSTRAINT "entreprises_ce_que_vous_facturez_ck"
      CHECK ("ce_que_vous_facturez" IN ('prestations', 'biens', 'les_deux'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'factures_entreprise_ce_que_vous_facturez_ck' AND conrelid = '"factures"'::regclass) THEN
    ALTER TABLE "factures"
      ADD CONSTRAINT "factures_entreprise_ce_que_vous_facturez_ck"
      CHECK ("entreprise_ce_que_vous_facturez" IN ('prestations', 'biens', 'les_deux'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'factures_categorie_operations_ck' AND conrelid = '"factures"'::regclass) THEN
    ALTER TABLE "factures"
      ADD CONSTRAINT "factures_categorie_operations_ck"
      CHECK ("categorie_operations" IN ('prestations', 'biens', 'les_deux'));
  END IF;
END $$;
