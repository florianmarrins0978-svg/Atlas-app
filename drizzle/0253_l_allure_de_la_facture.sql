-- L'ALLURE DE LA FACTURE, À PART DE CELLE DU DEVIS (sa demande du 22 décembre
-- 2026 : *« ce que je veux pour le devis, je veux la même chose pour la facture
-- [...] on peut également le régler pour la facture [...] ensuite, on valide
-- les deux »*, planche `appli/soignee/la-meme-chose-pour-la-facture.html`).
--
-- | ligne | ce qu'elle porte |
-- |---|---|
-- | (`devis`, `brouillon`) | ce qu'il est en train de régler, pas encore validé |
-- | (`facture`, `brouillon`) | la même chose pour la facture |
-- | (`facture`, `valide`) | ce que ses factures portent |
--
-- **L'allure validée du devis reste dans `entreprises` et `logos_documents`**
-- (0063, 0222, 0227) : le `CHECK` refuse qu'elle s'écrive ici aussi, elle
-- aurait deux vérités. **Sans ligne (`facture`, `valide`), la facture porte
-- celle du devis**, comme avant ce lot.
--
-- `reglages` : `{ allure, logos, places, fond }`, relu contre une forme fermée
-- par `lireReglages` (`src/lib/reglages-du-papier.ts`), jamais lu tel quel.
--
-- **EXPAND SEUL** : une table neuve, aucune ligne existante lue ni réécrite.
-- L'ancien code l'ignore.
CREATE TABLE IF NOT EXISTS "allures_documents" (
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "document" text NOT NULL,
  "etat" text NOT NULL,
  "reglages" jsonb NOT NULL,
  "maj_le" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "allures_documents_pk" PRIMARY KEY ("entreprise_id", "document", "etat"),
  CONSTRAINT "allures_documents_document_ck" CHECK ("document" IN ('devis', 'facture')),
  CONSTRAINT "allures_documents_etat_ck" CHECK ("etat" IN ('brouillon', 'valide')),
  CONSTRAINT "allures_documents_devis_valide_ck" CHECK (NOT ("document" = 'devis' AND "etat" = 'valide')),
  CONSTRAINT "allures_documents_reglages_ck" CHECK (jsonb_typeof("reglages") = 'object')
);

ALTER TABLE "allures_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "allures_documents" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allures_documents_isolation" ON "allures_documents";
CREATE POLICY "allures_documents_isolation" ON "allures_documents"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "allures_documents" TO atlas_app;
