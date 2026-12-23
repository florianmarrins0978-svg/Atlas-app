-- « PAS ENCORE PAYÉ » — sa demande du 23 décembre 2026 : *« Rajoute-moi juste
-- un bouton pas encore payé »*. La facture d'un fournisseur se paie souvent des
-- semaines après : elle entre au dossier de sa date comme une somme due, et
-- quand il touche « Je l'ai payée », son paiement s'écrit dans le dossier de
-- ce jour-là, avec sa facture à côté (`src/lib/achats-par-la-piece.ts`).
--
--   · `a_payer` : il a dit qu'elle n'est pas encore payée ;
--   · `paye_le` : le jour où il l'a payée, quand ce n'est pas celui de l'achat ;
--   · `paye_note_le` : quand il l'a dit. C'est avec ce jour et cet instant que
--     le paiement se range dans un dossier, comme l'achat avec les siens ;
--   · `paye_corrige_le` : ce paiement, rejeté par son comptable, puis corrigé.
--     À part, car l'instant où il l'a dit ne bouge pas : le paiement quitterait
--     le dossier que son comptable vérifie.
--
-- **ÉTENDRE SEUL** (`.claude/rules/deployment-safety.md`) : quatre colonnes,
-- aucun UPDATE, donc aucune question de RLS. « Faux » et NULL sont vrais de
-- tout achat d'avant : aucun n'a dit qu'il restait à payer. Le code d'avant les
-- ignore et ses insertions les laissent ainsi.
ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "a_payer" boolean NOT NULL DEFAULT false;
ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "paye_le" date;
ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "paye_note_le" timestamptz;
ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "paye_corrige_le" timestamptz;

DO $$
BEGIN
  -- Payé et pas encore payé ne se disent pas du même achat ; et ce qui reste à
  -- payer a besoin d'un montant.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'achats_tva_a_payer_ck' AND conrelid = '"achats_tva"'::regclass) THEN
    ALTER TABLE "achats_tva"
      ADD CONSTRAINT "achats_tva_a_payer_ck"
      CHECK (NOT "a_payer" OR ("moyen_paiement" IS NULL AND "paye_le" IS NULL AND "total_ttc" IS NOT NULL AND NOT "autoliquidation"));
  END IF;
  -- Un paiement dit après coup a son moyen, son jour et l'instant où il l'a dit,
  -- jamais d'avant l'achat.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'achats_tva_paye_apres_ck' AND conrelid = '"achats_tva"'::regclass) THEN
    ALTER TABLE "achats_tva"
      ADD CONSTRAINT "achats_tva_paye_apres_ck"
      CHECK (
        ("paye_le" IS NULL AND "paye_note_le" IS NULL AND "paye_corrige_le" IS NULL)
        OR ("paye_le" IS NOT NULL AND "paye_note_le" IS NOT NULL AND "moyen_paiement" IS NOT NULL AND "paye_le" >= "date_achat")
      );
  END IF;
END $$;
