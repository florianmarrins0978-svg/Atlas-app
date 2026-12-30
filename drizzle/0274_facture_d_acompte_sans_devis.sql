-- LA FACTURE D'ACOMPTE SANS DEVIS.
--
-- Son « La A » du 28 décembre 2026, sur sa planche
-- `appli/soignee/facture-d-acompte-pour-tous.html` : une cliente particulière
-- lui verse 700 € sur 3 000 €, sur une facture née sans devis, et veut sa
-- facture d'acompte. Elle se fait désormais sur la facture en brouillon, qui
-- donne ses taux (`acompteDeSaFactureDAcompte`). Sa ligne nomme alors les
-- travaux, le nom du chantier tel qu'il est à son émission, là où elle nommait
-- le devis.
--
-- Étendre seulement (`.claude/rules/deployment-safety.md`) : le devis devient
-- facultatif, une colonne nullable s'ajoute, et une contrainte veut l'un des
-- deux. L'ancien code écrit toujours un devis : il tient sous ce schéma.
--
-- **Aucune ligne n'est réécrite.** La table est immuable (0256,
-- `empecher_modification_facture_d_acompte`), et chaque pièce déjà émise porte
-- son devis, que 0256 exigeait : la contrainte les tient telles qu'elles sont.
-- `scripts/test-migration-0274-base-habitee.ts` le vérifie sur une base qui en
-- a.

ALTER TABLE "factures_d_acompte" ALTER COLUMN "devis_numero" DROP NOT NULL;
ALTER TABLE "factures_d_acompte" ADD COLUMN IF NOT EXISTS "travaux" text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'factures_d_acompte_devis_ou_travaux_ck' AND conrelid = '"factures_d_acompte"'::regclass
  ) THEN
    ALTER TABLE "factures_d_acompte"
      ADD CONSTRAINT "factures_d_acompte_devis_ou_travaux_ck"
      CHECK ("devis_numero" IS NOT NULL OR "travaux" IS NOT NULL);
  END IF;
END $$;
