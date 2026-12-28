-- LES PAIEMENTS DONT LA FACTURE CAUSE ATTEND LE SIRET OU L'ADRESSE DE
-- L'ARTISAN (sa réponse du 28 décembre 2026 : « elle attend le siret et
-- l'adresse » ; `src/lib/facture-atlas.ts`, `ceQueLaFactureCauseAttend`), ou
-- l'identité de Cause elle-même.
--
-- Chaque paiement que le crochet `invoice.paid` reçoit passe par ici, et la
-- file part dans l'ordre des paiements : ce qui peut partir part dans la même
-- transaction, le reste attend, sans numéro. Elle part quand rien ne manque :
-- à l'enregistrement de Mon entreprise, ou au paiement suivant
-- (`emettreLesFacturesEnAttente`, `emettreLaFactureDAbonnement`). Stripe ne
-- répète pas un crochet qui a reçu son 200 : sans cette file, le paiement
-- serait perdu pour la facture.
--
-- **Ce que la table refuse, et pourquoi** :
--
--   · `facture_prestataire` unique : Stripe répète un crochet sans 200, et un
--     même paiement ne doit attendre qu'une fois ;
--   · ce qui a été encaissé y est figé au jour du paiement (montants, taux de
--     TVA, période, formule payée) : la facture dira ce qui a été prélevé, pas
--     la formule prise depuis, ni un taux changé depuis ;
--   · une ligne n'entre que si ses montants se recoupent avec son taux
--     (`donneesFactureAtlas` les contrôle avant ce qui attend) : une ligne qui
--     ne pourrait jamais partir bloquerait celles d'après ;
--   · `entreprise_id` en RESTRICT, comme `factures_atlas` : un paiement reçu
--     doit encore sa facture, quoi qu'il arrive au compte ;
--   · ni UPDATE : une ligne part (DELETE) dans la transaction qui écrit sa
--     facture, et rien d'autre ne la touche.
--
-- **Sous RLS** comme le reste ; le crochet pose le contexte depuis
-- l'abonnement qu'il a reconnu, Mon entreprise depuis la session.
--
-- **EXPAND SEUL** : une table neuve, aucune ligne existante lue ni écrite.

CREATE TABLE IF NOT EXISTS "factures_atlas_en_attente" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE RESTRICT,
  "facture_prestataire" text NOT NULL,
  "payee_le" date NOT NULL,
  "periode_debut" date NOT NULL,
  "periode_fin" date NOT NULL,
  "formule" text NOT NULL,
  "formule_nom" text NOT NULL,
  "ht_centimes" integer NOT NULL CHECK ("ht_centimes" >= 0),
  "tva_centimes" integer NOT NULL CHECK ("tva_centimes" >= 0),
  "ttc_centimes" integer NOT NULL,
  "taux_pourcent" numeric(5, 2) NOT NULL CHECK ("taux_pourcent" >= 0),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "factures_atlas_en_attente_prestataire_uk" UNIQUE ("facture_prestataire"),
  CONSTRAINT "factures_atlas_en_attente_totaux_ck" CHECK ("ttc_centimes" = "ht_centimes" + "tva_centimes")
);
CREATE INDEX IF NOT EXISTS "factures_atlas_en_attente_entreprise_idx" ON "factures_atlas_en_attente" ("entreprise_id", "payee_le");

ALTER TABLE "factures_atlas_en_attente" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "factures_atlas_en_attente" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "factures_atlas_en_attente_isolation" ON "factures_atlas_en_attente";
CREATE POLICY "factures_atlas_en_attente_isolation" ON "factures_atlas_en_attente"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);

-- Les droits par défaut donnent tout à `atlas_app` (0081) : on retire, puis on
-- rend lire, ranger un paiement, et le retirer quand sa facture part.
REVOKE ALL ON "factures_atlas_en_attente" FROM atlas_app;
GRANT SELECT, INSERT, DELETE ON "factures_atlas_en_attente" TO atlas_app;
