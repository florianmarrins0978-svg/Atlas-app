-- UN DEVIS PART SANS DATE, ET SE SIGNE SANS DATE.
--
-- Sa demande du 8 décembre 2026 : *« il faut pouvoir envoyer un devis sans
-- proposer de dates »*, puis son accord sur la planche
-- `appli/soignee/devis-sans-date.html`. Interrupteur éteint, son client signe
-- sans date ; allumé, il propose la sienne, ou signe sans (décidé sans lui, et
-- dit).
--
-- Deux contraintes de 0015 changent, et AUCUNE ne se resserre : toute ligne qui
-- les tenait les tient encore. Rien n'est réécrit, aucune ligne ne bouge.
--
--   1. « une ou deux dates » devient « deux au plus ». L'ancienne laissait déjà
--      passer un tableau vide, parce que `array_length` d'un tableau vide vaut
--      NULL et qu'un CHECK à NULL passe : la règle tenait par accident. Elle
--      se dit désormais en clair (`cardinality`), comme `nombreDeDatesRecevable`
--      (`src/lib/dates-envoi.ts`).
--   2. « une acceptation retient une date » garde sa protection pour tout envoi
--      qui proposait des dates ; seul un envoi parti sans date peut être
--      accepté sans date (`enregistrerReponse`, `partiSansDate`).
--
-- **Sous FORCE RLS, et c'est sans effet ici** : un CHECK se vérifie sur toutes
-- les lignes quel que soit le rôle, et cette migration n'écrit aucune ligne.
-- Éprouvée sur une base habitée : `scripts/test-migration-0219-base-habitee.ts`.

ALTER TABLE "envois_devis" DROP CONSTRAINT IF EXISTS "envois_devis_dates_proposees_check";
ALTER TABLE "envois_devis"
  ADD CONSTRAINT "envois_devis_dates_proposees_check"
  CHECK (cardinality("dates_proposees") <= 2);

ALTER TABLE "envois_devis" DROP CONSTRAINT IF EXISTS "envois_devis_acceptation_a_une_date";
ALTER TABLE "envois_devis"
  ADD CONSTRAINT "envois_devis_acceptation_a_une_date"
  CHECK (
    "reponse" IS DISTINCT FROM 'acceptee'
    OR "date_retenue" IS NOT NULL
    OR cardinality("dates_proposees") = 0
  );
