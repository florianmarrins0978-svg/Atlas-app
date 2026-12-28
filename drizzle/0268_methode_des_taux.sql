-- COMMENT UN RÈGLEMENT SE PARTAGE ENTRE LES TAUX DE SA PIÈCE — sa décision du
-- 27 décembre 2026, sur la planche `appli/soignee/tva-acomptes-a-part.html` :
-- « Une facture à deux taux je choisis la D / Et pour les accompte je veux que
-- tu fasse aussi la D », puis « Oui code la D avec le réglage ».
--
--   entreprises.methode_des_taux : son réglage, dans Mon entreprise.
--     'proportion' : un règlement paie un peu de chaque taux de la facture,
--     à proportion (le partage de toujours, celui des autres logiciels).
--     'taux_haut' : les règlements paient d'abord la part au taux le plus
--     haut, puis la suivante (`src/lib/methode-des-taux.ts`).
--   factures.methode_des_taux : la méthode figée à l'émission. Les règlements
--     d'une facture se partagent sous la méthode qu'elle portait en partant :
--     changer le réglage ne réécrit aucun mois déjà déclaré.
--
-- Un acompte reçu avant sa facture garde ce qu'il a figé le jour reçu
-- (`paiements_facture.tva_de_l_acompte`, migration 0255) ; sous 'taux_haut',
-- ce jsonb porte en plus "methode" et "devisParTaux", sans colonne nouvelle.
--
-- **'proportion' sur toutes les lignes existantes, et c'est un fait** : avant
-- ce réglage, Cause n'a jamais partagé autrement. Le DEFAULT le pose sur les
-- lignes en place sans qu'un UPDATE ait à les voir : la FORCE RLS de
-- `factures` (0018) n'entre pas en jeu, et le trigger d'immuabilité des
-- factures émises (`trg_facture_immuable`) ne se déclenche pas sur un
-- ALTER TABLE.
--
-- **ÉTENDRE SEUL** : deux colonnes, aucun UPDATE. Le code d'avant les ignore
-- et partage à proportion, ce que porte chaque ligne existante.
ALTER TABLE "entreprises"
  ADD COLUMN IF NOT EXISTS "methode_des_taux" text NOT NULL DEFAULT 'proportion';

ALTER TABLE "entreprises"
  DROP CONSTRAINT IF EXISTS "entreprises_methode_des_taux_connue";

ALTER TABLE "entreprises"
  ADD CONSTRAINT "entreprises_methode_des_taux_connue"
  CHECK ("methode_des_taux" IN ('proportion', 'taux_haut'));

ALTER TABLE "factures"
  ADD COLUMN IF NOT EXISTS "methode_des_taux" text NOT NULL DEFAULT 'proportion';

ALTER TABLE "factures"
  DROP CONSTRAINT IF EXISTS "factures_methode_des_taux_connue";

ALTER TABLE "factures"
  ADD CONSTRAINT "factures_methode_des_taux_connue"
  CHECK ("methode_des_taux" IN ('proportion', 'taux_haut'));
