-- LA FACTURE D'UN FOURNISSEUR ENTRE AUX ACHATS — son choix du 21 décembre 2026
-- (planche `appli/soignee/sans-banque-suite.html`, « Fournisseur », B) : une
-- facture déposée sur la fiche d'un fournisseur, ses deux totaux lus, rejoint
-- Ma TVA (sa TVA compte) et entre au dossier de sa date par sa pièce, comme un
-- ticket. Sans banque, elle n'entrait nulle part.
--
-- L'achat qu'elle a fait naître la nomme : la ligne de banque qui la paie se
-- relie à cet achat, jamais à la facture elle-même, qui ferait compter la même
-- dépense deux fois (`joindreFactureRecue`).
--
-- **EXPAND SEUL** (`.claude/rules/deployment-safety.md`) : une colonne
-- nullable, sa clé double et un index partiel. **Aucune ligne n'est lue ni
-- réécrite**, donc aucune question de RLS. Les factures déjà déposées ne
-- deviennent pas des achats : une ligne de banque en paie peut-être déjà une,
-- comptée comme charge à sa date, et l'achat la recompterait.

ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "facture_recue_id" uuid;

-- **La facture de la MÊME entreprise**, par la clé double (le modèle de 0143).
-- Une facture retirée laisse l'achat, qui est le fait comptable.
ALTER TABLE "achats_tva"
  ADD CONSTRAINT "achats_tva_facture_recue_fk" FOREIGN KEY ("facture_recue_id", "entreprise_id")
    REFERENCES "devis_recus"("id", "entreprise_id") ON DELETE SET NULL ("facture_recue_id");

-- Une facture ne fait naître qu'un achat : deux compteraient deux fois sa TVA.
CREATE UNIQUE INDEX IF NOT EXISTS "achats_tva_facture_recue_uk"
  ON "achats_tva" ("entreprise_id", "facture_recue_id") WHERE "facture_recue_id" IS NOT NULL;
