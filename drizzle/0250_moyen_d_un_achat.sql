-- LE MOYEN DE PAIEMENT D'UN ACHAT — son choix du 21 décembre 2026, B, sur la
-- planche `appli/soignee/dossier-sans-banque.html` : « Payé par » sur chaque
-- ticket, quatre boutons, comme les quatre moyens d'une facture
-- (`MOYENS_PROPOSES`).
--
-- Sans banque reliée, rien d'autre ne dit comment un achat a été payé : le
-- dossier du comptable écrit ce paiement d'après cette colonne
-- (`docs/dossier-sans-banque.md`).
--
-- **NULL veut dire « non dit »** : tout achat d'avant cette migration, et tout
-- achat pris depuis une ligne de banque, que la ligne paie. Aucune valeur
-- plausible n'est posée sur une ligne existante (`.claude/rules/migrations.md`).
--
-- **EXPAND SEUL** : une colonne nullable, aucun UPDATE, donc aucune question de
-- RLS. Le code d'avant l'ignore, et ses insertions la laissent vide, ce qui
-- est vrai : il ne la demandait pas.
ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "moyen_paiement" text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'achats_tva_moyen_paiement_connu' AND conrelid = '"achats_tva"'::regclass) THEN
    ALTER TABLE "achats_tva"
      ADD CONSTRAINT "achats_tva_moyen_paiement_connu"
      CHECK ("moyen_paiement" IS NULL OR "moyen_paiement" IN ('cheque', 'virement', 'especes', 'carte'));
  END IF;
END $$;
