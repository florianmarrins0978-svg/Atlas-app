-- LA FACTURE D'ACOMPTE GARDE LE NOM DE SON ÉMETTEUR.
--
-- Trouvé le 27 décembre 2026 par la revue du lot qui fige l'en-tête du retour
-- et du contrat (0267, 0264), le même défaut ailleurs : le PDF d'une facture
-- d'acompte naît à son émission et ne se refait jamais, mais la page que son
-- client ouvre par son lien relisait le nom de l'entreprise du jour. Une
-- entreprise renommée, et la page disait un autre émetteur que la pièce. La
-- facture lit le sien sur sa ligne (`factureParJeton`) ; la facture d'acompte
-- le fige désormais à son émission (`faireLaFactureDAcompte`).
--
-- Étendre seulement : deux colonnes nullables, aucune contrainte.
--
-- **Les pièces déjà émises ne sont pas rattrapées.** La table est immuable
-- (0256, `empecher_modification_facture_d_acompte`) : aucune ligne ne
-- s'écrit après son émission, et cette migration n'y fait pas exception. Ces
-- pièces-là n'ont rien de figé et leur page lit le nom du jour, comme avant
-- (`factureDAcompteParJeton`).

ALTER TABLE "factures_d_acompte" ADD COLUMN IF NOT EXISTS "entreprise_nom" text;
ALTER TABLE "factures_d_acompte" ADD COLUMN IF NOT EXISTS "entreprise_forme_juridique" text;
