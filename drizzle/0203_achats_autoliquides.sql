-- L'AUTOLIQUIDATION D'UN ACHAT : la facture d'un sous-traitant du bâtiment
-- arrive sans TVA, avec la mention « Autoliquidation » ; c'est l'artisan qui
-- doit cette TVA et, s'il est à la TVA, la déduit du même montant.
--
-- Sa planche `appli/soignee/autoliquidation.html`, corrigée puis validée le
-- 30 novembre 2026 (« 2 oui »). Les sources : CGI art. 283-2 nonies ;
-- BOI-TVA-DECLA-10-10-20 § 536 à 538 ; rescrit BOI-RES-TVA-000269 (8.4 :
-- elle se déclare au paiement).
--
-- `autoliquidation` dit le geste ; `tva_autoliquidee` porte la TVA due, calculée
-- par le serveur sur la base hors taxe (`total_ttc`, qui est alors le hors
-- taxe de la facture) et le taux. `tva_deductible` garde son sens : ce qui se
-- déduit, soit la même somme pour une entreprise à la TVA, soit zéro en
-- franchise, qui la paie sans la déduire.
--
-- **EXPAND SEUL** : deux colonnes neuves, la première à faux par défaut, la
-- seconde vide. Les achats d'avant ne bougent pas et le code d'avant les lit
-- tels quels. Aucune ligne n'est lue ni réécrite : pas de question de RLS.
ALTER TABLE "achats_tva"
  ADD COLUMN "autoliquidation" boolean NOT NULL DEFAULT false,
  ADD COLUMN "tva_autoliquidee" numeric(12, 2),
  ADD CONSTRAINT "achats_tva_autoliquidation_check" CHECK (
    ("autoliquidation" AND "tva_autoliquidee" IS NOT NULL AND "tva_autoliquidee" >= 0)
    OR (NOT "autoliquidation" AND "tva_autoliquidee" IS NULL)
  );
