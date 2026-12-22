-- LA FACTURE D'ACOMPTE — sa réponse « 4. Oui » du 20 décembre 2026 (il a des
-- clients professionnels, et à eux la loi veut une facture pour chaque acompte
-- reçu, CGI art. 289, I-1-c), et la B du 22 décembre, sur la planche
-- `appli/soignee/facture-d-acompte.html` : *« Où elle se fait la B mais il
-- faut pouvoir les envoyer aussi par le même chemin qu'une facture normale »*.
--
-- Sous chaque acompte reçu d'un client professionnel, « La faire » : une
-- pièce numérotée DANS LA SUITE DES FACTURES (une facture d'acompte est une
-- facture : la planche le dit, ce n'est pas un choix), figée, son PDF tiré du
-- moteur de la facture, son titre « FACTURE D'ACOMPTE ».
--
-- **Elle porte la TVA figée de son acompte** (`paiements_facture.tva_de_l_acompte`,
-- migration 0255) : un acompte sans devis envoyé n'a aucun taux connu, il n'a
-- pas de facture d'acompte (`docs/AGENT.md` §3 : rien de deviné).
--
-- **Elle tient son acompte** : la clé vers `paiements_facture` n'a pas de
-- cascade. Faite, la facture d'acompte interdit de retirer ou de corriger
-- l'acompte qu'elle facture ; le code le refuse avant, avec une phrase
-- (`refusDeToucherUnAcompteFacture`), la base le tient quoi qu'il arrive.
--
-- **ÉTENDRE SEUL** (`.claude/rules/deployment-safety.md`) : deux tables neuves, et la lecture de l'archive (0210)
-- redéfinie pour les lire. Aucune ligne existante ne change : rien à éprouver sur une base habitée ni
-- sous FORCE RLS (aucun UPDATE ici).
CREATE TABLE IF NOT EXISTS "factures_d_acompte" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "paiement_id" uuid NOT NULL,
  "numero" text NOT NULL,
  "date_emission" date NOT NULL,
  -- Le devis qu'elle acompte, son client, tels que l'acompte les a figés.
  "devis_numero" text NOT NULL,
  "client_nom" text,
  -- L'acompte, taux par taux : [{ "taux", "ht", "tva" }].
  "parts" jsonb NOT NULL,
  "total_ht" numeric(12, 2) NOT NULL CHECK ("total_ht" > 0),
  "total_tva" numeric(12, 2) NOT NULL CHECK ("total_tva" >= 0),
  "total_ttc" numeric(12, 2) NOT NULL CHECK ("total_ttc" > 0),
  "pdf_storage_key" text NOT NULL,
  "pdf_checksum" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  CONSTRAINT "factures_d_acompte_ttc_somme_ck" CHECK ("total_ttc" = "total_ht" + "total_tva"),
  CONSTRAINT "factures_d_acompte_paiement_entreprise_fk"
    FOREIGN KEY ("paiement_id", "entreprise_id") REFERENCES "paiements_facture"("id", "entreprise_id"),
  -- Un acompte, une facture d'acompte.
  CONSTRAINT "factures_d_acompte_paiement_uk" UNIQUE ("paiement_id"),
  CONSTRAINT "factures_d_acompte_entreprise_numero_uk" UNIQUE ("entreprise_id", "numero")
);

CREATE INDEX IF NOT EXISTS "factures_d_acompte_entreprise_date_idx" ON "factures_d_acompte" ("entreprise_id", "date_emission");

-- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
-- « Les effacer », et lui seul (`effacement_du_compte_autorise`), comme l'avoir.
CREATE OR REPLACE FUNCTION empecher_modification_facture_d_acompte() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Une facture d''acompte est immuable : elle ne se modifie ni ne se supprime (id=%)', OLD.id;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_facture_d_acompte_immuable ON "factures_d_acompte";
CREATE TRIGGER trg_facture_d_acompte_immuable
  BEFORE UPDATE OR DELETE ON "factures_d_acompte"
  FOR EACH ROW EXECUTE FUNCTION empecher_modification_facture_d_acompte();

ALTER TABLE "factures_d_acompte" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "factures_d_acompte" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "factures_d_acompte_isolation" ON "factures_d_acompte";
CREATE POLICY "factures_d_acompte_isolation" ON "factures_d_acompte"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
-- Les droits viennent d'`ALTER DEFAULT PRIVILEGES` (`drizzle/0123_acceptation_defaite.sql`) ;
-- le verrou ci-dessus refuse UPDATE et DELETE, hors la porte de 0209.

-- La pièce, pour le lien public : `id, entreprise_id` désignent une ligne.
ALTER TABLE "factures_d_acompte" DROP CONSTRAINT IF EXISTS "factures_d_acompte_id_entreprise_uk";
ALTER TABLE "factures_d_acompte" ADD CONSTRAINT "factures_d_acompte_id_entreprise_uk" UNIQUE ("id", "entreprise_id");

-- ─── SON ENVOI : « Envoyer à… », comme une facture ─────────────────────────
--
-- Le modèle est `envois_factures` (migration 0024) : la pièce part de SA
-- messagerie avec un lien, et le client l'ouvre sans compte. Le lien ne se
-- devine pas (256 bits d'aléa), il expire, et sa lecture publique ne voit
-- qu'une ligne, celle du jeton posé par le code (`app.jeton_envoi`).
CREATE TABLE IF NOT EXISTS "envois_factures_d_acompte" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "facture_d_acompte_id" uuid NOT NULL,
  "jeton" text NOT NULL,
  "expire_at" timestamptz NOT NULL,
  "canal" text NOT NULL CHECK ("canal" IN ('sms', 'email', 'whatsapp')),
  "envoye_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "envois_factures_d_acompte_jeton_uk" UNIQUE ("jeton"),
  CONSTRAINT "envois_factures_d_acompte_piece_fk"
    FOREIGN KEY ("facture_d_acompte_id", "entreprise_id")
    REFERENCES "factures_d_acompte"("id", "entreprise_id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "envois_factures_d_acompte_piece_idx"
  ON "envois_factures_d_acompte" ("entreprise_id", "facture_d_acompte_id");

ALTER TABLE "envois_factures_d_acompte" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "envois_factures_d_acompte" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "envois_factures_d_acompte_isolation" ON "envois_factures_d_acompte";
CREATE POLICY "envois_factures_d_acompte_isolation" ON "envois_factures_d_acompte"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
-- Le client ouvre sa pièce SANS session : une ligne, celle du jeton exact.
DROP POLICY IF EXISTS "envois_factures_d_acompte_lecture_par_jeton" ON "envois_factures_d_acompte";
CREATE POLICY "envois_factures_d_acompte_lecture_par_jeton" ON "envois_factures_d_acompte"
  FOR SELECT
  USING ("jeton" = NULLIF(current_setting('app.jeton_envoi', true), ''));

-- ─── L'archive gardée la compte (0210) ───────────────────────────────────────
--
-- Une facture d'acompte se garde dix ans depuis SON jour, qui peut suivre de
-- loin celui de l'acompte : faite un an après, elle retiendrait l'archive un
-- an de moins si elle n'était pas lue ici. La définition de 0210, la ligne de
-- la facture d'acompte en plus.
CREATE OR REPLACE FUNCTION derniere_echeance_de_l_archive(p_entreprise uuid) RETURNS date
  LANGUAGE sql STABLE AS $$
  WITH depuis AS (
    SELECT f.emise_le AS d FROM factures f WHERE f.entreprise_id = p_entreprise
    UNION ALL
    SELECT a.date_emission::timestamptz FROM avoirs a WHERE a.entreprise_id = p_entreprise
    UNION ALL
    SELECT fa.date_emission::timestamptz FROM factures_d_acompte fa WHERE fa.entreprise_id = p_entreprise
    UNION ALL
    SELECT p.date_paiement::timestamptz FROM paiements_facture p WHERE p.entreprise_id = p_entreprise
    UNION ALL
    SELECT e.repondu_at FROM envois_devis e WHERE e.entreprise_id = p_entreprise AND e.reponse = 'acceptee'
    UNION ALL
    -- Un contrat accepté : dix ans depuis la fin de ce qui a été promis, ou sa
    -- réponse si elle est plus tardive (la règle de `cequiDoitRester`).
    SELECT greatest((c.debut + make_interval(months => c.duree_mois))::timestamptz, c.repondu_le)
      FROM contrats_entretien c WHERE c.entreprise_id = p_entreprise AND c.statut = 'accepte'
  )
  SELECT CASE
    WHEN count(*) = 0 THEN NULL
    WHEN bool_or(d IS NULL) THEN NULL
    ELSE max(echeance_de_conservation(d))
  END
  FROM depuis;
$$;
