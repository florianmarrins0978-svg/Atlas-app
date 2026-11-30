-- QUI A FAIT LE GESTE, LA CLÔTURE DE CHAQUE ANNÉE, ET LE CONTRÔLE DE LA CHAÎNE
-- (30 novembre 2026, son « fais ce qu'il reste à faire » ; `docs/A-FAIRE.md`
-- §19, `ARCHITECTURE.md` §627).
--
-- 1. **L'auteur.** `withEntreprise` pose désormais `app.auteur_id`, un réglage
--    qu'AUCUNE politique ne lit : poser `app.utilisateur_id` aurait ouvert, dans
--    toutes les transactions, les tables cloisonnées par personne (documents
--    légaux, double vérification). Ce nom neuf ne donne accès à rien ; il ne
--    sert qu'à écrire qui a noté le paiement. Sans lui (un rapprochement fait
--    par Cause seule, la reprise de 0202), la colonne reste vide : « non
--    enregistré », jamais deviné (`docs/AGENT.md` §3).
--
-- 2. **L'empreinte ne change pas pour les lignes déjà écrites.** L'auteur
--    s'ajoute EN DERNIER au contenu chaîné, et `concat_ws` saute un NULL : une
--    ligne sans auteur se calcule exactement comme sous 0202. La règle vit
--    désormais dans UNE fonction, `empreinte_du_journal`, que l'écriture et le
--    contrôle appellent tous deux (`CLAUDE.md` §3, jamais deux règles).
--
-- 3. **La clôture de l'année.** Au premier paiement d'une année nouvelle (heure
--    de Paris), l'année d'avant se clôt : son nombre de lignes, son dernier
--    rang, sa dernière empreinte, chaînés à la clôture d'avant. Aucune tâche
--    planifiée : c'est le déclencheur qui l'écrit, dans la même transaction que
--    le paiement. **Une année sans paiement après elle reste ouverte** tant
--    qu'aucun paiement ne vient : rien n'est perdu, le journal porte tout, mais
--    sa clôture attend (`TODO.md`).
--
-- 4. **Le contrôle** relit la chaîne sous la RLS de l'appelant : il ne voit que
--    son entreprise, et dit le premier rang rompu.
--
-- Expansion seule : une colonne nullable, une table, des fonctions. L'ancien
-- code tourne tel quel dessus (`.claude/rules/deployment-safety.md`).

ALTER TABLE "journal_des_paiements" ADD COLUMN "ecrit_par" uuid;

-- La forme est FIXE : changer une virgule rendrait fausses toutes les
-- empreintes écrites. L'ordre est celui de 0202, l'auteur en dernier.
CREATE FUNCTION empreinte_du_journal(
  p_avant text, p_entreprise uuid, p_rang bigint, p_geste text, p_paiement uuid, p_facture uuid,
  p_date date, p_montant numeric, p_moyen text, p_numero text, p_libelle text, p_solde boolean,
  p_origine text, p_ecrit_le timestamptz, p_ecrit_par uuid
) RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT encode(sha256(convert_to(concat_ws('|',
    p_avant, p_entreprise::text, p_rang::text, p_geste, p_paiement::text, p_facture::text,
    to_char(p_date, 'YYYY-MM-DD'), p_montant::text, COALESCE(p_moyen, ''),
    COALESCE(p_numero, ''), COALESCE(p_libelle, ''), CASE WHEN p_solde THEN '1' ELSE '0' END,
    p_origine, to_char(p_ecrit_le AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    p_ecrit_par::text), 'UTF8')), 'hex')
$$;

CREATE TABLE "clotures_du_journal" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "annee" integer NOT NULL,
  "lignes" bigint NOT NULL,
  "premier_rang" bigint NOT NULL,
  "dernier_rang" bigint NOT NULL,
  "derniere_empreinte" text NOT NULL,
  "close_le" timestamptz NOT NULL,
  "empreinte_precedente" text NOT NULL,
  "empreinte" text NOT NULL,
  CONSTRAINT "clotures_du_journal_annee_unique" UNIQUE ("entreprise_id", "annee")
);

ALTER TABLE "clotures_du_journal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clotures_du_journal" FORCE ROW LEVEL SECURITY;
CREATE POLICY "clotures_du_journal_lecture" ON "clotures_du_journal" FOR SELECT
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
CREATE POLICY "clotures_du_journal_ecriture" ON "clotures_du_journal" FOR INSERT
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "clotures_du_journal" FROM atlas_app;
GRANT SELECT ON "clotures_du_journal" TO atlas_app;

-- Une clôture ne se réécrit pas, même par le propriétaire (le même garde que
-- le journal, `journal_des_paiements_immuable` de 0202).
CREATE TRIGGER clotures_du_journal_immuable
  BEFORE UPDATE ON "clotures_du_journal"
  FOR EACH ROW EXECUTE FUNCTION journal_des_paiements_immuable();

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
  v_cloture record;
  v_avant_cloture text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('journal_des_paiements:' || p.entreprise_id::text, 0));
  SELECT j.rang, j.empreinte, j.ecrit_le INTO v_rang, v_avant, v_ecrit_avant
    FROM journal_des_paiements j
   WHERE j.entreprise_id = p.entreprise_id
   ORDER BY j.rang DESC
   LIMIT 1;

  -- L'année de la dernière ligne est passée : elle se clôt, avant la première
  -- ligne de la nouvelle. Une seule année à clore : celles d'entre les deux
  -- n'ont aucune ligne.
  IF v_ecrit_avant IS NOT NULL THEN
    v_annee := extract(year FROM v_ecrit_avant AT TIME ZONE 'Europe/Paris')::integer;
    IF v_annee < extract(year FROM v_quand AT TIME ZONE 'Europe/Paris')::integer
       AND NOT EXISTS (SELECT 1 FROM clotures_du_journal c WHERE c.entreprise_id = p.entreprise_id AND c.annee = v_annee) THEN
      SELECT count(*) AS lignes, min(j.rang) AS premier, max(j.rang) AS dernier INTO v_cloture
        FROM journal_des_paiements j
       WHERE j.entreprise_id = p.entreprise_id
         AND extract(year FROM j.ecrit_le AT TIME ZONE 'Europe/Paris')::integer = v_annee;
      SELECT c.empreinte INTO v_avant_cloture
        FROM clotures_du_journal c WHERE c.entreprise_id = p.entreprise_id ORDER BY c.annee DESC LIMIT 1;
      v_avant_cloture := COALESCE(v_avant_cloture, repeat('0', 64));
      INSERT INTO clotures_du_journal (entreprise_id, annee, lignes, premier_rang, dernier_rang, derniere_empreinte, close_le, empreinte_precedente, empreinte)
      VALUES (p.entreprise_id, v_annee, v_cloture.lignes, v_cloture.premier, v_cloture.dernier, v_avant, v_quand, v_avant_cloture,
        encode(sha256(convert_to(concat_ws('|', v_avant_cloture, p.entreprise_id::text, v_annee::text, v_cloture.lignes::text,
          v_cloture.premier::text, v_cloture.dernier::text, v_avant,
          to_char(v_quand AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')), 'UTF8')), 'hex'));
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

-- Le contrôle : sous la RLS de qui l'appelle (SECURITY INVOKER), il ne relit
-- que son entreprise. Il rend le nombre de lignes relues, et le premier rang
-- rompu avec sa raison ; rien de rompu, les deux restent vides.
CREATE FUNCTION controler_journal_des_paiements()
RETURNS TABLE (lignes bigint, rompu_au bigint, raison text)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  j record;
  v_avant text := repeat('0', 64);
  v_attendu bigint := 1;
BEGIN
  lignes := 0;
  FOR j IN SELECT * FROM journal_des_paiements ORDER BY rang LOOP
    lignes := lignes + 1;
    IF j.rang <> v_attendu THEN
      rompu_au := j.rang; raison := 'rang manquant'; RETURN NEXT; RETURN;
    END IF;
    IF j.empreinte_precedente <> v_avant THEN
      rompu_au := j.rang; raison := 'chaînage rompu'; RETURN NEXT; RETURN;
    END IF;
    IF j.empreinte <> empreinte_du_journal(j.empreinte_precedente, j.entreprise_id, j.rang, j.geste, j.paiement_id,
         j.facture_id, j.date_paiement, j.montant, j.moyen, j.numero, j.libelle, j.solde, j.origine, j.ecrit_le, j.ecrit_par) THEN
      rompu_au := j.rang; raison := 'ligne modifiée'; RETURN NEXT; RETURN;
    END IF;
    v_avant := j.empreinte;
    v_attendu := v_attendu + 1;
  END LOOP;
  RETURN NEXT;
END;
$$;
GRANT EXECUTE ON FUNCTION controler_journal_des_paiements() TO atlas_app;

-- La preuve que 0202 et 0204 calculent la même chose : chaque ligne déjà
-- écrite se recalcule à l'identique par la fonction neuve. Le propriétaire ne
-- voit rien sous FORCE RLS : on relit entreprise par entreprise, et l'on compte.
DO $$
DECLARE
  ent record;
  v_total bigint;
  v_relues bigint := 0;
  v_rompues bigint := 0;
BEGIN
  SELECT count(*) INTO v_total FROM (SELECT 1 FROM entreprises) e;
  FOR ent IN SELECT id FROM entreprises LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);
    SELECT v_relues + count(*), v_rompues + count(*) FILTER (WHERE j.empreinte <> empreinte_du_journal(j.empreinte_precedente,
             j.entreprise_id, j.rang, j.geste, j.paiement_id, j.facture_id, j.date_paiement, j.montant, j.moyen,
             j.numero, j.libelle, j.solde, j.origine, j.ecrit_le, j.ecrit_par))
      INTO v_relues, v_rompues
      FROM journal_des_paiements j WHERE j.entreprise_id = ent.id;
  END LOOP;
  PERFORM set_config('app.entreprise_id', '', true);
  IF v_rompues > 0 THEN
    RAISE EXCEPTION 'empreinte_du_journal ne recalcule pas % ligne(s) sur % : la forme de 0202 a changé', v_rompues, v_relues;
  END IF;
  RAISE NOTICE 'Journal relu : % ligne(s) dans % entreprise(s), toutes recalculées à l''identique', v_relues, v_total;
END;
$$;
