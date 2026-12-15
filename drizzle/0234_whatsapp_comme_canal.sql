-- WHATSAPP, UN CANAL COMME LE SMS ET L'E-MAIL — sa demande du 15 décembre 2026 :
-- *« Je veux que tout fonctionne du premier coup. Comme avec le SMS ou le mail
-- envoyé. »* Un devis, une facture ou les dates du mois envoyés par WhatsApp
-- s'enregistrent comme envoyés, et le client peut avoir WhatsApp pour canal
-- convenu. La liste des canaux vit dans `src/lib/message-client.ts` (`CANAUX`).
--
-- **EXPAND SEUL** : quatre contrôles s'élargissent, aucune ligne n'est
-- réécrite. Toutes les lignes existantes valent 'sms', 'email' ou NULL, que
-- l'ancien contrôle garantissait : le nouveau les accepte toutes. La
-- vérification d'un CHECK ne passe pas par la RLS, elle lit chaque ligne de
-- chaque entreprise ; rien n'est donc écrit à l'aveugle sous FORCE RLS. Le code
-- d'avant n'écrit jamais 'whatsapp' et tourne tel quel sur ce schéma.
--
-- Les noms sont ceux que PostgreSQL a donnés aux contrôles de 0015, 0024 et
-- 0108 : ils se remplacent sous le même nom, et rejouer le fichier ne change
-- rien.
ALTER TABLE "clients"
  DROP CONSTRAINT IF EXISTS "clients_canal_communication_check",
  ADD CONSTRAINT "clients_canal_communication_check"
    CHECK ("canal_communication" IN ('sms', 'email', 'whatsapp'));

ALTER TABLE "envois_devis"
  DROP CONSTRAINT IF EXISTS "envois_devis_canal_check",
  ADD CONSTRAINT "envois_devis_canal_check"
    CHECK ("canal" IN ('sms', 'email', 'whatsapp'));

ALTER TABLE "envois_factures"
  DROP CONSTRAINT IF EXISTS "envois_factures_canal_check",
  ADD CONSTRAINT "envois_factures_canal_check"
    CHECK ("canal" IN ('sms', 'email', 'whatsapp'));

ALTER TABLE "envois_dates_contrat"
  DROP CONSTRAINT IF EXISTS "envois_dates_contrat_canal_check",
  ADD CONSTRAINT "envois_dates_contrat_canal_check"
    CHECK ("canal" IN ('sms', 'email', 'whatsapp'));
