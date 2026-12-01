-- LE PRÉAVIS NOTIFIÉ D'UNE NOUVELLE VERSION (conditions générales, version 5,
-- article 15 ; contre-audit du 30 novembre 2026). La règle est
-- `aPrevenirDuPreavis` (`src/lib/acceptation-documents.ts`).
--
-- Une ligne par patron et par version : le jour où l'e-mail du préavis est
-- RÉELLEMENT parti. C'est elle qui empêche un second envoi, et elle ne se pose
-- que sur un envoi réussi.
--
-- **Isolée par personne, comme `acceptations_documents`** (0014) : un préavis
-- lie une personne à un texte, pas une entreprise. Le contexte est
-- `app.utilisateur_id`, posé par l'opération planifiée depuis la ligne lue.
--
-- Pas de DELETE ni d'UPDATE pour l'application : une trace d'envoi ne se
-- réécrit pas. L'effacement d'un compte l'emporte par la cascade sur `users`.
--
-- **EXPAND SEUL** : une table neuve, rien de relu ni d'écrit ailleurs.
CREATE TABLE IF NOT EXISTS "preavis_documents" (
  "utilisateur_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "document_id" uuid NOT NULL REFERENCES "documents_legaux"("id") ON DELETE RESTRICT,
  "envoye_le" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("utilisateur_id", "document_id")
);

ALTER TABLE "preavis_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "preavis_documents" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "preavis_documents_isolation" ON "preavis_documents";
CREATE POLICY "preavis_documents_isolation" ON "preavis_documents"
  USING ("utilisateur_id" = NULLIF(current_setting('app.utilisateur_id', true), '')::uuid)
  WITH CHECK ("utilisateur_id" = NULLIF(current_setting('app.utilisateur_id', true), '')::uuid);

GRANT SELECT, INSERT ON "preavis_documents" TO atlas_app;
