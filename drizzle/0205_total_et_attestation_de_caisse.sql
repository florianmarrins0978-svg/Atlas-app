-- LE TOTAL CUMULÉ DES ENCAISSEMENTS, ET L'ATTESTATION DE CAISSE SIGNÉE
-- (30 novembre 2026, ses deux « oui » devant `appli/soignee/attestation-de-caisse.html`
-- et `cases-de-la-declaration.html` ; `ARCHITECTURE.md` §629).
--
-- 1. **Le total cumulé.** Ce que l'entreprise a encaissé depuis le premier
--    paiement noté : pour chaque paiement, son dernier état au journal, rien
--    s'il a été retiré. Il se lit dans le JOURNAL, jamais dans
--    `paiements_facture` : un paiement effacé à la main de la table
--    vivante ne le ferait pas baisser. Chaque clôture d'année le fige, avec le
--    total de l'année, dans son empreinte.
--
--    Aucune clôture n'existe encore sur une base réelle (0204 n'a jamais été
--    servie) : la forme de l'empreinte d'une clôture change ici sans rien
--    rendre faux.
--
-- 2. **L'attestation signée** (modèle BOI-LETTRE-000242, volet 2) : qui l'a
--    signée, en quel nom, pour quelle version de Cause, et quand. Une ligne
--    par signature ; elle ne se réécrit pas. Le volet 1, celui de l'éditeur,
--    est le même pour tous : il vit dans le code (`src/lib/attestation-caisse.ts`).
--
-- 3. **La clôture suit l'EXERCICE de l'entreprise, pas l'année civile**
--    (1er décembre 2026, son « corrige le trou »). Le BOFiP
--    (BOI-TVA-DECLA-30-10-30) demande une clôture annuelle, ou par exercice
--    quand l'exercice ne suit pas l'année civile : une société qui clôt au
--    30 juin doit fermer son journal au 30 juin. `mois_fin_exercice` dit le
--    mois où l'exercice finit (12 par défaut, l'année civile, celle d'une
--    micro-entreprise) ; `annee` nomme l'exercice par l'année où il finit,
--    ce qui ne change rien pour l'année civile.
--
--    **Une clôture reprend ce qui suit la précédente, rang par rang**, jamais
--    une plage de dates relue après coup : si le mois de fin change, aucune
--    ligne n'est close deux fois, et aucune n'est oubliée.
--
-- Expansion seule : deux colonnes nullables, une colonne à défaut, une table,
-- des fonctions. L'ancien code tourne tel quel dessus.

ALTER TABLE "clotures_du_journal" ADD COLUMN "total_annee" numeric(14, 2);
ALTER TABLE "clotures_du_journal" ADD COLUMN "grand_total" numeric(14, 2);

ALTER TABLE "entreprises" ADD COLUMN "mois_fin_exercice" smallint NOT NULL DEFAULT 12
  CONSTRAINT "entreprises_mois_fin_exercice_valide" CHECK ("mois_fin_exercice" BETWEEN 1 AND 12);

-- L'exercice d'un jour, nommé par l'année où il finit : avec une fin en juin,
-- le 15 juillet 2026 est dans l'exercice 2027. La même règle que
-- `exerciceDuJour` (`src/lib/exercice.ts`), éprouvée des deux côtés.
CREATE FUNCTION exercice_du_jour(p_jour date, p_mois_fin smallint) RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT extract(year FROM p_jour)::integer + CASE WHEN extract(month FROM p_jour) > p_mois_fin THEN 1 ELSE 0 END
$$;

-- Le total net au rang donné : le dernier état de chaque paiement jusque-là.
CREATE FUNCTION total_du_journal_au_rang(p_entreprise uuid, p_rang bigint) RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(sum(CASE WHEN d.geste = 'retire' THEN 0 ELSE d.montant END), 0)
    FROM (SELECT DISTINCT ON (j.paiement_id) j.geste, j.montant
            FROM journal_des_paiements j
           WHERE j.entreprise_id = p_entreprise AND j.rang <= p_rang
           ORDER BY j.paiement_id, j.rang DESC) d
$$;

-- Le total d'aujourd'hui, sous la RLS de qui l'appelle.
CREATE FUNCTION total_du_journal() RETURNS numeric
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(sum(CASE WHEN d.geste = 'retire' THEN 0 ELSE d.montant END), 0)
    FROM (SELECT DISTINCT ON (j.paiement_id) j.geste, j.montant
            FROM journal_des_paiements j
           ORDER BY j.paiement_id, j.rang DESC) d
$$;
GRANT EXECUTE ON FUNCTION total_du_journal() TO atlas_app;

CREATE OR REPLACE FUNCTION journaliser_paiement(p_geste text, p paiements_facture) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rang bigint;
  v_avant text;
  v_ecrit_avant timestamptz;
  v_quand timestamptz := clock_timestamp();
  v_auteur uuid := NULLIF(current_setting('app.auteur_id', true), '')::uuid;
  v_annee integer;
  v_mois_fin smallint;
  v_premier bigint;
  v_clos_jusqua bigint;
  v_annee_close integer;
  v_avant_cloture text;
  v_total numeric;
  v_total_avant numeric;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('journal_des_paiements:' || p.entreprise_id::text, 0));
  SELECT j.rang, j.empreinte, j.ecrit_le INTO v_rang, v_avant, v_ecrit_avant
    FROM journal_des_paiements j
   WHERE j.entreprise_id = p.entreprise_id
   ORDER BY j.rang DESC
   LIMIT 1;

  -- L'exercice de la dernière ligne est passé : il se clôt, avant la première
  -- ligne du nouveau. Une seule clôture à écrire : les exercices d'entre les
  -- deux n'ont aucune ligne.
  IF v_ecrit_avant IS NOT NULL THEN
    SELECT e.mois_fin_exercice INTO v_mois_fin FROM entreprises e WHERE e.id = p.entreprise_id;
    v_annee := exercice_du_jour((v_ecrit_avant AT TIME ZONE 'Europe/Paris')::date, v_mois_fin);
    IF v_annee < exercice_du_jour((v_quand AT TIME ZONE 'Europe/Paris')::date, v_mois_fin) THEN
      SELECT c.empreinte, c.grand_total, c.dernier_rang, c.annee INTO v_avant_cloture, v_total_avant, v_clos_jusqua, v_annee_close
        FROM clotures_du_journal c WHERE c.entreprise_id = p.entreprise_id ORDER BY c.dernier_rang DESC LIMIT 1;
      -- Tout ce qui suit la clôture précédente, jusqu'à la dernière ligne : ni
      -- relu par dates, ni deux fois. Rien de neuf depuis, rien à clore.
      IF v_rang > COALESCE(v_clos_jusqua, 0) AND v_annee > COALESCE(v_annee_close, 0) THEN
        v_avant_cloture := COALESCE(v_avant_cloture, repeat('0', 64));
        v_premier := COALESCE(v_clos_jusqua, 0) + 1;
        v_total := total_du_journal_au_rang(p.entreprise_id, v_rang);
        INSERT INTO clotures_du_journal (entreprise_id, annee, lignes, premier_rang, dernier_rang, derniere_empreinte, close_le,
          total_annee, grand_total, empreinte_precedente, empreinte)
        VALUES (p.entreprise_id, v_annee, v_rang - v_premier + 1, v_premier, v_rang, v_avant, v_quand,
          v_total - COALESCE(v_total_avant, 0), v_total, v_avant_cloture,
          encode(sha256(convert_to(concat_ws('|', v_avant_cloture, p.entreprise_id::text, v_annee::text, (v_rang - v_premier + 1)::text,
            v_premier::text, v_rang::text, v_avant,
            to_char(v_quand AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
            (v_total - COALESCE(v_total_avant, 0))::text, v_total::text), 'UTF8')), 'hex'));
      END IF;
    END IF;
  END IF;

  v_rang := COALESCE(v_rang, 0) + 1;
  v_avant := COALESCE(v_avant, repeat('0', 64));
  INSERT INTO journal_des_paiements (
    entreprise_id, rang, geste, paiement_id, facture_id, date_paiement, montant, moyen, numero,
    libelle, solde, origine, ecrit_le, ecrit_par, empreinte_precedente, empreinte
  ) VALUES (
    p.entreprise_id, v_rang, p_geste, p.id, p.facture_id, p.date_paiement, p.montant, p.moyen, p.numero,
    p.libelle, p.solde, p.origine, v_quand, v_auteur, v_avant,
    empreinte_du_journal(v_avant, p.entreprise_id, v_rang, p_geste, p.id, p.facture_id, p.date_paiement,
      p.montant, p.moyen, p.numero, p.libelle, p.solde, p.origine, v_quand, v_auteur)
  );
END;
$$;
REVOKE ALL ON FUNCTION journaliser_paiement(text, paiements_facture) FROM PUBLIC;

CREATE TABLE "attestations_caisse" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- La version de Cause que le volet 1 couvre : une version neuve demande
  -- une signature neuve (BOI-LETTRE-000242).
  "version" text NOT NULL,
  "signe_par" uuid NOT NULL,
  -- Le nom écrit par celui qui signe, tel qu'il l'a écrit.
  "nom_du_signataire" text NOT NULL CHECK (length(btrim("nom_du_signataire")) BETWEEN 2 AND 120),
  "signe_le" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "attestations_caisse_version_unique" UNIQUE ("entreprise_id", "version")
);

ALTER TABLE "attestations_caisse" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attestations_caisse" FORCE ROW LEVEL SECURITY;
CREATE POLICY "attestations_caisse_lecture" ON "attestations_caisse" FOR SELECT
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
CREATE POLICY "attestations_caisse_ecriture" ON "attestations_caisse" FOR INSERT
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
-- Signer s'écrit ; rien ne se corrige ni ne s'efface.
REVOKE UPDATE, DELETE, TRUNCATE ON "attestations_caisse" FROM atlas_app;
GRANT SELECT, INSERT ON "attestations_caisse" TO atlas_app;
CREATE TRIGGER attestations_caisse_immuable
  BEFORE UPDATE ON "attestations_caisse"
  FOR EACH ROW EXECUTE FUNCTION journal_des_paiements_immuable();
