-- « EN DOUBLE ? » DANS MA TVA — son choix B du 22 décembre 2026 (planche
-- `appli/soignee/sans-banque-quatre-choix.html`, « En double ») : un achat pris
-- en photo le 3 et la facture du même fournisseur déposée sur sa fiche le 22,
-- du même montant, comptaient deux fois sa TVA. Ma TVA le demande sur l'achat
-- né de la facture : « La même » en retire un, « Une autre » garde les deux,
-- et la question ne revient plus. C'est cette réponse que la table retient.
--
-- Une table de couples, et non une colonne sur l'achat : une facture peut
-- ressembler à deux achats, et un achat à deux factures ; une colonne ne
-- retiendrait que la dernière réponse, et la précédente reviendrait.
--
-- **EXPAND SEUL** (`.claude/rules/deployment-safety.md`) : une table neuve.
-- Aucune ligne existante n'est lue ni réécrite, la RLS n'a rien à franchir. Le
-- code d'avant ne la connaît pas et tourne tel quel.

CREATE TABLE IF NOT EXISTS "achats_distincts" (
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- L'achat né de la facture déposée (`achats_tva.facture_recue_id`).
  "facture_id" uuid NOT NULL,
  -- L'achat qu'il a dit être un autre.
  "autre_id" uuid NOT NULL,
  "dit_le" timestamptz NOT NULL DEFAULT now(),
  "dit_par" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  PRIMARY KEY ("entreprise_id", "facture_id", "autre_id"),
  -- Les deux achats de la MÊME entreprise, par la clé double (le modèle de 0143).
  CONSTRAINT "achats_distincts_facture_fk" FOREIGN KEY ("facture_id", "entreprise_id")
    REFERENCES "achats_tva"("id", "entreprise_id") ON DELETE CASCADE,
  CONSTRAINT "achats_distincts_autre_fk" FOREIGN KEY ("autre_id", "entreprise_id")
    REFERENCES "achats_tva"("id", "entreprise_id") ON DELETE CASCADE,
  CONSTRAINT "achats_distincts_deux_achats" CHECK ("facture_id" <> "autre_id")
);

ALTER TABLE "achats_distincts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "achats_distincts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "achats_distincts_isolation" ON "achats_distincts";
CREATE POLICY "achats_distincts_isolation" ON "achats_distincts"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
-- Une réponse donnée ne se reprend pas : ni UPDATE ni DELETE.
GRANT SELECT, INSERT ON "achats_distincts" TO atlas_app;
