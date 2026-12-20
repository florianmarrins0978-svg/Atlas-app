-- LE TOTAL D'UN ACHAT NE S'ÉCRIT PAS NÉGATIF — la garde de la base.
--
-- Sa demande du 17 décembre 2026 : « Le pire : un achat de TVA s'enregistre
-- à -50 € ». L'écran et l'action le refusent depuis (`montantSaisi`,
-- `refusDuTicket`) ; la base, elle, n'avait aucune garde sur `total_ttc`,
-- quand `tva_ticket` et `tva_deductible` ont la leur depuis la 0036. Posée
-- le 19 décembre 2026, avec les petits défauts relevés.
--
-- **UN DÉCLENCHEUR À L'ÉCRITURE DU TOTAL, PAS UN CHECK, ET C'EST DÉLIBÉRÉ.**
-- Une base vivante peut porter un achat négatif d'avant cette garde, et rien
-- ne s'efface sans lui (`TODO.md`, sa décision sur les anciens). Un CHECK, même
-- `NOT VALID`, se revérifie à chaque UPDATE de la ligne, quelle que soit la
-- colonne touchée : compléter les preuves d'un ancien repas négatif tomberait
-- en erreur. Le déclencheur ne regarde que l'écriture du total (`INSERT`, ou
-- `UPDATE OF total_ttc`) : l'ancien achat se complète et se retire, et aucun
-- total négatif ne s'écrit plus.
--
-- Aucune ligne n'est lue ni réécrite : pas de question de RLS, et le fichier
-- se rejoue sans rien changer. Le code d'avant n'écrit un total négatif que
-- sur une saisie à refuser : il la verrait refusée, au lieu de l'enregistrer.

CREATE OR REPLACE FUNCTION refuser_total_d_achat_negatif() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Le total d''un achat ne s''écrit pas négatif (%).', NEW.total_ttc
    USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS total_d_achat_jamais_negatif ON achats_tva;
CREATE TRIGGER total_d_achat_jamais_negatif
  BEFORE INSERT OR UPDATE OF total_ttc ON achats_tva
  FOR EACH ROW
  WHEN (NEW.total_ttc < 0)
  EXECUTE FUNCTION refuser_total_d_achat_negatif();
